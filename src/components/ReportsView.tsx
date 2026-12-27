import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet, FileText, Printer, Search } from 'lucide-react';
import {
  AttendanceRecord,
  ClassRecord,
  GradeRecord,
  GradingSettings,
  Semester,
  StudentRecord,
  SubjectRecord,
  TeacherJournalRecord,
  exportAttendanceRecapCsv,
  exportClassSummaryCsv,
  exportGradesCsv,
  exportJournalsCsv,
  formatAverage,
  formatIndoDate,
  formatScore,
  getManagedClassNames,
  getManagedSubjectNames,
  getPredikat,
  getTodayIsoDate,
} from '../types/academic';
import { PrintPreviewModal } from './PrintPreviewModal';
import {
  PrintableAttendanceRecapRow,
  PrintableClassSummaryRow,
  PrintableGradeRow,
  buildAttendanceRecapExcelHtml,
  buildAttendanceRecapReportHtml,
  buildAttendanceRecapWordHtml,
  buildClassSummaryExcelHtml,
  buildClassSummaryReportHtml,
  buildClassSummaryWordHtml,
  buildGradesExcelHtml,
  buildGradesReportHtml,
  buildGradesWordHtml,
  buildJournalListExcelHtml,
  buildJournalListHtml,
  buildJournalListWordHtml,
  downloadExcelDocument,
  downloadWordDocument,
} from '../utils/printDocument';

interface ReportsViewProps {
  students: StudentRecord[];
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  grades: GradeRecord[];
  attendance: AttendanceRecord[];
  journals: TeacherJournalRecord[];
  settings: GradingSettings;
  defaultTeacherName: string;
}

type ReportTab = 'summary' | 'grades' | 'attendance' | 'journals';

function formatMonthLabel(monthValue: string): string {
  if (!/^[0-9]{4}-[0-9]{2}$/.test(monthValue)) return 'Semua Bulan';
  const [y, m] = monthValue.split('-').map(Number);
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  students,
  classes,
  subjects,
  grades,
  attendance,
  journals,
  settings,
  defaultTeacherName,
}) => {
  const [activeTab, setActiveTab] = useState<ReportTab>('summary');
  const [filterClass, setFilterClass] = useState('ALL');
  const [filterSubject, setFilterSubject] = useState('ALL');
  const [filterSemester, setFilterSemester] = useState<Semester>(settings.semester);
  const [selectedMonth, setSelectedMonth] = useState(getTodayIsoDate().slice(0, 7));
  const [allMonths, setAllMonths] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [printLogoError, setPrintLogoError] = useState(false);

  useEffect(() => {
    setFilterSemester(settings.semester);
  }, [settings.semester]);

  const classOptions = useMemo(
    () =>
      getManagedClassNames(classes, [
        ...students.map((s) => s.className),
        ...grades.map((g) => g.className),
        ...journals.map((j) => j.className),
      ]),
    [classes, students, grades, journals],
  );

  const subjectOptions = useMemo(
    () =>
      getManagedSubjectNames(subjects, [
        ...grades.map((g) => g.subject),
        ...journals.map((j) => j.subject),
      ]),
    [subjects, grades, journals],
  );

  const homeroomByClass = useMemo(() => {
    const map = new Map<string, string>();
    classes.forEach((c) => {
      if (c.homeroom?.trim()) map.set(c.name, c.homeroom.trim());
    });
    return map;
  }, [classes]);

  // Filtered datasets
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => {
        if (filterClass !== 'ALL' && s.className !== filterClass) return false;
        if (
          q &&
          !s.name.toLowerCase().includes(q) &&
          !s.nis.toLowerCase().includes(q) &&
          !s.className.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [students, filterClass, searchQuery]);

  const filteredGrades = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return grades
      .filter((g) => {
        if (g.academicYear !== settings.academicYear || g.semester !== filterSemester) return false;
        if (filterClass !== 'ALL' && g.className !== filterClass) return false;
        if (filterSubject !== 'ALL' && g.subject !== filterSubject) return false;
        if (
          q &&
          !g.studentName.toLowerCase().includes(q) &&
          !g.studentNis.toLowerCase().includes(q) &&
          !g.subject.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.studentName.localeCompare(b.studentName, 'id'));
  }, [grades, settings.academicYear, filterSemester, filterClass, filterSubject, searchQuery]);

  const filteredAttendance = useMemo(() => {
    return attendance.filter((a) => {
      if (a.academicYear !== settings.academicYear || a.semester !== filterSemester) return false;
      if (filterClass !== 'ALL' && a.className !== filterClass) return false;
      if (!allMonths && selectedMonth && !a.date.startsWith(`${selectedMonth}-`)) return false;
      return true;
    });
  }, [attendance, settings.academicYear, filterSemester, filterClass, allMonths, selectedMonth]);

  const filteredJournals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return journals
      .filter((j) => {
        if (j.academicYear !== settings.academicYear || j.semester !== filterSemester) return false;
        if (filterClass !== 'ALL' && j.className !== filterClass) return false;
        if (filterSubject !== 'ALL' && j.subject !== filterSubject) return false;
        if (!allMonths && selectedMonth && !j.date.startsWith(`${selectedMonth}-`)) return false;
        if (
          q &&
          !j.topic.toLowerCase().includes(q) &&
          !j.activities.toLowerCase().includes(q) &&
          !j.teacherName.toLowerCase().includes(q) &&
          !j.subject.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [
    journals,
    settings.academicYear,
    filterSemester,
    filterClass,
    filterSubject,
    allMonths,
    selectedMonth,
    searchQuery,
  ]);

  // 1. Class summary rows
  const classSummaryRows = useMemo<PrintableClassSummaryRow[]>(() => {
    const targetClasses = filterClass === 'ALL' ? classOptions : [filterClass];
    const q = searchQuery.trim().toLowerCase();

    return targetClasses
      .filter((cls) => {
        if (!q) return true;
        const wali = (homeroomByClass.get(cls) || '').toLowerCase();
        return cls.toLowerCase().includes(q) || wali.includes(q);
      })
      .map((cls) => {
        const clsStudents = students.filter((s) => s.className === cls);
        const clsGrades = grades.filter(
          (g) =>
            g.academicYear === settings.academicYear &&
            g.semester === filterSemester &&
            g.className === cls &&
            (filterSubject === 'ALL' || g.subject === filterSubject),
        );
        const clsAtt = attendance.filter(
          (a) =>
            a.academicYear === settings.academicYear &&
            a.semester === filterSemester &&
            a.className === cls &&
            (allMonths || !selectedMonth || a.date.startsWith(`${selectedMonth}-`)),
        );
        const clsJournals = journals.filter(
          (j) =>
            j.academicYear === settings.academicYear &&
            j.semester === filterSemester &&
            j.className === cls &&
            (filterSubject === 'ALL' || j.subject === filterSubject) &&
            (allMonths || !selectedMonth || j.date.startsWith(`${selectedMonth}-`)),
        );

        const avg =
          clsGrades.length > 0
            ? clsGrades.reduce((sum, g) => sum + g.rataRata, 0) / clsGrades.length
            : 0;
        const tuntas = clsGrades.filter((g) => g.rataRata >= settings.kkm).length;
        const hadir = clsAtt.filter((a) => a.status === 'H').length;

        return {
          className: cls,
          homeroom: homeroomByClass.get(cls) || '',
          studentCount: clsStudents.length,
          gradedCount: clsGrades.length,
          averageScore: avg,
          tuntasCount: tuntas,
          remedialCount: clsGrades.length - tuntas,
          attendancePct: clsAtt.length > 0 ? (hadir / clsAtt.length) * 100 : 0,
          attendanceRecords: clsAtt.length,
          journalCount: clsJournals.length,
        };
      });
  }, [
    filterClass,
    classOptions,
    searchQuery,
    homeroomByClass,
    students,
    grades,
    attendance,
    journals,
    settings,
    filterSemester,
    filterSubject,
    allMonths,
    selectedMonth,
  ]);

  // 2. Grade rows
  const printableGradeRows = useMemo<PrintableGradeRow[]>(
    () =>
      filteredGrades.map((g) => ({
        nis: g.studentNis,
        name: g.studentName,
        className: g.className,
        subject: g.subject,
        hasScores: true,
        tugas: g.tugas,
        ulanganHarian: g.ulanganHarian,
        mid: g.mid,
        asesmen: g.asesmen,
        jumlah: g.jumlah,
        rataRata: g.rataRata,
      })),
    [filteredGrades],
  );

  // 3. Attendance recap rows
  const attendanceRecapRows = useMemo<PrintableAttendanceRecapRow[]>(() => {
    const map = new Map<string, { H: number; I: number; S: number; A: number }>();
    filteredAttendance.forEach((a) => {
      const prev = map.get(a.studentId) || { H: 0, I: 0, S: 0, A: 0 };
      prev[a.status] += 1;
      map.set(a.studentId, prev);
    });
    return filteredStudents.map((s) => {
      const stat = map.get(s.id) || { H: 0, I: 0, S: 0, A: 0 };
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
  }, [filteredAttendance, filteredStudents]);

  // KPI metrics
  const kpi = useMemo(() => {
    const avgScore =
      filteredGrades.length > 0
        ? filteredGrades.reduce((sum, g) => sum + g.rataRata, 0) / filteredGrades.length
        : 0;
    const tuntas = filteredGrades.filter((g) => g.rataRata >= settings.kkm).length;
    const remedial = filteredGrades.length - tuntas;
    const tuntasPct = filteredGrades.length > 0 ? (tuntas / filteredGrades.length) * 100 : 0;

    const H = filteredAttendance.filter((a) => a.status === 'H').length;
    const I = filteredAttendance.filter((a) => a.status === 'I').length;
    const S = filteredAttendance.filter((a) => a.status === 'S').length;
    const A = filteredAttendance.filter((a) => a.status === 'A').length;
    const attPct = filteredAttendance.length > 0 ? (H / filteredAttendance.length) * 100 : 0;

    return {
      totalStudents:
        filterClass === 'ALL'
          ? students.length
          : students.filter((s) => s.className === filterClass).length,
      gradeCount: filteredGrades.length,
      avgScore,
      tuntas,
      remedial,
      tuntasPct,
      attCount: filteredAttendance.length,
      attPct,
      H,
      I,
      S,
      A,
      journalCount: filteredJournals.length,
    };
  }, [filteredGrades, filteredAttendance, filteredJournals, filterClass, students, settings.kkm]);

  const classChartData = useMemo(
    () =>
      classSummaryRows
        .filter((r) => r.gradedCount > 0)
        .map((r) => ({
          name: r.className,
          rataRata: Number(r.averageScore.toFixed(2)),
        })),
    [classSummaryRows],
  );

  const attendanceChartData = useMemo(
    () => [
      { label: 'Hadir', count: kpi.H, fill: '#059669' },
      { label: 'Izin', count: kpi.I, fill: '#2563EB' },
      { label: 'Sakit', count: kpi.S, fill: '#D97706' },
      { label: 'Alpa', count: kpi.A, fill: '#DC2626' },
    ],
    [kpi],
  );

  const classLabel = filterClass === 'ALL' ? 'Semua Kelas' : filterClass;
  const subjectLabel = filterSubject === 'ALL' ? 'Semua Mata Pelajaran' : filterSubject;
  const periodLabel = allMonths ? 'Satu Semester Penuh' : formatMonthLabel(selectedMonth);
  const slugClass =
    filterClass === 'ALL' ? 'semua' : filterClass.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const filterSummaryText = [
    `Kelas: ${classLabel}`,
    `Mapel: ${subjectLabel}`,
    `Semester: ${filterSemester}`,
    `Periode: ${periodLabel}`,
  ].join(' · ');

  const currentTabEmpty =
    (activeTab === 'summary' && classSummaryRows.length === 0) ||
    (activeTab === 'grades' && printableGradeRows.length === 0) ||
    (activeTab === 'attendance' && attendanceRecapRows.length === 0) ||
    (activeTab === 'journals' && filteredJournals.length === 0);

  const handleDownloadWord = () => {
    if (activeTab === 'summary') {
      downloadWordDocument(
        buildClassSummaryWordHtml(classSummaryRows, settings, {
          subjectLabel,
          periodLabel,
          semester: filterSemester,
        }),
        `laporan-ringkasan-kelas-${slugClass}-${settings.academicYear.replace('/', '-')}.doc`,
      );
    } else if (activeTab === 'grades') {
      downloadWordDocument(
        buildGradesWordHtml(printableGradeRows, settings, {
          subjectLabel,
          classLabel,
          semester: filterSemester,
        }),
        `laporan-nilai-${slugClass}-${settings.academicYear.replace('/', '-')}.doc`,
      );
    } else if (activeTab === 'attendance') {
      downloadWordDocument(
        buildAttendanceRecapWordHtml(attendanceRecapRows, settings, {
          periodLabel,
          classLabel,
          semester: filterSemester,
        }),
        `laporan-presensi-${slugClass}-${allMonths ? 'semester' : selectedMonth}.doc`,
      );
    } else {
      downloadWordDocument(
        buildJournalListWordHtml(filteredJournals, settings, defaultTeacherName, filterSummaryText),
        `laporan-jurnal-${slugClass}-${getTodayIsoDate()}.doc`,
      );
    }
  };

  const handleDownloadExcel = () => {
    if (activeTab === 'summary') {
      downloadExcelDocument(
        buildClassSummaryExcelHtml(classSummaryRows, settings, {
          subjectLabel,
          periodLabel,
          semester: filterSemester,
        }),
        `laporan-ringkasan-kelas-${slugClass}-${settings.academicYear.replace('/', '-')}.xls`,
      );
    } else if (activeTab === 'grades') {
      downloadExcelDocument(
        buildGradesExcelHtml(printableGradeRows, settings, {
          subjectLabel,
          classLabel,
          semester: filterSemester,
        }),
        `laporan-nilai-${slugClass}-${settings.academicYear.replace('/', '-')}.xls`,
      );
    } else if (activeTab === 'attendance') {
      downloadExcelDocument(
        buildAttendanceRecapExcelHtml(attendanceRecapRows, settings, {
          periodLabel,
          classLabel,
          semester: filterSemester,
        }),
        `laporan-presensi-${slugClass}-${allMonths ? 'semester' : selectedMonth}.xls`,
      );
    } else {
      downloadExcelDocument(
        buildJournalListExcelHtml(filteredJournals, settings, filterSummaryText),
        `laporan-jurnal-${slugClass}-${getTodayIsoDate()}.xls`,
      );
    }
  };

  const handleDownloadCsv = () => {
    if (activeTab === 'summary') {
      exportClassSummaryCsv(
        classSummaryRows,
        `laporan-ringkasan-kelas-${slugClass}-${settings.academicYear.replace('/', '-')}.csv`,
      );
    } else if (activeTab === 'grades') {
      exportGradesCsv(
        filteredGrades,
        settings.kkm,
        `laporan-nilai-${slugClass}-${settings.academicYear.replace('/', '-')}.csv`,
      );
    } else if (activeTab === 'attendance') {
      exportAttendanceRecapCsv(
        attendanceRecapRows,
        `laporan-presensi-${slugClass}-${allMonths ? 'semester' : selectedMonth}.csv`,
      );
    } else {
      exportJournalsCsv(filteredJournals, `laporan-jurnal-${slugClass}-${getTodayIsoDate()}.csv`);
    }
  };

  const renderLetterhead = (subtitle: string, rightTop: string, rightBottom: string) => (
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
          <div className="text-[11px] text-slate-600">{subtitle}</div>
        </div>
      </div>
      <div className="text-right text-[10px] font-mono text-slate-600">
        <div>{rightTop}</div>
        <div>{rightBottom}</div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Rekap &amp; Laporan
          </h1>
          <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2">
            <span>Pusat rekapitulasi terpadu Nilai, Presensi, Jurnal Guru, dan Ringkasan Kelas</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">TA {settings.academicYear}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={currentTabEmpty}
            onClick={handleDownloadWord}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Word
          </button>
          <button
            type="button"
            disabled={currentTabEmpty}
            onClick={handleDownloadExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
          <button
            type="button"
            disabled={currentTabEmpty}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            disabled={currentTabEmpty}
            onClick={() => {
              setPrintLogoError(false);
              setPrintPreviewOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center gap-3 no-print">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kelas, nama siswa, NIS, atau topik jurnal..."
            className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter kelas laporan"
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
            aria-label="Filter mapel laporan"
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="ALL">Semua Mapel</option>
            {subjectOptions.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter semester laporan"
            value={filterSemester}
            onChange={(e) => setFilterSemester(e.target.value as Semester)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="Ganjil">Ganjil</option>
            <option value="Genap">Genap</option>
          </select>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={allMonths}
              onChange={(e) => setAllMonths(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
            />
            1 Semester
          </label>

          {!allMonths && (
            <input
              type="month"
              aria-label="Pilih bulan laporan"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
            />
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 no-print">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] text-slate-500">Total Siswa</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {kpi.totalStudents}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{classLabel}</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] text-slate-500">Rata-rata Nilai</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {kpi.gradeCount > 0 ? formatAverage(kpi.avgScore) : '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            {kpi.gradeCount} nilai · KKM {settings.kkm}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] text-slate-500">Ketuntasan Belajar</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-700 mt-1">
            {kpi.gradeCount > 0 ? `${kpi.tuntasPct.toFixed(1)}%` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            {kpi.tuntas} tuntas · {kpi.remedial} remedial
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] text-slate-500">Tingkat Kehadiran</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-blue-700 mt-1">
            {kpi.attCount > 0 ? `${kpi.attPct.toFixed(1)}%` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
            H {kpi.H} · I {kpi.I} · S {kpi.S} · A {kpi.A}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 lg:col-span-1">
          <div className="text-[11px] text-slate-500">Jurnal Guru</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {kpi.journalCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 truncate">{periodLabel}</div>
        </div>
      </div>

      {/* Sub-tab switcher */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg no-print" role="tablist">
        {(
          [
            { id: 'summary', label: 'Ringkasan Kelas' },
            { id: 'grades', label: `Rekap Nilai (${printableGradeRows.length})` },
            { id: 'attendance', label: `Rekap Presensi (${attendanceRecapRows.length})` },
            { id: 'journals', label: `Rekap Jurnal (${filteredJournals.length})` },
          ] as { id: ReportTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: RINGKASAN KELAS + CHARTS */}
      {activeTab === 'summary' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="mb-3">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Rata-rata Nilai per Kelas
                </h2>
                <p className="text-[11px] text-slate-500">
                  Perbandingan capaian terhadap KKM {settings.kkm}
                </p>
              </div>
              {classChartData.length === 0 ? (
                <div className="h-52 flex items-center justify-center text-xs text-slate-400">
                  Belum ada data nilai pada filter ini.
                </div>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={classChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip />
                      <ReferenceLine
                        y={settings.kkm}
                        stroke="#DC2626"
                        strokeDasharray="4 4"
                        label={{ value: `KKM ${settings.kkm}`, position: 'insideTopRight', fontSize: 10, fill: '#DC2626' }}
                      />
                      <Bar dataKey="rataRata" name="Rata-rata" radius={[4, 4, 0, 0]} maxBarSize={42}>
                        {classChartData.map((entry, idx) => (
                          <Cell
                            key={`${entry.name}-${idx}`}
                            fill={entry.rataRata >= settings.kkm ? '#1D4ED8' : '#D97706'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="mb-3">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Distribusi Kehadiran Siswa
                </h2>
                <p className="text-[11px] text-slate-500">{periodLabel} · {classLabel}</p>
              </div>
              {kpi.attCount === 0 ? (
                <div className="h-52 flex items-center justify-center text-xs text-slate-400">
                  Belum ada data presensi pada filter ini.
                </div>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={attendanceChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Jumlah Catatan" radius={[4, 4, 0, 0]} maxBarSize={48}>
                        {attendanceChartData.map((entry) => (
                          <Cell key={entry.label} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4 w-12 text-center">No</th>
                    <th className="py-3 px-4">Kelas</th>
                    <th className="py-3 px-4">Wali Kelas</th>
                    <th className="py-3 px-4 text-right">Siswa</th>
                    <th className="py-3 px-4 text-right">Data Nilai</th>
                    <th className="py-3 px-4 text-right">Rata-rata</th>
                    <th className="py-3 px-4 text-right">Tuntas</th>
                    <th className="py-3 px-4 text-right">Remedial</th>
                    <th className="py-3 px-4 text-right">% Hadir</th>
                    <th className="py-3 px-4 text-right">Jurnal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {classSummaryRows.map((row, idx) => (
                    <tr key={row.className} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-4 text-center font-mono text-xs tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {row.className}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {row.homeroom || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {row.studentCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {row.gradedCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-semibold text-slate-900">
                        {row.gradedCount > 0 ? formatAverage(row.averageScore) : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-emerald-700">
                        {row.tuntasCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-amber-700">
                        {row.remedialCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-blue-700">
                        {row.attendanceRecords > 0 ? `${row.attendancePct.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {row.journalCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REKAP NILAI */}
      {activeTab === 'grades' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {printableGradeRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada data nilai yang cocok dengan filter ini.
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
                    <th className="py-3 px-4">Mapel</th>
                    <th className="py-3 px-4 text-right">Tugas</th>
                    <th className="py-3 px-4 text-right">UH</th>
                    <th className="py-3 px-4 text-right">Mid</th>
                    <th className="py-3 px-4 text-right">Asesmen</th>
                    <th className="py-3 px-4 text-right">Jumlah</th>
                    <th className="py-3 px-4 text-right">Rata-rata</th>
                    <th className="py-3 px-4 text-center">Pred</th>
                    <th className="py-3 px-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {printableGradeRows.map((r, idx) => {
                    const pred = getPredikat(r.rataRata, settings.kkm).code;
                    const tuntas = r.rataRata >= settings.kkm;
                    return (
                      <tr key={`${r.nis}-${r.subject}-${idx}`} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 text-center font-mono text-xs text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {r.nis}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {r.name}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {r.className}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {r.subject}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                          {formatScore(r.tugas)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                          {formatScore(r.ulanganHarian)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                          {formatScore(r.mid)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                          {formatScore(r.asesmen)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-semibold">
                          {formatScore(r.jumlah)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-semibold">
                          {formatAverage(r.rataRata)}
                        </td>
                        <td className="py-2.5 px-4 text-center text-xs font-semibold">{pred}</td>
                        <td
                          className={`py-2.5 px-4 text-center text-xs font-medium whitespace-nowrap ${
                            tuntas ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {tuntas ? 'Tuntas' : 'Remedial'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: REKAP PRESENSI */}
      {activeTab === 'attendance' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {attendanceRecapRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada data siswa atau presensi yang cocok dengan filter ini.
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
                  {attendanceRecapRows.map((row, idx) => (
                    <tr key={`${row.nis}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 text-center font-mono text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {row.nis}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {row.name}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {row.className}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-emerald-700">
                        {row.hadir}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-blue-700">
                        {row.izin}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-amber-700">
                        {row.sakit}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-red-700">
                        {row.alpa}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold">
                        {row.total}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold">
                        {row.total > 0 ? `${row.percentage.toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: REKAP JURNAL GURU */}
      {activeTab === 'journals' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {filteredJournals.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada jurnal guru yang cocok dengan filter ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4 w-12 text-center">No</th>
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Kelas</th>
                    <th className="py-3 px-4">Mapel</th>
                    <th className="py-3 px-4">Topik Pembelajaran</th>
                    <th className="py-3 px-4">Aktivitas Pembelajaran</th>
                    <th className="py-3 px-4">Refleksi</th>
                    <th className="py-3 px-4">Tindak Lanjut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs align-top">
                  {filteredJournals.map((j, idx) => (
                    <tr key={j.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 text-center font-mono text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{formatIndoDate(j.date)}</div>
                        <div className="text-[11px] text-slate-500">{j.teacherName}</div>
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-800 whitespace-nowrap">
                        {j.className}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">{j.subject}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 min-w-[160px]">
                        {j.topic}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 min-w-[180px] whitespace-pre-line">
                        {j.activities}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 min-w-[160px] whitespace-pre-line">
                        {j.reflection || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 min-w-[160px] whitespace-pre-line">
                        {j.followUp || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Print Preview Modals */}
      {printPreviewOpen && activeTab === 'summary' && (
        <PrintPreviewModal
          title={`Pratinjau Laporan Ringkasan Kelas (${classSummaryRows.length} kelas)`}
          subtitle={filterSummaryText}
          orientation="landscape"
          filename={`laporan-ringkasan-kelas-${slugClass}-${settings.academicYear.replace('/', '-')}`}
          printHtml={buildClassSummaryReportHtml(
            classSummaryRows,
            settings,
            { subjectLabel, periodLabel, semester: filterSemester },
            false,
          )}
          downloadHtml={buildClassSummaryReportHtml(
            classSummaryRows,
            settings,
            { subjectLabel, periodLabel, semester: filterSemester },
            true,
          )}
          wordHtml={buildClassSummaryWordHtml(classSummaryRows, settings, {
            subjectLabel,
            periodLabel,
            semester: filterSemester,
          })}
          excelHtml={buildClassSummaryExcelHtml(classSummaryRows, settings, {
            subjectLabel,
            periodLabel,
            semester: filterSemester,
          })}
          onClose={() => setPrintPreviewOpen(false)}
        >
          <div className="text-slate-900">
            {renderLetterhead(
              `Laporan Ringkasan Kelas · ${subjectLabel} · ${periodLabel} · Semester ${filterSemester} · TA ${settings.academicYear}`,
              `KKM: ${settings.kkm}`,
              `Dicetak: ${formatIndoDate(getTodayIsoDate())}`,
            )}
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-100 text-[9.5px] font-semibold uppercase text-slate-700">
                  <th className="border border-slate-300 py-1.5 px-2 text-center">No</th>
                  <th className="border border-slate-300 py-1.5 px-2">Kelas</th>
                  <th className="border border-slate-300 py-1.5 px-2">Wali Kelas</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Siswa</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Data Nilai</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Rata-rata</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Tuntas</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Remedial</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">% Hadir</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Jurnal</th>
                </tr>
              </thead>
              <tbody>
                {classSummaryRows.map((r, idx) => (
                  <tr key={r.className}>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-mono">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                      {r.className}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2">{r.homeroom || '—'}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {r.studentCount}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {r.gradedCount}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono font-semibold">
                      {r.gradedCount > 0 ? formatAverage(r.averageScore) : '—'}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {r.tuntasCount}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {r.remedialCount}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {r.attendanceRecords > 0 ? `${r.attendancePct.toFixed(1)}%` : '—'}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {r.journalCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PrintPreviewModal>
      )}

      {printPreviewOpen && activeTab === 'grades' && (
        <PrintPreviewModal
          title={`Pratinjau Rekap Nilai (${printableGradeRows.length} baris)`}
          subtitle={filterSummaryText}
          orientation="landscape"
          filename={`laporan-nilai-${slugClass}-${settings.academicYear.replace('/', '-')}`}
          printHtml={buildGradesReportHtml(
            printableGradeRows,
            settings,
            { subjectLabel, classLabel, semester: filterSemester },
            false,
          )}
          downloadHtml={buildGradesReportHtml(
            printableGradeRows,
            settings,
            { subjectLabel, classLabel, semester: filterSemester },
            true,
          )}
          wordHtml={buildGradesWordHtml(printableGradeRows, settings, {
            subjectLabel,
            classLabel,
            semester: filterSemester,
          })}
          excelHtml={buildGradesExcelHtml(printableGradeRows, settings, {
            subjectLabel,
            classLabel,
            semester: filterSemester,
          })}
          onClose={() => setPrintPreviewOpen(false)}
        >
          <div className="text-slate-900">
            {renderLetterhead(
              `Rekapitulasi Nilai Siswa · ${subjectLabel} · Kelas ${classLabel} · Semester ${filterSemester} · TA ${settings.academicYear}`,
              `KKM: ${settings.kkm}`,
              `Dicetak: ${formatIndoDate(getTodayIsoDate())}`,
            )}
            <table className="w-full text-left border-collapse text-[10.5px]">
              <thead>
                <tr className="bg-slate-100 text-[9.5px] font-semibold uppercase text-slate-700">
                  <th className="border border-slate-300 py-1.5 px-2 text-center">No</th>
                  <th className="border border-slate-300 py-1.5 px-2">NIS</th>
                  <th className="border border-slate-300 py-1.5 px-2">Nama Siswa</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-center">Kelas</th>
                  <th className="border border-slate-300 py-1.5 px-2">Mapel</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Tugas</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">UH</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Mid</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Asesmen</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Jumlah</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-right">Rata-rata</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-center">Pred</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {printableGradeRows.map((r, idx) => (
                  <tr key={`${r.nis}-${r.subject}-${idx}`}>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-mono">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 font-mono">{r.nis}</td>
                    <td className="border border-slate-300 py-1.5 px-2 font-semibold">{r.name}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-center">{r.className}</td>
                    <td className="border border-slate-300 py-1.5 px-2">{r.subject}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {formatScore(r.tugas)}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {formatScore(r.ulanganHarian)}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {formatScore(r.mid)}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">
                      {formatScore(r.asesmen)}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono font-semibold">
                      {formatScore(r.jumlah)}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono font-semibold">
                      {formatAverage(r.rataRata)}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-semibold">
                      {getPredikat(r.rataRata, settings.kkm).code}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-center">
                      {r.rataRata >= settings.kkm ? 'Tuntas' : 'Remedial'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PrintPreviewModal>
      )}

      {printPreviewOpen && activeTab === 'attendance' && (
        <PrintPreviewModal
          title={`Pratinjau Rekap Presensi (${attendanceRecapRows.length} siswa)`}
          subtitle={filterSummaryText}
          orientation="landscape"
          filename={`laporan-presensi-${slugClass}-${allMonths ? 'semester' : selectedMonth}`}
          printHtml={buildAttendanceRecapReportHtml(
            attendanceRecapRows,
            settings,
            { periodLabel, classLabel, semester: filterSemester },
            false,
          )}
          downloadHtml={buildAttendanceRecapReportHtml(
            attendanceRecapRows,
            settings,
            { periodLabel, classLabel, semester: filterSemester },
            true,
          )}
          wordHtml={buildAttendanceRecapWordHtml(attendanceRecapRows, settings, {
            periodLabel,
            classLabel,
            semester: filterSemester,
          })}
          excelHtml={buildAttendanceRecapExcelHtml(attendanceRecapRows, settings, {
            periodLabel,
            classLabel,
            semester: filterSemester,
          })}
          onClose={() => setPrintPreviewOpen(false)}
        >
          <div className="text-slate-900">
            {renderLetterhead(
              `Rekapitulasi Presensi Siswa · Kelas ${classLabel} · ${periodLabel} · Semester ${filterSemester} · TA ${settings.academicYear}`,
              `Total Siswa: ${attendanceRecapRows.length}`,
              `Dicetak: ${formatIndoDate(getTodayIsoDate())}`,
            )}
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-100 text-[9.5px] font-semibold uppercase text-slate-700">
                  <th className="border border-slate-300 py-1.5 px-2 text-center">No</th>
                  <th className="border border-slate-300 py-1.5 px-2">NIS</th>
                  <th className="border border-slate-300 py-1.5 px-2">Nama Siswa</th>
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
                {attendanceRecapRows.map((r, idx) => (
                  <tr key={`${r.nis}-${idx}`}>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-mono">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 font-mono">{r.nis}</td>
                    <td className="border border-slate-300 py-1.5 px-2 font-semibold">{r.name}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-center">{r.className}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">{r.hadir}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">{r.izin}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">{r.sakit}</td>
                    <td className="border border-slate-300 py-1.5 px-2 text-right font-mono">{r.alpa}</td>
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
          </div>
        </PrintPreviewModal>
      )}

      {printPreviewOpen && activeTab === 'journals' && (
        <PrintPreviewModal
          title={`Pratinjau Laporan Jurnal Guru (${filteredJournals.length} entri)`}
          subtitle={filterSummaryText}
          orientation="landscape"
          filename={`laporan-jurnal-${slugClass}-${getTodayIsoDate()}`}
          printHtml={buildJournalListHtml(
            filteredJournals,
            settings,
            defaultTeacherName,
            filterSummaryText,
            false,
          )}
          downloadHtml={buildJournalListHtml(
            filteredJournals,
            settings,
            defaultTeacherName,
            filterSummaryText,
            true,
          )}
          wordHtml={buildJournalListWordHtml(
            filteredJournals,
            settings,
            defaultTeacherName,
            filterSummaryText,
          )}
          excelHtml={buildJournalListExcelHtml(filteredJournals, settings, filterSummaryText)}
          onClose={() => setPrintPreviewOpen(false)}
        >
          <div className="text-slate-900">
            {renderLetterhead(
              `Laporan Jurnal Guru · Tahun Ajaran ${settings.academicYear} (${filterSemester})`,
              `Total Entri: ${filteredJournals.length}`,
              `Dicetak: ${formatIndoDate(getTodayIsoDate())}`,
            )}
            <table className="w-full text-left border-collapse text-[10.5px]">
              <thead>
                <tr className="bg-slate-100 text-[9.5px] font-semibold uppercase text-slate-700">
                  <th className="border border-slate-300 py-1.5 px-2 text-center">No</th>
                  <th className="border border-slate-300 py-1.5 px-2">Tanggal</th>
                  <th className="border border-slate-300 py-1.5 px-2 text-center">Kelas</th>
                  <th className="border border-slate-300 py-1.5 px-2">Mapel</th>
                  <th className="border border-slate-300 py-1.5 px-2">Topik Pembelajaran</th>
                  <th className="border border-slate-300 py-1.5 px-2">Aktivitas Pembelajaran</th>
                  <th className="border border-slate-300 py-1.5 px-2">Refleksi</th>
                  <th className="border border-slate-300 py-1.5 px-2">Tindak Lanjut</th>
                </tr>
              </thead>
              <tbody>
                {filteredJournals.map((j, idx) => (
                  <tr key={j.id} className="align-top">
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-mono">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 whitespace-nowrap">
                      <div className="font-semibold">{formatIndoDate(j.date)}</div>
                      <div className="text-[9.5px] text-slate-500">{j.teacherName}</div>
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 text-center font-semibold">
                      {j.className}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2">{j.subject}</td>
                    <td className="border border-slate-300 py-1.5 px-2 font-semibold">{j.topic}</td>
                    <td className="border border-slate-300 py-1.5 px-2 whitespace-pre-line">
                      {j.activities}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 whitespace-pre-line">
                      {j.reflection || '—'}
                    </td>
                    <td className="border border-slate-300 py-1.5 px-2 whitespace-pre-line">
                      {j.followUp || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PrintPreviewModal>
      )}
    </div>
  );
};
