import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseInlineMarkdown } from './inlineMarkdownParser';

describe('parseInlineMarkdown', () => {
  it('parses bold spans containing backtick code spans with wildcards like **Funzioni `F*`**', () => {
    const ast = parseInlineMarkdown('**Funzioni `F*`**: tutte le funzioni principali');
    assert.deepEqual(ast, [
      {
        type: 'bold',
        children: [
          { type: 'text', value: 'Funzioni ' },
          { type: 'code', value: 'F*' },
        ],
      },
      { type: 'text', value: ': tutte le funzioni principali' },
    ]);
  });

  it('parses bold spans wrapping multiple code tokens like **`0` (`PBE_OK`) = tutto ok**', () => {
    const ast = parseInlineMarkdown(
      'restituiscono **`0` (`PBE_OK`) = tutto ok** e **`1` = ok / `0` = errore**'
    );
    const boldNodes = ast.filter((n) => n.type === 'bold');
    assert.equal(boldNodes.length, 2);
    // Ensure zero stray `**` remain in text nodes
    const allText = JSON.stringify(ast);
    assert.ok(!allText.includes('**'), 'No raw ** markers should remain');
  });

  it('keeps asterisks inside backtick code spans completely literal', () => {
    const ast = parseInlineMarkdown('Usa `F*Batch` e `*, cap=PBE_LINE_CAP_ROUND` con *cura*.');
    assert.deepEqual(ast, [
      { type: 'text', value: 'Usa ' },
      { type: 'code', value: 'F*Batch' },
      { type: 'text', value: ' e ' },
      { type: 'code', value: '*, cap=PBE_LINE_CAP_ROUND' },
      { type: 'text', value: ' con ' },
      { type: 'italic', children: [{ type: 'text', value: 'cura' }] },
      { type: 'text', value: '.' },
    ]);
  });

  it('handles unmatched delimiters gracefully without dropping text', () => {
    const ast = parseInlineMarkdown('Valore 2 * 3 = 6 e **aperto senza chiusura');
    assert.equal(ast.length, 1);
    assert.deepEqual(ast[0], {
      type: 'text',
      value: 'Valore 2 * 3 = 6 e **aperto senza chiusura',
    });
  });
});
