import { PlusDiagramKind } from '../data/plusContentData';

interface PlusGuideDiagramProps {
  kind: PlusDiagramKind;
}

/**
 * Crisp, theme-aware educational vector diagrams for the 5 PyBitEngine Plus
 * Simplified Guides. Uses Tailwind light/dark classes so contrast stays WCAG AA
 * in both Light and Dark mode without hardcoded background mismatches.
 */
export function PlusGuideDiagram({ kind }: PlusGuideDiagramProps) {
  if (kind === 'coords-world-hud') {
    return (
      <figure className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-4">
        <svg
          viewBox="0 0 680 220"
          role="img"
          aria-label="Diagramma Spazio Mondo vs Spazio HUD e conversione ScreenToWorld"
          className="h-auto w-full"
        >
          {/* World space canvas */}
          <rect
            x="16"
            y="24"
            width="360"
            height="176"
            rx="10"
            className="fill-white dark:fill-[#0d1526] stroke-slate-300 dark:stroke-slate-700"
            strokeWidth="1.5"
          />
          <text
            x="30"
            y="46"
            className="fill-sky-700 dark:fill-sky-300 font-mono text-[11px] font-semibold"
          >
            PBE_SPACE_WORLD (mappa 2200×900)
          </text>
          {/* Subtle world grid */}
          <line x1="90" y1="60" x2="90" y2="188" className="stroke-slate-200 dark:stroke-slate-800" strokeDasharray="3 3" />
          <line x1="180" y1="60" x2="180" y2="188" className="stroke-slate-200 dark:stroke-slate-800" strokeDasharray="3 3" />
          <line x1="270" y1="60" x2="270" y2="188" className="stroke-slate-200 dark:stroke-slate-800" strokeDasharray="3 3" />
          <line x1="28" y1="124" x2="364" y2="124" className="stroke-slate-200 dark:stroke-slate-800" strokeDasharray="3 3" />

          {/* Camera viewport box */}
          <rect
            x="110"
            y="70"
            width="196"
            height="108"
            rx="6"
            className="fill-sky-500/10 stroke-sky-500 dark:stroke-sky-400"
            strokeWidth="2"
            strokeDasharray="6 3"
          />
          <text
            x="120"
            y="88"
            className="fill-sky-700 dark:fill-sky-300 font-mono text-[10px] font-semibold"
          >
            Camera 2D (zoom + follow)
          </text>
          {/* Player & enemy inside world */}
          <rect x="194" y="114" width="26" height="26" rx="6" className="fill-sky-500" />
          <text x="184" y="156" className="fill-slate-700 dark:fill-slate-300 font-mono text-[10px]">
            Eroe
          </text>
          <rect x="258" y="102" width="20" height="20" rx="5" className="fill-amber-500" />
          <text x="248" y="138" className="fill-slate-700 dark:fill-slate-300 font-mono text-[10px]">
            Nemico
          </text>

          {/* Arrow between World and HUD */}
          <line x1="384" y1="112" x2="442" y2="112" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="2" />
          <polygon points="442,106 452,112 442,118" className="fill-emerald-600 dark:fill-emerald-400" />
          <text
            x="416"
            y="96"
            textAnchor="middle"
            className="fill-emerald-700 dark:fill-emerald-300 font-mono text-[9px] font-semibold"
          >
            ScreenToWorld
          </text>

          {/* HUD overlay */}
          <rect
            x="460"
            y="24"
            width="204"
            height="176"
            rx="10"
            className="fill-white dark:fill-[#0d1526] stroke-emerald-500/70 dark:stroke-emerald-400/60"
            strokeWidth="1.5"
          />
          <text
            x="474"
            y="46"
            className="fill-emerald-700 dark:fill-emerald-300 font-mono text-[11px] font-semibold"
          >
            PBE_SPACE_HUD (fisso)
          </text>
          {/* Top HUD bar */}
          <rect
            x="472"
            y="58"
            width="180"
            height="28"
            rx="5"
            className="fill-slate-900/90 dark:fill-slate-800"
          />
          <text x="482" y="76" className="fill-white font-mono text-[10px]">
            Punti: 120 · Vite: 3
          </text>
          <rect
            x="514"
            y="148"
            width="96"
            height="32"
            rx="6"
            className="fill-sky-600 dark:fill-sky-500"
          />
          <text x="562" y="168" textAnchor="middle" className="fill-white dark:fill-slate-950 font-mono text-[10.5px] font-semibold">
            Pulsante UI
          </text>
          <text x="474" y="113" className="fill-slate-600 dark:fill-slate-400 font-mono text-[9.5px]">
            Fisso in pixel reali
          </text>
          <text x="474" y="129" className="fill-slate-600 dark:fill-slate-400 font-mono text-[9.5px]">
            (ignora camera e zoom)
          </text>
        </svg>
      </figure>
    );
  }

  if (kind === 'depth-z-ysort') {
    return (
      <figure className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-4">
        <svg
          viewBox="0 0 680 210"
          role="img"
          aria-label="Diagramma livelli Z-Order, Y-Sort ed estrusione 2.5D"
          className="h-auto w-full"
        >
          {/* Layered sheets on left */}
          <rect x="24" y="142" width="270" height="44" rx="8" className="fill-slate-200/90 dark:fill-slate-800/90 stroke-slate-400 dark:stroke-slate-600" strokeWidth="1.5" />
          <text x="38" y="168" className="fill-slate-800 dark:fill-slate-200 font-mono text-[11px] font-semibold">
            Z = -100 .. -20 · Sfondo &amp; Pavimento
          </text>

          <rect x="44" y="84" width="270" height="44" rx="8" className="fill-sky-100 dark:fill-sky-500/15 stroke-sky-500 dark:stroke-sky-400" strokeWidth="1.5" />
          <text x="58" y="110" className="fill-sky-900 dark:fill-sky-200 font-mono text-[11px] font-semibold">
            Z = 0 .. 100 · Gameplay (+ Y-Sort)
          </text>

          <rect x="64" y="26" width="270" height="44" rx="8" className="fill-emerald-100 dark:fill-emerald-500/15 stroke-emerald-500 dark:stroke-emerald-400" strokeWidth="1.5" />
          <text x="78" y="52" className="fill-emerald-900 dark:fill-emerald-200 font-mono text-[11px] font-semibold">
            Z = 900 .. 999 · HUD &amp; Menu (sopra)
          </text>

          {/* 2.5D Extruded Block illustration on right */}
          <rect x="380" y="22" width="278" height="168" rx="10" className="fill-white dark:fill-[#0d1526] stroke-slate-300 dark:stroke-slate-700" strokeWidth="1.5" />
          <text x="396" y="44" className="fill-amber-700 dark:fill-amber-300 font-mono text-[11px] font-semibold">
            FRectExtrude (height + lean_x in px!)
          </text>
          {/* Side shaded face */}
          <polygon points="560,72 586,98 586,154 560,128" className="fill-slate-500 dark:fill-slate-600" />
          {/* Front shaded face */}
          <rect x="446" y="128" width="114" height="32" className="fill-sky-700 dark:fill-sky-600" />
          {/* Top bright face */}
          <polygon points="446,72 560,72 586,98 472,98" className="fill-sky-400 dark:fill-sky-400" />
          <rect x="446" y="98" width="114" height="30" className="fill-sky-500/80" />
          {/* Dimension labels */}
          <line x1="430" y1="98" x2="430" y2="160" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="1.5" />
          <text x="394" y="134" className="fill-amber-700 dark:fill-amber-300 font-mono text-[10px]">
            height
          </text>
          <line x1="560" y1="64" x2="586" y2="64" className="stroke-emerald-600 dark:stroke-emerald-400" strokeWidth="1.5" />
          <text x="550" y="58" className="fill-emerald-700 dark:fill-emerald-300 font-mono text-[10px]">
            lean_x (px)
          </text>
        </svg>
      </figure>
    );
  }

  if (kind === 'lanes-decision') {
    return (
      <figure className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-4">
        <svg
          viewBox="0 0 680 184"
          role="img"
          aria-label="Albero decisionale tra corsie NORMAL, NORMAL BATCH e MAX"
          className="h-auto w-full"
        >
          {/* Card 1: NORMAL */}
          <rect x="16" y="20" width="200" height="144" rx="10" className="fill-emerald-50 dark:fill-emerald-500/10 stroke-emerald-500/70" strokeWidth="1.5" />
          <text x="30" y="46" className="fill-emerald-700 dark:fill-emerald-300 font-mono text-[12px] font-bold">
            1. NORMAL
          </text>
          <text x="30" y="68" className="fill-slate-900 dark:fill-white font-sans text-[12px] font-semibold">
            1 – 200 oggetti
          </text>
          <text x="30" y="92" className="fill-slate-600 dark:fill-slate-300 font-sans text-[11px]">
            Eroe, nemici, HUD, luci
          </text>
          <text x="30" y="112" className="fill-slate-600 dark:fill-slate-300 font-sans text-[11px]">
            Sicura e leggibilissima
          </text>
          <text x="30" y="144" className="fill-emerald-700 dark:fill-emerald-300 font-mono text-[10.5px]">
            FRect · FRectMove · FText
          </text>

          {/* Arrow 1->2 */}
          <line x1="220" y1="92" x2="236" y2="92" className="stroke-slate-400" strokeWidth="1.5" />
          <polygon points="234,87 242,92 234,97" className="fill-slate-400" />

          {/* Card 2: NORMAL BATCH */}
          <rect x="244" y="20" width="200" height="144" rx="10" className="fill-sky-50 dark:fill-sky-500/10 stroke-sky-500/70" strokeWidth="1.5" />
          <text x="258" y="46" className="fill-sky-700 dark:fill-sky-300 font-mono text-[12px] font-bold">
            2. NORMAL · BATCH
          </text>
          <text x="258" y="68" className="fill-slate-900 dark:fill-white font-sans text-[12px] font-semibold">
            200 – 3.000 oggetti
          </text>
          <text x="258" y="92" className="fill-slate-600 dark:fill-slate-300 font-sans text-[11px]">
            Griglie, tilemap, proiettili
          </text>
          <text x="258" y="112" className="fill-slate-600 dark:fill-slate-300 font-sans text-[11px]">
            1 chiamata = tutta la lista
          </text>
          <text x="258" y="144" className="fill-sky-700 dark:fill-sky-300 font-mono text-[10.5px]">
            FRectBatch · FRectMoveBatch
          </text>

          {/* Arrow 2->3 */}
          <line x1="448" y1="92" x2="464" y2="92" className="stroke-slate-400" strokeWidth="1.5" />
          <polygon points="462,87 470,92 462,97" className="fill-slate-400" />

          {/* Card 3: MAX / Borrow* */}
          <rect x="472" y="20" width="192" height="144" rx="10" className="fill-amber-50 dark:fill-amber-500/10 stroke-amber-500/70" strokeWidth="1.5" />
          <text x="486" y="46" className="fill-amber-700 dark:fill-amber-300 font-mono text-[12px] font-bold">
            3. MAX &amp; Borrow*
          </text>
          <text x="486" y="68" className="fill-slate-900 dark:fill-white font-sans text-[12px] font-semibold">
            5.000 – 100.000+
          </text>
          <text x="486" y="92" className="fill-slate-600 dark:fill-slate-300 font-sans text-[11px]">
            Sciami, pioggia, benchmark
          </text>
          <text x="486" y="112" className="fill-slate-600 dark:fill-slate-300 font-sans text-[11px]">
            Zero-copy su array C/NumPy
          </text>
          <text x="486" y="144" className="fill-amber-700 dark:fill-amber-300 font-mono text-[10.5px]">
            RectMove · *Borrow
          </text>
        </svg>
      </figure>
    );
  }

  if (kind === 'bitmasks-switches') {
    const bits = [
      { name: 'LEFT', bit: '0x01', on: true },
      { name: 'RIGHT', bit: '0x02', on: false },
      { name: 'TOP', bit: '0x04', on: true },
      { name: 'BOTTOM', bit: '0x08', on: false },
    ];
    return (
      <figure className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-4">
        <svg
          viewBox="0 0 680 170"
          role="img"
          aria-label="Diagramma bitmask come 4 interruttori per i bordi della finestra"
          className="h-auto w-full"
        >
          <text x="20" y="28" className="fill-slate-800 dark:fill-slate-200 font-mono text-[11.5px] font-semibold">
            Angolo in alto a sinistra: edges = RECT_EDGE_LEFT | RECT_EDGE_TOP (= 0x05)
          </text>
          {bits.map((b, i) => {
            const x = 20 + i * 162;
            return (
              <g key={b.name}>
                <rect
                  x={x}
                  y="46"
                  width="148"
                  height="72"
                  rx="9"
                  className={
                    b.on
                      ? 'fill-sky-100 dark:fill-sky-500/15 stroke-sky-500 dark:stroke-sky-400'
                      : 'fill-white dark:fill-[#0d1526] stroke-slate-300 dark:stroke-slate-700'
                  }
                  strokeWidth="1.5"
                />
                <text
                  x={x + 14}
                  y="70"
                  className="fill-slate-900 dark:fill-white font-mono text-[11px] font-bold"
                >
                  RECT_EDGE_{b.name}
                </text>
                <text
                  x={x + 14}
                  y="90"
                  className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]"
                >
                  valore {b.bit}
                </text>
                <text
                  x={x + 14}
                  y="108"
                  className={
                    b.on
                      ? 'fill-emerald-700 dark:fill-emerald-300 font-mono text-[10.5px] font-bold'
                      : 'fill-slate-400 dark:fill-slate-500 font-mono text-[10.5px]'
                  }
                >
                  {b.on ? '● ACCESO (1)' : '○ spento (0)'}
                </text>
              </g>
            );
          })}
          <text x="20" y="148" className="fill-emerald-700 dark:fill-emerald-300 font-mono text-[11px]">
            ✓ edges &amp; RECT_EDGE_LEFT → vero (5 &amp; 1 = 1)
          </text>
          <text x="360" y="148" className="fill-amber-700 dark:fill-amber-300 font-mono text-[11px]">
            ✕ edges == RECT_EDGE_LEFT → FALSO (5 != 1)!
          </text>
        </svg>
      </figure>
    );
  }

  // return-conventions
  const families = [
    { title: 'PBE_OK', ok: '0', fail: '< 0 (PBE_ERR_*)', who: 'FRect · FText · FSprite · FWorld', tone: 'sky' },
    { title: 'DX12 BOOL', ok: '1', fail: '0', who: 'FDx12SetBloom · Camera · Vignette', tone: 'amber' },
    { title: 'Win32 Status', ok: '0', fail: '> 0 (ERROR_*)', who: 'FWindowClose · PBE_WINDOW', tone: 'emerald' },
    { title: 'Python Nativo', ok: 'True / (x, y)', fail: 'False / None', who: 'FDx12Alive · ScreenToWorld', tone: 'slate' },
  ];

  return (
    <figure className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080d17] p-4">
      <svg
        viewBox="0 0 680 156"
        role="img"
        aria-label="Tabella visiva dei 4 stili di valore di ritorno C di PyBitEngine"
        className="h-auto w-full"
      >
        {families.map((fam, i) => {
          const x = 14 + i * 166;
          return (
            <g key={fam.title}>
              <rect
                x={x}
                y="16"
                width="154"
                height="124"
                rx="9"
                className="fill-white dark:fill-[#0d1526] stroke-slate-300 dark:stroke-slate-700"
                strokeWidth="1.5"
              />
              <text
                x={x + 12}
                y="38"
                className="fill-sky-700 dark:fill-sky-300 font-mono text-[11px] font-bold"
              >
                {fam.title}
              </text>
              <text x={x + 12} y="64" className="fill-emerald-700 dark:fill-emerald-300 font-mono text-[11px] font-semibold">
                OK: {fam.ok}
              </text>
              <text x={x + 12} y="84" className="fill-amber-700 dark:fill-amber-300 font-mono text-[10.5px]">
                Errore: {fam.fail}
              </text>
              <text x={x + 12} y="114" className="fill-slate-600 dark:fill-slate-400 font-sans text-[9.5px]">
                {fam.who.split(' · ').slice(0, 2).join(' · ')}
              </text>
              <text x={x + 12} y="128" className="fill-slate-500 dark:fill-slate-400 font-sans text-[9.5px]">
                {fam.who.split(' · ').slice(2).join(' · ')}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
