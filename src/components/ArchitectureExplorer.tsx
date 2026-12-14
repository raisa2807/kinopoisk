import { useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Database, Layers, Server, ShieldAlert } from 'lucide-react';
import { ARCHITECTURE_NODES, ER_SCHEMA_TABLES } from '../data/courseworkContent';

const SQL_DDL_PREVIEW = `CREATE TABLE movies (
  movie_id UUID PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  release_year SMALLINT NOT NULL,
  duration_sec INTEGER NOT NULL,
  director_id UUID REFERENCES directors(director_id),
  imdb_rating NUMERIC(3,1)
);

CREATE TABLE ratings_explicit (
  user_id UUID REFERENCES users(user_id) ON DELETE CASCADE,
  movie_id UUID REFERENCES movies(movie_id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, movie_id)
);

CREATE INDEX idx_ratings_user_recent ON ratings_explicit (user_id, updated_at DESC);`;

export function ArchitectureExplorer() {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('retrieval');
  const [simulateOutage, setSimulateOutage] = useState<boolean>(false);
  const [selectedTableName, setSelectedTableName] = useState<string>('movies');
  const [showDdl, setShowDdl] = useState<boolean>(false);

  const selectedNode =
    ARCHITECTURE_NODES.find(n => n.id === selectedNodeId) ?? ARCHITECTURE_NODES[0];
  const selectedTable =
    ER_SCHEMA_TABLES.find(t => t.name === selectedTableName) ?? ER_SCHEMA_TABLES[0];

  const isNodeDegraded = simulateOutage && (selectedNode.id === 'ranking' || selectedNode.id === 'retrieval');

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-8 lg:px-10 lg:py-10">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end dark:border-slate-800">
        <div>
          <div className="text-xs font-medium text-blue-700 dark:text-[#F2B705]">
            Раздел 2 курсовой работы · Системный дизайн
          </div>
          <h1 className="mt-1 font-editorial text-3xl font-semibold text-slate-900 text-balance dark:text-slate-50">
            Архитектура конвейера и модель данных
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Нажмите на любой узел двухэтапного конвейера или таблицу базы данных, чтобы изучить
            бюджет задержек, стек технологий, контракты данных и стратегию отказа.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSimulateOutage(prev => !prev)}
          className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            simulateOutage
              ? 'border-amber-600 bg-amber-600 text-white hover:bg-amber-700'
              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <ShieldAlert className="h-4 w-4" />
          <span>{simulateOutage ? 'Отключить сбой ML-ранжировщика' : 'Смоделировать отказ Stage 2'}</span>
        </button>
      </div>

      {/* Outage banner with explicit icon + text label */}
      {simulateOutage && (
        <div className="mb-6 flex flex-col justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 sm:flex-row sm:items-center dark:border-amber-800 dark:bg-amber-950/50">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
            <div>
              <div className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                Активен режим Graceful Degradation (Таймаут Circuit Breaker &gt; 75 мс)
              </div>
              <p className="mt-0.5 text-xs text-amber-900/90 dark:text-amber-200/90">
                FastAPI-шлюз изолирует перегруженный CatBoost Ranker и за 4 мс отдаёт
                предрассчитанную подборку из Redis Cluster без возврата ошибки пользователю.
              </p>
            </div>
          </div>
          <span className="font-mono-code text-xs font-semibold text-amber-900 whitespace-nowrap shrink-0 dark:text-amber-200">
            SLA Fallback: 4 мс
          </span>
        </div>
      )}

      {/* Interactive Microservices Pipeline Diagram */}
      <section aria-labelledby="pipeline-heading" className="mb-12">
        <div className="mb-4 flex items-center justify-between">
          <h2
            id="pipeline-heading"
            className="font-editorial text-2xl font-semibold text-slate-900 dark:text-slate-50"
          >
            Топология двухэтапного модуля (3 500 RPS · SLA ≤ 80 мс)
          </h2>
          <span className="font-mono-code text-xs text-slate-500 tabular-nums dark:text-slate-400">
            Суммарный p99: {simulateOutage ? '4 мс (Fallback)' : '46 мс'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Interactive Node Topology */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7 xl:grid-cols-3">
            {ARCHITECTURE_NODES.map((node, index) => {
              const isSelected = node.id === selectedNodeId;
              const isBypassed =
                simulateOutage && (node.id === 'retrieval' || node.id === 'ranking');
              const isFallbackActive =
                simulateOutage && (node.id === 'redis' || node.id === 'gateway');

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 shadow-sm dark:border-blue-500 dark:bg-blue-950/30'
                      : isBypassed
                      ? 'border-amber-300 bg-amber-50/40 opacity-70 dark:border-amber-800 dark:bg-amber-950/20'
                      : isFallbackActive
                      ? 'border-emerald-500/70 bg-emerald-50/40 dark:border-emerald-700 dark:bg-emerald-950/20'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono-code">
                      <span className="text-slate-400">0{index + 1}</span>
                      <span
                        className={
                          isBypassed
                            ? 'font-semibold text-amber-700 dark:text-amber-400'
                            : isFallbackActive
                            ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                            : 'text-blue-700 dark:text-[#F2B705]'
                        }
                      >
                        {isBypassed ? 'Изолирован' : isFallbackActive ? 'Fallback Активен' : node.latencyBudget}
                      </span>
                    </div>
                    <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {node.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {node.subtitle}
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] font-mono-code text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <span className="truncate">{node.tech}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Node Inspector Panel */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#111218]">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-[#F2B705]">
                  <Server className="h-3.5 w-3.5" />
                  <span>Инспектор компонента</span>
                </div>
                <h3 className="mt-1 font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
                  {selectedNode.title}
                </h3>
                <div className="mt-0.5 font-mono-code text-xs text-slate-500 dark:text-slate-400">
                  {selectedNode.tech}
                </div>
              </div>
              <div className="text-right font-mono-code text-xs tabular-nums">
                <div className="text-slate-400">SLA / Бюджет</div>
                <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                  {selectedNode.latencyBudget}
                </div>
                <div className="text-slate-500 dark:text-slate-400">{selectedNode.sla}</div>
              </div>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                {selectedNode.description}
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Входные потоки
                  </div>
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {selectedNode.inputs.map((inp, idx) => (
                      <li key={idx}>· {inp}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Выходные данные
                  </div>
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {selectedNode.outputs.map((out, idx) => (
                      <li key={idx}>· {out}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div
                className={`rounded-lg border p-3.5 text-xs ${
                  isNodeDegraded
                    ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  {isNodeDegraded ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                  <span>Механизм деградации (Fallback):</span>
                </div>
                <p className="mt-1 leading-relaxed">{selectedNode.fallback}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ER-Schema & Storage Explorer */}
      <section aria-labelledby="er-heading" className="border-t border-slate-200 pt-10 dark:border-slate-800">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="er-heading"
              className="font-editorial text-2xl font-semibold text-slate-900 dark:text-slate-50"
            >
              Логическая модель данных (Polyglot Persistence)
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Разделение нагрузки между PostgreSQL 16 (транзакции), ClickHouse (события) и Redis 7 (онлайн-векторы).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowDdl(prev => !prev)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{showDdl ? 'Скрыть SQL DDL' : 'Показать SQL DDL'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Table List */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            {ER_SCHEMA_TABLES.map(tbl => {
              const active = tbl.name === selectedTableName;
              return (
                <button
                  key={tbl.name}
                  type="button"
                  onClick={() => setSelectedTableName(tbl.name)}
                  className={`flex items-center justify-between rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Database className="h-3.5 w-3.5 text-blue-700 dark:text-[#F2B705]" />
                      <span className="font-mono-code text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {tbl.name}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {tbl.role}
                    </div>
                  </div>
                  <span className="font-mono-code text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                    {tbl.engine}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Table Fields */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/50">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div>
                  <span className="font-mono-code text-base font-semibold text-slate-900 dark:text-slate-50">
                    {selectedTable.name}
                  </span>
                  <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                    · {selectedTable.engine}
                  </span>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Полей: {selectedTable.fields.length}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                      <th className="px-5 py-2.5 font-semibold">Атрибут</th>
                      <th className="px-5 py-2.5 font-semibold">Тип данных</th>
                      <th className="px-5 py-2.5 font-semibold">Ключ</th>
                      <th className="px-5 py-2.5 font-semibold">Назначение</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedTable.fields.map(field => (
                      <tr key={field.name}>
                        <td className="px-5 py-3 font-mono-code text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {field.name}
                        </td>
                        <td className="px-5 py-3 font-mono-code text-xs text-slate-600 dark:text-slate-400">
                          {field.type}
                        </td>
                        <td className="px-5 py-3 font-mono-code text-xs font-semibold text-blue-700 dark:text-[#F2B705]">
                          {field.key ?? '—'}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                          {field.note}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {showDdl && (
              <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-slate-800">
                <div className="border-b border-slate-800 px-4 py-2 text-xs font-medium text-slate-400">
                  Фрагмент миграции PostgreSQL (schema.sql)
                </div>
                <pre className="overflow-x-auto p-4 font-mono-code text-xs leading-relaxed text-slate-100">
                  <code>{SQL_DDL_PREVIEW}</code>
                </pre>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
