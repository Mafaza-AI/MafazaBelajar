import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({mode}) => {
  // Mode "pages": versi statis untuk GitHub Pages.
  const pages = mode === 'pages';
  const base = pages ? process.env.BASE_PATH || '/' : '/';
  const siteUrl = (process.env.SITE_URL || '').replace(/\/+$/, '');
  return {
    base,
    plugins: [
      {
        name: 'pages-paths',
        apply: () => pages,
        enforce: 'pre' as const,
        transform(code: string, id: string) {
          if (!id.includes('/src/')) return;
          return code.replace(/(['"`])\/(assets|src\/assets)\//g, `$1${base}$2/`);
        },
        transformIndexHtml: (html: string) => html.replaceAll('__ORIGIN__', siteUrl),
      },
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        ...(pages
          ? {'word-extractor': path.resolve(__dirname, 'src/static/word-extractor.ts')}
          : {}),
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
