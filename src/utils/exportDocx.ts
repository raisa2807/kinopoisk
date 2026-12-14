import {
  COURSEWORK_BIBLIOGRAPHY,
  COURSEWORK_CHAPTERS,
  COURSEWORK_CONCLUSION,
  COURSEWORK_INTRO,
  CourseworkSection,
  TitlePageMeta,
} from '../data/courseworkContent';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSectionHtml(section: CourseworkSection, isMajorChapterSection = false): string {
  const parts: string[] = [];
  const headingTag = isMajorChapterSection ? 'h1' : 'h2';
  const headingPrefix =
    section.number === 'Введение' || section.number === 'Заключение'
      ? ''
      : `${escapeHtml(section.number)} `;

  parts.push(`<${headingTag}>${headingPrefix}${escapeHtml(section.title)}</${headingTag}>`);

  for (const p of section.paragraphs) {
    parts.push(`<p class="body-para">${escapeHtml(p)}</p>`);
  }

  if (section.bullets && section.bullets.length > 0) {
    parts.push('<ul>');
    for (const b of section.bullets) {
      parts.push(`<li><strong>${escapeHtml(b.lead)}:</strong> ${escapeHtml(b.text)}</li>`);
    }
    parts.push('</ul>');
  }

  if (section.formulas && section.formulas.length > 0) {
    for (const f of section.formulas) {
      parts.push(`
        <div class="formula-box">
          <div class="formula-expr">${escapeHtml(f.expression)}</div>
          <div class="formula-label">${escapeHtml(f.label)}</div>
        </div>
        <p class="no-indent">${escapeHtml(f.explanation)}</p>
      `);
    }
  }

  if (section.table) {
    parts.push(`<p class="table-caption">${escapeHtml(section.table.caption)}</p>`);
    parts.push('<table><thead><tr>');
    for (const h of section.table.headers) {
      parts.push(`<th>${escapeHtml(h)}</th>`);
    }
    parts.push('</tr></thead><tbody>');
    for (const row of section.table.rows) {
      parts.push('<tr>');
      for (const cell of row) {
        parts.push(`<td>${escapeHtml(cell)}</td>`);
      }
      parts.push('</tr>');
    }
    parts.push('</tbody></table>');
  }

  if (section.codeBlock) {
    parts.push(`<p class="table-caption">${escapeHtml(section.codeBlock.title)}</p>`);
    parts.push(`<pre class="code-block">${escapeHtml(section.codeBlock.code)}</pre>`);
  }

  return parts.join('\n');
}

export function exportCourseworkToWord(meta: TitlePageMeta): void {
  const tocItems: string[] = [
    'ВВЕДЕНИЕ',
    ...COURSEWORK_CHAPTERS.flatMap(ch => [
      `${ch.index.toUpperCase()}. ${ch.title.toUpperCase()}`,
      ...ch.sections.map(s => `  ${s.number} ${s.title}`),
    ]),
    'ЗАКЛЮЧЕНИЕ',
    'СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ',
  ];

  const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(meta.topic)}</title>
  <style>
    @page Section1 {
      size: 210mm 297mm;
      margin: 20mm 15mm 20mm 30mm;
      mso-header-margin: 12mm;
      mso-footer-margin: 12mm;
    }
    div.Section1 { page: Section1; }
    body {
      font-family: "Times New Roman", serif;
      font-size: 14pt;
      line-height: 1.5;
      color: #000000;
    }
    .title-page {
      text-align: center;
      page-break-after: always;
    }
    .ministry {
      font-size: 12pt;
      font-weight: bold;
      margin-bottom: 6pt;
    }
    .uni {
      font-size: 12pt;
      margin-bottom: 8pt;
    }
    .dept {
      font-size: 12pt;
      margin-bottom: 48pt;
    }
    .doc-type {
      font-size: 16pt;
      font-weight: bold;
      letter-spacing: 1pt;
      margin-bottom: 10pt;
    }
    .topic {
      font-size: 15pt;
      font-weight: bold;
      margin: 18pt 0 42pt 0;
    }
    .sign-block {
      text-align: left;
      margin-left: 55%;
      font-size: 13pt;
      line-height: 1.4;
      margin-bottom: 64pt;
    }
    .city-year {
      font-size: 13pt;
      margin-top: 40pt;
    }
    .page-break {
      page-break-after: always;
    }
    h1 {
      font-size: 14pt;
      font-weight: bold;
      text-transform: uppercase;
      text-align: center;
      margin-top: 18pt;
      margin-bottom: 12pt;
    }
    h2 {
      font-size: 14pt;
      font-weight: bold;
      text-indent: 1.25cm;
      margin-top: 14pt;
      margin-bottom: 8pt;
    }
    p.body-para {
      text-align: justify;
      text-indent: 1.25cm;
      margin-top: 0;
      margin-bottom: 6pt;
    }
    p.no-indent {
      text-align: justify;
      text-indent: 0;
      margin-top: 0;
      margin-bottom: 8pt;
    }
    ul {
      margin: 6pt 0 8pt 1.25cm;
    }
    li {
      text-align: justify;
      margin-bottom: 4pt;
    }
    .formula-box {
      margin: 10pt 0 4pt 0;
      display: table;
      width: 100%;
    }
    .formula-expr {
      display: table-cell;
      text-align: center;
      font-style: italic;
      font-size: 13pt;
    }
    .formula-label {
      display: table-cell;
      text-align: right;
      width: 140pt;
      font-size: 12pt;
    }
    .table-caption {
      text-indent: 0;
      font-weight: bold;
      font-size: 12pt;
      margin-top: 12pt;
      margin-bottom: 4pt;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12pt;
      font-size: 11pt;
      line-height: 1.25;
    }
    th, td {
      border: 1px solid #000000;
      padding: 5pt 6pt;
      text-align: left;
      vertical-align: top;
    }
    th {
      background-color: #f1f5f9;
      font-weight: bold;
    }
    .code-block {
      font-family: "Courier New", monospace;
      font-size: 9.5pt;
      line-height: 1.25;
      background-color: #f8fafc;
      border: 1px solid #cbd5e1;
      padding: 8pt;
      white-space: pre-wrap;
      margin-bottom: 12pt;
    }
    .toc-line {
      text-indent: 0;
      margin: 3pt 0;
    }
  </style>
</head>
<body>
<div class="Section1">
  <div class="title-page">
    <div class="ministry">${escapeHtml(meta.ministry)}</div>
    <div class="uni">${escapeHtml(meta.university)}</div>
    <div class="dept">${escapeHtml(meta.department)}</div>

    <div class="doc-type">КУРСОВАЯ РАБОТА</div>
    <div>по дисциплине «${escapeHtml(meta.discipline)}»</div>
    <div class="topic">на тему: «${escapeHtml(meta.topic)}»</div>

    <div class="sign-block">
      <div><strong>Выполнил:</strong> студент гр. ${escapeHtml(meta.studentGroup)}</div>
      <div>${escapeHtml(meta.studentName)}</div>
      <br />
      <div><strong>Руководитель:</strong></div>
      <div>${escapeHtml(meta.supervisorName)}</div>
    </div>

    <div class="city-year">${escapeHtml(meta.city)} — ${escapeHtml(meta.year)}</div>
  </div>

  <div class="page-break">
    <h1>СОДЕРЖАНИЕ</h1>
    ${tocItems.map(item => `<p class="toc-line">${escapeHtml(item)}</p>`).join('\n')}
  </div>

  <div class="page-break">
    ${renderSectionHtml(COURSEWORK_INTRO, true)}
  </div>

  ${COURSEWORK_CHAPTERS.map(
    ch => `
    <div class="page-break">
      <h1>${escapeHtml(ch.index.toUpperCase())}. ${escapeHtml(ch.title.toUpperCase())}</h1>
      ${ch.sections.map(sec => renderSectionHtml(sec, false)).join('\n')}
    </div>
  `
  ).join('\n')}

  <div class="page-break">
    ${renderSectionHtml(COURSEWORK_CONCLUSION, true)}
  </div>

  <div>
    <h1>СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ</h1>
    ${COURSEWORK_BIBLIOGRAPHY.map(ref => `<p class="no-indent">${escapeHtml(ref)}</p>`).join('\n')}
  </div>
</div>
</body>
</html>
`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Kursovaya_RecSys_${meta.year}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
