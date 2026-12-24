import type { Express, Request, Response } from 'express';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import WordExtractor from 'word-extractor';
import { GoogleGenAI } from '@google/genai';


const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_BASE64_LENGTH = 14_500_000; // ~10.5 MB raw image
const MAX_MATERIAL_BASE64_LENGTH = 21_000_000; // ~15.5 MB raw document/image
const MAX_EXTRACTED_TEXT_LENGTH = 60_000;

const TARGET_MODEL_GUIDANCE: Record<string, string> = {
  universal:
    'Format prompt naratif yang bersih dan kompatibel dengan hampir semua generator gambar modern tanpa sintaks khusus yang membingungkan.',
  midjourney:
    'Format Midjourney v6/v7: frasa deskriptif tajam dipisahkan koma, detail pencahayaan/lensa spesifik, akhiri dengan parameter yang relevan seperti --ar sesuai rasio gambar dan --style raw jika fotorealistik.',
  imagen:
    'Format Imagen: paragraf bahasa alami yang kaya, deskriptif, terstruktur jelas dari subjek utama, tindakan, latar, pencahayaan, komposisi, hingga medium dan tekstur tanpa daftar kata kunci terpotong atau bobot tanda kurung.',
  flux:
    'Format Flux / SDXL: kalimat deskriptif sinematik yang jelas dengan penekanan tekstur material, arah cahaya, kedalaman bidang, dan spesifikasi kamera/medium yang realistis.',
};

const DETAIL_LEVEL_GUIDANCE: Record<string, string> = {
  detailed:
    'Sangat detail (70–130 kata untuk prompt utama dan prompt disempurnakan), merinci tekstur, komposisi, pencahayaan, warna, dan kamera.',
  concise:
    'Ringkas dan padat (25–50 kata untuk prompt utama), langsung pada inti subjek, pencahayaan, gaya, dan komposisi tanpa kata bertele-tele.',
  cinematic:
    'Berorientasi sinematik & editorial (60–110 kata), menekankan atmosfer, color grading, sudut kamera dramatis, lensa, dan kedalaman ruang.',
};

function getGeminiClient(req: Request): GoogleGenAI {
  const apiKey = req.get('x-gemini-key')?.trim();
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === 'number' ? errObj.status : 0;
      const isTransient = status === 500 || status === 503 || status === 504;
      if (!isTransient || attempt === maxAttempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; code?: number; message?: string };
  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : '';
  const status = typeof errObj?.status === 'number' ? errObj.status : 0;

  if (rawMessage === 'MISSING_API_KEY') {
    return {
      status: 401,
      message: 'API key belum diisi. Buka menu Generate lalu masukkan API key Gemini Anda.',
    };
  }

  if (
    status === 403 ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      message:
        'Akses API Gemini ditolak atau kunci tidak valid. Periksa API key Anda di menu Generate.',
    };
  }

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Batas permintaan API tercapai untuk sementara. Tunggu beberapa saat lalu coba kembali.',
    };
  }

  if (status === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: 'Model analisis visual tidak ditemukan atau sedang tidak tersedia.',
    };
  }

  if (status === 400) {
    return {
      status: 400,
      message: 'Gambar atau permintaan tidak dapat diproses. Coba gunakan berkas PNG, JPG, atau WEBP lain.',
    };
  }

  return {
    status: 502,
    message: 'Gagal memproses analisis gambar dari server AI. Silakan coba lagi.',
  };
}

const ANALYSIS_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Judul singkat deskriptif untuk gambar dalam Bahasa Indonesia (maksimal 7 kata).',
    },
    category: {
      type: 'string',
      description:
        'Kategori gambar dalam Bahasa Indonesia, mis. Fotografi Produk, Potret Editorial, Arsitektur, Lanskap, Ilustrasi Digital, Kuliner, Street Photography, atau Desain Grafis.',
    },
    summary: {
      type: 'string',
      description: 'Ringkasan pembacaan visual dan penilaian menyeluruh dalam 2–3 kalimat Bahasa Indonesia.',
    },
    overallScore: {
      type: 'integer',
      description: 'Skor kualitas keseluruhan antara 0 dan 100, konsisten dengan rata-rata 5 skor dimensi.',
    },
    gradeLabel: {
      type: 'string',
      description: 'Salah satu dari: Luar Biasa, Sangat Baik, Baik, Cukup, Perlu Perbaikan.',
    },
    scores: {
      type: 'array',
      description: 'Tepat 5 dimensi penilaian teknis dan artistik gambar.',
      items: {
        type: 'object',
        properties: {
          dimension: {
            type: 'string',
            description: 'Nama dimensi penilaian dalam Bahasa Indonesia.',
          },
          score: {
            type: 'integer',
            description: 'Nilai numerik 0 hingga 100 berdasarkan evaluasi nyata gambar.',
          },
          observation: {
            type: 'string',
            description: 'Observasi faktual singkat (1 kalimat) mengenai apa yang tampak pada gambar.',
          },
          suggestion: {
            type: 'string',
            description: 'Saran perbaikan konkret atau cara mempertahankan kualitas (1 kalimat).',
          },
        },
        required: ['dimension', 'score', 'observation', 'suggestion'],
      },
    },
    visualBreakdown: {
      type: 'object',
      properties: {
        subject: { type: 'string', description: 'Subjek utama dan detailnya (Bahasa Indonesia).' },
        setting: { type: 'string', description: 'Lokasi, latar belakang, dan konteks lingkungan.' },
        lighting: { type: 'string', description: 'Jenis, arah, kekerasan, dan suhu warna cahaya.' },
        camera: {
          type: 'string',
          description: 'Sudut pengambilan, perkiraan focal length/lensa, kedalaman bidang, atau medium jika ilustrasi.',
        },
        mood: { type: 'string', description: 'Suasana, emosi, dan tone visual gambar.' },
        style: { type: 'string', description: 'Gaya fotografi, seni, atau arah estetika.' },
        colorPalette: {
          type: 'array',
          description: '5 warna dominan yang benar-benar muncul dalam gambar.',
          items: {
            type: 'object',
            properties: {
              hex: { type: 'string', description: 'Kode warna hex valid format #RRGGBB.' },
              name: { type: 'string', description: 'Nama warna singkat dalam Bahasa Indonesia.' },
            },
            required: ['hex', 'name'],
          },
        },
      },
      required: ['subject', 'setting', 'lighting', 'camera', 'mood', 'style', 'colorPalette'],
    },
    strengths: {
      type: 'array',
      description: '3 kekuatan utama gambar (masing-masing 1 kalimat padat dalam Bahasa Indonesia).',
      items: { type: 'string' },
    },
    improvements: {
      type: 'array',
      description: '3 saran perbaikan konkret dan praktis (masing-masing 1 kalimat padat dalam Bahasa Indonesia).',
      items: { type: 'string' },
    },
    prompts: {
      type: 'object',
      properties: {
        mainEnglish: {
          type: 'string',
          description: 'Prompt utama dalam Bahasa Inggris yang mereproduksi gambar secara akurat sesuai target generator dan gaya.',
        },
        mainIndonesian: {
          type: 'string',
          description: 'Prompt utama dalam Bahasa Indonesia yang mereproduksi gambar secara akurat sesuai target generator dan gaya.',
        },
        enhancedEnglish: {
          type: 'string',
          description: 'Versi prompt Bahasa Inggris yang disempurnakan dengan memperbaiki kelemahan gambar asli untuk hasil generasi lebih baik.',
        },
        enhancedIndonesian: {
          type: 'string',
          description: 'Versi prompt Bahasa Indonesia yang disempurnakan dengan memperbaiki kelemahan gambar asli.',
        },
        shortEnglish: {
          type: 'string',
          description: 'Prompt ringkas 1 kalimat dalam Bahasa Inggris.',
        },
        shortIndonesian: {
          type: 'string',
          description: 'Prompt ringkas 1 kalimat dalam Bahasa Indonesia.',
        },
        negativeEnglish: {
          type: 'string',
          description: 'Negative prompt dalam Bahasa Inggris (dipisahkan koma) untuk menghindari cacat visual relevan.',
        },
        negativeIndonesian: {
          type: 'string',
          description: 'Negative prompt dalam Bahasa Indonesia (dipisahkan koma).',
        },
      },
      required: [
        'mainEnglish',
        'mainIndonesian',
        'enhancedEnglish',
        'enhancedIndonesian',
        'shortEnglish',
        'shortIndonesian',
        'negativeEnglish',
        'negativeIndonesian',
      ],
    },
  },
  required: [
    'title',
    'category',
    'summary',
    'overallScore',
    'gradeLabel',
    'scores',
    'visualBreakdown',
    'strengths',
    'improvements',
    'prompts',
  ],
};

const REFINE_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    englishPrompt: {
      type: 'string',
      description: 'Prompt hasil revisi dalam Bahasa Inggris yang tetap selaras dengan target generator.',
    },
    indonesianPrompt: {
      type: 'string',
      description: 'Prompt hasil revisi dalam Bahasa Indonesia yang setara secara makna.',
    },
    changeSummary: {
      type: 'string',
      description: 'Penjelasan singkat 1 kalimat mengenai penyesuaian yang dilakukan (Bahasa Indonesia).',
    },
  },
  required: ['englishPrompt', 'indonesianPrompt', 'changeSummary'],
};

const MATERIAL_GOAL_GUIDANCE: Record<string, string> = {
  comprehensive:
    'Buat prompt utama yang menyeluruh (bisa menggabungkan ringkasan konteks materi, arah visual infografis, dan instruksi penggunaan), sekaligus lengkapi prompt visual khusus dan prompt pengembangan materi.',
  visual:
    'Fokuskan prompt utama sebagai prompt visual/infografis siap pakai untuk generator gambar AI (poster edukasi, infografis terstruktur, diagram berlabel jelas, atau ilustrasi editorial yang merangkum inti materi).',
  slide:
    'Fokuskan prompt utama sebagai prompt perancang slide presentasi (struktur judul, urutan slide, poin tiap slide, hirarki tipografi, palet warna, dan arahan visual agar langsung bisa dipakai di alat pembuat presentasi AI).',
  teaching:
    'Fokuskan prompt utama sebagai prompt instruksi pendidikan (peran pengajar, tujuan pembelajaran, struktur modul ajar/ringkasan, contoh kontekstual, dan latihan soal evaluasi yang langsung bisa dipakai di AI asisten teks).',
};

const MATERIAL_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Judul ringkas materi dalam Bahasa Indonesia (maksimal 8 kata).',
    },
    documentType: {
      type: 'string',
      description:
        'Jenis dokumen/materi yang teridentifikasi, mis. Presentasi Slide, Modul Ajar PDF, Dokumen Word, Catatan Gambar, atau Infografis Materi.',
    },
    audience: {
      type: 'string',
      description: 'Perkiraan target audiens materi, mis. Siswa SMP, Mahasiswa, Guru, atau Tim Bisnis.',
    },
    summary: {
      type: 'string',
      description: 'Ringkasan inti isi materi dalam 2–3 kalimat Bahasa Indonesia yang padat dan jelas.',
    },
    keyPoints: {
      type: 'array',
      description: '4 hingga 6 poin utama penting dari isi materi dalam Bahasa Indonesia.',
      items: { type: 'string' },
    },
    concepts: {
      type: 'array',
      description: '4 hingga 8 kata kunci atau istilah penting yang dibahas dalam materi.',
      items: { type: 'string' },
    },
    visualSuggestions: {
      type: 'array',
      description: '3 ide visual, diagram, atau ilustrasi yang efektif untuk menjelaskan materi ini.',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Judul singkat ide visual (Bahasa Indonesia).' },
          description: { type: 'string', description: 'Deskripsi penerapan visual (1–2 kalimat).' },
        },
        required: ['title', 'description'],
      },
    },
    prompts: {
      type: 'object',
      properties: {
        mainIndonesian: {
          type: 'string',
          description: 'Prompt utama lengkap dalam Bahasa Indonesia sesuai tujuan prompt yang dipilih.',
        },
        mainEnglish: {
          type: 'string',
          description: 'Versi Bahasa Inggris yang setara dari prompt utama.',
        },
        visualIndonesian: {
          type: 'string',
          description: 'Prompt visual/infografis dalam Bahasa Indonesia siap pakai untuk generator gambar AI.',
        },
        visualEnglish: {
          type: 'string',
          description: 'Prompt visual/infografis dalam Bahasa Inggris sesuai format target generator.',
        },
        teachingIndonesian: {
          type: 'string',
          description: 'Prompt pengembangan materi (ringkasan, kuis, modul ajar, atau skrip) dalam Bahasa Indonesia.',
        },
        teachingEnglish: {
          type: 'string',
          description: 'Prompt pengembangan materi dalam Bahasa Inggris.',
        },
        shortIndonesian: {
          type: 'string',
          description: 'Prompt ringkas 1 kalimat dalam Bahasa Indonesia.',
        },
        shortEnglish: {
          type: 'string',
          description: 'Prompt ringkas 1 kalimat dalam Bahasa Inggris.',
        },
        negativeIndonesian: {
          type: 'string',
          description: 'Negative prompt dalam Bahasa Indonesia untuk menghindari visual buram/berantakan/teks rusak.',
        },
        negativeEnglish: {
          type: 'string',
          description: 'Negative prompt dalam Bahasa Inggris (dipisahkan koma).',
        },
      },
      required: [
        'mainIndonesian',
        'mainEnglish',
        'visualIndonesian',
        'visualEnglish',
        'teachingIndonesian',
        'teachingEnglish',
        'shortIndonesian',
        'shortEnglish',
        'negativeIndonesian',
        'negativeEnglish',
      ],
    },
  },
  required: [
    'title',
    'documentType',
    'audience',
    'summary',
    'keyPoints',
    'concepts',
    'visualSuggestions',
    'prompts',
  ],
};

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)));
}

function cleanExtractedText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_EXTRACTED_TEXT_LENGTH);
}

async function extractDocxText(buffer: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({
    buffer,
    arrayBuffer: Uint8Array.from(buffer).buffer,
  } as { buffer: Buffer });
  return cleanExtractedText(result.value ?? '');
}

async function extractDocText(buffer: Buffer): Promise<string> {
  const ExtractorCtor = (
    (WordExtractor as unknown as { default?: typeof WordExtractor }).default ?? WordExtractor
  ) as new () => {
    extract(input: string | Buffer): Promise<{ getBody(): string }>;
  };
  const extractor = new ExtractorCtor();
  const doc = await extractor.extract(buffer);
  return cleanExtractedText(doc.getBody() ?? '');
}

async function extractPptxText(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const slideEntries = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = Number(a.match(/slide(\d+)\.xml$/i)?.[1] ?? 0);
      const numB = Number(b.match(/slide(\d+)\.xml$/i)?.[1] ?? 0);
      return numA - numB;
    });

  const sections: string[] = [];
  for (let i = 0; i < slideEntries.length; i += 1) {
    const entryName = slideEntries[i];
    const xml = await zip.files[entryName].async('text');
    const paragraphs: string[] = [];
    const paragraphMatches = xml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g);
    for (const pMatch of paragraphMatches) {
      const runs: string[] = [];
      const textMatches = pMatch[1].matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g);
      for (const tMatch of textMatches) {
        const decoded = decodeXmlEntities(tMatch[1]).trim();
        if (decoded) runs.push(decoded);
      }
      if (runs.length > 0) paragraphs.push(runs.join(' '));
    }

    const slideNum = entryName.match(/slide(\d+)\.xml$/i)?.[1] ?? String(i + 1);
    const notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
    let notesText = '';
    if (zip.files[notesPath]) {
      const notesXml = await zip.files[notesPath].async('text');
      const noteRuns: string[] = [];
      const noteMatches = notesXml.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g);
      for (const nMatch of noteMatches) {
        const decoded = decodeXmlEntities(nMatch[1]).trim();
        if (decoded && !/^\d+$/.test(decoded)) noteRuns.push(decoded);
      }
      if (noteRuns.length > 0) {
        notesText = `\nCatatan pembicara: ${noteRuns.join(' ')}`;
      }
    }

    if (paragraphs.length > 0 || notesText) {
      sections.push(`Slide ${slideNum}:\n${paragraphs.join('\n')}${notesText}`);
    }
  }

  return cleanExtractedText(sections.join('\n\n'));
}

function extractLegacyPptText(buffer: Buffer): string {
  const chunks: string[] = [];
  const seen = new Set<string>();
  const len = buffer.length;

  for (let i = 0; i <= len - 8; i += 1) {
    const recType = buffer.readUInt16LE(i + 2);
    if (recType !== 0x0fa0 && recType !== 0x0fa8) continue;

    const verAndInstance = buffer.readUInt16LE(i);
    const recVer = verAndInstance & 0x000f;
    if (recVer !== 0) continue;

    const recLen = buffer.readUInt32LE(i + 4);
    if (recLen < 2 || recLen > 50_000 || i + 8 + recLen > len) continue;

    let decoded = '';
    if (recType === 0x0fa0 && recLen % 2 === 0) {
      decoded = buffer.subarray(i + 8, i + 8 + recLen).toString('utf16le');
    } else if (recType === 0x0fa8) {
      decoded = buffer.subarray(i + 8, i + 8 + recLen).toString('latin1');
    }

    const cleaned = decoded
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length >= 2 && /[a-zA-Z0-9]/.test(cleaned) && !seen.has(cleaned)) {
      seen.add(cleaned);
      chunks.push(cleaned);
    }
    i += 7 + recLen;
  }

  return cleanExtractedText(chunks.join('\n'));
}

function sanitizeScore(value: unknown): number {
  const num = typeof value === 'number' ? Math.round(value) : Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, num));
}

function deriveGradeLabel(score: number): string {
  if (score >= 90) return 'Luar Biasa';
  if (score >= 80) return 'Sangat Baik';
  if (score >= 68) return 'Baik';
  if (score >= 52) return 'Cukup';
  return 'Perlu Perbaikan';
}

function normalizeHex(hex: string): string {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return `#${cleaned
      .split('')
      .map((c) => c + c)
      .join('')
      .toUpperCase()}`;
  }
  return '#71717A';
}

function extractUsage(
  interaction: {
    usage?: {
      total_input_tokens?: number;
      total_output_tokens?: number;
      total_thought_tokens?: number;
      total_tokens?: number;
    };
  },
  startedAt: number,
) {
  const u = interaction.usage;
  const inputTokens = Math.max(0, Math.round(Number(u?.total_input_tokens ?? 0) || 0));
  const outputTokens = Math.max(0, Math.round(Number(u?.total_output_tokens ?? 0) || 0));
  const thoughtTokens = Math.max(0, Math.round(Number(u?.total_thought_tokens ?? 0) || 0));
  const rawTotal = Math.max(0, Math.round(Number(u?.total_tokens ?? 0) || 0));
  const totalTokens = rawTotal > 0 ? rawTotal : inputTokens + outputTokens + thoughtTokens;
  const durationMs = Math.max(0, Date.now() - startedAt);
  if (totalTokens <= 0) {
    return undefined;
  }
  return {
    inputTokens,
    outputTokens,
    ...(thoughtTokens > 0 ? { thoughtTokens } : {}),
    totalTokens,
    durationMs,
  };
}

export function registerRoutes(app: Pick<Express, 'post'>): void {
  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      const targetModel =
        typeof body.targetModel === 'string' && body.targetModel in TARGET_MODEL_GUIDANCE
          ? body.targetModel
          : 'universal';
      const detailLevel =
        typeof body.detailLevel === 'string' && body.detailLevel in DETAIL_LEVEL_GUIDANCE
          ? body.detailLevel
          : 'detailed';
      const userNote =
        typeof body.userNote === 'string' ? body.userNote.trim().slice(0, 500) : '';
      const aspectRatio =
        typeof body.aspectRatio === 'string' ? body.aspectRatio.trim().slice(0, 16) : '';

      if (!imageBase64) {
        res.status(400).json({ error: 'Data gambar tidak ditemukan.' });
        return;
      }

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res
          .status(400)
          .json({ error: 'Format gambar tidak didukung. Gunakan PNG, JPG, atau WEBP.' });
        return;
      }

      if (imageBase64.length > MAX_BASE64_LENGTH) {
        res.status(400).json({ error: 'Ukuran gambar terlalu besar. Maksimal 10 MB.' });
        return;
      }

      const ai = getGeminiClient(req);

      const userPromptParts = [
        'Analisis gambar ini secara objektif, jujur, dan mendalam sebagai kurator fotografi dan prompt engineer senior.',
        'Evaluasi 5 dimensi wajib dengan urutan tepat berikut:',
        '1. Komposisi & Framing',
        '2. Pencahayaan & Eksposur',
        '3. Warna & Harmoni',
        '4. Ketajaman & Kualitas Teknis',
        '5. Daya Tarik Visual & Konsep',
        'Berikan nilai yang realistis dan kritis (jangan selalu memberi nilai tinggi jika ada kekurangan teknis, blur, noise, cropping janggal, atau pencahayaan datar).',
        `Target generator prompt: ${targetModel.toUpperCase()} — ${TARGET_MODEL_GUIDANCE[targetModel]}`,
        `Gaya kepadatan prompt: ${detailLevel.toUpperCase()} — ${DETAIL_LEVEL_GUIDANCE[detailLevel]}`,
        aspectRatio ? `Rasio aspek gambar asli: ${aspectRatio}.` : '',
        userNote ? `Catatan tambahan dari pengguna: "${userNote}".` : '',
        'Pastikan seluruh penjelasan, judul, kategori, ringkasan, observasi, saran, kekuatan, perbaikan, dan elemen terbaca ditulis dalam Bahasa Indonesia yang alami dan tajam.',
        'Untuk objek prompts, sediakan versi Bahasa Inggris dan Bahasa Indonesia secara lengkap (prompt utama, prompt disempurnakan, prompt ringkas, dan negative prompt).',
        'Untuk colorPalette, ekstrak tepat 5 warna dominan yang paling mewakili gambar dengan kode hex #RRGGBB yang akurat.',
      ].filter(Boolean);

      const startedAt = Date.now();
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Anda adalah kurator visual, kritikus fotografi profesional, dan arsitek prompt AI berbahasa Indonesia. Tugas Anda membaca elemen gambar secara presisi, menilai kualitasnya dengan jujur dan konstruktif tanpa basa-basi, lalu menerjemahkannya menjadi prompt siap pakai untuk generator gambar AI.',
          input: [
            {
              type: 'image',
              mime_type: mimeType,
              data: imageBase64,
            },
            {
              type: 'text',
              text: userPromptParts.join('\n'),
            },
          ],
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: ANALYSIS_RESPONSE_SCHEMA,
          },
          store: false,
        }),
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Respon analisis kosong dari server AI. Silakan coba ulangi.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      const scores = Array.isArray(parsed.scores)
        ? parsed.scores.slice(0, 5).map((item: Record<string, unknown>) => ({
            dimension: String(item.dimension ?? ''),
            score: sanitizeScore(item.score),
            observation: String(item.observation ?? ''),
            suggestion: String(item.suggestion ?? ''),
          }))
        : [];

      const computedAverage =
        scores.length > 0
          ? Math.round(
              scores.reduce((acc: number, s: { score: number }) => acc + s.score, 0) /
                scores.length,
            )
          : sanitizeScore(parsed.overallScore);

      const overallScore =
        Math.abs(sanitizeScore(parsed.overallScore) - computedAverage) <= 8
          ? sanitizeScore(parsed.overallScore)
          : computedAverage;

      const result = {
        title: String(parsed.title ?? 'Analisis Gambar'),
        category: String(parsed.category ?? 'Visual Umum'),
        summary: String(parsed.summary ?? ''),
        overallScore,
        gradeLabel: deriveGradeLabel(overallScore),
        scores,
        visualBreakdown: {
          subject: String(parsed.visualBreakdown?.subject ?? '-'),
          setting: String(parsed.visualBreakdown?.setting ?? '-'),
          lighting: String(parsed.visualBreakdown?.lighting ?? '-'),
          camera: String(parsed.visualBreakdown?.camera ?? '-'),
          mood: String(parsed.visualBreakdown?.mood ?? '-'),
          style: String(parsed.visualBreakdown?.style ?? '-'),
          colorPalette: Array.isArray(parsed.visualBreakdown?.colorPalette)
            ? parsed.visualBreakdown.colorPalette
                .slice(0, 5)
                .map((c: Record<string, unknown>) => ({
                  hex: normalizeHex(String(c.hex ?? '#71717A')),
                  name: String(c.name ?? 'Netral'),
                }))
            : [],
        },
        strengths: Array.isArray(parsed.strengths)
          ? parsed.strengths.slice(0, 4).map((s: unknown) => String(s))
          : [],
        improvements: Array.isArray(parsed.improvements)
          ? parsed.improvements.slice(0, 4).map((s: unknown) => String(s))
          : [],
        prompts: {
          mainEnglish: String(parsed.prompts?.mainEnglish ?? ''),
          mainIndonesian: String(parsed.prompts?.mainIndonesian ?? ''),
          enhancedEnglish: String(parsed.prompts?.enhancedEnglish ?? ''),
          enhancedIndonesian: String(parsed.prompts?.enhancedIndonesian ?? ''),
          shortEnglish: String(parsed.prompts?.shortEnglish ?? ''),
          shortIndonesian: String(parsed.prompts?.shortIndonesian ?? ''),
          negativeEnglish: String(parsed.prompts?.negativeEnglish ?? ''),
          negativeIndonesian: String(parsed.prompts?.negativeIndonesian ?? ''),
        },
        usage: extractUsage(interaction, startedAt),
      };

      res.json(result);
    } catch (error: unknown) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/refine-prompt', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const currentEnglish =
        typeof body.currentEnglish === 'string' ? body.currentEnglish.trim().slice(0, 3000) : '';
      const currentIndonesian =
        typeof body.currentIndonesian === 'string'
          ? body.currentIndonesian.trim().slice(0, 3000)
          : '';
      const instruction =
        typeof body.instruction === 'string' ? body.instruction.trim().slice(0, 500) : '';
      const targetModel =
        typeof body.targetModel === 'string' && body.targetModel in TARGET_MODEL_GUIDANCE
          ? body.targetModel
          : 'universal';

      if (!instruction || (!currentEnglish && !currentIndonesian)) {
        res.status(400).json({ error: 'Masukkan instruksi penyempurnaan terlebih dahulu.' });
        return;
      }

      const ai = getGeminiClient(req);

      const startedAt = Date.now();
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Anda adalah prompt engineer senior untuk generator gambar AI. Tugas Anda merevisi prompt secara presisi sesuai instruksi pengguna tanpa menghilangkan koherensi subjek dan pencahayaan.',
          input: [
            `Prompt Bahasa Inggris saat ini:\n${currentEnglish}`,
            `Prompt Bahasa Indonesia saat ini:\n${currentIndonesian}`,
            `Target generator: ${targetModel.toUpperCase()} — ${TARGET_MODEL_GUIDANCE[targetModel]}`,
            `Instruksi penyesuaian pengguna: "${instruction}"`,
            'Kembalikan versi Inggris, versi Indonesia, dan ringkasan perubahan singkat (1 kalimat Bahasa Indonesia).',
          ].join('\n\n'),
          generation_config: {
            thinking_level: 'minimal',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: REFINE_RESPONSE_SCHEMA,
          },
          store: false,
        }),
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gagal menerima revisi prompt dari server AI.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        englishPrompt: String(parsed.englishPrompt ?? currentEnglish),
        indonesianPrompt: String(parsed.indonesianPrompt ?? currentIndonesian),
        changeSummary: String(parsed.changeSummary ?? 'Prompt berhasil disesuaikan.'),
        usage: extractUsage(interaction, startedAt),
      });
    } catch (error: unknown) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/analyze-material', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const fileBase64 = typeof body.fileBase64 === 'string' ? body.fileBase64.trim() : '';
      const fileName =
        typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 180) : 'materi';
      const rawExt = typeof body.fileExt === 'string' ? body.fileExt.trim().toLowerCase() : '';
      const fileExt = rawExt || (fileName.match(/\.[^./\\]*$/)?.[0] ?? '').replace(/^\./, '').toLowerCase();
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
      const promptGoal =
        typeof body.promptGoal === 'string' && body.promptGoal in MATERIAL_GOAL_GUIDANCE
          ? body.promptGoal
          : 'comprehensive';
      const targetModel =
        typeof body.targetModel === 'string' && body.targetModel in TARGET_MODEL_GUIDANCE
          ? body.targetModel
          : 'universal';
      const userNote =
        typeof body.userNote === 'string' ? body.userNote.trim().slice(0, 600) : '';

      if (!fileBase64) {
        res.status(400).json({ error: 'Berkas materi tidak ditemukan.' });
        return;
      }

      if (fileBase64.length > MAX_MATERIAL_BASE64_LENGTH) {
        res.status(400).json({ error: 'Ukuran berkas terlalu besar. Maksimal 15 MB.' });
        return;
      }

      const buffer = Buffer.from(fileBase64, 'base64');
      const isImage =
        ['jpg', 'jpeg', 'png', 'webp'].includes(fileExt) || ALLOWED_MIME_TYPES.has(mimeType);
      const isPdf = fileExt === 'pdf' || mimeType === 'application/pdf';
      const isDocx =
        fileExt === 'docx' ||
        mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      const isDoc = fileExt === 'doc' || mimeType === 'application/msword';
      const isPptx =
        fileExt === 'pptx' ||
        mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
      const isPpt = fileExt === 'ppt' || mimeType === 'application/vnd.ms-powerpoint';

      if (!isImage && !isPdf && !isDocx && !isDoc && !isPptx && !isPpt) {
        res.status(400).json({
          error:
            'Format berkas belum didukung. Gunakan dokumen .doc, .docx, .pdf, .ppt, .pptx, atau gambar .jpg, .png, .webp.',
        });
        return;
      }

      const inputBlocks: Array<
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'document'; mime_type: string; data: string }
        | { type: 'text'; text: string }
      > = [];

      if (isImage) {
        const resolvedMime =
          mimeType === 'image/png' || mimeType === 'image/webp' ? mimeType : 'image/jpeg';
        inputBlocks.push({
          type: 'image',
          mime_type: resolvedMime,
          data: fileBase64,
        });
      } else if (isPdf) {
        inputBlocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: fileBase64,
        });
      } else {
        let extracted = '';
        try {
          if (isDocx) {
            extracted = await extractDocxText(buffer);
          } else if (isDoc) {
            extracted = await extractDocText(buffer);
          } else if (isPptx) {
            extracted = await extractPptxText(buffer);
          } else if (isPpt) {
            extracted = extractLegacyPptText(buffer);
          }
        } catch {
          res.status(400).json({
            error: `Berkas "${fileName}" gagal diekstrak. Pastikan berkas tidak terenkripsi atau coba simpan ulang sebagai .docx, .pptx, atau .pdf.`,
          });
          return;
        }

        if (!extracted || extracted.length < 10) {
          res.status(400).json({
            error: `Tidak ditemukan teks yang dapat dibaca pada "${fileName}". Jika dokumen berisi gambar pindaian atau format lama terkompresi, konversikan ke .pdf atau .jpg lalu unggah kembali.`,
          });
          return;
        }

        inputBlocks.push({
          type: 'text',
          text: `Isi teks yang diekstrak dari dokumen "${fileName}" (.${fileExt}):\n\n${extracted}`,
        });
      }

      const instructionParts = [
        `Bacalah materi dari berkas "${fileName}" ini secara teliti, pahami topik, struktur, fakta penting, istilah kunci, serta pesan utamanya.`,
        `Tujuan prompt yang diminta: ${promptGoal.toUpperCase()} — ${MATERIAL_GOAL_GUIDANCE[promptGoal]}`,
        `Target generator visual (khusus untuk prompt visual/infografis): ${targetModel.toUpperCase()} — ${TARGET_MODEL_GUIDANCE[targetModel]}`,
        userNote ? `Catatan tambahan dari pengguna: "${userNote}".` : '',
        'Pastikan seluruh judul, jenis dokumen, audiens, ringkasan, poin utama, konsep kunci, dan ide visual ditulis dalam Bahasa Indonesia yang jelas dan rapi.',
        'Untuk seluruh bagian prompts, sediakan versi Bahasa Indonesia yang alami, tajam, dan siap langsung disalin sebagai prompt utama, serta versi Bahasa Inggris yang setara.',
        'Jangan mengarang fakta di luar materi yang ada di berkas; fokus pada substansi nyata yang terbaca.',
      ].filter(Boolean);

      inputBlocks.push({
        type: 'text',
        text: instructionParts.join('\n'),
      });

      const ai = getGeminiClient(req);
      const startedAt = Date.now();
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Anda adalah analis materi ajar, kurator konten, dan perancang prompt AI senior berbahasa Indonesia. Tugas Anda membaca dokumen materi (.doc, .docx, .pdf, .ppt, .pptx) atau gambar (.jpg, .png, .webp), menyarikan inti materinya secara akurat, lalu mengubahnya menjadi prompt siap pakai yang terstruktur dan efektif.',
          input: inputBlocks,
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: MATERIAL_RESPONSE_SCHEMA,
          },
          store: false,
        }),
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Respon pembacaan materi kosong dari server AI. Silakan coba ulangi.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        title: String(parsed.title ?? fileName),
        documentType: String(parsed.documentType ?? 'Dokumen Materi'),
        audience: String(parsed.audience ?? 'Umum'),
        summary: String(parsed.summary ?? ''),
        keyPoints: Array.isArray(parsed.keyPoints)
          ? parsed.keyPoints.slice(0, 8).map((p: unknown) => String(p))
          : [],
        concepts: Array.isArray(parsed.concepts)
          ? parsed.concepts.slice(0, 10).map((c: unknown) => String(c))
          : [],
        visualSuggestions: Array.isArray(parsed.visualSuggestions)
          ? parsed.visualSuggestions.slice(0, 4).map((v: Record<string, unknown>) => ({
              title: String(v.title ?? 'Ide Visual'),
              description: String(v.description ?? ''),
            }))
          : [],
        prompts: {
          mainIndonesian: String(parsed.prompts?.mainIndonesian ?? ''),
          mainEnglish: String(parsed.prompts?.mainEnglish ?? ''),
          visualIndonesian: String(parsed.prompts?.visualIndonesian ?? ''),
          visualEnglish: String(parsed.prompts?.visualEnglish ?? ''),
          teachingIndonesian: String(parsed.prompts?.teachingIndonesian ?? ''),
          teachingEnglish: String(parsed.prompts?.teachingEnglish ?? ''),
          shortIndonesian: String(parsed.prompts?.shortIndonesian ?? ''),
          shortEnglish: String(parsed.prompts?.shortEnglish ?? ''),
          negativeIndonesian: String(parsed.prompts?.negativeIndonesian ?? ''),
          negativeEnglish: String(parsed.prompts?.negativeEnglish ?? ''),
        },
        usage: extractUsage(interaction, startedAt),
      });
    } catch (error: unknown) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  const VIDEO_MODEL_GUIDANCE: Record<string, string> = {
    universal:
      'Format prompt video naratif lengkap yang jelas: subjek konsisten, aksi bertahap sesuai durasi detik, gerak kamera, pencahayaan, suasana, dan audio/narasi.',
    veo: 'Format Veo: paragraf sinematik terarah dengan detail lensa, gerak kamera halus, pencahayaan atmosferik, aksi spesifik tiap beat waktu, serta petunjuk suara lingkungan/dialog alami.',
    kling:
      'Format Kling / Runway: fokus pada kontinuitas identitas subjek, pergerakan fisik natural dan stabil, deskripsi kamera ringkas namun presisi, hindari terlalu banyak pergantian subjek dalam satu klip.',
    sora: 'Format Sora: deskripsi adegan sinematik imersif dengan detail ruang, fisika gerakan yang realistis, kontinuitas kostum/latar, ritme temporal jelas, dan mood visual yang konsisten.',
  };

  const VIDEO_SCENE_SCHEMA = {
    type: 'object',
    properties: {
      sceneNumber: { type: 'integer', description: 'Nomor urut scene mulai dari 1.' },
      title: { type: 'string', description: 'Judul singkat scene (maksimal 6 kata, Bahasa Indonesia).' },
      recommendedSeconds: {
        type: 'integer',
        description: 'Rekomendasi durasi ideal scene dalam detik (bilangan bulat antara 3 hingga 15).',
      },
      shotType: {
        type: 'string',
        description: 'Jenis shot kamera, mis. Wide Shot, Medium Shot, Close-Up, Over-the-Shoulder.',
      },
      cameraMovement: {
        type: 'string',
        description: 'Gerakan kamera dan temponya dalam Bahasa Indonesia sesuai durasi detik scene.',
      },
      actionTiming: {
        type: 'string',
        description:
          'Rincian pembagian waktu aksi yang tepat menjumlahkan durasi detik scene, mis. "0–2 dtk: ..., 2–6 dtk: ...".',
      },
      narrationIndonesian: {
        type: 'string',
        description: 'Saran voice-over/narasi singkat dalam Bahasa Indonesia yang pas dibacakan sesuai durasi detik scene.',
      },
      narrationEnglish: {
        type: 'string',
        description: 'Versi Bahasa Inggris narasi/voice-over yang setara.',
      },
      promptIndonesian: {
        type: 'string',
        description:
          'Prompt video lengkap siap pakai dalam Bahasa Indonesia yang menggabungkan konsistensi visual gambar dengan isi materi scene serta memperhitungkan durasi detik secara eksplisit.',
      },
      promptEnglish: {
        type: 'string',
        description: 'Versi Bahasa Inggris yang setara dari prompt video scene ini.',
      },
      transition: {
        type: 'string',
        description: 'Transisi menuju scene berikutnya, mis. Cut halus, Dissolve lembut, Match cut.',
      },
    },
    required: [
      'sceneNumber',
      'title',
      'recommendedSeconds',
      'shotType',
      'cameraMovement',
      'actionTiming',
      'narrationIndonesian',
      'narrationEnglish',
      'promptIndonesian',
      'promptEnglish',
      'transition',
    ],
  };

  const VIDEO_STORYBOARD_SCHEMA = {
    type: 'object',
    properties: {
      title: { type: 'string', description: 'Judul storyboard video dalam Bahasa Indonesia.' },
      summary: { type: 'string', description: 'Ringkasan alur video (2 kalimat Bahasa Indonesia).' },
      visualAnchor: {
        type: 'string',
        description:
          'Panduan konsistensi karakter, kostum, gaya visual, dan palet warna yang wajib dijaga di semua scene.',
      },
      musicMood: {
        type: 'string',
        description: 'Rekomendasi gaya musik latar & efek suara dalam 1 kalimat.',
      },
      scenes: {
        type: 'array',
        description: 'Daftar scene berurutan sesuai jumlah scene yang diminta.',
        items: VIDEO_SCENE_SCHEMA,
      },
    },
    required: ['title', 'summary', 'visualAnchor', 'musicMood', 'scenes'],
  };

  function clampDuration(value: unknown, fallback = 6): number {
    const num = typeof value === 'number' ? Math.round(value) : Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(2, Math.min(20, num));
  }

  function clampSceneCount(value: unknown, fallback = 4): number {
    const num = typeof value === 'number' ? Math.round(value) : Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(2, Math.min(10, num));
  }

  const LOCATION_RESPONSE_SCHEMA = {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        description: 'Judul singkat lokasi atau tempat kejadian (Bahasa Indonesia, maks 7 kata).',
      },
      category: {
        type: 'string',
        description:
          'Kategori lokasi, mis. Interior Kelas, Ruang Studio, Kafe, Jalan Kota, Pantai, Pegunungan, Arsitektur Modern, atau Laboratorium.',
      },
      summary: {
        type: 'string',
        description: 'Ringkasan pembacaan ruang, atmosfer, dan potensi visual lokasi (2–3 kalimat Bahasa Indonesia).',
      },
      details: {
        type: 'object',
        properties: {
          settingType: { type: 'string', description: 'Jenis ruang (Indoor/Outdoor/Semi-outdoor dan fungsinya).' },
          architectureOrNature: { type: 'string', description: 'Struktur bangunan, dinding, lantai, furnitur, atau elemen alam utama.' },
          timeOfDay: { type: 'string', description: 'Perkiraan waktu (pagi, siang, golden hour, senja/blue hour, malam).' },
          lighting: { type: 'string', description: 'Sumber cahaya, arah, kualitas bayangan, dan suhu warna.' },
          weatherAndAtmosphere: { type: 'string', description: 'Cuaca, kondisi udara, suasana, dan nuansa emosional ruang.' },
          keyProps: { type: 'string', description: 'Properti, benda penting, atau tekstur detail khas di lokasi.' },
          cameraPerspective: { type: 'string', description: 'Sudut kamera, ketinggian eye-level/wide, kedalaman ruang.' },
          colorPalette: {
            type: 'array',
            description: '5 warna dominan lokasi dengan kode hex valid #RRGGBB.',
            items: {
              type: 'object',
              properties: {
                hex: { type: 'string', description: 'Kode warna hex #RRGGBB.' },
                name: { type: 'string', description: 'Nama warna singkat Bahasa Indonesia.' },
              },
              required: ['hex', 'name'],
            },
          },
        },
        required: [
          'settingType',
          'architectureOrNature',
          'timeOfDay',
          'lighting',
          'weatherAndAtmosphere',
          'keyProps',
          'cameraPerspective',
          'colorPalette',
        ],
      },
      prompts: {
        type: 'object',
        properties: {
          mainEnglish: { type: 'string', description: 'Prompt lokasi lengkap Bahasa Inggris (tanpa mengunci karakter manusia).' },
          mainIndonesian: { type: 'string', description: 'Prompt lokasi lengkap Bahasa Indonesia (tanpa mengunci karakter manusia).' },
          enhancedEnglish: { type: 'string', description: 'Versi prompt lokasi Bahasa Inggris yang disempurnakan dan lebih sinematik.' },
          enhancedIndonesian: { type: 'string', description: 'Versi prompt lokasi Bahasa Indonesia yang disempurnakan dan lebih sinematik.' },
          shortEnglish: { type: 'string', description: 'Prompt lokasi ringkas 1 kalimat Bahasa Inggris.' },
          shortIndonesian: { type: 'string', description: 'Prompt lokasi ringkas 1 kalimat Bahasa Indonesia.' },
          negativeEnglish: { type: 'string', description: 'Negative prompt Bahasa Inggris untuk menjaga ruang rapi dan konsisten.' },
          negativeIndonesian: { type: 'string', description: 'Negative prompt Bahasa Indonesia.' },
        },
        required: [
          'mainEnglish',
          'mainIndonesian',
          'enhancedEnglish',
          'enhancedIndonesian',
          'shortEnglish',
          'shortIndonesian',
          'negativeEnglish',
          'negativeIndonesian',
        ],
      },
    },
    required: ['title', 'category', 'summary', 'details', 'prompts'],
  };

  app.post('/api/analyze-location', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      const targetModel =
        typeof body.targetModel === 'string' && body.targetModel in TARGET_MODEL_GUIDANCE
          ? body.targetModel
          : 'universal';
      const detailLevel =
        typeof body.detailLevel === 'string' && body.detailLevel in DETAIL_LEVEL_GUIDANCE
          ? body.detailLevel
          : 'detailed';
      const userNote =
        typeof body.userNote === 'string' ? body.userNote.trim().slice(0, 500) : '';
      const aspectRatio =
        typeof body.aspectRatio === 'string' ? body.aspectRatio.trim().slice(0, 16) : '';

      if (!imageBase64) {
        res.status(400).json({ error: 'Data gambar lokasi tidak ditemukan.' });
        return;
      }

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res
          .status(400)
          .json({ error: 'Format gambar tidak didukung. Gunakan PNG, JPG, atau WEBP.' });
        return;
      }

      if (imageBase64.length > MAX_BASE64_LENGTH) {
        res.status(400).json({ error: 'Ukuran gambar terlalu besar. Maksimal 10 MB.' });
        return;
      }

      const ai = getGeminiClient(req);

      const promptParts = [
        'Bacalah gambar ini khusus sebagai REFERENSI LOKASI / TEMPAT KEJADIAN (latar/setting) untuk kebutuhan produksi gambar dan video AI.',
        'Fokus pada ruang, arsitektur atau alam, tata letak, properti penting, arah pencahayaan, waktu hari, cuaca/atmosfer, perspektif kamera, dan palet warna dominan.',
        'Saat menulis prompt lokasi, fokus pada lingkungan tempat kejadian agar dapat dengan mudah dipasangkan bersama karakter apa pun di Prompt Video (abaikan atau netralkan sosok manusia sementara jika ada).',
        `Target generator: ${targetModel.toUpperCase()} — ${TARGET_MODEL_GUIDANCE[targetModel]}`,
        `Gaya kepadatan prompt: ${detailLevel.toUpperCase()} — ${DETAIL_LEVEL_GUIDANCE[detailLevel]}`,
        aspectRatio ? `Rasio aspek gambar asli: ${aspectRatio}.` : '',
        userNote ? `Catatan tambahan dari pengguna: "${userNote}".` : '',
        'Pastikan seluruh judul, kategori, ringkasan, dan detail lokasi ditulis dalam Bahasa Indonesia yang jelas dan rapi.',
        'Untuk prompts, sediakan versi Bahasa Indonesia yang alami dan versi Bahasa Inggris yang setara.',
      ].filter(Boolean);

      const startedAt = Date.now();
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Anda adalah location scout, production designer, dan prompt engineer profesional berbahasa Indonesia. Tugas Anda membaca foto lokasi/latar secara presisi dan mengubahnya menjadi prompt latar siap pakai untuk produksi gambar dan video AI.',
          input: [
            {
              type: 'image',
              mime_type: mimeType,
              data: imageBase64,
            },
            {
              type: 'text',
              text: promptParts.join('\n'),
            },
          ],
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: LOCATION_RESPONSE_SCHEMA,
          },
          store: false,
        }),
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Respon pembacaan lokasi kosong dari server AI. Silakan coba ulangi.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        title: String(parsed.title ?? 'Referensi Lokasi'),
        category: String(parsed.category ?? 'Lokasi Umum'),
        summary: String(parsed.summary ?? ''),
        details: {
          settingType: String(parsed.details?.settingType ?? '-'),
          architectureOrNature: String(parsed.details?.architectureOrNature ?? '-'),
          timeOfDay: String(parsed.details?.timeOfDay ?? '-'),
          lighting: String(parsed.details?.lighting ?? '-'),
          weatherAndAtmosphere: String(parsed.details?.weatherAndAtmosphere ?? '-'),
          keyProps: String(parsed.details?.keyProps ?? '-'),
          cameraPerspective: String(parsed.details?.cameraPerspective ?? '-'),
          colorPalette: Array.isArray(parsed.details?.colorPalette)
            ? parsed.details.colorPalette
                .slice(0, 5)
                .map((c: Record<string, unknown>) => ({
                  hex: normalizeHex(String(c.hex ?? '#71717A')),
                  name: String(c.name ?? 'Netral'),
                }))
            : [],
        },
        prompts: {
          mainEnglish: String(parsed.prompts?.mainEnglish ?? ''),
          mainIndonesian: String(parsed.prompts?.mainIndonesian ?? ''),
          enhancedEnglish: String(parsed.prompts?.enhancedEnglish ?? ''),
          enhancedIndonesian: String(parsed.prompts?.enhancedIndonesian ?? ''),
          shortEnglish: String(parsed.prompts?.shortEnglish ?? ''),
          shortIndonesian: String(parsed.prompts?.shortIndonesian ?? ''),
          negativeEnglish: String(parsed.prompts?.negativeEnglish ?? ''),
          negativeIndonesian: String(parsed.prompts?.negativeIndonesian ?? ''),
        },
        usage: extractUsage(interaction, startedAt),
      });
    } catch (error: unknown) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/generate-video-prompts', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const imagePrompt =
        typeof body.imagePrompt === 'string' ? body.imagePrompt.trim().slice(0, 6000) : '';
      const rawSupporting = Array.isArray(body.supportingCharacters)
        ? body.supportingCharacters
        : [];
      const supportingCharacters: Array<{ role: string; prompt: string }> = rawSupporting
        .slice(0, 6)
        .map((c: Record<string, unknown>, idx: number) => ({
          role: String(c?.role ?? `Karakter Pendukung ${idx + 1}`).trim().slice(0, 120),
          prompt: String(c?.prompt ?? '').trim().slice(0, 2500),
        }))
        .filter((c: { role: string; prompt: string }) => c.prompt.length > 0);
      const locationPrompt =
        typeof body.locationPrompt === 'string' ? body.locationPrompt.trim().slice(0, 4000) : '';
      const locationTitle =
        typeof body.locationTitle === 'string' ? body.locationTitle.trim().slice(0, 200) : '';
      const materialTitle =
        typeof body.materialTitle === 'string' ? body.materialTitle.trim().slice(0, 200) : '';
      const materialText =
        typeof body.materialText === 'string' ? body.materialText.trim().slice(0, 8000) : '';
      const sceneCount = clampSceneCount(body.sceneCount, 4);
      const targetModel =
        typeof body.targetModel === 'string' && body.targetModel in VIDEO_MODEL_GUIDANCE
          ? body.targetModel
          : 'universal';
      const aspectRatio =
        typeof body.aspectRatio === 'string' && ['16:9', '9:16', '1:1', '4:5'].includes(body.aspectRatio)
          ? body.aspectRatio
          : '16:9';
      const userNote =
        typeof body.userNote === 'string' ? body.userNote.trim().slice(0, 600) : '';

      if (
        !imagePrompt &&
        supportingCharacters.length === 0 &&
        !locationPrompt &&
        !materialText
      ) {
        res.status(400).json({
          error: 'Isi minimal satu acuan karakter, lokasi, atau materi terlebih dahulu.',
        });
        return;
      }

      const ai = getGeminiClient(req);

      const supportingBlock =
        supportingCharacters.length > 0
          ? `KARAKTER PENDUKUNG:\n${supportingCharacters
              .map((c, idx) => `${idx + 1}. ${c.role}: ${c.prompt}`)
              .join('\n')}`
          : '';

      const promptLines = [
        `Susun tepat ${sceneCount} scene prompt video yang koheren dengan menggabungkan acuan karakter, lokasi/tempat kejadian, dan isi materi berikut.`,
        imagePrompt
          ? `TOKOH UTAMA / KARAKTER UTAMA (acuan konsistensi visual utama):\n${imagePrompt}`
          : 'TOKOH UTAMA: (tidak diberikan — bangun subjek sesuai materi/karakter pendukung).',
        supportingBlock,
        locationPrompt
          ? `LOKASI / TEMPAT KEJADIAN (${locationTitle || 'Referensi Lokasi'}):\n${locationPrompt}`
          : 'LOKASI / TEMPAT KEJADIAN: (dikosongkan — tentukan latar yang paling relevan dan konsisten dengan karakter serta materi).',
        materialText
          ? `MATERI / KONTEN (${materialTitle || 'Sumber Materi'}):\n${materialText}`
          : 'MATERI / KONTEN: (tidak diberikan — kembangkan alur visual sinematik berdasarkan karakter dan lokasi).',
        `JUMLAH SCENE WAJIB: Tepat ${sceneCount} scene (sceneNumber 1 hingga ${sceneCount}). Pastikan alur naratif pembukaan, inti materi, dan penutup menyesuaikan tepat ${sceneCount} scene.`,
        `REKOMENDASI DURASI: Untuk setiap scene, berikan recommendedSeconds (antara 3 hingga 15 detik) yang realistis sesuai kepadatan aksi dan kalimat narasi (~2 kata per detik untuk Bahasa Indonesia).`,
        `RASIO VIDEO: ${aspectRatio}.`,
        `TARGET GENERATOR VIDEO: ${targetModel.toUpperCase()} — ${VIDEO_MODEL_GUIDANCE[targetModel]}`,
        userNote ? `Catatan tambahan dari pengguna: "${userNote}".` : '',
        'Pada setiap scene, pastikan tokoh utama (serta karakter pendukung bila ada) dan lokasi tempat kejadian muncul secara konsisten sementara pesan materi mengalir runtut dari scene pertama hingga terakhir.',
        'Pada promptIndonesian dan promptEnglish, sebutkan durasi detik serta fokus visual utama adegan.',
      ].filter(Boolean);

      const startedAt = Date.now();
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Anda adalah sutradara video edukasi, storyboard artist, dan prompt engineer video AI berbahasa Indonesia. Tugas Anda menggabungkan prompt karakter utama, karakter pendukung, lokasi/tempat kejadian, dan isi materi menjadi rangkaian prompt video per scene yang siap pakai dengan rekomendasi durasi detik presisi.',
          input: promptLines.join('\n\n'),
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: VIDEO_STORYBOARD_SCHEMA,
          },
          store: false,
        }),
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Respon storyboard kosong dari server AI. Silakan coba lagi.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes.slice(0, sceneCount) : [];
      const scenes = rawScenes.map((s: Record<string, unknown>, idx: number) => {
        const rec = clampDuration(s.recommendedSeconds, 6);
        return {
          sceneNumber: idx + 1,
          title: String(s.title ?? `Scene ${idx + 1}`),
          durationSeconds: rec,
          recommendedSeconds: rec,
          shotType: String(s.shotType ?? 'Medium Shot'),
          cameraMovement: String(s.cameraMovement ?? ''),
          actionTiming: String(s.actionTiming ?? ''),
          narrationIndonesian: String(s.narrationIndonesian ?? ''),
          narrationEnglish: String(s.narrationEnglish ?? ''),
          promptIndonesian: String(s.promptIndonesian ?? ''),
          promptEnglish: String(s.promptEnglish ?? ''),
          transition: String(s.transition ?? 'Cut halus'),
        };
      });

      res.json({
        title: String(parsed.title ?? 'Storyboard Video'),
        summary: String(parsed.summary ?? ''),
        visualAnchor: String(parsed.visualAnchor ?? ''),
        musicMood: String(parsed.musicMood ?? ''),
        scenes,
        usage: extractUsage(interaction, startedAt),
      });
    } catch (error: unknown) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/adjust-video-scene', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const scene = body.scene ?? {};
      const newDuration = clampDuration(body.durationSeconds, 6);
      const totalScenes = clampSceneCount(body.totalScenes, 4);
      const imagePrompt =
        typeof body.imagePrompt === 'string' ? body.imagePrompt.trim().slice(0, 4000) : '';
      const locationPrompt =
        typeof body.locationPrompt === 'string' ? body.locationPrompt.trim().slice(0, 3000) : '';
      const materialText =
        typeof body.materialText === 'string' ? body.materialText.trim().slice(0, 4000) : '';
      const visualAnchor =
        typeof body.visualAnchor === 'string' ? body.visualAnchor.trim().slice(0, 1500) : '';
      const targetModel =
        typeof body.targetModel === 'string' && body.targetModel in VIDEO_MODEL_GUIDANCE
          ? body.targetModel
          : 'universal';
      const aspectRatio =
        typeof body.aspectRatio === 'string' && ['16:9', '9:16', '1:1', '4:5'].includes(body.aspectRatio)
          ? body.aspectRatio
          : '16:9';

      const sceneNumber = Math.max(1, Number(scene.sceneNumber) || 1);
      const currentTitle = typeof scene.title === 'string' ? scene.title : `Scene ${sceneNumber}`;
      const currentPromptId =
        typeof scene.promptIndonesian === 'string' ? scene.promptIndonesian.slice(0, 3000) : '';
      const currentPromptEn =
        typeof scene.promptEnglish === 'string' ? scene.promptEnglish.slice(0, 3000) : '';
      const currentNarration =
        typeof scene.narrationIndonesian === 'string'
          ? scene.narrationIndonesian.slice(0, 1000)
          : '';
      const currentDuration = clampDuration(scene.durationSeconds, 6);

      if (!currentPromptId && !currentPromptEn) {
        res.status(400).json({ error: 'Data scene tidak lengkap untuk disesuaikan.' });
        return;
      }

      const ai = getGeminiClient(req);

      const promptLines = [
        `Sesuaikan Scene ${sceneNumber} dari total ${totalScenes} scene agar tepat cocok untuk durasi BARU: ${newDuration} detik (sebelumnya ${currentDuration} detik).`,
        `Judul scene: ${currentTitle}`,
        visualAnchor ? `Panduan konsistensi visual (visualAnchor): ${visualAnchor}` : '',
        imagePrompt ? `Ringkasan acuan karakter: ${imagePrompt}` : '',
        locationPrompt ? `Acuan lokasi: ${locationPrompt}` : '',
        materialText ? `Konteks materi: ${materialText}` : '',
        `Prompt sebelumnya (ID):\n${currentPromptId}`,
        `Prompt sebelumnya (EN):\n${currentPromptEn}`,
        currentNarration ? `Narasi sebelumnya: ${currentNarration}` : '',
        `Target generator video: ${targetModel.toUpperCase()} — ${VIDEO_MODEL_GUIDANCE[targetModel]}`,
        `Rasio aspek: ${aspectRatio}.`,
        `ATURAN PENYESUAIAN DURASI (${newDuration} DETIK):`,
        newDuration <= 4
          ? '- Karena durasi sangat singkat, padatkan menjadi 1 gerakan kamera cepat/fokus tunggal dan 1 kalimat narasi sangat ringkas (maks ~8 kata).'
          : newDuration >= 9
            ? '- Karena durasi panjang, kembangkan tempo sinematik bertahap dengan 2–3 beat aksi berurutan, gerakan kamera perlahan yang bernapas, dan narasi lebih utuh (~2 kata per detik).'
            : '- Sesuaikan ritme aksi, tempo kamera, dan panjang narasi secara proporsional tepat untuk durasi tersebut (~2 kata per detik).',
        `Pastikan actionTiming mencantumkan rentang detik yang dimulai dari 0 dan berakhir tepat di ${newDuration} dtk (mis. "0–2 dtk: ..., 2–${newDuration} dtk: ...").`,
        'Pertahankan identitas karakter, lokasi, dan inti materi scene tetap sama. Kembalikan recommendedSeconds sesuai penilaian ideal Anda, namun sesuaikan seluruh isi prompt untuk durasi baru.',
      ].filter(Boolean);

      const startedAt = Date.now();
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Anda adalah sutradara dan editor ritme video AI. Tugas Anda menyesuaikan tempo aksi, gerak kamera, pembagian detik, narasi, serta prompt video satu scene agar pas tepat dengan durasi detik baru yang diminta pengguna.',
          input: promptLines.join('\n\n'),
          generation_config: {
            thinking_level: 'minimal',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: VIDEO_SCENE_SCHEMA,
          },
          store: false,
        }),
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gagal menerima penyesuaian scene dari server AI.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        sceneNumber,
        title: String(parsed.title ?? currentTitle),
        durationSeconds: newDuration,
        recommendedSeconds: clampDuration(parsed.recommendedSeconds, newDuration),
        shotType: String(parsed.shotType ?? scene.shotType ?? 'Medium Shot'),
        cameraMovement: String(parsed.cameraMovement ?? ''),
        actionTiming: String(parsed.actionTiming ?? ''),
        narrationIndonesian: String(parsed.narrationIndonesian ?? ''),
        narrationEnglish: String(parsed.narrationEnglish ?? ''),
        promptIndonesian: String(parsed.promptIndonesian ?? currentPromptId),
        promptEnglish: String(parsed.promptEnglish ?? currentPromptEn),
        transition: String(parsed.transition ?? scene.transition ?? 'Cut halus'),
        usage: extractUsage(interaction, startedAt),
      });
    } catch (error: unknown) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });
}
