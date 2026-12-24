import { useEffect, useState } from 'react';
import { API_KEY_EVENT, getApiKey } from '../utils/apiKey';

export function ApiKeyStatus() {
  const [key, setKey] = useState(getApiKey);

  useEffect(() => {
    const update = () => setKey(getApiKey());
    window.addEventListener(API_KEY_EVENT, update);
    return () => window.removeEventListener(API_KEY_EVENT, update);
  }, []);

  return (
    <div className="mt-5 flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-xs leading-relaxed text-zinc-600">
        <p className="flex items-center gap-2 font-semibold text-zinc-900">
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${key ? 'bg-emerald-500' : 'bg-zinc-300'}`} />
          {key ? `API key terisi (berakhiran ${key.slice(-4)})` : 'API key belum diisi'}
        </p>
        <p className="mt-1">Sisa kuota tidak dapat dibaca lewat API key. Cek langsung di Google AI Studio.</p>
      </div>
      <a
        href="https://aistudio.google.com/usage"
        target="_blank"
        rel="noreferrer"
        className="shrink-0 rounded-lg border border-zinc-300 px-3 py-2 text-center text-xs font-semibold text-[#F5C451] hover:bg-zinc-50"
      >
        Lihat pemakaian & kuota
      </a>
    </div>
  );
}
