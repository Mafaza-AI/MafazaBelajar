import { salinTeks } from '../utils/copy';
import { apiFetch } from '../utils/apiKey';
import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { DETAIL_LEVELS, PROMPT_LANGUAGES, SAMPLE_IMAGES, TARGET_MODELS } from '../data/samples';
import type {
  ImageMeta,
  LocationAnalysisResult,
  LocationOptions,
  LocationReportTab,
  PromptSet,
  SampleImage,
  TokenUsage,
} from '../types';
import { UsageNotice } from './UsageNotice';
import { downloadTextFile, formatBytes } from '../utils/image';

interface LocationViewProps {
  previewUrl: string | null;
  meta: ImageMeta | null;
  options: LocationOptions;
  result: LocationAnalysisResult | null;
  isAnalyzing: boolean;
  loadingSampleId: string | null;
  errorMessage: string | null;
  onOptionsChange: (patch: Partial<LocationOptions>) => void;
  onFileSelected: (file: File) => void;
  onSampleSelected: (sample: SampleImage) => void;
  onAnalyze: () => void;
  onUpdatePrompts: (next: PromptSet) => void;
  onOpenLightbox: (src: string, alt: string) => void;
  onReset: () => void;
}

const LOCATION_REFINE_PRESETS = [
  'Ubah waktu menjadi golden hour hangat',
  'Ubah suasana menjadi malam berlampu lembut',
  'Kosongkan area tengah untuk posisi karakter',
  'Buat pencahayaan lebih bersih untuk video edukasi',
];

export function LocationView({
  previewUrl,
  meta,
  options,
  result,
  isAnalyzing,
  loadingSampleId,
  errorMessage,
  onOptionsChange,
  onFileSelected,
  onSampleSelected,
  onAnalyze,
  onUpdatePrompts,
  onOpenLightbox,
  onReset,
}: LocationViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [activeTab, setActiveTab] = useState<LocationReportTab>('prompt');
  const [promptLang, setPromptLang] = useState<'id' | 'en'>(
    options.promptLanguage === 'en' ? 'en' : 'id',
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [refineInput, setRefineInput] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [refineNote, setRefineNote] = useState<string | null>(null);
  const [refineUsage, setRefineUsage] = useState<TokenUsage | null>(null);
  const [refineError, setRefineError] = useState<string | null>(null);
  const [failedSample, setFailedSample] = useState(false);

  const locationSample =
    SAMPLE_IMAGES.find((sample) => sample.id === 'school-ipa') ?? SAMPLE_IMAGES[0];

  useEffect(() => {
    setPromptLang(options.promptLanguage === 'en' ? 'en' : 'id');
  }, [options.promptLanguage]);

  const copyText = async (key: string, text: string) => {
    try {
      await salinTeks(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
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
    const content = [
      `MafazaBelajar — Referensi Lokasi`,
      `Judul: ${result.title}`,
      `Kategori: ${result.category}`,
      `Rasio Aspek: ${meta.aspectRatio} (${meta.width}x${meta.height})`,
      '',
      '=== PROMPT LOKASI UTAMA (ID) ===',
      result.prompts.mainIndonesian,
      '',
      '=== PROMPT LOKASI DISEMPURNAKAN (ID) ===',
      result.prompts.enhancedIndonesian,
      '',
      '=== PROMPT RINGKAS (ID) ===',
      result.prompts.shortIndonesian,
      '',
      '=== NEGATIVE PROMPT (ID) ===',
      result.prompts.negativeIndonesian,
      '',
      '=== PROMPT LOKASI UTAMA (EN) ===',
      result.prompts.mainEnglish,
      '',
      '=== RINGKASAN RUANG ===',
      result.summary,
    ].join('\n');

    const slug = result.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    downloadTextFile(`prompt-lokasi-${slug || 'tempat'}.txt`, content);
  };

  const handleRefine = async (instructionOverride?: string) => {
    if (!result) return;
    const instruction = (instructionOverride ?? refineInput).trim();
    if (!instruction || isRefining) return;

    setIsRefining(true);
    setRefineError(null);
    setRefineNote(null);

    try {
      const response = await apiFetch('/api/refine-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentEnglish: result.prompts.mainEnglish,
          currentIndonesian: result.prompts.mainIndonesian,
          instruction,
          targetModel: options.targetModel,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Gagal menyempurnakan prompt lokasi.');
      }
      onUpdatePrompts({
        ...result.prompts,
        mainIndonesian: data.indonesianPrompt,
        mainEnglish: data.englishPrompt,
      });
      setRefineNote(data.changeSummary || 'Prompt lokasi berhasil disesuaikan.');
      setRefineUsage(data.usage ?? null);
      setRefineInput('');
    } catch (err: unknown) {
      setRefineError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat merevisi prompt lokasi.',
      );
    } finally {
      setIsRefining(false);
    }
  };

  if (result && previewUrl && meta) {
    const mainVal =
      promptLang === 'id' ? result.prompts.mainIndonesian : result.prompts.mainEnglish;
    const enhancedVal =
      promptLang === 'id' ? result.prompts.enhancedIndonesian : result.prompts.enhancedEnglish;
    const shortVal =
      promptLang === 'id' ? result.prompts.shortIndonesian : result.prompts.shortEnglish;
    const negativeVal =
      promptLang === 'id' ? result.prompts.negativeIndonesian : result.prompts.negativeEnglish;

    const tabs: Array<{ id: LocationReportTab; label: string }> = [
      { id: 'prompt', label: 'Prompt Lokasi' },
      { id: 'details', label: 'Detail Ruang' },
      { id: 'atmosphere', label: 'Cahaya & Suasana' },
    ];

    return (
      <main className="mx-auto max-w-none px-6 py-8 lg:px-10 lg:py-12">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          <aside className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
              <div className="relative bg-zinc-100">
                <img
                  src={previewUrl}
                  alt={result.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[440px] w-full object-contain"
                />
                {isAnalyzing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-zinc-950/55 text-white backdrop-blur-[2px]">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span className="text-xs font-medium">Membaca ulang lokasi...</span>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 px-4 py-3">
                <span className="text-xs text-zinc-500 tabular-nums">
                  {meta.width} × {meta.height} · {meta.aspectRatio} · {formatBytes(meta.sizeBytes)}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenLightbox(previewUrl, result.title)}
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 whitespace-nowrap cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Perbesar</span>
                </button>
              </div>
            </div>

            {result.details.colorPalette.length > 0 && (
              <div className="mt-6">
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-semibold text-zinc-800">Palet Warna Lokasi</p>
                  <p className="text-xs text-zinc-500">Klik untuk salin hex</p>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {result.details.colorPalette.map((swatch, idx) => {
                    const key = `loc-hex-${idx}`;
                    const isCopied = copiedKey === key;
                    return (
                      <button
                        key={`${swatch.hex}-${idx}`}
                        type="button"
                        onClick={() => copyText(key, swatch.hex)}
                        className="group text-left cursor-pointer"
                      >
                        <div
                          className="h-10 w-full rounded-md border border-black/10 transition-transform group-hover:scale-[1.03]"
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
                disabled={isAnalyzing}
                onClick={onAnalyze}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap cursor-pointer transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
                <span>Analisis Ulang</span>
              </button>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={onReset}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap cursor-pointer transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Lokasi Baru</span>
              </button>
            </div>
          </aside>

          <section className="lg:col-span-7">
            <div className="border-b border-zinc-200 pb-6">
              <p className="text-xs text-zinc-500">
                <span>{result.category}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{result.details.settingType}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{result.details.timeOfDay}</span>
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
              aria-label="Bagian laporan lokasi"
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
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Unduh .txt</span>
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div>
                      <h2 className="text-sm font-semibold text-zinc-950">Prompt Lokasi Utama</h2>
                      <p className="text-xs text-zinc-500">
                        Otomatis tersedia sebagai pilihan nomor 2 di menu Prompt Video.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText('loc-main', mainVal)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5C451] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E0AE3A] whitespace-nowrap cursor-pointer"
                    >
                      {copiedKey === 'loc-main' ? (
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
                    aria-label="Prompt lokasi utama"
                    className="w-full rounded-xl border border-zinc-200 bg-white p-4 font-mono text-[13px] leading-relaxed text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div>
                      <h2 className="text-sm font-semibold text-zinc-950">
                        Prompt Lokasi Disempurnakan
                      </h2>
                      <p className="text-xs text-zinc-500">
                        Versi lebih sinematik dan bersih untuk kebutuhan latar video.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText('loc-enh', enhancedVal)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap cursor-pointer"
                    >
                      {copiedKey === 'loc-enh' ? (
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
                    value={enhancedVal}
                    rows={4}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdatePrompts(
                        promptLang === 'id'
                          ? { ...result.prompts, enhancedIndonesian: val }
                          : { ...result.prompts, enhancedEnglish: val },
                      );
                    }}
                    aria-label="Prompt lokasi disempurnakan"
                    className="w-full rounded-xl border border-zinc-200 bg-white p-4 font-mono text-[13px] leading-relaxed text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                  />
                </div>

                <div className="grid gap-6 border-t border-zinc-200 pt-6 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-semibold text-zinc-800">Prompt Ringkas</h3>
                      <button
                        type="button"
                        onClick={() => copyText('loc-short', shortVal)}
                        className="text-xs font-medium text-[#F5C451] hover:underline cursor-pointer"
                      >
                        {copiedKey === 'loc-short' ? <span className="tersalin">Tersalin</span> : 'Salin'}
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
                        onClick={() => copyText('loc-neg', negativeVal)}
                        className="text-xs font-medium text-[#F5C451] hover:underline cursor-pointer"
                      >
                        {copiedKey === 'loc-neg' ? <span className="tersalin">Tersalin</span> : 'Salin'}
                      </button>
                    </div>
                    <p className="rounded-lg border border-zinc-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-zinc-600">
                      {negativeVal}
                    </p>
                  </div>
                </div>

                <div className="border-t border-zinc-200 pt-7">
                  <h3 className="text-sm font-semibold text-zinc-950">Sesuaikan Prompt Lokasi</h3>
                  <p className="mt-1 text-xs text-zinc-500">
                    Ubah waktu hari, pencahayaan, atau suasana tanpa mengulang pembacaan gambar.
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleRefine();
                    }}
                    className="mt-3 flex flex-col gap-2 sm:flex-row"
                  >
                    <input
                      type="text"
                      value={refineInput}
                      onChange={(e) => setRefineInput(e.target.value)}
                      placeholder="Mis. ubah menjadi suasana pagi berkabut dengan sinar matahari lembut"
                      className="flex-1 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#F5C451] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isRefining || !refineInput.trim()}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:bg-zinc-300 disabled:text-zinc-500 whitespace-nowrap cursor-pointer"
                    >
                      {isRefining && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Sesuaikan</span>
                    </button>
                  </form>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {LOCATION_REFINE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={isRefining}
                        onClick={() => void handleRefine(preset)}
                        className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-600 hover:border-zinc-400 hover:text-zinc-950 disabled:opacity-50 cursor-pointer"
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

            {activeTab === 'details' && (
              <dl className="mt-7 divide-y divide-zinc-200">
                {[
                  { label: 'Jenis Ruang', value: result.details.settingType },
                  { label: 'Arsitektur / Alam', value: result.details.architectureOrNature },
                  { label: 'Properti Utama', value: result.details.keyProps },
                  { label: 'Perspektif Kamera', value: result.details.cameraPerspective },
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
            )}

            {activeTab === 'atmosphere' && (
              <dl className="mt-7 divide-y divide-zinc-200">
                {[
                  { label: 'Waktu Hari', value: result.details.timeOfDay },
                  { label: 'Pencahayaan', value: result.details.lighting },
                  { label: 'Cuaca & Atmosfer', value: result.details.weatherAndAtmosphere },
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
              Pembaca gambar latar dan tempat kejadian
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.1rem,3.4vw,3.15rem)] font-bold leading-[1.09] tracking-tight text-zinc-950">
              Baca suasana sebuah{' '}
              <span className="font-serif font-medium italic text-[#F5C451]">lokasi</span>, lalu
              jadikan prompt latar.
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-zinc-600">
              Unggah foto ruang kelas, studio, kafe, jalan kota, atau pemandangan alam. Sistem akan
              membaca arsitektur, properti, pencahayaan, dan suasana untuk dipakai langsung di
              Prompt Video.
            </p>
          </div>

          <div className="mt-8 space-y-6 border-t border-zinc-200 pt-7">
            <div>
              <label className="block text-xs font-semibold text-zinc-800 mb-2">
                Target Generator
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-200/70 p-1">
                {TARGET_MODELS.map((model) => {
                  const active = options.targetModel === model.id;
                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => onOptionsChange({ targetModel: model.id })}
                      className={`rounded-md px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-zinc-950 shadow-sm'
                          : 'text-zinc-600 hover:text-zinc-950'
                      }`}
                    >
                      {model.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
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

              <div>
                <label className="block text-xs font-semibold text-zinc-800 mb-2">
                  Gaya Prompt
                </label>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1">
                  {DETAIL_LEVELS.map((level) => {
                    const active = options.detailLevel === level.id;
                    return (
                      <button
                        key={level.id}
                        type="button"
                        onClick={() => onOptionsChange({ detailLevel: level.id })}
                        className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-zinc-950 shadow-sm'
                            : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                      >
                        {level.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="location-note"
                className="block text-xs font-semibold text-zinc-800 mb-1.5"
              >
                Catatan Tambahan <span className="font-normal text-zinc-500">(opsional)</span>
              </label>
              <input
                id="location-note"
                type="text"
                value={options.userNote}
                onChange={(e) => onOptionsChange({ userNote: e.target.value })}
                placeholder="Mis. jadikan ruang kelas bersih tanpa orang di tengah frame"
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
              disabled={!previewUrl || isAnalyzing}
              onClick={onAnalyze}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#F5C451] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E0AE3A] disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-500 cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Membaca Lokasi...</span>
                </>
              ) : (
                <>
                  <span>Baca &amp; Buat Prompt Lokasi</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-6 lg:col-span-7">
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
              if (!previewUrl) inputRef.current?.click();
            }}
            className={`relative flex min-h-[380px] flex-1 flex-col items-center justify-center overflow-hidden rounded-xl border transition-colors ${
              previewUrl
                ? 'border-zinc-200 bg-white'
                : isDragging
                  ? 'border-[#F5C451] bg-[#F5C451]/[0.04] border-dashed cursor-pointer'
                  : 'border-zinc-300 bg-white border-dashed hover:border-zinc-400 cursor-pointer'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFileSelected(file);
                e.target.value = '';
              }}
            />

            {previewUrl ? (
              <div className="relative flex h-full w-full flex-col">
                <div className="relative flex flex-1 items-center justify-center bg-zinc-100/80 p-4">
                  <img
                    src={previewUrl}
                    alt={meta?.name ?? 'Pratinjau gambar lokasi'}
                    referrerPolicy="no-referrer"
                    className="max-h-[440px] w-full rounded-lg object-contain"
                  />
                  {isAnalyzing && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/55 text-white backdrop-blur-[2px]">
                      <Loader2 className="h-7 w-7 animate-spin" />
                      <div className="text-center px-6">
                        <p className="text-sm font-semibold">Membaca detail ruang dan suasana</p>
                        <p className="mt-1 text-xs text-zinc-200">
                          Menyusun prompt latar siap pakai untuk video dan gambar
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 px-5 py-3.5 bg-white">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900">{meta?.name}</p>
                    {meta && (
                      <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                        {meta.width} × {meta.height} px · Rasio {meta.aspectRatio} ·{' '}
                        {formatBytes(meta.sizeBytes)}
                      </p>
                    )}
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
                      aria-label="Hapus gambar lokasi"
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
                  Seret gambar lokasi ke sini atau klik untuk memilih
                </p>
                <p className="mt-2 text-sm text-zinc-500">
                  Mendukung PNG, JPG, dan WEBP hingga 10 MB · Bisa tempel langsung dengan Ctrl+V
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    inputRef.current?.click();
                  }}
                  className="mt-6 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-50 cursor-pointer"
                >
                  Pilih Foto Lokasi
                </button>
              </div>
            )}
          </div>

          {!previewUrl && locationSample && (
            <button
              type="button"
              disabled={isAnalyzing || Boolean(loadingSampleId)}
              onClick={() => onSampleSelected(locationSample)}
              className="group flex items-center gap-4 rounded-xl border border-zinc-200 bg-white p-3 text-left hover:border-zinc-400 disabled:opacity-60 cursor-pointer transition-colors"
            >
              <div className="relative h-16 w-24 overflow-hidden rounded-lg bg-zinc-100 shrink-0">
                {failedSample ? (
                  <div className="flex h-full w-full items-center justify-center text-zinc-400">
                    <ImageIcon className="h-5 w-5" />
                  </div>
                ) : (
                  <img
                    src={locationSample.src}
                    alt={locationSample.title}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedSample(true)}
                    className="h-full w-full object-cover"
                  />
                )}
                {loadingSampleId === locationSample.id && (
                  <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/45 text-white">
                    <Loader2 className="h-4 w-4 animate-spin" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-zinc-500">Coba contoh lokasi · {locationSample.category}</p>
                <p className="mt-0.5 truncate text-sm font-semibold text-zinc-950 group-hover:text-[#F5C451] transition-colors">
                  {locationSample.title}
                </p>
              </div>
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
