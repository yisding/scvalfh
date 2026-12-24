/**
 * The variant overlays (tests/fixtures/corpus/variants/, DATA-SOURCES §5.5) through the whole step sequence with the real
 * official (steps/official-step.ts) and si.com (steps/sblive-step.ts) steps, in process. Each variant names one defect: the run
 * never aborts, the league the defect is in takes the state named here, and every other league it fetched stays
 * fresh. What each guard publishes for its league (the reasons, the carried games, the source rows) is tested with
 * stand-in steps in guards.test.ts and run.test.ts; the two variants only the real steps can decide are followed
 * further here: mcal-postseason (the league's cut-off, the official match and si.com's fill together) and
 * bval-revised (the official schedule's revision check).
 *
 * The corpus's manifest names four leagues, so every league added since is frozen "not fetched in this run".
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import { stepOfficial } from '../../../src/ingest/pipeline/steps/official-step';
import { stepSblive } from '../../../src/ingest/pipeline/steps/sblive-step';
import { loadSnapshot } from '../../../src/domain/snapshot/snapshot-load';
import type { Game } from '../../../src/model/game';
import type { LeagueHealth } from '../../../src/model/run-report';
import type { LeagueId } from '../../../src/model/ids';
import type { Snapshot } from '../../../src/model/snapshot';
import { variantDir } from '../../support/helpers';
import { snapshotOf, type RunCorpusOptions } from '../../pipeline/support/run-corpus';

const STEPS = { official: stepOfficial, sblive: stepSblive };
const run = (opts: RunCorpusOptions) => snapshotOf({ steps: STEPS, ...opts });

/** The corpus with no variant: "the last update" of the cases that need one. */
let clean: Snapshot;
beforeAll(async () => {
  clean = (await run({})).snapshot;
});

function health(s: Snapshot, id: LeagueId): LeagueHealth {
  const h = s.leagueHealth.find((x) => x.leagueId === id);
  if (!h) throw new Error(`src/ingest/pipeline/steps/standings-step.ts: no LeagueHealth row for ${id}`);
  return h;
}

/** Contest ids of the games whose two sides are both teams of `league`. */
function intraLeague(s: Snapshot, league: LeagueId): string[] {
  const ids = new Set(s.teams.filter((t) => t.league === league).map((t) => t.id));
  const both = (g: Game) => ids.has(g.home.teamId ?? '') && ids.has(g.away.teamId ?? '');
  return s.games.filter(both).map((g) => g.contestId).sort();
}

describe('one defect, one league: the others stay fresh and the run publishes', () => {
  type Previous = 'none' | 'the clean run' | 'the variant’s own';
  const NO_VARIANT = 'no variant';
  const CASES: ReadonlyArray<[variant: string, previous: Previous, league: LeagueId | 'every league', state: LeagueHealth['state']]> = [
    [NO_VARIANT, 'none', 'every league', 'fresh'],
    ['pcal-standings-empty', 'none', 'pcal', 'partial'],
    ['pcal-standings-empty', 'the clean run', 'pcal', 'partial'],
    ['bval-meta-wrong-season', 'none', 'bval', 'frozen'],
    ['bval-meta-wrong-season', 'the clean run', 'bval', 'frozen'],
    ['leland-feed-503', 'the clean run', 'bval', 'partial'],
    ['finals-regression', 'the variant’s own', 'bval', 'frozen'],
    ['bval-revised', 'none', 'bval', 'partial'],
    ['mcal-postseason', 'none', 'mcal', 'partial'],
  ];

  it.each(CASES)('%s (previous: %s): %s %s', async (variant, from, league, state) => {
    const previous =
      from === 'none' ? null
      : from === 'the clean run' ? clean
      : loadSnapshot(JSON.parse(readFileSync(path.join(variantDir(variant), 'previous-snapshot.json'), 'utf8')) as unknown);
    const { snapshot, run: ran } = await run({ variants: variant === NO_VARIANT ? [] : [variant], previous });
    const fetched = new Set<string>(ran.args.leagues ?? []);
    expect(fetched.size).toBeGreaterThan(1);
    for (const h of snapshot.leagueHealth) {
      const expected = h.leagueId === league ? state : fetched.has(h.leagueId) ? 'fresh' : 'frozen';
      expect(h.state, `${h.leagueId}: ${h.reasons.join(' ')}`).toBe(expected);
    }
    // The other leagues publish exactly the games the clean run publishes. The league with the defect publishes its
    // games too, unless it is frozen with no last update to show.
    for (const id of [...fetched] as LeagueId[]) {
      if (id !== league) expect(intraLeague(snapshot, id), `${id} untouched`).toEqual(intraLeague(clean, id));
      else if (state === 'frozen' && previous === null) expect(intraLeague(snapshot, id), id).toEqual([]);
      else expect(intraLeague(snapshot, id).length, id).toBeGreaterThan(0);
    }
  });
});

describe('mcal-postseason: tournament games after Oct 22 and a league game MaxPreps moved to Oct 23', () => {
  const MOVED = 'dad1ea0d-8dd3-4c55-ba33-368d449b9de6';
  const FIXTURE = 'marin-county:2026-10-22:university-sf@redwood';

  function mcalSbliveGames(s: Snapshot): string[] {
    const mcal = new Set(s.teams.filter((t) => t.league === 'mcal').map((t) => t.id));
    return s.games
      .filter((g) => g.contestId.startsWith('sblive:') && (mcal.has(g.home.teamId ?? '') || mcal.has(g.away.teamId ?? '')))
      .map((g) => g.contestId);
  }

  function universityRedwood(s: Snapshot): Game[] {
    const slugs = new Set(['university-sf', 'redwood']);
    return s.games.filter(
      (g) => slugs.has(g.home.slug ?? '') && slugs.has(g.away.slug ?? '') && g.dateKey >= '2026-10-15' && g.dateKey <= '2026-10-29',
    );
  }

  it('on the corpus date: no si.com MCAL game; the late games are tournament play; the moved game is reported once', async () => {
    const { snapshot } = await run({ variants: ['mcal-postseason'] });
    expect(mcalSbliveGames(snapshot), 'src/ingest/crosscheck/backfill.ts: MCAL sblive: games').toEqual([]);
    // The only si.com games anywhere are the two accepted PCAL fills (§7.9).
    expect(snapshot.games.filter((g) => g.contestId.startsWith('sblive:')).map((g) => g.contestId).sort(), 'src/ingest/crosscheck/backfill.ts').toEqual([
      'sblive:6541425',
      'sblive:6543072',
    ]);
    // Every late MCAL contest (the variant's four synthetic finals and the moved game) is tournament play and counts for nothing.
    const late = snapshot.games.filter((g) => g.contestId.startsWith('f0c0ffee-') || g.contestId === MOVED);
    expect(late.map((g) => [g.postseason?.kind, g.countsFor]), 'src/domain/games/classify.ts: late games').toEqual(late.map(() => ['mcal-tournament', null]));
    expect(late.map((g) => g.postseason?.via).sort(), 'src/domain/games/classify.ts: how each was told').toEqual(
      ['contest-type-4', 'contest-type-4', 'league-postseason-window', 'league-postseason-window', 'league-postseason-window'],
    );
    const moved = universityRedwood(snapshot);
    expect(moved.map((g) => `${g.contestId} ${g.dateKey} ${g.postseason?.via}`), 'src/domain/games/classify.ts: moved game').toEqual([
      `${MOVED} 2026-10-23 league-postseason-window`,
    ]);
    expect(
      (snapshot.officialFixtures ?? []).filter((f) => f.division === 'marin-county').map((f) => f.id),
      'src/ingest/official/match.ts: the Oct 22 fixture stays unmatched',
    ).toEqual([FIXTURE]);
    expect(health(snapshot, 'mcal').reasons, 'src/ingest/official/match.ts: MCAL late-game warning').toEqual([
      "An MCAL contest between San Francisco University and Redwood on Fri Oct 23 is after the league's Oct 22 cut-off, so it is treated as tournament play. If it is the rescheduled league game from Thu Oct 22, add its contest id to LEAGUES.mcal.rules.leagueGameOverrides.",
    ]);
  });

  it('after Oct 22, with si.com carrying the moved game as a Final: still no fill (MaxPreps has the contest)', async () => {
    const { snapshot } = await run({ variants: ['mcal-postseason'], fetchedAt: '2026-10-24T15:00:00.000Z' });
    expect(mcalSbliveGames(snapshot), 'src/ingest/crosscheck/backfill.ts: D2 rule 2 never fills when a MaxPreps contest of the pair exists').toEqual([]);
    expect(universityRedwood(snapshot).map((g) => g.contestId), 'src/ingest/crosscheck/backfill.ts: not duplicated').toEqual([MOVED]);
    const read = snapshot.sources.find((s) => s.kind === 'sblive-scoreboard' && s.url.endsWith('date=2026-10-23'));
    expect(read?.status, 'src/ingest/pipeline/steps/sblive-step.ts: the Oct 23 scoreboard was read').toBe('ok');
    const row = snapshot.sbliveCrossCheck?.sbliveOnlyScored.find((r) => r.contestId === MOVED);
    expect(row?.note, 'src/ingest/crosscheck/backfill.ts: the "MaxPreps has this game" row').toMatch(
      new RegExp(`^MaxPreps has this game \\(${MOVED}\\) but it is not counted: `),
    );
    expect(
      (snapshot.sbliveCrossCheck?.backfilled ?? []).filter((b) => b.dateKey >= '2026-10-15'),
      'src/ingest/crosscheck/backfill.ts: no late fill',
    ).toEqual([]);
  });
});

describe('bval-revised: BVAL revised the Mt. Hamilton schedule after our copy', () => {
  it('keeps the bundled fixtures and the same BVAL games, and marks the division’s check revised', async () => {
    const { snapshot } = await run({ variants: ['bval-revised'] });
    const bval = health(snapshot, 'bval');
    expect(bval.reasons, 'src/ingest/pipeline/steps/official-step.ts: reason').toEqual([
      'BVAL revised the Mt. Hamilton schedule after our copy (revised 9/20/26); official dates may be out of date.',
    ]);
    expect(
      bval.divisions.map((d) => `${d.divisionId} revised ${d.official?.revisedUpstream}`),
      'src/ingest/pipeline/steps/official-step.ts: DivisionHealth.official',
    ).toEqual(['mt-hamilton revised true', 'santa-teresa revised false']);
    const matched = (s: Snapshot) => health(s, 'bval').divisions.map((d) => d.official?.matched);
    expect(matched(snapshot), 'src/ingest/official/match.ts: the bundled fixtures still match').toEqual(matched(clean));
    expect(intraLeague(snapshot, 'bval'), 'src/ingest/official/match.ts: same BVAL games').toEqual(intraLeague(clean, 'bval'));
  });
});
