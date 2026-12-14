import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Code2,
  RotateCcw,
  Sliders,
  Sparkles,
  Star,
} from 'lucide-react';
import { fetchUserEvents } from '../api/cinemaClient';
import type {
  Movie,
  RecAlgorithmMode,
  RecParams,
  RecommendationApiResponse,
  TelemetryEvent,
  ViewerProfile,
} from '../shared/types';
import { MoviePoster } from './MoviePoster';

interface RecSysSimulatorProps {
  movies: Movie[];
  viewers: ViewerProfile[];
  activeViewer: ViewerProfile;
  recParams: RecParams;
  recResponse: RecommendationApiResponse | null;
  onSelectViewer: (userId: string) => void;
  onUpdateParams: (next: RecParams) => void;
  onRateMovie: (movieId: string, rating: number | null) => Promise<void>;
  onResetViewer: (userId: string) => Promise<void>;
}

const ALGO_OPTIONS: Array<{ id: RecAlgorithmMode; label: string; shortDesc: string }> = [
  {
    id: 'hybrid',
    label: 'Гибрид (Two-Stage)',
    shortDesc: 'Проектный модуль: ALS + Item-CF + Контент TF-IDF + MMR-диверсификация',
  },
  {
    id: 'cf_item',
    label: 'Item-Item CF',
    shortDesc: 'Коллаборативная фильтрация по косинусной близости оценок зрителей',
  },
  {
    id: 'svd',
    label: 'SVD / ALS Факторы',
    shortDesc: 'Латентное проецирование предпочтений в 6-мерное пространство признаков',
  },
  {
    id: 'content',
    label: 'Контентная (TF-IDF)',
    shortDesc: 'Сопоставление жанров, семантических тегов и режиссёров без матрицы откликов',
  },
];

const LATENT_AXIS_LABELS = [
  'Интеллектуальная фантастика',
  'Нуар и детективный саспенс',
  'Авторская и камерная драма',
  'Приключения и масштабный экшн',
  'Динамика и массовая популярность',
  'Фестивальная камерность',
];

export function RecSysSimulator({
  movies,
  viewers,
  activeViewer,
  recParams,
  recResponse,
  onSelectViewer,
  onUpdateParams,
  onRateMovie,
  onResetViewer,
}: RecSysSimulatorProps) {
  const [events, setEvents] = useState<TelemetryEvent[]>([]);
  const [showRawJson, setShowRawJson] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchUserEvents(activeViewer.id)
      .then(evts => {
        if (!cancelled) setEvents(evts);
      })
      .catch(() => {
        if (!cancelled) setEvents([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeViewer.id, activeViewer.ratings, activeViewer.watchProgress, activeViewer.watchlist]);

  const activeAlgoMeta = ALGO_OPTIONS.find(a => a.id === recParams.mode)!;

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-8 lg:px-10 lg:py-10">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end dark:border-slate-800">
        <div>
          <div className="text-xs font-medium text-blue-700 dark:text-[#F2B705]">
            REST API инспектор · /api/v1/recommendations/{activeViewer.id}
          </div>
          <h1 className="mt-1 font-editorial text-3xl font-semibold text-slate-900 text-balance dark:text-slate-50">
            Отладка модуля рекомендаций в реальном времени
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Управляйте гиперпараметрами серверного ранжировщика, анализируйте декомпозицию скора
            каждого фильма и просматривайте входящую телеметрию досмотров.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm tabular-nums">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Кандидатов (Stage 1)</div>
            <div className="font-mono-code text-lg font-semibold text-slate-900 dark:text-slate-50">
              {recResponse?.candidatesEvaluated ?? 0}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Серверный инференс</div>
            <div className="font-mono-code text-lg font-semibold text-slate-900 dark:text-slate-50">
              {recResponse?.latencyMs ?? 0} мс
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowRawJson(prev => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>{showRawJson ? 'Скрыть JSON ответ' : 'JSON ответ API'}</span>
          </button>
        </div>
      </div>

      {showRawJson && recResponse && (
        <div className="mb-8 overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-slate-800">
          <div className="border-b border-slate-800 px-4 py-2.5 font-mono-code text-xs text-slate-400">
            GET /api/v1/recommendations/{activeViewer.id}?mode={recParams.mode}&alpha=
            {recParams.alphaCF}&beta={recParams.betaContent}&gamma={recParams.gammaNovelty}&k=
            {recParams.topK}
          </div>
          <pre className="max-h-72 overflow-auto p-4 font-mono-code text-xs leading-relaxed text-emerald-300">
            {JSON.stringify(
              {
                userId: recResponse.userId,
                isColdStart: recResponse.isColdStart,
                latencyMs: recResponse.latencyMs,
                candidatesEvaluated: recResponse.candidatesEvaluated,
                topRecommendations: recResponse.recommendations.map(r => ({
                  id: r.movie.id,
                  title: r.movie.title,
                  finalScore: r.finalScore,
                  stage1Source: r.stage1Source,
                  cfScore: Number(r.cfScore.toFixed(3)),
                  svdScore: Number(r.svdScore.toFixed(3)),
                  contentScore: Number(r.contentScore.toFixed(3)),
                  explanation: r.explanation,
                })),
              },
              null,
              2
            )}
          </pre>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Main Stage */}
        <div className="space-y-8 lg:col-span-8">
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-slate-900 dark:text-slate-50">
                  Ранжированный список Top-{recParams.topK}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {activeAlgoMeta.label} · {activeAlgoMeta.shortDesc}
                </p>
              </div>
              {recResponse?.isColdStart ? (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>Холодный старт (Popularity Fallback)</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Персонализация активна</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {(recResponse?.recommendations ?? []).map((rec, index) => {
                const collabPct = Math.round(((rec.cfScore + rec.svdScore) / 2) * 100);
                const contentPct = Math.round(rec.contentScore * 100);
                const noveltyPct = Math.round(rec.noveltyScore * 100);

                return (
                  <article
                    key={rec.movie.id}
                    className="group flex overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111218]"
                  >
                    <MoviePoster movie={rec.movie} className="w-28 shrink-0 sm:w-32" />
                    <div className="flex min-w-0 flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono-code text-xs font-semibold text-blue-700 tabular-nums dark:text-[#F2B705]">
                            #{index + 1} · {rec.finalScore.toFixed(1)}%
                          </span>
                          <span className="font-mono-code text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                            {rec.stage1Source}
                          </span>
                        </div>
                        <h3 className="mt-1 truncate text-base font-semibold text-slate-900 dark:text-slate-50">
                          {rec.movie.title}
                        </h3>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {rec.movie.year} · {rec.movie.genres.join(', ')}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                          {rec.explanation}
                        </p>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 font-mono-code text-[11px] tabular-nums dark:border-slate-800">
                        <div>
                          <div className="text-slate-400">CF/SVD</div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {collabPct}%
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Контент</div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {contentPct}%
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Новизна</div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {noveltyPct}%
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Quick Interactive Rating Matrix */}
          <section className="border-t border-slate-200 pt-8 dark:border-slate-800">
            <h2 className="mb-3 font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
              Быстрое редактирование оценок профиля «{activeViewer.name}»
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {movies.map(m => {
                const rating = activeViewer.ratings[m.id] ?? 0;
                const progress = Math.round((activeViewer.watchProgress[m.id] ?? 0) * 100);
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/50"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {m.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {m.genres.join(', ')} {progress > 0 ? `· досмотр ${progress}%` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {[1, 2, 3, 4, 5].map(val => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => void onRateMovie(m.id, rating === val ? null : val)}
                          aria-label={`Оценка ${val}`}
                          className="p-0.5"
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              val <= rating
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-slate-300 hover:text-amber-400 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Control Deck */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111218]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Профиль пользователя
              </h2>
              <button
                type="button"
                onClick={() => void onResetViewer(activeViewer.id)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Сбросить историю</span>
              </button>
            </div>
            <div className="space-y-2">
              {viewers.map(v => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectViewer(v.id)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors ${
                    v.id === activeViewer.id
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {v.name}
                    </span>
                    <span className="font-mono-code text-[11px] text-slate-400">
                      {v.ageLimit}+
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {v.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111218]">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Sliders className="h-4 w-4 text-blue-700 dark:text-[#F2B705]" />
              <span>Гиперпараметры модуля</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1 dark:bg-slate-950">
              {ALGO_OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateParams({ ...recParams, mode: opt.id })}
                  className={`rounded-md px-2.5 py-2 text-xs font-medium whitespace-nowrap truncate transition-colors ${
                    recParams.mode === opt.id
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-50'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className={`mt-5 space-y-4 ${recParams.mode !== 'hybrid' ? 'opacity-45' : ''}`}>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-300">Вес α (CF + SVD)</span>
                  <span className="font-mono-code font-semibold tabular-nums">
                    {recParams.alphaCF.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={recParams.mode !== 'hybrid'}
                  value={recParams.alphaCF}
                  onChange={e => onUpdateParams({ ...recParams, alphaCF: Number(e.target.value) })}
                  className="recsys-slider w-full bg-slate-200 dark:bg-slate-800"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-300">Вес β (Контент TF-IDF)</span>
                  <span className="font-mono-code font-semibold tabular-nums">
                    {recParams.betaContent.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={recParams.mode !== 'hybrid'}
                  value={recParams.betaContent}
                  onChange={e =>
                    onUpdateParams({ ...recParams, betaContent: Number(e.target.value) })
                  }
                  className="recsys-slider w-full bg-slate-200 dark:bg-slate-800"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-300">Вес γ (Новизна)</span>
                  <span className="font-mono-code font-semibold tabular-nums">
                    {recParams.gammaNovelty.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={recParams.mode !== 'hybrid'}
                  value={recParams.gammaNovelty}
                  onChange={e =>
                    onUpdateParams({ ...recParams, gammaNovelty: Number(e.target.value) })
                  }
                  className="recsys-slider w-full bg-slate-200 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="mb-2 flex justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-300">Размер выдачи Top-K</span>
                <span className="font-mono-code font-semibold tabular-nums">K = {recParams.topK}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[4, 6, 8, 12].map(k => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onUpdateParams({ ...recParams, topK: k })}
                    className={`rounded-md border py-1.5 font-mono-code text-xs font-medium ${
                      recParams.topK === k
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 6D Latent Vector */}
          {recResponse && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Sparkles className="h-4 w-4 text-blue-700 dark:text-[#F2B705]" />
                <span>Латентный вектор профиля (SVD)</span>
              </div>
              <div className="space-y-2.5">
                {recResponse.inferredLatentVector.map((val, idx) => (
                  <div key={idx}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-400">
                        {LATENT_AXIS_LABELS[idx]}
                      </span>
                      <span className="font-mono-code font-medium tabular-nums">{val.toFixed(2)}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-blue-700 transition-all duration-200 dark:bg-blue-500"
                        style={{ width: `${Math.round(val * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live User Telemetry Events */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Activity className="h-4 w-4 text-blue-700 dark:text-[#F2B705]" />
              <span>Журнал событий зрителя</span>
            </div>
            {events.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                События появятся после оценки фильма или запуска плеера.
              </p>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1 text-xs">
                {events.slice(0, 10).map(ev => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 last:border-b-0 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {ev.movieTitle}
                      </div>
                      <div className="font-mono-code text-[11px] text-slate-400">
                        {ev.action} · {ev.deviceType}
                      </div>
                    </div>
                    <span className="font-mono-code font-semibold text-blue-700 tabular-nums shrink-0 dark:text-[#F2B705]">
                      {ev.action === 'rate'
                        ? `${ev.value}/5`
                        : ev.action === 'watchlist'
                        ? ev.value === 1
                          ? '+list'
                          : '-list'
                        : `${Math.round(ev.value * 100)}%`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
