import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  FileText,
  Film,
  History,
  MapPin,
  Menu,
  PanelLeftClose,
  Plus,
  Upload,
  UserRound,
  Zap,
} from 'lucide-react';
import type { ActiveView } from '../types';

interface HeaderProps {
  activeView: ActiveView;
  historyCount: number;
  onNavigate: (view: ActiveView) => void;
  onTriggerPrimaryAction: () => void;
}

interface NavItem {
  id: ActiveView;
  label: string;
  icon: ComponentType<{ className?: string }>;
  count?: number;
}

const PANEL_KEY = 'mafazabelajar_panel';
const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches;

function panelAwal(): boolean {
  if (!isDesktop()) return false;
  try {
    return localStorage.getItem(PANEL_KEY) !== 'closed';
  } catch {
    return true;
  }
}

export function Header({
  activeView,
  historyCount,
  onNavigate,
  onTriggerPrimaryAction,
}: HeaderProps) {
  const [open, setOpen] = useState(panelAwal);

  useEffect(() => {
    document.body.dataset.panel = open ? 'open' : 'closed';
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDesktop()) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const ubahPanel = (value: boolean) => {
    setOpen(value);
    if (!isDesktop()) return;
    try {
      localStorage.setItem(PANEL_KEY, value ? 'open' : 'closed');
    } catch {
      // pilihan panel tidak tersimpan
    }
  };
  const navItems: NavItem[] = [
    { id: 'studio', label: 'Karakter', icon: UserRound },
    { id: 'location', label: 'Lokasi', icon: MapPin },
    { id: 'material', label: 'Baca Materi', icon: FileText },
    { id: 'video', label: 'Prompt Video', icon: Film },
    { id: 'generate', label: 'Generate', icon: Zap },
    { id: 'rubric', label: 'Rubrik', icon: BookOpenCheck },
    { id: 'history', label: 'Riwayat', icon: History, count: historyCount },
  ];

  const primaryActionLabel =
    activeView === 'location'
      ? 'Unggah Lokasi'
      : activeView === 'material'
        ? 'Unggah Materi'
        : activeView === 'generate'
          ? 'Mulai'
          : activeView === 'video'
          ? 'Buat Video'
          : 'Unggah Karakter';

  const PrimaryIcon =
    activeView === 'generate' ? ArrowRight : activeView === 'video' ? Plus : Upload;

  const handleSelectView = (view: ActiveView) => {
    onNavigate(view);
    if (!isDesktop()) setOpen(false);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => ubahPanel(true)}
          aria-label="Buka panel menu"
          aria-expanded={false}
          className="fixed left-2 top-12 z-30 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#F5C451]/50 bg-white text-[#F5C451] shadow-lg cursor-pointer hover:bg-zinc-100 lg:left-3"
        >
          <Menu className="h-5 w-5" />
        </button>
      )}

      {open && (
        <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-[#000]/60 lg:hidden" />
      )}

      <aside
        aria-label="Panel menu"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col gap-4 overflow-y-auto border-r border-zinc-200 bg-[#0B1224] p-4 transition-all duration-200 ${
          open ? 'translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => handleSelectView('studio')}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <img src="/assets/logo.png" alt="Logo Mafaza Edukasi" className="h-14 w-14 shrink-0 object-contain" />
            <span className="flex flex-col leading-none">
              <span className="font-display text-[17px] font-bold tracking-tight text-zinc-950 whitespace-nowrap">
                Mafaza<span className="teks-emas">Belajar</span>
              </span>
              <span className="mt-1 text-[11px] font-medium text-zinc-500 whitespace-nowrap">
                Studio Prompt Edukasi
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => ubahPanel(false)}
            aria-label="Sembunyikan panel menu"
            aria-expanded={true}
            className="shrink-0 rounded-lg p-1.5 text-zinc-500 cursor-pointer hover:bg-zinc-100 hover:text-zinc-950"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!isDesktop()) setOpen(false);
            onTriggerPrimaryAction();
          }}
          className="flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#F5C451] px-4 py-3 text-sm font-semibold text-white cursor-pointer hover:bg-[#E0AE3A] active:scale-[0.99] transition-all"
        >
          <PrimaryIcon className="h-4 w-4 shrink-0" />
          <span>{primaryActionLabel}</span>
        </button>

        <nav className="flex flex-col gap-1 border-t border-zinc-200 pt-4" aria-label="Navigasi utama">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm font-medium cursor-pointer transition-colors ${
                  isActive
                    ? 'border-[#F5C451]/50 bg-[#F5C451]/12 text-[#F5C451]'
                    : 'border-transparent text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#F5C451]' : 'text-zinc-400'}`} />
                <span className="flex-1">{item.label}</span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className="font-mono text-[11px] font-semibold tabular-nums">{item.count}</span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
