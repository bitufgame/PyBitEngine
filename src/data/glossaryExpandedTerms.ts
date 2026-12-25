import type { GlossaryTerm } from './glossaryData';

/**
 * Extended zero-assumptions glossary entries (61 additional terms -> 160 total)
 * covering Python basics, Windows/Input internals, Graphics/Media formats,
 * Math/Physics/Audio foundations, and C/Memory/Performance concepts.
 */
export const GLOSSARY_EXPANDED_TERMS: GlossaryTerm[] = [
  // =========================================================================
  // A. BASI PYTHON & CONCETTI ZERO (18 termini)
  // =========================================================================
  {
    id: 'api-library',
    term: 'API & Libreria (Cos’è PyBitEngine)',
    aliases: ['API', 'libreria', 'library', 'SDK', 'funzioni della libreria'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'Una **libreria** è una cassetta degli attrezzi pronta all’uso: invece di scrivere da zero migliaia di righe per aprire una finestra o parlare con la scheda video, importi strumenti già costruiti. **API** (*Application Programming Interface*) è semplicemente l’elenco ufficiale di tutti i comandi (`FWindow`, `FRect`, `FDx12Init`…) che puoi chiamare dalla libreria.',
    technicalNote:
      'PyBitEngine espone 1.891 funzioni e 596 costanti divise in 13 moduli Python che incapsulano le DLL C/C++ native su Windows 10/11 + DirectX 12.',
    inPyBitEngine:
      'Ogni volta che scrivi `from PyBitEngine import FWindow, FDx12Init, FRect` stai importando comandi dall’API della libreria.',
    patterns: [/\bAPI\b/, /\blibreria\b/i, /\bSDK\b/],
  },
  {
    id: 'function-call-return',
    term: 'Funzione, Chiamata `()` & Valore di Ritorno (`return`)',
    aliases: ['funzione', 'chiamata', 'call', 'return', 'valore di ritorno', 'parentesi'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'Una **funzione** è una ricetta con un nome. Mettere le parentesi `()` dopo il nome significa **eseguirla subito**; scriverla senza parentesi significa solo **indicarla** (es. per darla a un bottone che la eseguirà quando ci clicchi). Il **valore di ritorno** è il risultato che la funzione ti consegna indietro (es. l’handle `win`, `True`/`False`, oppure `0` = tutto ok).',
    technicalNote:
      'Passare `on_click()` invece di `on_click` a `FNewRectMouseEvent` è l’errore #1 dei principianti: Python esegue subito `on_click()` e passa `None` come callback.',
    inPyBitEngine:
      'Salva sempre il risultato di creazione (`win = FWindow(...)`, `dx = FDx12Init(win)`), e passa sempre i callback SENZA parentesi: `FNewRectMouseEnterEvent(btn, on_enter)`.',
    patterns: [/\bvalore di ritorno\b/i, /\breturn\b/i, /\bchiamat[ae]\b/i],
  },
  {
    id: 'param-arg-default-kwarg',
    term: 'Parametri, Argomenti, Default & Keyword-Only (`*, ...`)',
    aliases: ['parametro', 'argomento', 'default', 'kwarg', 'posizionale', 'keyword-only', 'opzionale'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'I **parametri** sono gli «ingredienti» che una funzione chiede tra parentesi; gli **argomenti** sono i valori concreti che le passi tu. I parametri con `=` hanno un **valore di default** (sono opzionali: se li salti, la funzione usa il valore pronto). Se vedi un asterisco `*` nella firma, i parametri dopo `*` sono **keyword-only**: devi scriverli per nome (`cap=...`).',
    technicalNote:
      'Solo le funzioni NORMAL (`F*`) supportano default e argomenti nominali (`x=10`). Le funzioni MAX (`Rect`, `Dx12*`) sono puntatori C `ctypes` e accettano SOLO argomenti posizionali obbligatori.',
    inPyBitEngine:
      'In `FLine(1, pts, 3.0, color, cap=PBE_LINE_CAP_ROUND)` il parametro `cap` è keyword-only dopo `*`; in `FRect(1, x, y, w, h, r, g, b)` `a` e `z` sono opzionali con default.',
    patterns: [/\bkeyword[- ]only\b/i, /\bkwarg/i, /\bposizional[ei]\b/i, /\bdefault\b/i],
  },
  {
    id: 'variable-const-scope',
    term: 'Variabile, Costante (`PBE_*`) & Scope (`global` / `nonlocal`)',
    aliases: ['variabile', 'costante', 'scope', 'global', 'nonlocal', 'stato'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'Una **variabile** è una scatola con un’etichetta dove metti un dato che cambia nel gioco (es. `score = 0`, `player_x = 120.0`). Una **costante** è scritta tutta in MAIUSCOLO (`PBE_OK`, `KEY_SPACE`, `PBE_CURSOR_HAND`) e rappresenta un valore fisso che non va cambiato. Lo **scope** decide quali variabili sono visibili dentro una funzione.',
    technicalNote:
      'In Python, se vuoi modificare un intero o booleano esterno dentro una callback (`def on_click(): score += 1`), devi dichiarare `nonlocal score` / `global score` oppure tenere lo stato dentro un dizionario/classe (`state["score"] += 1`).',
    inPyBitEngine:
      'Tutte le 596 costanti della libreria (`PBE_*`, `KEY_*`, `MOUSE_*`, `EVENT_*`) sono importabili direttamente da `PyBitEngine`.',
    patterns: [/\bcostante\b/i, /\bscope\b/i, /\bnonlocal\b/i, /\bvariabil[ei]\b/i],
  },
  {
    id: 'types-int-float-str-bool',
    term: 'Tipi Base Python: `int`, `float`, `str`, `bool`',
    aliases: ['int', 'float', 'str', 'bool', 'intero', 'decimale', 'stringa', 'booleano', 'tipo'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'In Python ogni dato ha un «tipo»: `int` è un numero intero senza virgola (`10`, `-5`, ID di un rettangolo); `float` è un numero con la virgola (`1.5`, `0.25`, colori e velocità); `str` è un testo tra virgolette (`"Punti: 10"`); `bool` vale solo `True` (vero) o `False` (falso).',
    technicalNote:
      'In Python `bool` è tecnicamente una sottoclasse di `int` (`True == 1`), ma PyBitEngine controlla esplicitamente `isinstance(v, bool)` in molte API (es. `FLineHitTest`, `FWindowSetCursor`, `FEventWidgetHitTest`) per impedire bug silenziosi.',
    inPyBitEngine:
      'Usa sempre `int` per ID ed eventi, `float` in `0.0..1.0` per colori RGBA e coordinate fluide, `str` per titoli/testi/percorsi e `bool` per interruttori `True`/`False`.',
    patterns: [/\bfloat\b/, /\bbool(?:ean[oi]?)?\b/i, /\bstringa\b/i, /\bstr\b/],
  },
  {
    id: 'none-null-falsy',
    term: '`None`, `NULL` & Trappola Falsy (`0` vs `None`)',
    aliases: ['None', 'NULL', 'falsy', 'truthy', 'is None', 'if not'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      '`None` in Python (e `NULL` in C) significa «nessun valore / vuoto». Attenzione a una trappola celebre di Python: sia `None` sia il numero `0` sono considerati **falsy** dentro un `if not x:`! Quindi se una funzione restituisce `0` per dire «tutto bene» o «freccia standard», scrivere `if not x:` sbaglia!',
    technicalNote:
      '`PBE_OK == 0`, `ERROR_SUCCESS == 0` e `PBE_CURSOR_ARROW == 0` sono tutti valori validi uguali a zero. Controllare `if not rc:` li scambia per errori!',
    inPyBitEngine:
      'Scrivi sempre `if cur is None:` per `FWindowGetCursor(win)`, `if rc != PBE_OK:` per `FRect(...)` e `if err != 0:` per `FWindowSetCursor(...)`.',
    patterns: [/\bfalsy\b/i, /\bNULL\b/, /\bis None\b/, /\bNone\b/],
  },
  {
    id: 'tuple-list-dict',
    term: 'Tupla `(...)`, Lista `[...]` & Dizionario `{...}`',
    aliases: ['tupla', 'tuple', 'lista', 'list', 'dizionario', 'dict', 'sequenza', 'collezione'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'Sono i tre contenitori fondamentali di Python: la **tupla** `(x, y)` o `(r, g, b, a)` è un pacchetto fisso e compatto (non si modifica dopo la creazione); la **lista** `[10, 11, 12]` è un elenco ordinato a cui puoi aggiungere o togliere elementi; il **dizionario** `{"used": 50, "bytes": 4096}` associa ogni etichetta (chiave) al suo valore.',
    technicalNote:
      'Le API Batch (`FRectBatch`, `FLineHitTestBatch`) accettano liste o tuple di numeri; le query diagnostiche (`F*MemoryStats()`) restituiscono un `dict` con le statistiche di memoria.',
    inPyBitEngine:
      '`FLine` accetta punti come lista di tuple `[(0, 0), (120, 80)]` e colore `(1.0, 0.5, 0.2, 1.0)`; `FEventMousePos()` restituisce la tupla `(mx, my)`.',
    patterns: [/\btupl[ae]\b/i, /\bdict\b/, /\bdizionario\b/i, /\bSequence\b/],
  },
  {
    id: 'lambda-closure',
    term: 'Funzione `lambda` & Closure (Trappola nei Cicli `for`)',
    aliases: ['lambda', 'closure', 'funzione anonima', 'late binding'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'Una **`lambda`** è una mini-funzione scritta su una sola riga senza usare `def`, comodissima per reagire a un tasto: `lambda: FWindowClose(win)`. Quando crei più `lambda` dentro un ciclo `for`, però, Python ricorda la *variabile* e non il valore del momento (closure): per bloccare il valore usa `lambda i=i: ...`!',
    technicalNote:
      'Questo comportamento si chiama *late binding*: senza `idx_=idx` come argomento di default della lambda, tutti i pulsanti creati in un ciclo `for` punterebbero all’ultimo elemento del ciclo.',
    inPyBitEngine:
      'Per 8 tasti direzionali in un ciclo scrivi `FNewKeyEvent(EVENT_PRESS, key, win, lambda dx_=px, dy_=py: pan(dx_, dy_))`.',
    patterns: [/\blambda\b/i, /\bclosure\b/i],
  },
  {
    id: 'loop-while-for',
    term: 'Ciclo `for`, `while` & `range()`',
    aliases: ['loop', 'ciclo', 'for', 'while', 'range', 'iterazione'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'Un **ciclo** fa ripetere al computer un blocco di istruzioni automaticamente. Il ciclo `for i in range(10):` ripete un numero preciso di volte (es. crea 10 stelle con ID `0..9`). Il ciclo `while condizione:` continua finché la condizione resta vera — ed è proprio così che funziona il ciclo principale di un videogioco!',
    technicalNote:
      'In un game loop manuale `while FDx12Alive():`, ogni giro corrisponde a un frame; se dimentichi `FDx12PollEvents(dx)` dentro il `while`, Windows blocca la finestra.',
    inPyBitEngine:
      'Usa `range(1, 101)` per generare ID contigui e `FDx12Loop(dx)` (o `while FDx12Alive():`) per tenere vivo il gioco.',
    patterns: [/\brange\(/, /\bwhile\b/, /\bciclo for\b/i, /\biterazion[ei]\b/i],
  },
  {
    id: 'import-module-package',
    term: 'Import, Modulo & Package (`from PyBitEngine import ...`)',
    aliases: ['import', 'modulo', 'package', 'submodule', 'PBE_RECT', 'PBE_DX12'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'Un **modulo** è un file Python che raggruppa funzioni dello stesso argomento (es. `PBE_RECT` per i rettangoli, `PBE_AUDIO` per i suoni). Un **package** è una cartella che riunisce più moduli (`PyBitEngine`). Con `from PyBitEngine import ...` porti nel tuo script solo gli strumenti che ti servono.',
    technicalNote:
      '`PyBitEngine/__init__.py` riesporta tutti i 13 moduli in un unico namespace flat, così puoi importare tutto direttamente da `PyBitEngine` senza ricordare in quale sottomodulo si trova ogni simbolo.',
    inPyBitEngine:
      'Importa esplicitamente ciò che usi (`from PyBitEngine import FWindow, FDx12Init, FRect`) per avere codice pulito e autocompletamento preciso nell’editor.',
    patterns: [/\bimport\b/, /\bpackage\b/i, /\bnamespace\b/i],
  },
  {
    id: 'class-object-method',
    term: 'Classe (`class`), Oggetto (`self`) & Metodo',
    aliases: ['classe', 'class', 'oggetto', 'self', 'metodo', 'istanza', 'OOP'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'Una **classe** è uno stampino (es. il progetto «Giocatore» o «Nemico»); un **oggetto** (o istanza) è la copia concreta creata da quello stampino con i suoi dati (`self.x`, `self.hp`). Un **metodo** è una funzione dentro la classe che sa leggere e aggiornare quei dati usando `self`.',
    technicalNote:
      'Raggruppare handle (`self.win`, `self.dx`) e stato di gioco in una classe `Game` elimina le variabili globali e rende pulitissime sia le callback (`self.on_click`) sia il `close()` finale.',
    inPyBitEngine:
      'Gli esempi ufficiali avanzati (come `snake_game.py` e `presentazione_pybitengine.py`) usano una classe per gestire eventi, stato e cleanup in modo ordinato.',
    patterns: [/\bclasse\b/i, /\bmetodo\b/i, /\bistanza\b/i, /\bOOP\b/],
  },
  {
    id: 'path-relative-absolute',
    term: 'Percorso File (Path Relativo vs Assoluto) & `pathlib.Path`',
    aliases: ['path', 'percorso', 'pathlib', 'cartella', 'directory', 'file non trovato'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'Un **percorso (path)** è l’indirizzo di un file sul tuo disco (un’immagine `.png`, un suono `.wav`, un cursore `.cur`). Un percorso **relativo** (`"assets/hero.png"`) parte dalla cartella da cui lanci il terminale; un percorso **assoluto** (`C:\\Gioco\\assets\\hero.png`) funziona sempre da qualunque cartella tu esegua lo script.',
    technicalNote:
      'Costruire i percorsi con `Path(__file__).resolve().parent / "assets" / "hero.png"` risolve sempre rispetto alla posizione dello script `.py`, evitando errori `ERROR_FILE_NOT_FOUND` o `PBE_ERR_IO`.',
    inPyBitEngine:
      'I wrapper NORMAL come `FSprite`, `FSpriteLoad`, `FAudioLoadWav`, `FAudioLoadMp3`, `FMediaGifLoad` e `FWindowSetCursorFile` accettano direttamente stringhe `str`, `bytes` oppure oggetti `pathlib.Path`.',
    patterns: [/\bpathlib\b/i, /\bPathLike\b/i, /\bpercorso\b/i, /\brelativ[oa]\b/i],
  },
  {
    id: 'wrapper-abstraction',
    term: 'Wrapper (Involucro Sicuro Python attorno al C)',
    aliases: ['wrapper', 'involucro', 'astrazione', 'copertura sicura'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'Un **wrapper** è una «copertura protettiva» scritta in Python che avvolge una funzione C velocissima ma severa. Il wrapper controlla che i dati non siano sbagliati, riempie i valori opzionali di default, converte i tipi Python in dati C e poi chiama il motore nativo al posto tuo.',
    technicalNote:
      'In PyBitEngine tutte le funzioni che iniziano con `F` (`FRect`, `FSprite`, `FWindowSetCursor`) sono wrapper NORMAL sicuri attorno ai simboli C nudi della corsia MAX (`Rect`, `Sprite`, `WindowSetCursor`).',
    inPyBitEngine:
      'Per il 95% del tuo gioco usa sempre i wrapper NORMAL con la `F` davanti: sono sicuri, leggibili e ti evitano crash di memoria.',
    patterns: [/\bwrapper\b/i, /\binvolucro\b/i],
  },
  {
    id: 'debug-bug-traceback',
    term: 'Bug, Debug, Eccezione & Traceback',
    aliases: ['bug', 'debug', 'debugging', 'eccezione', 'traceback', 'errore', 'crash'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'Un **bug** è un difetto del codice che fa comportare il gioco in modo imprevisto. Il **debug** è il lavoro da detective per trovare la riga sbagliata. Quando Python si ferma con un errore stampa un **Traceback**: leggilo sempre **dall’ultima riga verso l’alto** — lì trovi il tipo di errore (`TypeError`, `NameError`) e il numero di riga esatto!',
    technicalNote:
      'Le API C di PyBitEngine di norma NON sollevano eccezioni Python: restituiscono invece un codice numerico (`PBE_ERR_* < 0`, `0` su DX12, `> 0` Win32) oppure `None` / `False`.',
    inPyBitEngine:
      'Usa la Palestra «Trova il Bug!» e il Dottore degli Errori per riconoscere subito i 28 bug più comuni tra Python, C e DirectX 12.',
    patterns: [/\btraceback\b/i, /\beccezion[ei]\b/i, /\bdebug(?:ging)?\b/i, /\bValueError\b/, /\bTypeError\b/],
  },
  {
    id: 'syntax-signature-typehint',
    term: 'Firma (Signature) & Type Hints (`x: float -> int`)',
    aliases: ['firma', 'signature', 'type hint', 'annotazione di tipo', '->'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      'La **firma** è la riga riassuntiva in cima a ogni scheda API (es. `FRect(id: int, x: float, ...) -> int`). I **type hints** (`: int`, `: float`) indicano che tipo di dato inserire in ogni parametro, mentre la freccia `-> int` ti dice che tipo di risultato la funzione ti restituirà.',
    technicalNote:
      'Il simbolo `|` nei type hints (es. `int | None` o `int | str`) significa «oppure»: ad esempio `FWindowGetCursor(window) -> int | None` restituisce un intero `PBE_CURSOR_*` oppure `None` se la finestra non è valida.',
    inPyBitEngine:
      'Leggi sempre la firma prima di scrivere una chiamata: capisci al volo ordine dei parametri, quali hanno default (`= ...`) e cosa controllare nel valore di ritorno.',
    patterns: [/\bfirma\b/i, /\bsignature\b/i, /\btype hint/i],
  },
  {
    id: 'truthy-falsy-operator',
    term: 'Operatori Logici (`and`, `or`, `not`) & Confronti (`==`, `!=`, `is`)',
    aliases: ['operatori logici', 'and', 'or', 'not', 'confronto', '==', '!=', 'is'],
    category: 'basics',
    access: 'base',
    simpleMeaning:
      '`==` controlla se due valori sono uguali (`score == 10`), `!=` se sono diversi (`rc != 0`), `and` chiede che siano vere entrambe le condizioni, `or` che ne sia vera almeno una, `not` inverte vero/falso. L’operatore `is` si usa invece **sempre** con `None` (`if cur is None:`).',
    technicalNote:
      'Non confondere `=` (assegnazione: mette un valore in una variabile) con `==` (confronto: chiede se due valori sono uguali).',
    inPyBitEngine:
      'Controlla i codici C con `if rc != PBE_OK:` o `if ok == 1:` e i valori opzionali con `if pos is not None:`.',
    patterns: [/\boperator[ei] logic/i, /\bis not None\b/],
  },
  {
    id: 'cli-headless-flag',
    term: 'CLI, Argomenti da Terminale (`argparse`) & Modalità Headless',
    aliases: ['CLI', 'terminale', 'riga di comando', 'argparse', 'headless', '--screenshot'],
    category: 'basics',
    access: 'account',
    simpleMeaning:
      '**CLI** (*Command-Line Interface*) è il terminale testuale da cui lanci Python (es. `python snake_game.py --screenshot`). **Headless** significa far eseguire uno script senza interazione umana — ad esempio per renderizzare un fotogramma fuori schermo, salvare uno screenshot PNG e chiudere subito in automatico.',
    technicalNote:
      'Il modulo standard `argparse` legge opzioni come `--screenshot` o `--once`. Negli esempi ufficiali PyBitEngine la finestra viene posizionata fuori schermo (`x=-2000, y=-2000`), esegue 3 `FDx12Draw` di assestamento e cattura con `FDx12Screenshot`.',
    inPyBitEngine:
      'Perfetto per test automatici visivi e catture ad alta risoluzione degli esempi ufficiali senza dover premere tasti a mano.',
    patterns: [/\bCLI\b/, /\bheadless\b/i, /\bargparse\b/i],
  },
  {
    id: 'utf8-utf16-encoding',
    term: 'Codifica Testo: ASCII, UTF-8 & UTF-16 (`wchar_t`)',
    aliases: ['UTF-8', 'UTF-16', 'ASCII', 'Unicode', 'wchar_t', 'c_wchar_p', 'codifica'],
    category: 'basics',
    access: 'account',
    simpleMeaning:
      'Il computer salva le lettere come numeri usando una «tabella di traduzione» chiamata **codifica**. **ASCII** copre solo l’alfabeto inglese base; **UTF-8** e **UTF-16** supportano invece accenti italiani (`è`, `à`, `ò`), simboli e alfabeti di tutto il mondo.',
    technicalNote:
      'Le API native Windows (`CreateWindowExW`, `LoadCursorFromFileW`) lavorano in UTF-16 (`const wchar_t *` = `ctypes.c_wchar_p`), mentre altri moduli C usano UTF-8 (`const char *`). I wrapper NORMAL (`F*`) fanno la conversione in automatico!',
    inPyBitEngine:
      'Con `FWindow`, `FText` e `FWindowSetCursorFile` puoi scrivere tranquillamente accenti italiani e simboli Unicode; evita solo il carattere nullo `\\0` nei percorsi.',
    patterns: [/\bUTF-8\b/i, /\bUTF-16\b/i, /\bwchar_t\b/, /\bc_wchar_p\b/, /\bUnicode\b/i],
  },

  // =========================================================================
  // B. FINESTRE, INPUT & SISTEMA (12 termini)
  // =========================================================================
  {
    id: 'os-windows-api',
    term: 'OS (Sistema Operativo) & Win32 API',
    aliases: ['OS', 'sistema operativo', 'Windows', 'Win32', 'User32'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'L’**OS** (Sistema Operativo, qui Windows 10/11) è il «direttore d’orchestra» del PC: controlla schermo, tastiera, mouse, audio e memoria, decidendo chi può usarli. Le **Win32 API** sono i comandi diretti di Windows che PyBitEngine chiama in C per creare finestre vere e velocissime senza intermediari pesanti.',
    technicalNote:
      'Usare Win32 diretto (`pbe_window.dll`) evita framework intermedi pesanti (come Tk/SDL/Electron), riducendo latenza input e consumo RAM a pochi megabyte.',
    inPyBitEngine:
      'Funzioni come `FWindow`, `FWindowClose`, `FWindowSetCursor` e `FWindowSetTransparentRects` dialogano direttamente con Win32 e restituiscono codici Win32 (`0 = ERROR_SUCCESS`).',
    patterns: [/\bOS\b/, /\bSistema Operativo\b/i, /\bWin32\b/i],
  },
  {
    id: 'ui-ux-hud-menu',
    term: 'UI (Interfaccia Utente), Menu & Widget',
    aliases: ['UI', 'UX', 'interfaccia', 'widget', 'pulsante', 'menu', 'barra vita'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      '**UI** (*User Interface*) è tutto ciò con cui il giocatore interagisce sullo schermo oltre al mondo di gioco: pulsanti «Gioca / Riprova», barre della vita, contatori punteggio e finestre di pausa. Un **widget** è un singolo elemento cliccabile o interattivo (un rettangolo, un testo, uno sprite o una linea).',
    technicalNote:
      'In PyBitEngine i widget UI si fissano sullo schermo con `*Space(..., PBE_SPACE_HUD)` e si rendono cliccabili con le scorciatoie tipizzate `FNewRectMouse*Event`, `FNewSpriteMouse*Event`, `FNewTextMouse*Event`.',
    inPyBitEngine:
      'Metti la UI a `Z` alto (es. `1000`) in `PBE_SPACE_HUD` con materiale `PBE_MAT_UNLIT`, così non si muove con la telecamera e non viene oscurata dalle ombre 2.5D!',
    patterns: [/\bUI\b/, /\bwidget\b/i, /\binterfaccia\b/i],
  },
  {
    id: 'keyboard-vk-wasd',
    term: 'Virtual Key (`KEY_*`), WASD & Tasti Funzione',
    aliases: ['WASD', 'Virtual Key', 'KEY_SPACE', 'KEY_ESCAPE', 'tasto', 'tastiera', 'ESC', 'F11'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'Windows assegna a ogni tasto fisico della tastiera un numero standard chiamato **Virtual Key** (es. `KEY_A = 0x41`, `KEY_SPACE`, `KEY_ESCAPE`). **WASD** è lo schema universale con la mano sinistra (W=su, A=sinistra, S=giù, D=destra) usato nei giochi PC insieme alle frecce direzionali.',
    technicalNote:
      '`PBE_EVENT` esporta tutte le costanti `KEY_*` (lettere maiuscole/minuscole, frecce, `F1..F24`, `KEY_SHIFT`, `KEY_CTRL`, tastierino numerico) mappate direttamente sui codici Win32 `VK_*`.',
    inPyBitEngine:
      'Registra i tasti con `FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, on_jump)` e `FNewKeyEvent(EVENT_RELEASE, KEY_D, win, on_stop_right)`.',
    patterns: [/\bWASD\b/, /\bVirtual Key\b/i, /\bKEY_[A-Z0-9]+\b/, /\bESC\b/],
  },
  {
    id: 'event-press-release-repeat',
    term: 'Edge-Triggered (`EVENT_PRESS` / `RELEASE`) vs Stato Continuo (Held)',
    aliases: ['edge-triggered', 'EVENT_PRESS', 'EVENT_RELEASE', 'held', 'pressione', 'rilascio'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      '**Edge-triggered** (sul fronte) significa che un evento scatta **una sola volta** nel momento esatto in cui succede qualcosa (quando abbassi un tasto o due oggetti si toccano per la prima volta). Per camminare in modo fluido, invece, usi uno **stato continuo** (es. un `set` di tasti premuti: aggiungi su `PRESS`, togli su `RELEASE`).',
    technicalNote:
      'Anche i trigger di collisione con `FRectCollider` e `FRectColliderStatic` vanno spesso gestiti sul fronte (edge-triggered): reagisci quando il contatto *inizia*, non a ogni singolo frame finché gli oggetti restano sovrapposti.',
    inPyBitEngine:
      'Usa `EVENT_PRESS` per azioni singole (salto, pausa, menu) e un insieme `keys_held` aggiornato da `EVENT_PRESS` + `EVENT_RELEASE` (svuotato su `WINDOW_INACTIVE`) per il movimento!',
    patterns: [/\bedge[- ]triggered\b/i, /\bEVENT_PRESS\b/, /\bEVENT_RELEASE\b/],
  },
  {
    id: 'mouse-drag-wheel',
    term: 'Drag & Drop (`MOUSE_DRAG_DROP`) & Rotella (`Wheel` / `HWheel`)',
    aliases: ['drag', 'drag and drop', 'rotella', 'wheel', 'hwheel', 'scroll', '120'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      '**Drag & Drop** significa cliccare, trascinare tenendo premuto il tasto del mouse e rilasciare in un altro punto (es. spostare una carta o mirare una fionda). **Wheel** è la rotella verticale del mouse (es. zoom della telecamera), mentre **HWheel** è lo scorrimento orizzontale (touchpad o rotelle basculanti).',
    technicalNote:
      'In `pbe_event.c` il drag scatta solo dopo almeno `4 px` di spostamento (evitando trascinamenti involontari su un normale clic), e la rotella passa `delta` multiplo di `120` (positivo su, negativo giù).',
    inPyBitEngine:
      'Usa `FNewRectMouseWheelEvent(id, on_wheel)` (callback `(delta, x, y)`) o `FNewRectMouseEvent(id, MOUSE_DRAG_DROP, MOUSE_LEFT, on_drag)` (callback `(sx, sy, ex, ey)`).',
    patterns: [/\bMOUSE_DRAG_DROP\b/, /\bWheel\b/, /\bHWheel\b/, /\bdrag\b/i],
  },
  {
    id: 'transparent-cutout-colorkey',
    term: 'Overlay Trasparente, Rettangoli Bucati (`TransparentRects`) & Click-Through',
    aliases: ['overlay', 'trasparente', 'cutout', 'click-through', 'FWindowSetTransparentRects', 'buco'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'Un **overlay trasparente** è una finestra che galleggia sopra il tuo desktop o altri programmi lasciando vedere ciò che c’è dietro. Con i **rettangoli bucati** (`TransparentRects`) ritagli delle zone invisibili nella finestra attraverso cui il mouse può persino cliccare le app sottostanti (**click-through**).',
    technicalNote:
      '`FWindowSetTransparentRects` applica una regione Win32 (`SetWindowRgn`) escludendo i rettangoli specificati dall’area visibile e dall’hit-test del sistema operativo.',
    inPyBitEngine:
      'Crea la finestra con `PBE_OVERLAY` o usa `FWindowSetTransparentRects(win, [(left, top, right, bottom)])` e ripristina con `FWindowClearTransparentRects(win)`.',
    patterns: [/\bTransparentRects\b/, /\bclick-through\b/i, /\bcutout\b/i, /\bPBE_OVERLAY\b/],
  },
  {
    id: 'win32-rect-l-t-r-b',
    term: 'Win32 `RECT` `(left, top, right, bottom)` vs `(x, y, w, h)`',
    aliases: ['RECT', 'left top right bottom', 'x y w h', 'esclusivo'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'Attenzione a due modi diversi di descrivere un rettangolo! In grafica (`FRect`) si danno angolo in alto a sinistra + larghezza e altezza: `(x, y, w, h)`. In alcune API Windows (come `FWindowSetTransparentRects`), invece, si danno i quattro lati: `(left, top, right, bottom)` dove `right = x + w` e `bottom = y + h`!',
    technicalNote:
      'Nella struct Win32 `RECT`, i bordi `right` e `bottom` sono esclusivi (`right > left`, `bottom > top`): passare `(100, 100, 50, 50)` pensando a `w=50, h=50` genera un rettangolo invertito e invalido!',
    inPyBitEngine:
      'Per ritagliare un buco largo `w` e alto `h` a `(x, y)` passa sempre `(x, y, x + w, y + h)` a `FWindowSetTransparentRects`.',
    patterns: [/\bRECT\b/, /\bleft,\s*top,\s*right,\s*bottom\b/i],
  },
  {
    id: 'window-message-pump',
    term: 'Message Pump (`WM_*`) & Finestra «Non Risponde»',
    aliases: ['message pump', 'WM_CLOSE', 'WM_SETCURSOR', 'non risponde', 'bloccata', 'coda messaggi'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'Windows comunica con la tua finestra tramite una cassetta postale di messaggi (`WM_*`: clic, tasti, ridimensionamento, chiusura). Se il tuo codice Python fa un lavoro lungo senza svuotare mai questa cassetta (**message pump**), dopo pochi secondi Windows sbianca la finestra e scrive «Non risponde».',
    technicalNote:
      '`FDx12Loop(dx)` e `FDx12PollEvents(dx)` eseguono internamente `PeekMessageW` + `TranslateMessage` + `DispatchMessageW` tenendo viva e reattiva la finestra.',
    inPyBitEngine:
      'Non fare mai `time.sleep(5)` dentro una callback di evento o nel loop principale: usa timer basati su `dt` e chiama `FDx12PollEvents(dx)` a ogni frame!',
    patterns: [/\bmessage pump\b/i, /\bWM_[A-Z]+\b/, /\bPeekMessage/i],
  },
  {
    id: 'teardown-cleanup-try-finally',
    term: 'Teardown / Cleanup Ordinato (`try ... finally`)',
    aliases: ['teardown', 'cleanup', 'try finally', 'chiusura', 'FDx12WaitIdle', 'FDx12Free'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'Il **teardown** (o **cleanup**) è il «riordino della stanza» quando il gioco si chiude: rimuovere gli eventi, aspettare che la scheda video finisca l’ultimo fotogramma, liberare il renderer e chiudere la finestra. Metterlo in un blocco `try: ... finally:` garantisce che venga eseguito anche se avviene un errore.',
    technicalNote:
      'In DirectX 12 liberare risorse mentre la GPU sta ancora disegnando l’ultimo frame può causare errori di chiusura: `FDx12WaitIdle(dx)` sincronizza CPU e GPU tramite fence prima di `FDx12Free(dx)`.',
    inPyBitEngine:
      'Ordine d’oro nel `finally:`: `FRemoveWindowEvents(win)` → `FDx12WaitIdle(dx)` → `FDx12Free(dx)` → `FWindowClose(win)`.',
    patterns: [/\bteardown\b/i, /\bcleanup\b/i, /\bFDx12WaitIdle\b/, /\btry\b.*\bfinally\b/i],
  },
  {
    id: 'srwlock-mutex-race',
    term: 'Mutex, SRWLock & Race Condition',
    aliases: ['mutex', 'SRWLock', 'lock', 'race condition', 'concorrenza', 'atomic'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'Se due thread provano a leggere e scrivere la stessa variabile nello stesso microsecondo, i dati si corrompono: questa si chiama **race condition**. Un **lock** (come **Mutex** o **SRWLock**) è come la chiave di una stanza: permette a un solo scrittore alla volta di modificare i dati in sicurezza.',
    technicalNote:
      'Un **SRWLock** (*Slim Reader/Writer Lock* di Windows) consente a molti lettori simultanei di accedere in parallelo (`AcquireSRWLockShared`, come in `WindowGetCursor`) bloccando solo quando qualcuno scrive.',
    inPyBitEngine:
      'PyBitEngine protegge internamente lo stato finestra con SRWLock, ma le chiamate grafiche/eventi vanno comunque tenute sul thread principale.',
    patterns: [/\bSRWLock\b/i, /\bmutex\b/i, /\brace condition\b/i],
  },
  {
    id: 'hardware-vs-software-rendering',
    term: 'Accelerazione Hardware (HW) vs Fallback Software (WARP)',
    aliases: ['HW', 'hardware acceleration', 'WARP', 'software rendering', 'driver GPU'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'Con l’**accelerazione hardware (HW)** i calcoli grafici girano sui circuiti fisici della tua scheda video (NVIDIA, AMD, Intel) a centinaia di FPS. Se un PC non ha GPU compatibile (es. una macchina virtuale), DirectX 12 può ripiegare su **WARP**, un emulatore software sulla CPU molto più lento.',
    technicalNote:
      '`pbe_dx12.c` enumera prima gli adattatori hardware ad alte prestazioni (`DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE`) e ricorre a WARP solo come ultima risorsa se non trova GPU DX12.',
    inPyBitEngine:
      'Se un gioco su un PC sembra inaspettatamente lento a 15 FPS, controlla che i driver GPU siano aggiornati e non sia in uso il fallback software.',
    patterns: [/\bWARP\b/, /\bHW\b/, /\baccelerazione hardware\b/i],
  },
  {
    id: 'cross-thread-sendmessage',
    term: 'Inoltro Cross-Thread (`SendMessageW` / `PostMessageW`)',
    aliases: ['cross-thread', 'SendMessageW', 'PostMessageW', 'thread proprietario'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'In Windows ogni finestra appartiene al thread che l’ha creata. Quando un altro thread vuole cambiare qualcosa in sicurezza (es. chiudere la finestra o aggiornare il cursore), invece di toccarla direttamente le «spedisce una lettera» (`SendMessageW` / `PostMessageW`) così è la finestra stessa a eseguire l’ordine.',
    technicalNote:
      '`WindowSetCursor` e `WindowSetCursorFile` rilevano automaticamente se `GetCurrentThreadId() != owner_tid` e inoltrano il comando via `SendMessageW`; per chiudere la finestra da un thread secondario gli esempi inviano `PostMessageW(win, WM_CLOSE, 0, 0)`.',
    inPyBitEngine:
      'Per le API `PBE_EVENT`, invece, non c’è inoltro cross-thread: chiamarle da un altro thread restituisce subito `PBE_EV_WRONG_THREAD` (`-6`).',
    patterns: [/\bcross-thread\b/i, /\bSendMessageW\b/, /\bPostMessageW\b/],
  },

  // =========================================================================
  // C. GRAFICA 2D, 2.5D & MEDIA (12 termini)
  // =========================================================================
  {
    id: 'image-formats-png-jpg-bmp',
    term: 'Formati Immagine: PNG, JPEG (JPG), BMP & GIF',
    aliases: ['PNG', 'JPEG', 'JPG', 'BMP', 'formato immagine', 'lossless', 'trasparenza'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Ogni formato immagine ha un punto di forza: **PNG** è perfetto per personaggi, icone e pixel art perché ha sfondo trasparente (canale Alpha) e zero perdita di qualità; **JPEG/JPG** è leggerissimo ma **non** ha trasparenza (usalo solo per sfondi/foto opache); **BMP** non è compresso; **GIF** supporta animazioni a più fotogrammi.',
    technicalNote:
      'PyBitEngine decodifica PNG/JPEG/BMP/GIF nativamente tramite Windows Imaging Component (WIC) in `pbe_sprite.dll` / `pbe_media.dll`, senza richiedere Pillow o librerie esterne.',
    inPyBitEngine:
      'Usa PNG con sfondo trasparente per `FSprite` / `FSpriteLoad` + `FSpriteTex` e GIF animate con `FMediaGifLoad` + `FMediaGifSprite`.',
    patterns: [/\bPNG\b/, /\bJPE?G\b/, /\bBMP\b/, /\bWIC\b/],
  },
  {
    id: 'color-rgb-hex-hsv',
    term: 'RGB, Tinta (Tint) & Moltiplicazione Colore',
    aliases: ['RGB', 'tint', 'tinta', 'colore', 'moltiplicativo', 'bianco neutro'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Ogni colore sullo schermo nasce mescolando tre luci: **R**osso (*Red*), **G**reen (Verde) e **B**lu (*Blue*). Sugli Sprite il colore agisce come una **tinta (tint)** che moltiplica i pixel dell’immagine: `(1.0, 1.0, 1.0, 1.0)` lascia i colori originali intatti, mentre `(1.0, 0.3, 0.3, 1.0)` tinge lo sprite di rosso (perfetto per un lampo di danno!).',
    technicalNote:
      'La formula GPU è `pixel_finale = texture_rgba * tint_rgba`: se passi `(0, 0, 0, 1)` come tinta a uno Sprite, la moltiplicazione per zero lo rende completamente nero!',
    inPyBitEngine:
      'Usa `(1.0, 1.0, 1.0, 1.0)` per mostrare uno Sprite coi suoi colori originali, oppure valori `> 1.0` per farlo brillare con il Bloom HDR.',
    patterns: [/\bRGB\b/, /\btint(?:a)?\b/i],
  },
  {
    id: 'gradient-color-stops',
    term: 'Gradiente (Sfumatura) & Color Stops (`t ∈ [0.0, 1.0]`)',
    aliases: ['gradiente', 'gradient', 'sfumatura', 'color stop', 'stops', 'FRectGradient'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Un **gradiente** è una sfumatura morbida tra due o più colori (es. cielo dal blu scuro in alto all’arancione all’orizzonte). I **color stops** sono le «tappe» lungo la sfumatura: `0.0` è l’inizio, `0.5` è esattamente a metà e `1.0` è la fine.',
    technicalNote:
      'Lo shader interpola linearmente i colori tra ogni coppia di stop consecutivi direttamente sulla GPU, senza creare texture intermedie.',
    inPyBitEngine:
      'Usa `FRectGradient(id, angle, [(0.0, (0.1, 0.2, 0.6, 1.0)), (1.0, (1.0, 0.5, 0.2, 1.0))])` o `FLineGradient` per laser e barre energetiche sfumate.',
    patterns: [/\bgradiente?\b/i, /\bcolor stop/i, /\bFRectGradient\b/, /\bFLineGradient\b/],
  },
  {
    id: 'dash-pattern-stroke',
    term: 'Tratteggio (`Dash Pattern`) & Spessore (`Stroke`)',
    aliases: ['dash', 'tratteggio', 'stroke', 'spessore', 'FLineDash', 'linea tratteggiata'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Lo **stroke** è lo spessore in pixel del tratto di una linea o di un bordo. Il **dash pattern** (tratteggio) trasforma una linea continua in una sequenza alternata di tratti visibili e spazi vuoti — utilissimo per traiettorie di mira, confini di mappa o corsie stradali.',
    technicalNote:
      'Il pattern viene espresso come sequenza `[tratto_on, spazio_off, ...]` in pixel con un offset animabile per far «scorrere» il tratteggio lungo la curva.',
    inPyBitEngine:
      'Usa `FLineDash(id, [12.0, 8.0])` per tratteggiare una linea o una curva Bézier in tempo reale sulla GPU.',
    patterns: [/\bdash\b/i, /\btratteggi/i, /\bstroke\b/i, /\bFLineDash\b/],
  },
  {
    id: 'animation-tween-keyframe',
    term: 'Animazione Procedurale, Tweening & Keyframe',
    aliases: ['animazione', 'tween', 'tweening', 'keyframe', 'FRectGoTo', 'FRectMoving', 'FRectFade'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Invece di spostare o sfumare manualmente un oggetto a ogni frame in Python, il **tweening** (animazione procedurale) ti permette di dire al motore: «vai dal punto A al punto B in 0.5 secondi» oppure «fai comparire il testo sfumando». Il motore C calcola automaticamente tutti i passaggi intermedi (**in-between**) in modo fluidissimo!',
    technicalNote:
      'Le animazioni native di `PBE_RECT`, `PBE_TEXT`, `PBE_SPRITE` e `PBE_MEDIA` (`*Moving`, `*GoTo`, `*Fade`, `*Coloring`, `*Resizing`) girano interamente nelle DLL C a zero costo Python per frame.',
    inPyBitEngine:
      'Prova `FRectGoTo(id, 600, 300, speed=240.0)`, `FRectFade(id, 0.0, 0.5)` o `FTextColoring` per animare UI e nemici con una sola riga.',
    patterns: [/\btween(?:ing)?\b/i, /\bkeyframe\b/i, /\bFRectGoTo\b/, /\bFRectMoving\b/, /\bFRectFade\b/],
  },
  {
    id: 'post-processing-pipeline',
    term: 'Post-Processing (Effetti a Schermo Intero)',
    aliases: ['post-processing', 'postfx', 'effetti schermo', 'pipeline grafica'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Il **post-processing** è il «fotoritocco finale» che la scheda video applica sull’intera immagine del gioco **dopo** aver disegnato tutti gli oggetti, proprio come un filtro su una fotografia: aggiunge bagliori neon (Bloom), bilancia luci e ombre (Tone Mapping ACES) e scurisce leggermente i bordi (Vignette).',
    technicalNote:
      'Nella pipeline DX12 di PyBitEngine, la scena viene renderizzata su un target HDR `RGBA16F` e poi passata attraverso i pass di Bloom, Tone Mapping e Vignette prima della presentazione sul backbuffer SDR.',
    inPyBitEngine:
      'Si configura una volta all’avvio con `FDx12SetBloom`, `FDx12SetToneMapping` e `FDx12SetVignette`.',
    patterns: [/\bpost[- ]?processing\b/i, /\bpost[- ]?fx\b/i],
  },
  {
    id: 'multisample-msaa-vs-sdf',
    term: 'Rasterizzazione & SDF Analitico (Zero Scalettature)',
    aliases: ['rasterizzazione', 'raster', 'MSAA', 'SDF analitico', 'vettoriale'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'La **rasterizzazione** è il passaggio in cui la scheda video decide quali pixel colorare per formare un rettangolo, un cerchio o una lettera. Con la tecnica **SDF** (*Signed Distance Field*), la GPU calcola la distanza esatta dal bordo per ogni pixel, producendo curve, testi e angoli sempre perfetti anche se fai uno zoom enorme!',
    technicalNote:
      'Calcolare i bordi analiticamente nel pixel shader SDF (`fwidth` anti-aliasing) offre qualità superiore al classico MSAA 4×/8× consumando una frazione della memoria VRAM.',
    inPyBitEngine:
      'Rettangoli arrotondati (`FRectCornerRadius`), bordi (`FRectBorder`), linee (`FLine`) e testi (`FText`) usano tutti SDF analitico in GPU.',
    patterns: [/\brasterizza/i, /\bMSAA\b/, /\bSDF analitic/i],
  },
  {
    id: 'z-buffer-depth-sorting',
    term: 'Ordinamento Profondità (Painter’s Algorithm, Z-Index & Tie-Break)',
    aliases: ['painter algorithm', 'profondità', 'z-index', 'tie-break', 'livello Z', 'davanti dietro'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Per decidere chi copre chi sullo schermo, il motore dipinge prima gli sfondi lontani e poi via via gli oggetti più vicini (come un pittore su una tela: **Painter’s Algorithm**). Ogni oggetto ha un numero `z`: **più `z` è grande, più l’oggetto sta davanti**!',
    technicalNote:
      'Quando due oggetti hanno lo stesso `z` (pareggio / *tie-break*), l’ordine di creazione o l’Y-Sort (`FDx12SetYSort`) decide in modo deterministico chi viene disegnato sopra, evitando sfarfallii (*z-fighting*).',
    inPyBitEngine:
      'Usa una scala chiara: sfondo `z = -100`, pavimento `z = 0`, personaggi `z = 10..50`, interfaccia HUD `z = 1000`.',
    patterns: [/\bPainter/i, /\btie-break\b/i, /\bz-fighting\b/i, /\bz-index\b/i],
  },
  {
    id: 'emissive-glow-bloom',
    term: 'Colore Emissivo (`RGB > 1.0`) & Soglia Bloom (`threshold`)',
    aliases: ['emissivo', 'emissive', 'glow', 'bagliore', 'neon', 'threshold', 'overbright'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Vuoi far brillare solo i laser, le stelle o gli occhi di un nemico senza far brillare tutto lo schermo? Dagli un **colore emissivo** con valori RGB superiori a `1.0` (es. `(2.0, 0.6, 0.2, 1.0)`): la luce supera la **soglia** (`threshold`, es. `0.85`) e il Bloom crea attorno solo a quell’oggetto un alone luminoso da cinema!',
    technicalNote:
      'Solo i pixel la cui luminanza HDR supera `threshold` in `FDx12SetBloom` alimentano il pass di sfocatura gaussiana multi-livello (mip chain).',
    inPyBitEngine:
      'Attiva `FDx12SetBloom(dx, True, threshold=0.85, intensity=0.9)` + `FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.0)` e usa RGB `1.4..2.5` sugli oggetti neon.',
    patterns: [/\bemissiv[oi]\b/i, /\boverbright\b/i, /\bbagliore\b/i, /\bthreshold\b/i],
  },
  {
    id: 'flip-mirror-scale',
    term: 'Flip (Specchiatura) & Scala (`Scale`)',
    aliases: ['flip', 'specchiare', 'mirror', 'scale', 'scala', 'FSpriteFlip'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      '**Flip** significa ribaltare un’immagine come in uno specchio (orizzontalmente per girare il personaggio da destra a sinistra, o verticalmente sottosopra) senza dover disegnare un secondo file PNG! **Scale** ingrandisce o rimpicciolisce un elemento (`1.0` = normale, `2.0` = doppio, `0.5` = metà).',
    technicalNote:
      'Il flip in GPU inverte semplicemente le coordinate UV nel vertex shader a costo prestazionale zero, senza allocare nuova memoria texture.',
    inPyBitEngine:
      'Chiama `FSpriteFlip(hero_id, flip_x=True, flip_y=False)` quando il giocatore cammina verso sinistra.',
    patterns: [/\bflip\b/i, /\bspecchiat/i, /\bFSpriteFlip\b/],
  },
  {
    id: 'screenshot-readback-staging',
    term: 'GPU Readback & Screenshot Nativo (`FDx12Screenshot`)',
    aliases: ['readback', 'staging buffer', 'FDx12Screenshot', 'cattura schermo', 'screenshot'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Normalmente i pixel viaggiano in una sola direzione: dalla CPU alla scheda video. Un **GPU Readback** fa il viaggio inverso: copia il fotogramma finito dalla memoria della scheda video (VRAM) alla RAM così Python può salvarlo su disco come immagine PNG identica al pixel!',
    technicalNote:
      '`FDx12Screenshot` copia il backbuffer su un buffer di staging `D3D12_HEAP_TYPE_READBACK`, attende il completamento GPU e restituisce i byte RGBA pronti per la codifica PNG.',
    inPyBitEngine:
      'Gli screenshot reali dei giochi ed esempi PyBitEngine sono catturati direttamente dal motore DX12 tramite `FDx12Screenshot(dx)`.',
    patterns: [/\breadback\b/i, /\bFDx12Screenshot\b/, /\bScreenshot\b/i],
  },
  {
    id: 'font-ttf-glyph-kerning',
    term: 'Font (`.ttf` / `.otf`), Glifo & Allineamento Testo',
    aliases: ['font', 'ttf', 'otf', 'glifo', 'glyph', 'allineamento', 'tipografia', 'FText'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Un **font** (come `"Segoe UI"`, `"Consolas"` o un file `.ttf` scaricato) definisce lo stile grafico delle lettere. Ogni singolo carattere disegnato (`A`, `7`, `!`) si chiama **glifo**. Puoi scegliere dimensione, colore e allineamento (sinistra, centrato, destra) per menu e punteggi.',
    technicalNote:
      '`pbe_text.dll` estrae i contorni dei glifi da DirectWrite/Windows e li inserisce in un atlas SDF condiviso sulla GPU, così lo stesso carattere viene renderizzato migliaia di volte con una singola texture.',
    inPyBitEngine:
      'Crea testi con `FText(id, x, y, "Punti: 0", "Segoe UI", 28.0, 1.0, 1.0, 1.0, 1.0)` e aggiornali in C con `FTextCounter`.',
    patterns: [/\bfont\b/i, /\b\.ttf\b/i, /\bglifo?\b/i, /\bDirectWrite\b/i],
  },

  // =========================================================================
  // D. MATEMATICA, FISICA & AUDIO (11 termini)
  // =========================================================================
  {
    id: 'aabb-bounding-box',
    term: 'AABB (Axis-Aligned Bounding Box) & Intervallo Semiaperto',
    aliases: ['AABB', 'bounding box', 'ingombro', 'semiaperto', 'rettangolo collisione'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      '**AABB** (*Axis-Aligned Bounding Box*) è la «scatola rettangolare dritta» (non ruotata) che racchiude un oggetto tramite posizione `(x, y)` e misure `(w, h)`. Due oggetti si toccano se le loro scatole si sovrappongono sia in orizzontale sia in verticale. **Semiaperto** significa che sfiorarsi esattamente sul bordo (`x1 + w1 == x2`) NON conta come collisione.',
    technicalNote:
      'La condizione C di contatto è `(ax < bx + bw) && (ax + aw > bx) && (ay < by + bh) && (ay + ah > by)`: due piastrelle adiacenti in una griglia non generano mai falsi positivi di collisione.',
    inPyBitEngine:
      'Usato da `FRectCollider`, `FRectHitTest` e `FWorldIntersects` per test di contatto rapidissimi in nanosecondi.',
    patterns: [/\bAABB\b/, /\bbounding box\b/i, /\bsemiapert[oa]\b/i],
  },
  {
    id: 'velocity-acceleration-gravity',
    term: 'Velocità (`vx, vy`), Accelerazione & Gravità',
    aliases: ['velocità', 'accelerazione', 'gravità', 'gravity', 'fisica', 'salto', 'jump'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      'La **velocità** (`vx, vy`) dice di quanti pixel al secondo si muove un personaggio. L’**accelerazione** (come la **gravità**) cambia la velocità nel tempo: in un platformer, la gravità aumenta `vy` verso il basso a ogni frame (`vy += 1200 * dt`), mentre un salto imposta `vy = -520` verso l’alto!',
    technicalNote:
      'Integrare `vy += g * dt` e poi `y += vy * dt` (integrazione di Eulero semi-implicita) garantisce archi di salto stabili e identici sia su monitor 60Hz sia a 240Hz.',
    inPyBitEngine:
      'Aggiorna `vy` e `y` nel game loop moltiplicando sempre per `dt` (limitato a `min(dt, 0.05)` per evitare salti enormi se la finestra viene trascinata).',
    patterns: [/\bgravità\b/i, /\baccelerazione\b/i, /\bvelocità\b/i],
  },
  {
    id: 'trigonometry-sin-cos-atan2',
    term: 'Seno (`sin`), Coseno (`cos`) & `atan2` (Mirare verso un Bersaglio)',
    aliases: ['sin', 'cos', 'atan2', 'trigonometria', 'angolo', 'mirare', 'onda'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      '`math.cos(angolo)` e `math.sin(angolo)` trasformano un angolo in una direzione `(dx, dy)` per sparare o far fluttuare un oggetto dolcemente su e giù. `math.atan2(target_y - y, target_x - x)` fa il contrario: ti dà l’angolo esatto in radianti per **mirare un proiettile o ruotare una torretta verso il mouse**!',
    technicalNote:
      'Ricorda: `math.sin`, `math.cos` e `math.atan2` in Python usano **radianti**, mentre `FRectRotation` e `FSpriteRotation` in PyBitEngine usano **gradi** (`math.degrees(rad)`).',
    inPyBitEngine:
      'Per puntare una torretta al mouse: `rad = math.atan2(my - y, mx - x)`, `FSpriteRotation(turret, math.degrees(rad))`.',
    patterns: [/\batan2\b/, /\btrigonometri/i, /\bmath\.sin\b/, /\bmath\.cos\b/],
  },
  {
    id: 'distance-pythagoras',
    term: 'Distanza Euclidea (`math.hypot`) & Collisione Cerchio-Cerchio',
    aliases: ['distanza', 'Pitagora', 'hypot', 'cerchio', 'raggio', 'distanza al quadrato'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      'Per sapere quanto sono vicini due personaggi (o se una moneta rotonda tocca il giocatore) calcoli la differenza `dx = x2 - x1` e `dy = y2 - y1`: la distanza esatta è `math.hypot(dx, dy)`. Trucco da pro: per confrontarla con un raggio `r`, scrivi `dx*dx + dy*dy <= r*r` — è più veloce perché evita la radice quadrata!',
    technicalNote:
      'Confrontare le distanze al quadrato elimina `sqrt()`, fondamentale dentro cicli con centinaia di proiettili o nemici.',
    inPyBitEngine:
      'Ideale per raggi di raccolta magnetica, esplosioni circolari e distanza di attivazione dell’IA nemica.',
    patterns: [/\bmath\.hypot\b/, /\bdistanza euclidea\b/i, /\bPitagora\b/i],
  },
  {
    id: 'pcg32-prng-determinism',
    term: 'PCG32, PRNG & Determinismo (`PBE_PACK`)',
    aliases: ['PCG32', 'PRNG', 'deterministico', 'determinismo', 'pseudocasuale'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'I computer non lanciano dadi veri: usano formule matematiche chiamate **PRNG** (*Pseudo-Random Number Generator*). **PCG32** è un PRNG modernissimo scritto in C dentro PyBitEngine: è fulmineo, ha qualità statistica eccellente ed è **deterministico** — cioè dallo stesso numero iniziale (`seed`) ricrea sempre la stessa identica galassia o pioggia di stelle!',
    technicalNote:
      'I generatori `PackRandomXY`, `PackRandomRGBA` e `PackRandomF` in `pbe_pack.c` usano PCG32 nativo capace di generare milioni di valori casuali in meno di un millisecondo.',
    inPyBitEngine:
      'Passa sempre un `seed` fisso durante i test per riprodurre lo stesso livello identico a ogni avvio.',
    patterns: [/\bPCG32\b/i, /\bPRNG\b/i, /\bdeterminist/i],
  },
  {
    id: 'audio-formats-wav-mp3-ogg',
    term: 'Formati Audio: WAV vs MP3 vs OGG / FLAC',
    aliases: ['WAV', 'MP3', 'OGG', 'FLAC', 'suono', 'musica', 'effetti sonori', 'SFX'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      '**WAV** salva il suono senza comprimerlo: occupa un po’ più spazio su disco ma parte all’istante con ritardo zero (perfetto per salti, laser, monete e passi). **MP3** e **OGG** comprimono l’audio rendendolo 10× più leggero su disco: ideali per colonne sonore lunghe di sottofondo!',
    technicalNote:
      '`pbe_audio.dll` carica WAV PCM direttamente e decodifica MP3/OGG/WMA tramite Windows Media Foundation prima di inviarli alle voci XAudio2.',
    inPyBitEngine:
      'Usa `.wav` per gli effetti sonori brevi (`FAudioPlayOneShot`) e `.mp3`/`.ogg` per la musica in loop.',
    patterns: [/\bWAV\b/, /\bMP3\b/, /\bOGG\b/, /\bFLAC\b/, /\bSFX\b/],
  },
  {
    id: 'audio-volume-gain-pitch',
    term: 'Volume (`Gain`), Pan Stereo, Pitch & Loop Audio',
    aliases: ['volume', 'gain', 'pan', 'pitch', 'intonazione', 'loop audio', 'decibel'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      'Il **volume** (o *gain*) controlla quanto è forte un suono (`0.0` = muto, `1.0` = normale). Il **pan stereo** sposta il suono tra cassa sinistra (`-1.0`), centro (`0.0`) e destra (`+1.0`). Il **pitch** è l’altezza della nota, mentre **loop** ripete la traccia senza interruzioni all’infinito (es. musica di sottofondo).',
    technicalNote:
      'In XAudio2 il bilanciamento volume + pan per ogni canale avviene in tempo reale senza ricaricare i campioni PCM, consentendo di posizionare spazialmente gli effetti sonori in base alla `x` sullo schermo.',
    inPyBitEngine:
      'Controlla volume, pan stereo e riproduzione in loop con `FAudioSetVolume`, `FAudioSetPan` e `FAudioStart(..., loop=True)`.',
    patterns: [/\bpitch\b/i, /\bgain\b/i, /\bpan\b/i, /\bintonazione\b/i],
  },
  {
    id: 'audio-master-voice-mixing',
    term: 'Voice Audio, Mixing Polifonico & Canali (`PBE_AUDIO`)',
    aliases: ['voice', 'polifonia', 'mixing', 'master volume', 'canali audio'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'In un gioco possono suonare insieme musica, passi, un’esplosione e 3 monete raccolte: ogni suono attivo in parallelo usa una **voice** (voce), e il motore le somma insieme (**mixing polifonico**) verso l’uscita master della scheda audio.',
    technicalNote:
      'XAudio2 mixa tutte le Source Voice attive nel Mastering Voice su un thread audio dedicato a bassa latenza, indipendente dal framerate del rendering DX12.',
    inPyBitEngine:
      'Usa `FAudioSetVolume(music_id, 0.7)` per bilanciare musica e SFX e `FAudioPlayOneShot` per sovrapporre più effetti sonori identici senza tagliarli.',
    patterns: [/\bmaster volume\b/i, /\bpolifonic/i, /\bmixing\b/i, /\bSource Voice\b/i],
  },
  {
    id: 'sensor-trigger-solid',
    term: 'Sensore / Trigger vs Muro Solido',
    aliases: ['sensore', 'trigger', 'muro solido', 'collider', 'zona'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      'Un **muro solido** ferma il personaggio e impedisce di passarci attraverso. Un **sensore** (o **trigger**) è invece una zona che puoi attraversare liberamente ma che fa scattare un evento appena ci entri: raccogliere una stella, attivare un checkpoint, aprire una porta o far rimbalzare una pattuglia nemica!',
    technicalNote:
      'In PyBitEngine puoi creare sensori anche invisibili (`alpha = 0.0` o `FRectHide` dove supportato) collegati a `FRectCollider`, `FRectColliderStatic` o `FWorldIntersects`.',
    inPyBitEngine:
      'Nel gioco Snake 2.5D ufficiale i nemici pattuglia cambiano direzione toccando sensori statici posti agli angoli dell’arena.',
    patterns: [/\bsensor[ei]\b/i, /\btrigger\b/i, /\bcollider\b/i],
  },
  {
    id: 'parallax-factor-depth',
    term: 'Fattore di Parallasse (`0.0` .. `1.0` .. `> 1.0`)',
    aliases: ['fattore di parallasse', 'banda Z', 'parallasse Z', 'sfondo lontano', 'primo piano'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      'Quando guardi fuori dal finestrino di un treno, le montagne lontane scorrono pianissimo mentre i pali vicini sfrecciano veloci: questo è il **fattore di parallasse**. `0.0` resta fermo (cielo), `0.3` scorre lento (montagne), `1.0` è il piano di gioco normale e `1.3` scorre più veloce (elementi in primo piano)!',
    technicalNote:
      '`FDx12CameraParallax` assegna un fattore `(px, py)` a un intervallo di profondità `[z_min, z_max]` direttamente nello shader GPU; `pbe_event.c` compensa automaticamente la parallasse anche nell’hit-test del mouse (`FEventWidgetHitTest`).',
    inPyBitEngine:
      'Configura 2 o 3 bande Z con `FDx12CameraParallax(dx, z_min, z_max, factor_x, factor_y)` per dare profondità immediata a qualsiasi gioco 2D.',
    patterns: [/\bfattore di parallasse\b/i, /\bband[ae] (?:di )?[Pp]arallasse\b/i, /\bFDx12CameraParallax\b/],
  },
  {
    id: 'subpixel-aliasing-rounding',
    term: 'Coordinate Subpixel (`float`) vs Pixel Interi (`int`)',
    aliases: ['subpixel', 'arrotondamento', 'pixel interi', 'float vs int'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Un personaggio può trovarsi alla posizione `x = 120.37` (con la virgola = **subpixel**): accumulare le frazioni di pixel tra un frame e l’altro rende il movimento ultra-morbido anche quando si sposta piano. Il cursore del mouse di Windows, invece, si muove sempre a **pixel interi** (`int`).',
    technicalNote:
      'Arrotondare prematuramente `x = int(x + vx * dt)` a ogni frame «mangia» gli spostamenti `< 1 px` a 144 FPS facendo bloccare gli oggetti lenti! Tieni sempre `float` nella fisica.',
    inPyBitEngine:
      'Le API grafiche (`FRectMove`, `FSpriteMove`) accettano `float` subpixel; `FEventMousePos()` e `FEventWidgetHitTest` usano `int` client.',
    patterns: [/\bsubpixel\b/i],
  },

  // =========================================================================
  // E. C, DLL, MEMORIA & PERFORMANCE (8 termini)
  // =========================================================================
  {
    id: 'ram-vs-vram-bytes',
    term: 'RAM vs VRAM, Byte, KB, MB & GB',
    aliases: ['RAM', 'VRAM', 'byte', 'KB', 'MB', 'GB', 'memoria'],
    category: 'performance',
    access: 'base',
    simpleMeaning:
      'La **RAM** è la scrivania veloce della CPU (dove vivono variabili Python, suoni e posizioni); la **VRAM** è la scrivania della scheda video (dove vivono texture, font e fotogrammi). **1 KB** ≈ 1.000 byte, **1 MB** ≈ 1 milione di byte: un’immagine RGBA `1024×1024` occupa circa **4 MB** di VRAM.',
    technicalNote:
      'Calcolare il budget RAM/VRAM in anticipo evita allocazioni sproporzionate: 10.000 rettangoli in layout `XY_RGBA8_SOA` pesano appena ~120 KB!',
    inPyBitEngine:
      'Usa il Calcolatore RAM/VRAM interattivo nella Palestra per stimare al byte l’impronta di tutti gli 11 moduli C e copiare le chiamate `F*Reserve` pronte.',
    patterns: [/\bRAM\b/, /\bVRAM\b/, /\bKB\b/, /\bMB\b/, /\bbyte\b/i],
  },
  {
    id: 'memory-reserve-preallocation',
    term: 'Pre-Allocazione (`F*Reserve`) & Riallocazione Dinamica',
    aliases: ['pre-allocazione', 'Reserve', 'FRectReserve', 'FSpriteReserve', 'riallocazione'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Se sai già che il tuo gioco avrà 2.000 proiettili o 5.000 particelle, con `F*Reserve(5000)` prepari subito lo spazio in memoria all’avvio del livello. Così il motore non dovrà ingrandire e copiare gli array a metà partita, evitando micro-scatti improvvisi!',
    technicalNote:
      'Ogni modulo C di PyBitEngine (`Rect`, `Sprite`, `Text`, `Line`, `Media`, `Particle`, `Audio`, `Event`, `World`, `Dx12`, `Window`, `Pack`) espone `F<Mod>Reserve(...)` per pre-allocare capacità senza sprecare cicli durante il gameplay.',
    inPyBitEngine:
      'Chiama `FRectReserve(4096)` e `FEventReserve(128)` all’inizio della scena quando gestisci grandi batch.',
    patterns: [/\bpre-allocazion[ei]\b/i, /\bF\w+Reserve\b/, /\bReserve\b/],
  },
  {
    id: 'runtime-limits-safety-cap',
    term: 'Limiti Runtime (`F*SetLimit` / `F*GetLimit`) & Quota Memoria',
    aliases: ['SetLimit', 'GetLimit', 'limite runtime', 'tetto massimo', 'OOM', 'quota'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'I **limiti runtime** sono dei «paraurti di sicurezza»: fissano un tetto massimo di rettangoli, texture, suoni o luci che un modulo può creare. Se un tuo bug crea oggetti all’infinito dentro un `while`, PyBitEngine ti ferma con un codice errore invece di far bloccare l’intero PC esaurendo la RAM (OOM = *Out Of Memory*)!',
    technicalNote:
      'Puoi alzare o abbassare questi tetti a runtime con `F<Mod>SetLimit(kind, value)` e leggerli con `F<Mod>GetLimit(kind)` usando le costanti `PBE_*_LIMIT_*`.',
    inPyBitEngine:
      'Se `FRect` o `FSprite` restituisce `PBE_ERR_LIMIT` / `PBE_ERR_OUT_OF_MEMORY`, verifica i tetti con `F*GetLimit` e `F*MemoryStats`.',
    patterns: [/\bSetLimit\b/, /\bGetLimit\b/, /\bOOM\b/, /\bOut Of Memory\b/i],
  },
  {
    id: 'memory-stats-telemetry',
    term: 'Diagnostica Memoria (`F*MemoryStats`) & Picco Allocazione',
    aliases: ['MemoryStats', 'diagnostica memoria', 'slot usati', 'capacità', 'picco'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Come un cruscotto dell’auto, `F*MemoryStats()` ti dice istantaneamente quanti oggetti vivi ci sono in quel modulo, quanti slot sono già prenotati in memoria e quanti byte reali sta occupando la DLL C in quel momento.',
    technicalNote:
      'Restituisce un dizionario Python standard con campi uniformi (`live_bytes`, `peak_bytes`, `capacity_bytes`, `allocations`, ecc.) utile per scovare memory leak durante lo sviluppo.',
    inPyBitEngine:
      'Se `live_bytes` cresce a ogni riavvio di partita in `FRectMemoryStats()`, significa che hai dimenticato di rimuovere alcuni vecchi ID con `FRectRemove` o `FRectRemoveBatch`!',
    patterns: [/\bMemoryStats\b/, /\blive_bytes\b/, /\bpeak_bytes\b/],
  },
  {
    id: 'cache-locality-cpu',
    term: 'Cache CPU (L1 / L2 / L3) & Località dei Dati',
    aliases: ['cache CPU', 'L1', 'L2', 'L3', 'località', 'cache miss', 'contiguo'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'La CPU ha delle mini-tasche velocissime chiamate **Cache (L1, L2, L3)**, 100 volte più rapide della RAM normale. Quando i dati stanno tutti in fila ordinati uno vicino all’altro (**località**), la CPU li carica a blocchi interi e corre velocissima; se sono sparsi qua e là in RAM, perde tempo ad aspettarli (*cache miss*).',
    technicalNote:
      'Ecco perché gli array contigui SoA di `PBE_PACK` (`PackGridXY` + `RectBatchRangeXYFast`) superano di 10×–50× un ciclo Python su liste di dizionari/oggetti.',
    inPyBitEngine:
      'Per oltre 500–1.000 entità animate ogni frame, preferisci sempre le corsie `Batch` o `PBE_PACK` + `MAX`.',
    patterns: [/\bcache\b/i, /\blocalità\b/i, /\bcache miss\b/i],
  },
  {
    id: 'buffer-protocol-memoryview',
    term: 'Buffer Protocol, `array("f")`, `memoryview` & NumPy',
    aliases: ['buffer protocol', 'memoryview', 'bytearray', 'array', 'NumPy', 'zero-copy'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Il **Buffer Protocol** è un «passaggio segreto» di Python che permette a tipi come `array("f")`, `bytearray`, `memoryview` e array **NumPy** di mostrare i propri numeri direttamente al codice C senza doverli ricopiare uno per uno!',
    technicalNote:
      'Le funzioni `Borrow*` di `PBE_PACK` e i batch MAX leggono direttamente il puntatore grezzo del buffer: assicurati solo che l’oggetto Python proprietario resti vivo finché la chiamata C non termina.',
    inPyBitEngine:
      'Puoi generare posizioni con NumPy o `PBE_PACK` e passarle ai batch PyBitEngine a zero copie.',
    patterns: [/\bbuffer protocol\b/i, /\bmemoryview\b/i, /\bNumPy\b/i, /\bbytearray\b/i],
  },
  {
    id: 'dense-slot-xyfast',
    term: 'Mappa Densa ID→Slot (`RectBatchRangeXYFast`)',
    aliases: ['mappa densa', 'XYFast', 'RectBatchRangeXYFast', 'ID contigui', 'slot'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Se crei un blocco di rettangoli con ID tutti di fila (es. `0, 1, 2, ... 4095`) prima di creare altri rettangoli, il motore può trovare la posizione in memoria di ciascuno con una semplice somma istantanea (**mappa densa**) invece di cercarlo in una tabella — raggiungendo 100.000+ aggiornamenti per frame!',
    technicalNote:
      '`RectBatchRangeXYFast` verifica che l’intervallo `[base_id .. base_id + count)` occupi slot contigui nell’arena C prima di applicare il loop vettorizzato AVX2/SSE2.',
    inPyBitEngine:
      'Negli esempi ad alte prestazioni (come `presentazione_pybitengine.py`), costruisci la griglia `MAX` per prima così la mappa ID→slot resta 100% densa.',
    patterns: [/\bmappa densa\b/i, /\bXYFast\b/, /\bRectBatchRangeXYFast\b/],
  },
  {
    id: 'gil-python-native-c',
    term: 'GIL (Global Interpreter Lock) & Perché il Core è in C',
    aliases: ['GIL', 'Global Interpreter Lock', 'interprete Python', 'nativo C'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Python è amatissimo perché è facilissimo da leggere e scrivere, ma il suo interprete esegue un’istruzione alla volta protetto dal **GIL** (*Global Interpreter Lock*) — troppo lento per calcolare da solo milioni di pixel o migliaia di collisioni al secondo. PyBitEngine unisce il meglio dei due mondi: scrivi le regole in **Python semplice**, mentre il lavoro pesante gira in **C nativo + DirectX 12**!',
    technicalNote:
      'Durante `FDx12Draw`, i batch C, le animazioni native (`*Moving`, `FWorldOrbit`, `FWorldChainCreate`) e le chiamate `PBE_PACK`, il lavoro avviene fuori dall’interprete Python a velocità macchina nativa.',
    inPyBitEngine:
      'Delega più lavoro possibile alle funzioni native (`FRectMoving`, `FWorldOrbit`, `F*Batch`, `FTextCounter`) invece di riscrivere cicli pesanti in Python puro.',
    patterns: [/\bGIL\b/, /\bGlobal Interpreter Lock\b/i],
  },

  // =========================================================================
  // F. NUOVE FUNZIONALITÀ V2: PARTICELLE, TILEMAP, AUDIO PRO, RAYCAST & VIDEO
  // =========================================================================
  {
    id: 'particle-emitter-soa',
    term: 'Emettitore Particellare Nativo (`PBE_PARTICLE`) & Burst',
    aliases: ['PBE_PARTICLE', 'particelle', 'emitter', 'emettitore', 'burst', 'FParticleEmitterCreate'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Un **emettitore particellare** è una «fontana» in C che genera automaticamente centinaia o migliaia di mini-quad luminosi (fuoco, fumo, scintille, pioggia, neve) con velocità, cono di lancio, gravità, sfumatura di colore e rimpicciolimento progressivo — tutto senza alcun ciclo Python! Con `Start` emette in continuo; con `Burst(id, count)` spara un’esplosione istantanea.',
    technicalNote:
      '`pbe_particle.c` alloca `76 byte/particella` in un blocco SoA contiguo allineato a 16 byte (cap iniziale 256, `VirtualAlloc` ≥ 256 KiB; `128 byte/emitter`, default `max_particles = 1024` se passi `0`, materiale default `UNLIT`), clampa `dt ≤ 0.25 s` e limita gli spawn a max `4096`/frame per emettitore.',
    inPyBitEngine:
      'Crea con `FParticleEmitterCreate(1, x, y, 1024)`, configura con `FParticleEmitterConfig`/`Color`/`Size`/`Gravity`/`Blend(1, PBE_BLEND_ADDITIVE)` e avvia con `FParticleEmitterStart(1)` o `FParticleEmitterBurst(1, 80)`.',
    patterns: [/\bPBE_PARTICLE\b/, /\bFParticleEmitter\w+\b/, /\bemettitor[ei]\b/i],
  },
  {
    id: 'tilemap-atlas-frustum',
    term: 'Tilemap Nativa (`FTilemapCreate`) & Frustum Culling',
    aliases: ['tilemap', 'tileset', 'mappa a griglia', 'frustum culling', 'FTilemapCreate', 'FTilemapSetRegion'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Una **Tilemap** è un livello costruito come una scacchiera di tasselli quadrati (erba, mattoni, acqua) pescati da una singola immagine chiamata **atlas**. Il **frustum culling** automatico significa che la scheda video disegna **solo le caselle attualmente visibili nella camera**, rendendo fluidissime anche mappe gigantesche!',
    technicalNote:
      'Ogni cella contiene l’indice del tassello nell’atlas (`0..atlas_cols*atlas_rows-1`), oppure `-1` per indicare una cella vuota trasparente. `FTilemapGetTile(id, col, row)` permette collisioni griglia O(1) istantanee.',
    inPyBitEngine:
      'Crea con `FTilemapCreate(1, tex_id, 0, 0, 32, 32, 100, 40, atlas_cols=8, atlas_rows=8)` e riempi blocchi interi con `FTilemapSetRegion` o singole celle con `FTilemapSetTile`.',
    patterns: [/\btilemap\b/i, /\bFTilemap\w+\b/, /\bfrustum culling\b/i],
  },
  {
    id: 'blend-mode-alpha-additive-multiply',
    term: 'Blend Mode (`ALPHA`, `ADDITIVE`, `MULTIPLY`)',
    aliases: ['blend mode', 'PBE_BLEND_ALPHA', 'PBE_BLEND_ADDITIVE', 'PBE_BLEND_MULTIPLY', 'additivo', 'moltiplicativo'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Il **Blend Mode** decide come i colori di un oggetto si mescolano con ciò che sta dietro: **Alpha** (`0`) è la trasparenza normale; **Additive** (`1`) somma le luci rendendo fuoco, laser ed esplosioni brillantissimi; **Multiply** (`2`) moltiplica i colori scurendo lo sfondo (perfetto per ombre morbide o vetrate colorate).',
    technicalNote:
      'Supportato su tutti i moduli grafici (`FRectBlend`, `FSpriteBlend`, `FTextBlend`, `FLineBlend`, `FParticleEmitterBlend`, `FTilemapBlend`) tramite pipeline state objects dedicati in DirectX 12.',
    inPyBitEngine:
      'Combina `PBE_BLEND_ADDITIVE` su `PBE_PARTICLE` o `FRectBlend` insieme a `FDx12SetBloom` per effetti fuoco, plasma e magia istantanei.',
    patterns: [/\bPBE_BLEND_\w+\b/, /\bblend mode\b/i, /\badditiv[oa]\b/i],
  },
  {
    id: 'clip-rect-scissor-gpu',
    term: 'Clip Rect / Scissor GPU (`FDx12ClipRect`)',
    aliases: ['clip rect', 'scissor', 'ritaglio GPU', 'scrollbox', 'FDx12ClipRect', 'PBE_CLIP_RECT_MAX'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Un **Clip Rect** (o *scissor*, «forbice GPU») è una finestra invisibile di ritaglio: qualsiasi oggetto agganciato a quel `clip_id` viene disegnato **solo dentro quel rettangolo** e tagliato via fuori dai bordi — ideale per liste scorrevoli, chat, inventari, dialoghi e minimappe!',
    technicalNote:
      'DirectX 12 mette a disposizione 255 slot di ritaglio (`1..255`, `PBE_CLIP_RECT_MAX = 256`); lo slot `0` disattiva sempre il ritaglio sull’entità.',
    inPyBitEngine:
      'Definisci lo slot con `FDx12ClipRect(dx, 1, x, y, w, h)` e applicalo con `FRectClip(id, 1)`, `FTextClip(id, 1)`, `FSpriteClip(id, 1)` o `FTilemapClip(id, 1)`.',
    patterns: [/\bclip rect\b/i, /\bscissor\b/i, /\bFDx12ClipRect\b/, /\bPBE_CLIP_RECT_MAX\b/],
  },
  {
    id: 'easing-curves-onanimdone',
    term: 'Curve di Easing (`PBE_EASE_*`) & Callback `OnAnimDone`',
    aliases: ['easing', 'PBE_EASE_OUT_BACK', 'PBE_EASE_OUT_BOUNCE', 'OnAnimDone', 'FRectSetEase', 'curva animazione'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Una **curva di Easing** trasforma un movimento robotico a velocità costante in un’animazione viva e morbida: può accelerare (`IN_QUAD`), frenare dolcemente (`OUT_CUBIC`), fare un piccolo rimbalzo elastico (`OUT_BACK` / `OUT_BOUNCE`) o una curva a S (`SMOOTHSTEP`). Con `OnAnimDone` ricevi una notifica automatica appena l’animazione termina!',
    technicalNote:
      'Le 8 curve `PBE_EASE_*` (`0..7`) sono calcolate nativamente in C sui moduli `Rect`, `Sprite`, `Text`, `Line` e `Media`; `OnAnimDone(id, cb)` passa `(entity_id, anim_kind)` alla callback Python.',
    inPyBitEngine:
      'Usa `FRectSetEase(btn_id, PBE_EASE_OUT_BACK)` prima di `FRectGoTo` / `FRectScale` e collega `FRectOnAnimDone(btn_id, on_done)` per concatenare transizioni UI.',
    patterns: [/\bPBE_EASE_\w+\b/, /\beasing\b/i, /\bOnAnimDone\b/],
  },
  {
    id: 'collision-layer-mask-bitmask',
    term: 'Collision Layer & Mask (`FRectCollisionMask`)',
    aliases: ['collision mask', 'collision layer', 'layer bitmask', 'FRectCollisionMask', 'filtri collisione'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'In un gioco d’azione non tutti gli oggetti devono scontrarsi tra loro (es. i proiettili del giocatore non devono colpire il giocatore stesso!). Con **Layer** dici «chi sono io» e con **Mask** dici «chi posso colpire»: due oggetti collidono solo se i bit si incrociano da entrambe le parti!',
    technicalNote:
      'Il test nativo C verifica `(layerA & maskB) != 0 && (layerB & maskA) != 0` su maschere `uint32` (default `0xFFFFFFFF` = collide con tutto), a costo di due istruzioni bitwise CPU.',
    inPyBitEngine:
      'Imposta layer e mask con `FRectCollisionMask(id, layer, mask)`, `FSpriteCollisionMask`, `FTextCollisionMask` o `FLineCollisionMask`.',
    patterns: [/\bCollisionMask\b/, /\bcollision layer\b/i, /\blayer.*mask\b/i],
  },
  {
    id: 'timescale-colorspace-devicelost',
    term: 'Time Scale (`Slow-Mo`), Color Space (`Linear/sRGB`) & Device Recovery',
    aliases: ['time scale', 'slow motion', 'bullet time', 'color space', 'device lost', 'FDx12SetTimeScale', 'FDx12Recover'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      '**Time Scale** è la manopola del tempo globale del motore: `1.0` è velocità normale, `0.25` è *slow-motion* cinematografico, `0.0` mette in pausa tutte le animazioni e particelle C! **Color Space** seleziona gamma lineare HDR (`PBE_COLORSPACE_LINEAR`) o sRGB, mentre **Device Recovery** ricostruisce la GPU se i driver si riavviano.',
    technicalNote:
      '`FDx12SetTimeScale(dx, scale)` accetta qualsiasi float finito `>= 0.0` scalando il `dt` interno di tutte le animazioni C e `PBE_PARTICLE`; `FDx12SetColorSpace` attiva automaticamente le light pipeline in modalità `LINEAR`. Se `FDx12IsDeviceLost(dx)` rileva `DXGI_ERROR_DEVICE_REMOVED`, `FDx12Recover(dx)` (chiamata sul thread finestra) ricostruisce D3D12 preservando tutta la scena CPU.',
    inPyBitEngine:
      'Usa `FDx12SetTimeScale(dx, 0.3)` su un colpo critico, `FDx12SetColorSpace(dx, PBE_COLORSPACE_LINEAR)` per illuminazione fisicamente accurata e `FDx12IsDeviceLost`/`FDx12Recover` per resilienza Windows.',
    patterns: [/\bFDx12SetTimeScale\b/, /\bTimeScale\b/i, /\bPBE_COLORSPACE_\w+\b/, /\bFDx12Recover\b/],
  },
  {
    id: 'audio-bus-streaming-spatial',
    term: 'Audio Bus (Mixer), Streaming & Audio Spaziale 2D',
    aliases: ['audio bus', 'mixer', 'streaming audio', 'audio spaziale', 'PBE_AUDIO_BUS_MUSIC', 'FAudioStreamOpen', 'FAudioSetSpatial'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      'I **Bus Audio** (`MASTER`, `MUSIC`, `SFX`, `UI`) sono i 4 cursori di un mixer: abbassi la musica di sottofondo senza abbassare gli effetti sonori! Lo **Streaming** (`FAudioStreamOpen`) riproduce colonne sonore lunghe dal disco senza riempire la RAM, mentre l’**Audio Spaziale 2D** regola volume e bilanciamento destra/sinistra in base alla distanza dal giocatore.',
    technicalNote:
      '`pbe_audio.c` gestisce 4 submix voice XAudio2 (volume `[0.0, 4.0]`), ring-buffer triplo da `3 × 64 KiB` (`192 KiB`/stream) su worker thread Media Foundation `IMFSourceReader`, pitch rigorosamente validato in `[0.0625, 4.0]`, attenuazione spaziale quadratica `(1 - d/max_dist)^2`, fade su thread QPC auto-terminante e recovery automatico (`FAudioIsLost`/`FAudioRecover`).',
    inPyBitEngine:
      'Apri colonne sonore con `FAudioStreamOpen(1, "music.mp3", loop=True, bus=PBE_AUDIO_BUS_MUSIC)`, regola il mixer con `FAudioBusVolume` e posiziona i suoni nel mondo con `FAudioSetSpatial`.',
    patterns: [/\bPBE_AUDIO_BUS_\w+\b/, /\bFAudioStream\w+\b/, /\bFAudioSetSpatial\b/, /\baudio spaziale\b/i],
  },
  {
    id: 'spatial-query-raycast-attach',
    term: 'Spatial Query, Raycast & Gerarchia Parent-Child (`FWorldAttach`)',
    aliases: ['raycast', 'spatial query', 'FWorldRaycast', 'FWorldQueryCircle', 'FWorldAttach', 'parent-child', 'gerarchia'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      'Un **Raycast** lancia un raggio invisibile (linea di vista, laser, mirino) e ti dice esattamente il primo oggetto colpito e a che distanza. Le **Spatial Query** (`QueryCircle`, `QueryRect`) trovano tutti gli oggetti dentro un’area (esplosioni, radar). **Parent-Child (`FWorldAttach`)** incolla un figlio (torretta, spada, barra vita) a un genitore così si muove e ruota insieme a lui!',
    technicalNote:
      'In `pbe_world.c` `WorldRaycast`/`WorldRaycastAll` normalizzano `(dx, dy)` in `double` (`hypot > 1e-12`) e testano intersezione esatta raggio-OBB ruotato escludendo gli oggetti nascosti salvo `PBE_QUERY_INCLUDE_HIDDEN (0x100)`. `FWorldAttach` usa `PBE_ATTACH_ALL (3)` se `flags=0` e blocca l’auto-parenting.',
    inPyBitEngine:
      'Usa `FWorldRaycast(ox, oy, dx, dy, 600.0, PBE_QUERY_ALL)` per linea di vista, `FWorldQueryCircle` per danni ad area e `FWorldAttach`/`FWorldDetach` per equipaggiamenti e torrette.',
    patterns: [/\bFWorldRaycast\w*\b/, /\bFWorldQuery\w+\b/, /\bFWorldAttach\b/, /\braycast\b/i],
  },
  {
    id: 'gamepad-rawmouse-char-dropfile',
    term: 'Gamepad XInput, Raw Mouse, Input Testo (`Char`) & Drag-Drop File',
    aliases: ['gamepad', 'XInput', 'rumble', 'raw mouse', 'FNewCharEvent', 'FNewDropFileEvent', 'FNewWindowCloseEvent'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'PyBitEngine gestisce nativamente fino a 4 **Gamepad Xbox/XInput** (pulsanti, grilletti, stick analogici e vibrazione `Rumble`), **Raw Mouse** (spostamento grezzo del sensore senza accelerazione per telecamere FPS), **Char Event** (caratteri Unicode già composti con accenti per caselle di testo), **Drop File** (trascinare file sulla finestra) e **Window Close** (intercettare la X per chiedere «Vuoi salvare?»).',
    technicalNote:
      'In `pbe_event.c` XInput viene caricato dinamicamente per 4 pad (`0..3`, 6 assi `0..5`, rumble `[0, 1]` → `WORD 0..65535`); `EventRawMouseAdd` registra `RAWINPUTDEVICE` HID Mouse; `EventDropFileAdd` abilita `DragAcceptFiles` via `shell32.dll`; in `PBE_EventWindowClose` (fino a 32 handler) restituire `False` (`0`) annulla `WM_CLOSE`.',
    inPyBitEngine:
      'Registra `FNewGamepadButtonEvent`, `FNewGamepadAxisEvent`, `FGamepadRumble`, `FNewCharEvent`, `FNewDropFileEvent`, `FNewRawMouseEvent` e `FNewWindowCloseEvent`.',
    patterns: [/\bXInput\b/i, /\bFNewGamepad\w+\b/, /\bFNewCharEvent\b/, /\bFNewRawMouseEvent\b/, /\bFNewWindowCloseEvent\b/],
  },
  {
    id: 'scene-tags-video-alignedbuffer',
    term: 'Scene Tags (`FSceneBeginTag`), Video Player & `AlignedBuffer` RAII',
    aliases: ['scene tag', 'FSceneBeginTag', 'FSceneFreeTag', 'FSceneClear', 'FMediaVideoLoad', 'AlignedBuffer', 'RAII'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'I **Scene Tag** ti permettono di etichettare con un numero tutti gli oggetti creati durante un livello (`FSceneBeginTag(1)` … `FSceneEndTag()`) e poi cancellarli tutti in una sola riga al cambio livello (`FSceneFreeTag(1)`), senza tracciare centinaia di ID! **Video Player** riproduce `.mp4` hardware su uno sprite, mentre **`AlignedBuffer`** libera automaticamente la memoria SIMD quando esce da `with`.',
    technicalNote:
      '`FSceneFreeTag(tag)` ignora `tag == 0` (riservato agli oggetti permanenti); `FMediaVideoLoad` carica dinamicamente `mfplat.dll` e `mfreadwrite.dll` decodificando MP4/H.264 in RGBA via `IMFSourceReader`; `FPackAlignedBuffer` passa automaticamente a `VirtualAlloc` da `256 KiB` (`PBE_PACK_VM_THRESHOLD`) restituendo subito le pagine a Windows.',
    inPyBitEngine:
      'Usa `FSceneBeginTag(LVL_1)` / `FSceneFreeTag(LVL_1)` per transizioni istantanee tra livelli, `FMediaVideoLoad` + `FMediaVideoSprite` per cutscene e `with FPackAlignedBuffer(65536) as buf:` per buffer SIMD sicuri.',
    patterns: [/\bFSceneBeginTag\b/, /\bFSceneFreeTag\b/, /\bFSceneClear\b/, /\bFMediaVideo\w+\b/, /\bAlignedBuffer\b/],
  },
];
