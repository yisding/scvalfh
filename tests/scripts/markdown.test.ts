/** scripts/lib/markdown.ts: a code block for text that a public site wrote. */
import { describe, expect, it } from 'vitest';

import { codeBlock } from '../../scripts/lib/markdown';

describe('codeBlock', () => {
  it('fences the text with more backticks than it holds', () => {
    expect(codeBlock('plain\n')).toBe('```\nplain\n```');
    expect(codeBlock('a ``` b')).toBe('````\na ``` b\n````');
  });

  it('leaves out control characters, but for tabs and line breaks', () => {
    expect(codeBlock('a\u001B[31m\u0007\tb\r\nc\u0085')).toBe('```\na[31m\tb\nc\n```');
  });

  it('keeps the whole lines that fit, counts the rest, and fences what it kept', () => {
    const text = ['é'.repeat(4), 'two', '`````', 'four'].join('\n');
    expect(codeBlock(text, 13)).toBe(`\`\`\`\n${'é'.repeat(4)}\ntwo\n(2 more lines: see the run's log)\n\`\`\``);
    expect(codeBlock(text, 100)).toContain('``````\n');
  });
});
