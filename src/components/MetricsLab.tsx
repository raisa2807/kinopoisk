import { useState } from 'react';
import { BarChart3, Play } from 'lucide-react';
import { fetchOfflineEval } from '../api/cinemaClient';
import { OFFLINE_BENCHMARKS } from '../data/courseworkContent';
import type { OfflineEvalModelResult } from '../shared/types';

type CutoffK = 5 | 10 | 20;
type ChartMetricKey = 'ndcg' | 'precision' | 'recall' | 'map';

const METRIC_LABELS: Record<ChartMetricKey, string> = {
  ndcg: 'NDCG@K (качество ранжирования)',
  precision: 'Precision@K (точность выдачи)',
  recall: 'Recall@K (полнота охвата интересов)',
  map: 'MAP@K (средняя точность)',
};

export function MetricsLab() {
  const [cutoffK, setCutoffK] = useState<CutoffK>(10);
  const [activeMetric, setActiveMetric] = useState<ChartMetricKey>('ndcg');

  // Live Server Leave-One-Out Evaluation State
  const [liveEvalK, setLiveEvalK] = useState<number>(5);
  const [liveEvalResults, setLiveEvalResults] = useState<OfflineEvalModelResult[] | null>(null);
  const [runningLiveEval, setRunningLiveEval] = useState(false);

  const handleRunLiveEval = async () => {
    setRunningLiveEval(true);
    try {
      const res = await fetchOfflineEval(liveEvalK);
      setLiveEvalResults(res.results);
    } finally {
      setRunningLiveEval(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-8 lg:px-10 lg:py-10">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end dark:border-slate-800">
        <div>
          <div className="text-xs font-medium text-blue-700 dark:text-[#F2B705]">
            Оценка качества и валидация модуля
          </div>
          <h1 className="mt-1 font-editorial text-3xl font-semibold text-slate-900 text-balance dark:text-slate-50">
            Метрики качества и онлайн-тестирование
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Запустите живую Leave-One-Out кросс-валидацию на сервере или изучите сравнительные
            бенчмарки и модель A/B-эффекта из курсовой работы.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Порог отсечения:
          </span>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
            {([5, 10, 20] as CutoffK[]).map(k => (
              <button
                key={k}
                type="button"
                onClick={() => setCutoffK(k)}
                className={`rounded-md px-3 py-1.5 font-mono-code text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  cutoffK === k
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                @{k}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Server Leave-One-Out Evaluation */}
      <section className="mb-10 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111218]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-xs font-medium text-blue-700 dark:text-[#F2B705]">
              Реальный расчёт на бэкенде · GET /api/v1/offline-eval
            </div>
            <h2 className="mt-1 font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
              Живая Leave-One-Out валидация алгоритмов на матрице 24 зрителей
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <select
              value={liveEvalK}
              onChange={e => setLiveEvalK(Number(e.target.value))}
              aria-label="K для живой валидации"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-code text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value={3}>Top-3</option>
              <option value={5}>Top-5</option>
              <option value={8}>Top-8</option>
            </select>
            <button
              type="button"
              onClick={() => void handleRunLiveEval()}
              disabled={runningLiveEval}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{runningLiveEval ? 'Вычисление...' : 'Запустить оценку на сервере'}</span>
            </button>
          </div>
        </div>

        {liveEvalResults ? (
          <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <th className="px-4 py-2.5 font-semibold">Модель (серверный расчёт)</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Precision@{liveEvalK}</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Recall@{liveEvalK}</th>
                  <th className="px-3 py-2.5 text-right font-semibold">NDCG@{liveEvalK}</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Охват каталога</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Ср. время (мс)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {liveEvalResults.map(r => (
                  <tr
                    key={r.model}
                    className={
                      r.isProposed
                        ? 'bg-blue-50/60 font-semibold dark:bg-blue-950/30'
                        : ''
                    }
                  >
                    <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100">{r.model}</td>
                    <td className="px-3 py-2.5 text-right font-mono-code tabular-nums">
                      {r.precisionAtK.toFixed(3)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-code tabular-nums">
                      {r.recallAtK.toFixed(3)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-code tabular-nums text-blue-700 dark:text-[#F2B705]">
                      {r.ndcgAtK.toFixed(3)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-code tabular-nums">
                      {r.coveragePct.toFixed(1)}%
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-code tabular-nums text-slate-500">
                      {r.avgLatencyMs.toFixed(2)} мс
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            Нажмите кнопку выше, чтобы сервер скрыл по одному релевантному фильму у каждого
            исторического зрителя и в реальном времени измерил способность алгоритмов восстановить
            скрытый фильм в Top-{liveEvalK}.
          </p>
        )}
      </section>

      {/* Offline Metrics Chart & Table */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-[#111218]">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-blue-700 dark:text-[#F2B705]" />
              <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
                Сравнение моделей (Temporal Split K = {cutoffK})
              </h2>
            </div>
            <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-950">
              {(Object.keys(METRIC_LABELS) as ChartMetricKey[]).map(key => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveMetric(key)}
                  className={`rounded-md px-2.5 py-1 font-mono-code text-xs font-medium uppercase whitespace-nowrap shrink-0 transition-colors ${
                    activeMetric === key
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-50'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            {METRIC_LABELS[activeMetric]}
          </div>

          <div className="space-y-4">
            {OFFLINE_BENCHMARKS.map(row => {
              const val = row.metricsByK[cutoffK][activeMetric];
              const pct = Math.min(100, Math.round((val / 0.85) * 100));
              return (
                <div key={row.model}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span
                      className={
                        row.isProposed
                          ? 'font-semibold text-blue-700 dark:text-[#F2B705]'
                          : 'font-medium text-slate-700 dark:text-slate-300'
                      }
                    >
                      {row.model}
                    </span>
                    <span className="font-mono-code font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {val.toFixed(3)}
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        row.isProposed
                          ? 'bg-blue-700 dark:bg-blue-500'
                          : 'bg-slate-400 dark:bg-slate-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-6 dark:border-slate-800 dark:bg-[#111218]">
          <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
              Сводная таблица офлайн-метрик (K = {cutoffK})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Эталонные значения тестовой выборки из Главы 3 курсовой работы.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <th className="px-4 py-3 font-semibold">Модель</th>
                  <th className="px-3 py-3 text-right font-semibold">Prec@{cutoffK}</th>
                  <th className="px-3 py-3 text-right font-semibold">Rec@{cutoffK}</th>
                  <th className="px-3 py-3 text-right font-semibold">NDCG@{cutoffK}</th>
                  <th className="px-3 py-3 text-right font-semibold">Охват</th>
                  <th className="px-4 py-3 text-right font-semibold">p99</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {OFFLINE_BENCHMARKS.map(row => {
                  const m = row.metricsByK[cutoffK];
                  return (
                    <tr
                      key={row.model}
                      className={
                        row.isProposed
                          ? 'bg-blue-50/50 font-semibold dark:bg-blue-950/25'
                          : 'hover:bg-slate-50/60 dark:hover:bg-slate-900/40'
                      }
                    >
                      <td className="px-4 py-3 text-slate-900 dark:text-slate-100">
                        {row.shortName}
                        {row.isProposed && (
                          <span className="ml-1.5 text-[11px] font-medium text-blue-700 dark:text-[#F2B705]">
                            (проект)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-code tabular-nums text-slate-700 dark:text-slate-300">
                        {m.precision.toFixed(3)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-code tabular-nums text-slate-700 dark:text-slate-300">
                        {m.recall.toFixed(3)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-code tabular-nums text-slate-900 dark:text-slate-100">
                        {m.ndcg.toFixed(3)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-code tabular-nums text-slate-700 dark:text-slate-300">
                        {row.coverage.toFixed(1)}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono-code tabular-nums text-slate-600 dark:text-slate-400">
                        {row.p99LatencyMs} мс
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
