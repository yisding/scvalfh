/**
 * scripts/refresh/unlisted-qualifiers.ts: one issue for a qualifier being played that TourneyMachine does not list, which
 * the runs of its days edit, and the first that has read the site closes. Run with a stand-in `gh`.
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import type { Unlisted } from '../../scripts/refresh/fetch-nitq';
import { fakeCommands, put, runScriptFile, scratchDir } from '../support/shell';

const HAMPTON = 'Indoor qualifier not on TourneyMachine: hampton';
const YORK = 'Indoor qualifier not on TourneyMachine: york';

/** Runs it after a fetch that named `unlisted`, with these sites read so far and issues of these titles open. */
function tell(unlisted: Partial<Unlisted>, { read = [], open = [] }: { read?: string[]; open?: string[] } = {}) {
  const dir = scratchDir();
  put(dir, 'data/field-hockey/nitq.json', JSON.stringify({ sites: Object.fromEntries(read.map((slug) => [slug, {}])) }));
  const listed = JSON.stringify(open.map((title, i) => ({ number: 7 + i, title })));
  const bin = fakeCommands(path.join(dir, 'bin'), { gh: `case "$2" in list) echo '${listed}' ;; *) echo "$*" >> "$CALLS"; [ "$2" = close ] || cat >> "$CALLS" ;; esac` });
  const run = runScriptFile('scripts/refresh/unlisted-qualifiers.ts', [], { cwd: dir, bin, env: { UNLISTED: JSON.stringify({ sites: [], others: [], ...unlisted }), RUN_URL: 'https://github.example/runs/1' } });
  expect(run.status, run.stderr).toBe(0);
  return run.calls;
}

describe('a qualifier that TourneyMachine does not list', () => {
  it('opens an issue, with USA Field Hockey’s tournaments that are no site’s', () => {
    const calls = tell({ sites: ['hampton'], others: ['2027 Seacoast NITQ · Exeter, NH · 20270109'] });
    expect(calls[0]).toBe(`issue create --title ${HAMPTON} --assignee owner --body-file -`);
    expect(calls).toEqual(expect.arrayContaining([expect.stringContaining('Hampton, N.H. (Jan 9–10) has begun'), '2027 Seacoast NITQ · Exeter, NH · 20270109', expect.stringContaining('https://github.example/runs/1')]));
  });

  it('edits the open one at every later run: an edit sends no mail', () => {
    const calls = tell({ sites: ['hampton'] }, { open: [HAMPTON] });
    expect(calls.filter((call) => call.startsWith('issue '))).toEqual(['issue edit 7 --body-file -']);
    expect(calls.join('\n')).toContain('no other tournament of USA Field Hockey');
  });

  it('closes it once the site is read, and leaves it while only the search failed or the days are over', () => {
    expect(tell({}, { read: ['hampton'], open: [YORK, HAMPTON] })).toEqual(['issue close 8 --comment Read: https://github.example/runs/1.']);
  });
});
