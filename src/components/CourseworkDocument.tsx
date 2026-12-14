import { useState } from 'react';
import { Check, Copy, Download, Edit3, FileText, Play, Printer, RotateCcw } from 'lucide-react';
import {
  COURSEWORK_BIBLIOGRAPHY,
  COURSEWORK_CHAPTERS,
  COURSEWORK_CONCLUSION,
  COURSEWORK_INTRO,
  CourseworkSection,
  DEFAULT_TITLE_META,
  TitlePageMeta,
} from '../data/courseworkContent';

interface CourseworkDocumentProps {
  titleMeta: TitlePageMeta;
  onUpdateTitleMeta: (next: TitlePageMeta) => void;
  onExportWord: () => void;
  onGoToSimulator: () => void;
}

export function CourseworkDocument({
  titleMeta,
  onUpdateTitleMeta,
  onExportWord,
  onGoToSimulator,
}: CourseworkDocumentProps) {
  const [editingMeta, setEditingMeta] = useState(false);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  const handleCopyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodeId(id);
      setTimeout(() => setCopiedCodeId(null), 1800);
    } catch {
      // Clipboard API unavailable in restricted frame
    }
  };

  const renderSection = (section: CourseworkSection, isRootSection = false) => (
    <article
      key={section.id}
      id={section.id}
      className="scroll-mt-24 border-b border-slate-200/80 py-8 last:border-b-0 dark:border-slate-800/80"
    >
      <header className="mb-5">
        {!isRootSection && (
          <div className="mb-1.5 text-xs font-medium tracking-wide text-blue-700 dark:text-[#F2B705]">
            Раздел {section.number}
          </div>
        )}
        <h3 className="font-editorial text-2xl font-semibold leading-snug text-slate-900 text-balance dark:text-slate-50">
          {isRootSection ? section.title : `${section.number}. ${section.title}`}
        </h3>
      </header>

      <div className="space-y-4 text-[15.5px] leading-[1.75] text-slate-700 dark:text-slate-300">
        {section.paragraphs.map((para, idx) => (
          <p
            key={idx}
            className={
              isRootSection && idx === 0 && section.id === 'intro'
                ? 'first-letter:font-editorial first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-5xl first-letter:font-semibold first-letter:leading-none first-letter:text-slate-900 dark:first-letter:text-slate-100'
                : ''
            }
          >
            {para}
          </p>
        ))}
      </div>

      {section.bullets && section.bullets.length > 0 && (
        <ul className="mt-5 space-y-2.5 border-t border-b border-slate-200 py-4 text-[15px] leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-300">
          {section.bullets.map((b, idx) => (
            <li key={idx} className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
              <span className="font-semibold text-slate-900 shrink-0 dark:text-slate-100">
                {b.lead}:
              </span>
              <span>{b.text}</span>
            </li>
          ))}
        </ul>
      )}

      {section.formulas && section.formulas.length > 0 && (
        <div className="mt-6 space-y-4">
          {section.formulas.map((f, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-slate-200 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <code className="font-mono-code text-sm font-medium text-slate-900 dark:text-slate-100">
                  {f.expression}
                </code>
                <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0 dark:text-slate-400">
                  {f.label}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {f.explanation}
              </p>
            </div>
          ))}
        </div>
      )}

      {section.table && (
        <div className="mt-7">
          <div className="mb-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
            {section.table.caption}
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900">
                  {section.table.headers.map((h, i) => (
                    <th
                      key={i}
                      className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-[#0B0F19]">
                {section.table.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-4 py-3 align-top leading-relaxed ${
                          cIdx === 0
                            ? 'font-medium text-slate-900 dark:text-slate-100'
                            : 'text-slate-600 tabular-nums dark:text-slate-300'
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section.codeBlock && (
        <div className="mt-7 overflow-hidden rounded-lg border border-slate-200 bg-slate-950 dark:border-slate-800">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-4 py-2.5">
            <span className="truncate text-xs font-medium text-slate-300">
              {section.codeBlock.title}
            </span>
            <button
              type="button"
              onClick={() => handleCopyCode(section.id, section.codeBlock!.code)}
              className="no-print inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
            >
              {copiedCodeId === section.id ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Скопировано</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Копировать</span>
                </>
              )}
            </button>
          </div>
          <pre className="overflow-x-auto p-4 font-mono-code text-[12.5px] leading-relaxed text-slate-100">
            <code>{section.codeBlock.code}</code>
          </pre>
        </div>
      )}
    </article>
  );

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-8 lg:px-10 lg:py-12">
      {/* Editorial Hero Split (ignored in print) */}
      <section className="no-print mb-12 grid grid-cols-1 items-stretch gap-8 border-b border-slate-200 pb-12 lg:grid-cols-12 dark:border-slate-800">
        <div className="flex flex-col justify-between gap-6 lg:col-span-7">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Курсовой проект</span>
              <span aria-hidden="true">·</span>
              <span>ГОСТ 7.32-2017</span>
              <span aria-hidden="true">·</span>
              <span>Дисциплина «{titleMeta.discipline}»</span>
            </div>
            <h1 className="font-editorial text-3xl font-semibold leading-[1.15] tracking-tight text-slate-900 text-balance sm:text-4xl lg:text-5xl dark:text-slate-50">
              {titleMeta.topic}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              Полная пояснительная записка с математическим аппаратом (Item-Item CF, Implicit ALS,
              TF-IDF, MMR), двухэтапной микросервисной архитектурой и интерактивным стендом
              ранжирования.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onGoToSimulator}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Play className="h-4 w-4" />
              <span>Открыть кинотеатр</span>
            </button>
            <button
              type="button"
              onClick={onExportWord}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-4 w-4" />
              <span>Скачать Word (.doc)</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              <span>Печать / PDF</span>
            </button>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 lg:col-span-5 dark:border-slate-800">
          <img
            src="/src/assets/images/cinema_hero_screening_1796715471253.jpg"
            alt="Проекционная комната современного онлайн-кинотеатра"
            referrerPolicy="no-referrer"
            className="h-64 w-full object-cover lg:h-full"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 text-white">
            <div className="text-xs font-medium text-slate-300">Архитектурный ориентир</div>
            <div className="mt-1 text-sm font-medium leading-snug text-slate-100">
              Двухэтапный конвейер: FAISS ANN Retrieval → CatBoost Ranker → MMR-диверсификация
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 4-column KPI strip below hero split */}
      <section className="no-print mb-12 grid grid-cols-2 gap-4 border-b border-slate-200 pb-10 lg:grid-cols-4 dark:border-slate-800">
        <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Качество ранжирования (NDCG@10)
          </div>
          <div className="mt-2 font-mono-code text-2xl font-semibold text-slate-900 tabular-nums dark:text-slate-50">
            0,764
          </div>
          <div className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
            +18,2% относительно Implicit ALS
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Время отклика (p99 Latency)
          </div>
          <div className="mt-2 font-mono-code text-2xl font-semibold text-slate-900 tabular-nums dark:text-slate-50">
            46 мс
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            В рамках SLA ≤ 80 мс при 3 500 RPS
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Охват каталога (Coverage)
          </div>
          <div className="mt-2 font-mono-code text-2xl font-semibold text-slate-900 tabular-nums dark:text-slate-50">
            57,3%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Борьба с эффектом длинного хвоста
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Прогноз прироста CTR (A/B)
          </div>
          <div className="mt-2 font-mono-code text-2xl font-semibold text-slate-900 tabular-nums dark:text-slate-50">
            +14,6%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Оценка по модели 500 000 MAU
          </div>
        </div>
      </section>

      {/* Main 2-column reading canvas: Sticky TOC Sidebar + Coursework Paper */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <aside className="no-print lg:col-span-3">
          <div className="sticky top-24 space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-900 dark:text-slate-100">
                <FileText className="h-4 w-4 text-blue-700 dark:text-[#F2B705]" />
                <span>Содержание работы</span>
              </div>
              <nav aria-label="Оглавление курсовой работы" className="space-y-1.5 text-sm">
                <a
                  href="#title-page"
                  className="block py-1 text-slate-600 transition-colors hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-400"
                >
                  Титульный лист (ГОСТ)
                </a>
                <a
                  href="#intro"
                  className="block py-1 font-medium text-slate-800 transition-colors hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-400"
                >
                  Введение
                </a>
                {COURSEWORK_CHAPTERS.map(ch => (
                  <div key={ch.id} className="pt-2">
                    <a
                      href={`#${ch.id}`}
                      className="block py-1 font-semibold text-slate-900 transition-colors hover:text-blue-700 dark:text-slate-100 dark:hover:text-blue-400"
                    >
                      {ch.index}. {ch.title}
                    </a>
                    <div className="mt-1 space-y-1 pl-3">
                      {ch.sections.map(sec => (
                        <a
                          key={sec.id}
                          href={`#${sec.id}`}
                          className="block py-0.5 text-xs leading-snug text-slate-500 transition-colors hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-400"
                        >
                          {sec.number} {sec.title}
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="pt-2">
                  <a
                    href="#conclusion"
                    className="block py-1 font-medium text-slate-800 transition-colors hover:text-blue-700 dark:text-slate-200 dark:hover:text-blue-400"
                  >
                    Заключение
                  </a>
                  <a
                    href="#bibliography"
                    className="block py-1 text-slate-600 transition-colors hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-400"
                  >
                    Список источников (12)
                  </a>
                </div>
              </nav>
            </div>
          </div>
        </aside>

        {/* Main Academic Manuscript */}
        <main className="lg:col-span-9">
          {/* GOST Title Page Card */}
          <section
            id="title-page"
            className="print-break-after mb-10 rounded-xl border border-slate-200 bg-white p-8 sm:p-12 dark:border-slate-800 dark:bg-[#111218]"
          >
            <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Титульный лист · Формат А4 для экспорта и печати
              </span>
              <button
                type="button"
                onClick={() => setEditingMeta(prev => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{editingMeta ? 'Скрыть редактор' : 'Заполнить свои данные'}</span>
              </button>
            </div>

            {editingMeta && (
              <div className="no-print mb-8 rounded-lg border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Персонализация титульного листа
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateTitleMeta(DEFAULT_TITLE_META)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Сбросить</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                      Учебное заведение (ВУЗ)
                    </span>
                    <input
                      type="text"
                      value={titleMeta.university}
                      onChange={e => onUpdateTitleMeta({ ...titleMeta, university: e.target.value })}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                      Кафедра
                    </span>
                    <input
                      type="text"
                      value={titleMeta.department}
                      onChange={e => onUpdateTitleMeta({ ...titleMeta, department: e.target.value })}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                      ФИО студента
                    </span>
                    <input
                      type="text"
                      value={titleMeta.studentName}
                      onChange={e => onUpdateTitleMeta({ ...titleMeta, studentName: e.target.value })}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                      Группа
                    </span>
                    <input
                      type="text"
                      value={titleMeta.studentGroup}
                      onChange={e => onUpdateTitleMeta({ ...titleMeta, studentGroup: e.target.value })}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                      Научный руководитель
                    </span>
                    <input
                      type="text"
                      value={titleMeta.supervisorName}
                      onChange={e => onUpdateTitleMeta({ ...titleMeta, supervisorName: e.target.value })}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs">
                      <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                        Город
                      </span>
                      <input
                        type="text"
                        value={titleMeta.city}
                        onChange={e => onUpdateTitleMeta({ ...titleMeta, city: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                        Год
                      </span>
                      <input
                        type="text"
                        value={titleMeta.year}
                        onChange={e => onUpdateTitleMeta({ ...titleMeta, year: e.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Formal Title Page Rendering */}
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-400">
                {titleMeta.ministry}
              </p>
              <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                {titleMeta.university}
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {titleMeta.department}
              </p>

              <div className="my-12">
                <div className="font-editorial text-2xl font-bold tracking-wide text-slate-900 dark:text-slate-50">
                  КУРСОВАЯ РАБОТА
                </div>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  по дисциплине «{titleMeta.discipline}»
                </p>
                <p className="mt-6 font-editorial text-xl font-semibold text-slate-900 text-balance dark:text-slate-100">
                  Тема: «{titleMeta.topic}»
                </p>
              </div>

              <div className="ml-auto max-w-xs space-y-4 text-left text-sm text-slate-700 dark:text-slate-300">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Выполнил:
                  </div>
                  <div>студент группы {titleMeta.studentGroup}</div>
                  <div>{titleMeta.studentName}</div>
                </div>
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Научный руководитель:
                  </div>
                  <div>{titleMeta.supervisorName}</div>
                </div>
              </div>

              <div className="mt-14 text-sm font-medium text-slate-700 dark:text-slate-300">
                {titleMeta.city} — {titleMeta.year}
              </div>
            </div>
          </section>

          {/* Main Coursework Prose */}
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-4 sm:px-10 dark:border-slate-800 dark:bg-[#111218]">
            {renderSection(COURSEWORK_INTRO, true)}

            {COURSEWORK_CHAPTERS.map(chapter => (
              <section key={chapter.id} id={chapter.id} className="print-break-after scroll-mt-24 pt-10">
                <div className="mb-2 border-b border-slate-200 pb-5 dark:border-slate-800">
                  <div className="text-xs font-semibold tracking-wider text-blue-700 dark:text-[#F2B705]">
                    {chapter.index}
                  </div>
                  <h2 className="mt-1.5 font-editorial text-3xl font-semibold text-slate-900 text-balance dark:text-slate-50">
                    {chapter.title}
                  </h2>
                  {chapter.marginNote && (
                    <p className="mt-3 text-sm italic text-slate-500 dark:text-slate-400">
                      {chapter.marginNote}
                    </p>
                  )}
                </div>

                <div>{chapter.sections.map(sec => renderSection(sec, false))}</div>
              </section>
            ))}

            {renderSection(COURSEWORK_CONCLUSION, true)}

            {/* Bibliography */}
            <section id="bibliography" className="scroll-mt-24 py-8">
              <h3 className="font-editorial text-2xl font-semibold text-slate-900 dark:text-slate-50">
                Список использованных источников
              </h3>
              <ol className="mt-5 space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {COURSEWORK_BIBLIOGRAPHY.map((ref, idx) => (
                  <li key={idx} className="tabular-nums">
                    {ref}
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
