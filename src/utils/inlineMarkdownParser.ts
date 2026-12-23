export type InlineNode =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'bold'; children: InlineNode[] }
  | { type: 'italic'; children: InlineNode[] };

/**
 * Finds the index of a closing delimiter (`**` or `*`) starting from `from`,
 * skipping over backtick code spans (`...`) so wildcards like `F*` inside code
 * never prematurely terminate bold or italic spans.
 */
function findClosingDelimiter(
  text: string,
  from: number,
  delimiter: '**' | '*'
): number {
  let i = from;
  while (i < text.length) {
    if (text[i] === '`') {
      const closeTick = text.indexOf('`', i + 1);
      if (closeTick !== -1) {
        i = closeTick + 1;
        continue;
      }
    }

    if (delimiter === '**') {
      if (text[i] === '*' && text[i + 1] === '*') {
        return i;
      }
    } else {
      // Single `*`: avoid matching `**` and avoid matching trailing space before `*`
      if (
        text[i] === '*' &&
        text[i + 1] !== '*' &&
        i > from &&
        !/\s/.test(text[i - 1])
      ) {
        return i;
      }
    }
    i++;
  }
  return -1;
}

/**
 * Parses inline markdown supporting `` `code` ``, `**bold**` (including nested code spans),
 * and `*italic*` (including nested code spans) into a safe React-renderable AST.
 */
export function parseInlineMarkdown(text: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let textBuf = '';
  let i = 0;

  const flushText = () => {
    if (textBuf.length > 0) {
      nodes.push({ type: 'text', value: textBuf });
      textBuf = '';
    }
  };

  while (i < text.length) {
    const ch = text[i];

    // 1. Inline code span (`...`)
    if (ch === '`') {
      const closeTick = text.indexOf('`', i + 1);
      if (closeTick > i + 1) {
        flushText();
        nodes.push({ type: 'code', value: text.slice(i + 1, closeTick) });
        i = closeTick + 1;
        continue;
      }
    }

    // 2. Bold (**...**) — may contain `code` spans and *italic*
    if (ch === '*' && text[i + 1] === '*') {
      const closeBold = findClosingDelimiter(text, i + 2, '**');
      if (closeBold > i + 2) {
        flushText();
        const inner = text.slice(i + 2, closeBold);
        nodes.push({ type: 'bold', children: parseInlineMarkdown(inner) });
        i = closeBold + 2;
        continue;
      }
    }

    // 3. Italic (*...*) — requires non-whitespace after opening `*`
    if (ch === '*' && text[i + 1] !== '*' && i + 1 < text.length && !/\s/.test(text[i + 1])) {
      const closeItalic = findClosingDelimiter(text, i + 1, '*');
      if (closeItalic > i + 1) {
        flushText();
        const inner = text.slice(i + 1, closeItalic);
        nodes.push({ type: 'italic', children: parseInlineMarkdown(inner) });
        i = closeItalic + 1;
        continue;
      }
    }

    textBuf += ch;
    i++;
  }

  flushText();
  return nodes;
}
