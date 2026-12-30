/**
 * The NITQ season's refresh (update-data-nitq.yml, DESIGN §49.8): every game day of the season's sites still to come
 * when it was written (Dec 19 on), every 10 minutes from 9:09 AM to 8:59 PM ET, clear of UTC hour 13; one daily run
 * that reads every site in its window and USA Field Hockey's lists; a window that is the sites' refresh windows end to
 * end; a change check that asks only the sites playing; and a fetch whose failure still commits what it read.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { FESTIVAL_EVENTS } from '../../../src/domain/tournaments/live-events';
import { NITQ_SEASON } from '../../../src/domain/tournaments/nitq-season';
import { lastUpdatedUrl } from '../../../src/ingest/sources/tourneymachine/requests';
import { hoursOf } from '../../support/cron';
import { REPO } from '../../support/helpers';
import { fakeCommands, runShell, scratchDir } from '../../support/shell';
import { cronLines, ifOf, readWorkflow, runBlock, stepBody, stepNames, uncommented } from '../../support/workflow';

const yml = readWorkflow('update-data-nitq.yml');

describe('the NITQ season refresh (update-data-nitq.yml)', () => {
  const gate = stepBody(yml, 'Season window');
  const check = stepBody(yml, 'Upstream change check');
  const crons = cronLines(yml);
  const DAILY = '17 11 * 12,1 *';
  const day = (d: string, add = 0) => new Date(Date.parse(`${d}T00:00:00Z`) + add * 86_400_000).toISOString().slice(0, 10);

  /** Each [month, day] a cron line fires on in the hours given, from its day-of-month and month fields. */
  function firesOn(hours: (h: number) => boolean): Set<string> {
    const out = new Set<string>();
    for (const c of crons.filter((x) => x !== DAILY)) {
      if (![...hoursOf(c)].some(hours)) continue;
      const [, , dom, month] = c.split(' ');
      for (const d of dom!.split(',')) out.add(`${month}-${d}`);
    }
    return out;
  }
  /** The season's game days from Dec 19 on, as `month-day`, shifted by `add` days. */
  function gameDays(add: number): Set<string> {
    const out = new Set<string>();
    for (const s of NITQ_SEASON.sites.filter((x) => x.endDate >= '2026-12-19')) {
      for (let d = s.startDate; d <= s.endDate; d = day(d, 1)) {
        const shifted = day(d, add);
        out.add(`${Number(shifted.slice(5, 7))}-${Number(shifted.slice(8, 10))}`);
      }
    }
    return out;
  }

  it('runs every 10 minutes, 9:09 AM to 8:59 PM ET, on every game day of the season from Dec 19, and once a day', () => {
    expect(crons).toContain(DAILY);
    for (const c of crons.filter((x) => x !== DAILY)) expect(c.split(' ')[0], c).toBe('9,19,29,39,49,59');
    expect(firesOn((h) => h >= 14 && h <= 23)).toEqual(gameDays(0));
    expect(firesOn((h) => h <= 1)).toEqual(gameDays(1));
    for (const c of crons) expect([...hoursOf(c)], c).not.toContain(13);
  });

  it('holds its window to the sites’ refresh windows, end to end (src/domain/tournaments/nitq-season.ts nitqSiteActive)', () => {
    const first = NITQ_SEASON.sites.map((s) => s.startDate).sort()[0]!;
    const last = NITQ_SEASON.sites.map((s) => s.endDate).sort().at(-1)!;
    expect(gate).toContain(`SEASON_FIRST: '${day(first, -14)}'`);
    expect(gate).toContain(`SEASON_LAST: '${day(last, 1)}'`);
    expect(gate).toContain(`DAILY_CRON: '${DAILY}'`);
  });

  /** A step's shell beside stand-in commands: it always succeeds, whatever the commands do. */
  function runStep(step: string, commands: Record<string, string>, env: Record<string, string>) {
    const r = runShell(runBlock(step), { bin: fakeCommands(scratchDir(), commands), env });
    expect(r.status, r.stderr).toBe(0);
    return r;
  }

  function runGate(today: string, opts: { force?: string; schedule?: string; daily?: string } = {}): string {
    return runStep(gate, { date: `echo ${today}` }, {
      SEASON_FIRST: /SEASON_FIRST: '([^']+)'/.exec(gate)![1]!,
      SEASON_LAST: /SEASON_LAST: '([^']+)'/.exec(gate)![1]!,
      DAILY_CRON: DAILY,
      SCHEDULE: opts.schedule ?? crons[0]!,
      FORCE: opts.force ?? '',
      DAILY: opts.daily ?? 'false',
    }).output;
  }

  it('runs in the season and not outside it, unless forced; the daily cron and a manual run read everything, unless told not to', () => {
    expect(runGate('2026-11-28')).toBe('in_window=true\ndaily=false');
    expect(runGate('2027-01-19')).toBe('in_window=true\ndaily=false');
    expect(runGate('2026-11-27')).toBe('in_window=false\ndaily=false');
    expect(runGate('2027-01-20')).toBe('in_window=false\ndaily=false');
    expect(runGate('2027-12-19')).toBe('in_window=false\ndaily=false');
    expect(runGate('2027-12-19', { force: '1' })).toBe('in_window=true\ndaily=true');
    expect(runGate('2027-01-05', { schedule: DAILY })).toBe('in_window=true\ndaily=true');
    // A manual run's `daily` is on unless it is turned off, as the refresh timer does on a game day; a scheduled run has none.
    expect(runGate('2027-01-05', { schedule: '', daily: 'true' })).toBe('in_window=true\ndaily=true');
    expect(runGate('2027-01-05', { schedule: '', daily: 'false' })).toBe('in_window=true\ndaily=false');
    expect(gate).toContain("DAILY: ${{ github.event_name == 'workflow_dispatch' && inputs.daily }}");
    expect(yml).toMatch(/^ {6}daily:\n {8}description: .+\n {8}type: boolean\n {8}default: true$/m);
    expect(gate.slice(gate.indexOf('run: |'))).not.toContain('inputs.');
  });

  const site = (id: string, start: string, end: string, version: string) => ({ tournament: { id, startDate: start, endDate: end }, sourceVersion: version });
  const FILE = JSON.stringify({
    sites: {
      collegeville: site('hcol', '2026-12-12', '2026-12-13', 'v6_12/13/2026 8:00:00 PM'),
      brighton: site('hbri', '2026-12-19', '2026-12-20', 'v6_12/20/2026 9:27:40 PM'),
      ithaca: site('hith', '2026-12-19', '2026-12-20', 'v6_12/20/2026 6:01:02 PM'),
      downingtown: site('hdow', '2026-12-27', '2026-12-27', 'v6_12/20/2026 1:00:00 PM'),
    },
  });

  /**
   * The change check on `today`, against a contents API giving `committed` and TourneyMachine giving `stamps` (id →
   * body).
   */
  function runCheck(today: string, committed: string | null, stamps: Record<string, string | null>) {
    const cases = Object.entries(stamps)
      .map(([id, body]) => `*IDTournament=${id}) ${body === null ? 'exit 22' : `printf '%s' '${body}'`};;`)
      .join('\n');
    const commands = {
      date: `if [ "$*" = "-d yesterday +%F" ]; then echo ${day(today, -1)}; else echo ${today}; fi`,
      curl: `echo "curl $*" >> "$CALLS"\nurl="\${@: -1}"\ncase "$url" in\n${cases}\n*) exit 22;;\nesac`,
      gh: `echo "gh $*" >> "$CALLS"\n[ "$GH_FAIL" = 1 ] && exit 1\nprintf '%s' "$GH_BODY"`,
    };
    return runStep(check, commands, {
      GH_FAIL: committed === null ? '1' : '',
      GH_BODY: committed ?? '',
      GITHUB_SERVER_URL: 'https://github.com',
      GITHUB_REPOSITORY: 'owner/repo',
      GITHUB_REF_NAME: 'main',
    });
  }
  const body = (v: string) => JSON.stringify(v).replaceAll('/', '\\/');

  it('asks only the sites playing today or yesterday, and skips when every one is unchanged', () => {
    const same = { hbri: body('v6_12/20/2026 9:27:40 PM'), hith: body('v6_12/20/2026 6:01:02 PM') };
    const r = runCheck('2026-12-20', FILE, same);
    expect(r.output).toBe('changed=false');
    const asked = r.calls.filter((c) => c.startsWith('curl ')).map((c) => /IDTournament=(\w+)/.exec(c)![1]);
    expect(asked).toEqual(['hbri', 'hith']);
    expect(r.calls.find((c) => c.startsWith('curl '))).toContain(lastUpdatedUrl('hbri'));
    expect(r.calls.find((c) => c.startsWith('curl '))).toMatch(/-A scvalfh\/1\.0 \(.*unofficial fan site; \+https:\/\/github\.com\/owner\/repo;/);
    expect(r.calls.find((c) => c.startsWith('gh '))).toContain('repos/owner/repo/contents/data/field-hockey/nitq.json?ref=main');
    // The day after a site, its late scores still count; two days after, nothing plays.
    expect(runCheck('2026-12-21', FILE, same).output).toBe('changed=false');
    const quiet = runCheck('2026-12-23', FILE, {});
    expect(quiet.output).toBe('changed=false');
    expect(quiet.calls.filter((c) => c.startsWith('curl '))).toEqual([]);
  });

  it('refreshes when a playing site moved, or on any failure', () => {
    expect(runCheck('2026-12-20', FILE, { hbri: body('v6_12/20/2026 9:27:40 PM'), hith: body('v6_12/20/2026 7:00:00 PM') }).output).toBe('changed=true');
    expect(runCheck('2026-12-20', FILE, { hbri: body('v6_12/20/2026 9:27:40 PM'), hith: null }).output).toBe('changed=true');
    expect(runCheck('2026-12-20', FILE, { hbri: '<html>busy</html>', hith: body('v6_12/20/2026 6:01:02 PM') }).output).toBe('changed=true');
    expect(runCheck('2026-12-20', null, {}).output).toBe('changed=true');
    expect(runCheck('2026-12-20', 'not json', {}).output).toBe('changed=true');
    expect(check).toContain('continue-on-error: true');
    expect(check).toContain("if: steps.check.outputs.in_window == 'true' && steps.check.outputs.daily != 'true'");
  });

  it('looks before it checks anything out, and refreshes only in the season with a changed (or unknown) site', () => {
    const [first, second, ...rest] = stepNames(yml);
    expect([first, second]).toEqual(['Season window', 'Upstream change check']);
    for (const step of [gate, check]) expect(step).not.toMatch(/uses: |pnpm/);
    const go = "steps.check.outputs.in_window == 'true' && steps.upstream.outputs.changed != 'false'";
    // What follows the commit or the read asks how that one went, and both are among the others.
    const later = rest.filter((name) => /^steps\.(commit\.outputs\.changed == 'true'|fetch\.outcome == 'failure')/.test(ifOf(yml, name)));
    expect(later).toEqual(['Push', 'Start the deploy', 'Fail on a site that could not be read']);
    for (const name of rest.filter((n) => !later.includes(n))) expect(ifOf(yml, name), name).toContain(go);
    expect(uncommented(yml).match(/^ {4}runs-on: /gm)).toHaveLength(1);
    expect(stepBody(yml, 'Check out')).toContain('ref: ${{ github.ref_name }}');
  });

  it('fetches with --official on the daily run and --force on a forced one, through env, and fails the job last when a site failed', () => {
    const step = stepBody(yml, 'Fetch the season');
    expect(step).toContain('pnpm fetch-nitq "${args[@]}"');
    expect(step).toContain('[ "$DAILY" = true ] && args+=(--official)');
    expect(step).toContain('[ -n "$FORCE" ] && args+=(--force)');
    expect(step).toContain('continue-on-error: true');
    expect(step.slice(step.indexOf('run: |'))).not.toContain('inputs.');
    const fail = stepBody(yml, 'Fail on a site that could not be read');
    expect(fail).toContain("if: steps.fetch.outcome == 'failure'");
    expect(yml.indexOf('- name: Push\n')).toBeLessThan(yml.indexOf('- name: Fail on a site that could not be read\n'));
  });

  it('tests the season’s files with test files that exist, and commits both files under its prefix', () => {
    const files = [...stepBody(yml, 'Test').matchAll(/tests\/[\w./-]+\.test\.ts/g)].map((m) => m[0]);
    expect(files).toContain('tests/data/nitq-file.test.ts');
    for (const f of files) expect(existsSync(path.join(REPO, f)), f).toBe(true);
    const commit = stepBody(yml, 'Commit the data that changed');
    expect(commit).toContain('git add data/field-hockey/nitq.json data/field-hockey/nitq-qualified.json');
    expect(commit).toContain(`git commit -m "${FESTIVAL_EVENTS.nitq.commitPrefix} \${DAY} · \${SUMMARY}"`);
    const push = stepBody(yml, 'Push');
    expect(push).toContain('for i in 1 2 3; do');
    expect(push).toContain('git rebase --abort');
  });
});
