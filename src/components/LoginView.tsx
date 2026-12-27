import React, { useEffect, useState } from 'react';
import { BookOpen, ShieldCheck, GraduationCap, ArrowRight } from 'lucide-react';
import { PublicBranding } from '../types/academic';

interface LoginViewProps {
  branding: PublicBranding;
  selectedPortal: 'admin' | 'teacher';
  onSelectPortal: (portal: 'admin' | 'teacher') => void;
  onGoogleLogin: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

export const LoginView: React.FC<LoginViewProps> = ({
  branding,
  selectedPortal,
  onSelectPortal,
  onGoogleLogin,
  loading,
  error,
}) => {
  const [imgError, setImgError] = useState(false);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [branding.schoolLogoUrl]);

  const hasLogo = Boolean(branding.schoolLogoUrl && !logoError);
  const schoolName = branding.schoolName || 'BukuNilai';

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
                <div className="font-mono text-xl font-medium tabular-nums text-white">Otomatis</div>
                <div className="text-xs text-slate-300 mt-0.5">Jumlah &amp; rata-rata</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right login form panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12 lg:p-16 bg-white">
        <div className="w-full max-w-md">
          <div className="flex lg:hidden items-center gap-3 text-slate-900 mb-8 min-w-0">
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

          <div className="mb-8">
            <div className="hidden lg:flex items-center gap-3 mb-5 min-w-0">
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
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Pilih portal sesuai peran Anda dan lanjutkan menggunakan akun Google terverifikasi.
            </p>
          </div>

          {/* Portal selector tabs (interactive buttons) */}
          <div
            role="tablist"
            aria-label="Pilih peran login"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedPortal === 'admin'}
              onClick={() => onSelectPortal('admin')}
              className={`flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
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
              className={`flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                selectedPortal === 'teacher'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              Guru
            </button>
          </div>

          {/* Portal description */}
          <div className="py-4 border-y border-slate-200 mb-6">
            {selectedPortal === 'admin' ? (
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Portal Administrator</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Kelola akun guru &amp; admin, data seluruh siswa, pengaturan KKM serta bobot
                  penilaian, dan seluruh rekap nilai sekolah.
                </p>
              </div>
            ) : (
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Portal Guru Pengajar</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Input dan perbarui nilai Tugas, Ulangan Harian, Mid, dan Asesmen. Akun guru baru
                  dapat mengajukan akses untuk disetujui Admin.
                </p>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={onGoogleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 py-3 px-5 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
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
            {!loading && <ArrowRight className="w-4 h-4 opacity-70" />}
          </button>

          <p className="mt-6 text-xs text-slate-500 leading-relaxed">
            Seluruh data nilai disimpan aman dan tersinkronisasi melalui database sekolah.
          </p>

          <footer className="mt-8 pt-6 border-t border-slate-100 space-y-2 text-xs text-slate-500">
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
