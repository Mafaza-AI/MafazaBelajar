import { apiFetch } from './utils/apiKey';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnalysisView } from './components/AnalysisView';
import { GenerateView } from './components/GenerateView';
import { Header } from './components/Header';
import { HistoryView } from './components/HistoryView';
import { Lightbox } from './components/Lightbox';
import { LocationView } from './components/LocationView';
import { MaterialView } from './components/MaterialView';
import { RubricView } from './components/RubricView';
import { UploadStage } from './components/UploadStage';
import { VideoPromptView } from './components/VideoPromptView';
import type {
  ActiveView,
  AnalysisOptions,
  AnalysisResult,
  GenerateDefaults,
  HistoryItem,
  ImageMeta,
  LocationAnalysisResult,
  LocationHistoryItem,
  LocationOptions,
  LocationSourceMode,
  MaterialAnalysisResult,
  MaterialFileMeta,
  MaterialHistoryItem,
  MaterialOptions,
  MaterialPrompts,
  MaterialSourceMode,
  PromptSet,
  SampleImage,
  SupportingCharacter,
  VideoHistoryItem,
  VideoPromptOptions,
  VideoPromptResult,
  VideoScene,
} from './types';
import {
  createThumbnailDataUrl,
  extractDataUrlParts,
  loadImageUrlAsPayload,
  MATERIAL_ACCEPT_ATTR,
  readFileAsImagePayload,
  readFileAsMaterialPayload,
} from './utils/image';

const STORAGE_KEY = 'mafazabelajar_history_v1';
const LOCATION_STORAGE_KEY = 'mafazabelajar_location_history_v1';
const MATERIAL_STORAGE_KEY = 'mafazabelajar_material_history_v1';
const VIDEO_STORAGE_KEY = 'mafazabelajar_video_history_v1';
const DEFAULTS_STORAGE_KEY = 'mafaza_generate_defaults_v1';
const MAX_HISTORY_ITEMS = 15;

const INITIAL_DEFAULTS: GenerateDefaults = {
  imageTargetModel: 'universal',
  videoTargetModel: 'universal',
  promptLanguage: 'id',
  detailLevel: 'detailed',
  videoAspectRatio: '16:9',
  sceneCount: 4,
};

const STORAGE_ERROR_EVENT = 'mafazabelajar:storage-error';

function reportStorageError(): void {
  window.setTimeout(() => window.dispatchEvent(new Event(STORAGE_ERROR_EVENT)), 0);
}

function loadDefaults(): GenerateDefaults {
  try {
    const raw = window.localStorage.getItem(DEFAULTS_STORAGE_KEY);
    if (!raw) return INITIAL_DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<GenerateDefaults>;
    return {
      imageTargetModel: parsed.imageTargetModel ?? INITIAL_DEFAULTS.imageTargetModel,
      videoTargetModel: parsed.videoTargetModel ?? INITIAL_DEFAULTS.videoTargetModel,
      promptLanguage: parsed.promptLanguage ?? INITIAL_DEFAULTS.promptLanguage,
      detailLevel: parsed.detailLevel ?? INITIAL_DEFAULTS.detailLevel,
      videoAspectRatio: parsed.videoAspectRatio ?? INITIAL_DEFAULTS.videoAspectRatio,
      sceneCount:
        typeof parsed.sceneCount === 'number' && parsed.sceneCount >= 2 && parsed.sceneCount <= 10
          ? Math.round(parsed.sceneCount)
          : INITIAL_DEFAULTS.sceneCount,
    };
  } catch {
    return INITIAL_DEFAULTS;
  }
}

function saveDefaults(next: GenerateDefaults): void {
  try {
    window.localStorage.setItem(DEFAULTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    reportStorageError();
  }
}

function loadStorageArray<T>(key: string): T[] {
  try {
    const raw =
      window.localStorage.getItem(key) ??
      window.localStorage.getItem(key.replace('mafazabelajar_', 'lensaprompt_'));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStorageArray<T>(key: string, items: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    reportStorageError();
  }
}

function formatMaterialCombinedText(res: MaterialAnalysisResult): string {
  return [
    res.prompts.mainIndonesian,
    res.keyPoints.length > 0 ? `Poin penting:\n- ${res.keyPoints.join('\n- ')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export default function App() {
  const [storageFailed, setStorageFailed] = useState(false);

  useEffect(() => {
    const onFail = () => setStorageFailed(true);
    window.addEventListener(STORAGE_ERROR_EVENT, onFail);
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, onFail);
  }, []);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const locationInputRef = useRef<HTMLInputElement | null>(null);
  const materialInputRef = useRef<HTMLInputElement | null>(null);

  const [activeView, setActiveView] = useState<ActiveView>('generate');

  const [generateDefaults, setGenerateDefaults] = useState<GenerateDefaults>(() => loadDefaults());

  // Karakter (Image Studio) state
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [meta, setMeta] = useState<ImageMeta | null>(null);
  const [options, setOptions] = useState<AnalysisOptions>(() => {
    const d = loadDefaults();
    return {
      targetModel: d.imageTargetModel,
      promptLanguage: d.promptLanguage,
      detailLevel: d.detailLevel,
      userNote: '',
    };
  });
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>(() =>
    loadStorageArray<HistoryItem>(STORAGE_KEY),
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Lokasi state
  const [locationPreviewUrl, setLocationPreviewUrl] = useState<string | null>(null);
  const [locationBase64, setLocationBase64] = useState<string | null>(null);
  const [locationMeta, setLocationMeta] = useState<ImageMeta | null>(null);
  const [locationOptions, setLocationOptions] = useState<LocationOptions>(() => {
    const d = loadDefaults();
    return {
      targetModel: d.imageTargetModel,
      promptLanguage: d.promptLanguage,
      detailLevel: d.detailLevel,
      userNote: '',
    };
  });
  const [locationResult, setLocationResult] = useState<LocationAnalysisResult | null>(null);
  const [activeLocationHistoryId, setActiveLocationHistoryId] = useState<string | null>(null);
  const [locationHistory, setLocationHistory] = useState<LocationHistoryItem[]>(() =>
    loadStorageArray<LocationHistoryItem>(LOCATION_STORAGE_KEY),
  );
  const [isAnalyzingLocation, setIsAnalyzingLocation] = useState(false);
  const [loadingLocationSampleId, setLoadingLocationSampleId] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Material Reader state
  const [materialMeta, setMaterialMeta] = useState<MaterialFileMeta | null>(null);
  const [materialBase64, setMaterialBase64] = useState<string | null>(null);
  const [materialPreviewUrl, setMaterialPreviewUrl] = useState<string | null>(null);
  const [materialOptions, setMaterialOptions] = useState<MaterialOptions>(() => {
    const d = loadDefaults();
    return {
      promptGoal: 'comprehensive',
      targetModel: d.imageTargetModel,
      promptLanguage: d.promptLanguage,
      userNote: '',
    };
  });
  const [materialResult, setMaterialResult] = useState<MaterialAnalysisResult | null>(null);
  const [activeMaterialHistoryId, setActiveMaterialHistoryId] = useState<string | null>(null);
  const [materialHistory, setMaterialHistory] = useState<MaterialHistoryItem[]>(() =>
    loadStorageArray<MaterialHistoryItem>(MATERIAL_STORAGE_KEY),
  );
  const [isAnalyzingMaterial, setIsAnalyzingMaterial] = useState(false);
  const [materialError, setMaterialError] = useState<string | null>(null);

  // Video Prompt state
  const [videoImageSourceId, setVideoImageSourceId] = useState<string>('manual');
  const [videoImageLabel, setVideoImageLabel] = useState<string>('Tulis manual');
  const [videoImagePrompt, setVideoImagePrompt] = useState<string>('');
  const [videoImageThumb, setVideoImageThumb] = useState<string | null>(null);
  const [supportingCharacters, setSupportingCharacters] = useState<SupportingCharacter[]>([]);

  const [videoLocationMode, setVideoLocationMode] = useState<LocationSourceMode>('none');
  const [videoLocationSourceId, setVideoLocationSourceId] = useState<string>('');
  const [videoLocationLabel, setVideoLocationLabel] = useState<string>('');
  const [videoCustomLocationTitle, setVideoCustomLocationTitle] = useState<string>('');
  const [videoLocationPrompt, setVideoLocationPrompt] = useState<string>('');
  const [videoLocationThumb, setVideoLocationThumb] = useState<string | null>(null);

  const [videoMaterialMode, setVideoMaterialMode] = useState<MaterialSourceMode>('custom');
  const [videoMaterialSourceId, setVideoMaterialSourceId] = useState<string>('');
  const [videoMaterialLabel, setVideoMaterialLabel] = useState<string>('');
  const [videoCustomMaterialTitle, setVideoCustomMaterialTitle] = useState<string>('');
  const [videoMaterialText, setVideoMaterialText] = useState<string>('');

  const [videoOptions, setVideoOptions] = useState<VideoPromptOptions>(() => {
    const d = loadDefaults();
    return {
      targetModel: d.videoTargetModel,
      aspectRatio: d.videoAspectRatio,
      sceneCount: d.sceneCount,
      promptLanguage: d.promptLanguage,
      userNote: '',
    };
  });
  const [videoResult, setVideoResult] = useState<VideoPromptResult | null>(null);
  const [activeVideoHistoryId, setActiveVideoHistoryId] = useState<string | null>(null);
  const [videoHistory, setVideoHistory] = useState<VideoHistoryItem[]>(() =>
    loadStorageArray<VideoHistoryItem>(VIDEO_STORAGE_KEY),
  );
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  const [lightboxState, setLightboxState] = useState<{
    src: string;
    alt: string;
    caption?: string;
  } | null>(null);

  // Auto-populate video source selectors when opening Prompt Video if still empty
  const handleNavigate = useCallback(
    (view: ActiveView) => {
      setActiveView(view);
      if (view === 'video') {
        if (!videoImagePrompt.trim()) {
          if (result) {
            setVideoImageSourceId('active-image');
            setVideoImageLabel(`Aktif · ${result.title}`);
            setVideoImagePrompt(result.prompts.mainIndonesian || result.prompts.mainEnglish);
            setVideoImageThumb(previewUrl);
          } else if (history.length > 0) {
            const first = history[0];
            setVideoImageSourceId(first.id);
            setVideoImageLabel(`${first.result.title} (${first.result.category})`);
            setVideoImagePrompt(
              first.result.prompts.mainIndonesian || first.result.prompts.mainEnglish,
            );
            setVideoImageThumb(first.thumbnailDataUrl);
          }
        }
        if (!videoMaterialText.trim()) {
          if (materialResult) {
            setVideoMaterialMode('library');
            setVideoMaterialSourceId('active-material');
            setVideoMaterialLabel(`Aktif · ${materialResult.title}`);
            setVideoMaterialText(formatMaterialCombinedText(materialResult));
          } else if (materialHistory.length > 0) {
            const firstMat = materialHistory[0];
            setVideoMaterialMode('library');
            setVideoMaterialSourceId(firstMat.id);
            setVideoMaterialLabel(`${firstMat.result.title} (.${firstMat.meta.ext.toUpperCase()})`);
            setVideoMaterialText(formatMaterialCombinedText(firstMat.result));
          }
        }
      }
    },
    [
      videoImagePrompt,
      videoMaterialText,
      result,
      previewUrl,
      history,
      materialResult,
      materialHistory,
    ],
  );

  const handleFileSelected = useCallback(async (file: File) => {
    setErrorMessage(null);
    try {
      const payload = await readFileAsImagePayload(file);
      setPreviewUrl(payload.dataUrl);
      setImageBase64(payload.base64);
      setMeta(payload.meta);
      setResult(null);
      setActiveHistoryId(null);
      setActiveView('studio');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal memuat gambar karakter.');
    }
  }, []);

  const handleLocationFileSelected = useCallback(async (file: File) => {
    setLocationError(null);
    try {
      const payload = await readFileAsImagePayload(file);
      setLocationPreviewUrl(payload.dataUrl);
      setLocationBase64(payload.base64);
      setLocationMeta(payload.meta);
      setLocationResult(null);
      setActiveLocationHistoryId(null);
      setActiveView('location');
    } catch (err: unknown) {
      setLocationError(err instanceof Error ? err.message : 'Gagal memuat gambar lokasi.');
    }
  }, []);

  const handleMaterialFileSelected = useCallback(async (file: File) => {
    setMaterialError(null);
    try {
      const payload = await readFileAsMaterialPayload(file);
      setMaterialMeta(payload.meta);
      setMaterialBase64(payload.base64);
      setMaterialPreviewUrl(payload.previewDataUrl);
      setMaterialResult(null);
      setActiveMaterialHistoryId(null);
      setActiveView('material');
    } catch (err: unknown) {
      setMaterialError(err instanceof Error ? err.message : 'Gagal memuat berkas materi.');
    }
  }, []);

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            if (activeView === 'location') {
              void handleLocationFileSelected(file);
            } else if (activeView === 'material') {
              void handleMaterialFileSelected(file);
            } else if (activeView === 'studio') {
              void handleFileSelected(file);
            }
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [activeView, handleFileSelected, handleLocationFileSelected, handleMaterialFileSelected]);

  const runAnalysis = useCallback(
    async (payload: {
      dataUrl: string;
      base64: string;
      meta: ImageMeta;
      opts: AnalysisOptions;
    }) => {
      setIsAnalyzing(true);
      setErrorMessage(null);

      try {
        const response = await apiFetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: payload.base64,
            mimeType: payload.meta.mimeType,
            targetModel: payload.opts.targetModel,
            promptLanguage: payload.opts.promptLanguage,
            detailLevel: payload.opts.detailLevel,
            userNote: payload.opts.userNote,
            aspectRatio: payload.meta.aspectRatio,
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Gagal menganalisis gambar.');
        }

        const analysis = data as AnalysisResult;
        setResult(analysis);

        const thumbnailDataUrl = await createThumbnailDataUrl(payload.dataUrl);
        const newId = `lp-${Date.now()}`;
        const entry: HistoryItem = {
          id: newId,
          createdAt: new Date().toISOString(),
          thumbnailDataUrl,
          meta: payload.meta,
          options: payload.opts,
          result: analysis,
        };
        setActiveHistoryId(newId);
        setHistory((prev) => {
          const updated = [entry, ...prev].slice(0, MAX_HISTORY_ITEMS);
          saveStorageArray(STORAGE_KEY, updated);
          return updated;
        });
      } catch (err: unknown) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Terjadi kesalahan saat menganalisis gambar.',
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    [],
  );

  const runLocationAnalysis = useCallback(
    async (payload: {
      dataUrl: string;
      base64: string;
      meta: ImageMeta;
      opts: LocationOptions;
    }) => {
      setIsAnalyzingLocation(true);
      setLocationError(null);

      try {
        const response = await apiFetch('/api/analyze-location', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: payload.base64,
            mimeType: payload.meta.mimeType,
            targetModel: payload.opts.targetModel,
            promptLanguage: payload.opts.promptLanguage,
            detailLevel: payload.opts.detailLevel,
            userNote: payload.opts.userNote,
            aspectRatio: payload.meta.aspectRatio,
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Gagal membaca gambar lokasi.');
        }

        const analysis = data as LocationAnalysisResult;
        setLocationResult(analysis);

        const thumbnailDataUrl = await createThumbnailDataUrl(payload.dataUrl);
        const newId = `loc-${Date.now()}`;
        const entry: LocationHistoryItem = {
          id: newId,
          createdAt: new Date().toISOString(),
          thumbnailDataUrl,
          meta: payload.meta,
          options: payload.opts,
          result: analysis,
        };
        setActiveLocationHistoryId(newId);
        setLocationHistory((prev) => {
          const updated = [entry, ...prev].slice(0, MAX_HISTORY_ITEMS);
          saveStorageArray(LOCATION_STORAGE_KEY, updated);
          return updated;
        });
      } catch (err: unknown) {
        setLocationError(
          err instanceof Error ? err.message : 'Terjadi kesalahan saat membaca gambar lokasi.',
        );
      } finally {
        setIsAnalyzingLocation(false);
      }
    },
    [],
  );

  const handleAnalyzeMaterial = useCallback(async () => {
    if (!materialMeta || !materialBase64) return;
    setIsAnalyzingMaterial(true);
    setMaterialError(null);

    try {
      const response = await apiFetch('/api/analyze-material', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64: materialBase64,
          fileName: materialMeta.name,
          fileExt: materialMeta.ext,
          mimeType: materialMeta.mimeType,
          promptGoal: materialOptions.promptGoal,
          targetModel: materialOptions.targetModel,
          userNote: materialOptions.userNote,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Gagal membaca dokumen materi.');
      }

      const analysis = data as MaterialAnalysisResult;
      setMaterialResult(analysis);

      const thumbnailDataUrl = materialPreviewUrl
        ? await createThumbnailDataUrl(materialPreviewUrl)
        : null;
      const newId = `mat-${Date.now()}`;
      const entry: MaterialHistoryItem = {
        id: newId,
        createdAt: new Date().toISOString(),
        meta: materialMeta,
        thumbnailDataUrl,
        options: materialOptions,
        result: analysis,
      };
      setActiveMaterialHistoryId(newId);
      setMaterialHistory((prev) => {
        const updated = [entry, ...prev].slice(0, MAX_HISTORY_ITEMS);
        saveStorageArray(MATERIAL_STORAGE_KEY, updated);
        return updated;
      });
    } catch (err: unknown) {
      setMaterialError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat membaca materi.',
      );
    } finally {
      setIsAnalyzingMaterial(false);
    }
  }, [materialMeta, materialBase64, materialOptions, materialPreviewUrl]);

  const handleGenerateVideo = useCallback(
    async (sceneCountOverride?: number) => {
      const effectiveLocationPrompt =
        videoLocationMode === 'none' ? '' : videoLocationPrompt.trim();
      const effectiveLocationTitle =
        videoLocationMode === 'custom'
          ? videoCustomLocationTitle.trim() || 'Lokasi Baru'
          : videoLocationMode === 'library'
            ? videoLocationLabel || 'Referensi Lokasi'
            : '';

      if (
        !videoImagePrompt.trim() &&
        !supportingCharacters.some((c) => c.prompt.trim().length > 0) &&
        !effectiveLocationPrompt &&
        !videoMaterialText.trim()
      ) {
        return;
      }

      const targetSceneCount = sceneCountOverride ?? videoOptions.sceneCount;
      const effectiveOptions: VideoPromptOptions = {
        ...videoOptions,
        sceneCount: targetSceneCount,
      };

      setIsGeneratingVideo(true);
      setVideoError(null);

      try {
        const matTitle =
          videoMaterialMode === 'custom'
            ? videoCustomMaterialTitle.trim() || 'Materi Baru'
            : videoMaterialLabel || 'Materi';

        const response = await apiFetch('/api/generate-video-prompts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imagePrompt: videoImagePrompt,
            supportingCharacters: supportingCharacters
              .filter((c) => c.prompt.trim().length > 0)
              .map((c) => ({ role: c.role, prompt: c.prompt })),
            locationPrompt: effectiveLocationPrompt,
            locationTitle: effectiveLocationTitle,
            materialTitle: matTitle,
            materialText: videoMaterialText,
            sceneCount: targetSceneCount,
            targetModel: effectiveOptions.targetModel,
            aspectRatio: effectiveOptions.aspectRatio,
            userNote: effectiveOptions.userNote,
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Gagal menyusun prompt video.');
        }

        const generated = data as VideoPromptResult;
        setVideoResult(generated);

        const thumbForHistory = videoImageThumb
          ? await createThumbnailDataUrl(videoImageThumb, 360)
          : null;

        const newId = `vid-${Date.now()}`;
        const entry: VideoHistoryItem = {
          id: newId,
          createdAt: new Date().toISOString(),
          imageSourceLabel: videoImageLabel || 'Prompt Karakter',
          imageSourcePrompt: videoImagePrompt,
          imageThumbnailUrl: thumbForHistory,
          supportingCharacters,
          locationSourceMode: videoLocationMode,
          locationSourceLabel: effectiveLocationTitle,
          locationSourcePrompt: effectiveLocationPrompt,
          materialSourceMode: videoMaterialMode,
          materialSourceLabel: matTitle,
          materialSourceText: videoMaterialText,
          options: effectiveOptions,
          result: generated,
        };
        setActiveVideoHistoryId(newId);
        setVideoHistory((prev) => {
          const updated = [entry, ...prev].slice(0, MAX_HISTORY_ITEMS);
          saveStorageArray(VIDEO_STORAGE_KEY, updated);
          return updated;
        });
      } catch (err: unknown) {
        setVideoError(
          err instanceof Error ? err.message : 'Terjadi kesalahan saat menyusun prompt video.',
        );
      } finally {
        setIsGeneratingVideo(false);
      }
    },
    [
      videoImagePrompt,
      videoImageLabel,
      videoImageThumb,
      supportingCharacters,
      videoLocationMode,
      videoLocationPrompt,
      videoLocationLabel,
      videoCustomLocationTitle,
      videoMaterialMode,
      videoMaterialLabel,
      videoCustomMaterialTitle,
      videoMaterialText,
      videoOptions,
    ],
  );

  const persistVideoUpdate = useCallback(
    (updatedResult: VideoPromptResult) => {
      if (!activeVideoHistoryId) return;
      setVideoHistory((prev) => {
        const updated = prev.map((item) =>
          item.id === activeVideoHistoryId ? { ...item, result: updatedResult } : item,
        );
        saveStorageArray(VIDEO_STORAGE_KEY, updated);
        return updated;
      });
    },
    [activeVideoHistoryId],
  );

  const handleSceneDurationLocalChange = useCallback(
    (sceneIndex: number, newDuration: number) => {
      setVideoResult((prev) => {
        if (!prev) return prev;
        const nextScenes = prev.scenes.map((scene, idx) =>
          idx === sceneIndex ? { ...scene, durationSeconds: newDuration } : scene,
        );
        return { ...prev, scenes: nextScenes };
      });
    },
    [],
  );

  const handleSceneUpdated = useCallback(
    (sceneIndex: number, updatedScene: VideoScene) => {
      setVideoResult((prev) => {
        if (!prev) return prev;
        const nextScenes = prev.scenes.map((scene, idx) =>
          idx === sceneIndex ? updatedScene : scene,
        );
        const nextResult = { ...prev, scenes: nextScenes };
        persistVideoUpdate(nextResult);
        return nextResult;
      });
    },
    [persistVideoUpdate],
  );

  const handleAnalyzeClick = () => {
    if (!previewUrl || !imageBase64 || !meta) return;
    void runAnalysis({ dataUrl: previewUrl, base64: imageBase64, meta, opts: options });
  };

  const handleAnalyzeLocationClick = () => {
    if (!locationPreviewUrl || !locationBase64 || !locationMeta) return;
    void runLocationAnalysis({
      dataUrl: locationPreviewUrl,
      base64: locationBase64,
      meta: locationMeta,
      opts: locationOptions,
    });
  };

  const handleSampleSelected = async (sample: SampleImage) => {
    setErrorMessage(null);
    setLoadingSampleId(sample.id);
    try {
      const payload = await loadImageUrlAsPayload(sample.src, `${sample.id}.jpg`);
      const nextOptions: AnalysisOptions = {
        ...options,
        userNote: options.userNote.trim() ? options.userNote : sample.suggestedNote,
      };
      setPreviewUrl(payload.dataUrl);
      setImageBase64(payload.base64);
      setMeta(payload.meta);
      setOptions(nextOptions);
      setResult(null);
      setActiveHistoryId(null);
      setLoadingSampleId(null);
      await runAnalysis({
        dataUrl: payload.dataUrl,
        base64: payload.base64,
        meta: payload.meta,
        opts: nextOptions,
      });
    } catch (err: unknown) {
      setLoadingSampleId(null);
      setErrorMessage(err instanceof Error ? err.message : 'Gagal memuat contoh gambar.');
    }
  };

  const handleLocationSampleSelected = async (sample: SampleImage) => {
    setLocationError(null);
    setLoadingLocationSampleId(sample.id);
    try {
      const payload = await loadImageUrlAsPayload(sample.src, `${sample.id}.jpg`);
      const nextOptions: LocationOptions = {
        ...locationOptions,
        userNote: locationOptions.userNote.trim()
          ? locationOptions.userNote
          : sample.suggestedNote,
      };
      setLocationPreviewUrl(payload.dataUrl);
      setLocationBase64(payload.base64);
      setLocationMeta(payload.meta);
      setLocationOptions(nextOptions);
      setLocationResult(null);
      setActiveLocationHistoryId(null);
      setLoadingLocationSampleId(null);
      await runLocationAnalysis({
        dataUrl: payload.dataUrl,
        base64: payload.base64,
        meta: payload.meta,
        opts: nextOptions,
      });
    } catch (err: unknown) {
      setLoadingLocationSampleId(null);
      setLocationError(err instanceof Error ? err.message : 'Gagal memuat contoh lokasi.');
    }
  };

  const handleUpdatePrompts = (nextPrompts: PromptSet) => {
    if (!result) return;
    const updatedResult: AnalysisResult = { ...result, prompts: nextPrompts };
    setResult(updatedResult);

    if (activeHistoryId) {
      setHistory((prev) => {
        const updated = prev.map((item) =>
          item.id === activeHistoryId ? { ...item, result: updatedResult } : item,
        );
        saveStorageArray(STORAGE_KEY, updated);
        return updated;
      });
    }
  };

  const handleUpdateLocationPrompts = (nextPrompts: PromptSet) => {
    if (!locationResult) return;
    const updatedResult: LocationAnalysisResult = { ...locationResult, prompts: nextPrompts };
    setLocationResult(updatedResult);

    if (activeLocationHistoryId) {
      setLocationHistory((prev) => {
        const updated = prev.map((item) =>
          item.id === activeLocationHistoryId ? { ...item, result: updatedResult } : item,
        );
        saveStorageArray(LOCATION_STORAGE_KEY, updated);
        return updated;
      });
    }
  };

  const handleUpdateMaterialPrompts = (nextPrompts: MaterialPrompts) => {
    if (!materialResult) return;
    const updatedResult: MaterialAnalysisResult = { ...materialResult, prompts: nextPrompts };
    setMaterialResult(updatedResult);

    if (activeMaterialHistoryId) {
      setMaterialHistory((prev) => {
        const updated = prev.map((item) =>
          item.id === activeMaterialHistoryId ? { ...item, result: updatedResult } : item,
        );
        saveStorageArray(MATERIAL_STORAGE_KEY, updated);
        return updated;
      });
    }
  };

  const handleSelectHistoryItem = (item: HistoryItem) => {
    setPreviewUrl(item.thumbnailDataUrl);
    try {
      const parts = extractDataUrlParts(item.thumbnailDataUrl);
      setImageBase64(parts.base64);
    } catch {
      setImageBase64(null);
    }
    setMeta(item.meta);
    setOptions(item.options);
    setResult(item.result);
    setActiveHistoryId(item.id);
    setErrorMessage(null);
    setActiveView('studio');
  };

  const handleSelectLocationHistoryItem = (item: LocationHistoryItem) => {
    setLocationPreviewUrl(item.thumbnailDataUrl);
    try {
      const parts = extractDataUrlParts(item.thumbnailDataUrl);
      setLocationBase64(parts.base64);
    } catch {
      setLocationBase64(null);
    }
    setLocationMeta(item.meta);
    setLocationOptions(item.options);
    setLocationResult(item.result);
    setActiveLocationHistoryId(item.id);
    setLocationError(null);
    setActiveView('location');
  };

  const handleSelectMaterialHistoryItem = (item: MaterialHistoryItem) => {
    setMaterialMeta(item.meta);
    setMaterialPreviewUrl(item.thumbnailDataUrl);
    if (item.thumbnailDataUrl) {
      try {
        const parts = extractDataUrlParts(item.thumbnailDataUrl);
        setMaterialBase64(parts.base64);
      } catch {
        setMaterialBase64(null);
      }
    } else {
      setMaterialBase64(null);
    }
    setMaterialOptions(item.options);
    setMaterialResult(item.result);
    setActiveMaterialHistoryId(item.id);
    setMaterialError(null);
    setActiveView('material');
  };

  const handleSelectVideoHistoryItem = (item: VideoHistoryItem) => {
    setVideoImageSourceId('manual');
    setVideoImageLabel(item.imageSourceLabel);
    setVideoImagePrompt(item.imageSourcePrompt);
    setVideoImageThumb(item.imageThumbnailUrl);
    setSupportingCharacters(item.supportingCharacters ?? []);
    setVideoLocationMode(item.locationSourceMode ?? 'none');
    setVideoLocationLabel(item.locationSourceLabel ?? '');
    setVideoCustomLocationTitle(item.locationSourceLabel ?? '');
    setVideoLocationPrompt(item.locationSourcePrompt ?? '');
    setVideoLocationThumb(null);
    setVideoMaterialMode(item.materialSourceMode);
    setVideoCustomMaterialTitle(item.materialSourceLabel);
    setVideoMaterialLabel(item.materialSourceLabel);
    setVideoMaterialText(item.materialSourceText);
    setVideoOptions(item.options);
    setVideoResult(item.result);
    setActiveVideoHistoryId(item.id);
    setVideoError(null);
    setActiveView('video');
  };

  const handleResetImage = () => {
    setPreviewUrl(null);
    setImageBase64(null);
    setMeta(null);
    setResult(null);
    setActiveHistoryId(null);
    setErrorMessage(null);
    setActiveView('studio');
  };

  const handleResetLocation = () => {
    setLocationPreviewUrl(null);
    setLocationBase64(null);
    setLocationMeta(null);
    setLocationResult(null);
    setActiveLocationHistoryId(null);
    setLocationError(null);
    setActiveView('location');
  };

  const handleResetMaterial = () => {
    setMaterialMeta(null);
    setMaterialBase64(null);
    setMaterialPreviewUrl(null);
    setMaterialResult(null);
    setActiveMaterialHistoryId(null);
    setMaterialError(null);
    setActiveView('material');
  };

  const handleApplyDefaults = (next: GenerateDefaults) => {
    setGenerateDefaults(next);
    saveDefaults(next);
    setOptions((prev) => ({
      ...prev,
      targetModel: next.imageTargetModel,
      promptLanguage: next.promptLanguage,
      detailLevel: next.detailLevel,
    }));
    setLocationOptions((prev) => ({
      ...prev,
      targetModel: next.imageTargetModel,
      promptLanguage: next.promptLanguage,
      detailLevel: next.detailLevel,
    }));
    setMaterialOptions((prev) => ({
      ...prev,
      targetModel: next.imageTargetModel,
      promptLanguage: next.promptLanguage,
    }));
    setVideoOptions((prev) => ({
      ...prev,
      targetModel: next.videoTargetModel,
      aspectRatio: next.videoAspectRatio,
      sceneCount: next.sceneCount,
      promptLanguage: next.promptLanguage,
    }));
  };

  const handleResetDefaults = () => {
    handleApplyDefaults(INITIAL_DEFAULTS);
  };

  const handleResetVideo = () => {
    setVideoResult(null);
    setActiveVideoHistoryId(null);
    setVideoError(null);
    setActiveView('video');
  };

  const totalHistoryCount =
    history.length + locationHistory.length + materialHistory.length + videoHistory.length;

  return (
    <div className="flex min-h-screen flex-col bg-[#070B16] text-[#E8EDF7]">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFileSelected(file);
          e.target.value = '';
        }}
      />
      <input
        ref={locationInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleLocationFileSelected(file);
          e.target.value = '';
        }}
      />
      <input
        ref={materialInputRef}
        type="file"
        accept={MATERIAL_ACCEPT_ATTR}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleMaterialFileSelected(file);
          e.target.value = '';
        }}
      />

      <Header
        activeView={activeView}
        historyCount={totalHistoryCount}
        onNavigate={handleNavigate}
        onTriggerPrimaryAction={() => {
          if (activeView === 'location') {
            locationInputRef.current?.click();
          } else if (activeView === 'material') {
            materialInputRef.current?.click();
          } else if (activeView === 'video') {
            handleResetVideo();
          } else if (activeView === 'generate') {
            handleNavigate('studio');
          } else {
            imageInputRef.current?.click();
          }
        }}
      />

      {storageFailed && (
        <div role="alert" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 shadow-lg">
          Perubahan terakhir gagal disimpan di browser ini (penyimpanan penuh atau diblokir) dan bisa hilang
          saat halaman dimuat ulang. Salin hasil penting, lalu hapus sebagian riwayat.
          <button type="button" onClick={() => setStorageFailed(false)} className="ml-2 font-semibold underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      <div className="flex-1">
        {activeView === 'studio' &&
          (result && previewUrl && meta ? (
            <AnalysisView
              imageUrl={previewUrl}
              meta={meta}
              options={options}
              result={result}
              isReanalyzing={isAnalyzing}
              errorMessage={errorMessage}
              onUpdatePrompts={handleUpdatePrompts}
              onOpenLightbox={() =>
                setLightboxState({
                  src: previewUrl,
                  alt: result.title,
                  caption: `${result.title} — ${result.category}`,
                })
              }
              onReanalyze={handleAnalyzeClick}
              onReset={handleResetImage}
            />
          ) : (
            <UploadStage
              previewUrl={previewUrl}
              meta={meta}
              options={options}
              isAnalyzing={isAnalyzing}
              loadingSampleId={loadingSampleId}
              errorMessage={errorMessage}
              onOptionsChange={(patch) => setOptions((prev) => ({ ...prev, ...patch }))}
              onFileSelected={(file) => void handleFileSelected(file)}
              onSampleSelected={(sample) => void handleSampleSelected(sample)}
              onAnalyze={handleAnalyzeClick}
              onClearImage={handleResetImage}
            />
          ))}

        {activeView === 'location' && (
          <LocationView
            previewUrl={locationPreviewUrl}
            meta={locationMeta}
            options={locationOptions}
            result={locationResult}
            isAnalyzing={isAnalyzingLocation}
            loadingSampleId={loadingLocationSampleId}
            errorMessage={locationError}
            onOptionsChange={(patch) => setLocationOptions((prev) => ({ ...prev, ...patch }))}
            onFileSelected={(file) => void handleLocationFileSelected(file)}
            onSampleSelected={(sample) => void handleLocationSampleSelected(sample)}
            onAnalyze={handleAnalyzeLocationClick}
            onUpdatePrompts={handleUpdateLocationPrompts}
            onOpenLightbox={(src, alt) => setLightboxState({ src, alt })}
            onReset={handleResetLocation}
          />
        )}

        {activeView === 'material' && (
          <MaterialView
            meta={materialMeta}
            previewDataUrl={materialPreviewUrl}
            options={materialOptions}
            result={materialResult}
            isAnalyzing={isAnalyzingMaterial}
            canReanalyze={Boolean(materialBase64)}
            errorMessage={materialError}
            onOptionsChange={(patch) => setMaterialOptions((prev) => ({ ...prev, ...patch }))}
            onFileSelected={(file) => void handleMaterialFileSelected(file)}
            onAnalyze={() => void handleAnalyzeMaterial()}
            onUpdatePrompts={handleUpdateMaterialPrompts}
            onOpenLightbox={(src, alt) => setLightboxState({ src, alt })}
            onReset={handleResetMaterial}
          />
        )}

        {activeView === 'video' && (
          <VideoPromptView
            activeImageUrl={previewUrl}
            activeImageResult={result}
            imageHistory={history}
            activeLocationUrl={locationPreviewUrl}
            activeLocationResult={locationResult}
            locationHistory={locationHistory}
            activeMaterialMeta={materialMeta}
            activeMaterialResult={materialResult}
            materialHistory={materialHistory}
            imageSourceId={videoImageSourceId}
            imageSourcePrompt={videoImagePrompt}
            imageThumbnailUrl={videoImageThumb}
            supportingCharacters={supportingCharacters}
            locationSourceMode={videoLocationMode}
            locationSourceId={videoLocationSourceId}
            customLocationTitle={videoCustomLocationTitle}
            locationSourcePrompt={videoLocationPrompt}
            locationThumbnailUrl={videoLocationThumb}
            materialSourceMode={videoMaterialMode}
            materialSourceId={videoMaterialSourceId}
            customMaterialTitle={videoCustomMaterialTitle}
            materialSourceText={videoMaterialText}
            options={videoOptions}
            result={videoResult}
            isGenerating={isGeneratingVideo}
            errorMessage={videoError}
            onImageSourceChange={(id, prompt, thumb, label) => {
              setVideoImageSourceId(id);
              setVideoImagePrompt(prompt);
              setVideoImageThumb(thumb);
              setVideoImageLabel(label);
            }}
            onImagePromptEdit={(prompt) => setVideoImagePrompt(prompt)}
            onSupportingCharactersChange={setSupportingCharacters}
            onLocationModeChange={(mode) => {
              setVideoLocationMode(mode);
              if (mode === 'library' && !videoLocationSourceId) {
                if (locationResult) {
                  setVideoLocationSourceId('active-location');
                  setVideoLocationLabel(`Aktif · ${locationResult.title}`);
                  setVideoLocationPrompt(
                    locationResult.prompts.mainIndonesian ||
                      locationResult.prompts.mainEnglish,
                  );
                  setVideoLocationThumb(locationPreviewUrl);
                } else if (locationHistory.length > 0) {
                  const first = locationHistory[0];
                  setVideoLocationSourceId(first.id);
                  setVideoLocationLabel(`${first.result.title} (${first.result.category})`);
                  setVideoLocationPrompt(
                    first.result.prompts.mainIndonesian || first.result.prompts.mainEnglish,
                  );
                  setVideoLocationThumb(first.thumbnailDataUrl);
                }
              }
            }}
            onLocationSourceChange={(id, prompt, thumb, label) => {
              setVideoLocationSourceId(id);
              setVideoLocationPrompt(prompt);
              setVideoLocationThumb(thumb);
              setVideoLocationLabel(label);
            }}
            onCustomLocationTitleChange={setVideoCustomLocationTitle}
            onLocationPromptEdit={setVideoLocationPrompt}
            onMaterialModeChange={(mode) => {
              setVideoMaterialMode(mode);
              if (mode === 'library' && !videoMaterialSourceId) {
                if (materialResult) {
                  setVideoMaterialSourceId('active-material');
                  setVideoMaterialLabel(`Aktif · ${materialResult.title}`);
                  setVideoMaterialText(formatMaterialCombinedText(materialResult));
                } else if (materialHistory.length > 0) {
                  const first = materialHistory[0];
                  setVideoMaterialSourceId(first.id);
                  setVideoMaterialLabel(`${first.result.title} (.${first.meta.ext.toUpperCase()})`);
                  setVideoMaterialText(formatMaterialCombinedText(first.result));
                }
              }
            }}
            onMaterialSourceChange={(id, text, label) => {
              setVideoMaterialSourceId(id);
              setVideoMaterialText(text);
              setVideoMaterialLabel(label);
            }}
            onCustomMaterialTitleChange={setVideoCustomMaterialTitle}
            onMaterialTextEdit={setVideoMaterialText}
            onOptionsChange={(patch) => setVideoOptions((prev) => ({ ...prev, ...patch }))}
            onGenerate={(overrideCount) => void handleGenerateVideo(overrideCount)}
            onSceneUpdated={handleSceneUpdated}
            onSceneDurationLocalChange={handleSceneDurationLocalChange}
            onReset={handleResetVideo}
          />
        )}

        {activeView === 'generate' && (
          <GenerateView
            defaults={generateDefaults}
            hasActiveCharacter={Boolean(result)}
            hasActiveLocation={Boolean(locationResult)}
            hasActiveMaterial={Boolean(materialResult)}
            hasActiveVideo={Boolean(videoResult)}
            imageHistory={history}
            locationHistory={locationHistory}
            materialHistory={materialHistory}
            videoHistory={videoHistory}
            onApplyDefaults={handleApplyDefaults}
            onResetDefaults={handleResetDefaults}
            onNavigate={handleNavigate}
            onOpenImageItem={handleSelectHistoryItem}
            onOpenLocationItem={handleSelectLocationHistoryItem}
            onOpenMaterialItem={handleSelectMaterialHistoryItem}
            onOpenVideoItem={handleSelectVideoHistoryItem}
          />
        )}

        {activeView === 'rubric' && (
          <RubricView onGoToStudio={() => setActiveView('studio')} />
        )}

        {activeView === 'history' && (
          <HistoryView
            items={history}
            locationItems={locationHistory}
            materialItems={materialHistory}
            videoItems={videoHistory}
            onSelect={handleSelectHistoryItem}
            onSelectLocation={handleSelectLocationHistoryItem}
            onSelectMaterial={handleSelectMaterialHistoryItem}
            onSelectVideo={handleSelectVideoHistoryItem}
            onDelete={(id) => {
              setHistory((prev) => {
                const updated = prev.filter((item) => item.id !== id);
                saveStorageArray(STORAGE_KEY, updated);
                return updated;
              });
              if (activeHistoryId === id) setActiveHistoryId(null);
            }}
            onDeleteLocation={(id) => {
              setLocationHistory((prev) => {
                const updated = prev.filter((item) => item.id !== id);
                saveStorageArray(LOCATION_STORAGE_KEY, updated);
                return updated;
              });
              if (activeLocationHistoryId === id) setActiveLocationHistoryId(null);
            }}
            onDeleteMaterial={(id) => {
              setMaterialHistory((prev) => {
                const updated = prev.filter((item) => item.id !== id);
                saveStorageArray(MATERIAL_STORAGE_KEY, updated);
                return updated;
              });
              if (activeMaterialHistoryId === id) setActiveMaterialHistoryId(null);
            }}
            onDeleteVideo={(id) => {
              setVideoHistory((prev) => {
                const updated = prev.filter((item) => item.id !== id);
                saveStorageArray(VIDEO_STORAGE_KEY, updated);
                return updated;
              });
              if (activeVideoHistoryId === id) setActiveVideoHistoryId(null);
            }}
            onClearAll={() => {
              setHistory([]);
              setActiveHistoryId(null);
              saveStorageArray(STORAGE_KEY, []);
            }}
            onClearAllLocations={() => {
              setLocationHistory([]);
              setActiveLocationHistoryId(null);
              saveStorageArray(LOCATION_STORAGE_KEY, []);
            }}
            onClearAllMaterials={() => {
              setMaterialHistory([]);
              setActiveMaterialHistoryId(null);
              saveStorageArray(MATERIAL_STORAGE_KEY, []);
            }}
            onClearAllVideos={() => {
              setVideoHistory([]);
              setActiveVideoHistoryId(null);
              saveStorageArray(VIDEO_STORAGE_KEY, []);
            }}
            onGoToStudio={() => setActiveView('studio')}
            onGoToLocation={() => setActiveView('location')}
            onGoToMaterial={() => setActiveView('material')}
            onGoToVideo={() => handleNavigate('video')}
          />
        )}
      </div>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-none flex-col items-center justify-between gap-3 px-6 py-5 text-xs text-zinc-500 sm:flex-row lg:px-10">
          <p className="font-medium text-zinc-700">MafazaBelajar</p>
          <p>Pembaca karakter, lokasi, materi, dan penyusun prompt video per scene.</p>
        </div>
      </footer>

      {lightboxState && (
        <Lightbox
          src={lightboxState.src}
          alt={lightboxState.alt}
          caption={lightboxState.caption}
          onClose={() => setLightboxState(null)}
        />
      )}
    </div>
  );
}
