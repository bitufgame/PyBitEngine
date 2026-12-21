import type { OfficialExampleGuide } from './officialExamplesTypes';

export const OFFICIAL_EXAMPLES_PART_2: OfficialExampleGuide[] = [
  // =========================================================================
  // 9. esempio_hdr_bloom_spot.py (225 righe)
  // =========================================================================
  {
    id: 'hdr-bloom-spot',
    fileName: 'esempio_hdr_bloom_spot.py',
    title: 'Spot Light 2D, HDR Bloom e Tone Mapping ACES',
    subtitle: 'Fari direzionali a cono, aloni HDR progressivi e curve di tone mapping in tempo reale',
    category: 'lighting-fx',
    difficulty: 'Avanzato',
    totalLines: 225,
    summary:
      'Dimostra la pipeline HDR completa di PyBitEngine su DirectX 12: 3 fari `FDx12SpotLightBatch` con angolo interno/esterno regolabile, 1 luce puntiforme agganciata a uno Sprite in orbita (`FWorldOrbit` + `FDx12PointLightAttach`), ombre morbide su 4 colonne, riflesso planare locale, elementi neon `PBE_MATERIAL_UNLIT`, Bloom progressivo (`FDx12SetBloom`) e switch istantaneo tra ACES Filmic, Reinhard e clipping lineare (`FDx12SetToneMapping`).',
    whatYouSee:
      'Un pavimento scuro a 66 mattonelle lit, 4 colonne che tagliano ombre nette nei fasci dei 3 fari (arancio dall’alto, ciano da sinistra, magenta da destra), due barre neon e una curva `FLine` unlit che accendono l’alone Bloom, un drone luminoso in orbita circolare e una striscia riflettente sul pavimento inferiore.',
    controls: [
      { key: 'B', action: 'Attiva / disattiva il Bloom HDR' },
      { key: 'T', action: 'Cicla Tone Mapping (ACES → REINHARD → NONE)' },
      { key: 'Q / E', action: 'Riduce / aumenta l’esposizione HDR (0.25 – 3.50)' },
      { key: 'W / S', action: 'Aumenta / riduce l’intensità del Bloom' },
      { key: 'A / D', action: 'Ruota il fascio dello Spot Light principale (±12°)' },
      { key: 'Z / X', action: 'Stringe / allarga il cono esterno dello Spot Light' },
      { key: 'ESC', action: 'Chiude la finestra' },
    ],
    relatedLessons: [11, 14, 15],
    relatedApis: [
      'FRectBatch',
      'FLine',
      'FLineMaterial',
      'FSpriteLoadRGBA',
      'FSpriteTex',
      'FSpriteMaterial',
      'FWorldOrbit',
      'FDx12SetLighting',
      'FDx12SetShadows',
      'FDx12SpotLightBatch',
      'FDx12SpotLightDirection',
      'FDx12SpotLightCone',
      'FDx12PointLight',
      'FDx12PointLightAttach',
      'FDx12ShadowBlockerAttach',
      'FDx12PlanarReflectionAttach',
      'FDx12SetBloom',
      'FDx12SetToneMapping',
      'FRectSpace',
      'FTextSpace',
    ],
    lineByLine: [
      {
        lineRange: [1, 36],
        title: 'Docstring, costanti di scena, ID luci e tabella Tone Mapping',
        explanation:
          'Righe 1–16 descrivono i controlli e importano il motore. Righe 19–29 assegnano costanti esplicite a finestra (`1160×740`), entità (`ANCHOR_RECT`, `DRONE_SPRITE`, `STATUS_TEXT`) e 4 luci (`SPOT_MAIN`, `SPOT_ORBIT_CYAN`, `SPOT_ORBIT_MAG`, `POINT_CORE`). Righe 31–35 mappano le costanti `PBE_TONEMAP_NONE`, `PBE_TONEMAP_REINHARD` e `PBE_TONEMAP_ACES` ai nomi leggibili mostrati nell’HUD.',
      },
      {
        lineRange: [38, 61],
        title: 'Helper `_require` e texture procedurale `_drone_rgba`',
        explanation:
          'Righe 38–41 definiscono `_require`, che solleva `RuntimeError` se una chiamata ritorna `None` o un codice negativo. Righe 44–61 sintetizzano in memoria una texture RGBA 40×40 a forma di sfera luminosa ciano-bianca: calcolano la distanza radiale normalizzata `d`, un bordo morbido `a` per l’alpha e un nucleo più caldo `core` al centro.',
        engineNote:
          'Generare texture procedurali in RGBA e caricarle una volta sola con `FSpriteLoadRGBA` elimina qualsiasi dipendenza da file `.png` esterni.',
      },
      {
        lineRange: [64, 108],
        title: 'Costruzione scena: pavimento batch, colonne, neon, specchio e drone',
        explanation:
          'Righe 64–75 creano 66 mattonelle del pavimento in una singola `FRectBatch` con scacchiera chiara/scura pronta a ricevere luce. Righe 78–85 posizionano 4 colonne scure (ID `20..23`) che agiranno da occlusori d’ombra. Righe 88–97 aggiungono due barre laterali e una spezzata arrotondata `FLine` marcate `PBE_MATERIAL_UNLIT` affinché superino la soglia Bloom. Riga 100 crea il pannello specchio `32`. Righe 103–108 creano l’ancora `ANCHOR_RECT`, caricano la texture del drone con `FSpriteLoadRGBA`/`FSpriteTex`, lo marcano `UNLIT` e lo mettono in orbita nativa in C (`FWorldOrbit`, raggio `180`, velocità `0.7 rad/s`).',
      },
      {
        lineRange: [110, 121],
        title: 'Header HUD fisso in spazio schermo',
        explanation:
          'Righe 111–120 creano il pannello semitrasparente `500` e tre testi (`501`, `STATUS_TEXT`, `503`), impostando per ciascuno sia `PBE_MATERIAL_UNLIT` (non influenzato dalle luci di scena) sia `PBE_SPACE_HUD` (ancorato allo schermo indipendentemente da camera o effetti mondo).',
      },
      {
        lineRange: [123, 136],
        title: 'Configurazione illuminazione HDR, 3 Spot Light, Point Light, ombre e riflesso',
        explanation:
          'Riga 124 abilita il lighting con luce ambientale fredda e debole (`0.14`) per valorizzare il contrasto dei fasci. Riga 125 attiva le ombre morbide (`softness = 4.0`). Righe 126–130 creano i 3 Spot Light in un unico batch `FDx12SpotLightBatch`: ogni tupla specifica `(x, y, radius, falloff, r, g, b, intensity, angle_deg, inner_deg, outer_deg)` — nota le intensità > 1.0 (`4.2` e `2.8`) per guidare il Bloom HDR. Righe 131–132 creano `POINT_CORE` e lo agganciano al drone orbitante. Righe 133–136 associano i 4 pilastri come occlusori (`FDx12ShadowBlockerAttach`) e il rettangolo `32` come specchio planare (`FDx12PlanarReflectionAttach`).',
      },
      {
        lineRange: [139, 187],
        title: 'Controller interattivo `HdrDemo` per Bloom, Tone Mapping e Spot Light',
        explanation:
          'La classe `HdrDemo` conserva lo stato dei 6 parametri regolabili (`bloom_on`, `bloom_intensity`, `tonemap_mode`, `exposure`, `spot_angle`, `inner_deg`, `outer_deg`). Ogni pressione di tasto aggiorna lo stato con clamping di sicurezza e invoca `apply()` (righe 151–161), che applica in blocco `FDx12SetBloom`, `FDx12SetToneMapping`, `FDx12SpotLightDirection`, `FDx12SpotLightCone` e aggiorna la riga di stato `STATUS_TEXT`.',
        engineNote:
          'In `step_cone()` (righe 183–186) `inner_deg` viene mantenuto proporzionale al `52%` di `outer_deg`: questo garantisce una penombra radiale sempre naturale senza bordi taglienti.',
      },
      {
        lineRange: [189, 225],
        title: 'Bootstrap finestra/DX12, registrazione tasti e pulizia `finally`',
        explanation:
          'Righe 190–202 aprono la finestra, inizializzano DX12 a 60 FPS, costruiscono scena/luci e istanziano `HdrDemo`. Righe 204–214 collegano 11 scorciatoie da tastiera via `FNewKeyEvent`. Riga 217 avvia `FDx12Loop(dx)` (zero codice Python per frame), e il blocco `finally` (righe 218–221) rilascia ordinatamente `FDx12Free(dx)` e `FWindowClose(window)`.',
      },
    ],
    functionBreakdown: [
      {
        name: '_require(result, label)',
        lines: [38, 41],
        role: 'Guardia di errore per codici PBE',
        details: 'Solleva `RuntimeError` se la chiamata restituisce `None` o un intero negativo.',
      },
      {
        name: '_drone_rgba(size=40)',
        lines: [44, 61],
        role: 'Generatore procedurale Sprite RGBA',
        details: 'Crea un disco luminoso ciano-bianco con sfumatura radiale alpha pronto per `FSpriteLoadRGBA`.',
      },
      {
        name: '_build_scene()',
        lines: [64, 120],
        role: 'Costruttore geometria, neon, drone e HUD',
        details: 'Popola pavimento batch, 4 colonne occludenti, neon unlit, specchio, drone orbitante in C e header HUD.',
      },
      {
        name: '_build_lighting(dx)',
        lines: [123, 136],
        role: 'Setup luci HDR, ombre e riflesso',
        details: 'Installa 3 spot light in batch, 1 point light agganciata al drone, 4 shadow blocker e 1 riflesso planare.',
      },
      {
        name: 'HdrDemo.__init__ / apply / toggle_* / step_*',
        lines: [139, 186],
        role: 'Stato interattivo della pipeline HDR',
        details: 'Espone i controlli da tastiera per Bloom, Tone Mapping, esposizione, rotazione e apertura del cono spot, sincronizzando DX12 e testo HUD.',
      },
      {
        name: 'main()',
        lines: [189, 221],
        role: 'Ciclo di vita finestra e loop DX12',
        details: 'Inizializza finestra e DX12, collega gli 11 eventi tastiera, entra in `FDx12Loop` e pulisce le risorse in `finally`.',
      },
    ],
    fixesAndCaveats: [
      'In `_build_lighting()` (righe 124–125 e 135), funzioni DX12 booleane come `FDx12SetLighting`, `FDx12SetShadows` e `FDx12PlanarReflectionAttach` restituiscono `1` in caso di successo e `0` in caso di errore: usare `_require` (che controlla solo `< 0`) non intercetterebbe un fallimento `0`! Meglio affiancare un helper `_require_bool` che verifichi `!= 1` e stampi `Dx12LastError()`.',
      'In `HdrDemo.apply()` (righe 152–155) i valori di ritorno di `FDx12SetBloom`, `FDx12SetToneMapping`, `FDx12SpotLightDirection` e `FDx12SpotLightCone` non vengono controllati: in un progetto reale controllali sempre in fase di debug.',
      'Ricorda che negli script utente installati via pip l’import canonico è `from PyBitEngine import *` (non `.src`).',
    ],
    graphicsTips: [
      'Prova a premere `T` passando da `ACES Filmic` a `NONE`: vedrai subito perché ACES è fondamentale con intensità > 2.5 — evita l’effetto “bianco bruciato” preservando la tinta calda/ciano nei picchi HDR.',
      'Per separare gli elementi HUD dal Bloom della scena, mantieni i colori HUD sotto la soglia `threshold = 0.78` o leggermente desaturati, così i testi restano nitidissimi anche con Bloom elevato.',
      'Aumentare leggermente `softness` in `FDx12SetShadows(dx, 1, 6.5)` ammorbidisce le ombre dei pilastri quando lo spot ruota velocemente.',
    ],
    optimizations: [
      'Il pavimento a 66 mattonelle e i 3 spot light usano già `FRectBatch` e `FDx12SpotLightBatch`, riducendo drasticamente il numero di chiamate ctypes all’avvio.',
      'In `HdrDemo.apply()`, quando ruoti solo il faro con `A/D` o `Z/X`, puoi evitare di re-inviare `FDx12SetBloom` e `FDx12SetToneMapping` creando metodi dedicati per il solo aggiornamento dello spot.',
      'Il drone ruota via `FWorldOrbit` e la luce lo segue via `FDx12PointLightAttach`: zero Python eseguito per frame durante tutto il rendering.',
    ],
  },

  // =========================================================================
  // 10. esempio_ombre_riflessi.py (260 righe)
  // =========================================================================
  {
    id: 'ombre-riflessi',
    fileName: 'esempio_ombre_riflessi.py',
    title: 'Ombre Morbide, Sagome Alpha Automatiche e Riflessi Planari',
    subtitle: 'Occlusori Rect, silhouette alpha con foro su Sprite e pannelli riflettenti inclinati',
    category: 'lighting-fx',
    difficulty: 'Avanzato',
    totalLines: 260,
    summary:
      'Mostra l’integrazione completa tra luci puntiformi DX12, ombre morbide da Rect e da Sprite con canale alpha bucato (contorno poligonale estratto automaticamente dalla texture con foro interno!) e 3 pannelli riflettenti locali — di cui uno inclinato (`FDx12PlanarReflectionPanelAttach`) agganciato a un target mobile.',
    whatYouSee:
      'Un laboratorio scuro sfumato con 3 sculture geometriche colorate (corallo, prisma blu arrotondato, teal), un anello ciano frastagliato che ruota lasciando filtrare la luce attraverso il foro centrale, 2 luci puntiformi (azzurra mobile e ambra fissa) e 3 specchi locali sul pavimento (quello centrale inclinato segue il prisma quando premi M).',
    controls: [
      { key: 'SPAZIO', action: 'Attiva / disattiva illuminazione globale' },
      { key: 'O', action: 'Attiva / disattiva ombre morbide' },
      { key: 'R', action: 'Attiva / disattiva i 3 pannelli riflettenti locali' },
      { key: 'Frecce', action: 'Muove la luce azzurra e ricalcola le ombre in GPU' },
      { key: 'M', action: 'Sposta il prisma centrale e il suo pannello riflettente inclinato' },
      { key: 'N', action: 'Sposta e ruota lo Sprite ad anello alpha' },
      { key: 'ESC', action: 'Chiude la demo' },
    ],
    relatedLessons: [11, 14, 15],
    relatedApis: [
      'FRectBatch',
      'FRectRounded',
      'FRectMove',
      'FSpriteLoadRGBA',
      'FSpriteTex',
      'FSpriteMove',
      'FSpriteRotation',
      'FText',
      'FTextMaterial',
      'FDx12SetLighting',
      'FDx12SetShadows',
      'FDx12PointLightBatch',
      'FDx12PointLightMove',
      'FDx12ShadowBlockerAttach',
      'FDx12PlanarReflectionAttach',
      'FDx12PlanarReflectionPanelAttach',
      'FDx12PlanarReflectionRemove',
      'Dx12LastError',
    ],
    lineByLine: [
      {
        lineRange: [1, 32],
        title: 'Header, costanti di scena e gruppi ID per occlusori, sculture e specchi',
        explanation:
          'Righe 1–18 spiegano i controlli e importano PyBitEngine e `math`. Righe 21–31 centralizzano le quote chiave (`FLOOR_Y = 512.0`), gli ID delle 2 luci, delle 3 sculture principali (`OBJECT_IDS`), dei 3 pannelli riflettenti (`FLOOR_SURFACE_IDS` e `REFLECTION_IDS`), dello Sprite ad anello (`ALPHA_SPRITE_ID`) e delle 5 sotto-parti del prisma (`PRISM_PARTS`) con le loro coordinate originarie.',
      },
      {
        lineRange: [34, 58],
        title: 'Helper `_require`, interpolatore `_mix` e texture procedurale `_alpha_ring_texture`',
        explanation:
          'Righe 34–41 forniscono `_require` e l’interpolatore lineare RGBA `_mix(a, b, t)`. Righe 44–57 disegnano pixel per pixel una corona circolare 96×96 con bordo esterno ondulato a 6 lobi (`0.035 * cos(6 * angle)`) e foro interno trasparente (`inner = size * 0.17`), con anti-aliasing morbido sui bordi (`coverage`).',
        engineNote:
          'Quando agganci `FDx12ShadowBlockerAttach` a questo Sprite, il motore C analizza il canale alpha, traccia sia il contorno esterno lobato sia il foro interno, e permette ai raggi di luce di attraversare il buco centrale!',
      },
      {
        lineRange: [60, 96],
        title: 'Sfondo sfumato a bande, griglia pavimento, 3 specchi e linea di orizzonte',
        explanation:
          'Righe 60–69 generano uno sfondo sfumato verticale con 96 rettangoli sottili in un solo `FRectBatch`. Righe 72–83 creano la trama ortogonale discreta sul pavimento con un secondo `FRectBatch`. Righe 86–95 piazzano i 3 pannelli riflettenti locali subito sotto `FLOOR_Y` e la linea luminosa di orizzonte (`1300`).',
      },
      {
        lineRange: [97, 135],
        title: 'Sculture multilivello, testi HUD unlit e Sprite ad anello alpha',
        explanation:
          'Righe 98–114 costruiscono le 3 sculture (corallo `2000..2003`, prisma centrale arrotondato `2100..2104` con `FRectRounded`, scultura teal `2200..2203`) sovrapponendo highlight e dettagli speculari. Righe 117–128 creano i 5 testi descrittivi e li marcano tutti `PBE_MATERIAL_UNLIT`. Righe 130–134 caricano la texture dell’anello (`FSpriteLoadRGBA`), istanziano `ALPHA_SPRITE_ID` con `FSpriteTex` e lo ruotano di `12°`.',
      },
      {
        lineRange: [137, 147],
        title: 'Luci puntiformi e aggancio automatico degli occlusori',
        explanation:
          'Righe 138–141 creano la luce azzurra (`1`) e la luce ambra (`2`) con `FDx12PointLightBatch`. Righe 142–146 agganciano gli occlusori `1..3` alle 3 sculture (`PBE_WORLD_RECT`) e l’occlusore `4` allo Sprite ad anello (`PBE_WORLD_SPRITE`): da quel momento qualsiasi spostamento o rotazione degli oggetti aggiorna le ombre automaticamente in C.',
      },
      {
        lineRange: [149, 223],
        title: 'Classe `ShadowReflectionDemo`: stato, pannelli riflesso e movimento interattivo',
        explanation:
          'Righe 150–165 gestiscono lo stato booleano e applicano lighting/shadows controllando rigorosamente `!= 1` con `Dx12LastError()`. Righe 167–188 (`set_reflection`) gestiscono i 3 riflessi: gli specchi `0` e `2` usano `FDx12PlanarReflectionAttach` orizzontale, mentre lo specchio centrale `1` usa `FDx12PlanarReflectionPanelAttach` con segmento inclinato `(0.0, 0.0) -> (1.0, 0.18)` relativo al target mobile; disattivandoli chiama `FDx12PlanarReflectionRemove`. Righe 190–222 implementano il movimento clamped della luce (`move_light`), lo spostamento coordinato del prisma + pannello riflettente (`move_center_object`) e traslazione+rotazione dell’anello alpha (`move_alpha_sprite`).',
      },
      {
        lineRange: [225, 260],
        title: 'Avvio, eventi tastiera e chiusura ordinata',
        explanation:
          'Righe 225–257 inizializzano finestra `1180×760` e DX12 a 60 FPS, costruiscono scena/luci, attivano lighting e riflessi, registrano i 10 eventi tastiera (`SPAZIO`, `O`, `R`, 4 frecce, `M`, `N`, `ESC`) ed eseguono `FDx12Loop(dx)` con `finally` sicuro.',
      },
    ],
    functionBreakdown: [
      {
        name: '_require(result, operation)',
        lines: [34, 37],
        role: 'Validazione codici di ritorno PBE',
        details: 'Controlla errori `< 0` o `None` sulle chiamate Rect/Sprite/Text/Batch.',
      },
      {
        name: '_mix(a, b, t)',
        lines: [40, 41],
        role: 'Interpolazione lineare colore RGBA',
        details: 'Calcola il colore intermedio fra `top` e `bottom` per generare la sfumatura verticale dello sfondo.',
      },
      {
        name: '_alpha_ring_texture(size=96)',
        lines: [44, 57],
        role: 'Generatore texture anello lobato con foro',
        details: 'Sintetizza un buffer RGBA 96×96 con foro centrale trasparente e bordo ondulato a 6 lobi per dimostrare le ombre alpha.',
      },
      {
        name: '_build_scene()',
        lines: [60, 134],
        role: 'Costruzione completa della scena',
        details: 'Crea sfondo sfumato, trama pavimento, 3 specchi, 3 sculture multilivello, HUD unlit e Sprite alpha.',
      },
      {
        name: '_build_lights(dx)',
        lines: [137, 146],
        role: 'Luci e occlusori agganciati',
        details: 'Crea 2 luci puntiformi e aggancia 3 occlusori Rect più 1 occlusore Sprite con sagoma alpha automatica.',
      },
      {
        name: 'ShadowReflectionDemo',
        lines: [149, 222],
        role: 'Controller interattivo luci, ombre e riflessi',
        details: 'Gestisce toggle lighting/shadows/riflessi (incluso pannello inclinato), spostamento luce, prisma e Sprite alpha.',
      },
      {
        name: 'main()',
        lines: [225, 256],
        role: 'Entry point applicativo',
        details: 'Crea finestra e contesto DX12, configura callback da tastiera e avvia il loop nativo.',
      },
    ],
    fixesAndCaveats: [
      'Ottimo esempio di gestione errori sulle API booleane DX12: `apply()` e `set_reflection()` verificano esplicitamente `!= 1` e leggono `Dx12LastError()` — mantieni questo pattern in tutti i tuoi progetti DX12.',
      'Nota in `move_center_object()` (righe 207–215): vengono spostate 5 parti del prisma con 5 chiamate `FRectMove` separate, mentre l’occlusore `2` (agganciato al solo corpo `2100`) e lo specchio inclinato `52` (agganciato a `FLOOR_SURFACE_IDS[1]`) seguono automaticamente senza ricalcoli manuali!',
      'Per lo Sprite alpha, l’estrazione della sagoma avviene a partire dalla soglia di opacità: evita sfumature semi-trasparenti troppo larghe sui bordi se vuoi contorni d’ombra molto precisi.',
    ],
    graphicsTips: [
      'Combina `blur=5.0` con `fade_distance=206.0` e una tinta fredda `tint=(0.76, 0.89, 1.0)` sui pannelli riflettenti per ottenere un convincente effetto vetro satinato o marmo bagnato.',
      'Aggiungere un filo luminoso sottile di 2px esattamente su `FLOOR_Y` (`id 1300`) separa visivamente il piano reale da quello riflesso e raddoppia la leggibilità della scena.',
      'Con due luci di temperatura opposta (blu fredda a sinistra e ambra calda a destra) ogni occlusore proietta doppie ombre cromatiche complementari molto d’effetto.',
    ],
    optimizations: [
      'I 96 rettangoli dello sfondo sfumato (righe 64–69) possono essere sostituiti da un singolo Sprite `1×96` scalato a `WIDTH × HEIGHT` tramite `FSpriteLoadRGBA` + `FSpriteTex`: risparmi 95 entità Rect e ottieni un gradiente interpolato linearmente dalla GPU senza bande visibili!',
      'In `move_center_object()`, puoi raggruppare i 6 `FRectMove` (5 parti del prisma + pannello pavimento) in un’unica chiamata `FRectMoveBatch` per spostarli atomicamente nello stesso frame.',
    ],
  },

  // =========================================================================
  // 11. esempio_camera.py (270 righe)
  // =========================================================================
  {
    id: 'camera-2d',
    fileName: 'esempio_camera.py',
    title: 'Camera 2D Nativa (Pan, Zoom, Rotazione, Follow, Shake e HUD)',
    subtitle: 'Mondo 2200×1400, inseguimento smorzato in C, HUD fisso e hit-test in coordinate mondo',
    category: 'camera-lines',
    difficulty: 'Intermedio',
    totalLines: 270,
    summary:
      'Dimostra l’intero sottosistema Camera 2D di DirectX 12: limiti mondo (`FDx12CameraBounds`), inseguimento fluido in C (`FDx12CameraFollow`), screen shake con decadimento temporale nativo (`FDx12CameraShake`), pan/zoom/rotazione, separazione netta tra entità mondo (`PBE_SPACE_WORLD`) e pulsanti HUD fissi (`PBE_SPACE_HUD`), oltre al click automatico su un badge del mondo anche quando la camera è zoomata e ruotata.',
    whatYouSee:
      'Un grande mondo 2200×1400 a piastrelle con percorsi `FLine`, luci, ombre, un riflesso planare a sud-est, una sfera luminosa che orbita al centro seguita dalla camera, un badge verde cliccabile nel mondo e una barra HUD in alto con 3 pulsanti cliccabili (RESET, FOLLOW, SHAKE) sempre fissi sullo schermo.',
    controls: [
      { key: 'WASD / Frecce', action: 'Pan manuale della camera (disattiva automaticamente il Follow)' },
      { key: 'Rotella / Q / E', action: 'Zoom indietro / avanti (0.35x – 3.50x)' },
      { key: 'Z / X', action: 'Ruota la camera di -10° / +10°' },
      { key: 'F (o btn FOLLOW)', action: 'Attiva / disattiva l’inseguimento nativo sullo Sprite orbitante' },
      { key: 'SPAZIO (o btn SHAKE)', action: 'Innesca lo screen shake nativo della camera' },
      { key: 'R (o btn RESET)', action: 'Azzera zoom/rotazione/shake e centra la camera' },
      { key: 'Click su Badge Mondo', action: 'Cambia colore del badge e incrementa il contatore click (hit-test mondo)' },
      { key: 'ESC', action: 'Chiude la finestra' },
    ],
    relatedLessons: [12, 13],
    relatedApis: [
      'FRectBatch',
      'FLine',
      'FSpriteLoadRGBA',
      'FSpriteTex',
      'FWorldOrbit',
      'FRectSpace',
      'FTextSpace',
      'FDx12CameraBounds',
      'FDx12CameraFollow',
      'FDx12CameraFollowStop',
      'FDx12CameraGet',
      'FDx12CameraMove',
      'FDx12CameraZoom',
      'FDx12CameraRotation',
      'FDx12CameraShake',
      'FDx12CameraShakeStop',
      'FDx12CameraReset',
      'FDx12CameraLookAt',
      'FNewMouseWheelEvent',
      'FNewWidgetMouseEvent',
    ],
    lineByLine: [
      {
        lineRange: [1, 46],
        title: 'Intestazione, dimensioni mondo/finestra, ID entità e `_require`',
        explanation:
          'Righe 1–21 descrivono controlli e architettura zero-loop. Righe 24–39 separano gli ID del mondo (`10..13`) da quelli dell’HUD (`500..515`) e fissano il mondo a `2200×1400` contro una viewport `1160×740`. Righe 42–45 definiscono `_require`.',
      },
      {
        lineRange: [48, 66],
        title: 'Generatore procedurale `_orb_rgba` per lo Sprite inseguito',
        explanation:
          'Righe 48–65 creano una sfera blu-ciano 48×48 con alone radiale alpha. Servirà come bersaglio orbitante visibile su cui testare il `FDx12CameraFollow`.',
      },
      {
        lineRange: [68, 116],
        title: 'Costruzione del mondo 2200×1400: griglia, percorsi, badge cliccabile e orbita',
        explanation:
          'Righe 68–80 creano 60 piastrelle (`10×6`) con `FRectBatch` come riferimento spaziale per percepire pan, zoom e rotazione. Righe 83–97 aggiungono zone colorate, blocchi occlusori e due percorsi curvi `FLine`. Righe 100–103 creano il badge `CLICK_WORLD_RECT` + testo in spazio mondo: grazie al picking inverso nativo in C, il click funziona anche sotto zoom e rotazione arbitraria. Righe 111–115 lanciano l’orbita continua di `HERO_SPRITE` attorno a `HERO_ANCHOR` (`FWorldOrbit`).',
      },
      {
        lineRange: [117, 144],
        title: 'Barra HUD fissa in spazio schermo (`PBE_SPACE_HUD`)',
        explanation:
          'Righe 118–143 costruiscono il pannello superiore, i testi informativi e i 3 pulsanti (`RESET`, `FOLLOW`, `SHAKE`). Per ogni elemento dell’HUD vengono chiamate sia `*Material(..., PBE_MATERIAL_UNLIT)` sia `*Space(..., PBE_SPACE_HUD)`, così la camera può ruotare, zoomare o tremare senza mai spostare l’interfaccia.',
      },
      {
        lineRange: [146, 160],
        title: 'Luci, ombre e riflesso planare in coordinate mondo',
        explanation:
          'Righe 147–159 configurano illuminazione globale, ombre morbide, 3 luci puntiformi (la luce `1` agganciata allo Sprite orbitante), 2 shadow blocker e 1 riflesso rettangolare `FDx12PlanarReflectionRect` nell’area sud-est: tutto si trasforma coerentemente con la camera 2D.',
      },
      {
        lineRange: [162, 221],
        title: 'Controller `CameraDemo`: bounds, follow, pan compensato per zoom, shake e picking',
        explanation:
          'Nel costruttore (righe 163–171) attiva subito i confini `FDx12CameraBounds(dx, 1, 0, 0, WORLD_W, WORLD_H)` e il `FDx12CameraFollow` con smorzamento `6.0`. `sync_hud()` (righe 173–178) interroga `FDx12CameraGet(dx)` per leggere zoom/rotazione reali e aggiornare `HUD_STATUS`. Nota `pan()` (righe 180–185): divide `dx_px` e `dy_px` per `max(self.zoom, 0.1)`, mantenendo costante la velocità visiva su schermo a qualsiasi fattore di zoom! Seguono `zoom_mul`, `rotate_step`, `toggle_follow`, `shake`, `reset` (che ferma follow e shake prima di `FDx12CameraReset` + `FDx12CameraLookAt`) e `world_clicked` (che alterna il colore del badge).',
      },
      {
        lineRange: [223, 270],
        title: 'Loop principale, binding tastiera/rotella e widget mouse',
        explanation:
          'Righe 223–266 aprono finestra e DX12, registrano i tasti direzionali con default-arg binding nella lambda (`dx_=px, dy_=py` per evitare il bug di late-binding Python!), collegano la rotella con `FNewMouseWheelEvent` e registrano i 4 pulsanti cliccabili (3 HUD + 1 nel mondo) via `FNewWidgetMouseEvent(PBE_WIDGET_RECT, ..., MOUSE_CLICKED, MOUSE_LEFT, ...)`.',
      },
    ],
    functionBreakdown: [
      {
        name: '_require(result, label)',
        lines: [42, 45],
        role: 'Controllo errori API',
        details: 'Solleva `RuntimeError` su risultati `None` o `< 0`.',
      },
      {
        name: '_orb_rgba(size=48)',
        lines: [48, 65],
        role: 'Texture procedurale dell’eroe orbitante',
        details: 'Genera uno Sprite circolare luminoso RGBA 48×48 senza file su disco.',
      },
      {
        name: '_build_scene()',
        lines: [68, 143],
        role: 'Costruzione mondo 2200×1400 e barra HUD',
        details: 'Crea piastrelle batch, zone, linee, badge interattivo mondo, orbita dell’eroe e pulsanti HUD in `PBE_SPACE_HUD`.',
      },
      {
        name: '_build_lighting(dx)',
        lines: [146, 159],
        role: 'Illuminazione e riflesso mondo',
        details: 'Configura 3 point light (una agganciata all’eroe), 2 occlusori e 1 riflesso rettangolare.',
      },
      {
        name: 'CameraDemo',
        lines: [162, 220],
        role: 'Controller completo della Camera 2D',
        details: 'Incapsula bounds, follow, pan compensato dallo zoom, zoom clamping, rotazione, shake, reset e click nel mondo.',
      },
      {
        name: 'main()',
        lines: [223, 266],
        role: 'Bootstrap eventi tastiera, rotella e widget',
        details: 'Avvia finestra e DX12, collega WASD/frecce, rotella mouse, 4 widget cliccabili e `FDx12Loop`.',
      },
    ],
    fixesAndCaveats: [
      'Il pan su `EVENT_PRESS` (righe 238–244) usa passi fissi di `45px`: tenendo premuto WASD subisci il ritardo iniziale di auto-repeat di Windows (~500 ms). In un gioco vero registra `EVENT_PRESS` + `EVENT_RELEASE` in un set di tasti premuti e muovi la camera in modo fluido (oppure sposta un’entità invisibile con `FRectMoving` e lascia fare a `FDx12CameraFollow`!).',
      'In `_build_lighting()` (righe 147–148 e 157), `FDx12SetLighting`, `FDx12SetShadows` e `FDx12PlanarReflectionRect` sono funzioni booleane (`1` = ok, `0` = errore): sostituisci `_require` con un controllo `!= 1` per rilevare eventuali errori DX12.',
      'Nota la finezza nelle righe 238–244: scrivere `lambda dx_=px, dy_=py: demo.pan(dx_, dy_)` cattura i valori per ogni iterazione; scrivere `lambda: demo.pan(px, py)` avrebbe legato tutti gli 8 tasti all’ultima direzione del ciclo!',
    ],
    graphicsTips: [
      'Quando ruoti la camera (`Z/X`), il `pan()` muove ancora lungo gli assi mondo (X/Y assoluti): per un pan sempre allineato allo schermo ruotato, ruota il vettore `(dx_px, dy_px)` di `-self.rot` radianti prima di passarlo a `FDx12CameraMove`.',
      'Aggiungere `FDx12CameraParallax(dx, -20, -10, 0.35, 0.35)` su uno strato di sfondo con `Z` negativo crea subito profondità cinematografica mentre la camera segue l’orbita.',
    ],
    optimizations: [
      'Sia l’orbita (`FWorldOrbit`) sia l’inseguimento smorzato (`FDx12CameraFollow`) sia lo screen shake (`FDx12CameraShake`) girano al 100% in C con timer QPC ad alta precisione: zero overhead Python per frame.',
      'Raggruppa la creazione dei 3 pulsanti HUD e relative etichette con `FRectBatch` se l’interfaccia cresce oltre 10–15 elementi, così l’inizializzazione resta istantanea.',
    ],
  },

  // =========================================================================
  // 12. esempio_linee.py (364 righe)
  // =========================================================================
  {
    id: 'linee-dx12',
    fileName: 'esempio_linee.py',
    title: 'Native DX12 Line Lab (Bézier, Stili, Collisioni Alpha e Ombre)',
    subtitle: 'Percorsi misti M/L/Q/C, cap/join, tratteggi, gradienti, ombre da linea e sonda nei fori alpha',
    category: 'camera-lines',
    difficulty: 'Avanzato',
    totalLines: 364,
    summary:
      'Laboratorio completo della primitiva `PBE_LINE` nativa su DX12: percorsi vettoriali misti (segmenti `L`, curve di Bézier quadratiche `Q` e cubiche `C`), spessore dinamico, scala non uniforme, 3 combinazioni Cap/Join, dash personalizzati, gradienti multi-stop, luci e ombre agganciate a una linea (`FDx12LineShadowAttach`, `FDx12LineLightAttach`) e collisioni alpha sub-pixel (`FLineIntersectsWidget`, `FLineWidgetCollider`) capaci di distinguere l’interno vuoto di un anello o della lettera “O” dal suo bordo solido.',
    whatYouSee:
      'Una grande curva hero multicolore con gradiente che proietta ombra morbida e porta una luce agganciata, un rombo chiuso tratteggiato, 3 angoli in alto a destra a confronto (BUTT+MITER, ROUND+ROUND, SQUARE+BEVEL), un anello verde cavo e una “O” gigante attraversati da una sonda verde/rossa, tutto riflesso sul pavimento inferiore.',
    controls: [
      { key: 'P', action: 'Alterna percorso misto A / B sulla curva hero' },
      { key: 'SPAZIO', action: 'Ruota la curva hero (0° / 18°)' },
      { key: 'S', action: 'Attiva / disattiva scala non uniforme (1.35×0.62)' },
      { key: 'A', action: 'Alterna spessore (18px / 28px)' },
      { key: 'C', action: 'Cicla combinazione Cap + Join (ROUND, SQUARE+BEVEL, BUTT+MITER)' },
      { key: 'D', action: 'Attiva / disattiva pattern tratteggiato (`FLineDash`)' },
      { key: 'G', action: 'Alterna gradiente a 3 stop vs colore pieno' },
      { key: 'H', action: 'Sposta la sonda tra foro anello, bordo anello e foro della “O”' },
      { key: 'O / R', action: 'Attiva / disattiva ombre e riflesso pavimento' },
      { key: 'Frecce', action: 'Muove la luce azzurra' },
      { key: 'ESC', action: 'Chiude la demo' },
    ],
    relatedLessons: [10, 11, 14],
    relatedApis: [
      'FLine',
      'FLinePath',
      'FLineSetPath',
      'FLineSetPoints',
      'FLineColor',
      'FLineGradient',
      'FLineWidth',
      'FLineStyle',
      'FLineDash',
      'FLineDashClear',
      'FLineRotation',
      'FLineScale',
      'FLineMaterial',
      'FLineIntersectsWidget',
      'FLineWidgetCollider',
      'FDx12LineShadowAttach',
      'FDx12LineLightAttach',
      'FDx12PlanarReflectionAttach',
      'Dx12LastError',
    ],
    lineByLine: [
      {
        lineRange: [1, 38],
        title: 'Costanti ID e doppia validazione `_require` + `_require_bool`',
        explanation:
          'Righe 1–25 dichiarano gli ID delle 7 linee (`LINE_HERO..LINE_PROBE`), dello Sprite anello (`SPRITE_RING`), del testo gigante (`TEXT_HOLE`) e dell’HUD. Righe 28–37 definiscono il pattern di controllo errori migliore di tutta la suite: `_require` per codici `PBE_OK`/`>= 0` e `_require_bool` per funzioni DX12 booleane `1/0`, con diagnostica `Dx12LastError()`.',
      },
      {
        lineRange: [40, 73],
        title: 'Generatore anello cavo `_make_hollow_ring_rgba` e percorsi misti `HERO_PATH_A/B`',
        explanation:
          'Righe 40–57 sintetizzano un anello RGBA 128×128 con raggio esterno `56` e foro interno trasparente di raggio `31`. Righe 60–72 definiscono due percorsi SVG-like con comandi `M` (move), `L` (linea), `Q` (Bézier quadratica a 1 punto di controllo) e `C` (Bézier cubica a 2 punti di controllo).',
      },
      {
        lineRange: [75, 117],
        title: 'LineDemo: stato, polling `FLineIntersectsWidget` e illuminazione',
        explanation:
          'Righe 76–95 inizializzano gli 11 flag di stato della demo e l’etichetta dello stile attivo. Righe 97–110 (`update_status`) interrogano in tempo reale `FLineIntersectsWidget` verso lo Sprite ad anello e verso il glifo testuale “O”: se la sonda è interamente dentro il foro trasparente, entrambe ritornano `0` e la sonda resta verde (`LIBERO`); appena tocca un pixel opaco del bordo, diventa rossa (`COLLISIONE Bordo!`). Righe 112–116 applicano luce ambientale e ombre DX12.',
      },
      {
        lineRange: [118, 214],
        title: 'Azioni interattive sulla curva hero, sonda alpha, luci e callback collider',
        explanation:
          'Righe 118–175 modificano dal vivo la curva hero: `toggle_path` sostituisce i comandi con `FLineSetPath` e riapplica eventuale scala/rotazione; `rotate_hero`, `toggle_non_uniform_scale`, `change_width`, `cycle_style`, `toggle_dash` (`FLineDash`/`FLineDashClear`) e `toggle_gradient` (`FLineGradient`/`FLineColor`) aggiornano i parametri GPU istantaneamente. Righe 177–188 (`cycle_probe`) spostano `LINE_PROBE` in 3 posizioni di test con `FLineSetPoints`. Righe 190–213 controllano ombre, riflesso pavimento (`FDx12PlanarReflectionAttach`/`Remove`), spostamento luce e il callback nativo `on_probe_hit` che conta gli eventi di collisione.',
      },
      {
        lineRange: [216, 287],
        title: '`build_demo_scene` (parte 1): sfondo, HUD, curva hero, rombo e 3 campioni Cap/Join',
        explanation:
          'Righe 216–245 costruiscono sfondo sfumato, pavimento, barra comandi e testi HUD unlit. Righe 248–257 creano `LINE_HERO` con gradiente a 3 stop e materiale `PBE_MATERIAL_LIT`. Righe 260–266 creano il rombo chiuso (`closed=True`) tratteggiato. Righe 269–286 affiancano 3 angoli acuti tramite `FLinePath` per confrontare visivamente `BUTT+MITER`, `ROUND+ROUND` e `SQUARE+BEVEL`.',
      },
      {
        lineRange: [288, 322],
        title: '`build_demo_scene` (parte 2): bersagli alpha, sonda, luci, ombre linea e collider',
        explanation:
          'Righe 289–301 caricano lo Sprite anello, creano la “O” gigante da 128pt e posizionano la sonda `LINE_PROBE` a `z=5` proprio nel foro dell’anello. Righe 304–314 attivano il riflesso sul pavimento, 2 luci fisse, l’ombra proiettata dalla curva stessa (`FDx12LineShadowAttach`) e la luce `3` agganciata alla curva (`FDx12LineLightAttach` con offset `(0, -24)`). Righe 316–321 istanziano LineDemo e registrano i due `FLineWidgetCollider` asincroni verso anello e testo “O”.',
      },
      {
        lineRange: [324, 364],
        title: 'Avvio, 15 binding tastiera e chiusura sicura',
        explanation:
          'Righe 324–360 inizializzano finestra e DX12 (chiudendo la finestra se `FDx12Init` fallisce — ottimo pattern!), costruiscono la scena, registrano tutti i 15 tasti interattivi ed entrano in `FDx12Loop(dx)`.',
      },
    ],
    functionBreakdown: [
      {
        name: '_require / _require_bool',
        lines: [28, 37],
        role: 'Validazione errori distinta per PBE vs DX12 booleane',
        details: 'Modello di riferimento per controllare separatamente codici `>= 0` e booleani DX12 `> 0` con `Dx12LastError()`.',
      },
      {
        name: '_make_hollow_ring_rgba(size=128, ...)',
        lines: [40, 57],
        role: 'Generatore texture anello cavo',
        details: 'Crea un anello RGBA anti-aliased usato per testare le collisioni con foro interno trasparente.',
      },
      {
        name: 'LineDemo',
        lines: [75, 213],
        role: 'Controller interattivo del laboratorio Line',
        details: 'Gestisce path, rotazione, scala non uniforme, spessore, cap/join, dash, gradiente, sonda alpha, ombre, riflessi e callback collisione.',
      },
      {
        name: 'build_demo_scene(dx)',
        lines: [216, 321],
        role: 'Assemblaggio completo scena DX12',
        details: 'Crea tutte le 7 linee, bersagli alpha, luci, ombre da linea, riflessi e collider nativi.',
      },
      {
        name: 'main()',
        lines: [324, 360],
        role: 'Bootstrap finestra, input e loop',
        details: 'Inizializza DX12, collega 15 eventi tastiera, lancia `FDx12Loop` e rilascia le risorse.',
      },
    ],
    fixesAndCaveats: [
      'In `on_probe_hit()` (righe 212–213) viene incrementato `self.collider_hits`, ma non viene chiamata `self.update_status()`: siccome il collider scatta al tick nativo successivo rispetto a `cycle_probe()`, il contatore `(eventi=...)` nell’HUD rimane indietro di un passo finché non premi un altro tasto. Aggiungi `self.update_status()` dentro `on_probe_hit()` (oppure aggiorna solo il testo `STATUS_TEXT_ID`) per vederlo salire all’istante!',
      'In `toggle_path()` (righe 124–127) nota l’attenzione fondamentale: dopo `FLineSetPath`, se vuoi mantenere scala non uniforme e rotazione attive sul nuovo percorso, l’esempio le riapplica esplicitamente.',
      'Il controllo `if not dx: FWindowClose(window)` alle righe 330–332 è un’ottima pratica: evita finestre orfane se la GPU non inizializza DX12.',
    ],
    graphicsTips: [
      'Quando usi `PBE_LINE_JOIN_MITER` su angoli molto acuti, regola sempre `miter_limit` (qui `6.0`): limita punte eccessivamente lunghe che sbordano fuori dallo schermo.',
      'Agganciare una `PointLight` direttamente a una curva (`FDx12LineLightAttach`) combinata con `FLineGradient` produce effetti neon/laser dinamici che illuminano il pavimento e le ombre circostanti.',
      'Come nell’esempio Ombre & Riflessi, sostituire le 93 bande di sfondo con un singolo Sprite `1×93` scalato elimina completamente il banding e risparmia 92 entità.',
    ],
    optimizations: [
      '`FLineIntersectsWidget` e `FLineWidgetCollider` usano la geometria vettoriale tessellata e le maschere alpha in C: evita di ricostruire `FLineSetPath` ogni frame se cambi solo posizione o rotazione — usa `FLineMove`, `FLineRotation` e `FLineScale` che aggiornano solo la trasformazione senza ri-tessellare le curve di Bézier.',
      'In `FDx12LineShadowAttach(dx, LINE_HERO, 41, 96)`, il parametro `96` controlla il numero di segmenti di approssimazione dell’ombra: per linee semplici o piccole scendi a `24–32` per alleggerire la shadow pass GPU.',
    ],
  },

  // =========================================================================
  // 13. esempio_snake_2_5d.py (1050 righe)
  // =========================================================================
  {
    id: 'snake-2-5d',
    fileName: 'esempio_snake_2_5d.py',
    title: 'Neon Serpent 2.5D — Gioco Completo con Reset Atomico',
    subtitle: 'Architettura production-grade: catena articolata, 4 AI native, Y-Sort, parallasse, HDR ed estrusione 2.5D',
    category: 'games-showcase',
    difficulty: 'Esperto',
    totalLines: 1050,
    summary:
      'Un videogioco Snake 2.5D completo in stile Cyber Arena che incarna la filosofia architetturale di PyBitEngine: movimento continuo (`FRectMovingBatch`), catena articolata della coda (`FWorldChainCreate`/`FWorldChainAppend`), 4 virus nemici con comportamenti nativi in C (2 `FWorldOrbit`, 1 `FRectFollow`, 1 pattuglia a rimbalzo su sensori statici), Y-Sort, parallasse multi-banda, estrusione 2.5D, ombre poligonali ottagonali, riflesso planare, Bloom+ACES, Game Over UI cliccabile, reset atomico anti-swept-bug e modalità headless `--screenshot`.',
    whatYouSee:
      'Un’arena cybernetica 18×10 piastrelle arrotondate con bordi neon, torri e piloni in parallasse 2.5D, un serpente luminoso con testa ed estrusione 3D seguito da una coda affusolata articolata, 4 virus colorati (Rosso, Viola, Ambra inseguitore, Smeraldo pattugliatore) con luci e ombre ottagonali, barra HUD a pillole e schermata Game Over moderna con card statistiche e pulsanti hover/click.',
    controls: [
      { key: 'WASD / Frecce', action: 'Sterza il serpente (blocca l’inversione a 180° nella coda e attiva l’Hunter)' },
      { key: 'R / INVIO', action: 'Riavvio atomico immediato della partita' },
      { key: 'SPAZIO', action: 'Impulso camera shake di prova' },
      { key: 'Mouse su Game Over', action: 'Hover e click sui pulsanti RICOMINCIA ed ESCI' },
      { key: 'ESC', action: 'Chiude il gioco' },
    ],
    relatedLessons: [5, 6, 9, 12, 14, 15, 18],
    relatedApis: [
      'FRectRoundedBatch',
      'FRectBorderBatch',
      'FRectExtrudeBatch',
      'FRectZBatch',
      'FRectMovingBatch',
      'FRectStopBatch',
      'FRectFollow',
      'FRectCollider',
      'FRectColliderStatic',
      'FRectColliderStopBatch',
      'FRectBounds',
      'FWorldChainCreate',
      'FWorldChainAppend',
      'FWorldChainRemove',
      'FWorldOrbit',
      'FWorldOrbitStop',
      'FDx12SetYSort',
      'FDx12CameraParallax',
      'FDx12ShadowBlockerPolygonAttach',
      'FDx12SetPlanarReflection',
      'FDx12SetBloom',
      'FDx12SetToneMapping',
      'FDx12SetVignette',
      'FDx12Screenshot',
      'FNewWidgetMouseEvent',
      'FNewWidgetMouseEnterEvent',
      'FNewWidgetMouseLeaveEvent',
    ],
    lineByLine: [
      {
        lineRange: [1, 124],
        title: 'Architettura, costanti arena, mappa completa degli ID e parametri fisici',
        explanation:
          'Righe 1–49 definiscono la filosofia zero-loop e le dimensioni dell’arena (`18×10` tile da `64px` = `1152×640`). Righe 50–113 riservano blocchi di ID ben separati (sfondo `100..299`, pavimento `1000+`, giocatore/hitbox `5000..5001`, coda `5100..5121`, cellula `5200`, nemici `5300..5401`, HUD `9000..9015`, Game Over `9100..9211`) azzerando il rischio di collisioni fra ID. Righe 115–123 calibrano hitbox più stretta di `4px` per lato (`HITBOX_PAD = 4.0`, rendendo il gioco più equo e gradevole) e velocità di giocatore e nemici.',
      },
      {
        lineRange: [125, 148],
        title: 'Helper `_require` ed encoder PNG puro Python `save_png_rgba`',
        explanation:
          'Righe 125–128 gestiscono gli errori. Righe 131–147 implementano un encoder PNG completo con soli `struct` e `zlib` della libreria standard Python, permettendo a `--screenshot` di salvare frame DirectX 12 senza dipendere da Pillow.',
      },
      {
        lineRange: [150, 249],
        title: 'Classe `Snake25DGame`: sagoma ottagonale, specifiche 4 nemici e `__init__`',
        explanation:
          'Righe 154–169 dichiarano il poligono normalizzato ottagonale `CHARACTER_SHADOW` (8 vertici per ombre coerenti con i `FRectRounded`) e la tabella dati `ENEMY_SPECS` per i 4 virus. Righe 171–248 aprono finestra visibile o headless off-screen, attivano tutta la pipeline grafica (Lighting, Bloom, ACES, Shadows, Vignette, Planar Reflection, Y-Sort e 2 bande `FDx12CameraParallax`), costruiscono scena/HUD/collider/eventi e chiamano `restart_game(initial=True)` dentro un `try/except` che garantisce `self.close()` anche in caso di errore parziale.',
      },
      {
        lineRange: [250, 331],
        title: '`_build_environment`: parallasse 2.5D, pavimento, muri, bastioni e sensori',
        explanation:
          'Righe 251–273 creano torri lontane (`z=-30`, parallasse `0.18`) e piloni intermedi (`z=-15`, parallasse `0.42`) con batch di creazione, Z ed estrusione 2.5D. Righe 276–290 costruiscono 180 piastrelle arrotondate con bordo e bevel in 4 chiamate batch. Righe 293–322 erigono i 4 muri perimetrali e i 4 bastioni angolari con 4 luci puntiformi agganciate. Righe 325–330 creano 2 sensori invisibili (`FRectHide`) per far rimbalzare il Virus Smeraldo senza logica per-frame.',
      },
      {
        lineRange: [332, 402],
        title: '`_build_snake_and_cell`: testa, hitbox separata, pool coda e cristallo',
        explanation:
          'Righe 333–358 creano la testa `PLAYER_ID` arrotondata/estrusa con luce e ombra ottagonale, più `PLAYER_HITBOX_ID` nascosta e leggermente più piccola (pattern fondamentale nei giochi arcade!). Righe 361–382 pre-allocano tutti i `MAX_TAIL = 22` segmenti di coda parcheggiati a `-5000,-5000`, con dimensione, gradiente colore ed estrusione decrescenti dalla testa alla punta. Righe 385–401 creano il cristallo obiettivo `CELL_ID` ruotato a `45°`, `UNLIT`, con luce e ombra dedicata.',
      },
      {
        lineRange: [403, 440],
        title: '`_build_enemies`: ancore orbita, 4 virus e hitbox pattuglia',
        explanation:
          'Righe 404–411 piazzano le 2 ancore nascoste per i virus orbitanti. Righe 413–431 iterano `ENEMY_SPECS` creando ogni virus con bordo, estrusione 2.5D, luce puntiforme agganciata e shadow blocker poligonale. Righe 433–439 creano `ENEMY_GREEN_HITBOX_ID` separata per i sensori di rimbalzo.',
      },
      {
        lineRange: [441, 593],
        title: '`_build_hud_and_gameover` e `_set_gameover_visible`: HUD a pillole e modale 2.5D',
        explanation:
          'Righe 442–490 costruiscono la barra superiore effetto vetro scuro, 3 pillole arrotondate per Punti/Coda/Record e il footer comandi, tutti in `PBE_SPACE_HUD` + `PBE_MATERIAL_UNLIT` a `Z = 100..102`. Righe 493–572 costruiscono la modale Game Over (`Z = 200..210`) con backdrop scuro, pannello estruso, 3 card statistiche, titolo estruso (`FTextExtrude`) e 2 pulsanti 2.5D (`RICOMINCIA` / `ESCI`), inizialmente nascosti. Righe 574–592 mostrano/nascondono tutta la modale in 2 sole chiamate batch (`FRectShowBatch`/`FTextShowBatch` o `HideBatch`).',
      },
      {
        lineRange: [594, 675],
        title: '`_bind_colliders` e `_bind_events`: collisioni native, rimbalzi e pulsanti mouse',
        explanation:
          'Righe 594–620 registrano i collider della hitbox giocatore verso cellula, 4 muri (`FRectColliderStatic`) e 4 virus, oltre ai due rimbalzi `_bounce_right`/`_bounce_left` del Virus Smeraldo sui sensori invisibili. I collider della coda non vengono registrati qui perché i segmenti sono ancora a `-5000`. Righe 622–674 registrano WASD/Frecce, `SPAZIO`, `R`, `INVIO`, `ESC` e i 6 eventi mouse (click, enter, leave) per l’hover interattivo dei pulsanti Game Over.',
      },
      {
        lineRange: [676, 733],
        title: '`steer`, `_on_tail_collision`, `_restore_tile` e `_sync_player_hitbox`',
        explanation:
          'Righe 676–695 (`steer`) impediscono l’inversione a 180° confrontando con `_facing`, muovono sincronizzati testa e hitbox con `FRectMovingBatch` e alla prima sterzata avviano l’inseguimento del Virus Ambra (`FRectFollow`). Righe 697–705 ignorano il segmento `0` (collo adiacente) per evitare falsi positivi in curva. Righe 707–712 illuminano la piastrella su cui è stata raccolta una cellula. Righe 714–732 riallineano la hitbox alla testa visibile qualora la risposta dinamica di un pickup la fermi sul bordo.',
      },
      {
        lineRange: [734, 824],
        title: '`_on_pickup` e `_refresh_hud_texts`: crescita coda e spawn sicuro',
        explanation:
          'Righe 734–761 riallineano la hitbox, incrementano punteggio/record, illuminano la piastrella e — se `tail_len < MAX_TAIL` — spostano il prossimo segmento dal parcheggio sulla punta della coda, lo mostrano, lo appendono con `FWorldChainAppend` e solo DOPO registrano il suo `FRectCollider` (evitando false collisioni swept!). Righe 763–819 raccolgono i bounds di testa, coda e nemici, filtrano le celle libere con margine di `12px` e distanza minima `120px` dalla testa, spostano `CELL_ID`, rinfrescano il collider della cellula per azzerare la storia swept, aggiornano l’HUD e lanciano un leggero camera shake.',
      },
      {
        lineRange: [825, 969],
        title: '`trigger_game_over` e `restart_game`: arresto totale e reset atomico in 7 passi',
        explanation:
          'Righe 825–845 bloccano ogni movimento/orbita/follow, tingono la vignetta di rosso (`FDx12SetVignette`), attivano lo shake e mostrano la modale Game Over aggiornata. Righe 847–968 sono un manuale di ingegneria del reset atomico protetto da `self._resetting`: (1) rimuove i collider coda inattiva (`FRectColliderStopBatch`); (2) arresta ogni moto/orbita/path; (3) parcheggia la hitbox a `-9000,-9000`; (4) ricrea la catena iniziale pulita (`FWorldChainRemove` + `FWorldChainCreate`) e registra i collider dei segmenti `1..INITIAL_TAIL-1`; (5) ripristina il pavimento in batch; (6) riposiziona i 4 nemici e riavvia orbite/pattuglia; (7) riporta la hitbox sulla testa e ri-basa tutti gli snapshot dei collider contro teletrasporti falsi.',
        engineNote:
          'Questo pattern di reset in 7 passi elimina completamente il classico bug dei collider swept quando un’entità viene teletrasportata da un lato all’altro dell’arena al riavvio.',
      },
      {
        lineRange: [970, 1050],
        title: 'Rendering, screenshot headless, `close()` integrale e CLI `main()`',
        explanation:
          'Righe 970–984 espongono `pump_events_and_draw`, `screenshot` (3 frame di assestamento + `FDx12Screenshot`) e `run_loop`. Righe 986–1020 (`close`) dimostrano il teardown esemplare: rimozione eventi, ombre, luci, parallasse, Y-Sort, catena, orbite, batch di Rect e Text, `FDx12Free` e `FWindowClose`. Righe 1023–1050 gestiscono i flag CLI `--screenshot` e `--screenshot-gameover`.',
      },
    ],
    functionBreakdown: [
      {
        name: 'save_png_rgba(path, w, h, buf)',
        lines: [131, 147],
        role: 'Encoder PNG senza librerie esterne',
        details: 'Comprime il buffer RGBA di `FDx12Screenshot` in un file PNG valido usando solo `struct` e `zlib`.',
      },
      {
        name: 'Snake25DGame.__init__',
        lines: [171, 240],
        role: 'Setup completo engine 2.5D e pipeline HDR',
        details: 'Inizializza finestra (visibile o headless), DX12, lighting, bloom, ACES, shadows, vignette, reflection, Y-Sort, parallasse e avvia il primo reset.',
      },
      {
        name: '_build_environment / _build_snake_and_cell / _build_enemies',
        lines: [250, 439],
        role: 'Costruttori della scena 2.5D',
        details: 'Costruiscono sfondo in parallasse, 180 piastrelle, muri, bastioni, testa+hitbox, pool di 22 segmenti coda, cellula e 4 virus con luci/ombre.',
      },
      {
        name: '_build_hud_and_gameover / _set_gameover_visible',
        lines: [441, 592],
        role: 'Interfaccia HUD e modale Game Over',
        details: 'Crea barra superiore, footer e modale 2.5D con card e pulsanti, commutabili in 2 chiamate batch.',
      },
      {
        name: '_bind_colliders / _bind_events',
        lines: [594, 674],
        role: 'Wiring collisioni native e input tastiera/mouse',
        details: 'Collega pickup, muri, nemici, sensori pattuglia, tasti di gioco e hover/click sui pulsanti Game Over.',
      },
      {
        name: 'steer / _on_tail_collision / _sync_player_hitbox',
        lines: [676, 732],
        role: 'Controllo serpente e coerenza fisica',
        details: 'Gestisce sterzata senza inversione a 180°, protezione del collo (segmento 0) e riallineamento hitbox dopo pickup.',
      },
      {
        name: '_on_pickup',
        lines: [734, 818],
        role: 'Raccolta cellula, crescita coda e respawn sicuro',
        details: 'Allunga la catena in C, illumina la tile e sceglie una nuova posizione priva di sovrapposizioni con serpente o nemici.',
      },
      {
        name: 'trigger_game_over / restart_game',
        lines: [825, 968],
        role: 'Transizione sconfitta e reset atomico anti-swept',
        details: 'Congela tutte le simulazioni al Game Over ed esegue il riavvio sicuro in 7 passi senza falsi trigger di collisione.',
      },
      {
        name: 'close / main',
        lines: [986, 1046],
        role: 'Teardown deterministico e CLI headless',
        details: 'Rilascia ordinatamente ogni risorsa C/DX12 e supporta la cattura automatica di screenshot da terminale.',
      },
    ],
    fixesAndCaveats: [
      'Bug latente in `_bind_events()` (righe 640–674): passa `PBE_WORLD_RECT` a `FNewWidgetMouseEvent`, `FNewWidgetMouseEnterEvent` e `FNewWidgetMouseLeaveEvent` invece di `PBE_WIDGET_RECT`. Funziona solo perché entrambe le costanti valgono `0`, ma usare `PBE_WIDGET_RECT` protegge il codice da future modifiche alle enum!',
      'Incoerenza visiva in `_bounce_right` e `_bounce_left` (righe 609 e 617): l’estrusione di `ENEMY_GREEN_ID` salta da `CHARACTER_DEPTH = 11.0` a `30.0` / `25.0` al primo rimbalzo sui sensori, facendo “gonfiare” improvvisamente il virus verde! Mantieni `CHARACTER_DEPTH` e inclina solo `lean_x` a `+3.0` / `-3.0` per un effetto dinamico coerente.',
      'In `trigger_game_over()` l’evento `MOUSE_CLICK_PRESS` sui pulsanti funziona solo se `self.game_over` è `True`, ma `FNewWidgetMouseLeaveEvent` (righe 660 e 672) ripristina comunque il colore anche quando i pulsanti sono nascosti: è innocuo, ma aggiungere la guardia `if self.game_over` evita scritture inutili.',
    ],
    graphicsTips: [
      'Usare `FDx12ShadowBlockerPolygonAttach` con un ottagono (`CHARACTER_SHADOW`) invece di un semplice rettangolo fa combaciare perfettamente le ombre proiettate con gli angoli arrotondati dei `FRectRounded`.',
      'Sfrutta l’estrusione leggermente inclinata (`lean_x`) opposta alla direzione di marcia in `steer()` (es. `+3.0` se vai a sinistra, `-3.0` se vai a destra) per dare al serpente una sensazione tangibile di inerzia 2.5D!',
      'La vignetta che passa da blu-notte a rosso cremisi al Game Over (`FDx12SetVignette`) comunica lo stato del gioco con un singolo frame GPU senza appesantire l’HUD.',
    ],
    optimizations: [
      'Il pool di `MAX_TAIL = 22` segmenti pre-allocati una volta sola all’avvio elimina ogni creazione/distruzione di entità durante il gameplay: `FRectShow` + `FWorldChainAppend` sono O(1).',
      'In `restart_game()` (righe 917–924), il ripristino delle 180 piastrelle usa `FRectColorBatch` + `FRectExtrudeBatch` invece di 180 chiamate singole: reset praticamente istantaneo.',
      'Tutte le simulazioni continue (serpente, coda, 4 nemici, luci, ombre, riflesso, Y-Sort, parallasse) girano in C: Python interviene letteralmente solo quando premi un tasto o scatta un collider.',
    ],
  },

  // =========================================================================
  // 14. presentazione_pybitengine.py (615 righe)
  // =========================================================================
  {
    id: 'presentazione-pbe',
    fileName: 'presentazione_pybitengine.py',
    title: 'Presentazione Interattiva 5 Capitoli (NORMAL vs MAX, Chain, Collider, HDR)',
    subtitle: 'Deck multi-scena con switch batch istantaneo, 4.096 elementi MAX, autoplay e mosaico PNG',
    category: 'games-showcase',
    difficulty: 'Esperto',
    totalLines: 615,
    summary:
      'Una presentazione animata a 5 capitoli interamente renderizzata in PyBitEngine/DX12 che funge da vetrina tecnica completa del motore: (1) tutti i widget base, (2) confronto diretto NORMAL `FRectBatchRange` (360 elementi) vs MAX `PackGridXY` + `PackRainbow` + `RectBatchRangeXYFast` (4.096 elementi), (3) `FWorldOrbit` + `FWorldChainCreate`, (4) collisione edge-triggered in C, (5) scena HDR completa con Point+Spot light, blocker alpha e doppio specchio planare. Include cattura headless con mosaico 3×2.',
    whatYouSee:
      'Una cornice elegante 1360×820 con header/footer persistenti che cambia capitolo ogni 8 secondi (o con le frecce), passando senza lag tra schede interattive, una griglia arcobaleno da 4.096 elementi, una catena articolata animata, un test di collisione in diretta e una scena HDR completa.',
    controls: [
      { key: 'Freccia Destra / Sinistra', action: 'Passa al capitolo successivo / precedente (1..5)' },
      { key: 'SPAZIO', action: 'Mette in pausa / riprende l’autoplay' },
      { key: 'ESC', action: 'Chiude la presentazione' },
      { key: 'CLI --capture <dir>', action: 'Cattura tutti i 5 capitoli in PNG più un mosaico 3×2' },
      { key: 'CLI --once --interval 2', action: 'Esegue un giro completo (smoke test) e chiude via `WM_CLOSE`' },
    ],
    relatedLessons: [4, 7, 8, 9, 15, 19],
    relatedApis: [
      'NewFloats',
      'NewColors',
      'PackIds',
      'PackGridXY',
      'PackRainbow',
      'RectBatchRangeXYFast',
      'FRectBatchRange',
      'FRectHideBatch',
      'FRectShowBatch',
      'FSpriteHideBatch',
      'FSpriteShowBatch',
      'FTextHideBatch',
      'FTextShowBatch',
      'FLineHideBatch',
      'FLineShowBatch',
      'FRectMaterialBatch',
      'FWorldChainCreate',
      'FWorldChainRemove',
      'FWorldOrbit',
      'FWorldOrbitStop',
      'FRectCollider',
      'FDx12SpotLight',
      'FDx12ShadowBlockerAlphaAttach',
      'FDx12PlanarReflectionPanelAttach',
      'FDx12Screenshot',
      'FDx12WaitIdle',
    ],
    lineByLine: [
      {
        lineRange: [1, 65],
        title: 'Import, mappa ID per i 5 capitoli e binding Win32 `PostMessageW`',
        explanation:
          'Righe 1–29 importano PyBitEngine (`from PyBitEngine import *`) e moduli standard (`ctypes`, `threading`, `zlib`, `pathlib`). Righe 32–59 assegnano intervalli di ID disgiunti a cornice e 5 capitoli (notare `MAX_FIRST = 20_000`, `MAX_COUNT = 4_096`). Righe 60–64 preparano `PostMessageW(WM_CLOSE)` via `user32` per permettere al thread di autoplay `--once` di chiudere in sicurezza la finestra sul thread Win32 proprietario.',
      },
      {
        lineRange: [67, 155],
        title: 'Helper `_require(exact=...)`, `_text`, `_rgba_orb`, PNG, mosaico e chiusura Win32',
        explanation:
          'Righe 67–70 offrono un `_require` ancora più severo grazie al parametro opzionale `exact` (verifica `== PBE_OK`, `== 1` o `== count`). Righe 77–84 (`_text`) standardizzano i testi UI (`UNLIT`, `PBE_SPACE_HUD`, `Z = 1_000`). Righe 87–146 sintetizzano lo Sprite orb procedurale, salvano screenshot PNG e assemblano un mosaico 3×2 (`_contact_sheet`). Righe 149–154 inviano `WM_CLOSE` in modo thread-safe.',
      },
      {
        lineRange: [157, 188],
        title: '`_build_chrome` (cornice persistente) e `_build_max_grid` (4.096 elementi MAX)',
        explanation:
          'Righe 157–174 costruiscono sfondo, header, linee guida e footer a `Z = -100` `UNLIT`. Righe 177–187 costruiscono la griglia MAX da 4.096 rettangoli: allocano buffer ctypes (`NewFloats`, `NewColors`), li popolano interamente in C (`PackGridXY`, `PackRainbow`) e li caricano in un colpo solo con `RectBatchRangeXYFast`.',
        engineNote:
          'Guardando riga 582 capisci un segreto d’oro del motore: `_build_max_grid()` viene chiamata PER PRIMA, quando la scena Rect è vuota, così la tabella interna `ID -> slot` resta densa come richiesto dal percorso `XYFast`!',
      },
      {
        lineRange: [190, 328],
        title: '`_build_pages` (capitoli 1–4): widget, NORMAL vs MAX, Chain/Orbit e Collisione',
        explanation:
          'Righe 190–208 generano i titoli di tutti i 5 capitoli. Righe 210–243 (Cap. 1) assemblano 3 card con Rect estrusi, Sprite alpha e curva `FLine`. Righe 245–276 (Cap. 2) affiancano i 360 Rect `NORMAL` (`FRectBatchRange`) ai 4.096 Rect `MAX`. Righe 278–303 (Cap. 3) preparano ancora, orbiter, testa e 12 segmenti coda estrusi. Righe 305–327 (Cap. 4) creano l’arena di collisione con testa ciano, bersaglio rosso ed etichette `ARMED`/`HIT`.',
      },
      {
        lineRange: [329, 400],
        title: '`_build_pages` (capitolo 5): scena HDR completa e visibilità selettiva',
        explanation:
          'Righe 329–362 creano 4 monoliti estrusi, il pavimento specchio `5_104`, una barra neon, uno Sprite alpha e una curva luminosa. Righe 366–369 marcano `UNLIT` in batch tutti i Rect dei capitoli 1–4 (usando `PackIds`) lasciando `LIT` solo i monoliti del capitolo 5! Righe 373–398 installano 3 Point Light, 1 Spot Light (`FDx12SpotLight`), 3 occlusori Rect, 1 occlusore alpha (`FDx12ShadowBlockerAlphaAttach`) e 2 riflessi planari agganciati a `5_104` (così quando il capitolo 5 è nascosto i riflessi non contaminano gli altri capitoli).',
      },
      {
        lineRange: [402, 519],
        title: 'Classe `Presentation`: pre-pack ID, switch istantaneo e autoplay',
        explanation:
          'Nel costruttore (righe 403–425) pre-converte tutti gli elenchi di ID di ogni capitolo in buffer `PackIds` una volta sola: così ogni cambio pagina (`show()`, righe 445–487) nasconde tutto e mostra la pagina scelta con pochissime chiamate C a zero allocazioni Python! Inoltre arresta/avvia selettivamente catena, orbita e demo collisione solo quando il capitolo relativo è attivo. Righe 489–518 gestiscono `next`, `previous`, `toggle_pause`, `start` e il thread `_autoplay`.',
      },
      {
        lineRange: [521, 615],
        title: 'Effetti globali HDR, cattura headless `_capture_all` e `main()`',
        explanation:
          'Righe 521–528 attivano Lighting, Shadows, Bloom, ACES, Vignette e Y-Sort con controllo `exact=1`. Righe 531–551 catturano tutti i 5 capitoli (forzando al capitolo 4 una sovrapposizione subpixel di `0.1px` per verificare l’AABB semiaperta e il callback) e salvano il mosaico. Righe 554–615 gestiscono CLI, creazione ordinata (`_build_max_grid()` prima di tutto!), eventi tastiera, `FDx12Loop` e teardown con `FDx12WaitIdle`.',
      },
    ],
    functionBreakdown: [
      {
        name: '_require / _text / _rgba_orb',
        lines: [67, 104],
        role: 'Helper di validazione, tipografia HUD e texture procedurale',
        details: 'Riducono il boilerplate verificando i codici esatti di ritorno e standardizzando materiale/Z dei testi.',
      },
      {
        name: '_png_bytes / _save_screenshot / _contact_sheet',
        lines: [107, 146],
        role: 'Pipeline screenshot e mosaico 3×2',
        details: 'Esporta PNG senza librerie esterne e compone tutti i capitoli in un’unica immagine di controllo.',
      },
      {
        name: '_request_window_close(window)',
        lines: [149, 154],
        role: 'Chiusura Win32 thread-safe',
        details: 'Invia `WM_CLOSE` alla coda messaggi Win32 via `PostMessageW` per chiudere la finestra dal thread di autoplay.',
      },
      {
        name: '_build_chrome / _build_max_grid / _build_pages',
        lines: [157, 399],
        role: 'Costruzione cornice e 5 capitoli completi',
        details: 'Crea cornice, griglia MAX da 4.096 elementi in C, e tutti gli oggetti/luci/riflessi dei 5 capitoli.',
      },
      {
        name: 'Presentation',
        lines: [402, 518],
        role: 'Controller deck multi-scena con buffer `PackIds`',
        details: 'Gestisce cambio capitolo istantaneo, ciclo di vita di catena/orbita/collisione e autoplay temporizzato.',
      },
      {
        name: '_install_global_effects / _capture_all / main',
        lines: [521, 611],
        role: 'Effetti HDR, cattura batch e orchestratore CLI',
        details: 'Configura la pipeline HDR globale, esegue lo smoke test headless o la presentazione interattiva e chiude con `FDx12WaitIdle`.',
      },
    ],
    fixesAndCaveats: [
      'Attenzione alla concorrenza in `_autoplay()` (righe 503–515): chiama `self.show(next_index)` da un thread daemon secondario, invocando funzioni `FRect*`/`FWorld*` mentre il thread principale sta eseguendo `FDx12Loop(dx)`. Per una sicurezza assoluta in applicazioni complesse, limita il thread di autoplay a impostare un indice richiesto (o usa un loop manuale con `FDx12PollEvents` + `FDx12Draw` sul thread principale) così tutte le mutazioni scena avvengono sullo stesso thread di DX12!',
      'Chiamare `_build_max_grid()` PRIMA di `_build_chrome()` e `_build_pages()` (riga 582) non è casuale: `RectBatchRangeXYFast` richiede il fast-path denso della mappa ID->slot. Non invertire quell’ordine!',
      'In `_capture_all()` (righe 539–541), nota la preziosa nota sull’AABB semiaperta: un contatto esatto al pixel richiede almeno `0.1px` di sovrapposizione per far scattare il collider.',
    ],
    graphicsTips: [
      'Il trucco delle righe 366–369 (marcare `UNLIT` i capitoli didattici e lasciare `LIT` solo la scena 3D/HDR del capitolo 5) ti permette di tenere attiva una singola pipeline HDR globale senza compromettere la leggibilità dei menu o dei diagrammi!',
      'Agganciare i riflessi planari a un `FRect` appartenente alla pagina 5 (`5_104`) fa spegnere automaticamente i riflessi quando quel Rect viene nascosto con `FRectHideBatch`: zero codice manuale di cleanup per cambio schermata.',
    ],
    optimizations: [
      'Pre-impacchettare gli ID di ogni scena in `PackIds(...)` dentro `Presentation.__init__` (righe 415–423) permette di commutare tra oltre 4.500 entità in una manciata di microsecondi senza ricreare array ctypes a ogni slide.',
      'Il confronto visivo del Capitolo 2 dimostra il vero salto di scala di PyBitEngine: con `PackGridXY` + `PackRainbow` + `RectBatchRangeXYFast`, 4.096 elementi vengono generati e caricati interamente in C con un costo Python praticamente nullo.',
    ],
  },

  // =========================================================================
  // 15. demo_esplosione_desktop.py (498 righe)
  // =========================================================================
  {
    id: 'esplosione-desktop',
    fileName: 'demo_esplosione_desktop.py',
    title: 'IMPACT / Desktop Breach — Esplosione con Foro Reale sul Desktop',
    subtitle: 'Cometa d’impatto, 96 schegge, 48 crepe, bordo rovente e finestra ritagliata sul desktop Windows',
    category: 'games-showcase',
    difficulty: 'Esperto',
    totalLines: 498,
    summary:
      'Una demo spettacolare che unisce fisica/animazioni native PyBitEngine (`FRectGoTo`, `FRectCollider`, `FRectTransparencyTo`, `FRectMoveBatch`, `FRectRotationBatch`), illuminazione GPU (`FDx12PointLightAttach`, `FDx12SetVignette`) e il ritaglio reale della finestra Win32 (`FWindowSetTransparentRects` / `FWindowClearTransparentRects`): un proiettile colpisce il vetro scuro della finestra e apre un cratere frastagliato attraverso cui si vede e si clicca il desktop reale sottostante!',
    whatYouSee:
      'Una finestra borderless 1280×800 blu notte con particelle di polvere e HUD cinematografico; una cometa luminosa con scia e luce agganciata attraversa lo schermo da sinistra verso destra, colpisce il vetro con flash e 48 crepe che svaniscono, scaglia 96 schegge tangenziali ed espande un anello rovente di 144 frammenti attorno a un foro frastagliato reale che lascia trasparire il desktop di Windows.',
    controls: [
      { key: 'R', action: 'Rilancia l’intera sequenza d’impatto dall’inizio' },
      { key: 'T', action: 'Richiude o riapre istantaneamente il varco sul desktop' },
      { key: 'L', action: 'Attiva / disattiva le luci GPU' },
      { key: 'V', action: 'Attiva / disattiva la vignettatura DX12' },
      { key: '1 / 2 / 3', action: 'Cambia preset luce ambientale (blu freddo, ambra calda, chiaro)' },
      { key: 'ESC', action: 'Ripristina la regione finestra e chiude' },
    ],
    relatedLessons: [2, 6, 9, 14],
    relatedApis: [
      'FWindow',
      'FWindowSetTransparentRects',
      'FWindowClearTransparentRects',
      'FRectBatch',
      'FRectRounded',
      'FRectMove',
      'FRectMoveBatch',
      'FRectRotation',
      'FRectRotationBatch',
      'FRectSize',
      'FRectStop',
      'FRectGoTo',
      'FRectTransparency',
      'FRectTransparencyTo',
      'FRectCollider',
      'FDx12PointLightBatch',
      'FDx12PointLightAttach',
      'FDx12PointLightIntensity',
      'FDx12SetLighting',
      'FDx12SetVignette',
      'Dx12LastError',
    ],
    lineByLine: [
      {
        lineRange: [1, 46],
        title: 'Configurazione cratere, costanti ID, preset ambientali e helper `require`',
        explanation:
          'Righe 1–40 definiscono dimensioni `1280×800`, centro del cratere `CENTER = (820, 400)`, semiassi ellittici `300×228`, intervalli di ID per schegge (`5000+`), target schegge (`6000+`), crepe (`4000+`), cometa (`800..804`), flash (`850..851`), 144 frammenti di bordo (`2200+`) e i 3 preset di luce ambientale `AMBIENTS`. Righe 42–45 definiscono `require`.',
      },
      {
        lineRange: [48, 96],
        title: 'Geometria frastagliata sincronizzata: `desktop_breach` e `_breach_edge`',
        explanation:
          'Righe 48–75 (`desktop_breach`) approssimano un’ellisse scheggiata con strisce orizzontali alte `5px` compatibili con le regioni rettangolari Win32 (`FWindowSetTransparentRects`), sommando 3 armoniche sinusoidali indipendenti sul lato sinistro e destro. Righe 78–95 (`_breach_edge`) campionano esattamente lo stesso profilo frastagliato dato un angolo, affinché ogni scheggia nasca esattamente dal bordo reale tagliato nella finestra!',
      },
      {
        lineRange: [98, 181],
        title: 'Costruzione sfondo, polvere, 96 schegge e 48 crepe ramificate',
        explanation:
          'Righe 98–128 creano sfondo sfumato a 32 bande, barra superiore cinematografica e 74 granelli di polvere con `FRectBatch`. Righe 131–153 pre-allocano le 96 schegge + 96 target invisibili (inizialmente alpha `0`) e le orientano. Righe 156–180 generano 32 crepe radiali + 16 biforcazioni tramite `FRectRounded` sottilissimi ruotati con `FRectRotation`.',
      },
      {
        lineRange: [183, 245],
        title: 'Cometa d’impatto, flash a 2 livelli, bordo rovente (`_build_rim`) ed espansione (`_move_rim`)',
        explanation:
          'Righe 183–204 assemblano la cometa con 4 strati sovrapposti (nucleo, alone caldo, scia dorata, scia ciano), i rispettivi bersagli `GoTo`, il trigger `IMPACT_TRIGGER` spostato `25px` avanti così la collisione scatta sul centro luminoso, e i due dischi del flash (`FLASH_HALO_ID`, `FLASH_CORE_ID`). Righe 207–227 piazzano 144 frammenti roventi lungo il perimetro ellittico orientandoli lungo la tangente (`atan2(ry*cos, -rx*sin)`). Righe 230–244 (`_move_rim`) ridimensionano e riorientano tutti i 144 frammenti in soli 2 batch (`FRectMoveBatch` + `FRectRotationBatch`).',
      },
      {
        lineRange: [247, 274],
        title: 'Luci GPU (`_build_lighting`) e HUD cinematografico (`_hud`)',
        explanation:
          'Righe 247–259 creano 2 luci puntiformi (`LIGHT_IMPACT` agganciata al proiettile con `FDx12PointLightAttach`, e `LIGHT_FILL` blu sul cratere), abilitano lighting e vignetta controllando `!= 1` con `Dx12LastError()`. Righe 262–273 creano le 6 etichette HUD marcate `PBE_MATERIAL_UNLIT`.',
      },
      {
        lineRange: [276, 378],
        title: 'Classe `ImpactShow`: regione trasparente desktop, toggle e `replay()`',
        explanation:
          'Righe 277–293 inizializzano lo stato sincronizzato con `threading.Lock`, un `generation` counter e `growth_cancel` per annullare in modo pulito un’animazione in corso se premi `R` o `T` a metà esplosione, registrano `FRectCollider(PROJECTILE, IMPACT_TRIGGER, self._impact_callback)` e lanciano il primo `replay()`. Righe 295–331 gestiscono `set_aperture` (`FWindowSetTransparentRects` / `FWindowClearTransparentRects`), `set_hole`, `toggle`, `toggle_lights`, `toggle_vignette` e `set_ambient`. Righe 333–377 (`replay`) richiudono il foro, azzerano alpha di schegge/crepe/bordo/flash, riportano i 4 pezzi della cometa a sinistra e li lanciano verso il bersaglio a `790 px/s` con `FRectGoTo`.',
      },
      {
        lineRange: [379, 454],
        title: 'Sequenza di frattura: `_impact_callback`, `_animate_breach` e `_release_shards`',
        explanation:
          'Quando la cometa tocca `IMPACT_TRIGGER`, `_impact_callback` (righe 394–424) esegue sul thread principale: alza `LIGHT_IMPACT` a `3.2` per il lampo, spegne la cometa, accende e fa sfumare in C le 48 crepe e i 2 flash (`FRectTransparencyTo`), accende il bordo a raggio minimo, apre il varco reale sul desktop (`self.set_aperture`) sul thread proprietario della finestra e avvia il thread `pbe-breach-growth`. `_animate_breach` (righe 379–392) espande il bordo in 40 passi da 25 ms e richiama `_release_shards` (righe 426–453), che calcola normale esterna e componente tangenziale per ogni scheggia, la sposta sul profilo frastagliato e la lancia via in C con `FRectGoTo` + `FRectTransparencyTo`.',
      },
      {
        lineRange: [456, 498],
        title: '`main()`: finestra `PBE_BORDERLESS`, eventi tastiera e ripristino regione in `finally`',
        explanation:
          'Righe 456–494 creano una finestra `PBE_BORDERLESS | PBE_NOPAINT` (essenziale affinché il foro sembri bucare il desktop senza cornici), inizializzano DX12, costruiscono tutti gli strati, collegano `R`, `T`, `L`, `V`, `1/2/3` ed `ESC`, e in `finally` fermano il thread (`join`), liberano DX12 e chiamano `FWindowClearTransparentRects(window)` prima di `FWindowClose`.',
      },
    ],
    functionBreakdown: [
      {
        name: 'desktop_breach / _breach_edge',
        lines: [48, 95],
        role: 'Geometria sincronizzata del cratere frastagliato',
        details: 'Genera sia i rettangoli di ritaglio Win32 (`FWindowSetTransparentRects`) sia i punti esatti sul bordo per lo spawn delle schegge.',
      },
      {
        name: '_build_scene / _build_shards / _build_cracks',
        lines: [98, 180],
        role: 'Pre-allocazione sfondo, polvere, 96 schegge e 48 crepe',
        details: 'Crea all’avvio tutte le entità dell’esplosione con alpha `0` pronte a essere attivate senza allocazioni al momento dell’urto.',
      },
      {
        name: '_build_projectile / _build_rim / _move_rim',
        lines: [183, 244],
        role: 'Cometa multistrato e bordo rovente espandibile',
        details: 'Costruisce cometa+trigger+flash e aggiorna i 144 frammenti del bordo in due sole chiamate batch.',
      },
      {
        name: '_build_lighting / _hud',
        lines: [247, 273],
        role: 'Luci GPU, vignetta e testi HUD',
        details: 'Aggancia la luce calda al proiettile, posiziona la luce blu sul cratere e imposta l’HUD unlit.',
      },
      {
        name: 'ImpactShow',
        lines: [276, 453],
        role: 'Macchina a stati dell’esplosione e ritaglio finestra',
        details: 'Coordina `replay`, apertura/chiusura regione trasparente Win32, lampo d’impatto, espansione in 40 step e rilascio progressivo delle 96 schegge.',
      },
      {
        name: 'main()',
        lines: [456, 494],
        role: 'Ciclo di vita finestra borderless e cleanup thread',
        details: 'Inizializza DX12, collega gli 8 comandi tastiera e garantisce la chiusura pulita del thread e della regione trasparente.',
      },
    ],
    fixesAndCaveats: [
      'Trappola sottile a riga 118: `FRect(CENTER[0], cx, cy, ...)` usa la coordinata X del centro (`820`) come ID dell’entità! Se sposti `CENTER` a `(800, 400)` collideresti con `PROJECTILE = 800`. Definisci sempre una costante dedicata `CENTER_MARKER_ID = 820`.',
      'Thread-safety in `_animate_breach()` (righe 379–392): `_move_rim()` e `_release_shards()` chiamano `FRectMoveBatch`, `FRectSize`, `FRectGoTo` e `FRectTransparencyTo` dal thread secondario `pbe-breach-growth` mentre DX12 renderizza sul thread principale. In un’app di produzione, gestisci i 40 step sul thread principale con un loop manuale (`FDx12PollEvents` + timer `time.perf_counter()` + `FDx12Draw`) per eliminare ogni rischio di data race.',
      'Nota positiva a riga 420: `self.set_aperture(...)` (`FWindowSetTransparentRects`) è volutamente chiamata dentro `_impact_callback` sul thread Win32 proprietario della finestra — mai chiamare funzioni di modifica finestra Win32 da un worker thread!',
    ],
    graphicsTips: [
      'Attivare `FDx12SetBloom(dx, 1, 0.72, 0.9, 1.2, 0.5)` + `FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.05)` su questa demo trasforma istantaneamente la cometa, il flash e i 144 frammenti roventi del bordo in vera brace incandescente HDR!',
      'Per le 48 crepe, invece di `FRectRounded` spessi 1.6px, puoi provare `FLine` con `FLineGradient` da bianco-ghiaccio al centro a trasparente sulle punte per crepe ancora più realistiche.',
    ],
    optimizations: [
      'In `replay()` (righe 345–360) ci sono 96×4 + 48 + 144 = 576 chiamate singole `FRectMove`/`FRectStop`/`FRectTransparency`: sostituendole con `FRectMoveBatch`, `FRectStopBatch` e `FRectTransparencyBatch` riduci il tempo di reset di oltre 10× e previeni micro-stutter alla pressione di `R`.',
      'Le 32 bande dello sfondo (righe 101–109) possono diventare un unico Sprite `1×32` scalato con `FSpriteTex`, liberando 31 entità Rect.',
      'Pre-calcolare le tuple di `desktop_breach(HOLE_RADIUS_X, HOLE_RADIUS_Y)` all’avvio invece di ricalcolare le sinusoidi ad ogni `T` o `R` rende istantanea l’apertura del varco sul desktop.',
    ],
  },
];
