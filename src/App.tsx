import { useEffect, useRef, useState } from 'react';
import catalogRaw from './data/pbeCatalog.json';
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
  loadCloudProgress,
  saveCloudProgress,
  signInWithGoogle,
  signOutFromGoogle,
  subscribeAuthState,
} from './services/progressCloud';
import { AppView, TopBar } from './components/TopBar';
import { HomeView } from './components/HomeView';
import { RoadmapView } from './components/RoadmapView';
import { ModuleExplorer } from './components/ModuleExplorer';
import { GuidesView } from './components/GuidesView';
import { TutorialView } from './components/TutorialView';
import { AccountPerksView } from './components/AccountPerksView';
import { LicenseView } from './components/LicenseView';
import { SearchOverlay } from './components/SearchOverlay';
import {
  CloudSyncState,
  CloudUserSummary,
  ProgressModal,
} from './components/ProgressModal';

const CATALOG = catalogRaw as PbeCatalog;
const VALID_MODULE_IDS = new Set(CATALOG.modules.map((m) => m.id));
const VALID_FUNCTION_IDS = new Set(CATALOG.functions.map((f) => f.id));
const FUNCTION_BY_NAME = new Map<string, PbeFunction>(
  CATALOG.functions.map((f) => [f.name, f])
);

function readInitialRoute() {
  if (typeof window === 'undefined') {
    return { view: 'home' as AppView };
  }
  return parseAppHash(
    window.location.hash,
    VALID_MODULE_IDS,
    VALID_FUNCTION_IDS,
    TUTORIAL_LESSONS.length
  );
}

export default function App() {
  const initial = readInitialRoute();

  const [progression, setProgression] = useState<ProgressionState>(() => loadProgression());
  const [activeView, setActiveView] = useState<AppView>(initial.view);
  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    initial.moduleId ?? CATALOG.modules[0]?.id ?? 'PBE_WINDOW'
  );
  const [roadmapModuleId, setRoadmapModuleId] = useState<string | null>(
    initial.roadmapModuleId ?? null
  );
  const [returnOrigin, setReturnOrigin] = useState<
    | { kind: 'roadmap'; moduleId: string | null }
    | { kind: 'tutorial'; lessonIndex: number }
    | null
  >(null);
  const [activeLane, setActiveLane] = useState<LaneFilter>(initial.lane ?? 'all');
  const [activeDimension, setActiveDimension] = useState<DimensionFilter>(
    initial.dimension ?? 'all'
  );
  const [selectedFunctionId, setSelectedFunctionId] = useState<string | null>(
    initial.functionId ?? null
  );
  const [lessonIndex, setLessonIndex] = useState<number>(initial.lessonIndex ?? 0);
  const [guideChapter, setGuideChapter] = useState<GuideChapterId>(
    initial.guideChapter ?? 'games'
  );
  const [selectedGameId, setSelectedGameId] = useState<GameProjectId>(
    initial.gameProjectId ?? GAME_PROJECTS[0].id
  );
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(
    initial.workflowId ??
      GOAL_WORKFLOWS.find((w) => w.id === 'minimal-starter')?.id ??
      GOAL_WORKFLOWS[0].id
  );
  const [glossaryPrefill, setGlossaryPrefill] = useState<string>('');

  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchInitialQuery, setSearchInitialQuery] = useState<string>('');
  const [progressModalOpen, setProgressModalOpen] = useState<boolean>(false);

  const [theme, setTheme] = useState<ThemeMode>(() => loadStoredTheme());
  const [accountPerks, setAccountPerks] = useState<AccountPerksState>(EMPTY_ACCOUNT_PERKS);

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

  // Persist signed-in user's Account Perks locally per UID
  useEffect(() => {
    if (cloudUser?.uid) {
      saveLocalAccountPerks(cloudUser.uid, accountPerks);
    }
  }, [cloudUser, accountPerks]);

  // Listen to Firebase Auth state and perform initial lossless cloud merge on sign-in
  useEffect(() => {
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

  // Sync URL hash whenever navigation state changes
  useEffect(() => {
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
      window.history.pushState(null, '', targetHash);
    }
  }, [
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
    const onHashChange = () => {
      const parsed = parseAppHash(
        window.location.hash,
        VALID_MODULE_IDS,
        VALID_FUNCTION_IDS,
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
  }, []);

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
    if (!cloudUser) return;
    setAccountPerks((prev) => toggleApiBookmark(prev, apiName));
  };

  const handleUpdateNote = (noteKey: string, text: string) => {
    if (!cloudUser) return;
    setAccountPerks((prev) => updateStudyNote(prev, noteKey, text));
  };

  const handleRecordQuizSession = (correctCount: number, totalCount: number) => {
    if (!cloudUser) return;
    setAccountPerks((prev) => recordQuizSession(prev, correctCount, totalCount));
  };

  const handleSyncNow = async () => {
    if (!cloudUser) return;
    setSyncState('syncing');
    setSyncError(null);
    try {
      const remoteRes = await loadCloudProgress(cloudUser.uid);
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
    const target = FUNCTION_BY_NAME.get(fnName);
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

  const isCloudSignedIn = Boolean(cloudUser);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#070b12] text-slate-900 dark:text-[#e6edf6]">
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
        {activeView === 'home' && (
          <HomeView
            stats={CATALOG.stats}
            modules={CATALOG.modules}
            allFunctions={CATALOG.functions}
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
            modules={CATALOG.modules}
            allFunctions={CATALOG.functions}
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
            modules={CATALOG.modules}
            allFunctions={CATALOG.functions}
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
            onOpenProgress={() => setProgressModalOpen(true)}
            onUnlockAll={handleEnableUnlockAll}
          />
        )}

        {activeView === 'perks' && (
          <AccountPerksView
            isCloudSignedIn={isCloudSignedIn}
            cloudUser={cloudUser}
            progression={progression}
            perks={accountPerks}
            allFunctions={CATALOG.functions}
            onOpenProgress={() => setProgressModalOpen(true)}
            onRecordQuizSession={handleRecordQuizSession}
            onToggleBookmark={handleToggleBookmark}
            onUpdateNote={handleUpdateNote}
            onOpenFunctionByName={(fnName) => handleOpenFunctionByName(fnName)}
            onGoToLesson={handleStartTutorial}
          />
        )}

        {activeView === 'license' && <LicenseView />}
      </div>

      <footer className="border-t border-slate-200/90 dark:border-slate-800/80 bg-white dark:bg-[#090d14] py-6">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-3 px-4 text-xs text-slate-600 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">PyBitEngine</span>
            <span className="text-slate-400 dark:text-slate-600">·</span>
            <span className="tabular-nums">
              {CATALOG.stats.totalModules} moduli · {CATALOG.stats.totalFunctions.toLocaleString('it-IT')} funzioni ·{' '}
              {TUTORIAL_LESSONS.length} lezioni · {GAME_PROJECTS.length} giochi progressivi
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => handleNavigate('tutorial')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              Tutorial
            </button>
            <button
              type="button"
              onClick={() => handleOpenGuides('games')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              3 Giochi Progressivi
            </button>
            <button
              type="button"
              onClick={() => handleOpenRoadmap(null)}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              Percorso Passo-Passo
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('modules')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              Moduli &amp; API
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('license')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              Licenza MPL-2.0
            </button>
          </div>
        </div>
      </footer>

      <SearchOverlay
        open={searchOpen}
        initialQuery={searchInitialQuery}
        modules={CATALOG.modules}
        functions={CATALOG.functions}
        progression={progression}
        onClose={() => setSearchOpen(false)}
        onSelectFunction={(fn) => handleSelectFunction(fn)}
        onSelectWorkflow={handleSelectWorkflow}
        onSelectGlossaryTerm={handleSelectGlossaryTerm}
      />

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
