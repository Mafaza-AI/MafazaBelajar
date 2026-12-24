import type { ImageMeta, MaterialFileMeta } from '../types';

export const MATERIAL_ACCEPT_ATTR =
  '.doc,.docx,.pdf,.ppt,.pptx,.jpg,.jpeg,.png,.webp,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/jpeg,image/png,image/webp';

const SUPPORTED_MATERIAL_EXTS = new Set([
  'doc',
  'docx',
  'pdf',
  'ppt',
  'pptx',
  'jpg',
  'jpeg',
  'png',
  'webp',
]);

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export async function readFileAsMaterialPayload(file: File): Promise<{
  base64: string;
  previewDataUrl: string | null;
  meta: MaterialFileMeta;
}> {
  const parts = file.name.split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
  const isImageMime = ['image/png', 'image/jpeg', 'image/webp'].includes(file.type);
  const isImageExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
  const isImage = isImageMime || isImageExt;

  if (!SUPPORTED_MATERIAL_EXTS.has(ext) && !isImageMime) {
    throw new Error(
      'Format berkas belum didukung. Pilih dokumen .doc, .docx, .pdf, .ppt, .pptx, atau gambar .jpg, .png, .webp.',
    );
  }

  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran berkas melebihi batas 15 MB. Perkecil berkas terlebih dahulu.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas materi.'));
    reader.readAsDataURL(file);
  });

  const commaIndex = dataUrl.indexOf(',');
  if (commaIndex === -1) {
    throw new Error('Format isi berkas tidak valid.');
  }
  const base64 = dataUrl.slice(commaIndex + 1);
  const inferredMime =
    file.type ||
    (ext === 'pdf'
      ? 'application/pdf'
      : ext === 'png'
        ? 'image/png'
        : ext === 'webp'
          ? 'image/webp'
          : isImage
            ? 'image/jpeg'
            : 'application/octet-stream');

  return {
    base64,
    previewDataUrl: isImage ? dataUrl : null,
    meta: {
      name: file.name,
      ext: ext || (isImage ? 'jpg' : 'doc'),
      mimeType: inferredMime,
      sizeBytes: file.size,
      isImage,
    },
  };
}

export function computeAspectRatioLabel(width: number, height: number): string {
  if (!width || !height) return '1:1';
  const ratio = width / height;
  const standards: Array<{ label: string; value: number }> = [
    { label: '1:1', value: 1 },
    { label: '4:3', value: 4 / 3 },
    { label: '3:4', value: 3 / 4 },
    { label: '3:2', value: 3 / 2 },
    { label: '2:3', value: 2 / 3 },
    { label: '16:9', value: 16 / 9 },
    { label: '9:16', value: 9 / 16 },
    { label: '4:5', value: 4 / 5 },
    { label: '5:4', value: 5 / 4 },
    { label: '21:9', value: 21 / 9 },
  ];

  let best = standards[0];
  let bestDiff = Math.abs(ratio - best.value);
  for (const s of standards) {
    const diff = Math.abs(ratio - s.value);
    if (diff < bestDiff) {
      best = s;
      bestDiff = diff;
    }
  }

  if (bestDiff <= 0.08) return best.label;
  return `${width}:${height}`;
}

export function extractDataUrlParts(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Format data gambar tidak valid.');
  }
  return { mimeType: match[1], base64: match[2] };
}

function measureImage(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => reject(new Error('Gagal membaca dimensi gambar.'));
    img.src = src;
  });
}

export async function readFileAsImagePayload(file: File): Promise<{
  dataUrl: string;
  base64: string;
  meta: ImageMeta;
}> {
  const supported = ['image/png', 'image/jpeg', 'image/webp'];
  if (!supported.includes(file.type)) {
    throw new Error('Format berkas belum didukung. Pilih gambar PNG, JPG, atau WEBP.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran gambar melebihi batas 10 MB. Kompres gambar terlebih dahulu.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.readAsDataURL(file);
  });

  const { width, height } = await measureImage(dataUrl);
  const { mimeType, base64 } = extractDataUrlParts(dataUrl);

  return {
    dataUrl,
    base64,
    meta: {
      name: file.name,
      mimeType,
      sizeBytes: file.size,
      width,
      height,
      aspectRatio: computeAspectRatioLabel(width, height),
    },
  };
}

function rasterizeSvgBlobToPngFile(svgBlob: Blob, name: string): Promise<File> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      try {
        const width = 1200;
        const height = 900;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses ilustrasi contoh.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (pngBlob) => {
            URL.revokeObjectURL(objectUrl);
            if (!pngBlob) {
              reject(new Error('Gagal mengonversi ilustrasi contoh ke PNG.'));
              return;
            }
            const pngName = name.replace(/\.(jpg|jpeg|svg)$/i, '') + '.png';
            resolve(new File([pngBlob], pngName, { type: 'image/png' }));
          },
          'image/png',
          0.92,
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Gagal memproses ilustrasi contoh.'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal memuat ilustrasi contoh.'));
    };
    img.src = objectUrl;
  });
}

export async function loadImageUrlAsPayload(
  url: string,
  name: string,
): Promise<{ dataUrl: string; base64: string; meta: ImageMeta }> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Gagal memuat gambar contoh.');
  }
  const blob = await response.blob();
  const isSvg = blob.type.includes('svg') || /\.svg(\?|$)/i.test(url);
  if (isSvg) {
    const pngFile = await rasterizeSvgBlobToPngFile(blob, name);
    return readFileAsImagePayload(pngFile);
  }
  const mimeType = blob.type === 'image/png' || blob.type === 'image/webp' ? blob.type : 'image/jpeg';
  const file = new File([blob], name, { type: mimeType });
  return readFileAsImagePayload(file);
}

export async function createThumbnailDataUrl(dataUrl: string, maxSide = 480): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const width = Math.max(1, Math.round(img.naturalWidth * scale));
      const height = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function formatTimestampId(iso: string): string {
  try {
    const date = new Date(iso);
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return iso;
  }
}

export function scoreAccentColor(score: number): { bar: string; text: string } {
  if (score >= 80) return { bar: 'bg-[#1D4ED8]', text: 'text-[#1D4ED8]' };
  if (score >= 65) return { bar: 'bg-[#09090B]', text: 'text-[#09090B]' };
  if (score >= 50) return { bar: 'bg-[#D97706]', text: 'text-[#B45309]' };
  return { bar: 'bg-[#DC2626]', text: 'text-[#B91C1C]' };
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
