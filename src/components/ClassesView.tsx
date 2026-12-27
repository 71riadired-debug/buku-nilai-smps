import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, X } from 'lucide-react';
import {
  ClassRecord,
  StudentRecord,
  TeacherJournalRecord,
  getManagedClassNames,
} from '../types/academic';

interface ClassesViewProps {
  classes: ClassRecord[];
  students: StudentRecord[];
  journals: TeacherJournalRecord[];
  onSaveClass: (payload: {
    id?: string;
    oldName?: string;
    name: string;
    homeroom: string;
  }) => Promise<void>;
}

interface ClassTableRow {
  name: string;
  record?: ClassRecord;
  homeroom: string;
  studentCount: number;
  journalCount: number;
}

export const ClassesView: React.FC<ClassesViewProps> = ({
  classes,
  students,
  journals,
  onSaveClass,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<{
    id?: string;
    oldName: string;
  } | null>(null);
  const [className, setClassName] = useState('');
  const [homeroom, setHomeroom] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const classRows = useMemo<ClassTableRow[]>(() => {
    const names = getManagedClassNames(classes, [
      ...students.map((s) => s.className),
      ...journals.map((j) => j.className),
    ]);

    const recordByName = new Map<string, ClassRecord>();
    classes.forEach((c) => recordByName.set(c.name, c));

    const studentCountMap = new Map<string, number>();
    students.forEach((s) => {
      studentCountMap.set(s.className, (studentCountMap.get(s.className) || 0) + 1);
    });

    const journalCountMap = new Map<string, number>();
    journals.forEach((j) => {
      journalCountMap.set(j.className, (journalCountMap.get(j.className) || 0) + 1);
    });

    return names.map((name) => {
      const record = recordByName.get(name);
      return {
        name,
        record,
        homeroom: record?.homeroom?.trim() || '',
        studentCount: studentCountMap.get(name) || 0,
        journalCount: journalCountMap.get(name) || 0,
      };
    });
  }, [classes, students, journals]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return classRows;
    return classRows.filter(
      (row) =>
        row.name.toLowerCase().includes(q) || row.homeroom.toLowerCase().includes(q),
    );
  }, [classRows, searchQuery]);

  const openAddModal = () => {
    setEditingClass(null);
    setClassName('');
    setHomeroom('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (row: ClassTableRow) => {
    setEditingClass({
      id: row.record?.id,
      oldName: row.name,
    });
    setClassName(row.name);
    setHomeroom(row.homeroom);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedName = className.trim();
    const trimmedHomeroom = homeroom.trim();

    if (trimmedName.length < 1 || trimmedName.length > 40) {
      setFormError('Nama kelas wajib diisi (maks. 40 karakter).');
      return;
    }
    if (trimmedHomeroom.length > 100) {
      setFormError('Nama wali kelas maksimal 100 karakter.');
      return;
    }

    const oldLower = editingClass?.oldName.toLowerCase();
    const duplicate = classRows.find(
      (row) =>
        row.name.toLowerCase() === trimmedName.toLowerCase() &&
        row.name.toLowerCase() !== oldLower,
    );
    if (duplicate) {
      setFormError(`Kelas "${trimmedName}" sudah terdaftar.`);
      return;
    }

    setSubmitting(true);
    try {
      await onSaveClass({
        id: editingClass?.id,
        oldName: editingClass?.oldName,
        name: trimmedName,
        homeroom: trimmedHomeroom,
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data kelas.');
    } finally {
      setSubmitting(false);
    }
  };

  const assignedHomeroomCount = classRows.filter((r) => Boolean(r.homeroom)).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Data Kelas
          </h1>
          <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 font-mono tabular-nums">
            <span>{classRows.length} kelas</span>
            <span aria-hidden="true">·</span>
            <span>{assignedHomeroomCount} wali kelas terisi</span>
            <span aria-hidden="true">·</span>
            <span>{students.length} siswa terdaftar</span>
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Kelas
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-3.5">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama kelas atau wali kelas..."
            className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ditemukan kelas yang cocok dengan pencarian.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 w-12 text-center">No</th>
                  <th className="py-3 px-4">Nama Kelas</th>
                  <th className="py-3 px-4">Wali Kelas</th>
                  <th className="py-3 px-4 text-right">Siswa</th>
                  <th className="py-3 px-4 text-right">Jurnal</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRows.map((row, idx) => (
                  <tr key={row.name} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 text-center font-mono text-xs tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {row.name}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {row.homeroom || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                      {row.studentCount}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                      {row.journalCount}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(row)}
                        title={`Edit kelas ${row.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-[#1D4ED8] border border-slate-200 bg-white rounded transition-colors"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500">
        Mengubah nama kelas akan memperbarui seluruh data siswa, nilai, dan jurnal yang menggunakan
        kelas tersebut secara otomatis.
      </p>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-class-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2
                id="modal-class-title"
                className="font-display text-base font-semibold text-slate-900"
              >
                {editingClass ? `Edit Kelas: ${editingClass.oldName}` : 'Tambah Kelas Baru'}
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
                <label htmlFor="c-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Kelas
                </label>
                <input
                  id="c-name"
                  type="text"
                  required
                  maxLength={40}
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="Contoh: X-IPA-1"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label
                  htmlFor="c-homeroom"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Wali Kelas <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <input
                  id="c-homeroom"
                  type="text"
                  maxLength={100}
                  value={homeroom}
                  onChange={(e) => setHomeroom(e.target.value)}
                  placeholder="Contoh: Budi Santoso, S.Pd."
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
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
                  {submitting
                    ? 'Menyimpan...'
                    : editingClass
                      ? 'Simpan Perubahan'
                      : 'Tambah Kelas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
