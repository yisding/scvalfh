/**
 * scripts/refresh/club-rosters/: which rosters a weekly refresh commits, what it pushes them over, and what it tells a
 * person. Each script runs in a scratch repository, with a stand-in for the suite and the two reports.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import type { ClubRostersFile } from '../../src/ingest/club-rosters/club-rosters';
import { REPO, TSX } from '../support/helpers';
import { commitAll, fakeCommands, fakeVitest, git, gitInit, put, runScriptFile, scratchDir, textOf, withRemote } from '../support/shell';

const COPY = 'data/volleyball/club-rosters.json';
const committed = JSON.parse(readFileSync(path.join(REPO, 'tests/fixtures/tm2sign/roster-fetch-expected.json'), 'utf8')) as ClubRostersFile;
const textOfCopy = (copy: ClubRostersFile) => `${JSON.stringify(copy, null, 1)}\n`;

/** The copy as a later read has it, with one more player of this name. */
function withPlayer(lastName: string): ClubRostersFile {
  const copy = structuredClone(committed);
  copy.fetchedAt = '2026-12-22T10:31:00.000Z';
  copy.teams[0].players.push({ firstName: 'New', lastName, gradYear: null, position: null, playerType: null });
  copy.counts.players += 1;
  return copy;
}

const TIES_TEST = 'tests/data/clubs.test.ts';
const SUITE = 'exec vitest run';

/** The suite fails on a roster with a player called Unwelcome, and on one with a new player beside a file that is against it. */
const PNPM = `echo "$*" >> "$CALLS"
case "$*" in
  *--write) [ -z "$CANNOT_STORE" ] || { echo 'no such tie'; exit 1; } ;;
  *vitest*) ${fakeVitest(TIES_TEST, `grep -q Unwelcome ${COPY} || { [ -e against ] && grep -q '"New"' ${COPY}; }`)} ;;
esac`;

function repo() {
  const root = scratchDir();
  const dir = path.join(root, 'repo');
  gitInit(dir);
  put(dir, COPY, textOfCopy(committed));
  put(dir, TIES_TEST, 'a test\n');
  commitAll(dir, 'base');
  put(root, 'temp/.keep', '');
  return { dir, bin: fakeCommands(path.join(root, 'bin'), { pnpm: PNPM }), RUNNER_TEMP: path.join(root, 'temp') };
}

const verdictOf = (temp: string) => JSON.parse(textOf(path.join(temp, 'club-rosters-verdict.json')) ?? 'null') as { kind: string; line: string } | null;

describe('check.ts', () => {
  function check(read: ClubRostersFile | string, env: Record<string, string> = {}) {
    const { dir, bin, RUNNER_TEMP } = repo();
    put(dir, COPY, typeof read === 'string' ? read : textOfCopy(read));
    put(dir, 'other.txt', 'not the refresh’s');
    const run = runScriptFile('scripts/refresh/club-rosters/check.ts', [], { cwd: dir, bin, env: { FETCHED: 'success', RUNNER_TEMP, ...env } });
    expect(run.status, run.stderr).toBe(0);
    return { ...run, verdict: verdictOf(RUNNER_TEMP)!, subject: git(dir, 'log', '-1', '--format=%s'), files: git(dir, 'show', '--name-only', '--format=', 'HEAD'), left: git(dir, 'status', '--porcelain') };
  }

  it('commits new rosters, and only them, once the whole suite passes with them', () => {
    const run = check(withPlayer('Player'));
    expect(run.calls).toEqual(['moved-club-ties:volleyball --write', expect.stringContaining(SUITE)]);
    expect(run.output).toBe('changed=true');
    expect(run.subject).toMatch(/^data: refresh volleyball club rosters \d{4}-\d\d-\d\d · 7 teams, 8 players \(7 before\); 1 rosters changed/);
    expect([run.files, run.left]).toEqual([COPY, '?? other.txt']);
  });

  it('runs no suite and commits nothing when only the dates differ', () => {
    const run = check({ ...committed, fetchedAt: '2026-12-22T10:31:00.000Z' });
    expect([run.verdict.kind, run.output, run.subject, run.left]).toEqual(['unchanged', 'changed=false', 'base', '?? other.txt']);
    expect(run.calls.join()).not.toContain(SUITE);
  });

  const short = structuredClone(committed);
  short.teams = short.teams.slice(0, 3);
  Object.assign(short.counts, { teams: 3, players: short.teams.flatMap((team) => team.players).length, emptyTeams: short.teams.filter((team) => team.players.length === 0).length });
  it.each([
    ['the fetch did not finish', withPlayer('Player'), { FETCHED: 'failure' }, 'could not all be read'],
    ['the citations could not be stored', withPlayer('Player'), { CANNOT_STORE: '1' }, 'no such tie'],
    ['a league answered short', short, {}, 'teams it listed are not listed now'],
    ['the suite fails', withPlayer('Unwelcome'), {}, 'tests/data/clubs.test.ts: holds'],
    ['the copy is not one', '{}', {}, 'could not be judged'],
  ])('puts the committed rosters back, and says why, when %s', (_, read, env, why) => {
    const run = check(read, env);
    expect([run.verdict.kind, run.output, run.subject, run.left]).toEqual(['refused', 'changed=false', 'base', '?? other.txt']);
    expect(run.verdict.line).toContain(why);
  });
});

describe('recheck.ts, between the rebase and the push', () => {
  /** Pushes a refresh over whatever `meanwhile` pushed. */
  function pushOver(meanwhile: (push: (file: string, text: string) => void) => void) {
    const { dir, bin, RUNNER_TEMP } = repo();
    const remote = withRemote(dir);
    put(dir, COPY, textOfCopy(withPlayer('Player')));
    commitAll(dir, 'refresh');
    meanwhile(remote.meanwhile);
    const recheck = ['bash', '-c', '"$0" "$@"', TSX, path.join(REPO, 'scripts/refresh/club-rosters/recheck.ts')];
    const run = runScriptFile('scripts/refresh/push.sh', recheck, { cwd: dir, bin, env: { RUNNER_TEMP, PUSH_WAIT: '0' } });
    return { ...run, log: remote.log(), verdict: verdictOf(RUNNER_TEMP) };
  }

  it('asks nothing again when nobody pushed meanwhile', () => {
    const run = pushOver(() => {});
    expect([run.status, run.calls, run.log]).toEqual([0, [], ['refresh', 'base']]);
  });

  it('runs the whole suite again on the tree it pushes', () => {
    const run = pushOver((push) => push('ties', 'a new tie'));
    expect([run.status, run.log]).toEqual([0, ['refresh', 'meanwhile', 'base']]);
    expect(run.calls).toEqual(['moved-club-ties:volleyball --write', expect.stringContaining(SUITE)]);
  });

  it('pushes nothing when the two do not go together, and leaves the reason for the report', () => {
    const run = pushOver((push) => push('against', 'a tie to the player who left'));
    expect([run.status, run.log, run.verdict?.kind]).toEqual([1, ['meanwhile', 'base'], 'refused']);
  });

  it('pushes nothing when someone pushed the same rosters', () => {
    const run = pushOver((push) => push(COPY, textOfCopy(withPlayer('Player'))));
    expect([run.status, run.log]).toEqual([0, ['meanwhile', 'base']]);
  });
});

describe('report.ts', () => {
  const TITLE = 'Club roster check: volleyball';
  const PUSHED = { check: { outcome: 'success' }, push: { outcome: 'success' } };
  const CHANGED = { kind: 'changed', line: '7 teams, 8 players' };

  /** Reports a run that found `moved` ties and `untied` players; a report given null does not run. */
  function report({ moved = [] as string[] | null, untied = [] as string[] | null, verdict = CHANGED as object | null, steps = PUSHED as object, open = true, env = {} }) {
    const root = scratchDir();
    if (verdict !== null) put(root, 'temp/club-rosters-verdict.json', JSON.stringify(verdict));
    const answers = (rows: string[] | null, json: unknown) => (rows === null ? 'exit 1' : `cat <<'END' > "$4"\n${JSON.stringify(json)}\nEND\ncat <<'END'\n${rows.join('\n')}\nEND`);
    const rows = [...(untied ?? []).map(() => ({ outcome: 'match', tie: 'none' })), { outcome: 'match', tie: 'linked' }, { outcome: 'other-class', tie: 'none' }];
    const bin = fakeCommands(path.join(root, 'bin'), {
      pnpm: `case "$2" in\nmoved-club-ties*)\n${answers(moved, { findings: moved, past: ['old'], carried: ['kept'] })}\n;;\ncompare-*)\n${answers(untied, rows)}\n;;\nesac`,
      gh: `echo "$*" >> "$CALLS"; case "$2" in list) echo '${JSON.stringify(open ? [{ number: 371, title: TITLE }] : [])}' ;; close) ;; *) cat >> "$CALLS" ;; esac`,
    });
    const run = runScriptFile('scripts/refresh/club-rosters/report.ts', [], {
      cwd: root,
      bin,
      env: { STEPS: JSON.stringify(steps), RUN_URL: 'https://github.example/runs/1', RUNNER_TEMP: path.join(root, 'temp'), ...env },
    });
    return { ...run, issue: run.calls.find((call) => /^issue (create|edit|close)/.test(call)) };
  }

  it('keeps one issue while a report has a line for a person, which says what the run’s page does', () => {
    const run = report({ moved: ['Ann Lee: not on RAGE 17'], open: false });
    expect([run.status, run.issue]).toEqual([0, `issue create --title ${TITLE} --assignee owner --body-file -`]);
    for (const said of ['**The rosters were refreshed:** 7 teams, 8 players.', '**Ties whose roster no longer backs them: 1**', 'Ann Lee: not on RAGE 17', 'https://github.example/runs/1']) {
      expect(run.summary).toContain(said);
      expect(run.calls.join('\n')).toContain(said);
    }
    expect(report({ untied: ['Bea Roe: on RAGE 16'] }).issue).toBe('issue edit 371 --body-file -');
  });

  it('closes it when both reports ran and found nothing: a tie resting on a roster kept from before is no finding', () => {
    expect(report({}).issue).toMatch(/^issue close 371 --comment Nothing left for a person/);
    expect(report({ open: false }).issue).toBeUndefined();
  });

  it.each([
    ['refused', { verdict: { kind: 'refused', line: 'a short answer' }, steps: { check: { outcome: 'success' }, push: { outcome: 'skipped' } } }, 'were not refreshed**, and the ones committed before stand:\n\n```\na short answer'],
    ['refused after the rebase', { verdict: { kind: 'refused', line: 'the suite' }, steps: { ...PUSHED, push: { outcome: 'failure' } } }, 'were committed but not pushed.** The branch had moved, and on it:\n\n```\nthe suite'],
    ['not pushed', { steps: { ...PUSHED, push: { outcome: 'failure' } } }, 'could not be pushed**, in three tries'],
    ['not committed', { steps: { check: { outcome: 'failure' } } }, 'the run ended before it committed them'],
  ])('says so in the issue when the new rosters were %s, whatever the reports found', (_, given, said) => {
    const run = report(given);
    expect([run.issue, run.summary]).toEqual(['issue edit 371 --body-file -', expect.stringContaining(said)]);
  });

  it('cuts a long report for the issue, and leaves all of it in the log', () => {
    const moved = Array.from({ length: 900 }, (_, i) => `Player ${i}: not on the roster of her club`);
    const run = report({ moved });
    expect(run.summary).toMatch(/\(\d+ more lines: see the run's log\)/);
    expect(run.summary).not.toContain('Player 899:');
    expect(run.stdout).toContain('Player 899:');
  });

  it('fails, and closes nothing, when a report did not run', () => {
    const run = report({ moved: null });
    expect([run.status, run.issue]).toEqual([1, undefined]);
    expect(run.summary).toContain('**Ties whose roster no longer backs them: unknown**');
    // What the other one found is still told.
    expect(report({ moved: null, untied: ['Bea Roe: on RAGE 16'] })).toMatchObject({ status: 1, issue: 'issue edit 371 --body-file -' });
  });

  it('writes no issue from another branch', () => {
    const run = report({ moved: ['Ann Lee: not on RAGE 17'], env: { GITHUB_REF_NAME: 'try' } });
    expect([run.status, run.calls]).toEqual([0, []]);
    expect(run.summary).toContain('Ann Lee: not on RAGE 17');
  });
});
