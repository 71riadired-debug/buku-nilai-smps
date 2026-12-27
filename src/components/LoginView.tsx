import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  IdCard,
  KeyRound,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { PublicBranding } from '../types/academic';

interface LoginViewProps {
  branding: PublicBranding;
  selectedPortal: 'admin' | 'teacher';
  onSelectPortal: (portal: 'admin' | 'teacher') => void;
  onGoogleLogin: () => Promise<void>;
  onNipLogin: (nip: string, password: string) => Promise<void>;
  onNipRegister: (nip: string, password: string) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export const LoginView: React.FC<LoginViewProps> = ({
  branding,
  selectedPortal,
  onSelectPortal,
  onGoogleLogin,
  onNipLogin,
  onNipRegister,
  loading,
  error,
}) => {
  const [imgError, setImgError] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [nip, setNip] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setLogoError(false);
  }, [branding.schoolLogoUrl]);

  const hasLogo = Boolean(branding.schoolLogoUrl && !logoError);
  const schoolName = branding.schoolName || 'BukuNilai';
  const idLabel = branding.loginIdentifierLabel || 'NIP / NIY';
  const nipEnabled = branding.loginNipEnabled !== false;
  const allowSelfRegister = nipEnabled && branding.loginAllowSelfRegister !== false;
  const googleEnabled = branding.loginGoogleEnabled !== false || !nipEnabled;
  const loginHelperNote = (branding.loginHelperNote || '').trim();
  const effectiveAuthMode: 'login' | 'register' = allowSelfRegister ? authMode : 'login';
  const displayedError = localError || error;

  useEffect(() => {
    if (!allowSelfRegister && authMode === 'register') {
      setAuthMode('login');
      setConfirmPassword('');
    }
  }, [allowSelfRegister, authMode]);

  const handleModeSwitch = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setLocalError(null);
    setConfirmPassword('');
  };

  const handleNipSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const cleanedNip = nip.trim().replace(/\s+/g, '');
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,29}$/.test(cleanedNip)) {
      setLocalError(
        `Masukkan ${idLabel} yang valid (3–30 karakter huruf, angka, titik, atau tanda hubung).`,
      );
      return;
    }

    if (password.length < 6) {
      setLocalError('Kata sandi minimal 6 karakter.');
      return;
    }

    if (effectiveAuthMode === 'register') {
      if (password !== confirmPassword) {
        setLocalError('Konfirmasi kata sandi tidak sama dengan kata sandi yang dimasukkan.');
        return;
      }
      await onNipRegister(cleanedNip, password);
      return;
    }

    await onNipLogin(cleanedNip, password);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left editorial panel */}
      <div className="hidden lg:block lg:col-span-6 relative bg-[#0F172A] overflow-hidden min-h-screen">
        {!imgError ? (
          <img
            src="/src/assets/images/academic_campus_desk_1798332905936.jpg"
            alt="Meja kerja guru dengan buku nilai akademik di ruang kelas modern"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#1E3A8A] flex items-center justify-center">
            <BookOpen className="w-20 h-20 text-white/30" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/90 via-[#0F172A]/40 to-[#0F172A]/20" />

        <div className="absolute inset-0 p-12 flex flex-col justify-between">
          <div className="flex items-center gap-3 text-white min-w-0">
            <span
              className={`w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden shrink-0 ${
                hasLogo ? 'bg-white/95 shadow-sm' : 'bg-white/15 backdrop-blur-sm'
              }`}
            >
              {hasLogo ? (
                <img
                  src={branding.schoolLogoUrl}
                  alt={`Logo ${schoolName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <BookOpen className="w-5 h-5 text-white" />
              )}
            </span>
            <div className="min-w-0">
              <div className="font-display text-lg font-semibold tracking-tight truncate">
                {schoolName}
              </div>
              <div className="text-xs text-slate-300 font-mono tabular-nums">
                TA {branding.academicYear} · Semester {branding.semester}
              </div>
            </div>
          </div>

          <div className="max-w-lg text-white">
            <p className="text-xs font-medium tracking-wide text-slate-300 mb-3">
              Sistem Struktur Penilaian Sekolah
            </p>
            <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight mb-4">
              Pencatatan nilai terstruktur untuk guru dan administrator.
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed mb-8">
              Kelola komponen Tugas, Ulangan Harian, Mid, dan Asesmen dengan perhitungan Jumlah
              serta Rata-rata otomatis dalam satu buku nilai terpadu.
            </p>
            <div className="pt-6 border-t border-white/15 grid grid-cols-3 gap-6 text-left">
              <div>
                <div className="font-mono text-xl font-medium tabular-nums text-white">4</div>
                <div className="text-xs text-slate-300 mt-0.5">Komponen nilai</div>
              </div>
              <div>
                <div className="font-mono text-xl font-medium tabular-nums text-white">2 Peran</div>
                <div className="text-xs text-slate-300 mt-0.5">Admin dan Guru</div>
              </div>
              <div>
                <div className="font-mono text-xl font-medium tabular-nums text-white">{idLabel}</div>
                <div className="text-xs text-slate-300 mt-0.5">
                  {googleEnabled ? '& akun Google' : '& kata sandi'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right login form panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-white">
        <div className="w-full max-w-md">
          <div className="flex lg:hidden items-center gap-3 text-slate-900 mb-6 min-w-0">
            <span
              className={`w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden shrink-0 ${
                hasLogo ? 'bg-white border border-slate-200' : 'bg-[#0F172A]'
              }`}
            >
              {hasLogo ? (
                <img
                  src={branding.schoolLogoUrl}
                  alt={`Logo ${schoolName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <BookOpen className="w-5 h-5 text-white" />
              )}
            </span>
            <div className="min-w-0">
              <div className="font-display text-base font-semibold tracking-tight truncate">
                {schoolName}
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                TA {branding.academicYear} · Semester {branding.semester}
              </div>
            </div>
          </div>

          <div className="mb-6">
            <div className="hidden lg:flex items-center gap-3 mb-4 min-w-0">
              <span
                className={`w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden shrink-0 ${
                  hasLogo ? 'bg-slate-50 border border-slate-200' : 'bg-[#0F172A]'
                }`}
              >
                {hasLogo ? (
                  <img
                    src={branding.schoolLogoUrl}
                    alt={`Logo ${schoolName}`}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoError(true)}
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <BookOpen className="w-5 h-5 text-white" />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate">{schoolName}</div>
                <div className="text-[11px] text-slate-500">BukuNilai Akademik</div>
              </div>
            </div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
              Masuk ke {schoolName}
            </h2>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              {nipEnabled && googleEnabled
                ? `Gunakan ${idLabel} beserta kata sandi Anda, atau masuk melalui akun Google.`
                : nipEnabled
                  ? `Masukkan ${idLabel} beserta kata sandi Anda untuk mengakses ${schoolName}.`
                  : `Pilih portal sesuai peran Anda dan masuk menggunakan akun Google terverifikasi.`}
            </p>
          </div>

          {/* Portal selector tabs */}
          <div
            role="tablist"
            aria-label="Pilih peran login"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedPortal === 'admin'}
              onClick={() => onSelectPortal('admin')}
              className={`flex items-center justify-center gap-2 py-2 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                selectedPortal === 'admin'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Admin
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedPortal === 'teacher'}
              onClick={() => onSelectPortal('teacher')}
              className={`flex items-center justify-center gap-2 py-2 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                selectedPortal === 'teacher'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              Guru
            </button>
          </div>

          {nipEnabled && (
            <>
              {/* Login / Aktivasi switch */}
              {allowSelfRegister && (
                <div className="flex items-center justify-between border-b border-slate-200 mb-4">
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('login')}
                    className={`pb-2.5 px-1 text-xs font-semibold border-b-2 transition-colors ${
                      effectiveAuthMode === 'login'
                        ? 'border-[#1D4ED8] text-[#1D4ED8]'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Masuk {idLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('register')}
                    className={`pb-2.5 px-1 text-xs font-semibold border-b-2 transition-colors ${
                      effectiveAuthMode === 'register'
                        ? 'border-[#1D4ED8] text-[#1D4ED8]'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Aktivasi Akun Baru
                  </button>
                </div>
              )}

              {displayedError && (
                <div
                  role="alert"
                  className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed"
                >
                  {displayedError}
                </div>
              )}

              <form onSubmit={handleNipSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="login-nip"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    {idLabel}
                  </label>
                  <div className="relative">
                    <IdCard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-nip"
                      type="text"
                      autoComplete="username"
                      required
                      maxLength={35}
                      value={nip}
                      onChange={(e) => setNip(e.target.value)}
                      placeholder="Contoh: 198501012010011001"
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={
                        effectiveAuthMode === 'login' ? 'current-password' : 'new-password'
                      }
                      required
                      minLength={6}
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        effectiveAuthMode === 'login'
                          ? 'Masukkan kata sandi'
                          : 'Buat kata sandi (min. 6 karakter)'
                      }
                      className="w-full pl-9 pr-10 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="p-1.5 text-slate-400 hover:text-slate-600 absolute right-1.5 top-1/2 -translate-y-1/2 rounded"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {effectiveAuthMode === 'register' && (
                  <div>
                    <label
                      htmlFor="login-password-confirm"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Ulangi Kata Sandi
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password-confirm"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        maxLength={128}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ketik ulang kata sandi"
                        className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
                >
                  {effectiveAuthMode === 'register' ? (
                    <UserPlus className="w-4 h-4" />
                  ) : (
                    <IdCard className="w-4 h-4" />
                  )}
                  <span>
                    {loading
                      ? 'Memproses...'
                      : effectiveAuthMode === 'register'
                        ? `Aktifkan Akun ${idLabel}`
                        : selectedPortal === 'admin'
                          ? `Masuk Admin dengan ${idLabel}`
                          : `Masuk Guru dengan ${idLabel}`}
                  </span>
                  {!loading && <ArrowRight className="w-4 h-4 opacity-80" />}
                </button>
              </form>

              <p className="mt-3 text-[11px] text-slate-500 leading-relaxed">
                {loginHelperNote
                  ? loginHelperNote
                  : effectiveAuthMode === 'register'
                    ? `Setelah aktivasi ${idLabel}, Anda akan diminta melengkapi pengajuan akses untuk disetujui Administrator.`
                    : allowSelfRegister
                      ? `Belum pernah membuat kata sandi untuk ${idLabel} Anda? Pilih tab Aktivasi Akun Baru di atas.`
                      : `Hubungi Administrator sekolah jika belum memiliki kata sandi ${idLabel}.`}
              </p>
            </>
          )}

          {!nipEnabled && (
            <>
              {displayedError && (
                <div
                  role="alert"
                  className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed"
                >
                  {displayedError}
                </div>
              )}
              {loginHelperNote && (
                <p className="mb-4 text-xs text-slate-600 leading-relaxed">{loginHelperNote}</p>
              )}
            </>
          )}

          {nipEnabled && googleEnabled && (
            <div className="my-5 flex items-center gap-3">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-[11px] font-medium text-slate-400">atau</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>
          )}

          {googleEnabled && (
            <button
              type="button"
              onClick={onGoogleLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 py-2.5 px-5 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#FFFFFF"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                />
              </svg>
              <span>
                {loading
                  ? 'Menghubungkan...'
                  : selectedPortal === 'admin'
                    ? 'Masuk Admin dengan Google'
                    : 'Masuk Guru dengan Google'}
              </span>
            </button>
          )}

          <footer className="mt-7 pt-5 border-t border-slate-100 space-y-1.5 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-400">
              <span>{schoolName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Tahun Ajaran {branding.academicYear}</span>
              <span aria-hidden="true">·</span>
              <span>Semester {branding.semester}</span>
            </div>
            {branding.footerText && (
              <p className="text-[11px] text-slate-500 leading-relaxed">{branding.footerText}</p>
            )}
          </footer>
        </div>
      </div>
    </div>
  );
};
