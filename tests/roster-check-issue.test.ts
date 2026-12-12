/**
 * scripts/roster-check-issue.sh: the weekly club roster check's one issue (.github/workflows/update-club-rosters-volleyball.yml),
 * opened while either report has rows or the copy was not refreshed, edited in place after that, closed with a comment when
 * a run finds both reports empty, and left alone when a report did not run. Run against a stand-in `gh`.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { REPO } from './helpers';

const SCRIPT = path.join(REPO, 'scripts', 'roster-check-issue.sh');
const TITLE = 'Club roster check: volleyball';

const scratch: string[] = [];
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

/** A stand-in gh: logs each call; `issue list` finds #7 when $OPEN is set and the search names the title; a body file is kept. */
const FAKE_GH = `#!/usr/bin/env bash
printf '%s\\n' "gh $*" >> "$CALLS"
if [ "$1 $2" = "issue list" ] && [ -n "\${OPEN:-}" ]; then
  for a in "$@"; do case "$a" in *"\\"$OPEN\\""*) echo 7; exit 0 ;; esac; done
fi
prev=''
for a in "$@"; do
  if [ "$prev" = --body-file ]; then cp "$a" "$BODY"; fi
  prev="$a"
done
exit 0
`;

function run(env: Record<string, string>, opts: { open?: boolean; moved?: string; compare?: string; reason?: string } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'roster-check-issue-'));
  scratch.push(dir);
  const bin = path.join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(path.join(bin, 'gh'), FAKE_GH);
  chmodSync(path.join(bin, 'gh'), 0o755);
  const files = { moved: path.join(dir, 'moved.txt'), compare: path.join(dir, 'compare.txt'), reason: path.join(dir, 'reason.txt') };
  if (opts.moved !== undefined) writeFileSync(files.moved, opts.moved);
  if (opts.compare !== undefined) writeFileSync(files.compare, opts.compare);
  if (opts.reason !== undefined) writeFileSync(files.reason, opts.reason);
  const calls = path.join(dir, 'calls');
  const body = path.join(dir, 'body');
  writeFileSync(calls, '');
  const res = spawnSync('bash', [SCRIPT, 'volleyball'], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      NODE_ENV: process.env.NODE_ENV,
      PATH: `${bin}:${process.env.PATH}`,
      HOME: process.env.HOME,
      CALLS: calls,
      BODY: body,
      OPEN: opts.open ? TITLE : '',
      RUN_URL: 'https://github.com/o/r/actions/runs/9',
      MOVED_REPORT: files.moved,
      COMPARE_REPORT: files.compare,
      HELD_REASON: files.reason,
      ...env,
    },
  });
  const ghCalls = readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean);
  return { ...res, writes: ghCalls.filter((c) => !c.startsWith('gh issue list')), body: existsSync(body) ? readFileSync(body, 'utf8') : '' };
}

describe('scripts/roster-check-issue.sh', () => {
  it('opens one issue when a tie’s cited roster dropped its player, with the report and the run', () => {
    const r = run({ MOVED_ROWS: '1', COMPARE_ROWS: '0', COMMITTED: 'true', CHANGE: '1190 teams, 7500 players' }, { moved: 'Dee Fox (p1), Gunn [gunn]: tied to rock\n', compare: 'nothing\n' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.writes).toEqual([expect.stringMatching(/^gh issue create --title Club roster check: volleyball --body-file /)]);
    expect(r.body).toContain('Dee Fox (p1), Gunn [gunn]');
    expect(r.body).toContain('https://github.com/o/r/actions/runs/9');
    expect(r.body).toContain('Ties whose cited league roster no longer lists the player (1)');
    expect(r.body).toContain('The copy was refreshed and committed:** 1190 teams, 7500 players');
    expect(r.body).toContain('It writes no tie');
  });

  it('opens it for a roster match waiting for a tie as well, and says the copy had not changed', () => {
    const r = run({ MOVED_ROWS: '0', COMPARE_ROWS: '2', CHANGE: 'unchanged (only the dates)' }, { moved: 'none\n', compare: 'jv homestead / A B\n' });
    expect(r.writes).toHaveLength(1);
    expect(r.body).toContain('Matches clubs.json does not cite yet (2; pnpm compare-club-rosters:volleyball)');
    expect(r.body).toContain('The copy was read and had not changed');
  });

  it('edits the open issue in place instead of opening a second one (an edit sends no mail)', () => {
    const r = run({ MOVED_ROWS: '3', COMPARE_ROWS: '0' }, { open: true, moved: 'three\n', compare: '\n' });
    expect(r.writes).toEqual([expect.stringMatching(/^gh issue edit 7 --body-file /)]);
  });

  it('files the copy not being refreshed, with the reason, even when both reports are empty', () => {
    const r = run({ HELD: 'true', MOVED_ROWS: '0', COMPARE_ROWS: '0' }, { moved: 'none\n', compare: 'none\n', reason: 'the fetch did not finish: tm2sign 503' });
    expect(r.writes).toEqual([expect.stringMatching(/^gh issue create /)]);
    expect(r.body).toContain('The copy was not refreshed.');
    expect(r.body).toContain('the fetch did not finish: tm2sign 503');
  });

  it('closes the open issue with a comment when both reports are empty and the copy was read', () => {
    const r = run({ MOVED_ROWS: '0', COMPARE_ROWS: '0', COMMITTED: 'true' }, { open: true, moved: 'none\n', compare: 'none\n' });
    expect(r.writes).toHaveLength(1);
    expect(r.writes[0]).toMatch(/^gh issue close 7 --comment Clear: https:\/\/github.com\/o\/r\/actions\/runs\/9 .* both reports are empty/);
  });

  it('opens nothing for a clear week with no issue open', () => {
    const r = run({ MOVED_ROWS: '0', COMPARE_ROWS: '0' }, { moved: 'none\n', compare: 'none\n' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.writes).toEqual([]);
  });

  it('ties resting on a carried-forward roster neither open the issue nor keep it open, but are in its body when it is open for another reason', () => {
    const quiet = { MOVED_ROWS: '0', COMPARE_ROWS: '0', CARRIED_ROWS: '3' };
    expect(run(quiet, { moved: 'carried section\n', compare: 'none\n' }).writes).toEqual([]);
    const closed = run(quiet, { open: true, moved: 'carried section\n', compare: 'none\n' });
    expect(closed.writes).toEqual([expect.stringMatching(/^gh issue close 7 /)]);
    const open = run({ ...quiet, COMPARE_ROWS: '1' }, { moved: 'Ties resting on a carried-forward roster (3)\n', compare: 'one\n' });
    expect(open.writes).toHaveLength(1);
    expect(open.body).toContain('ties resting on a carried-forward roster: 3');
    expect(open.body).toContain('Ties resting on a carried-forward roster (3)');
  });

  it('leaves an open issue as it is when a report did not run: an unknown is not a clear', () => {
    const r = run({ MOVED_ROWS: '0', COMPARE_ROWS: '' }, { open: true, moved: 'none\n' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.writes).toEqual([]);
    expect(r.stdout).toContain('issue #7 left as it is');
  });

  it('still files what the report that ran found when the other did not', () => {
    const r = run({ MOVED_ROWS: '1', COMPARE_ROWS: '' }, { moved: 'one\n' });
    expect(r.writes).toHaveLength(1);
    expect(r.body).toContain('(the report did not run');
  });

  it('cuts a report at 25,000 bytes so the issue fits GitHub’s limit', () => {
    const r = run({ MOVED_ROWS: '9', COMPARE_ROWS: '9' }, { moved: 'x'.repeat(40_000), compare: 'y'.repeat(40_000) });
    expect(r.body.length).toBeLessThan(65_000);
  });

  it('refuses to run without a sport', () => {
    const r = spawnSync('bash', [SCRIPT], { encoding: 'utf8' });
    expect(r.status).toBe(1);
  });
});
