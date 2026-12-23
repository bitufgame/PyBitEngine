import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Code2,
  Cpu,
  Eye,
  FileCode2,
  Gauge,
  Keyboard,
  Layers,
  Lock,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  OFFICIAL_EXAMPLES,
  OFFICIAL_EXAMPLE_CATEGORIES,
  OfficialExampleCategory,
  OfficialExampleFull,
} from '../data/officialExamplesData';
import { TUTORIAL_LESSONS } from '../data/tutorialLessons';
import { CodeBlock } from './CodeBlock';
import { InlineMarkdown } from './InlineMarkdown';
import {
  OfficialExampleLivePlayer,
  OfficialExampleThumbnail,
} from './OfficialExamplePreview';

type CategoryFilter = 'all' | OfficialExampleCategory;
type DetailSubTab = 'overview' | 'walkthrough' | 'advice' | 'code';

const CATEGORY_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: `Tutti (${OFFICIAL_EXAMPLES.length})` },
  ...(Object.entries(OFFICIAL_EXAMPLE_CATEGORIES) as Array<
    [OfficialExampleCategory, (typeof OFFICIAL_EXAMPLE_CATEGORIES)[OfficialExampleCategory]]
  >).map(([id, meta]) => ({
    id,
    label: `${meta.shortLabel} (${OFFICIAL_EXAMPLES.filter((e) => e.category === id).length})`,
  })),
];

const DIFFICULTY_ACCENT: Record<OfficialExampleFull['difficulty'], string> = {
  Base: 'text-emerald-700 dark:text-emerald-300',
  Intermedio: 'text-sky-700 dark:text-sky-300',
  Avanzato: 'text-amber-700 dark:text-amber-300',
  Esperto: 'text-fuchsia-700 dark:text-fuchsia-300',
};

interface OfficialExamplesGuestPreviewProps {
  highlightedExampleId?: string | null;
  onOpenProgress: () => void;
}

export function OfficialExamplesGuestPreview({
  highlightedExampleId,
  onOpenProgress,
}: OfficialExamplesGuestPreviewProps) {
  const [category, setCategory] = useState<CategoryFilter>('all');

  useEffect(() => {
    if (!highlightedExampleId) return;
    const match = OFFICIAL_EXAMPLES.find((e) => e.id === highlightedExampleId);
    if (match) {
      setCategory('all');
    }
  }, [highlightedExampleId]);

  const filtered = useMemo(
    () =>
      category === 'all'
        ? OFFICIAL_EXAMPLES
        : OFFICIAL_EXAMPLES.filter((e) => e.category === category),
    [category]
  );

  const totalLinesAll = useMemo(
    () => OFFICIAL_EXAMPLES.reduce((acc, ex) => acc + ex.totalLines, 0),
    []
  );

  return (
    <section id="official-examples-preview" className="scroll-mt-24 space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
            ESEMPI UFFICIALI COMMENTATI · ESCLUSIVI ACCOUNT GOOGLE
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            15 Esempi Ufficiali Completi ({totalLinesAll.toLocaleString('it-IT')} righe spiegate riga per riga)
          </h2>
          <p className="max-w-3xl text-sm text-slate-600 dark:text-slate-400">
            Ogni script ufficiale della libreria mostra uno screenshot reale eseguito con PyBitEngine DirectX 12
            e viene smontato funzione per funzione e riga per riga, con correzioni reali, consigli grafici HDR/DX12 e ottimizzazioni concrete.
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
          <Lock className="h-3.5 w-3.5" />
          <span>100% gratis accedendo con Google</span>
        </span>
      </div>

      {/* Category Filter */}
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="tablist"
        aria-label="Filtra gli esempi ufficiali per categoria"
      >
        {CATEGORY_TABS.map((tab) => {
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(tab.id)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'border-sky-400 dark:border-sky-500/50 bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 font-semibold'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Preview Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((ex) => {
          const catMeta = OFFICIAL_EXAMPLE_CATEGORIES[ex.category];
          const isHighlighted = highlightedExampleId === ex.id;
          return (
            <article
              key={ex.id}
              className={`pbe-card rounded-xl p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                isHighlighted
                  ? 'border-sky-500 ring-2 ring-sky-500/25'
                  : ''
              }`}
            >
              <div className="space-y-2.5">
                <OfficialExampleThumbnail exampleId={ex.id} title={ex.title} />

                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                  <span className={`font-semibold ${catMeta.accent}`}>{catMeta.shortLabel}</span>
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className={`font-semibold ${DIFFICULTY_ACCENT[ex.difficulty]}`}>
                      {ex.difficulty}
                    </span>{' '}
                    · {ex.totalLines.toLocaleString('it-IT')} righe
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-bold leading-snug text-slate-900 dark:text-white">
                    {ex.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {ex.subtitle}
                  </p>
                </div>

                <p className="line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <InlineMarkdown text={ex.summary} />
                </p>

                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {ex.lineByLine.length}{' '}
                  {ex.lineByLine.length === 1 ? 'sezione' : 'sezioni'} riga-per-riga ·{' '}
                  {ex.functionBreakdown.length}{' '}
                  {ex.functionBreakdown.length === 1 ? 'blocco' : 'blocchi'} funzione ·{' '}
                  {ex.fixesAndCaveats.length + ex.optimizations.length}{' '}
                  {ex.fixesAndCaveats.length + ex.optimizations.length === 1
                    ? 'consiglio'
                    : 'consigli'}{' '}
                  pro
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-slate-200/90 dark:border-slate-800/80 pt-3">
                <span className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {ex.fileName}
                </span>
                <button
                  type="button"
                  onClick={onOpenProgress}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:text-sky-900 dark:hover:text-sky-200 cursor-pointer"
                >
                  <Lock className="h-3 w-3" />
                  <span>Sblocca guida</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

interface OfficialExamplesUnlockedLabProps {
  initialExampleId?: string | null;
  onOpenFunctionByName: (fnName: string) => void;
  onGoToLesson: (lessonIndex: number) => void;
}

export function OfficialExamplesUnlockedLab({
  initialExampleId,
  onOpenFunctionByName,
  onGoToLesson,
}: OfficialExamplesUnlockedLabProps) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string>(
    () =>
      (initialExampleId && OFFICIAL_EXAMPLES.some((e) => e.id === initialExampleId)
        ? initialExampleId
        : OFFICIAL_EXAMPLES[0].id)
  );
  const [detailTab, setDetailTab] = useState<DetailSubTab>('walkthrough');
  const [expandedRanges, setExpandedRanges] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialExampleId && OFFICIAL_EXAMPLES.some((e) => e.id === initialExampleId)) {
      setCategory('all');
      setSearchQuery('');
      setSelectedId(initialExampleId);
      setDetailTab('walkthrough');
      setExpandedRanges({});
    }
  }, [initialExampleId]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return OFFICIAL_EXAMPLES.filter((ex) => {
      if (category !== 'all' && ex.category !== category) return false;
      if (!q) return true;
      return (
        ex.title.toLowerCase().includes(q) ||
        ex.fileName.toLowerCase().includes(q) ||
        ex.subtitle.toLowerCase().includes(q) ||
        ex.summary.toLowerCase().includes(q) ||
        ex.relatedApis.some((api) => api.toLowerCase().includes(q))
      );
    });
  }, [category, searchQuery]);

  const activeExample = useMemo(
    () =>
      filtered.find((e) => e.id === selectedId) ??
      OFFICIAL_EXAMPLES.find((e) => e.id === selectedId) ??
      OFFICIAL_EXAMPLES[0],
    [filtered, selectedId]
  );

  const sourceLines = useMemo(
    () => activeExample.code.trimEnd().split('\n'),
    [activeExample.code]
  );

  const handleSelectExample = (id: string) => {
    setSelectedId(id);
    setExpandedRanges({});
  };

  const toggleSnippet = (key: string) => {
    setExpandedRanges((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const catMeta = OFFICIAL_EXAMPLE_CATEGORIES[activeExample.category];

  return (
    <section id="official-examples-lab" className="scroll-mt-24 space-y-5">
      {/* Top Filter & Search Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Filtra i 20 esempi ufficiali"
        >
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(tab.id)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-sky-400 dark:border-sky-500/50 bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 font-semibold'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cerca file, titolo o API (es. FLine, Bloom)..."
            aria-label="Cerca tra i 20 esempi ufficiali"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] py-2 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {/* Mobile Example Picker */}
      <div className="lg:hidden">
        <label
          htmlFor="mobile-official-example-select"
          className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
        >
          Scegli esempio ufficiale ({filtered.length} disponibili)
        </label>
        <select
          id="mobile-official-example-select"
          value={activeExample.id}
          onChange={(e) => handleSelectExample(e.target.value)}
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0b111d] px-3 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
        >
          {(filtered.length > 0 ? filtered : OFFICIAL_EXAMPLES).map((ex, idx) => (
            <option key={ex.id} value={ex.id}>
              {String(idx + 1).padStart(2, '0')} · {ex.fileName} — {ex.title} ({ex.totalLines} righe)
            </option>
          ))}
        </select>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Left Sidebar List (Desktop) */}
        <aside className="hidden lg:block" aria-label="Elenco 20 esempi ufficiali">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] space-y-1.5 overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                Nessun esempio trovato per &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              filtered.map((ex) => {
                const selected = ex.id === activeExample.id;
                const exCat = OFFICIAL_EXAMPLE_CATEGORIES[ex.category];
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => handleSelectExample(ex.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors cursor-pointer space-y-1 ${
                      selected
                        ? 'border-sky-500 bg-sky-50/90 dark:bg-[#111c30]'
                        : 'border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b111d] hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10.5px]">
                      <span className={`font-semibold ${exCat.accent}`}>{exCat.shortLabel}</span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        {ex.totalLines} righe
                      </span>
                    </div>
                    <div
                      className={`text-xs font-bold leading-snug ${
                        selected
                          ? 'text-slate-950 dark:text-white'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {ex.title}
                    </div>
                    <div className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {ex.fileName}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Detail Panel */}
        <div className="pbe-card rounded-xl p-5 sm:p-6 space-y-6 min-w-0">
          {/* Example Header */}
          <header className="space-y-3 border-b border-slate-200/90 dark:border-slate-800/80 pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={`font-semibold ${catMeta.accent}`}>{catMeta.label}</span>
                <span className="text-slate-400 dark:text-slate-600">·</span>
                <span className={`font-semibold ${DIFFICULTY_ACCENT[activeExample.difficulty]}`}>
                  {activeExample.difficulty}
                </span>
                <span className="text-slate-400 dark:text-slate-600">·</span>
                <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                  {activeExample.totalLines.toLocaleString('it-IT')} righe
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080d17] px-2.5 py-1 font-mono text-[11px] font-medium text-slate-800 dark:text-slate-200">
                <FileCode2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                <span>{activeExample.fileName}</span>
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                {activeExample.title}
              </h2>
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                {activeExample.subtitle}
              </p>
            </div>

            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <InlineMarkdown text={activeExample.summary} />
            </p>

            {/* Live Interactive Animated Preview Player */}
            <OfficialExampleLivePlayer
              exampleId={activeExample.id}
              fileName={activeExample.fileName}
              title={activeExample.title}
            />

            {/* 4 Inner Detail Tabs */}
            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-1 pt-1"
              role="tablist"
              aria-label="Modalità di studio dell’esempio"
            >
              {(
                [
                  { id: 'walkthrough', label: 'Riga per Riga & Funzioni', icon: BookOpen },
                  { id: 'advice', label: 'Correzioni, Grafica & Ottimizzazioni', icon: Sparkles },
                  { id: 'overview', label: 'Panoramica, Controlli & API', icon: Eye },
                  { id: 'code', label: `Codice Completo (${activeExample.totalLines} righe)`, icon: Code2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = detailTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setDetailTab(id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/80 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </header>

          {/* SUBTAB 1: LINE-BY-LINE + FUNCTION-BY-FUNCTION */}
          {detailTab === 'walkthrough' && (
            <div className="space-y-7">
              {/* Line-by-line guide */}
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Spiegazione riga per riga (copertura completa 1–{activeExample.totalLines})
                  </h3>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    Clicca &ldquo;Vedi codice&rdquo; su qualsiasi blocco per confrontare le righe esatte
                  </span>
                </div>

                <div className="space-y-3">
                  {activeExample.lineByLine.map((sec, idx) => {
                    const [start, end] = sec.lineRange;
                    const rangeKey = `${activeExample.id}-sec-${idx}`;
                    const isOpen = Boolean(expandedRanges[rangeKey]);
                    const sliceCode = sourceLines
                      .slice(Math.max(0, start - 1), Math.min(sourceLines.length, end))
                      .join('\n');

                    return (
                      <div
                        key={rangeKey}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080d17] p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-300 tabular-nums">
                              Righe {start}–{end}
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                              {sec.title}
                            </h4>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleSnippet(rangeKey)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-2.5 py-1 font-mono text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 cursor-pointer"
                          >
                            <span>{isOpen ? 'Nascondi righe' : `Vedi righe ${start}–${end}`}</span>
                            {isOpen ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>

                        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[13px]">
                          <InlineMarkdown text={sec.explanation} />
                        </p>

                        {sec.engineNote && (
                          <div className="flex items-start gap-2 rounded-md border border-sky-200 dark:border-sky-500/30 bg-sky-50/80 dark:bg-sky-500/8 px-3 py-2 text-xs leading-relaxed text-sky-900 dark:text-sky-200">
                            <Cpu className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                            <span>
                              <strong className="font-semibold">Dietro le quinte (C / DX12):</strong>{' '}
                              <InlineMarkdown text={sec.engineNote} />
                            </span>
                          </div>
                        )}

                        {isOpen && sliceCode && (
                          <div className="pt-1">
                            <CodeBlock
                              code={sliceCode}
                              label={`${activeExample.fileName} · righe ${start}–${end}`}
                              compact
                              showLineNumbers
                              startLineNumber={start}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Function-by-function breakdown */}
              <div className="space-y-3 border-t border-slate-200/90 dark:border-slate-800/80 pt-6">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Mappa funzione per funzione ({activeExample.functionBreakdown.length} blocchi)
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {activeExample.functionBreakdown.map((fn, idx) => (
                    <div
                      key={`${activeExample.id}-fn-${idx}`}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <code className="font-mono text-xs font-bold text-sky-700 dark:text-sky-300 break-all">
                          {fn.name}
                        </code>
                        <span className="shrink-0 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          r. {fn.lines[0]}–{fn.lines[1]}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {fn.role}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        <InlineMarkdown text={fn.details} />
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SUBTAB 2: FIXES, GRAPHICS & OPTIMIZATIONS */}
          {detailTab === 'advice' && (
            <div className="space-y-5">
              {/* Real Fixes & Caveats */}
              <div className="rounded-xl border border-amber-300/80 dark:border-amber-500/35 bg-amber-50/70 dark:bg-amber-500/6 p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-amber-950 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <span>Correzioni, bug sottili &amp; trappole reali da conoscere</span>
                </div>
                <ul className="space-y-2.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200 sm:text-[13px]">
                  {activeExample.fixesAndCaveats.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="mt-0.5 font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        0{idx + 1}.
                      </span>
                      <span>
                        <InlineMarkdown text={item} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Graphics Improvements */}
              <div className="rounded-xl border border-fuchsia-300/70 dark:border-fuchsia-500/30 bg-fuchsia-50/50 dark:bg-fuchsia-500/6 p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-fuchsia-950 dark:text-fuchsia-200">
                  <Wand2 className="h-4 w-4 text-fuchsia-600 dark:text-fuchsia-400" />
                  <span>Come migliorare la grafica e il colpo d&apos;occhio</span>
                </div>
                <ul className="space-y-2.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200 sm:text-[13px]">
                  {activeExample.graphicsTips.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="mt-0.5 font-mono text-[11px] font-bold text-fuchsia-700 dark:text-fuchsia-400">
                        0{idx + 1}.
                      </span>
                      <span>
                        <InlineMarkdown text={item} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Performance Optimizations */}
              <div className="rounded-xl border border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50/60 dark:bg-emerald-500/6 p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-950 dark:text-emerald-200">
                  <Gauge className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Ottimizzazioni prestazioni (CPU, Batch &amp; GPU DX12)</span>
                </div>
                <ul className="space-y-2.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200 sm:text-[13px]">
                  {activeExample.optimizations.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="mt-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        0{idx + 1}.
                      </span>
                      <span>
                        <InlineMarkdown text={item} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* SUBTAB 3: OVERVIEW, CONTROLS, RELATED LESSONS & APIS */}
          {detailTab === 'overview' && (
            <div className="space-y-6">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#080d17] p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-sky-700 dark:text-sky-300">
                  <Eye className="h-3.5 w-3.5" />
                  <span>Cosa vedi sullo schermo quando lo esegui</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
                  <InlineMarkdown text={activeExample.whatYouSee} />
                </p>
              </div>

              {/* Controls Table */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-700 dark:text-slate-300">
                  <Keyboard className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Controlli e comandi interattivi</span>
                </div>
                <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100/90 dark:bg-[#0d1422] font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      <tr>
                        <th className="px-3.5 py-2 font-semibold">Tasto / Azione</th>
                        <th className="px-3.5 py-2 font-semibold">Effetto nella demo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80 bg-white dark:bg-[#0b111d]">
                      {activeExample.controls.map((ctrl, idx) => (
                        <tr key={idx}>
                          <td className="px-3.5 py-2.5 font-mono font-semibold text-sky-700 dark:text-sky-300 whitespace-nowrap">
                            {ctrl.key}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">
                            <InlineMarkdown text={ctrl.action} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Related Tutorial Lessons */}
              {activeExample.relatedLessons.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-400">
                    Lezioni del Tutorial collegate:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeExample.relatedLessons.map((lessonIdx) => {
                      const lesson = TUTORIAL_LESSONS[lessonIdx];
                      if (!lesson) return null;
                      return (
                        <button
                          key={lessonIdx}
                          type="button"
                          onClick={() => onGoToLesson(lessonIdx)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-sky-400 hover:text-sky-700 dark:hover:text-sky-300 cursor-pointer"
                        >
                          <span className="font-mono text-[11px] text-sky-600 dark:text-sky-400">
                            Lez. {String(lesson.index).padStart(2, '0')}
                          </span>
                          <span>{lesson.short}</span>
                          <ArrowUpRight className="h-3 w-3 opacity-70" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Related PyBitEngine APIs */}
              <div className="space-y-2">
                <div className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-400">
                  Funzioni PyBitEngine usate (clicca per aprire la scheda tecnica):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeExample.relatedApis.map((api) => (
                    <button
                      key={api}
                      type="button"
                      onClick={() => onOpenFunctionByName(api)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-2.5 py-1 font-mono text-xs text-sky-700 dark:text-sky-300 hover:border-sky-400 cursor-pointer"
                    >
                      <span>{api}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SUBTAB 4: COMPLETE SOURCE CODE */}
          {detailTab === 'code' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span>
                  Codice sorgente integrale originale di{' '}
                  <code className="font-mono font-semibold text-slate-900 dark:text-slate-200">
                    {activeExample.fileName}
                  </code>
                  .
                </span>
                <span className="font-mono text-[11px] tabular-nums">
                  {activeExample.totalLines.toLocaleString('it-IT')} righe
                </span>
              </div>
              <CodeBlock
                code={activeExample.code.trimEnd()}
                label={activeExample.fileName}
                caption={`${activeExample.totalLines} righe · Python / DirectX 12`}
                showLineNumbers
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
