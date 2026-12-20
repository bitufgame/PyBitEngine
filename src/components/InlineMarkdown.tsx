interface InlineMarkdownProps {
  text: string;
}

function renderCodeSpans(segment: string, keyPrefix: string) {
  const parts = segment.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="rounded bg-slate-200/80 dark:bg-slate-800/90 px-1.5 py-0.5 font-mono text-[0.88em] text-sky-700 dark:text-sky-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={`${keyPrefix}-t-${idx}`}>{part}</span>;
  });
}

/**
 * Safely renders inline **bold** emphasis and backtick code spans (`symbol`)
 * as native React elements without any raw HTML injection.
 */
export function InlineMarkdown({ text }: InlineMarkdownProps) {
  const boldSegments = text.split(/(\*\*(?:(?!\*\*).)+\*\*)/g);
  return (
    <>
      {boldSegments.map((seg, idx) => {
        if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
          return (
            <strong key={`b-${idx}`} className="font-semibold text-slate-900 dark:text-white">
              {renderCodeSpans(seg.slice(2, -2), `b-${idx}`)}
            </strong>
          );
        }
        return <span key={`s-${idx}`}>{renderCodeSpans(seg, `s-${idx}`)}</span>;
      })}
    </>
  );
}
