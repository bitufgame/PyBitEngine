#!/usr/bin/env python3
"""
Synchronize src/data/pbeCatalog.json with the latest PyBitEngine C & Python sources
(28 authoritative files in public/assets/aistudio/).

Preserves all existing C-verified entries (including SetLimit/Reserve/MemoryStats and
all verified fixes) while:
  1. Adding all 8 new PBE_WINDOW Cursor APIs + 22 PBE_CURSOR_* constants
  2. Adding all 36 new PBE_EVENT APIs (EventMousePos, EventWidgetHitTest,
     EventWidgetIsHovered + F* wrappers + 30 per-module FNew{Rect,Text,Sprite,MediaGif,Line}Mouse* wrappers)
     + PBE_WIDGET_MEDIA constant
  3. Updating FLineHitTestBatch(ids, x, y=None), FLineHitTest (bool rejection),
     FNewMouseEvent (tuple target), and widget hover/parallax notes
  4. Removing duplicate constants (PBE_WORLD_LINE & PBE_BATCH_STAGGER from PBE_LINE)
  5. Recomputing exact per-module & global statistics and running full AST + export audits
"""

from __future__ import annotations

import ast
import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public" / "assets" / "aistudio"
CATALOG_PATH = ROOT / "src" / "data" / "pbeCatalog.json"

LATEST_EXPORTS_FILE = "_api_exports_09f8548d.py"
LATEST_PY_FILES = {
    "PBE_AUDIO": "PBE_AUDIO_5f20c962.py",
    "PBE_COMMON": "PBE_COMMON_42bbe86d.py",
    "PBE_DX12": "PBE_DX12_1d47c43f.py",
    "PBE_EVENT": "PBE_EVENT_98f02a19.py",
    "PBE_LINE": "PBE_LINE_c873725d.py",
    "PBE_MEDIA": "PBE_MEDIA_db2429b3.py",
    "PBE_PACK": "PBE_PACK_0f4c8576.py",
    "PBE_RECT": "PBE_RECT_bb162040.py",
    "PBE_SPRITE": "PBE_SPRITE_1ee92fea.py",
    "PBE_TEXT": "PBE_TEXT_4d174d09.py",
    "PBE_WINDOW": "PBE_WINDOW_90435ec6.py",
    "PBE_WORLD": "PBE_WORLD_1a8b6a21.py",
}

WIN_NORMAL_NOTE = (
    "Wrapper Python NORMAL (consigliato per creare giochi): è una 'copertura sicura' "
    "attorno al puntatore diretto `{paired}` in `pbe_window.dll` che aggiunge valori di "
    "default opzionali, controlla che i dati siano validi e converte automaticamente "
    "percorsi, preset testuali e handle Win32."
)
WIN_MAX_NOTE = (
    "Puntatore diretto MAX (modalità C esperta): chiama la funzione C `{c_export}` "
    "dentro `pbe_window.dll` senza controlli Python automatici e senza valori di default. "
    "Se stai creando un gioco normale, usa invece la versione con la `F` davanti (`{paired}`)."
)
EV_NORMAL_NOTE = (
    "Wrapper Python NORMAL (consigliato per creare giochi): è una 'copertura sicura' "
    "attorno al puntatore diretto `{paired}` in `pbe_window.dll` che aggiunge valori di "
    "default opzionali, valida i parametri e mantiene viva automaticamente la callback Python."
)
EV_MAX_NOTE = (
    "Puntatore diretto MAX (modalità C esperta): chiama la funzione C `{c_export}` "
    "dentro `pbe_window.dll` senza controlli Python automatici e senza valori di default. "
    "Se stai creando un gioco normale, usa invece la versione con la `F` davanti (`{paired}`)."
)

MAX_WARNING = (
    "Sei nella corsia MAX (puntatore diretto alla DLL C): qui NON esistono valori di default "
    "né controlli automatici Python. Devi passare tutti i parametri nell'ordine esatto "
    "(es. puntatori ctypes dove richiesto). Se stai imparando, usa la versione NORMAL con la `F` davanti!"
)

NEW_WINDOW_CONSTANTS: list[dict[str, str]] = [
    {"name": "PBE_CURSOR_NONE", "value": "-1", "group": "Cursori del Mouse", "description": "Nasconde completamente il cursore del mouse dentro l'area client della finestra."},
    {"name": "PBE_CURSOR_ARROW", "value": "0", "group": "Cursori del Mouse", "description": "Cursore freccia standard predefinito di Windows (IDC_ARROW)."},
    {"name": "PBE_CURSOR_IBEAM", "value": "1", "group": "Cursori del Mouse", "description": "Cursore a I per selezione e inserimento testo (IDC_IBEAM)."},
    {"name": "PBE_CURSOR_WAIT", "value": "2", "group": "Cursori del Mouse", "description": "Cursore di attesa / clessidra di Windows (IDC_WAIT)."},
    {"name": "PBE_CURSOR_CROSS", "value": "3", "group": "Cursori del Mouse", "description": "Cursore a mirino / croce di precisione (IDC_CROSS)."},
    {"name": "PBE_CURSOR_UPARROW", "value": "4", "group": "Cursori del Mouse", "description": "Cursore freccia verticale verso l'alto (IDC_UPARROW)."},
    {"name": "PBE_CURSOR_SIZENWSE", "value": "5", "group": "Cursori del Mouse", "description": "Cursore doppia freccia diagonale nord-ovest / sud-est (IDC_SIZENWSE)."},
    {"name": "PBE_CURSOR_SIZENESW", "value": "6", "group": "Cursori del Mouse", "description": "Cursore doppia freccia diagonale nord-est / sud-ovest (IDC_SIZENESW)."},
    {"name": "PBE_CURSOR_SIZEWE", "value": "7", "group": "Cursori del Mouse", "description": "Cursore ridimensionamento orizzontale ovest-est (IDC_SIZEWE)."},
    {"name": "PBE_CURSOR_SIZENS", "value": "8", "group": "Cursori del Mouse", "description": "Cursore ridimensionamento verticale nord-sud (IDC_SIZENS)."},
    {"name": "PBE_CURSOR_SIZEALL", "value": "9", "group": "Cursori del Mouse", "description": "Cursore spostamento a quattro direzioni (IDC_SIZEALL)."},
    {"name": "PBE_CURSOR_NO", "value": "10", "group": "Cursori del Mouse", "description": "Cursore divieto / operazione non consentita (IDC_NO)."},
    {"name": "PBE_CURSOR_HAND", "value": "11", "group": "Cursori del Mouse", "description": "Cursore mano cliccabile per pulsanti e link (IDC_HAND)."},
    {"name": "PBE_CURSOR_APPSTARTING", "value": "12", "group": "Cursori del Mouse", "description": "Cursore freccia standard con indicatore di caricamento in background (IDC_APPSTARTING)."},
    {"name": "PBE_CURSOR_HELP", "value": "13", "group": "Cursori del Mouse", "description": "Cursore freccia con punto interrogativo per guida contestuale (IDC_HELP)."},
    {"name": "PBE_CURSOR_CUSTOM", "value": "100", "group": "Cursori del Mouse", "description": "Identificativo restituito da FWindowGetCursor/WindowGetCursor quando è attivo un cursore personalizzato caricato da file .cur/.ani."},
    {"name": "PBE_CURSOR_DEFAULT", "value": "0", "group": "Cursori del Mouse", "description": "Alias di PBE_CURSOR_ARROW (freccia predefinita di sistema)."},
    {"name": "PBE_CURSOR_HIDDEN", "value": "-1", "group": "Cursori del Mouse", "description": "Alias di PBE_CURSOR_NONE (cursore nascosto nell'area client)."},
    {"name": "PBE_CURSOR_POINTER", "value": "11", "group": "Cursori del Mouse", "description": "Alias di PBE_CURSOR_HAND (mano cliccabile stile CSS pointer)."},
    {"name": "PBE_CURSOR_TEXT", "value": "1", "group": "Cursori del Mouse", "description": "Alias di PBE_CURSOR_IBEAM (cursore testo stile CSS text)."},
    {"name": "PBE_CURSOR_MOVE", "value": "9", "group": "Cursori del Mouse", "description": "Alias di PBE_CURSOR_SIZEALL (spostamento 4 direzioni)."},
    {"name": "PBE_CURSOR_NOT_ALLOWED", "value": "10", "group": "Cursori del Mouse", "description": "Alias di PBE_CURSOR_NO (azione non consentita)."},
]

NEW_EVENT_CONSTANTS: list[dict[str, str]] = [
    {"name": "PBE_WIDGET_MEDIA", "value": "2", "group": "Tipi Widget Mouse", "description": "Alias di PBE_WIDGET_GIF / PBE_WIDGET_SPRITE (2): identifica gli Sprite GIF animati negli eventi mouse e hit-test su widget."},
]


def build_new_window_functions() -> list[dict[str, Any]]:
    win_err_codes = [
        "`0` (`ERROR_SUCCESS`): cursore applicato o letto correttamente su `pbe_window.dll`.",
        "`1400` (`ERROR_INVALID_WINDOW_HANDLE`): l'handle `window` è nullo, chiuso, booleano o non gestito da PyBitEngine.",
        "`87` (`ERROR_INVALID_PARAMETER`): ID/nome cursore non riconosciuto, booleano o percorso file vuoto/non valido (per `.cur`/`.ani` non trovati restituisce il codice Win32 di `LoadCursorFromFileW`, es. `2` `ERROR_FILE_NOT_FOUND`).",
    ]
    win_cursor_tips = [
        "Combina `FWindowSetCursor(win, PBE_CURSOR_HAND)` dentro `FNewRectMouseEnterEvent` e `FWindowResetCursor(win)` dentro `FNewRectMouseLeaveEvent` per pulsanti UI reattivi.",
        "Poiché `pbe_event.c` esegue sempre la callback `MouseLeave` prima di `MouseEnter` quando passi tra due pulsanti adiacenti, il cursore a mano non viene mai sovrascritto per errore.",
    ]
    win_cursor_warnings = [
        "Non confrontare il risultato con `< 0`: le funzioni cursore di `PBE_WINDOW` restituiscono codici Win32 `DWORD` dove `0 = ERROR_SUCCESS` e gli errori sono numeri positivi (`87`, `1400`, ecc.).",
        "Il cursore viene applicato solo dentro l'area client della finestra (`HTCLIENT`); sui bordi e sulla barra del titolo Windows mantiene i cursori di sistema.",
    ]

    return [
        {
            "id": "PBE_WINDOW.FWindowSetCursor",
            "name": "FWindowSetCursor",
            "module": "PBE_WINDOW",
            "dll": "pbe_window.dll",
            "lane": "normal",
            "tier": "NORMAL",
            "isBatch": False,
            "group": "Cursore del Mouse",
            "wrapperKind": "normal-wrapper",
            "wrapperNote": WIN_NORMAL_NOTE.format(paired="WindowSetCursor"),
            "pairedSymbol": "WindowSetCursor",
            "cExport": "WindowSetCursor",
            "signature": "FWindowSetCursor(window: HWND, cursor = PBE_CURSOR_ARROW) -> int",
            "description": (
                "Imposta il cursore del mouse della finestra Win32 accettando una costante `PBE_CURSOR_*`, "
                "un nome preset testuale (es. `\"hand\"`, `\"pointer\"`, `\"ibeam\"`, `\"cross\"`, `\"wait\"`, `\"arrow\"`, `\"none\"`) "
                "oppure un percorso `.cur`/`.ani` (anche `pathlib.Path`), aggiornando subito l'aspetto del puntatore."
            ),
            "params": [
                {
                    "name": "window",
                    "type": "HWND",
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": "Handle Win32 della finestra restituita da `FWindow` (booleani rifiutati con 1400).",
                },
                {
                    "name": "cursor",
                    "type": "int | str | os.PathLike",
                    "required": False,
                    "defaultValue": "PBE_CURSOR_ARROW",
                    "keywordOnly": False,
                    "description": "Costante `PBE_CURSOR_*`, stringa preset (`\"hand\"`, `\"pointer\"`, `\"ibeam\"`, `\"cross\"`, `\"wait\"`, `\"none\"`, ecc.) o percorso file `.cur`/`.ani`. (Default: PBE_CURSOR_ARROW).",
                },
            ],
            "returnType": "int",
            "returnDescription": "Codice Win32: `0` (`ERROR_SUCCESS`) se riuscito, oppure codice positivo > 0 (`1400` finestra non valida, `87` parametro non valido).",
            "minimalExample": (
                "from PyBitEngine import FWindow, FWindowSetCursor\n"
                "win = FWindow(None, \"Cursore\", 100, 80, 960, 540)\n"
                "rc = FWindowSetCursor(win)  # ripristina la freccia predefinita PBE_CURSOR_ARROW"
            ),
            "fullExample": (
                "from PyBitEngine import FWindow, FWindowSetCursor, PBE_CURSOR_HAND\n"
                "win = FWindow(None, \"Cursore\", 100, 80, 960, 540)\n"
                "rc = FWindowSetCursor(\n"
                "    win,                          # window: handle Win32 della finestra\n"
                "    cursor=PBE_CURSOR_HAND        # cursor: costante PBE_CURSOR_*, nome preset o path .cur/.ani (default: PBE_CURSOR_ARROW)\n"
                ")"
            ),
            "cSignature": "int WindowSetCursor(HWND window, int32_t cursor_id)",
            "nativeBehavior": (
                "Gestisce il cursore personalizzato per-finestra in `pbe_window.dll` intercettando `WM_SETCURSOR` "
                "sull'area client (`HTCLIENT`) e sincronizzando `SetCursor` immediatamente se il puntatore è già sopra la finestra. "
                "Se chiamata da un altro thread, inoltra automaticamente la richiesta in modo sicuro al thread proprietario via `SendMessageW`."
            ),
            "validationRules": [
                "`window` deve essere un handle `HWND` valido gestito da PyBitEngine (non `None` e non `bool`).",
                "`cursor` non accetta valori `bool`; stringhe non riconosciute e non esistenti come file `.cur`/`.ani` restituiscono `87` (`ERROR_INVALID_PARAMETER`).",
                "Gli ID interi devono rientrare in `int32` e corrispondere a `PBE_CURSOR_NONE` (`-1`) o a uno dei cursori di sistema `0..13` (per `.cur`/`.ani` passa un percorso o usa `FWindowSetCursorFile`).",
            ],
            "errorCodes": win_err_codes,
            "dimension": "core",
            "tips": win_cursor_tips,
            "warnings": win_cursor_warnings,
            "limits": [
                "15 preset nativi (`PBE_CURSOR_NONE = -1` e `0..13`), 6 alias rapidi e supporto illimitato a file `.cur`/`.ani` (identificati da `PBE_CURSOR_CUSTOM = 100`).",
            ],
        },
        {
            "id": "PBE_WINDOW.WindowSetCursor",
            "name": "WindowSetCursor",
            "module": "PBE_WINDOW",
            "dll": "pbe_window.dll",
            "lane": "max",
            "tier": "MAX",
            "isBatch": False,
            "group": "Cursore del Mouse",
            "wrapperKind": "max-direct",
            "wrapperNote": WIN_MAX_NOTE.format(c_export="WindowSetCursor", paired="FWindowSetCursor"),
            "pairedSymbol": "FWindowSetCursor",
            "cExport": "WindowSetCursor",
            "signature": "WindowSetCursor(hwnd: c_void_p, cursor_id: c_int32) -> c_int32",
            "description": "Imposta il cursore di sistema o nasconde il puntatore (`PBE_CURSOR_NONE = -1`) sulla finestra Win32 tramite puntatore diretto ABI C MAX.",
            "params": [
                {
                    "name": "hwnd",
                    "type": "c_void_p",
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": "Handle `HWND` della finestra Win32 gestita da PyBitEngine. (ABI C diretta: posizionale obbligatorio, nessun default).",
                },
                {
                    "name": "cursor_id",
                    "type": "c_int32",
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": "Costante intera `PBE_CURSOR_*` (`-1` nascosto, `0..13` preset di sistema). (ABI C diretta: posizionale obbligatorio, nessun default).",
                },
            ],
            "returnType": "c_int32",
            "returnDescription": "Codice Win32: `0` (`ERROR_SUCCESS`) se riuscito, `1400` se `hwnd` non valido, `87` se `cursor_id` non riconosciuto.",
            "minimalExample": (
                "from PyBitEngine import WindowSetCursor, PBE_CURSOR_HAND\n"
                "rc = WindowSetCursor(win, PBE_CURSOR_HAND)"
            ),
            "fullExample": (
                "from PyBitEngine import WindowSetCursor, PBE_CURSOR_HAND\n"
                "rc = WindowSetCursor(\n"
                "    win,                          # hwnd: handle Win32 della finestra\n"
                "    PBE_CURSOR_HAND               # cursor_id: costante PBE_CURSOR_* (-1 o 0..13)\n"
                ")"
            ),
            "cSignature": "int WindowSetCursor(HWND window, int32_t cursor_id)",
            "nativeBehavior": (
                "Carica il cursore di sistema corrispondente (`LoadCursorW`) o imposta il flag `cursor_hidden` per `PBE_CURSOR_NONE`, "
                "distrugge l'eventuale cursore custom precedente e aggiorna `WM_SETCURSOR` / `SetCursor` sul thread della finestra."
            ),
            "validationRules": [
                "`hwnd` deve essere un handle gestito e vivo (`PBE_IsManagedWindow` + `IsWindow`).",
                "`cursor_id` deve essere `PBE_CURSOR_NONE` (`-1`) o uno dei 14 ID di sistema `0..13`; `PBE_CURSOR_CUSTOM` (100) non può essere passato direttamente (usa `WindowSetCursorFile`).",
            ],
            "errorCodes": win_err_codes,
            "dimension": "core",
            "tips": [
                "In corsia MAX `WindowSetCursor` accetta solo interi `PBE_CURSOR_*`, non stringhe né percorsi `.cur`/`.ani`.",
            ],
            "warnings": win_cursor_warnings + [MAX_WARNING],
            "limits": [
                "Accetta `PBE_CURSOR_NONE` (`-1`) e `PBE_CURSOR_ARROW`..`PBE_CURSOR_HELP` (`0..13`).",
            ],
        },
        {
            "id": "PBE_WINDOW.FWindowSetCursorFile",
            "name": "FWindowSetCursorFile",
            "module": "PBE_WINDOW",
            "dll": "pbe_window.dll",
            "lane": "normal",
            "tier": "NORMAL",
            "isBatch": False,
            "group": "Cursore del Mouse",
            "wrapperKind": "normal-wrapper",
            "wrapperNote": WIN_NORMAL_NOTE.format(paired="WindowSetCursorFile"),
            "pairedSymbol": "WindowSetCursorFile",
            "cExport": "WindowSetCursorFile",
            "signature": "FWindowSetCursorFile(window: HWND, path) -> int",
            "description": "Carica un cursore statico (`.cur`) o animato (`.ani`) da file su disco e lo imposta come cursore della finestra Win32.",
            "params": [
                {
                    "name": "window",
                    "type": "HWND",
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": "Handle Win32 della finestra restituita da `FWindow`.",
                },
                {
                    "name": "path",
                    "type": "str | bytes | os.PathLike",
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": "Percorso del file cursore `.cur` o `.ani` (accetta `str`, `bytes` o `pathlib.Path`; non può essere vuoto o contenere `\\0`).",
                },
            ],
            "returnType": "int",
            "returnDescription": "Codice Win32: `0` (`ERROR_SUCCESS`) se caricato e applicato, oppure codice positivo > 0 (`1400`, `87`, o errore `LoadCursorFromFileW`).",
            "minimalExample": (
                "from PyBitEngine import FWindowSetCursorFile\n"
                "rc = FWindowSetCursorFile(win, \"assets/sword.cur\")"
            ),
            "fullExample": (
                "from PyBitEngine import FWindowSetCursorFile\n"
                "rc = FWindowSetCursorFile(\n"
                "    win,                          # window: handle Win32 della finestra\n"
                "    \"assets/sword.cur\"            # path: percorso del file .cur o .ani\n"
                ")"
            ),
            "cSignature": "int WindowSetCursorFile(HWND window, const wchar_t *path)",
            "nativeBehavior": (
                "Carica il file `.cur`/`.ani` tramite `LoadCursorFromFileW`, assegna lo stato `PBE_CURSOR_CUSTOM` (100) "
                "e gestisce automaticamente `DestroyCursor` quando il cursore viene sostituito o alla chiusura della finestra."
            ),
            "validationRules": [
                "`window` deve essere un handle `HWND` gestito valido (non `bool`).",
                "`path` viene convertito con `os.fsdecode(os.fspath(path))`: stringhe vuote o contenenti byte NUL (`\\0`) restituiscono `87` (`ERROR_INVALID_PARAMETER`).",
            ],
            "errorCodes": win_err_codes,
            "dimension": "core",
            "tips": [
                "Dopo `FWindowSetCursorFile`, `FWindowGetCursor(win)` restituirà `PBE_CURSOR_CUSTOM` (`100`).",
                "La DLL distrugge automaticamente l'`HCURSOR` precedente quando cambi cursore o chiudi la finestra: nessun leak manuale da gestire.",
            ],
            "warnings": win_cursor_warnings,
            "limits": [
                "Supporta i formati nativi Windows `.cur` (statico) e `.ani` (animato).",
            ],
        },
        {
            "id": "PBE_WINDOW.WindowSetCursorFile",
            "name": "WindowSetCursorFile",
            "module": "PBE_WINDOW",
            "dll": "pbe_window.dll",
            "lane": "max",
            "tier": "MAX",
            "isBatch": False,
            "group": "Cursore del Mouse",
            "wrapperKind": "max-direct",
            "wrapperNote": WIN_MAX_NOTE.format(c_export="WindowSetCursorFile", paired="FWindowSetCursorFile"),
            "pairedSymbol": "FWindowSetCursorFile",
            "cExport": "WindowSetCursorFile",
            "signature": "WindowSetCursorFile(hwnd: c_void_p, path: c_wchar_p) -> c_int32",
            "description": "Carica un cursore `.cur` o `.ani` da percorso UTF-16 `wchar_t*` e lo applica alla finestra Win32 (puntatore diretto ABI C MAX).",
            "params": [
                {
                    "name": "hwnd",
                    "type": "c_void_p",
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": "Handle `HWND` della finestra Win32. (ABI C diretta: posizionale obbligatorio, nessun default).",
                },
                {
                    "name": "path",
                    "type": "c_wchar_p",
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": "Percorso UTF-16 (`str`) del file `.cur` o `.ani`. (ABI C diretta: posizionale obbligatorio, nessun default).",
                },
            ],
            "returnType": "c_int32",
            "returnDescription": "Codice Win32: `0` (`ERROR_SUCCESS`) se riuscito, oppure codice errore Win32 positivo (`> 0`).",
            "minimalExample": (
                "from PyBitEngine import WindowSetCursorFile\n"
                "rc = WindowSetCursorFile(win, \"assets/sword.cur\")"
            ),
            "fullExample": (
                "from PyBitEngine import WindowSetCursorFile\n"
                "rc = WindowSetCursorFile(\n"
                "    win,                          # hwnd: handle Win32 della finestra\n"
                "    \"assets/sword.cur\"            # path: percorso UTF-16 del file .cur o .ani\n"
                ")"
            ),
            "cSignature": "int WindowSetCursorFile(HWND window, const wchar_t *path)",
            "nativeBehavior": (
                "Invoca `LoadCursorFromFileW(path)` e applica l'`HCURSOR` alla finestra (con `SendMessageW` se cross-thread), "
                "distruggendo l'handle in automatico se l'invio fallisce."
            ),
            "validationRules": [
                "`hwnd` deve essere un handle gestito valido; `path` deve essere una stringa UTF-16 non nulla e non vuota.",
            ],
            "errorCodes": win_err_codes,
            "dimension": "core",
            "tips": [
                "Preferisci `FWindowSetCursorFile` se lavori con oggetti `pathlib.Path` o `bytes`.",
            ],
            "warnings": win_cursor_warnings + [MAX_WARNING],
            "limits": [
                "Formati supportati da Win32 `LoadCursorFromFileW`: `.cur` e `.ani`.",
            ],
        },
        {
            "id": "PBE_WINDOW.FWindowResetCursor",
            "name": "FWindowResetCursor",
            "module": "PBE_WINDOW",
            "dll": "pbe_window.dll",
            "lane": "normal",
            "tier": "NORMAL",
            "isBatch": False,
            "group": "Cursore del Mouse",
            "wrapperKind": "normal-wrapper",
            "wrapperNote": WIN_NORMAL_NOTE.format(paired="WindowResetCursor"),
            "pairedSymbol": "WindowResetCursor",
            "cExport": "WindowResetCursor",
            "signature": "FWindowResetCursor(window: HWND) -> int",
            "description": "Ripristina il cursore della finestra alla freccia predefinita di Windows (`PBE_CURSOR_ARROW`), rendendolo nuovamente visibile se era nascosto e liberando eventuali cursori custom `.cur`/`.ani`.",
            "params": [
                {
                    "name": "window",
                    "type": "HWND",
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": "Handle Win32 della finestra restituita da `FWindow`.",
                },
            ],
            "returnType": "int",
            "returnDescription": "Codice Win32: `0` (`ERROR_SUCCESS`) se ripristinato, `1400` se `window` non è valido.",
            "minimalExample": (
                "from PyBitEngine import FWindowResetCursor\n"
                "rc = FWindowResetCursor(win)"
            ),
            "fullExample": (
                "from PyBitEngine import FWindowResetCursor\n"
                "rc = FWindowResetCursor(\n"
                "    win                           # window: handle Win32 della finestra\n"
                ")"
            ),
            "cSignature": "int WindowResetCursor(HWND window)",
            "nativeBehavior": "Equivale in C a `WindowSetCursor(window, PBE_CURSOR_ARROW)`: ripristina la freccia di sistema e distrugge eventuali cursori custom.",
            "validationRules": [
                "`window` deve essere un handle `HWND` valido gestito da PyBitEngine (non `bool`).",
            ],
            "errorCodes": [
                "`0` (`ERROR_SUCCESS`): cursore ripristinato a `PBE_CURSOR_ARROW`.",
                "`1400` (`ERROR_INVALID_WINDOW_HANDLE`): handle finestra non valido o già chiuso.",
            ],
            "dimension": "core",
            "tips": win_cursor_tips,
            "warnings": win_cursor_warnings,
            "limits": [
                "Ripristina sempre a `PBE_CURSOR_ARROW` (`0`) e rimuove lo stato `PBE_CURSOR_NONE`.",
            ],
        },
        {
            "id": "PBE_WINDOW.WindowResetCursor",
            "name": "WindowResetCursor",
            "module": "PBE_WINDOW",
            "dll": "pbe_window.dll",
            "lane": "max",
            "tier": "MAX",
            "isBatch": False,
            "group": "Cursore del Mouse",
            "wrapperKind": "max-direct",
            "wrapperNote": WIN_MAX_NOTE.format(c_export="WindowResetCursor", paired="FWindowResetCursor"),
            "pairedSymbol": "FWindowResetCursor",
            "cExport": "WindowResetCursor",
            "signature": "WindowResetCursor(hwnd: c_void_p) -> c_int32",
            "description": "Ripristina il cursore della finestra Win32 a `PBE_CURSOR_ARROW` tramite puntatore diretto ABI C MAX.",
            "params": [
                {
                    "name": "hwnd",
                    "type": "c_void_p",
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": "Handle `HWND` della finestra Win32. (ABI C diretta: posizionale obbligatorio, nessun default).",
                },
            ],
            "returnType": "c_int32",
            "returnDescription": "Codice Win32: `0` (`ERROR_SUCCESS`) se ripristinato, `1400` se `hwnd` non valido.",
            "minimalExample": (
                "from PyBitEngine import WindowResetCursor\n"
                "rc = WindowResetCursor(win)"
            ),
            "fullExample": (
                "from PyBitEngine import WindowResetCursor\n"
                "rc = WindowResetCursor(\n"
                "    win                           # hwnd: handle Win32 della finestra\n"
                ")"
            ),
            "cSignature": "int WindowResetCursor(HWND window)",
            "nativeBehavior": "Chiama direttamente `WindowSetCursor(window, PBE_CURSOR_ARROW)` in `pbe_window.dll`.",
            "validationRules": [
                "`hwnd` deve essere un handle `HWND` gestito da PyBitEngine.",
            ],
            "errorCodes": [
                "`0` (`ERROR_SUCCESS`): cursore ripristinato.",
                "`1400` (`ERROR_INVALID_WINDOW_HANDLE`): handle non valido.",
            ],
            "dimension": "core",
            "tips": ["Equivale a `WindowSetCursor(win, PBE_CURSOR_ARROW)`."],
            "warnings": win_cursor_warnings + [MAX_WARNING],
            "limits": ["Ripristina sempre a `PBE_CURSOR_ARROW` (`0`)."],
        },
        {
            "id": "PBE_WINDOW.FWindowGetCursor",
            "name": "FWindowGetCursor",
            "module": "PBE_WINDOW",
            "dll": "pbe_window.dll",
            "lane": "normal",
            "tier": "NORMAL",
            "isBatch": False,
            "group": "Cursore del Mouse",
            "wrapperKind": "normal-wrapper",
            "wrapperNote": WIN_NORMAL_NOTE.format(paired="WindowGetCursor"),
            "pairedSymbol": "WindowGetCursor",
            "cExport": "WindowGetCursor",
            "signature": "FWindowGetCursor(window: HWND) -> int | None",
            "description": "Restituisce la costante `PBE_CURSOR_*` attualmente attiva sulla finestra (`-1` se nascosto o flag `PBE_HIDECURSOR`, `0..13` preset di sistema, `100` se custom da file), oppure `None` se l'handle non è valido.",
            "params": [
                {
                    "name": "window",
                    "type": "HWND",
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": "Handle Win32 della finestra restituita da `FWindow`.",
                },
            ],
            "returnType": "int | None",
            "returnDescription": "Costante intera `PBE_CURSOR_*` attiva (`-1`, `0..13` o `100` `PBE_CURSOR_CUSTOM`), oppure `None` in caso di finestra non valida.",
            "minimalExample": (
                "from PyBitEngine import FWindowGetCursor\n"
                "cur = FWindowGetCursor(win)"
            ),
            "fullExample": (
                "from PyBitEngine import FWindowGetCursor, PBE_CURSOR_HAND\n"
                "cur = FWindowGetCursor(\n"
                "    win                           # window: handle Win32 della finestra\n"
                ")\n"
                "is_hand = cur == PBE_CURSOR_HAND"
            ),
            "cSignature": "int WindowGetCursor(HWND window, int32_t *out_cursor)",
            "nativeBehavior": (
                "Legge in modo thread-safe sotto `AcquireSRWLockShared` lo stato corrente del cursore nella struttura `PBE_WindowData`; "
                "se è attivo `cursor_hidden` o il flag finestra `PBE_HIDECURSOR`, restituisce `PBE_CURSOR_NONE` (`-1`)."
            ),
            "validationRules": [
                "`window` deve essere un handle `HWND` gestito valido (se `bool` o chiuso, restituisce `None`).",
            ],
            "errorCodes": [
                "`int` (`PBE_CURSOR_*`): lettura riuscita (`-1` = nascosto, `0` = freccia, `11` = mano, `100` = custom).",
                "`None`: handle `window` non valido, booleano o finestra già chiusa.",
            ],
            "dimension": "core",
            "tips": [
                "Attenzione a non scrivere `if not FWindowGetCursor(win):` per testare errori: `PBE_CURSOR_ARROW` vale `0` (che è falsy in Python)! Controlla sempre `if cur is None:`.",
            ],
            "warnings": [
                "Ricorda che `PBE_CURSOR_ARROW == 0` è falsy in Python: usa `cur is None` (mai `not cur`) per distinguere un errore dal cursore freccia predefinito.",
            ],
            "limits": [
                "Lettura protetta da SRWLock condiviso: sicura anche da thread secondari.",
            ],
        },
        {
            "id": "PBE_WINDOW.WindowGetCursor",
            "name": "WindowGetCursor",
            "module": "PBE_WINDOW",
            "dll": "pbe_window.dll",
            "lane": "max",
            "tier": "MAX",
            "isBatch": False,
            "group": "Cursore del Mouse",
            "wrapperKind": "max-direct",
            "wrapperNote": WIN_MAX_NOTE.format(c_export="WindowGetCursor", paired="FWindowGetCursor"),
            "pairedSymbol": "FWindowGetCursor",
            "cExport": "WindowGetCursor",
            "signature": "WindowGetCursor(hwnd: c_void_p, out_cursor_id: POINTER(c_int32)) -> c_int32",
            "description": "Scrive in `out_cursor_id` la costante `PBE_CURSOR_*` attiva sulla finestra Win32 tramite puntatore diretto ABI C MAX.",
            "params": [
                {
                    "name": "hwnd",
                    "type": "c_void_p",
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": "Handle `HWND` della finestra Win32. (ABI C diretta: posizionale obbligatorio, nessun default).",
                },
                {
                    "name": "out_cursor_id",
                    "type": "POINTER(c_int32)",
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": "Puntatore `ctypes.byref(c_int32())` dove la DLL scrive l'ID `PBE_CURSOR_*`. (ABI C diretta: posizionale obbligatorio, nessun default).",
                },
            ],
            "returnType": "c_int32",
            "returnDescription": "Codice Win32: `0` (`ERROR_SUCCESS`) se scritto in `out_cursor_id`, `87` se `out_cursor_id` è NULL, `1400` se `hwnd` non valido.",
            "minimalExample": (
                "import ctypes\n"
                "from PyBitEngine import WindowGetCursor\n"
                "out_cursor = ctypes.c_int32(0)\n"
                "rc = WindowGetCursor(win, ctypes.byref(out_cursor))"
            ),
            "fullExample": (
                "import ctypes\n"
                "from PyBitEngine import WindowGetCursor\n"
                "out_cursor = ctypes.c_int32(0)\n"
                "rc = WindowGetCursor(\n"
                "    win,                          # hwnd: handle Win32 della finestra\n"
                "    ctypes.byref(out_cursor)      # out_cursor_id: puntatore c_int32 di uscita\n"
                ")"
            ),
            "cSignature": "int WindowGetCursor(HWND window, int32_t *out_cursor)",
            "nativeBehavior": "Acquisisce lo SRWLock condiviso della finestra e scrive in `*out_cursor` l'ID `PBE_CURSOR_*` corrente (`-1` se nascosto).",
            "validationRules": [
                "`out_cursor_id` non può essere NULL (altrimenti restituisce `87` `ERROR_INVALID_PARAMETER`).",
                "`hwnd` deve essere un handle gestito valido (altrimenti `1400` `ERROR_INVALID_WINDOW_HANDLE`).",
            ],
            "errorCodes": win_err_codes,
            "dimension": "core",
            "tips": ["In Python standard usa `FWindowGetCursor(win)` che gestisce automaticamente il buffer `c_int32`."],
            "warnings": win_cursor_warnings + [MAX_WARNING],
            "limits": ["Lettura protetta da SRWLock condiviso."],
        },
    ]


def build_new_event_functions() -> list[dict[str, Any]]:
    fns: list[dict[str, Any]] = []

    # 1. EventMousePos & FEventMousePos
    fns.append({
        "id": "PBE_EVENT.FEventMousePos",
        "name": "FEventMousePos",
        "module": "PBE_EVENT",
        "dll": "pbe_window.dll",
        "lane": "normal",
        "tier": "NORMAL",
        "isBatch": False,
        "group": "Mouse su Finestra",
        "wrapperKind": "normal-wrapper",
        "wrapperNote": EV_NORMAL_NOTE.format(paired="EventMousePos"),
        "pairedSymbol": "EventMousePos",
        "cExport": "EventMousePos",
        "signature": "FEventMousePos(window = None) -> tuple[int, int] | None",
        "description": "Restituisce la posizione corrente `(x, y)` del cursore del mouse in coordinate client (pixel relativi all'angolo in alto a sinistra della finestra), oppure `None` se la finestra non è disponibile.",
        "params": [
            {
                "name": "window",
                "type": "HWND | None",
                "required": False,
                "defaultValue": "None",
                "keywordOnly": False,
                "description": "Handle `HWND` della finestra target; `None` seleziona automaticamente la finestra principale PyBitEngine. (Default: None).",
            },
        ],
        "returnType": "tuple[int, int] | None",
        "returnDescription": "Tupla `(x, y)` in pixel client della finestra (può essere negativa o oltre i bordi se il cursore è fuori finestra), oppure `None` in caso di errore (verifica `FEventLastError()`).",
        "minimalExample": (
            "from PyBitEngine import FEventMousePos\n"
            "pos = FEventMousePos()  # legge (x, y) client sulla finestra principale"
        ),
        "fullExample": (
            "from PyBitEngine import FEventMousePos\n"
            "pos = FEventMousePos(\n"
            "    window=win                    # window: handle HWND target (default: None = finestra principale)\n"
            ")"
        ),
        "cSignature": "int EventMousePos(HWND window, int *out_x, int *out_y)",
        "nativeBehavior": (
            "Interroga `GetCursorPos` + `ScreenToClient` in `pbe_window.dll` risolvendo `window=None` sulla finestra principale "
            "attiva (o sulla finestra del renderer). Imposta `EventLastError` a `PBE_EV_OK` (0) o `PBE_EV_INVALID_ARG` (-5)."
        ),
        "validationRules": [
            "`window` può essere `None` (finestra principale) o un `HWND` valido; passare un `bool` fallisce impostando `PBE_EV_INVALID_ARG` (`-5`) e restituendo `None`.",
            "Le coordinate restituite sono pixel **client** (schermo): per ottenere coordinate mondo con camera/zoom/rotazione passa `(x, y)` a `FDx12ScreenToWorld` oppure usa direttamente `FEventWidgetHitTest` / `FEventWidgetIsHovered`.",
        ],
        "errorCodes": [
            "`(x, y)` (`tuple[int, int]`): lettura riuscita (`FEventLastError() == 0`).",
            "`None`: nessuna finestra valida attiva oppure argomento non valido (`FEventLastError() == -5` `PBE_EV_INVALID_ARG`).",
        ],
        "dimension": "core",
        "tips": [
            "Utile per mirini, tooltip o polling immediato della posizione del puntatore senza dover registrare un callback `FNewMouseMoveEvent`.",
            "Per verificare se il cursore sta sopra un widget con supporto automatico di Camera e Parallasse Z, usa `FEventWidgetIsHovered`.",
        ],
        "warnings": [
            "Le coordinate restituite possono essere fuori da `[0..w, 0..h]` quando il mouse si trova fuori dalla finestra.",
        ],
        "limits": [
            "Risoluzione al singolo pixel client Win32 (`int32`).",
        ],
    })

    fns.append({
        "id": "PBE_EVENT.EventMousePos",
        "name": "EventMousePos",
        "module": "PBE_EVENT",
        "dll": "pbe_window.dll",
        "lane": "max",
        "tier": "MAX",
        "isBatch": False,
        "group": "Mouse su Finestra",
        "wrapperKind": "max-direct",
        "wrapperNote": EV_MAX_NOTE.format(c_export="EventMousePos", paired="FEventMousePos"),
        "pairedSymbol": "FEventMousePos",
        "cExport": "EventMousePos",
        "signature": "EventMousePos(window: c_void_p, out_x: POINTER(c_int32), out_y: POINTER(c_int32)) -> c_int32",
        "description": "Scrive la posizione corrente del cursore del mouse in coordinate client dentro `out_x` e `out_y` tramite puntatore diretto ABI C MAX.",
        "params": [
            {
                "name": "window",
                "type": "c_void_p",
                "required": True,
                "defaultValue": None,
                "keywordOnly": False,
                "description": "Handle `HWND` della finestra (`None` per finestra principale). (ABI C diretta: posizionale obbligatorio, nessun default).",
            },
            {
                "name": "out_x",
                "type": "POINTER(c_int32)",
                "required": True,
                "defaultValue": None,
                "keywordOnly": False,
                "description": "Puntatore `c_int` dove scrivere la coordinata X client. (ABI C diretta: posizionale obbligatorio, nessun default).",
            },
            {
                "name": "out_y",
                "type": "POINTER(c_int32)",
                "required": True,
                "defaultValue": None,
                "keywordOnly": False,
                "description": "Puntatore `c_int` dove scrivere la coordinata Y client. (ABI C diretta: posizionale obbligatorio, nessun default).",
            },
        ],
        "returnType": "c_int32",
        "returnDescription": "`0` (`PBE_EV_OK`) se riuscito scrivendo `out_x`/`out_y`, oppure `-5` (`PBE_EV_INVALID_ARG`) se puntatori nulli o finestra non valida.",
        "minimalExample": (
            "import ctypes\n"
            "from PyBitEngine import EventMousePos\n"
            "ox, oy = ctypes.c_int(0), ctypes.c_int(0)\n"
            "rc = EventMousePos(win, ctypes.byref(ox), ctypes.byref(oy))"
        ),
        "fullExample": (
            "import ctypes\n"
            "from PyBitEngine import EventMousePos\n"
            "ox, oy = ctypes.c_int(0), ctypes.c_int(0)\n"
            "rc = EventMousePos(\n"
            "    win,                          # window: handle HWND (o None per finestra principale)\n"
            "    ctypes.byref(ox),             # out_x: puntatore c_int per coordinata X client\n"
            "    ctypes.byref(oy)              # out_y: puntatore c_int per coordinata Y client\n"
            ")"
        ),
        "cSignature": "int EventMousePos(HWND window, int *out_x, int *out_y)",
        "nativeBehavior": "Chiama `GetCursorPos` + `ScreenToClient` scrivendo i pixel client in `*out_x` e `*out_y` e aggiornando `EventLastError`.",
        "validationRules": [
            "`out_x` e `out_y` devono essere puntatori non nulli, altrimenti restituisce `PBE_EV_INVALID_ARG` (`-5`).",
        ],
        "errorCodes": [
            "`0` (`PBE_EV_OK`): coordinate scritte correttamente.",
            "`-5` (`PBE_EV_INVALID_ARG`): puntatore nullo, finestra non valida o `GetCursorPos`/`ScreenToClient` fallita.",
        ],
        "dimension": "core",
        "tips": ["Usa `FEventMousePos(win)` in codice Python standard per ricevere direttamente la tupla `(x, y)`."],
        "warnings": [MAX_WARNING],
        "limits": ["Restituisce pixel client interi `int32`."],
    })

    # 2. EventWidgetHitTest & FEventWidgetHitTest
    fns.append({
        "id": "PBE_EVENT.FEventWidgetHitTest",
        "name": "FEventWidgetHitTest",
        "module": "PBE_EVENT",
        "dll": "pbe_window.dll",
        "lane": "normal",
        "tier": "NORMAL",
        "isBatch": False,
        "group": "Eventi Mouse su Widget",
        "wrapperKind": "normal-wrapper",
        "wrapperNote": EV_NORMAL_NOTE.format(paired="EventWidgetHitTest"),
        "pairedSymbol": "EventWidgetHitTest",
        "cExport": "EventWidgetHitTest",
        "signature": "FEventWidgetHitTest(object_type: int, object_id: int, x: int, y: int, window = None) -> bool",
        "description": (
            "Verifica in modo consapevole di **Camera 2D, spazio WORLD/HUD e bande di Parallasse Z** se il punto client `(x, y)` "
            "colpisce la sagoma reale dell'elemento (`PBE_WIDGET_RECT`, `PBE_WIDGET_TEXT`, `PBE_WIDGET_SPRITE`/`PBE_WIDGET_GIF`/`PBE_WIDGET_MEDIA` o `PBE_WIDGET_LINE`)."
        ),
        "params": [
            {
                "name": "object_type",
                "type": "int",
                "required": True,
                "defaultValue": None,
                "keywordOnly": False,
                "description": "Tipo widget: `PBE_WIDGET_RECT` (0), `PBE_WIDGET_TEXT` (1), `PBE_WIDGET_SPRITE`/`PBE_WIDGET_GIF`/`PBE_WIDGET_MEDIA` (2), `PBE_WIDGET_LINE` (3).",
            },
            {
                "name": "object_id",
                "type": "int",
                "required": True,
                "defaultValue": None,
                "keywordOnly": False,
                "description": "ID numerico `int32` dell'elemento da testare.",
            },
            {
                "name": "x",
                "type": "int",
                "required": True,
                "defaultValue": None,
                "keywordOnly": False,
                "description": "Coordinata X in pixel client della finestra.",
            },
            {
                "name": "y",
                "type": "int",
                "required": True,
                "defaultValue": None,
                "keywordOnly": False,
                "description": "Coordinata Y in pixel client della finestra.",
            },
            {
                "name": "window",
                "type": "HWND | None",
                "required": False,
                "defaultValue": "None",
                "keywordOnly": False,
                "description": "Handle `HWND` della finestra (`None` risolve la finestra attiva/renderer). (Default: None).",
            },
        ],
        "returnType": "bool",
        "returnDescription": "`True` se il punto client `(x, y)` cade dentro l'elemento (tenendo conto di Camera, spazio HUD/WORLD e Parallasse Z), `False` altrimenti o su argomenti non validi.",
        "minimalExample": (
            "from PyBitEngine import FEventWidgetHitTest, PBE_WIDGET_RECT\n"
            "hit = FEventWidgetHitTest(PBE_WIDGET_RECT, 10, 240, 180)"
        ),
        "fullExample": (
            "from PyBitEngine import FEventWidgetHitTest, PBE_WIDGET_RECT\n"
            "hit = FEventWidgetHitTest(\n"
            "    PBE_WIDGET_RECT,              # object_type: tipo widget (0=Rect, 1=Text, 2=Sprite/GIF, 3=Line)\n"
            "    10,                           # object_id: ID univoco dell'elemento\n"
            "    240,                          # x: coordinata X in pixel client\n"
            "    180,                          # y: coordinata Y in pixel client\n"
            "    window=win                    # window: handle HWND target (default: None)\n"
            ")"
        ),
        "cSignature": "int EventWidgetHitTest(HWND window, uint32_t object_type, int32_t object_id, int x, int y)",
        "nativeBehavior": (
            "Per elementi in `PBE_SPACE_WORLD` legge lo Z dell'oggetto (`Pbe*GetZ`) e converte `(x, y)` client in coordinate mondo "
            "usando `PbeDx12ScreenToWorldForWindowZ` (inclusi camera, zoom, rotazione e fattore di parallasse della banda Z); "
            "per elementi in `PBE_SPACE_HUD` usa direttamente i pixel client."
        ),
        "validationRules": [
            "`object_type` deve essere compreso tra `0` (`PBE_WIDGET_RECT`) e `3` (`PBE_WIDGET_LINE`); valori booleani su qualsiasi parametro sono rifiutati (`False` + `PBE_EV_INVALID_ARG`).",
            "`x` e `y` sono coordinate client intere (`int32`), NON coordinate mondo: la conversione Camera + Parallasse Z è automatica.",
        ],
        "errorCodes": [
            "`True` / `False`: risultato dell'hit-test (in caso di argomento non valido restituisce `False` e imposta `FEventLastError() == -5` `PBE_EV_INVALID_ARG`).",
        ],
        "dimension": "core",
        "tips": [
            "A differenza di `FRectHitTest(id, wx, wy)` che lavora in coordinate mondo pure, `FEventWidgetHitTest` accetta direttamente i pixel schermo del mouse e compensa Camera, Zoom, Rotazione e Parallasse Z!",
        ],
        "warnings": [
            "Se un oggetto è nascosto (`*Hide`) o non esiste, l'hit-test restituisce sempre `False`.",
        ],
        "limits": [
            "Supporta tutti i 4 tipi widget: Rect (`0`), Text (`1`), Sprite/GIF/Media (`2`), Line (`3`).",
        ],
    })

    fns.append({
        "id": "PBE_EVENT.EventWidgetHitTest",
        "name": "EventWidgetHitTest",
        "module": "PBE_EVENT",
        "dll": "pbe_window.dll",
        "lane": "max",
        "tier": "MAX",
        "isBatch": False,
        "group": "Eventi Mouse su Widget",
        "wrapperKind": "max-direct",
        "wrapperNote": EV_MAX_NOTE.format(c_export="EventWidgetHitTest", paired="FEventWidgetHitTest"),
        "pairedSymbol": "FEventWidgetHitTest",
        "cExport": "EventWidgetHitTest",
        "signature": "EventWidgetHitTest(window: c_void_p, object_type: c_uint32, object_id: c_int32, x: c_int32, y: c_int32) -> c_int32",
        "description": "Esegue l'hit-test consapevole di Camera e Parallasse Z su un elemento della scena a coordinate client `(x, y)` tramite puntatore diretto ABI C MAX.",
        "params": [
            {"name": "window", "type": "c_void_p", "required": True, "defaultValue": None, "keywordOnly": False, "description": "Handle `HWND` della finestra (`None` risolve la finestra attiva). (ABI C diretta: posizionale obbligatorio, nessun default)."},
            {"name": "object_type", "type": "c_uint32", "required": True, "defaultValue": None, "keywordOnly": False, "description": "Tipo widget (`0..3`: `PBE_WIDGET_*`). (ABI C diretta: posizionale obbligatorio, nessun default)."},
            {"name": "object_id", "type": "c_int32", "required": True, "defaultValue": None, "keywordOnly": False, "description": "ID numerico `int32` del widget. (ABI C diretta: posizionale obbligatorio, nessun default)."},
            {"name": "x", "type": "c_int32", "required": True, "defaultValue": None, "keywordOnly": False, "description": "Coordinata X client in pixel. (ABI C diretta: posizionale obbligatorio, nessun default)."},
            {"name": "y", "type": "c_int32", "required": True, "defaultValue": None, "keywordOnly": False, "description": "Coordinata Y client in pixel. (ABI C diretta: posizionale obbligatorio, nessun default)."},
        ],
        "returnType": "c_int32",
        "returnDescription": "Predicato C: `1` se il punto colpisce l'elemento, `0` se non colpisce o se i parametri non sono validi (verifica `EventLastError()`).",
        "minimalExample": (
            "from PyBitEngine import EventWidgetHitTest, PBE_WIDGET_RECT\n"
            "hit = EventWidgetHitTest(win, PBE_WIDGET_RECT, 10, 240, 180)"
        ),
        "fullExample": (
            "from PyBitEngine import EventWidgetHitTest, PBE_WIDGET_RECT\n"
            "hit = EventWidgetHitTest(\n"
            "    win,                          # window: handle HWND (o None)\n"
            "    PBE_WIDGET_RECT,              # object_type: tipo widget (0..3)\n"
            "    10,                           # object_id: ID dell'elemento\n"
            "    240,                          # x: coordinata X client\n"
            "    180                           # y: coordinata Y client\n"
            ")"
        ),
        "cSignature": "int EventWidgetHitTest(HWND window, uint32_t object_type, int32_t object_id, int x, int y)",
        "nativeBehavior": "Converte `(x, y)` client in coordinate mondo con `PbeDx12ScreenToWorldForWindowZ` per oggetti WORLD (usando lo Z dell'oggetto) e interroga il modulo proprietario.",
        "validationRules": [
            "`object_type` deve essere `<= PBE_WIDGET_LINE` (`3`); in caso contrario restituisce `0` e imposta `EventLastError` a `PBE_EV_INVALID_ARG` (`-5`).",
        ],
        "errorCodes": [
            "`1`: il punto colpisce il widget.",
            "`0`: mancato contatto oppure argomento non valido (controlla `EventLastError()`).",
        ],
        "dimension": "core",
        "tips": ["Nota l'ordine parametri in MAX: `window` è il **primo** argomento, mentre in `FEventWidgetHitTest` è l'ultimo argomento opzionale."],
        "warnings": [MAX_WARNING],
        "limits": ["Supporta Rect (0), Text (1), Sprite/GIF (2), Line (3) con Camera + Parallasse Z."],
    })

    # 3. EventWidgetIsHovered & FEventWidgetIsHovered
    fns.append({
        "id": "PBE_EVENT.FEventWidgetIsHovered",
        "name": "FEventWidgetIsHovered",
        "module": "PBE_EVENT",
        "dll": "pbe_window.dll",
        "lane": "normal",
        "tier": "NORMAL",
        "isBatch": False,
        "group": "Eventi Mouse su Widget",
        "wrapperKind": "normal-wrapper",
        "wrapperNote": EV_NORMAL_NOTE.format(paired="EventWidgetIsHovered"),
        "pairedSymbol": "EventWidgetIsHovered",
        "cExport": "EventWidgetIsHovered",
        "signature": "FEventWidgetIsHovered(object_type: int, object_id: int, window = None) -> bool",
        "description": (
            "Verifica in tempo reale se il cursore del mouse del sistema operativo si trova attualmente sopra l'elemento specificato "
            "(controllando visibilità della finestra, z-order Windows tramite `WindowFromPoint`, area client, Camera 2D e Parallasse Z)."
        ),
        "params": [
            {
                "name": "object_type",
                "type": "int",
                "required": True,
                "defaultValue": None,
                "keywordOnly": False,
                "description": "Tipo widget: `PBE_WIDGET_RECT` (0), `PBE_WIDGET_TEXT` (1), `PBE_WIDGET_SPRITE`/`PBE_WIDGET_GIF`/`PBE_WIDGET_MEDIA` (2), `PBE_WIDGET_LINE` (3).",
            },
            {
                "name": "object_id",
                "type": "int",
                "required": True,
                "defaultValue": None,
                "keywordOnly": False,
                "description": "ID numerico `int32` dell'elemento da controllare.",
            },
            {
                "name": "window",
                "type": "HWND | None",
                "required": False,
                "defaultValue": "None",
                "keywordOnly": False,
                "description": "Handle `HWND` della finestra (`None` risolve la finestra attiva/renderer). (Default: None).",
            },
        ],
        "returnType": "bool",
        "returnDescription": "`True` se il cursore reale è sopra la finestra visibile (non coperta da altre finestre) e dentro la sagoma del widget; `False` altrimenti.",
        "minimalExample": (
            "from PyBitEngine import FEventWidgetIsHovered, PBE_WIDGET_RECT\n"
            "hovered = FEventWidgetIsHovered(PBE_WIDGET_RECT, 10)"
        ),
        "fullExample": (
            "from PyBitEngine import FEventWidgetIsHovered, PBE_WIDGET_RECT\n"
            "hovered = FEventWidgetIsHovered(\n"
            "    PBE_WIDGET_RECT,              # object_type: tipo widget (0=Rect, 1=Text, 2=Sprite/GIF, 3=Line)\n"
            "    10,                           # object_id: ID dell'elemento\n"
            "    window=win                    # window: handle HWND target (default: None)\n"
            ")"
        ),
        "cSignature": "int EventWidgetIsHovered(HWND window, uint32_t object_type, int32_t object_id)",
        "nativeBehavior": (
            "Controlla `IsWindowVisible`, `!IsIconic`, `GetCursorPos`, `WindowFromPoint == window || GetCapture == window`, "
            "`ScreenToClient` entro `GetClientRect` e infine `ObjectHitTest` con supporto Camera + Parallasse Z."
        ),
        "validationRules": [
            "`object_type` deve essere `0..3` (`PBE_WIDGET_*`); valori booleani su qualsiasi parametro sono rifiutati (`False` + `PBE_EV_INVALID_ARG`).",
            "Restituisce `False` se la finestra è minimizzata, nascosta o coperta da un'altra finestra nel punto del cursore (salvo cattura mouse attiva).",
        ],
        "errorCodes": [
            "`True` / `False`: stato hover istantaneo (in caso di argomento non valido imposta `FEventLastError() == -5` `PBE_EV_INVALID_ARG`).",
        ],
        "dimension": "core",
        "tips": [
            "Perfetto per verificare lo stato hover all'avvio o dopo aver spostato un pulsante/camera sotto il cursore fermo, senza aspettare il prossimo movimento del mouse.",
        ],
        "warnings": [
            "Non è un evento persistente: esegue un controllo immediato nel momento della chiamata. Per reazioni automatiche usa `FNew*MouseEnterEvent` e `FNew*MouseLeaveEvent`.",
        ],
        "limits": [
            "Supporta Rect (0), Text (1), Sprite/GIF/Media (2) e Line (3).",
        ],
    })

    fns.append({
        "id": "PBE_EVENT.EventWidgetIsHovered",
        "name": "EventWidgetIsHovered",
        "module": "PBE_EVENT",
        "dll": "pbe_window.dll",
        "lane": "max",
        "tier": "MAX",
        "isBatch": False,
        "group": "Eventi Mouse su Widget",
        "wrapperKind": "max-direct",
        "wrapperNote": EV_MAX_NOTE.format(c_export="EventWidgetIsHovered", paired="FEventWidgetIsHovered"),
        "pairedSymbol": "FEventWidgetIsHovered",
        "cExport": "EventWidgetIsHovered",
        "signature": "EventWidgetIsHovered(window: c_void_p, object_type: c_uint32, object_id: c_int32) -> c_int32",
        "description": "Verifica in tempo reale se il cursore OS è sopra il widget specificato tramite puntatore diretto ABI C MAX.",
        "params": [
            {"name": "window", "type": "c_void_p", "required": True, "defaultValue": None, "keywordOnly": False, "description": "Handle `HWND` della finestra (`None` per finestra attiva). (ABI C diretta: posizionale obbligatorio, nessun default)."},
            {"name": "object_type", "type": "c_uint32", "required": True, "defaultValue": None, "keywordOnly": False, "description": "Tipo widget (`0..3`: `PBE_WIDGET_*`). (ABI C diretta: posizionale obbligatorio, nessun default)."},
            {"name": "object_id", "type": "c_int32", "required": True, "defaultValue": None, "keywordOnly": False, "description": "ID numerico `int32` del widget. (ABI C diretta: posizionale obbligatorio, nessun default)."},
        ],
        "returnType": "c_int32",
        "returnDescription": "Predicato C: `1` se il cursore è attualmente sopra il widget, `0` altrimenti o su argomento non valido (verifica `EventLastError()`).",
        "minimalExample": (
            "from PyBitEngine import EventWidgetIsHovered, PBE_WIDGET_RECT\n"
            "hovered = EventWidgetIsHovered(win, PBE_WIDGET_RECT, 10)"
        ),
        "fullExample": (
            "from PyBitEngine import EventWidgetIsHovered, PBE_WIDGET_RECT\n"
            "hovered = EventWidgetIsHovered(\n"
            "    win,                          # window: handle HWND (o None)\n"
            "    PBE_WIDGET_RECT,              # object_type: tipo widget (0..3)\n"
            "    10                            # object_id: ID del widget\n"
            ")"
        ),
        "cSignature": "int EventWidgetIsHovered(HWND window, uint32_t object_type, int32_t object_id)",
        "nativeBehavior": "Esegue il controllo visibilità + `WindowFromPoint` + `ScreenToClient` + `ObjectHitTest` (Camera e Parallasse Z inclusi) in `pbe_window.dll`.",
        "validationRules": [
            "`object_type` deve essere `<= PBE_WIDGET_LINE` (`3`); altrimenti restituisce `0` e imposta `PBE_EV_INVALID_ARG` (`-5`).",
        ],
        "errorCodes": [
            "`1`: cursore sopra il widget.",
            "`0`: cursore altrove, finestra non visibile/coperta oppure argomento non valido.",
        ],
        "dimension": "core",
        "tips": ["In MAX `window` è il primo parametro; in `FEventWidgetIsHovered` è l'ultimo parametro opzionale."],
        "warnings": [MAX_WARNING],
        "limits": ["Supporta Rect (0), Text (1), Sprite/GIF/Media (2), Line (3)."],
    })

    # 4. 30 Per-module typed widget mouse event wrappers
    widget_specs = [
        ("Rect", "rect_id", "un Rect", "PBE_WIDGET_RECT"),
        ("Text", "text_id", "un Text", "PBE_WIDGET_TEXT"),
        ("Sprite", "sprite_id", "uno Sprite", "PBE_WIDGET_SPRITE"),
        ("MediaGif", "gif_id", "uno Sprite GIF (MediaGif)", "PBE_WIDGET_GIF"),
        ("Line", "line_id", "una Line", "PBE_WIDGET_LINE"),
    ]
    event_specs = [
        (
            "MouseEvent",
            "EventWidgetMouseAdd",
            "uint64_t EventWidgetMouseAdd(uint32_t object_type, int32_t object_id, int event_type, int button, void *callback)",
            "Registra una callback Python per click, pressione, rilascio, movimento o drag-and-drop del mouse mirato a {subj} specifico (scorciatoia tipizzata di `FNewWidgetMouseEvent` con `{const}`).",
            "La callback riceve `(x, y)` per click/press/release/motion oppure `(start_x, start_y, end_x, end_y)` per `MOUSE_DRAG_DROP`.",
        ),
        (
            "MouseMoveEvent",
            "EventWidgetMouseMoveAdd",
            "uint64_t EventWidgetMouseMoveAdd(uint32_t object_type, int32_t object_id, void *callback)",
            "Registra una callback Python `(x, y)` invocata mentre il cursore del mouse si muove sopra {subj} specifico (scorciatoia di `FNewWidgetMouseMoveEvent` con `{const}`).",
            "La callback riceve `(x, y)` in coordinate client della finestra.",
        ),
        (
            "MouseEnterEvent",
            "EventWidgetMouseEnterAdd",
            "uint64_t EventWidgetMouseEnterAdd(uint32_t object_type, int32_t object_id, void *callback)",
            "Registra una callback Python `(x, y)` invocata nel momento in cui il puntatore entra nella sagoma di {subj} (scorciatoia di `FNewWidgetMouseEnterEvent` con `{const}`).",
            "La callback riceve `(x, y)` di ingresso. Nelle transizioni tra widget adiacenti `MouseLeave` scatta sempre prima di `MouseEnter`.",
        ),
        (
            "MouseLeaveEvent",
            "EventWidgetMouseLeaveAdd",
            "uint64_t EventWidgetMouseLeaveAdd(uint32_t object_type, int32_t object_id, void *callback)",
            "Registra una callback Python a 0 argomenti invocata quando il puntatore esce dalla sagoma di {subj} (scorciatoia di `FNewWidgetMouseLeaveEvent` con `{const}`).",
            "La callback non riceve argomenti (`def on_leave(): ...`) e viene sempre eseguita prima di un eventuale `MouseEnter` sul widget adiacente.",
        ),
        (
            "MouseWheelEvent",
            "EventWidgetMouseWheelAdd",
            "uint64_t EventWidgetMouseWheelAdd(uint32_t object_type, int32_t object_id, void *callback)",
            "Registra una callback Python `(delta, x, y)` per la rotella verticale del mouse quando il cursore è sopra {subj} (scorciatoia di `FNewWidgetMouseWheelEvent` con `{const}`).",
            "La callback riceve `(delta, x, y)` dove `delta` è multiplo di `120` (positivo verso l'alto, negativo verso il basso).",
        ),
        (
            "MouseHWheelEvent",
            "EventWidgetMouseHWheelAdd",
            "uint64_t EventWidgetMouseHWheelAdd(uint32_t object_type, int32_t object_id, void *callback)",
            "Registra una callback Python `(delta, x, y)` per la rotella orizzontale (tilt wheel / touchpad) sopra {subj} (scorciatoia di `FNewWidgetMouseHWheelEvent` con `{const}`).",
            "La callback riceve `(delta, x, y)` per lo scorrimento orizzontale.",
        ),
    ]

    for wname, id_param, subj, wconst in widget_specs:
        for ev_suffix, c_export, c_sig, desc_tpl, cb_note in event_specs:
            fn_name = f"FNew{wname}{ev_suffix}"
            is_generic_mouse = ev_suffix == "MouseEvent"

            if is_generic_mouse:
                sig = f"{fn_name}({id_param}: int, event: int, button: int = MOUSE_NONE, callback = None) -> int"
                params = [
                    {
                        "name": id_param,
                        "type": "int",
                        "required": True,
                        "defaultValue": None,
                        "keywordOnly": False,
                        "description": f"ID numerico `int32` dell'elemento ({wname}) da monitorare.",
                    },
                    {
                        "name": "event",
                        "type": "int",
                        "required": True,
                        "defaultValue": None,
                        "keywordOnly": False,
                        "description": "Tipo evento mouse (`MOUSE_CLICKED`, `MOUSE_CLICK_PRESS`, `MOUSE_CLICK_RELEASE`, `MOUSE_MOTION`, `MOUSE_DRAG_DROP`).",
                    },
                    {
                        "name": "button",
                        "type": "int",
                        "required": False,
                        "defaultValue": "MOUSE_NONE",
                        "keywordOnly": False,
                        "description": "Pulsante mouse (`MOUSE_LEFT`, `MOUSE_RIGHT`, `MOUSE_MIDDLE`, `MOUSE_X1`, `MOUSE_X2`; default automatico `MOUSE_LEFT` per click/drag o `MOUSE_NONE` per motion). Può essere omesso passando direttamente `callback` come 3° argomento. (Default: MOUSE_NONE).",
                    },
                    {
                        "name": "callback",
                        "type": "Callable | None",
                        "required": False,
                        "defaultValue": "None",
                        "keywordOnly": False,
                        "description": f"Funzione Python invocata dal motore nativo. {cb_note} (Default: None).",
                    },
                ]
                min_ex = (
                    f"from PyBitEngine import {fn_name}, MOUSE_CLICKED\n"
                    f"def on_click(x, y):\n"
                    f"    pass\n"
                    f"ev_id = {fn_name}(10, MOUSE_CLICKED, on_click)"
                )
                full_ex = (
                    f"from PyBitEngine import {fn_name}, MOUSE_CLICKED, MOUSE_LEFT\n"
                    f"def on_click(x, y):\n"
                    f"    pass  # gestisci qui il click sul widget\n"
                    f"ev_id = {fn_name}(\n"
                    f"    10,                           # {id_param}: ID dell'elemento {wname}\n"
                    f"    MOUSE_CLICKED,                # event: tipo evento mouse\n"
                    f"    button=MOUSE_LEFT,            # button: pulsante mouse (default: MOUSE_NONE)\n"
                    f"    callback=on_click             # callback: funzione Python (default: None)\n"
                    f")"
                )
            else:
                sig = f"{fn_name}({id_param}: int, callback) -> int"
                params = [
                    {
                        "name": id_param,
                        "type": "int",
                        "required": True,
                        "defaultValue": None,
                        "keywordOnly": False,
                        "description": f"ID numerico `int32` dell'elemento ({wname}) da monitorare.",
                    },
                    {
                        "name": "callback",
                        "type": "Callable",
                        "required": True,
                        "defaultValue": None,
                        "keywordOnly": False,
                        "description": f"Funzione Python invocata dal motore nativo. {cb_note}",
                    },
                ]
                cb_sig_py = "()" if ev_suffix == "MouseLeaveEvent" else ("(delta, x, y)" if "Wheel" in ev_suffix else "(x, y)")
                min_ex = (
                    f"from PyBitEngine import {fn_name}\n"
                    f"def on_event{cb_sig_py}:\n"
                    f"    pass\n"
                    f"ev_id = {fn_name}(10, on_event)"
                )
                full_ex = (
                    f"from PyBitEngine import {fn_name}\n"
                    f"def on_event{cb_sig_py}:\n"
                    f"    pass  # gestisci qui l'evento sul widget\n"
                    f"ev_id = {fn_name}(\n"
                    f"    10,                           # {id_param}: ID dell'elemento {wname}\n"
                    f"    on_event                      # callback: funzione Python\n"
                    f")"
                )

            fns.append({
                "id": f"PBE_EVENT.{fn_name}",
                "name": fn_name,
                "module": "PBE_EVENT",
                "dll": "pbe_window.dll",
                "lane": "normal",
                "tier": "NORMAL",
                "isBatch": False,
                "group": "Eventi Mouse su Widget",
                "wrapperKind": "normal-wrapper",
                "wrapperNote": EV_NORMAL_NOTE.format(paired=c_export),
                "pairedSymbol": c_export,
                "cExport": c_export,
                "signature": sig,
                "description": desc_tpl.format(subj=subj, const=wconst),
                "params": params,
                "returnType": "int",
                "returnDescription": "ID `uint64 > 0` dell'evento registrato (da passare a `FRemoveEvent`), oppure `0` se la registrazione fallisce (controlla `FEventLastError()`).",
                "minimalExample": min_ex,
                "fullExample": full_ex,
                "cSignature": c_sig,
                "nativeBehavior": (
                    f"Inoltra automaticamente `{wconst}` al sottosistema eventi nativo di `pbe_window.dll` con hit-test "
                    "consapevole di Camera 2D, spazio WORLD/HUD e bande di Parallasse Z (`PbeDx12ScreenToWorldForWindowZ`). "
                    "Mantiene viva la callback Python fino a `FRemoveEvent(ev_id)` o alla chiusura della finestra."
                ),
                "validationRules": [
                    "Thread safety: registra e rimuovi gli eventi SOLO dal thread principale che ha creato la finestra, altrimenti riceverai `0` con `FEventLastError() == -6` (`PBE_EV_WRONG_THREAD`).",
                    f"`{id_param}` deve essere un `int32` (non `bool`) e `callback` deve essere chiamabile (`callable`), altrimenti restituisce `0` con `PBE_EV_INVALID_ARG` (`-5`).",
                    "Hit-test widget: tiene conto automaticamente di Camera 2D, zoom, rotazione, spazio `PBE_SPACE_HUD`/`PBE_SPACE_WORLD` e parallasse per banda Z.",
                ],
                "errorCodes": [
                    "`event_id > 0` (`uint64`): evento registrato con successo — salvalo per rimuoverlo con `FRemoveEvent(event_id)`.",
                    "`0`: registrazione fallita — chiama `FEventLastError()` (`-5` `PBE_EV_INVALID_ARG`, `-6` `PBE_EV_WRONG_THREAD`, `-4` `PBE_EV_OUT_OF_MEMORY`).",
                ],
                "dimension": "core",
                "tips": [
                    "Preferisci queste scorciatoie tipizzate (`FNewRectMouse*`, `FNewSpriteMouse*`, ecc.) per codice più leggibile senza dover ricordare le costanti `PBE_WIDGET_*`.",
                    "Per cambiare cursore su hover combina `FNew*MouseEnterEvent` (`FWindowSetCursor(win, PBE_CURSOR_HAND)`) e `FNew*MouseLeaveEvent` (`FWindowResetCursor(win)`): `MouseLeave` scatta sempre prima di `MouseEnter`.",
                ],
                "warnings": [
                    "Passa la funzione callback senza parentesi (`on_click`, mai `on_click()`), altrimenti Python la esegue subito e passa `None`.",
                    "Chiama le funzioni `PBE_EVENT` solo dal thread principale della finestra (`-6` `PBE_EV_WRONG_THREAD` da altri thread).",
                ],
                "limits": [
                    "Ogni evento ha un ID univoco a 64 bit; il trascinamento `MOUSE_DRAG_DROP` scatta dopo almeno `4 px` di spostamento.",
                ],
            })

    return fns


def main() -> None:
    cat = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))

    # 1. Remove duplicate constants from PBE_LINE (canonical homes: PBE_WORLD & PBE_COMMON)
    for mod in cat["modules"]:
        if mod["id"] == "PBE_LINE":
            mod["constants"] = [
                c for c in mod["constants"]
                if c["name"] not in ("PBE_WORLD_LINE", "PBE_BATCH_STAGGER")
            ]

    # 2. Add/update new constants in PBE_WINDOW and PBE_EVENT (idempotent)
    for mod in cat["modules"]:
        if mod["id"] == "PBE_WINDOW":
            by_cname = {c["name"]: idx for idx, c in enumerate(mod["constants"])}
            for c in NEW_WINDOW_CONSTANTS:
                if c["name"] in by_cname:
                    mod["constants"][by_cname[c["name"]]] = c
                else:
                    mod["constants"].append(c)
            mod["summary"] = (
                "Creazione e gestione di finestre Win32 native, preset di stile (windowed, fixed, borderless, fullscreen, overlay), "
                "cursori del mouse di sistema o personalizzati (.cur/.ani) e ritagli trasparenti verso il desktop."
            )
            if "Cursore del Mouse" not in mod["groups"]:
                # Place right after Proprietà Finestra
                idx = mod["groups"].index("Proprietà Finestra") + 1 if "Proprietà Finestra" in mod["groups"] else len(mod["groups"])
                mod["groups"].insert(idx, "Cursore del Mouse")
        elif mod["id"] == "PBE_EVENT":
            by_cname = {c["name"]: idx for idx, c in enumerate(mod["constants"])}
            for c in NEW_EVENT_CONSTANTS:
                if c["name"] in by_cname:
                    mod["constants"][by_cname[c["name"]]] = c
                else:
                    mod["constants"].append(c)
            mod["summary"] = (
                "Registrazione nativa di callback per tastiera, mouse, finestra, bordi Rect, polling cursore/hover (`FEventMousePos`, `FEventWidgetIsHovered`) "
                "e scorciatoie tipizzate per eventi mouse su widget (Rect, Text, Sprite/GIF, Line) con hit-test Camera + Parallasse Z."
            )

    # 3. Update existing functions whose signature or behavior changed in latest sources
    fn_by_name = {f["name"]: f for f in cat["functions"]}

    # 3a. FLineHitTestBatch(ids, x, y=None)
    if "FLineHitTestBatch" in fn_by_name:
        f = fn_by_name["FLineHitTestBatch"]
        f["signature"] = "FLineHitTestBatch(ids, x, y = None)"
        f["description"] = (
            "Verifica in blocco se ciascuna linea viene colpita dal/i punto/i indicato/i: accetta sia coordinate "
            "separate `(ids, x, y)` (scalari condivisi oppure liste parallele `xs, ys`) sia una sequenza di coppie "
            "`(ids, [(x0, y0), ...])` con `y=None`."
        )
        f["params"] = [
            {
                "name": "ids",
                "type": "Sequence[int]",
                "required": True,
                "defaultValue": None,
                "keywordOnly": False,
                "description": "Sequenza o buffer `int32` degli ID delle linee da testare.",
            },
            {
                "name": "x",
                "type": "float | Sequence[float] | Sequence[tuple[float, float]]",
                "required": True,
                "defaultValue": None,
                "keywordOnly": False,
                "description": "Se `y` è passato: coordinata X scalare o lista di coordinate X; se `y=None`: sequenza di coppie `(x, y)` o lista piatta `[x0, y0, ...]`.",
            },
            {
                "name": "y",
                "type": "float | Sequence[float] | None",
                "required": False,
                "defaultValue": "None",
                "keywordOnly": False,
                "description": "Coordinata Y scalare o lista di coordinate Y parallela a `x`; lascia `None` per passare coppie `(x, y)` dentro `x`. (Default: None).",
            },
        ]
        f["minimalExample"] = (
            "from PyBitEngine import FLineHitTestBatch\n"
            "hits = FLineHitTestBatch([10, 11, 12], [(120.0, 80.0), (200.0, 150.0), (320.0, 90.0)])"
        )
        f["fullExample"] = (
            "from PyBitEngine import FLineHitTestBatch\n"
            "hits = FLineHitTestBatch(\n"
            "    [10, 11, 12],                 # ids: ID delle linee del batch\n"
            "    [120.0, 200.0, 320.0],        # x: coordinate X (o coppie (x, y) se y=None)\n"
            "    y=[80.0, 150.0, 90.0]         # y: coordinate Y parallele a x (default: None)\n"
            ")"
        )
        bool_rule = "Valori booleani (`True`/`False`) su `ids`, `x` o `y` vengono rifiutati esplicitamente restituendo `PBE_ERR_INVALID_ARG` (`-5`)."
        if bool_rule not in f["validationRules"]:
            f["validationRules"].insert(0, bool_rule)

    # 3b. FLineHitTest bool rejection note
    if "FLineHitTest" in fn_by_name:
        f = fn_by_name["FLineHitTest"]
        bool_rule = "Valori booleani (`True`/`False`) passati per `id`, `x` o `y` vengono rifiutati restituendo `False`."
        if bool_rule not in f["validationRules"]:
            f["validationRules"].insert(0, bool_rule)

    # 3c. FNewMouseEvent tuple target delegation
    if "FNewMouseEvent" in fn_by_name:
        f = fn_by_name["FNewMouseEvent"]
        f["description"] = (
            "Registra una callback per un evento o pulsante del mouse su finestra, ID Rect oppure tupla "
            "`(object_type, object_id)` (delegata automaticamente a `FNewWidgetMouseEvent` con hit-test Camera + Parallasse Z)."
        )
        for p in f["params"]:
            if p["name"] == "target":
                p["description"] = (
                    "Finestra `HWND`, ID `Rect` oppure tupla `(PBE_WIDGET_*, object_id)` a cui limitare l'evento mouse "
                    "(`None` = finestra principale). (Default: None)."
                )
        tuple_tip = "Puoi passare `target=(PBE_WIDGET_SPRITE, 10)` a `FNewMouseEvent` oppure usare le scorciatoie dedicate `FNewSpriteMouseEvent`, `FNewRectMouseEvent`, `FNewTextMouseEvent`, `FNewMediaGifMouseEvent`, `FNewLineMouseEvent`."
        if tuple_tip not in f["tips"]:
            f["tips"].append(tuple_tip)

    # 3d. Update existing FNewWidgetMouse* & EventWidgetMouse* with parallax-Z and Leave-before-Enter notes
    for fname, f in fn_by_name.items():
        if fname.startswith(("FNewWidgetMouse", "EventWidgetMouse")):
            f["validationRules"] = [
                r for r in f["validationRules"]
                if "MOUSE_LEAVE" not in r and "MOUSE_ENTER" not in r
            ]
            rule = "Hit-test consapevole di Camera 2D, spazio WORLD/HUD e bande di Parallasse Z (`PbeDx12ScreenToWorldForWindowZ`); nelle transizioni hover `MouseLeave` scatta sempre prima di `MouseEnter`."
            if rule not in f["validationRules"]:
                f["validationRules"].append(rule)

    # 4. Append all 44 new functions (idempotent by name)
    new_fns = build_new_window_functions() + build_new_event_functions()
    added_count = 0
    for nf in new_fns:
        if nf["name"] not in fn_by_name:
            cat["functions"].append(nf)
            fn_by_name[nf["name"]] = nf
            added_count += 1
        else:
            # Replace in-place if already present so re-runs stay idempotent
            idx = next(i for i, x in enumerate(cat["functions"]) if x["name"] == nf["name"])
            cat["functions"][idx] = nf
            fn_by_name[nf["name"]] = nf

    # 5. Recompute per-module & global stats cleanly
    by_mod: dict[str, list[dict[str, Any]]] = {}
    for f in cat["functions"]:
        by_mod.setdefault(f["module"], []).append(f)

    for mod in cat["modules"]:
        mfns = by_mod.get(mod["id"], [])
        mod["counts"] = {
            "total": len(mfns),
            "normal": sum(1 for x in mfns if x["lane"] == "normal"),
            "normalBatch": sum(1 for x in mfns if x["lane"] == "normal-batch"),
            "max": sum(1 for x in mfns if x["lane"] == "max"),
            "maxBatch": sum(1 for x in mfns if x["lane"] == "max-batch"),
            "constants": len(mod["constants"]),
            "dim2d": sum(1 for x in mfns if x["dimension"] == "2d"),
            "dim25d": sum(1 for x in mfns if x["dimension"] == "2.5d"),
            "dimCore": sum(1 for x in mfns if x["dimension"] == "core"),
        }

    all_fns = cat["functions"]
    cat["stats"] = {
        "totalModules": len(cat["modules"]),
        "totalFunctions": len(all_fns),
        "normal": sum(1 for x in all_fns if x["lane"] == "normal"),
        "normalBatch": sum(1 for x in all_fns if x["lane"] == "normal-batch"),
        "max": sum(1 for x in all_fns if x["lane"] == "max"),
        "maxBatch": sum(1 for x in all_fns if x["lane"] == "max-batch"),
        "totalConstants": sum(len(m["constants"]) for m in cat["modules"]),
        "dim2d": sum(1 for x in all_fns if x["dimension"] == "2d"),
        "dim25d": sum(1 for x in all_fns if x["dimension"] == "2.5d"),
        "dimCore": sum(1 for x in all_fns if x["dimension"] == "core"),
    }

    # 6. Full automated self-audit before writing!
    exports_ns: dict[str, Any] = {}
    exec((ASSETS / LATEST_EXPORTS_FILE).read_text(encoding="utf-8"), exports_ns)
    exports: dict[str, str] = exports_ns["EXPORTS"]
    ignored = set(LATEST_PY_FILES.keys()) | {"annotations"}

    fn_names = [f["name"] for f in all_fns]
    assert len(fn_names) == len(set(fn_names)), "Duplicate function names found!"
    const_names = [c["name"] for m in cat["modules"] for c in m["constants"]]
    assert len(const_names) == len(set(const_names)), "Duplicate constant names found!"

    documented = set(fn_names) | set(const_names)
    expected = {k for k in exports if k not in ignored}
    missing = sorted(expected - documented)
    extra = sorted(documented - expected)
    assert not missing, f"Missing exports: {missing}"
    assert not extra, f"Extra undocumented exports: {extra}"

    # Verify every NORMAL function signature/params/defaults match latest PY AST
    py_defs: dict[str, list[tuple[str, str | None, bool]]] = {}
    for mod_id, fname in LATEST_PY_FILES.items():
        tree = ast.parse((ASSETS / fname).read_text(encoding="utf-8"))
        for node in tree.body:
            if isinstance(node, ast.FunctionDef) and not node.name.startswith("_"):
                args = node.args
                n_pos, n_def = len(args.args), len(args.defaults)
                plist: list[tuple[str, str | None, bool]] = []
                for i, a in enumerate(args.args):
                    di = i - (n_pos - n_def)
                    dval = ast.unparse(args.defaults[di]) if di >= 0 else None
                    plist.append((a.arg, dval, False))
                if args.vararg:
                    plist.append(("*" + args.vararg.arg, None, False))
                for a, d in zip(args.kwonlyargs, args.kw_defaults):
                    dval = ast.unparse(d) if d is not None else None
                    plist.append((a.arg, dval, True))
                py_defs[node.name] = plist

    for f in all_fns:
        if f["name"] in py_defs:
            cat_p = [(p["name"], p["defaultValue"], p["keywordOnly"]) for p in f["params"]]
            assert cat_p == py_defs[f["name"]], f"Param mismatch on {f['name']}: {cat_p} != {py_defs[f['name']]}"
        # Validate Python AST on minimalExample and fullExample
        ast.parse(f["minimalExample"])
        ast.parse(f["fullExample"])

    CATALOG_PATH.write_text(json.dumps(cat, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"SUCCESS: updated {CATALOG_PATH} (+{added_count} new functions)")
    print("Stats:", cat["stats"])
    print(f"Verified 100% export coverage ({len(expected)}/{len(expected)}), 0 duplicates, {len(all_fns)*2} Python AST examples valid!")


if __name__ == "__main__":
    main()
