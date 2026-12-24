/**
 * The refreshes of the three TourneyMachine events of field hockey's build: the National Hockey Festival, Shooting Star
 * and Winter Escape (update-data-<event>.yml). Each fires on the cron lines src/domain/tournaments/event-crons.ts derives
 * from the event's slots, works only on the event's own dates, and skips a refresh only when the version stamp
 * TourneyMachine gives and the committed one were both read and are equal. The checks run their own shell here, with a
 * `date`, `curl`, `gh` and `pnpm` that print what a case needs (jq is the runner's own).
 *
 * The slots are frozen copies of the ones first published (tests/fixtures/<event>/), never the live file: this suite is
 * a gate, so it must not fail when TourneyMachine moves a slot mid-event. The job's own drift check warns of that.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { festivalCrons } from '../../../src/domain/tournaments/event-crons';
import type { FestivalSlot } from '../../../src/domain/tournaments/event-slots';
import { FESTIVAL_EVENTS } from '../../../src/domain/tournaments/live-events';
import { lastUpdatedUrl } from '../../../src/ingest/sources/tourneymachine';
import { getFestival } from '../../../src/store/tournaments/live-event-files';
import { REPO } from '../../support/helpers';
import { fakeCommands, runShell, scratchDir } from '../../support/shell';
import { cronLines, readWorkflow, runBlock, stepBody, uncommented } from '../../support/workflow';

const updateFestival = readWorkflow('update-data-festival.yml');
const updateShootingStar = readWorkflow('update-data-shootingstar.yml');
const updateWinterEscape = readWorkflow('update-data-winterescape.yml');

/** An event's slots as first published. */
const frozenSlots = (file: string): FestivalSlot[] => JSON.parse(readFileSync(path.join(REPO, 'tests', 'fixtures', file), 'utf8'));

describe('the festival’s and Shooting Star’s refreshes have their own concurrency groups', () => {
  // Their headers say why; each writes only its event's file.
  it('each its own, never cancelled', () => {
    expect(updateFestival).toMatch(/^concurrency:\n {2}group: update-data-festival\n {2}cancel-in-progress: false$/m);
    expect(updateShootingStar).toMatch(/^concurrency:\n {2}group: update-data-shootingstar\n {2}cancel-in-progress: false$/m);
  });
});

interface RefreshSuite {
  label: string;
  event: 'festival' | 'shootingstar' | 'winterescape';
  yml: string;
  frozen: FestivalSlot[];
  slots: number;
  gateStep: string;
  fetchStep: string;
  fetchArgs: string;
  file: string;
  commit: string;
  cronsCmd: string;
  warnName: string;
  testFiles: string[];
  /** Days inside, and the first days outside, the window. */
  inside: string[];
  outside: string[];
}

const REFRESH_SUITES: RefreshSuite[] = [
  {
    label: 'the festival refresh',
    event: 'festival',
    yml: updateFestival,
    frozen: frozenSlots('festival/slots-2026.json'),
    slots: 27,
    gateStep: 'Festival window',
    fetchStep: 'Fetch the festival',
    fetchArgs: 'args=()',
    file: 'data/field-hockey/festival.json',
    commit: 'git commit -m "data: refresh festival ${DAY} · ${SUMMARY}"',
    cronsCmd: 'pnpm -s festival-crons |',
    warnName: "the festival's",
    testFiles: ['tests/data/festival-file.test.ts', 'tests/ingest/sources/tourneymachine.test.ts', 'tests/store/tournaments/festival-clubs.test.ts'],
    inside: ['2026-11-26', '2026-11-28'],
    outside: ['2026-11-25', '2026-11-29', '2027-11-26'],
  },
  {
    label: 'the Shooting Star refresh',
    event: 'shootingstar',
    yml: updateShootingStar,
    frozen: frozenSlots('shootingstar/slots-2026.json'),
    slots: 30,
    gateStep: 'Tournament window',
    fetchStep: 'Fetch the tournament',
    fetchArgs: 'args=(--event shootingstar)',
    file: 'data/field-hockey/shootingstar.json',
    commit: 'git commit -m "data: refresh shootingstar ${DAY} · ${SUMMARY}"',
    cronsCmd: 'pnpm -s festival-crons --event shootingstar |',
    warnName: "Shooting Star's",
    testFiles: ['tests/data/festival-file.test.ts', 'tests/ingest/sources/tourneymachine.test.ts', 'tests/store/tournaments/festival-clubs.test.ts', 'tests/data/shootingstar-file.test.ts'],
    inside: ['2026-11-27', '2026-11-29'],
    outside: ['2026-11-26', '2026-11-30', '2027-11-27'],
  },
  {
    label: 'the Winter Escape refresh',
    event: 'winterescape',
    yml: updateWinterEscape,
    frozen: frozenSlots('winterescape/slots-2027.json'),
    slots: 32,
    gateStep: 'Tournament window',
    fetchStep: 'Fetch the tournament',
    fetchArgs: 'args=(--event winterescape)',
    file: 'data/field-hockey/winterescape.json',
    commit: 'git commit -m "data: refresh winterescape ${DAY} · ${SUMMARY}"',
    cronsCmd: 'pnpm -s festival-crons --event winterescape |',
    warnName: "Winter Escape's",
    testFiles: ['tests/data/festival-file.test.ts', 'tests/ingest/sources/tourneymachine.test.ts', 'tests/store/tournaments/festival-clubs.test.ts', 'tests/data/winterescape-file.test.ts'],
    inside: ['2027-01-15', '2027-01-17'],
    outside: ['2027-01-14', '2027-01-18', '2028-01-15'],
  },
];

describe.each(REFRESH_SUITES)('$label', (suite) => {
  const { yml, frozen } = suite;
  const windowJob = yml.slice(yml.indexOf('\n  window:\n'), yml.indexOf('\n  refresh:\n'));
  const gate = stepBody(yml, suite.gateStep);
  const check = stepBody(yml, 'Upstream change check');

  /** A step's shell beside stand-in commands: it always succeeds, whatever the commands do. */
  function runStep(step: string, commands: Record<string, string>, env: Record<string, string> = {}) {
    const r = runShell(runBlock(step), { cwd: REPO, bin: fakeCommands(scratchDir(), commands), env });
    expect(r.status, r.stderr).toBe(0);
    return r;
  }

  function runGate(today: string, force = ''): string {
    return runStep(gate, { date: `echo ${today}` }, {
      FEST_START: /FEST_START: '([^']+)'/.exec(gate)![1],
      FEST_END: /FEST_END: '([^']+)'/.exec(gate)![1],
      FORCE: force,
    }).output;
  }

  const STAMP = 'v6_11/26/2026 3:26:47 PM';
  /** The endpoint's body: a JSON string, its slashes escaped. */
  const STAMP_BODY = JSON.stringify(STAMP).replaceAll('/', '\\/');

  /** The change check against a TourneyMachine and a contents API that answer as given (null: the call fails). */
  function runCheck(opts: { upstream: string | null; committed: string | null; force?: string }) {
    const commands = {
      curl: `echo "curl $*" >> "$CALLS"\n[ "$CURL_FAIL" = 1 ] && exit 22\nprintf '%s' "$CURL_BODY"`,
      gh: `echo "gh $*" >> "$CALLS"\n[ "$GH_FAIL" = 1 ] && exit 1\nprintf '%s' "$GH_BODY"`,
    };
    return runStep(check, commands, {
      CURL_FAIL: opts.upstream === null ? '1' : '',
      CURL_BODY: opts.upstream ?? '',
      GH_FAIL: opts.committed === null ? '1' : '',
      GH_BODY: opts.committed ?? '',
      FORCE: opts.force ?? '',
      LAST_UPDATED_URL: lastUpdatedUrl(FESTIVAL_EVENTS[suite.event].tournamentId),
      GITHUB_SERVER_URL: 'https://github.com',
      GITHUB_REPOSITORY: 'owner/repo',
      GITHUB_REF_NAME: 'main',
    });
  }

  it('fires exactly when src/domain/tournaments/event-crons.ts says, for the festival’s slots as first published', () => {
    const crons = cronLines(yml);
    const expected = festivalCrons(frozen, FESTIVAL_EVENTS[suite.event].cronClearHoursUtc);
    expect(expected.length).toBeGreaterThan(0);
    // The frozen slots, not the live file: a slot TourneyMachine moves mid-event must not fail this suite (it gates
    // field hockey's own refresh and ci). The refresh job's drift check reports that case.
    expect(crons).toEqual(expected);
  });

  it('keeps the frozen slots a slot list of the festival’s three days', () => {
    expect(frozen.length).toBe(suite.slots);
    const { startDate, endDate } = getFestival(suite.event).tournament;
    for (const slot of frozen) {
      expect(slot.start.slice(0, 10) >= startDate && slot.start.slice(0, 10) <= endDate, slot.start).toBe(true);
      expect(Date.parse(slot.endUtc) - Date.parse(slot.startUtc)).toBe(FESTIVAL_EVENTS[suite.event].scheduleGameMinutes * 60_000);
    }
    expect(frozen.map((s) => s.startUtc)).toEqual([...frozen.map((s) => s.startUtc)].sort());
  });

  describe('the schedule drift check', () => {
    const step = stepBody(yml, 'Schedule drift check');
    const lines = cronLines(yml).map((cron) => `    - cron: '${cron}'`);

    /** What the step prints beside a `pnpm` that prints `printed` (null: it fails). It runs in the repo, whose workflow it reads. */
    const runDrift = (printed: string[] | null): string =>
      runStep(step, { pnpm: printed === null ? 'exit 1' : `printf '%s\\n' ${printed.map((l) => `"${l}"`).join(' ')}` }).stdout;

    it('runs after the tests and before the commit, and can never fail the job', () => {
      expect(step).toContain('continue-on-error: true');
      expect(step).toContain(suite.cronsCmd);
      const at = (name: string) => yml.indexOf(`- name: ${name}\n`);
      expect(at('Test')).toBeLessThan(at('Schedule drift check'));
      expect(at('Schedule drift check')).toBeLessThan(at('Commit the data that changed'));
    });

    it('is quiet when the derived lines are the workflow’s', () => {
      const out = runDrift(lines);
      expect(out).not.toContain('::warning::');
      expect(out).toContain('the cron lines match');
    });

    it('warns, with the lines to paste, when a slot moved', () => {
      const moved = [...lines.slice(0, -1), "    - cron: '40 22 28 11 *'"];
      const out = runDrift(moved);
      expect(out).toContain(`::warning::${suite.warnName} slots moved: paste these under schedule:`);
      expect(out).toContain("- cron: '40 22 28 11 *'");
    });

    it('warns, and still succeeds, when the lines cannot be derived', () => {
      expect(runDrift(null)).toContain(`::warning::could not derive ${suite.warnName} cron lines`);
    });
  });

  it('carries the festival’s own dates, by the Eastern day', () => {
    const { startDate, endDate } = getFestival(suite.event).tournament;
    expect(gate).toContain(`FEST_START: '${startDate}'`);
    expect(gate).toContain(`FEST_END: '${endDate}'`);
    expect(gate).toContain('TZ=America/New_York date +%F');
  });

  it('runs on the festival’s three days and not the day before or after, unless forced', () => {
    for (const day of suite.inside) expect(runGate(day), day).toBe('in_window=true');
    for (const day of suite.outside) expect(runGate(day), day).toBe('in_window=false');
    expect(runGate('2026-12-05', '1')).toBe('in_window=true');
    expect(gate).toContain("FORCE: ${{ github.event_name == 'workflow_dispatch' && inputs.force && '1' || '' }}");
    expect(gate.slice(gate.indexOf('run: |'))).not.toContain('inputs.');
  });

  it('reads TourneyMachine’s version stamp from the endpoint the fetch script reads, with a descriptive User-Agent', () => {
    expect(check).toContain(`LAST_UPDATED_URL: ${lastUpdatedUrl(FESTIVAL_EVENTS[suite.event].tournamentId)}\n`);
    const r = runCheck({ upstream: STAMP_BODY, committed: JSON.stringify({ sourceVersion: STAMP }) });
    const curl = r.calls.find((c) => c.startsWith('curl '));
    expect(curl).toContain(lastUpdatedUrl(FESTIVAL_EVENTS[suite.event].tournamentId));
    expect(curl).toMatch(/-A scvalfh\/1\.0 \(.*unofficial fan site; \+https:\/\/github\.com\/owner\/repo;/);
    const gh = r.calls.find((c) => c.startsWith('gh '));
    expect(gh).toContain(`repos/owner/repo/contents/${suite.file}?ref=main`);
    expect(check).toContain('GH_TOKEN: ${{ github.token }}');
  });

  it('skips the refresh only when both stamps were read and are equal', () => {
    expect(runCheck({ upstream: STAMP_BODY, committed: JSON.stringify({ sourceVersion: STAMP }) }).output).toBe('changed=false');
    expect(runCheck({ upstream: STAMP_BODY, committed: JSON.stringify({ sourceVersion: 'v6_11/26/2026 3:11:37 PM' }) }).output).toBe(
      'changed=true',
    );
  });

  it('refreshes on any failure of the check, never skipping on an error', () => {
    const committed = JSON.stringify({ sourceVersion: STAMP });
    expect(runCheck({ upstream: null, committed }).output).toBe('changed=true');
    expect(runCheck({ upstream: '<html>busy</html>', committed }).output).toBe('changed=true');
    expect(runCheck({ upstream: '""', committed }).output).toBe('changed=true');
    expect(runCheck({ upstream: STAMP_BODY, committed: null }).output).toBe('changed=true');
    expect(runCheck({ upstream: STAMP_BODY, committed: '{"games":[]}' }).output).toBe('changed=true');
    expect(runCheck({ upstream: STAMP_BODY, committed: 'not json' }).output).toBe('changed=true');
    expect(runCheck({ upstream: null, committed: null }).output).toBe('changed=true');
    // And the step itself can never fail the job.
    expect(check).toContain('continue-on-error: true');
    expect(check).toContain("if: steps.check.outputs.in_window == 'true'");
  });

  it('asks nothing of TourneyMachine on a forced run', () => {
    const r = runCheck({ upstream: STAMP_BODY, committed: JSON.stringify({ sourceVersion: STAMP }), force: '1' });
    expect(r.output).toBe('changed=true');
    expect(r.calls).toEqual([]);
  });

  it('checks nothing out in the window job, and refreshes only on a festival day with a changed (or unknown) stamp', () => {
    expect(windowJob).not.toMatch(/uses: |pnpm/);
    expect(windowJob).toContain('in_window: ${{ steps.check.outputs.in_window }}');
    expect(windowJob).toContain('changed: ${{ steps.upstream.outputs.changed }}');
    expect(yml).toMatch(
      /\n {2}refresh:\n {4}needs: window\n {4}if: needs\.window\.outputs\.in_window == 'true' && needs\.window\.outputs\.changed != 'false'\n/,
    );
  });

  it('starts from the branch’s tip, so a run queued behind another builds on its commit', () => {
    expect(stepBody(yml, 'Check out')).toContain('ref: ${{ github.ref_name }}');
    expect(yml).toMatch(/\n {2}refresh:\n[\s\S]*?\n {4}timeout-minutes: 10\n/);
  });

  it('fetches with the manual force passed through env, never interpolated', () => {
    const step = stepBody(yml, suite.fetchStep);
    expect(step).toContain(suite.fetchArgs);
    expect(step).toContain('pnpm fetch-festival "${args[@]}"');
    expect(step).toContain('[ -n "$FORCE" ] && args+=(--force)');
    expect(step.slice(step.indexOf('run: |'))).not.toContain('inputs.');
  });

  it('tests the festival data files it just wrote, with test files that exist', () => {
    const files = [...uncommented(stepBody(yml, 'Test')).matchAll(/tests\/[\w./-]+\.test\.ts/g)].map((m) => m[0]);
    expect(files).toEqual(suite.testFiles);
    for (const f of files) expect(existsSync(path.join(REPO, f)), f).toBe(true);
  });

  it('commits and reads only its event’s file, as the gate expects', () => {
    const paths = [...yml.matchAll(/\bdata\/[\w./-]+\.json/g)].map((m) => m[0]);
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) expect(p, p).toBe(suite.file);
    const commit = stepBody(yml, 'Commit the data that changed');
    expect(commit).toContain(suite.commit);
    expect(commit).toContain('process.stdout.write(`${finals} of ${f.games.length} games final`)');
  });

  it('pushes with a rebase, three tries, undoing a failed rebase between them', () => {
    const push = stepBody(yml, 'Push');
    expect(push).toContain('for i in 1 2 3; do');
    expect(push).toContain('git pull --rebase --autostash origin "${GITHUB_REF_NAME}" && git push origin "HEAD:${GITHUB_REF_NAME}"');
    expect(push).toContain('git rebase --abort');
  });
});
