import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  GradeRecord,
  GradingSettings,
  SUBJECT_OPTIONS,
  Semester,
  StudentRecord,
  SubjectRecord,
  buildGradeDocId,
  clampScore,
  computeJumlah,
  computeRataRata,
  exportGradesCsv,
  formatAverage,
  formatIndoDate,
  formatScore,
  getManagedSubjectNames,
  getPredikat,
  getTodayIsoDate,
} from '../types/academic';
import { PrintPreviewModal } from './PrintPreviewModal';
import {
  PrintableGradeRow,
  buildGradesExcelHtml,
  buildGradesReportHtml,
  buildGradesWordHtml,
  downloadExcelDocument,
  downloadWordDocument,
} from '../utils/printDocument';

interface GradesViewProps {
  students: StudentRecord[];
  grades: GradeRecord[];
  subjects: SubjectRecord[];
  settings: GradingSettings;
  isAdmin: boolean;
  onSaveGrade: (payload: {
    id?: string;
    studentId: string;
    subject: string;
    semester: Semester;
    academicYear: string;
    tugas: number;
    ulanganHarian: number;
    mid: number;
    asesmen: number;
  }) => Promise<void>;
  onBatchSaveGrades: (
    items: {
      id: string;
      studentId: string;
      subject: string;
      semester: Semester;
      academicYear: string;
      tugas: number;
      ulanganHarian: number;
      mid: number;
      asesmen: number;
    }[],
  ) => Promise<void>;
  onDeleteGrade: (grade: GradeRecord) => Promise<void>;
  onSeedSampleData: () => Promise<void>;
  seeding: boolean;
}

interface ScoreDraft {
  tugas: string;
  ulanganHarian: string;
  mid: string;
  asesmen: string;
}

interface LedgerRow {
  rowKey: string;
  studentId: string;
  studentNis: string;
  studentName: string;
  className: string;
  subject: string;
  semester: Semester;
  academicYear: string;
  existingGrade: GradeRecord | null;
  tugas: number;
  ulanganHarian: number;
  mid: number;
  asesmen: number;
}

export const GradesView: React.FC<GradesViewProps> = ({
  students,
  grades,
  subjects,
  settings,
  isAdmin,
  onSaveGrade,
  onBatchSaveGrades,
  onDeleteGrade,
  onSeedSampleData,
  seeding,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState('ALL');
  const [filterSubject, setFilterSubject] = useState<string>(SUBJECT_OPTIONS[0]);
  const [filterSemester, setFilterSemester] = useState<Semester>(settings.semester);

  const [drafts, setDrafts] = useState<Record<string, ScoreDraft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [modalDocId, setModalDocId] = useState<string | undefined>(undefined);
  const [modalStudentId, setModalStudentId] = useState('');
  const [modalSubject, setModalSubject] = useState(SUBJECT_OPTIONS[0]);
  const [modalSemester, setModalSemester] = useState<Semester>(settings.semester);
  const [modalAcademicYear, setModalAcademicYear] = useState(settings.academicYear);
  const [modalTugas, setModalTugas] = useState('0');
  const [modalUH, setModalUH] = useState('0');
  const [modalMid, setModalMid] = useState('0');
  const [modalAsesmen, setModalAsesmen] = useState('0');
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [printLogoError, setPrintLogoError] = useState(false);

  useEffect(() => {
    setPrintLogoError(false);
  }, [settings.schoolLogoUrl]);

  useEffect(() => {
    setFilterSemester(settings.semester);
  }, [settings.semester]);

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => set.add(s.className));
    grades.forEach((g) => set.add(g.className));
    return Array.from(set).sort();
  }, [students, grades]);

  const subjectOptions = useMemo(
    () => getManagedSubjectNames(subjects, grades.map((g) => g.subject)),
    [subjects, grades],
  );

  useEffect(() => {
    if (filterSubject !== 'ALL' && subjectOptions.length > 0 && !subjectOptions.includes(filterSubject)) {
      setFilterSubject(subjectOptions[0]);
    }
  }, [filterSubject, subjectOptions]);

  // Display ALL students for the selected subject + semester (including those without grades yet).
  // When "Semua Mapel" is chosen, display all recorded grades across subjects plus ungraded students.
  const ledgerRows = useMemo<LedgerRow[]>(() => {
    const q = searchQuery.trim().toLowerCase();

    if (filterSubject === 'ALL') {
      const recordedRows: LedgerRow[] = grades
        .filter((g) => g.semester === filterSemester)
        .filter((g) => filterClass === 'ALL' || g.className === filterClass)
        .map((g) => ({
          rowKey: g.id,
          studentId: g.studentId,
          studentNis: g.studentNis,
          studentName: g.studentName,
          className: g.className,
          subject: g.subject,
          semester: g.semester,
          academicYear: g.academicYear,
          existingGrade: g,
          tugas: g.tugas,
          ulanganHarian: g.ulanganHarian,
          mid: g.mid,
          asesmen: g.asesmen,
        }));

      const gradedStudentIds = new Set(recordedRows.map((r) => r.studentId));
      const ungradedStudentRows: LedgerRow[] = students
        .filter((s) => !gradedStudentIds.has(s.id))
        .filter((s) => filterClass === 'ALL' || s.className === filterClass)
        .map((s) => {
          const defaultSubj = subjectOptions[0] || SUBJECT_OPTIONS[0];
          const rowKey = buildGradeDocId(s.id, defaultSubj, filterSemester, settings.academicYear);
          return {
            rowKey,
            studentId: s.id,
            studentNis: s.nis,
            studentName: s.name,
            className: s.className,
            subject: defaultSubj,
            semester: filterSemester,
            academicYear: settings.academicYear,
            existingGrade: null,
            tugas: 0,
            ulanganHarian: 0,
            mid: 0,
            asesmen: 0,
          };
        });

      return [...recordedRows, ...ungradedStudentRows]
        .filter(
          (r) =>
            !q ||
            r.studentName.toLowerCase().includes(q) ||
            r.studentNis.toLowerCase().includes(q) ||
            r.subject.toLowerCase().includes(q) ||
            r.className.toLowerCase().includes(q),
        )
        .sort((a, b) => {
          const nameCmp = a.studentName.localeCompare(b.studentName, 'id');
          if (nameCmp !== 0) return nameCmp;
          return a.subject.localeCompare(b.subject, 'id');
        });
    }

    // Specific subject selected: show EVERY student in the roster
    const gradeLookup = new Map<string, GradeRecord>();
    grades.forEach((g) => {
      if (
        g.subject === filterSubject &&
        g.semester === filterSemester &&
        g.academicYear === settings.academicYear
      ) {
        gradeLookup.set(g.studentId, g);
      }
    });

    return students
      .filter((s) => filterClass === 'ALL' || s.className === filterClass)
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q),
      )
      .sort((a, b) => {
        const classCmp = a.className.localeCompare(b.className, 'id');
        if (classCmp !== 0) return classCmp;
        return a.name.localeCompare(b.name, 'id');
      })
      .map((s) => {
        const existing = gradeLookup.get(s.id) || null;
        const rowKey =
          existing?.id || buildGradeDocId(s.id, filterSubject, filterSemester, settings.academicYear);
        return {
          rowKey,
          studentId: s.id,
          studentNis: s.nis,
          studentName: s.name,
          className: s.className,
          subject: filterSubject,
          semester: filterSemester,
          academicYear: settings.academicYear,
          existingGrade: existing,
          tugas: existing ? existing.tugas : 0,
          ulanganHarian: existing ? existing.ulanganHarian : 0,
          mid: existing ? existing.mid : 0,
          asesmen: existing ? existing.asesmen : 0,
        };
      });
  }, [students, grades, filterClass, filterSubject, filterSemester, settings.academicYear, searchQuery]);

  const parseDraftScore = (raw: string): number => {
    if (raw.trim() === '') return 0;
    const num = Number(raw);
    return Number.isFinite(num) ? clampScore(num) : 0;
  };

  const getEffectiveRow = (row: LedgerRow) => {
    const draft = drafts[row.rowKey];
    const hasScores = Boolean(row.existingGrade) || Boolean(draft);
    const tugas = draft ? parseDraftScore(draft.tugas) : row.tugas;
    const ulanganHarian = draft ? parseDraftScore(draft.ulanganHarian) : row.ulanganHarian;
    const mid = draft ? parseDraftScore(draft.mid) : row.mid;
    const asesmen = draft ? parseDraftScore(draft.asesmen) : row.asesmen;
    const jumlah = computeJumlah(tugas, ulanganHarian, mid, asesmen);
    const rataRata = computeRataRata(tugas, ulanganHarian, mid, asesmen, settings);
    return {
      hasScores,
      tugas,
      ulanganHarian,
      mid,
      asesmen,
      jumlah,
      rataRata,
      isDirty: Boolean(draft),
    };
  };

  const updateDraftField = (row: LedgerRow, field: keyof ScoreDraft, value: string) => {
    // Keep draft strictly in React state; never write to Firestore on keystrokes
    if (value !== '' && !/^\d{0,3}(\.\d{0,2})?$/.test(value)) return;
    if (value !== '' && Number(value) > 100) return;
    setDrafts((prev) => {
      const base: ScoreDraft = prev[row.rowKey] || {
        tugas: row.existingGrade ? String(row.tugas) : '',
        ulanganHarian: row.existingGrade ? String(row.ulanganHarian) : '',
        mid: row.existingGrade ? String(row.mid) : '',
        asesmen: row.existingGrade ? String(row.asesmen) : '',
      };
      return {
        ...prev,
        [row.rowKey]: {
          ...base,
          [field]: value,
        },
      };
    });
  };

  const saveSingleRow = async (row: LedgerRow) => {
    const eff = getEffectiveRow(row);
    setSavingId(row.rowKey);
    try {
      await onSaveGrade({
        id: row.rowKey,
        studentId: row.studentId,
        subject: row.subject,
        semester: row.semester,
        academicYear: row.academicYear,
        tugas: eff.tugas,
        ulanganHarian: eff.ulanganHarian,
        mid: eff.mid,
        asesmen: eff.asesmen,
      });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[row.rowKey];
        return next;
      });
    } finally {
      setSavingId(null);
    }
  };

  const dirtyRowKeys = Object.keys(drafts);

  const handleSaveAll = async () => {
    if (dirtyRowKeys.length === 0) return;
    setSavingAll(true);
    try {
      const payload = dirtyRowKeys
        .map((key) => ledgerRows.find((r) => r.rowKey === key))
        .filter((r): r is LedgerRow => Boolean(r))
        .map((row) => {
          const eff = getEffectiveRow(row);
          return {
            id: row.rowKey,
            studentId: row.studentId,
            subject: row.subject,
            semester: row.semester,
            academicYear: row.academicYear,
            tugas: eff.tugas,
            ulanganHarian: eff.ulanganHarian,
            mid: eff.mid,
            asesmen: eff.asesmen,
          };
        });
      await onBatchSaveGrades(payload);
      setDrafts({});
    } finally {
      setSavingAll(false);
    }
  };

  const openAddModal = () => {
    setModalMode('add');
    setModalDocId(undefined);
    setModalError(null);
    setModalStudentId(students[0]?.id || '');
    setModalSubject(
      filterSubject !== 'ALL' ? filterSubject : subjectOptions[0] || SUBJECT_OPTIONS[0],
    );
    setModalSemester(filterSemester);
    setModalAcademicYear(settings.academicYear);
    setModalTugas('0');
    setModalUH('0');
    setModalMid('0');
    setModalAsesmen('0');
    setModalOpen(true);
  };

  const openEditModal = (row: LedgerRow) => {
    const eff = getEffectiveRow(row);
    setModalMode('edit');
    setModalDocId(row.rowKey);
    setModalError(null);
    setModalStudentId(row.studentId);
    setModalSubject(row.subject);
    setModalSemester(row.semester);
    setModalAcademicYear(row.academicYear);
    setModalTugas(String(eff.tugas));
    setModalUH(String(eff.ulanganHarian));
    setModalMid(String(eff.mid));
    setModalAsesmen(String(eff.asesmen));
    setModalOpen(true);
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!modalStudentId) {
      setModalError('Pilih siswa terlebih dahulu.');
      return;
    }
    if (!/^[0-9]{4}\/[0-9]{4}$/.test(modalAcademicYear.trim())) {
      setModalError('Format tahun ajaran harus seperti 2026/2027.');
      return;
    }
    setModalSubmitting(true);
    try {
      await onSaveGrade({
        id:
          modalMode === 'edit' && modalDocId
            ? modalDocId
            : buildGradeDocId(
                modalStudentId,
                modalSubject,
                modalSemester,
                modalAcademicYear.trim(),
              ),
        studentId: modalStudentId,
        subject: modalSubject,
        semester: modalSemester,
        academicYear: modalAcademicYear.trim(),
        tugas: parseDraftScore(modalTugas),
        ulanganHarian: parseDraftScore(modalUH),
        mid: parseDraftScore(modalMid),
        asesmen: parseDraftScore(modalAsesmen),
      });
      if (modalDocId) {
        setDrafts((prev) => {
          if (!prev[modalDocId]) return prev;
          const next = { ...prev };
          delete next[modalDocId];
          return next;
        });
      }
      setModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Gagal menyimpan nilai.');
    } finally {
      setModalSubmitting(false);
    }
  };

  const exportableGrades = useMemo<GradeRecord[]>(() => {
    return ledgerRows
      .filter((r) => Boolean(r.existingGrade) || Boolean(drafts[r.rowKey]))
      .map((r) => {
        const eff = getEffectiveRow(r);
        return {
          id: r.rowKey,
          studentId: r.studentId,
          studentName: r.studentName,
          studentNis: r.studentNis,
          className: r.className,
          subject: r.subject,
          semester: r.semester,
          academicYear: r.academicYear,
          tugas: eff.tugas,
          ulanganHarian: eff.ulanganHarian,
          mid: eff.mid,
          asesmen: eff.asesmen,
          jumlah: eff.jumlah,
          rataRata: eff.rataRata,
          createdBy: r.existingGrade?.createdBy || '',
          updatedBy: r.existingGrade?.updatedBy || '',
        };
      });
  }, [ledgerRows, drafts, settings]);

  const columnTotals = useMemo(() => {
    const scored = ledgerRows.filter((r) => Boolean(r.existingGrade) || Boolean(drafts[r.rowKey]));
    if (scored.length === 0) return null;
    let sumT = 0;
    let sumU = 0;
    let sumM = 0;
    let sumA = 0;
    let sumJ = 0;
    let sumR = 0;
    scored.forEach((r) => {
      const eff = getEffectiveRow(r);
      sumT += eff.tugas;
      sumU += eff.ulanganHarian;
      sumM += eff.mid;
      sumA += eff.asesmen;
      sumJ += eff.jumlah;
      sumR += eff.rataRata;
    });
    const n = scored.length;
    return {
      gradedCount: n,
      totalRows: ledgerRows.length,
      avgT: sumT / n,
      avgU: sumU / n,
      avgM: sumM / n,
      avgA: sumA / n,
      avgJ: sumJ / n,
      avgR: sumR / n,
    };
  }, [ledgerRows, drafts, settings]);

  const modalPreviewJumlah = computeJumlah(
    parseDraftScore(modalTugas),
    parseDraftScore(modalUH),
    parseDraftScore(modalMid),
    parseDraftScore(modalAsesmen),
  );
  const modalPreviewRata = computeRataRata(
    parseDraftScore(modalTugas),
    parseDraftScore(modalUH),
    parseDraftScore(modalMid),
    parseDraftScore(modalAsesmen),
    settings,
  );

  const selectedStudentInModal = students.find((s) => s.id === modalStudentId);

  return (
    <div className="space-y-5 print-full">
      {/* Header row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Input &amp; Struktur Nilai Siswa
          </h1>
          <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2">
            <span>Menampilkan seluruh siswa ({ledgerRows.length} baris)</span>
            <span aria-hidden="true">·</span>
            <span>
              Rumus:{' '}
              {settings.useWeights
                ? `Bobot (${settings.weightTugas}% Tugas, ${settings.weightUH}% UH, ${settings.weightMid}% Mid, ${settings.weightAsesmen}% Asesmen)`
                : '(Tugas + UH + Mid + Asesmen) ÷ 4'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">KKM {settings.kkm}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {dirtyRowKeys.length > 0 && (
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={savingAll}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              {savingAll ? 'Menyimpan...' : `Simpan Semua (${dirtyRowKeys.length})`}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const rows: PrintableGradeRow[] = ledgerRows.map((row) => {
                const eff = getEffectiveRow(row);
                return {
                  nis: row.studentNis,
                  name: row.studentName,
                  className: row.className,
                  subject: row.subject,
                  hasScores: eff.hasScores,
                  tugas: eff.tugas,
                  ulanganHarian: eff.ulanganHarian,
                  mid: eff.mid,
                  asesmen: eff.asesmen,
                  jumlah: eff.jumlah,
                  rataRata: eff.rataRata,
                };
              });
              const meta = {
                subjectLabel: filterSubject === 'ALL' ? 'Semua Mata Pelajaran' : filterSubject,
                classLabel: filterClass === 'ALL' ? 'Semua Kelas' : filterClass,
                semester: filterSemester,
              };
              const slug = filterSubject === 'ALL' ? 'semua' : filterSubject.toLowerCase().replace(/[^a-z0-9]+/g, '-');
              downloadWordDocument(
                buildGradesWordHtml(rows, settings, meta),
                `rekap-nilai-${slug}-${settings.academicYear.replace('/', '-')}.doc`,
              );
            }}
            disabled={ledgerRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            Word
          </button>
          <button
            type="button"
            onClick={() => {
              const rows: PrintableGradeRow[] = ledgerRows.map((row) => {
                const eff = getEffectiveRow(row);
                return {
                  nis: row.studentNis,
                  name: row.studentName,
                  className: row.className,
                  subject: row.subject,
                  hasScores: eff.hasScores,
                  tugas: eff.tugas,
                  ulanganHarian: eff.ulanganHarian,
                  mid: eff.mid,
                  asesmen: eff.asesmen,
                  jumlah: eff.jumlah,
                  rataRata: eff.rataRata,
                };
              });
              const meta = {
                subjectLabel: filterSubject === 'ALL' ? 'Semua Mata Pelajaran' : filterSubject,
                classLabel: filterClass === 'ALL' ? 'Semua Kelas' : filterClass,
                semester: filterSemester,
              };
              const slug = filterSubject === 'ALL' ? 'semua' : filterSubject.toLowerCase().replace(/[^a-z0-9]+/g, '-');
              downloadExcelDocument(
                buildGradesExcelHtml(rows, settings, meta),
                `rekap-nilai-${slug}-${settings.academicYear.replace('/', '-')}.xls`,
              );
            }}
            disabled={ledgerRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
          <button
            type="button"
            onClick={() =>
              exportGradesCsv(
                exportableGrades,
                settings.kkm,
                `rekap-nilai-${filterSubject === 'ALL' ? 'semua' : filterSubject.toLowerCase().replace(/\s+/g, '-')}-${settings.academicYear.replace('/', '-')}.csv`,
              )
            }
            disabled={exportableGrades.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => setPrintPreviewOpen(true)}
            disabled={ledgerRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
          <button
            type="button"
            onClick={openAddModal}
            disabled={students.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Nilai
          </button>
        </div>
      </div>

      {/* Print-only header */}
      <div className="hidden print:block mb-4 border-b border-slate-300 pb-3">
        <h1 className="text-lg font-bold text-slate-900">{settings.schoolName}</h1>
        <p className="text-xs text-slate-600">
          Laporan Rekapitulasi Nilai · {filterSubject === 'ALL' ? 'Semua Mata Pelajaran' : filterSubject}{' '}
          · Semester {filterSemester} · TA {settings.academicYear} · KKM {settings.kkm}
        </p>
      </div>

      {/* Filter toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center gap-3 no-print">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama siswa, NIS, atau kelas..."
            className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Pilih mata pelajaran"
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
          >
            {subjectOptions.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
            <option value="ALL">Semua Mapel (Rekap)</option>
          </select>

          <select
            aria-label="Filter kelas nilai"
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="ALL">Semua Kelas</option>
            {classOptions.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter semester nilai"
            value={filterSemester}
            onChange={(e) => setFilterSemester(e.target.value as Semester)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="Ganjil">Semester Ganjil</option>
            <option value="Genap">Semester Genap</option>
          </select>
        </div>
      </div>

      {/* Main ledger table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {students.length === 0 ? (
          <div className="p-12 text-center">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-1.5">
              Belum Ada Data Siswa
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto mb-5">
              Tambahkan siswa di menu Data Siswa atau muat data contoh untuk langsung melihat tabel
              penilaian seluruh siswa.
            </p>
            <button
              type="button"
              onClick={onSeedSampleData}
              disabled={seeding}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              {seeding ? 'Memuat Data...' : 'Muat Data Contoh'}
            </button>
          </div>
        ) : ledgerRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ditemukan siswa yang cocok dengan filter pencarian saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">NIS</th>
                  <th className="py-3 px-4 whitespace-nowrap">Nama Siswa</th>
                  <th className="py-3 px-3 whitespace-nowrap">Kelas</th>
                  <th className="py-3 px-3 whitespace-nowrap">Mata Pelajaran</th>
                  <th className="py-3 px-2 text-right whitespace-nowrap w-24">Tugas</th>
                  <th className="py-3 px-2 text-right whitespace-nowrap w-28">Ulangan Harian</th>
                  <th className="py-3 px-2 text-right whitespace-nowrap w-24">Mid</th>
                  <th className="py-3 px-2 text-right whitespace-nowrap w-24">Asesmen</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Jumlah</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Rata-rata</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Predikat</th>
                  <th className="py-3 px-3 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap no-print">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {ledgerRows.map((row) => {
                  const eff = getEffectiveRow(row);
                  const draft = drafts[row.rowKey];
                  const pred = eff.hasScores ? getPredikat(eff.rataRata, settings.kkm) : null;
                  const passed = eff.rataRata >= settings.kkm;
                  const rowSaving = savingId === row.rowKey;

                  return (
                    <tr
                      key={row.rowKey}
                      className={`transition-colors ${
                        eff.isDirty
                          ? 'bg-blue-50/40'
                          : !row.existingGrade
                            ? 'bg-slate-50/35 hover:bg-slate-50/80'
                            : 'hover:bg-slate-50/60'
                      }`}
                    >
                      <td className="py-2 px-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {row.studentNis}
                      </td>
                      <td className="py-2 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {row.studentName}
                      </td>
                      <td className="py-2 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {row.className}
                      </td>
                      <td className="py-2 px-3 text-xs text-slate-600 whitespace-nowrap">
                        <span>{row.subject}</span>
                        <span className="text-slate-400 mx-1">·</span>
                        <span className="text-slate-400">{row.semester}</span>
                      </td>

                      {(['tugas', 'ulanganHarian', 'mid', 'asesmen'] as const).map((field) => {
                        const displayVal = draft
                          ? draft[field]
                          : row.existingGrade
                            ? formatScore(row[field])
                            : '';
                        return (
                          <td key={field} className="py-1.5 px-2 text-right">
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="—"
                              aria-label={`${field} ${row.studentName}`}
                              value={displayVal}
                              onChange={(e) => updateDraftField(row, field, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && eff.isDirty) {
                                  void saveSingleRow(row);
                                }
                              }}
                              className={`w-16 text-right px-2 py-1 font-mono text-xs tabular-nums rounded border transition-colors no-print placeholder:text-slate-300 focus:outline-none focus:border-[#1D4ED8] focus:bg-white ${
                                eff.isDirty
                                  ? 'border-blue-300 bg-white text-slate-900'
                                  : row.existingGrade
                                    ? 'border-transparent hover:border-slate-200 bg-transparent text-slate-800'
                                    : 'border-dashed border-slate-200 hover:border-slate-300 bg-white text-slate-800'
                              }`}
                            />
                            <span className="hidden print:inline font-mono text-xs tabular-nums">
                              {eff.hasScores ? formatScore(eff[field]) : '—'}
                            </span>
                          </td>
                        );
                      })}

                      <td className="py-2 px-3 text-right font-mono text-xs font-medium tabular-nums text-slate-900 whitespace-nowrap">
                        {eff.hasScores ? formatScore(eff.jumlah) : '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-xs font-semibold tabular-nums text-[#1D4ED8] whitespace-nowrap">
                        {eff.hasScores ? formatAverage(eff.rataRata) : '—'}
                      </td>
                      <td className="py-2 px-3 text-center font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                        {pred ? pred.code : '—'}
                      </td>
                      <td
                        className={`py-2 px-3 text-xs font-medium whitespace-nowrap ${
                          !eff.hasScores
                            ? 'text-slate-400'
                            : passed
                              ? 'text-emerald-700'
                              : 'text-red-700'
                        }`}
                      >
                        {!eff.hasScores ? 'Belum Dinilai' : passed ? 'Tuntas' : 'Remedial'}
                      </td>
                      <td className="py-2 px-4 text-right whitespace-nowrap no-print">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {eff.isDirty && (
                            <button
                              type="button"
                              onClick={() => saveSingleRow(row)}
                              disabled={rowSaving}
                              title="Simpan perubahan baris"
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded transition-colors"
                            >
                              <Save className="w-3 h-3" />
                              {rowSaving ? '...' : 'Simpan'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            title={
                              row.existingGrade
                                ? `Edit nilai ${row.studentName}`
                                : `Isi nilai ${row.studentName}`
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 hover:text-[#1D4ED8] border border-slate-200 hover:border-blue-200 bg-white rounded transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>{row.existingGrade ? 'Edit' : 'Isi'}</span>
                          </button>
                          {isAdmin && row.existingGrade && (
                            <button
                              type="button"
                              onClick={() => onDeleteGrade(row.existingGrade!)}
                              title={`Hapus nilai ${row.studentName}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              {columnTotals && (
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 text-xs font-semibold text-slate-900">
                    <td colSpan={4} className="py-3 px-4">
                      Rata-rata ({columnTotals.gradedCount} dari {columnTotals.totalRows} siswa sudah dinilai)
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">
                      {formatAverage(columnTotals.avgT)}
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">
                      {formatAverage(columnTotals.avgU)}
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">
                      {formatAverage(columnTotals.avgM)}
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums">
                      {formatAverage(columnTotals.avgA)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {formatAverage(columnTotals.avgJ)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#1D4ED8]">
                      {formatAverage(columnTotals.avgR)}
                    </td>
                    <td colSpan={3} className="py-3 px-3 text-xs font-normal text-slate-500">
                      Predikat rata-rata {getPredikat(columnTotals.avgR, settings.kkm).code}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500 no-print">
        Semua siswa ditampilkan otomatis. Anda dapat mengetik nilai langsung di tabel (lalu tekan
        Enter atau klik Simpan) maupun menggunakan tombol <strong>Edit</strong> /{' '}
        <strong>Isi</strong> untuk membuka formulir penilaian per siswa.
      </p>

      {/* Add / Edit Grade Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-grade-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2
                id="modal-grade-title"
                className="font-display text-base font-semibold text-slate-900"
              >
                {modalMode === 'edit' ? 'Edit Nilai Siswa' : 'Tambah Nilai Siswa'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup dialog"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="p-6 space-y-4">
              {modalError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {modalError}
                </div>
              )}

              <div>
                <label htmlFor="m-student" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Siswa
                </label>
                {modalMode === 'edit' && selectedStudentInModal ? (
                  <div className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
                    <span className="font-mono text-xs text-slate-500 mr-2">
                      {selectedStudentInModal.nis}
                    </span>
                    <span className="font-medium">{selectedStudentInModal.name}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="text-xs text-slate-600">
                      Kelas {selectedStudentInModal.className}
                    </span>
                  </div>
                ) : (
                  <select
                    id="m-student"
                    required
                    value={modalStudentId}
                    onChange={(e) => setModalStudentId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nis} — {s.name} ({s.className})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label htmlFor="m-subject" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Mata Pelajaran
                  </label>
                  <select
                    id="m-subject"
                    value={modalSubject}
                    disabled={modalMode === 'edit'}
                    onChange={(e) => setModalSubject(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-600 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {subjectOptions.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="m-semester" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Semester
                  </label>
                  <select
                    id="m-semester"
                    value={modalSemester}
                    disabled={modalMode === 'edit'}
                    onChange={(e) => setModalSemester(e.target.value as Semester)}
                    className="w-full px-3 py-2 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-600 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="m-year" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Tahun Ajaran
                  </label>
                  <input
                    id="m-year"
                    type="text"
                    required
                    disabled={modalMode === 'edit'}
                    value={modalAcademicYear}
                    onChange={(e) => setModalAcademicYear(e.target.value)}
                    placeholder="2026/2027"
                    className="w-full px-3 py-2 text-sm font-mono bg-white disabled:bg-slate-50 disabled:text-slate-600 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div>
                  <label htmlFor="m-tugas" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Tugas
                  </label>
                  <input
                    id="m-tugas"
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    required
                    value={modalTugas}
                    onChange={(e) => setModalTugas(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-right bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label htmlFor="m-uh" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Ulangan Harian
                  </label>
                  <input
                    id="m-uh"
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    required
                    value={modalUH}
                    onChange={(e) => setModalUH(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-right bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label htmlFor="m-mid" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Mid
                  </label>
                  <input
                    id="m-mid"
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    required
                    value={modalMid}
                    onChange={(e) => setModalMid(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-right bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label htmlFor="m-asesmen" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Asesmen
                  </label>
                  <input
                    id="m-asesmen"
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    required
                    value={modalAsesmen}
                    onChange={(e) => setModalAsesmen(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-right bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 flex items-center justify-between text-xs">
                <span className="text-slate-600">
                  Jumlah:{' '}
                  <strong className="font-mono tabular-nums text-slate-900">
                    {formatScore(modalPreviewJumlah)}
                  </strong>
                </span>
                <span className="text-slate-600">
                  Rata-rata:{' '}
                  <strong className="font-mono tabular-nums text-[#1D4ED8]">
                    {formatAverage(modalPreviewRata)}
                  </strong>
                </span>
                <span
                  className={`font-medium ${
                    modalPreviewRata >= settings.kkm ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {modalPreviewRata >= settings.kkm ? 'Tuntas' : 'Remedial'}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors"
                >
                  {modalSubmitting
                    ? 'Menyimpan...'
                    : modalMode === 'edit'
                      ? 'Simpan Perubahan'
                      : 'Simpan Nilai'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {printPreviewOpen && (() => {
        const printableRows: PrintableGradeRow[] = ledgerRows.map((row) => {
          const eff = getEffectiveRow(row);
          return {
            nis: row.studentNis,
            name: row.studentName,
            className: row.className,
            subject: row.subject,
            hasScores: eff.hasScores,
            tugas: eff.tugas,
            ulanganHarian: eff.ulanganHarian,
            mid: eff.mid,
            asesmen: eff.asesmen,
            jumlah: eff.jumlah,
            rataRata: eff.rataRata,
          };
        });
        const meta = {
          subjectLabel: filterSubject === 'ALL' ? 'Semua Mata Pelajaran' : filterSubject,
          classLabel: filterClass === 'ALL' ? 'Semua Kelas' : filterClass,
          semester: filterSemester,
        };
        const filename = `rekap-nilai-${filterSubject === 'ALL' ? 'semua' : filterSubject.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${settings.academicYear.replace('/', '-')}`;
        return (
          <PrintPreviewModal
            title={`Pratinjau Rekapitulasi Nilai (${printableRows.length} baris)`}
            subtitle={`${meta.subjectLabel} · Kelas ${meta.classLabel} · Semester ${meta.semester} · KKM ${settings.kkm}`}
            orientation="landscape"
            filename={filename}
            printHtml={buildGradesReportHtml(printableRows, settings, meta, false)}
            downloadHtml={buildGradesReportHtml(printableRows, settings, meta, true)}
            wordHtml={buildGradesWordHtml(printableRows, settings, meta)}
            excelHtml={buildGradesExcelHtml(printableRows, settings, meta)}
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
                      Rekapitulasi Nilai Siswa · {meta.subjectLabel} · Kelas {meta.classLabel} · Semester {meta.semester} · TA {settings.academicYear}
                    </div>
                  </div>
                </div>
                <div className="text-right text-[10px] font-mono text-slate-600">
                  <div>KKM: {settings.kkm}</div>
                  <div>Dicetak: {formatIndoDate(getTodayIsoDate())}</div>
                </div>
              </div>

              <table className="w-full text-left border-collapse text-[10.5px]">
                <thead>
                  <tr className="bg-slate-100 text-[9.5px] font-semibold uppercase tracking-wide text-slate-700">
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
                  {printableRows.map((r, idx) => {
                    const pred = r.hasScores ? getPredikat(r.rataRata, settings.kkm).code : '—';
                    const status = r.hasScores
                      ? r.rataRata >= settings.kkm
                        ? 'Tuntas'
                        : 'Remedial'
                      : 'Belum Dinilai';
                    return (
                      <tr key={`${r.nis}-${r.subject}-${idx}`}>
                        <td className="border border-slate-300 py-1.5 px-2 text-center font-mono">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 font-mono whitespace-nowrap">
                          {r.nis}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 font-semibold">
                          {r.name}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 text-center whitespace-nowrap">
                          {r.className}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2">{r.subject}</td>
                        <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">
                          {r.hasScores ? formatScore(r.tugas) : '—'}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">
                          {r.hasScores ? formatScore(r.ulanganHarian) : '—'}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">
                          {r.hasScores ? formatScore(r.mid) : '—'}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums">
                          {r.hasScores ? formatScore(r.asesmen) : '—'}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums font-semibold">
                          {r.hasScores ? formatScore(r.jumlah) : '—'}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 text-right font-mono tabular-nums font-semibold">
                          {r.hasScores ? formatAverage(r.rataRata) : '—'}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 text-center font-semibold">
                          {pred}
                        </td>
                        <td className="border border-slate-300 py-1.5 px-2 text-center whitespace-nowrap">
                          {status}
                        </td>
                      </tr>
                    );
                  })}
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
        );
      })()}
    </div>
  );
};
