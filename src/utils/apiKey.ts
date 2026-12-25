import { modeManual, punyaModeManual } from './manual';

const KEY = 'mafazabelajar_gemini_key';

export const API_KEY_EVENT = 'mafazabelajar:api-key';

export function getApiKey(): string {
  try {
    return sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || '';
  } catch {
    return '';
  }
}

export function clearApiKey(): void {
  try {
    sessionStorage.removeItem(KEY);
    localStorage.removeItem(KEY);
  } catch {
    // penyimpanan diblokir browser
  }
  window.dispatchEvent(new Event(API_KEY_EVENT));
}

export function setApiKey(value: string, remember: boolean): boolean {
  clearApiKey();
  try {
    (remember ? localStorage : sessionStorage).setItem(KEY, value.trim());
    window.dispatchEvent(new Event(API_KEY_EVENT));
    return true;
  } catch {
    return false;
  }
}

function kirim(url: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  const key = getApiKey();
  if (key) headers.set('x-gemini-key', key);
  if (import.meta.env.MODE === 'pages') {
    return import('../static/localApi').then((m) => m.localApi(url, { ...init, headers }));
  }
  return fetch(url, { ...init, headers });
}

export async function apiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  if (!punyaModeManual(url)) return kirim(url, init);
  if (!getApiKey()) return modeManual(url, init, 'API key belum diisi.');
  const response = await kirim(url, init);
  if (response.status === 429) {
    return modeManual(url, init, 'Kuota API key habis atau sedang dibatasi.');
  }
  return response;
}
