import { salinTeks } from '../utils/copy';
import { apiFetch } from '../utils/apiKey';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  PROMPT_LANGUAGES,
  VIDEO_ASPECT_RATIOS,
  VIDEO_TARGET_MODELS,
} from '../data/samples';
import type {
  AnalysisResult,
  HistoryItem,
  LocationAnalysisResult,
  LocationHistoryItem,
  LocationSourceMode,
  MaterialAnalysisResult,
  MaterialFileMeta,
  MaterialHistoryItem,
  MaterialSourceMode,
  SupportingCharacter,
  VideoAspectRatio,
  VideoPromptOptions,
  VideoPromptResult,
  VideoScene,
  VideoTargetModel,
} from '../types';
import { downloadTextFile } from '../utils/image';
import { UsageNotice } from './UsageNotice';

interface VideoPromptViewProps {
  // Active character result (from Karakter view)
  activeImageUrl: string | null;
  activeImageResult: AnalysisResult | null;
  imageHistory: HistoryItem[];
  // Active location result (from Lokasi view)
  activeLocationUrl: string | null;
  activeLocationResult: LocationAnalysisResult | null;
  locationHistory: LocationHistoryItem[];
  // Active material result (from Baca Materi view)
  activeMaterialMeta: MaterialFileMeta | null;
  activeMaterialResult: MaterialAnalysisResult | null;
  materialHistory: MaterialHistoryItem[];
  // Controlled video state persisted in App
  imageSourceId: string;
  imageSourcePrompt: string;
  imageThumbnailUrl: string | null;
  supportingCharacters: SupportingCharacter[];
  locationSourceMode: LocationSourceMode;
  locationSourceId: string;
  customLocationTitle: string;
  locationSourcePrompt: string;
  locationThumbnailUrl: string | null;
  materialSourceMode: MaterialSourceMode;
  materialSourceId: string;
  customMaterialTitle: string;
  materialSourceText: string;
  options: VideoPromptOptions;
  result: VideoPromptResult | null;
  isGenerating: boolean;
  errorMessage: string | null;
  onImageSourceChange: (id: string, prompt: string, thumb: string | null, label: string) => void;
  onImagePromptEdit: (prompt: string) => void;
  onSupportingCharactersChange: (next: SupportingCharacter[]) => void;
  onLocationModeChange: (mode: LocationSourceMode) => void;
  onLocationSourceChange: (id: string, prompt: string, thumb: string | null, label: string) => void;
  onCustomLocationTitleChange: (title: string) => void;
  onLocationPromptEdit: (prompt: string) => void;
  onMaterialModeChange: (mode: MaterialSourceMode) => void;
  onMaterialSourceChange: (id: string, text: string, label: string) => void;
  onCustomMaterialTitleChange: (title: string) => void;
  onMaterialTextEdit: (text: string) => void;
  onOptionsChange: (patch: Partial<VideoPromptOptions>) => void;
  onGenerate: (sceneCountOverride?: number) => void;
  onSceneUpdated: (sceneIndex: number, updatedScene: VideoScene) => void;
  onSceneDurationLocalChange: (sceneIndex: number, newDuration: number) => void;
  onReset: () => void;
}

function formatTimecode(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function buildCombinedScenePrompt(scene: VideoScene, lang: 'id' | 'en'): string {
  const basePrompt = (lang === 'id' ? scene.promptIndonesian : scene.promptEnglish).trim();
  const narration = (lang === 'id' ? scene.narrationIndonesian : scene.narrationEnglish).trim();

  if (lang === 'en') {
    return [
      basePrompt,
      `Duration: ${scene.durationSeconds} seconds (${scene.shotType})`,
      scene.cameraMovement.trim() ? `Camera Movement: ${scene.cameraMovement.trim()}` : '',
      scene.actionTiming.trim() ? `Action Timing: ${scene.actionTiming.trim()}` : '',
      narration ? `Narration / Voice-over: "${narration}"` : '',
      scene.transition.trim() ? `Transition: ${scene.transition.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    basePrompt,
    `Durasi: ${scene.durationSeconds} detik (${scene.shotType})`,
    scene.cameraMovement.trim() ? `Gerakan Kamera: ${scene.cameraMovement.trim()}` : '',
    scene.actionTiming.trim() ? `Rincian Waktu Aksi: ${scene.actionTiming.trim()}` : '',
    narration ? `Narasi / Voice-over: "${narration}"` : '',
    scene.transition.trim() ? `Transisi: ${scene.transition.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function VideoPromptView({
  activeImageUrl,
  activeImageResult,
  imageHistory,
  activeLocationUrl,
  activeLocationResult,
  locationHistory,
  activeMaterialMeta,
  activeMaterialResult,
  materialHistory,
  imageSourceId,
  imageSourcePrompt,
  imageThumbnailUrl,
  supportingCharacters,
  locationSourceMode,
  locationSourceId,
  customLocationTitle,
  locationSourcePrompt,
  locationThumbnailUrl,
  materialSourceMode,
  materialSourceId,
  customMaterialTitle,
  materialSourceText,
  options,
  result,
  isGenerating,
  errorMessage,
  onImageSourceChange,
  onImagePromptEdit,
  onSupportingCharactersChange,
  onLocationModeChange,
  onLocationSourceChange,
  onCustomLocationTitleChange,
  onLocationPromptEdit,
  onMaterialModeChange,
  onMaterialSourceChange,
  onCustomMaterialTitleChange,
  onMaterialTextEdit,
  onOptionsChange,
  onGenerate,
  onSceneUpdated,
  onSceneDurationLocalChange,
  onReset,
}: VideoPromptViewProps) {
  const [promptLang, setPromptLang] = useState<'id' | 'en'>(
    options.promptLanguage === 'en' ? 'en' : 'id',
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [adjustingScenes, setAdjustingScenes] = useState<Record<number, boolean>>({});
  const [sceneErrors, setSceneErrors] = useState<Record<number, string>>({});
  const [pendingSceneCount, setPendingSceneCount] = useState<number>(options.sceneCount);

  const adjustTimersRef = useRef<Record<number, number>>({});
  const adjustVersionRef = useRef<Record<number, number>>({});
  const sceneCountTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setPromptLang(options.promptLanguage === 'en' ? 'en' : 'id');
  }, [options.promptLanguage]);

  useEffect(() => {
    setPendingSceneCount(options.sceneCount);
  }, [options.sceneCount]);

  useEffect(() => {
    const timers = adjustTimersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => window.clearTimeout(timerId));
      if (sceneCountTimerRef.current !== null) {
        window.clearTimeout(sceneCountTimerRef.current);
      }
    };
  }, []);

  const characterChoices = useMemo(() => {
    const list: Array<{ id: string; label: string; prompt: string; thumb: string | null }> = [];
    if (activeImageResult) {
      list.push({
        id: 'active-image',
        label: `Aktif · ${activeImageResult.title}`,
        prompt:
          activeImageResult.prompts.mainIndonesian || activeImageResult.prompts.mainEnglish,
        thumb: activeImageUrl,
      });
    }
    for (const item of imageHistory) {
      if (
        activeImageResult &&
        item.result.title === activeImageResult.title &&
        item.result.prompts.mainIndonesian === activeImageResult.prompts.mainIndonesian
      ) {
        continue;
      }
      list.push({
        id: item.id,
        label: `${item.result.title} (${item.result.category})`,
        prompt: item.result.prompts.mainIndonesian || item.result.prompts.mainEnglish,
        thumb: item.thumbnailDataUrl,
      });
    }
    list.push({ id: 'manual', label: 'Tulis / tempel prompt manual', prompt: '', thumb: null });
    return list;
  }, [activeImageResult, activeImageUrl, imageHistory]);

  const locationChoices = useMemo(() => {
    const list: Array<{ id: string; label: string; prompt: string; thumb: string | null }> = [];
    if (activeLocationResult) {
      list.push({
        id: 'active-location',
        label: `Aktif · ${activeLocationResult.title}`,
        prompt:
          activeLocationResult.prompts.mainIndonesian ||
          activeLocationResult.prompts.mainEnglish,
        thumb: activeLocationUrl,
      });
    }
    for (const item of locationHistory) {
      if (
        activeLocationResult &&
        item.result.title === activeLocationResult.title &&
        item.result.prompts.mainIndonesian === activeLocationResult.prompts.mainIndonesian
      ) {
        continue;
      }
      list.push({
        id: item.id,
        label: `${item.result.title} (${item.result.category})`,
        prompt: item.result.prompts.mainIndonesian || item.result.prompts.mainEnglish,
        thumb: item.thumbnailDataUrl,
      });
    }
    return list;
  }, [activeLocationResult, activeLocationUrl, locationHistory]);

  const materialChoices = useMemo(() => {
    const list: Array<{ id: string; label: string; text: string }> = [];
    if (activeMaterialResult) {
      const combined = [
        activeMaterialResult.prompts.mainIndonesian,
        activeMaterialResult.keyPoints.length > 0
          ? `Poin penting:\n- ${activeMaterialResult.keyPoints.join('\n- ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      list.push({
        id: 'active-material',
        label: `Aktif · ${activeMaterialResult.title}${activeMaterialMeta ? ` (${activeMaterialMeta.name})` : ''}`,
        text: combined,
      });
    }
    for (const item of materialHistory) {
      if (
        activeMaterialResult &&
        item.result.title === activeMaterialResult.title &&
        item.result.prompts.mainIndonesian === activeMaterialResult.prompts.mainIndonesian
      ) {
        continue;
      }
      const combined = [
        item.result.prompts.mainIndonesian,
        item.result.keyPoints.length > 0
          ? `Poin penting:\n- ${item.result.keyPoints.join('\n- ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      list.push({
        id: item.id,
        label: `${item.result.title} (.${item.meta.ext.toUpperCase()})`,
        text: combined,
      });
    }
    return list;
  }, [activeMaterialMeta, activeMaterialResult, materialHistory]);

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

  const totalDuration = useMemo(() => {
    if (!result) return 0;
    return result.scenes.reduce((sum, s) => sum + s.durationSeconds, 0);
  }, [result]);

  const sceneRanges = useMemo(() => {
    if (!result) return [];
    let cursor = 0;
    return result.scenes.map((s) => {
      const start = cursor;
      cursor += s.durationSeconds;
      return { start, end: cursor };
    });
  }, [result]);

  const handleAddSupportingCharacter = () => {
    const nextIdx = supportingCharacters.length + 1;
    const newEntry: SupportingCharacter = {
      id: `supp-${Date.now()}-${nextIdx}`,
      role: `Karakter Pendukung ${nextIdx}`,
      sourceId: 'manual',
      label: 'Tulis manual',
      prompt: '',
      thumbnailUrl: null,
    };
    onSupportingCharactersChange([...supportingCharacters, newEntry]);
  };

  const handleUpdateSupporting = (id: string, patch: Partial<SupportingCharacter>) => {
    onSupportingCharactersChange(
      supportingCharacters.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    );
  };

  const handleRemoveSupporting = (id: string) => {
    onSupportingCharactersChange(supportingCharacters.filter((c) => c.id !== id));
  };

  const triggerSceneAdjustment = async (
    sceneIndex: number,
    sceneSnapshot: VideoScene,
    newDuration: number,
  ) => {
    const version = (adjustVersionRef.current[sceneIndex] ?? 0) + 1;
    adjustVersionRef.current[sceneIndex] = version;

    setAdjustingScenes((prev) => ({ ...prev, [sceneIndex]: true }));
    setSceneErrors((prev) => {
      const next = { ...prev };
      delete next[sceneIndex];
      return next;
    });

    try {
      const response = await apiFetch('/api/adjust-video-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scene: sceneSnapshot,
          durationSeconds: newDuration,
          totalScenes: result?.scenes.length ?? options.sceneCount,
          imagePrompt: imageSourcePrompt,
          locationPrompt: locationSourceMode === 'none' ? '' : locationSourcePrompt,
          materialText: materialSourceText,
          visualAnchor: result?.visualAnchor ?? '',
          targetModel: options.targetModel,
          aspectRatio: options.aspectRatio,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Gagal menyesuaikan durasi scene.');
      }
      if (adjustVersionRef.current[sceneIndex] === version) {
        onSceneUpdated(sceneIndex, data as VideoScene);
      }
    } catch (err: unknown) {
      if (adjustVersionRef.current[sceneIndex] === version) {
        setSceneErrors((prev) => ({
          ...prev,
          [sceneIndex]:
            err instanceof Error ? err.message : 'Gagal menyesuaikan prompt untuk durasi baru.',
        }));
      }
    } finally {
      if (adjustVersionRef.current[sceneIndex] === version) {
        setAdjustingScenes((prev) => ({ ...prev, [sceneIndex]: false }));
      }
    }
  };

  const handleDurationChange = (sceneIndex: number, rawDuration: number) => {
    if (!result) return;
    const clamped = Math.max(2, Math.min(20, Math.round(rawDuration)));
    const targetScene = result.scenes[sceneIndex];
    if (!targetScene) return;

    onSceneDurationLocalChange(sceneIndex, clamped);

    if (adjustTimersRef.current[sceneIndex]) {
      window.clearTimeout(adjustTimersRef.current[sceneIndex]);
    }
    adjustTimersRef.current[sceneIndex] = window.setTimeout(() => {
      void triggerSceneAdjustment(
        sceneIndex,
        { ...targetScene, durationSeconds: clamped },
        clamped,
      );
    }, 550);
  };

  const handleLiveSceneCountChange = (nextCount: number) => {
    const clamped = Math.max(2, Math.min(10, Math.round(nextCount)));
    setPendingSceneCount(clamped);
    onOptionsChange({ sceneCount: clamped });

    if (!result) return;
    if (sceneCountTimerRef.current !== null) {
      window.clearTimeout(sceneCountTimerRef.current);
    }
    sceneCountTimerRef.current = window.setTimeout(() => {
      onGenerate(clamped);
    }, 450);
  };

  const formatAllPrompts = () => {
    if (!result) return '';
    const lines = [
      `MafazaBelajar — Storyboard Prompt Video`,
      `Judul: ${result.title}`,
      `Jumlah Scene: ${result.scenes.length} scene`,
      `Total Durasi: ${totalDuration} detik (${formatTimecode(totalDuration)})`,
      `Rasio: ${options.aspectRatio} | Target: ${options.targetModel.toUpperCase()}`,
      '',
      `Panduan Konsistensi Visual: ${result.visualAnchor}`,
      `Musik & Suara: ${result.musicMood}`,
      '',
    ];

    result.scenes.forEach((scene, idx) => {
      const range = sceneRanges[idx];
      lines.push(
        `=== SCENE ${String(scene.sceneNumber).padStart(2, '0')}: ${scene.title} (${formatTimecode(range?.start ?? 0)}–${formatTimecode(range?.end ?? scene.durationSeconds)}) ===`,
        buildCombinedScenePrompt(scene, promptLang),
        '',
      );
    });
    return lines.join('\n');
  };

  const handleDownloadTxt = () => {
    if (!result) return;
    const slug = result.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    downloadTextFile(`prompt-video-${slug || 'storyboard'}.txt`, formatAllPrompts());
  };

  const hasLocationInput = locationSourceMode !== 'none' && locationSourcePrompt.trim().length > 0;
  const hasSupportingInput = supportingCharacters.some((c) => c.prompt.trim().length > 0);
  const canGenerate = Boolean(
    imageSourcePrompt.trim() || hasSupportingInput || hasLocationInput || materialSourceText.trim(),
  );

  return (
    <main className="mx-auto max-w-none px-6 py-10 lg:px-10 lg:py-14">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-7 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-zinc-500">
            Penggabungan karakter, lokasi, dan materi menjadi storyboard
          </p>
          <h1 className="mt-2 font-display text-[clamp(2rem,3.2vw,2.9rem)] font-bold leading-[1.1] tracking-tight text-zinc-950">
            Susun <span className="font-serif font-medium italic text-[#F5C451]">prompt video</span>{' '}
            per scene dengan durasi fleksibel.
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-zinc-600">
            Atur tokoh utama beserta karakter pendukung, tambahkan lokasi kejadian (opsional), dan
            materi. Hasil akhir prompt bersifat siap salin, sementara detail kamera, waktu aksi,
            narasi, dan transisi dapat Anda sesuaikan langsung.
          </p>
        </div>

        {result && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Buat Ulang Kosong</span>
          </button>
        )}
      </div>

      <div className="mt-9 grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
        {/* Form Builder */}
        <section className="space-y-7 lg:col-span-5">
          {/* 1. Prompt Visual (Karakter Gambar) */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="video-image-source" className="text-sm font-semibold text-zinc-950">
                1. Prompt Visual (Karakter Gambar)
              </label>
              <span className="text-xs text-zinc-500">Tokoh utama</span>
            </div>

            <select
              id="video-image-source"
              value={imageSourceId}
              onChange={(e) => {
                const chosen = characterChoices.find((c) => c.id === e.target.value);
                if (chosen) {
                  onImageSourceChange(chosen.id, chosen.prompt, chosen.thumb, chosen.label);
                }
              }}
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F5C451] focus:outline-none"
            >
              {characterChoices.map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.label}
                </option>
              ))}
            </select>

            {imageThumbnailUrl && (
              <div className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-white p-2.5">
                <img
                  src={imageThumbnailUrl}
                  alt="Acuan tokoh utama"
                  referrerPolicy="no-referrer"
                  className="h-14 w-16 rounded-md object-cover bg-zinc-100 shrink-0"
                />
                <p className="text-xs leading-relaxed text-zinc-600 line-clamp-2">
                  Identitas visual tokoh utama ini akan dijaga konsisten di seluruh scene.
                </p>
              </div>
            )}

            <textarea
              value={imageSourcePrompt}
              rows={3}
              onChange={(e) => onImagePromptEdit(e.target.value)}
              placeholder="Pilih hasil prompt dari menu Karakter atau tulis deskripsi tokoh utama di sini..."
              aria-label="Prompt visual tokoh utama"
              className="w-full rounded-lg border border-zinc-200 bg-white p-3 font-mono text-xs leading-relaxed text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-[#F5C451] focus:outline-none"
            />

            {/* Supporting Characters */}
            <div className="space-y-3 pt-2">
              {supportingCharacters.map((char, idx) => {
                const previewThumb =
                  char.thumbnailUrl ||
                  characterChoices.find((choice) => choice.id === char.sourceId)?.thumb ||
                  null;

                return (
                  <div
                    key={char.id}
                    className="space-y-2.5 rounded-lg border border-zinc-200 bg-white p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={char.role}
                        onChange={(e) => handleUpdateSupporting(char.id, { role: e.target.value })}
                        placeholder={`Peran pendukung ${idx + 1}`}
                        aria-label={`Peran karakter pendukung ${idx + 1}`}
                        className="flex-1 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold text-zinc-900 focus:border-[#F5C451] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveSupporting(char.id)}
                        aria-label={`Hapus ${char.role}`}
                        className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <select
                      value={char.sourceId}
                      aria-label={`Sumber ${char.role}`}
                      onChange={(e) => {
                        const chosen = characterChoices.find((c) => c.id === e.target.value);
                        if (chosen) {
                          handleUpdateSupporting(char.id, {
                            sourceId: chosen.id,
                            label: chosen.label,
                            prompt: chosen.prompt,
                            thumbnailUrl: chosen.thumb,
                          });
                        }
                      }}
                      className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800 focus:border-[#F5C451] focus:outline-none"
                    >
                      {characterChoices.map((choice) => (
                        <option key={choice.id} value={choice.id}>
                          {choice.label}
                        </option>
                      ))}
                    </select>

                    {previewThumb && (
                      <div className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-white p-2.5">
                        <img
                          src={previewThumb}
                          alt={`Acuan ${char.role || `karakter pendukung ${idx + 1}`}`}
                          referrerPolicy="no-referrer"
                          className="h-14 w-16 rounded-md object-cover bg-zinc-100 shrink-0"
                        />
                        <p className="text-xs leading-relaxed text-zinc-600 line-clamp-2">
                          Identitas visual karakter pendukung ini akan dijaga konsisten di seluruh scene.
                        </p>
                      </div>
                    )}

                    <textarea
                      value={char.prompt}
                      rows={2}
                      onChange={(e) => handleUpdateSupporting(char.id, { prompt: e.target.value })}
                      placeholder="Deskripsi penampilan / pakaian karakter pendukung..."
                      aria-label={`Prompt ${char.role}`}
                      className="w-full rounded-md border border-zinc-200 bg-zinc-50/70 p-2.5 font-mono text-xs leading-relaxed text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-[#F5C451] focus:bg-white focus:outline-none"
                    />
                  </div>
                );
              })}

              <button
                type="button"
                disabled={supportingCharacters.length >= 6}
                onClick={handleAddSupportingCharacter}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:border-zinc-500 hover:text-zinc-950 disabled:opacity-50 cursor-pointer transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Karakter Pendukung</span>
              </button>
            </div>
          </div>

          {/* 2. Prompt Lokasi (Opsional) */}
          <div className="space-y-3 border-t border-zinc-200 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-zinc-950">
                2. Prompt Lokasi <span className="font-normal text-zinc-500">(opsional)</span>
              </span>
              <div className="inline-flex items-center gap-1 rounded-lg bg-zinc-200/70 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => onLocationModeChange('none')}
                  className={`rounded-md px-2 py-1 font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    locationSourceMode === 'none'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Kosongkan
                </button>
                <button
                  type="button"
                  onClick={() => onLocationModeChange('library')}
                  className={`rounded-md px-2 py-1 font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    locationSourceMode === 'library'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Pilih Lokasi
                </button>
                <button
                  type="button"
                  onClick={() => onLocationModeChange('custom')}
                  className={`rounded-md px-2 py-1 font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    locationSourceMode === 'custom'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Entri Baru
                </button>
              </div>
            </div>

            {locationSourceMode === 'none' && (
              <p className="rounded-lg border border-dashed border-zinc-300 bg-white px-3.5 py-3 text-xs text-zinc-500">
                Lokasi dikosongkan. Sistem akan memilihkan latar yang paling sesuai dengan karakter
                dan materi.
              </p>
            )}

            {locationSourceMode === 'library' && (
              <>
                {locationChoices.length > 0 ? (
                  <>
                    <select
                      aria-label="Pilih prompt dari menu Lokasi"
                      value={locationSourceId}
                      onChange={(e) => {
                        const chosen = locationChoices.find((c) => c.id === e.target.value);
                        if (chosen) {
                          onLocationSourceChange(
                            chosen.id,
                            chosen.prompt,
                            chosen.thumb,
                            chosen.label,
                          );
                        }
                      }}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                    >
                      {locationChoices.map((choice) => (
                        <option key={choice.id} value={choice.id}>
                          {choice.label}
                        </option>
                      ))}
                    </select>

                    {locationThumbnailUrl && (
                      <div className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-white p-2.5">
                        <img
                          src={locationThumbnailUrl}
                          alt="Acuan lokasi"
                          referrerPolicy="no-referrer"
                          className="h-14 w-16 rounded-md object-cover bg-zinc-100 shrink-0"
                        />
                        <p className="text-xs leading-relaxed text-zinc-600 line-clamp-2">
                          Suasana, ruang, dan pencahayaan lokasi ini akan menjadi latar tiap scene.
                        </p>
                      </div>
                    )}

                    <textarea
                      value={locationSourcePrompt}
                      rows={3}
                      onChange={(e) => onLocationPromptEdit(e.target.value)}
                      placeholder="Prompt lokasi akan tampil di sini..."
                      aria-label="Prompt lokasi terpilih"
                      className="w-full rounded-lg border border-zinc-200 bg-white p-3 font-mono text-xs leading-relaxed text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                    />
                  </>
                ) : (
                  <p className="rounded-lg border border-dashed border-zinc-300 bg-white px-3.5 py-3 text-xs text-zinc-500">
                    Belum ada hasil dari menu Lokasi. Pilih tab <strong>Entri Baru</strong> atau
                    baca foto tempat di menu <strong>Lokasi</strong>.
                  </p>
                )}
              </>
            )}

            {locationSourceMode === 'custom' && (
              <>
                <input
                  type="text"
                  value={customLocationTitle}
                  onChange={(e) => onCustomLocationTitleChange(e.target.value)}
                  placeholder="Nama lokasi (opsional, mis. Laboratorium Komputer Sekolah)"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#F5C451] focus:outline-none"
                />
                <textarea
                  value={locationSourcePrompt}
                  rows={3}
                  onChange={(e) => onLocationPromptEdit(e.target.value)}
                  placeholder="Deskripsikan ruang, pencahayaan, waktu hari, dan properti lokasi kejadian..."
                  aria-label="Deskripsi lokasi baru"
                  className="w-full rounded-lg border border-zinc-200 bg-white p-3 font-mono text-xs leading-relaxed text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-[#F5C451] focus:outline-none"
                />
              </>
            )}
          </div>

          {/* 3. Konten / Materi */}
          <div className="space-y-3 border-t border-zinc-200 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-zinc-950">3. Konten / Materi</span>
              <div className="inline-flex items-center gap-1 rounded-lg bg-zinc-200/70 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => onMaterialModeChange('library')}
                  className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    materialSourceMode === 'library'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Pilih Materi
                </button>
                <button
                  type="button"
                  onClick={() => onMaterialModeChange('custom')}
                  className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    materialSourceMode === 'custom'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Entri Baru
                </button>
              </div>
            </div>

            {materialSourceMode === 'library' ? (
              materialChoices.length > 0 ? (
                <select
                  aria-label="Pilih prompt dari Baca Materi"
                  value={materialSourceId}
                  onChange={(e) => {
                    const chosen = materialChoices.find((c) => c.id === e.target.value);
                    if (chosen) {
                      onMaterialSourceChange(chosen.id, chosen.text, chosen.label);
                    }
                  }}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                >
                  {materialChoices.map((choice) => (
                    <option key={choice.id} value={choice.id}>
                      {choice.label}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="rounded-lg border border-dashed border-zinc-300 bg-white px-3.5 py-3 text-xs text-zinc-500">
                  Belum ada hasil dari menu Baca Materi. Gunakan tab <strong>Entri Baru</strong> di
                  atas untuk menulis materi langsung di form ini.
                </p>
              )
            ) : (
              <input
                type="text"
                value={customMaterialTitle}
                onChange={(e) => onCustomMaterialTitleChange(e.target.value)}
                placeholder="Judul materi (opsional, mis. Sistem Bilangan Digital)"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#F5C451] focus:outline-none"
              />
            )}

            <textarea
              value={materialSourceText}
              rows={4}
              onChange={(e) => onMaterialTextEdit(e.target.value)}
              placeholder={
                materialSourceMode === 'custom'
                  ? 'Tuliskan ringkasan materi, poin pembahasan, atau skrip inti yang akan dibagi menjadi beberapa scene...'
                  : 'Prompt dan poin inti dari dokumen Baca Materi akan tampil di sini...'
              }
              aria-label="Isi atau prompt materi"
              className="w-full rounded-lg border border-zinc-200 bg-white p-3 font-mono text-xs leading-relaxed text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-[#F5C451] focus:outline-none"
            />
          </div>

          {/* Pengaturan */}
          <div className="space-y-5 border-t border-zinc-200 pt-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-zinc-800">Jumlah Scene</label>
                <span className="font-mono text-xs font-semibold text-[#F5C451] tabular-nums">
                  {pendingSceneCount} scene
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={pendingSceneCount <= 2 || isGenerating}
                  onClick={() => handleLiveSceneCountChange(pendingSceneCount - 1)}
                  aria-label="Kurangi jumlah scene"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  type="range"
                  min={2}
                  max={10}
                  step={1}
                  value={pendingSceneCount}
                  disabled={isGenerating}
                  onChange={(e) => handleLiveSceneCountChange(Number(e.target.value))}
                  aria-label="Atur jumlah scene"
                  className="flex-1 accent-[#F5C451] cursor-pointer"
                />
                <button
                  type="button"
                  disabled={pendingSceneCount >= 10 || isGenerating}
                  onClick={() => handleLiveSceneCountChange(pendingSceneCount + 1)}
                  aria-label="Tambah jumlah scene"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-800 mb-2">
                Target Generator Video
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-200/70 p-1">
                {VIDEO_TARGET_MODELS.map((model) => {
                  const active = options.targetModel === model.id;
                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => onOptionsChange({ targetModel: model.id as VideoTargetModel })}
                      className={`rounded-md px-2 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-zinc-800 mb-1.5">
                  Rasio Video
                </label>
                <select
                  value={options.aspectRatio}
                  onChange={(e) =>
                    onOptionsChange({ aspectRatio: e.target.value as VideoAspectRatio })
                  }
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                >
                  {VIDEO_ASPECT_RATIOS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-800 mb-1.5">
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
                        className={`flex-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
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
                htmlFor="video-user-note"
                className="block text-xs font-semibold text-zinc-800 mb-1.5"
              >
                Catatan Gaya / Tempo <span className="font-normal text-zinc-500">(opsional)</span>
              </label>
              <input
                id="video-user-note"
                type="text"
                value={options.userNote}
                onChange={(e) => onOptionsChange({ userNote: e.target.value })}
                placeholder="Mis. gaya edukasi ramah, transisi halus, teks minimal di layar"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#F5C451] focus:outline-none"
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
              disabled={!canGenerate || isGenerating}
              onClick={() => onGenerate(pendingSceneCount)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#F5C451] px-5 py-3 text-sm font-semibold text-white hover:bg-[#E0AE3A] disabled:bg-zinc-300 disabled:text-zinc-500 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyusun {pendingSceneCount} Scene...</span>
                </>
              ) : (
                <>
                  <span>{result ? 'Susun Ulang Prompt Video' : 'Hasilkan Prompt Video'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </section>

        {/* Storyboard Result */}
        <section className="lg:col-span-7">
          {!result ? (
            <div className="flex min-h-[460px] flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-white px-8 py-16 text-center">
              {isGenerating ? (
                <>
                  <Loader2 className="h-7 w-7 animate-spin text-[#F5C451]" />
                  <h2 className="mt-4 font-display text-lg font-semibold text-zinc-950">
                    Merangkai {pendingSceneCount} scene video
                  </h2>
                  <p className="mt-1.5 max-w-md text-sm text-zinc-500">
                    Menggabungkan karakter, lokasi, dan alur materi beserta rekomendasi durasi detik
                    tiap scene.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-mono text-xs text-zinc-400">
                    {pendingSceneCount} scene · Rasio {options.aspectRatio}
                  </p>
                  <h2 className="mt-2 font-display text-xl font-semibold text-zinc-950">
                    Siap menyusun storyboard video
                  </h2>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-500">
                    Atur tokoh utama (beserta pendukung bila perlu), lokasi opsional, dan materi di
                    sebelah kiri, lalu klik{' '}
                    <strong className="font-semibold text-zinc-800">Hasilkan Prompt Video</strong>.
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Summary Header */}
              <div className="border-b border-zinc-200 pb-6">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-zinc-500 tabular-nums">
                      <span>{result.scenes.length} scene</span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span>
                        Total {totalDuration} detik ({formatTimecode(totalDuration)})
                      </span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span>{options.aspectRatio}</span>
                    </p>
                    <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-zinc-950">
                      {result.title}
                    </h2>
                  </div>

                  {isGenerating && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5C451]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Menyesuaikan jumlah scene...
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm leading-relaxed text-zinc-700">{result.summary}</p>
                <UsageNotice
                  usage={result.usage}
                  label="Pemakaian pembuatan storyboard"
                  className="mt-2.5"
                />

                <div className="mt-5 grid gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-zinc-500">Konsistensi Visual</p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-700">
                      {result.visualAnchor}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-zinc-500">Musik &amp; Audio</p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-700">{result.musicMood}</p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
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

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyText('all-video', formatAllPrompts())}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {copiedKey === 'all-video' ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#F5C451]" />
                          <span className="tersalin">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Salin Semua</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadTxt}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5C451] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E0AE3A] whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Unduh .txt</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Scene List */}
              <div className={`space-y-6 transition-opacity ${isGenerating ? 'opacity-60' : ''}`}>
                {result.scenes.map((scene, idx) => {
                  const range = sceneRanges[idx];
                  const isAdjusting = Boolean(adjustingScenes[idx]);
                  const sceneErr = sceneErrors[idx];
                  const combinedPrompt = buildCombinedScenePrompt(scene, promptLang);
                  const narrationValue =
                    promptLang === 'id' ? scene.narrationIndonesian : scene.narrationEnglish;
                  const copyKey = `scene-${idx}`;
                  const isDifferentFromRec = scene.durationSeconds !== scene.recommendedSeconds;

                  return (
                    <article
                      key={`${scene.sceneNumber}-${idx}`}
                      className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6"
                    >
                      <div className="flex flex-col justify-between gap-4 border-b border-zinc-100 pb-4 sm:flex-row sm:items-start">
                        <div className="min-w-0">
                          <p className="font-mono text-xs text-zinc-500 tabular-nums">
                            <span>Scene {String(scene.sceneNumber).padStart(2, '0')}</span>
                            <span aria-hidden="true" className="mx-1.5">·</span>
                            <span>
                              {formatTimecode(range?.start ?? 0)}–
                              {formatTimecode(range?.end ?? scene.durationSeconds)}
                            </span>
                            <span aria-hidden="true" className="mx-1.5">·</span>
                            <span>{scene.shotType}</span>
                          </p>
                          <h3 className="mt-1 font-display text-lg font-semibold text-zinc-950">
                            {scene.title}
                          </h3>
                          {scene.usage && (
                            <UsageNotice
                              usage={scene.usage}
                              label="Penyesuaian durasi"
                              className="mt-1"
                            />
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => copyText(copyKey, combinedPrompt)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5C451] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E0AE3A] whitespace-nowrap cursor-pointer transition-colors"
                          >
                            {copiedKey === copyKey ? (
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
                      </div>

                      {/* Duration Adjuster */}
                      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-semibold text-zinc-700">Durasi</span>
                          <button
                            type="button"
                            disabled={scene.durationSeconds <= 2}
                            onClick={() => handleDurationChange(idx, scene.durationSeconds - 1)}
                            aria-label={`Kurangi durasi Scene ${scene.sceneNumber}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <input
                            type="range"
                            min={2}
                            max={20}
                            step={1}
                            value={scene.durationSeconds}
                            onChange={(e) => handleDurationChange(idx, Number(e.target.value))}
                            aria-label={`Slider durasi Scene ${scene.sceneNumber}`}
                            className="w-28 sm:w-36 accent-[#F5C451] cursor-pointer"
                          />
                          <button
                            type="button"
                            disabled={scene.durationSeconds >= 20}
                            onClick={() => handleDurationChange(idx, scene.durationSeconds + 1)}
                            aria-label={`Tambah durasi Scene ${scene.sceneNumber}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <span className="font-mono text-xs font-semibold text-[#F5C451] tabular-nums w-12">
                            {scene.durationSeconds} dtk
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-zinc-500 tabular-nums">
                          {isAdjusting ? (
                            <span className="inline-flex items-center gap-1.5 text-[#F5C451] font-medium">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Menyesuaikan prompt...
                            </span>
                          ) : (
                            <>
                              <span>Rekomendasi: {scene.recommendedSeconds} dtk</span>
                              {isDifferentFromRec && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDurationChange(idx, scene.recommendedSeconds)
                                  }
                                  className="text-[#F5C451] hover:underline font-medium cursor-pointer"
                                >
                                  Gunakan
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {sceneErr && (
                        <p className="mt-2.5 text-xs font-medium text-red-700">{sceneErr}</p>
                      )}

                      {/* Read-only Final Ready-to-Copy Prompt View */}
                      <div className="mt-4">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-semibold text-zinc-600">
                            Hasil Prompt Siap Salin (hanya baca)
                          </span>
                        </div>
                        <div
                          aria-label={`Hasil prompt siap salin Scene ${scene.sceneNumber}`}
                          className={`whitespace-pre-wrap break-words rounded-lg border border-zinc-200 bg-zinc-50 p-4 font-mono text-[13px] leading-relaxed text-zinc-900 select-text transition-opacity ${
                            isAdjusting ? 'opacity-50' : ''
                          }`}
                        >
                          {combinedPrompt}
                        </div>
                      </div>

                      {/* 4 Editable Scene Detail Fields */}
                      <div className="mt-5 grid gap-4 border-t border-zinc-100 pt-4 text-xs sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`cam-${idx}`}
                            className="block font-semibold text-zinc-600 mb-1"
                          >
                            Gerakan Kamera
                          </label>
                          <textarea
                            id={`cam-${idx}`}
                            rows={2}
                            value={scene.cameraMovement}
                            onChange={(e) =>
                              onSceneUpdated(idx, { ...scene, cameraMovement: e.target.value })
                            }
                            className="w-full rounded-md border border-zinc-200 bg-white p-2.5 text-xs leading-relaxed text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`timing-${idx}`}
                            className="block font-semibold text-zinc-600 mb-1"
                          >
                            Rincian Waktu Aksi
                          </label>
                          <textarea
                            id={`timing-${idx}`}
                            rows={2}
                            value={scene.actionTiming}
                            onChange={(e) =>
                              onSceneUpdated(idx, { ...scene, actionTiming: e.target.value })
                            }
                            className="w-full rounded-md border border-zinc-200 bg-white p-2.5 text-xs leading-relaxed text-zinc-900 tabular-nums focus:border-[#F5C451] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`narr-${idx}`}
                            className="block font-semibold text-zinc-600 mb-1"
                          >
                            Narasi / Voice-over
                          </label>
                          <textarea
                            id={`narr-${idx}`}
                            rows={3}
                            value={narrationValue}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              onSceneUpdated(
                                idx,
                                promptLang === 'id'
                                  ? { ...scene, narrationIndonesian: nextVal }
                                  : { ...scene, narrationEnglish: nextVal },
                              );
                            }}
                            className="w-full rounded-md border border-zinc-200 bg-white p-2.5 text-xs leading-relaxed text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`trans-${idx}`}
                            className="block font-semibold text-zinc-600 mb-1"
                          >
                            Transisi
                          </label>
                          <input
                            id={`trans-${idx}`}
                            type="text"
                            value={scene.transition}
                            onChange={(e) =>
                              onSceneUpdated(idx, { ...scene, transition: e.target.value })
                            }
                            className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-900 focus:border-[#F5C451] focus:outline-none"
                          />
                          <p className="mt-2 text-[11px] text-zinc-500">
                            Setiap perubahan pada 4 kolom di atas langsung memperbarui kotak prompt
                            siap salin.
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
