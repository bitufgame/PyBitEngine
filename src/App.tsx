import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { DimensionFilter, LaneFilter, PbeCatalog, PbeFunction } from './types/catalog';
import { GuideChapterId } from './data/guidesData';
import { GAME_PROJECTS, GameProjectId } from './data/gameProjectsData';
import { TUTORIAL_LESSONS } from './data/tutorialLessons';
import { GlossaryTerm } from './data/glossaryData';
import { GOAL_WORKFLOWS, GoalWorkflow } from './data/workflowsData';
import { buildAppHash, parseAppHash } from './utils/urlHash';
import {
  EMPTY_PROGRESSION,
  ProgressionState,
  areProgressionsEqual,
  getOverallProgressMetrics,
  loadProgression,
  markGameCompleted,
  markLessonCompleted,
  mergeProgression,
  saveProgression,
  setUnlockAll,
  toggleUnlockAll,
} from './utils/progressionUnlock';
import { formatGoogleSignInError } from './utils/authError';
import {
  ThemeMode,
  applyThemeToDocument,
  loadStoredTheme,
  saveStoredTheme,
  toggleThemeMode,
} from './utils/theme';
import {
  AccountPerksState,
  EMPTY_ACCOUNT_PERKS,
  loadLocalAccountPerks,
  mergeAccountPerks,
  recordQuizSession,
  saveLocalAccountPerks,
  toggleApiBookmark,
  updateStudyNote,
} from './utils/accountPerks';
import {
  OFFLINE_LOCAL_UID,
  OFFLINE_LOCAL_USER,
  isFileProtocol,
  safePushHash,
} from './utils/offlineRuntime';
import {
  CloudOfflineError,
  loadCloudProgress,
  saveCloudProgress,
  signInWithGoogle,
  signOutFromGoogle,
  subscribeAuthState,
} from './services/progressCloud';
import { AppView, PyBitEngineMark, TopBar } from './components/TopBar';
import { HomeView } from './components/HomeView';
import { SearchOverlay } from './components/SearchOverlay';
import {
  CloudSyncState,
  CloudUserSummary,
  ProgressModal,
} from './components/ProgressModal';

const RoadmapView = lazy(() =>
  import('./components/RoadmapView').then((m) => ({ default: m.RoadmapView }))
);
const ModuleExplorer = lazy(() =>
  import('./components/ModuleExplorer').then((m) => ({ default: m.ModuleExplorer }))
);
const GuidesView = lazy(() =>
  import('./components/GuidesView').then((m) => ({ default: m.GuidesView }))
);
const TutorialView = lazy(() =>
  import('./components/TutorialView').then((m) => ({ default: m.TutorialView }))
);
const AccountPerksView = lazy(() =>
  import('./components/AccountPerksView').then((m) => ({ default: m.AccountPerksView }))
);
const LicenseView = lazy(() =>
  import('./components/LicenseView').then((m) => ({ default: m.LicenseView }))
);

let cachedCatalog: PbeCatalog | null = null;
let catalogPromise: Promise<PbeCatalog> | null = null;

function loadPbeCatalog(): Promise<PbeCatalog> {
  if (cachedCatalog) return Promise.resolve(cachedCatalog);
  if (!catalogPromise) {
    catalogPromise = import('./data/pbeCatalog.json').then((mod) => {
      cachedCatalog = (mod.default ?? mod) as PbeCatalog;
      return cachedCatalog;
    });
  }
  return catalogPromise;
}

export default function App() {
  const [catalog, setCatalog] = useState<PbeCatalog | null>(() => cachedCatalog);
  const [catalogError, setCatalogError] = useState<boolean>(false);

  const validModuleIds = useMemo(
    () => new Set(catalog?.modules.map((m) => m.id) ?? []),
    [catalog]
  );
  const validFunctionIds = useMemo(
    () => new Set(catalog?.functions.map((f) => f.id) ?? []),
    [catalog]
  );
  const functionByName = useMemo(
    () => new Map<string, PbeFunction>(catalog?.functions.map((f) => [f.name, f]) ?? []),
    [catalog]
  );

  const [progression, setProgression] = useState<ProgressionState>(() => loadProgression());
  const [activeView, setActiveView] = useState<AppView>('home');
  const [selectedModuleId, setSelectedModuleId] = useState<string>('PBE_WINDOW');
  const [roadmapModuleId, setRoadmapModuleId] = useState<string | null>(null);
  const [returnOrigin, setReturnOrigin] = useState<
    | { kind: 'roadmap'; moduleId: string | null }
    | { kind: 'tutorial'; lessonIndex: number }
    | null
  >(null);
  const [activeLane, setActiveLane] = useState<LaneFilter>('all');
  const [activeDimension, setActiveDimension] = useState<DimensionFilter>('all');
  const [selectedFunctionId, setSelectedFunctionId] = useState<string | null>(null);
  const [lessonIndex, setLessonIndex] = useState<number>(0);
  const [guideChapter, setGuideChapter] = useState<GuideChapterId>('games');
  const [selectedGameId, setSelectedGameId] = useState<GameProjectId>(GAME_PROJECTS[0].id);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(
    GOAL_WORKFLOWS.find((w) => w.id === 'minimal-starter')?.id ?? GOAL_WORKFLOWS[0].id
  );
  const [glossaryPrefill, setGlossaryPrefill] = useState<string>('');
  const [selectedOfficialExampleId, setSelectedOfficialExampleId] = useState<string | null>(null);

  const [routeHydrated, setRouteHydrated] = useState<boolean>(false);

  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchInitialQuery, setSearchInitialQuery] = useState<string>('');
  const [progressModalOpen, setProgressModalOpen] = useState<boolean>(false);

  const isOfflineFileMode = isFileProtocol();
  const [theme, setTheme] = useState<ThemeMode>(() => loadStoredTheme());
  const [accountPerks, setAccountPerks] = useState<AccountPerksState>(() =>
    isOfflineFileMode ? loadLocalAccountPerks(OFFLINE_LOCAL_UID) : EMPTY_ACCOUNT_PERKS
  );

  // Firebase Auth & Firestore Cloud Sync state
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [cloudUser, setCloudUser] = useState<CloudUserSummary | null>(null);
  const [syncState, setSyncState] = useState<CloudSyncState>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const applyingFromHashRef = useRef<boolean>(false);
  const progressionRef = useRef<ProgressionState>(progression);
  const accountPerksRef = useRef<AccountPerksState>(accountPerks);
  const cloudInitializedUidRef = useRef<string | null>(null);
  const cloudDocExistsRef = useRef<boolean>(false);
  const lastSyncedProgressionRef = useRef<ProgressionState | null>(null);
  const lastSyncedPerksKeyRef = useRef<string>('');

  progressionRef.current = progression;
  accountPerksRef.current = accountPerks;

  const getSyncablePerksKey = (p: AccountPerksState) =>
    JSON.stringify({
      b: p.bookmarkedApis,
      s: p.quizBestScore,
      c: p.quizSessionsCompleted,
    });

  // Apply & persist Light / Dark theme mode
  useEffect(() => {
    applyThemeToDocument(theme);
    saveStoredTheme(theme);
  }, [theme]);

  // Persist progression in localStorage immediately on every change
  useEffect(() => {
    saveProgression(progression);
  }, [progression]);

  // Persist signed-in (or local offline HTML) user's Account Perks locally per UID
  useEffect(() => {
    const uid = cloudUser?.uid ?? (isOfflineFileMode ? OFFLINE_LOCAL_UID : null);
    if (uid) {
      saveLocalAccountPerks(uid, accountPerks);
    }
  }, [cloudUser, isOfflineFileMode, accountPerks]);

  // Listen to Firebase Auth state and perform initial lossless cloud merge on sign-in
  useEffect(() => {
    if (isOfflineFileMode) {
      setAuthReady(true);
      setCloudUser(null);
      setAccountPerks(loadLocalAccountPerks(OFFLINE_LOCAL_UID));
      setSyncState('idle');
      setSyncError(null);
      return;
    }
    let active = true;
    const unsubscribe = subscribeAuthState((user) => {
      if (!active) return;
      setAuthReady(true);
      if (!user) {
        setCloudUser(null);
        setAccountPerks(EMPTY_ACCOUNT_PERKS);
        setSyncState('idle');
        setSyncError(null);
        setLastSyncedAt(null);
        cloudInitializedUidRef.current = null;
        cloudDocExistsRef.current = false;
        lastSyncedProgressionRef.current = null;
        lastSyncedPerksKeyRef.current = '';
        return;
      }

      const summary: CloudUserSummary = {
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
      };
      setCloudUser(summary);
      const localPerksForUid = loadLocalAccountPerks(user.uid);
      setAccountPerks(localPerksForUid);
      setSyncError(null);

      if (!user.emailVerified) {
        setSyncState('error');
        setSyncError('Verifica prima l’email del tuo account Google per sincronizzare nel cloud.');
        return;
      }

      setSyncState('syncing');
      void (async () => {
        try {
          const remoteRes = await loadCloudProgress(user.uid);
          if (!active) return;
          if (remoteRes.offline) {
            setSyncState('idle');
            setSyncError(
              'Connessione al cloud temporaneamente non disponibile: i progressi restano salvati nel browser e si sincronizzeranno appena torna la rete.'
            );
            return;
          }
          cloudDocExistsRef.current = remoteRes.exists;

          const localNow = progressionRef.current;
          const mergedPerks = mergeAccountPerks(localPerksForUid, remoteRes.perks);
          setAccountPerks(mergedPerks);

          if (remoteRes.exists && remoteRes.state) {
            const merged = mergeProgression(localNow, remoteRes.state);
            lastSyncedProgressionRef.current = merged;
            lastSyncedPerksKeyRef.current = getSyncablePerksKey(mergedPerks);
            cloudInitializedUidRef.current = user.uid;
            if (!areProgressionsEqual(localNow, merged)) {
              setProgression(merged);
            }
            const remotePerksKey = remoteRes.perks
              ? JSON.stringify({
                  b: remoteRes.perks.bookmarkedApis,
                  s: remoteRes.perks.quizBestScore,
                  c: remoteRes.perks.quizSessionsCompleted,
                })
              : '';
            if (
              !areProgressionsEqual(remoteRes.state, merged) ||
              remotePerksKey !== lastSyncedPerksKeyRef.current
            ) {
              await saveCloudProgress(user.uid, merged, true, mergedPerks);
            }
          } else {
            await saveCloudProgress(user.uid, localNow, false, mergedPerks);
            if (!active) return;
            cloudDocExistsRef.current = true;
            lastSyncedProgressionRef.current = localNow;
            lastSyncedPerksKeyRef.current = getSyncablePerksKey(mergedPerks);
            cloudInitializedUidRef.current = user.uid;
          }
          if (!active) return;
          setSyncState('saved');
          setLastSyncedAt(new Date());
        } catch (err) {
          if (!active) return;
          if (err instanceof CloudOfflineError) {
            setSyncState('idle');
            setSyncError(
              'Connessione al cloud temporaneamente non disponibile: i progressi restano salvati nel browser e si sincronizzeranno appena torna la rete.'
            );
            return;
          }
          const msg = err instanceof Error ? err.message : String(err);
          setSyncState('error');
          setSyncError(
            msg.includes('Quota exceeded')
              ? 'Quota giornaliera gratuita del cloud raggiunta (si azzera domani). I tuoi progressi restano comunque salvati localmente.'
              : 'Impossibile sincronizzare con il cloud al momento. I progressi restano salvati nel browser.'
          );
        }
      })();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Debounced cloud write (>= 1s) whenever progression or cloud-syncable perks change
  useEffect(() => {
    if (!authReady || !cloudUser) return;
    if (cloudInitializedUidRef.current !== cloudUser.uid) return;
    const currentPerksKey = getSyncablePerksKey(accountPerks);
    const progressionUnchanged =
      lastSyncedProgressionRef.current !== null &&
      areProgressionsEqual(progression, lastSyncedProgressionRef.current);
    const perksUnchanged = currentPerksKey === lastSyncedPerksKeyRef.current;
    if (progressionUnchanged && perksUnchanged) {
      return;
    }

    const uid = cloudUser.uid;
    const snapshot = progression;
    const perksSnapshot = accountPerks;
    const timer = window.setTimeout(() => {
      setSyncState('syncing');
      setSyncError(null);
      void (async () => {
        try {
          await saveCloudProgress(uid, snapshot, cloudDocExistsRef.current, perksSnapshot);
          cloudDocExistsRef.current = true;
          lastSyncedProgressionRef.current = snapshot;
          lastSyncedPerksKeyRef.current = currentPerksKey;
          setSyncState('saved');
          setLastSyncedAt(new Date());
        } catch (err) {
          if (err instanceof CloudOfflineError) {
            setSyncState('idle');
            setSyncError(
              'Connessione assente: salvataggio locale attivo. I progressi si sincronizzeranno appena torna la rete.'
            );
            return;
          }
          const msg = err instanceof Error ? err.message : String(err);
          setSyncState('error');
          setSyncError(
            msg.includes('Quota exceeded')
              ? 'Quota giornaliera gratuita del cloud raggiunta (si azzera domani). I progressi restano salvati localmente.'
              : 'Sincronizzazione cloud non riuscita. Riprova tra poco; il salvataggio locale è attivo.'
          );
        }
      })();
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [authReady, cloudUser, progression, accountPerks]);

  // Automatically retry cloud sync when browser connectivity returns
  useEffect(() => {
    if (!authReady || !cloudUser) return;
    const handleOnline = () => {
      if (cloudInitializedUidRef.current !== cloudUser.uid || syncState === 'error' || syncState === 'idle') {
        void handleSyncNow();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [authReady, cloudUser, syncState]);

  // Load the 1,420-function API catalog asynchronously so initial paint is instantaneous
  useEffect(() => {
    let active = true;
    loadPbeCatalog()
      .then((loaded) => {
        if (!active) return;
        setCatalog(loaded);
      })
      .catch(() => {
        if (!active) return;
        setCatalogError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Hydrate initial URL hash once the catalog is ready
  useEffect(() => {
    if (!catalog || routeHydrated) return;
    if (typeof window !== 'undefined' && window.location.hash) {
      const parsed = parseAppHash(
        window.location.hash,
        validModuleIds,
        validFunctionIds,
        TUTORIAL_LESSONS.length
      );
      applyingFromHashRef.current = true;
      setActiveView(parsed.view);
      setSelectedModuleId(parsed.moduleId ?? catalog.modules[0]?.id ?? 'PBE_WINDOW');
      setRoadmapModuleId(parsed.roadmapModuleId ?? null);
      if (parsed.lane) setActiveLane(parsed.lane);
      if (parsed.dimension) setActiveDimension(parsed.dimension);
      setSelectedFunctionId(parsed.functionId ?? null);
      if (parsed.guideChapter) setGuideChapter(parsed.guideChapter);
      if (parsed.workflowId) setSelectedWorkflowId(parsed.workflowId);
      if (parsed.gameProjectId) setSelectedGameId(parsed.gameProjectId);
      if (typeof parsed.lessonIndex === 'number') setLessonIndex(parsed.lessonIndex);
    }
    setRouteHydrated(true);
  }, [catalog, routeHydrated, validModuleIds, validFunctionIds]);

  // Sync URL hash whenever navigation state changes (only after initial hash hydration)
  useEffect(() => {
    if (!routeHydrated) return;
    if (applyingFromHashRef.current) {
      applyingFromHashRef.current = false;
      return;
    }
    const targetHash = buildAppHash({
      view: activeView,
      moduleId: selectedModuleId,
      roadmapModuleId,
      lane: activeLane,
      dimension: activeDimension,
      functionId: selectedFunctionId,
      guideChapter,
      workflowId: guideChapter === 'workflows' ? selectedWorkflowId : undefined,
      gameProjectId: guideChapter === 'games' ? selectedGameId : undefined,
      lessonIndex,
    });
    if (window.location.hash !== targetHash) {
      if (window.location.hash === '' && targetHash === '#home') {
        return;
      }
      safePushHash(targetHash);
    }
  }, [
    routeHydrated,
    activeView,
    selectedModuleId,
    roadmapModuleId,
    activeLane,
    activeDimension,
    selectedFunctionId,
    guideChapter,
    selectedWorkflowId,
    selectedGameId,
    lessonIndex,
  ]);

  // Listen to browser Back/Forward & direct hash edits
  useEffect(() => {
    if (!catalog) return;
    const onHashChange = () => {
      const parsed = parseAppHash(
        window.location.hash,
        validModuleIds,
        validFunctionIds,
        TUTORIAL_LESSONS.length
      );
      applyingFromHashRef.current = true;
      setActiveView(parsed.view);
      if (parsed.moduleId) setSelectedModuleId(parsed.moduleId);
      if (parsed.view === 'roadmap') {
        setRoadmapModuleId(parsed.roadmapModuleId ?? null);
      }
      if (parsed.lane) setActiveLane(parsed.lane);
      if (parsed.dimension) setActiveDimension(parsed.dimension);
      setSelectedFunctionId(parsed.functionId ?? null);
      if (parsed.guideChapter) setGuideChapter(parsed.guideChapter);
      if (parsed.workflowId) setSelectedWorkflowId(parsed.workflowId);
      if (parsed.gameProjectId) setSelectedGameId(parsed.gameProjectId);
      if (typeof parsed.lessonIndex === 'number') setLessonIndex(parsed.lessonIndex);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [catalog, validModuleIds, validFunctionIds]);

  // Global Ctrl+K / Cmd+K / '/' shortcut to open SearchOverlay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchInitialQuery('');
        setSearchOpen(true);
      } else if (e.key === '/' && !isInputFocused && !searchOpen) {
        e.preventDefault();
        setSearchInitialQuery('');
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  const scrollTop = () => {
    window.scrollTo(0, 0);
  };

  const handleCompleteLesson = (index: number) => {
    setProgression((prev) => markLessonCompleted(prev, index));
  };

  const handleCompleteGame = (gameId: GameProjectId) => {
    setProgression((prev) => markGameCompleted(prev, gameId));
  };

  const handleToggleUnlockAll = () => {
    setProgression((prev) => toggleUnlockAll(prev));
  };

  const handleEnableUnlockAll = () => {
    setProgression((prev) => setUnlockAll(prev, true));
  };

  const handleImportProgression = (imported: ProgressionState) => {
    setProgression((prev) => mergeProgression(prev, imported));
  };

  const handleResetProgression = () => {
    setProgression(EMPTY_PROGRESSION);
    setLessonIndex(0);
    setSelectedGameId(GAME_PROJECTS[0].id);
  };

  const handleSignInGoogle = async () => {
    setSyncError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const hostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
      const friendly = formatGoogleSignInError(err, hostname);
      if (friendly) {
        console.warn('Google Sign-In failed:', err);
        setSyncError(friendly);
      }
    }
  };

  const handleSignOutGoogle = async () => {
    try {
      await signOutFromGoogle();
    } catch {
      setSyncError('Errore durante la disconnessione.');
    }
  };

  const handleToggleTheme = () => {
    setTheme((prev) => toggleThemeMode(prev));
  };

  const handleToggleBookmark = (apiName: string) => {
    if (!cloudUser && !isOfflineFileMode) return;
    setAccountPerks((prev) => toggleApiBookmark(prev, apiName));
  };

  const handleUpdateNote = (noteKey: string, text: string) => {
    if (!cloudUser && !isOfflineFileMode) return;
    setAccountPerks((prev) => updateStudyNote(prev, noteKey, text));
  };

  const handleRecordQuizSession = (correctCount: number, totalCount: number) => {
    if (!cloudUser && !isOfflineFileMode) return;
    setAccountPerks((prev) => recordQuizSession(prev, correctCount, totalCount));
  };

  const handleSyncNow = async () => {
    if (!cloudUser) return;
    setSyncState('syncing');
    setSyncError(null);
    try {
      const remoteRes = await loadCloudProgress(cloudUser.uid);
      if (remoteRes.offline) {
        setSyncState('idle');
        setSyncError(
          'Connessione al cloud temporaneamente non disponibile: i progressi restano al sicuro nel browser.'
        );
        return;
      }
      cloudDocExistsRef.current = remoteRes.exists;
      const merged =
        remoteRes.exists && remoteRes.state
          ? mergeProgression(progressionRef.current, remoteRes.state)
          : progressionRef.current;
      const mergedPerks = mergeAccountPerks(accountPerksRef.current, remoteRes.perks);
      await saveCloudProgress(cloudUser.uid, merged, cloudDocExistsRef.current, mergedPerks);
      cloudDocExistsRef.current = true;
      lastSyncedProgressionRef.current = merged;
      lastSyncedPerksKeyRef.current = getSyncablePerksKey(mergedPerks);
      cloudInitializedUidRef.current = cloudUser.uid;
      if (!areProgressionsEqual(progressionRef.current, merged)) {
        setProgression(merged);
      }
      setAccountPerks(mergedPerks);
      setSyncState('saved');
      setLastSyncedAt(new Date());
    } catch (err) {
      if (err instanceof CloudOfflineError) {
        setSyncState('idle');
        setSyncError(
          'Connessione al cloud temporaneamente non disponibile: i progressi restano al sicuro nel browser.'
        );
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      setSyncState('error');
      setSyncError(
        msg.includes('Quota exceeded')
          ? 'Quota giornaliera gratuita del cloud raggiunta (si azzera domani).'
          : 'Errore di sincronizzazione cloud. I dati locali sono comunque al sicuro.'
      );
    }
  };

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    if (view !== 'modules') {
      setSelectedFunctionId(null);
      setReturnOrigin(null);
    }
    if (view !== 'perks') {
      setSelectedOfficialExampleId(null);
    }
    scrollTop();
  };

  const handleOpenOfficialExample = (exampleId: string) => {
    setSelectedOfficialExampleId(exampleId);
    setSelectedFunctionId(null);
    setReturnOrigin(null);
    setActiveView('perks');
    scrollTop();
  };

  const handleOpenRoadmap = (moduleId: string | null = null) => {
    setRoadmapModuleId(moduleId);
    setSelectedFunctionId(null);
    setReturnOrigin(null);
    setActiveView('roadmap');
    scrollTop();
  };

  const handleExploreModules = (
    moduleId?: string,
    lane: LaneFilter = 'all',
    dimension: DimensionFilter = 'all'
  ) => {
    if (moduleId) {
      setSelectedModuleId(moduleId);
    }
    setActiveLane(lane);
    setActiveDimension(dimension);
    setSelectedFunctionId(null);
    setReturnOrigin(null);
    setActiveView('modules');
    scrollTop();
  };

  const handleSelectFunction = (
    fn: PbeFunction | null,
    origin:
      | { kind: 'roadmap'; moduleId: string | null }
      | { kind: 'tutorial'; lessonIndex: number }
      | null = null
  ) => {
    if (fn) {
      setSelectedModuleId(fn.module);
      setSelectedFunctionId(fn.id);
      setReturnOrigin(origin);
      setActiveView('modules');
      scrollTop();
    } else {
      setSelectedFunctionId(null);
      setReturnOrigin(null);
    }
  };

  const handleStartTutorial = (index = 0) => {
    setLessonIndex(index);
    setSelectedFunctionId(null);
    setReturnOrigin(null);
    setActiveView('tutorial');
    scrollTop();
  };

  const handleOpenGuides = (chapter: GuideChapterId = 'games', glossaryTermQuery = '') => {
    setGlossaryPrefill(glossaryTermQuery);
    setGuideChapter(chapter);
    setActiveView('guides');
    scrollTop();
  };

  const handleOpenGame = (gameId: GameProjectId) => {
    setSelectedGameId(gameId);
    setGuideChapter('games');
    setActiveView('guides');
    scrollTop();
  };

  const handleOpenWorkflow = (workflowId: string) => {
    setSelectedWorkflowId(workflowId);
    setGuideChapter('workflows');
    setActiveView('guides');
    scrollTop();
  };

  const handleOpenFunctionByName = (fnName: string, fromTutorialLesson?: number) => {
    const target = functionByName.get(fnName);
    if (target) {
      handleSelectFunction(
        target,
        typeof fromTutorialLesson === 'number'
          ? { kind: 'tutorial', lessonIndex: fromTutorialLesson }
          : null
      );
    } else {
      handleSearchGoal(fnName);
    }
  };

  const handleSelectWorkflow = (workflow: GoalWorkflow) => {
    handleOpenWorkflow(workflow.id);
  };

  const handleSelectGlossaryTerm = (term: GlossaryTerm) => {
    handleOpenGuides('glossary', term.term);
  };

  const handleSearchGoal = (query: string) => {
    setSearchInitialQuery(query);
    setSearchOpen(true);
  };

  const progressMetrics = getOverallProgressMetrics(progression);

  const isCloudSignedIn = Boolean(cloudUser) || isOfflineFileMode;
  const effectivePalestraUser = cloudUser ?? (isOfflineFileMode ? OFFLINE_LOCAL_USER : null);

  return (
    <div className="pbe-page-canvas min-h-screen flex flex-col text-slate-900 dark:text-[#e6edf6]">
      <TopBar
        activeView={activeView}
        unlockAll={progression.unlockAll}
        progressPercent={progressMetrics.percent}
        isCloudSignedIn={isCloudSignedIn}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onNavigate={handleNavigate}
        onToggleUnlockAll={handleToggleUnlockAll}
        onOpenProgress={() => setProgressModalOpen(true)}
        onOpenSearch={() => {
          setSearchInitialQuery('');
          setSearchOpen(true);
        }}
      />

      <div className="flex-1">
        {!catalog ? (
          <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6">
            {catalogError ? (
              <div className="pbe-card rounded-xl p-6 space-y-3">
                <h1 className="text-base font-bold text-slate-900 dark:text-white">
                  Impossibile caricare il catalogo API
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Controlla la connessione e ricarica la pagina per riprovare.
                </p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
                >
                  Ricarica pagina
                </button>
              </div>
            ) : (
              <div className="pbe-card rounded-xl p-6 space-y-4 animate-pulse">
                <div className="h-4 w-52 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-8 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
              </div>
            )}
          </div>
        ) : (
        <Suspense
          fallback={
            <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6">
              <div className="pbe-card rounded-xl p-6 space-y-3 animate-pulse">
                <div className="h-4 w-44 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-7 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
              </div>
            </div>
          }
        >
        {activeView === 'home' && (
          <HomeView
            stats={catalog.stats}
            modules={catalog.modules}
            allFunctions={catalog.functions}
            progression={progression}
            isCloudSignedIn={isCloudSignedIn}
            onOpenRoadmap={handleOpenRoadmap}
            onExploreModules={handleExploreModules}
            onStartTutorial={handleStartTutorial}
            onOpenGuides={(ch) => handleOpenGuides(ch)}
            onOpenGame={handleOpenGame}
            onOpenPerks={() => handleNavigate('perks')}
            onToggleUnlockAll={handleToggleUnlockAll}
          />
        )}

        {activeView === 'roadmap' && (
          <RoadmapView
            modules={catalog.modules}
            allFunctions={catalog.functions}
            progression={progression}
            selectedModuleId={roadmapModuleId}
            onSelectRoadmapModule={(modId) => {
              setRoadmapModuleId(modId);
              scrollTop();
            }}
            onOpenFunction={(fn) =>
              handleSelectFunction(fn, { kind: 'roadmap', moduleId: roadmapModuleId })
            }
            onOpenWorkflow={handleOpenWorkflow}
            onOpenModuleCatalog={(modId) => handleExploreModules(modId, 'all', 'all')}
            onStartTutorial={handleStartTutorial}
            onOpenGame={handleOpenGame}
            onUnlockAll={handleEnableUnlockAll}
          />
        )}

        {activeView === 'modules' && (
          <ModuleExplorer
            modules={catalog.modules}
            allFunctions={catalog.functions}
            progression={progression}
            isCloudSignedIn={isCloudSignedIn}
            bookmarkedApis={accountPerks.bookmarkedApis}
            studyNotes={accountPerks.studyNotes}
            selectedModuleId={selectedModuleId}
            activeLane={activeLane}
            activeDimension={activeDimension}
            selectedFunctionId={selectedFunctionId}
            onSelectModule={(modId) => {
              setSelectedModuleId(modId);
              setActiveLane('all');
              setActiveDimension('all');
            }}
            onSelectLane={setActiveLane}
            onSelectDimension={setActiveDimension}
            onSelectFunction={(fn) => handleSelectFunction(fn, null)}
            onToggleBookmark={handleToggleBookmark}
            onSaveApiNote={(apiName, text) => handleUpdateNote(`api:${apiName}`, text)}
            onOpenProgress={() => setProgressModalOpen(true)}
            onOpenFunctionByName={(fnName) => handleOpenFunctionByName(fnName)}
            onOpenWorkflow={handleOpenWorkflow}
            onOpenGlossary={() => handleOpenGuides('glossary')}
            onStartTutorial={handleStartTutorial}
            onOpenGame={handleOpenGame}
            onUnlockAll={handleEnableUnlockAll}
            onBackToRoadmap={
              returnOrigin
                ? () => {
                    if (returnOrigin.kind === 'tutorial') {
                      handleStartTutorial(returnOrigin.lessonIndex);
                    } else {
                      handleOpenRoadmap(returnOrigin.moduleId);
                    }
                  }
                : undefined
            }
            roadmapReturnLabel={
              returnOrigin?.kind === 'tutorial'
                ? `Torna alla Lezione ${returnOrigin.lessonIndex}`
                : returnOrigin?.kind === 'roadmap' && returnOrigin.moduleId
                  ? `Torna al Percorso (${returnOrigin.moduleId})`
                  : 'Torna al Percorso'
            }
          />
        )}

        {activeView === 'guides' && (
          <GuidesView
            activeChapter={guideChapter}
            progression={progression}
            isCloudSignedIn={isCloudSignedIn}
            selectedGameId={selectedGameId}
            initialGlossaryQuery={glossaryPrefill}
            selectedWorkflowId={selectedWorkflowId}
            onSelectChapter={(ch) => {
              setGlossaryPrefill('');
              setGuideChapter(ch);
              scrollTop();
            }}
            onSelectGame={(gameId) => {
              setSelectedGameId(gameId);
              scrollTop();
            }}
            onCompleteGame={handleCompleteGame}
            onSelectWorkflow={(wfId) => setSelectedWorkflowId(wfId)}
            onOpenModule={(modId, dim = 'all') => handleExploreModules(modId, 'all', dim)}
            onOpenFunctionByName={(fnName) => handleOpenFunctionByName(fnName)}
            onStartTutorial={handleStartTutorial}
            onSearchApi={handleSearchGoal}
            onOpenProgress={() => setProgressModalOpen(true)}
            onUnlockAll={handleEnableUnlockAll}
          />
        )}

        {activeView === 'tutorial' && (
          <TutorialView
            activeIndex={lessonIndex}
            progression={progression}
            isCloudSignedIn={isCloudSignedIn}
            lessonNote={accountPerks.studyNotes[`lesson:${lessonIndex}`] ?? ''}
            onSelectLesson={(idx) => {
              setLessonIndex(idx);
              scrollTop();
            }}
            onCompleteLesson={handleCompleteLesson}
            onSaveLessonNote={(idx, text) => handleUpdateNote(`lesson:${idx}`, text)}
            onOpenFunctionByName={(fnName, fromIdx) =>
              handleOpenFunctionByName(fnName, fromIdx)
            }
            onOpenRoadmap={() => handleOpenRoadmap(null)}
            onOpenGlossary={() => handleOpenGuides('glossary')}
            onOpenGamesHub={() => handleOpenGuides('games')}
            onOpenGame={handleOpenGame}
            onOpenOfficialExample={handleOpenOfficialExample}
            onOpenProgress={() => setProgressModalOpen(true)}
            onUnlockAll={handleEnableUnlockAll}
          />
        )}

        {activeView === 'perks' && (
          <AccountPerksView
            isCloudSignedIn={isCloudSignedIn}
            cloudUser={effectivePalestraUser}
            progression={progression}
            perks={accountPerks}
            allFunctions={catalog.functions}
            initialExampleId={selectedOfficialExampleId}
            onOpenProgress={() => setProgressModalOpen(true)}
            onRecordQuizSession={handleRecordQuizSession}
            onToggleBookmark={handleToggleBookmark}
            onUpdateNote={handleUpdateNote}
            onOpenFunctionByName={(fnName) => handleOpenFunctionByName(fnName)}
            onGoToLesson={handleStartTutorial}
          />
        )}

        {activeView === 'license' && <LicenseView />}
        </Suspense>
        )}
      </div>

      <footer className="mt-8 border-t border-slate-200/85 dark:border-slate-800/80 bg-white/85 dark:bg-[#060a12]/90 backdrop-blur-md py-7">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-4 text-xs text-slate-600 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <span className="inline-flex items-center gap-2">
              <PyBitEngineMark className="h-5 w-5" />
              <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                PyBitEngine
              </span>
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-400">
              {catalog ? catalog.stats.totalModules : 13} moduli ·{' '}
              {(catalog ? catalog.stats.totalFunctions : 1891).toLocaleString('it-IT')} funzioni ·{' '}
              {TUTORIAL_LESSONS.length} lezioni · {GAME_PROJECTS.length} giochi progressivi
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-medium">
            <button
              type="button"
              onClick={() => handleNavigate('tutorial')}
              className="hover:text-sky-700 dark:hover:text-sky-300 transition-colors cursor-pointer"
            >
              Tutorial
            </button>
            <button
              type="button"
              onClick={() => handleOpenGuides('games')}
              className="hover:text-sky-700 dark:hover:text-sky-300 transition-colors cursor-pointer"
            >
              3 Giochi Progressivi
            </button>
            <button
              type="button"
              onClick={() => handleOpenRoadmap(null)}
              className="hover:text-sky-700 dark:hover:text-sky-300 transition-colors cursor-pointer"
            >
              Percorso Passo-Passo
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('modules')}
              className="hover:text-sky-700 dark:hover:text-sky-300 transition-colors cursor-pointer"
            >
              Moduli &amp; API
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('license')}
              className="hover:text-sky-700 dark:hover:text-sky-300 transition-colors cursor-pointer"
            >
              Licenza MPL-2.0
            </button>
          </div>
        </div>
      </footer>

      {catalog && (
        <SearchOverlay
          open={searchOpen}
          initialQuery={searchInitialQuery}
          modules={catalog.modules}
          functions={catalog.functions}
          progression={progression}
          onClose={() => setSearchOpen(false)}
          onSelectFunction={(fn) => handleSelectFunction(fn)}
          onSelectWorkflow={handleSelectWorkflow}
          onSelectGlossaryTerm={handleSelectGlossaryTerm}
        />
      )}

      <ProgressModal
        open={progressModalOpen}
        progression={progression}
        cloudUser={cloudUser}
        authReady={authReady}
        syncState={syncState}
        syncError={syncError}
        lastSyncedAt={lastSyncedAt}
        onClose={() => setProgressModalOpen(false)}
        onToggleUnlockAll={handleToggleUnlockAll}
        onSignInGoogle={handleSignInGoogle}
        onSignOutGoogle={handleSignOutGoogle}
        onSyncNow={handleSyncNow}
        onImportProgression={handleImportProgression}
        onResetProgression={handleResetProgression}
      />
    </div>
  );
}
