import React, { useMemo, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  IdCard,
  KeyRound,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  X,
} from 'lucide-react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  extractNipFromAuthEmail,
  isNipAuthEmail,
  isValidNipIdentifier,
} from '../lib/firebase';
import {
  AdminInviteRecord,
  AdminProfile,
  CLASS_OPTIONS,
  ClassRecord,
  SUBJECT_OPTIONS,
  SubjectRecord,
  TeacherInviteRecord,
  TeacherProfile,
  TeacherRequestRecord,
  VALID_EMAIL_REGEX,
  getManagedClassNames,
  getManagedSubjectNames,
} from '../types/academic';

interface TeachersViewProps {
  currentUserId: string;
  identifierLabel?: string;
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  teachers: TeacherProfile[];
  teacherInvites: TeacherInviteRecord[];
  admins: AdminProfile[];
  adminInvites: AdminInviteRecord[];
  requests: TeacherRequestRecord[];
  onApproveRequest: (req: TeacherRequestRecord) => Promise<void>;
  onApproveRequestAsAdmin: (req: TeacherRequestRecord) => Promise<void>;
  onRejectRequest: (req: TeacherRequestRecord) => Promise<void>;
  onSaveTeacherAccount: (payload: {
    teacherId?: string;
    inviteId?: string;
    authMode?: 'nip' | 'google';
    email?: string;
    password?: string;
    fullName: string;
    nip: string;
    subject: string;
    className: string;
    status: 'active' | 'inactive' | 'pending';
  }) => Promise<void>;
  onDeleteTeacherAccount: (payload: { teacher?: TeacherProfile; invite?: TeacherInviteRecord }) => Promise<void>;
  onSaveAdminAccount: (payload: {
    adminId?: string;
    inviteId?: string;
    authMode?: 'nip' | 'google';
    email?: string;
    password?: string;
    fullName: string;
    nip: string;
    status: 'active' | 'inactive' | 'pending';
  }) => Promise<void>;
  onDeleteAdminAccount: (payload: { admin?: AdminProfile; invite?: AdminInviteRecord }) => Promise<void>;
}

type AccountSubTab = 'teacher' | 'admin' | 'requests';

export const TeachersView: React.FC<TeachersViewProps> = ({
  currentUserId,
  identifierLabel = 'NIP / NIY',
  classes,
  subjects,
  teachers,
  teacherInvites,
  admins,
  adminInvites,
  requests,
  onApproveRequest,
  onApproveRequestAsAdmin,
  onRejectRequest,
  onSaveTeacherAccount,
  onDeleteTeacherAccount,
  onSaveAdminAccount,
  onDeleteAdminAccount,
}) => {
  const [subTab, setSubTab] = useState<AccountSubTab>('teacher');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Teacher Add/Edit Modal
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<TeacherProfile | null>(null);
  const [editingTeacherInvite, setEditingTeacherInvite] = useState<TeacherInviteRecord | null>(null);
  const [tAuthMode, setTAuthMode] = useState<'nip' | 'google'>('nip');
  const [tEmail, setTEmail] = useState('');
  const [tPassword, setTPassword] = useState('');
  const [tConfirmPassword, setTConfirmPassword] = useState('');
  const [tShowPassword, setTShowPassword] = useState(false);
  const [tFullName, setTFullName] = useState('');
  const [tNip, setTNip] = useState('');
  const [tSubject, setTSubject] = useState(SUBJECT_OPTIONS[0]);
  const [tClass, setTClass] = useState(CLASS_OPTIONS[0]);
  const [tStatus, setTStatus] = useState<'active' | 'inactive'>('active');
  const [tError, setTError] = useState<string | null>(null);
  const [tSaving, setTSaving] = useState(false);

  // Admin Add/Edit Modal
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminProfile | null>(null);
  const [editingAdminInvite, setEditingAdminInvite] = useState<AdminInviteRecord | null>(null);
  const [aAuthMode, setAAuthMode] = useState<'nip' | 'google'>('nip');
  const [aEmail, setAEmail] = useState('');
  const [aPassword, setAPassword] = useState('');
  const [aConfirmPassword, setAConfirmPassword] = useState('');
  const [aShowPassword, setAShowPassword] = useState(false);
  const [aFullName, setAFullName] = useState('');
  const [aNip, setANip] = useState('');
  const [aStatus, setAStatus] = useState<'active' | 'inactive'>('active');
  const [aError, setAError] = useState<string | null>(null);
  const [aSaving, setASaving] = useState(false);

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  const classOptions = useMemo(
    () =>
      getManagedClassNames(classes, [
        ...teachers.map((t) => t.className),
        ...teacherInvites.map((inv) => inv.className),
      ]),
    [classes, teachers, teacherInvites],
  );

  const subjectOptions = useMemo(
    () =>
      getManagedSubjectNames(subjects, [
        ...teachers.map((t) => t.subject),
        ...teacherInvites.map((inv) => inv.subject),
      ]),
    [subjects, teachers, teacherInvites],
  );

  const unclaimedTeacherInvites = useMemo(
    () => teacherInvites.filter((inv) => inv.status !== 'claimed'),
    [teacherInvites],
  );
  const unclaimedAdminInvites = useMemo(
    () => adminInvites.filter((inv) => inv.status !== 'claimed'),
    [adminInvites],
  );

  const runAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  // --- Teacher modal helpers ---
  const openAddTeacherModal = () => {
    setEditingTeacher(null);
    setEditingTeacherInvite(null);
    setTAuthMode('nip');
    setTEmail('');
    setTPassword('');
    setTConfirmPassword('');
    setTShowPassword(false);
    setTFullName('');
    setTNip('');
    setTSubject(subjectOptions[0] || SUBJECT_OPTIONS[0]);
    setTClass(classOptions[0] || CLASS_OPTIONS[0]);
    setTStatus('active');
    setTError(null);
    setTeacherModalOpen(true);
  };

  const openEditTeacherProfile = (teacher: TeacherProfile) => {
    const linkedInvite = teacherInvites.find((inv) => inv.claimedUid === teacher.userId) || null;
    setEditingTeacher(teacher);
    setEditingTeacherInvite(linkedInvite);
    setTAuthMode(linkedInvite ? 'google' : 'nip');
    setTEmail(linkedInvite?.email || '');
    setTPassword('');
    setTConfirmPassword('');
    setTShowPassword(false);
    setTFullName(teacher.fullName);
    setTNip(teacher.nip || '');
    setTSubject(teacher.subject || subjectOptions[0] || SUBJECT_OPTIONS[0]);
    setTClass(teacher.className || classOptions[0]);
    setTStatus(teacher.status);
    setTError(null);
    setTeacherModalOpen(true);
  };

  const openEditTeacherInviteModal = (invite: TeacherInviteRecord) => {
    setEditingTeacher(null);
    setEditingTeacherInvite(invite);
    setTAuthMode('google');
    setTEmail(invite.email);
    setTPassword('');
    setTConfirmPassword('');
    setTShowPassword(false);
    setTFullName(invite.fullName);
    setTNip(invite.nip || '');
    setTSubject(invite.subject || subjectOptions[0] || SUBJECT_OPTIONS[0]);
    setTClass(invite.className || classOptions[0]);
    setTStatus(invite.status === 'inactive' ? 'inactive' : 'active');
    setTError(null);
    setTeacherModalOpen(true);
  };

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTError(null);
    const trimmedName = tFullName.trim();
    const trimmedNip = tNip.trim();
    const trimmedEmail = tEmail.trim().toLowerCase();
    const isCreating = !editingTeacher && !editingTeacherInvite;

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setTError('Nama lengkap wajib diisi (2 hingga 100 karakter).');
      return;
    }

    if (isCreating && tAuthMode === 'nip') {
      if (!isValidNipIdentifier(trimmedNip)) {
        setTError(
          `Masukkan ${identifierLabel} yang valid (3–30 karakter huruf, angka, titik, atau tanda hubung).`,
        );
        return;
      }
      if (tPassword.length < 6) {
        setTError('Kata sandi minimal 6 karakter.');
        return;
      }
      if (tPassword !== tConfirmPassword) {
        setTError('Konfirmasi kata sandi tidak sama dengan kata sandi yang dimasukkan.');
        return;
      }
    } else if (isCreating && tAuthMode === 'google') {
      if (!VALID_EMAIL_REGEX.test(trimmedEmail)) {
        setTError('Masukkan alamat email Google yang valid.');
        return;
      }
    }

    if (trimmedNip.length > 30) {
      setTError(`${identifierLabel} maksimal 30 karakter.`);
      return;
    }

    setTSaving(true);
    try {
      await onSaveTeacherAccount({
        teacherId: editingTeacher?.id,
        inviteId: editingTeacherInvite?.id,
        authMode: isCreating ? tAuthMode : undefined,
        email: isCreating && tAuthMode === 'google' ? trimmedEmail : editingTeacherInvite?.email,
        password: isCreating && tAuthMode === 'nip' ? tPassword : undefined,
        fullName: trimmedName,
        nip: trimmedNip,
        subject: tSubject,
        className: tClass,
        status:
          editingTeacher || (isCreating && tAuthMode === 'nip')
            ? tStatus
            : tStatus === 'inactive'
              ? 'inactive'
              : 'pending',
      });
      setTeacherModalOpen(false);
    } catch (err) {
      setTError(err instanceof Error ? err.message : 'Gagal menyimpan akun guru.');
    } finally {
      setTSaving(false);
    }
  };

  // --- Admin modal helpers ---
  const openAddAdminModal = () => {
    setEditingAdmin(null);
    setEditingAdminInvite(null);
    setAAuthMode('nip');
    setAEmail('');
    setAPassword('');
    setAConfirmPassword('');
    setAShowPassword(false);
    setAFullName('');
    setANip('');
    setAStatus('active');
    setAError(null);
    setAdminModalOpen(true);
  };

  const openEditAdminProfile = (admin: AdminProfile) => {
    const linkedInvite = adminInvites.find((inv) => inv.claimedUid === admin.userId) || null;
    setEditingAdmin(admin);
    setEditingAdminInvite(linkedInvite);
    setAAuthMode(linkedInvite ? 'google' : 'nip');
    setAEmail(linkedInvite?.email || '');
    setAPassword('');
    setAConfirmPassword('');
    setAShowPassword(false);
    setAFullName(admin.fullName);
    setANip(admin.nip || '');
    setAStatus(admin.status);
    setAError(null);
    setAdminModalOpen(true);
  };

  const openEditAdminInviteModal = (invite: AdminInviteRecord) => {
    setEditingAdmin(null);
    setEditingAdminInvite(invite);
    setAAuthMode('google');
    setAEmail(invite.email);
    setAPassword('');
    setAConfirmPassword('');
    setAShowPassword(false);
    setAFullName(invite.fullName);
    setANip(invite.nip || '');
    setAStatus(invite.status === 'inactive' ? 'inactive' : 'active');
    setAError(null);
    setAdminModalOpen(true);
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAError(null);
    const trimmedName = aFullName.trim();
    const trimmedNip = aNip.trim();
    const trimmedEmail = aEmail.trim().toLowerCase();
    const isCreating = !editingAdmin && !editingAdminInvite;

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setAError('Nama lengkap wajib diisi (2 hingga 100 karakter).');
      return;
    }

    if (isCreating && aAuthMode === 'nip') {
      if (!isValidNipIdentifier(trimmedNip)) {
        setAError(
          `Masukkan ${identifierLabel} yang valid (3–30 karakter huruf, angka, titik, atau tanda hubung).`,
        );
        return;
      }
      if (aPassword.length < 6) {
        setAError('Kata sandi minimal 6 karakter.');
        return;
      }
      if (aPassword !== aConfirmPassword) {
        setAError('Konfirmasi kata sandi tidak sama dengan kata sandi yang dimasukkan.');
        return;
      }
    } else if (isCreating && aAuthMode === 'google') {
      if (!VALID_EMAIL_REGEX.test(trimmedEmail)) {
        setAError('Masukkan alamat email Google yang valid.');
        return;
      }
      if (trimmedEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
        setAError('Email tersebut sudah terdaftar sebagai Admin Utama sistem.');
        return;
      }
    }

    if (trimmedNip.length > 30) {
      setAError(`${identifierLabel} maksimal 30 karakter.`);
      return;
    }

    setASaving(true);
    try {
      await onSaveAdminAccount({
        adminId: editingAdmin?.id,
        inviteId: editingAdminInvite?.id,
        authMode: isCreating ? aAuthMode : undefined,
        email: isCreating && aAuthMode === 'google' ? trimmedEmail : editingAdminInvite?.email,
        password: isCreating && aAuthMode === 'nip' ? aPassword : undefined,
        fullName: trimmedName,
        nip: trimmedNip,
        status:
          editingAdmin || (isCreating && aAuthMode === 'nip')
            ? aStatus
            : aStatus === 'inactive'
              ? 'inactive'
              : 'pending',
      });
      setAdminModalOpen(false);
    } catch (err) {
      setAError(err instanceof Error ? err.message : 'Gagal menyimpan akun admin.');
    } finally {
      setASaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Kelola Akun Guru &amp; Admin
          </h1>
          <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2">
            <span>{teachers.filter((t) => t.status === 'active').length + unclaimedTeacherInvites.filter((i) => i.status === 'pending').length} akun guru</span>
            <span aria-hidden="true">·</span>
            <span>{admins.filter((a) => a.status === 'active').length + unclaimedAdminInvites.filter((i) => i.status === 'pending').length + 1} akun admin</span>
            <span aria-hidden="true">·</span>
            <span>{pendingRequests.length} pengajuan menunggu</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openAddTeacherModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Guru
          </button>
          <button
            type="button"
            onClick={openAddAdminModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Admin
          </button>
        </div>
      </div>

      {/* Segmented filter tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'teacher'}
          onClick={() => setSubTab('teacher')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            subTab === 'teacher' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Akun Guru ({teachers.length + unclaimedTeacherInvites.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'admin'}
          onClick={() => setSubTab('admin')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            subTab === 'admin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Akun Admin ({admins.length + unclaimedAdminInvites.length + 1})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'requests'}
          onClick={() => setSubTab('requests')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            subTab === 'requests' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Pengajuan ({pendingRequests.length})
        </button>
      </div>

      {/* TAB: GURU */}
      {subTab === 'teacher' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Daftar Akun Guru
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Buat akun guru langsung menggunakan {identifierLabel} &amp; kata sandi, atau undang
              menggunakan email Google.
            </p>
          </div>

          {teachers.length === 0 && unclaimedTeacherInvites.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-600 mb-4">
                Belum ada akun guru terdaftar. Klik tombol di bawah untuk menambahkan guru pertama.
              </p>
              <button
                type="button"
                onClick={openAddTeacherModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Akun Guru
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Nama Lengkap</th>
                    <th className="py-3 px-4">{identifierLabel}</th>
                    <th className="py-3 px-4">Kata Sandi / Login</th>
                    <th className="py-3 px-4">Mata Pelajaran</th>
                    <th className="py-3 px-4">Kelas</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {teachers.map((teacher) => {
                    const active = teacher.status === 'active';
                    const linkedInvite = teacherInvites.find((inv) => inv.claimedUid === teacher.userId);
                    return (
                      <tr key={teacher.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {teacher.fullName}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {teacher.nip || '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {linkedInvite ? (
                            <span>{linkedInvite.email}</span>
                          ) : teacher.nip ? (
                            <span className="inline-flex items-center gap-1.5 text-slate-700">
                              <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                              •••••••• <span className="text-[11px] text-slate-400">(Terenkripsi)</span>
                            </span>
                          ) : (
                            <span>Login Google</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {teacher.subject}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                          Kelas {teacher.className}
                        </td>
                        <td
                          className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${
                            active ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {active ? 'Aktif' : 'Nonaktif'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditTeacherProfile(teacher)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-[#1D4ED8] bg-white border border-slate-200 rounded-lg transition-colors"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busyId === teacher.id}
                              onClick={() =>
                                runAction(teacher.id, () =>
                                  onSaveTeacherAccount({
                                    teacherId: teacher.id,
                                    inviteId: linkedInvite?.id,
                                    fullName: teacher.fullName,
                                    nip: teacher.nip,
                                    subject: teacher.subject,
                                    className: teacher.className,
                                    status: active ? 'inactive' : 'active',
                                  }),
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors"
                              title={active ? 'Nonaktifkan akun' : 'Aktifkan akun'}
                            >
                              {active ? <UserMinus className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                              <span>{active ? 'Nonaktifkan' : 'Aktifkan'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onDeleteTeacherAccount({ teacher, invite: linkedInvite })
                              }
                              title={`Hapus akun ${teacher.fullName}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {unclaimedTeacherInvites.map((invite) => (
                    <tr key={invite.id} className="bg-slate-50/40 hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {invite.fullName}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {invite.nip || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {invite.email}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {invite.subject}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        Kelas {invite.className}
                      </td>
                      <td
                        className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${
                          invite.status === 'pending' ? 'text-amber-700' : 'text-slate-500'
                        }`}
                      >
                        {invite.status === 'pending' ? 'Menunggu Login Pertama' : 'Nonaktif'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditTeacherInviteModal(invite)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-[#1D4ED8] bg-white border border-slate-200 rounded-lg transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTeacherAccount({ invite })}
                            title={`Hapus undangan ${invite.fullName}`}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: ADMIN */}
      {subTab === 'admin' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Daftar Akun Administrator
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Admin memiliki akses penuh untuk mengelola siswa, nilai, guru, pengaturan KKM, serta
              akun admin lainnya.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Nama Lengkap</th>
                  <th className="py-3 px-4">{identifierLabel}</th>
                  <th className="py-3 px-4">Kata Sandi / Login</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {/* Bootstrapped Primary Admin */}
                <tr className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
                    <span>Admin Utama</span>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                    Pemilik Sistem
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                    {BOOTSTRAPPED_ADMIN_EMAIL}
                  </td>
                  <td className="py-3 px-4 text-xs font-medium text-emerald-700 whitespace-nowrap">
                    Aktif Permanen
                  </td>
                  <td className="py-3 px-4 text-right text-xs text-slate-400 whitespace-nowrap">
                    Terkunci sistem
                  </td>
                </tr>

                {admins.map((admin) => {
                  const active = admin.status === 'active';
                  const isSelf = admin.id === currentUserId;
                  const linkedInvite = adminInvites.find((inv) => inv.claimedUid === admin.userId);
                  return (
                    <tr key={admin.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {admin.fullName}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {admin.nip || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {linkedInvite ? (
                          <span>{linkedInvite.email}</span>
                        ) : admin.nip ? (
                          <span className="inline-flex items-center gap-1.5 text-slate-700">
                            <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                            •••••••• <span className="text-[11px] text-slate-400">(Terenkripsi)</span>
                          </span>
                        ) : (
                          <span>Login Google</span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${
                          active ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {active ? 'Aktif' : 'Nonaktif'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditAdminProfile(admin)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-[#1D4ED8] bg-white border border-slate-200 rounded-lg transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() =>
                                onDeleteAdminAccount({ admin, invite: linkedInvite })
                              }
                              title={`Hapus admin ${admin.fullName}`}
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

                {unclaimedAdminInvites.map((invite) => (
                  <tr key={invite.id} className="bg-slate-50/40 hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {invite.fullName}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {invite.nip || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {invite.email}
                    </td>
                    <td
                      className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${
                        invite.status === 'pending' ? 'text-amber-700' : 'text-slate-500'
                      }`}
                    >
                      {invite.status === 'pending' ? 'Menunggu Login Pertama' : 'Nonaktif'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditAdminInviteModal(invite)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-[#1D4ED8] bg-white border border-slate-200 rounded-lg transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAdminAccount({ invite })}
                          title={`Hapus undangan admin ${invite.fullName}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: PENGAJUAN */}
      {subTab === 'requests' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Pengajuan Akses Guru Baru
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Guru atau calon admin yang masuk menggunakan NIP / NIY atau Google tanpa undangan
              akan muncul di sini untuk disetujui atau ditolak.
            </p>
          </div>

          {pendingRequests.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Tidak ada pengajuan akses yang menunggu persetujuan saat ini.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingRequests.map((req) => {
                const isNipReq = isNipAuthEmail(req.email);
                const reqAccountLabel = isNipReq
                  ? `NIP/NIY ${extractNipFromAuthEmail(req.email)}`
                  : req.email;
                return (
                  <div
                    key={req.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">{req.fullName}</div>
                      <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className={isNipReq ? 'font-mono' : ''}>{reqAccountLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{req.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span>Kelas {req.className}</span>
                        {req.nip && !isNipReq && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">NIP {req.nip}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => runAction(req.id, () => onApproveRequest(req))}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Setujui Guru
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => runAction(req.id, () => onApproveRequestAsAdmin(req))}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Jadikan Admin
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => runAction(req.id, () => onRejectRequest(req))}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5" />
                        Tolak
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal: Tambah / Edit Guru */}
      {teacherModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-teacher-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <h2
                id="modal-teacher-title"
                className="font-display text-base font-semibold text-slate-900"
              >
                {editingTeacher || editingTeacherInvite ? 'Edit Akun Guru' : 'Tambah Akun Guru'}
              </h2>
              <button
                type="button"
                onClick={() => setTeacherModalOpen(false)}
                aria-label="Tutup dialog"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleTeacherSubmit} className="p-6 space-y-4">
              {tError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {tError}
                </div>
              )}

              {!editingTeacher && !editingTeacherInvite && (
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setTAuthMode('nip');
                      setTError(null);
                    }}
                    className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      tAuthMode === 'nip'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {identifierLabel} &amp; Sandi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTAuthMode('google');
                      setTError(null);
                    }}
                    className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      tAuthMode === 'google'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Email Google
                  </button>
                </div>
              )}

              {(!editingTeacher && !editingTeacherInvite && tAuthMode === 'google') ||
              editingTeacherInvite ? (
                <div>
                  <label htmlFor="t-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Email Google Guru
                  </label>
                  <input
                    id="t-email"
                    type="email"
                    required={!editingTeacher && tAuthMode === 'google'}
                    disabled={Boolean(editingTeacher || editingTeacherInvite)}
                    maxLength={120}
                    value={tEmail}
                    onChange={(e) => setTEmail(e.target.value)}
                    placeholder="Contoh: guru.matematika@gmail.com"
                    className="w-full px-3.5 py-2 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-500 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                  {!editingTeacher && !editingTeacherInvite && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      Guru dapat langsung masuk dengan akun Google tersebut tanpa menunggu persetujuan.
                    </p>
                  )}
                </div>
              ) : null}

              <div>
                <label htmlFor="t-nip" className="block text-xs font-medium text-slate-700 mb-1.5">
                  {identifierLabel}{' '}
                  {!editingTeacher && !editingTeacherInvite && tAuthMode === 'nip'
                    ? '(Wajib)'
                    : '(Opsional)'}
                </label>
                <div className="relative">
                  <IdCard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="t-nip"
                    type="text"
                    required={!editingTeacher && !editingTeacherInvite && tAuthMode === 'nip'}
                    maxLength={30}
                    value={tNip}
                    onChange={(e) => setTNip(e.target.value)}
                    placeholder="Contoh: 198501012010011001"
                    className="w-full pl-9 pr-3.5 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              {!editingTeacher && !editingTeacherInvite && tAuthMode === 'nip' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="t-password"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <input
                        id="t-password"
                        type={tShowPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        maxLength={128}
                        value={tPassword}
                        onChange={(e) => setTPassword(e.target.value)}
                        placeholder="Min. 6 karakter"
                        className="w-full pl-3 pr-9 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                      />
                      <button
                        type="button"
                        onClick={() => setTShowPassword((prev) => !prev)}
                        aria-label={tShowPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        className="p-1 text-slate-400 hover:text-slate-600 absolute right-1.5 top-1/2 -translate-y-1/2"
                      >
                        {tShowPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="t-password-confirm"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Ulangi Kata Sandi
                    </label>
                    <input
                      id="t-password-confirm"
                      type={tShowPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      maxLength={128}
                      value={tConfirmPassword}
                      onChange={(e) => setTConfirmPassword(e.target.value)}
                      placeholder="Ketik ulang"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>
              )}

              {editingTeacher && !editingTeacherInvite && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5">
                  <KeyRound className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-slate-800">Kata Sandi: ••••••••</div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Terenkripsi di Firebase Authentication. Guru dapat mengubah kata sandinya
                      sendiri saat masuk.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="t-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Lengkap &amp; Gelar
                </label>
                <input
                  id="t-name"
                  type="text"
                  required
                  maxLength={100}
                  value={tFullName}
                  onChange={(e) => setTFullName(e.target.value)}
                  placeholder="Contoh: Budi Santoso, S.Pd."
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="t-subj" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Mata Pelajaran
                  </label>
                  <select
                    id="t-subj"
                    value={tSubject}
                    onChange={(e) => setTSubject(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {subjectOptions.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="t-cls" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Kelas Utama
                  </label>
                  <select
                    id="t-cls"
                    value={tClass}
                    onChange={(e) => setTClass(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {classOptions.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(editingTeacher || editingTeacherInvite) && (
                <div>
                  <label htmlFor="t-status" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Status Akun
                  </label>
                  <select
                    id="t-status"
                    value={tStatus}
                    onChange={(e) => setTStatus(e.target.value as 'active' | 'inactive')}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
              )}

              {!editingTeacher && !editingTeacherInvite && tAuthMode === 'nip' && (
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Akun langsung aktif tanpa perlu persetujuan ulang. Guru dapat segera login memakai{' '}
                  {identifierLabel} dan kata sandi yang dibuat di atas.
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setTeacherModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={tSaving}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg"
                >
                  {tSaving
                    ? 'Menyimpan...'
                    : editingTeacher || editingTeacherInvite
                      ? 'Simpan Perubahan'
                      : 'Simpan Akun Guru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Tambah / Edit Admin */}
      {adminModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-admin-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <h2
                id="modal-admin-title"
                className="font-display text-base font-semibold text-slate-900"
              >
                {editingAdmin || editingAdminInvite ? 'Edit Akun Admin' : 'Tambah Akun Admin'}
              </h2>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                aria-label="Tutup dialog"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAdminSubmit} className="p-6 space-y-4">
              {aError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {aError}
                </div>
              )}

              {!editingAdmin && !editingAdminInvite && (
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setAAuthMode('nip');
                      setAError(null);
                    }}
                    className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      aAuthMode === 'nip'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {identifierLabel} &amp; Sandi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAAuthMode('google');
                      setAError(null);
                    }}
                    className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      aAuthMode === 'google'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Email Google
                  </button>
                </div>
              )}

              {(!editingAdmin && !editingAdminInvite && aAuthMode === 'google') ||
              editingAdminInvite ? (
                <div>
                  <label htmlFor="a-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Email Google Admin
                  </label>
                  <input
                    id="a-email"
                    type="email"
                    required={!editingAdmin && aAuthMode === 'google'}
                    disabled={Boolean(editingAdmin || editingAdminInvite)}
                    maxLength={120}
                    value={aEmail}
                    onChange={(e) => setAEmail(e.target.value)}
                    placeholder="Contoh: wakakurikulum@gmail.com"
                    className="w-full px-3.5 py-2 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-500 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                  {!editingAdmin && !editingAdminInvite && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      Pengguna dengan email ini otomatis mendapat hak akses Admin saat login Google.
                    </p>
                  )}
                </div>
              ) : null}

              <div>
                <label htmlFor="a-nip" className="block text-xs font-medium text-slate-700 mb-1.5">
                  {identifierLabel}{' '}
                  {!editingAdmin && !editingAdminInvite && aAuthMode === 'nip'
                    ? '(Wajib)'
                    : '/ Jabatan (Opsional)'}
                </label>
                <div className="relative">
                  <IdCard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="a-nip"
                    type="text"
                    required={!editingAdmin && !editingAdminInvite && aAuthMode === 'nip'}
                    maxLength={30}
                    value={aNip}
                    onChange={(e) => setANip(e.target.value)}
                    placeholder={
                      aAuthMode === 'nip' && !editingAdmin && !editingAdminInvite
                        ? 'Contoh: 198001012008011002'
                        : 'Contoh: Wakasek Kurikulum'
                    }
                    className="w-full pl-9 pr-3.5 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              {!editingAdmin && !editingAdminInvite && aAuthMode === 'nip' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="a-password"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <input
                        id="a-password"
                        type={aShowPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        maxLength={128}
                        value={aPassword}
                        onChange={(e) => setAPassword(e.target.value)}
                        placeholder="Min. 6 karakter"
                        className="w-full pl-3 pr-9 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                      />
                      <button
                        type="button"
                        onClick={() => setAShowPassword((prev) => !prev)}
                        aria-label={aShowPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                        className="p-1 text-slate-400 hover:text-slate-600 absolute right-1.5 top-1/2 -translate-y-1/2"
                      >
                        {aShowPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="a-password-confirm"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Ulangi Kata Sandi
                    </label>
                    <input
                      id="a-password-confirm"
                      type={aShowPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      maxLength={128}
                      value={aConfirmPassword}
                      onChange={(e) => setAConfirmPassword(e.target.value)}
                      placeholder="Ketik ulang"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>
              )}

              {editingAdmin && !editingAdminInvite && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2.5">
                  <KeyRound className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-slate-800">Kata Sandi: ••••••••</div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Terenkripsi di Firebase Authentication. Admin dapat mengganti kata sandinya di
                      menu Pengaturan.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="a-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  id="a-name"
                  type="text"
                  required
                  maxLength={100}
                  value={aFullName}
                  onChange={(e) => setAFullName(e.target.value)}
                  placeholder="Contoh: Drs. Hendra Wijaya"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              {(editingAdmin || editingAdminInvite) && editingAdmin?.id !== currentUserId && (
                <div>
                  <label htmlFor="a-status" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Status Akun
                  </label>
                  <select
                    id="a-status"
                    value={aStatus}
                    onChange={(e) => setAStatus(e.target.value as 'active' | 'inactive')}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
              )}

              {!editingAdmin && !editingAdminInvite && aAuthMode === 'nip' && (
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Akun Administrator langsung aktif dan dapat segera login menggunakan{' '}
                  {identifierLabel} beserta kata sandi di atas.
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAdminModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={aSaving}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg"
                >
                  {aSaving
                    ? 'Menyimpan...'
                    : editingAdmin || editingAdminInvite
                      ? 'Simpan Perubahan'
                      : 'Simpan Akun Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
