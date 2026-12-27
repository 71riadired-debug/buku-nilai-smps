import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import { ArrowRight, Database, Plus } from 'lucide-react';
import {
  GradeRecord,
  GradingSettings,
  StudentRecord,
  formatAverage,
  formatScore,
  getPredikat,
} from '../types/academic';

interface DashboardViewProps {
  students: StudentRecord[];
  grades: GradeRecord[];
  settings: GradingSettings;
  pendingRequestsCount: number;
  isAdmin: boolean;
  loading: boolean;
  seeding: boolean;
  onSeedSampleData: () => Promise<void>;
  onNavigate: (tab: 'grades' | 'students' | 'teachers' | 'settings') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  students,
  grades,
  settings,
  pendingRequestsCount,
  isAdmin,
  loading,
  seeding,
  onSeedSampleData,
  onNavigate,
}) => {
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => set.add(s.className));
    grades.forEach((g) => set.add(g.className));
    return Array.from(set).sort();
  }, [students, grades]);

  const subjectOptions = useMemo(() => {
    const set = new Set<string>();
    grades.forEach((g) => set.add(g.subject));
    return Array.from(set).sort();
  }, [grades]);

  const filteredGrades = useMemo(() => {
    return grades.filter((g) => {
      const matchClass = selectedClass === 'ALL' || g.className === selectedClass;
      const matchSubject = selectedSubject === 'ALL' || g.subject === selectedSubject;
      return matchClass && matchSubject;
    });
  }, [grades, selectedClass, selectedSubject]);

  const filteredStudentCount = useMemo(() => {
    if (selectedClass === 'ALL') return students.length;
    return students.filter((s) => s.className === selectedClass).length;
  }, [students, selectedClass]);

  const stats = useMemo(() => {
    const count = filteredGrades.length;
    if (count === 0) {
      return {
        avgTotal: 0,
        avgTugas: 0,
        avgUH: 0,
        avgMid: 0,
        avgAsesmen: 0,
        avgJumlah: 0,
        highest: 0,
        lowest: 0,
        passedCount: 0,
        passRate: 0,
      };
    }

    let sumRata = 0;
    let sumTugas = 0;
    let sumUH = 0;
    let sumMid = 0;
    let sumAsesmen = 0;
    let sumJumlah = 0;
    let highest = -Infinity;
    let lowest = Infinity;
    let passedCount = 0;

    filteredGrades.forEach((g) => {
      sumRata += g.rataRata;
      sumTugas += g.tugas;
      sumUH += g.ulanganHarian;
      sumMid += g.mid;
      sumAsesmen += g.asesmen;
      sumJumlah += g.jumlah;
      if (g.rataRata > highest) highest = g.rataRata;
      if (g.rataRata < lowest) lowest = g.rataRata;
      if (g.rataRata >= settings.kkm) passedCount += 1;
    });

    return {
      avgTotal: sumRata / count,
      avgTugas: sumTugas / count,
      avgUH: sumUH / count,
      avgMid: sumMid / count,
      avgAsesmen: sumAsesmen / count,
      avgJumlah: sumJumlah / count,
      highest,
      lowest,
      passedCount,
      passRate: (passedCount / count) * 100,
    };
  }, [filteredGrades, settings.kkm]);

  const componentChartData = useMemo(
    () => [
      { name: 'Tugas', nilai: Number(stats.avgTugas.toFixed(2)) },
      { name: 'Ulangan Harian', nilai: Number(stats.avgUH.toFixed(2)) },
      { name: 'Mid', nilai: Number(stats.avgMid.toFixed(2)) },
      { name: 'Asesmen', nilai: Number(stats.avgAsesmen.toFixed(2)) },
    ],
    [stats],
  );

  const distributionData = useMemo(() => {
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    filteredGrades.forEach((g) => {
      const code = getPredikat(g.rataRata, settings.kkm).code as 'A' | 'B' | 'C' | 'D';
      counts[code] += 1;
    });
    return [
      { predikat: 'A (≥90)', jumlah: counts.A, color: '#1D4ED8' },
      { predikat: 'B (80-89)', jumlah: counts.B, color: '#0F172A' },
      { predikat: `C (${settings.kkm}-79)`, jumlah: counts.C, color: '#D97706' },
      { predikat: `D (<${settings.kkm})`, jumlah: counts.D, color: '#DC2626' },
    ];
  }, [filteredGrades, settings.kkm]);

  const rankedGrades = useMemo(() => {
    return [...filteredGrades].sort((a, b) => b.rataRata - a.rataRata).slice(0, 8);
  }, [filteredGrades]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="lg:col-span-5 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Contextual intro & filters */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Ringkasan Nilai Siswa
          </h1>
          <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{settings.schoolName}</span>
            <span aria-hidden="true">·</span>
            <span>Semester {settings.semester}</span>
            <span aria-hidden="true">·</span>
            <span>TA {settings.academicYear}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">KKM {settings.kkm}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter kelas"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="ALL">Semua Kelas</option>
            {classOptions.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter mata pelajaran"
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="ALL">Semua Mata Pelajaran</option>
            {subjectOptions.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Pending teacher request notice for admin */}
      {isAdmin && pendingRequestsCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-amber-900">
            Terdapat{' '}
            <span className="font-mono font-semibold tabular-nums">{pendingRequestsCount}</span>{' '}
            pengajuan akses guru yang menunggu persetujuan Anda.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('teachers')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 hover:underline whitespace-nowrap shrink-0"
          >
            Tinjau Sekarang
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Strip (Single-level border panels, clean tabular figures) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Siswa Terdaftar</p>
          <p className="font-mono text-3xl font-semibold tabular-nums text-slate-900 mt-2">
            {filteredStudentCount}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {filteredGrades.length} entri nilai tercatat
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Rata-rata Kelas</p>
          <p className="font-mono text-3xl font-semibold tabular-nums text-[#1D4ED8] mt-2">
            {filteredGrades.length > 0 ? formatAverage(stats.avgTotal) : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {filteredGrades.length > 0
              ? `Rata-rata jumlah ${formatAverage(stats.avgJumlah)}`
              : 'Belum ada nilai'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Nilai Tertinggi / Terendah</p>
          <p className="font-mono text-3xl font-semibold tabular-nums text-slate-900 mt-2">
            {filteredGrades.length > 0 ? formatAverage(stats.highest) : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {filteredGrades.length > 0 ? `Terendah ${formatAverage(stats.lowest)}` : 'Rentang 0 - 100'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Tingkat Ketuntasan</p>
          <p className="font-mono text-3xl font-semibold tabular-nums text-slate-900 mt-2">
            {filteredGrades.length > 0 ? `${stats.passRate.toFixed(0)}%` : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {filteredGrades.length > 0
              ? `${stats.passedCount} dari ${filteredGrades.length} tuntas KKM`
              : `Batas KKM ${settings.kkm}`}
          </p>
        </div>
      </div>

      {/* Empty state */}
      {students.length === 0 && grades.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900 mb-2">
            Buku Nilai Masih Kosong
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed mb-6">
            Tambahkan data siswa terlebih dahulu untuk mulai menginput nilai Tugas, Ulangan Harian,
            Mid, dan Asesmen, atau muat 5 data contoh untuk mencoba struktur nilai.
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
              onClick={() => onNavigate('students')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Siswa Manual
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-baseline justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Rata-rata per Komponen Penilaian
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Perbandingan capaian Tugas, Ulangan Harian, Mid, dan Asesmen terhadap KKM
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                  KKM {settings.kkm}
                </span>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={componentChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 12, fill: '#475569' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                        boxShadow: 'none',
                      }}
                      formatter={(value) => [formatAverage(Number(value)), 'Rata-rata']}
                    />
                    <ReferenceLine
                      y={settings.kkm}
                      stroke="#DC2626"
                      strokeDasharray="4 4"
                      label={{
                        value: `KKM ${settings.kkm}`,
                        position: 'insideTopRight',
                        fill: '#DC2626',
                        fontSize: 11,
                      }}
                    />
                    <Bar dataKey="nilai" fill="#1D4ED8" radius={[6, 6, 0, 0]} maxBarSize={56} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
              <div className="mb-6">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Distribusi Predikat Nilai
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sebaran siswa berdasarkan capaian rata-rata akhir
                </p>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={distributionData} margin={{ top: 8, right: 12, left: -18, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="predikat"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                        boxShadow: 'none',
                      }}
                      formatter={(value) => [`${value} siswa`, 'Jumlah']}
                    />
                    <Bar dataKey="jumlah" radius={[6, 6, 0, 0]} maxBarSize={48}>
                      {distributionData.map((entry) => (
                        <Cell key={entry.predikat} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Ranked ledger preview */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Peringkat &amp; Rekap Nilai Terbaru
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Urutan berdasarkan rata-rata tertinggi ({settings.useWeights ? 'Mode Bobot Kustom' : 'Rata-rata Sederhana'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('grades')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0"
              >
                Buka Struktur Nilai
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {rankedGrades.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada entri nilai untuk filter kelas/mata pelajaran yang dipilih.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4 w-12 text-center">#</th>
                      <th className="py-3 px-4">NIS</th>
                      <th className="py-3 px-4">Nama Siswa</th>
                      <th className="py-3 px-4">Kelas</th>
                      <th className="py-3 px-4">Mapel</th>
                      <th className="py-3 px-3 text-right">Tugas</th>
                      <th className="py-3 px-3 text-right">UH</th>
                      <th className="py-3 px-3 text-right">Mid</th>
                      <th className="py-3 px-3 text-right">Asesmen</th>
                      <th className="py-3 px-3 text-right">Jumlah</th>
                      <th className="py-3 px-4 text-right">Rata-rata</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {rankedGrades.map((g, idx) => {
                      const passed = g.rataRata >= settings.kkm;
                      return (
                        <tr key={g.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-4 text-center font-mono text-xs tabular-nums text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                            {g.studentNis}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                            {g.studentName}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {g.className}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {g.subject}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-700">
                            {formatScore(g.tugas)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-700">
                            {formatScore(g.ulanganHarian)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-700">
                            {formatScore(g.mid)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-700">
                            {formatScore(g.asesmen)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs font-medium tabular-nums text-slate-900">
                            {formatScore(g.jumlah)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#1D4ED8]">
                            {formatAverage(g.rataRata)}
                          </td>
                          <td
                            className={`py-2.5 px-4 text-xs font-medium whitespace-nowrap ${
                              passed ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {passed ? 'Tuntas' : 'Remedial'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
