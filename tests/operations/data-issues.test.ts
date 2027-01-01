/**
 * scripts/refresh/data-issues.ts: the issues for what the results say that needs a person. One per official schedule
 * revised upstream, titled by the league and, in a split league only, the division; one per league frozen in this run AND
 * the previous one; and one for the teams that could not be read in both. Each is closed once it is over.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { dataStates } from '../../scripts/refresh/data-issues';
import { loadSnapshot } from '../../src/domain/snapshot/snapshot-load';
import type { Snapshot } from '../../src/model/snapshot';
import { VARIANTS_DIR } from '../support/helpers';
import { commitAll, fakeCommands, gitInit, put, runScriptFile, scratchDir } from '../support/shell';

const base = loadSnapshot(
  JSON.parse(readFileSync(path.join(VARIANTS_DIR, 'finals-regression', 'previous-snapshot.json'), 'utf8')),
);
const RUN = 'https://github.example/runs/1';

/** The fixture with the revision checks of these divisions stale, these leagues frozen and these teams' schedules unread. */
function snapshotWith({ stale = [], frozen = [], unread = [] }: { stale?: string[]; frozen?: string[]; unread?: string[] }): Snapshot {
  return {
    ...base,
    sources: base.sources.map((row) => {
      if (row.kind === 'official-revision-check' && stale.includes(row.scope?.division ?? '')) return { ...row, status: 'stale' as const, error: `${row.scope?.division} changed upstream.` };
      if (row.kind === 'team-schedule' && unread.includes(row.scope?.team ?? '')) return { ...row, status: 'stale' as const, error: 'HTTP 503', carriedFrom: '2026-10-01T05:00:00.000Z' };
      return row;
    }),
    leagueHealth: base.leagueHealth.map((h) =>
      frozen.includes(h.leagueId) ? { ...h, state: 'frozen' as const, reasons: ['MaxPreps did not answer.'] } : h,
    ),
  };
}

/** The issues there would be: what is as it should be has none. */
const issues = (now: Snapshot, before: Snapshot = base) => dataStates(now, before, RUN).filter(({ body }) => body !== null);
const titles = (now: Snapshot, before?: Snapshot) => issues(now, before).map(({ title }) => title);

describe('what the results say that needs a person', () => {
  it('is nothing for the fixture as it is', () => {
    expect(issues(base)).toEqual([]);
  });

  it('names the sport, the division of a split league, and only the league of a one-division league', () => {
    const revised = issues(snapshotWith({ stale: ['mt-hamilton', 'pcal'] }));
    expect(revised.map(({ title }) => title)).toEqual(['Official schedule revised: field-hockey BVAL Mt. Hamilton', 'Official schedule revised: field-hockey PCAL']);
    expect(revised[0].body).toContain('mt-hamilton changed upstream.\n\nChecked: https://drive.google.com/uc?export=download&id=150BDI14JosnaB71NoTwYyLp1AFfXSVXb\n');
    expect(revised[0].body).toContain(RUN);
  });

  it('has one issue for a league with two checks, as long as either finds a change', () => {
    const checks = base.sources.filter(({ kind, scope }) => kind === 'official-revision-check' && scope?.league === 'mcal');
    expect(checks.map(({ scope }) => scope?.division)).toEqual(['marin-county', undefined]);
    const mcal = (...statuses: ('ok' | 'stale' | 'error')[]) => {
      const sources = checks.map((row, i) => ({ ...row, status: statuses[i], error: `check ${i}` }));
      return dataStates({ ...base, sources }, base, RUN).filter(({ title }) => title === 'Official schedule revised: field-hockey MCAL');
    };
    expect(mcal('ok', 'stale')).toEqual([{ title: expect.any(String), body: expect.stringContaining('check 1') }]);
    expect(mcal('ok', 'ok')).toEqual([{ title: expect.any(String), body: null }]);
    // A check that failed cannot say that the change is gone.
    expect(mcal('ok', 'error')).toEqual([]);
  });

  it('is a league frozen in both runs, with when it was last read and why', () => {
    const [issue, ...others] = issues(snapshotWith({ frozen: ['mcal'] }), snapshotWith({ frozen: ['mcal'] }));
    expect(others).toEqual([]);
    expect(issue.title).toBe('League frozen: field-hockey MCAL');
    expect(issue.body).toContain('The site shows MCAL as of Thu Oct 1, 8:00 PM PT.\n\nMaxPreps did not answer.\n');
  });

  it('says so of a frozen league that was never read', () => {
    const snapshot = snapshotWith({ frozen: ['eal'] });
    expect(issues(snapshot, snapshot)[0].body).toContain('The site has shown nothing of EAL this season.');
  });

  it('is the teams that could not be read in both runs, in one issue', () => {
    const [issue, ...others] = issues(snapshotWith({ unread: ['leland', 'leigh'] }), snapshotWith({ unread: ['leigh', 'mitty'] }));
    expect(others).toEqual([]);
    expect(issue.title).toBe('Data refresh could not read: field-hockey results');
    expect(issue.body).toContain('leigh schedule: HTTP 503 (last read 2026-10-01 05:00 UTC)');
    expect(issue.body).not.toMatch(/leland|mitty/);
  });

  it('is nothing for a single bad run', () => {
    expect(titles(snapshotWith({ frozen: ['mcal'], unread: ['leigh'] }))).toEqual([]);
    expect(titles(snapshotWith({ frozen: ['mcal'], unread: ['leigh'] }), snapshotWith({ frozen: ['pcal'], unread: ['mitty'] }))).toEqual([]);
    expect(titles(base, snapshotWith({ frozen: ['mcal'], unread: ['leigh'] }))).toEqual([]);
  });
});

describe('the script', () => {
  const FROZEN = 'League frozen: field-hockey MCAL';
  const UNREAD = 'Data refresh could not read: field-hockey results';
  const later = (snapshot: Snapshot): Snapshot => ({ ...snapshot, fetchedAt: '2026-10-03T14:00:00.000Z' });

  /** Runs it over `now`, on top of a commit of `before`, with issues of these titles open. */
  function run(now: Snapshot, { before = base, open = [], env = {} }: { before?: Snapshot; open?: string[]; env?: Record<string, string> } = {}) {
    const root = scratchDir();
    const dir = path.join(root, 'repo');
    gitInit(dir);
    put(dir, 'data/field-hockey/snapshot.json', JSON.stringify(before));
    commitAll(dir, 'the refresh before');
    put(dir, 'data/field-hockey/snapshot.json', JSON.stringify(now));
    const listed = JSON.stringify(open.map((title, i) => ({ number: 7 + i, title })));
    const bin = fakeCommands(path.join(root, 'bin'), { gh: `case "$2" in list) echo '${listed}' ;; *) echo "$*" >> "$CALLS" ;; esac` });
    const r = runScriptFile('scripts/refresh/data-issues.ts', [], { cwd: dir, bin, env: { SCVAL_SPORT: 'field-hockey', RUN_URL: RUN, ...env } });
    expect(r.status, r.stderr).toBe(0);
    return r.calls;
  }

  it('opens an issue, edits the open one, and closes what is over', () => {
    const frozen = snapshotWith({ frozen: ['mcal'] });
    expect(run(later(frozen), { before: frozen })).toEqual([`issue create --title ${FROZEN} --assignee owner --body-file -`]);
    expect(run(later(frozen), { before: frozen, open: [FROZEN, UNREAD] })).toEqual(['issue edit 7 --body-file -', `issue close 8 --comment No longer so: ${RUN}.`]);
    expect(run(later(base), { before: frozen, open: [FROZEN] })).toEqual([`issue close 7 --comment No longer so: ${RUN}.`]);
  });

  it('says nothing after a run that read some leagues alone, or nothing at all', () => {
    const frozen = snapshotWith({ frozen: ['mcal'] });
    expect(run(later(frozen), { before: frozen, open: [UNREAD], env: { FLAGS: ' --leagues scval' } })).toEqual([]);
    expect(run(frozen, { before: frozen, open: [UNREAD] })).toEqual([]);
  });
});
