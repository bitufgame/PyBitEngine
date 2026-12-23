import type { ReactNode } from 'react';
import { InlineNode, parseInlineMarkdown } from '../utils/inlineMarkdownParser';

interface InlineMarkdownProps {
  text: string;
}

function renderNodes(nodes: InlineNode[], keyPrefix: string): ReactNode[] {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (node.type === 'code') {
      return (
        <code
          key={key}
          className="rounded bg-slate-200/80 dark:bg-slate-800/90 px-1.5 py-0.5 font-mono text-[0.88em] text-sky-700 dark:text-sky-300"
        >
          {node.value}
        </code>
      );
    }
    if (node.type === 'bold') {
      return (
        <strong key={key} className="font-semibold text-slate-900 dark:text-white">
          {renderNodes(node.children, `${key}-b`)}
        </strong>
      );
    }
    if (node.type === 'italic') {
      return (
        <em key={key} className="italic">
          {renderNodes(node.children, `${key}-i`)}
        </em>
      );
    }
    return <span key={key}>{node.value}</span>;
  });
}

/**
 * Safely renders inline backtick code spans (`symbol`), **bold** (including nested `code`),
 * and *italic* emphasis as native React elements without any raw HTML injection.
 */
export function InlineMarkdown({ text }: InlineMarkdownProps) {
  const nodes = parseInlineMarkdown(text);
  return <>{renderNodes(nodes, 'md')}</>;
}
