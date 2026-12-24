/**
 * scripts/checks/roster-drift.ts and the loaders' roster drift (src/domain/players/roster-drift.ts): a curated record the rosters no
 * longer support is left out and reported, and `--base` tells a refresh's drift (the record is as the base branch has
 * it: a warning) from a change's own (the record is new or edited: a failure).
 *
 * The site reads the rosters `pnpm build-players` publishes (data/<sport>/team-rosters.json), which carry the overlay
 * records no MaxPreps row answers to (`unplaced`); each case here publishes them from changed files, as that build
 * would, and hands the result to the script through SCVAL_TEAM_ROSTERS.
 */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { publishTeamRosters } from '../../src/ingest/player-registry/registry-file';
import type { RosterDrift } from '../../src/domain/players/roster-drift';
import { formatTeamRosters } from '../../src/domain/players/team-rosters-schema';
import { countRosters, type Rosters } from '../../src/domain/players/roster-capture-schema';
import { type RosterEnrichment } from '../../src/domain/players/roster-overlay-schema';
import { REPO, runScript } from '../support/helpers';

const DIR = path.join(REPO, 'data', 'field-hockey');
const rosters = JSON.parse(readFileSync(path.join(DIR, 'rosters.json'), 'utf8')) as Rosters;
const enrichment = JSON.parse(readFileSync(path.join(DIR, 'rosters-enrichment.json'), 'utf8')) as RosterEnrichment;

/** A team whose overlay has a record, and that record's player. */
const team = enrichment.teams.find((t) => t.players.length > 0)!;
const player = team.players[0];

/**
 * The files a run reads in place of the committed ones: the rosters `pnpm build-players` would publish from `files`
 * (one registry build, which takes seconds: a case that runs the script twice prepares once), and the overlay.
 */
function prepare(files: { rosters?: Rosters; enrichment?: RosterEnrichment }): NodeJS.ProcessEnv {
  const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-drift-'));
  const env: NodeJS.ProcessEnv = { ...process.env, SCVAL_SPORT: 'field-hockey' };
  const built = publishTeamRosters(REPO, 'field-hockey', 'tests/scripts/roster-drift.test.ts', {
    ...(files.rosters ? { 'data/field-hockey/rosters.json': files.rosters } : {}),
    ...(files.enrichment ? { 'data/field-hockey/rosters-enrichment.json': files.enrichment } : {}),
  });
  env.SCVAL_TEAM_ROSTERS = path.join(dir, 'team-rosters.json');
  writeFileSync(env.SCVAL_TEAM_ROSTERS, formatTeamRosters(built));
  if (files.enrichment) {
    env.SCVAL_ROSTERS_ENRICHMENT = path.join(dir, 'enrichment.json');
    writeFileSync(env.SCVAL_ROSTERS_ENRICHMENT, JSON.stringify(files.enrichment));
  }
  return env;
}

const drift = (args: string[], env: NodeJS.ProcessEnv) => runScript('scripts/checks/roster-drift.ts', args, { env });

/** The committed rosters with `player`'s row gone from `team`, as a coach dropping her would leave them. */
function withoutPlayer(): Rosters {
  const r = structuredClone(rosters);
  const t = r.teams.find((x) => x.slug === team.slug)!;
  t.players = t.players.filter((p) => p.athleteId !== player.athleteId);
  r.counts = countRosters(r.teams);
  return r;
}

describe('roster drift', () => {
  /** The rosters a refresh would leave: `player`'s row gone. Built once, for the two cases that read it. */
  let dropped: NodeJS.ProcessEnv | undefined;
  const afterRefresh = () => (dropped ??= prepare({ rosters: withoutPlayer() }));

  it('leaves a record out, and reports it, when its player leaves the roster: the load does not fail', () => {
    const run = drift(['--json'], afterRefresh());
    expect(run.status, run.output).toBe(0);
    const found = (JSON.parse(run.stdout.trim().split('\n').at(-1)!) as RosterDrift[]).filter((d) => d.file === 'rosters-enrichment');
    expect(found).toContainEqual({
      file: 'rosters-enrichment',
      teamSlug: team.slug,
      who: player.fullName,
      key: player.athleteId,
      what: `athleteId ${player.athleteId} is not a MaxPreps row of this team`,
      leftOut: 'record',
    });
  });

  it('with --base, only warns about drift on a record the base branch has as it is (a refresh made it)', () => {
    const run = drift(['--github', '--base', 'HEAD'], afterRefresh());
    expect(run.status, run.output).toBe(0);
    expect(run.stdout).toContain(`::warning title=Roster drift (field-hockey)::field-hockey rosters-enrichment: ${team.slug} / ${player.fullName}`);
    expect(run.stdout).not.toContain('::error');
  });

  it('with --base, fails on drift on a record the change added (a mistyped athleteId)', () => {
    const e = structuredClone(enrichment);
    e.teams.find((t) => t.slug === team.slug)!.players.push({
      athleteId: '00000000-0000-0000-0000-000000000000', fullName: player.fullName, sourceName: 'Typo', level: null, levelSource: null,
      grade: null, positions: null, jersey: null, height: null, conflicts: [], note: null,
    });
    const changed = prepare({ enrichment: e });
    const run = drift(['--github', '--base', 'HEAD'], changed);
    expect(run.status, run.output).toBe(1);
    expect(run.stdout).toContain('::error title=Roster drift (field-hockey)::');
    expect(run.stdout).toContain('athleteId 00000000-0000-0000-0000-000000000000 is not a MaxPreps row of this team');
    expect(run.stdout).toContain('this change made it');
    // --json prints the same drift, and still fails on it.
    const json = drift(['--json', '--base', 'HEAD'], changed);
    expect(json.status, json.output).toBe(1);
    expect((JSON.parse(json.stdout.trim().split('\n').at(-1)!) as RosterDrift[]).some((d) => d.key === '00000000-0000-0000-0000-000000000000')).toBe(true);
  });
});
