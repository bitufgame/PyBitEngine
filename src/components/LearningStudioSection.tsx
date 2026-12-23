import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Download,
  Eye,
  GitCompare,
  Layers,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { LANE_META, PbeFunction, PbeLane } from '../types/catalog';
import { DifficultyLevel } from '../data/roadmapData';
import {
  STARTER_PRESETS,
  StarterConfig,
  StarterPresetId,
  createStarterConfigForPreset,
  filterStarterCatalogApis,
  generateStarterScript,
} from '../utils/starterGenerator';
import {
  API_DECISION_COMPARISONS,
  ApiDecisionComparison,
  buildCustomApiComparison,
  buildFamilyDecisionComparisons,
  buildFlashcardDeck,
  computeFlashcardStats,
  findCounterpartApis,
} from '../utils/learningToolsEngine';
import { CodeBlock } from './CodeBlock';
import { InlineMarkdown } from './InlineMarkdown';

export type LearningStudioTool = 'starter' | 'flashcards' | 'compare';
type CompareMode = 'curated' | 'families' | 'custom';

interface LearningStudioSectionProps {
  allFunctions: PbeFunction[];
  initialTool?: LearningStudioTool;
  onOpenFunctionByName: (fnName: string) => void;
}

const FLASHCARD_MASTERY_KEY = 'pbe_flashcards_mastery_v1';

const STUDIO_MODULES = [
  'all',
  'PBE_WINDOW',
  'PBE_DX12',
  'PBE_RECT',
  'PBE_TEXT',
  'PBE_SPRITE',
  'PBE_LINE',
  'PBE_AUDIO',
  'PBE_MEDIA',
  'PBE_PARTICLE',
  'PBE_WORLD',
  'PBE_EVENT',
  'PBE_PACK',
  'PBE_COMMON',
] as const;

const LANE_FILTER_OPTIONS: Array<{ id: 'all' | PbeLane; label: string }> = [
  { id: 'all', label: 'Tutte le corsie' },
  { id: 'normal', label: 'NORMAL (F*)' },
  { id: 'normal-batch', label: 'NORMAL·BATCH' },
  { id: 'max', label: 'MAX (C diretto)' },
  { id: 'max-batch', label: 'MAX·BATCH (ctypes)' },
];

const COMPARE_CATEGORIES: Array<{ id: 'all' | ApiDecisionComparison['category']; label: string }> = [
  { id: 'all', label: 'Tutti i curati (9)' },
  { id: 'grafica', label: 'Grafica & Sprite' },
  { id: 'loop-eventi', label: 'Loop & Eventi' },
  { id: 'convenzioni', label: 'Valori di Ritorno' },
  { id: 'dx12-25d', label: 'Camera, HUD & 2.5D' },
  { id: 'collisioni', label: 'Collisioni' },
];

const FEATURE_TOGGLES: Array<{
  key: keyof Pick<
    StarterConfig,
    | 'manualLoop'
    | 'hudCounter'
    | 'hoverCursor'
    | 'cameraFollow'
    | 'lighting25d'
    | 'audioXAudio2'
    | 'memoryReserve'
    | 'safeTeardown'
  >;
  label: string;
  hint: string;
}> = [
  {
    key: 'manualLoop',
    label: 'Loop manuale con dt + WASD',
    hint: 'while FDx12Alive() con delta-time e protezione Alt+Tab (WINDOW_INACTIVE)',
  },
  {
    key: 'hudCounter',
    label: 'Contatore HUD fisso',
    hint: 'FText + PBE_SPACE_HUD + FTextCounter ancorati allo schermo',
  },
  {
    key: 'hoverCursor',
    label: 'Pulsante hover + cursore mano',
    hint: 'FNewRectMouseEnterEvent / Leave + FWindowSetCursor(PBE_CURSOR_HAND)',
  },
  {
    key: 'cameraFollow',
    label: 'Camera 2D Follow & Bounds',
    hint: 'FDx12CameraFollow e limiti mappa FDx12CameraBounds',
  },
  {
    key: 'lighting25d',
    label: 'Luci 2.5D, Ombre & Bloom',
    hint: 'FRectExtrude, FDx12PointLight, ombre morbide e ACES Tone Mapping',
  },
  {
    key: 'audioXAudio2',
    label: 'Audio XAudio2 (SFX)',
    hint: 'FAudioInit, FAudioLoadWav, FAudioPlayOneShot e chiusura pulita',
  },
  {
    key: 'memoryReserve',
    label: 'Pre-allocazione RAM',
    hint: 'FRectReserve(slots=2048) e lettura FRectMemoryStats()',
  },
  {
    key: 'safeTeardown',
    label: 'Chiusura sicura try/finally',
    hint: 'FRemoveWindowEvents -> FDx12WaitIdle -> FDx12Free -> FWindowClose',
  },
];

function loadMasteryMap(): Record<string, 'known' | 'review'> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(FLASHCARD_MASTERY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, 'known' | 'review'> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === 'known' || v === 'review') out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

function saveMasteryMap(map: Record<string, 'known' | 'review'>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FLASHCARD_MASTERY_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function LearningStudioSection({
  allFunctions,
  initialTool = 'starter',
  onOpenFunctionByName,
}: LearningStudioSectionProps) {
  const [activeTool, setActiveTool] = useState<LearningStudioTool>(initialTool);

  const fnByName = useMemo(() => {
    const map = new Map<string, PbeFunction>();
    for (const fn of allFunctions) map.set(fn.name, fn);
    return map;
  }, [allFunctions]);

  // =========================================================================
  // TOOL 1: STARTER GENERATOR STATE (Presets + Toggles + ANY of 1,420 APIs)
  // =========================================================================
  const [starterConfig, setStarterConfig] = useState<StarterConfig>(() =>
    createStarterConfigForPreset('arcade-2d')
  );
  const [extraApiNames, setExtraApiNames] = useState<string[]>([]);
  const [starterApiSearch, setStarterApiSearch] = useState<string>('');
  const [starterApiModule, setStarterApiModule] = useState<string>('all');
  const [starterApiLane, setStarterApiLane] = useState<'all' | PbeLane>('all');

  const extraApis = useMemo(
    () =>
      extraApiNames
        .map((n) => fnByName.get(n))
        .filter((fn): fn is PbeFunction => Boolean(fn)),
    [extraApiNames, fnByName]
  );

  const starterApiMatches = useMemo(
    () =>
      filterStarterCatalogApis(allFunctions, {
        module: starterApiModule,
        lane: starterApiLane,
        search: starterApiSearch,
      }),
    [allFunctions, starterApiModule, starterApiLane, starterApiSearch]
  );

  const generatedStarter = useMemo(
    () => generateStarterScript(starterConfig, extraApis),
    [starterConfig, extraApis]
  );

  // =========================================================================
  // TOOL 2: FLASHCARDS STATE (12 Essential + ALL 1,420 APIs across 4 lanes)
  // =========================================================================
  const [fcMode, setFcMode] = useState<'essential' | 'all-catalog'>('essential');
  const [fcModule, setFcModule] = useState<string>('all');
  const [fcLane, setFcLane] = useState<'all' | PbeLane>('all');
  const [fcLevel, setFcLevel] = useState<'all' | DifficultyLevel>('all');
  const [fcSearch, setFcSearch] = useState<string>('');
  const [fcCursor, setFcCursor] = useState<number>(0);
  const [fcFlipped, setFcFlipped] = useState<boolean>(false);
  const [masteryMap, setMasteryMap] = useState<Record<string, 'known' | 'review'>>(() =>
    loadMasteryMap()
  );

  const deck = useMemo(
    () =>
      buildFlashcardDeck(allFunctions, {
        mode: fcMode,
        module: fcModule,
        lane: fcLane,
        level: fcLevel,
        search: fcSearch,
      }),
    [allFunctions, fcMode, fcModule, fcLane, fcLevel, fcSearch]
  );

  const safeFcCursor = deck.length > 0 ? Math.min(fcCursor, deck.length - 1) : 0;
  const activeCard = deck[safeFcCursor] ?? null;
  const fcStats = useMemo(() => computeFlashcardStats(deck, masteryMap), [deck, masteryMap]);

  // =========================================================================
  // TOOL 3: API COMPARATOR STATE (9 Curated + 81 Families [1,420 APIs] + Free 1-vs-3 Picker)
  // =========================================================================
  const [compareMode, setCompareMode] = useState<CompareMode>('curated');
  const [compareCategory, setCompareCategory] = useState<'all' | ApiDecisionComparison['category']>('all');
  const [familyModuleFilter, setFamilyModuleFilter] = useState<string>('all');
  const [familySearch, setFamilySearch] = useState<string>('');
  const [selectedCompareId, setSelectedCompareId] = useState<string>(API_DECISION_COMPARISONS[0].id);

  // Free Custom 1-vs-3 Picker across ALL 1,420 APIs
  const [customCompareNames, setCustomCompareNames] = useState<string[]>(() => {
    const defaults = ['FRect', 'FRectBatch', 'RectBatchRangeXYFast'].filter((n) => fnByName.has(n));
    return defaults.length > 0 ? defaults : allFunctions.slice(0, 3).map((f) => f.name);
  });
  const [customSearch, setCustomSearch] = useState<string>('');
  const [customModule, setCustomModule] = useState<string>('all');
  const [customLane, setCustomLane] = useState<'all' | PbeLane>('all');

  const familyComparisons = useMemo(
    () => buildFamilyDecisionComparisons(allFunctions),
    [allFunctions]
  );

  const filteredCuratedComparisons = useMemo(
    () =>
      compareCategory === 'all'
        ? API_DECISION_COMPARISONS
        : API_DECISION_COMPARISONS.filter((c) => c.category === compareCategory),
    [compareCategory]
  );

  const filteredFamilyComparisons = useMemo(() => {
    const q = familySearch.trim().toLowerCase();
    return familyComparisons.filter((fam) => {
      if (familyModuleFilter !== 'all' && fam.module !== familyModuleFilter) return false;
      if (q) {
        const hay = `${fam.title} ${fam.subtitle} ${fam.relatedApis.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [familyComparisons, familyModuleFilter, familySearch]);

  const activeListComparisons =
    compareMode === 'curated' ? filteredCuratedComparisons : filteredFamilyComparisons;

  const activeListComparison =
    activeListComparisons.find((c) => c.id === selectedCompareId) ??
    activeListComparisons[0] ??
    API_DECISION_COMPARISONS[0];

  const customSelectedFns = useMemo(
    () =>
      customCompareNames
        .map((n) => fnByName.get(n))
        .filter((fn): fn is PbeFunction => Boolean(fn)),
    [customCompareNames, fnByName]
  );

  const customComparison = useMemo(
    () => buildCustomApiComparison(customSelectedFns),
    [customSelectedFns]
  );

  const customPickerMatches = useMemo(
    () =>
      filterStarterCatalogApis(allFunctions, {
        module: customModule,
        lane: customLane,
        search: customSearch,
      }),
    [allFunctions, customModule, customLane, customSearch]
  );

  // Handlers
  const handleSelectPreset = (presetId: StarterPresetId) => {
    setStarterConfig(createStarterConfigForPreset(presetId));
  };

  const handleToggleFeature = (key: (typeof FEATURE_TOGGLES)[number]['key']) => {
    setStarterConfig((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleExtraApi = (fnName: string) => {
    setExtraApiNames((prev) =>
      prev.includes(fnName) ? prev.filter((n) => n !== fnName) : [...prev, fnName]
    );
  };

  const handleDownloadStarter = () => {
    const blob = new Blob([generatedStarter.code], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = generatedStarter.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleMarkCard = (status: 'known' | 'review') => {
    if (!activeCard) return;
    const next = { ...masteryMap, [activeCard.id]: status };
    setMasteryMap(next);
    saveMasteryMap(next);
    setFcFlipped(false);
    if (deck.length > 1) {
      setFcCursor((c) => (c + 1) % deck.length);
    }
  };

  const handleRandomCard = () => {
    if (deck.length <= 1) return;
    const nextIdx = (safeFcCursor + 1 + Math.floor(Math.random() * (deck.length - 1))) % deck.length;
    setFcCursor(nextIdx);
    setFcFlipped(false);
  };

  const handleToggleCustomCompareApi = (fnName: string) => {
    setCustomCompareNames((prev) => {
      if (prev.includes(fnName)) {
        return prev.length > 1 ? prev.filter((n) => n !== fnName) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), fnName];
      }
      return [...prev, fnName];
    });
  };

  const handleAutoPairCustom = (fn: PbeFunction) => {
    const counterparts = findCounterpartApis(fn, allFunctions);
    setCustomCompareNames(counterparts.map((f) => f.name));
  };

  const totalApiCountLabel = allFunctions.length.toLocaleString('it-IT');

  return (
    <div className="space-y-6" data-testid="learning-studio-section">
      {/* Studio Header + Tool Switcher */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
            <Wrench className="h-4 w-4" />
            <span>
              Strumenti Interattivi di Studio · 100% Gratuiti · Copertura Completa {totalApiCountLabel} API
            </span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Generatore Starter .py, Flashcard e Confronta API su tutte le {totalApiCountLabel} funzioni
          </h2>
          <p className="max-w-3xl text-sm text-slate-600 dark:text-slate-400">
            Tutti e tre gli strumenti coprono l’intero catalogo PyBitEngine (NORMAL, NORMAL·BATCH, MAX e MAX·BATCH): componi script Python con qualsiasi API, ripassa ogni funzione con le flashcard o confronta qualsiasi coppia fianco a fianco.
          </p>
        </div>

        {/* 3-Mode Tool Switcher */}
        <div
          className="inline-flex flex-wrap items-center gap-1 self-start rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#080d17] p-1"
          role="tablist"
          aria-label="Strumenti interattivi di studio"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'starter'}
            onClick={() => setActiveTool('starter')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-all cursor-pointer tabular-nums ${
              activeTool === 'starter'
                ? 'pbe-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Generatore Starter ({totalApiCountLabel})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'flashcards'}
            onClick={() => setActiveTool('flashcards')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-all cursor-pointer tabular-nums ${
              activeTool === 'flashcards'
                ? 'pbe-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Flashcard ({totalApiCountLabel})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'compare'}
            onClick={() => setActiveTool('compare')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-all cursor-pointer tabular-nums ${
              activeTool === 'compare'
                ? 'pbe-btn-primary font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <GitCompare className="h-3.5 w-3.5" />
            <span>Confronta API ({totalApiCountLabel})</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          TOOL 1: INTERACTIVE PYTHON STARTER GENERATOR (ALL 1,420 APIs)
         ===================================================================== */}
      {activeTool === 'starter' && (
        <div className="space-y-5" data-testid="starter-generator-panel">
          {/* Preset Picker */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {STARTER_PRESETS.map((preset) => {
              const selected = starterConfig.preset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-sky-500 bg-sky-50/75 dark:bg-[#0e1a2e] ring-1 ring-sky-500/30'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {preset.label}
                    </span>
                    <span className="font-mono text-[10.5px] font-medium text-sky-700 dark:text-sky-300">
                      {preset.levelLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {preset.tagline}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            {/* Left: Configuration Controls + Full 1,420-API Composer */}
            <div className="space-y-5">
              <div className="pbe-card rounded-xl p-5 space-y-5">
                <div className="space-y-3">
                  <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    1. Configurazione Finestra
                  </h3>

                  <div className="space-y-2.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Titolo finestra
                      </span>
                      <input
                        type="text"
                        value={starterConfig.title}
                        onChange={(e) =>
                          setStarterConfig((prev) => ({ ...prev, title: e.target.value }))
                        }
                        maxLength={64}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
                      />
                    </label>

                    <div className="grid grid-cols-3 gap-2">
                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Larghezza
                        </span>
                        <input
                          type="number"
                          min={320}
                          max={3840}
                          step={10}
                          value={starterConfig.width}
                          onChange={(e) =>
                            setStarterConfig((prev) => ({
                              ...prev,
                              width: Number(e.target.value) || 1280,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Altezza
                        </span>
                        <input
                          type="number"
                          min={240}
                          max={2160}
                          step={10}
                          value={starterConfig.height}
                          onChange={(e) =>
                            setStarterConfig((prev) => ({
                              ...prev,
                              height: Number(e.target.value) || 720,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          Modalità
                        </span>
                        <select
                          value={starterConfig.windowFlag}
                          onChange={(e) =>
                            setStarterConfig((prev) => ({
                              ...prev,
                              windowFlag: e.target.value === 'PBE_FULL' ? 'PBE_FULL' : 'PBE_WINDOWED',
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-2 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
                        >
                          <option value="PBE_WINDOWED">Finestra</option>
                          <option value="PBE_FULL">Fullscreen</option>
                        </select>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-slate-200/85 dark:border-slate-800/80 pt-4">
                  <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    2. Attiva / Disattiva Moduli nel Codice
                  </h3>
                  <div className="space-y-2">
                    {FEATURE_TOGGLES.map((item) => {
                      const enabled = starterConfig[item.key];
                      return (
                        <label
                          key={item.key}
                          className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 transition-colors cursor-pointer ${
                            enabled
                              ? 'border-sky-400/70 dark:border-sky-500/45 bg-sky-50/60 dark:bg-sky-500/10'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080d17] hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={() => handleToggleFeature(item.key)}
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">
                              {item.label}
                            </div>
                            <div className="text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                              {item.hint}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Section 3: Full 1,420-API Composer */}
              <div
                className="pbe-card rounded-xl p-5 space-y-3"
                data-testid="starter-catalog-composer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                    3. Aggiungi qualsiasi API dal catalogo ({totalApiCountLabel})
                  </h3>
                  {extraApiNames.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setExtraApiNames([])}
                      className="text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      Rimuovi tutte ({extraApiNames.length})
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <InlineMarkdown
                    text={`Cerca fra tutte le ${totalApiCountLabel} API (NORMAL, BATCH e MAX): ogni funzione aggiunta inserisce import, eventuale \`ctypes\` e snippet verificato nello script.`}
                  />
                </p>

                {extraApiNames.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {extraApiNames.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => handleToggleExtraApi(name)}
                        className="inline-flex items-center gap-1 rounded border border-emerald-400/60 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-rose-50 dark:hover:bg-rose-500/20 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer"
                        title="Clicca per rimuovere dallo starter"
                      >
                        <span>{name}</span>
                        <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="relative sm:col-span-2">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={starterApiSearch}
                      onChange={(e) => setStarterApiSearch(e.target.value)}
                      placeholder="Cerca fra tutte le 1.891 API (es. FParticleEmitterCreate, FTilemapCreate, FWorldRaycast, PackCircle)..."
                      aria-label="Cerca API da aggiungere allo starter"
                      className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
                    />
                  </div>
                  <select
                    value={starterApiModule}
                    onChange={(e) => setStarterApiModule(e.target.value)}
                    aria-label="Filtra API starter per modulo"
                    className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
                  >
                    {STUDIO_MODULES.map((m) => (
                      <option key={m} value={m}>
                        {m === 'all' ? 'Tutti i 13 moduli' : m}
                      </option>
                    ))}
                  </select>
                  <select
                    value={starterApiLane}
                    onChange={(e) => setStarterApiLane(e.target.value as 'all' | PbeLane)}
                    aria-label="Filtra API starter per corsia"
                    className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
                  >
                    {LANE_FILTER_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>
                    Trovate: {starterApiMatches.length.toLocaleString('it-IT')} / {totalApiCountLabel} API
                  </span>
                  <span>Prime {Math.min(starterApiMatches.length, 24)} visibili</span>
                </div>

                <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {starterApiMatches.slice(0, 24).map((fn) => {
                    const included = extraApiNames.includes(fn.name);
                    const laneMeta = LANE_META[fn.lane];
                    return (
                      <div
                        key={fn.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/85 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080d17] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-mono text-xs">
                            <span className="truncate font-semibold text-slate-900 dark:text-white">
                              {fn.name}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className={`text-[10.5px] ${laneMeta.accentText}`}>
                              {laneMeta.shortLabel}
                            </span>
                          </div>
                          <div className="truncate text-[11px] text-slate-600 dark:text-slate-400">
                            {fn.module} · {fn.group}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleExtraApi(fn.name)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            included
                              ? 'border-emerald-400/70 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1422] text-sky-700 dark:text-sky-300 hover:border-sky-400'
                          }`}
                        >
                          {included ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                          <span>{included ? 'Inclusa' : 'Aggiungi'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Live Generated Python Output + API Explorer Links */}
            <div className="space-y-4">
              <div className="pbe-card rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {generatedStarter.fileName} · {generatedStarter.lineCount} righe · {generatedStarter.usedApis.length} API reali
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {generatedStarter.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadStarter}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Scarica {generatedStarter.fileName}</span>
                  </button>
                </div>

                <CodeBlock
                  code={generatedStarter.code}
                  label={`Python · ${generatedStarter.fileName} (100% API verificate)`}
                />

                <div className="space-y-2 border-t border-slate-200/85 dark:border-slate-800/80 pt-3">
                  <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Clicca qualsiasi funzione usata in questo starter per aprirne la scheda completa:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {generatedStarter.usedApis.map((api) => (
                      <button
                        key={api}
                        type="button"
                        onClick={() => onOpenFunctionByName(api)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1422] px-2 py-1 font-mono text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:border-sky-400 hover:bg-sky-50 dark:hover:bg-[#14223a] cursor-pointer"
                      >
                        <span>{api}</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TOOL 2: INTERACTIVE SPACED-RECALL FLASHCARDS (ALL 1,420 APIs + 4 LANES)
         ===================================================================== */}
      {activeTool === 'flashcards' && (
        <div className="space-y-5" data-testid="flashcards-panel">
          {/* Filters & Stats Bar */}
          <div className="pbe-card rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setFcMode('essential');
                    setFcCursor(0);
                    setFcFlipped(false);
                  }}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    fcMode === 'essential'
                      ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-200 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  12 Essenziali (Trappole &amp; Chiave)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFcMode('all-catalog');
                    setFcCursor(0);
                    setFcFlipped(false);
                  }}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                    fcMode === 'all-catalog'
                      ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-200 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Tutte le {totalApiCountLabel} API (NORMAL + MAX + BATCH)
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
                <span className="text-emerald-700 dark:text-emerald-400">
                  Padronanza: <strong>{fcStats.known}/{fcStats.total.toLocaleString('it-IT')}</strong> ({fcStats.pctKnown}%)
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-amber-700 dark:text-amber-300">
                  Da ripassare: <strong>{fcStats.review}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleRandomCard}
                  disabled={deck.length <= 1}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] px-2.5 py-1 text-xs font-sans font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 disabled:opacity-40 cursor-pointer"
                >
                  <Shuffle className="h-3.5 w-3.5 text-sky-500" />
                  <span>Casuale</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_165px_165px_160px]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={fcSearch}
                  onChange={(e) => {
                    setFcSearch(e.target.value);
                    setFcCursor(0);
                    setFcFlipped(false);
                  }}
                  placeholder="Cerca flashcard tra tutte le 1.891 API (es. FParticleEmitterBurst, FTilemapCreate, FDx12ClipRect)..."
                  aria-label="Filtra flashcard"
                  className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
                />
              </div>

              <select
                value={fcModule}
                onChange={(e) => {
                  setFcModule(e.target.value);
                  setFcCursor(0);
                  setFcFlipped(false);
                }}
                aria-label="Filtra flashcard per modulo"
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
              >
                {STUDIO_MODULES.map((m) => (
                  <option key={m} value={m}>
                    {m === 'all' ? 'Tutti i 13 moduli' : m}
                  </option>
                ))}
              </select>

              <select
                value={fcLane}
                onChange={(e) => {
                  setFcLane(e.target.value as 'all' | PbeLane);
                  setFcCursor(0);
                  setFcFlipped(false);
                }}
                aria-label="Filtra flashcard per corsia"
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
              >
                {LANE_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={fcLevel}
                onChange={(e) => {
                  const val = e.target.value;
                  setFcLevel(val === 'all' ? 'all' : (Number(val) as DifficultyLevel));
                  setFcCursor(0);
                  setFcFlipped(false);
                }}
                aria-label="Filtra flashcard per livello"
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
              >
                <option value="all">Tutti i livelli</option>
                <option value="1">Livello 1 · Base</option>
                <option value="2">Livello 2 · Intermedio</option>
                <option value="3">Livello 3 · Avanzato</option>
                <option value="4">Livello 4 · Esperto C</option>
              </select>
            </div>
          </div>

          {/* Active Flashcard */}
          {!activeCard ? (
            <div className="pbe-card rounded-xl p-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Nessuna flashcard corrisponde ai filtri attuali.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFcModule('all');
                  setFcLane('all');
                  setFcLevel('all');
                  setFcSearch('');
                  setFcCursor(0);
                }}
                className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
              >
                Reimposta filtri
              </button>
            </div>
          ) : (
            <article className="pbe-card rounded-xl p-5 sm:p-7 space-y-5">
              {/* Top Meta Line */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/85 dark:border-slate-800/80 pb-3">
                <div className="flex flex-wrap items-center gap-x-2 font-mono text-xs">
                  <span className="font-semibold text-sky-700 dark:text-sky-300">
                    {activeCard.module}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className={LANE_META[activeCard.lane].accentText}>
                    {LANE_META[activeCard.lane].shortLabel}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {activeCard.categoryLabel}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                    Carta {(safeFcCursor + 1).toLocaleString('it-IT')} / {deck.length.toLocaleString('it-IT')}
                  </span>
                  {masteryMap[activeCard.id] && (
                    <>
                      <span className="text-slate-400">·</span>
                      <span
                        className={
                          masteryMap[activeCard.id] === 'known'
                            ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                            : 'font-semibold text-amber-600 dark:text-amber-400'
                        }
                      >
                        {masteryMap[activeCard.id] === 'known' ? 'Già padroneggiata' : 'In ripasso'}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeFcCursor <= 0}
                    onClick={() => {
                      setFcCursor((c) => Math.max(0, c - 1));
                      setFcFlipped(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Prec</span>
                  </button>
                  <button
                    type="button"
                    disabled={safeFcCursor >= deck.length - 1}
                    onClick={() => {
                      setFcCursor((c) => Math.min(deck.length - 1, c + 1));
                      setFcFlipped(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 disabled:opacity-40 cursor-pointer"
                  >
                    <span>Succ</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Front: Question Prompt */}
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-[#080d17] p-5 space-y-3">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                  Domanda di ripasso attivo
                </div>
                <p className="text-base font-semibold leading-relaxed text-slate-900 dark:text-white sm:text-lg">
                  <InlineMarkdown text={activeCard.prompt} />
                </p>

                {!fcFlipped && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setFcFlipped(true)}
                      data-testid="flashcard-reveal-btn"
                      className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
                    >
                      <Eye className="h-4 w-4" />
                      <span>Rivela risposta &amp; esempio</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Back: Revealed Answer */}
              {fcFlipped && (
                <div className="space-y-4" data-testid="flashcard-answer-box">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-300/70 dark:border-emerald-500/35 bg-emerald-50/75 dark:bg-emerald-500/10 px-4 py-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-mono text-xs font-bold text-emerald-900 dark:text-emerald-200 break-all">
                        {activeCard.signature}
                      </div>
                      <div className="font-mono text-[11px] text-emerald-800 dark:text-emerald-300">
                        Ritorno: {activeCard.returnBadge} · Check: {activeCard.returnCheck}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenFunctionByName(activeCard.apiName)}
                      className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline shrink-0 cursor-pointer"
                    >
                      <span>Apri {activeCard.apiName}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    <InlineMarkdown text={activeCard.answerSummary} />
                  </p>

                  <CodeBlock code={activeCard.miniCode} label="Esempio minimo verificato" compact />

                  <div className="rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50/75 dark:bg-[#14110b] px-4 py-2.5 text-xs leading-relaxed text-amber-950 dark:text-amber-100">
                    <strong className="font-semibold text-amber-800 dark:text-amber-300">
                      Attenzione:{' '}
                    </strong>
                    <InlineMarkdown text={activeCard.watchOut} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/85 dark:border-slate-800/80 pt-4">
                    <button
                      type="button"
                      onClick={() => setFcFlipped(false)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Nascondi risposta</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleMarkCard('review')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-500/45 bg-amber-50 dark:bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-500/25 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Ripassa ancora</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkCard('known')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>La so già!</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </article>
          )}
        </div>
      )}

      {/* =====================================================================
          TOOL 3: SIDE-BY-SIDE API DECISION COMPARATOR (ALL 1,420 APIs)
         ===================================================================== */}
      {activeTool === 'compare' && (
        <div className="space-y-5" data-testid="api-comparator-panel">
          {/* 3-Mode Comparator Sub-Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCompareMode('curated');
                  setSelectedCompareId(API_DECISION_COMPARISONS[0].id);
                }}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  compareMode === 'curated'
                    ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-200 font-semibold'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-600 dark:text-slate-400'
                }`}
              >
                Confronti Chiave Curati ({API_DECISION_COMPARISONS.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setCompareMode('families');
                  if (familyComparisons[0]) setSelectedCompareId(familyComparisons[0].id);
                }}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer tabular-nums ${
                  compareMode === 'families'
                    ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-200 font-semibold'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-600 dark:text-slate-400'
                }`}
              >
                Tutte le {familyComparisons.length} Famiglie ({totalApiCountLabel} API)
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('custom')}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer tabular-nums ${
                  compareMode === 'custom'
                    ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-200 font-semibold'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-600 dark:text-slate-400'
                }`}
              >
                Confronto Libero 1-vs-3 (Qualsiasi API)
              </button>
            </div>
          </div>

          {/* MODE A & B: CURATED (9) OR ALL 81 FAMILIES (1,420 APIs) */}
          {compareMode !== 'custom' ? (
            <>
              {compareMode === 'curated' ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {COMPARE_CATEGORIES.map((cat) => {
                    const active = compareCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setCompareCategory(cat.id);
                          const nextList =
                            cat.id === 'all'
                              ? API_DECISION_COMPARISONS
                              : API_DECISION_COMPARISONS.filter((c) => c.category === cat.id);
                          if (nextList[0]) setSelectedCompareId(nextList[0].id);
                        }}
                        className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-200 font-semibold'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_200px]">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={familySearch}
                      onChange={(e) => setFamilySearch(e.target.value)}
                      placeholder="Cerca una famiglia o qualsiasi delle 1.891 API (es. FParticleEmitterCreate, FAudioStreamOpen, FWorldRaycast)..."
                      aria-label="Cerca famiglia API"
                      className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
                    />
                  </div>
                  <select
                    value={familyModuleFilter}
                    onChange={(e) => setFamilyModuleFilter(e.target.value)}
                    aria-label="Filtra famiglie per modulo"
                    className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080d17] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
                  >
                    {STUDIO_MODULES.map((m) => (
                      <option key={m} value={m}>
                        {m === 'all' ? 'Tutti i 13 moduli' : m}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
                {/* Left Decision List */}
                <aside className="max-h-[560px] space-y-1.5 overflow-y-auto pr-1">
                  {activeListComparisons.map((item, idx) => {
                    const selected = item.id === activeListComparison.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedCompareId(item.id)}
                        className={`flex w-full items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50 dark:bg-sky-500/12 text-slate-950 dark:text-white'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <span className="mt-0.5 font-mono text-xs font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="text-xs font-semibold leading-snug">{item.title}</span>
                      </button>
                    );
                  })}
                </aside>

                {/* Right Comparison Matrix */}
                <ComparisonDetailCard
                  comparison={activeListComparison}
                  onOpenFunctionByName={onOpenFunctionByName}
                  onCompareInCustom={(apiName) => {
                    const fn = fnByName.get(apiName);
                    if (fn) {
                      handleAutoPairCustom(fn);
                      setCompareMode('custom');
                    }
                  }}
                />
              </div>
            </>
          ) : (
            /* MODE C: FREE 1-VS-3 CUSTOM COMPARATOR ACROSS ALL 1,420 APIs */
            <div className="space-y-5" data-testid="custom-api-comparator">
              <div className="pbe-card rounded-xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
                      Seleziona fino a 3 API qualsiasi fra tutte le {totalApiCountLabel}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      <InlineMarkdown text="Confronta firme, corsie (`NORMAL` vs `MAX` vs `BATCH`), convenzioni di ritorno ed esempi reali fianco a fianco." />
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {customCompareNames.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => handleToggleCustomCompareApi(name)}
                        className="inline-flex items-center gap-1 rounded border border-sky-400/60 bg-sky-50 dark:bg-sky-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-sky-800 dark:text-sky-200 cursor-pointer"
                      >
                        <span>{name}</span>
                        {customCompareNames.length > 1 && <X className="h-3 w-3" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_180px_170px]">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={customSearch}
                      onChange={(e) => setCustomSearch(e.target.value)}
                      placeholder="Cerca qualsiasi delle 1.891 API da confrontare..."
                      aria-label="Cerca API per confronto libero"
                      className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
                    />
                  </div>
                  <select
                    value={customModule}
                    onChange={(e) => setCustomModule(e.target.value)}
                    aria-label="Filtra confronto libero per modulo"
                    className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
                  >
                    {STUDIO_MODULES.map((m) => (
                      <option key={m} value={m}>
                        {m === 'all' ? 'Tutti i 13 moduli' : m}
                      </option>
                    ))}
                  </select>
                  <select
                    value={customLane}
                    onChange={(e) => setCustomLane(e.target.value as 'all' | PbeLane)}
                    aria-label="Filtra confronto libero per corsia"
                    className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
                  >
                    {LANE_FILTER_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                  {customPickerMatches.slice(0, 24).map((fn) => {
                    const selected = customCompareNames.includes(fn.name);
                    const laneMeta = LANE_META[fn.lane];
                    return (
                      <div
                        key={fn.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                          selected
                            ? 'border-sky-400 bg-sky-50/70 dark:bg-sky-500/15'
                            : 'border-slate-200/85 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080d17]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleCustomCompareApi(fn.name)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="truncate font-mono font-semibold text-slate-900 dark:text-white">
                            {fn.name}
                          </div>
                          <div className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            {fn.module} · <span className={laneMeta.accentText}>{laneMeta.shortLabel}</span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAutoPairCustom(fn)}
                          title="Abbina automaticamente con sorelle NORMAL/MAX/BATCH"
                          className="shrink-0 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-1.5 py-0.5 font-mono text-[10px] font-medium text-sky-700 dark:text-sky-300 hover:border-sky-400 cursor-pointer"
                        >
                          Auto
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <ComparisonDetailCard
                comparison={customComparison}
                onOpenFunctionByName={onOpenFunctionByName}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface ComparisonDetailCardProps {
  comparison: ApiDecisionComparison;
  onOpenFunctionByName: (fnName: string) => void;
  onCompareInCustom?: (apiName: string) => void;
}

function ComparisonDetailCard({
  comparison,
  onOpenFunctionByName,
  onCompareInCustom,
}: ComparisonDetailCardProps) {
  return (
    <article className="pbe-card rounded-xl p-5 sm:p-6 space-y-5">
      <div className="space-y-1.5 border-b border-slate-200/85 dark:border-slate-800/80 pb-4">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{comparison.title}</h3>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          <InlineMarkdown text={comparison.subtitle} />
        </p>
      </div>

      {/* Golden Rule of Thumb */}
      <div className="rounded-lg border border-sky-200 dark:border-sky-500/35 bg-sky-50/75 dark:bg-sky-500/10 p-4 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-bold text-sky-800 dark:text-sky-200">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Regola rapida in 10 secondi</span>
        </div>
        <p className="text-xs sm:text-[13px] leading-relaxed text-slate-800 dark:text-slate-200">
          <InlineMarkdown text={comparison.ruleOfThumb} />
        </p>
      </div>

      {/* Side-by-Side Option Columns */}
      <div
        className={`grid grid-cols-1 gap-4 ${
          comparison.options.length === 1
            ? 'md:grid-cols-1'
            : comparison.options.length === 2
              ? 'md:grid-cols-2'
              : 'md:grid-cols-2 xl:grid-cols-3'
        }`}
      >
        {comparison.options.map((opt) => (
          <div
            key={`${comparison.id}-${opt.api}-${opt.badge}`}
            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080d17] p-4"
          >
            <div className="space-y-2.5">
              <div className="space-y-0.5">
                <div className="font-mono text-sm font-bold text-sky-700 dark:text-sky-300 break-words">
                  {opt.api}
                </div>
                <div className="font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  {opt.badge}
                </div>
              </div>

              <div className="space-y-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                <div>
                  <strong className="text-slate-900 dark:text-white">Ideale per: </strong>
                  <InlineMarkdown text={opt.bestFor} />
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white">Come funziona: </strong>
                  <InlineMarkdown text={opt.howItWorks} />
                </div>
                {opt.speedNote && (
                  <div className="text-[11.5px] text-amber-800 dark:text-amber-300">
                    <InlineMarkdown text={opt.speedNote} />
                  </div>
                )}
              </div>
            </div>

            <CodeBlock code={opt.example} label="Snippet" compact />
          </div>
        ))}
      </div>

      {/* Direct Catalog Links (ALL APIs in this family/comparison) */}
      <div className="space-y-2 border-t border-slate-200/85 dark:border-slate-800/80 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span>
            Tutte le API coperte da questo confronto ({comparison.relatedApis.length} — clicca per aprire la scheda):
          </span>
          {onCompareInCustom && comparison.relatedApis[0] && (
            <button
              type="button"
              onClick={() => onCompareInCustom(comparison.relatedApis[0])}
              className="font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:underline cursor-pointer"
            >
              Apri nel confronto libero 1-vs-3
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {comparison.relatedApis.map((api) => (
            <button
              key={api}
              type="button"
              onClick={() => onOpenFunctionByName(api)}
              className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1422] px-2.5 py-1 font-mono text-xs font-medium text-sky-700 dark:text-sky-300 hover:border-sky-400 cursor-pointer"
            >
              <span>{api}</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}
