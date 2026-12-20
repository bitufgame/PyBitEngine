import { useState } from 'react';
import { Check, CheckCircle2, Copy, ExternalLink, FileCode2, Info, Scale } from 'lucide-react';
import { MPL_LICENSE_TEXT } from '../data/licenseText';

export function LicenseView() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(MPL_LICENSE_TEXT);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = MPL_LICENSE_TEXT;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:py-10">
      <header className="space-y-3 border-b border-slate-200/90 dark:border-slate-800/80 pb-5">
        <div className="flex items-center gap-2 font-mono text-xs text-sky-600 dark:text-sky-400">
          <Scale className="h-3.5 w-3.5" />
          <span>Licenza Open Source · MPL-2.0</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Mozilla Public License Version 2.0
        </h1>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          PyBitEngine è distribuita sotto licenza Mozilla Public License 2.0 (MPL-2.0). Qui sotto
          trovi prima il riassunto pratico in italiano semplice e poi il testo legale ufficiale
          completo.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#121927] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors hover:border-slate-400 dark:hover:border-slate-600 hover:text-slate-950 dark:hover:text-white cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-700 dark:text-emerald-300">Testo copiato</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" />
                <span>Copia testo integrale</span>
              </>
            )}
          </button>

          <a
            href="https://www.mozilla.org/en-US/MPL/2.0/FAQ/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0e1420] px-3 py-1.5 text-xs font-medium text-sky-600 dark:text-sky-400 transition-colors hover:border-sky-500/40 hover:text-sky-800 dark:hover:text-sky-300"
          >
            <span>FAQ ufficiali Mozilla</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      {/* Plain-Italian beginner summary */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3" aria-label="Cosa significa in pratica la licenza MPL-2.0">
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-500/25 bg-sky-50/60 dark:bg-[#0a131c] p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Giochi gratuiti e commerciali? Sì</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            Puoi usare PyBitEngine liberamente per progetti scolastici, giochi indie gratuiti o
            giochi venduti commercialmente (es. su Steam o itch.io) senza pagare royalty.
          </p>
        </div>

        <div className="rounded-lg border border-sky-200 dark:border-sky-500/25 bg-sky-50/70 dark:bg-[#091220] p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
            <FileCode2 className="h-3.5 w-3.5" />
            <span>Il codice del tuo gioco resta tuo</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            La MPL-2.0 vale solo sui file della libreria stessa: i tuoi file Python, la grafica,
            l’audio e la storia del tuo gioco possono rimanere privati o con la licenza che preferisci.
          </p>
        </div>

        <div className="rounded-lg border border-amber-200 dark:border-amber-500/25 bg-amber-50/75 dark:bg-[#12100d] p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <Info className="h-3.5 w-3.5" />
            <span>Se modifichi PyBitEngine</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            Se modifichi direttamente i file sorgenti di PyBitEngine e distribuisci il gioco, devi
            rendere disponibili le modifiche fatte a quei file sotto MPL-2.0 e conservare l’avviso di
            licenza.
          </p>
        </div>
      </section>

      <pre className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800/90 bg-slate-100/80 dark:bg-[#0d131f] p-5 font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
        {MPL_LICENSE_TEXT}
      </pre>
    </div>
  );
}
