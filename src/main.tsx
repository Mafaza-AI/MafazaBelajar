import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// Setelah situs diperbarui, halaman lama bisa meminta berkas yang sudah dihapus.
// Muat ulang sekali agar browser memakai versi terbaru.
window.addEventListener('vite:preloadError', (event) => {
  const tanda = 'mafazabelajar_muat_ulang';
  try {
    if (Date.now() - Number(sessionStorage.getItem(tanda)) < 60_000) return;
    sessionStorage.setItem(tanda, String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});
