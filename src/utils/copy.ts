function salinCadangan(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  area.setSelectionRange(0, text.length);
  const ok = document.execCommand('copy');
  area.remove();
  return ok;
}

function beriTahuGagal(): void {
  const note = document.createElement('div');
  note.setAttribute('role', 'alert');
  note.textContent = 'Gagal menyalin. Blok teks prompt lalu tekan Ctrl+C (di HP: tekan lama lalu Salin).';
  note.style.cssText =
    'position:fixed;left:16px;right:16px;bottom:16px;z-index:100;max-width:480px;margin:auto;padding:12px 16px;border-radius:12px;background:#7f1d1d;color:#fff;font-size:14px';
  document.body.appendChild(note);
  window.setTimeout(() => note.remove(), 4000);
}

/** Menyalin teks, dengan cara cadangan bila Clipboard API tidak tersedia atau ditolak. */
export async function salinTeks(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    if (!salinCadangan(text)) {
      beriTahuGagal();
      throw new Error('GAGAL_SALIN');
    }
  }
}
