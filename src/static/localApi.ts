import { Buffer } from 'buffer';

type Handler = (req: unknown, res: unknown) => Promise<void>;

let routes: Promise<Map<string, Handler>> | undefined;

async function loadRoutes(): Promise<Map<string, Handler>> {
  (globalThis as unknown as { Buffer: typeof Buffer }).Buffer = Buffer;
  const { registerRoutes } = await import('../../api');
  const map = new Map<string, Handler>();
  registerRoutes({
    post: (path: string, handler: Handler) => map.set(path, handler),
  } as unknown as Parameters<typeof registerRoutes>[0]);
  return map;
}

/** Menjalankan rute API langsung di browser (GitHub Pages tidak punya server). */
export async function localApi(url: string, init: RequestInit): Promise<Response> {
  routes ??= loadRoutes();
  const handler = (await routes).get(url);
  const headers = new Headers(init.headers);
  let status = 200;
  let payload: unknown = { error: 'Fitur tidak ditemukan.' };
  if (handler) {
    const res = {
      status(code: number) {
        status = code;
        return res;
      },
      json(data: unknown) {
        payload = data;
        return res;
      },
    };
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : {};
    await handler({ body, get: (name: string) => headers.get(name) ?? undefined }, res);
  } else {
    status = 404;
  }
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
