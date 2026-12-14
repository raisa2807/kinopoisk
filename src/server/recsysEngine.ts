import type {
  Movie,
  OfflineEvalModelResult,
  RecParams,
  RecommendationApiResponse,
  RecommendedItem,
  ViewerProfile,
} from '../shared/types.ts';
import { HISTORICAL_USER_MATRIX } from './catalogSeed.ts';

function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function norm(a: number[]): number {
  return Math.sqrt(dot(a, a));
}

function cosine(a: number[], b: number[]): number {
  const na = norm(a);
  const nb = norm(b);
  if (na === 0 || nb === 0) return 0;
  return dot(a, b) / (na * nb);
}

export function computeItemItemSimilarity(
  idA: string,
  idB: string,
  extraMatrix: Array<Record<string, number>> = []
): number {
  const matrix = extraMatrix.length > 0 ? [...HISTORICAL_USER_MATRIX, ...extraMatrix] : HISTORICAL_USER_MATRIX;
  const vecA: number[] = [];
  const vecB: number[] = [];

  for (const row of matrix) {
    if (row[idA] !== undefined && row[idB] !== undefined) {
      vecA.push(row[idA] - 3.5);
      vecB.push(row[idB] - 3.5);
    }
  }

  if (vecA.length === 0) {
    let co = 0;
    for (const row of matrix) {
      if ((row[idA] ?? 0) >= 4 && (row[idB] ?? 0) >= 4) co += 1;
    }
    return Math.min(0.65, co * 0.14);
  }

  const c = cosine(vecA, vecB);
  if (c === 0) {
    const rawA = matrix.filter(r => r[idA] !== undefined && r[idB] !== undefined).map(r => r[idA]);
    const rawB = matrix.filter(r => r[idA] !== undefined && r[idB] !== undefined).map(r => r[idB]);
    return Math.max(0, cosine(rawA, rawB) * 0.85);
  }
  return Math.max(0, Math.min(1, (c + 1) / 2));
}

export function computeContentSimilarity(
  a: Movie,
  b: Movie
): { score: number; sharedTags: string[]; sameDirector: boolean } {
  const setGA = new Set(a.genres);
  const setGB = new Set(b.genres);
  const unionG = new Set([...a.genres, ...b.genres]).size;
  const interG = [...setGA].filter(g => setGB.has(g)).length;
  const genreSim = unionG > 0 ? interG / unionG : 0;

  const setTA = new Set(a.tags);
  const setTB = new Set(b.tags);
  const unionT = new Set([...a.tags, ...b.tags]).size;
  const sharedTags = [...setTA].filter(t => setTB.has(t));
  const tagSim = unionT > 0 ? sharedTags.length / unionT : 0;

  const sameDirector = a.director === b.director;
  const directorSim = sameDirector ? 1 : 0;

  const score = 0.50 * genreSim + 0.35 * tagSim + 0.15 * directorSim;
  return { score, sharedTags, sameDirector };
}

function buildEffectiveRatings(viewer: ViewerProfile): Record<string, number> {
  const combined: Record<string, number> = { ...viewer.ratings };
  // Incorporate implicit watch_ratio (>0.65 = positive implicit signal ~ 4.2, <0.25 = weak signal ~ 2.5)
  for (const [movieId, ratio] of Object.entries(viewer.watchProgress)) {
    if (combined[movieId] === undefined && ratio >= 0.35) {
      combined[movieId] = ratio >= 0.75 ? 4.5 : 3.7;
    }
  }
  // Incorporate Favorites (watchlist) as strong implicit positive signal
  for (const movieId of viewer.watchlist) {
    if (combined[movieId] === undefined) {
      combined[movieId] = 4.4;
    }
  }
  return combined;
}

function inferUserLatentVector(
  effectiveRatings: Record<string, number>,
  preferredGenres: string[],
  catalog: Movie[]
): [number, number, number, number, number, number] {
  const vec: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  let totalWeight = 0;

  for (const [movieId, rating] of Object.entries(effectiveRatings)) {
    const m = catalog.find(item => item.id === movieId);
    if (!m) continue;
    const weight = (rating - 2.5) / 2.5;
    totalWeight += Math.abs(weight);
    for (let d = 0; d < 6; d++) {
      vec[d] += weight * m.latentFactors[d];
    }
  }

  // Onboarding genre prior if cold start user selected favorite genres
  if (totalWeight === 0 && preferredGenres.length > 0) {
    const genreMatches = catalog.filter(m => m.genres.some(g => preferredGenres.includes(g)));
    for (const m of genreMatches) {
      totalWeight += 0.5;
      for (let d = 0; d < 6; d++) {
        vec[d] += 0.5 * m.latentFactors[d];
      }
    }
  }

  if (totalWeight === 0) return [0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
  const reg = 0.35;
  return vec.map(v => Math.max(0, Math.min(1, 0.35 + v / (totalWeight + reg)))) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
}

export function generateServerRecommendations(
  viewer: ViewerProfile,
  allViewers: ViewerProfile[],
  catalog: Movie[],
  params: RecParams
): RecommendationApiResponse {
  const startedAt = performance.now();
  const effectiveRatings = buildEffectiveRatings(viewer);
  const ratedEntries = Object.entries(effectiveRatings);
  const ratedCount = Object.keys(viewer.ratings).length;
  const watchedCount = Object.keys(viewer.watchProgress).length;
  const isColdStart = ratedEntries.length === 0 && viewer.preferredGenres.length === 0;

  const extraMatrix = allViewers
    .filter(v => v.id !== viewer.id && Object.keys(v.ratings).length > 0)
    .map(v => v.ratings);

  const ratedMovies = ratedEntries
    .map(([id, rating]) => ({
      movie: catalog.find(m => m.id === id),
      rating,
    }))
    .filter((x): x is { movie: Movie; rating: number } => Boolean(x.movie));

  const userLatent = inferUserLatentVector(effectiveRatings, viewer.preferredGenres, catalog);

  // Genre profile aggregation
  const genreWeights: Record<string, number> = {};
  for (const { movie, rating } of ratedMovies) {
    const w = Math.max(0.1, (rating - 2) / 3);
    for (const g of movie.genres) {
      genreWeights[g] = (genreWeights[g] ?? 0) + w;
    }
  }
  for (const pg of viewer.preferredGenres) {
    genreWeights[pg] = (genreWeights[pg] ?? 0) + 0.6;
  }
  const maxGW = Math.max(1, ...Object.values(genreWeights));
  const topPreferredGenres = Object.entries(genreWeights)
    .map(([genre, val]) => ({ genre, weight: val / maxGW }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 4);

  // Stage 1 Filter: Age rating compliance + exclude seen (if requested)
  const candidates = catalog.filter(m => {
    if (m.ageRating > viewer.ageLimit) return false;
    if (params.excludeSeen !== false && effectiveRatings[m.id] !== undefined) return false;
    return true;
  });

  const scored: RecommendedItem[] = candidates.map(candidate => {
    // 1. Item-Item CF
    let cfNum = 0;
    let cfDen = 0;
    const cfNeighbors: Array<{ title: string; sim: number; rating: number }> = [];

    for (const { movie, rating } of ratedMovies) {
      const sim = computeItemItemSimilarity(candidate.id, movie.id, extraMatrix);
      if (sim > 0.05) {
        cfNum += sim * (rating / 5);
        cfDen += sim;
        if (rating >= 4) {
          cfNeighbors.push({ title: movie.title, sim, rating });
        }
      }
    }
    const cfScore = cfDen > 0 ? Math.min(1, cfNum / cfDen) : candidate.popularity * 0.5;

    // 2. SVD / ALS Latent Dot Product
    const svdRaw = cosine(userLatent, candidate.latentFactors);
    const svdScore = isColdStart
      ? candidate.popularity * 0.65
      : Math.min(1, svdRaw * 0.9 + candidate.imdbRating / 100);

    // 3. Content-Based (Genre + Tags + Director + Onboarding Genre Prior)
    let cbNum = 0;
    let cbDen = 0;
    const cbMatches: Array<{ title: string; score: number; sharedTags: string[]; sameDirector: boolean }> = [];

    for (const { movie, rating } of ratedMovies) {
      const weight = rating >= 4 ? rating / 5 : 0.15;
      const { score, sharedTags, sameDirector } = computeContentSimilarity(candidate, movie);
      cbNum += weight * score;
      cbDen += weight;
      if (rating >= 4 && score > 0.15) {
        cbMatches.push({ title: movie.title, score, sharedTags, sameDirector });
      }
    }

    let onboardingBonus = 0;
    if (viewer.preferredGenres.length > 0) {
      const matched = candidate.genres.filter(g => viewer.preferredGenres.includes(g)).length;
      onboardingBonus = matched > 0 ? 0.35 * (matched / candidate.genres.length) : 0;
    }

    const contentScore =
      cbDen > 0
        ? Math.min(1, (cbNum / cbDen) * 1.45 + onboardingBonus * 0.25)
        : Math.min(1, 0.3 + onboardingBonus);

    // 4. Novelty & Freshness
    const longTailBonus = 1 - candidate.popularity * 0.65;
    const noveltyScore = Math.min(1, 0.55 * candidate.freshness + 0.45 * longTailBonus);

    let rawFinal = 0;
    let stage1Source: RecommendedItem['stage1Source'] = 'ANN_SVD';

    if (isColdStart) {
      rawFinal =
        0.55 * candidate.popularity +
        0.25 * (candidate.imdbRating / 10) +
        0.20 * candidate.freshness;
      stage1Source = 'ColdStart_Popularity';
    } else if (params.mode === 'cf_item') {
      rawFinal = cfScore;
      stage1Source = 'Item_CF';
    } else if (params.mode === 'svd') {
      rawFinal = svdScore;
      stage1Source = 'ANN_SVD';
    } else if (params.mode === 'content') {
      rawFinal = contentScore;
      stage1Source = 'Content_TFIDF';
    } else {
      const wSum = Math.max(0.01, params.alphaCF + params.betaContent + params.gammaNovelty);
      const collaborativeMix = 0.55 * svdScore + 0.45 * cfScore;
      rawFinal =
        (params.alphaCF * collaborativeMix +
          params.betaContent * contentScore +
          params.gammaNovelty * noveltyScore) /
        wSum;

      if (contentScore > collaborativeMix && params.betaContent >= params.alphaCF) {
        stage1Source = 'Content_TFIDF';
      } else if (cfScore > svdScore) {
        stage1Source = 'Item_CF';
      } else {
        stage1Source = 'ANN_SVD';
      }
    }

    cfNeighbors.sort((a, b) => b.sim - a.sim);
    cbMatches.sort((a, b) => b.score - a.score);

    let explanation = '';
    const matchedMovieTitles: string[] = [];

    if (isColdStart) {
      explanation = `Холодный старт: высокий рейтинг IMDb (${candidate.imdbRating}) и тренд каталога`;
    } else if (ratedMovies.length === 0 && viewer.preferredGenres.length > 0) {
      explanation = `Подбор по стартовым интересам: ${candidate.genres.join(' · ')}`;
    } else if (
      params.mode === 'content' ||
      (params.mode === 'hybrid' && stage1Source === 'Content_TFIDF' && cbMatches.length > 0)
    ) {
      const top = cbMatches[0];
      if (top) {
        matchedMovieTitles.push(top.title);
        if (top.sameDirector) {
          explanation = `Режиссёр ${candidate.director}, как в фильме «${top.title}»`;
        } else if (top.sharedTags.length > 0) {
          explanation = `Совпадение по тегам (${top.sharedTags.slice(0, 2).join(', ')}) с «${top.title}»`;
        } else {
          explanation = `Схожие жанры с просмотренным «${top.title}»`;
        }
      } else {
        explanation = `Жанровый профиль: ${candidate.genres.join(' · ')}`;
      }
    } else if (params.mode === 'cf_item' || (stage1Source === 'Item_CF' && cfNeighbors.length > 0)) {
      const topCF = cfNeighbors[0];
      if (topCF) {
        matchedMovieTitles.push(topCF.title);
        explanation = `Зрители, оценившие «${topCF.title}», часто выбирают этот фильм`;
      } else {
        explanation = 'Высокая схожесть паттернов просмотров в матрице откликов';
      }
    } else {
      const topRef = cfNeighbors[0]?.title ?? cbMatches[0]?.title;
      if (topRef) matchedMovieTitles.push(topRef);
      explanation = topRef
        ? `Близкие латентные факторы SVD к «${topRef}» + профиль интересов`
        : `Оптимальное совпадение по латентным факторам и свежести (${candidate.year})`;
    }

    return {
      movie: candidate,
      finalScore: Math.round(rawFinal * 1000) / 10,
      cfScore,
      svdScore,
      contentScore,
      noveltyScore,
      stage1Source,
      explanation,
      matchedMovieTitles,
    };
  });

  // Stage 2: MMR Diversity Reranking (penalize repeated directors in top list)
  scored.sort((a, b) => b.finalScore - a.finalScore);
  const directorCounts: Record<string, number> = {};
  const reranked = scored.map(item => {
    const dCount = directorCounts[item.movie.director] ?? 0;
    directorCounts[item.movie.director] = dCount + 1;
    const diversityPenalty = dCount >= 1 && params.mode === 'hybrid' ? dCount * 3.2 : 0;
    return {
      ...item,
      finalScore: Math.max(12, Math.round((item.finalScore - diversityPenalty) * 10) / 10),
    };
  });

  reranked.sort((a, b) => b.finalScore - a.finalScore);
  const elapsed = Math.max(1, Math.round((performance.now() - startedAt) * 10) / 10);

  return {
    userId: viewer.id,
    userName: viewer.name,
    params,
    isColdStart,
    ratedCount,
    watchedCount,
    candidatesEvaluated: candidates.length,
    latencyMs: elapsed,
    inferredLatentVector: userLatent,
    topPreferredGenres,
    recommendations: reranked.slice(0, params.topK),
  };
}

export function getSimilarMovies(targetId: string, catalog: Movie[], limit = 4): RecommendedItem[] {
  const target = catalog.find(m => m.id === targetId);
  if (!target) return [];

  return catalog
    .filter(m => m.id !== targetId)
    .map(m => {
      const cfSim = computeItemItemSimilarity(target.id, m.id);
      const svdSim = Math.max(0, cosine(target.latentFactors, m.latentFactors));
      const { score: cbSim, sharedTags, sameDirector } = computeContentSimilarity(target, m);
      const final = 0.42 * svdSim + 0.33 * cbSim + 0.25 * cfSim;

      let explanation = `Общие жанры: ${m.genres.join(', ')}`;
      if (sameDirector) {
        explanation = `Тот же режиссёр (${m.director}) и близкая атмосфера`;
      } else if (sharedTags.length > 0) {
        explanation = `Общие теги: ${sharedTags.slice(0, 3).join(', ')}`;
      }

      return {
        movie: m,
        finalScore: Math.round(final * 1000) / 10,
        cfScore: cfSim,
        svdScore: svdSim,
        contentScore: cbSim,
        noveltyScore: m.freshness,
        stage1Source: cbSim > cfSim ? ('Content_TFIDF' as const) : ('ANN_SVD' as const),
        explanation,
        matchedMovieTitles: [target.title],
      };
    })
    .sort((a, b) => b.finalScore - a.finalScore)
    .slice(0, limit);
}

// Real Leave-One-Out Offline Evaluation executed over HISTORICAL_USER_MATRIX
export function runLiveOfflineEvaluation(catalog: Movie[], k = 5): OfflineEvalModelResult[] {
  const modes: Array<{ mode: RecParams['mode'] | 'popular'; model: string; shortName: string; isProposed: boolean }> = [
    { mode: 'popular', model: 'MostPopular (Baseline)', shortName: 'Popular', isProposed: false },
    { mode: 'content', model: 'Content-Based (TF-IDF)', shortName: 'TF-IDF', isProposed: false },
    { mode: 'cf_item', model: 'Item-Item CF (Cosine)', shortName: 'Item-CF', isProposed: false },
    { mode: 'svd', model: 'SVD / Latent Factors', shortName: 'SVD', isProposed: false },
    { mode: 'hybrid', model: 'Hybrid Two-Stage (Проект)', shortName: 'Hybrid', isProposed: true },
  ];

  return modes.map(cfg => {
    let hits = 0;
    let ndcgSum = 0;
    let recallSum = 0;
    let totalTests = 0;
    let totalMs = 0;
    const coveredIds = new Set<string>();

    for (let uIdx = 0; uIdx < HISTORICAL_USER_MATRIX.length; uIdx++) {
      const userRow = HISTORICAL_USER_MATRIX[uIdx];
      const likedIds = Object.entries(userRow)
        .filter(([, r]) => r >= 4)
        .map(([id]) => id);
      if (likedIds.length < 2) continue;

      const holdoutId = likedIds[likedIds.length - 1];
      const trainRatings: Record<string, number> = {};
      for (const [id, r] of Object.entries(userRow)) {
        if (id !== holdoutId) trainRatings[id] = r;
      }

      const syntheticViewer: ViewerProfile = {
        id: `eval_${uIdx}`,
        name: `eval_${uIdx}`,
        description: '',
        ageLimit: 18,
        subscriptionTier: 'premium',
        preferredGenres: [],
        ratings: trainRatings,
        watchProgress: {},
        watchlist: [],
        createdAt: '',
      };

      const t0 = performance.now();
      let rankedIds: string[] = [];

      if (cfg.mode === 'popular') {
        rankedIds = catalog
          .filter(m => trainRatings[m.id] === undefined)
          .sort((a, b) => b.popularity - a.popularity)
          .slice(0, k)
          .map(m => m.id);
      } else {
        const res = generateServerRecommendations(syntheticViewer, [], catalog, {
          mode: cfg.mode,
          alphaCF: 0.55,
          betaContent: 0.30,
          gammaNovelty: 0.15,
          topK: k,
          excludeSeen: true,
        });
        rankedIds = res.recommendations.map(r => r.movie.id);
      }
      totalMs += performance.now() - t0;

      for (const id of rankedIds) coveredIds.add(id);

      const rankPos = rankedIds.indexOf(holdoutId);
      if (rankPos !== -1) {
        hits += 1;
        recallSum += 1;
        ndcgSum += 1 / Math.log2(rankPos + 2);
      }
      totalTests += 1;
    }

    const denom = Math.max(1, totalTests);
    return {
      model: cfg.model,
      shortName: cfg.shortName,
      isProposed: cfg.isProposed,
      precisionAtK: Math.round((hits / (denom * k)) * 1000) / 1000,
      recallAtK: Math.round((recallSum / denom) * 1000) / 1000,
      ndcgAtK: Math.round((ndcgSum / denom) * 1000) / 1000,
      coveragePct: Math.round((coveredIds.size / catalog.length) * 1000) / 10,
      avgLatencyMs: Math.round((totalMs / denom) * 100) / 100,
    };
  });
}
