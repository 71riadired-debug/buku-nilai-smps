import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  BookText,
  Download,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CLASS_OPTIONS,
  ClassRecord,
  GradingSettings,
  SUBJECT_OPTIONS,
  Semester,
  StudentRecord,
  SubjectRecord,
  TeacherJournalRecord,
  VALID_ACADEMIC_YEAR_REGEX,
  VALID_DATE_REGEX,
  exportJournalsCsv,
  formatIndoDate,
  getManagedClassNames,
  getManagedSubjectNames,
  getTodayIsoDate,
} from '../types/academic';
import { PrintPreviewModal } from './PrintPreviewModal';
import {
  buildJournalListExcelHtml,
  buildJournalListHtml,
  buildJournalListWordHtml,
  buildJournalSingleHtml,
  buildJournalSingleWordHtml,
  downloadExcelDocument,
  downloadWordDocument,
} from '../utils/printDocument';

export interface JournalFormPayload {
  id?: string;
  date: string;
  className: string;
  subject: string;
  semester: Semester;
  academicYear: string;
  teacherName: string;
  topic: string;
  activities: string;
  reflection: string;
  followUp: string;
}

interface JournalsViewProps {
  journals: TeacherJournalRecord[];
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  students: StudentRecord[];
  settings: GradingSettings;
  currentUserId: string;
  defaultTeacherName: string;
  defaultSubject?: string;
  defaultClassName?: string;
  isAdmin: boolean;
  onSaveJournal: (payload: JournalFormPayload) => Promise<void>;
  onDeleteJournal: (journal: TeacherJournalRecord) => Promise<void>;
}

export const JournalsView: React.FC<JournalsViewProps> = ({
  journals,
  classes,
  subjects,
  students,
  settings,
  currentUserId,
  defaultTeacherName,
  defaultSubject,
  defaultClassName,
  isAdmin,
  onSaveJournal,
  onDeleteJournal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState('ALL');
  const [filterSubject, setFilterSubject] = useState('ALL');
  const [filterSemester, setFilterSemester] = useState<'ALL' | Semester>('ALL');
  const [filterMonth, setFilterMonth] = useState('');
  const [printLogoError, setPrintLogoError] = useState(false);
  const [previewMode, setPreviewMode] = useState<'none' | 'all' | 'single'>('none');
  const [previewJournal, setPreviewJournal] = useState<TeacherJournalRecord | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState(getTodayIsoDate());
  const [className, setClassName] = useState('');
  const [subject, setSubject] = useState(SUBJECT_OPTIONS[0]);
  const [semester, setSemester] = useState<Semester>(settings.semester);
  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [teacherName, setTeacherName] = useState(defaultTeacherName);
  const [topic, setTopic] = useState('');
  const [activities, setActivities] = useState('');
  const [reflection, setReflection] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setPrintLogoError(false);
  }, [settings.schoolLogoUrl]);

  const classOptions = useMemo(
    () =>
      getManagedClassNames(classes, [
        ...students.map((s) => s.className),
        ...journals.map((j) => j.className),
      ]),
    [classes, students, journals],
  );

  const subjectOptions = useMemo(
    () => getManagedSubjectNames(subjects, journals.map((j) => j.subject)),
    [subjects, journals],
  );

  useEffect(() => {
    if (filterSubject !== 'ALL' && !subjectOptions.includes(filterSubject)) {
      setFilterSubject('ALL');
    }
  }, [filterSubject, subjectOptions]);

  const filteredJournals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return journals
      .filter((j) => filterClass === 'ALL' || j.className === filterClass)
      .filter((j) => filterSubject === 'ALL' || j.subject === filterSubject)
      .filter((j) => filterSemester === 'ALL' || j.semester === filterSemester)
      .filter((j) => !filterMonth || j.date.startsWith(filterMonth))
      .filter(
        (j) =>
          !q ||
          j.topic.toLowerCase().includes(q) ||
          j.activities.toLowerCase().includes(q) ||
          j.reflection.toLowerCase().includes(q) ||
          j.followUp.toLowerCase().includes(q) ||
          j.teacherName.toLowerCase().includes(q) ||
          j.subject.toLowerCase().includes(q) ||
          j.className.toLowerCase().includes(q),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [journals, filterClass, filterSubject, filterSemester, filterMonth, searchQuery]);

  const summary = useMemo(() => {
    const currentMonth = getTodayIsoDate().slice(0, 7);
    const monthCount = journals.filter((j) => j.date.startsWith(currentMonth)).length;
    const distinctClasses = new Set(filteredJournals.map((j) => j.className)).size;
    const withReflection = filteredJournals.filter((j) => j.reflection.trim().length > 0).length;
    const withFollowUp = filteredJournals.filter((j) => j.followUp.trim().length > 0).length;
    return {
      total: filteredJournals.length,
      monthCount,
      distinctClasses,
      withReflection,
      withFollowUp,
    };
  }, [journals, filteredJournals]);

  const openAddModal = () => {
    const initialClass =
      defaultClassName && classOptions.includes(defaultClassName)
        ? defaultClassName
        : classOptions[0] || 'X-A';

    setEditingId(undefined);
    setDate(getTodayIsoDate());
    setClassName(initialClass);
    setSubject(defaultSubject || subjectOptions[0] || SUBJECT_OPTIONS[0]);
    setSemester(settings.semester);
    setAcademicYear(settings.academicYear);
    setTeacherName(defaultTeacherName || 'Guru Pengajar');
    setTopic('');
    setActivities('');
    setReflection('');
    setFollowUp('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (journal: TeacherJournalRecord) => {
    setEditingId(journal.id);
    setDate(journal.date);
    setClassName(journal.className);
    setSubject(journal.subject);
    setSemester(journal.semester);
    setAcademicYear(journal.academicYear);
    setTeacherName(journal.teacherName);
    setTopic(journal.topic);
    setActivities(journal.activities);
    setReflection(journal.reflection || '');
    setFollowUp(journal.followUp || '');
    setFormError(null);
    setModalOpen(true);
  };

  const handlePrintAll = () => {
    setPreviewJournal(null);
    setPreviewMode('all');
  };

  const handlePrintSingle = (journal: TeacherJournalRecord) => {
    setPreviewJournal(journal);
    setPreviewMode('single');
  };

  const filterSummary = useMemo(() => {
    const parts: string[] = [];
    if (filterClass !== 'ALL') parts.push(`Kelas ${filterClass}`);
    if (filterSubject !== 'ALL') parts.push(`Mapel ${filterSubject}`);
    if (filterSemester !== 'ALL') parts.push(`Semester ${filterSemester}`);
    if (filterMonth) parts.push(`Bulan ${filterMonth}`);
    return parts.join(' · ');
  }, [filterClass, filterSubject, filterSemester, filterMonth]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedClass = className.trim();
    const trimmedSubject = subject.trim();
    const trimmedYear = academicYear.trim();
    const trimmedTeacher = teacherName.trim();
    const trimmedTopic = topic.trim();
    const trimmedActivities = activities.trim();
    const trimmedReflection = reflection.trim();
    const trimmedFollowUp = followUp.trim();

    if (!VALID_DATE_REGEX.test(date)) {
      setFormError('Tanggal pembelajaran tidak valid.');
      return;
    }
    if (trimmedClass.length < 1 || trimmedClass.length > 40) {
      setFormError('Kelas wajib dipilih.');
      return;
    }
    if (trimmedSubject.length < 1 || trimmedSubject.length > 80) {
      setFormError('Mapel wajib dipilih.');
      return;
    }
    if (!VALID_ACADEMIC_YEAR_REGEX.test(trimmedYear)) {
      setFormError('Format tahun ajaran harus YYYY/YYYY, contoh: 2026/2027.');
      return;
    }
    if (trimmedTeacher.length < 2 || trimmedTeacher.length > 100) {
      setFormError('Nama guru pengajar wajib diisi (2–100 karakter).');
      return;
    }
    if (trimmedTopic.length < 2 || trimmedTopic.length > 160) {
      setFormError('Topik Pembelajaran wajib diisi (2–160 karakter).');
      return;
    }
    if (trimmedActivities.length < 2 || trimmedActivities.length > 1000) {
      setFormError('Aktivitas Pembelajaran wajib diisi (2–1000 karakter).');
      return;
    }
    if (trimmedReflection.length > 1000) {
      setFormError('Refleksi maksimal 1000 karakter.');
      return;
    }
    if (trimmedFollowUp.length > 1000) {
      setFormError('Tindak Lanjut maksimal 1000 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      await onSaveJournal({
        id: editingId,
        date,
        className: trimmedClass,
        subject: trimmedSubject,
        semester,
        academicYear: trimmedYear,
        teacherName: trimmedTeacher,
        topic: trimmedTopic,
        activities: trimmedActivities,
        reflection: trimmedReflection,
        followUp: trimmedFollowUp,
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan jurnal guru.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExport = () => {
    exportJournalsCsv(filteredJournals, `jurnal-guru-${getTodayIsoDate()}.csv`);
  };

  const renderLetterhead = (subtitle: string, metaRight: React.ReactNode) => (
    <div className="flex items-center justify-between pb-4 mb-5 border-b-2 border-slate-900">
      <div className="flex items-center gap-3">
        {settings.schoolLogoUrl && !printLogoError ? (
          <img
            src={settings.schoolLogoUrl}
            alt={`Logo ${settings.schoolName}`}
            referrerPolicy="no-referrer"
            onError={() => setPrintLogoError(true)}
            className="w-12 h-12 object-contain"
          />
        ) : (
          <BookOpen className="w-8 h-8 text-slate-900" />
        )}
        <div>
          <div className="font-display text-lg font-bold text-slate-900">
            {settings.schoolName}
          </div>
          <div className="text-xs text-slate-700">{subtitle}</div>
        </div>
      </div>
      <div className="text-right text-[11px] text-slate-600 font-mono">{metaRight}</div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Screen header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Jurnal Guru
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Dokumentasi Tanggal, Kelas, Mapel, Topik Pembelajaran, Aktivitas Pembelajaran, Refleksi,
            dan Tindak Lanjut.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={filteredJournals.length === 0}
            onClick={() =>
              downloadWordDocument(
                buildJournalListWordHtml(filteredJournals, settings, defaultTeacherName, filterSummary),
                `laporan-jurnal-guru-${getTodayIsoDate()}.doc`,
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Word
          </button>
          <button
            type="button"
            disabled={filteredJournals.length === 0}
            onClick={() =>
              downloadExcelDocument(
                buildJournalListExcelHtml(filteredJournals, settings, filterSummary),
                `laporan-jurnal-guru-${getTodayIsoDate()}.xls`,
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>
          <button
            type="button"
            disabled={filteredJournals.length === 0}
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            disabled={filteredJournals.length === 0}
            onClick={handlePrintAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Jurnal
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 no-print">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Jurnal</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {summary.total}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Bulan Ini</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {summary.monthCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Refleksi Terisi</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {summary.withReflection}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Tindak Lanjut</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900 mt-1">
            {summary.withFollowUp}
          </div>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="relative lg:col-span-4">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari topik, aktivitas, refleksi, atau tindak lanjut..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter kelas"
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="ALL">Semua Kelas</option>
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter mapel"
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="ALL">Semua Mapel</option>
              {subjectOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter semester"
              value={filterSemester}
              onChange={(e) => setFilterSemester(e.target.value as 'ALL' | Semester)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="ALL">Semua Semester</option>
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <input
              type="month"
              aria-label="Filter bulan"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] font-mono"
            />
          </div>
        </div>
      </div>

      {/* List / Table */}
      <div>
        {filteredJournals.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <BookText className="w-9 h-9 text-slate-300 mx-auto mb-3" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              {journals.length === 0
                ? 'Belum ada catatan jurnal guru'
                : 'Tidak ada jurnal yang cocok'}
            </h2>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
              {journals.length === 0
                ? 'Mulai catat jurnal pembelajaran lengkap dengan topik, aktivitas, refleksi, dan tindak lanjut.'
                : 'Coba ubah filter kelas, mapel, semester, atau kata kunci pencarian.'}
            </p>
            {journals.length === 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg no-print"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Jurnal Pertama
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden print:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <th className="py-3 px-3.5 whitespace-nowrap">Tanggal</th>
                      <th className="py-3 px-3.5 whitespace-nowrap">Kelas</th>
                      <th className="py-3 px-3.5 whitespace-nowrap">Mapel</th>
                      <th className="py-3 px-3.5">Topik Pembelajaran</th>
                      <th className="py-3 px-3.5">Aktivitas Pembelajaran</th>
                      <th className="py-3 px-3.5">Refleksi</th>
                      <th className="py-3 px-3.5">Tindak Lanjut</th>
                      <th className="py-3 px-3.5 text-right whitespace-nowrap no-print">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredJournals.map((j) => {
                      const canManage = isAdmin || j.createdBy === currentUserId;
                      return (
                        <tr
                          key={j.id}
                          className="align-top hover:bg-slate-50/60 transition-colors"
                        >
                          <td className="py-3.5 px-3.5 whitespace-nowrap">
                            <div className="font-medium text-slate-900">
                              {formatIndoDate(j.date)}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[130px]">
                              {j.teacherName}
                            </div>
                          </td>
                          <td className="py-3.5 px-3.5 whitespace-nowrap">
                            <div className="font-semibold text-slate-900">{j.className}</div>
                          </td>
                          <td className="py-3.5 px-3.5 whitespace-nowrap">
                            <div className="text-slate-800">{j.subject}</div>
                            <div className="text-[10px] text-slate-400 font-mono tabular-nums mt-0.5">
                              {j.semester} · {j.academicYear}
                            </div>
                          </td>
                          <td className="py-3.5 px-3.5 min-w-[150px] max-w-[200px]">
                            <div className="font-semibold text-slate-900 leading-snug">
                              {j.topic}
                            </div>
                          </td>
                          <td className="py-3.5 px-3.5 min-w-[180px] max-w-[240px]">
                            <p className="text-[11px] text-slate-700 leading-relaxed whitespace-pre-line">
                              {j.activities}
                            </p>
                          </td>
                          <td className="py-3.5 px-3.5 min-w-[150px] max-w-[220px]">
                            <p className="text-[11px] text-slate-700 leading-relaxed whitespace-pre-line">
                              {j.reflection || '—'}
                            </p>
                          </td>
                          <td className="py-3.5 px-3.5 min-w-[150px] max-w-[220px]">
                            <p className="text-[11px] text-slate-700 leading-relaxed whitespace-pre-line">
                              {j.followUp || '—'}
                            </p>
                          </td>
                          <td className="py-3.5 px-3.5 text-right whitespace-nowrap no-print">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handlePrintSingle(j)}
                                title="Cetak jurnal ini"
                                aria-label={`Cetak jurnal ${j.topic}`}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                Cetak
                              </button>
                              {canManage && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(j)}
                                    title="Edit jurnal"
                                    aria-label={`Edit jurnal ${j.topic}`}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#1D4ED8] hover:bg-blue-50 rounded-md transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteJournal(j)}
                                    title="Hapus jurnal"
                                    aria-label={`Hapus jurnal ${j.topic}`}
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden space-y-3 print:hidden">
              {filteredJournals.map((j) => {
                const canManage = isAdmin || j.createdBy === currentUserId;
                return (
                  <article
                    key={j.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          {formatIndoDate(j.date)}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          <span className="font-semibold text-slate-700">{j.className}</span> ·{' '}
                          {j.subject} · {j.teacherName}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          Topik Pembelajaran
                        </div>
                        <div className="font-semibold text-slate-900 mt-0.5">{j.topic}</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          Aktivitas Pembelajaran
                        </div>
                        <p className="text-slate-700 mt-0.5 leading-relaxed whitespace-pre-line">
                          {j.activities}
                        </p>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          Refleksi
                        </div>
                        <p className="text-slate-700 mt-0.5 leading-relaxed whitespace-pre-line">
                          {j.reflection || '—'}
                        </p>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          Tindak Lanjut
                        </div>
                        <p className="text-slate-700 mt-0.5 leading-relaxed whitespace-pre-line">
                          {j.followUp || '—'}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handlePrintSingle(j)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Cetak
                      </button>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(j)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] border border-blue-200 hover:bg-blue-50 rounded-lg"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteJournal(j)}
                            aria-label="Hapus jurnal"
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

          </>
        )}
      </div>

      {/* Print Preview Modal: Single Journal Entry */}
      {previewMode === 'single' && previewJournal && (
        <PrintPreviewModal
          title={`Pratinjau Cetak Jurnal — ${previewJournal.className} (${previewJournal.subject})`}
          subtitle={formatIndoDate(previewJournal.date)}
          orientation="portrait"
          filename={`jurnal-guru-${previewJournal.className.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${previewJournal.date}`}
          printHtml={buildJournalSingleHtml(previewJournal, settings, false)}
          downloadHtml={buildJournalSingleHtml(previewJournal, settings, true)}
          wordHtml={buildJournalSingleWordHtml(previewJournal, settings)}
          excelHtml={buildJournalListExcelHtml([previewJournal], settings, `${previewJournal.className} · ${previewJournal.subject}`)}
          onClose={() => {
            setPreviewMode('none');
            setPreviewJournal(null);
          }}
        >
          <div className="text-slate-900">
            {renderLetterhead(
              `Jurnal Guru · Tahun Ajaran ${previewJournal.academicYear} (${previewJournal.semester})`,
              <>
                <div>Semester {previewJournal.semester}</div>
                <div>Dicetak: {formatIndoDate(getTodayIsoDate())}</div>
              </>,
            )}

            <table className="w-full text-xs border-collapse mb-6">
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="py-2 pr-4 font-semibold text-slate-600 w-40">Tanggal</td>
                  <td className="py-2 font-medium text-slate-900">
                    {formatIndoDate(previewJournal.date)} ({previewJournal.date})
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="py-2 pr-4 font-semibold text-slate-600">Kelas</td>
                  <td className="py-2 font-semibold text-slate-900">{previewJournal.className}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="py-2 pr-4 font-semibold text-slate-600">Mapel</td>
                  <td className="py-2 font-medium text-slate-900">{previewJournal.subject}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="py-2 pr-4 font-semibold text-slate-600">Guru Pengajar</td>
                  <td className="py-2 font-medium text-slate-900">{previewJournal.teacherName}</td>
                </tr>
              </tbody>
            </table>

            <div className="space-y-4 text-xs">
              <div className="border border-slate-300 rounded-lg p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                  Topik Pembelajaran
                </div>
                <div className="text-sm font-semibold text-slate-900">{previewJournal.topic}</div>
              </div>
              <div className="border border-slate-300 rounded-lg p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                  Aktivitas Pembelajaran
                </div>
                <p className="text-slate-800 leading-relaxed whitespace-pre-line">
                  {previewJournal.activities}
                </p>
              </div>
              <div className="border border-slate-300 rounded-lg p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                  Refleksi
                </div>
                <p className="text-slate-800 leading-relaxed whitespace-pre-line">
                  {previewJournal.reflection || '—'}
                </p>
              </div>
              <div className="border border-slate-300 rounded-lg p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                  Tindak Lanjut
                </div>
                <p className="text-slate-800 leading-relaxed whitespace-pre-line">
                  {previewJournal.followUp || '—'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-12 pt-10 text-xs text-slate-800">
              <div className="text-center">
                <div>Mengetahui,</div>
                <div className="font-semibold">Kepala Sekolah</div>
                <div className="h-14" />
                <div className="underline font-medium">___________________________</div>
              </div>
              <div className="text-center">
                <div>{formatIndoDate(previewJournal.date)}</div>
                <div className="font-semibold">Guru Mata Pelajaran</div>
                <div className="h-14" />
                <div className="underline font-medium">{previewJournal.teacherName}</div>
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

      {/* Print Preview Modal: Full Report */}
      {previewMode === 'all' && (
        <PrintPreviewModal
          title={`Pratinjau Laporan Jurnal Guru (${filteredJournals.length} entri)`}
          subtitle={filterSummary || `Tahun Ajaran ${settings.academicYear} · Semester ${settings.semester}`}
          orientation="landscape"
          filename={`laporan-jurnal-guru-${getTodayIsoDate()}`}
          printHtml={buildJournalListHtml(filteredJournals, settings, defaultTeacherName, filterSummary, false)}
          downloadHtml={buildJournalListHtml(filteredJournals, settings, defaultTeacherName, filterSummary, true)}
          wordHtml={buildJournalListWordHtml(filteredJournals, settings, defaultTeacherName, filterSummary)}
          excelHtml={buildJournalListExcelHtml(filteredJournals, settings, filterSummary)}
          onClose={() => setPreviewMode('none')}
        >
          <div className="text-slate-900">
            {renderLetterhead(
              `Laporan Jurnal Guru · Tahun Ajaran ${settings.academicYear} (${settings.semester})`,
              <>
                <div>Total Entri: {filteredJournals.length}</div>
                <div>Dicetak: {formatIndoDate(getTodayIsoDate())}</div>
              </>,
            )}

            {filterSummary && (
              <p className="text-[11px] text-slate-600 mb-3">Filter: {filterSummary}</p>
            )}

            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-100 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
                  <th className="border border-slate-300 py-2 px-2 text-center w-9">No</th>
                  <th className="border border-slate-300 py-2 px-2 whitespace-nowrap">Tanggal</th>
                  <th className="border border-slate-300 py-2 px-2 text-center whitespace-nowrap">Kelas</th>
                  <th className="border border-slate-300 py-2 px-2 whitespace-nowrap">Mapel</th>
                  <th className="border border-slate-300 py-2 px-2">Topik Pembelajaran</th>
                  <th className="border border-slate-300 py-2 px-2">Aktivitas Pembelajaran</th>
                  <th className="border border-slate-300 py-2 px-2">Refleksi</th>
                  <th className="border border-slate-300 py-2 px-2">Tindak Lanjut</th>
                </tr>
              </thead>
              <tbody>
                {filteredJournals.map((j, idx) => (
                  <tr key={j.id} className="align-top">
                    <td className="border border-slate-300 py-2 px-2 text-center font-mono">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 py-2 px-2 whitespace-nowrap">
                      <div className="font-semibold">{formatIndoDate(j.date)}</div>
                      <div className="text-[10px] text-slate-500">{j.teacherName}</div>
                    </td>
                    <td className="border border-slate-300 py-2 px-2 text-center font-semibold">
                      {j.className}
                    </td>
                    <td className="border border-slate-300 py-2 px-2">{j.subject}</td>
                    <td className="border border-slate-300 py-2 px-2 font-semibold">{j.topic}</td>
                    <td className="border border-slate-300 py-2 px-2 whitespace-pre-line">
                      {j.activities}
                    </td>
                    <td className="border border-slate-300 py-2 px-2 whitespace-pre-line">
                      {j.reflection || '—'}
                    </td>
                    <td className="border border-slate-300 py-2 px-2 whitespace-pre-line">
                      {j.followUp || '—'}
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
                <div className="underline font-medium">{defaultTeacherName}</div>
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

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="journal-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between z-10">
              <h2
                id="journal-modal-title"
                className="font-display text-base font-semibold text-slate-900"
              >
                {editingId ? 'Edit Jurnal Guru' : 'Tambah Jurnal Guru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="j-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal
                  </label>
                  <input
                    id="j-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label htmlFor="j-class" className="block text-xs font-medium text-slate-700 mb-1">
                    Kelas
                  </label>
                  <select
                    id="j-class"
                    required
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {classOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="j-subject"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Mapel
                  </label>
                  <select
                    id="j-subject"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {subjectOptions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="j-teacher"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Guru Pengajar
                  </label>
                  <input
                    id="j-teacher"
                    type="text"
                    required
                    maxLength={100}
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label htmlFor="j-sem" className="block text-xs font-medium text-slate-700 mb-1">
                    Semester
                  </label>
                  <select
                    id="j-sem"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value as Semester)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="j-year" className="block text-xs font-medium text-slate-700 mb-1">
                    Tahun Ajaran
                  </label>
                  <input
                    id="j-year"
                    type="text"
                    required
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    placeholder="2026/2027"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="j-topic" className="block text-xs font-medium text-slate-700 mb-1">
                  Topik Pembelajaran
                </label>
                <input
                  id="j-topic"
                  type="text"
                  required
                  maxLength={160}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Contoh: Persamaan Linear Dua Variabel"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label
                  htmlFor="j-activities"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Aktivitas Pembelajaran
                </label>
                <textarea
                  id="j-activities"
                  rows={3}
                  required
                  maxLength={1000}
                  value={activities}
                  onChange={(e) => setActivities(e.target.value)}
                  placeholder="Uraikan langkah, diskusi, latihan, atau metode pembelajaran yang dilakukan..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] resize-y"
                />
              </div>

              <div>
                <label
                  htmlFor="j-reflection"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Refleksi
                </label>
                <textarea
                  id="j-reflection"
                  rows={3}
                  maxLength={1000}
                  value={reflection}
                  onChange={(e) => setReflection(e.target.value)}
                  placeholder="Catatan keberhasilan pembelajaran, pemahaman siswa, atau kendala yang ditemui..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] resize-y"
                />
              </div>

              <div>
                <label
                  htmlFor="j-followup"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Tindak Lanjut
                </label>
                <textarea
                  id="j-followup"
                  rows={3}
                  maxLength={1000}
                  value={followUp}
                  onChange={(e) => setFollowUp(e.target.value)}
                  placeholder="Rencana perbaikan, remedial, pengayaan, atau persiapan pertemuan berikutnya..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] resize-y"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg"
                >
                  {submitting ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Jurnal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
