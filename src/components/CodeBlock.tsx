import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  PyTokenKind,
  tokenizeCLine,
  tokenizePythonLine,
} from '../utils/catalogSearch';

interface CodeBlockProps {
  code: string;
  label?: string;
  caption?: string;
  compact?: boolean;
  language?: 'python' | 'c';
  showLineNumbers?: boolean;
  wrap?: boolean;
}

const TOKEN_CLASS: Record<PyTokenKind, string> = {
  plain: 'text-slate-200',
  comment: 'text-slate-400/90 italic',
  string: 'text-emerald-300',
  keyword: 'text-sky-400 font-medium',
  number: 'text-amber-300',
  constant: 'text-violet-300',
  call: 'text-cyan-200',
};

export function CodeBlock({
  code,
  label,
  caption,
  compact = false,
  language = 'python',
  showLineNumbers,
  wrap = false,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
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

  const lines = code.split('\n');
  const displayNumbers = showLineNumbers ?? (!compact && lines.length > 2);
  const tokenizer = language === 'c' ? tokenizeCLine : tokenizePythonLine;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-300/90 bg-[#0b111d] shadow-sm dark:border-slate-800/90 dark:bg-[#080d17] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
      {(label || caption) && (
        <div className="flex items-center justify-between gap-3 border-b border-slate-800/85 bg-[#101829] px-4 py-2.5 dark:bg-[#0d1423]">
          <div className="flex min-w-0 items-center gap-2 font-mono text-xs">
            <span
              className={`shrink-0 font-semibold ${
                language === 'c' ? 'text-amber-300' : 'text-sky-400'
              }`}
            >
              {language === 'c' ? 'C' : 'PY'}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            {label && (
              <span className="truncate font-medium text-slate-200">
                {label}
              </span>
            )}
            {caption && (
              <span className="hidden truncate text-slate-400 sm:inline">
                · {caption}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#131d31] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/50 hover:bg-[#192640] hover:text-white cursor-pointer"
            aria-label={copied ? 'Codice copiato' : 'Copia codice'}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copiato</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-400" />
                <span>Copia</span>
              </>
            )}
          </button>
        </div>
      )}
      <pre
        className={`overflow-x-auto font-mono leading-relaxed ${
          compact ? 'px-3.5 py-3 text-xs' : 'px-3.5 py-3.5 text-[13px]'
        }`}
      >
        <code>
          {lines.map((line, lineIdx) => {
            const tokens = tokenizer(line);
            return (
              <div key={lineIdx} className="flex min-h-[1.4em]">
                {displayNumbers && (
                  <span
                    className="mr-4 inline-block w-6 shrink-0 select-none text-right text-[11px] text-slate-600 tabular-nums"
                    aria-hidden="true"
                  >
                    {lineIdx + 1}
                  </span>
                )}
                <span
                  className={`flex-1 ${
                    wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
                  }`}
                >
                  {tokens.length === 0 ? (
                    '\u00A0'
                  ) : (
                    tokens.map((tok, tokIdx) => (
                      <span key={tokIdx} className={TOKEN_CLASS[tok.kind]}>
                        {tok.text}
                      </span>
                    ))
                  )}
                </span>
              </div>
            );
          })}
        </code>
      </pre>
    </div>
  );
}
