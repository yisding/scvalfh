/** scripts/refresh/fenced-block.sh: a Markdown code block that the text in it cannot close, for the NCVA league's reports. */
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { put, runScriptFile, scratchDir } from '../support/shell';

describe('scripts/refresh/fenced-block.sh', () => {
  const fenced = (text: string, max?: number) => {
    const dir = scratchDir();
    put(dir, 'in.txt', text);
    return runScriptFile('scripts/refresh/fenced-block.sh', [path.join(dir, 'in.txt'), ...(max === undefined ? [] : [String(max)])]).stdout;
  };

  it('sizes the fence from the text it keeps: a long run of backticks on a line the cut drops does not widen it', () => {
    const text = `${Array.from({ length: 50 }, (_, i) => `line ${i} abcdefghij`).join('\n')}\nx${'`'.repeat(30)}\n`;
    const out = fenced(text, 300);
    expect(out.split('\n')[0]).toBe('```');
    expect(out).toContain('(cut: ');
    expect(out).not.toContain('`'.repeat(4));
    // Uncut, the same text needs a fence of 31.
    expect(fenced(text).split('\n')[0]).toBe('`'.repeat(31));
  });

  it('keeps the whole block, both fences and the cut notice, within the max', () => {
    for (const max of [120, 300, 1000]) {
      const text = `${Array.from({ length: 200 }, (_, i) => `row ${i} ${'é'.repeat(10)}`).join('\n')}\n`;
      expect(Buffer.byteLength(fenced(text, max)), String(max)).toBeLessThanOrEqual(max);
    }
    // A text that fits with its fences is not cut.
    expect(fenced('short\n', 100)).toBe('```\nshort\n```\n');
  });
});
