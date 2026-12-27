import React, { useMemo, useState } from 'react';
import {
  Database,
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
  Gender,
  GradeRecord,
  GradingSettings,
  StudentRecord,
  SubjectRecord,
  TeacherJournalRecord,
  VALID_NIS_REGEX,
  formatIndoDate,
  getManagedClassNames,
  getManagedSubjectNames,
  getTodayIsoDate,
} from '../types/academic';
import { PrintPreviewModal } from './PrintPreviewModal';
import {
  PrintableStudentRow,
  buildStudentsExcelHtml,
  buildStudentsReportHtml,
  buildStudentsWordHtml,
  downloadExcelDocument,
  downloadWordDocument,
} from '../utils/printDocument';

interface StudentsViewProps {
  students: StudentRecord[];
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  grades: GradeRecord[];
  journals: TeacherJournalRecord[];
  settings: GradingSettings;
  isAdmin: boolean;
  seeding: boolean;
  onSaveStudent: (payload: {
    id?: string;
    nis: string;
    name: string;
    className: string;
    gender: Gender;
    homeroom?: string;
  }) => Promise<void>;
  onDeleteStudent: (student: StudentRecord) => Promise<void>;
  onSaveClass: (payload: {
    id?: string;
    oldName?: string;
    name: string;
    homeroom: string;
  }) => Promise<void>;
  onSaveSubject: (payload: {
    id?: string;
    oldName?: string;
    name: string;
    code: string;
  }) => Promise<void>;
  onDeleteSubject: (subject: SubjectRecord) => Promise<void>;
  onDeleteSubjectsBulk: (items: SubjectRecord[]) => Promise<void>;
  onSeedSampleData: () => Promise<void>;
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  students,
  classes,
  subjects,
  grades,
  journals,
  settings,
  isAdmin,
  seeding,
  onSaveStudent,
  onDeleteStudent,
  onSaveClass,
  onSaveSubject,
  onDeleteSubject,
  onDeleteSubjectsBulk,
  onSeedSampleData,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'students' | 'subjects'>('students');
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectSearchQuery, setSubjectSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState('ALL');
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [printLogoError, setPrintLogoError] = useState(false);

  // Student add/edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudentRecord | null>(null);
  const [nis, setNis] = useState('');
  const [name, setName] = useState('');
  const [className, setClassName] = useState(CLASS_OPTIONS[0]);
  const [homeroom, setHomeroom] = useState('');
  const [gender, setGender] = useState<Gender>('L');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Quick inline class add/edit inside student modal
  const [inlineClassMode, setInlineClassMode] = useState<'none' | 'add' | 'edit'>('none');
  const [inlineClassName, setInlineClassName] = useState('');
  const [inlineHomeroom, setInlineHomeroom] = useState('');
  const [inlineClassError, setInlineClassError] = useState<string | null>(null);
  const [inlineClassSaving, setInlineClassSaving] = useState(false);

  // Subject (Mapel) Add/Edit modal state
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectRecord | null>(null);
  const [subjName, setSubjName] = useState('');
  const [subjCode, setSubjCode] = useState('');
  const [subjError, setSubjError] = useState<string | null>(null);
  const [subjSaving, setSubjSaving] = useState(false);
  const [selectedSubjectNames, setSelectedSubjectNames] = useState<string[]>([]);

  const classOptions = useMemo(
    () => getManagedClassNames(classes, students.map((s) => s.className)),
    [classes, students],
  );

  const homeroomByClass = useMemo(() => {
    const map = new Map<string, string>();
    classes.forEach((c) => {
      if (c.homeroom?.trim()) map.set(c.name, c.homeroom.trim());
    });
    return map;
  }, [classes]);

  const subjectOptions = useMemo(
    () =>
      getManagedSubjectNames(subjects, [
        ...grades.map((g) => g.subject),
        ...journals.map((j) => j.subject),
      ]),
    [subjects, grades, journals],
  );

  const filteredSubjectOptions = useMemo(() => {
    const q = subjectSearchQuery.trim().toLowerCase();
    if (!q) return subjectOptions;
    return subjectOptions.filter((name) => {
      const rec = subjects.find((s) => s.name === name);
      return name.toLowerCase().includes(q) || (rec?.code || '').toLowerCase().includes(q);
    });
  }, [subjectOptions, subjectSearchQuery, subjects]);

  const usageBySubject = useMemo(() => {
    const map = new Map<string, { grades: number; journals: number }>();
    grades.forEach((g) => {
      const prev = map.get(g.subject) || { grades: 0, journals: 0 };
      map.set(g.subject, { ...prev, grades: prev.grades + 1 });
    });
    journals.forEach((j) => {
      const prev = map.get(j.subject) || { grades: 0, journals: 0 };
      map.set(j.subject, { ...prev, journals: prev.journals + 1 });
    });
    return map;
  }, [grades, journals]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => {
        const matchClass = filterClass === 'ALL' || s.className === filterClass;
        const wali = (homeroomByClass.get(s.className) || '').toLowerCase();
        const matchQuery =
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q) ||
          wali.includes(q);
        return matchClass && matchQuery;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [students, searchQuery, filterClass, homeroomByClass]);

  const openCreateModal = () => {
    const initialClass = classOptions[0] || CLASS_OPTIONS[0];
    setEditing(null);
    setNis('');
    setName('');
    setClassName(initialClass);
    setHomeroom(homeroomByClass.get(initialClass) || '');
    setGender('L');
    setFormError(null);
    setInlineClassMode('none');
    setInlineClassError(null);
    setModalOpen(true);
  };

  const openEditModal = (student: StudentRecord) => {
    setEditing(student);
    setNis(student.nis);
    setName(student.name);
    setClassName(student.className);
    setHomeroom(homeroomByClass.get(student.className) || '');
    setGender(student.gender);
    setFormError(null);
    setInlineClassMode('none');
    setInlineClassError(null);
    setModalOpen(true);
  };

  const openInlineAddClass = () => {
    setInlineClassMode('add');
    setInlineClassName('');
    setInlineHomeroom('');
    setInlineClassError(null);
  };

  const openInlineEditClass = () => {
    const existingRecord = classes.find((c) => c.name === className);
    setInlineClassMode('edit');
    setInlineClassName(className);
    setInlineHomeroom(existingRecord?.homeroom || '');
    setInlineClassError(null);
  };

  const handleInlineClassSave = async () => {
    setInlineClassError(null);
    const trimmedName = inlineClassName.trim();
    const trimmedHomeroom = inlineHomeroom.trim();
    if (trimmedName.length < 1 || trimmedName.length > 40) {
      setInlineClassError('Nama kelas wajib diisi (maks. 40 karakter).');
      return;
    }
    if (trimmedHomeroom.length > 100) {
      setInlineClassError('Nama wali kelas maksimal 100 karakter.');
      return;
    }

    const existingRecord = inlineClassMode === 'edit' ? classes.find((c) => c.name === className) : undefined;
    const duplicate = classes.find(
      (c) =>
        c.name.toLowerCase() === trimmedName.toLowerCase() &&
        c.id !== existingRecord?.id,
    );
    if (duplicate) {
      setInlineClassError(`Kelas "${trimmedName}" sudah terdaftar.`);
      return;
    }

    setInlineClassSaving(true);
    try {
      await onSaveClass({
        id: existingRecord?.id,
        oldName: inlineClassMode === 'edit' ? className : undefined,
        name: trimmedName,
        homeroom: trimmedHomeroom,
      });
      setClassName(trimmedName);
      setHomeroom(trimmedHomeroom);
      setInlineClassMode('none');
    } catch (err) {
      setInlineClassError(err instanceof Error ? err.message : 'Gagal menyimpan kelas.');
    } finally {
      setInlineClassSaving(false);
    }
  };

  // --- Subject (Mapel) modal helpers ---
  const openManageSubjectsModal = () => {
    setEditingSubject(null);
    setSubjName('');
    setSubjCode('');
    setSubjError(null);
    setSubjectModalOpen(true);
  };

  const startEditSubject = (record: SubjectRecord) => {
    setEditingSubject(record);
    setSubjName(record.name);
    setSubjCode(record.code || '');
    setSubjError(null);
  };

  const startEditUnlistedSubject = (nameValue: string) => {
    setEditingSubject({
      id: '',
      name: nameValue,
      code: '',
      createdBy: '',
    });
    setSubjName(nameValue);
    setSubjCode('');
    setSubjError(null);
  };

  const resetSubjectForm = () => {
    setEditingSubject(null);
    setSubjName('');
    setSubjCode('');
    setSubjError(null);
  };

  const handleSubjectFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubjError(null);
    const trimmedName = subjName.trim();
    const trimmedCode = subjCode.trim().toUpperCase();
    if (trimmedName.length < 1 || trimmedName.length > 80) {
      setSubjError('Nama mapel wajib diisi (maks. 80 karakter).');
      return;
    }
    if (trimmedCode.length > 20) {
      setSubjError('Kode mapel maksimal 20 karakter.');
      return;
    }
    const targetId = editingSubject?.id || undefined;
    const oldLower = editingSubject?.name.toLowerCase();
    const duplicate = subjectOptions.find(
      (existingName) =>
        existingName.toLowerCase() === trimmedName.toLowerCase() &&
        existingName.toLowerCase() !== oldLower,
    );
    if (duplicate) {
      setSubjError(`Mapel "${trimmedName}" sudah terdaftar.`);
      return;
    }

    setSubjSaving(true);
    try {
      await onSaveSubject({
        id: targetId,
        oldName: editingSubject?.name || undefined,
        name: trimmedName,
        code: trimmedCode,
      });
      resetSubjectForm();
    } catch (err) {
      setSubjError(err instanceof Error ? err.message : 'Gagal menyimpan mapel.');
    } finally {
      setSubjSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedNis = nis.trim();
    const trimmedName = name.trim();
    const trimmedClass = className.trim();

    if (!trimmedNis || trimmedNis.length > 30 || !VALID_NIS_REGEX.test(trimmedNis)) {
      setFormError('NIS hanya boleh berisi huruf, angka, dan tanda hubung (maks. 30 karakter).');
      return;
    }
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setFormError('Nama siswa wajib diisi (2 hingga 100 karakter).');
      return;
    }
    if (trimmedClass.length < 1 || trimmedClass.length > 40) {
      setFormError('Kelas wajib diisi (maks. 40 karakter).');
      return;
    }

    if (homeroom.trim().length > 100) {
      setFormError('Nama wali kelas maksimal 100 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      await onSaveStudent({
        id: editing?.id,
        nis: trimmedNis,
        name: trimmedName,
        className: trimmedClass,
        gender,
        homeroom: homeroom.trim(),
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Data Induk Siswa
          </h1>
          <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 font-mono tabular-nums">
            <span>{students.length} siswa terdaftar</span>
            <span aria-hidden="true">·</span>
            <span>{classOptions.length} kelas</span>
            <span aria-hidden="true">·</span>
            <span>{subjectOptions.length} mapel</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeSubTab === 'students' && (
            <>
              <button
                type="button"
                disabled={filteredStudents.length === 0}
                onClick={() => {
                  const rows: PrintableStudentRow[] = filteredStudents.map((s) => ({
                    nis: s.nis,
                    name: s.name,
                    className: s.className,
                    homeroom: homeroomByClass.get(s.className) || '',
                    genderLabel: s.gender === 'L' ? 'Laki-laki' : 'Perempuan',
                  }));
                  const classLabel = filterClass === 'ALL' ? 'Semua Kelas' : filterClass;
                  const slug = filterClass === 'ALL' ? 'semua' : filterClass.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                  downloadWordDocument(
                    buildStudentsWordHtml(rows, settings, classLabel),
                    `data-siswa-${slug}-${settings.academicYear.replace('/', '-')}.doc`,
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                Word
              </button>
              <button
                type="button"
                disabled={filteredStudents.length === 0}
                onClick={() => {
                  const rows: PrintableStudentRow[] = filteredStudents.map((s) => ({
                    nis: s.nis,
                    name: s.name,
                    className: s.className,
                    homeroom: homeroomByClass.get(s.className) || '',
                    genderLabel: s.gender === 'L' ? 'Laki-laki' : 'Perempuan',
                  }));
                  const classLabel = filterClass === 'ALL' ? 'Semua Kelas' : filterClass;
                  const slug = filterClass === 'ALL' ? 'semua' : filterClass.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                  downloadExcelDocument(
                    buildStudentsExcelHtml(rows, settings, classLabel),
                    `data-siswa-${slug}-${settings.academicYear.replace('/', '-')}.xls`,
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel
              </button>
              <button
                type="button"
                disabled={filteredStudents.length === 0}
                onClick={() => {
                  setPrintLogoError(false);
                  setPrintPreviewOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak
              </button>
            </>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Siswa
          </button>
        </div>
      </div>

      {/* Sub-tab switcher: Data Siswa & Daftar Mapel */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'students'}
          onClick={() => setActiveSubTab('students')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeSubTab === 'students'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Daftar Siswa ({students.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'subjects'}
          onClick={() => setActiveSubTab('subjects')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            activeSubTab === 'subjects'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Daftar Mapel ({subjectOptions.length})
        </button>
      </div>

      {activeSubTab === 'students' ? (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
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

            <select
              aria-label="Filter kelas siswa"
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
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {students.length === 0 ? (
              <div className="p-12 text-center">
                <h2 className="font-display text-base font-semibold text-slate-900 mb-1.5">
                  Belum Ada Siswa Terdaftar
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto mb-6">
                  Mulai tambahkan siswa satu per satu atau muat 5 contoh siswa beserta nilainya
                  secara otomatis.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={onSeedSampleData}
                    disabled={seeding}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Database className="w-4 h-4" />
                    {seeding ? 'Memuat Data...' : 'Muat Data Contoh'}
                  </button>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Siswa
                  </button>
                </div>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Tidak ditemukan siswa dengan kata kunci tersebut.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4 w-12 text-center">No</th>
                      <th className="py-3 px-4">NIS</th>
                      <th className="py-3 px-4">Nama Lengkap</th>
                      <th className="py-3 px-4">Kelas</th>
                      <th className="py-3 px-4">Wali Kelas</th>
                      <th className="py-3 px-4">Jenis Kelamin</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredStudents.map((student, idx) => (
                      <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4 text-center font-mono text-xs tabular-nums text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                          {student.nis}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {student.name}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {student.className}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {homeroomByClass.get(student.className) || '—'}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {student.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(student)}
                              title={`Ubah ${student.name}`}
                              className="p-1.5 text-slate-400 hover:text-[#1D4ED8] rounded transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => onDeleteStudent(student)}
                                title={`Hapus ${student.name}`}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={subjectSearchQuery}
                onChange={(e) => setSubjectSearchQuery(e.target.value)}
                placeholder="Cari nama atau kode mata pelajaran..."
                className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isAdmin && selectedSubjectNames.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const targets: SubjectRecord[] = selectedSubjectNames
                      .filter((n) => subjectOptions.includes(n))
                      .map(
                        (n) =>
                          subjects.find((s) => s.name === n) || {
                            id: '',
                            name: n,
                            code: '',
                            createdBy: '',
                          },
                      );
                    void onDeleteSubjectsBulk(targets);
                    setSelectedSubjectNames([]);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Terpilih ({selectedSubjectNames.filter((n) => subjectOptions.includes(n)).length})
                </button>
              )}
              <button
                type="button"
                onClick={openManageSubjectsModal}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Mapel
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredSubjectOptions.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Tidak ditemukan mata pelajaran yang cocok dengan pencarian.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                      {isAdmin && (
                        <th className="py-3 px-4 w-10 text-center">
                          <input
                            type="checkbox"
                            aria-label="Pilih semua mapel yang tampil"
                            checked={
                              filteredSubjectOptions.length > 0 &&
                              filteredSubjectOptions.every((n) => selectedSubjectNames.includes(n))
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedSubjectNames((prev) =>
                                  Array.from(new Set([...prev, ...filteredSubjectOptions])),
                                );
                              } else {
                                setSelectedSubjectNames((prev) =>
                                  prev.filter((n) => !filteredSubjectOptions.includes(n)),
                                );
                              }
                            }}
                            className="w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                          />
                        </th>
                      )}
                      <th className="py-3 px-4 w-12 text-center">No</th>
                      <th className="py-3 px-4">Kode</th>
                      <th className="py-3 px-4">Nama Mata Pelajaran</th>
                      <th className="py-3 px-4 text-right">Nilai</th>
                      <th className="py-3 px-4 text-right">Jurnal</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredSubjectOptions.map((subjItem, idx) => {
                      const record = subjects.find((s) => s.name === subjItem);
                      const usage = usageBySubject.get(subjItem) || { grades: 0, journals: 0 };
                      const deleteTarget: SubjectRecord = record || {
                        id: '',
                        name: subjItem,
                        code: '',
                        createdBy: '',
                      };
                      const checked = selectedSubjectNames.includes(subjItem);
                      return (
                        <tr
                          key={subjItem}
                          className={`transition-colors ${
                            checked ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'
                          }`}
                        >
                          {isAdmin && (
                            <td className="py-2.5 px-4 text-center">
                              <input
                                type="checkbox"
                                aria-label={`Pilih mapel ${subjItem}`}
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedSubjectNames((prev) =>
                                      prev.includes(subjItem) ? prev : [...prev, subjItem],
                                    );
                                  } else {
                                    setSelectedSubjectNames((prev) =>
                                      prev.filter((n) => n !== subjItem),
                                    );
                                  }
                                }}
                                className="w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                              />
                            </td>
                          )}
                          <td className="py-2.5 px-4 text-center font-mono text-xs tabular-nums text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                            {record?.code || '—'}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                            {subjItem}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                            {usage.grades}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                            {usage.journals}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  if (record) {
                                    startEditSubject(record);
                                  } else {
                                    startEditUnlistedSubject(subjItem);
                                  }
                                  setSubjectModalOpen(true);
                                }}
                                title={`Edit mapel ${subjItem}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-[#1D4ED8] border border-slate-200 bg-white rounded transition-colors"
                              >
                                <Pencil className="w-3 h-3" />
                                Edit
                              </button>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteSubject(deleteTarget)}
                                  title={`Hapus mapel ${subjItem}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 bg-white rounded transition-colors"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Hapus
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Mengubah nama mapel akan memperbarui seluruh data nilai dan jurnal guru yang memakai
            mapel tersebut secara otomatis. Centang satu atau beberapa mapel lalu klik{' '}
            <strong>Hapus Terpilih</strong>, atau gunakan tombol <strong>Hapus</strong> pada
            baris mapel (khusus Admin, hanya untuk mapel yang belum digunakan).
          </p>
        </>
      )}

      {/* Create / Edit Student modal (includes inline Tambah & Edit Kelas) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-student-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2
                id="modal-student-title"
                className="font-display text-base font-semibold text-slate-900"
              >
                {editing ? 'Ubah Data Siswa' : 'Tambah Siswa Baru'}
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

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="s-nis" className="block text-xs font-medium text-slate-700 mb-1.5">
                  NIS (Nomor Induk Siswa)
                </label>
                <input
                  id="s-nis"
                  type="text"
                  required
                  maxLength={30}
                  value={nis}
                  onChange={(e) => setNis(e.target.value)}
                  placeholder="Contoh: 2026001"
                  className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label htmlFor="s-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  id="s-name"
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Nadya Putri Maharani"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label htmlFor="s-class" className="text-xs font-medium text-slate-700">
                        Kelas
                      </label>
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={openInlineAddClass}
                          className="font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                        >
                          + Tambah
                        </button>
                        <span className="text-slate-300" aria-hidden="true">
                          |
                        </span>
                        <button
                          type="button"
                          onClick={openInlineEditClass}
                          className="font-medium text-slate-600 hover:text-slate-900 hover:underline whitespace-nowrap"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                    <select
                      id="s-class"
                      value={className}
                      onChange={(e) => {
                        const nextClass = e.target.value;
                        setClassName(nextClass);
                        setHomeroom(homeroomByClass.get(nextClass) || '');
                        setInlineClassMode('none');
                      }}
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                    >
                      {classOptions.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="s-gender"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Jenis Kelamin
                    </label>
                    <select
                      id="s-gender"
                      value={gender}
                      onChange={(e) => setGender(e.target.value as Gender)}
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                    >
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="s-homeroom"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Wali Kelas <span className="text-slate-400 font-normal">(opsional, berlaku untuk kelas {className})</span>
                  </label>
                  <input
                    id="s-homeroom"
                    type="text"
                    maxLength={100}
                    value={homeroom}
                    onChange={(e) => setHomeroom(e.target.value)}
                    placeholder="Contoh: Budi Santoso, S.Pd."
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                {/* Inline Add / Edit Class Box inside Add Student modal */}
                {inlineClassMode !== 'none' && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800">
                        {inlineClassMode === 'add' ? 'Tambah Kelas Baru' : `Edit Kelas ${className}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setInlineClassMode('none')}
                        className="text-xs text-slate-500 hover:text-slate-800"
                      >
                        Batal
                      </button>
                    </div>

                    {inlineClassError && (
                      <p className="text-xs text-red-700">{inlineClassError}</p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        maxLength={40}
                        value={inlineClassName}
                        onChange={(e) => setInlineClassName(e.target.value)}
                        placeholder="Nama kelas (cth: X-IPA-1)"
                        className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#1D4ED8]"
                      />
                      <input
                        type="text"
                        maxLength={100}
                        value={inlineHomeroom}
                        onChange={(e) => setInlineHomeroom(e.target.value)}
                        placeholder="Wali kelas (opsional)"
                        className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={inlineClassSaving}
                        onClick={() => void handleInlineClassSave()}
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-md transition-colors"
                      >
                        {inlineClassSaving
                          ? 'Menyimpan...'
                          : inlineClassMode === 'add'
                            ? 'Simpan Kelas Baru'
                            : 'Simpan Perubahan Kelas'}
                      </button>
                    </div>
                  </div>
                )}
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
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors"
                >
                  {submitting ? 'Menyimpan...' : editing ? 'Perbarui' : 'Simpan Siswa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Subject (Mapel) Modal */}
      {subjectModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-subjects-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2
                id="modal-subjects-title"
                className="font-display text-base font-semibold text-slate-900"
              >
                {editingSubject ? `Edit Mapel: ${editingSubject.name}` : 'Tambah Mapel Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setSubjectModalOpen(false)}
                aria-label="Tutup dialog"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubjectFormSubmit}
              className="px-6 py-4 bg-slate-50 border-b border-slate-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-800">
                  {editingSubject ? `Edit Mapel: ${editingSubject.name}` : 'Tambah Mapel Baru'}
                </p>
                {editingSubject && (
                  <button
                    type="button"
                    onClick={resetSubjectForm}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              {subjError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {subjError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="m-name"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Nama Mapel
                  </label>
                  <input
                    id="m-name"
                    type="text"
                    required
                    maxLength={80}
                    value={subjName}
                    onChange={(e) => setSubjName(e.target.value)}
                    placeholder="Contoh: Matematika Wajib"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="m-code"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Kode (Opsional)
                  </label>
                  <input
                    id="m-code"
                    type="text"
                    maxLength={20}
                    value={subjCode}
                    onChange={(e) => setSubjCode(e.target.value)}
                    placeholder="Contoh: MTK"
                    className="w-full px-3 py-2 text-sm font-mono uppercase bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div>
                  {isAdmin && editingSubject && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = editingSubject;
                        resetSubjectForm();
                        void onDeleteSubject(target);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus Mapel
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={subjSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {subjSaving
                    ? 'Menyimpan...'
                    : editingSubject
                      ? 'Simpan Perubahan Mapel'
                      : 'Tambah Mapel'}
                </button>
              </div>
            </form>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {subjectOptions.map((subjItem) => {
                const record = subjects.find((s) => s.name === subjItem);
                const usage = usageBySubject.get(subjItem) || { grades: 0, journals: 0 };
                return (
                  <div
                    key={subjItem}
                    className="px-6 py-3 flex items-center justify-between gap-4 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 flex items-center gap-2">
                        <span className="truncate">{subjItem}</span>
                        {record?.code && (
                          <span className="font-mono text-[11px] text-slate-500">
                            ({record.code})
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 font-mono tabular-nums">
                        <span>{usage.grades} nilai</span>
                        <span aria-hidden="true">·</span>
                        <span>{usage.journals} jurnal</span>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          record ? startEditSubject(record) : startEditUnlistedSubject(subjItem)
                        }
                        title={`Edit mapel ${subjItem}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-[#1D4ED8] border border-slate-200 bg-white rounded transition-colors"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteSubject(
                              record || {
                                id: '',
                                name: subjItem,
                                code: '',
                                createdBy: '',
                              },
                            )
                          }
                          title={`Hapus mapel ${subjItem}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 bg-white rounded transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {printPreviewOpen && (() => {
        const printableRows: PrintableStudentRow[] = filteredStudents.map((s) => ({
          nis: s.nis,
          name: s.name,
          className: s.className,
          homeroom: homeroomByClass.get(s.className) || '',
          genderLabel: s.gender === 'L' ? 'Laki-laki' : 'Perempuan',
        }));
        const classLabel = filterClass === 'ALL' ? 'Semua Kelas' : filterClass;
        const slug = filterClass === 'ALL' ? 'semua' : filterClass.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const baseFilename = `data-siswa-${slug}-${settings.academicYear.replace('/', '-')}`;
        return (
          <PrintPreviewModal
            title={`Pratinjau Data Induk Siswa (${printableRows.length} siswa)`}
            subtitle={`Kelas ${classLabel} · Semester ${settings.semester} · TA ${settings.academicYear}`}
            orientation="portrait"
            filename={baseFilename}
            printHtml={buildStudentsReportHtml(printableRows, settings, classLabel, false)}
            downloadHtml={buildStudentsReportHtml(printableRows, settings, classLabel, true)}
            wordHtml={buildStudentsWordHtml(printableRows, settings, classLabel)}
            excelHtml={buildStudentsExcelHtml(printableRows, settings, classLabel)}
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
                      Data Induk Siswa · Kelas {classLabel} · Semester {settings.semester} · TA {settings.academicYear}
                    </div>
                  </div>
                </div>
                <div className="text-right text-[10px] font-mono text-slate-600">
                  <div>Total Siswa: {printableRows.length}</div>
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
                    <th className="border border-slate-300 py-1.5 px-2">Wali Kelas</th>
                    <th className="border border-slate-300 py-1.5 px-2 text-center">Jenis Kelamin</th>
                  </tr>
                </thead>
                <tbody>
                  {printableRows.map((r, idx) => (
                    <tr key={`${r.nis}-${idx}`}>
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
                      <td className="border border-slate-300 py-1.5 px-2">
                        {r.homeroom || '—'}
                      </td>
                      <td className="border border-slate-300 py-1.5 px-2 text-center whitespace-nowrap">
                        {r.genderLabel}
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
        );
      })()}
    </div>
  );
};
