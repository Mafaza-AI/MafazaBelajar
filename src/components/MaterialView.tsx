import { salinTeks } from '../utils/copy';
import { apiFetch } from '../utils/apiKey';
import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  FileImage,
  FileText,
  Loader2,
  Presentation,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { MATERIAL_GOALS, PROMPT_LANGUAGES, TARGET_MODELS } from '../data/samples';
import type {
  MaterialAnalysisResult,
  MaterialFileMeta,
  MaterialOptions,
  MaterialPrompts,
  MaterialReportTab,
  TokenUsage,
} from '../types';
import { downloadTextFile, formatBytes, MATERIAL_ACCEPT_ATTR } from '../utils/image';
import { UsageNotice } from './UsageNotice';

interface MaterialViewProps {
  meta: MaterialFileMeta | null;
  previewDataUrl: string | null;
  options: MaterialOptions;
  result: MaterialAnalysisResult | null;
  isAnalyzing: boolean;
  canReanalyze: boolean;
  errorMessage: string | null;
  onOptionsChange: (patch: Partial<MaterialOptions>) => void;
  onFileSelected: (file: File) => void;
  onAnalyze: () => void;
  onUpdatePrompts: (next: MaterialPrompts) => void;
  onOpenLightbox: (src: string, alt: string) => void;
  onReset: () => void;
}

const MATERIAL_REFINE_PRESETS = [
  'Buat lebih cocok untuk siswa SMA',
  'Ubah menjadi instruksi pembuat kuis 10 soal',
  'Tekankan gaya infografis minimalis modern',
  'Ringkas menjadi 1 paragraf padat',
];

function getFormatLabel(ext: string): string {
  switch (ext.toLowerCase()) {
    case 'pdf':
      return 'Dokumen PDF';
    case 'doc':
    case 'docx':
      return 'Dokumen Word';
    case 'ppt':
    case 'pptx':
      return 'Presentasi PPT';
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'webp':
      return 'Gambar Materi';
    default:
      return 'Berkas Materi';
  }
}

function renderFileGlyph(ext: string) {
  const normalized = ext.toLowerCase();
  if (normalized === 'ppt' || normalized === 'pptx') {
    return <Presentation className="h-6 w-6 text-[#F5C451]" />;
  }
  if (['jpg', 'jpeg', 'png', 'webp'].includes(normalized)) {
    return <FileImage className="h-6 w-6 text-[#F5C451]" />;
  }
  return <FileText className="h-6 w-6 text-[#F5C451]" />;
}

export function MaterialView({
  meta,
  previewDataUrl,
  options,
  result,
  isAnalyzing,
  canReanalyze,
  errorMessage,
  onOptionsChange,
  onFileSelected,
  onAnalyze,
  onUpdatePrompts,
  onOpenLightbox,
  onReset,
}: MaterialViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [activeTab, setActiveTab] = useState<MaterialReportTab>('prompt');
  const [promptLang, setPromptLang] = useState<'id' | 'en'>(
    options.promptLanguage === 'en' ? 'en' : 'id',
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [refineTarget, setRefineTarget] = useState<'main' | 'visual' | 'teaching'>('main');
  const [refineInput, setRefineInput] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [refineNote, setRefineNote] = useState<string | null>(null);
  const [refineUsage, setRefineUsage] = useState<TokenUsage | null>(null);
  const [refineError, setRefineError] = useState<string | null>(null);

  useEffect(() => {
    setPromptLang(options.promptLanguage === 'en' ? 'en' : 'id');
  }, [options.promptLanguage]);

  const copyText = async (key: string, text: string) => {
    try {
      await salinTeks(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const handleDownloadTxt = () => {
    if (!result || !meta) return;
    const goalLabel = MATERIAL_GOALS.find((g) => g.id === options.promptGoal)?.label ?? 'Lengkap';
    const content = [
      `MafazaBelajar — Pembaca Materi`,
      `Judul: ${result.title}`,
      `Berkas: ${meta.name} (${getFormatLabel(meta.ext)})`,
      `Jenis Materi: ${result.documentType}`,
      `Audiens: ${result.audience}`,
      `Tujuan Prompt: ${goalLabel}`,
      '',
      '=== PROMPT UTAMA (ID) ===',
      result.prompts.mainIndonesian,
      '',
      '=== PROMPT VISUAL / INFOGRAFIS (ID) ===',
      result.prompts.visualIndonesian,
      '',
      '=== PROMPT PENGEMBANGAN MATERI (ID) ===',
      result.prompts.teachingIndonesian,
      '',
      '=== PROMPT RINGKAS (ID) ===',
      result.prompts.shortIndonesian,
      '',
      '=== NEGATIVE PROMPT (ID) ===',
      result.prompts.negativeIndonesian,
      '',
      '=== PROMPT UTAMA (EN) ===',
      result.prompts.mainEnglish,
      '',
      '=== PROMPT VISUAL / INFOGRAFIS (EN) ===',
      result.prompts.visualEnglish,
      '',
      '=== RINGKASAN MATERI ===',
      result.summary,
      '',
      '=== POIN UTAMA ===',
      ...result.keyPoints.map((p, i) => `${i + 1}. ${p}`),
    ].join('\n');

    const slug = result.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    downloadTextFile(`prompt-materi-${slug || 'dokumen'}.txt`, content);
  };

  const handleRefine = async (instructionOverride?: string) => {
    if (!result) return;
    const instruction = (instructionOverride ?? refineInput).trim();
    if (!instruction || isRefining) return;

    setIsRefining(true);
    setRefineError(null);
    setRefineNote(null);

    const currentEnglish =
      refineTarget === 'visual'
        ? result.prompts.visualEnglish
        : refineTarget === 'teaching'
          ? result.prompts.teachingEnglish
          : result.prompts.mainEnglish;
    const currentIndonesian =
      refineTarget === 'visual'
        ? result.prompts.visualIndonesian
        : refineTarget === 'teaching'
          ? result.prompts.teachingIndonesian
          : result.prompts.mainIndonesian;

    try {
      const response = await apiFetch('/api/refine-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentEnglish,
          currentIndonesian,
          instruction,
          targetModel: options.targetModel,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Gagal menyesuaikan prompt.');
      }

      if (refineTarget === 'visual') {
        onUpdatePrompts({
          ...result.prompts,
          visualIndonesian: data.indonesianPrompt,
          visualEnglish: data.englishPrompt,
        });
      } else if (refineTarget === 'teaching') {
        onUpdatePrompts({
          ...result.prompts,
          teachingIndonesian: data.indonesianPrompt,
          teachingEnglish: data.englishPrompt,
        });
      } else {
        onUpdatePrompts({
          ...result.prompts,
          mainIndonesian: data.indonesianPrompt,
          mainEnglish: data.englishPrompt,
        });
      }
      setRefineNote(data.changeSummary || 'Prompt berhasil disesuaikan.');
      setRefineUsage(data.usage ?? null);
      setRefineInput('');
    } catch (err: unknown) {
      setRefineError(err instanceof Error ? err.message : 'Terjadi kesalahan saat merevisi prompt.');
    } finally {
      setIsRefining(false);
    }
  };

  if (result && meta) {
    const goalLabel = MATERIAL_GOALS.find((g) => g.id === options.promptGoal)?.label ?? 'Lengkap';
    const mainVal =
      promptLang === 'id' ? result.prompts.mainIndonesian : result.prompts.mainEnglish;
    const visualVal =
      promptLang === 'id' ? result.prompts.visualIndonesian : result.prompts.visualEnglish;
    const teachingVal =
      promptLang === 'id' ? result.prompts.teachingIndonesian : result.prompts.teachingEnglish;
    const shortVal =
      promptLang === 'id' ? result.prompts.shortIndonesian : result.prompts.shortEnglish;
    const negativeVal =
      promptLang === 'id' ? result.prompts.negativeIndonesian : result.prompts.negativeEnglish;

    const tabs: Array<{ id: MaterialReportTab; label: string }> = [
      { id: 'prompt', label: 'Prompt Siap Pakai' },
      { id: 'points', label: 'Inti Materi' },
      { id: 'visuals', label: 'Ide Visual' },
    ];

    return (
      <main className="mx-auto max-w-none px-6 py-8 lg:px-10 lg:py-12">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          <aside className="lg:col-span-4 lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
              {previewDataUrl ? (
                <button
                  type="button"
                  onClick={() => onOpenLightbox(previewDataUrl, result.title)}
                  className="block w-full bg-zinc-100 cursor-pointer"
                >
                  <img
                    src={previewDataUrl}
                    alt={result.title}
                    referrerPolicy="no-referrer"
                    className="max-h-[340px] w-full object-contain"
                  />
                </button>
              ) : (
                <div className="flex flex-col items-start gap-4 bg-zinc-50 p-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-zinc-200 bg-white">
                    {renderFileGlyph(meta.ext)}
                  </div>
                  <div className="min-w-0 w-full">
                    <p className="text-xs font-medium text-zinc-500">
                      {getFormatLabel(meta.ext)} · .{meta.ext.toUpperCase()}
                    </p>
                    <p className="mt-1 break-words font-display text-base font-semibold text-zinc-950">
                      {meta.name}
                    </p>
                    <p className="mt-1 font-mono text-xs text-zinc-500 tabular-nums">
                      {formatBytes(meta.sizeBytes)}
                    </p>
                  </div>
                </div>
              )}

              <div className="border-t border-zinc-200 px-5 py-4 space-y-2.5 text-xs">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-zinc-500">Jenis</span>
                  <span className="text-right font-medium text-zinc-900">
                    {result.documentType}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-zinc-500">Audiens</span>
                  <span className="text-right font-medium text-zinc-900">{result.audience}</span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-zinc-500">Fokus Prompt</span>
                  <span className="text-right font-medium text-zinc-900">{goalLabel}</span>
                </div>
              </div>
            </div>

            {result.concepts.length > 0 && (
              <div className="mt-6">
                <p className="text-xs font-semibold text-zinc-800 mb-2">Konsep Utama</p>
                <p className="text-xs leading-relaxed text-zinc-600">
                  {result.concepts.join(' · ')}
                </p>
              </div>
            )}

            <div className="mt-6 flex items-center gap-3 border-t border-zinc-200 pt-5">
              <button
                type="button"
                disabled={isAnalyzing || !canReanalyze}
                onClick={onAnalyze}
                title={!canReanalyze ? 'Unggah ulang dokumen untuk membaca ulang' : undefined}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
                <span>Baca Ulang</span>
              </button>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={onReset}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap cursor-pointer transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Materi Baru</span>
              </button>
            </div>
          </aside>

          <section className="lg:col-span-8">
            <div className="border-b border-zinc-200 pb-6">
              <p className="text-xs text-zinc-500">
                <span>{result.documentType}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{result.audience}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>.{meta.ext.toUpperCase()}</span>
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-zinc-950">
                {result.title}
              </h1>
              <p className="mt-4 text-[15px] leading-relaxed text-zinc-700">{result.summary}</p>
              <UsageNotice usage={result.usage} className="mt-3" />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {errorMessage}
              </div>
            )}

            <div
              className="mt-7 flex items-center gap-6 border-b border-zinc-200 overflow-x-auto"
              role="tablist"
              aria-label="Bagian hasil baca materi"
            >
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative pb-3 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active ? 'text-zinc-950' : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    {tab.label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[#F5C451]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {activeTab === 'prompt' && (
              <div className="mt-7 space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1">
                    <button
                      type="button"
                      onClick={() => setPromptLang('id')}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        promptLang === 'id'
                          ? 'bg-white text-zinc-950 shadow-sm'
                          : 'text-zinc-600 hover:text-zinc-950'
                      }`}
                    >
                      Bahasa Indonesia
                    </button>
                    <button
                      type="button"
                      onClick={() => setPromptLang('en')}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        promptLang === 'en'
                          ? 'bg-white text-zinc-950 shadow-sm'
                          : 'text-zinc-600 hover:text-zinc-950'
                      }`}
                    >
                      Bahasa Inggris
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Unduh .txt</span>
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div>
                      <h2 className="text-sm font-semibold text-zinc-950">Prompt Utama</h2>
                      <p className="text-xs text-zinc-500">
                        Disusun sesuai fokus pilihan Anda ({goalLabel}).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText('mat-main', mainVal)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5C451] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E0AE3A] whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {copiedKey === 'mat-main' ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span className="tersalin">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Salin Prompt</span>
                        </>
                      )}
                    </button>
                  </div>
                  <textarea
                    value={mainVal}
                    rows={5}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdatePrompts(
                        promptLang === 'id'
                          ? { ...result.prompts, mainIndonesian: val }
                          : { ...result.prompts, mainEnglish: val },
                      );
                    }}
                    aria-label="Prompt utama materi"
                    className="w-full rounded-xl border border-zinc-200 bg-white p-4 font-mono text-[13px] leading-relaxed text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div>
                      <h2 className="text-sm font-semibold text-zinc-950">
                        Prompt Visual &amp; Infografis
                      </h2>
                      <p className="text-xs text-zinc-500">
                        Siap dipakai untuk membuat poster, diagram, atau ilustrasi dari isi materi.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText('mat-visual', visualVal)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {copiedKey === 'mat-visual' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#F5C451]" />
                          <span className="tersalin">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                  <textarea
                    value={visualVal}
                    rows={4}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdatePrompts(
                        promptLang === 'id'
                          ? { ...result.prompts, visualIndonesian: val }
                          : { ...result.prompts, visualEnglish: val },
                      );
                    }}
                    aria-label="Prompt visual dan infografis"
                    className="w-full rounded-xl border border-zinc-200 bg-white p-4 font-mono text-[13px] leading-relaxed text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div>
                      <h2 className="text-sm font-semibold text-zinc-950">
                        Prompt Pengembangan Materi
                      </h2>
                      <p className="text-xs text-zinc-500">
                        Untuk meminta AI membuat modul ajar, ringkasan, skrip, atau soal latihan.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText('mat-teaching', teachingVal)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {copiedKey === 'mat-teaching' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#F5C451]" />
                          <span className="tersalin">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                  <textarea
                    value={teachingVal}
                    rows={4}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdatePrompts(
                        promptLang === 'id'
                          ? { ...result.prompts, teachingIndonesian: val }
                          : { ...result.prompts, teachingEnglish: val },
                      );
                    }}
                    aria-label="Prompt pengembangan materi"
                    className="w-full rounded-xl border border-zinc-200 bg-white p-4 font-mono text-[13px] leading-relaxed text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                  />
                </div>

                <div className="grid gap-6 border-t border-zinc-200 pt-6 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-semibold text-zinc-800">Prompt Ringkas</h3>
                      <button
                        type="button"
                        onClick={() => copyText('mat-short', shortVal)}
                        className="text-xs font-medium text-[#F5C451] hover:underline cursor-pointer"
                      >
                        {copiedKey === 'mat-short' ? <span className="tersalin">Tersalin</span> : 'Salin'}
                      </button>
                    </div>
                    <p className="rounded-lg border border-zinc-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-zinc-800">
                      {shortVal}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-semibold text-zinc-800">Negative Prompt</h3>
                      <button
                        type="button"
                        onClick={() => copyText('mat-neg', negativeVal)}
                        className="text-xs font-medium text-[#F5C451] hover:underline cursor-pointer"
                      >
                        {copiedKey === 'mat-neg' ? <span className="tersalin">Tersalin</span> : 'Salin'}
                      </button>
                    </div>
                    <p className="rounded-lg border border-zinc-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-zinc-600">
                      {negativeVal}
                    </p>
                  </div>
                </div>

                <div className="border-t border-zinc-200 pt-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-950">Sesuaikan Prompt</h3>
                      <p className="text-xs text-zinc-500">
                        Revisi prompt sesuai jenjang, gaya bahasa, atau kebutuhan presentasi.
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1 rounded-lg bg-zinc-200/70 p-0.5 text-xs">
                      {[
                        { id: 'main' as const, label: 'Utama' },
                        { id: 'visual' as const, label: 'Visual' },
                        { id: 'teaching' as const, label: 'Materi' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setRefineTarget(t.id)}
                          className={`rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                            refineTarget === t.id
                              ? 'bg-white text-zinc-950 shadow-sm'
                              : 'text-zinc-600 hover:text-zinc-900'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleRefine();
                    }}
                    className="flex flex-col gap-2 sm:flex-row"
                  >
                    <input
                      type="text"
                      value={refineInput}
                      onChange={(e) => setRefineInput(e.target.value)}
                      placeholder="Mis. sesuaikan bahasa untuk siswa SD kelas 5 dengan ilustrasi ceria"
                      className="flex-1 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#F5C451] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isRefining || !refineInput.trim()}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:bg-zinc-300 disabled:text-zinc-500 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {isRefining && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Sesuaikan</span>
                    </button>
                  </form>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {MATERIAL_REFINE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={isRefining}
                        onClick={() => void handleRefine(preset)}
                        className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-600 hover:border-zinc-400 hover:text-zinc-950 disabled:opacity-50 cursor-pointer transition-colors"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  {refineNote && (
                    <p className="mt-3 text-xs font-medium text-[#F5C451]">{refineNote}</p>
                  )}
                  {refineUsage && (
                    <UsageNotice
                      usage={refineUsage}
                      label="Pemakaian penyesuaian"
                      className="mt-1.5"
                    />
                  )}
                  {refineError && (
                    <p className="mt-3 text-xs font-medium text-red-700">{refineError}</p>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'points' && (
              <div className="mt-7 divide-y divide-zinc-200">
                {result.keyPoints.map((point, idx) => (
                  <div key={idx} className="flex gap-4 py-4 first:pt-0">
                    <span className="font-mono text-xs font-medium text-[#F5C451] pt-1 tabular-nums shrink-0">
                      0{idx + 1}
                    </span>
                    <p className="text-sm leading-relaxed text-zinc-800">{point}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'visuals' && (
              <div className="mt-7 divide-y divide-zinc-200">
                {result.visualSuggestions.map((idea, idx) => (
                  <div key={idx} className="py-5 first:pt-0">
                    <p className="font-mono text-xs text-zinc-400 tabular-nums">Ide 0{idx + 1}</p>
                    <h3 className="mt-1 font-display text-base font-semibold text-zinc-950">
                      {idea.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                      {idea.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-none px-6 py-10 lg:px-10 lg:py-14">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch lg:gap-12">
        <div className="flex flex-col justify-between lg:col-span-5">
          <div>
            <p className="text-xs font-medium tracking-wide text-zinc-500">
              Pembaca dokumen dan materi ajar
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.1rem,3.4vw,3.15rem)] font-bold leading-[1.09] tracking-tight text-zinc-950">
              Baca materi dari dokumen, lalu susun menjadi{' '}
              <span className="font-serif font-medium italic text-[#F5C451]">prompt</span> terarah.
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-zinc-600">
              Unggah file Word (.doc, .docx), PDF (.pdf), presentasi (.ppt, .pptx), atau foto
              materi (.jpg, .png, .webp). Isi materi akan disarikan dan diubah menjadi prompt siap
              pakai sesuai kebutuhan Anda.
            </p>
          </div>

          <div className="mt-8 space-y-6 border-t border-zinc-200 pt-7">
            <div>
              <label className="block text-xs font-semibold text-zinc-800 mb-2">
                Tujuan Prompt
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-200/70 p-1">
                {MATERIAL_GOALS.map((goal) => {
                  const active = options.promptGoal === goal.id;
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => onOptionsChange({ promptGoal: goal.id })}
                      className={`rounded-md px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-zinc-950 shadow-sm'
                          : 'text-zinc-600 hover:text-zinc-950'
                      }`}
                    >
                      {goal.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-zinc-500">
                {MATERIAL_GOALS.find((g) => g.id === options.promptGoal)?.description}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-zinc-800 mb-2">
                  Target Visual
                </label>
                <select
                  value={options.targetModel}
                  onChange={(e) =>
                    onOptionsChange({
                      targetModel: e.target.value as MaterialOptions['targetModel'],
                    })
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                >
                  {TARGET_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-800 mb-2">
                  Bahasa Output
                </label>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1">
                  {PROMPT_LANGUAGES.map((lang) => {
                    const active = options.promptLanguage === lang.id;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => onOptionsChange({ promptLanguage: lang.id })}
                        className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-zinc-950 shadow-sm'
                            : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                      >
                        {lang.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="material-note"
                className="block text-xs font-semibold text-zinc-800 mb-1.5"
              >
                Catatan Tambahan <span className="font-normal text-zinc-500">(opsional)</span>
              </label>
              <input
                id="material-note"
                type="text"
                value={options.userNote}
                onChange={(e) => onOptionsChange({ userNote: e.target.value })}
                placeholder="Mis. buatkan prompt infografis vertikal untuk siswa SMP kelas 8"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#F5C451] focus:outline-none"
              />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {errorMessage}
              </div>
            )}

            <button
              type="button"
              disabled={!meta || isAnalyzing}
              onClick={onAnalyze}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#F5C451] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E0AE3A] disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500 cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Membaca Materi...</span>
                </>
              ) : (
                <>
                  <span>Baca &amp; Buat Prompt</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:col-span-7">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={handleDrop}
            onClick={() => {
              if (!meta) inputRef.current?.click();
            }}
            className={`relative flex min-h-[380px] flex-1 flex-col items-center justify-center overflow-hidden rounded-xl border transition-colors ${
              meta
                ? 'border-zinc-200 bg-white'
                : isDragging
                  ? 'border-[#F5C451] bg-[#F5C451]/[0.04] border-dashed cursor-pointer'
                  : 'border-zinc-300 bg-white border-dashed hover:border-zinc-400 cursor-pointer'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept={MATERIAL_ACCEPT_ATTR}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFileSelected(file);
                e.target.value = '';
              }}
            />

            {meta ? (
              <div className="relative flex h-full w-full flex-col">
                <div className="relative flex flex-1 items-center justify-center bg-zinc-50 p-8">
                  {previewDataUrl ? (
                    <img
                      src={previewDataUrl}
                      alt={meta.name}
                      referrerPolicy="no-referrer"
                      className="max-h-[420px] w-full rounded-lg object-contain"
                    />
                  ) : (
                    <div className="flex max-w-md flex-col items-center text-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-zinc-200 bg-white">
                        {renderFileGlyph(meta.ext)}
                      </div>
                      <p className="mt-5 font-display text-lg font-semibold text-zinc-950 break-all">
                        {meta.name}
                      </p>
                      <p className="mt-1.5 text-sm text-zinc-500 tabular-nums">
                        {getFormatLabel(meta.ext)} · .{meta.ext.toUpperCase()} ·{' '}
                        {formatBytes(meta.sizeBytes)}
                      </p>
                    </div>
                  )}

                  {isAnalyzing && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/55 text-white backdrop-blur-[2px]">
                      <Loader2 className="h-7 w-7 animate-spin" />
                      <div className="text-center px-6">
                        <p className="text-sm font-semibold">Mengekstrak dan membaca isi materi</p>
                        <p className="mt-1 text-xs text-zinc-200">
                          Menyusun ringkasan dan merancang prompt siap pakai
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 px-5 py-3.5 bg-white">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900">{meta.name}</p>
                    <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                      {getFormatLabel(meta.ext)} · {formatBytes(meta.sizeBytes)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => inputRef.current?.click()}
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      Ganti Berkas
                    </button>
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={onReset}
                      aria-label="Hapus berkas"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900 disabled:opacity-50 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center px-8 py-16 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-700">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-5 font-display text-lg font-semibold text-zinc-950">
                  Seret berkas materi ke sini atau klik untuk memilih
                </p>
                <p className="mt-2 max-w-md text-sm text-zinc-500">
                  Mendukung dokumen Word (.doc, .docx), PDF (.pdf), Presentasi (.ppt, .pptx), dan
                  Gambar (.jpg, .png, .webp) hingga 15 MB.
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    inputRef.current?.click();
                  }}
                  className="mt-6 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-50 transition-colors cursor-pointer"
                >
                  Pilih Berkas Materi
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="mt-14 border-t border-zinc-200 pt-9">
        <h2 className="font-display text-lg font-bold tracking-tight text-zinc-950">
          Format Materi yang Didukung
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-4">
          {[
            {
              format: '.doc / .docx',
              title: 'Dokumen Word',
              desc: 'Artikel, makalah, modul ajar, atau catatan teks terstruktur.',
            },
            {
              format: '.pdf',
              title: 'Berkas PDF',
              desc: 'Buku saku, laporan, brosur, termasuk halaman bergambar dan tabel.',
            },
            {
              format: '.ppt / .pptx',
              title: 'Presentasi Slide',
              desc: 'Ringkasan isi tiap slide beserta catatan pembicara (pada .pptx).',
            },
            {
              format: '.jpg / .png / .webp',
              title: 'Foto & Gambar',
              desc: 'Foto catatan papan tulis, infografis, lembar kerja, atau poster.',
            },
          ].map((item) => (
            <div key={item.format} className="border-t border-zinc-200 pt-4">
              <p className="font-mono text-xs font-medium text-[#F5C451]">{item.format}</p>
              <h3 className="mt-1 text-sm font-semibold text-zinc-950">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
