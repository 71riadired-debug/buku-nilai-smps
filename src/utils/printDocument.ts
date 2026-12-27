import {
  GradingSettings,
  TeacherJournalRecord,
  formatAverage,
  formatIndoDate,
  formatScore,
  getPredikat,
  getTodayIsoDate,
  isSafeLogoUrl,
} from '../types/academic';

function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeMultiline(value: string): string {
  if (!value.trim()) return '—';
  return escapeHtml(value).replace(/\r?\n/g, '<br />');
}

function escapeExcelText(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return escapeHtml(safe);
}

function escapeExcelMultiline(value: string): string {
  if (!value.trim()) return '—';
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return escapeHtml(safe).replace(/\r?\n/g, '<br style="mso-data-placement:same-cell;" />');
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Laporan';
}

function ensureExtension(filename: string, ext: string): string {
  const clean = filename.replace(/\.(html|doc|docx|xls|xlsx|csv)$/i, '');
  return `${clean}${ext}`;
}

function renderLogoHtml(settings: GradingSettings): string {
  if (settings.schoolLogoUrl && isSafeLogoUrl(settings.schoolLogoUrl)) {
    return `<img src="${escapeHtml(settings.schoolLogoUrl)}" alt="Logo ${escapeHtml(settings.schoolName)}" width="46" height="46" class="logo" style="width:46px;height:46px;object-fit:contain;" />`;
  }
  return `<div class="logo-placeholder">${escapeHtml((settings.schoolName || 'BN').slice(0, 2).toUpperCase())}</div>`;
}

function renderLetterheadHtml(
  settings: GradingSettings,
  subtitle: string,
  rightLines: string[],
): string {
  return `
    <table class="letterhead-table" style="width:100%;border-collapse:collapse;border-bottom:2px solid #0f172a;margin-bottom:14px;">
      <tr>
        <td style="width:58px;vertical-align:middle;padding:0 10px 10px 0;border:none;">
          ${renderLogoHtml(settings)}
        </td>
        <td style="vertical-align:middle;padding:0 10px 10px 0;border:none;">
          <p class="school-name" style="font-size:15px;font-weight:700;color:#0f172a;margin:0;">${escapeHtml(settings.schoolName)}</p>
          <p class="doc-subtitle" style="font-size:10.5px;color:#334155;margin:2px 0 0;">${escapeHtml(subtitle)}</p>
        </td>
        <td style="vertical-align:middle;text-align:right;font-size:9.5px;color:#475569;font-family:Consolas,monospace;white-space:nowrap;padding:0 0 10px 0;border:none;">
          ${rightLines.map((line) => `<div>${escapeHtml(line)}</div>`).join('')}
        </td>
      </tr>
    </table>
  `;
}

function renderSignaturesHtml(dateLabel: string, rightName: string): string {
  const blankLine = '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;';
  return `
    <table class="sig-table" style="width:100%;border-collapse:collapse;margin-top:28px;font-size:10.5px;page-break-inside:avoid;">
      <tr>
        <td style="width:50%;text-align:center;vertical-align:top;padding:0 16px;border:none;">
          <div>Mengetahui,</div>
          <div><strong>Kepala Sekolah</strong></div>
          <div style="height:48px;">&nbsp;</div>
          <div style="font-weight:600;text-decoration:underline;">${blankLine}</div>
        </td>
        <td style="width:50%;text-align:center;vertical-align:top;padding:0 16px;border:none;">
          <div>${escapeHtml(dateLabel)}</div>
          <div><strong>Guru Mata Pelajaran</strong></div>
          <div style="height:48px;">&nbsp;</div>
          <div style="font-weight:600;text-decoration:underline;">${rightName.trim() ? escapeHtml(rightName) : blankLine}</div>
        </td>
      </tr>
    </table>
  `;
}

function basePrintCss(orientation: 'portrait' | 'landscape'): string {
  return `
    @page {
      size: A4 ${orientation};
      margin: 14mm 12mm;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 11px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      width: 100%;
      max-width: ${orientation === 'landscape' ? '273mm' : '186mm'};
      margin: 0 auto;
    }
    .toolbar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding: 12px 16px;
      background: #f1f5f9;
      border-bottom: 1px solid #cbd5e1;
      margin-bottom: 16px;
    }
    .toolbar button {
      appearance: none;
      border: 1px solid #1d4ed8;
      background: #1d4ed8;
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
      padding: 7px 16px;
      border-radius: 6px;
      cursor: pointer;
    }
    @media print {
      .toolbar { display: none !important; }
      body { padding: 0; }
    }
    .logo {
      width: 46px;
      height: 46px;
      object-fit: contain;
      display: block;
    }
    .logo-placeholder {
      width: 44px;
      height: 44px;
      border-radius: 8px;
      background: #0f172a;
      color: #ffffff;
      display: inline-block;
      line-height: 44px;
      text-align: center;
      font-weight: 700;
      font-size: 14px;
    }
    table.meta {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
    }
    table.meta td {
      padding: 6px 8px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
    }
    table.meta td.label {
      width: 150px;
      font-weight: 600;
      color: #475569;
    }
    .section-box {
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 9px 12px;
      margin-bottom: 10px;
      page-break-inside: avoid;
    }
    .section-label {
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #475569;
      margin-bottom: 4px;
    }
    .section-title {
      font-size: 12.5px;
      font-weight: 700;
      color: #0f172a;
    }
    table.grid {
      width: 100%;
      border-collapse: collapse;
      font-size: 10px;
    }
    table.grid th,
    table.grid td {
      border: 1px solid #cbd5e1;
      padding: 6px 7px;
      vertical-align: top;
      text-align: left;
    }
    table.grid th {
      background: #f1f5f9;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: #334155;
    }
    table.grid td.num,
    table.grid th.num {
      text-align: right;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      white-space: nowrap;
    }
    table.grid td.center,
    table.grid th.center {
      text-align: center;
      white-space: nowrap;
    }
    table.grid tr {
      page-break-inside: avoid;
    }
    table.grid tfoot td {
      background: #f8fafc;
      font-weight: 700;
      border-top: 2px solid #94a3b8;
    }
    .doc-footer {
      margin-top: 22px;
      padding-top: 8px;
      border-top: 1px solid #e2e8f0;
      font-size: 9.5px;
      color: #64748b;
      text-align: center;
    }
  `;
}

function wrapHtmlDocument(
  title: string,
  orientation: 'portrait' | 'landscape',
  bodyContent: string,
  includeToolbar: boolean,
): string {
  const toolbarHtml = includeToolbar
    ? `<div class="toolbar"><button type="button" onclick="window.print()">Cetak Dokumen</button></div>`
    : '';
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>${basePrintCss(orientation)}</style>
</head>
<body>
  ${toolbarHtml}
  <div class="sheet">${bodyContent}</div>
</body>
</html>`;
}

function wrapWordDocument(
  title: string,
  orientation: 'portrait' | 'landscape',
  bodyContent: string,
): string {
  const pageSize = orientation === 'landscape' ? '29.7cm 21.0cm' : '21.0cm 29.7cm';
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page WordSection1 {
      size: ${pageSize};
      mso-page-orientation: ${orientation};
      margin: 1.4cm 1.2cm 1.4cm 1.2cm;
      mso-header-margin: 0.8cm;
      mso-footer-margin: 0.8cm;
    }
    div.WordSection1 {
      page: WordSection1;
    }
    body {
      font-family: Calibri, Arial, sans-serif;
      font-size: 10pt;
      color: #0f172a;
      line-height: 1.35;
    }
    table.meta {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12pt;
    }
    table.meta td {
      padding: 4pt 6pt;
      border-bottom: 1pt solid #e2e8f0;
      vertical-align: top;
      font-size: 9.5pt;
    }
    table.meta td.label {
      width: 130pt;
      font-weight: bold;
      color: #475569;
    }
    .section-box {
      border: 1pt solid #cbd5e1;
      padding: 7pt 10pt;
      margin-bottom: 8pt;
    }
    .section-label {
      font-size: 8.5pt;
      font-weight: bold;
      text-transform: uppercase;
      color: #475569;
      margin-bottom: 3pt;
    }
    .section-title {
      font-size: 11pt;
      font-weight: bold;
      color: #0f172a;
    }
    table.grid {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.5pt;
    }
    table.grid th,
    table.grid td {
      border: 0.75pt solid #94a3b8;
      padding: 4pt 5pt;
      vertical-align: top;
      text-align: left;
    }
    table.grid th {
      background-color: #f1f5f9;
      font-weight: bold;
      font-size: 8pt;
      text-transform: uppercase;
      color: #1e293b;
    }
    table.grid td.num,
    table.grid th.num {
      text-align: right;
      white-space: nowrap;
    }
    table.grid td.center,
    table.grid th.center {
      text-align: center;
      white-space: nowrap;
    }
    table.grid tfoot td {
      background-color: #f8fafc;
      font-weight: bold;
    }
    .logo-placeholder {
      width: 36pt;
      height: 36pt;
      background-color: #0f172a;
      color: #ffffff;
      font-weight: bold;
      font-size: 11pt;
      text-align: center;
      line-height: 36pt;
    }
    .doc-footer {
      margin-top: 16pt;
      padding-top: 6pt;
      border-top: 0.75pt solid #cbd5e1;
      font-size: 8pt;
      color: #64748b;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="WordSection1">${bodyContent}</div>
</body>
</html>`;
}

function wrapExcelDocument(title: string, sheetName: string, bodyContent: string): string {
  const safeSheet = escapeHtml(sanitizeSheetName(sheetName));
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:x="urn:schemas-microsoft-com:office:excel"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <!--[if gte mso 9]>
  <xml>
    <x:ExcelWorkbook>
      <x:ExcelWorksheets>
        <x:ExcelWorksheet>
          <x:Name>${safeSheet}</x:Name>
          <x:WorksheetOptions>
            <x:DisplayGridlines/>
          </x:WorksheetOptions>
        </x:ExcelWorksheet>
      </x:ExcelWorksheets>
    </x:ExcelWorkbook>
  </xml>
  <![endif]-->
  <style>
    body { font-family: Calibri, Arial, sans-serif; font-size: 10pt; color: #0f172a; }
    table { border-collapse: collapse; }
    td, th { font-family: Calibri, Arial, sans-serif; font-size: 10pt; padding: 5px 8px; vertical-align: top; }
    th.hdr { background-color: #e2e8f0; color: #0f172a; font-weight: bold; border: 1px solid #94a3b8; text-align: left; }
    th.hdr-center { background-color: #e2e8f0; color: #0f172a; font-weight: bold; border: 1px solid #94a3b8; text-align: center; }
    th.hdr-right { background-color: #e2e8f0; color: #0f172a; font-weight: bold; border: 1px solid #94a3b8; text-align: right; }
    td.cell { border: 1px solid #cbd5e1; mso-number-format: "\\@"; }
    td.cell-center { border: 1px solid #cbd5e1; text-align: center; mso-number-format: "\\@"; }
    td.cell-num { border: 1px solid #cbd5e1; text-align: right; }
    td.cell-num-dec { border: 1px solid #cbd5e1; text-align: right; mso-number-format: "0\\.00"; }
    td.summary { border: 1px solid #94a3b8; background-color: #f1f5f9; font-weight: bold; }
    td.summary-num { border: 1px solid #94a3b8; background-color: #f1f5f9; font-weight: bold; text-align: right; mso-number-format: "0\\.00"; }
    td.title { font-size: 14pt; font-weight: bold; border: none; padding: 2px 0; }
    td.subtitle { font-size: 10pt; color: #334155; border: none; padding: 2px 0; }
    td.footer { font-size: 9pt; color: #64748b; border: none; padding-top: 10px; }
  </style>
</head>
<body>${bodyContent}</body>
</html>`;
}

// ==========================================
// 1. JURNAL GURU (SINGLE & LIST)
// ==========================================

function journalSingleBody(journal: TeacherJournalRecord, settings: GradingSettings): string {
  return `
    ${renderLetterheadHtml(
      settings,
      `Jurnal Guru · Tahun Ajaran ${journal.academicYear} (${journal.semester})`,
      [`Semester ${journal.semester}`, `Dicetak: ${formatIndoDate(getTodayIsoDate())}`],
    )}

    <table class="meta">
      <tr>
        <td class="label">Tanggal</td>
        <td>${escapeHtml(formatIndoDate(journal.date))} (${escapeHtml(journal.date)})</td>
      </tr>
      <tr>
        <td class="label">Kelas</td>
        <td><strong>${escapeHtml(journal.className)}</strong></td>
      </tr>
      <tr>
        <td class="label">Mapel</td>
        <td>${escapeHtml(journal.subject)}</td>
      </tr>
      <tr>
        <td class="label">Guru Pengajar</td>
        <td>${escapeHtml(journal.teacherName)}</td>
      </tr>
    </table>

    <div class="section-box">
      <div class="section-label">Topik Pembelajaran</div>
      <div class="section-title">${escapeHtml(journal.topic)}</div>
    </div>

    <div class="section-box">
      <div class="section-label">Aktivitas Pembelajaran</div>
      <div>${escapeMultiline(journal.activities)}</div>
    </div>

    <div class="section-box">
      <div class="section-label">Refleksi</div>
      <div>${escapeMultiline(journal.reflection)}</div>
    </div>

    <div class="section-box">
      <div class="section-label">Tindak Lanjut</div>
      <div>${escapeMultiline(journal.followUp)}</div>
    </div>

    ${renderSignaturesHtml(formatIndoDate(journal.date), journal.teacherName)}

    ${settings.footerText ? `<div class="doc-footer">${escapeHtml(settings.footerText)}</div>` : ''}
  `;
}

export function buildJournalSingleHtml(
  journal: TeacherJournalRecord,
  settings: GradingSettings,
  includeToolbar = false,
): string {
  return wrapHtmlDocument(
    `Jurnal Guru - ${journal.className} - ${journal.subject} (${journal.date})`,
    'portrait',
    journalSingleBody(journal, settings),
    includeToolbar,
  );
}

export function buildJournalSingleWordHtml(
  journal: TeacherJournalRecord,
  settings: GradingSettings,
): string {
  return wrapWordDocument(
    `Jurnal Guru - ${journal.className} - ${journal.subject} (${journal.date})`,
    'portrait',
    journalSingleBody(journal, settings),
  );
}

function journalListBody(
  journals: TeacherJournalRecord[],
  settings: GradingSettings,
  teacherName: string,
  filterSummary: string,
): string {
  const rowsHtml = journals
    .map(
      (j, idx) => `
      <tr>
        <td class="center">${idx + 1}</td>
        <td style="white-space:nowrap;"><strong>${escapeHtml(formatIndoDate(j.date))}</strong><br /><span style="color:#64748b;font-size:8.5px;">${escapeHtml(j.teacherName)}</span></td>
        <td class="center"><strong>${escapeHtml(j.className)}</strong></td>
        <td>${escapeHtml(j.subject)}</td>
        <td><strong>${escapeHtml(j.topic)}</strong></td>
        <td>${escapeMultiline(j.activities)}</td>
        <td>${escapeMultiline(j.reflection)}</td>
        <td>${escapeMultiline(j.followUp)}</td>
      </tr>
    `,
    )
    .join('');

  return `
    ${renderLetterheadHtml(
      settings,
      `Laporan Jurnal Guru · Tahun Ajaran ${settings.academicYear} (${settings.semester})`,
      [`Total Entri: ${journals.length}`, `Dicetak: ${formatIndoDate(getTodayIsoDate())}`],
    )}

    ${filterSummary ? `<p style="font-size:9.5px;color:#475569;margin:0 0 8px;">Filter: ${escapeHtml(filterSummary)}</p>` : ''}

    <table class="grid">
      <thead>
        <tr>
          <th class="center" style="width:28px;">No</th>
          <th style="width:105px;">Tanggal</th>
          <th class="center" style="width:55px;">Kelas</th>
          <th style="width:95px;">Mapel</th>
          <th style="width:130px;">Topik Pembelajaran</th>
          <th>Aktivitas Pembelajaran</th>
          <th>Refleksi</th>
          <th>Tindak Lanjut</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    ${renderSignaturesHtml(formatIndoDate(getTodayIsoDate()), teacherName)}

    ${settings.footerText ? `<div class="doc-footer">${escapeHtml(settings.footerText)}</div>` : ''}
  `;
}

export function buildJournalListHtml(
  journals: TeacherJournalRecord[],
  settings: GradingSettings,
  teacherName: string,
  filterSummary: string,
  includeToolbar = false,
): string {
  return wrapHtmlDocument(
    `Laporan Jurnal Guru - ${settings.schoolName}`,
    'landscape',
    journalListBody(journals, settings, teacherName, filterSummary),
    includeToolbar,
  );
}

export function buildJournalListWordHtml(
  journals: TeacherJournalRecord[],
  settings: GradingSettings,
  teacherName: string,
  filterSummary: string,
): string {
  return wrapWordDocument(
    `Laporan Jurnal Guru - ${settings.schoolName}`,
    'landscape',
    journalListBody(journals, settings, teacherName, filterSummary),
  );
}

export function buildJournalListExcelHtml(
  journals: TeacherJournalRecord[],
  settings: GradingSettings,
  filterSummary: string,
): string {
  const rowsHtml = journals
    .map(
      (j, idx) => `
      <tr>
        <td class="cell-num">${idx + 1}</td>
        <td class="cell-center" x:str>${escapeExcelText(j.date)}</td>
        <td class="cell-center" x:str>${escapeExcelText(j.className)}</td>
        <td class="cell" x:str>${escapeExcelText(j.subject)}</td>
        <td class="cell" x:str>${escapeExcelText(j.teacherName)}</td>
        <td class="cell-center" x:str>${escapeExcelText(j.semester)}</td>
        <td class="cell" x:str><b>${escapeExcelText(j.topic)}</b></td>
        <td class="cell" x:str>${escapeExcelMultiline(j.activities)}</td>
        <td class="cell" x:str>${escapeExcelMultiline(j.reflection)}</td>
        <td class="cell" x:str>${escapeExcelMultiline(j.followUp)}</td>
      </tr>
    `,
    )
    .join('');

  const body = `
    <table>
      <tr><td class="title" colspan="10">${escapeExcelText(settings.schoolName)}</td></tr>
      <tr><td class="subtitle" colspan="10">Laporan Jurnal Guru · Tahun Ajaran ${escapeExcelText(settings.academicYear)} (${escapeExcelText(settings.semester)})</td></tr>
      ${filterSummary ? `<tr><td class="subtitle" colspan="10">Filter: ${escapeExcelText(filterSummary)}</td></tr>` : ''}
      <tr><td class="subtitle" colspan="10">Dicetak: ${escapeExcelText(formatIndoDate(getTodayIsoDate()))} · Total Entri: ${journals.length}</td></tr>
      <tr><td colspan="10" style="border:none;height:6px;"></td></tr>
      <thead>
        <tr>
          <th class="hdr-center">No</th>
          <th class="hdr-center">Tanggal</th>
          <th class="hdr-center">Kelas</th>
          <th class="hdr">Mapel</th>
          <th class="hdr">Guru Pengajar</th>
          <th class="hdr-center">Semester</th>
          <th class="hdr">Topik Pembelajaran</th>
          <th class="hdr">Aktivitas Pembelajaran</th>
          <th class="hdr">Refleksi</th>
          <th class="hdr">Tindak Lanjut</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      ${settings.footerText ? `<tr><td class="footer" colspan="10">${escapeExcelText(settings.footerText)}</td></tr>` : ''}
    </table>
  `;

  return wrapExcelDocument(`Laporan Jurnal Guru - ${settings.schoolName}`, 'Jurnal Guru', body);
}

// ==========================================
// 2. REKAPITULASI NILAI SISWA
// ==========================================

export interface PrintableGradeRow {
  nis: string;
  name: string;
  className: string;
  subject: string;
  hasScores: boolean;
  tugas: number;
  ulanganHarian: number;
  mid: number;
  asesmen: number;
  jumlah: number;
  rataRata: number;
}

function gradesReportBody(
  rows: PrintableGradeRow[],
  settings: GradingSettings,
  meta: { subjectLabel: string; classLabel: string; semester: string },
): string {
  const scoredRows = rows.filter((r) => r.hasScores);
  const rowsHtml = rows
    .map((r, idx) => {
      const predikat = r.hasScores ? getPredikat(r.rataRata, settings.kkm).code : '—';
      const status = r.hasScores
        ? r.rataRata >= settings.kkm
          ? 'Tuntas'
          : 'Remedial'
        : 'Belum Dinilai';
      return `
      <tr>
        <td class="center">${idx + 1}</td>
        <td style="font-family:Consolas,monospace;white-space:nowrap;">${escapeHtml(r.nis)}</td>
        <td><strong>${escapeHtml(r.name)}</strong></td>
        <td class="center">${escapeHtml(r.className)}</td>
        <td>${escapeHtml(r.subject)}</td>
        <td class="num">${r.hasScores ? escapeHtml(formatScore(r.tugas)) : '—'}</td>
        <td class="num">${r.hasScores ? escapeHtml(formatScore(r.ulanganHarian)) : '—'}</td>
        <td class="num">${r.hasScores ? escapeHtml(formatScore(r.mid)) : '—'}</td>
        <td class="num">${r.hasScores ? escapeHtml(formatScore(r.asesmen)) : '—'}</td>
        <td class="num"><strong>${r.hasScores ? escapeHtml(formatScore(r.jumlah)) : '—'}</strong></td>
        <td class="num"><strong>${r.hasScores ? escapeHtml(formatAverage(r.rataRata)) : '—'}</strong></td>
        <td class="center">${escapeHtml(predikat)}</td>
        <td class="center">${escapeHtml(status)}</td>
      </tr>
    `;
    })
    .join('');

  let footerRowHtml = '';
  if (scoredRows.length > 0) {
    const n = scoredRows.length;
    const avg = (fn: (r: PrintableGradeRow) => number) =>
      scoredRows.reduce((acc, r) => acc + fn(r), 0) / n;
    footerRowHtml = `
      <tfoot>
        <tr>
          <td colspan="5" style="text-align:right;">Rata-rata Kelas (${n} siswa dinilai)</td>
          <td class="num">${escapeHtml(formatAverage(avg((r) => r.tugas)))}</td>
          <td class="num">${escapeHtml(formatAverage(avg((r) => r.ulanganHarian)))}</td>
          <td class="num">${escapeHtml(formatAverage(avg((r) => r.mid)))}</td>
          <td class="num">${escapeHtml(formatAverage(avg((r) => r.asesmen)))}</td>
          <td class="num">${escapeHtml(formatAverage(avg((r) => r.jumlah)))}</td>
          <td class="num">${escapeHtml(formatAverage(avg((r) => r.rataRata)))}</td>
          <td colspan="2" class="center">KKM ${escapeHtml(settings.kkm)}</td>
        </tr>
      </tfoot>
    `;
  }

  return `
    ${renderLetterheadHtml(
      settings,
      `Rekapitulasi Nilai Siswa · ${meta.subjectLabel} · Kelas ${meta.classLabel} · Semester ${meta.semester} · TA ${settings.academicYear}`,
      [`KKM: ${settings.kkm}`, `Dicetak: ${formatIndoDate(getTodayIsoDate())}`],
    )}

    <table class="grid">
      <thead>
        <tr>
          <th class="center" style="width:28px;">No</th>
          <th>NIS</th>
          <th>Nama Siswa</th>
          <th class="center">Kelas</th>
          <th>Mapel</th>
          <th class="num">Tugas</th>
          <th class="num">UH</th>
          <th class="num">Mid</th>
          <th class="num">Asesmen</th>
          <th class="num">Jumlah</th>
          <th class="num">Rata-rata</th>
          <th class="center">Pred</th>
          <th class="center">Status</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      ${footerRowHtml}
    </table>

    ${renderSignaturesHtml(formatIndoDate(getTodayIsoDate()), '')}

    ${settings.footerText ? `<div class="doc-footer">${escapeHtml(settings.footerText)}</div>` : ''}
  `;
}

export function buildGradesReportHtml(
  rows: PrintableGradeRow[],
  settings: GradingSettings,
  meta: { subjectLabel: string; classLabel: string; semester: string },
  includeToolbar = false,
): string {
  return wrapHtmlDocument(
    `Rekap Nilai - ${meta.subjectLabel} - ${settings.schoolName}`,
    'landscape',
    gradesReportBody(rows, settings, meta),
    includeToolbar,
  );
}

export function buildGradesWordHtml(
  rows: PrintableGradeRow[],
  settings: GradingSettings,
  meta: { subjectLabel: string; classLabel: string; semester: string },
): string {
  return wrapWordDocument(
    `Rekap Nilai - ${meta.subjectLabel} - ${settings.schoolName}`,
    'landscape',
    gradesReportBody(rows, settings, meta),
  );
}

export function buildGradesExcelHtml(
  rows: PrintableGradeRow[],
  settings: GradingSettings,
  meta: { subjectLabel: string; classLabel: string; semester: string },
): string {
  const scoredRows = rows.filter((r) => r.hasScores);
  const rowsHtml = rows
    .map((r, idx) => {
      const predikat = r.hasScores ? getPredikat(r.rataRata, settings.kkm).code : '—';
      const status = r.hasScores
        ? r.rataRata >= settings.kkm
          ? 'Tuntas'
          : 'Remedial'
        : 'Belum Dinilai';
      return `
      <tr>
        <td class="cell-num">${idx + 1}</td>
        <td class="cell" x:str>${escapeExcelText(r.nis)}</td>
        <td class="cell" x:str>${escapeExcelText(r.name)}</td>
        <td class="cell-center" x:str>${escapeExcelText(r.className)}</td>
        <td class="cell" x:str>${escapeExcelText(r.subject)}</td>
        <td class="${r.hasScores ? 'cell-num-dec' : 'cell-center'}">${r.hasScores ? r.tugas : '—'}</td>
        <td class="${r.hasScores ? 'cell-num-dec' : 'cell-center'}">${r.hasScores ? r.ulanganHarian : '—'}</td>
        <td class="${r.hasScores ? 'cell-num-dec' : 'cell-center'}">${r.hasScores ? r.mid : '—'}</td>
        <td class="${r.hasScores ? 'cell-num-dec' : 'cell-center'}">${r.hasScores ? r.asesmen : '—'}</td>
        <td class="${r.hasScores ? 'cell-num-dec' : 'cell-center'}"><b>${r.hasScores ? r.jumlah : '—'}</b></td>
        <td class="${r.hasScores ? 'cell-num-dec' : 'cell-center'}"><b>${r.hasScores ? Number(r.rataRata.toFixed(2)) : '—'}</b></td>
        <td class="cell-center" x:str>${escapeExcelText(predikat)}</td>
        <td class="cell-center" x:str>${escapeExcelText(status)}</td>
      </tr>
    `;
    })
    .join('');

  let summaryRow = '';
  if (scoredRows.length > 0) {
    const n = scoredRows.length;
    const avg = (fn: (r: PrintableGradeRow) => number) =>
      Number((scoredRows.reduce((acc, r) => acc + fn(r), 0) / n).toFixed(2));
    summaryRow = `
      <tr>
        <td class="summary" colspan="5" style="text-align:right;">Rata-rata Kelas (${n} siswa dinilai)</td>
        <td class="summary-num">${avg((r) => r.tugas)}</td>
        <td class="summary-num">${avg((r) => r.ulanganHarian)}</td>
        <td class="summary-num">${avg((r) => r.mid)}</td>
        <td class="summary-num">${avg((r) => r.asesmen)}</td>
        <td class="summary-num">${avg((r) => r.jumlah)}</td>
        <td class="summary-num">${avg((r) => r.rataRata)}</td>
        <td class="summary" colspan="2" style="text-align:center;">KKM ${escapeExcelText(settings.kkm)}</td>
      </tr>
    `;
  }

  const body = `
    <table>
      <tr><td class="title" colspan="13">${escapeExcelText(settings.schoolName)}</td></tr>
      <tr><td class="subtitle" colspan="13">Rekapitulasi Nilai Siswa · ${escapeExcelText(meta.subjectLabel)} · Kelas ${escapeExcelText(meta.classLabel)} · Semester ${escapeExcelText(meta.semester)} · TA ${escapeExcelText(settings.academicYear)}</td></tr>
      <tr><td class="subtitle" colspan="13">KKM: ${escapeExcelText(settings.kkm)} · Dicetak: ${escapeExcelText(formatIndoDate(getTodayIsoDate()))}</td></tr>
      <tr><td colspan="13" style="border:none;height:6px;"></td></tr>
      <thead>
        <tr>
          <th class="hdr-center">No</th>
          <th class="hdr">NIS</th>
          <th class="hdr">Nama Siswa</th>
          <th class="hdr-center">Kelas</th>
          <th class="hdr">Mapel</th>
          <th class="hdr-right">Tugas</th>
          <th class="hdr-right">UH</th>
          <th class="hdr-right">Mid</th>
          <th class="hdr-right">Asesmen</th>
          <th class="hdr-right">Jumlah</th>
          <th class="hdr-right">Rata-rata</th>
          <th class="hdr-center">Predikat</th>
          <th class="hdr-center">Status</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}${summaryRow}</tbody>
      ${settings.footerText ? `<tr><td class="footer" colspan="13">${escapeExcelText(settings.footerText)}</td></tr>` : ''}
    </table>
  `;

  return wrapExcelDocument(`Rekap Nilai - ${meta.subjectLabel}`, 'Rekap Nilai', body);
}

// ==========================================
// 3. DATA INDUK SISWA
// ==========================================

export interface PrintableStudentRow {
  nis: string;
  name: string;
  className: string;
  homeroom: string;
  genderLabel: string;
}

function studentsReportBody(
  rows: PrintableStudentRow[],
  settings: GradingSettings,
  classLabel: string,
): string {
  const rowsHtml = rows
    .map(
      (r, idx) => `
      <tr>
        <td class="center">${idx + 1}</td>
        <td style="font-family:Consolas,monospace;white-space:nowrap;">${escapeHtml(r.nis)}</td>
        <td><strong>${escapeHtml(r.name)}</strong></td>
        <td class="center">${escapeHtml(r.className)}</td>
        <td>${escapeHtml(r.homeroom || '—')}</td>
        <td class="center">${escapeHtml(r.genderLabel)}</td>
      </tr>
    `,
    )
    .join('');

  return `
    ${renderLetterheadHtml(
      settings,
      `Data Induk Siswa · Kelas ${classLabel} · Semester ${settings.semester} · TA ${settings.academicYear}`,
      [`Total Siswa: ${rows.length}`, `Dicetak: ${formatIndoDate(getTodayIsoDate())}`],
    )}

    <table class="grid">
      <thead>
        <tr>
          <th class="center" style="width:32px;">No</th>
          <th style="width:110px;">NIS</th>
          <th>Nama Lengkap</th>
          <th class="center" style="width:90px;">Kelas</th>
          <th>Wali Kelas</th>
          <th class="center" style="width:105px;">Jenis Kelamin</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    ${renderSignaturesHtml(formatIndoDate(getTodayIsoDate()), '')}

    ${settings.footerText ? `<div class="doc-footer">${escapeHtml(settings.footerText)}</div>` : ''}
  `;
}

export function buildStudentsReportHtml(
  rows: PrintableStudentRow[],
  settings: GradingSettings,
  classLabel: string,
  includeToolbar = false,
): string {
  return wrapHtmlDocument(
    `Data Induk Siswa - ${classLabel} - ${settings.schoolName}`,
    'portrait',
    studentsReportBody(rows, settings, classLabel),
    includeToolbar,
  );
}

export function buildStudentsWordHtml(
  rows: PrintableStudentRow[],
  settings: GradingSettings,
  classLabel: string,
): string {
  return wrapWordDocument(
    `Data Induk Siswa - ${classLabel} - ${settings.schoolName}`,
    'portrait',
    studentsReportBody(rows, settings, classLabel),
  );
}

export function buildStudentsExcelHtml(
  rows: PrintableStudentRow[],
  settings: GradingSettings,
  classLabel: string,
): string {
  const rowsHtml = rows
    .map(
      (r, idx) => `
      <tr>
        <td class="cell-num">${idx + 1}</td>
        <td class="cell" x:str>${escapeExcelText(r.nis)}</td>
        <td class="cell" x:str>${escapeExcelText(r.name)}</td>
        <td class="cell-center" x:str>${escapeExcelText(r.className)}</td>
        <td class="cell" x:str>${escapeExcelText(r.homeroom || '—')}</td>
        <td class="cell-center" x:str>${escapeExcelText(r.genderLabel)}</td>
      </tr>
    `,
    )
    .join('');

  const body = `
    <table>
      <tr><td class="title" colspan="6">${escapeExcelText(settings.schoolName)}</td></tr>
      <tr><td class="subtitle" colspan="6">Data Induk Siswa · Kelas ${escapeExcelText(classLabel)} · Semester ${escapeExcelText(settings.semester)} · TA ${escapeExcelText(settings.academicYear)}</td></tr>
      <tr><td class="subtitle" colspan="6">Total Siswa: ${rows.length} · Dicetak: ${escapeExcelText(formatIndoDate(getTodayIsoDate()))}</td></tr>
      <tr><td colspan="6" style="border:none;height:6px;"></td></tr>
      <thead>
        <tr>
          <th class="hdr-center">No</th>
          <th class="hdr">NIS</th>
          <th class="hdr">Nama Lengkap</th>
          <th class="hdr-center">Kelas</th>
          <th class="hdr">Wali Kelas</th>
          <th class="hdr-center">Jenis Kelamin</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      ${settings.footerText ? `<tr><td class="footer" colspan="6">${escapeExcelText(settings.footerText)}</td></tr>` : ''}
    </table>
  `;

  return wrapExcelDocument(`Data Induk Siswa - ${classLabel}`, 'Data Siswa', body);
}

// ==========================================
// 4. PRESENSI SISWA (HARIAN & REKAP)
// ==========================================

export interface PrintableAttendanceDailyRow {
  nis: string;
  name: string;
  className: string;
  statusLabel: string;
  note: string;
}

export interface PrintableAttendanceRecapRow {
  nis: string;
  name: string;
  className: string;
  hadir: number;
  izin: number;
  sakit: number;
  alpa: number;
  total: number;
  percentage: number;
}

function attendanceDailyBody(
  rows: PrintableAttendanceDailyRow[],
  settings: GradingSettings,
  meta: { dateLabel: string; classLabel: string; summaryLine: string },
): string {
  const rowsHtml = rows
    .map(
      (r, idx) => `
      <tr>
        <td class="center">${idx + 1}</td>
        <td style="font-family:Consolas,monospace;white-space:nowrap;">${escapeHtml(r.nis)}</td>
        <td><strong>${escapeHtml(r.name)}</strong></td>
        <td class="center">${escapeHtml(r.className)}</td>
        <td class="center"><strong>${escapeHtml(r.statusLabel)}</strong></td>
        <td>${escapeHtml(r.note || '—')}</td>
      </tr>
    `,
    )
    .join('');

  return `
    ${renderLetterheadHtml(
      settings,
      `Daftar Presensi Harian · Kelas ${meta.classLabel} · ${meta.dateLabel} · TA ${settings.academicYear}`,
      [`Semester ${settings.semester}`, `Dicetak: ${formatIndoDate(getTodayIsoDate())}`],
    )}

    <p style="font-size:9.5px;color:#334155;margin:0 0 8px;">${escapeHtml(meta.summaryLine)}</p>

    <table class="grid">
      <thead>
        <tr>
          <th class="center" style="width:32px;">No</th>
          <th style="width:110px;">NIS</th>
          <th>Nama Lengkap</th>
          <th class="center" style="width:85px;">Kelas</th>
          <th class="center" style="width:95px;">Status</th>
          <th>Keterangan</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    ${renderSignaturesHtml(meta.dateLabel, '')}

    ${settings.footerText ? `<div class="doc-footer">${escapeHtml(settings.footerText)}</div>` : ''}
  `;
}

export function buildAttendanceDailyReportHtml(
  rows: PrintableAttendanceDailyRow[],
  settings: GradingSettings,
  meta: { dateLabel: string; classLabel: string; summaryLine: string },
  includeToolbar = false,
): string {
  return wrapHtmlDocument(
    `Presensi Harian - ${meta.classLabel} - ${settings.schoolName}`,
    'portrait',
    attendanceDailyBody(rows, settings, meta),
    includeToolbar,
  );
}

export function buildAttendanceDailyWordHtml(
  rows: PrintableAttendanceDailyRow[],
  settings: GradingSettings,
  meta: { dateLabel: string; classLabel: string; summaryLine: string },
): string {
  return wrapWordDocument(
    `Presensi Harian - ${meta.classLabel} - ${settings.schoolName}`,
    'portrait',
    attendanceDailyBody(rows, settings, meta),
  );
}

export function buildAttendanceDailyExcelHtml(
  rows: PrintableAttendanceDailyRow[],
  settings: GradingSettings,
  meta: { dateLabel: string; classLabel: string; summaryLine: string },
): string {
  const rowsHtml = rows
    .map(
      (r, idx) => `
      <tr>
        <td class="cell-num">${idx + 1}</td>
        <td class="cell" x:str>${escapeExcelText(r.nis)}</td>
        <td class="cell" x:str>${escapeExcelText(r.name)}</td>
        <td class="cell-center" x:str>${escapeExcelText(r.className)}</td>
        <td class="cell-center" x:str><b>${escapeExcelText(r.statusLabel)}</b></td>
        <td class="cell" x:str>${escapeExcelText(r.note || '—')}</td>
      </tr>
    `,
    )
    .join('');

  const body = `
    <table>
      <tr><td class="title" colspan="6">${escapeExcelText(settings.schoolName)}</td></tr>
      <tr><td class="subtitle" colspan="6">Daftar Presensi Harian · Kelas ${escapeExcelText(meta.classLabel)} · ${escapeExcelText(meta.dateLabel)} · TA ${escapeExcelText(settings.academicYear)}</td></tr>
      <tr><td class="subtitle" colspan="6">${escapeExcelText(meta.summaryLine)}</td></tr>
      <tr><td colspan="6" style="border:none;height:6px;"></td></tr>
      <thead>
        <tr>
          <th class="hdr-center">No</th>
          <th class="hdr">NIS</th>
          <th class="hdr">Nama Lengkap</th>
          <th class="hdr-center">Kelas</th>
          <th class="hdr-center">Status</th>
          <th class="hdr">Keterangan</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      ${settings.footerText ? `<tr><td class="footer" colspan="6">${escapeExcelText(settings.footerText)}</td></tr>` : ''}
    </table>
  `;

  return wrapExcelDocument(`Presensi Harian - ${meta.classLabel}`, 'Presensi Harian', body);
}

function attendanceRecapBody(
  rows: PrintableAttendanceRecapRow[],
  settings: GradingSettings,
  meta: { periodLabel: string; classLabel: string; semester: string },
): string {
  const totalH = rows.reduce((a, r) => a + r.hadir, 0);
  const totalI = rows.reduce((a, r) => a + r.izin, 0);
  const totalS = rows.reduce((a, r) => a + r.sakit, 0);
  const totalA = rows.reduce((a, r) => a + r.alpa, 0);
  const totalAll = totalH + totalI + totalS + totalA;
  const overallPct = totalAll > 0 ? (totalH / totalAll) * 100 : 0;

  const rowsHtml = rows
    .map(
      (r, idx) => `
      <tr>
        <td class="center">${idx + 1}</td>
        <td style="font-family:Consolas,monospace;white-space:nowrap;">${escapeHtml(r.nis)}</td>
        <td><strong>${escapeHtml(r.name)}</strong></td>
        <td class="center">${escapeHtml(r.className)}</td>
        <td class="num">${r.hadir}</td>
        <td class="num">${r.izin}</td>
        <td class="num">${r.sakit}</td>
        <td class="num">${r.alpa}</td>
        <td class="num"><strong>${r.total}</strong></td>
        <td class="num"><strong>${r.total > 0 ? `${r.percentage.toFixed(1)}%` : '—'}</strong></td>
      </tr>
    `,
    )
    .join('');

  return `
    ${renderLetterheadHtml(
      settings,
      `Rekapitulasi Presensi Siswa · Kelas ${meta.classLabel} · ${meta.periodLabel} · Semester ${meta.semester} · TA ${settings.academicYear}`,
      [`Total Siswa: ${rows.length}`, `Dicetak: ${formatIndoDate(getTodayIsoDate())}`],
    )}

    <table class="grid">
      <thead>
        <tr>
          <th class="center" style="width:32px;">No</th>
          <th style="width:105px;">NIS</th>
          <th>Nama Lengkap</th>
          <th class="center" style="width:80px;">Kelas</th>
          <th class="num" style="width:58px;">Hadir</th>
          <th class="num" style="width:52px;">Izin</th>
          <th class="num" style="width:56px;">Sakit</th>
          <th class="num" style="width:52px;">Alpa</th>
          <th class="num" style="width:62px;">Total</th>
          <th class="num" style="width:74px;">% Hadir</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      ${
        rows.length > 0
          ? `<tfoot>
              <tr>
                <td colspan="4" style="text-align:right;">Total Akumulasi</td>
                <td class="num">${totalH}</td>
                <td class="num">${totalI}</td>
                <td class="num">${totalS}</td>
                <td class="num">${totalA}</td>
                <td class="num">${totalAll}</td>
                <td class="num">${totalAll > 0 ? `${overallPct.toFixed(1)}%` : '—'}</td>
              </tr>
            </tfoot>`
          : ''
      }
    </table>

    ${renderSignaturesHtml(formatIndoDate(getTodayIsoDate()), '')}

    ${settings.footerText ? `<div class="doc-footer">${escapeHtml(settings.footerText)}</div>` : ''}
  `;
}

export function buildAttendanceRecapReportHtml(
  rows: PrintableAttendanceRecapRow[],
  settings: GradingSettings,
  meta: { periodLabel: string; classLabel: string; semester: string },
  includeToolbar = false,
): string {
  return wrapHtmlDocument(
    `Rekap Presensi - ${meta.classLabel} - ${settings.schoolName}`,
    'landscape',
    attendanceRecapBody(rows, settings, meta),
    includeToolbar,
  );
}

export function buildAttendanceRecapWordHtml(
  rows: PrintableAttendanceRecapRow[],
  settings: GradingSettings,
  meta: { periodLabel: string; classLabel: string; semester: string },
): string {
  return wrapWordDocument(
    `Rekap Presensi - ${meta.classLabel} - ${settings.schoolName}`,
    'landscape',
    attendanceRecapBody(rows, settings, meta),
  );
}

export function buildAttendanceRecapExcelHtml(
  rows: PrintableAttendanceRecapRow[],
  settings: GradingSettings,
  meta: { periodLabel: string; classLabel: string; semester: string },
): string {
  const totalH = rows.reduce((a, r) => a + r.hadir, 0);
  const totalI = rows.reduce((a, r) => a + r.izin, 0);
  const totalS = rows.reduce((a, r) => a + r.sakit, 0);
  const totalA = rows.reduce((a, r) => a + r.alpa, 0);
  const totalAll = totalH + totalI + totalS + totalA;
  const overallPct = totalAll > 0 ? Number(((totalH / totalAll) * 100).toFixed(1)) : 0;

  const rowsHtml = rows
    .map(
      (r, idx) => `
      <tr>
        <td class="cell-num">${idx + 1}</td>
        <td class="cell" x:str>${escapeExcelText(r.nis)}</td>
        <td class="cell" x:str>${escapeExcelText(r.name)}</td>
        <td class="cell-center" x:str>${escapeExcelText(r.className)}</td>
        <td class="cell-num">${r.hadir}</td>
        <td class="cell-num">${r.izin}</td>
        <td class="cell-num">${r.sakit}</td>
        <td class="cell-num">${r.alpa}</td>
        <td class="cell-num"><b>${r.total}</b></td>
        <td class="cell-num-dec"><b>${r.total > 0 ? Number(r.percentage.toFixed(1)) : 0}</b></td>
      </tr>
    `,
    )
    .join('');

  const body = `
    <table>
      <tr><td class="title" colspan="10">${escapeExcelText(settings.schoolName)}</td></tr>
      <tr><td class="subtitle" colspan="10">Rekapitulasi Presensi Siswa · Kelas ${escapeExcelText(meta.classLabel)} · ${escapeExcelText(meta.periodLabel)} · Semester ${escapeExcelText(meta.semester)} · TA ${escapeExcelText(settings.academicYear)}</td></tr>
      <tr><td class="subtitle" colspan="10">Total Siswa: ${rows.length} · Dicetak: ${escapeExcelText(formatIndoDate(getTodayIsoDate()))}</td></tr>
      <tr><td colspan="10" style="border:none;height:6px;"></td></tr>
      <thead>
        <tr>
          <th class="hdr-center">No</th>
          <th class="hdr">NIS</th>
          <th class="hdr">Nama Lengkap</th>
          <th class="hdr-center">Kelas</th>
          <th class="hdr-right">Hadir</th>
          <th class="hdr-right">Izin</th>
          <th class="hdr-right">Sakit</th>
          <th class="hdr-right">Alpa</th>
          <th class="hdr-right">Total Hari</th>
          <th class="hdr-right">% Hadir</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        ${
          rows.length > 0
            ? `<tr>
                <td class="summary" colspan="4" style="text-align:right;">Total Akumulasi</td>
                <td class="summary" style="text-align:right;">${totalH}</td>
                <td class="summary" style="text-align:right;">${totalI}</td>
                <td class="summary" style="text-align:right;">${totalS}</td>
                <td class="summary" style="text-align:right;">${totalA}</td>
                <td class="summary" style="text-align:right;">${totalAll}</td>
                <td class="summary-num">${overallPct}</td>
              </tr>`
            : ''
        }
      </tbody>
      ${settings.footerText ? `<tr><td class="footer" colspan="10">${escapeExcelText(settings.footerText)}</td></tr>` : ''}
    </table>
  `;

  return wrapExcelDocument(`Rekap Presensi - ${meta.classLabel}`, 'Rekap Presensi', body);
}

// ==========================================
// 5. REKAPITULASI & LAPORAN RINGKASAN KELAS
// ==========================================

export interface PrintableClassSummaryRow {
  className: string;
  homeroom: string;
  studentCount: number;
  gradedCount: number;
  averageScore: number;
  tuntasCount: number;
  remedialCount: number;
  attendancePct: number;
  attendanceRecords: number;
  journalCount: number;
}

function classSummaryBody(
  rows: PrintableClassSummaryRow[],
  settings: GradingSettings,
  meta: { subjectLabel: string; periodLabel: string; semester: string },
): string {
  const rowsHtml = rows
    .map(
      (r, idx) => `
      <tr>
        <td class="center">${idx + 1}</td>
        <td><strong>${escapeHtml(r.className)}</strong></td>
        <td>${escapeHtml(r.homeroom || '—')}</td>
        <td class="num">${r.studentCount}</td>
        <td class="num">${r.gradedCount}</td>
        <td class="num"><strong>${r.gradedCount > 0 ? escapeHtml(formatAverage(r.averageScore)) : '—'}</strong></td>
        <td class="num">${r.tuntasCount}</td>
        <td class="num">${r.remedialCount}</td>
        <td class="num">${r.attendanceRecords > 0 ? `${r.attendancePct.toFixed(1)}%` : '—'}</td>
        <td class="num">${r.journalCount}</td>
      </tr>
    `,
    )
    .join('');

  const totalStudents = rows.reduce((a, r) => a + r.studentCount, 0);
  const totalGraded = rows.reduce((a, r) => a + r.gradedCount, 0);
  const totalTuntas = rows.reduce((a, r) => a + r.tuntasCount, 0);
  const totalRemedial = rows.reduce((a, r) => a + r.remedialCount, 0);
  const totalJournals = rows.reduce((a, r) => a + r.journalCount, 0);
  const weightedAvgSum = rows.reduce((a, r) => a + r.averageScore * r.gradedCount, 0);
  const avgAll = totalGraded > 0 ? weightedAvgSum / totalGraded : 0;

  return `
    ${renderLetterheadHtml(
      settings,
      `Laporan Ringkasan Kelas · ${meta.subjectLabel} · ${meta.periodLabel} · Semester ${meta.semester} · TA ${settings.academicYear}`,
      [`KKM: ${settings.kkm}`, `Dicetak: ${formatIndoDate(getTodayIsoDate())}`],
    )}

    <table class="grid">
      <thead>
        <tr>
          <th class="center" style="width:30px;">No</th>
          <th>Kelas</th>
          <th>Wali Kelas</th>
          <th class="num">Siswa</th>
          <th class="num">Data Nilai</th>
          <th class="num">Rata-rata</th>
          <th class="num">Tuntas</th>
          <th class="num">Remedial</th>
          <th class="num">% Hadir</th>
          <th class="num">Jurnal</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      ${
        rows.length > 0
          ? `<tfoot>
              <tr>
                <td colspan="3" style="text-align:right;">Total / Rata-rata Keseluruhan</td>
                <td class="num">${totalStudents}</td>
                <td class="num">${totalGraded}</td>
                <td class="num">${totalGraded > 0 ? escapeHtml(formatAverage(avgAll)) : '—'}</td>
                <td class="num">${totalTuntas}</td>
                <td class="num">${totalRemedial}</td>
                <td class="num">—</td>
                <td class="num">${totalJournals}</td>
              </tr>
            </tfoot>`
          : ''
      }
    </table>

    ${renderSignaturesHtml(formatIndoDate(getTodayIsoDate()), '')}

    ${settings.footerText ? `<div class="doc-footer">${escapeHtml(settings.footerText)}</div>` : ''}
  `;
}

export function buildClassSummaryReportHtml(
  rows: PrintableClassSummaryRow[],
  settings: GradingSettings,
  meta: { subjectLabel: string; periodLabel: string; semester: string },
  includeToolbar = false,
): string {
  return wrapHtmlDocument(
    `Laporan Ringkasan - ${settings.schoolName}`,
    'landscape',
    classSummaryBody(rows, settings, meta),
    includeToolbar,
  );
}

export function buildClassSummaryWordHtml(
  rows: PrintableClassSummaryRow[],
  settings: GradingSettings,
  meta: { subjectLabel: string; periodLabel: string; semester: string },
): string {
  return wrapWordDocument(
    `Laporan Ringkasan - ${settings.schoolName}`,
    'landscape',
    classSummaryBody(rows, settings, meta),
  );
}

export function buildClassSummaryExcelHtml(
  rows: PrintableClassSummaryRow[],
  settings: GradingSettings,
  meta: { subjectLabel: string; periodLabel: string; semester: string },
): string {
  const rowsHtml = rows
    .map(
      (r, idx) => `
      <tr>
        <td class="cell-num">${idx + 1}</td>
        <td class="cell" x:str><b>${escapeExcelText(r.className)}</b></td>
        <td class="cell" x:str>${escapeExcelText(r.homeroom || '—')}</td>
        <td class="cell-num">${r.studentCount}</td>
        <td class="cell-num">${r.gradedCount}</td>
        <td class="${r.gradedCount > 0 ? 'cell-num-dec' : 'cell-center'}"><b>${r.gradedCount > 0 ? Number(r.averageScore.toFixed(2)) : '—'}</b></td>
        <td class="cell-num">${r.tuntasCount}</td>
        <td class="cell-num">${r.remedialCount}</td>
        <td class="${r.attendanceRecords > 0 ? 'cell-num-dec' : 'cell-center'}">${r.attendanceRecords > 0 ? Number(r.attendancePct.toFixed(1)) : '—'}</td>
        <td class="cell-num">${r.journalCount}</td>
      </tr>
    `,
    )
    .join('');

  const totalStudents = rows.reduce((a, r) => a + r.studentCount, 0);
  const totalGraded = rows.reduce((a, r) => a + r.gradedCount, 0);
  const totalTuntas = rows.reduce((a, r) => a + r.tuntasCount, 0);
  const totalRemedial = rows.reduce((a, r) => a + r.remedialCount, 0);
  const totalJournals = rows.reduce((a, r) => a + r.journalCount, 0);
  const weightedAvgSum = rows.reduce((a, r) => a + r.averageScore * r.gradedCount, 0);
  const avgAll = totalGraded > 0 ? Number((weightedAvgSum / totalGraded).toFixed(2)) : 0;

  const body = `
    <table>
      <tr><td class="title" colspan="10">${escapeExcelText(settings.schoolName)}</td></tr>
      <tr><td class="subtitle" colspan="10">Laporan Ringkasan Kelas · ${escapeExcelText(meta.subjectLabel)} · ${escapeExcelText(meta.periodLabel)} · Semester ${escapeExcelText(meta.semester)} · TA ${escapeExcelText(settings.academicYear)}</td></tr>
      <tr><td class="subtitle" colspan="10">KKM: ${escapeExcelText(settings.kkm)} · Dicetak: ${escapeExcelText(formatIndoDate(getTodayIsoDate()))}</td></tr>
      <tr><td colspan="10" style="border:none;height:6px;"></td></tr>
      <thead>
        <tr>
          <th class="hdr-center">No</th>
          <th class="hdr">Kelas</th>
          <th class="hdr">Wali Kelas</th>
          <th class="hdr-right">Siswa</th>
          <th class="hdr-right">Data Nilai</th>
          <th class="hdr-right">Rata-rata</th>
          <th class="hdr-right">Tuntas</th>
          <th class="hdr-right">Remedial</th>
          <th class="hdr-right">% Hadir</th>
          <th class="hdr-right">Jurnal</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        ${
          rows.length > 0
            ? `<tr>
                <td class="summary" colspan="3" style="text-align:right;">Total / Rata-rata Keseluruhan</td>
                <td class="summary" style="text-align:right;">${totalStudents}</td>
                <td class="summary" style="text-align:right;">${totalGraded}</td>
                <td class="summary-num">${avgAll}</td>
                <td class="summary" style="text-align:right;">${totalTuntas}</td>
                <td class="summary" style="text-align:right;">${totalRemedial}</td>
                <td class="summary" style="text-align:center;">—</td>
                <td class="summary" style="text-align:right;">${totalJournals}</td>
              </tr>`
            : ''
        }
      </tbody>
      ${settings.footerText ? `<tr><td class="footer" colspan="10">${escapeExcelText(settings.footerText)}</td></tr>` : ''}
    </table>
  `;

  return wrapExcelDocument(`Laporan Ringkasan - ${settings.schoolName}`, 'Ringkasan Kelas', body);
}

// ==========================================
// PRINT & DOWNLOAD HELPERS
// ==========================================

function triggerBlobDownload(content: string, mimeType: string, filename: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Print an HTML document synchronously inside a hidden same-origin iframe so
 * browser user-activation is preserved and the SPA chrome is completely excluded.
 */
export function printHtmlDocument(html: string): boolean {
  try {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.opacity = '0';
    iframe.style.border = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    const win = iframe.contentWindow;
    const doc = win?.document;
    if (!win || !doc) {
      iframe.remove();
      return false;
    }

    doc.open();
    doc.write(html);
    doc.close();

    // Invoke print synchronously inside the click gesture
    win.focus();
    win.print();

    window.setTimeout(() => {
      iframe.remove();
    }, 60_000);

    return true;
  } catch {
    return false;
  }
}

/**
 * Download a standalone, self-contained HTML file containing embedded print CSS
 * so users can print or Save as PDF reliably even inside restricted iframes.
 */
export function downloadPrintableHtml(html: string, filename: string): void {
  triggerBlobDownload(html, 'text/html;charset=utf-8', ensureExtension(filename, '.html'));
}

/**
 * Download an MS Word-compatible (.doc) document with print page setup,
 * Kop Sekolah, logo, tables, and signature blocks.
 */
export function downloadWordDocument(html: string, filename: string): void {
  triggerBlobDownload(
    `\uFEFF${html}`,
    'application/msword;charset=utf-8',
    ensureExtension(filename, '.doc'),
  );
}

/**
 * Download an MS Excel-compatible (.xls) spreadsheet with gridlines,
 * header styling, and preserved leading zeros for text/NIS fields.
 */
export function downloadExcelDocument(html: string, filename: string): void {
  triggerBlobDownload(
    `\uFEFF${html}`,
    'application/vnd.ms-excel;charset=utf-8',
    ensureExtension(filename, '.xls'),
  );
}
