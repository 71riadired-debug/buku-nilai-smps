import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpenCheck,
  Check,
  Copy,
  FilePenLine,
  HelpCircle,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AttendanceRecord,
  ClassRecord,
  GradeRecord,
  GradingSettings,
  StudentRecord,
  SubjectRecord,
  TeacherJournalRecord,
  formatAverage,
  getManagedClassNames,
  getManagedSubjectNames,
} from '../types/academic';

type AssistantMode = 'chat' | 'rpp' | 'journal' | 'quiz' | 'analysis';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  mode: AssistantMode;
  text: string;
  timestamp: string;
}

interface AssistantViewProps {
  students: StudentRecord[];
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  grades: GradeRecord[];
  journals: TeacherJournalRecord[];
  attendance: AttendanceRecord[];
  settings: GradingSettings;
  teacherName: string;
  defaultClassName?: string;
  defaultSubject?: string;
}

const MODE_CONFIG: {
  id: AssistantMode;
  label: string;
  shortDesc: string;
  placeholder: string;
  suggestions: string[];
  icon: React.ReactNode;
}[] = [
  {
    id: 'chat',
    label: 'Tanya Bebas',
    shortDesc: 'Tanya strategi mengajar, ice breaking, atau solusi kelas.',
    placeholder: 'Contoh: Berikan 3 ide ice breaking singkat untuk awal pelajaran pagi...',
    suggestions: [
      'Berikan 3 ide ice breaking 5 menit untuk mengaktifkan siswa yang mengantuk.',
      'Bagaimana cara menangani siswa yang sering terlambat masuk kelas secara persuasif?',
      'Buatkan contoh kalimat umpan balik positif untuk rapor siswa yang perlu remedial.',
    ],
    icon: <MessageSquare className="w-4 h-4" />,
  },
  {
    id: 'rpp',
    label: 'Modul / RPP',
    shortDesc: 'Susun draf Modul Ajar atau RPP Kurikulum Merdeka.',
    placeholder: 'Contoh: Buatkan Modul Ajar 2 JP untuk materi Persamaan Linear Satu Variabel...',
    suggestions: [
      'Buatkan draf Modul Ajar 2x45 menit dengan metode diskusi kelompok dan LKPD singkat.',
      'Susun RPP ringkas lengkap dengan pertanyaan pemantik dan asesmen formatif.',
      'Rancang kegiatan pembelajaran berdiferensiasi untuk kelas dengan kemampuan beragam.',
    ],
    icon: <BookOpenCheck className="w-4 h-4" />,
  },
  {
    id: 'journal',
    label: 'Draf Jurnal',
    shortDesc: 'Siapkan Topik, Aktivitas, Refleksi, dan Tindak Lanjut.',
    placeholder: 'Contoh: Hari ini membahas fotosintesis dengan praktikum daun di halaman sekolah...',
    suggestions: [
      'Hari ini siswa berdiskusi kelompok dan presentasi materi inti, sebagian masih ragu bertanya.',
      'Pelaksanaan ulangan harian bab 2 berjalan tertib, 5 siswa perlu pendampingan remedial.',
      'Pembelajaran berbasis proyek membuat poster, antusiasme tinggi dan perlu waktu penyelesaian.',
    ],
    icon: <FilePenLine className="w-4 h-4" />,
  },
  {
    id: 'quiz',
    label: 'Buat Soal',
    shortDesc: 'Buat soal latihan atau asesmen beserta kunci jawaban.',
    placeholder: 'Contoh: Buat 5 soal pilihan ganda tingkat sedang + kunci jawaban tentang...',
    suggestions: [
      'Buatkan 5 soal pilihan ganda dan 2 soal uraian tingkat sedang beserta kunci jawaban.',
      'Buat 5 soal kuis pemanasan singkat (5 menit) untuk mengulas materi pertemuan lalu.',
      'Susun soal remedial sederhana beserta rubrik penilaiannya.',
    ],
    icon: <HelpCircle className="w-4 h-4" />,
  },
  {
    id: 'analysis',
    label: 'Analisis Kelas',
    shortDesc: 'Evaluasi ringkasan nilai, ketuntasan KKM, dan kehadiran.',
    placeholder: 'Contoh: Apa langkah remedial dan pengayaan terbaik untuk kelas ini minggu depan?',
    suggestions: [
      'Analisis capaian nilai, ketuntasan KKM, dan tingkat kehadiran kelas saat ini.',
      'Berikan rencana tindak lanjut remedial dan pendampingan siswa yang sering absen.',
      'Ringkas perkembangan pembelajaran kelas ini untuk bahan laporan rapat guru.',
    ],
    icon: <BarChart3 className="w-4 h-4" />,
  },
];

function renderFormattedInline(line: string, keyPrefix: string): React.ReactNode[] {
  // Pure React rendering for bold **text** segments (zero dangerouslySetInnerHTML)
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={`${keyPrefix}-${idx}`}>{part}</React.Fragment>;
  });
}

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split(/\r?\n/);
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-800">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={`sp-${idx}`} className="h-1.5" />;
        }
        if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
          const clean = line.replace(/^#{1,3}\s+/, '');
          return (
            <h4
              key={`h-${idx}`}
              className="font-display text-sm font-semibold text-slate-900 pt-1.5"
            >
              {renderFormattedInline(clean, `h-${idx}`)}
            </h4>
          );
        }
        if (/^[-*•]\s+/.test(line)) {
          const clean = line.replace(/^[-*•]\s+/, '');
          return (
            <div key={`ul-${idx}`} className="flex items-start gap-2 pl-1">
              <span className="text-slate-400 select-none mt-0.5">•</span>
              <span className="flex-1">{renderFormattedInline(clean, `ul-${idx}`)}</span>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(line)) {
          const match = line.match(/^(\d+\.)\s+(.*)$/);
          if (match) {
            return (
              <div key={`ol-${idx}`} className="flex items-start gap-2 pl-1">
                <span className="font-mono text-xs text-slate-500 mt-0.5 shrink-0">{match[1]}</span>
                <span className="flex-1">{renderFormattedInline(match[2], `ol-${idx}`)}</span>
              </div>
            );
          }
        }
        return <p key={`p-${idx}`}>{renderFormattedInline(line, `p-${idx}`)}</p>;
      })}
    </div>
  );
}

export const AssistantView: React.FC<AssistantViewProps> = ({
  students,
  classes,
  subjects,
  grades,
  journals,
  attendance,
  settings,
  teacherName,
  defaultClassName,
  defaultSubject,
}) => {
  const [mode, setMode] = useState<AssistantMode>('chat');
  const [selectedClass, setSelectedClass] = useState(defaultClassName || 'ALL');
  const [selectedSubject, setSelectedSubject] = useState(defaultSubject || 'ALL');
  const [includeLiveStats, setIncludeLiveStats] = useState(true);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const classOptions = useMemo(
    () =>
      getManagedClassNames(classes, [
        ...students.map((s) => s.className),
        ...journals.map((j) => j.className),
      ]),
    [classes, students, journals],
  );

  const subjectOptions = useMemo(
    () =>
      getManagedSubjectNames(subjects, [
        ...grades.map((g) => g.subject),
        ...journals.map((j) => j.subject),
      ]),
    [subjects, grades, journals],
  );

  const currentModeConfig = MODE_CONFIG.find((m) => m.id === mode) || MODE_CONFIG[0];

  // Aggregated non-PII summary context grounded in live BukuNilai records
  const contextSummary = useMemo(() => {
    const classFilteredStudents =
      selectedClass === 'ALL' ? students : students.filter((s) => s.className === selectedClass);
    const lines = [
      `Sekolah: ${settings.schoolName}`,
      `Tahun Ajaran: ${settings.academicYear} (Semester ${settings.semester})`,
      `KKM: ${settings.kkm}`,
      `Guru: ${teacherName}`,
      `Kelas Dipilih: ${selectedClass === 'ALL' ? 'Semua Kelas' : selectedClass}`,
      `Mata Pelajaran Dipilih: ${selectedSubject === 'ALL' ? 'Semua Mapel' : selectedSubject}`,
    ];

    if (includeLiveStats || mode === 'analysis') {
      const relevantGrades = grades.filter((g) => {
        if (g.academicYear !== settings.academicYear || g.semester !== settings.semester) return false;
        if (selectedClass !== 'ALL' && g.className !== selectedClass) return false;
        if (selectedSubject !== 'ALL' && g.subject !== selectedSubject) return false;
        return true;
      });
      const relevantAtt = attendance.filter((a) => {
        if (a.academicYear !== settings.academicYear || a.semester !== settings.semester) return false;
        if (selectedClass !== 'ALL' && a.className !== selectedClass) return false;
        return true;
      });
      const relevantJournals = journals.filter((j) => {
        if (j.academicYear !== settings.academicYear || j.semester !== settings.semester) return false;
        if (selectedClass !== 'ALL' && j.className !== selectedClass) return false;
        if (selectedSubject !== 'ALL' && j.subject !== selectedSubject) return false;
        return true;
      });

      const avg =
        relevantGrades.length > 0
          ? relevantGrades.reduce((sum, g) => sum + g.rataRata, 0) / relevantGrades.length
          : 0;
      const tuntas = relevantGrades.filter((g) => g.rataRata >= settings.kkm).length;
      const remedial = relevantGrades.length - tuntas;

      const attH = relevantAtt.filter((a) => a.status === 'H').length;
      const attI = relevantAtt.filter((a) => a.status === 'I').length;
      const attS = relevantAtt.filter((a) => a.status === 'S').length;
      const attA = relevantAtt.filter((a) => a.status === 'A').length;
      const attPct = relevantAtt.length > 0 ? (attH / relevantAtt.length) * 100 : 0;

      lines.push(
        `Ringkasan Agregat Data:`,
        `- Jumlah Siswa: ${classFilteredStudents.length}`,
        `- Rekam Nilai: ${relevantGrades.length} (Rata-rata: ${
          relevantGrades.length > 0 ? formatAverage(avg) : 'belum ada'
        }, Tuntas: ${tuntas}, Remedial: ${remedial})`,
        `- Rekam Presensi: ${relevantAtt.length} (Hadir: ${attH}, Izin: ${attI}, Sakit: ${attS}, Alpa: ${attA}, % Hadir: ${
          relevantAtt.length > 0 ? `${attPct.toFixed(1)}%` : 'belum ada'
        })`,
        `- Jurnal Guru Tercatat: ${relevantJournals.length}`,
      );
    }

    return lines.join('\n');
  }, [
    selectedClass,
    selectedSubject,
    includeLiveStats,
    mode,
    students,
    grades,
    attendance,
    journals,
    settings,
    teacherName,
  ]);

  const sendPrompt = async (rawPrompt: string) => {
    const prompt = rawPrompt.trim();
    if (!prompt || loading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      mode,
      text: prompt,
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BukuNilaiApp',
        },
        body: JSON.stringify({
          mode,
          prompt,
          context: contextSummary,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!response.ok || !data.reply) {
        throw new Error(
          data.error || 'Asisten Guru belum dapat memproses permintaan saat ini. Silakan coba lagi.',
        );
      }

      const assistantMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        mode,
        text: data.reply,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      window.setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kendala saat menghubungi server.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      setError('Browser tidak mengizinkan penyalinan otomatis. Silakan blok teks lalu salin.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Asisten Guru</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Bantu susun Modul Ajar/RPP, draf Jurnal Guru, soal latihan, serta analisis capaian kelas.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setError(null);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Hapus Percakapan
          </button>
        )}
      </div>

      {/* Mode tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {MODE_CONFIG.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`text-left p-3 rounded-xl border transition-colors ${
                active
                  ? 'bg-blue-50/70 border-[#1D4ED8] text-[#1D4ED8]'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                {item.icon}
                <span>{item.label}</span>
              </div>
              <p
                className={`text-[11px] mt-1 leading-snug ${
                  active ? 'text-blue-800/80' : 'text-slate-500'
                }`}
              >
                {item.shortDesc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Context bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <select
            aria-label="Pilih kelas konteks"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="ALL">Semua Kelas</option>
            {classOptions.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>

          <select
            aria-label="Pilih mata pelajaran konteks"
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="ALL">Semua Mapel</option>
            {subjectOptions.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 px-3 py-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={includeLiveStats || mode === 'analysis'}
              disabled={mode === 'analysis'}
              onChange={(e) => setIncludeLiveStats(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
            />
            Sertakan ringkasan nilai &amp; presensi kelas
          </label>
        </div>

        <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
          TA {settings.academicYear} · {settings.semester} · KKM {settings.kkm}
        </span>
      </div>

      {/* Chat Workspace */}
      <div className="bg-white border border-slate-200 rounded-xl flex flex-col min-h-[420px] max-h-[640px] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="py-8 max-w-2xl mx-auto text-center space-y-5">
              <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 text-[#1D4ED8] flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Siap membantu {teacherName} — {currentModeConfig.label}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Pilih salah satu contoh pertanyaan cepat di bawah ini atau tulis kebutuhan Anda
                  secara langsung.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 text-left">
                {currentModeConfig.suggestions.map((suggestion, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void sendPrompt(suggestion)}
                    className="p-3 text-xs text-slate-700 bg-slate-50 border border-slate-200 hover:border-[#1D4ED8] hover:bg-blue-50/40 rounded-lg transition-colors text-left"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[92%] sm:max-w-[82%] rounded-xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 mb-1.5">
                    <span
                      className={`text-[10.5px] font-medium ${
                        msg.role === 'user' ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {msg.role === 'user' ? teacherName : 'Asisten Guru'} · {msg.timestamp}
                    </span>
                    {msg.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-500 hover:text-[#1D4ED8] transition-colors"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            Disalin
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Salin
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  {msg.role === 'user' ? (
                    <p className="text-sm whitespace-pre-line leading-relaxed">{msg.text}</p>
                  ) : (
                    renderFormattedText(msg.text)
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-500">
                Asisten Guru sedang menyusun jawaban...
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(input);
          }}
          className="p-3 sm:p-4 border-t border-slate-200 bg-slate-50/70 flex items-end gap-2.5"
        >
          <textarea
            rows={2}
            maxLength={2500}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendPrompt(input);
              }
            }}
            placeholder={currentModeConfig.placeholder}
            className="flex-1 resize-none px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 h-[42px]"
          >
            <Send className="w-3.5 h-3.5" />
            Kirim
          </button>
        </form>
      </div>
    </div>
  );
};
