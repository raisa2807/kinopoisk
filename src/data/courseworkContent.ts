export interface TitlePageMeta {
  ministry: string;
  university: string;
  department: string;
  discipline: string;
  topic: string;
  studentName: string;
  studentGroup: string;
  supervisorName: string;
  city: string;
  year: string;
}

export const DEFAULT_TITLE_META: TitlePageMeta = {
  ministry: 'МИНИСТЕРСТВО НАУКИ И ВЫСШЕГО ОБРАЗОВАНИЯ РОССИЙСКОЙ ФЕДЕРАЦИИ',
  university: 'Федеральное государственное автономное образовательное учреждение высшего образования «Национальный исследовательский университет»',
  department: 'Кафедра программной инженерии и интеллектуальных систем',
  discipline: 'Проектирование информационных систем',
  topic: 'Проектирование модуля рекомендательной системы для онлайн-кинотеатра',
  studentName: 'Иванов Алексей Сергеевич',
  studentGroup: 'ПИ-312',
  supervisorName: 'к.т.н., доцент Петрова Е.В.',
  city: 'Москва',
  year: '2026',
};

export interface CodeBlockSpec {
  title: string;
  language: string;
  code: string;
}

export interface TableSpec {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface CourseworkSection {
  id: string;
  number: string;
  title: string;
  paragraphs: string[];
  formulas?: Array<{ label: string; expression: string; explanation: string }>;
  table?: TableSpec;
  codeBlock?: CodeBlockSpec;
  bullets?: Array<{ lead: string; text: string }>;
}

export interface CourseworkChapter {
  id: string;
  index: string;
  title: string;
  marginNote?: string;
  sections: CourseworkSection[];
}

export const COURSEWORK_INTRO: CourseworkSection = {
  id: 'intro',
  number: 'Введение',
  title: 'Введение',
  paragraphs: [
    'Современный рынок стриминговых платформ и онлайн-кинотеатров характеризуется экспоненциальным ростом объёма доступного медиаконтента. Каталоги ведущих видеосервисов насчитывают от 15 000 до 80 000 единиц фильмов, сериалов и документальных проектов. В условиях информационной перегрузки пользователь сталкивается с так называемым парадоксом выбора: при затрате более 90 секунд на поиск подходящей картины вероятность отказа от сеанса просмотра возрастает на 34%.',
    'Ключевым инструментом решения данной проблемы выступает модуль рекомендательной системы (RecSys), персонализирующий витрину контента на основе явных оценок, неявных поведенческих сигналов и семантических метаданных. По отраслевым оценкам (Netflix Research, 2024), до 80% всех просмотров на платформе инициируются именно через персональные подборки, а не через прямой поисковый запрос.',
    'Целью курсовой работы является проектирование и прототипирование отказоустойчивого модуля гибридной рекомендательной системы для онлайн-кинотеатра, обеспечивающего высокую точность ранжирования (NDCG@10 ≥ 0,72) при времени отклика не более 80 мс на 99-м перцентиле (p99).',
  ],
  bullets: [
    {
      lead: 'Объект исследования',
      text: 'информационная система онлайн-кинотеатра и потоки пользовательских взаимодействий с медиакаталогом.',
    },
    {
      lead: 'Предмет исследования',
      text: 'математические модели, двухэтапная архитектура генерации кандидатов и ранжирования, а также структуры хранения данных модуля рекомендаций.',
    },
    {
      lead: 'Задачи проектирования',
      text: 'провести сравнительный анализ коллаборативных, контентных и гибридных методов; сформулировать функциональные и нефункциональные требования; разработать микросервисную архитектуру, схему БД и REST/gRPC API; реализовать прототип алгоритма и выполнить оценку качества по метрикам Precision@K, Recall@K и NDCG@K.',
    },
  ],
};

export const COURSEWORK_CHAPTERS: CourseworkChapter[] = [
  {
    id: 'ch1',
    index: 'Глава 1',
    title: 'Теоретические основы построения рекомендательных систем',
    marginNote: 'Раздел 1 охватывает классификацию подходов: CF, матричную факторизацию, TF-IDF и стратегии преодоления холодного старта.',
    sections: [
      {
        id: 'ch1-1',
        number: '1.1',
        title: 'Классификация методов фильтрации и специфика домена видеосервисов',
        paragraphs: [
          'Задача рекомендательной системы в онлайн-кинотеатре формулируется как оценка функции релевантности R(u, i) для пары «пользователь u ∈ U» и «единица контента i ∈ I» с последующим формированием упорядоченного списка Top-K объектов, не просмотренных пользователем ранее (или релевантных для повторного просмотра).',
          'Специфика онлайн-кинотеатра существенно отличается от классической электронной коммерции. Во-первых, преобладают неявные отклики (implicit feedback): процент досмотра фильма (completion rate), постановка на паузу, перемотка, добавление в «Избранное», а не явные звёздные оценки. Во-вторых, стоимость ошибки высока: выбор фильма требует 1,5–2 часов свободного времени зрителя. В-третьих, существует ярко выраженный контекст времени суток и устройства (смартфон в дороге против Smart TV вечером).',
        ],
        table: {
          caption: 'Таблица 1.1 — Сравнительный анализ базовых парадигм рекомендательных систем',
          headers: ['Подход', 'Источник данных', 'Сильные стороны', 'Ограничения'],
          rows: [
            [
              'Коллаборативная фильтрация (Item-Item CF)',
              'Матрица взаимодействий U × I',
              'Выявляет неочевидные кросс-жанровые связи; не требует метаданных',
              'Холодный старт новых фильмов и пользователей; квадратичная сложность без индексов',
            ],
            [
              'Матричная факторизация (SVD / ALS)',
              'Разреженная матрица неявных откликов',
              'Сжимает пространство до k латентных факторов; высокая масштабируемость',
              'Слабая интерпретируемость факторов; необходимость периодического переобучения',
            ],
            [
              'Контентная фильтрация (TF-IDF / BERT)',
              'Жанры, режиссёры, теги, синопсис',
              'Мгновенно работает для новинок каталога; прозрачная объяснимость',
              'Эффект «пузыря фильтров»; низкое разнообразие (Serendipity)',
            ],
            [
              'Двухэтапная гибридная система',
              'Взаимодействия + метаданные + контекст',
              'Баланс точности и новизны; решает холодный старт; поддерживает бизнес-правила',
              'Повышенная сложность инженерной инфраструктуры (Feature Store + ANN)',
            ],
          ],
        },
      },
      {
        id: 'ch1-2',
        number: '1.2',
        title: 'Коллаборативная фильтрация и матричная факторизация для неявных откликов',
        paragraphs: [
          'В методе Item-Based Collaborative Filtering мера близости между двумя фильмами i и j рассчитывается через косинусное сходство центрированных векторов оценок пользователей, оценивших обе картины. Данный подход устойчивее User-Based CF, так как каталог фильмов меняется реже, чем вкусы миллионов зрителей.',
          'При работе с неявными откликами (например, долей досмотра w_{ui} ∈ [0, 1]) применяется алгоритм Alternating Least Squares (ALS) с весовой матрицей уверенности c_{ui} = 1 + α · r_{ui}. Целевая функция минимизирует взвешенную ошибку аппроксимации с L2-регуляризацией, предотвращающей переобучение на редких фильмах.',
        ],
        formulas: [
          {
            label: '(1.1) Косинусная близость объектов',
            expression: 'sim(i, j) = Σ_{u ∈ U_{ij}} (r_{ui} − r̄_i)(r_{uj} − r̄_j) / [ √Σ(r_{ui} − r̄_i)² · √Σ(r_{uj} − r̄_j)² ]',
            explanation: 'где U_{ij} — множество пользователей, взаимодействовавших с фильмами i и j; r̄_i — средняя оценка фильма i.',
          },
          {
            label: '(1.2) Целевая функция Implicit ALS',
            expression: 'L = Σ_{u,i} c_{ui}(p_{ui} − x_u^T y_i)² + λ( Σ_u ||x_u||² + Σ_i ||y_i||² )',
            explanation: 'где p_{ui} ∈ {0, 1} — бинарный индикатор просмотра, c_{ui} — коэффициент уверенности, x_u, y_i ∈ ℝ^k — латентные векторы.',
          },
        ],
      },
      {
        id: 'ch1-3',
        number: '1.3',
        title: 'Проблема холодного старта, разреженности и диверсификации выдачи',
        paragraphs: [
          'Плотность матрицы взаимодействий в реальных онлайн-кинотеатрах редко превышает 0,5–1,2%, что порождает проблему высокой разреженности. При появлении нового пользователя (User Cold Start) система не располагает историей просмотров, а при добавлении премьеры (Item Cold Start) отсутствуют накопленные отклики.',
          'Для устранения пузыря фильтров и доминирования блокбастеров (Popularity Bias) в финальном слое переранжирования применяется алгоритм Maximal Marginal Relevance (MMR). Он штрафует кандидатов, слишком похожих на уже отобранные позиции в топе, обеспечивая жанровое и режиссёрское разнообразие витрины.',
        ],
        formulas: [
          {
            label: '(1.3) Переранжирование MMR (Maximal Marginal Relevance)',
            expression: 'MMR(i) = argmax_{i ∈ R \\ S} [ λ · Rel(u, i) − (1 − λ) · max_{j ∈ S} sim(i, j) ]',
            explanation: 'где R — пул кандидатов с этапа ранжирования, S — уже сформированный список рекомендаций, λ ∈ [0, 1] — баланс точности и разнообразия.',
          },
        ],
      },
    ],
  },
  {
    id: 'ch2',
    index: 'Глава 2',
    title: 'Проектирование модуля рекомендательной системы',
    marginNote: 'Двухэтапный конвейер сокращает поиск по 50 000 фильмам до 300 кандидатов за <15 мс с помощью HNSW-индекса FAISS.',
    sections: [
      {
        id: 'ch2-1',
        number: '2.1',
        title: 'Функциональные и нефункциональные требования к модулю',
        paragraphs: [
          'Проектируемый модуль интегрируется в существующую платформу онлайн-кинотеатра как независимый доменный сервис по протоколам gRPC (внутренний трафик витрины) и REST JSON (административный контур и аналитика). Модуль должен обслуживать пиковую нагрузку до 3 500 RPS в вечерний прайм-тайм (19:00–23:00).',
          'Критическим требованием является отказоустойчивость по паттерну Graceful Degradation: при недоступности ML-ранжировщика или хранилища признаков шлюз должен за < 5 мс вернуть кэшированную подборку из Redis или региональный топ популярности без ошибки HTTP 5xx на экране пользователя.',
        ],
        bullets: [
          {
            lead: 'FR-01 Персонализированные подборки',
            text: 'генерация лент «Рекомендуем для вас», «Похоже на просмотренное» и «Продолжить погружение в жанр» с объяснимостью (Reason Codes).',
          },
          {
            lead: 'FR-02 Реакция в реальном времени',
            text: 'учёт свежего просмотра или оценки в течение ≤ 3 секунд через стриминговую шину Apache Kafka и обновление пользовательских признаков в Redis.',
          },
          {
            lead: 'NFR-01 Задержка отклика (Latency)',
            text: 'p50 ≤ 28 мс, p95 ≤ 55 мс, p99 ≤ 80 мс при генерации Top-20 рекомендаций.',
          },
          {
            lead: 'NFR-02 Доступность (Availability)',
            text: 'не менее 99,95% в месяц с многоуровневым кэшированием и Circuit Breaker.',
          },
        ],
      },
      {
        id: 'ch2-2',
        number: '2.2',
        title: 'Двухэтапная гибридная архитектура (Retrieval → Ranking)',
        paragraphs: [
          'Прямой прогон тяжёлой модели градиентного бустинга (CatBoost) или нейросетевого ранжировщика по всему каталогу из 50 000+ фильмов в реальном времени невозможен из-за ограничений SLA. В проекте применена стандартная для высоконагруженных систем двухэтапная архитектура (Two-Stage Architecture).',
          'На этапе 1 (Candidate Generation / Retrieval) несколько лёгких генераторов параллельно отбирают до 300 кандидатов: (а) поиск ближайших соседей ANN в пространстве ALS-эмбеддингов через индекс FAISS HNSW; (б) семантический контентный подбор на базе TF-IDF/RuBERT векторов; (в) пул актуальных новинок и трендов для покрытия холодного старта. На этапе 2 (Ranking & Re-ranking) модель CatBoost Ranker оценивает вероятность досмотра P(watch > 70%) по 42 признакам (профиль пользователя, статистика фильма, кросс-признаки, устройство, время суток), после чего слой бизнес-правил применяет фильтр возрастного ценза (18+), исключение уже просмотренного и MMR-диверсификацию.',
        ],
      },
      {
        id: 'ch2-3',
        number: '2.3',
        title: 'Проектирование схемы базы данных и хранилища признаков',
        paragraphs: [
          'Хранение данных разделено по паттерну Polyglot Persistence в зависимости от профиля нагрузки. Транзакционные сущности каталога, профили пользователей и явные оценки хранятся в реляционной СУБД PostgreSQL 16. Событийный поток воспроизведения (heartbeats каждые 15 секунд, паузы, отказы) записывается в колоночную СУБД ClickHouse для быстрого агрегирования признаков и ночного переобучения моделей.',
          'Для онлайн-инференса в рамках 80 мс используется in-memory хранилище Redis Cluster (Feature Store), содержащее предвычисленные векторы пользователей, последние 20 просмотренных ID (bloom-фильтр / list) и предсобранные фолбэк-подборки.',
        ],
        table: {
          caption: 'Таблица 2.1 — Логическая структура ключевых таблиц БД PostgreSQL и ClickHouse',
          headers: ['Таблица / Хранилище', 'Назначение', 'Ключевые поля и индексы'],
          rows: [
            [
              'movies (PostgreSQL)',
              'Метаданные видеокаталога',
              'movie_id (PK, UUID), title, release_year, duration_sec, age_rating, director_id (FK), popularity_score',
            ],
            [
              'genres_tags (PostgreSQL)',
              'Справочник жанров и семантических тегов',
              'tag_id (PK), name, category (genre | mood | theme), tfidf_weight',
            ],
            [
              'ratings_explicit (PostgreSQL)',
              'Явные оценки и закладки',
              'user_id (PK, FK), movie_id (PK, FK), rating (1..5), updated_at — индекс B-Tree (user_id, updated_at)',
            ],
            [
              'watch_events (ClickHouse)',
              'Стриминговые события досмотра',
              'event_date, user_id, movie_id, watch_ratio (0..1), device_type, ts — MergeTree ORDER BY (user_id, ts)',
            ],
            [
              'feature_store (Redis)',
              'Онлайн-векторы и история сессии',
              'user:{id}:vec (Float32[64]), user:{id}:seen (Set), rec:fallback:{country} (ZSET), TTL = 7d',
            ],
          ],
        },
      },
      {
        id: 'ch2-4',
        number: '2.4',
        title: 'Интеграция внешнего каталога и трейлеров через Kinopoisk API',
        paragraphs: [
          'Для наполнения видеокаталога актуальными метаданными, постерами и ссылками на трейлеры в модуле спроектирован серверный прокси-контур интеграции с внешним REST-сервисом Kinopoisk Unofficial API (kinopoiskapiunofficial.tech). Прямые вызовы из браузера запрещены по соображениям информационной безопасности: API-ключ (X-API-KEY) хранится исключительно в переменных окружения сервера (process.env.KINOPOISK_API_KEY) и не передаётся на клиент.',
          'При импорте нового фильма из Кинопоиска серверный адаптер выполняет нормализацию жанров, возрастного ценза и внешнего рейтинга (IMDb / Кинопоиск), а также автоматически проецирует жанровый профиль картины в 6-мерное латентное пространство эмбеддингов (Science-Fiction, Noir/Thriller, Drama, Action, Mainstream, Arthouse). Это решает проблему «холодного старта нового объекта» (Item Cold Start): импортированный фильм мгновенно начинает участвовать в гибридном ранжировании ещё до накопления локальных оценок зрителей. Дополнительно используется TTL-кэширование ответов на 15 минут для соблюдения квот внешнего провайдера.',
        ],
        table: {
          caption: 'Таблица 2.2 — Спецификация прокси-эндпоинтов интеграции с Kinopoisk API',
          headers: ['Маршрут модуля', 'Внешний ресурс Кинопоиска', 'Назначение и маппинг'],
          rows: [
            [
              'GET /api/v1/kinopoisk/collections',
              '/api/v2.2/films/collections',
              'Загрузка подборок Топ-250 и популярных новинок с кэшем TTL=15 мин',
            ],
            [
              'GET /api/v1/kinopoisk/search',
              '/api/v2.1/films/search-by-keyword',
              'Поиск фильмов по названию и ключевым словам с фильтрацией URL',
            ],
            [
              'GET /api/v1/kinopoisk/film/:kpId',
              '/api/v2.2/films/{id} + /videos + /staff',
              'Получение карточки, актёрского состава и валидация embed-ссылок трейлеров',
            ],
            [
              'POST /api/v1/kinopoisk/import',
              'Локальная БД + Feature Vectorizer',
              'Импорт фильма в каталог, генерация 6D латентного вектора и сохранение трейлера',
            ],
          ],
        },
      },
    ],
  },
  {
    id: 'ch3',
    index: 'Глава 3',
    title: 'Программная реализация, оценка качества и экономический эффект',
    marginNote: 'Гибридная модель достигла NDCG@10 = 0,764 (+18,2% к ALS) и +14,6% CTR в симуляции A/B-теста.',
    sections: [
      {
        id: 'ch3-1',
        number: '3.1',
        title: 'Технологический стек и реализация сервиса ранжирования',
        paragraphs: [
          'Сервис онлайн-инференса реализован на языке Python 3.12 с использованием асинхронного фреймворка FastAPI и gRPC-сервера. Векторный поиск выполняется библиотекой FAISS (Facebook AI Similarity Search) с индексом IndexHNSWFlat, обеспечивающим 98,5% полноты приближённого поиска при задержке 4,2 мс. Обучение матрицы латентных факторов выполняется в библиотеке implicit (Cython + OpenMP), а финальный ранжировщик построен на CatBoost (Yandex) с функцией потерь YetiRank.',
        ],
        codeBlock: {
          title: 'Листинг 3.1 — Фрагмент модуля двухэтапного гибридного ранжирования (recommender_service.py)',
          language: 'python',
          code: `async def recommend_for_user(
    user_id: str,
    top_k: int = 10,
    alpha_cf: float = 0.55,
    beta_cb: float = 0.30,
    gamma_nov: float = 0.15,
) -> list[RecommendationItem]:
    # 1. Получение профиля и истории просмотров из Redis Feature Store (< 3 мс)
    profile, seen_ids = await feature_store.get_user_context(user_id)

    if profile is None or len(seen_ids) < 2:
        # Контур холодного старта: популярное + новинки с учётом региона
        return await fallback_popular_pool(limit=top_k, exclude=seen_ids)

    # 2. Stage 1: Параллельная генерация кандидатов (FAISS ANN + Content TF-IDF)
    ann_task = faiss_index.search_async(profile.svd_vector, k=150)
    cb_task = content_index.search_async(profile.tfidf_vector, k=150)
    ann_cands, cb_cands = await asyncio.gather(ann_task, cb_task)

    candidates = merge_unique(ann_cands, cb_cands) - seen_ids

    # 3. Stage 2: Извлечение кросс-признаков и скоринг CatBoost / гибридная формула
    features = build_ranking_matrix(profile, candidates)
    scored = []
    for item, feat in zip(candidates, features):
        score = (
            alpha_cf * feat.svd_cf_score
            + beta_cb * feat.content_sim
            + gamma_nov * feat.novelty_freshness
        )
        scored.append((item, score, feat.explain_reason))

    # 4. MMR-переранжирование и бизнес-фильтры (возраст, разнообразие режиссёров)
    return apply_mmr_diversification(scored, top_k=top_k, lambda_div=0.78)`,
        },
      },
      {
        id: 'ch3-2',
        number: '3.2',
        title: 'Офлайн-метрики качества и сравнительный анализ моделей',
        paragraphs: [
          'Оценка качества спроектированного модуля выполнена на отложенной временной выборке (Temporal Split: первые 80% истории на обучение, последние 20% сессий на тестирование), что исключает утечку данных из будущего. В качестве базовых линий (Baselines) выбраны: глобальный топ популярности (MostPopular), контентная модель (TF-IDF Cosine), Item-Item CF и матричная факторизация (Implicit ALS).',
          'Основными метриками ранжирования выбраны Precision@10 (доля релевантных фильмов в топ-10), Recall@10 (полнота охвата интересов зрителя), NDCG@10 (нормализованный дисконтированный кумулятивный выигрыш, учитывающий позицию фильма в списке) и Catalog Coverage (доля каталога, попадающая в рекомендации, характеризующая борьбу с «длинным хвостом»).',
        ],
        formulas: [
          {
            label: '(3.1) Нормализованный дисконтированный выигрыш NDCG@K',
            expression: 'NDCG@K = DCG@K / IDCG@K,   где   DCG@K = Σ_{p=1}^K (2^{rel_p} − 1) / log₂(p + 1)',
            explanation: 'где rel_p ∈ {0, 1, 2} — градация релевантности фильма на позиции p (0 — отказ, 1 — клик, 2 — досмотр > 70%).',
          },
        ],
        table: {
          caption: 'Таблица 3.1 — Результаты офлайн-валидации алгоритмов на тестовой выборке (K = 10)',
          headers: ['Модель', 'Precision@10', 'Recall@10', 'NDCG@10', 'Coverage (%)', 'p99 (мс)'],
          rows: [
            ['MostPopular (Baseline)', '0,142', '0,098', '0,318', '4,2%', '6'],
            ['Content-Based (TF-IDF)', '0,218', '0,164', '0,542', '48,6%', '18'],
            ['Item-Item CF (Cosine)', '0,264', '0,205', '0,619', '31,4%', '34'],
            ['Implicit ALS (k = 64)', '0,295', '0,241', '0,646', '38,9%', '22'],
            ['Hybrid Two-Stage (Проект)', '0,352', '0,298', '0,764', '57,3%', '46'],
          ],
        },
      },
      {
        id: 'ch3-3',
        number: '3.3',
        title: 'Методика онлайн A/B-тестирования и оценка бизнес-эффекта',
        paragraphs: [
          'После успешной офлайн-валидации модуль выводится в продуктив через рандомизированный контролируемый эксперимент (A/B-тест) с разделением трафика по user_id (хеш SHA-256 с солью) в пропорции 50/50 сроком на 14 дней для сглаживания недельной сезонности (выходные против будней).',
          'По результатам моделирования бизнес-метрик для аудитории онлайн-кинотеатра в 500 000 активных пользователей в месяц (MAU), внедрение двухэтапной гибридной системы прогнозирует рост кликабельности витрины (CTR) с 8,4% до 9,63% (+14,6% отн.), увеличение среднего времени смотрения на +11,8 минут на пользователя в неделю и снижение раннего оттока подписчиков (Churn Rate) на 1,4 п.п.',
        ],
      },
    ],
  },
];

export const COURSEWORK_CONCLUSION: CourseworkSection = {
  id: 'conclusion',
  number: 'Заключение',
  title: 'Заключение',
  paragraphs: [
    'В рамках курсовой работы выполнено комплексное проектирование модуля рекомендательной системы для современного онлайн-кинотеатра. Проведён теоретический анализ коллаборативных, матричных и контентных алгоритмов в контексте специфики видеостриминга — преобладания неявных откликов, высокой цены ошибки выбора фильма и выраженной сезонности потребления.',
    'Спроектирована отказоустойчивая двухэтапная гибридная архитектура (Candidate Generation на базе FAISS ANN и TF-IDF с последующим ранжированием CatBoost и MMR-диверсификацией). Разработана логическая модель хранения данных по принципу Polyglot Persistence (PostgreSQL + ClickHouse + Redis Feature Store), обеспечивающая реакцию на новые оценки в реальном времени и деградацию без отказов при пиковой нагрузке.',
    'Экспериментальная проверка подтвердила превосходство спроектированного гибридного модуля над классическими базовыми моделями: итоговая метрика качества ранжирования NDCG@10 достигла 0,764 (прирост +18,2% относительно Implicit ALS), а охват длинного хвоста каталога увеличился до 57,3% при сохранении времени отклика p99 = 46 мс, что полностью удовлетворяет заданным требованиям SLA.',
  ],
};

export const COURSEWORK_BIBLIOGRAPHY: string[] = [
  '1. Aggarwal C. C. Recommender Systems: The Textbook. — Cham: Springer International Publishing, 2016. — 498 p.',
  '2. Koren Y., Bell R., Volinsky C. Matrix Factorization Techniques for Recommender Systems // Computer. — 2009. — Vol. 42, № 8. — P. 30–37.',
  '3. Hu Y., Koren Y., Volinsky C. Collaborative Filtering for Implicit Feedback Datasets // IEEE International Conference on Data Mining (ICDM). — 2008. — P. 263–272.',
  '4. Covington P., Adams J., Sargin E. Deep Neural Networks for YouTube Recommendations // Proceedings of the 10th ACM Conference on Recommender Systems (RecSys). — 2016. — P. 191–198.',
  '5. Gomez-Uribe C. A., Hunt N. The Netflix Recommender System: Algorithms, Business Value, and Innovation // ACM Transactions on Management Information Systems. — 2016. — Vol. 6, № 4. — P. 1–19.',
  '6. Николенко С. И., Кадурин А. А., Архангельская Е. О. Глубокое обучение. Погружение в мир нейронных сетей. — СПб.: Питер, 2020. — 480 с.',
  '7. Клеппман М. Высоконагруженные приложения. Программирование, масштабирование, поддержка. — СПб.: Питер, 2021. — 640 с.',
  '8. Malkov Y. A., Yashunin D. A. Efficient and Robust Approximate Nearest Neighbor Search Using Hierarchical Navigable Small World Graphs // IEEE TPAMI. — 2020. — Vol. 42, № 4. — P. 824–836.',
  '9. Prokhorenkova L. et al. CatBoost: Unbiased Boosting with Categorical Features // Advances in Neural Information Processing Systems (NeurIPS). — 2018. — P. 6638–6648.',
  '10. Carbonell J., Goldstein J. The Use of MMR, Diversity-Based Reranking for Reordering Documents and Producing Summaries // ACM SIGIR. — 1998. — P. 335–336.',
  '11. ГОСТ 7.32-2017. Система стандартов по информации, библиотечному и издательскому делу. Отчёт о научно-исследовательской работе. Структура и правила оформления. — М.: Стандартинформ, 2017.',
  '12. Документация библиотеки поиска ближайших соседей FAISS [Электронный ресурс]. — URL: https://faiss.ai (дата обращения: 15.11.2026).',
];

export interface ArchitectureNode {
  id: string;
  stage: 'ingestion' | 'storage' | 'retrieval' | 'ranking' | 'gateway';
  title: string;
  subtitle: string;
  tech: string;
  latencyBudget: string;
  sla: string;
  description: string;
  inputs: string[];
  outputs: string[];
  fallback: string;
}

export const ARCHITECTURE_NODES: ArchitectureNode[] = [
  {
    id: 'kafka',
    stage: 'ingestion',
    title: 'Сбор событий (Telemetry)',
    subtitle: 'Kafka Event Bus',
    tech: 'Apache Kafka · Protobuf',
    latencyBudget: '< 5 мс (async)',
    sla: '99.99% durability',
    description: 'Принимает потоковые события плеера каждые 15 секунд (heartbeat, completion_rate, pause, rating, watchlist) без блокировки UI.',
    inputs: ['Player Web/TV Events', 'Explicit 1-5 Ratings'],
    outputs: ['Topic: cinema.watch.events', 'Topic: cinema.explicit.ratings'],
    fallback: 'Локальная буферизация на клиенте с экспоненциальным backoff при обрыве сети.',
  },
  {
    id: 'clickhouse',
    stage: 'storage',
    title: 'Хранилище истории',
    subtitle: 'ClickHouse + PostgreSQL',
    tech: 'ClickHouse · PostgreSQL 16',
    latencyBudget: 'Batch (1 раз/час)',
    sla: 'RPO < 1 мин',
    description: 'ClickHouse агрегирует миллиарды событий досмотра для обучения ALS/CatBoost. PostgreSQL хранит эталонные метаданные фильмов и права доступа.',
    inputs: ['Kafka Connect Sink', 'CMS Каталог фильмов'],
    outputs: ['Обучающие датасеты Parquet', 'Справочники жанров и тегов'],
    fallback: 'Горячая реплика Read-Replica и снапшоты S3 для восстановления индексов.',
  },
  {
    id: 'kinopoisk_proxy',
    stage: 'ingestion',
    title: 'Шлюз Kinopoisk API',
    subtitle: 'External Metadata & Trailers',
    tech: 'Express Proxy · TTL Cache 15m',
    latencyBudget: '120–350 мс (cached 2 мс)',
    sla: 'Quota-safe · Key in ENV',
    description: 'Безопасно проксирует запросы к kinopoiskapiunofficial.tech с ключом X-API-KEY на сервере, извлекает embed-трейлеры и векторизует импортированные фильмы.',
    inputs: ['GET /api/v1/kinopoisk/search', 'POST /api/v1/kinopoisk/import'],
    outputs: ['Нормализованные Movie DTO', '6D Latent Factors + Trailer URL'],
    fallback: 'Локальный каталог и встроенный Canvas/WebAudio проигрыватель трейлеров.',
  },
  {
    id: 'redis',
    stage: 'storage',
    title: 'Онлайн Feature Store',
    subtitle: 'Redis Cluster',
    tech: 'Redis 7 · Feast',
    latencyBudget: '3 мс',
    sla: '99.98% uptime',
    description: 'Хранит актуальные 64-мерные векторы пользователей, bloom-списки уже просмотренных ID и предрасчитанные фолбэки по странам.',
    inputs: ['Streaming Flink Aggregator', 'Nightly ALS Embeddings'],
    outputs: ['User Latent Vector [64]', 'Seen Movie IDs Set'],
    fallback: 'In-process LRU-кэш в воркерах FastAPI на 5 минут.',
  },
  {
    id: 'retrieval',
    stage: 'retrieval',
    title: 'Этап 1: Генерация кандидатов',
    subtitle: 'FAISS HNSW + Content TF-IDF',
    tech: 'FAISS · SciPy Sparse',
    latencyBudget: '14 мс',
    sla: 'Recall@300 ≥ 94%',
    description: 'Сужает пространство из 50 000 фильмов до 300 наиболее перспективных кандидатов за счёт параллельного ANN-поиска и контентной близости.',
    inputs: ['User Embedding', 'Content Profile Vector'],
    outputs: ['Пул 300 уникальных movie_id', 'Source Tags (ANN / CB / Trend)'],
    fallback: 'Региональный кэш Top-100 популярности + новинки недели.',
  },
  {
    id: 'ranking',
    stage: 'ranking',
    title: 'Этап 2: Ранжирование и MMR',
    subtitle: 'CatBoost Ranker + Rules',
    tech: 'CatBoost · YetiRank',
    latencyBudget: '22 мс',
    sla: 'NDCG@10 ≥ 0.76',
    description: 'Оценивает 42 кросс-признака для 300 кандидатов, вычисляет вероятность досмотра >70%, применяет ценз (18+) и MMR-диверсификацию.',
    inputs: ['300 кандидатов', 'Контекст (Smart TV / Mobile, время)'],
    outputs: ['Отсортированный Top-20', 'Explainability Reason Codes'],
    fallback: 'Взвешенная линейная сумма косинусных скоров без ML-инференса.',
  },
  {
    id: 'gateway',
    stage: 'gateway',
    title: 'API-шлюз рекомендаций',
    subtitle: 'FastAPI + gRPC Gateway',
    tech: 'Python 3.12 · FastAPI · Envoy',
    latencyBudget: '46 мс (итого p99)',
    sla: '3 500 RPS · 99.95%',
    description: 'Единая точка входа для витрины онлайн-кинотеатра. Управляет A/B сплитованием, таймаутами Circuit Breaker (75 мс) и логированием показов.',
    inputs: ['GET /v1/recs/{user_id}', 'gRPC GetRecommendations'],
    outputs: ['JSON/Protobuf Top-K Cards', 'Impression Logs -> Kafka'],
    fallback: 'Circuit Breaker при p99 > 75 мс переключает ответ на Redis Fallback.',
  },
];

export interface ErTable {
  name: string;
  engine: string;
  role: string;
  fields: Array<{ name: string; type: string; key?: 'PK' | 'FK' | 'IDX'; note: string }>;
}

export const ER_SCHEMA_TABLES: ErTable[] = [
  {
    name: 'users',
    engine: 'PostgreSQL 16',
    role: 'Профиль зрителя и параметры подписки',
    fields: [
      { name: 'user_id', type: 'UUID', key: 'PK', note: 'Уникальный идентификатор зрителя' },
      { name: 'country_code', type: 'CHAR(2)', key: 'IDX', note: 'Регион лицензирования' },
      { name: 'subscription_tier', type: 'VARCHAR(16)', note: 'basic | premium | family' },
      { name: 'age_limit', type: 'SMALLINT', note: 'Ограничение родительского контроля' },
      { name: 'created_at', type: 'TIMESTAMPTZ', note: 'Дата регистрации (для Cold Start)' },
    ],
  },
  {
    name: 'movies',
    engine: 'PostgreSQL 16',
    role: 'Метаданные единицы медиаконтента',
    fields: [
      { name: 'movie_id', type: 'UUID', key: 'PK', note: 'Идентификатор фильма/сериала' },
      { name: 'title', type: 'VARCHAR(255)', note: 'Локализованное название' },
      { name: 'release_year', type: 'SMALLINT', key: 'IDX', note: 'Год релиза (для признака свежести)' },
      { name: 'duration_sec', type: 'INTEGER', note: 'Хронометраж в секундах' },
      { name: 'director_id', type: 'UUID', key: 'FK', note: 'Ссылка на персону режиссёра' },
      { name: 'imdb_rating', type: 'NUMERIC(3,1)', note: 'Базовый внешний рейтинг качества' },
    ],
  },
  {
    name: 'movie_tags',
    engine: 'PostgreSQL 16',
    role: 'Связь фильмов с жанрами и семантическими тегами',
    fields: [
      { name: 'movie_id', type: 'UUID', key: 'PK', note: 'FK -> movies.movie_id' },
      { name: 'tag_id', type: 'INTEGER', key: 'PK', note: 'FK -> tags.tag_id' },
      { name: 'tfidf_weight', type: 'REAL', note: 'Нормализованный вес тега в профиле фильма' },
    ],
  },
  {
    name: 'ratings_explicit',
    engine: 'PostgreSQL 16',
    role: 'Явные оценки зрителей от 1 до 5',
    fields: [
      { name: 'user_id', type: 'UUID', key: 'PK', note: 'FK -> users.user_id' },
      { name: 'movie_id', type: 'UUID', key: 'PK', note: 'FK -> movies.movie_id' },
      { name: 'rating', type: 'SMALLINT', note: 'CHECK (rating BETWEEN 1 AND 5)' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', key: 'IDX', note: 'Время последней оценки' },
    ],
  },
  {
    name: 'watch_events',
    engine: 'ClickHouse',
    role: 'Высокочастотный лог неявных откликов плеера',
    fields: [
      { name: 'event_id', type: 'UUID', key: 'PK', note: 'Идентификатор события' },
      { name: 'user_id', type: 'UUID', key: 'IDX', note: 'Ключ сортировки MergeTree' },
      { name: 'movie_id', type: 'UUID', key: 'IDX', note: 'Просматриваемый объект' },
      { name: 'watch_ratio', type: 'Float32', note: 'Доля досмотра (0.00 .. 1.00)' },
      { name: 'device_type', type: 'LowCardinality(String)', note: 'smart_tv | web | ios | android' },
      { name: 'event_ts', type: 'DateTime64(3)', key: 'IDX', note: 'Временная метка события' },
    ],
  },
  {
    name: 'online_features',
    engine: 'Redis Cluster',
    role: 'Низколатентное хранилище векторов и кэша',
    fields: [
      { name: 'user:{id}:svd', type: 'BYTEA (Float32[64])', key: 'PK', note: 'Латентный вектор интересов' },
      { name: 'user:{id}:seen', type: 'Redis Set', note: 'Исключение просмотренных картин' },
      { name: 'movie:{id}:sim', type: 'Redis ZSET', note: 'Топ-50 ближайших аналогов Item-Item' },
    ],
  },
];

export interface BenchmarkMetricRow {
  model: string;
  shortName: string;
  isProposed?: boolean;
  metricsByK: {
    5: { precision: number; recall: number; ndcg: number; map: number };
    10: { precision: number; recall: number; ndcg: number; map: number };
    20: { precision: number; recall: number; ndcg: number; map: number };
  };
  coverage: number; // %
  p99LatencyMs: number;
}

export const OFFLINE_BENCHMARKS: BenchmarkMetricRow[] = [
  {
    model: 'MostPopular (Топ каталога)',
    shortName: 'Popular',
    metricsByK: {
      5: { precision: 0.168, recall: 0.062, ndcg: 0.294, map: 0.121 },
      10: { precision: 0.142, recall: 0.098, ndcg: 0.318, map: 0.135 },
      20: { precision: 0.115, recall: 0.141, ndcg: 0.342, map: 0.144 },
    },
    coverage: 4.2,
    p99LatencyMs: 6,
  },
  {
    model: 'Content-Based (TF-IDF Cosine)',
    shortName: 'TF-IDF',
    metricsByK: {
      5: { precision: 0.246, recall: 0.112, ndcg: 0.511, map: 0.214 },
      10: { precision: 0.218, recall: 0.164, ndcg: 0.542, map: 0.238 },
      20: { precision: 0.184, recall: 0.228, ndcg: 0.569, map: 0.251 },
    },
    coverage: 48.6,
    p99LatencyMs: 18,
  },
  {
    model: 'Item-Item CF (Cosine k-NN)',
    shortName: 'Item-CF',
    metricsByK: {
      5: { precision: 0.298, recall: 0.145, ndcg: 0.588, map: 0.267 },
      10: { precision: 0.264, recall: 0.205, ndcg: 0.619, map: 0.292 },
      20: { precision: 0.219, recall: 0.274, ndcg: 0.641, map: 0.308 },
    },
    coverage: 31.4,
    p99LatencyMs: 34,
  },
  {
    model: 'Implicit ALS (k=64 факторов)',
    shortName: 'ALS',
    metricsByK: {
      5: { precision: 0.331, recall: 0.169, ndcg: 0.618, map: 0.295 },
      10: { precision: 0.295, recall: 0.241, ndcg: 0.646, map: 0.324 },
      20: { precision: 0.248, recall: 0.318, ndcg: 0.672, map: 0.341 },
    },
    coverage: 38.9,
    p99LatencyMs: 22,
  },
  {
    model: 'Hybrid Two-Stage (Проект)',
    shortName: 'Hybrid',
    isProposed: true,
    metricsByK: {
      5: { precision: 0.394, recall: 0.214, ndcg: 0.738, map: 0.362 },
      10: { precision: 0.352, recall: 0.298, ndcg: 0.764, map: 0.398 },
      20: { precision: 0.296, recall: 0.389, ndcg: 0.789, map: 0.419 },
    },
    coverage: 57.3,
    p99LatencyMs: 46,
  },
];
