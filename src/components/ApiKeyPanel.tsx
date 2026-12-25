import { useState } from 'react';
import { clearApiKey, getApiKey, setApiKey } from '../utils/apiKey';

export function ApiKeyPanel() {
  const [value, setValue] = useState('');
  const [remember, setRemember] = useState(false);
  const [saved, setSaved] = useState(() => Boolean(getApiKey()));
  const [message, setMessage] = useState('');

  const save = () => {
    if (!value.trim()) return;
    const ok = setApiKey(value, remember);
    setSaved(ok);
    setValue('');
    setMessage(ok ? 'API key disimpan di browser ini.' : 'Gagal menyimpan. Browser memblokir penyimpanan.');
  };

  return (
    <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-5">
      <h2 className="font-display text-lg font-bold text-zinc-950">API Key Gemini Anda</h2>
      <p className="mt-1 text-xs text-zinc-600">
        Status: <strong>{saved ? 'sudah diisi' : 'belum diisi'}</strong>. Buat key di{' '}
        <a className="text-[#F5C451] underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
          Google AI Studio
        </a>
        .{' '}
        {import.meta.env.MODE === 'pages'
          ? 'Key dikirim langsung dari browser Anda ke Google.'
          : 'Key dikirim lewat server aplikasi ini untuk memanggil Gemini dan tidak disimpan di server.'}
      </p>
      <p className="mt-1 text-xs text-zinc-600">
        Tanpa key, menu Karakter, Lokasi, dan Baca Materi menampilkan form isian manual.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="password"
          autoComplete="off"
          aria-label="API key Gemini"
          placeholder="Tempel API key di sini"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <button type="button" onClick={save} className="rounded-lg bg-[#F5C451] px-4 py-2 text-sm font-semibold text-white cursor-pointer">
          Simpan
        </button>
        <button
          type="button"
          onClick={() => {
            clearApiKey();
            setSaved(false);
            setMessage('API key dihapus dari browser ini.');
          }}
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm cursor-pointer"
        >
          Hapus
        </button>
      </div>
      <label className="mt-2 flex items-center gap-2 text-xs text-zinc-600">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        Ingat di perangkat ini (jangan dicentang di komputer bersama)
      </label>
      {message && <p role="status" className="mt-2 text-xs text-zinc-700">{message}</p>}
    </section>
  );
}
