import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  FileText,
  Film,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import {
  DETAIL_LEVELS,
  PROMPT_LANGUAGES,
  TARGET_MODELS,
  VIDEO_ASPECT_RATIOS,
  VIDEO_TARGET_MODELS,
} from '../data/samples';
import { ApiKeyPanel } from './ApiKeyPanel';
import { ApiKeyStatus } from './ApiKeyStatus';
import type {
  ActiveView,
  GenerateDefaults,
  HistoryItem,
  LocationHistoryItem,
  MaterialHistoryItem,
  TokenUsage,
  VideoHistoryItem,
} from '../types';

interface GenerateViewProps {
  defaults: GenerateDefaults;
  hasActiveCharacter: boolean;
  hasActiveLocation: boolean;
  hasActiveMaterial: boolean;
  hasActiveVideo: boolean;
  imageHistory: HistoryItem[];
  locationHistory: LocationHistoryItem[];
  materialHistory: MaterialHistoryItem[];
  videoHistory: VideoHistoryItem[];
  onApplyDefaults: (next: GenerateDefaults) => void;
  onResetDefaults: () => void;
  onNavigate: (view: ActiveView) => void;
  onOpenImageItem: (item: HistoryItem) => void;
  onOpenLocationItem: (item: LocationHistoryItem) => void;
  onOpenMaterialItem: (item: MaterialHistoryItem) => void;
  onOpenVideoItem: (item: VideoHistoryItem) => void;
}

interface UsageEntry {
  key: string;
  module: 'Karakter' | 'Lokasi' | 'Baca Materi' | 'Prompt Video';
  title: string;
  createdAt: string;
  usage: TokenUsage;
  onOpen: () => void;
}

interface BucketTotal {
  label: string;
  count: number;
  withUsage: number;
  inputTokens: number;
  outputTokens: number;
  thoughtTokens: number;
  totalTokens: number;
}

function formatInt(value: number): string {
  return value.toLocaleString('id-ID');
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function GenerateView({
  defaults,
  hasActiveCharacter,
  hasActiveLocation,
  hasActiveMaterial,
  hasActiveVideo,
  imageHistory,
  locationHistory,
  materialHistory,
  videoHistory,
  onApplyDefaults,
  onResetDefaults,
  onNavigate,
  onOpenImageItem,
  onOpenLocationItem,
  onOpenMaterialItem,
  onOpenVideoItem,
}: GenerateViewProps) {
  const [draft, setDraft] = useState<GenerateDefaults>(defaults);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  const handleSave = () => {
    onApplyDefaults(draft);
    setSavedFeedback('Pengaturan default disimpan dan diterapkan ke seluruh menu.');
    window.setTimeout(() => setSavedFeedback(null), 2600);
  };

  const handleReset = () => {
    onResetDefaults();
    setDraft({
      imageTargetModel: 'universal',
      videoTargetModel: 'universal',
      promptLanguage: 'id',
      detailLevel: 'detailed',
      videoAspectRatio: '16:9',
      sceneCount: 4,
    });
    setSavedFeedback('Pengaturan dikembalikan ke bawaan awal.');
    window.setTimeout(() => setSavedFeedback(null), 2400);
  };

  const stats = useMemo(() => {
    const entries: UsageEntry[] = [];

    const buckets: Record<'image' | 'location' | 'material' | 'video', BucketTotal> = {
      image: {
        label: 'Karakter',
        count: imageHistory.length,
        withUsage: 0,
        inputTokens: 0,
        outputTokens: 0,
        thoughtTokens: 0,
        totalTokens: 0,
      },
      location: {
        label: 'Lokasi',
        count: locationHistory.length,
        withUsage: 0,
        inputTokens: 0,
        outputTokens: 0,
        thoughtTokens: 0,
        totalTokens: 0,
      },
      material: {
        label: 'Baca Materi',
        count: materialHistory.length,
        withUsage: 0,
        inputTokens: 0,
        outputTokens: 0,
        thoughtTokens: 0,
        totalTokens: 0,
      },
      video: {
        label: 'Prompt Video',
        count: videoHistory.length,
        withUsage: 0,
        inputTokens: 0,
        outputTokens: 0,
        thoughtTokens: 0,
        totalTokens: 0,
      },
    };

    const addUsage = (bucket: BucketTotal, u?: TokenUsage) => {
      if (!u || u.totalTokens <= 0) return;
      bucket.withUsage += 1;
      bucket.inputTokens += u.inputTokens;
      bucket.outputTokens += u.outputTokens;
      bucket.thoughtTokens += u.thoughtTokens ?? 0;
      bucket.totalTokens += u.totalTokens;
    };

    for (const item of imageHistory) {
      if (item.result.usage) {
        addUsage(buckets.image, item.result.usage);
        entries.push({
          key: `img-${item.id}`,
          module: 'Karakter',
          title: item.result.title,
          createdAt: item.createdAt,
          usage: item.result.usage,
          onOpen: () => onOpenImageItem(item),
        });
      }
    }

    for (const item of locationHistory) {
      if (item.result.usage) {
        addUsage(buckets.location, item.result.usage);
        entries.push({
          key: `loc-${item.id}`,
          module: 'Lokasi',
          title: item.result.title,
          createdAt: item.createdAt,
          usage: item.result.usage,
          onOpen: () => onOpenLocationItem(item),
        });
      }
    }

    for (const item of materialHistory) {
      if (item.result.usage) {
        addUsage(buckets.material, item.result.usage);
        entries.push({
          key: `mat-${item.id}`,
          module: 'Baca Materi',
          title: item.result.title,
          createdAt: item.createdAt,
          usage: item.result.usage,
          onOpen: () => onOpenMaterialItem(item),
        });
      }
    }

    for (const item of videoHistory) {
      let videoTotal: TokenUsage | null = item.result.usage
        ? { ...item.result.usage }
        : null;

      for (const scene of item.result.scenes) {
        if (scene.usage && scene.usage.totalTokens > 0) {
          addUsage(buckets.video, scene.usage);
          if (videoTotal) {
            videoTotal = {
              inputTokens: videoTotal.inputTokens + scene.usage.inputTokens,
              outputTokens: videoTotal.outputTokens + scene.usage.outputTokens,
              thoughtTokens:
                (videoTotal.thoughtTokens ?? 0) + (scene.usage.thoughtTokens ?? 0),
              totalTokens: videoTotal.totalTokens + scene.usage.totalTokens,
              durationMs: (videoTotal.durationMs ?? 0) + (scene.usage.durationMs ?? 0),
            };
          } else {
            videoTotal = { ...scene.usage };
          }
        }
      }

      if (item.result.usage) {
        addUsage(buckets.video, item.result.usage);
      }

      if (videoTotal && videoTotal.totalTokens > 0) {
        entries.push({
          key: `vid-${item.id}`,
          module: 'Prompt Video',
          title: item.result.title,
          createdAt: item.createdAt,
          usage: videoTotal,
          onOpen: () => onOpenVideoItem(item),
        });
      }
    }

    const bucketList = [buckets.image, buckets.location, buckets.material, buckets.video];
    const totalExecutions = bucketList.reduce((acc, b) => acc + b.withUsage, 0);
    const totalInput = bucketList.reduce((acc, b) => acc + b.inputTokens, 0);
    const totalOutput = bucketList.reduce((acc, b) => acc + b.outputTokens, 0);
    const totalThought = bucketList.reduce((acc, b) => acc + b.thoughtTokens, 0);
    const totalTokens = bucketList.reduce((acc, b) => acc + b.totalTokens, 0);
    const avgTokens = totalExecutions > 0 ? Math.round(totalTokens / totalExecutions) : 0;

    entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return {
      bucketList,
      totalExecutions,
      totalInput,
      totalOutput,
      totalThought,
      totalTokens,
      avgTokens,
      recentEntries: entries.slice(0, 8),
    };
  }, [
    imageHistory,
    locationHistory,
    materialHistory,
    videoHistory,
    onOpenImageItem,
    onOpenLocationItem,
    onOpenMaterialItem,
    onOpenVideoItem,
  ]);

  const quickActions = [
    {
      id: 'studio' as ActiveView,
      title: 'Karakter',
      desc: 'Baca & nilai foto tokoh untuk konsistensi visual.',
      count: imageHistory.length,
      active: hasActiveCharacter,
      icon: UserRound,
    },
    {
      id: 'location' as ActiveView,
      title: 'Lokasi',
      desc: 'Baca gambar ruang atau latar tempat kejadian.',
      count: locationHistory.length,
      active: hasActiveLocation,
      icon: MapPin,
    },
    {
      id: 'material' as ActiveView,
      title: 'Baca Materi',
      desc: 'Ekstrak .doc, .pdf, .ppt, atau gambar jadi prompt.',
      count: materialHistory.length,
      active: hasActiveMaterial,
      icon: FileText,
    },
    {
      id: 'video' as ActiveView,
      title: 'Prompt Video',
      desc: 'Gabungkan semua acuan menjadi storyboard per scene.',
      count: videoHistory.length,
      active: hasActiveVideo,
      icon: Film,
    },
  ];

  return (
    <main className="mx-auto max-w-none px-5 py-10 sm:px-6 lg:px-10 lg:py-12">
      {/* Header */}
      <div className="max-w-2xl">
        <p className="font-mono text-xs font-medium uppercase tracking-wider text-zinc-500">
          Pusat Generasi &amp; Pemakaian Token
        </p>
        <h1 className="mt-2 font-display text-[clamp(2rem,3.2vw,2.9rem)] font-bold leading-[1.1] tracking-tight text-zinc-950">
          Kelola <span className="font-serif font-medium italic text-[#F5C451]">default prompt</span>{' '}
          dan pantau pemakaian token.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-zinc-600">
          Atur target generator, bahasa, dan rasio default untuk seluruh menu sekaligus. Isi API key Gemini Anda sendiri di bawah ini untuk memakai fitur AI.
        </p>
      </div>

      {/* Quick Launch Hub */}
      <ApiKeyPanel />

      <section className="mt-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="group flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 text-left hover:border-zinc-400 cursor-pointer transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-800 group-hover:bg-[#F5C451] group-hover:text-white transition-colors">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                      {item.count} tersimpan
                      {item.active ? ' · Aktif' : ''}
                    </span>
                  </div>
                  <h2 className="mt-4 font-display text-base font-bold text-zinc-950">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600">{item.desc}</p>
                </div>

                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#F5C451]">
                  <span>Buka menu</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Default Settings */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-950">
                Pengaturan Default Generasi
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                Otomatis diterapkan ke menu Karakter, Lokasi, Baca Materi, dan Prompt Video.
              </p>
            </div>
            <button
              type="button"
              onClick={handleReset}
              title="Kembalikan pengaturan awal"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950 shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          </div>

          <div className="mt-5 space-y-5">
            {/* Bahasa Prompt */}
            <div>
              <label
                htmlFor="gen-lang"
                className="block text-xs font-semibold text-zinc-700 mb-1.5"
              >
                Bahasa Output Prompt Default
              </label>
              <select
                id="gen-lang"
                value={draft.promptLanguage}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    promptLanguage: e.target.value as GenerateDefaults['promptLanguage'],
                  }))
                }
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F5C451] focus:outline-none"
              >
                {PROMPT_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Target Model Gambar */}
            <div>
              <label
                htmlFor="gen-img-model"
                className="block text-xs font-semibold text-zinc-700 mb-1.5"
              >
                Target Generator Gambar (Karakter, Lokasi &amp; Materi)
              </label>
              <select
                id="gen-img-model"
                value={draft.imageTargetModel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    imageTargetModel: e.target.value as GenerateDefaults['imageTargetModel'],
                  }))
                }
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F5C451] focus:outline-none"
              >
                {TARGET_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Detail Level */}
            <div>
              <label
                htmlFor="gen-detail"
                className="block text-xs font-semibold text-zinc-700 mb-1.5"
              >
                Gaya Detail Prompt (Karakter &amp; Lokasi)
              </label>
              <select
                id="gen-detail"
                value={draft.detailLevel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    detailLevel: e.target.value as GenerateDefaults['detailLevel'],
                  }))
                }
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F5C451] focus:outline-none"
              >
                {DETAIL_LEVELS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Target Model Video */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="gen-vid-model"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Target Generator Video
                </label>
                <select
                  id="gen-vid-model"
                  value={draft.videoTargetModel}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      videoTargetModel: e.target.value as GenerateDefaults['videoTargetModel'],
                    }))
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                >
                  {VIDEO_TARGET_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="gen-vid-ratio"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Rasio Aspek Video
                </label>
                <select
                  id="gen-vid-ratio"
                  value={draft.videoAspectRatio}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      videoAspectRatio: e.target.value as GenerateDefaults['videoAspectRatio'],
                    }))
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                >
                  {VIDEO_ASPECT_RATIOS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Default Scene Count */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="gen-scene-count" className="text-xs font-semibold text-zinc-700">
                  Jumlah Scene Default
                </label>
                <span className="font-mono text-xs font-semibold text-[#F5C451] tabular-nums">
                  {draft.sceneCount} scene
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={draft.sceneCount <= 2}
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, sceneCount: Math.max(2, prev.sceneCount - 1) }))
                  }
                  aria-label="Kurangi jumlah scene default"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  id="gen-scene-count"
                  type="range"
                  min={2}
                  max={10}
                  step={1}
                  value={draft.sceneCount}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, sceneCount: Number(e.target.value) }))
                  }
                  className="flex-1 accent-[#F5C451] cursor-pointer"
                />
                <button
                  type="button"
                  disabled={draft.sceneCount >= 10}
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, sceneCount: Math.min(10, prev.sceneCount + 1) }))
                  }
                  aria-label="Tambah jumlah scene default"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSave}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5C451] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#E0AE3A] cursor-pointer transition-colors"
            >
              <Check className="h-4 w-4" />
              <span>Simpan &amp; Terapkan ke Semua Form</span>
            </button>

            {savedFeedback && (
              <p className="text-xs font-medium text-[#F5C451]">{savedFeedback}</p>
            )}
          </div>
        </section>

        {/* Real Token Usage Summary */}
        <section className="space-y-6 lg:col-span-7">
          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <div className="border-b border-zinc-100 pb-4">
              <h2 className="font-display text-lg font-bold text-zinc-950">
                Ringkasan Pemakaian Token
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                Dihitung dari riwayat yang tersimpan di browser ini (maksimal 15 per menu), bukan seluruh pemakaian API key.
              </p>
            </div>

            <ApiKeyStatus />

            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-lg bg-zinc-50 p-3.5">
                <p className="text-[11px] font-medium text-zinc-500">Eksekusi Tercatat</p>
                <p className="mt-1 font-mono text-xl font-bold text-zinc-950 tabular-nums">
                  {formatInt(stats.totalExecutions)}
                </p>
              </div>
              <div className="rounded-lg bg-zinc-50 p-3.5">
                <p className="text-[11px] font-medium text-zinc-500">Token Input</p>
                <p className="mt-1 font-mono text-xl font-bold text-zinc-950 tabular-nums">
                  {formatInt(stats.totalInput)}
                </p>
              </div>
              <div className="rounded-lg bg-zinc-50 p-3.5">
                <p className="text-[11px] font-medium text-zinc-500">Token Output</p>
                <p className="mt-1 font-mono text-xl font-bold text-zinc-950 tabular-nums">
                  {formatInt(stats.totalOutput)}
                </p>
              </div>
              <div className="rounded-lg bg-[#F5C451]/5 p-3.5">
                <p className="text-[11px] font-medium text-[#F5C451]">Total Token</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#F5C451] tabular-nums">
                  {formatInt(stats.totalTokens)}
                </p>
              </div>
            </div>

            {stats.totalExecutions > 0 && (
              <p className="mt-3 font-mono text-[11px] text-zinc-500 tabular-nums">
                Rata-rata per eksekusi: {formatInt(stats.avgTokens)} token
                {stats.totalThought > 0
                  ? ` · Termasuk ${formatInt(stats.totalThought)} token penalaran`
                  : ''}
              </p>
            )}

            {/* Breakdown Table */}
            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500">
                    <th className="py-2 pr-3 font-semibold">Menu</th>
                    <th className="py-2 px-3 text-right font-semibold">Riwayat</th>
                    <th className="py-2 px-3 text-right font-semibold">Input</th>
                    <th className="py-2 px-3 text-right font-semibold">Output</th>
                    <th className="py-2 pl-3 text-right font-semibold">Total Token</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 font-mono tabular-nums">
                  {stats.bucketList.map((row) => (
                    <tr key={row.label} className="text-zinc-800">
                      <td className="py-2.5 pr-3 font-sans font-medium text-zinc-950">
                        {row.label}
                      </td>
                      <td className="py-2.5 px-3 text-right text-zinc-500">{row.count}</td>
                      <td className="py-2.5 px-3 text-right">{formatInt(row.inputTokens)}</td>
                      <td className="py-2.5 px-3 text-right">{formatInt(row.outputTokens)}</td>
                      <td className="py-2.5 pl-3 text-right font-semibold text-zinc-950">
                        {formatInt(row.totalTokens)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Recent Executions */}
            {stats.recentEntries.length > 0 ? (
              <div className="mt-6 border-t border-zinc-100 pt-5">
                <h3 className="text-xs font-semibold text-zinc-700 mb-3">
                  Riwayat Pemakaian Terbaru
                </h3>
                <ul className="divide-y divide-zinc-100">
                  {stats.recentEntries.map((entry) => (
                    <li
                      key={entry.key}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={entry.onOpen}
                          className="block truncate text-left text-xs font-semibold text-zinc-900 hover:text-[#F5C451] cursor-pointer"
                        >
                          {entry.title}
                        </button>
                        <p className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums">
                          {entry.module} · {formatDateTime(entry.createdAt)}
                        </p>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <p className="text-xs font-semibold text-zinc-900">
                          {formatInt(entry.usage.totalTokens)} tok
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {formatInt(entry.usage.inputTokens)} in / {formatInt(entry.usage.outputTokens)} out
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-6 border-t border-zinc-100 pt-5 text-xs leading-relaxed text-zinc-500">
                Belum ada catatan token pada riwayat baru. Jalankan analisis di menu{' '}
                <strong className="font-semibold text-zinc-700">Karakter</strong>,{' '}
                <strong className="font-semibold text-zinc-700">Lokasi</strong>,{' '}
                <strong className="font-semibold text-zinc-700">Baca Materi</strong>, atau{' '}
                <strong className="font-semibold text-zinc-700">Prompt Video</strong> untuk mulai
                merekam pemakaian token.
              </p>
            )}
          </div>

          {/* Server Config Info (No API key input UI) */}
          <div className="flex items-start gap-3.5 rounded-xl border border-zinc-200 bg-white p-5">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="text-xs leading-relaxed text-zinc-600">
              <p className="font-semibold text-zinc-900">API Key Milik Pengguna</p>
              <p className="mt-1">
                Setiap pengguna memakai API key Gemini sendiri yang diisi di bagian atas menu ini. Sisa kuota dapat
                diperiksa di Google AI Studio atau Google Cloud Console.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
