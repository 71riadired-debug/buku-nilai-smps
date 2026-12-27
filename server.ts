/// <reference types="node" />
import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client (API key remains exclusively on the server)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

type AssistantMode = 'chat' | 'rpp' | 'journal' | 'quiz' | 'analysis';

interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

const MODE_INSTRUCTIONS: Record<AssistantMode, string> = {
  chat: [
    'Anda adalah Asisten Guru profesional untuk sistem manajemen sekolah BukuNilai di Indonesia.',
    'Jawab dengan Bahasa Indonesia yang sopan, praktis, jelas, dan langsung dapat diterapkan guru.',
    'Gunakan struktur rapi (judul singkat, poin-poin, atau langkah konkret) agar mudah dibaca.',
    'Jangan mengarang data siswa atau nilai di luar ringkasan konteks yang diberikan.',
  ].join(' '),
  rpp: [
    'Anda adalah Asisten Guru ahli penyusunan Modul Ajar / RPP Kurikulum Merdeka di Indonesia.',
    'Susun draf ringkas dan lengkap meliputi: Identitas Singkat, Tujuan Pembelajaran, Pemahaman Bermakna,',
    'Pertanyaan Pemantik, Langkah Kegiatan Pembelajaran (Pendahuluan, Inti, Penutup), serta Asesmen & Tindak Lanjut.',
    'Gunakan Bahasa Indonesia formal yang siap disalin guru.',
  ].join(' '),
  journal: [
    'Anda adalah Asisten Guru untuk membantu menyusun draf Jurnal Guru di BukuNilai.',
    'Sajikan output terstruktur tepat dengan label berikut agar mudah disalin ke formulir jurnal:',
    '1. Topik Pembelajaran',
    '2. Aktivitas Pembelajaran',
    '3. Refleksi',
    '4. Tindak Lanjut',
    'Tulis secara ringkas, realistis, dan aplikatif dalam Bahasa Indonesia.',
  ].join(' '),
  quiz: [
    'Anda adalah Asisten Guru pembuat instrumen evaluasi belajar.',
    'Buatkan soal latihan/asesmen yang sesuai dengan jenjang kelas, mapel, dan topik yang diminta,',
    'lengkap dengan Kunci Jawaban dan Pedoman Penskoran singkat di bagian akhir.',
    'Gunakan Bahasa Indonesia yang baku dan jelas.',
  ].join(' '),
  analysis: [
    'Anda adalah Asisten Guru bidang analisis akademik dan strategi pembelajaran.',
    'Analisis data ringkasan kelas (nilai rata-rata, ketuntasan KKM, remedial, kehadiran H/I/S/A, dan jurnal)',
    'yang disertakan pada konteks secara objektif.',
    'Berikan: (1) Temuan Utama, (2) Perhatian Khusus, (3) Rekomendasi Tindak Lanjut (Remedial/Pengayaan/Pendampingan Kehadiran).',
    'Gunakan Bahasa Indonesia yang suportif dan konstruktif tanpa menyebut data pribadi sensitif.',
  ].join(' '),
};

const VALID_MODES = new Set<AssistantMode>(['chat', 'rpp', 'journal', 'quiz', 'analysis']);

// Lightweight in-memory per-IP rate limiting (20 requests / minute)
const rateWindowMs = 60_000;
const maxRequestsPerWindow = 20;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const prev = ipHits.get(ip) || [];
  const recent = prev.filter((ts) => now - ts < rateWindowMs);
  if (recent.length >= maxRequestsPerWindow) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  // Periodic pruning so memory stays bounded
  if (ipHits.size > 500) {
    for (const [key, timestamps] of ipHits.entries()) {
      const alive = timestamps.filter((ts) => now - ts < rateWindowMs);
      if (alive.length === 0) ipHits.delete(key);
      else ipHits.set(key, alive);
    }
  }
  return false;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return req.socket.remoteAddress || 'unknown';
}

function isTrustedOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
  if (!origin) {
    // Allow same-origin server fetches or clients sending custom header
    return req.headers['x-requested-with'] === 'BukuNilaiApp';
  }
  try {
    const parsedOrigin = new URL(origin);
    const originHost = parsedOrigin.host.toLowerCase();
    const expectedHost = host.split(',')[0].trim().toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const statusMatch =
    (err as { status?: number })?.status ||
    (rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')
      ? 429
      : rawMessage.includes('403') || rawMessage.includes('PERMISSION_DENIED')
        ? 403
        : rawMessage.includes('API_KEY_INVALID')
          ? 400
          : 502);

  if (statusMatch === 429) {
    return {
      status: 429,
      message:
        'Batas penggunaan layanan Asisten Guru sementara tercapai. Silakan tunggu sebentar lalu coba lagi.',
    };
  }
  if (statusMatch === 403 || statusMatch === 400) {
    return {
      status: statusMatch,
      message:
        'Konfigurasi kunci API Asisten Guru perlu diperiksa pada panel Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: 'Asisten Guru belum dapat memproses permintaan saat ini. Silakan coba lagi.',
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/assistant', async (req: Request, res: Response) => {
    if (!isTrustedOrigin(req)) {
      res.status(403).json({ error: 'Permintaan tidak diizinkan dari asal ini.' });
      return;
    }

    const clientIp = getClientIp(req);
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Terlalu banyak permintaan dalam 1 menit. Silakan tunggu sejenak.',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Kunci API Asisten Guru belum tersedia di server. Periksa Settings > Secrets.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Format permintaan tidak valid.' });
      return;
    }

    const rawMode = typeof body.mode === 'string' ? body.mode.trim() : 'chat';
    if (!VALID_MODES.has(rawMode as AssistantMode)) {
      res.status(400).json({ error: 'Mode Asisten Guru tidak dikenali.' });
      return;
    }
    const mode = rawMode as AssistantMode;

    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt.length < 1 || prompt.length > 2500) {
      res.status(400).json({
        error: 'Pertanyaan atau instruksi wajib diisi (maksimal 2.500 karakter).',
      });
      return;
    }

    const context = typeof body.context === 'string' ? body.context.trim().slice(0, 4000) : '';

    const history: HistoryTurn[] = [];
    if (Array.isArray(body.history)) {
      body.history.slice(-8).forEach((item) => {
        if (!item || typeof item !== 'object') return;
        const role = (item as { role?: unknown }).role;
        const text = (item as { text?: unknown }).text;
        if ((role === 'user' || role === 'assistant') && typeof text === 'string') {
          const clean = text.trim().slice(0, 2000);
          if (clean) history.push({ role, text: clean });
        }
      });
    }

    const systemInstruction = [
      MODE_INSTRUCTIONS[mode],
      context ? `\n\nKonteks Sekolah / Kelas Saat Ini (gunakan jika relevan):\n${context}` : '',
    ].join('');

    const inputText =
      history.length > 0
        ? [
            'Riwayat percakapan sebelumnya:',
            ...history.map(
              (turn) => `${turn.role === 'user' ? 'Guru' : 'Asisten'}: ${turn.text}`,
            ),
            '',
            `Permintaan terbaru guru:\n${prompt}`,
          ].join('\n')
        : prompt;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputText,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({
          error: 'Asisten Guru tidak mengembalikan jawaban. Coba ubah atau perjelas pertanyaan.',
        });
        return;
      }

      res.json({ reply });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Return JSON 404 for unknown API routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      app.get('*', (_req: Request, res: Response) => {
        res.status(503).send('Aplikasi belum dibuild. Jalankan npm run build terlebih dahulu.');
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BukuNilai server aktif pada port ${PORT}`);
  });
}

void startServer();
