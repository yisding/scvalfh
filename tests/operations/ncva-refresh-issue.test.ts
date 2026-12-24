/**
 * scripts/refresh/ncva-refresh-issue.sh: the NCVA league refresh's one issue (.github/workflows/update-data-ncva.yml), opened when
 * a run has something for a person (a failed or refused fetch, a held file, a flag that was on turned off, a flag on with
 * no age group kept, a commit or push that failed, was held or conflicted), never for a round that was never public;
 * edited in place while the same kind stands, commented on (which notifies) when the kind changes, closed with a comment
 * by the first run with nothing, reopened (never opened twice) by a later run of another kind, left closed when a person
 * closed it and the same kind stands, marked clear (an edit) by a clear run once closed, and left alone when the refresh
 * reached no verdict. Only an issue the workflow's own identity opened is written, and the last kind marker is read. The
 * reason, which holds the source's names, is fenced so no name in it can close the block, `<!--` broken first. Run against
 * a stand-in `gh` that keeps the fields --json names and applies the script's own --jq to a list of issues.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { REPO } from '../support/helpers';

const SCRIPT = path.join(REPO, 'scripts', 'refresh', 'ncva-refresh-issue.sh');
const TITLE = 'NCVA league refresh';

const scratch: string[] = [];
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

/**
 * A stand-in gh: logs each call; `issue list` keeps of each issue in $ISSUES only the fields its --json names (as gh
 * does: a field not asked for is not there, so a filter on one the call does not ask for matches nothing), then runs the
 * script's own --jq over them; a body file is kept. It ignores --search and --state: the --jq does the selecting.
 */
const FAKE_GH = `#!/usr/bin/env bash
printf '%s\\n' "gh $*" >> "$CALLS"
# GH_FAIL: the one call (\`issue reopen\`, \`issue comment\`) that fails, as a network error would.
[ -n "\${GH_FAIL:-}" ] && [ "$1 $2" = "$GH_FAIL" ] && exit 1
if [ "$1 $2" = "issue list" ]; then
  prev='' fields='' query=''
  for a in "$@"; do [ "$prev" = --json ] && fields="$a"; [ "$prev" = --jq ] && query="$a"; prev="$a"; done
  shaped="$(jq -c --arg f "$fields" '($f | split(",")) as $keep | map(with_entries(select(.key as $k | $keep | index($k))))' <<< "$ISSUES")"
  exec jq -r "$query" <<< "$shaped"
fi
prev=''
for a in "$@"; do
  if [ "$prev" = --body-file ]; then if [ "$2" = comment ]; then cp "$a" "$BODY.comment"; else cp "$a" "$BODY"; fi; fi
  prev="$a"
done
exit 0
`;

type Issue = { number: number; title: string; state: 'OPEN' | 'CLOSED'; body?: string; author?: { login: string; is_bot?: boolean } };
/** The workflow's own identity as gh reports it (gh 2.89 prints a bot's login as `app/<login>`, with is_bot). */
const BOT = { login: 'app/github-actions', is_bot: true };

function run(env: Record<string, string>, opts: { issues?: Issue[]; reason?: string } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'ncva-issue-'));
  scratch.push(dir);
  const bin = path.join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(path.join(bin, 'gh'), FAKE_GH);
  chmodSync(path.join(bin, 'gh'), 0o755);
  const reason = path.join(dir, 'reason.txt');
  if (opts.reason !== undefined) writeFileSync(reason, opts.reason);
  const calls = path.join(dir, 'calls');
  const body = path.join(dir, 'body');
  writeFileSync(calls, '');
  const res = spawnSync('bash', [SCRIPT], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      // Only what the script reads: no GH_TOKEN or the runner's own variables leak in (NODE_ENV is required by the type).
      NODE_ENV: 'test',
      PATH: `${bin}:${process.env.PATH}`,
      HOME: process.env.HOME,
      CALLS: calls,
      BODY: body,
      ISSUES: JSON.stringify((opts.issues ?? []).map((i) => ({ author: BOT, ...i }))),
      RUN_URL: 'https://github.com/o/r/actions/runs/9',
      REASON: reason,
      ...env,
    },
  });
  const all = readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean);
  return {
    status: res.status,
    stdout: res.stdout,
    stderr: res.stderr,
    /** The calls after the lookup. */
    calls: all.filter((c) => !c.startsWith('gh issue list')),
    lookups: all.filter((c) => c.startsWith('gh issue list')),
    body: existsSync(body) ? readFileSync(body, 'utf8') : '',
    comment: existsSync(`${body}.comment`) ? readFileSync(`${body}.comment`, 'utf8') : '',
  };
}

const marker = (kind: string) => `body\n\n<!-- ncva-kind: ${kind} -->\n`;
const open7: Issue[] = [{ number: 7, title: TITLE, state: 'OPEN' }];
const closed7: Issue[] = [{ number: 7, title: TITLE, state: 'CLOSED' }];
const openAs = (kind: string): Issue[] => [{ number: 7, title: TITLE, state: 'OPEN', body: marker(kind) }];
const closedAs = (kind: string): Issue[] => [{ number: 7, title: TITLE, state: 'CLOSED', body: marker(kind) }];
const EDIT = /^gh issue edit 7 --body-file /;
const COMMENT = /^gh issue comment 7 --body-file /;

describe('scripts/refresh/ncva-refresh-issue.sh', () => {
  it('opens no issue before launch (the flag never on) or on a quiet run, and closes the open one when the run is clear', () => {
    for (const STATE of ['private', 'unchanged']) {
      const quiet = run({ STATE });
      expect(quiet.status, quiet.stderr).toBe(0);
      expect(quiet.calls).toEqual([]);
      expect(quiet.lookups).toEqual([expect.stringContaining(`--search in:title "${TITLE}"`)]);
      const closing = run({ STATE }, { issues: openAs('failed') });
      expect(closing.calls).toEqual([
        expect.stringMatching(EDIT),
        expect.stringMatching(new RegExp(`^gh issue close 7 --comment Clear: https://github.com/o/r/actions/runs/9 \\(.*\\) ended ${STATE}\\.$`)),
      ]);
      // The marker says the run closed it, so a later failure of the same kind reopens it.
      expect(closing.body).toContain('<!-- ncva-kind: clear -->');
    }
    // A refresh written and pushed (or already upstream) is clear too.
    for (const PUSH of ['pushed', 'already']) {
      expect(run({ STATE: 'written', PUSH, COMMIT: 'success', CHANGE: 'power-league 2026-27: 12 of 400 matches scored' }, { issues: open7 }).calls[1]).toMatch(
        /^gh issue close 7 --comment Clear: .* ended written \(power-league 2026-27: 12 of 400 matches scored\)/,
      );
    }
    // A closed issue stays closed on a clear run; one already marked clear is left as it is.
    expect(run({ STATE: 'unchanged' }, { issues: closedAs('clear') }).calls).toEqual([]);
  });

  it('a clear run marks the newest closed issue clear (an edit: no comment, no reopen), so the same kind weeks later reopens it and notifies (second review, 3)', () => {
    // A person closed it while it said held; held repeats run after run with no clear between: it stays closed.
    expect(run({ STATE: 'held', GATE: 'failed' }, { issues: closedAs('held') }).calls).toEqual([]);
    // A clear run: the closed issue's marker becomes clear, and nothing else happens.
    const clear = run({ STATE: 'unchanged' }, { issues: closedAs('held') });
    expect(clear.calls).toEqual([expect.stringMatching(EDIT)]);
    expect(clear.body.trim().endsWith('<!-- ncva-kind: clear -->')).toBe(true);
    expect(clear.stdout).toContain('closed issue #7 marked clear');
    // Weeks later, held again: reopened with a comment.
    expect(run({ STATE: 'held', GATE: 'failed' }, { issues: [{ ...closedAs('held')[0], body: clear.body }] }).calls).toEqual(['gh issue reopen 7', expect.stringMatching(COMMENT), expect.stringMatching(EDIT)]);
    // An issue from before the marker is marked too.
    expect(run({ STATE: 'unchanged' }, { issues: closed7 }).calls).toEqual([expect.stringMatching(EDIT)]);
  });

  it('writes only an issue the workflow\'s own identity opened: a person\'s issue of the title is never touched (second review, 2)', () => {
    const person: Issue = { number: 9, title: TITLE, state: 'OPEN', body: marker('failed'), author: { login: 'a-person', is_bot: false } };
    // Its kind is never read and its body never replaced: a run with something opens the workflow's own issue.
    const r = run({ STATE: 'failed' }, { issues: [person] });
    expect(r.calls).toEqual([expect.stringMatching(new RegExp(`^gh issue create --title ${TITLE} --body-file `))]);
    expect(run({ STATE: 'unchanged' }, { issues: [person] }).calls).toEqual([]);
    // With the workflow's own beside it, that one is used, whichever spelling gh gives the bot.
    for (const login of ['app/github-actions', 'github-actions', 'github-actions[bot]']) {
      const mine: Issue = { number: 4, title: TITLE, state: 'OPEN', body: marker('failed'), author: { login, is_bot: true } };
      expect(run({ STATE: 'failed' }, { issues: [mine, person] }).calls, login).toEqual([expect.stringMatching(/^gh issue edit 4 --body-file /)]);
    }
    // A login that only looks like it is a person's.
    for (const login of ['github-actions-fan', 'app/github-actions2', 'x/github-actions']) {
      const other: Issue = { number: 4, title: TITLE, state: 'OPEN', body: marker('failed'), author: { login } };
      expect(run({ STATE: 'failed' }, { issues: [other] }).calls[0], login).toMatch(/^gh issue create /);
    }
    // The lookup asks gh for the author (the stand-in drops a field the call does not ask for).
    expect(r.lookups[0]).toMatch(/--json \S*author/);
  });

  it('reads the LAST kind marker of the body, and breaks `<!--` in the reason, so no name can forge the kind (second review, 2)', () => {
    // A body whose fenced reason holds a forged marker before the real one: the real one, held, is read.
    const forged = `body\n\n\`\`\`\nTeam <!-- ncva-kind: clear -->\n\`\`\`\n\n<!-- ncva-kind: held -->\n`;
    expect(run({ STATE: 'held', GATE: 'failed' }, { issues: [{ number: 7, title: TITLE, state: 'CLOSED', body: forged }] }).calls).toEqual([]);
    expect(run({ STATE: 'held', GATE: 'failed' }, { issues: [{ number: 7, title: TITLE, state: 'OPEN', body: forged }] }).calls).toEqual([expect.stringMatching(EDIT)]);
    // A reason naming a club `<!-- ncva-kind: clear -->`: the body holds no such marker but its own last line.
    const r = run({ STATE: 'failed' }, { reason: 'FAILED: club X <!-- ncva-kind: clear --> Y\n' });
    expect([...r.body.matchAll(/<!-- ncva-kind: ([a-z-]+) -->/g)].map((m) => m[1])).toEqual(['failed']);
    expect(r.body).toContain('club X <!- - ncva-kind: clear --> Y');
  });

  it('a round that was never public opens nothing: it is in the run\'s summary only (review S1)', () => {
    expect(run({ STATE: 'unchanged', HIDDEN: 'round 12345' }).calls).toEqual([]);
    expect(run({ STATE: 'written', PUSH: 'pushed', COMMIT: 'success', HIDDEN: 'event 2585' }).calls).toEqual([]);
    // And it does not keep an open issue open.
    expect(run({ STATE: 'unchanged', HIDDEN: 'round 12345' }, { issues: openAs('failed') }).calls[1]).toMatch(/^gh issue close 7 /);
  });

  it.each([
    ['failed', {}, 'failed', 'The fetch failed.'],
    ['refused', {}, 'refused', 'The fetch refused the read.'],
    ['held', { GATE: 'failed' }, 'held', 'The refreshed file was held back'],
    ['no-age-groups', {}, 'no-age-groups', 'lists no age group the site keeps yet'],
    ['flag-off', { GATE: 'passed', HIDDEN: 'event 2585', PUSH: 'pushed', COMMIT: 'success' }, 'flag-off', 'A public flag that was on is now off.'],
    ['withdrawn', { GATE: 'failed', WGATE: 'passed', HIDDEN: 'event 2585', PUSH: 'pushed', COMMIT: 'success' }, 'withdrawn', 'its withdrawal was committed alone'],
    ['withdrawn', { GATE: 'failed', WGATE: 'failed', HIDDEN: 'event 2585', PUSH: 'pushed', COMMIT: 'success' }, 'withdrawn-ungated', 'the branch\'s suite or build may now be red'],
    // The first gate passed and the push's gate after the rebase failed: the push says so (second review, 5).
    ['flag-off', { GATE: 'passed', REGATE: 'failed', HIDDEN: 'event 2585', PUSH: 'withdrawn', COMMIT: 'success' }, 'withdrawn-ungated', 'after the rebase: `failed`'],
    ['withdrawn', { GATE: 'failed', WGATE: 'passed', REGATE: 'failed', PUSH: 'pushed', COMMIT: 'success' }, 'withdrawn-ungated', 'after the rebase: `failed`'],
    ['withdrawn', { GATE: 'failed', WGATE: 'passed', REGATE: 'timed out', PUSH: 'pushed', COMMIT: 'success' }, 'withdrawn-ungated', 'after the rebase: `timed out`'],
    // The withdrawal alone's own gate failed, then a re-gate after the rebase passed on the tree pushed: that pass
    // stands (the pull request's review). With no re-gate after it, the failed gate stands.
    ['withdrawn', { GATE: 'failed', WGATE: 'failed', REGATE: 'passed', PUSH: 'pushed', COMMIT: 'success' }, 'withdrawn', 'its withdrawal was committed alone'],
    ['withdrawn', { GATE: 'failed', WGATE: 'timed out', REGATE: 'not run', PUSH: 'pushed', COMMIT: 'success' }, 'withdrawn-ungated', 'the branch\'s suite or build may now be red'],
    ['withdrawn', { GATE: 'failed', WGATE: 'failed', REGATE: 'passed', PUSH: 'withdrawn', COMMIT: 'success' }, 'withdrawn-ungated', 'the branch\'s suite or build may now be red'],
    ['written', { PUSH: 'held', COMMIT: 'success' }, 'push-held', 'The commit was not pushed'],
    ['written', { PUSH: 'conflict', COMMIT: 'success' }, 'push-conflict', 'a commit to the same event file reached the branch'],
    ['written', { PUSH: 'failed', COMMIT: 'success' }, 'push-failed', 'The commit could not be pushed'],
    ['written', { COMMIT: 'failure' }, 'commit-failed', 'The commit failed'],
  ] as const)('opens the issue when the run ends %s with %o, marked %s', (STATE, env, kind, words) => {
    const r = run({ STATE, ...env }, { reason: 'why\n' });
    expect(r.status, r.stderr).toBe(0);
    expect(r.calls).toEqual([expect.stringMatching(new RegExp(`^gh issue create --title ${TITLE} --body-file `))]);
    expect(r.body).toContain(words);
    expect(r.body).toContain('**Latest run:** https://github.com/o/r/actions/runs/9');
    expect(r.body.trim().endsWith(`<!-- ncva-kind: ${kind} -->`)).toBe(true);
  });

  it('edits an open issue of the same kind without a comment; another kind (worse, or new) gets a comment, which notifies (review S1)', () => {
    const same = run({ STATE: 'no-age-groups' }, { issues: openAs('no-age-groups') });
    expect(same.calls).toEqual([expect.stringMatching(EDIT)]);
    for (const [from, env] of [
      ['no-age-groups', { STATE: 'held', GATE: 'failed' }],
      ['flag-off', { STATE: 'failed' }],
      ['failed', { STATE: 'written', PUSH: 'failed', COMMIT: 'success' }],
      ['none', { STATE: 'refused' }],
    ] as const) {
      const r = run(env, { issues: openAs(from) });
      expect(r.calls, `${from} to ${env.STATE}`).toEqual([expect.stringMatching(COMMENT), expect.stringMatching(EDIT)]);
      expect(r.comment).toMatch(/^Now: \*\*/);
      expect(r.comment).toContain('https://github.com/o/r/actions/runs/9');
    }
    // An issue with no marker (written before the marker) is another kind.
    expect(run({ STATE: 'failed' }, { issues: open7 }).calls).toEqual([expect.stringMatching(COMMENT), expect.stringMatching(EDIT)]);
  });

  it('reopens a closed issue with a comment for a new kind, never opening a second; one a person closed stays closed on the same kind', () => {
    expect(run({ STATE: 'failed' }, { issues: closedAs('clear') }).calls).toEqual(['gh issue reopen 7', expect.stringMatching(COMMENT), expect.stringMatching(EDIT)]);
    expect(run({ STATE: 'held', GATE: 'failed' }, { issues: closedAs('no-age-groups') }).calls).toEqual(['gh issue reopen 7', expect.stringMatching(COMMENT), expect.stringMatching(EDIT)]);
    // A person closed it while it said no-age-groups: the same state twelve hours later is no news.
    const left = run({ STATE: 'no-age-groups' }, { issues: closedAs('no-age-groups') });
    expect(left.calls).toEqual([]);
    expect(left.stdout).toContain('stays closed');
    // Two of the title: the newest open one is used; an issue of another title is never touched.
    const many: Issue[] = [
      { number: 3, title: TITLE, state: 'CLOSED', body: marker('held') },
      { number: 5, title: TITLE, state: 'OPEN', body: marker('held') },
      { number: 6, title: `${TITLE} (old)`, state: 'OPEN', body: marker('failed') },
    ];
    expect(run({ STATE: 'held', GATE: 'failed' }, { issues: many }).calls).toEqual([expect.stringMatching(/^gh issue edit 5 --body-file /)]);
    expect(run({ STATE: 'unchanged' }, { issues: many }).calls).toEqual([expect.stringMatching(/^gh issue edit 5 /), expect.stringMatching(/^gh issue close 5 /)]);
  });

  it('writes the new kind\'s marker last: a reopen or a comment that fails leaves the old marker, so the next run tries again (the pull request\'s review)', () => {
    // The reopen fails: no comment, and the body (with the new marker) is not written.
    const reopen = run({ STATE: 'failed', GH_FAIL: 'issue reopen' }, { issues: closedAs('held') });
    expect(reopen.status).not.toBe(0);
    expect(reopen.calls).toEqual(['gh issue reopen 7']);
    expect(reopen.body).toBe('');
    // So the next run still sees a closed issue marked held, not a person's close of failed: it reopens and notifies.
    expect(run({ STATE: 'failed' }, { issues: closedAs('held') }).calls).toEqual(['gh issue reopen 7', expect.stringMatching(COMMENT), expect.stringMatching(EDIT)]);
    // The comment fails, on a closed issue or an open one: the body is not written, so the next run comments again.
    for (const issues of [closedAs('held'), openAs('held')]) {
      const comment = run({ STATE: 'failed', GH_FAIL: 'issue comment' }, { issues });
      expect(comment.status).not.toBe(0);
      expect(comment.calls.some((c) => EDIT.test(c)), issues[0].state).toBe(false);
      expect(comment.body).toBe('');
    }
    // Kept: the same kind on an open issue edits only, and a person's close holds while the same kind repeats.
    expect(run({ STATE: 'failed' }, { issues: openAs('failed') }).calls).toEqual([expect.stringMatching(EDIT)]);
    expect(run({ STATE: 'failed' }, { issues: closedAs('failed') }).calls).toEqual([]);
  });

  it('words a held push so it is true for every hold, and says the flags off were withheld by the read, not that the pages omit them (the pull request\'s review)', () => {
    // Held with the gate passed (the base moved again after it), and held for a withdrawal's event file changed on the branch.
    for (const REGATE of ['passed', 'failed']) {
      const r = run({ STATE: 'flag-off', GATE: 'passed', REGATE, PUSH: 'held', COMMIT: 'success', HIDDEN: 'event 2585' }, { reason: 'why\n' });
      expect(r.body).toContain('**The commit was not pushed:** the branch moved during the run, and the push was held (why: below;');
      expect(r.body).not.toContain('failed on the rebased tree.');
      // The flags off: what the read withheld; the headline says it did not reach the branch.
      expect(r.body).toContain('**Public flags off in the file as read:** event 2585. The read withheld their results');
      expect(r.body).not.toContain('left out of the file and the pages');
    }
    for (const PUSH of ['conflict', 'failed']) expect(run({ STATE: 'flag-off', GATE: 'passed', PUSH, COMMIT: 'success', HIDDEN: 'event 2585' }).body).not.toContain('left out of the file and the pages');
  });

  it('leaves the issue as it is when the refresh reached no verdict: an unknown is not a clear', () => {
    expect(run({ STATE: '' }, { issues: open7 }).calls).toEqual([]);
    expect(run({ STATE: '' }, { issues: closed7 }).calls).toEqual([]);
  });

  it('fences the reason (it holds the source\'s names), so a name with backticks cannot close the block, and no comment carries it', () => {
    const r = run({ STATE: 'failed' }, { reason: 'FAILED: rows named ```` Team\nmore\n', issues: openAs('held') });
    expect(r.body).toContain('`````\nFAILED: rows named ```` Team\nmore\n`````');
    expect(r.body).not.toMatch(/^```$/m);
    expect(r.comment).not.toContain('Team');
  });

  it('fails (for the workflow to say so) when gh fails', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'ncva-issue-gh-'));
    scratch.push(dir);
    writeFileSync(path.join(dir, 'gh'), '#!/usr/bin/env bash\nexit 1\n', { mode: 0o755 });
    const r = spawnSync('bash', [SCRIPT], { encoding: 'utf8', env: { NODE_ENV: 'test', PATH: `${dir}:${process.env.PATH}`, STATE: 'failed' } });
    expect(r.status).not.toBe(0);
  });
});
