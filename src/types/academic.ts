export type UserRole = 'admin' | 'teacher' | 'pending' | 'unverified';

export type Semester = 'Ganjil' | 'Genap';

export type Gender = 'L' | 'P';

export interface TeacherProfile {
  id: string;
  userId: string;
  fullName: string;
  nip: string;
  subject: string;
  className: string;
  status: 'active' | 'inactive';
  approvedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherRequestRecord {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  nip: string;
  subject: string;
  className: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminProfile {
  id: string;
  userId: string;
  fullName: string;
  nip: string;
  status: 'active' | 'inactive';
  grantedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminInviteRecord {
  id: string;
  email: string;
  fullName: string;
  nip: string;
  status: 'pending' | 'claimed' | 'inactive';
  claimedUid: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherInviteRecord {
  id: string;
  email: string;
  fullName: string;
  nip: string;
  subject: string;
  className: string;
  status: 'pending' | 'claimed' | 'inactive';
  claimedUid: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function toEmailKey(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/@/g, '_at_')
    .replace(/\./g, '_dot_')
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 120);
}

export const VALID_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface StudentRecord {
  id: string;
  nis: string;
  name: string;
  className: string;
  gender: Gender;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClassRecord {
  id: string;
  name: string;
  homeroom: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubjectRecord {
  id: string;
  name: string;
  code: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherJournalRecord {
  id: string;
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
  createdBy: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AttendanceStatus = 'H' | 'I' | 'S' | 'A';

export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentNis: string;
  className: string;
  date: string;
  semester: Semester;
  academicYear: string;
  status: AttendanceStatus;
  note: string;
  createdBy: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  { code: AttendanceStatus; label: string; shortLabel: string }
> = {
  H: { code: 'H', label: 'Hadir', shortLabel: 'H' },
  I: { code: 'I', label: 'Izin', shortLabel: 'I' },
  S: { code: 'S', label: 'Sakit', shortLabel: 'S' },
  A: { code: 'A', label: 'Alpa', shortLabel: 'A' },
};

export const VALID_DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatIndoDate(isoDate: string): string {
  if (!VALID_DATE_REGEX.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function exportJournalsCsv(journals: TeacherJournalRecord[], filename: string): void {
  const headers = [
    'Tanggal',
    'Kelas',
    'Mapel',
    'Topik Pembelajaran',
    'Aktivitas Pembelajaran',
    'Refleksi',
    'Tindak Lanjut',
    'Guru Pengajar',
    'Semester',
    'Tahun Ajaran',
  ];

  const escapeCsv = (value: string | number) => {
    const str = String(value);
    const safeStr = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    if (safeStr.includes(',') || safeStr.includes('"') || safeStr.includes('\n')) {
      return `"${safeStr.replace(/"/g, '""')}"`;
    }
    return safeStr;
  };

  const rows = journals.map((j) =>
    [
      j.date,
      j.className,
      j.subject,
      j.topic,
      j.activities,
      j.reflection,
      j.followUp,
      j.teacherName,
      j.semester,
      j.academicYear,
    ]
      .map(escapeCsv)
      .join(','),
  );

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface GradeRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentNis: string;
  className: string;
  subject: string;
  semester: Semester;
  academicYear: string;
  tugas: number;
  ulanganHarian: number;
  mid: number;
  asesmen: number;
  jumlah: number;
  rataRata: number;
  createdBy: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const MAX_LOGO_LENGTH = 80000;
export const MAX_FOOTER_LENGTH = 200;
export const MAX_LOGIN_NOTE_LENGTH = 200;

export type LoginIdentifierLabel = 'NIP / NIY' | 'NIP' | 'NIY';

export interface PublicBranding {
  schoolName: string;
  academicYear: string;
  semester: Semester;
  schoolLogoUrl: string;
  footerText: string;
  loginNipEnabled?: boolean;
  loginAllowSelfRegister?: boolean;
  loginGoogleEnabled?: boolean;
  loginIdentifierLabel?: LoginIdentifierLabel;
  loginHelperNote?: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface GradingSettings {
  schoolName: string;
  academicYear: string;
  semester: Semester;
  schoolLogoUrl: string;
  footerText: string;
  loginNipEnabled: boolean;
  loginAllowSelfRegister: boolean;
  loginGoogleEnabled: boolean;
  loginIdentifierLabel: LoginIdentifierLabel;
  loginHelperNote: string;
  kkm: number;
  useWeights: boolean;
  weightTugas: number;
  weightUH: number;
  weightMid: number;
  weightAsesmen: number;
  updatedBy: string;
  updatedAt?: unknown;
}

export const DEFAULT_BRANDING: PublicBranding = {
  schoolName: 'SMA Negeri 1 Nusantara',
  academicYear: '2026/2027',
  semester: 'Ganjil',
  schoolLogoUrl: '',
  footerText: '© 2026 SMA Negeri 1 Nusantara · Sistem Informasi Akademik Terpadu',
  loginNipEnabled: true,
  loginAllowSelfRegister: true,
  loginGoogleEnabled: true,
  loginIdentifierLabel: 'NIP / NIY',
  loginHelperNote: '',
};

export const DEFAULT_SETTINGS: GradingSettings = {
  schoolName: DEFAULT_BRANDING.schoolName,
  academicYear: DEFAULT_BRANDING.academicYear,
  semester: DEFAULT_BRANDING.semester,
  schoolLogoUrl: DEFAULT_BRANDING.schoolLogoUrl,
  footerText: DEFAULT_BRANDING.footerText,
  loginNipEnabled: true,
  loginAllowSelfRegister: true,
  loginGoogleEnabled: true,
  loginIdentifierLabel: 'NIP / NIY',
  loginHelperNote: '',
  kkm: 75,
  useWeights: false,
  weightTugas: 20,
  weightUH: 25,
  weightMid: 25,
  weightAsesmen: 30,
  updatedBy: 'system',
};

export function isSafeLogoUrl(url: string): boolean {
  if (url.length > MAX_LOGO_LENGTH) return false;
  if (url === '') return true;
  return (
    /^https?:\/\/[^\s]+$/.test(url) ||
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url)
  );
}

export const SUBJECT_OPTIONS = [
  'Matematika',
  'Bahasa Indonesia',
  'Bahasa Inggris',
  'Ilmu Pengetahuan Alam',
  'Ilmu Pengetahuan Sosial',
  'Pendidikan Pancasila',
  'Pendidikan Agama',
  'Informatika',
  'Fisika',
  'Kimia',
  'Biologi',
  'Ekonomi',
  'Sejarah',
  'Seni Budaya',
];

export function getManagedSubjectNames(
  subjects: SubjectRecord[],
  extraNames: string[] = [],
): string[] {
  const base = subjects.length > 0 ? subjects.map((s) => s.name) : [...SUBJECT_OPTIONS];
  const set = new Set<string>(base.filter((n) => n && n.trim().length > 0));
  extraNames.forEach((name) => {
    const trimmed = name?.trim();
    if (trimmed) set.add(trimmed);
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
}

export const CLASS_OPTIONS = ['X-A', 'X-B', 'X-C', 'XI-A', 'XI-B', 'XII-A', 'XII-B'];

/**
 * Returns the canonical list of class names across the app.
 * Once the school creates/edits classes in Firestore (`classes.length > 0`),
 * that managed collection replaces the built-in default `CLASS_OPTIONS`
 * so renamed or customized classes stay clean without zombie duplicates.
 */
export function getManagedClassNames(
  classes: ClassRecord[],
  extraNames: string[] = [],
): string[] {
  const base = classes.length > 0 ? classes.map((c) => c.name) : [...CLASS_OPTIONS];
  const set = new Set<string>(base.filter((n) => n && n.trim().length > 0));
  extraNames.forEach((name) => {
    const trimmed = name?.trim();
    if (trimmed) set.add(trimmed);
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
}

// Regex & length constraints synchronized verbatim with firebase-blueprint.json & firestore.rules
export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const VALID_NIS_REGEX = /^[a-zA-Z0-9-]+$/;
export const VALID_ACADEMIC_YEAR_REGEX = /^[0-9]{4}\/[0-9]{4}$/;

export function sanitizeIdSegment(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

export function buildGradeDocId(
  studentId: string,
  subject: string,
  semester: Semester,
  academicYear: string,
): string {
  const raw = `${sanitizeIdSegment(studentId)}_${sanitizeIdSegment(subject)}_${semester.toLowerCase()}_${academicYear.replace('/', '-')}`;
  return raw.slice(0, 120);
}

export function buildAttendanceDocId(studentId: string, date: string): string {
  const raw = `att_${sanitizeIdSegment(studentId)}_${date}`;
  return raw.slice(0, 120);
}

export interface AttendanceDailyExportRow {
  nis: string;
  name: string;
  className: string;
  date: string;
  statusLabel: string;
  note: string;
}

export interface AttendanceRecapExportRow {
  nis: string;
  name: string;
  className: string;
  hadir: number;
  izin: number;
  sakit: number;
  alpa: number;
  total: number;
  percentage: number;
}

function csvEscape(value: string | number): string {
  const str = String(value);
  const safeStr = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (safeStr.includes(',') || safeStr.includes('"') || safeStr.includes('\n')) {
    return `"${safeStr.replace(/"/g, '""')}"`;
  }
  return safeStr;
}

export function exportAttendanceDailyCsv(
  rows: AttendanceDailyExportRow[],
  filename: string,
): void {
  const headers = ['No', 'NIS', 'Nama Siswa', 'Kelas', 'Tanggal', 'Status', 'Keterangan'];
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((r, idx) =>
      [idx + 1, r.nis, r.name, r.className, r.date, r.statusLabel, r.note]
        .map(csvEscape)
        .join(','),
    ),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAttendanceRecapCsv(
  rows: AttendanceRecapExportRow[],
  filename: string,
): void {
  const headers = ['No', 'NIS', 'Nama Siswa', 'Kelas', 'Hadir', 'Izin', 'Sakit', 'Alpa', 'Total Hari', 'Persentase (%)'];
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((r, idx) =>
      [
        idx + 1,
        r.nis,
        r.name,
        r.className,
        r.hadir,
        r.izin,
        r.sakit,
        r.alpa,
        r.total,
        r.percentage.toFixed(1),
      ]
        .map(csvEscape)
        .join(','),
    ),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface ClassSummaryExportRow {
  className: string;
  homeroom: string;
  studentCount: number;
  gradedCount: number;
  averageScore: number;
  tuntasCount: number;
  remedialCount: number;
  attendancePct: number;
  attendanceRecords: number;
  journalCount: number;
}

export function exportClassSummaryCsv(
  rows: ClassSummaryExportRow[],
  filename: string,
): void {
  const headers = [
    'No',
    'Kelas',
    'Wali Kelas',
    'Jumlah Siswa',
    'Data Nilai',
    'Rata-rata Nilai',
    'Tuntas',
    'Remedial',
    '% Hadir',
    'Jurnal Guru',
  ];
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((r, idx) =>
      [
        idx + 1,
        r.className,
        r.homeroom || '—',
        r.studentCount,
        r.gradedCount,
        r.gradedCount > 0 ? r.averageScore.toFixed(2) : '—',
        r.tuntasCount,
        r.remedialCount,
        r.attendanceRecords > 0 ? r.attendancePct.toFixed(1) : '—',
        r.journalCount,
      ]
        .map(csvEscape)
        .join(','),
    ),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function clampScore(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(Math.min(100, Math.max(0, val)) * 100) / 100;
}

export function computeJumlah(
  tugas: number,
  ulanganHarian: number,
  mid: number,
  asesmen: number,
): number {
  return Math.round((clampScore(tugas) + clampScore(ulanganHarian) + clampScore(mid) + clampScore(asesmen)) * 100) / 100;
}

export function computeRataRata(
  tugas: number,
  ulanganHarian: number,
  mid: number,
  asesmen: number,
  settings: Pick<
    GradingSettings,
    'useWeights' | 'weightTugas' | 'weightUH' | 'weightMid' | 'weightAsesmen'
  >,
): number {
  const t = clampScore(tugas);
  const u = clampScore(ulanganHarian);
  const m = clampScore(mid);
  const a = clampScore(asesmen);

  if (settings.useWeights) {
    const totalWeight =
      settings.weightTugas + settings.weightUH + settings.weightMid + settings.weightAsesmen;
    if (Math.abs(totalWeight - 100) <= 0.01) {
      const weighted =
        (t * settings.weightTugas +
          u * settings.weightUH +
          m * settings.weightMid +
          a * settings.weightAsesmen) /
        100;
      return Math.round(weighted * 100) / 100;
    }
  }
  return Math.round(((t + u + m + a) / 4) * 100) / 100;
}

export function getPredikat(score: number, kkm: number): { code: string; label: string } {
  if (score >= 90) return { code: 'A', label: 'Sangat Baik' };
  if (score >= 80) return { code: 'B', label: 'Baik' };
  if (score >= kkm) return { code: 'C', label: 'Cukup' };
  return { code: 'D', label: 'Perlu Bimbingan' };
}

export function formatScore(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, '');
}

export function formatAverage(val: number): string {
  return val.toFixed(2);
}

export function exportGradesCsv(grades: GradeRecord[], kkm: number, filename: string): void {
  const headers = [
    'NIS',
    'Nama Siswa',
    'Kelas',
    'Mata Pelajaran',
    'Semester',
    'Tahun Ajaran',
    'Tugas',
    'Ulangan Harian',
    'Mid',
    'Asesmen',
    'Jumlah',
    'Rata-rata',
    'Predikat',
    'Status',
  ];

  const escapeCsv = (value: string | number) => {
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = grades.map((g) => {
    const predikat = getPredikat(g.rataRata, kkm).code;
    const status = g.rataRata >= kkm ? 'Tuntas' : 'Remedial';
    return [
      g.studentNis,
      g.studentName,
      g.className,
      g.subject,
      g.semester,
      g.academicYear,
      formatScore(g.tugas),
      formatScore(g.ulanganHarian),
      formatScore(g.mid),
      formatScore(g.asesmen),
      formatScore(g.jumlah),
      formatAverage(g.rataRata),
      predikat,
      status,
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
