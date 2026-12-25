import { salinTeks } from '../utils/copy';
import { apiFetch } from '../utils/apiKey';
import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Grid3X3,
  Loader2,
  Maximize2,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { TARGET_MODELS } from '../data/samples';
import type { AnalysisOptions, AnalysisResult, ImageMeta, ReportTab, TokenUsage } from '../types';
import { downloadTextFile, formatBytes, scoreAccentColor } from '../utils/image';
import { UsageNotice } from './UsageNotice';

interface AnalysisViewProps {
  imageUrl: string;
  meta: ImageMeta;
  options: AnalysisOptions;
  result: AnalysisResult;
  isReanalyzing: boolean;
  errorMessage: string | null;
  onUpdatePrompts: (next: {
    mainEnglish: string;
    mainIndonesian: string;
    enhancedEnglish: string;
    enhancedIndonesian: string;
    shortEnglish: string;
    shortIndonesian: string;
    negativeEnglish: string;
    negativeIndonesian: string;
  }) => void;
  onOpenLightbox: () => void;
  onReanalyze: () => void;
  onReset: () => void;
}

const REFINE_PRESETS = [
  'Ubah suasana menjadi malam sinematik',
  'Gunakan cahaya studio lebih lembut',
  'Tingkatkan detail tekstur fotorealistik',
  'Sederhanakan latar agar lebih minimalis',
];

export function AnalysisView({
  imageUrl,
  meta,
  options,
  result,
  isReanalyzing,
  errorMessage,
  onUpdatePrompts,
  onOpenLightbox,
  onReanalyze,
  onReset,
}: AnalysisViewProps) {
  const [activeTab, setActiveTab] = useState<ReportTab>('prompt');
  const [promptLang, setPromptLang] = useState<'en' | 'id'>(
    options.promptLanguage === 'en' ? 'en' : 'id',
  );
  const [showGrid, setShowGrid] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [refineInput, setRefineInput] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [refineNote, setRefineNote] = useState<string | null>(null);
  const [refineUsage, setRefineUsage] = useState<TokenUsage | null>(null);
  const [refineError, setRefineError] = useState<string | null>(null);
  const [refineTarget, setRefineTarget] = useState<'main' | 'enhanced'>('main');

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

  const handleDownloadTxt = () => {
    const targetLabel =
      TARGET_MODELS.find((m) => m.id === options.targetModel)?.label ?? 'Universal';
    const content = [
      `MafazaBelajar — ${result.title}`,
      `Kategori: ${result.category}`,
      result.scores.length
        ? `Skor Keseluruhan: ${result.overallScore}/100 (${result.gradeLabel})`
        : 'Skor: tidak dinilai (mode manual)',
      `Target Generator: ${targetLabel}`,
      `Rasio Aspek: ${meta.aspectRatio} (${meta.width}x${meta.height})`,
      '',
      '=== PROMPT UTAMA (ID) ===',
      result.prompts.mainIndonesian,
      '',
      '=== PROMPT DISEMPURNAKAN (ID) ===',
      result.prompts.enhancedIndonesian,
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
      '=== PROMPT DISEMPURNAKAN (EN) ===',
      result.prompts.enhancedEnglish,
      '',
      '=== PROMPT RINGKAS (EN) ===',
      result.prompts.shortEnglish,
      '',
      '=== NEGATIVE PROMPT (EN) ===',
      result.prompts.negativeEnglish,
      '',
      '=== RINGKASAN PENILAIAN ===',
      result.summary,
      '',
      ...result.scores.map(
        (s, i) => `${i + 1}. ${s.dimension}: ${s.score}/100 — ${s.observation} Saran: ${s.suggestion}`,
      ),
    ].join('\n');

    const slug = result.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    downloadTextFile(`prompt-${slug || 'gambar'}.txt`, content);
  };

  const handleRefine = async (instructionOverride?: string) => {
    const instruction = (instructionOverride ?? refineInput).trim();
    if (!instruction || isRefining) return;

    setIsRefining(true);
    setRefineError(null);
    setRefineNote(null);

    try {
      const currentEnglish =
        refineTarget === 'enhanced' ? result.prompts.enhancedEnglish : result.prompts.mainEnglish;
      const currentIndonesian =
        refineTarget === 'enhanced'
          ? result.prompts.enhancedIndonesian
          : result.prompts.mainIndonesian;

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
        throw new Error(data.error || 'Gagal menyempurnakan prompt.');
      }

      if (refineTarget === 'enhanced') {
        onUpdatePrompts({
          ...result.prompts,
          enhancedEnglish: data.englishPrompt,
          enhancedIndonesian: data.indonesianPrompt,
        });
      } else {
        onUpdatePrompts({
          ...result.prompts,
          mainEnglish: data.englishPrompt,
          mainIndonesian: data.indonesianPrompt,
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

  const targetLabel =
    TARGET_MODELS.find((m) => m.id === options.targetModel)?.label ?? 'Universal';
  const overallColor = scoreAccentColor(result.overallScore);

  const mainValue = promptLang === 'en' ? result.prompts.mainEnglish : result.prompts.mainIndonesian;
  const enhancedValue =
    promptLang === 'en' ? result.prompts.enhancedEnglish : result.prompts.enhancedIndonesian;
  const shortValue =
    promptLang === 'en' ? result.prompts.shortEnglish : result.prompts.shortIndonesian;
  const negativeValue =
    promptLang === 'en' ? result.prompts.negativeEnglish : result.prompts.negativeIndonesian;

  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: 'prompt', label: 'Prompt Siap Pakai' },
    { id: 'evaluation', label: 'Penilaian Visual' },
    { id: 'elements', label: 'Elemen Terbaca' },
  ];

  return (
    <main className="mx-auto max-w-none px-6 py-8 lg:px-10 lg:py-12">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
        <aside className="lg:col-span-5 lg:sticky lg:top-6">
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
            <div className="relative bg-zinc-100">
              <img
                src={imageUrl}
                alt={result.title}
                referrerPolicy="no-referrer"
                className="max-h-[480px] w-full object-contain"
              />
              {showGrid && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
                >
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} className="border border-white/55 shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.22)]" />
                  ))}
                </div>
              )}
              {isReanalyzing && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-zinc-950/55 text-white backdrop-blur-[2px]">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <span className="text-xs font-medium">Menganalisis ulang...</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 px-4 py-3">
              <span className="text-xs text-zinc-500 tabular-nums">
                {meta.width} × {meta.height} · {meta.aspectRatio} · {formatBytes(meta.sizeBytes)}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowGrid((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    showGrid
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                  }`}
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  <span>Grid</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenLightbox}
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Perbesar</span>
                </button>
              </div>
            </div>
          </div>

          {result.visualBreakdown.colorPalette.length > 0 && (
            <div className="mt-6">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-xs font-semibold text-zinc-800">Palet Warna Dominan</p>
                <p className="text-xs text-zinc-500">Klik untuk salin kode hex</p>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {result.visualBreakdown.colorPalette.map((swatch, idx) => {
                  const key = `hex-${idx}`;
                  const isCopied = copiedKey === key;
                  return (
                    <button
                      key={`${swatch.hex}-${idx}`}
                      type="button"
                      onClick={() => copyText(key, swatch.hex)}
                      className="group text-left cursor-pointer"
                      title={`Salin ${swatch.hex}`}
                    >
                      <div
                        className="h-11 w-full rounded-md border border-black/10 transition-transform group-hover:scale-[1.03]"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <p className="mt-1.5 truncate font-mono text-[11px] font-medium text-zinc-800 tabular-nums">
                        {isCopied ? 'Tersalin' : swatch.hex}
                      </p>
                      <p className="truncate text-[11px] text-zinc-500">{swatch.name}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6 flex items-center gap-3 border-t border-zinc-200 pt-5">
            <button
              type="button"
              disabled={isReanalyzing}
              onClick={onReanalyze}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap cursor-pointer transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isReanalyzing ? 'animate-spin' : ''}`} />
              <span>Analisis Ulang</span>
            </button>
            <button
              type="button"
              disabled={isReanalyzing}
              onClick={onReset}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap cursor-pointer transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Gambar Baru</span>
            </button>
          </div>
        </aside>

        <section className="lg:col-span-7">
          <div className="flex flex-col justify-between gap-6 border-b border-zinc-200 pb-7 sm:flex-row sm:items-end">
            <div className="min-w-0">
              <p className="text-xs text-zinc-500">
                <span>{result.category}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>Target {targetLabel}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span className="tabular-nums">Rasio {meta.aspectRatio}</span>
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-zinc-950">
                {result.title}
              </h1>
            </div>

            {result.scores.length > 0 && (
            <div className="flex items-baseline gap-2.5 shrink-0">
              <span
                className={`font-serif text-5xl font-medium leading-none tabular-nums ${overallColor.text}`}
              >
                {result.overallScore}
              </span>
              <div className="text-left">
                <p className="font-mono text-xs text-zinc-400 tabular-nums">/100</p>
                <p className="text-xs font-semibold text-zinc-800 whitespace-nowrap">
                  {result.gradeLabel}
                </p>
              </div>
            </div>
            )}
          </div>

          <p className="mt-6 text-[15px] leading-relaxed text-zinc-700">{result.summary}</p>
          <UsageNotice usage={result.usage} className="mt-3" />

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {errorMessage}
            </div>
          )}

          <div
            className="mt-8 flex items-center gap-6 border-b border-zinc-200 overflow-x-auto"
            role="tablist"
            aria-label="Bagian laporan analisis"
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
                      Mereplikasi subjek, cahaya, warna, dan gaya gambar asli.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText('main', mainValue)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5C451] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E0AE3A] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {copiedKey === 'main' ? (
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
                  value={mainValue}
                  rows={5}
                  onChange={(e) => {
                    const val = e.target.value;
                    onUpdatePrompts(
                      promptLang === 'en'
                        ? { ...result.prompts, mainEnglish: val }
                        : { ...result.prompts, mainIndonesian: val },
                    );
                  }}
                  aria-label="Prompt utama"
                  className="w-full rounded-xl border border-zinc-200 bg-white p-4 font-mono text-[13px] leading-relaxed text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-950">Prompt Disempurnakan</h2>
                    <p className="text-xs text-zinc-500">
                      Memperbaiki catatan kekurangan visual untuk hasil generasi yang lebih kuat.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText('enhanced', enhancedValue)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {copiedKey === 'enhanced' ? (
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
                  value={enhancedValue}
                  rows={4}
                  onChange={(e) => {
                    const val = e.target.value;
                    onUpdatePrompts(
                      promptLang === 'en'
                        ? { ...result.prompts, enhancedEnglish: val }
                        : { ...result.prompts, enhancedIndonesian: val },
                    );
                  }}
                  aria-label="Prompt disempurnakan"
                  className="w-full rounded-xl border border-zinc-200 bg-white p-4 font-mono text-[13px] leading-relaxed text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                />
              </div>

              <div className="grid gap-6 border-t border-zinc-200 pt-6 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs font-semibold text-zinc-800">Prompt Ringkas</h3>
                    <button
                      type="button"
                      onClick={() => copyText('short', shortValue)}
                      className="text-xs font-medium text-[#F5C451] hover:underline cursor-pointer"
                    >
                      {copiedKey === 'short' ? <span className="tersalin">Tersalin</span> : 'Salin'}
                    </button>
                  </div>
                  <p className="rounded-lg border border-zinc-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-zinc-800">
                    {shortValue}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs font-semibold text-zinc-800">Negative Prompt</h3>
                    <button
                      type="button"
                      onClick={() => copyText('negative', negativeValue)}
                      className="text-xs font-medium text-[#F5C451] hover:underline cursor-pointer"
                    >
                      {copiedKey === 'negative' ? <span className="tersalin">Tersalin</span> : 'Salin'}
                    </button>
                  </div>
                  <p className="rounded-lg border border-zinc-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-zinc-600">
                    {negativeValue}
                  </p>
                </div>
              </div>

              <div className="border-t border-zinc-200 pt-7">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-950">Sesuaikan Prompt</h3>
                    <p className="text-xs text-zinc-500">
                      Ubah suasana, pencahayaan, atau gaya tanpa mengulang analisis gambar.
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1 rounded-lg bg-zinc-200/70 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setRefineTarget('main')}
                      className={`rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                        refineTarget === 'main'
                          ? 'bg-white text-zinc-950 shadow-sm'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      Utama
                    </button>
                    <button
                      type="button"
                      onClick={() => setRefineTarget('enhanced')}
                      className={`rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                        refineTarget === 'enhanced'
                          ? 'bg-white text-zinc-950 shadow-sm'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      Disempurnakan
                    </button>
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
                    placeholder="Contoh: ganti latar menjadi kafe kayu hangat dengan lensa 85mm f/1.4"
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
                  {REFINE_PRESETS.map((preset) => (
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

          {activeTab === 'evaluation' && (
            <div className="mt-7 space-y-8">
              <div className="divide-y divide-zinc-200">
                {result.scores.map((item) => {
                  const tone = scoreAccentColor(item.score);
                  return (
                    <div key={item.dimension} className="py-5 first:pt-0">
                      <div className="flex items-baseline justify-between gap-4">
                        <h3 className="text-sm font-semibold text-zinc-950">{item.dimension}</h3>
                        <span className={`font-mono text-sm font-semibold tabular-nums ${tone.text}`}>
                          {item.score}
                          <span className="text-zinc-400 font-normal">/100</span>
                        </span>
                      </div>

                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
                        <div
                          className={`h-full rounded-full transition-transform duration-300 ${tone.bar}`}
                          style={{ width: `${item.score}%` }}
                        />
                      </div>

                      <p className="mt-2.5 text-sm leading-relaxed text-zinc-700">
                        {item.observation}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                        Saran: {item.suggestion}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-8 border-t border-zinc-200 pt-7 sm:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950">Kekuatan Utama</h3>
                  <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-zinc-700">
                    {result.strengths.map((point, idx) => (
                      <li key={idx} className="flex gap-2.5">
                        <span className="font-mono text-xs text-[#F5C451] pt-0.5 tabular-nums">
                          0{idx + 1}
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-zinc-950">Saran Perbaikan</h3>
                  <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-zinc-700">
                    {result.improvements.map((point, idx) => (
                      <li key={idx} className="flex gap-2.5">
                        <span className="font-mono text-xs text-zinc-400 pt-0.5 tabular-nums">
                          0{idx + 1}
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'elements' && (
            <div className="mt-7">
              <dl className="divide-y divide-zinc-200">
                {[
                  { label: 'Subjek Utama', value: result.visualBreakdown.subject },
                  { label: 'Latar & Lingkungan', value: result.visualBreakdown.setting },
                  { label: 'Pencahayaan', value: result.visualBreakdown.lighting },
                  { label: 'Kamera & Optik', value: result.visualBreakdown.camera },
                  { label: 'Suasana & Emosi', value: result.visualBreakdown.mood },
                  { label: 'Gaya & Medium', value: result.visualBreakdown.style },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="grid gap-1.5 py-4 first:pt-0 sm:grid-cols-12 sm:gap-4"
                  >
                    <dt className="text-xs font-semibold text-zinc-500 sm:col-span-4 sm:pt-0.5">
                      {row.label}
                    </dt>
                    <dd className="text-sm leading-relaxed text-zinc-900 sm:col-span-8">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
