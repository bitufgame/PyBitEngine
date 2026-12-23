import { DimensionFilter, LaneFilter } from '../types/catalog';
import { GuideChapterId } from '../data/guidesData';
import { GAME_PROJECTS, GameProjectId } from '../data/gameProjectsData';
import { AppView } from '../components/TopBar';

export interface AppRouteState {
  view: AppView;
  moduleId?: string;
  roadmapModuleId?: string | null;
  lane?: LaneFilter;
  dimension?: DimensionFilter;
  functionId?: string | null;
  guideChapter?: GuideChapterId;
  workflowId?: string;
  gameProjectId?: GameProjectId;
  lessonIndex?: number;
}

const VALID_GUIDE_CHAPTERS = new Set<GuideChapterId>([
  'games',
  'lab',
  'workflows',
  'glossary',
  'effects',
  'proportions',
  'gamedev',
  'limits',
]);

const VALID_GAME_IDS = new Set<string>(GAME_PROJECTS.map((g) => g.id));

const VALID_LANES = new Set<LaneFilter>([
  'all',
  'normal',
  'normal-batch',
  'max',
  'max-batch',
]);

const VALID_DIMENSIONS = new Set<DimensionFilter>(['all', '2d', '2.5d', 'core']);

/**
 * Formats application navigation state into a clean, shareable URL hash
 * (e.g. `#fn/PBE_WINDOW/FWindow`, `#guides/games/game-easy-stars`, `#modules/PBE_DX12?dim=2.5d`).
 */
export function buildAppHash(state: AppRouteState): string {
  if (state.view === 'home') return '#home';
  if (state.view === 'license') return '#license';
  if (state.view === 'perks') return '#palestra';
  if (state.view === 'roadmap') {
    return state.roadmapModuleId
      ? `#percorso/${encodeURIComponent(state.roadmapModuleId)}`
      : '#percorso';
  }
  if (state.view === 'tutorial') {
    const idx = Math.max(0, state.lessonIndex ?? 0);
    return `#tutorial/${idx}`;
  }
  if (state.view === 'guides') {
    const chapter = state.guideChapter ?? 'games';
    if (chapter === 'workflows' && state.workflowId) {
      return `#guides/workflows/${encodeURIComponent(state.workflowId)}`;
    }
    if (chapter === 'games' && state.gameProjectId) {
      return `#guides/games/${encodeURIComponent(state.gameProjectId)}`;
    }
    return `#guides/${chapter}`;
  }
  // modules view
  if (state.functionId) {
    const [mod, fnName] = state.functionId.split('.');
    if (mod && fnName) {
      return `#fn/${encodeURIComponent(mod)}/${encodeURIComponent(fnName)}`;
    }
  }
  const mod = state.moduleId ?? 'PBE_WINDOW';
  const qs = new URLSearchParams();
  if (state.lane && state.lane !== 'all') qs.set('lane', state.lane);
  if (state.dimension && state.dimension !== 'all') qs.set('dim', state.dimension);
  const queryStr = qs.toString();
  return queryStr ? `#modules/${encodeURIComponent(mod)}?${queryStr}` : `#modules/${encodeURIComponent(mod)}`;
}

/**
 * Parses a URL hash back into validated application state.
 * Unknown or malformed hashes safely resolve to `{ view: 'home' }`.
 */
export function parseAppHash(
  rawHash: string,
  validModuleIds: Set<string>,
  validFunctionIds: Set<string>,
  lessonCount: number
): AppRouteState {
  const cleaned = rawHash.replace(/^#\/?/, '').trim();
  if (!cleaned || cleaned === 'home') {
    return { view: 'home' };
  }

  const [pathPart, queryPart = ''] = cleaned.split('?');
  const segments = pathPart.split('/').filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
  const head = segments[0];

  if (head === 'license') {
    return { view: 'license' };
  }

  if (head === 'plus' || head === 'palestra') {
    return { view: 'perks' };
  }

  if (head === 'percorso') {
    const mod = segments[1] && validModuleIds.has(segments[1]) ? segments[1] : null;
    return { view: 'roadmap', roadmapModuleId: mod };
  }

  if (head === 'tutorial') {
    const rawIdx = Number(segments[1] ?? '0');
    const safeIdx = Number.isFinite(rawIdx)
      ? Math.max(0, Math.min(Math.floor(rawIdx), Math.max(0, lessonCount - 1)))
      : 0;
    return { view: 'tutorial', lessonIndex: safeIdx };
  }

  if (head === 'guides') {
    const rawCh = segments[1] === 'first-game' ? 'games' : (segments[1] as GuideChapterId | undefined);
    const guideChapter: GuideChapterId =
      rawCh && VALID_GUIDE_CHAPTERS.has(rawCh) ? rawCh : 'games';
    const workflowId = guideChapter === 'workflows' && segments[2] ? segments[2] : undefined;
    const rawGameId = guideChapter === 'games' && segments[2] ? segments[2] : undefined;
    const gameProjectId =
      rawGameId && VALID_GAME_IDS.has(rawGameId) ? (rawGameId as GameProjectId) : undefined;
    return { view: 'guides', guideChapter, workflowId, gameProjectId };
  }

  if (head === 'fn' && segments[1] && segments[2]) {
    const mod = segments[1];
    const fnName = segments[2];
    const fnId = `${mod}.${fnName}`;
    if (validFunctionIds.has(fnId)) {
      return {
        view: 'modules',
        moduleId: mod,
        lane: 'all',
        dimension: 'all',
        functionId: fnId,
      };
    }
    if (validModuleIds.has(mod)) {
      return { view: 'modules', moduleId: mod, lane: 'all', dimension: 'all', functionId: null };
    }
  }

  if (head === 'modules') {
    const mod = segments[1] && validModuleIds.has(segments[1]) ? segments[1] : 'PBE_WINDOW';
    const params = new URLSearchParams(queryPart);
    const rawLane = params.get('lane') as LaneFilter | null;
    const rawDim = params.get('dim') as DimensionFilter | null;
    return {
      view: 'modules',
      moduleId: mod,
      lane: rawLane && VALID_LANES.has(rawLane) ? rawLane : 'all',
      dimension: rawDim && VALID_DIMENSIONS.has(rawDim) ? rawDim : 'all',
      functionId: null,
    };
  }

  return { view: 'home' };
}
