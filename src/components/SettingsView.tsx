import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  Eye,
  EyeOff,
  IdCard,
  KeyRound,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  GradingSettings,
  LoginIdentifierLabel,
  MAX_FOOTER_LENGTH,
  MAX_LOGIN_NOTE_LENGTH,
  MAX_LOGO_LENGTH,
  Semester,
  VALID_ACADEMIC_YEAR_REGEX,
  isSafeLogoUrl,
} from '../types/academic';

interface SettingsViewProps {
  settings: GradingSettings;
  onSaveSettings: (next: Omit<GradingSettings, 'updatedBy' | 'updatedAt'>) => Promise<void>;
  isNipAccount: boolean;
  currentAccountLabel: string;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const IDENTIFIER_OPTIONS: LoginIdentifierLabel[] = ['NIP / NIY', 'NIP', 'NIY'];
const FIREBASE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('File gambar tidak dapat dibaca.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

async function compressLogoFile(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const attemptEncode = (maxDim: number, mime: string, quality?: number): string => {
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser tidak mendukung pemrosesan gambar.');
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);
    return quality !== undefined ? canvas.toDataURL(mime, quality) : canvas.toDataURL(mime);
  };

  if (file.type === 'image/png') {
    const png160 = attemptEncode(160, 'image/png');
    if (png160.length <= MAX_LOGO_LENGTH && isSafeLogoUrl(png160)) return png160;
  }

  const webp192 = attemptEncode(192, 'image/webp', 0.86);
  if (webp192.length <= MAX_LOGO_LENGTH && isSafeLogoUrl(webp192)) return webp192;

  const webp144 = attemptEncode(144, 'image/webp', 0.72);
  if (webp144.length <= MAX_LOGO_LENGTH && isSafeLogoUrl(webp144)) return webp144;

  const jpeg144 = attemptEncode(144, 'image/jpeg', 0.72);
  if (jpeg144.length <= MAX_LOGO_LENGTH && isSafeLogoUrl(jpeg144)) return jpeg144;

  throw new Error(
    'Ukuran logo masih terlalu besar setelah dikompresi. Gunakan gambar lebih sederhana.',
  );
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  isNipAccount,
  currentAccountLabel,
  onChangePassword,
}) => {
  const [schoolName, setSchoolName] = useState(settings.schoolName);
  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [semester, setSemester] = useState<Semester>(settings.semester);
  const [schoolLogoUrl, setSchoolLogoUrl] = useState(settings.schoolLogoUrl || '');
  const [footerText, setFooterText] = useState(settings.footerText || '');
  const [loginNipEnabled, setLoginNipEnabled] = useState(settings.loginNipEnabled !== false);
  const [loginAllowSelfRegister, setLoginAllowSelfRegister] = useState(
    settings.loginAllowSelfRegister !== false,
  );
  const [loginGoogleEnabled, setLoginGoogleEnabled] = useState(
    settings.loginGoogleEnabled !== false,
  );
  const [loginIdentifierLabel, setLoginIdentifierLabel] = useState<LoginIdentifierLabel>(
    settings.loginIdentifierLabel || 'NIP / NIY',
  );
  const [loginHelperNote, setLoginHelperNote] = useState(settings.loginHelperNote || '');
  const [kkm, setKkm] = useState(String(settings.kkm));
  const [useWeights, setUseWeights] = useState(settings.useWeights);
  const [weightTugas, setWeightTugas] = useState(String(settings.weightTugas));
  const [weightUH, setWeightUH] = useState(String(settings.weightUH));
  const [weightMid, setWeightMid] = useState(String(settings.weightMid));
  const [weightAsesmen, setWeightAsesmen] = useState(String(settings.weightAsesmen));
  const [saving, setSaving] = useState(false);
  const [processingLogo, setProcessingLogo] = useState(false);
  const [logoPreviewError, setLogoPreviewError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Change password state (for NIP/NIY signed-in Admin)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  useEffect(() => {
    setSchoolName(settings.schoolName);
    setAcademicYear(settings.academicYear);
    setSemester(settings.semester);
    setSchoolLogoUrl(settings.schoolLogoUrl || '');
    setFooterText(settings.footerText || '');
    setLoginNipEnabled(settings.loginNipEnabled !== false);
    setLoginAllowSelfRegister(settings.loginAllowSelfRegister !== false);
    setLoginGoogleEnabled(settings.loginGoogleEnabled !== false);
    setLoginIdentifierLabel(settings.loginIdentifierLabel || 'NIP / NIY');
    setLoginHelperNote(settings.loginHelperNote || '');
    setKkm(String(settings.kkm));
    setUseWeights(settings.useWeights);
    setWeightTugas(String(settings.weightTugas));
    setWeightUH(String(settings.weightUH));
    setWeightMid(String(settings.weightMid));
    setWeightAsesmen(String(settings.weightAsesmen));
  }, [settings]);

  useEffect(() => {
    setLogoPreviewError(false);
  }, [schoolLogoUrl]);

  const totalWeight =
    (Number(weightTugas) || 0) +
    (Number(weightUH) || 0) +
    (Number(weightMid) || 0) +
    (Number(weightAsesmen) || 0);

  const isDataUrlLogo = schoolLogoUrl.startsWith('data:image/');

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError('Format file logo harus PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Ukuran file maksimal 5 MB.');
      return;
    }

    setProcessingLogo(true);
    try {
      const compressed = await compressLogoFile(file);
      setSchoolLogoUrl(compressed);
      setLogoPreviewError(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses logo sekolah.');
    } finally {
      setProcessingLogo(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedSchool = schoolName.trim();
    const trimmedYear = academicYear.trim();
    const trimmedLogo = schoolLogoUrl.trim();
    const trimmedFooter = footerText.trim();
    const trimmedLoginNote = loginHelperNote.trim();
    const kkmNum = Number(kkm);
    const wT = Number(weightTugas);
    const wU = Number(weightUH);
    const wM = Number(weightMid);
    const wA = Number(weightAsesmen);

    if (trimmedSchool.length < 2 || trimmedSchool.length > 100) {
      setError('Nama sekolah wajib diisi (2 hingga 100 karakter).');
      return;
    }
    if (!VALID_ACADEMIC_YEAR_REGEX.test(trimmedYear)) {
      setError('Format tahun ajaran harus YYYY/YYYY, contoh: 2026/2027.');
      return;
    }
    if (!isSafeLogoUrl(trimmedLogo)) {
      setError(
        'Logo sekolah harus berupa file PNG/JPG/WebP yang diunggah atau tautan https:// yang valid.',
      );
      return;
    }
    if (trimmedFooter.length > MAX_FOOTER_LENGTH) {
      setError(`Teks footer maksimal ${MAX_FOOTER_LENGTH} karakter.`);
      return;
    }
    if (!loginNipEnabled && !loginGoogleEnabled) {
      setError('Minimal satu metode login (NIP / NIY atau Google) harus tetap aktif.');
      return;
    }
    if (trimmedLoginNote.length > MAX_LOGIN_NOTE_LENGTH) {
      setError(`Catatan panduan login maksimal ${MAX_LOGIN_NOTE_LENGTH} karakter.`);
      return;
    }
    if (!Number.isFinite(kkmNum) || kkmNum < 0 || kkmNum > 100) {
      setError('Nilai KKM harus berada pada rentang 0 sampai 100.');
      return;
    }
    if (useWeights && Math.abs(wT + wU + wM + wA - 100) > 0.01) {
      setError(`Total bobot komponen harus tepat 100% (saat ini ${wT + wU + wM + wA}%).`);
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings({
        schoolName: trimmedSchool,
        academicYear: trimmedYear,
        semester,
        schoolLogoUrl: trimmedLogo,
        footerText: trimmedFooter,
        loginNipEnabled,
        loginAllowSelfRegister: loginNipEnabled ? loginAllowSelfRegister : false,
        loginGoogleEnabled,
        loginIdentifierLabel,
        loginHelperNote: trimmedLoginNote,
        kkm: kkmNum,
        useWeights,
        weightTugas: wT,
        weightUH: wU,
        weightMid: wM,
        weightAsesmen: wA,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (currentPassword.length < 1) {
      setPwError('Masukkan kata sandi saat ini terlebih dahulu.');
      return;
    }
    if (newPassword.length < 6) {
      setPwError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    if (newPassword === currentPassword) {
      setPwError('Kata sandi baru harus berbeda dari kata sandi saat ini.');
      return;
    }

    setPwSaving(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPwSuccess('Kata sandi berhasil diperbarui.');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
          Pengaturan Sekolah &amp; Login
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Atur identitas sekolah, logo, footer, metode login {loginIdentifierLabel} &amp; kata
          sandi, standar KKM, serta rumus perhitungan rata-rata.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Identitas &amp; Periode Akademik
          </h2>

          <div>
            <label htmlFor="cfg-school" className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Sekolah
            </label>
            <input
              id="cfg-school"
              type="text"
              required
              maxLength={100}
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cfg-year" className="block text-xs font-medium text-slate-700 mb-1.5">
                Tahun Ajaran
              </label>
              <input
                id="cfg-year"
                type="text"
                required
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2026/2027"
                className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label htmlFor="cfg-sem" className="block text-xs font-medium text-slate-700 mb-1.5">
                Semester Aktif
              </label>
              <select
                id="cfg-sem"
                value={semester}
                onChange={(e) => setSemester(e.target.value as Semester)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>

            <div>
              <label htmlFor="cfg-kkm" className="block text-xs font-medium text-slate-700 mb-1.5">
                Batas KKM (0–100)
              </label>
              <input
                id="cfg-kkm"
                type="number"
                min={0}
                max={100}
                step="0.5"
                required
                value={kkm}
                onChange={(e) => setKkm(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>
        </div>

        {/* Pengaturan Login NIP / NIY & Kata Sandi */}
        <div className="pt-6 border-t border-slate-200 space-y-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 flex items-center gap-2">
              <IdCard className="w-4 h-4 text-[#1D4ED8]" />
              Pengaturan Login NIP / NIY &amp; Kata Sandi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Atur metode masuk, label identitas pegawai, akses aktivasi akun mandiri, dan catatan
              panduan yang tampil di halaman login.
            </p>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50/70 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={loginNipEnabled}
                onChange={(e) => setLoginNipEnabled(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900">
                  Aktifkan Login {loginIdentifierLabel} &amp; Kata Sandi
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  Menampilkan formulir masuk dengan nomor identitas pegawai dan kata sandi pada
                  halaman login.
                </div>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 transition-colors ${
                loginNipEnabled
                  ? 'hover:bg-slate-50/70 cursor-pointer'
                  : 'opacity-50 cursor-not-allowed bg-slate-50'
              }`}
            >
              <input
                type="checkbox"
                disabled={!loginNipEnabled}
                checked={loginNipEnabled && loginAllowSelfRegister}
                onChange={(e) => setLoginAllowSelfRegister(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900">
                  Izinkan Aktivasi Akun Baru Mandiri
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  Menampilkan tab &ldquo;Aktivasi Akun Baru&rdquo; agar guru/staf baru dapat
                  membuat kata sandi sendiri sebelum disetujui Admin. Matikan jika semua akun sudah
                  aktif.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50/70 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={loginGoogleEnabled}
                onChange={(e) => setLoginGoogleEnabled(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900">
                  Aktifkan Tombol Masuk dengan Google
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  Disarankan tetap aktif sebagai jalur login cadangan Administrator utama dan akun
                  undangan berbasis email.
                </div>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label
                htmlFor="cfg-id-label"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Label Identitas di Halaman Login
              </label>
              <select
                id="cfg-id-label"
                value={loginIdentifierLabel}
                onChange={(e) => setLoginIdentifierLabel(e.target.value as LoginIdentifierLabel)}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              >
                {IDENTIFIER_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="cfg-login-note" className="block text-xs font-medium text-slate-700">
                Catatan Panduan Login (Opsional)
              </label>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {loginHelperNote.length}/{MAX_LOGIN_NOTE_LENGTH}
              </span>
            </div>
            <textarea
              id="cfg-login-note"
              rows={2}
              maxLength={MAX_LOGIN_NOTE_LENGTH}
              value={loginHelperNote}
              onChange={(e) => setLoginHelperNote(e.target.value)}
              placeholder={`Contoh: Hubungi operator sekolah apabila lupa kata sandi ${loginIdentifierLabel} atau menunggu persetujuan akun.`}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] resize-none"
            />
          </div>
        </div>

        <div className="pt-6 border-t border-slate-200 space-y-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Logo Sekolah &amp; Footer Halaman Login
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Nama sekolah, periode aktif, logo, dan teks footer otomatis tampil pada menu login.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
              {schoolLogoUrl && !logoPreviewError ? (
                <img
                  src={schoolLogoUrl}
                  alt={`Pratinjau logo ${schoolName || 'sekolah'}`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoPreviewError(true)}
                  className="w-full h-full object-contain p-1.5"
                />
              ) : (
                <BookOpen className="w-7 h-7 text-slate-300" />
              )}
            </div>

            <div className="flex-1 space-y-3 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={processingLogo}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {processingLogo ? 'Memproses...' : 'Unggah Logo'}
                </button>

                {schoolLogoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setSchoolLogoUrl('');
                      setLogoPreviewError(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Logo
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="cfg-logo-url"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Atau masukkan URL logo (opsional)
                </label>
                <input
                  id="cfg-logo-url"
                  type="url"
                  value={isDataUrlLogo ? '' : schoolLogoUrl}
                  onChange={(e) => setSchoolLogoUrl(e.target.value)}
                  placeholder={
                    isDataUrlLogo
                      ? 'Logo diunggah dari perangkat (hapus untuk mengganti dengan URL)'
                      : 'https://contoh.sch.id/logo.png'
                  }
                  disabled={isDataUrlLogo}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50 disabled:text-slate-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Format PNG, JPG, atau WebP. Gambar yang diunggah otomatis diperkecil agar ringan
                  dimuat di halaman login.
                </p>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="cfg-footer" className="block text-xs font-medium text-slate-700">
                Teks Footer
              </label>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {footerText.length}/{MAX_FOOTER_LENGTH}
              </span>
            </div>
            <textarea
              id="cfg-footer"
              rows={2}
              maxLength={MAX_FOOTER_LENGTH}
              value={footerText}
              onChange={(e) => setFooterText(e.target.value)}
              placeholder="Contoh: © 2026 SMA Negeri 1 Nusantara · Sistem Informasi Akademik"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] resize-none"
            />
          </div>

          {/* Live mini preview of login branding & auth settings */}
          <div className="rounded-lg border border-slate-200 bg-[#F8F9FA] p-4 space-y-3">
            <div className="text-[11px] font-medium text-slate-500">
              Pratinjau Tampilan Login
            </div>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                {schoolLogoUrl && !logoPreviewError ? (
                  <img
                    src={schoolLogoUrl}
                    alt={`Logo ${schoolName || 'sekolah'}`}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoPreviewError(true)}
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <BookOpen className="w-4 h-4 text-[#0F172A]" />
                )}
              </div>
              <div className="min-w-0">
                <div className="font-display text-sm font-semibold text-slate-900 truncate">
                  {schoolName.trim() || 'Nama Sekolah'}
                </div>
                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                  TA {academicYear.trim() || '2026/2027'} · Semester {semester}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 pt-2 border-t border-slate-200">
              <span>
                {loginIdentifierLabel} &amp; Sandi:{' '}
                <strong className={loginNipEnabled ? 'text-emerald-700' : 'text-slate-400'}>
                  {loginNipEnabled ? 'Aktif' : 'Nonaktif'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Aktivasi Mandiri:{' '}
                <strong
                  className={
                    loginNipEnabled && loginAllowSelfRegister ? 'text-emerald-700' : 'text-slate-400'
                  }
                >
                  {loginNipEnabled && loginAllowSelfRegister ? 'Aktif' : 'Nonaktif'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Google:{' '}
                <strong className={loginGoogleEnabled ? 'text-emerald-700' : 'text-slate-400'}>
                  {loginGoogleEnabled ? 'Aktif' : 'Nonaktif'}
                </strong>
              </span>
            </div>
            {loginHelperNote.trim() && (
              <div className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded-md px-3 py-2">
                {loginHelperNote.trim()}
              </div>
            )}
            <div className="pt-2.5 border-t border-slate-200 text-[11px] text-slate-500">
              {footerText.trim() || 'Teks footer belum diisi.'}
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Metode Perhitungan Rata-rata
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih rata-rata sederhana atau pembobotan persentase per komponen.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setUseWeights(false)}
              className={`py-2 px-4 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                !useWeights
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rata-rata Sederhana (÷ 4)
            </button>
            <button
              type="button"
              onClick={() => setUseWeights(true)}
              className={`py-2 px-4 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                useWeights
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bobot Kustom (%)
            </button>
          </div>

          {useWeights && (
            <div className="space-y-3 pt-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="w-tugas" className="block text-xs font-medium text-slate-700 mb-1">
                    Tugas (%)
                  </label>
                  <input
                    id="w-tugas"
                    type="number"
                    min={0}
                    max={100}
                    value={weightTugas}
                    onChange={(e) => setWeightTugas(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-right border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label htmlFor="w-uh" className="block text-xs font-medium text-slate-700 mb-1">
                    UH (%)
                  </label>
                  <input
                    id="w-uh"
                    type="number"
                    min={0}
                    max={100}
                    value={weightUH}
                    onChange={(e) => setWeightUH(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-right border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label htmlFor="w-mid" className="block text-xs font-medium text-slate-700 mb-1">
                    Mid (%)
                  </label>
                  <input
                    id="w-mid"
                    type="number"
                    min={0}
                    max={100}
                    value={weightMid}
                    onChange={(e) => setWeightMid(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-right border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="w-asesmen"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Asesmen (%)
                  </label>
                  <input
                    id="w-asesmen"
                    type="number"
                    min={0}
                    max={100}
                    value={weightAsesmen}
                    onChange={(e) => setWeightAsesmen(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-right border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>
              <p
                className={`text-xs font-mono tabular-nums ${
                  Math.abs(totalWeight - 100) <= 0.01 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                Total bobot: {totalWeight}%{' '}
                {Math.abs(totalWeight - 100) <= 0.01 ? '(valid)' : '(harus 100%)'}
              </p>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-200 flex justify-end">
          <button
            type="submit"
            disabled={saving || processingLogo}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>

      {/* Keamanan Kata Sandi Akun Saya */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#1D4ED8]" />
            Keamanan Kata Sandi &amp; Aktivasi Firebase
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Akun aktif saat ini:{' '}
            <span className="font-medium text-slate-800">{currentAccountLabel}</span>
          </p>
        </div>

        {isNipAccount ? (
          <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
            {pwError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {pwError}
              </div>
            )}
            {pwSuccess && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {pwSuccess}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="pw-current"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Kata Sandi Saat Ini
                </label>
                <div className="relative">
                  <input
                    id="pw-current"
                    type={showPasswords ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full pr-9 pl-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords((prev) => !prev)}
                    aria-label={showPasswords ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="p-1 text-slate-400 hover:text-slate-600 absolute right-1.5 top-1/2 -translate-y-1/2"
                  >
                    {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="pw-new" className="block text-xs font-medium text-slate-700 mb-1">
                  Kata Sandi Baru
                </label>
                <input
                  id="pw-new"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 karakter"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label
                  htmlFor="pw-confirm"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Ulangi Sandi Baru
                </label>
                <input
                  id="pw-confirm"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  maxLength={128}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Ketik ulang"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={pwSaving}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {pwSaving ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
              </button>
            </div>
          </form>
        ) : (
          <div className="rounded-lg bg-[#F8F9FA] border border-slate-200 p-4 space-y-2.5 text-xs text-slate-600 leading-relaxed">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              Akun Anda terhubung dengan Google Sign-In terverifikasi.
            </div>
            <p>
              Agar login menggunakan {loginIdentifierLabel} &amp; kata sandi berjalan untuk seluruh
              guru dan admin, pastikan penyedia <strong>Email/Password</strong> sudah diaktifkan
              pada Firebase Console (Authentication &rarr; Sign-in method &rarr; Email/Password
              &rarr; Enable &rarr; Save).
            </p>
            <a
              href={FIREBASE_AUTH_PROVIDERS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] hover:underline"
            >
              Buka Firebase Authentication Console
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </section>
    </div>
  );
};
