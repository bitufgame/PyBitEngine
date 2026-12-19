import { useState } from 'react';
import { Cloud, Lock, Menu, Save, Search, Terminal, Unlock, X } from 'lucide-react';

export type AppView = 'home' | 'roadmap' | 'guides' | 'modules' | 'tutorial' | 'license';

interface TopBarProps {
  activeView: AppView;
  unlockAll: boolean;
  progressPercent: number;
  isCloudSignedIn: boolean;
  onNavigate: (view: AppView) => void;
  onToggleUnlockAll: () => void;
  onOpenProgress: () => void;
  onOpenSearch: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'home', label: 'Panoramica' },
  { id: 'tutorial', label: 'Tutorial' },
  { id: 'roadmap', label: 'Percorso' },
  { id: 'guides', label: 'Guide & Giochi' },
  { id: 'modules', label: 'Moduli & API' },
];

export function TopBar({
  activeView,
  unlockAll,
  progressPercent,
  isCloudSignedIn,
  onNavigate,
  onToggleUnlockAll,
  onOpenProgress,
  onOpenSearch,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/85 bg-[#070b12]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:gap-6">
        {/* Zone 1: Clean single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-left text-slate-100 transition-colors hover:text-white cursor-pointer"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-sky-400/30 bg-sky-500/12 text-sky-400">
            <Terminal className="h-4 w-4" />
          </span>
          <span className="font-display text-[16px] font-semibold tracking-tight">
            PyBitEngine
          </span>
        </button>

        {/* Zone 2: Clean typographic navigation links with crisp bottom active bar */}
        <nav
          aria-label="Navigazione principale"
          className="hidden h-full items-center gap-0.5 lg:flex lg:gap-1.5"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative inline-flex h-full shrink-0 items-center whitespace-nowrap px-2.5 text-[13.5px] font-medium transition-colors cursor-pointer xl:px-3 ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <span>{item.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-2.5 bottom-0 left-2.5 h-[2px] rounded-full bg-sky-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Lightweight inline Unlock & Progress controls + single bordered Search action */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={onToggleUnlockAll}
            aria-pressed={unlockAll}
            title={
              unlockAll
                ? 'Modalità Libera attiva: clicca per tornare allo sblocco guidato'
                : 'Sblocca subito tutte le lezioni, i giochi e le 1.280 API'
            }
            className={`hidden sm:inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
              unlockAll
                ? 'bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20'
                : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
            }`}
          >
            {unlockAll ? (
              <Unlock className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Lock className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span>{unlockAll ? 'Tutto sbloccato' : 'Sblocca tutto'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenProgress}
            title="Gestisci progressi, account Google Cloud e backup JSON"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[12.5px] font-medium text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white cursor-pointer"
          >
            {isCloudSignedIn ? (
              <Cloud className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Save className="h-3.5 w-3.5 text-sky-400" />
            )}
            <span className="hidden sm:inline">Progressi</span>
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              {progressPercent}%
            </span>
          </button>

          <span
            aria-hidden="true"
            className="mx-0.5 hidden h-4 w-px bg-slate-800 sm:inline-block"
          />

          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-700/85 bg-[#0e1524] px-2.5 py-1.5 text-[12.5px] font-medium text-slate-200 transition-colors hover:border-sky-500/55 hover:bg-[#141e32] hover:text-white cursor-pointer sm:px-3"
          >
            <Search className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden xs:inline sm:inline">Cerca</span>
            <kbd className="hidden rounded border border-slate-700/90 bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-400 xl:inline">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-800 text-slate-300 hover:bg-slate-800/70 hover:text-white lg:hidden cursor-pointer"
            aria-label={mobileMenuOpen ? 'Chiudi menu' : 'Apri menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Navigazione mobile"
          className="border-t border-slate-800/90 bg-[#0c121f] px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex items-center justify-between rounded-md px-3 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-sky-500/12 text-sky-200'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="font-mono text-[11px] text-sky-400">Attiva</span>
                  )}
                </button>
              );
            })}

            <div className="mt-2 flex flex-col gap-2 border-t border-slate-800/80 pt-3 sm:hidden">
              <button
                type="button"
                onClick={() => {
                  onToggleUnlockAll();
                  setMobileMenuOpen(false);
                }}
                aria-pressed={unlockAll}
                className={`flex items-center justify-between rounded-md border px-3 py-2 text-left text-sm font-medium cursor-pointer ${
                  unlockAll
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-700 bg-[#0e1524] text-slate-200'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {unlockAll ? (
                    <Unlock className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Lock className="h-4 w-4 text-amber-300" />
                  )}
                  <span>{unlockAll ? 'Modalità Libera attiva' : 'Sblocca tutto subito'}</span>
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {unlockAll ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
