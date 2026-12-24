import { useState } from 'react';
import type { ComponentType } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  FileText,
  Film,
  History,
  MapPin,
  Menu,
  Plus,
  Upload,
  UserRound,
  X,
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

export function Header({
  activeView,
  historyCount,
  onNavigate,
  onTriggerPrimaryAction,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-[#070B16]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-none flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4 px-5 sm:px-6 lg:px-10">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleSelectView('studio')}
          className="group flex items-center gap-2.5 text-left shrink-0 cursor-pointer focus:outline-none"
        >
          <img
            src="/assets/logo.png"
            alt="Logo Mafaza GP"
            className="h-14 w-14 shrink-0 object-contain"
          />
          <span className="flex flex-col leading-none">
            <span className="font-display text-[19px] font-bold tracking-tight text-zinc-950 whitespace-nowrap">
              Mafaza<span className="teks-emas">Belajar</span>
            </span>
            <span className="mt-0.5 text-[11px] font-medium tracking-wide text-zinc-500 whitespace-nowrap">
              Studio Prompt Edukasi
            </span>
          </span>
        </button>

        {/* Desktop Navigation — clean single-line grouped bar without scrollbars */}
        <nav
          className="order-last flex w-full flex-wrap items-center gap-1.5 xl:order-none xl:w-auto"
          aria-label="Navigasi utama"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectView(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all select-none ${
                  isActive
                    ? 'border-[#F5C451]/50 bg-[#F5C451]/12 text-[#F5C451]'
                    : 'border-transparent text-zinc-700 hover:bg-white hover:text-zinc-950'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isActive ? 'text-[#F5C451]' : 'text-zinc-400'
                  }`}
                />
                <span>{item.label}</span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`ml-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                      isActive ? 'text-[#F5C451]' : 'text-zinc-500'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onTriggerPrimaryAction}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F5C451] px-4 py-2 text-[13px] font-semibold text-white shadow-sm whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#E0AE3A] active:scale-[0.99] transition-all"
          >
            <PrimaryIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{primaryActionLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
            className="hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Tablet / Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-zinc-200 bg-white px-5 py-4 shadow-sm xl:hidden">
          <nav className="grid grid-cols-2 gap-1.5 sm:grid-cols-3" aria-label="Navigasi seluler">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectView(item.id)}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-medium cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-zinc-950 text-white'
                      : 'bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-white' : 'text-zinc-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span
                      className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                        isActive ? 'text-zinc-300' : 'text-zinc-500'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onTriggerPrimaryAction();
            }}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5C451] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#E0AE3A] sm:hidden cursor-pointer"
          >
            <PrimaryIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{primaryActionLabel}</span>
          </button>
        </div>
      )}

    </header>
  );
}
