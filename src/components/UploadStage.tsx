import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { ArrowRight, Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';
import {
  DETAIL_LEVELS,
  PROMPT_LANGUAGES,
  SAMPLE_IMAGES,
  SUBJECT_GROUPS,
  TARGET_MODELS,
} from '../data/samples';
import type { AnalysisOptions, ImageMeta, SampleImage, SubjectGroup } from '../types';
import { formatBytes } from '../utils/image';

interface UploadStageProps {
  previewUrl: string | null;
  meta: ImageMeta | null;
  options: AnalysisOptions;
  isAnalyzing: boolean;
  loadingSampleId: string | null;
  errorMessage: string | null;
  onOptionsChange: (patch: Partial<AnalysisOptions>) => void;
  onFileSelected: (file: File) => void;
  onSampleSelected: (sample: SampleImage) => void;
  onAnalyze: () => void;
  onClearImage: () => void;
}

export function UploadStage({
  previewUrl,
  meta,
  options,
  isAnalyzing,
  loadingSampleId,
  errorMessage,
  onOptionsChange,
  onFileSelected,
  onSampleSelected,
  onAnalyze,
  onClearImage,
}: UploadStageProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [failedSamples, setFailedSamples] = useState<Record<string, boolean>>({});
  const [subjectFilter, setSubjectFilter] = useState<SubjectGroup>('all');

  const visibleSamples =
    subjectFilter === 'all'
      ? SAMPLE_IMAGES
      : SAMPLE_IMAGES.filter((sample) => sample.subjectGroup === subjectFilter);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  return (
    <main className="mx-auto max-w-none px-6 py-10 lg:px-10 lg:py-14">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch lg:gap-12">
        <div className="flex flex-col justify-between lg:col-span-5">
          <div>
            <p className="text-xs font-medium tracking-wide text-zinc-500">
              Evaluasi visual dan rekayasa prompt
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.25rem,3.6vw,3.35rem)] font-bold leading-[1.08] tracking-tight text-zinc-950">
              Baca kualitas sebuah gambar, lalu ubah menjadi{' '}
              <span className="font-serif font-medium italic text-[#F5C451]">prompt</span> siap
              pakai.
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-zinc-600">
              Unggah foto, ilustrasi, atau desain Anda. Sistem akan menilai komposisi, cahaya,
              warna, serta ketajaman teknisnya, lalu menyusun prompt terstruktur yang bisa langsung
              disalin ke generator AI pilihan Anda.
            </p>
          </div>

          <div className="mt-8 space-y-6 border-t border-zinc-200 pt-7">
            <div>
              <label className="block text-xs font-semibold text-zinc-800 mb-2">
                Target Generator
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-200/70 p-1 xl:grid-cols-4">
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
              <p className="mt-1.5 text-xs text-zinc-500">
                {TARGET_MODELS.find((m) => m.id === options.targetModel)?.description}
              </p>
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
              <label htmlFor="user-note" className="block text-xs font-semibold text-zinc-800 mb-1.5">
                Catatan Tambahan <span className="font-normal text-zinc-500">(opsional)</span>
              </label>
              <input
                id="user-note"
                type="text"
                value={options.userNote}
                onChange={(e) => onOptionsChange({ userNote: e.target.value })}
                placeholder="Mis. fokus pada pencahayaan produk untuk katalog e-commerce"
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
                  <span>Menganalisis Gambar...</span>
                </>
              ) : (
                <>
                  <span>Analisis Gambar</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:col-span-7">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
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
                    alt={meta?.name ?? 'Pratinjau gambar'}
                    referrerPolicy="no-referrer"
                    className="max-h-[460px] w-full rounded-lg object-contain"
                  />
                  {isAnalyzing && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/55 text-white backdrop-blur-[2px]">
                      <Loader2 className="h-7 w-7 animate-spin" />
                      <div className="text-center px-6">
                        <p className="text-sm font-semibold">Membaca &amp; menilai elemen visual</p>
                        <p className="mt-1 text-xs text-zinc-200">
                          Menyusun rubrik kualitas dan merakit prompt siap pakai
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
                      onClick={onClearImage}
                      aria-label="Hapus gambar"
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
                  Seret gambar ke sini atau klik untuk memilih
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
                  className="mt-6 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-50 transition-colors cursor-pointer"
                >
                  Pilih dari Perangkat
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="mt-16 border-t border-zinc-200 pt-10">
        <div className="flex flex-col gap-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-zinc-950">
              Coba dengan Contoh Kegiatan Belajar Sekolah
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Pilih salah satu dari {SAMPLE_IMAGES.length} mata pelajaran di bawah untuk langsung
              melihat pembacaan visual dan konversi prompt.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter kelompok mata pelajaran"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1 self-start"
          >
            {SUBJECT_GROUPS.map((group) => {
              const active = subjectFilter === group.id;
              const count =
                group.id === 'all'
                  ? SAMPLE_IMAGES.length
                  : SAMPLE_IMAGES.filter((s) => s.subjectGroup === group.id).length;
              return (
                <button
                  key={group.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setSubjectFilter(group.id)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  {group.label}
                  <span
                    className={`ml-1.5 font-mono text-[11px] tabular-nums ${
                      active ? 'text-[#F5C451]' : 'text-zinc-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSamples.map((sample) => {
            const isLoadingThis = loadingSampleId === sample.id;
            const hasFailed = failedSamples[sample.id];
            return (
              <button
                key={sample.id}
                type="button"
                disabled={isAnalyzing || Boolean(loadingSampleId)}
                onClick={() => onSampleSelected(sample)}
                className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white text-left transition-colors hover:border-zinc-400 disabled:opacity-60 cursor-pointer"
              >
                <div className={`relative w-full overflow-hidden bg-zinc-100 ${sample.aspectClass}`}>
                  {hasFailed ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-zinc-100 text-zinc-500">
                      <ImageIcon className="h-6 w-6" />
                      <span className="text-xs font-medium">{sample.category}</span>
                    </div>
                  ) : (
                    <img
                      src={sample.src}
                      alt={`${sample.category} — ${sample.title}`}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={() =>
                        setFailedSamples((prev) => ({ ...prev, [sample.id]: true }))
                      }
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                  {isLoadingThis && (
                    <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/45 text-white">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#F5C451] truncate">{sample.category}</span>
                    <span className="shrink-0 text-[11px] text-zinc-400">
                      {sample.visualKind === 'photo' ? 'Foto' : 'Ilustrasi'}
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-semibold text-zinc-950 group-hover:text-[#F5C451] transition-colors">
                    {sample.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">{sample.caption}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}
