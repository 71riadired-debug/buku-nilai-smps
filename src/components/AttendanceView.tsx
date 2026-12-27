import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCheck,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Save,
  Search,
} from 'lucide-react';
import {
  ATTENDANCE_STATUS_META,
  AttendanceRecord,
  AttendanceStatus,
  ClassRecord,
  GradingSettings,
  Semester,
  StudentRecord,
  buildAttendanceDocId,
  exportAttendanceDailyCsv,
  exportAttendanceRecapCsv,
  formatIndoDate,
  getManagedClassNames,
  getTodayIsoDate,
} from '../types/academic';
import { PrintPreviewModal } from './PrintPreviewModal';
import {
  PrintableAttendanceDailyRow,
  PrintableAttendanceRecapRow,
  buildAttendanceDailyExcelHtml,
  buildAttendanceDailyReportHtml,
  buildAttendanceDailyWordHtml,
  buildAttendanceRecapExcelHtml,
  buildAttendanceRecapReportHtml,
  buildAttendanceRecapWordHtml,
  downloadExcelDocument,
  downloadWordDocument,
} from '../utils/printDocument';

export interface AttendanceSaveItem {
  id: string;
  studentId: string;
  studentName: string;
  studentNis: string;
  className: string;
  date: string;
  semester: Semester;
  academicYear: string;
  status: AttendanceStatus;
  note: string;
}

interface AttendanceViewProps {
  students: StudentRecord[];
  classes: ClassRecord[];
  attendance: AttendanceRecord[];
  settings: GradingSettings;
  defaultClassName?: string;
  onBatchSaveAttendance: (items: AttendanceSaveItem[]) => Promise<void>;
}

interface DraftEntry {
  status: AttendanceStatus;
  note: string;
}

const STATUS_LIST: AttendanceStatus[] = ['H', 'I', 'S', 'A'];

const STATUS_BUTTON_STYLES: Record<AttendanceStatus, { active: string; inactive: string }> = {
  H: {
    active: 'bg-emerald-600 text-white border-emerald-600',
    inactive: 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300 hover:text-emerald-700',
  },
  I: {
    active: 'bg-blue-600 text-white border-blue-600',
    inactive: 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-blue-700',
  },
  S: {
    active: 'bg-amber-500 text-white border-amber-500',
    inactive: 'bg-white text-slate-600 border-slate-200 hover:border-amber-300 hover:text-amber-700',
  },
  A: {
    active: 'bg-red-600 text-white border-red-600',
    inactive: 'bg-white text-slate-600 border-slate-200 hover:border-red-300 hover:text-red-700',
  },
};

function formatMonthLabel(monthValue: string): string {
  if (!/^[0-9]{4}-[0-9]{2}$/.test(monthValue)) return 'Semua Bulan';
  const [y, m] = monthValue.split('-').map(Number);
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  students,
  classes,
  attendance,
  settings,
  defaultClassName,
  onBatchSaveAttendance,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'daily' | 'recap'>('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayIsoDate());
  const [selectedMonth, setSelectedMonth] = useState(getTodayIsoDate().slice(0, 7));
  const [recapAllMonths, setRecapAllMonths] = useState(false);
  const [filterClass, setFilterClass] = useState(defaultClassName || 'ALL');
  const [filterSemester, setFilterSemester] = useState<Semester>(settings.semester);
  const [searchQuery, setSearchQuery] = useState('');
  const [drafts, setDrafts] = useState<Record<string, DraftEntry>>({});
  const [saving, setSaving] = useState(false);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [printLogoError, setPrintLogoError] = useState(false);

  useEffect(() => {
    setFilterSemester(settings.semester);
  }, [settings.semester]);

  const classOptions = useMemo(
    () =>
      getManagedClassNames(classes, [
        ...students.map((s) => s.className),
        ...attendance.map((a) => a.className),
      ]),
    [classes, students, attendance],
  );

  // Reset drafts whenever date changes so stale unsaved marks don't bleed across days
  useEffect(() => {
    setDrafts({});
  }, [selectedDate]);

  // Existing records indexed by doc ID
  const attendanceById = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    attendance.forEach((rec) => map.set(rec.id, rec));
    return map;
  }, [attendance]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => {
        const matchClass = filterClass === 'ALL' || s.className === filterClass;
        const matchQuery =
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q);
        return matchClass && matchQuery;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [students, filterClass, searchQuery]);

  // Daily rows
  const dailyRows = useMemo(() => {
    return filteredStudents.map((s) => {
      const docId = buildAttendanceDocId(s.id, selectedDate);
      const existing = attendanceById.get(docId);
      const draft = drafts[docId];
      const status: AttendanceStatus | null = draft?.status ?? existing?.status ?? null;
      const note = draft?.note ?? existing?.note ?? '';
      const isDirty = Boolean(
        draft && (!existing || draft.status !== existing.status || draft.note.trim() !== existing.note),
      );
      return {
        student: s,
        docId,
        existing,
        status,
        note,
        isDirty,
      };
    });
  }, [filteredStudents, selectedDate, attendanceById, drafts]);

  const dirtyRows = useMemo(() => dailyRows.filter((r) => r.isDirty && r.status !== null), [dailyRows]);

  const dailySummary = useMemo(() => {
    let H = 0;
    let I = 0;
    let S = 0;
    let A = 0;
    let unset = 0;
    dailyRows.forEach((r) => {
      if (r.status === 'H') H += 1;
      else if (r.status === 'I') I += 1;
      else if (r.status === 'S') S += 1;
      else if (r.status === 'A') A += 1;
      else unset += 1;
    });
    const recorded = H + I + S + A;
    const pct = recorded > 0 ? (H / recorded) * 100 : 0;
    return { total: dailyRows.length, H, I, S, A, unset, recorded, pct };
  }, [dailyRows]);

  // Recap rows
  const recapRows = useMemo<PrintableAttendanceRecapRow[]>(() => {
    const filteredAtt = attendance.filter((a) => {
      if (a.semester !== filterSemester) return false;
      if (a.academicYear !== settings.academicYear) return false;
      if (!recapAllMonths && selectedMonth && !a.date.startsWith(`${selectedMonth}-`)) return false;
      return true;
    });

    const statsByStudent = new Map<string, { H: number; I: number; S: number; A: number }>();
    filteredAtt.forEach((a) => {
      const prev = statsByStudent.get(a.studentId) || { H: 0, I: 0, S: 0, A: 0 };
      prev[a.status] += 1;
      statsByStudent.set(a.studentId, prev);
    });

    return filteredStudents.map((s) => {
      const stat = statsByStudent.get(s.id) || { H: 0, I: 0, S: 0, A: 0 };
      const total = stat.H + stat.I + stat.S + stat.A;
      return {
        nis: s.nis,
        name: s.name,
        className: s.className,
        hadir: stat.H,
        izin: stat.I,
        sakit: stat.S,
        alpa: stat.A,
        total,
        percentage: total > 0 ? (stat.H / total) * 100 : 0,
      };
    });
  }, [attendance, filteredStudents, filterSemester, settings.academicYear, recapAllMonths, selectedMonth]);

  const setRowStatus = (docId: string, existing: AttendanceRecord | undefined, nextStatus: AttendanceStatus) => {
    setDrafts((prev) => {
      const curNote = prev[docId]?.note ?? existing?.note ?? '';
      return {
        ...prev,
        [docId]: { status: nextStatus, note: curNote },
      };
    });
  };

  const setRowNote = (docId: string, existing: AttendanceRecord | undefined, nextNote: string) => {
    setDrafts((prev) => {
      const curStatus: AttendanceStatus = prev[docId]?.status ?? existing?.status ?? 'H';
      return {
        ...prev,
        [docId]: { status: curStatus, note: nextNote.slice(0, 200) },
      };
    });
  };

  const handleMarkAllPresent = () => {
    setDrafts((prev) => {
      const next = { ...prev };
      dailyRows.forEach((r) => {
        const curNote = next[r.docId]?.note ?? r.existing?.note ?? '';
        next[r.docId] = { status: 'H', note: curNote };
      });
      return next;
    });
  };

  const handleSave = async () => {
    const itemsToSave: AttendanceSaveItem[] = dirtyRows.map((r) => ({
      id: r.docId,
      studentId: r.student.id,
      studentName: r.student.name,
      studentNis: r.student.nis,
      className: r.student.className,
      date: selectedDate,
      semester: filterSemester,
      academicYear: settings.academicYear,
      status: r.status as AttendanceStatus,
      note: r.note.trim(),
    }));

    if (itemsToSave.length === 0) return;

    setSaving(true);
    try {
      await onBatchSaveAttendance(itemsToSave);
      setDrafts((prev) => {
        const next = { ...prev };
        itemsToSave.forEach((item) => {
          delete next[item.id];
        });
        return next;
      });
    } finally {
      setSaving(false);
    }
  };

  const classLabel = filterClass === 'ALL' ? 'Semua Kelas' : filterClass;
  const classSlug =
    filterClass === 'ALL' ? 'semua' : filterClass.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const periodLabel = recapAllMonths ? 'Satu Semester Penuh' : formatMonthLabel(selectedMonth);

  const printableDailyRows: PrintableAttendanceDailyRow[] = dailyRows.map((r) => ({
    nis: r.student.nis,
    name: r.student.name,
    className: r.student.className,
    statusLabel: r.status ? ATTENDANCE_STATUS_META[r.status].label : 'Belum Diisi',
    note: r.note,
  }));

  const dailySummaryLine = `Total: ${dailySummary.total} siswa · Hadir: ${dailySummary.H} · Izin: ${dailySummary.I} · Sakit: ${dailySummary.S} · Alpa: ${dailySummary.A} · Belum diisi: ${dailySummary.unset}`;

  const handleDownloadWord = () => {
    if (activeSubTab === 'daily') {
      downloadWordDocument(
        buildAttendanceDailyWordHtml(printableDailyRows, settings, {
          dateLabel: formatIndoDate(selectedDate),
          classLabel,
          summaryLine: dailySummaryLine,
        }),
        `presensi-harian-${classSlug}-${selectedDate}.doc`,
      );
    } else {
      downloadWordDocument(
        buildAttendanceRecapWordHtml(recapRows, settings, {
          periodLabel,
          classLabel,
          semester: filterSemester,
        }),
        `rekap-presensi-${classSlug}-${recapAllMonths ? 'semester' : selectedMonth}.doc`,
      );
    }
  };

  const handleDownloadExcel = () => {
    if (activeSubTab === 'daily') {
      downloadExcelDocument(
        buildAttendanceDailyExcelHtml(printableDailyRows, settings, {
          dateLabel: formatIndoDate(selectedDate),
          classLabel,
          summaryLine: dailySummaryLine,
        }),
        `presensi-harian-${classSlug}-${selectedDate}.xls`,
      );
    } else {
      downloadExcelDocument(
        buildAttendanceRecapExcelHtml(recapRows, settings, {
          periodLabel,
          classLabel,
          semester: filterSemester,
        }),
        `rekap-presensi-${classSlug}-${recapAllMonths ? 'semester' : selectedMonth}.xls`,
      );
    }
  };

  const handleDownloadCsv = () => {
    if (activeSubTab === 'daily') {
      exportAttendanceDailyCsv(
        printableDailyRows.map((r) => ({ ...r, date: selectedDate })),
        `presensi-harian-${classSlug}-${selectedDate}.csv`,
      );
    } else {
      exportAttendanceRecapCsv(
        recapRows,
        `rekap-presensi-${classSlug}-${recapAllMonths ? 'semester' : selectedMonth}.csv`,
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Presensi Siswa
          </h1>
          <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2">
            <span>Catat kehadiran harian (Hadir, Izin, Sakit, Alpa) dan rekap per periode</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">TA {settings.academicYear}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeSubTab === 'daily' && dirtyRows.length > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : `Simpan Presensi (${dirtyRows.length})`}
            </button>
          )}
          <button
            type="button"
            disabled={filteredStudents.length === 0}
            onClick={handleDownloadWord}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Word
          </button>
          <button
            type="button"
            disabled={filteredStudents.length === 0}
            onClick={handleDownloadExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
          <button
            type="button"
            disabled={filteredStudents.length === 0}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            disabled={filteredStudents.length === 0}
            onClick={() => {
              setPrintLogoError(false);
              setPrintPreviewOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
        </div>
      </div>

      {/* Sub-tab switcher */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg no-print" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'daily'}
          onClick={() => setActiveSubTab('daily')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeSubTab === 'daily'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Input Presensi Harian
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'recap'}
          onClick={() => setActiveSubTab('recap')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeSubTab === 'recap'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Rekap Presensi
        </button>
      </div>

      {activeSubTab === 'daily' ? (
        <>
          {/* Daily KPI strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 no-print">
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-500">Total Siswa</div>
              <div className="font-mono text-xl font-semibold tabular-nums text-slate-900 mt-0.5">
                {dailySummary.total}
              </div>
            </div>
            <div className="bg-white border border-emerald-200 rounded-xl p-3.5">
              <div className="text-[11px] text-emerald-700 font-medium">Hadir (H)</div>
              <div className="font-mono text-xl font-semibold tabular-nums text-emerald-700 mt-0.5">
                {dailySummary.H}
              </div>
            </div>
            <div className="bg-white border border-blue-200 rounded-xl p-3.5">
              <div className="text-[11px] text-blue-700 font-medium">Izin (I)</div>
              <div className="font-mono text-xl font-semibold tabular-nums text-blue-700 mt-0.5">
                {dailySummary.I}
              </div>
            </div>
            <div className="bg-white border border-amber-200 rounded-xl p-3.5">
              <div className="text-[11px] text-amber-700 font-medium">Sakit (S)</div>
              <div className="font-mono text-xl font-semibold tabular-nums text-amber-700 mt-0.5">
                {dailySummary.S}
              </div>
            </div>
            <div className="bg-white border border-red-200 rounded-xl p-3.5">
              <div className="text-[11px] text-red-700 font-medium">Alpa (A)</div>
              <div className="font-mono text-xl font-semibold tabular-nums text-red-700 mt-0.5">
                {dailySummary.A}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-500">Kehadiran</div>
              <div className="font-mono text-xl font-semibold tabular-nums text-slate-900 mt-0.5">
                {dailySummary.recorded > 0 ? `${dailySummary.pct.toFixed(1)}%` : '—'}
              </div>
            </div>
          </div>

          {/* Filter bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center gap-3 no-print">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari NIS atau nama siswa..."
                className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="Tanggal presensi"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
              />
              <select
                aria-label="Filter kelas presensi"
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="ALL">Semua Kelas</option>
                {classOptions.map((cls) => (
                  <option key={cls} value={cls}>
                    Kelas {cls}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter semester"
                value={filterSemester}
                onChange={(e) => setFilterSemester(e.target.value as Semester)}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
              <button
                type="button"
                disabled={dailyRows.length === 0}
                onClick={handleMarkAllPresent}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Semua Hadir
              </button>
            </div>
          </div>

          {/* Daily table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {students.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Belum ada siswa terdaftar. Tambahkan siswa terlebih dahulu di menu Data Siswa.
              </div>
            ) : dailyRows.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Tidak ada siswa pada kelas atau kata kunci pencarian tersebut.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4 w-12 text-center">No</th>
                      <th className="py-3 px-4">NIS</th>
                      <th className="py-3 px-4">Nama Siswa</th>
                      <th className="py-3 px-4">Kelas</th>
                      <th className="py-3 px-4 text-center">Status Kehadiran</th>
                      <th className="py-3 px-4">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {dailyRows.map((row, idx) => (
                      <tr
                        key={row.docId}
                        className={`transition-colors ${
                          row.isDirty ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="py-2.5 px-4 text-center font-mono text-xs tabular-nums text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                          {row.student.nis}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {row.student.name}
                          {row.isDirty && (
                            <span
                              className="ml-2 text-[10px] font-medium text-amber-700"
                              title="Belum disimpan"
                            >
                              •
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {row.student.className}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center justify-center gap-1.5">
                            {STATUS_LIST.map((code) => {
                              const active = row.status === code;
                              const styles = STATUS_BUTTON_STYLES[code];
                              return (
                                <button
                                  key={code}
                                  type="button"
                                  title={ATTENDANCE_STATUS_META[code].label}
                                  aria-label={`${row.student.name} ${ATTENDANCE_STATUS_META[code].label}`}
                                  aria-pressed={active}
                                  onClick={() => setRowStatus(row.docId, row.existing, code)}
                                  className={`w-8 h-8 rounded-md text-xs font-semibold border transition-colors ${
                                    active ? styles.active : styles.inactive
                                  }`}
                                >
                                  {code}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 min-w-[180px]">
                          <input
                            type="text"
                            maxLength={200}
                            value={row.note}
                            onChange={(e) => setRowNote(row.docId, row.existing, e.target.value)}
                            placeholder="Catatan (opsional)"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#1D4ED8]"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Keterangan status: <strong>H</strong> Hadir · <strong>I</strong> Izin ·{' '}
              <strong>S</strong> Sakit · <strong>A</strong> Alpa
            </span>
            {dirtyRows.length > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Menyimpan...' : `Simpan Perubahan (${dirtyRows.length} siswa)`}
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          {/* Recap filter bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center gap-3 no-print">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari NIS atau nama siswa..."
                className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={recapAllMonths}
                  onChange={(e) => setRecapAllMonths(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                Semua Bulan
              </label>
              {!recapAllMonths && (
                <input
                  type="month"
                  aria-label="Pilih bulan rekap"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
                />
              )}
              <select
                aria-label="Filter kelas rekap"
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="ALL">Semua Kelas</option>
                {classOptions.map((cls) => (
                  <option key={cls} value={cls}>
                    Kelas {cls}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter semester rekap"
                value={filterSemester}
                onChange={(e) => setFilterSemester(e.target.value as Semester)}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
          </div>

          {/* Recap table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {recapRows.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Tidak ada siswa pada kelas atau kata kunci pencarian tersebut.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4 w-12 text-center">No</th>
                      <th className="py-3 px-4">NIS</th>
                      <th className="py-3 px-4">Nama Siswa</th>
                      <th className="py-3 px-4">Kelas</th>
                      <th className="py-3 px-4 text-right text-emerald-700">Hadir</th>
                      <th className="py-3 px-4 text-right text-blue-700">Izin</th>
                      <th className="py-3 px-4 text-right text-amber-700">Sakit</th>
                      <th className="py-3 px-4 text-right text-red-700">Alpa</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-4 text-right">% Hadir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {recapRows.map((row, idx) => (
                      <tr key={`${row.nis}-${idx}`} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4 text-center font-mono text-xs tabular-nums text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                          {row.nis}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {row.name}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {row.className}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-medium text-emerald-700">
                          {row.hadir}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-medium text-blue-700">
                          {row.izin}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-medium text-amber-700">
                          {row.sakit}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-medium text-red-700">
                          {row.alpa}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-semibold text-slate-900">
                          {row.total}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-semibold text-slate-900">
                          {row.total > 0 ? `${row.percentage.toFixed(1)}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Print Preview Modal */}
      {printPreviewOpen && activeSubTab === 'daily' && (
        <PrintPreviewModal
          title={`Pratinjau Presensi Harian (${printableDailyRows.length} siswa)`}
          subtitle={`Kelas ${classLabel} · ${formatIndoDate(selectedDate)}`}
          orientation="portrait"
          filename={`presensi-harian-${classSlug}-${selectedDate}`}
          printHtml={buildAttendanceDailyReportHtml(
            printableDailyRows,
            settings,
            { dateLabel: formatIndoDate(selectedDate), classLabel, summaryLine: dailySummaryLine },
            false,
          )}
          downloadHtml={buildAttendanceDailyReportHtml(
            printableDailyRows,
            settings,
            { dateLabel: formatIndoDate(selectedDate), classLabel, summaryLine: dailySummaryLine },
            true,
          )}
          wordHtml={buildAttendanceDailyWordHtml(printableDailyRows, settings, {
            dateLabel: formatIndoDate(selectedDate),
            classLabel,
            summaryLine: dailySummaryLine,
          })}
          excelHtml={buildAttendanceDailyExcelHtml(printableDailyRows, settings, {
            dateLabel: formatIndoDate(selectedDate),
            classLabel,
            summaryLine: dailySummaryLine,
          })}
          onClose={() => setPrintPreviewOpen(false)}
        >
          <div className="text-slate-900">
            <div className="flex items-center justify-between pb-3 mb-4 border-b-2 border-slate-900">
              <div className="flex items-center gap-3">
                {settings.schoolLogoUrl && !printLogoError ? (
                  <img
                    src={settings.schoolLogoUrl}
                    alt={`Logo ${settings.schoolName}`}
                    referrerPolicy="no-referrer"
                    onError={() => setPrintLogoError(true)}
                    className="w-11 h-11 object-contain"
                  />
                ) : null}
                <div>
                  <div className="font-display text-base font-bold">{settings.schoolName}</div>
                  <div className="text-[11px] text-slate-600">
                    Daftar Presensi Harian · Kelas {classLabel} · {formatIndoDate(selectedDate)} · TA{' '}
                    {settings.academicYear}
                  </div>
                </div>
              </div>
              <div className="text-right text-[10px] font-mono text-slate-600">
                <div>Semester {settings.semester}</div>
                <div>Dicetak: {formatIndoDate(getTodayIsoDate())}</div>
              </div>
            </div>

            <p className="text-[11px] text-slate-700 mb-3">{dailySummaryLine}</p>

            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-100 text-[9.5px] font-semibold uppercase tracking-wide text-slate-700">
                  <th className="border border-slate-300 py-1.5 px-2 text-center w-9">No</th>
                  <th className="border border-slate-300 py-1.5 px-2">NIS</th>
                  <th className="border border-slate-300 py-1.5 px-2">Nama Lengkap</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-center">Kelas</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-center">Status</th>
                  <th className="border border-slate-300 py-1.5 px-2">Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {printableDailyRows.map((r, idx) => (
                  <tr key={`${r.nis}-${idx}`}>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-mono">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 font-mono whitespace-nowrap">
                      {r.nis}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 font-semibold">{r.name}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-center whitespace-nowrap">
                      {r.className}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-semibold">
                      {r.statusLabel}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2">{r.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-12 pt-10 text-xs text-slate-800">
              <div className="text-center">
                <div>Mengetahui,</div>
                <div className="font-semibold">Kepala Sekolah</div>
                <div className="h-14" />
                <div className="underline font-medium">___________________________</div>
              </div>
              <div className="text-center">
                <div>{formatIndoDate(selectedDate)}</div>
                <div className="font-semibold">Guru Mata Pelajaran</div>
                <div className="h-14" />
                <div className="underline font-medium">___________________________</div>
              </div>
            </div>

            {settings.footerText && (
              <div className="mt-8 pt-3 border-t border-slate-200 text-[10px] text-slate-500 text-center">
                {settings.footerText}
              </div>
            )}
          </div>
        </PrintPreviewModal>
      )}

      {printPreviewOpen && activeSubTab === 'recap' && (
        <PrintPreviewModal
          title={`Pratinjau Rekap Presensi (${recapRows.length} siswa)`}
          subtitle={`Kelas ${classLabel} · ${periodLabel} · Semester ${filterSemester}`}
          orientation="landscape"
          filename={`rekap-presensi-${classSlug}-${recapAllMonths ? 'semester' : selectedMonth}`}
          printHtml={buildAttendanceRecapReportHtml(
            recapRows,
            settings,
            { periodLabel, classLabel, semester: filterSemester },
            false,
          )}
          downloadHtml={buildAttendanceRecapReportHtml(
            recapRows,
            settings,
            { periodLabel, classLabel, semester: filterSemester },
            true,
          )}
          wordHtml={buildAttendanceRecapWordHtml(recapRows, settings, {
            periodLabel,
            classLabel,
            semester: filterSemester,
          })}
          excelHtml={buildAttendanceRecapExcelHtml(recapRows, settings, {
            periodLabel,
            classLabel,
            semester: filterSemester,
          })}
          onClose={() => setPrintPreviewOpen(false)}
        >
          <div className="text-slate-900">
            <div className="flex items-center justify-between pb-3 mb-4 border-b-2 border-slate-900">
              <div className="flex items-center gap-3">
                {settings.schoolLogoUrl && !printLogoError ? (
                  <img
                    src={settings.schoolLogoUrl}
                    alt={`Logo ${settings.schoolName}`}
                    referrerPolicy="no-referrer"
                    onError={() => setPrintLogoError(true)}
                    className="w-11 h-11 object-contain"
                  />
                ) : null}
                <div>
                  <div className="font-display text-base font-bold">{settings.schoolName}</div>
                  <div className="text-[11px] text-slate-600">
                    Rekapitulasi Presensi Siswa · Kelas {classLabel} · {periodLabel} · Semester{' '}
                    {filterSemester} · TA {settings.academicYear}
                  </div>
                </div>
              </div>
              <div className="text-right text-[10px] font-mono text-slate-600">
                <div>Total Siswa: {recapRows.length}</div>
                <div>Dicetak: {formatIndoDate(getTodayIsoDate())}</div>
              </div>
            </div>

            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-100 text-[9.5px] font-semibold uppercase tracking-wide text-slate-700">
                  <th className="border border-slate-300 py-1.5 px-2 text-center w-9">No</th>
                  <th className="border border-slate-300 py-1.5 px-2">NIS</th>
                  <th className="border border-slate-300 py-1.5 px-2">Nama Lengkap</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-center">Kelas</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Hadir</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Izin</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Sakit</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Alpa</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Total</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">% Hadir</th>
                </tr>
              </thead>
              <tbody>
                {recapRows.map((r, idx) => (
                  <tr key={`${r.nis}-${idx}`}>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-mono">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 font-mono whitespace-nowrap">
                      {r.nis}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 font-semibold">{r.name}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-center whitespace-nowrap">
                      {r.className}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {r.hadir}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {r.izin}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {r.sakit}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {r.alpa}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono font-semibold">
                      {r.total}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono font-semibold">
                      {r.total > 0 ? `${r.percentage.toFixed(1)}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-12 pt-10 text-xs text-slate-800">
              <div className="text-center">
                <div>Mengetahui,</div>
                <div className="font-semibold">Kepala Sekolah</div>
                <div className="h-14" />
                <div className="underline font-medium">___________________________</div>
              </div>
              <div className="text-center">
                <div>{formatIndoDate(getTodayIsoDate())}</div>
                <div className="font-semibold">Guru Mata Pelajaran</div>
                <div className="h-14" />
                <div className="underline font-medium">___________________________</div>
              </div>
            </div>

            {settings.footerText && (
              <div className="mt-8 pt-3 border-t border-slate-200 text-[10px] text-slate-500 text-center">
                {settings.footerText}
              </div>
            )}
          </div>
        </PrintPreviewModal>
      )}
    </div>
  );
};
