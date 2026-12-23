"""
C-source-verified metadata extractor & enricher for PyBitEngine.
Parses verbatim C prototypes directly from public/assets/aistudio/pbe_*.c/.h
and attaches exact native behavior, validation rules, error codes, module
architecture notes, and Italian constant descriptions.
"""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any


C_FN_RE = re.compile(
    r"^(?!static\b|typedef\b|return\b|if\b|while\b|for\b|switch\b|else\b|#)"
    r"((?:const\s+|unsigned\s+|signed\s+|struct\s+)?[A-Za-z_][A-Za-z0-9_]*(?:\s*\*+\s*|\s+))"
    r"([A-Za-z_][A-Za-z0-9_]*)\s*\(([^;{}]*?)\)\s*\{",
    re.M | re.S,
)

H_FN_RE = re.compile(
    r"^(?:PBE_[A-Z0-9_]*API\s+|__declspec\s*\(\s*dllexport\s*\)\s+)"
    r"((?:const\s+|unsigned\s+|signed\s+|struct\s+)?[A-Za-z_][A-Za-z0-9_]*(?:\s*\*+\s*|\s+))"
    r"([A-Za-z_][A-Za-z0-9_]*)\s*\(([^;{}]*?)\)\s*;",
    re.M | re.S,
)

CTYPE_TO_C = {
    "c_int": "int",
    "c_int32": "int32_t",
    "c_int64": "int64_t",
    "c_uint": "uint32_t",
    "c_uint32": "uint32_t",
    "c_uint64": "uint64_t",
    "c_uint8": "uint8_t",
    "c_float": "float",
    "c_double": "double",
    "c_void_p": "void *",
    "c_wchar_p": "const wchar_t *",
    "c_char_p": "const char *",
    "c_ssize_t": "intptr_t",
    "None (void)": "void",
    "POINTER(c_int32)": "const int32_t *",
    "POINTER(c_int64)": "const int64_t *",
    "POINTER(c_uint32)": "const uint32_t *",
    "POINTER(c_uint8)": "uint8_t *",
    "POINTER(c_float)": "const float *",
    "POINTER(c_wchar_p)": "const wchar_t *const *",
    "POINTER(RECT)": "const RECT *",
    "POINTER(POINTER(c_float))": "float **",
    "POINTER(POINTER(c_uint32))": "uint32_t **",
}


def extract_c_prototypes(assets_dir: Path) -> dict[str, dict[str, Any]]:
    """
    Parse all non-static C function definitions and header declarations from pbe_*.c/.h.
    Returns {c_name: {"signature": str, "param_names": list[str], "file": str}}.
    """
    out: dict[str, dict[str, Any]] = {}

    def register(name: str, ret: str, raw_args: str, filename: str) -> None:
        ret_clean = " ".join(ret.split())
        args_clean = " ".join(raw_args.split())
        sig = f"{ret_clean}{name}({args_clean})" if ret_clean.endswith("*") else f"{ret_clean} {name}({args_clean})"
        param_names: list[str] = []
        if args_clean and args_clean != "void":
            for part in args_clean.split(","):
                p = part.strip()
                if not p or p == "void":
                    continue
                # Extract trailing identifier (handling pointer * and array [])
                p = re.sub(r"\[[^\]]*\]$", "", p).strip()
                m = re.search(r"([A-Za-z_][A-Za-z0-9_]*)$", p)
                if m:
                    param_names.append(m.group(1))
        if name not in out:
            out[name] = {
                "signature": sig,
                "param_names": param_names,
                "file": filename,
            }

    for p in sorted(assets_dir.glob("pbe_*.c")):
        txt = p.read_text(encoding="utf-8", errors="ignore")
        clean = re.sub(r"//.*", "", txt)
        clean = re.sub(r"/\*.*?\*/", "", clean, flags=re.S)
        for m in C_FN_RE.finditer(clean):
            register(m.group(2), m.group(1), m.group(3), p.name)

    for p in sorted(assets_dir.glob("pbe_*.h")):
        txt = p.read_text(encoding="utf-8", errors="ignore")
        clean = re.sub(r"//.*", "", txt)
        for m in H_FN_RE.finditer(clean):
            register(m.group(2), m.group(1), m.group(3), p.name)

    return out


def synthesize_c_signature(cname: str, pnames: list[str], argtypes: list[str], restype: str) -> str:
    """Fallback clean C signature for macro-expanded DLL exports (e.g. RectBatch / MediaGif*)."""
    ret_c = CTYPE_TO_C.get(restype, "int32_t")
    if not argtypes:
        return f"{ret_c} {cname}(void)"
    parts = []
    for pn, ct in zip(pnames, argtypes):
        c_t = CTYPE_TO_C.get(ct, "void *")
        if pn.startswith("out") and c_t.startswith("const "):
            c_t = c_t[len("const "):]
        if c_t.endswith("*"):
            parts.append(f"{c_t}{pn}")
        else:
            parts.append(f"{c_t} {pn}")
    return f"{ret_c} {cname}({', '.join(parts)})"


MODULE_ARCHITECTURE_NOTES: dict[str, list[str]] = {
    "PBE_WINDOW": [
        "Attiva automaticamente Per-Monitor DPI Awareness V2 all'avvio della DLL: significa che Windows non ingrandisce né sfoca il gioco sui monitor 4K/laptop con zoom al 125–150%, ma ti consegna sempre i pixel reali e nitidi dello schermo.",
        "FNewWinFlags / NewWinFlags salva e ripristina automaticamente posizione, dimensioni e bordi della finestra quando passi da finestra normale a schermo intero (PBE_GAME_FULLSCREEN) e viceversa.",
        "WindowSetTransparentRects può essere chiamata anche da thread secondari (inoltra la richiesta al thread principale via SendMessageW) e conserva gli angoli arrotondati di Windows 11 finché la barra del titolo è visibile.",
    ],
    "PBE_DX12": [
        "Swapchain a triplo buffering (FRAME_COUNT = 3, latenza configurabile con SetMaxFrameLatency tra 1 e 3): la scheda video prepara i fotogrammi in anticipo per evitare scatti. Tutte le chiamate DX12 vanno fatte dallo stesso thread che ha creato la finestra (il thread principale del programma).",
        "SetFps(0) abilita V-Sync (sincronizza il gioco al refresh del monitor, es. 60 o 144 Hz, eliminando l'immagine 'tagliata' a metà); valori in 1..1000 limitano gli FPS con precisione al microsecondo tramite timer ad alta risoluzione.",
        "4 formati GPU per i Rect (20 byte standard, 32 byte alta precisione HDR, 12 byte compatto e 12 byte SoA per decine di migliaia di particelle) più una griglia procedurale disegnata direttamente in GPU senza inviare dati ogni frame (fino a 32 colori).",
        "Pipeline grafica HDR con luci Point/Spot, ombre morbide 5-tap PCF, riflessi planari su acqua/pavimenti, bagliori Bloom, Tone Mapping Reinhard/ACES, vignettatura e profiler integrato a 15 stadi misurati in nanosecondi.",
    ],
    "PBE_RECT": [
        "Collisioni continue swept-AABB con calcolo del Time-Of-Impact (TOI): invece di controllare solo se due rettangoli si toccano a fine frame, il motore C calcola l'istante esatto dell'impatto lungo il tragitto. Così un personaggio velocissimo non attraversa mai un muro ('tunneling') e scivola fluido lungo la parete.",
        "Ricerca istantanea O(1) degli oggetti per ID numerico e corsie ultra-veloci (RectBorrowRangeXYC / XYFast / SoA) che inviano i dati direttamente alla scheda video senza copie inutili.",
        "Supporta angoli arrotondati nitidi in GPU, bordi cavi o pieni ed estrusione 2.5D (trasforma un rettangolo piatto in un blocco con spessore tramite height, lean_x, shade_front, shade_side e bevel).",
    ],
    "PBE_TEXT": [
        "I caratteri sono disegnati da Windows DirectWrite a 48 px e salvati in un 'atlas SDF' condiviso (una grande immagine interna da 1024 a 4096 px che descrive la forma matematica delle lettere): così puoi ingrandire o rimpicciolire il testo a qualsiasi dimensione mantenendo bordi sempre nitidi, con supporto automatico a 14 font di riserva per emoji e simboli Unicode.",
        "TextSize e TextSizing modificano solo 32 byte in memoria GPU senza ridisegnare le lettere: puoi animare la dimensione di un testo a 144 FPS a costo praticamente zero.",
        "TextCounter / TextCounterAdd aggiornano numeri interi fino a 64 bit direttamente in C usando un segnaposto '{}' (es. 'Punti: {}'), senza creare nuove stringhe Python a ogni frame. TextHide/Show nasconde e mostra il testo ricordando la sua trasparenza originale.",
    ],
    "PBE_SPRITE": [
        "Carica immagini PNG e JPEG tramite WIC (il decoder nativo di Windows) convertendole in RGBA8 premoltiplicato con catena mipmap 2x2: in pratica evita i fastidiosi bordi neri attorno alle immagini trasparenti e mantiene gli sprite puliti anche quando vengono rimpiccioliti (fino a 16384×16384 px).",
        "Le normal map (immagini speciali che indicano alla luce i rilievi 3D di una superficie piatta) devono avere la stessa larghezza e altezza della texture principale dello sprite; passare -1 a SpriteNormalMap la rimuove.",
        "Le immagini caricate al volo passando un percorso file vengono liberate automaticamente quando nessuno sprite le usa più; quelle precaricate con SpriteLoad restano pronte in memoria video finché non chiami SpriteUnload.",
    ],
    "PBE_LINE": [
        "Le curve morbide (Bézier) vengono suddivise automaticamente in piccoli segmenti dritti in base allo zoom (fino a 4 milioni di vertici GPU e 1 milione di punti polilinea), con estremità personalizzabili (BUTT piatta, ROUND tonda, SQUARE quadrata) e giunzioni agli angoli (MITER a punta, ROUND tonda, BEVEL smussata).",
        "Line / FLine capisce da sola cosa disegnare in base a quanti punti le passi: 2 punti = segmento dritto, 3 = curva semplice, 4 = curva a S (Bézier cubica), 5 o più = spezzata continua. I path supportano comandi stile SVG (M sposta, L linea, Q/C curva, Z chiudi).",
        "LineWidgetCollider controlla con precisione geometrica se una linea (es. un laser o una spada) tocca un rettangolo arrotondato, la forma esatta delle lettere di un testo, i pixel non trasparenti di uno sprite o un'altra linea.",
    ],
    "PBE_MEDIA": [
        "Decodifica nativa delle GIF animate tramite Windows WIC con gestione corretta dei fotogrammi sovrapposti (disposal 0/1/2/3), ritardo minimo di 20 ms tra frame e limiti di sicurezza fino a 16384 px, 4096 frame e 256 MB di memoria.",
        "Una GIF animata in scena è a tutti gli effetti uno Sprite: puoi muoverla, ruotarla, colorarla, darle ombre, luci, estrusione 2.5D e collisioni usando tutte le normali funzioni Sprite.",
        "MediaGifUnload rifiuta di scaricare la GIF finché almeno uno sprite animato la sta ancora mostrando; quando rimuovi lo sprite con SpriteRemove, il motore scollega automaticamente il lettore GIF.",
    ],
    "PBE_AUDIO": [
        "Motore audio nativo Windows (XAudio2 + Media Foundation): legge file WAV ad altissima velocità (PCM 8/16/24/32 bit e float, mono o stereo, fino a 512 MB) e decodifica file MP3 in memoria pronta per suonare senza ritardi.",
        "La decodifica degli MP3 avviene senza bloccare l'audio già in riproduzione, convertendoli in PCM a 16 bit.",
        "AudioPlayOneShot crea una nuova 'voce' temporanea ogni volta che la chiami (perfetta per spari, passi o monete che si sovrappongono) e la pulisce da sola alla fine. AudioSetVolume e AudioSetPan invece agiscono sulla traccia avviata con AudioStart (se non l'hai avviata restituiscono errore -9).",
    ],
    "PBE_EVENT": [
        "Tutte le funzioni per aggiungere o rimuovere eventi devono essere chiamate dal thread della finestra (il filo principale del programma, lo stesso dove hai chiamato FWindow), altrimenti restituiscono -6 (PBE_EV_WRONG_THREAD). Ogni evento registrato riceve un ID numerico univoco a 64 bit che non viene mai confuso con vecchi eventi eliminati.",
        "NewKeyEvent gestisce automaticamente sia i tasti specifici (Shift/Ctrl/Alt sinistro o destro) sia quelli generici, e quando cambi finestra con Alt+Tab rilascia i tasti premuti così il personaggio non resta incastrato a camminare da solo.",
        "L'evento MOUSE_DRAG_DROP (trascinamento) scatta solo se sposti il mouse di almeno 4 pixel (così un clic tremolante non viene scambiato per trascinamento). I clic sui widget tengono già conto di zoom e spostamento camera, tranne per l'HUD fisso (PBE_SPACE_HUD).",
    ],
    "PBE_WORLD": [
        "Gestisce in C, automaticamente a ogni fotogramma, movimenti collegati tra oggetti di tipo diverso (Rect, Text, Sprite/GIF, Line): ad esempio una luce o uno scudo che orbita attorno al giocatore, oppure i segmenti del corpo di un serpente che seguono la testa.",
        "Attenzione all'unità di misura: WorldOrbit / FWorldOrbit misurano velocità e angolo in RADIANTI, non in gradi (1.57 rad/s ≈ 90° al secondo; 6.283 rad/s = 1 giro completo al secondo). In Python puoi convertire facilmente con math.radians(gradi).",
        "WorldIntersects controlla se due oggetti qualsiasi (anche di tipo diverso o ruotati) si toccano davvero, usando collisione ruotata esatta (OBB SAT) e la forma reale di linee, testi e pixel non trasparenti degli sprite.",
    ],
    "PBE_PACK": [
        "Libreria C pura senza stato interno e sicura da usare anche su più thread: serve a riempire velocemente blocchi di memoria (buffer) con migliaia di coordinate o colori prima di inviarli in blocco alla GPU.",
        "PackOffsetXY sceglie automaticamente le istruzioni veloci del tuo processore (SIMD: AVX-512, AVX2 o SSE2) per spostare migliaia di punti contemporaneamente. PackTileDirect scrive i dati in sola scrittura per la memoria video DX12.",
        "Attenzione all'unità di misura: in PackCircle, PackCircleXY e PackRainbow gli angoli e i colori arcobaleno si esprimono in GIRI completi ('turns': 1.0 = un giro intero da 360°, 0.5 = mezzo giro). Il generatore casuale PCG32 è ripetibile se passi seed diverso da 0.",
    ],
    "PBE_COMMON": [
        "Modulo Python di supporto condiviso da tutta la libreria: raccoglie le costanti globali (codici errore PBE_ERR_*, maschere dati PBE_DATA_*, materiali LIT/UNLIT, spazi WORLD/HUD) e funzioni helper per preparare array di numeri.",
        "Gli helper pack_* accettano normali liste Python oppure buffer contigui (come array o NumPy) senza copiare inutilmente i dati in memoria, producendo array pronti per le DLL C.",
    ],
}


def get_native_c_metadata(
    name: str,
    c_export: str | None,
    module_id: str,
    is_normal: bool,
    c_protos: dict[str, dict[str, Any]],
    argtypes: list[str] | None = None,
    pnames: list[str] | None = None,
    restype: str | None = None,
) -> dict[str, Any]:
    """Build C-source-verified cSignature, nativeBehavior, validationRules, and errorCodes with plain-Italian explanations."""
    base = name[1:] if (is_normal and name.startswith("F") and len(name) > 1 and name[1].isupper()) else name
    lookup_key = c_export or base

    # 1. Exact C Signature
    c_sig: str | None = None
    if lookup_key in c_protos:
        c_sig = c_protos[lookup_key]["signature"]
    elif lookup_key.startswith("MediaGif"):
        sp_key = "Sprite" + lookup_key[len("MediaGif"):]
        if sp_key in c_protos:
            c_sig = c_protos[sp_key]["signature"].replace(sp_key, lookup_key, 1) + "  /* delega a " + sp_key + " */"
    if not c_sig and c_export and argtypes is not None and pnames is not None:
        c_sig = synthesize_c_signature(c_export, pnames, argtypes, restype or "c_int32")

    rules: list[str] = []
    errors: list[str] = []
    behavior = ""

    # 2. Specific high-precision function overrides verified directly from .c files (exact tech spec + beginner clarity)
    if base == "Dx12SetBloom":
        behavior = "Attiva e regola il bagliore luminoso (Bloom HDR) in GPU: prende solo i pixel più luminosi della soglia `threshold`, li ammorbidisce (`soft_knee`) e li sfoca attorno (`radius`) per far risplendere neon, laser e magie."
        rules = [
            "Thread safety: chiama questa funzione solo dal thread principale che ha creato la finestra (cioè normalmente nel codice principale o dentro le callback di gioco, non dentro un `threading.Thread` separato).",
            "Intervalli ammessi: `threshold >= 0.0` (soglia di luminosità), `intensity >= 0.0` (forza del bagliore), `radius` tra `> 0.0` e `8.0` (ampiezza), `soft_knee` tra `0.0` e `1.0` (transizione morbida).",
            "Tutti i numeri decimali (`float`) devono essere numeri normali e finiti: non passare valori matematici non validi come `NaN` (risultato indeterminato) o `Inf` (infinito, es. da divisione per zero).",
        ]
        errors = [
            "`0` (`PBE_OK`): tutto riuscito, il Bloom è stato configurato.",
            "`-5` (`PBE_ERR_INVALID_ARG`): almeno un valore è fuori intervallo (es. `radius <= 0` o `> 8`) oppure non è un numero valido (`NaN`/`Inf`).",
            "`ERROR_INVALID_THREAD_ID`: errore di thread — hai chiamato la funzione da un thread secondario invece che dal thread della finestra.",
        ]
    elif base == "Dx12SetToneMapping":
        behavior = "Sceglie come il motore comprime le luci molto intense (HDR) dentro i colori visibili dal monitor (Tone Mapping): evita che una luce forte diventi una macchia bianca piatta, mantenendo colori ricchi stile cinema (`PBE_TONEMAP_ACES`)."
        rules = [
            "`mode` accetta solo: `0` (`PBE_TONEMAP_NONE`, spento), `1` (`PBE_TONEMAP_REINHARD`, morbido) o `2` (`PBE_TONEMAP_ACES`, consigliato).",
            "`exposure` (esposizione/luminosità generale) deve essere strettamente maggiore di `0.0` e un numero finito (es. `1.0` è il valore neutro).",
            "Thread safety: chiamare solo dal thread principale che ha creato la finestra.",
        ]
        errors = [
            "`0` (`PBE_OK`): operazione riuscita.",
            "`-5` (`PBE_ERR_INVALID_ARG`): `mode` non è 0, 1 o 2, oppure `exposure <= 0`.",
        ]
    elif base == "Dx12SetShadows":
        behavior = "Accende o spegne le ombre dinamiche 2D proiettate dalle luci: con `softness == 0` l'ombra ha contorni netti (1 campione GPU), con `softness > 0` viene sfumata con filtro morbido PCF a 5 campioni."
        rules = [
            "`softness` deve essere compreso tra `0.0` e `64.0` pixel (`0.0` = ombra netta e tagliente; `4.0–10.0` = ombra morbida naturale).",
            "Thread safety: chiamare solo dal thread principale che ha creato la finestra.",
        ]
        errors = [
            "`0` (`PBE_OK`): impostazione ombre applicata.",
            "`-5` (`PBE_ERR_INVALID_ARG`): `softness` è negativo o maggiore di `64.0`.",
        ]
    elif base in ("Dx12ShadowBlockerLineAttach", "Dx12ShadowBlockerAlphaAttach"):
        behavior = "Trasforma automaticamente una Linea o uno Sprite trasparente in un ostacolo che proietta ombra (occlusore), seguendo la forma reale della linea o i pixel non trasparenti dell'immagine."
        rules = [
            "`threshold` (soglia di trasparenza) è un intero tra `1` e `255` (default `128` in NORMAL): i pixel con opacità superiore a questo numero bloccano la luce e fanno ombra.",
            "`target_id` deve essere l'ID di una Linea o di uno Sprite già creati in precedenza.",
        ]
        errors = [
            "`0` (`PBE_OK`): ostacolo d'ombra collegato correttamente.",
            "`-3` (`PBE_ERR_NOT_FOUND`): non esiste alcun oggetto con quel `target_id` (crealo prima di agganciare l'ombra).",
            "`-5` (`PBE_ERR_INVALID_ARG`): `threshold` è fuori dall'intervallo `1..255`.",
        ]
    elif base in ("Dx12PlanarReflectionRect", "Dx12PlanarReflectionPanel", "Dx12PlanarReflectionPanelAttach", "Dx12PlanarReflectionAttach", "Dx12SetPlanarReflection"):
        behavior = "Crea o aggiorna uno specchio / superficie d'acqua riflettente in GPU: ribalta ciò che sta sopra l'acqua con trasparenza (`opacity`), sfumatura progressiva (`fade_distance`), sfocatura (`blur`) e tinta colore."
        rules = [
            "Intervalli ammessi: `opacity` tra `0.0` (invisibile) e `1.0` (specchio pieno), `fade_distance >= 0.0`, `blur >= 0.0`, `tint_r/g/b >= 0.0`.",
            "In `PanelAttach`, i punti `u0, v0, u1, v1` sono coordinate relative all'oggetto agganciato (es. `0.0` = bordo iniziale, `1.0` = bordo finale, ammesse tra `-16.0` e `16.0`), non pixel dello schermo.",
            "`depth > 0.0` indica quanto in profondità (in pixel) si estende il riflesso nei pannelli inclinati.",
        ]
        errors = [
            "`0` (`PBE_OK`): superficie riflettente configurata.",
            "`-5` (`PBE_ERR_INVALID_ARG`): uno dei parametri è negativo o fuori intervallo valido.",
        ]
    elif base == "Dx12SetFps":
        behavior = "Regola a quanti fotogrammi al secondo (FPS) gira il gioco: `0` attiva il V-Sync (si adatta agli Hz del monitor senza 'tagli' sull'immagine), mentre `1..1000` blocca il gioco esattamente al limite scelto con timer di precisione."
        rules = [
            "`fps` deve essere `0` (attiva V-Sync) oppure un numero intero tra `1` e `1000` (es. `60` o `120`).",
            "Thread safety: chiamare solo dal thread principale che ha creato la finestra.",
        ]
        errors = [
            "`0` (`PBE_OK`): limite FPS aggiornato.",
            "`-5` (`PBE_ERR_INVALID_ARG`): `fps` negativo o superiore a `1000`.",
        ]
    elif base == "Dx12SetMaxFrameLatency":
        behavior = "Decide quanti fotogrammi la scheda video può accodare in anticipo (da 1 a 3): `1` dà la risposta ai comandi più immediata possibile, `2–3` rende il gioco più fluido se la GPU ha piccoli picchi di lavoro."
        rules = [
            "`frames` deve essere un numero intero `1`, `2` oppure `3`.",
            "Va chiamata PRIMA di avviare `FDx12Loop` (non mentre il loop sta già girando) e dal thread principale della finestra.",
        ]
        errors = [
            "`0` (`PBE_OK`): latenza frame aggiornata.",
            "`-5` (`PBE_ERR_INVALID_ARG`): valore diverso da `1..3` oppure loop già in esecuzione.",
        ]
    elif base == "Dx12SetRectFormat":
        behavior = "Sceglie come i rettangoli vengono salvati in memoria GPU: `0` = standard 20 byte (adatto al 99% dei giochi), `1` = 32 byte HDR alta precisione, `2` = 12 byte compatto (tutti uguali), `3` = 12 byte SoA ultra-veloce per 100.000 particelle."
        rules = [
            "Va chiamata a scena Rect vuota (subito dopo `FDx12Init`, prima di creare qualsiasi `FRect`).",
            "`format` deve essere una delle 4 costanti `0`, `1`, `2` o `3` (`PBE_RECT_GPU_*`).",
        ]
        errors = [
            "`0` (`PBE_OK`): formato GPU attivato.",
            "`-5` (`PBE_ERR_INVALID_ARG`): numero formato sconosciuto oppure hai già creato dei rettangoli prima di chiamarla.",
        ]
    elif base in ("Dx12SetProceduralGrid", "Dx12DrawProceduralGrid"):
        behavior = "Disegna una griglia colorata (scacchiera/mappa a celle) direttamente nella scheda video senza creare singoli rettangoli né inviare dati ogni frame, usando una tavolozza fino a 32 colori."
        rules = [
            "La scena Rect deve essere vuota prima di `Dx12SetProceduralGrid`.",
            "`n_colors` tra `1` e `32`; `cols > 0`, `tile_w > 0`, `tile_h > 0` (almeno 1 colonna e celle di dimensione positiva).",
        ]
        errors = [
            "`0` (`PBE_OK`): griglia configurata/disegnata.",
            "`-5` (`PBE_ERR_INVALID_ARG`): parametri nulli, negativi o più di 32 colori.",
        ]
    elif base == "Dx12CameraFollow":
        behavior = "Fa seguire automaticamente un personaggio dalla camera 2D: con `smooth == 0` la camera resta inchiodata al personaggio, con `smooth > 0` lo insegue con un movimento elastico morbido uguale sia a 60 Hz sia a 240 Hz."
        rules = [
            "`smooth >= 0.0`: `0.0` = aggancio rigido immediato; `6.0–12.0` = inseguimento fluido consigliato per platformer e action.",
            "Thread safety: chiamare solo dal thread principale che ha creato la finestra.",
        ]
        errors = [
            "`0` (`PBE_OK`): bersaglio camera impostato.",
            "`-5` (`PBE_ERR_INVALID_ARG`): `smooth` negativo o tipo oggetto (`PBE_WORLD_*`) non valido.",
        ]
    elif base == "Dx12ProfileNs":
        behavior = "Legge quanto tempo (in nanosecondi: 1 milione di ns = 1 millisecondo) ha impiegato una specifica fase del motore nell'ultimo fotogramma, per capire cosa rallenta il gioco."
        rules = [
            "Devi prima accendere il profiler con `FDx12SetProfiling(dx, True)` (di default è spento per non consumare risorse).",
            "`stage` deve essere una costante `PBE_PROFILE_*` compresa tra `0` e `14`.",
        ]
        errors = [
            "Intero `>= 0` (nanosecondi): durata misurata (restituisce `0` se il profiler è spento o lo stadio non esiste).",
        ]
    elif base == "Dx12Screenshot":
        behavior = "Cattura un'istantanea esatta dei pixel disegnati dalla scheda video DX12 (senza catturare altre finestre sopra). In modalità MAX puoi passare `out_rgba=None` prima volta per sapere quanti byte allocare."
        rules = [
            "Chiama dal thread principale della finestra solo dopo che almeno un fotogramma è stato disegnato.",
            "In modalità MAX, il buffer `out_rgba` deve contenere almeno `larghezza * altezza * 4` byte (4 byte per pixel: Rosso, Verde, Blu, Alpha).",
        ]
        errors = [
            "`0` o tupla `(w, h, bytes)`: screenshot catturato con successo.",
            "Valore `< 0` o `None`: lettura fallita o buffer troppo piccolo.",
        ]
    elif base in ("WorldOrbit", "WorldOrbitBatch"):
        behavior = "Fa girare in cerchio un oggetto attorno al centro di un altro oggetto in modo automatico in C (funziona tra qualsiasi combinazione di Rect, Text, Sprite/GIF e Line, es. uno scudo attorno all'eroe)."
        rules = [
            "ATTENZIONE UNITA' DI MISURA: `speed` è in RADIANTI al secondo, NON in gradi! (`1.57` ≈ un quarto di giro/s = 90°/s, `6.283` = 1 giro intero/s). Usa `math.radians(90)` se pensi in gradi.",
            "`phase` è l'angolo di partenza in RADIANTI (`0.0` = a destra del bersaglio, `3.14159` = a sinistra).",
            "`radius >= 0.0` (distanza in pixel dal centro); entrambi gli oggetti devono già essere stati creati.",
        ]
        errors = [
            "`0` (`PBE_OK`) o numero di orbite applicate nei batch: successo.",
            "`-3` (`PBE_ERR_NOT_FOUND`): uno dei due ID non esiste ancora in scena.",
            "`-5` (`PBE_ERR_INVALID_ARG`): tipo oggetto non valido o `radius < 0`.",
        ]
    elif base in ("WorldChainCreate", "WorldChainAppend", "WorldChainAppendBatch"):
        behavior = "Collega una fila di oggetti dietro a una 'testa' (come il corpo di un serpente, una coda o un trenino): tu muovi solo la testa e il motore C trascina ogni segmento dietro lungo la stessa scia a distanza costante."
        rules = [
            "`spacing > 0.0` (distanza in pixel tra un segmento e il successivo, numero finito).",
            "Sia la testa (`head_id`) sia tutti i segmenti (`segment_ids`) devono già essere stati creati prima di formare la catena.",
        ]
        errors = [
            "`0` (`PBE_OK`): catena creata o estesa.",
            "`-2` (`PBE_ERR_DUPLICATE_ID`): esiste già una catena con lo stesso `chain_id`.",
            "`-3` (`PBE_ERR_NOT_FOUND`): la testa o uno dei segmenti non esiste nella scena indicata.",
        ]
    elif base == "WorldIntersects":
        behavior = "Controlla subito se due oggetti qualsiasi (anche di tipo diverso, es. un Rect contro uno Sprite o un laser Line contro un Testo) si stanno toccando, tenendo conto di rotazioni e pixel trasparenti."
        rules = [
            "`threshold` tra `1` e `255` (default `128`): per Sprite e Testi, considera 'solidi' solo i pixel con opacità superiore a questo valore (ignora le parti trasparenti).",
            "`kind_a` e `kind_b` indicano il tipo dei due oggetti: `0` (`PBE_WORLD_RECT`), `1` (`PBE_WORLD_TEXT`), `2` (`PBE_WORLD_SPRITE`), `3` (`PBE_WORLD_LINE`).",
        ]
        errors = [
            "`1` (True): i due oggetti SI TOCCANO in questo momento.",
            "`0` (False): i due oggetti NON si toccano.",
            "Numero `< 0`: errore (`-3` = uno degli ID non esiste; `-5` = tipo o soglia non validi).",
        ]
    elif base in ("TextCounter", "TextCounterBatch"):
        behavior = "Trasforma un testo in un contatore numerico velocissimo gestito in C (es. punteggio, monete, timer): quando aggiungi punti non devi ricostruire stringhe in Python."
        rules = [
            "La stringa di formato DEVE contenere esattamente una coppia di graffe `{}` (es. `'Punti: {}'` o `'{} HP'`), dove il motore inserirà automaticamente il numero.",
            "Il numero interno è un intero a 64 bit (`int64_t`: arriva fino a 9 miliardi di miliardi) con protezione automatica contro gli overflow.",
        ]
        errors = [
            "`0` (`PBE_OK`): contatore attivato sul testo.",
            "`-3` (`PBE_ERR_NOT_FOUND`): non esiste alcun `FText` con quell'ID (crealo prima con `FText`).",
            "`-5` (`PBE_ERR_INVALID_ARG`): hai dimenticato `{}` nella stringa formato oppure ne hai messi più di uno.",
        ]
    elif base in ("TextSize", "TextSizing", "TextSizeBatch", "TextSizingBatch"):
        behavior = "Cambia la grandezza di un testo istantaneamente in GPU (aggiorna solo 32 byte grazie al font SDF a 48 px): il testo resta sempre nitido senza dover ricaricare il font."
        rules = [
            "`size > 0.0` e numero finito (altezza del carattere in pixel, es. `24.0`).",
        ]
        errors = [
            "`0` (`PBE_OK`) o conteggio aggiornato: dimensione modificata.",
            "`-3` (`PBE_ERR_NOT_FOUND`): nessun testo trovato con quell'ID.",
        ]
    elif base in ("TextHide", "TextShow", "TextHideBatch", "TextShowBatch"):
        behavior = "Nasconde o rimostra un testo senza cancellarlo: salva automaticamente la sua trasparenza originale e continua a eseguire eventuali animazioni o collisioni in background."
        rules = [
            "L'ID passato deve appartenere a un testo già creato con `FText` / `Text`.",
        ]
        errors = [
            "`0` (`PBE_OK`) o conteggio aggiornato: visibilità cambiata.",
            "`-3` (`PBE_ERR_NOT_FOUND`): testo inesistente.",
        ]
    elif base in ("AudioLoadWav", "AudioLoadMp3"):
        behavior = (
            "Carica un file audio `.wav` in memoria (fino a 512 MB, mono o stereo) pronto per essere suonato con ritardo quasi nullo tramite XAudio2."
            if base == "AudioLoadWav"
            else "Legge e decodifica un file `.mp3` (tramite Windows Media Foundation) trasformandolo in audio pronto da riprodurre su XAudio2 senza rallentare il gioco."
        )
        rules = [
            "Chiama `FAudioInit()` una volta all'avvio del gioco PRIMA di caricare qualsiasi suono.",
            "Passa un percorso file esistente e leggibile (es. `'assets/salto.wav'`; supporta anche accenti e caratteri Unicode).",
        ]
        errors = [
            "Numero `>= 0` (`track_id`): successo! Salva questo numero in una variabile e usalo in `FAudioStart` o `FAudioPlayOneShot`.",
            "`-7` (`PBE_AUDIO_ERR_DEVICE`): motore audio non inizializzato (hai dimenticato `FAudioInit()`?) o nessuna scheda audio trovata.",
            "`-8` (`PBE_AUDIO_ERR_DECODE`): file non trovato, percorso errato o file audio danneggiato/non supportato.",
        ]
    elif base in ("AudioSetVolume", "AudioSetPan"):
        behavior = "Cambia in diretta il volume o il bilanciamento sinistra/destra (pan) della musica/suono principale in riproduzione."
        rules = [
            "Funziona solo su una traccia avviata con `FAudioStart` (non modifica gli effetti brevi lanciati con `FAudioPlayOneShot`).",
            "`volume` deve stare tra `0.0` (muto) e `1.0` (volume massimo)." if base == "AudioSetVolume" else "`pan` deve stare tra `-1.0` (tutto a sinistra), `0.0` (centro) e `+1.0` (tutto a destra).",
        ]
        errors = [
            "`0` (`PBE_OK`): regolazione applicata.",
            "`-9` (`PBE_AUDIO_ERR_STATE`): la traccia non è attualmente in riproduzione (avviala prima con `FAudioStart`).",
            "`-5` (`PBE_ERR_INVALID_ARG`): valore fuori intervallo.",
        ]
    elif base == "AudioPlayOneShot":
        behavior = "Riproduce subito un effetto sonoro breve (es. salto, moneta, sparo): se la chiami più volte di fila, i suoni si sovrappongono naturalmente e il motore libera da solo le voci quando finiscono."
        rules = [
            "`volume` tra `0.0` (muto) e `1.0` (massimo); `pan` tra `-1.0` (sinistra), `0.0` (centro) e `+1.0` (destra).",
            "`track_id` deve essere il numero `>= 0` restituito da `FAudioLoadWav` o `FAudioLoadMp3`.",
        ]
        errors = [
            "`0` (`PBE_OK`): suono avviato.",
            "`-3` (`PBE_ERR_NOT_FOUND`): `track_id` inesistente o già scaricato.",
            "`-7` (`PBE_AUDIO_ERR_DEVICE`): audio non inizializzato (`FAudioInit()` mancante).",
        ]
    elif base in ("AudioStart",):
        behavior = "Avvia la riproduzione della traccia audio principale (ideale per musiche di sottofondo o loop continui). Con `loop=True` (o `1`) riparte all'infinito."
        rules = [
            "`loop`: `True`/`False` in NORMAL (`1` = infinito, `0` = una sola volta in MAX).",
            "`FAudioInit()` deve essere già stato chiamato all'avvio.",
        ]
        errors = [
            "`0` (`PBE_OK`): musica/traccia avviata.",
            "`-3` (`PBE_ERR_NOT_FOUND`): `track_id` inesistente.",
            "`-7` (`PBE_AUDIO_ERR_DEVICE`): motore audio non avviato.",
        ]
    elif base in ("PackCircle", "PackCircleXY", "PackRainbow"):
        behavior = "Genera in C decine di migliaia di punti lungo un cerchio/ellisse oppure una sequenza di colori arcobaleno, scrivendoli direttamente in un blocco di memoria (buffer) pronto per la GPU."
        rules = [
            "ATTENZIONE UNITA' DI MISURA: angoli e tinte sono in GIRI completi (`turns`), NON in gradi! `1.0` = un giro intero (360°), `0.5` = mezzo giro (180°), `0.25` = un quarto di giro (90°).",
            "In modalità MAX, il buffer `out` creato con `New*` deve essere grande abbastanza da contenere tutti i `count` elementi (altrimenti rischi crash di memoria).",
        ]
        errors = [
            "`0` (`PBE_OK`): buffer riempito con successo.",
            "`-5` (`PBE_ERR_INVALID_ARG`): buffer nullo (`None`) o parametri numerici non validi.",
        ]
    elif base == "PackOffsetXY":
        behavior = "Sposta migliaia di coordinate `(x, y)` tutte insieme sommando `(offset_x, offset_y)`, sfruttando automaticamente le istruzioni veloci SIMD della tua CPU (AVX-512, AVX2 o SSE2)."
        rules = [
            "I 4 buffer (`base_x`, `base_y`, `out_x`, `out_y`) devono contenere almeno `count` float32 contigui (puoi passare lo stesso buffer in ingresso e in uscita per aggiornare sul posto).",
        ]
        errors = [
            "`0` (`PBE_OK`): tutte le coordinate spostate.",
            "`-5` (`PBE_ERR_INVALID_ARG`): almeno un buffer è nullo (`None`).",
        ]
    elif base == "PackTileDirect":
        behavior = "Ripete velocemente un piccolo blocco di byte (es. un motivo di colori) dentro la memoria di upload DX12 in modalità sola scrittura, evitando rallentamenti hardware."
        rules = [
            "`src_bytes > 0` e `n_src > 0` (almeno 1 elemento valido da copiare).",
            "Non leggere indietro i dati dal buffer GPU di destinazione (è memoria 'write-combined' ottimizzata solo per scrivere).",
        ]
        errors = [
            "`0` (`PBE_OK`): copia completata.",
            "`-5` (`PBE_ERR_INVALID_ARG`): puntatore nullo o dimensione pari a zero.",
        ]
    elif base in ("RectCollider", "RectColliderStatic", "RectColliderBatch", "RectColliderStaticBatch"):
        behavior = (
            "Attiva una collisione solida contro un ostacolo fermo (es. muro o pavimento): grazie al calcolo continuo swept-AABB (Time-Of-Impact), il personaggio non può attraversare il muro nemmeno ad altissima velocità e scivola fluido lungo la parete."
            if "Static" in base
            else "Attiva una collisione continua (swept-AABB) tra due rettangoli che possono entrambi muoversi: ferma solo la direzione dell'urto senza bloccare lo scorrimento e chiama la tua funzione Python quando si toccano."
        )
        rules = [
            "Entrambi gli ID devono appartenere a rettangoli già creati con `FRect` / `Rect`.",
            "Se rimuovi un rettangolo durante il gioco (es. una moneta raccolta), ferma prima il collider con `FRectColliderStop(a, b)` o usa un flag booleano nella callback per evitare doppi scatti.",
        ]
        errors = [
            "`0` (`PBE_OK`) o numero di collisioni registrate: successo.",
            "`-3` (`PBE_ERR_NOT_FOUND`): uno dei due ID non esiste in scena.",
            "`-5` (`PBE_ERR_INVALID_ARG`): hai passato lo stesso ID due volte (`id == collider_id`) oppure una callback non valida.",
        ]
    elif base == "SpriteNormalMap":
        behavior = "Collega una 'normal map' (immagine RGB che simula piccoli rilievi 3D come mattoni o armature) a uno Sprite illuminato: quando una luce si muove vicino, lo sprite reagisce mostrando profondità realistica."
        rules = [
            "La normal map deve avere esattamente la stessa larghezza e altezza in pixel della texture principale dello Sprite.",
            "Passa `normal_map_id = -1` (o qualsiasi numero negativo) per scollegare e togliere la normal map.",
        ]
        errors = [
            "`0` (`PBE_OK`): normal map collegata o scollegata.",
            "`-3` (`PBE_ERR_NOT_FOUND`): Sprite o normal map inesistente.",
            "`-5` (`PBE_ERR_INVALID_ARG`): le dimensioni della normal map non coincidono con quelle della texture dello Sprite.",
        ]
    elif base in ("LineDash", "LineGradient", "LineStyle", "LineWidgetCollider"):
        if base == "LineDash":
            behavior = "Rende una linea tratteggiata alternando tratti pieni e spazi vuoti lungo il suo percorso (es. `[16.0, 8.0]` = 16 px disegnati, 8 px vuoti)."
            rules = [
                "Massimo `256` valori nella lista del pattern; tutti i numeri devono essere `>= 0` e la loro somma deve essere `> 0.0001`.",
            ]
            errors = [
                "`0` (`PBE_OK`): tratteggio applicato.",
                "`-5` (`PBE_ERR_INVALID_ARG`): lista vuota, più di 256 elementi o somma troppo vicina a zero.",
            ]
        elif base == "LineGradient":
            behavior = "Colora una linea con una sfumatura morbida tra 2 o più colori lungo il percorso (`t = 0.0` è l'inizio della linea, `t = 1.0` è la fine)."
            rules = [
                "Passa da `2` a `256` tappe colore con posizioni `t` in ordine crescente tra `0.0` e `1.0` (es. `[0.0, 0.5, 1.0]`).",
            ]
            errors = [
                "`0` (`PBE_OK`): gradiente applicato.",
                "`-5` (`PBE_ERR_INVALID_ARG`): meno di 2 colori, più di 256 o valori `t` non in ordine crescente.",
            ]
        elif base == "LineStyle":
            behavior = "Sceglie la forma delle punte finali della linea (`cap`: piatta, arrotondata o quadrata) e degli angoli tra due segmenti (`join`: a punta, arrotondati o smussati)."
            rules = [
                "`cap` tra `0` (`BUTT`), `1` (`ROUND`), `2` (`SQUARE`); `join` tra `0` (`MITER`), `1` (`ROUND`), `2` (`BEVEL`).",
                "`miter_limit` tra `1.0` e `1000.0` (default `4.0`: evita che gli angoli molto stretti creino punte esageratamente lunghe).",
            ]
            errors = [
                "`0` (`PBE_OK`): stile aggiornato.",
                "`-5` (`PBE_ERR_INVALID_ARG`): valore stile sconosciuto o `miter_limit` fuori intervallo.",
            ]
        else:
            behavior = "Controlla la collisione esatta tra una Linea (es. un raggio laser o una fendente) e un qualsiasi altro elemento del gioco (Rect, Text, Sprite/GIF o un'altra Line), rispettando le parti trasparenti."
            rules = [
                "`threshold` tra `1` e `255` (default `128`): soglia di opacità per ignorare i pixel trasparenti di Sprite e Testi.",
                "`kind` indica il tipo dell'altro oggetto: `0=Rect`, `1=Text`, `2=Sprite/GIF`, `3=Line`.",
            ]
            errors = [
                "`0` (`PBE_OK`): collisione registrata.",
                "`-3` (`PBE_ERR_NOT_FOUND`): uno dei due oggetti non esiste.",
                "`-5` (`PBE_ERR_INVALID_ARG`): tipo oggetto o soglia non validi.",
            ]
    elif base in ("MediaGifLoad", "MediaGifSprite", "MediaGifUnload", "MediaGifSpeed"):
        if base == "MediaGifUnload":
            behavior = "Libera dalla memoria RAM i fotogrammi di una GIF animata, ma solo quando nessuno sprite animato sullo schermo la sta più usando."
            rules = [
                "Rimuovi prima tutti gli sprite che mostrano questa GIF (con `FSpriteRemove`), poi chiama `FMediaGifUnload`.",
            ]
            errors = [
                "`0` (`PBE_OK`): memoria GIF liberata.",
                "`-3` (`PBE_ERR_NOT_FOUND`): `asset_id` inesistente.",
                "`-5` (`PBE_ERR_INVALID_ARG`): c'è ancora almeno uno sprite in scena che usa questa GIF.",
            ]
        elif base == "MediaGifSpeed":
            behavior = "Accelera o rallenta la riproduzione di una GIF animata (es. `2.0` = doppia velocità, `0.5` = metà velocità), rispettando un tempo minimo di 20 ms tra un fotogramma e l'altro."
            rules = [
                "`speed` deve essere maggiore di `0.0` e minore o uguale a `10000.0`.",
            ]
            errors = [
                "`0` (`PBE_OK`): velocità GIF aggiornata.",
                "`-5` (`PBE_ERR_INVALID_ARG`): `speed <= 0` o superiore a `10000`.",
            ]
        else:
            behavior = "Carica i fotogrammi di una GIF animata tramite Windows WIC e li mostra come uno Sprite animato (limiti massimi: 16384×16384 px, 4096 frame, 256 MB)."
            rules = [
                "`loop_limit == 0` ripete la GIF all'infinito; `speed` in `(0.0, 10000.0]`.",
                "Passando `w = -1.0` e `h = -1.0` (`SPRITE_AUTO_SIZE`), lo sprite prende automaticamente le dimensioni originali della GIF.",
            ]
            errors = [
                "`>= 0` o `0` (`PBE_OK`): GIF caricata o sprite creato con successo.",
                "`-4` (`PBE_ERR_OUT_OF_MEMORY`): GIF troppo pesante (oltre 256 MB o oltre 4096 frame).",
                "`-5` (`PBE_ERR_INVALID_ARG`): file non trovato o parametro non valido.",
            ]
    elif base == "WindowSetTransparentRects":
        behavior = "Ritaglia dei 'buchi' trasparenti dentro la finestra del gioco lasciando vedere e cliccare il desktop di Windows sotto; funziona anche se chiamata da thread secondari."
        rules = [
            "Ogni rettangolo `(left, top, right, bottom)` usa pixel dell'area interna (client) con `right > left` e `bottom > top`.",
            "Passare una lista vuota `[]` (o `count == 0` in MAX) richiude tutti i buchi e ripristina la finestra normale (mantenendo gli angoli arrotondati di Windows 11).",
        ]
        errors = [
            "`0` (`PBE_OK`): ritagli aggiornati.",
            "`-5` (`PBE_ERR_INVALID_ARG`): handle finestra (`HWND`) non valido o coordinate invertite.",
        ]

    # 3. Module-level intelligent defaults (ALL technical terms explained clearly for beginners!)
    if not behavior:
        if module_id == "PBE_WINDOW":
            behavior = "Comanda direttamente Windows tramite `pbe_window.dll` per creare, spostare, ridimensionare o stilizzare la finestra del gioco. Attiva in automatico il supporto DPI v2 (niente sfocature su schermi 4K/laptop)."
            rules = [
                "Handle finestra (`HWND`): quando crei una finestra con `win = FWindow(...)`, la variabile `win` contiene l'HWND — cioè il 'numero identificativo' che Windows assegna a quella finestra. Passa sempre quel `win` alle altre funzioni finestra e non usarlo più dopo averla chiusa.",
                "Area client (`PBE_CLIENTSIZE`): l'area client è lo spazio interno effettivo dove viene disegnato il gioco, ESCLUDENDO la barra del titolo e i bordi di Windows. Quando `PBE_CLIENTSIZE` è attivo (già incluso in `PBE_WINDOWED`), scrivere `1280, 720` ti dà esattamente 1280×720 pixel disegnabili.",
                "Thread safety (thread della finestra): chiama le funzioni finestra dal codice principale del gioco (lo stesso thread che ha creato `win`), non da thread paralleli separati.",
            ]
            errors = [
                "Successo: `FWindow`/`Window` restituiscono l'handle `HWND` (un numero intero diverso da `0` da salvare nella variabile `win`); le funzioni di modifica (sposta, ridimensiona, cambia titolo/stili) restituiscono `0` (`PBE_OK`, cioè 'tutto ok').",
                "Fallimento: `0` o `None` (in C `NULL`, cioè 'nessuna finestra creata') se la creazione fallisce, oppure un numero negativo (es. `-5` parametro errato) se Windows rifiuta l'operazione. Controlla sempre che `win` sia valido prima di passare a `FDx12Init(win)`.",
            ]
        elif module_id == "PBE_DX12":
            behavior = "Controlla la scheda video tramite DirectX 12 (`pbe_dx12.dll`, con triplo buffering fluido a 3 fotogrammi) per camera, luci, ombre, post-processing e ciclo di disegno nativo senza rallentare Python."
            rules = [
                "Contesto `dx` valido: passa sempre la variabile `dx` restituita da `dx = FDx12Init(win, ...)` e non usarla più dopo `FDx12Free(dx)`.",
                "Thread safety: tutte le chiamate DX12 vanno eseguite sullo stesso thread principale che ha creato la finestra (cioè nel flusso normale del programma o dentro le callback degli eventi, mai da un `threading.Thread` esterno).",
            ]
            errors = [
                "`0` (`PBE_OK`): operazione riuscita (oppure l'handle `dx` valido per `FDx12Init`, o `True`/`1` per funzioni di stato come `FDx12Alive`).",
                "`-5` (`PBE_ERR_INVALID_ARG`): contesto `dx` nullo (`None`) oppure un parametro è fuori dai limiti ammessi o `NaN`.",
                "`ERROR_INVALID_THREAD_ID`: errore di thread — la funzione è stata chiamata da un thread diverso da quello che ha creato la finestra.",
            ]
        elif module_id == "PBE_RECT":
            behavior = "Crea o aggiorna rettangoli gestiti nativamente in C (`pbe_rect.dll`) con accesso istantaneo per ID e invio diretto alla scheda video DirectX 12."
            rules = [
                "ID univoco (`int32`): scegli un numero intero positivo per ogni rettangolo (es. `1` = giocatore, `100` = muro). Due rettangoli non possono avere lo stesso ID contemporaneamente.",
                "Colori e trasparenza (`r, g, b, a`): numeri decimali normalizzati tra `0.0` (spento / invisibile) e `1.0` (massimo / opaco), NON tra 0 e 255! Devono essere numeri normali (niente `NaN` o `Inf`).",
            ]
            if "Extrude" in base:
                rules.append("Parametri 2.5D: `height >= 0.0` (altezza del rilievo in pixel; `0` lo spegne), `shade_front` e `shade_side` tra `0.0` e `2.0` (luminosità dei lati), `bevel` tra `0.0` e `1.0` (smusso degli spigoli).")
            elif "Borrow" in base:
                rules.append("Zero-copy (avanzato): i puntatori prestati da `Borrow*` puntano direttamente alla memoria interna del motore; non salvare quei puntatori per dopo se aggiungi o rimuovi rettangoli, perché la memoria potrebbe spostarsi.")
            errors = [
                "`0` (`PBE_OK`): operazione riuscita (nelle funzioni Batch restituisce il numero di elementi aggiornati).",
                "`-2` (`PBE_ERR_DUPLICATE_ID`): stai creando un rettangolo con un ID già occupato — cambia ID o rimuovi prima il vecchio con `FRectRemove`.",
                "`-3` (`PBE_ERR_NOT_FOUND`): stai modificando un ID che non esiste ancora; `-5` (`PBE_ERR_INVALID_ARG`): parametro fuori range o non valido.",
            ]
        elif module_id == "PBE_TEXT":
            behavior = "Crea o aggiorna scritte nitide a qualsiasi zoom tramite `pbe_text.dll` (usa Windows DirectWrite + atlas SDF a 48 px, con supporto automatico a lettere accentate, simboli e 14 font Unicode di riserva)."
            rules = [
                "ID univoco (`int32`): ogni testo ha il proprio numero ID (separato dagli ID dei rettangoli, quindi puoi avere `FRect(1, ...)` e `FText(1, ...)` insieme).",
                "Nome font: passa un font installato su Windows (es. `'Segoe UI'`, `'Consolas'`, `'Arial'`). Se un carattere o simbolo manca in quel font, il motore usa automaticamente un font di riserva.",
            ]
            errors = [
                "`0` (`PBE_OK`): operazione riuscita (o numero di testi aggiornati nei Batch).",
                "`-2` (`PBE_ERR_DUPLICATE_ID`): ID testo già esistente; `-3` (`PBE_ERR_NOT_FOUND`): ID testo inesistente; `-5` (`PBE_ERR_INVALID_ARG`): argomento non valido.",
            ]
        elif module_id == "PBE_SPRITE":
            behavior = "Carica e disegna immagini (PNG/JPEG) in scheda video tramite `pbe_sprite.dll` con gestione pulita della trasparenza (alpha premoltiplicato) e ridimensionamento nitido (mipmap). Passando `w=-1, h=-1` (`SPRITE_AUTO_SIZE`) usa le dimensioni originali dell'immagine."
            rules = [
                "Dimensione massima immagine: fino a `16384×16384` pixel per singola texture.",
                "Ritaglio sprite (`SpriteCrop`): i ritagli lavorano in pixel dell'immagine sorgente; passa `-1.0` per tornare a mostrare l'intera immagine.",
            ]
            errors = [
                "`0` (`PBE_OK`), `tex_id >= 0` (per `FSpriteLoad`) o conteggio Batch: operazione riuscita.",
                "`-3` (`PBE_ERR_NOT_FOUND`): ID sprite o file immagine non trovato; `-4` (`OUT_OF_MEMORY`): memoria video piena; `-5` (`INVALID_ARG`): parametro non valido.",
            ]
        elif module_id == "PBE_LINE":
            behavior = "Disegna linee, curve morbide (Bézier), polilinee e forme vettoriali in GPU tramite `pbe_line.dll`: la curva viene automaticamente suddivisa in segmenti precisi in base alla tolleranza (`0.25 px` di default)."
            rules = [
                "`width > 0.0` (spessore in pixel); `tolerance` tra `0.001` e `64.0` (più è bassa più la curva è morbida); `miter_limit` tra `1.0` e `1000.0`.",
                "Limiti di sicurezza del motore: massimo 4 milioni di vertici GPU totali e 1 milione di punti per singola polilinea.",
            ]
            errors = [
                "`0` (`PBE_OK`) o conteggio Batch: operazione riuscita.",
                "`-2` (`DUPLICATE_ID`): ID linea già esistente; `-3` (`NOT_FOUND`): ID inesistente; `-5` (`INVALID_ARG`): spessore `<= 0` o punti insufficienti.",
            ]
        elif module_id == "PBE_MEDIA":
            behavior = "Carica e controlla GIF animate (`pbe_media.dll`) appoggiandosi al sistema Sprite condiviso: una volta creata la GIF sullo schermo puoi trattarla come un qualsiasi Sprite."
            rules = [
                "Spazio ID condiviso con `PBE_SPRITE`: non dare a una GIF lo stesso ID numerico di uno Sprite statico già esistente!",
                "Quando rimuovi lo sprite con `FSpriteRemove(id)`, il motore ferma e scollega automaticamente l'animazione GIF.",
            ]
            errors = [
                "`0` (`PBE_OK`), `asset_id >= 0` o conteggio Batch: operazione riuscita.",
                "`-3` (`PBE_ERR_NOT_FOUND`): GIF o sprite non trovato; `-5` (`PBE_ERR_INVALID_ARG`): file non valido o parametro fuori intervallo.",
            ]
        elif module_id == "PBE_AUDIO":
            behavior = "Gestisce musica ed effetti sonori WAV/MP3 su Windows tramite XAudio2 e Media Foundation (`pbe_audio.dll`)."
            rules = [
                "Prerequisito obbligatorio: chiama `FAudioInit()` all'inizio del programma prima di caricare o riprodurre suoni, e `FAudioShutdown()` alla chiusura.",
                "Intervalli: `volume` tra `0.0` (silenzio) e `1.0` (massimo); `pan` stereo tra `-1.0` (sinistra), `0.0` (centro) e `+1.0` (destra).",
            ]
            errors = [
                "`0` (`PBE_OK`) o stato `>= 0`: successo.",
                "`-7` (`DEVICE`): manca `FAudioInit()`; `-8` (`DECODE`): file audio mancante o illeggibile; `-9` (`STATE`): traccia non ancora avviata; `-3` (`NOT_FOUND`): `track_id` inesistente.",
            ]
        elif module_id == "PBE_EVENT":
            behavior = "Collega una tua funzione Python ('callback') a un evento reale di Windows (tasto premuto/rilasciato, clic mouse, ridimensionamento finestra, clic su un oggetto del gioco) dentro `pbe_window.dll`."
            rules = [
                "Thread safety: registra e rimuovi gli eventi SOLO dal thread principale che ha creato la finestra, altrimenti riceverai l'errore `-6` (`PBE_EV_WRONG_THREAD`).",
                "Trascinamento (`MOUSE_DRAG_DROP`): si attiva solo quando trascini il mouse per almeno `4` pixel. I clic sui widget usano automaticamente le coordinate del mondo di gioco (camera/zoom inclusi), tranne per gli elementi HUD (`PBE_SPACE_HUD`).",
            ]
            errors = [
                "`event_id > 0` (numero intero a 64 bit): evento registrato con successo — salvalo se vorrai rimuoverlo più tardi con `FRemoveEvent`. Per le funzioni di rimozione, `0` (`PBE_EV_OK`) indica successo.",
                "`-6` (`PBE_EV_WRONG_THREAD`): chiamato dal thread sbagliato; `-3` (`NOT_FOUND`): evento già rimosso o inesistente; `-5` (`INVALID_ARG`): tasto, finestra o callback non validi.",
            ]
        elif module_id == "PBE_WORLD":
            behavior = "Collega tra loro oggetti anche di tipo diverso (Rect, Text, Sprite/GIF, Line) per orbite, catene di inseguimento e test di intersezione gestiti automaticamente in C (`pbe_world.dll`)."
            rules = [
                "Tutti gli oggetti coinvolti devono essere già stati creati prima di collegarli in un'orbita o in una catena.",
                "Fermare o rimuovere un'orbita/catena scollega solo il movimento: gli oggetti restano visibili sullo schermo finché non li rimuovi esplicitamente.",
            ]
            errors = [
                "`0` (`PBE_OK`) o conteggio Batch: operazione riuscita.",
                "`-3` (`PBE_ERR_NOT_FOUND`): uno degli oggetti coinvolti non esiste ancora; `-5` (`PBE_ERR_INVALID_ARG`): tipo o parametro non valido.",
            ]
        elif module_id == "PBE_PACK":
            if name.startswith("New"):
                behavior = "Prenota in RAM un blocco di memoria C (`buffer ctypes`) da riutilizzare più volte in modalità MAX · BATCH: creandolo una volta sola prima del gioco eviti rallentamenti durante la partita."
                rules = [
                    "`count` deve essere un numero intero `>= 0` (quanti elementi può contenere il buffer).",
                    "Buona pratica: crea il buffer UNA sola volta all'avvio del gioco e riempilo di nuovo con le funzioni `Pack*` ogni volta che serve.",
                ]
                errors = [
                    "Restituisce il buffer `ctypes` già pronto e inizializzato a zero (solleva `MemoryError`/`ValueError` solo se `count` è invalido o la RAM è esaurita).",
                ]
            else:
                behavior = "Genera velocemente in C migliaia di coordinate, ID o colori pronti per la GPU (`pbe_pack.dll`). È sicuro su più thread e il generatore casuale PCG32 produce sempre la stessa sequenza se usi lo stesso `seed != 0` (utile per mappe procedurali ripetibili)."
                rules = [
                    "In modalità MAX, il buffer di destinazione `out` deve essere già stato creato con `New*` e grande abbastanza per `count` elementi.",
                    "`PackRectData` e `PackLineData` richiedono dimensioni positive (`w > 0, h > 0`); `PackSpriteData` accetta anche `0`.",
                ]
                errors = [
                    "`0` (`PBE_OK`) in MAX, oppure restituisce direttamente il buffer pieno in NORMAL (`FPack*`).",
                    "`-5` (`PBE_ERR_INVALID_ARG`): puntatore nullo (`None`) o dimensioni non valide.",
                ]
        else:
            behavior = "Funzione di utilità in `PBE_COMMON`: trasforma liste Python (es. `[1, 2, 3]`) in array di memoria compatti (`ctypes`) comprensibili dalle DLL C, evitando copie extra quando passi dati già contigui."
            rules = [
                "Accetta normali liste Python, tuple, `array.array` o buffer compatibili con `memoryview` (come array NumPy contigui).",
            ]
            errors = [
                "Restituisce l'array `ctypes` pronto da passare a una funzione Batch/MAX (solleva `ValueError` o `TypeError` in Python se passi valori non convertibili, es. testo invece di numeri).",
            ]

    dimension = classify_dimension(name, module_id)
    tips, warnings, limits = build_guidance(name, module_id, is_normal, dimension)

    return {
        "cSignature": c_sig,
        "nativeBehavior": behavior,
        "validationRules": rules,
        "errorCodes": errors,
        "dimension": dimension,
        "tips": tips,
        "warnings": warnings,
        "limits": limits,
    }


def classify_dimension(name: str, module_id: str) -> str:
    """Classify each PyBitEngine API into '2.5d', '2d', or 'core'."""
    n = name[1:] if name.startswith("F") else name

    # Core infrastructure modules (windowing, OS input, audio, SIMD pack buffers, common helpers)
    if module_id in ("PBE_WINDOW", "PBE_EVENT", "PBE_AUDIO", "PBE_PACK", "PBE_COMMON"):
        return "core"

    # Explicit 2.5D / Depth / Lighting / Shadows / Normal Maps / Reflections / Parallax / Y-Sort / Z-Layer APIs
    is_25d_keyword = any(
        k in n
        for k in (
            "Extrude",
            "YSort",
            "Parallax",
            "NormalMap",
            "PointLight",
            "SpotLight",
            "SetLighting",
            "LineLight",
            "Shadow",
            "PlanarReflection",
            "LineReflection",
            "Material",
        )
    )
    if is_25d_keyword:
        return "2.5d"

    # Z-order depth control functions (e.g., RectZ, SpriteZBatch, TextZ, LineZ, MediaGifZ)
    if n.endswith(("Z", "ZBatch", "ZRange")):
        return "2.5d"

    # DX12 core lifecycle, presentation, profiling, and synchronization
    if module_id == "PBE_DX12":
        core_dx12 = (
            "Dx12Init",
            "Dx12Free",
            "Dx12Loop",
            "Dx12Draw",
            "Dx12PollEvents",
            "Dx12Alive",
            "Dx12WaitIdle",
            "Dx12LastError",
            "Dx12SetVSync",
            "Dx12SetFps",
            "Dx12SetMaxFrameLatency",
            "Dx12SetProfiling",
            "Dx12ProfileNs",
            "Dx12SetOpaqueMode",
            "Dx12SetRectFormat",
            "Dx12SetRectUniformSize",
            "Dx12RectBytes",
            "Dx12ScalingIsNone",
        )
        if any(n == c or n.startswith(c) for c in core_dx12):
            return "core"

    # Everything else in DX12 (Camera 2D, Bloom, ToneMapping, Vignette, Screenshot, ProceduralGrid),
    # RECT, TEXT, SPRITE, LINE, MEDIA, WORLD is pure 2D.
    return "2d"


def build_guidance(name: str, module_id: str, is_normal: bool, dimension: str) -> tuple[list[str], list[str], list[str]]:
    """Return concrete, C-verified and beginner-clear (tips, warnings, limits) lists tailored to each function."""
    n = name[1:] if name.startswith("F") else name
    tips: list[str] = []
    warnings: list[str] = []
    limits: list[str] = []

    # 1. Feature-specific high-value guidance (plain Italian + exact technical facts)
    if "Extrude" in n:
        tips.append("Abbina l'estrusione 2.5D a `FDx12SetYSort(dx, True)` nei giochi con vista dall'alto (top-down): il motore capirà da solo quando il personaggio passa davanti o dietro a un palazzo!")
        tips.append("Imposta un `lean_x` leggero (`0.15–0.35`) per dare prospettiva 3/4 da gioco RPG/isometrico e `bevel` tra `0.25` e `0.50` per bordi ben definiti.")
        warnings.append("L'estrusione è solo grafica: l'area di collisione ('hitbox') resta sul rettangolo piatto di base `(x, y, w, h)` — è voluto così il personaggio può camminare dietro al tetto dell'edificio.")
        limits.append("`height >= 0.0` (passa `0` per togliere l'estrusione); `shade_front` e `shade_side` in `[0.0, 2.0]` (scuriscono/schiariscono i lati); `bevel` in `[0.0, 1.0]`.")
    elif "YSort" in n:
        tips.append("Attiva Y-Sort nei giochi visti dall'alto (RPG, Zelda-like, 2.5D): chi ha i piedi più in basso sullo schermo viene disegnato DAVANTI a chi sta più in alto, dando subito un senso di profondità.")
        warnings.append("Metti sempre il pavimento su un livello Z negativo (es. `-100`) e l'interfaccia punteggi in `PBE_SPACE_HUD`, altrimenti Y-Sort potrebbe mescolarli con i personaggi.")
        limits.append("Ordina automaticamente Rect e Sprite/GIF in GPU; se due oggetti hanno i piedi esattamente alla stessa altezza Y, l'ordine resta stabile senza sfarfallii.")
    elif "Parallax" in n:
        tips.append("La parallasse fa scorrere gli sfondi lontani più lentamente del giocatore: metti montagne/cielo su Z negativo (`-200..-50`) con `fx=0.15..0.4` e dettagli vicini in primo piano su Z positivo (`50..100`) con `fx=1.2`.")
        warnings.append("Imposta `fy=0.0` per cielo e montagne se non vuoi che lo sfondo salti su e giù ogni volta che il personaggio salta.")
        limits.append("Le fasce `[z_min, z_max]` includono entrambi gli estremi; se due fasce si sovrappongono sullo stesso Z, vince l'ultima registrata.")
    elif "NormalMap" in n:
        tips.append("Una normal map è un'immagine blu-viola che dice alle luci 2D dove sono i rilievi (es. le fughe di un muro di mattoni): abbinala a una `FDx12PointLight` che si muove col giocatore per un effetto sorprendente.")
        warnings.append("Le normal map funzionano SOLO se hai acceso le luci con `FDx12SetLighting(dx, True, ...)` e lo sprite NON è impostato su `PBE_MATERIAL_UNLIT`.")
        limits.append("Dimensione max `16384×16384 px` (e identica alla texture dello sprite); passa `normal_tex_id = -1` per rimuoverla.")
    elif "Shadow" in n:
        tips.append("Ordine da seguire: 1) accendi le luci (`FDx12SetLighting`), 2) aggiungi almeno una luce, 3) accendi le ombre (`FDx12SetShadows(dx, True, softness=6.0)`), 4) collega gli ostacoli con `*ShadowBlockerAttach`.")
        warnings.append("Per immagini PNG/GIF con parti trasparenti (es. un albero o un eroe) usa `FDx12ShadowBlockerAlphaAttach`, altrimenti l'ombra avrà la forma del rettangolo intero invece della sagoma!")
        limits.append("Filtro morbido GPU 5-tap PCF con `softness` in `[0.0, 64.0]` px; soglia trasparenza `threshold` in `[1, 255]` (default `128`).")
    elif "Reflection" in n:
        tips.append("Per laghi, pozzanghere o pavimenti lucidi usa `FDx12PlanarReflectionRect` con `opacity=0.35..0.55` (riflesso delicato) e `fade_distance` simile all'altezza del personaggio.")
        warnings.append("Non impilare molte zone riflettenti con `blur` alto una sopra l'altra: ognuna fa lavorare di più la scheda video.")
        limits.append("`opacity` in `[0.0, 1.0]`, `fade_distance > 0.0`, `blur >= 0.0`; nei pannelli agganciati le coordinate locali `u/v` vanno da `-16.0` a `+16.0`.")
    elif "PointLight" in n or "SpotLight" in n or "SetLighting" in n or "LineLight" in n:
        tips.append("Abbina sempre `FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, exposure=1.0)` quando usi luci forti (`intensity > 1.0`) così i colori restano vivi invece di diventare bianco bruciato.")
        tips.append("Ricorda di impostare `PBE_MATERIAL_UNLIT` sui testi del punteggio (HUD), laser e magie: così restano sempre luminosi e leggibili anche nelle stanze buie.")
        warnings.append("Se la scena diventa completamente nera dopo aver acceso `FDx12SetLighting`, assicurati di avere almeno una luce accesa o una luce ambientale (`ambient`) maggiore di `0.15`.")
        limits.append("`radius > 0.0` (raggio della luce in pixel), `falloff > 0.0` (`2.0` = sfumatura realistica), `r/g/b` in `[0.0, 1.0]`, `intensity >= 0.0`; per SpotLight `0 <= inner_deg <= outer_deg <= 360` con `outer_deg > 0` (angoli totali del cono in gradi, non metà cono).")
    elif "Bloom" in n:
        tips.append("Imposta `threshold` tra `0.75` e `1.05` con `soft_knee=0.5`: così brillano solo i neon, i laser e le luci intense mentre il resto del gioco rimane nitido.")
        warnings.append("Un `threshold` troppo basso (es. `0.2`) con `intensity` alta fa brillare anche lo sfondo rendendo il gioco abbagliante: abbina sempre `PBE_TONEMAP_ACES`.")
        limits.append("`threshold >= 0.0`, `intensity >= 0.0`, `radius` tra `> 0.0` e `8.0`, `soft_knee` tra `0.0` e `1.0`.")
    elif "ToneMapping" in n:
        tips.append("Scegli `PBE_TONEMAP_ACES` come impostazione consigliata quando usi luci 2D e Bloom: gestisce automaticamente il contrasto come nei motori 3D moderni.")
        warnings.append("Con `PBE_TONEMAP_NONE` qualsiasi luce con somma colore sopra `1.0` viene tagliata di netto al bianco puro.")
        limits.append("Modalità ammesse: `PBE_TONEMAP_NONE (0)`, `PBE_TONEMAP_REINHARD (1)`, `PBE_TONEMAP_ACES (2)`; `exposure > 0.0`.")
    elif "Vignette" in n:
        tips.append("Una vignettatura leggera (`intensity=0.35, radius=0.65, softness=0.6`) scurisce delicatamente i bordi e guida l'occhio del giocatore verso il centro. Puoi anche tingerla di rosso per 0.2s quando il giocatore subisce danno!")
        warnings.append("La vignetta copre tutto lo schermo (anche l'HUD): lascia un po' di margine dai bordi per punteggi e vite.")
        limits.append("`enabled` in `{0, 1}`, `intensity` in `[0.0, 1.0]`, `radius >= 0.0` (nessun tetto fisso a 2.0), `softness > 0.0`; tinta RGB in `[0.0, 1.0]`.")
    elif "Camera" in n or "ScreenToWorld" in n or "WorldToScreen" in n:
        tips.append("Segreto per giochi compatibili con qualsiasi PC: progetta tutto il livello in `1280×720` e aggiorna `FDx12CameraZoom(dx, min(w/1280, h/720))` dentro l'evento `WINDOW_RESIZE`.")
        tips.append("Quando il giocatore clicca col mouse, converti sempre `(mx, my)` con `FDx12ScreenToWorld(dx, mx, my)`: così il clic punta esattamente l'oggetto giusto anche con camera mossa o zoomata.")
        warnings.append("Gli oggetti in `PBE_SPACE_HUD` restano incollati al vetro dello schermo (ignorano camera e zoom): usali per vite, punteggi e menu, NON per i personaggi del mondo.")
        limits.append("`zoom` deve essere strettamente `> 0.0` e finito; `smooth` in `CameraFollow >= 0.0` (`0` = camera rigida senza ritardo).")
    elif "Orbit" in n:
        tips.append("Se pensi in gradi al secondo, usa `math.radians(gradi)`: ad esempio `math.radians(90)` = `1.57` (un quarto di giro al secondo), `math.radians(360)` = `6.283` (1 giro intero al secondo).")
        warnings.append("Attenzione: `speed` e `phase` sono in RADIANTI, non in gradi! Scrivere `90` fa girare l'oggetto circa 14 volte al secondo invece di 90 gradi al secondo.")
        limits.append("`radius >= 0.0` (pixel); sia l'oggetto che orbita sia il bersaglio centrale devono esistere prima della chiamata.")
    elif "Chain" in n:
        tips.append("Perfetta per serpenti (Snake), code, mantelli o treni di nemici: tu muovi solo la testa con tastiera o `*Moving` e il motore C trascina automaticamente tutta la coda.")
        warnings.append("Scollegare la catena con `FWorldChainRemove` NON cancella gli oggetti dallo schermo: rimuovili a parte se vuoi farli sparire.")
        limits.append("`spacing > 0.0` (distanza in pixel tra segmenti); tutti i `segment_ids` devono già esistere nel tipo oggetto scelto.")
    elif "Counter" in n:
        tips.append("Scrivi sempre una coppia di graffe `{}` nel testo formato (es. `'Punti: {}'` o `'Monete: {}'`): il motore C sostituisce automaticamente `{}` col numero aggiornato senza rallentare Python.")
        warnings.append("Se dimentichi `{}` o ne metti due (es. `'{} / {}'`), la funzione restituisce errore `-5` (`PBE_ERR_INVALID_ARG`).")
        limits.append("Supporta numeri interi enormi a 64 bit (da `-9×10^18` a `+9×10^18`); l'atlas dei caratteri SDF arriva fino a `4096×4096 px`.")
    elif "Collider" in n or "HitTest" in n or "Intersects" in n:
        tips.append("Per muri, pavimenti e piattaforme che non si muovono usa sempre `*ColliderStatic`: impedisce al personaggio di attraversare i muri anche a velocità altissime ('anti-tunneling').")
        warnings.append("Le funzioni callback di collisione girano sul thread della finestra: mantienile veloci e non mettere mai `time.sleep()` al loro interno, altrimenti il gioco si congela.")
        limits.append("Supporta anche oggetti ruotati (OBB/SAT) e per Sprite/GIF/Text controlla la forma visibile reale usando la soglia trasparenza in `[1, 255]`.")
    elif "Space" in n:
        tips.append("Imposta `PBE_SPACE_HUD (1)` su punteggi, cuori, barre vita e pulsanti menu: così restano fermi agli angoli dello schermo mentre il personaggio esplora la mappa.")
        warnings.append("In `PBE_SPACE_HUD` le coordinate `(x, y)` sono pixel reali della finestra: se un pulsante sta a destra (es. `x = w - 200`), aggiornalo dentro `WINDOW_RESIZE`.")
        limits.append("Valori ammessi: `PBE_SPACE_WORLD (0)` (default, segue la camera) e `PBE_SPACE_HUD (1)` (fisso sullo schermo).")
    elif "Material" in n:
        tips.append("Usa `PBE_MATERIAL_UNLIT (1)` su interfaccia (HUD), laser, proiettili luminosi e scintille: così non vengono mai scuriti dalle ombre e brillano subito con il Bloom.")
        warnings.append("Se accendi le luci 2D (`FDx12SetLighting`) e tutto diventa nero, gli oggetti di default sono `LIT` (hanno bisogno di luce): aggiungi una luce o imposta `ambient > 0.2`.")
        limits.append("Valori ammessi: `PBE_MATERIAL_LIT (0)` (default, illuminato dalle luci 2D) e `PBE_MATERIAL_UNLIT (1)` (colore pieno indipendente dalle luci).")
    elif "Borrow" in n or "DataBatch" in n or "XYFast" in n or "Palette" in n:
        tips.append("Queste sono le corsie da Formula 1 per decine di migliaia di particelle, stelle o pioggia: scegli `PBE_RECT_GPU_XY_RGBA8_SOA` (solo 12 byte per rettangolo) e aggiorna i dati con `PBE_PACK`.")
        warnings.append("Con `Borrow*` è il motore C a prendere in prestito i TUOI buffer `ctypes` (`x[]`, `y[]`, `rgba8[]`) senza copiarli: mantienili vivi in Python, non modificarli durante `Dx12Draw` e usali solo su scena densa/contigua.")
        limits.append("Palette dinamica in heap/GPU (rimosso il tetto fisso di 256 colori); 3 formati memoria GPU: `12 B` (compatto), `20 B` (default) e `32 B` (HDR).")
    elif module_id == "PBE_WINDOW":
        tips.append("Per imparare e testare usa `PBE_WINDOWED` (finestra normale con bordi e misura interna esatta); per il gioco finito puoi passare a schermo intero con `PBE_GAME_FULLSCREEN` o `PBE_BORDERLESS`.")
        warnings.append("Grazie al DPI Awareness v2 integrato, sui PC portatili o monitor 4K con zoom Windows al 125%/150% la finestra riceve pixel reali nitidi: usa sempre l'evento `WINDOW_RESIZE` + `FDx12CameraZoom` per scalare il gioco su ogni PC.")
        limits.append("Tutte le operazioni sull'handle `HWND` vanno fatte dal thread principale che ha creato la finestra (non da thread secondari).")
    elif module_id == "PBE_EVENT":
        tips.append("Per far camminare un personaggio in modo fluido usa `EVENT_PRESS` + `EVENT_RELEASE` (avviando/fermando `*Moving` in C), evitando lo scatto iniziale di Windows quando tieni premuto un tasto.")
        tips.append("Collega sempre `WINDOW_RESIZE` a una funzione `def on_resize(w, h): ...` per adattare camera e HUD quando il giocatore ridimensiona la finestra o cambia schermo.")
        warnings.append("Chiama le funzioni `PBE_EVENT` solo dal thread principale della finestra: da un altro thread restituiscono l'errore `-6` (`PBE_EV_WRONG_THREAD`).")
        limits.append("Il trascinamento `MOUSE_DRAG_DROP` scatta dopo almeno `4 px` di spostamento; ogni evento ha un ID univoco a 64 bit.")
    elif module_id == "PBE_AUDIO":
        tips.append("Carica tutti i suoni una sola volta all'avvio del gioco (`FAudioLoadWav`/`Mp3`) e usa `FAudioPlayOneShot` durante la partita: così i suoni partono istantaneamente e possono sovrapporsi.")
        warnings.append("Ricorda la coppia `FAudioInit()` all'avvio e `FAudioShutdown()` prima di chiudere il programma per rilasciare correttamente l'audio di Windows.")
        limits.append("Fino a `512 MB` di audio PCM decodificato per singola traccia; `volume` in `[0.0, 1.0]`, `pan` stereo in `[-1.0, +1.0]`.")
    elif module_id == "PBE_LINE":
        tips.append("Una `tolerance` tra `0.25` e `1.0 px` rende le curve Bézier morbide e leggere per la scheda video.")
        warnings.append("Se una linea cambia forma ogni frame (es. una corda o un laser), NON cancellarla e ricrearla continuamente: aggiorna lo stesso ID con `FLineSetPoints` o `FLineSetPath`.")
        limits.append("Fino a `4.194.304` vertici totali, `1.048.576` punti per polilinea, `256` tappe gradiente, `256` tratti dash, `miter_limit <= 1000`.")
    elif module_id == "PBE_MEDIA":
        tips.append("Carica il file GIF una volta sola con `FMediaGifLoad`, poi crea quante copie animate vuoi con `FMediaGifSprite`: tutte condivideranno la stessa memoria!")
        warnings.append("Le GIF condividono la stessa numerazione ID degli Sprite (`PBE_SPRITE`): non dare lo stesso ID numerico a una GIF e a uno Sprite statico.")
        limits.append("Dimensione max `16384×16384 px`, max `4096` fotogrammi, max `256 MB` di memoria per GIF, velocità max `10000.0`.")
    elif module_id == "PBE_SPRITE":
        tips.append("Se hai 50 nemici con la stessa immagine, caricala UNA volta sola con `FSpriteLoad` e crea le 50 copie con `FSpriteTex` (risparmi tantissima memoria video!).")
        tips.append("Stai facendo un gioco in pixel-art? Attiva `SPRITE_NEAREST` con `FSpriteFlags` così i pixel ingranditi restano netti e squadrati invece di diventare sfocati.")
        warnings.append("Non scaricare un'immagine con `FSpriteUnload` mentre ci sono ancora sprite in scena che la usano, altrimenti spariranno.")
        limits.append("Immagine massima `16384×16384 px`; fino a `4096` texture caricate contemporaneamente in GPU DirectX 12.")
    elif module_id == "PBE_TEXT":
        tips.append("Per punteggi, monete, vite e timer usa `FTextCounter`: il numero si aggiorna direttamente in C senza creare nuove stringhe Python.")
        warnings.append("Usa 2–3 font coerenti in tutto il gioco (es. un font per i titoli e uno per i numeri): decine di font diversi enormi riempiono più in fretta l'atlas caratteri GPU.")
        limits.append("Atlas SDF DirectWrite automatico da `1024×1024` fino a `4096×4096 px` (dimensione singola cella carattere fino a `256 px`).")
    elif module_id == "PBE_PACK":
        tips.append("Crea i buffer (`NewIds`, `NewFloats`, `NewXY`, `NewColors`) una sola volta prima del gioco e riusali dentro il loop con `Pack*` per ottenere zero rallentamenti.")
        warnings.append("In modalità MAX verifica sempre che il buffer creato abbia spazio per tutti i `count` elementi (`count*2` per coordinate XY, `count*4` per colori RGBA), altrimenti rischi un crash.")
        limits.append("Generatori C sicuri anche su più thread; numeri casuali PCG32 ripetibili con `seed != 0`; accelerazione CPU SIMD automatica su `PackOffsetXY`.")
    elif module_id == "PBE_DX12":
        tips.append("Lascia `FDx12SetVSync(dx, PBE_VSYNC_ON)` nei giochi normali per avere immagini fluide senza 'tagli' orizzontali, oppure imposta `FDx12SetFps(dx, 60)` per una velocità fissa.")
        warnings.append("Chiama sempre le funzioni DX12 dal thread principale che ha eseguito `FDx12Init(win)` (mai da un thread parallelo secondario).")
        limits.append("Swapchain DirectX 12 a triplo buffering (`3` fotogrammi in coda); griglia procedurale fino a `32` colori in palette.")
    else:
        tips.append("Organizza gli ID numerici a fasce fin dall'inizio (es. `1–99` giocatore, `100–999` muri/mappa, `1000–4999` nemici, `9000+` HUD/menu): non avrai mai conflitti di ID!")
        warnings.append("Se provi a creare un oggetto usando un ID già occupato, il motore rifiuta la chiamata con `-2` (`PBE_ERR_DUPLICATE_ID`): rimuovi prima il vecchio oggetto o usa le funzioni di aggiornamento (`*Move`, `*Color`, ecc.).")
        limits.append("Gli ID sono numeri interi a 32 bit (`int32`); coordinate, misure e colori devono essere numeri decimali normali e finiti (niente `NaN` o `Inf`).")

    # 2. Tier-specific universal tip/warning (NORMAL vs MAX philosophy clearly explained!)
    if not is_normal and module_id != "PBE_PACK":
        warnings.append("Sei nella corsia MAX (puntatore diretto alla DLL C): qui NON esistono valori di default né controlli automatici Python. Devi passare tutti i parametri nell'ordine esatto (es. float invece di int dove richiesto) e tenere salvate in una lista Python eventuali funzioni callback così non vengono cancellate dalla memoria. Se stai imparando, usa la versione NORMAL con la `F` davanti!")
    elif not is_normal and name.startswith("Pack"):
        tips.append("In MAX · BATCH crea il buffer di uscita `out` una sola volta con `New*` prima di avviare il gioco e riusalo sempre: zero nuove allocazioni per frame.")
    elif is_normal and "Batch" in n:
        tips.append("In NORMAL · BATCH puoi passare normali liste Python oppure buffer `FPack*`: se passi 1 solo colore per 100 oggetti, il motore lo ricicla automaticamente su tutti e 100!")
    elif is_normal and dimension == "2.5d" and len(tips) < 2:
        tips.append("Questa è una funzione 2.5D/Profondità: combinata con luci DX12, ombre o Y-Sort dà subito un aspetto professionale al gioco senza complicare la logica 2D.")

    return tips, warnings, limits



def describe_constant(name: str, value: str, module_id: str) -> tuple[str, str]:
    """Return (group_label, italian_description) for any PyBitEngine constant."""
    exact: dict[str, tuple[str, str]] = {
        # PBE_COMMON
        "PBE_OK": ("Codici errore", "Operazione completata con successo (0)."),
        "PBE_ERR_NOT_INITIALIZED": ("Codici errore", "Sottosistema o renderer non ancora inizializzato (-1)."),
        "PBE_ERR_DUPLICATE_ID": ("Codici errore", "Esiste già un oggetto con lo stesso ID nella scena (-2)."),
        "PBE_ERR_NOT_FOUND": ("Codici errore", "Oggetto, asset o relazione non trovato (-3)."),
        "PBE_ERR_OUT_OF_MEMORY": ("Codici errore", "Allocazione memoria fallita o limite interno superato (-4)."),
        "PBE_ERR_INVALID_ARG": ("Codici errore", "Argomento nullo, fuori intervallo o non finito (-5)."),
        "PBE_ERR_TIMER": ("Codici errore", "Errore del timer ad alta risoluzione di sistema (-6)."),
        "PBE_DATA_POSITION": ("Maschere dati batch", "Bitmask campo posizione (x, y) per *DataBatch."),
        "PBE_DATA_SIZE": ("Maschere dati batch", "Bitmask campo dimensioni (w, h o size) per *DataBatch."),
        "PBE_DATA_COLOR": ("Maschere dati batch", "Bitmask campo colore RGBA per *DataBatch."),
        "PBE_DATA_ALL": ("Maschere dati batch", "Bitmask completa: posizione + dimensioni + colore."),
        "PBE_DATA_TRUSTED": ("Maschere dati batch", "Flag avanzato: salta i controlli NaN/Inf sui buffer fidati per massima velocità."),
        "PBE_MATERIAL_LIT": ("Materiali 2D", "L'oggetto reagisce alla luce ambientale, Point Light, Spot Light e ombre (default)."),
        "PBE_MATERIAL_UNLIT": ("Materiali 2D", "L'oggetto ignora l'illuminazione 2D mantenendo il proprio colore pieno."),
        "PBE_SPACE_WORLD": ("Spazio coordinate", "L'oggetto vive nello spazio mondo e segue la camera 2D (default)."),
        "PBE_SPACE_HUD": ("Spazio coordinate", "L'oggetto è ancorato allo schermo (HUD/UI) indipendentemente dalla camera 2D."),
        "PBE_BATCH_STAGGER": ("Flag batch", "Sfalsa l'indice iniziale della palette colore su ogni elemento del batch."),
        # PBE_DX12
        "PBE_VSYNC_OFF": ("Presentazione & FPS", "Disattiva la sincronizzazione verticale (V-Sync OFF)."),
        "PBE_VSYNC_ON": ("Presentazione & FPS", "Attiva la sincronizzazione verticale (V-Sync ON)."),
        "PBE_RECT_GPU_RGBA8": ("Formato GPU Rect", "Formato default (20 B/rect): XYWH float + colore RGBA8 impacchettato."),
        "PBE_RECT_GPU_RGBA32": ("Formato GPU Rect", "Alta precisione HDR (32 B/rect): XYWH float + RGBA float32 completo."),
        "PBE_RECT_GPU_XY_RGBA8": ("Formato GPU Rect", "Compatto (12 B/rect): XY + RGBA8 interleaved con dimensione uniforme condivisa."),
        "PBE_RECT_GPU_XY_RGBA8_SOA": ("Formato GPU Rect", "Compatto planare SoA (12 B/rect): stream separati X[], Y[], RGBA8[] per upload massivi."),
        "PBE_TONEMAP_NONE": ("Post-Processing", "Disattiva il tone mapping HDR (uscita lineare diretta)."),
        "PBE_TONEMAP_REINHARD": ("Post-Processing", "Operatore HDR Reinhard morbido per comprimere le alte luci."),
        "PBE_TONEMAP_ACES": ("Post-Processing", "Curva filmica ACES Filmic consigliata con luci HDR e bloom."),
        "PBE_PROFILE_GPU": ("Profiler DX12", "Tempo totale lato GPU del frame (ns)."),
        "PBE_PROFILE_WAIT": ("Profiler DX12", "Attesa fence / pacing tra frame (ns)."),
        "PBE_PROFILE_PACK": ("Profiler DX12", "Tempo di impacchettamento dati CPU→GPU (ns)."),
        "PBE_PROFILE_SCENE": ("Profiler DX12", "Aggiornamento animazioni, orbite e collisioni di scena (ns)."),
        "PBE_PROFILE_PRESENT": ("Profiler DX12", "Tempo speso nella chiamata SwapChain Present (ns)."),
        "PBE_PROFILE_CAPACITY": ("Profiler DX12", "Eventuale riallocazione/crescita dei buffer GPU (ns)."),
        "PBE_PROFILE_ACQUIRE_WAIT": ("Profiler DX12", "Attesa acquisizione slot backbuffer libero (ns)."),
        "PBE_PROFILE_XY": ("Profiler DX12", "Copia/upload delle coordinate XY (ns)."),
        "PBE_PROFILE_COLOR": ("Profiler DX12", "Copia/upload dei colori RGBA (ns)."),
        "PBE_PROFILE_BORROW": ("Profiler DX12", "Percorso zero-copy BorrowRangeXYC (ns)."),
        "PBE_PROFILE_PREPARE": ("Profiler DX12", "Preparazione comandi e costanti del frame (ns)."),
        "PBE_PROFILE_TEXT": ("Profiler DX12", "Aggiornamento atlas glifi SDF e record testo (ns)."),
        "PBE_PROFILE_RECORD": ("Profiler DX12", "Registrazione Command List DirectX 12 (ns)."),
        "PBE_PROFILE_SUBMIT": ("Profiler DX12", "Invio ExecuteCommandLists alla coda GPU (ns)."),
        "PBE_PROFILE_SIGNAL": ("Profiler DX12", "Segnalazione fence GPU di fine frame (ns)."),
        # PBE_AUDIO
        "PBE_AUDIO_ERR_DEVICE": ("Codici errore Audio", "Dispositivo XAudio2 non inizializzato o non disponibile (-7)."),
        "PBE_AUDIO_ERR_DECODE": ("Codici errore Audio", "Errore di lettura o decodifica WAV/MP3 (-8)."),
        "PBE_AUDIO_ERR_STATE": ("Codici errore Audio", "Stato voce non valido (es. SetVolume/SetPan senza voce avviata) (-9)."),
        # PBE_EVENT
        "PBE_EV_OK": ("Codici errore Eventi", "Operazione evento riuscita (0)."),
        "PBE_EV_NOT_FOUND": ("Codici errore Eventi", "ID evento non trovato o già rimosso (-3)."),
        "PBE_EV_OUT_OF_MEMORY": ("Codici errore Eventi", "Memoria esaurita nella tabella listener (-4)."),
        "PBE_EV_INVALID_ARG": ("Codici errore Eventi", "Codice tasto, pulsante o callback non valido (-5)."),
        "PBE_EV_WRONG_THREAD": ("Codici errore Eventi", "Chiamata eseguita fuori dal thread della finestra Win32 (-6)."),
        "PBE_EV_POST_FAILED": ("Codici errore Eventi", "Invio messaggio Win32 fallito (-7)."),
        "PBE_TARGET_PRIMARY": ("Target Eventi", "Sentinella MAX che indica la finestra principale."),
        "PBE_WIDGET_RECT": ("Tipo Widget", "Identifica un widget Rect negli eventi mouse su widget (0)."),
        "PBE_WIDGET_TEXT": ("Tipo Widget", "Identifica un widget Text negli eventi mouse su widget (1)."),
        "PBE_WIDGET_SPRITE": ("Tipo Widget", "Identifica un widget Sprite negli eventi mouse su widget (2)."),
        "PBE_WIDGET_GIF": ("Tipo Widget", "Alias di PBE_WIDGET_SPRITE per GIF animate (2)."),
        "PBE_WIDGET_LINE": ("Tipo Widget", "Identifica un widget Line negli eventi mouse su widget (3)."),
        # PBE_WORLD
        "PBE_WORLD_RECT": ("Tipo Oggetto World", "Tipo scena Rect per orbite, catene, luci, riflessi e intersezioni (0)."),
        "PBE_WORLD_TEXT": ("Tipo Oggetto World", "Tipo scena Text per orbite, catene, luci, riflessi e intersezioni (1)."),
        "PBE_WORLD_SPRITE": ("Tipo Oggetto World", "Tipo scena Sprite/GIF per orbite, catene, luci, riflessi e intersezioni (2)."),
        "PBE_WORLD_LINE": ("Tipo Oggetto World", "Tipo scena Line per orbite, catene, luci, riflessi e intersezioni (3)."),
        # PBE_SPRITE / PBE_RECT / PBE_LINE
        "SPRITE_AUTO_SIZE": ("Dimensioni Sprite", "Valore sentinella (-1.0) per adottare automaticamente larghezza/altezza native della texture."),
        "SPRITE_FLIP_X": ("Flag Sprite", "Specchia orizzontalmente la texture dello Sprite."),
        "SPRITE_FLIP_Y": ("Flag Sprite", "Specchia verticalmente la texture dello Sprite."),
        "SPRITE_NEAREST": ("Flag Sprite", "Usa filtraggio point/nearest-neighbor ideale per pixel art nitida."),
        "PBE_RECT_PALETTE_MAX": ("Limiti Rect", "Numero massimo di voci colore (256) nella palette nativa dei Rect."),
        "PBE_LINE_CAP_BUTT": ("Stile Linea", "Estremità piatta troncata esattamente al punto finale (0)."),
        "PBE_LINE_CAP_ROUND": ("Stile Linea", "Estremità semicircolare arrotondata (1)."),
        "PBE_LINE_CAP_SQUARE": ("Stile Linea", "Estremità quadrata estesa di mezzo spessore oltre il punto finale (2)."),
        "PBE_LINE_JOIN_MITER": ("Stile Linea", "Giunzione a spigolo vivo fino a miter_limit (0)."),
        "PBE_LINE_JOIN_ROUND": ("Stile Linea", "Giunzione arrotondata ad arco (1)."),
        "PBE_LINE_JOIN_BEVEL": ("Stile Linea", "Giunzione smussata piatta tra due segmenti (2)."),
        "PBE_LINE_DEFAULT_TOLERANCE": ("Stile Linea", "Tolleranza predefinita (0.25 px) per l'appiattimento adattivo delle curve Bézier."),
        # PBE_WINDOW presets
        "PBE_WINDOWED": ("Preset Finestra", "Finestra standard ridimensionabile con barra titolo e area client esatta."),
        "PBE_STANDARD": ("Preset Finestra", "Alias della finestra standard decorata e ridimensionabile."),
        "PBE_RESIZABLE": ("Preset Finestra", "Finestra classica con bordo ridimensionabile."),
        "PBE_FIXED": ("Preset Finestra", "Finestra con barra titolo ma dimensioni fisse (non ridimensionabile)."),
        "PBE_BORDERLESS": ("Preset Finestra", "Finestra senza cornice né barra titolo (combinabile con WS_THICKFRAME)."),
        "PBE_FULL": ("Preset Finestra", "Finestra a schermo intero borderless estesa al monitor corrente."),
        "PBE_GAME_FULLSCREEN": ("Preset Finestra", "Modalità fullscreen gioco sul monitor più vicino con salvataggio geometria precedente."),
        "PBE_OVERLAY": ("Preset Finestra", "Overlay trasparente sempre in primo piano, senza focus e click-through."),
        "PBE_CLIENTSIZE": ("Flag Finestra", "Interpreta w e h come dimensioni dell'area client utile (escludendo i bordi Win32)."),
    }
    if name in exact:
        return exact[name]

    # Prefix-based accurate Italian descriptions
    if name.startswith("KEY_"):
        key_label = name[4:].replace("_", " ")
        return ("Tasti Virtuali (VK)", f"Codice tasto virtuale Windows per '{key_label}' (valore {value}).")
    if name.startswith("EVENT_"):
        return ("Eventi Tastiera", f"Tipo evento tastiera {name} per FNewKeyEvent / NewKeyEvent.")
    if name.startswith("MOUSE_"):
        if name in ("MOUSE_LEFT", "MOUSE_RIGHT", "MOUSE_MIDDLE", "MOUSE_X1", "MOUSE_X2", "MOUSE_NONE"):
            return ("Pulsanti Mouse", f"Identificatore pulsante mouse {name}.")
        if name == "MOUSE_DRAG_DROP":
            return ("Eventi Mouse", "Trascinamento completato (scatta dopo >= 4 px; callback riceve start_x, start_y, end_x, end_y).")
        return ("Eventi Mouse", f"Codice evento mouse {name} per finestra o widget.")
    if name.startswith("WINDOW_"):
        return ("Eventi Finestra", f"Codice evento ciclo di vita finestra {name} per FNewWindowEvent / NewWindowEvent.")
    if name.startswith("RECT_WINDOW_"):
        return ("Eventi Bordo Finestra", f"Bitmask contatto/uscita bordi finestra {name} per FNewRectWindowEvent.")
    if name.startswith("WS_EX_"):
        return ("Stili Win32 Estesi", f"Flag stile esteso Win32 {name} combinabile via OR nella bitmask flags.")
    if name.startswith("WS_"):
        return ("Stili Win32", f"Flag stile finestra Win32 {name} combinabile via OR nella bitmask flags.")
    if name.startswith("PBE_LINE_SEG_"):
        return ("Comandi Path Linea", f"Codice comando binario {name} per il buffer cmds di LinePath.")
    if name.endswith(("_MOVE_X", "_MOVE_Y", "_MOVE_XY")):
        return ("Maschere Movimento", f"Bitmask asse di movimento {name} per *Moving, *GoTo, *Follow e *Stop.")
    if name.endswith(("_SIZE_W", "_SIZE_H", "_SIZE_WH")):
        return ("Maschere Dimensione", f"Bitmask dimensione {name} per *Size e *Sizing.")
    if "_EDGE_" in name or name.endswith(("_LEFT", "_RIGHT", "_TOP", "_BOTTOM")):
        return ("Bordi Finestra", f"Bitmask bordo finestra {name} restituita da *WindowEdgeContact / *WindowOutOfBounds.")
    if name.startswith("PBE_"):
        return ("Flag & Preset PBE", f"Costante nativa {name} esportata dal modulo {module_id}.")
    return ("Costanti", f"Costante {name} esportata dal modulo {module_id} (valore {value}).")
