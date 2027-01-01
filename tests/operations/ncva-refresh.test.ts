/**
 * scripts/refresh/ncva-refresh.sh, the NCVA league refresh's fetch, verdict and gate, in a scratch repository holding
 * the archive's file (and the current one's where a case says). The stand-in pnpm: `fetch-ncva --status <file>` runs
 * $FETCH_DO (the files it writes), writes $FETCH_STATUS to the status file, prints $FETCH_LOG and exits $FETCH_EXIT;
 * `test` records the tree it ran on, prints $SUITE_LOG and exits $SUITE_STATUS; the Worker's build and its checks
 * record theirs.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { commitAll, failingCp, failingGitRestore, fakeCommands, git, gitInit, put, runScriptFile, scratchDir, textOf } from '../support/shell';

describe('the NCVA league refresh (update-data-ncva.yml)', () => {
  describe('scripts/refresh/ncva-refresh.sh', () => {
    const ARCHIVE = 'data/volleyball/ncva-power-league-2025-26.json';
    const CURRENT = 'data/volleyball/ncva-power-league-2026-27.json';
    // A second current event, for the cases of two (the registry holds one today).
    const OTHER = 'data/volleyball/ncva-premier-league-2026-27.json';
    type Outcome = 'private' | 'no-age-groups' | 'unchanged' | 'written' | 'refused';
    const ev = (outcome: Outcome, extra: Record<string, unknown> = {}) => ({
      key: 'power-league', slot: 'current', season: '2026-27', eventId: 2585, file: CURRENT, outcome, flagsTurnedOff: 0, hidden: [], matches: outcome === 'written' ? 400 : 0, scored: outcome === 'written' ? 12 : 0, withdrawal: null, ...extra,
    });
    const other = (outcome: Outcome, extra: Record<string, unknown> = {}) => ev(outcome, { key: 'premier-league', eventId: 2600, file: OTHER, ...extra });
    /**
     * A withdrawal as the fetch makes it: the read written, exit 3, and its withdrawal alone in the --withdrawals
     * folder.
     */
    const withdrawing = (file: string, read: string, alone: string) => `echo "${read}" > ${file}; mkdir -p "$6"; echo "${alone}" > "$6/${path.basename(file)}"`;
    const off = (extra: Record<string, unknown> = {}) => ev('written', { flagsTurnedOff: 1, hidden: ['event 2585'], scored: 0, withdrawal: { matches: 390, scored: 300 }, ...extra });
    const status = (completed: boolean, ...events: unknown[]) => JSON.stringify({ completed, events });

    function refresh(opts: { committedCurrent?: string; committedOther?: string; suiteFailOn?: string; brokenBefore?: boolean; fetchDo?: string; status?: string | null; exit?: number; log?: string; suite?: number; suiteSleep?: number; suiteTimeout?: string; fetchSleep?: number; fetchTimeout?: string; buildFailAt?: string; buildLog?: string; suiteLog?: string; cpFail?: string; gitFail?: string }) {
      const dir = scratchDir();
      const repo = path.join(dir, 'repo');
      const temp = path.join(dir, 'temp');
      mkdirSync(temp);
      const commands: Record<string, string> = {
        pnpm: [
          'printf "%s\\n" "pnpm $*" >> "$CALLS"',
          'if [ "$1" = test ]; then for f in data/volleyball/ncva-*.json; do echo "suite saw $f: $(cat "$f")" >> "$CALLS"; done; printf "%s" "$SUITE_LOG"; [ "$SUITE_SLEEP" = 0 ] || sleep "$SUITE_SLEEP";',
          // SUITE_FAIL_ON: the suite fails on a tree whose event files hold that text (one read, not its withdrawal
          // alone).
          '  if [ -n "$SUITE_FAIL_ON" ] && cat data/volleyball/ncva-*.json | grep -qF "$SUITE_FAIL_ON"; then printf " FAIL  tests/domain/clubs/club-teams.test.ts > the join\\n"; exit 1; fi',
          '  exit "$SUITE_STATUS"; fi',
          // The gate's second part: the volleyball Worker and its checks, under ci's env.
          'case "$1" in build:cloudflare | assert:vinext | assert:budgets | assert:copy | assert:text-runs)',
          '  echo "env $*: SCVAL_SPORT=${SCVAL_SPORT:-} SCVAL_BUILD_AT=${SCVAL_BUILD_AT:+set}" >> "$CALLS"',
          '  [ "$1" = build:cloudflare ] && for f in data/volleyball/ncva-*.json; do echo "build saw $f: $(cat "$f")" >> "$CALLS"; done',
          '  printf "%s\\n" "$BUILD_LOG"',
          '  if [ "$1" = "$BUILD_FAIL_AT" ]; then exit 1; fi',
          '  exit 0 ;;',
          'esac',
          'if [ "$1 $2 $3 $5" = "--silent fetch-ncva --status --withdrawals" ] && [ "$#" = 6 ]; then',
          '  echo "withdrawals to $6" >> "$CALLS"',
          '  [ "$FETCH_SLEEP" = 0 ] || sleep "$FETCH_SLEEP"',
          '  eval "$FETCH_DO"',
          '  [ "$FETCH_STATUS" = none ] || printf "%s" "$FETCH_STATUS" > "$4"',
          '  printf "%s\\n" "$FETCH_LOG"',
          '  exit "$FETCH_EXIT"',
          'fi',
          // SUITE_BROKEN_BEFORE: the tests that failed fail without the read too.
          'if [ "$3" = scripts/refresh/blame.ts ]; then exit "$([ -n "$SUITE_BROKEN_BEFORE" ] && echo 0 || echo 1)"; fi',
          'echo "unexpected: pnpm $*" >&2; exit 99',
        ].join('\n'),
      };
      if (opts.cpFail !== undefined) commands.cp = failingCp(opts.cpFail);
      if (opts.gitFail !== undefined) commands.git = failingGitRestore(opts.gitFail);
      gitInit(repo);
      put(repo, ARCHIVE, 'archive\n');
      if (opts.committedCurrent !== undefined) put(repo, CURRENT, opts.committedCurrent);
      if (opts.committedOther !== undefined) put(repo, OTHER, opts.committedOther);
      commitAll(repo, 'committed');
      const r = runScriptFile('scripts/refresh/ncva-refresh.sh', [], {
        cwd: repo,
        bin: fakeCommands(path.join(dir, 'bin'), commands),
        env: {
          RUNNER_TEMP: temp,
          FETCH_DO: opts.fetchDo ?? '',
          FETCH_STATUS: opts.status === null ? 'none' : (opts.status ?? status(true, ev('private'))),
          FETCH_LOG: opts.log ?? 'fetch-ncva: power-league 2026-27 (event 2585): the event\'s public flag is off and has never been on here: nothing written',
          FETCH_EXIT: String(opts.exit ?? 0),
          FETCH_SLEEP: String(opts.fetchSleep ?? 0),
          SUITE_STATUS: String(opts.suite ?? 0),
          SUITE_FAIL_ON: opts.suiteFailOn ?? '',
          SUITE_BROKEN_BEFORE: opts.brokenBefore ? '1' : '',
          SUITE_SLEEP: String(opts.suiteSleep ?? 0),
          SUITE_LOG: opts.suiteLog ?? (opts.suite ? ' FAIL  tests/domain/clubs/club-teams.test.ts > the join\n      Tests  1 failed | 9 passed (10)\n' : ' Test Files  1 passed (1)\n'),
          BUILD_FAIL_AT: opts.buildFailAt ?? '',
          BUILD_LOG: opts.buildLog ?? 'built',
          ...(opts.suiteTimeout ? { SUITE_TIMEOUT: opts.suiteTimeout } : {}),
          ...(opts.fetchTimeout ? { FETCH_TIMEOUT: opts.fetchTimeout } : {}),
        },
      });
      return {
        ...r,
        dirty: git(repo, 'status', '--porcelain', '--untracked-files=all'),
        current: textOf(path.join(repo, CURRENT)),
        other: textOf(path.join(repo, OTHER)),
        archive: textOf(path.join(repo, ARCHIVE)),
        reason: textOf(path.join(temp, 'ncva-reason.txt')) ?? '',
        log: readFileSync(path.join(temp, 'ncva-fetch.log'), 'utf8'),
      };
    }
    const fetchCalls = (r: ReturnType<typeof refresh>) => r.calls.filter((c) => c.startsWith('pnpm --silent fetch-ncva'));
    const suiteRan = (r: ReturnType<typeof refresh>) => r.calls.some((c) => c === 'pnpm test');
    const buildSteps = (r: ReturnType<typeof refresh>) => r.calls.filter((c) => /^pnpm (build|assert:)/.test(c)).map((c) => c.slice(5));

    it('before launch (the flag never on): runs the fetch once, for the current events only, commits nothing and runs no suite', () => {
      const r = refresh({});
      expect(r.status).toBe(0);
      // No --event: the fetch reads the registry's current entries, never the archive.
      expect(fetchCalls(r)).toEqual([expect.stringMatching(/^pnpm --silent fetch-ncva --status \S+\/ncva-status\.json --withdrawals \S+\/ncva-withdrawal$/)]);
      expect(r.outputs).toEqual({ state: 'private', commit: 'false', files: '', change: '', hidden: '', fetch: '0', gate: 'not run', wgate: 'not run', withdrawals: '', wchange: '', restored: 'true' });
      expect(suiteRan(r)).toBe(false);
      expect(r.dirty).toBe('');
      expect(r.current).toBeNull();
      expect(r.log).toContain('nothing written');
    });

    it('a read that changed no shown fact (the fetch wrote nothing) commits nothing and runs no suite', () => {
      const r = refresh({ committedCurrent: 'committed\n', status: status(true, ev('unchanged', { matches: 400, scored: 12 })) });
      expect(r.outputs).toMatchObject({ state: 'unchanged', commit: 'false', files: '', change: '', gate: 'not run' });
      expect(suiteRan(r)).toBe(false);
      expect(r.dirty).toBe('');
      expect(r.current).toBe('committed\n');
    });

    it('the first read once the flag is on: the new file is gated on the whole suite, on that file, and named to commit', () => {
      const r = refresh({ fetchDo: `echo "first read" > ${CURRENT}`, status: status(true, ev('written')) });
      expect(r.outputs).toEqual({ state: 'written', commit: 'true', files: CURRENT, change: 'power-league 2026-27: 12 of 400 matches scored', hidden: '', fetch: '0', gate: 'passed', wgate: 'not run', withdrawals: '', wchange: '', restored: 'true' });
      expect(r.calls).toContain(`suite saw ${CURRENT}: first read`);
      expect(r.dirty).toBe(`?? ${CURRENT}`);
      expect(r.current).toBe('first read\n');
    });

    it('a changed file: the suite runs on it, and the file stays to be committed', () => {
      const r = refresh({ committedCurrent: 'committed\n', fetchDo: `echo "second read" > ${CURRENT}`, status: status(true, ev('written')) });
      expect(r.outputs).toMatchObject({ state: 'written', commit: 'true', files: CURRENT, gate: 'passed' });
      expect(r.calls).toContain(`suite saw ${CURRENT}: second read`);
      expect(r.dirty).toBe(`M ${CURRENT}`);
    });

    it('a flag turned off (exit 3) on a read the gate passes: the whole read is committed, the flags named by id', () => {
      const r = refresh({ committedCurrent: 'committed\n', fetchDo: withdrawing(CURRENT, 'flag off', 'alone'), exit: 3, status: status(true, off()) });
      expect(r.outputs).toMatchObject({ state: 'flag-off', commit: 'true', files: CURRENT, hidden: 'event 2585', fetch: '3', gate: 'passed', wgate: 'not run', withdrawals: CURRENT, wchange: 'power-league 2026-27: 300 of 390 matches scored' });
      expect(r.current).toBe('flag off\n');
    });

    it('only the withdrawal is exempt from the gate: a read the gate fails is held, and the withdrawal alone is gated and committed in its place', () => {
      // The suite fails on the whole read and passes on the withdrawal alone.
      const r = refresh({ committedCurrent: 'committed\n', fetchDo: withdrawing(CURRENT, 'flag off and a new score', 'alone'), exit: 3, status: status(true, off()), suiteFailOn: 'new score' });
      expect(r.outputs).toMatchObject({ state: 'withdrawn', commit: 'true', files: CURRENT, gate: 'failed', wgate: 'passed', change: 'power-league 2026-27: 300 of 390 matches scored', restored: 'true' });
      expect(r.current).toBe('alone\n');
      expect(r.calls).toContain(`suite saw ${CURRENT}: flag off and a new score`);
      expect(r.calls).toContain(`suite saw ${CURRENT}: alone`);
      expect(r.reason).toContain('Only the withdrawal was committed');
      expect(r.reason).toContain('waits for the next run\'s gate');
      expect(r.reason).not.toContain('red until');
      // The gate fails on the withdrawal alone too, in the suite, the build or the time: committed anyway, and said.
      for (const failing of [{ suite: 1 }, { buildFailAt: 'assert:vinext' }, { suiteSleep: 5, suiteTimeout: '1s' }]) {
        const red = refresh({ committedCurrent: 'committed\n', fetchDo: withdrawing(CURRENT, 'flag off', 'alone'), exit: 3, status: status(true, off()), ...failing });
        expect(red.outputs, JSON.stringify(failing)).toMatchObject({ state: 'withdrawn', commit: 'true', files: CURRENT, restored: 'true' });
        expect(red.outputs.gate).not.toBe('passed');
        expect(red.outputs.wgate).not.toBe('passed');
        expect(red.current).toBe('alone\n');
        expect(red.dirty).toBe(`M ${CURRENT}`);
        expect(red.reason).toContain('the withdrawn results must');
        expect(red.reason).toContain('red until a person fixes it');
      }
      // The same failure on a file that withdraws nothing holds it.
      const held = refresh({ committedCurrent: 'committed\n', fetchDo: `echo "second read" > ${CURRENT}`, status: status(true, ev('written')), buildFailAt: 'assert:vinext' });
      expect(held.outputs).toMatchObject({ state: 'held', commit: 'false', gate: 'failed', wgate: 'not run' });
    });

    it('decides per event file from the status: another event\'s new read waits, a refusal of one never drops another\'s withdrawal', () => {
      // Two events written, one withdrawing; the gate fails on the whole read: the other is put back.
      const two = refresh({
        committedCurrent: 'committed\n',
        committedOther: 'other committed\n',
        fetchDo: `${withdrawing(CURRENT, 'flag off', 'alone')}; echo "other new score" > ${OTHER}`,
        exit: 3,
        status: status(true, off(), other('written')),
        suiteFailOn: 'new score',
      });
      expect(two.outputs).toMatchObject({ state: 'withdrawn', commit: 'true', files: CURRENT, gate: 'failed', wgate: 'passed', withdrawals: CURRENT });
      expect(two.current).toBe('alone\n');
      expect(two.other).toBe('other committed\n');
      expect(two.dirty).toBe(`M ${CURRENT}`);
      // Another event refused (exit 1): the withdrawal still goes out, alone, and the reason says why the rest waits.
      const refused = refresh({ committedCurrent: 'committed\n', committedOther: 'other committed\n', fetchDo: withdrawing(CURRENT, 'flag off', 'alone'), exit: 1, status: status(true, off(), other('refused')) });
      expect(refused.outputs).toMatchObject({ state: 'withdrawn', commit: 'true', files: CURRENT, gate: 'not run', wgate: 'passed' });
      expect(refused.current).toBe('alone\n');
      expect(refused.other).toBe('other committed\n');
      expect(refused.reason).toContain('--allow-dropped-scores or --allow-losses');
      // With two events, the exit code alone exempts nothing: the event that withdrew nothing is held when the gate
      // fails.
      const plain = refresh({ committedCurrent: 'committed\n', committedOther: 'other committed\n', fetchDo: `${withdrawing(CURRENT, 'flag off', 'alone')}; echo "other new score" > ${OTHER}`, exit: 3, status: status(true, off(), other('written')), suite: 1 });
      expect(plain.outputs).toMatchObject({ state: 'withdrawn', files: CURRENT });
      expect(plain.other).toBe('other committed\n');
    });

    it('never commits a withdrawal alone only partly made: a put-back or a copy that fails fails the run, and the work tree is put back (the pull request\'s review)', () => {
      // The withdrawal alone's copy fails: before, the whole read (flag off and a new score) was committed as
      // `withdrawn`.
      const copy = refresh({ committedCurrent: 'committed\n', fetchDo: withdrawing(CURRENT, 'flag off and a new score', 'alone'), exit: 3, status: status(true, off()), suiteFailOn: 'new score', cpFail: 'ncva-withdrawal/' });
      expect(copy.outputs).toMatchObject({ state: 'failed', commit: 'false', files: '', withdrawals: '', wchange: '', restored: 'true' });
      expect(copy.current).toBe('committed\n');
      expect(copy.dirty).toBe('');
      expect(copy.reason).toContain('The withdrawal alone could not be made, so nothing was committed');
      expect(copy.reason).toContain(`${CURRENT} (its withdrawal alone)`);
      // Another event's file cannot be put back: before, its ungated new read was committed beside the withdrawal.
      const back = refresh({
        committedCurrent: 'committed\n',
        committedOther: 'other committed\n',
        fetchDo: `${withdrawing(CURRENT, 'flag off', 'alone')}; echo "other new score" > ${OTHER}`,
        exit: 3,
        status: status(true, off(), other('written')),
        suiteFailOn: 'new score',
        gitFail: OTHER,
      });
      expect(back.outputs).toMatchObject({ state: 'failed', commit: 'false', files: '' });
      expect(back.reason).toContain(`${OTHER} (put back)`);
      // The withdrawal's own file is put back too; the one git would not give back is said.
      expect(back.current).toBe('committed\n');
      expect(back.outputs.restored).toBe('false');
      // Made whole, it is committed as before.
      expect(refresh({ committedCurrent: 'committed\n', fetchDo: withdrawing(CURRENT, 'flag off and a new score', 'alone'), exit: 3, status: status(true, off()), suiteFailOn: 'new score', cpFail: 'no-such-path' }).outputs).toMatchObject({ state: 'withdrawn', commit: 'true', files: CURRENT });
    });

    it('never takes the exit code alone for a withdrawal: an exit the status does not call for, or a missing withdrawal alone, fails the run', () => {
      // Exit 3 with no flag turned off in the status.
      const three = refresh({ committedCurrent: 'committed\n', fetchDo: `echo "second read" > ${CURRENT}`, exit: 3, status: status(true, ev('written')) });
      expect(three.outputs).toMatchObject({ state: 'failed', commit: 'false', restored: 'true' });
      expect(three.reason).toContain('but its status calls for 0');
      expect(three.current).toBe('committed\n');
      expect(suiteRan(three)).toBe(false);
      // A flag turned off in the status and exit 0; exit 1 with no refusal; a withdrawal with no withdrawal alone.
      expect(refresh({ committedCurrent: 'committed\n', fetchDo: withdrawing(CURRENT, 'flag off', 'alone'), exit: 0, status: status(true, off()) }).outputs).toMatchObject({ state: 'failed', commit: 'false' });
      expect(refresh({ committedCurrent: 'committed\n', fetchDo: `echo "second read" > ${CURRENT}`, exit: 1, status: status(true, ev('written')) }).outputs).toMatchObject({ state: 'failed', commit: 'false' });
      const missing = refresh({ committedCurrent: 'committed\n', fetchDo: `echo "flag off" > ${CURRENT}`, exit: 3, status: status(true, off()) });
      expect(missing.outputs).toMatchObject({ state: 'failed', commit: 'false' });
      expect(missing.reason).toContain('wrote no withdrawal alone');
      // A fetch that did not complete is never a withdrawal, whatever its status lists.
      expect(refresh({ committedCurrent: 'committed\n', fetchDo: withdrawing(CURRENT, 'flag off', 'alone'), exit: 1, status: status(false, off()) }).outputs).toMatchObject({ state: 'failed', commit: 'false' });
    });

    it('prints one ::warning for a flag turned off, after the fetch\'s stopped log, ids and counts only, checked as digits', () => {
      const r = refresh({ committedCurrent: 'committed\n', fetchDo: withdrawing(CURRENT, 'flag off', 'alone'), exit: 3, status: status(true, off()) });
      const warnings = r.stdout.split('\n').filter((l) => l.startsWith('::warning'));
      expect(warnings).toEqual([expect.stringMatching(/^::warning title=NCVA public flag turned off::event 2585 \(1 flag\(s\)\): a public flag that was on is off now/)]);
      // After the fetch's log, outside its block.
      expect(r.stdout.indexOf(warnings[0])).toBeGreaterThan(r.stdout.indexOf(r.log.trim()));
      // A status whose id is not digits gives no warning (and no command).
      const odd = refresh({ committedCurrent: 'committed\n', fetchDo: withdrawing(CURRENT, 'flag off', 'alone'), exit: 3, status: status(true, off({ eventId: '2585\n::error::x' })) });
      expect(odd.stdout.split('\n').filter((l) => l.startsWith('::warning') || l.startsWith('::error'))).toEqual([]);
      expect(refresh({ committedCurrent: 'committed\n', fetchDo: `echo "second read" > ${CURRENT}`, status: status(true, ev('written')) }).stdout).not.toContain('::warning');
    });

    it('gates a changed file on the whole suite AND the volleyball Worker with its four checks, under ci\'s env', () => {
      const r = refresh({ committedCurrent: 'committed\n', fetchDo: `echo "second read" > ${CURRENT}`, status: status(true, ev('written')) });
      expect(r.outputs).toMatchObject({ state: 'written', commit: 'true', gate: 'passed' });
      expect(buildSteps(r)).toEqual(['build:cloudflare', 'assert:vinext --cloudflare', 'assert:budgets --vinext', 'assert:copy --vinext', 'assert:text-runs --vinext']);
      for (const step of buildSteps(r)) expect(r.calls, step).toContain(`env ${step}: SCVAL_SPORT=volleyball SCVAL_BUILD_AT=set`);
      expect(r.calls).toContain(`build saw ${CURRENT}: second read`);
      // The suite runs first, under no sport (the suite's own default); a red suite builds nothing.
      expect(r.calls.indexOf('pnpm test')).toBeLessThan(r.calls.indexOf('pnpm build:cloudflare'));
      expect(buildSteps(refresh({ fetchDo: `echo "first read" > ${CURRENT}`, status: status(true, ev('written')), suite: 1 }))).toEqual([]);
      // Each failing step but the budgets holds the file and is named in the reason, with the build's last lines.
      for (const step of ['build:cloudflare', 'assert:vinext --cloudflare', 'assert:copy --vinext', 'assert:text-runs --vinext']) {
        const held = refresh({ committedCurrent: 'committed\n', fetchDo: `echo "second read" > ${CURRENT}`, status: status(true, ev('written')), buildFailAt: step.split(' ')[0], buildLog: `the ${step} log` });
        expect(held.outputs, step).toMatchObject({ state: 'held', commit: 'false', gate: 'failed', restored: 'true' });
        expect(held.current, step).toBe('committed\n');
        expect(held.reason, step).toContain(`The volleyball Worker or one of its checks failed: pnpm ${step}`);
        expect(held.reason, step).toContain(`the ${step} log`);
      }
      // A size over its budget is a warning, and the checks after it still run.
      const heavy = refresh({ committedCurrent: 'committed\n', fetchDo: `echo "second read" > ${CURRENT}`, status: status(true, ev('written')), buildFailAt: 'assert:budgets' });
      expect(heavy.outputs).toMatchObject({ state: 'written', commit: 'true', gate: 'passed' });
      expect(heavy.stdout).toMatch(/^::warning title=NCVA gate::The volleyball Worker is over a budget/m);
      expect(buildSteps(heavy).at(-1)).toBe('assert:text-runs --vinext');
      // Nothing is gated when nothing changed.
      expect(buildSteps(refresh({ committedCurrent: 'committed\n', status: status(true, ev('unchanged')) }))).toEqual([]);
    });

    it('prints every log with workflow commands stopped, under a token no log can guess', () => {
      const injected = 'fetch-ncva: club MANGO TIDE\n::error title=injected::a club name ran a workflow command\n::warning::x';
      const r = refresh({ committedCurrent: 'committed\n', fetchDo: `echo "second read" > ${CURRENT}`, status: status(true, ev('written')), log: injected, suiteLog: '::error::from a test\n', buildLog: '::error::from the build' });
      const lines = r.stdout.split('\n');
      // Every line that starts with :: is a stop or a resume, or inside a stopped block.
      let stopped: string | null = null;
      const tokens: string[] = [];
      for (const line of lines) {
        const stop = /^::stop-commands::([0-9a-f]{32})$/.exec(line);
        if (stopped === null && stop) {
          stopped = stop[1];
          tokens.push(stop[1]);
        } else if (stopped !== null && line === `::${stopped}::`) stopped = null;
        else if (stopped === null) expect(line.startsWith('::') && !line.startsWith('::warning title=NCVA public flag turned off::'), line).toBe(false);
      }
      expect(stopped).toBeNull();
      // The fetch's log, the suite's and the build's: three blocks, three different tokens.
      expect(tokens).toHaveLength(3);
      expect(new Set(tokens).size).toBe(3);
      expect(r.stdout).toContain('::error title=injected::');
      // Two runs never share a token.
      const again = refresh({});
      expect(again.stdout).toMatch(/^::stop-commands::[0-9a-f]{32}$/m);
      expect(again.stdout).not.toContain(`::stop-commands::${tokens[0]}`);
    });

    it('reads no event, or an outcome it does not know, as a failure, never as all clear', () => {
      const none = refresh({ status: status(true) });
      expect(none.outputs).toMatchObject({ state: 'failed', commit: 'false' });
      expect(none.reason).toContain('read no event');
      const odd = refresh({ status: status(true, { ...ev('private'), outcome: 'dry-run' }) });
      expect(odd.outputs).toMatchObject({ state: 'failed', commit: 'false' });
      expect(odd.reason).toContain('an outcome this script does not know (dry-run)');
      const newWord = refresh({ status: status(true, ev('private'), { ...ev('private'), key: 'premier-league', outcome: 'skipped' }) });
      expect(newWord.outputs).toMatchObject({ state: 'failed' });
      // Private only when every event is private; one private and one unchanged is unchanged.
      expect(refresh({ status: status(true, ev('private'), { ...ev('private'), key: 'premier-league' }) }).outputs.state).toBe('private');
      expect(refresh({ committedCurrent: 'c\n', status: status(true, ev('private'), { ...ev('unchanged'), key: 'premier-league' }) }).outputs.state).toBe('unchanged');
    });

    it('a red suite holds the file: the committed bytes are put back, a first file removed, and the reason names the failing tests', () => {
      const changed = refresh({ committedCurrent: 'committed\n', fetchDo: `echo "second read" > ${CURRENT}`, status: status(true, ev('written')), suite: 1 });
      expect(changed.outputs).toMatchObject({ state: 'held', commit: 'false', files: '', gate: 'failed', restored: 'true' });
      expect(changed.current).toBe('committed\n');
      expect(changed.dirty).toBe('');
      expect(changed.reason).toContain('The gate failed on it (the refreshed event file), so it was not committed');
      expect(changed.reason).toContain('The whole suite (pnpm test) failed. The tests that failed:');
      expect(changed.reason).toContain('FAIL  tests/domain/clubs/club-teams.test.ts > the join');
      expect(changed.reason).toContain('a person settles it');
      const first = refresh({ fetchDo: `echo "first read" > ${CURRENT}`, status: status(true, ev('written')), suite: 1 });
      expect(first.outputs).toMatchObject({ state: 'held', commit: 'false' });
      expect(first.current).toBeNull();
      expect(first.dirty).toBe('');
    });

    it('commits the file when the tests that failed fail without it too, and builds the Worker first', () => {
      const run = refresh({ committedCurrent: 'committed\n', fetchDo: `echo "second read" > ${CURRENT}`, status: status(true, ev('written')), suite: 1, brokenBefore: true });
      expect(run.outputs).toMatchObject({ commit: 'true', gate: 'passed' });
      expect(run.calls).toContain('pnpm exec tsx scripts/refresh/blame.ts HEAD tests/domain/clubs/club-teams.test.ts');
      expect(run.calls).toContain('pnpm build:cloudflare');
    });

    it('a suite that does not finish in time holds the file, with a reason, never a step cut off', () => {
      const r = refresh({ fetchDo: `echo "first read" > ${CURRENT}`, status: status(true, ev('written')), suiteSleep: 5, suiteTimeout: '1s' });
      expect(r.outputs).toMatchObject({ state: 'held', commit: 'false', gate: 'timed out' });
      expect(r.reason).toContain('The whole suite (pnpm test) did not finish within 1s');
      expect(r.current).toBeNull();
    });

    it('a failed fetch: nothing committed, no suite, any file it left put back, the log\'s last lines in the reason', () => {
      const log = 'fetch-ncva: 50 requests\nFAILED: tm2sign: https://tm2sign.com/api/public/scheduler-matches?page=3: HTTP 500';
      const r = refresh({ committedCurrent: 'committed\n', fetchDo: `echo "half" > ${CURRENT}`, status: status(false), exit: 1, log });
      expect(r.outputs).toMatchObject({ state: 'failed', commit: 'false', fetch: '1', gate: 'not run', restored: 'true' });
      expect(suiteRan(r)).toBe(false);
      expect(r.current).toBe('committed\n');
      expect(r.dirty).toBe('');
      expect(r.reason).toContain('pnpm fetch-ncva failed (exit 1)');
      expect(r.reason).toContain('HTTP 500');
      // No status at all (the fetch died before writing it), and a fetch past its bound: failed the same way.
      expect(refresh({ status: null, exit: 0 }).outputs).toMatchObject({ state: 'failed', commit: 'false' });
      const slow = refresh({ fetchSleep: 5, fetchTimeout: '1s' });
      expect(slow.outputs).toMatchObject({ state: 'failed', fetch: '124' });
      expect(slow.reason).toContain('did not finish within 1s');
    });

    it('a refused read (exit 1, the status says refused): nothing committed, the reason says what a person does', () => {
      const r = refresh({ committedCurrent: 'committed\n', status: status(true, ev('refused', { matches: 390, scored: 380 })), exit: 1, log: 'FAILED: fetch-ncva: power-league 2026-27 (event 2585): 3 scored matches … nothing written' });
      expect(r.outputs).toMatchObject({ state: 'refused', commit: 'false', gate: 'not run' });
      expect(r.reason).toContain('--allow-dropped-scores or --allow-losses');
      expect(r.current).toBe('committed\n');
    });

    it('the flag on and no age group kept yet: nothing to commit, a reason for the issue', () => {
      const r = refresh({ status: status(true, ev('no-age-groups')) });
      expect(r.outputs).toMatchObject({ state: 'no-age-groups', commit: 'false' });
      expect(r.reason).toContain('lists no age group the registry keeps yet');
    });

    it('commits only what the fetch says it wrote: a change to another event file (the archive) is put back and fails the run\'s verdict', () => {
      const r = refresh({ fetchDo: `echo "rewritten" > ${ARCHIVE}`, status: status(true, ev('private')) });
      expect(r.outputs).toMatchObject({ state: 'failed', commit: 'false', restored: 'true' });
      expect(r.reason).toContain('not the ones pnpm fetch-ncva says it wrote');
      expect(r.archive).toBe('archive\n');
      expect(r.dirty).toBe('');
      expect(suiteRan(r)).toBe(false);
    });

    it('writes one record per output, whatever the status holds (a line break cannot set commit=)', () => {
      const r = refresh({ fetchDo: `echo "x" > ${CURRENT}`, status: status(true, ev('written', { key: 'power-league\ncommit=true\nstate=written' })), suite: 1 });
      expect(r.output.split('\n').map((l) => l.slice(0, l.indexOf('=')))).toEqual(['state', 'commit', 'files', 'change', 'hidden', 'fetch', 'gate', 'wgate', 'withdrawals', 'wchange', 'restored']);
      expect(r.outputs.commit).toBe('false');
    });
  });
});
