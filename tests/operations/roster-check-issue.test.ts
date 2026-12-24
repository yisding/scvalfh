/**
 * scripts/refresh/roster-check-issue.sh: the weekly club roster check's one issue (.github/workflows/update-club-rosters-volleyball.yml),
 * opened while either report has rows or the copy was not refreshed or not pushed, edited in place after that, closed with a
 * comment when a run finds both reports empty, reopened (never opened twice) by the next run with something, and left alone
 * when a report did not run. Its reports are fenced so no name in them can close the block (scripts/refresh/fenced-block.sh). Run
 * against a stand-in `gh`.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { REPO } from '../support/helpers';

const SCRIPT = path.join(REPO, 'scripts', 'refresh', 'roster-check-issue.sh');
const TITLE = 'Club roster check: volleyball';
/** The workflow's own identity as gh 2.89 reports it: a bot's login is `app/<login>`. */
const BOT = { login: 'app/github-actions', is_bot: true };

const scratch: string[] = [];
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

/**
 * A stand-in gh: logs each call; `issue list` answers $EXISTING ("7 OPEN", "7 CLOSED": what the script's --jq makes of the
 * most recent issue of the title) when the search names the title and asks for every state, or, with $ISSUES (a JSON
 * list of {number, title, state, author}), keeps of each issue only the fields the call's --json names (as gh does) and
 * runs the script's own --jq over that list; a body file is kept.
 */
const FAKE_GH = `#!/usr/bin/env bash
printf '%s\\n' "gh $*" >> "$CALLS"
if [ "$1 $2" = "issue list" ] && [ -n "\${ISSUES:-}" ]; then
  prev='' fields='' query=''
  for a in "$@"; do [ "$prev" = --json ] && fields="$a"; [ "$prev" = --jq ] && query="$a"; prev="$a"; done
  shaped="$(jq -c --arg f "$fields" '($f | split(",")) as $keep | map(with_entries(select(.key as $k | $keep | index($k))))' <<< "$ISSUES")"
  exec jq -r "$query" <<< "$shaped"
fi
if [ "$1 $2" = "issue list" ] && [ -n "\${EXISTING:-}" ]; then
  all=''
  for a in "$@"; do [ "$a" = all ] && all=1; done
  for a in "$@"; do case "$a" in *"\\"$TITLE\\""*) [ -n "$all" ] && echo "$EXISTING"; exit 0 ;; esac; done
fi
prev=''
for a in "$@"; do
  if [ "$prev" = --body-file ]; then cp "$a" "$BODY"; fi
  prev="$a"
done
exit 0
`;

function run(env: Record<string, string>, opts: { open?: boolean; closed?: boolean; moved?: string; compare?: string; reason?: string } = {}) {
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
      TITLE,
      EXISTING: opts.open ? '7 OPEN' : opts.closed ? '7 CLOSED' : '',
      RUN_URL: 'https://github.com/o/r/actions/runs/9',
      MOVED_REPORT: files.moved,
      COMPARE_REPORT: files.compare,
      HELD_REASON: files.reason,
      ...env,
    },
  });
  const ghCalls = readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean);
  return { ...res, callsFile: calls, writes: ghCalls.filter((c) => !c.startsWith('gh issue list')), body: existsSync(body) ? readFileSync(body, 'utf8') : '' };
}

describe('scripts/refresh/roster-check-issue.sh', () => {
  it('opens one issue when a tie’s cited roster dropped its player, with the report and the run', () => {
    const r = run({ MOVED_ROWS: '1', COMPARE_ROWS: '0', PUSH: 'pushed', CHANGE: '1190 teams, 7500 players' }, { moved: 'Dee Fox (p1), Gunn [gunn]: tied to rock\n', compare: 'nothing\n' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.writes).toEqual([expect.stringMatching(/^gh issue create --title Club roster check: volleyball --body-file /)]);
    expect(r.body).toContain('Dee Fox (p1), Gunn [gunn]');
    expect(r.body).toContain('https://github.com/o/r/actions/runs/9');
    expect(r.body).toContain('Current ties whose cited league roster no longer backs them (1); past ties stored in the copy: did not run;');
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
    const r = run({ MOVED_ROWS: '0', COMPARE_ROWS: '0', PUSH: 'pushed' }, { open: true, moved: 'none\n', compare: 'none\n' });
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
    // Past ties' findings, stored in the copy, are no reason either.
    expect(run({ MOVED_ROWS: '0', COMPARE_ROWS: '0', PAST_ROWS: '4' }, { moved: 'past\n', compare: 'none\n' }).writes).toEqual([]);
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

  it('cuts a report at 25,000 bytes on a line boundary, saying how many lines were cut, so the issue fits GitHub’s limit', () => {
    // Lines of three-byte characters: a byte cut would split one.
    const line = 'é'.repeat(50) + '中'.repeat(30);
    const moved = Array.from({ length: 400 }, () => line).join('\n') + '\n';
    const r = run({ MOVED_ROWS: '9', COMPARE_ROWS: '9' }, { moved, compare: 'y'.repeat(40_000) });
    expect(r.body.length).toBeLessThan(65_000);
    expect(r.body).not.toContain('\uFFFD');
    const kept = r.body.split('\n').filter((l) => l === line).length;
    expect(kept).toBeGreaterThan(100);
    expect(r.body).toContain(`(cut: ${400 - kept} more lines; see the run)`);
    // One line longer than the cap is cut whole.
    expect(r.body).toContain('(cut: 1 more lines; see the run)');
  });

  it('reopens the closed issue and edits it, rather than opening a second one', () => {
    const r = run({ MOVED_ROWS: '1', COMPARE_ROWS: '0' }, { closed: true, moved: 'one\n', compare: 'none\n' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    // The body first: a failure between the two never leaves a reopened issue showing last time's body.
    expect(r.writes).toEqual([expect.stringMatching(/^gh issue edit 7 --body-file /), 'gh issue reopen 7']);
    expect(r.stdout).toContain('issue #7 reopened');
    // It is found by its exact title in any state.
    const list = readFileSync(r.callsFile, 'utf8').split('\n').find((c) => c.startsWith('gh issue list'))!;
    expect(list).toContain('--state all');
    expect(list).toContain('select(.title == "Club roster check: volleyball" and ');
  });

  it('with two open issues of the title (one opened by hand), edits the newest and says so in the log', () => {
    const ISSUES = JSON.stringify(
      [
        { number: 3, title: TITLE, state: 'CLOSED' },
        { number: 12, title: TITLE, state: 'OPEN' },
        { number: 9, title: TITLE, state: 'OPEN' },
        { number: 15, title: `${TITLE} (old)`, state: 'OPEN' },
        // A newer closed one is not reopened while one is open.
        { number: 20, title: TITLE, state: 'CLOSED' },
      ].map((i) => ({ ...i, author: BOT })),
    );
    const r = run({ MOVED_ROWS: '1', COMPARE_ROWS: '0', ISSUES }, { moved: 'one\n', compare: 'none\n' });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.writes).toEqual([expect.stringMatching(/^gh issue edit 12 --body-file /)]);
    expect(r.stdout).toContain('2 open issues carry the title; #12, the newest, is the one this run writes');
    expect(r.stdout).toContain('issue #12 updated');
  });

  it('finds the most recent issue of the title through its own jq, closed or open, and nothing for none', () => {
    const closed = run({ MOVED_ROWS: '1', COMPARE_ROWS: '0', ISSUES: JSON.stringify([{ number: 4, title: TITLE, state: 'CLOSED', author: BOT }]) }, { moved: 'one\n', compare: 'none\n' });
    expect(closed.writes).toEqual([expect.stringMatching(/^gh issue edit 4 --body-file /), 'gh issue reopen 4']);
    expect(closed.stdout).not.toContain('open issues carry the title');
    const none = run({ MOVED_ROWS: '1', COMPARE_ROWS: '0', ISSUES: '[]' }, { moved: 'one\n', compare: 'none\n' });
    expect(none.writes).toEqual([expect.stringMatching(/^gh issue create /)]);
  });

  it('writes only an issue the workflow\'s own identity opened: a person\'s issue of the title is never edited or closed', () => {
    const person = { number: 30, title: TITLE, state: 'OPEN', author: { login: 'a-person', is_bot: false } };
    const opened = run({ MOVED_ROWS: '1', COMPARE_ROWS: '0', ISSUES: JSON.stringify([person]) }, { moved: 'one\n', compare: 'none\n' });
    expect(opened.writes).toEqual([expect.stringMatching(/^gh issue create /)]);
    // A clear week does not close it.
    expect(run({ MOVED_ROWS: '0', COMPARE_ROWS: '0', ISSUES: JSON.stringify([person]) }, { moved: '', compare: '' }).writes).toEqual([]);
    // Beside the bot's own, whichever spelling gh gives the bot, the bot's is the one.
    for (const login of ['app/github-actions', 'github-actions', 'github-actions[bot]']) {
      const r = run({ MOVED_ROWS: '1', COMPARE_ROWS: '0', ISSUES: JSON.stringify([{ number: 4, title: TITLE, state: 'OPEN', author: { login, is_bot: true } }, person]) }, { moved: 'one\n', compare: 'none\n' });
      expect(r.writes, login).toEqual([expect.stringMatching(/^gh issue edit 4 --body-file /)]);
      expect(r.stdout).not.toContain('open issues carry the title');
    }
  });

  it('tells a report that ran and printed nothing from one that did not run, by its row count', () => {
    const r = run({ MOVED_ROWS: '0', COMPARE_ROWS: '2' }, { moved: '', compare: 'two\n' });
    expect(r.body).toContain('(the report ran and printed nothing)');
    expect(r.body).not.toContain('(the report did not run');
  });

  it('leaves a closed issue closed on a clear week', () => {
    const r = run({ MOVED_ROWS: '0', COMPARE_ROWS: '0' }, { closed: true, moved: 'none\n', compare: 'none\n' });
    expect(r.writes).toEqual([]);
  });

  it('says a report did not run, never "(0)", in its heading', () => {
    const r = run({ HELD: 'true', MOVED_ROWS: '', COMPARE_ROWS: '' }, { reason: 'the fetch did not finish' });
    expect(r.body).toContain('Current ties whose cited league roster no longer backs them (did not run)');
    expect(r.body).toContain('Matches clubs.json does not cite yet (did not run;');
    expect(r.body).not.toMatch(/\(0[;)]/);
  });

  it('says a refresh committed in the run but not pushed (three failed pushes), shows the unpushed copy’s reports, and never closes', () => {
    const r = run({ PUSH: 'failed', MOVED_ROWS: '0', COMPARE_ROWS: '0', CHANGE: '1188 teams' }, { open: true, moved: 'none\n', compare: 'none\n' });
    expect(r.writes).toEqual([expect.stringMatching(/^gh issue edit 7 /)]);
    expect(r.body).toContain('The refreshed copy was committed in this run but could not be pushed');
    expect(r.body).toContain('reports\nbelow are of that unpushed copy (1188 teams)');
    expect(r.body).not.toContain('had not changed');
  });

  it('says a failed commit like a failed push and never closes, though both reports are empty; nothing to commit stays the clear path', () => {
    const r = run({ COMMIT: 'failure', MOVED_ROWS: '0', COMPARE_ROWS: '0', CHANGE: '1188 teams' }, { open: true, moved: 'none\n', compare: 'none\n' });
    expect(r.writes).toEqual([expect.stringMatching(/^gh issue edit 7 /)]);
    expect(r.body).toContain('The refreshed copy passed the suite but could not be committed');
    expect(r.body).toContain('the reports below are of that uncommitted copy (1188 teams)');
    const skipped = run({ COMMIT: 'skipped', MOVED_ROWS: '0', COMPARE_ROWS: '0' }, { open: true, moved: 'none\n', compare: 'none\n' });
    expect(skipped.writes).toEqual([expect.stringMatching(/^gh issue close 7 /)]);
  });

  it('says when upstream already held the refresh, and when the committed copy could not be put back (the reports are of the refetched copy)', () => {
    const already = run({ PUSH: 'pushed', ALREADY: 'true', MOVED_ROWS: '1', COMPARE_ROWS: '0', CHANGE: '1188 teams' }, { moved: 'one\n', compare: 'none\n' });
    expect(already.body).toContain('The branch already held this refresh');
    const unrestored = run({ HELD: 'true', RESTORED: 'false', MOVED_ROWS: '0', COMPARE_ROWS: '0' }, { moved: 'none\n', compare: 'none\n', reason: 'could not be put back\n' });
    expect(unrestored.body).toContain('the reports below read the REFETCHED copy');
    expect(unrestored.body).not.toContain('read the committed copy');
  });

  it('counts the reports run again on the pushed tree after a rebase, when there are such counts', () => {
    const r = run({ MOVED_ROWS: '0', COMPARE_ROWS: '0', MOVED_ROWS_REBASED: '2', COMPARE_ROWS_REBASED: '0', PUSH: 'pushed' }, { moved: 'two\n', compare: 'none\n' });
    expect(r.writes).toEqual([expect.stringMatching(/^gh issue create /)]);
    expect(r.body).toContain('Current ties whose cited league roster no longer backs them (2)');
  });

  it('leaves no temporary body behind', () => {
    const tmp = mkdtempSync(path.join(tmpdir(), 'roster-check-issue-tmp-'));
    scratch.push(tmp);
    const r = run({ MOVED_ROWS: '1', COMPARE_ROWS: '0', TMPDIR: tmp }, { moved: 'one\n', compare: 'none\n' });
    expect(r.status).toBe(0);
    expect(r.body).toContain('one');
    expect(readdirSync(tmp)).toEqual([]);
  });

  it('says a copy held after the rebase (the suite failed on the rebased tree), with the reason', () => {
    const r = run({ PUSH: 'held', MOVED_ROWS: '0', COMPARE_ROWS: '0' }, { moved: 'none\n', compare: 'none\n', reason: 'after rebasing onto abc, the whole suite failed: FAIL tests/x.test.ts' });
    expect(r.writes).toEqual([expect.stringMatching(/^gh issue create /)]);
    expect(r.body).toContain('committed in this run but not pushed');
    expect(r.body).toContain('FAIL tests/x.test.ts');
  });

  it('fences a report so a name holding three or four backticks cannot close the block, and strips control characters', () => {
    const moved = 'Team ``` Three\nTeam ```` Four\x1b[31m red\x07\r\n';
    const r = run({ MOVED_ROWS: '1', COMPARE_ROWS: '0' }, { moved, compare: 'Name ``` x\n' });
    expect(r.body).toContain('`````\nTeam ``` Three\nTeam ```` Four[31m red\n`````');
    expect(r.body).toContain('````\nName ``` x\n````');
    expect(r.body).not.toMatch(/[\x00-\x08\x0b-\x1f\x7f]/);
  });

  it('refuses to run without a sport', () => {
    const r = spawnSync('bash', [SCRIPT], { encoding: 'utf8' });
    expect(r.status).toBe(1);
  });
});

describe('scripts/refresh/fenced-block.sh', () => {
  const fenced = (text: string, max?: number) => {
    const dir = mkdtempSync(path.join(tmpdir(), 'fenced-block-'));
    scratch.push(dir);
    const file = path.join(dir, 'in.txt');
    writeFileSync(file, text);
    const r = spawnSync('bash', [path.join(REPO, 'scripts', 'refresh', 'fenced-block.sh'), file, ...(max === undefined ? [] : [String(max)])], { encoding: 'utf8' });
    return r.stdout;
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
