import { useMemo, useState } from 'react';
import {
  FileText,
  Film,
  Image as ImageIcon,
  MapPin,
  Presentation,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  HistoryItem,
  LocationHistoryItem,
  MaterialHistoryItem,
  VideoHistoryItem,
} from '../types';
import { formatTimestampId, scoreAccentColor } from '../utils/image';

interface HistoryViewProps {
  items: HistoryItem[];
  locationItems: LocationHistoryItem[];
  materialItems: MaterialHistoryItem[];
  videoItems: VideoHistoryItem[];
  onSelect: (item: HistoryItem) => void;
  onSelectLocation: (item: LocationHistoryItem) => void;
  onSelectMaterial: (item: MaterialHistoryItem) => void;
  onSelectVideo: (item: VideoHistoryItem) => void;
  onDelete: (id: string) => void;
  onDeleteLocation: (id: string) => void;
  onDeleteMaterial: (id: string) => void;
  onDeleteVideo: (id: string) => void;
  onClearAll: () => void;
  onClearAllLocations: () => void;
  onClearAllMaterials: () => void;
  onClearAllVideos: () => void;
  onGoToStudio: () => void;
  onGoToLocation: () => void;
  onGoToMaterial: () => void;
  onGoToVideo: () => void;
}

export function HistoryView({
  items,
  locationItems,
  materialItems,
  videoItems,
  onSelect,
  onSelectLocation,
  onSelectMaterial,
  onSelectVideo,
  onDelete,
  onDeleteLocation,
  onDeleteMaterial,
  onDeleteVideo,
  onClearAll,
  onClearAllLocations,
  onClearAllMaterials,
  onClearAllVideos,
  onGoToStudio,
  onGoToLocation,
  onGoToMaterial,
  onGoToVideo,
}: HistoryViewProps) {
  const [section, setSection] = useState<'image' | 'location' | 'material' | 'video'>(
    items.length > 0
      ? 'image'
      : locationItems.length > 0
        ? 'location'
        : materialItems.length > 0
          ? 'material'
          : videoItems.length > 0
            ? 'video'
            : 'image',
  );
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const categories = useMemo(() => {
    const unique = new Set(items.map((item) => item.result.category));
    return ['all', ...Array.from(unique)];
  }, [items]);

  const filteredImages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchCategory =
        categoryFilter === 'all' || item.result.category === categoryFilter;
      if (!matchCategory) return false;
      if (!q) return true;
      return (
        item.result.title.toLowerCase().includes(q) ||
        item.result.category.toLowerCase().includes(q) ||
        item.result.prompts.mainIndonesian.toLowerCase().includes(q) ||
        item.result.prompts.mainEnglish.toLowerCase().includes(q)
      );
    });
  }, [items, query, categoryFilter]);

  const filteredLocations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return locationItems.filter((item) => {
      if (!q) return true;
      return (
        item.result.title.toLowerCase().includes(q) ||
        item.result.category.toLowerCase().includes(q) ||
        item.result.prompts.mainIndonesian.toLowerCase().includes(q)
      );
    });
  }, [locationItems, query]);

  const filteredMaterials = useMemo(() => {
    const q = query.trim().toLowerCase();
    return materialItems.filter((item) => {
      if (!q) return true;
      return (
        item.result.title.toLowerCase().includes(q) ||
        item.meta.name.toLowerCase().includes(q) ||
        item.result.documentType.toLowerCase().includes(q) ||
        item.result.prompts.mainIndonesian.toLowerCase().includes(q)
      );
    });
  }, [materialItems, query]);

  const filteredVideos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return videoItems.filter((item) => {
      if (!q) return true;
      return (
        item.result.title.toLowerCase().includes(q) ||
        item.materialSourceLabel.toLowerCase().includes(q) ||
        item.imageSourceLabel.toLowerCase().includes(q) ||
        item.result.scenes.some((s) => s.promptIndonesian.toLowerCase().includes(q))
      );
    });
  }, [videoItems, query]);

  const hasCurrentItems =
    section === 'image'
      ? items.length > 0
      : section === 'location'
        ? locationItems.length > 0
        : section === 'material'
          ? materialItems.length > 0
          : videoItems.length > 0;

  return (
    <main className="mx-auto max-w-none px-6 py-10 lg:px-10 lg:py-14">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-950">
            Riwayat Analisis
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            Hasil pembacaan karakter, lokasi, dokumen materi, dan storyboard video tersimpan di
            peramban Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setSection('image');
                setCategoryFilter('all');
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                section === 'image'
                  ? 'bg-white text-zinc-950 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              Karakter ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('location')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                section === 'location'
                  ? 'bg-white text-zinc-950 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              Lokasi ({locationItems.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('material')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                section === 'material'
                  ? 'bg-white text-zinc-950 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              Materi ({materialItems.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('video')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                section === 'video'
                  ? 'bg-white text-zinc-950 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              Video ({videoItems.length})
            </button>
          </div>

          {hasCurrentItems && (
            <button
              type="button"
              onClick={
                section === 'image'
                  ? onClearAll
                  : section === 'location'
                    ? onClearAllLocations
                    : section === 'material'
                      ? onClearAllMaterials
                      : onClearAllVideos
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 hover:text-red-700 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hapus Semua</span>
            </button>
          )}
        </div>
      </div>

      {!hasCurrentItems ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-white px-6 py-20 mt-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-500">
            {section === 'image' ? (
              <ImageIcon className="h-5 w-5" />
            ) : section === 'location' ? (
              <MapPin className="h-5 w-5" />
            ) : section === 'material' ? (
              <FileText className="h-5 w-5" />
            ) : (
              <Film className="h-5 w-5" />
            )}
          </div>
          <h2 className="mt-5 font-display text-lg font-semibold text-zinc-950">
            {section === 'image'
              ? 'Belum ada riwayat karakter'
              : section === 'location'
                ? 'Belum ada riwayat lokasi'
                : section === 'material'
                  ? 'Belum ada riwayat pembacaan materi'
                  : 'Belum ada riwayat prompt video'}
          </h2>
          <p className="mt-2 max-w-md text-sm text-zinc-500">
            {section === 'image'
              ? 'Unggah gambar karakter di menu Karakter untuk menyimpan prompt dan penilaian di sini.'
              : section === 'location'
                ? 'Unggah foto tempat atau latar di menu Lokasi untuk menyimpan prompt lokasi di sini.'
                : section === 'material'
                  ? 'Unggah dokumen .doc, .pdf, .ppt, atau foto materi di menu Baca Materi untuk menyimpan prompt di sini.'
                  : 'Gabungkan karakter, lokasi, dan materi di menu Prompt Video untuk menyusun storyboard per scene.'}
          </p>
          <button
            type="button"
            onClick={
              section === 'image'
                ? onGoToStudio
                : section === 'location'
                  ? onGoToLocation
                  : section === 'material'
                    ? onGoToMaterial
                    : onGoToVideo
            }
            className="mt-6 rounded-lg bg-[#F5C451] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#E0AE3A] cursor-pointer transition-colors"
          >
            {section === 'image'
              ? 'Buka Karakter'
              : section === 'location'
                ? 'Buka Lokasi'
                : section === 'material'
                  ? 'Buka Baca Materi'
                  : 'Buka Prompt Video'}
          </button>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  section === 'image'
                    ? 'Cari judul karakter atau kata kunci prompt'
                    : section === 'location'
                      ? 'Cari judul lokasi atau suasana ruang'
                      : section === 'material'
                        ? 'Cari judul materi, nama berkas, atau prompt'
                        : 'Cari judul storyboard atau isi scene'
                }
                className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#F5C451] focus:outline-none"
              />
            </div>

            {section === 'image' && categories.length > 2 && (
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/70 p-1">
                {categories.map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-white text-zinc-950 shadow-sm'
                          : 'text-zinc-600 hover:text-zinc-950'
                      }`}
                    >
                      {cat === 'all' ? 'Semua' : cat}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {section === 'image' &&
            (filteredImages.length === 0 ? (
              <p className="mt-10 text-center text-sm text-zinc-500">
                Tidak ada hasil yang cocok dengan pencarian Anda.
              </p>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredImages.map((item) => {
                  const tone = scoreAccentColor(item.result.overallScore);
                  return (
                    <article
                      key={item.id}
                      className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition-colors hover:border-zinc-400"
                    >
                      <button
                        type="button"
                        onClick={() => onSelect(item)}
                        className="flex flex-1 flex-col text-left cursor-pointer"
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-100">
                          <img
                            src={item.thumbnailDataUrl}
                            alt={item.result.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>

                        <div className="flex flex-1 flex-col p-4">
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="truncate text-xs text-zinc-500">
                              {item.result.category} · {item.meta.aspectRatio}
                            </span>
                            <span
                              className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${tone.text}`}
                            >
                              {item.result.scores.length ? item.result.overallScore : 'Manual'}
                            </span>
                          </div>
                          <h3 className="mt-1.5 font-display text-base font-semibold text-zinc-950 group-hover:text-[#F5C451] transition-colors">
                            {item.result.title}
                          </h3>
                          <p className="mt-1.5 line-clamp-2 font-mono text-xs leading-relaxed text-zinc-500">
                            {item.result.prompts.mainIndonesian || item.result.prompts.mainEnglish}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2.5 text-xs text-zinc-500">
                        <span className="tabular-nums">{formatTimestampId(item.createdAt)}</span>
                        <button
                          type="button"
                          onClick={() => onDelete(item.id)}
                          aria-label={`Hapus ${item.result.title}`}
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-700 cursor-pointer transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ))}

          {section === 'location' &&
            (filteredLocations.length === 0 ? (
              <p className="mt-10 text-center text-sm text-zinc-500">
                Tidak ada lokasi yang cocok dengan pencarian Anda.
              </p>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredLocations.map((item) => (
                  <article
                    key={item.id}
                    className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition-colors hover:border-zinc-400"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectLocation(item)}
                      className="flex flex-1 flex-col text-left cursor-pointer"
                    >
                      <div className="aspect-[16/9] w-full overflow-hidden bg-zinc-100">
                        <img
                          src={item.thumbnailDataUrl}
                          alt={item.result.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>

                      <div className="flex flex-1 flex-col p-4">
                        <span className="truncate text-xs text-zinc-500">
                          {item.result.category} · {item.result.details.timeOfDay}
                        </span>
                        <h3 className="mt-1.5 font-display text-base font-semibold text-zinc-950 group-hover:text-[#F5C451] transition-colors">
                          {item.result.title}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 font-mono text-xs leading-relaxed text-zinc-500">
                          {item.result.prompts.mainIndonesian || item.result.prompts.mainEnglish}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2.5 text-xs text-zinc-500">
                      <span className="tabular-nums">{formatTimestampId(item.createdAt)}</span>
                      <button
                        type="button"
                        onClick={() => onDeleteLocation(item.id)}
                        aria-label={`Hapus ${item.result.title}`}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-700 cursor-pointer transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ))}

          {section === 'material' &&
            (filteredMaterials.length === 0 ? (
              <p className="mt-10 text-center text-sm text-zinc-500">
                Tidak ada materi yang cocok dengan pencarian Anda.
              </p>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredMaterials.map((item) => {
                  const isPpt = item.meta.ext === 'ppt' || item.meta.ext === 'pptx';
                  return (
                    <article
                      key={item.id}
                      className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition-colors hover:border-zinc-400"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectMaterial(item)}
                        className="flex flex-1 flex-col text-left cursor-pointer"
                      >
                        {item.thumbnailDataUrl ? (
                          <div className="aspect-[16/9] w-full overflow-hidden bg-zinc-100">
                            <img
                              src={item.thumbnailDataUrl}
                              alt={item.result.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          </div>
                        ) : (
                          <div className="flex aspect-[16/9] w-full items-center justify-between bg-zinc-50 px-5 border-b border-zinc-100">
                            <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-white">
                              {isPpt ? (
                                <Presentation className="h-5 w-5 text-[#F5C451]" />
                              ) : (
                                <FileText className="h-5 w-5 text-[#F5C451]" />
                              )}
                            </div>
                            <span className="font-mono text-xs font-medium text-zinc-500">
                              .{item.meta.ext.toUpperCase()}
                            </span>
                          </div>
                        )}

                        <div className="flex flex-1 flex-col p-4">
                          <span className="truncate text-xs text-zinc-500">
                            {item.result.documentType} · {item.meta.name}
                          </span>
                          <h3 className="mt-1.5 font-display text-base font-semibold text-zinc-950 group-hover:text-[#F5C451] transition-colors">
                            {item.result.title}
                          </h3>
                          <p className="mt-1.5 line-clamp-2 font-mono text-xs leading-relaxed text-zinc-500">
                            {item.result.prompts.mainIndonesian || item.result.prompts.mainEnglish}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2.5 text-xs text-zinc-500">
                        <span className="tabular-nums">{formatTimestampId(item.createdAt)}</span>
                        <button
                          type="button"
                          onClick={() => onDeleteMaterial(item.id)}
                          aria-label={`Hapus ${item.result.title}`}
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-700 cursor-pointer transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ))}

          {section === 'video' &&
            (filteredVideos.length === 0 ? (
              <p className="mt-10 text-center text-sm text-zinc-500">
                Tidak ada storyboard video yang cocok dengan pencarian Anda.
              </p>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredVideos.map((item) => {
                  const totalSecs = item.result.scenes.reduce(
                    (sum, s) => sum + s.durationSeconds,
                    0,
                  );
                  return (
                    <article
                      key={item.id}
                      className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition-colors hover:border-zinc-400"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectVideo(item)}
                        className="flex flex-1 flex-col text-left cursor-pointer"
                      >
                        {item.imageThumbnailUrl ? (
                          <div className="aspect-[16/9] w-full overflow-hidden bg-zinc-100">
                            <img
                              src={item.imageThumbnailUrl}
                              alt={item.result.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          </div>
                        ) : (
                          <div className="flex aspect-[16/9] w-full items-center justify-between bg-zinc-50 px-5 border-b border-zinc-100">
                            <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-white">
                              <Film className="h-5 w-5 text-[#F5C451]" />
                            </div>
                            <span className="font-mono text-xs font-medium text-zinc-500 tabular-nums">
                              {item.options.aspectRatio}
                            </span>
                          </div>
                        )}

                        <div className="flex flex-1 flex-col p-4">
                          <span className="truncate text-xs text-zinc-500 tabular-nums">
                            {item.result.scenes.length} scene · {totalSecs} dtk ·{' '}
                            {item.options.aspectRatio}
                          </span>
                          <h3 className="mt-1.5 font-display text-base font-semibold text-zinc-950 group-hover:text-[#F5C451] transition-colors">
                            {item.result.title}
                          </h3>
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                            {item.result.summary}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2.5 text-xs text-zinc-500">
                        <span className="tabular-nums">{formatTimestampId(item.createdAt)}</span>
                        <button
                          type="button"
                          onClick={() => onDeleteVideo(item.id)}
                          aria-label={`Hapus ${item.result.title}`}
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-700 cursor-pointer transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ))}
        </>
      )}
    </main>
  );
}
