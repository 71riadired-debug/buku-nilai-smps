import React, { useState } from 'react';
import { BookOpen, Clock, LogOut, RefreshCw, Send } from 'lucide-react';
import { extractNipFromAuthEmail, isNipAuthEmail } from '../lib/firebase';
import { CLASS_OPTIONS, SUBJECT_OPTIONS, TeacherRequestRecord } from '../types/academic';

interface PendingTeacherViewProps {
  userEmail: string;
  userDisplayName: string;
  existingRequest: TeacherRequestRecord | null;
  onSubmitRequest: (payload: {
    fullName: string;
    nip: string;
    subject: string;
    className: string;
  }) => Promise<void>;
  onRefreshStatus: () => Promise<void>;
  onLogout: () => Promise<void>;
  submitting: boolean;
}

export const PendingTeacherView: React.FC<PendingTeacherViewProps> = ({
  userEmail,
  userDisplayName,
  existingRequest,
  onSubmitRequest,
  onRefreshStatus,
  onLogout,
  submitting,
}) => {
  const isNipAccount = isNipAuthEmail(userEmail);
  const accountNip = isNipAccount ? extractNipFromAuthEmail(userEmail) : '';
  const accountDisplay = isNipAccount ? `NIP/NIY ${accountNip}` : userEmail;

  const [fullName, setFullName] = useState(existingRequest?.fullName || userDisplayName || '');
  const [nip, setNip] = useState(existingRequest?.nip || accountNip || '');
  const [subject, setSubject] = useState(existingRequest?.subject || SUBJECT_OPTIONS[0]);
  const [className, setClassName] = useState(existingRequest?.className || CLASS_OPTIONS[0]);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedName = fullName.trim();
    const trimmedNip = nip.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setFormError('Nama lengkap wajib diisi (2 hingga 100 karakter).');
      return;
    }
    if (trimmedNip.length > 30) {
      setFormError('NIP maksimal 30 karakter.');
      return;
    }
    await onSubmitRequest({
      fullName: trimmedName,
      nip: trimmedNip,
      subject: subject.trim(),
      className: className.trim(),
    });
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 text-slate-900 whitespace-nowrap shrink-0">
          <BookOpen className="w-5 h-5 text-[#1D4ED8]" />
          <span className="font-display font-semibold tracking-tight">BukuNilai</span>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-8">
          {existingRequest && existingRequest.status === 'pending' ? (
            <div>
              <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 mb-5">
                <Clock className="w-5 h-5" />
              </div>
              <h1 className="font-display text-xl font-semibold text-slate-900 mb-2">
                Menunggu Persetujuan Admin
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Permintaan akses guru Anda telah dikirim dan sedang ditinjau oleh Administrator
                sekolah. Setelah disetujui, Anda dapat langsung mengelola nilai siswa.
              </p>

              <dl className="divide-y divide-slate-100 border-y border-slate-200 mb-6 text-sm">
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">
                    {isNipAuthEmail(existingRequest.email) ? 'NIP / NIY' : 'Email'}
                  </dt>
                  <dd className="text-slate-900 font-medium truncate font-mono">
                    {isNipAuthEmail(existingRequest.email)
                      ? extractNipFromAuthEmail(existingRequest.email)
                      : existingRequest.email}
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Nama Lengkap</dt>
                  <dd className="text-slate-900 font-medium">{existingRequest.fullName}</dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Mata Pelajaran</dt>
                  <dd className="text-slate-900">{existingRequest.subject}</dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Kelas Utama</dt>
                  <dd className="text-slate-900">{existingRequest.className}</dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Status</dt>
                  <dd className="text-amber-700 font-medium">Menunggu persetujuan</dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onRefreshStatus}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-4 h-4" />
                  Periksa Status
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  Ganti Akun
                </button>
              </div>
            </div>
          ) : existingRequest && existingRequest.status === 'rejected' ? (
            <div>
              <h1 className="font-display text-xl font-semibold text-slate-900 mb-2">
                Permintaan Akses Belum Disetujui
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Pengajuan akun guru untuk <span className="font-medium text-slate-900">{accountDisplay}</span>{' '}
                ditolak oleh Administrator. Silakan hubungi admin sekolah untuk informasi lebih
                lanjut.
              </p>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg transition-colors whitespace-nowrap"
              >
                Kembali ke Halaman Login
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <h1 className="font-display text-xl font-semibold text-slate-900 mb-1.5">
                Ajukan Akses Guru
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Akun <span className="font-medium text-slate-900">{accountDisplay}</span> belum terdaftar
                sebagai guru aktif atau admin. Lengkapi formulir berikut agar Administrator dapat
                menyetujui akses Anda.
              </p>

              {formError && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label htmlFor="req-fullname" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nama Lengkap &amp; Gelar
                  </label>
                  <input
                    id="req-fullname"
                    type="text"
                    required
                    maxLength={100}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Siti Rahmawati, S.Pd."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                </div>

                <div>
                  <label htmlFor="req-nip" className="block text-xs font-medium text-slate-700 mb-1.5">
                    NIP (Opsional)
                  </label>
                  <input
                    id="req-nip"
                    type="text"
                    maxLength={30}
                    value={nip}
                    onChange={(e) => setNip(e.target.value)}
                    placeholder="Contoh: 198805122014022001"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="req-subject" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Mata Pelajaran
                    </label>
                    <select
                      id="req-subject"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                    >
                      {SUBJECT_OPTIONS.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="req-class" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Kelas Utama
                    </label>
                    <select
                      id="req-class"
                      value={className}
                      onChange={(e) => setClassName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                    >
                      {CLASS_OPTIONS.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-6 w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Mengirim Pengajuan...' : 'Kirim Permintaan Akses Guru'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};
