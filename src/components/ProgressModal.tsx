import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { FIREBASE_AUTH_DOMAIN } from '../firebase';
import { isFileProtocol } from '../utils/offlineRuntime';
import {
  ProgressionState,
  exportProgressionJson,
  getOverallProgressMetrics,
  importProgressionJson,
} from '../utils/progressionUnlock';

export type CloudSyncState = 'idle' | 'syncing' | 'saved' | 'error';

export interface CloudUserSummary {
  uid: string;
  displayName: string | null;
  email: string | null;
}

interface ProgressModalProps {
  open: boolean;
  progression: ProgressionState;
  cloudUser: CloudUserSummary | null;
  authReady: boolean;
  syncState: CloudSyncState;
  syncError: string | null;
  lastSyncedAt: Date | null;
  onClose: () => void;
  onToggleUnlockAll: () => void;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onImportProgression: (imported: ProgressionState) => void;
  onResetProgression: () => void;
}

export function ProgressModal({
  open,
  progression,
  cloudUser,
  authReady,
  syncState,
  syncError,
  lastSyncedAt,
  onClose,
  onToggleUnlockAll,
  onSignInGoogle,
  onSignOutGoogle,
  onSyncNow,
  onImportProgression,
  onResetProgression,
}: ProgressModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [localFeedback, setLocalFeedback] = useState<{
    kind: 'ok' | 'err';
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      setLocalFeedback(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const metrics = getOverallProgressMetrics(progression);

  const handleExport = () => {
    try {
      const json = exportProgressionJson(progression);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pybitengine-progressi.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setLocalFeedback({
        kind: 'ok',
        message: 'Backup scaricato come pybitengine-progressi.json.',
      });
    } catch {
      setLocalFeedback({
        kind: 'err',
        message: 'Impossibile esportare il file di backup in questo browser.',
      });
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = importProgressionJson(text);
      if (!parsed.ok) {
        setLocalFeedback({ kind: 'err', message: parsed.error });
        return;
      }
      onImportProgression(parsed.state);
      setLocalFeedback({
        kind: 'ok',
        message: `Backup importato: ${parsed.state.completedLessons.length} lezioni e ${parsed.state.completedGames.length} giochi uniti ai tuoi progressi.`,
      });
    } catch {
      setLocalFeedback({
        kind: 'err',
        message: 'Errore nella lettura del file selezionato.',
      });
    }
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setLocalFeedback(null);
    try {
      await onSignInGoogle();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setLocalFeedback(null);
    try {
      await onSignOutGoogle();
    } finally {
      setAuthBusy(false);
    }
  };

  const formattedSyncTime = lastSyncedAt
    ? lastSyncedAt.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 dark:bg-slate-950/80 px-4 py-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="progress-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111d] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/90 px-5 py-4 sm:px-6">
          <div>
            <h2
              id="progress-modal-title"
              className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white"
            >
              Progressi &amp; Sblocco Contenuti
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Salvataggio automatico nel browser + sincronizzazione cloud gratuita
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi pannello progressi"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800/80 px-5 sm:px-6">
          {/* 1. Progress Summary */}
          <section className="py-5 space-y-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="space-y-0.5">
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">Avanzamento reale</div>
                <div className="text-base font-semibold text-slate-900 dark:text-white">{metrics.rankLabel}</div>
              </div>
              <div className="font-mono text-xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
                {metrics.percent}%
              </div>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-sky-400 transition-all duration-300"
                style={{ width: `${metrics.percent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
              <span>
                Lezioni completate:{' '}
                <strong className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {metrics.completedLessonsCount}/{metrics.totalLessons}
                </strong>
              </span>
              <span>
                Giochi completati:{' '}
                <strong className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {metrics.completedGamesCount}/{metrics.totalGames}
                </strong>
              </span>
            </div>
          </section>

          {/* 2. Unlock All / Modalità Libera */}
          <section className="py-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  {progression.unlockAll ? (
                    <Unlock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Lock className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                  )}
                  <span>Sblocca tutto (Modalità Libera)</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Accedi subito a tutte le {metrics.totalLessons} lezioni, ai {metrics.totalGames}{' '}
                  giochi, alle guide e a tutte le 1.891 API. I tuoi progressi reali restano salvati
                  se la disattivi.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={progression.unlockAll}
                aria-label="Attiva o disattiva Sblocca tutto (Modalità Libera)"
                onClick={onToggleUnlockAll}
                className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  progression.unlockAll
                    ? 'border-emerald-400/60 bg-emerald-500/80'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-200/80 dark:bg-slate-800'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    progression.unlockAll ? 'translate-x-5.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* 3. Cloud Sync with Google / Firestore */}
          <section className="py-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                {cloudUser ? (
                  <Cloud className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <CloudOff className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                )}
                <span>Account Google Cloud</span>
              </div>
              {cloudUser && (
                <span
                  className={`font-mono text-[11px] font-medium ${
                    syncState === 'error'
                      ? 'text-amber-700 dark:text-amber-300'
                      : syncState === 'syncing'
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {syncState === 'syncing'
                    ? 'Sincronizzazione...'
                    : syncState === 'error'
                      ? 'Errore sync'
                      : formattedSyncTime
                        ? `Salvato (${formattedSyncTime})`
                        : 'Sincronizzato'}
                </span>
              )}
            </div>

            {isFileProtocol() ? (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-900 dark:text-emerald-200 space-y-1">
                <div className="font-semibold">Modalità file HTML locale offline attiva</div>
                <p>
                  Il sito è aperto direttamente dal file HTML senza server Node.js né connessione Internet: tutti i
                  progressi, i preferiti, le note e l’intera Palestra sono già sbloccati e salvati localmente nel browser.
                  Usa il Backup JSON qui sotto per esportare o spostare i dati su un altro PC.
                </p>
              </div>
            ) : !authReady ? (
              <p className="text-xs text-slate-600 dark:text-slate-400">Verifica connessione account in corso...</p>
            ) : cloudUser ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                      {cloudUser.displayName || 'Account Google connesso'}
                    </div>
                    {cloudUser.email && (
                      <div className="truncate text-slate-600 dark:text-slate-400">{cloudUser.email}</div>
                    )}
                  </div>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                </div>

                {syncError && (
                  <p className="break-words rounded-md border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                    {syncError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={syncState === 'syncing' || authBusy}
                    onClick={() => void onSyncNow()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 transition-colors hover:border-sky-500/50 hover:text-slate-950 dark:hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 text-sky-400 ${syncState === 'syncing' ? 'animate-spin' : ''}`}
                    />
                    <span>Sincronizza ora</span>
                  </button>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleSignOut()}
                    className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Esci</span>
                  </button>
                </div>

                <details className="rounded-lg border border-slate-200 dark:border-slate-800/90 bg-slate-50 dark:bg-slate-900/50 px-3 py-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                  <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300 select-none">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>Privacy e sicurezza dei dati salvati</span>
                  </summary>
                  <p className="mt-2">
                    L&apos;accesso usa Google Firebase (
                    <code className="break-all font-mono text-[10px] text-slate-800 dark:text-slate-200">
                      {FIREBASE_AUTH_DOMAIN}
                    </code>
                    ): non vediamo mai la tua password né accediamo a Gmail, Drive o contatti. Nel
                    database salviamo solo il tuo ID tecnico anonimo, lezioni/giochi completati e lo
                    stato della Modalità Libera, accessibili esclusivamente dal tuo account.
                  </p>
                </details>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Puoi studiare tutta la libreria e provare i quiz base anche senza accedere (con salvataggio nel browser).
                  Se accedi con Google ci aiuti a sapere quanti sviluppatori consultano PyBitEngine e,
                  come ringraziamento 100% gratuito, sblocchi tutta la{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    Palestra PyBitEngine: oltre 1.970 quiz su tutte le 1.891 funzioni API, 20 esempi
                    ufficiali spiegati funzione per funzione e riga per riga (con correzioni e
                    ottimizzazioni), il Glossario tecnico completo, 3 giochi bonus pronti, 6 trucchi
                    grafici, 5 guide semplificate con diagrammi, API Preferite e Appunti cloud
                  </strong>
                  .
                </p>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 space-y-2 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>Sicurezza e trasparenza dell&apos;accesso Google</span>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300">
                    Nella finestra di Google non vedrai scritto &ldquo;PyBitEngine&rdquo; ma il
                    dominio tecnico{' '}
                    <code className="break-all rounded bg-slate-200/80 dark:bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 dark:text-sky-300">
                      {FIREBASE_AUTH_DOMAIN}
                    </code>
                    : è normale, è l&apos;indirizzo ufficiale di <strong>Google Firebase</strong>{' '}
                    usato da questa documentazione per l&apos;autenticazione sicura.
                  </p>
                  <ul className="space-y-1 pl-4 text-slate-600 dark:text-slate-400 list-disc">
                    <li>
                      <strong className="text-slate-800 dark:text-slate-200">Nessun accesso ai tuoi dati Google</strong>
                      : l&apos;accesso avviene sui server Google; il sito non vede la password e non
                      accede a email, file Drive o contatti.
                    </li>
                    <li>
                      <strong className="text-slate-800 dark:text-slate-200">Solo progressi salvati</strong>: nel cloud
                      memorizziamo unicamente il tuo ID anonimo, le lezioni/giochi completati e lo
                      stato della Modalità Libera.
                    </li>
                    <li>
                      <strong className="text-slate-800 dark:text-slate-200">Privato e facoltativo</strong>: solo il tuo
                      account può leggere o modificare i tuoi dati; puoi usare tutta la guida anche
                      senza login (con salvataggio locale o backup JSON).
                    </li>
                  </ul>
                </div>

                {syncError && (
                  <p className="break-words rounded-md border border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                    {syncError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleSignIn()}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>{authBusy ? 'Accesso in corso...' : 'Accedi con Google'}</span>
                </button>
              </div>
            )}
          </section>

          {/* 4. Local Backup Export/Import & Safe Reset */}
          <section className="py-5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700/90 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors hover:border-slate-400 dark:hover:border-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                <span>Esporta JSON</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700/90 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors hover:border-slate-400 dark:hover:border-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Importa JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
                aria-label="Importa file JSON dei progressi"
              />

              <div className="ml-auto">
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    disabled={
                      metrics.completedLessonsCount === 0 &&
                      metrics.completedGamesCount === 0 &&
                      !progression.unlockAll
                    }
                    className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 transition-colors hover:text-amber-300 disabled:opacity-40 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Azzera progressi</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        onResetProgression();
                        setConfirmReset(false);
                        setLocalFeedback({
                          kind: 'ok',
                          message: 'Progressi azzerati e modalità guidata ripristinata.',
                        });
                      }}
                      className="rounded-md bg-amber-500/20 px-2.5 py-1 font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                    >
                      Conferma azzeramento
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                    >
                      Annulla
                    </button>
                  </div>
                )}
              </div>
            </div>

            {localFeedback && (
              <p
                className={`rounded-md border px-3 py-2 text-xs ${
                  localFeedback.kind === 'ok'
                    ? 'border-emerald-300 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                    : 'border-amber-300 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 text-amber-900 dark:text-amber-200'
                }`}
              >
                {localFeedback.message}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
