import { useState } from 'react';
import {
  Cloud,
  Lock,
  Menu,
  Moon,
  Save,
  Search,
  Sun,
  Unlock,
  X,
} from 'lucide-react';
import { ThemeMode } from '../utils/theme';

export type AppView =
  | 'home'
  | 'roadmap'
  | 'guides'
  | 'modules'
  | 'tutorial'
  | 'perks'
  | 'license';

interface TopBarProps {
  activeView: AppView;
  unlockAll: boolean;
  progressPercent: number;
  isCloudSignedIn: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigate: (view: AppView) => void;
  onToggleUnlockAll: () => void;
  onOpenProgress: () => void;
  onOpenSearch: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'home', label: 'Panoramica' },
  { id: 'tutorial', label: 'Tutorial' },
  { id: 'roadmap', label: 'Percorso' },
  { id: 'guides', label: 'Guide' },
  { id: 'modules', label: 'Moduli & API' },
  { id: 'perks', label: 'Palestra' },
];

/** Custom geometric 2.5D layered cube emblem for PyBitEngine */
export function PyBitEngineMark({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2.75L20.25 7.4V16.6L12 21.25L3.75 16.6V7.4L12 2.75Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M12 2.75V12M12 12L20.25 7.4M12 12L3.75 7.4M12 12V21.25"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
        opacity="0.72"
      />
      <polygon
        points="12,3.4 19.3,7.5 12,11.4 4.7,7.5"
        fill="currentColor"
        opacity="0.24"
      />
    </svg>
  );
}

export function TopBar({
  activeView,
  unlockAll,
  progressPercent,
  isCloudSignedIn,
  theme,
  onToggleTheme,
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
    <header className="sticky top-0 z-40 border-b border-slate-200/85 bg-white/82 backdrop-blur-xl dark:border-slate-800/75 dark:bg-[#050810]/82">
      <div className="mx-auto flex h-15 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8">
        {/* Zone 1: Clean single-line brand wordmark with custom geometric mark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="group inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-left text-slate-900 transition-colors hover:text-sky-700 dark:text-slate-100 dark:hover:text-white cursor-pointer"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-600/25 bg-gradient-to-br from-sky-50 to-sky-100/70 text-sky-600 shadow-xs transition-transform duration-150 group-hover:scale-[1.03] dark:border-sky-400/30 dark:from-sky-500/18 dark:to-sky-400/5 dark:text-sky-400 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
            <PyBitEngineMark className="h-[18px] w-[18px]" />
          </span>
          <span className="font-display text-[17px] font-bold tracking-tight">
            PyBitEngine
          </span>
        </button>

        {/* Zone 2: Clean typographic navigation links with refined active indicator */}
        <nav
          aria-label="Navigazione principale"
          className="hidden h-full items-center gap-1 lg:flex xl:gap-1.5"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative inline-flex h-full shrink-0 items-center whitespace-nowrap px-3 text-[13.5px] font-medium transition-colors cursor-pointer xl:px-3.5 ${
                  isActive
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <span>{item.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-3 bottom-0 left-3 h-[2px] rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 dark:shadow-[0_0_10px_rgba(56,189,248,0.75)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme switch, Unlock & Progress controls + Search trigger */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Passa a tema chiaro' : 'Passa a tema scuro'}
            title={theme === 'dark' ? 'Tema chiaro (Light mode)' : 'Tema scuro (Dark mode)'}
            className="inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/75 dark:hover:text-white cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleUnlockAll}
            aria-pressed={unlockAll}
            title={
              unlockAll
                ? 'Modalità Libera attiva: clicca per tornare allo sblocco guidato'
                : 'Sblocca subito tutte le lezioni, i giochi e le 1.891 API'
            }
            className={`hidden sm:inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
              unlockAll
                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/14 dark:text-emerald-300 dark:hover:bg-emerald-500/22'
                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/75 dark:hover:text-white'
            }`}
          >
            {unlockAll ? (
              <Unlock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Lock className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            )}
            <span>{unlockAll ? 'Tutto sbloccato' : 'Sblocca tutto'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenProgress}
            title="Gestisci progressi, account Google Cloud e backup JSON"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/75 dark:hover:text-white cursor-pointer"
          >
            {isCloudSignedIn ? (
              <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Save className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            )}
            <span className="hidden sm:inline">Progressi</span>
            <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {progressPercent}%
            </span>
          </button>

          <span
            aria-hidden="true"
            className="mx-0.5 hidden h-4 w-px bg-slate-200 dark:bg-slate-800 sm:inline-block"
          />

          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300/90 bg-slate-50/90 px-3 py-1.5 text-[12.5px] font-medium text-slate-800 shadow-xs transition-all hover:border-sky-500/70 hover:bg-white hover:text-slate-950 dark:border-slate-700/80 dark:bg-[#0d1424] dark:text-slate-200 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:hover:border-sky-400/55 dark:hover:bg-[#131d33] dark:hover:text-white cursor-pointer"
          >
            <Search className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            <span className="hidden sm:inline">Cerca</span>
            <kbd className="hidden rounded border border-slate-300/90 bg-white px-1.5 py-0.5 font-mono text-[10.5px] text-slate-500 dark:border-slate-700/90 dark:bg-slate-900/90 dark:text-slate-400 xl:inline">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white lg:hidden cursor-pointer"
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
          className="border-t border-slate-200 bg-white/98 px-4 py-3 backdrop-blur-xl dark:border-slate-800/90 dark:bg-[#090f1c]/98 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-sky-50 text-sky-800 dark:bg-sky-500/14 dark:text-sky-200'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="font-mono text-[11px] text-sky-600 dark:text-sky-400">
                      Attiva
                    </span>
                  )}
                </button>
              );
            })}

            <div className="mt-2 flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-slate-800/80 sm:hidden">
              <button
                type="button"
                onClick={() => {
                  onToggleUnlockAll();
                  setMobileMenuOpen(false);
                }}
                aria-pressed={unlockAll}
                className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium cursor-pointer ${
                  unlockAll
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/45 dark:bg-emerald-500/15 dark:text-emerald-200'
                    : 'border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-[#0e1524] dark:text-slate-200'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {unlockAll ? (
                    <Unlock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Lock className="h-4 w-4 text-amber-600 dark:text-amber-300" />
                  )}
                  <span>{unlockAll ? 'Modalità Libera attiva' : 'Sblocca tutto subito'}</span>
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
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
