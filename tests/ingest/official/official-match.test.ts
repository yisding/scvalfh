/**
 * src/ingest/official/match.ts and src/ingest/pipeline/steps/official-step.ts (SPEC §7.8).
 *
 *  - the two-phase matcher on the all-2026-10-02 corpus (43 raw schedules normalized with
 *    src/ingest/sources/maxpreps/games.ts, classified with src/domain/games/classify.ts): BVAL 60/60, PCAL 34/42 with the CAT/STE
 *    and MON/CAR legs uncrossed and every moved leg 1-13 days, MCAL 72/72;
 *  - pass 3 assigns globally by smallest |Δdays|;
 *  - postseason and excludeContestTypes contests are never candidates (the published ct-2 reason);
 *  - the MCAL after-the-cut-off reason; classificationNote only when postseasonTag is null;
 *  - the legacy matcher reproduces the Stage-0 SCVAL officialStamps exactly, and its rules one by one on
 *    De Anza fixtures;
 *  - decideOfficialMatches (cross-game) and applyOfficialDecision (per game), the two halves matchOfficialFixtures
 *    composes: which contests are stamped and by which pass, the notes, and that decide changes no input game;
 *  - the MCAL officialChanges hash re-derived from the captured Schedir.htm equals config;
 *  - stepOfficial over the corpus: revision/changes checks, SCVAL carry, a failed bundle.
 */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { classifyGames, postseasonTag } from '../../../src/domain/games/classify';
import { EXCLUSIONS } from '../../../src/domain/corrections/ledger';
import { LEAGUES, getLeague } from '../../../src/catalog/leagues/leagues';
import { normalizeGames } from '../../../src/ingest/sources/maxpreps/games';
import { applyExclusions } from '../../../src/ingest/claims/exclusions';
import {
  applyOfficialDecision,
  decideOfficialMatches,
  matchOfficialFixtures,
  officialDecisionOf,
  type MatchOptions,
  type MatchResult,
} from '../../../src/ingest/official/match';
import { loadBundledFixtures } from '../../../src/ingest/official/official-schema';
import { officialDocumentOf } from '../../../src/catalog/leagues/official-documents';
import { officialChangesCellText, officialChangesHash, sha256Hex } from '../../../src/ingest/official/validate';
import {
  FixtureMissing,
  TransportError,
  resourcePath,
  type ResourceKey,
  type RunContext,
  type Transport,
} from '../../../src/ingest/pipeline/contract';
import { isExcludedFor, stepOfficial } from '../../../src/ingest/pipeline/steps/official-step';
import { ScheduleResponseSchema } from '../../../src/ingest/sources/maxpreps/payload';
import { parseSchedulePdfText } from '../../../src/ingest/sources/scval/schedule-grid';
import type { Game, OfficialFixture, OfficialStamp } from '../../../src/model/game';
import type { LeagueId } from '../../../src/model/ids';
import type { LeagueRunState, SourceStatus } from '../../../src/model/run-report';
import type { Snapshot } from '../../../src/model/snapshot';
import { REPO, allScheduleRows, corpusDir, game } from '../../support/helpers';
import { testRunArgs } from '../../pipeline/support/run-args';

/** Lets one test break a bundle at load (the step's validation-failure path). */
const breakBundle = vi.hoisted(() => ({ league: null as string | null }));
vi.mock('../../../src/ingest/official/official-schema', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../../../src/ingest/official/official-schema')>();
  return {
    ...mod,
    loadBundledFixtures: (league: string, root?: string) => {
      const fixtures = mod.loadBundledFixtures(league, root);
      return breakBundle.league === league ? fixtures.slice(1) : fixtures;
    },
  };
});

const CORPUS = corpusDir('all-2026-10-02');
const FETCHED_AT = '2026-10-02T15:00:00.000Z';
const TODAY = '2026-10-02';

function corpusGames(): Game[] {
  const dir = path.join(CORPUS, 'maxpreps', 'schedule');
  const rows = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => ScheduleResponseSchema.parse(JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as unknown).data);
  return applyExclusions(normalizeGames(rows, { fetchedAt: FETCHED_AT }).games, EXCLUSIONS).games;
}

/** The Stage-0 SCVAL corpus (2026-09-29) and the fixtures of the two grid PDFs captured with it. */
function scvalCorpus(): { games: Game[]; fixtures: OfficialFixture[] } {
  const games = normalizeGames(allScheduleRows(), { fetchedAt: '2026-09-29T15:00:00.000Z' }).games;
  const scvalFix = path.join(REPO, 'tests', 'fixtures', 'scval');
  const fixtures = [
    ...parseSchedulePdfText(readFileSync(path.join(scvalFix, 'da-pdftotext.txt'), 'utf8'), 'de-anza').fixtures,
    ...parseSchedulePdfText(readFileSync(path.join(scvalFix, 'ec-pdftotext.txt'), 'utf8'), 'el-camino').fixtures,
  ];
  return { games, fixtures };
}

const optionsFor = (league: LeagueId, today: string | undefined = TODAY): MatchOptions => ({
  matcher: getLeague(league).rules.matcher,
  isExcluded: isExcludedFor(getLeague(league)),
  rescheduleWindowDays: 14,
  ...(today !== undefined ? { today } : {}),
});

const days = (a: string, b: string) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;

// ---------------------------------------------------------------- the corpus

describe('two-phase matcher on the all-2026-10-02 corpus', () => {
  const base = corpusGames();
  const results = new Map<LeagueId, MatchResult>();
  let games = base;
  for (const league of ['bval', 'pcal', 'mcal']) {
    const res = matchOfficialFixtures(games, loadBundledFixtures(league), optionsFor(league));
    results.set(league, res);
    games = res.games;
  }
  const byFixture = new Map(games.filter((g) => g.official).map((g) => [g.official!.fixtureId, g]));
  const classified = classifyGames(games);

  it('BVAL: 60/60, all on the official date; Prospect’s four contestType-1 legs carry the conflict and count', () => {
    const res = results.get('bval')!;
    expect(res.matched).toBe(60);
    expect(res.unmatched).toEqual([]);
    const stamped = games.filter((g) => g.official?.source === 'bval-docx');
    expect(stamped).toHaveLength(60);
    expect(stamped.every((g) => g.official!.pass === 'same-date' && g.official!.scheduledDate === g.dateKey)).toBe(true);
    const flagged = stamped.filter((g) => g.provenance.leagueFlagConflict).map((g) => g.contestId).sort();
    expect(flagged).toEqual([
      '258b9301-ddeb-48f1-a1ad-2b3d01e4ab7d', '6828777b-0c17-4afa-ae98-00fcc2e539be',
      'b369d96f-b201-4256-90e3-d743cab336dd', 'b3bfb653-7e3a-4cdb-a422-5bc1b833ea54',
    ]);
    for (const id of flagged) {
      const g = classified.find((x) => x.contestId === id)!;
      expect(g.isLeague).toBe(false);
      expect(g.countsFor).toBe('santa-teresa');
    }
  });

  it('PCAL: 34/42, the 8 absent fixtures unmatched, every moved leg 1-13 days from its grid date', () => {
    const res = results.get('pcal')!;
    expect(res.matched).toBe(34);
    expect(res.unmatched.map((f) => f.id)).toEqual([
      'pcal:2026-09-04:greenfield@santa-catalina',
      'pcal:2026-09-30:hollister@greenfield',
      'pcal:2026-10-06:santa-catalina@greenfield',
      'pcal:2026-10-13:santa-catalina@hollister',
      'pcal:2026-10-14:monterey@greenfield',
      'pcal:2026-10-22:monterey@hollister',
      'pcal:2026-10-26:santa-catalina@monterey',
      'pcal:2026-10-28:greenfield@hollister',
    ]);
    const moved = games.filter((g) => g.official?.source === 'pcal-pdf' && g.official.scheduledDate !== g.dateKey);
    expect(moved.length).toBeGreaterThan(0);
    for (const g of moved) {
      expect(g.official!.pass).toBe('rescheduled');
      const d = days(g.dateKey, g.official!.scheduledDate);
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(13);
    }
  });

  it('PCAL: the CAT/STE and MON/CAR legs are not crossed', () => {
    // Santa Catalina @ Stevenson (Sep 16) was played Sep 23; Stevenson @ Santa Catalina stays Oct 16.
    expect(byFixture.get('pcal:2026-09-16:santa-catalina@stevenson')?.dateKey).toBe('2026-09-23');
    expect(byFixture.get('pcal:2026-10-16:stevenson@santa-catalina')?.dateKey).toBe('2026-10-16');
    // Monterey @ Carmel (Sep 18) was played Oct 1; Carmel @ Monterey stays Oct 19.
    expect(byFixture.get('pcal:2026-09-18:monterey@carmel')?.dateKey).toBe('2026-10-01');
    expect(byFixture.get('pcal:2026-10-19:carmel@monterey')?.dateKey).toBe('2026-10-19');
  });

  it('MCAL: 72/72, the two MaxPreps date differences recorded as rescheduled', () => {
    const res = results.get('mcal')!;
    expect(res.matched).toBe(72);
    expect(res.unmatched).toEqual([]);
    const moved = games
      .filter((g) => g.official?.source === 'mcal-pdf' && g.official.scheduledDate !== g.dateKey)
      .map((g) => [g.official!.fixtureId, g.dateKey, g.official!.pass])
      .sort();
    expect(moved).toEqual([
      ['marin-county:2026-09-09:marin-catholic@archie-williams', '2026-09-16', 'rescheduled'],
      ['marin-county:2026-09-17:lick-wilmerding@convent-sacred-heart', '2026-09-16', 'rescheduled'],
    ]);
  });

  it('publishes no league reason and no classification note on the corpus', () => {
    for (const res of results.values()) expect(res.reasons).toEqual([]);
    expect(games.some((g) => g.provenance.classificationNote)).toBe(false);
  });

  it('counts exactly the stamped same-division games of the three leagues', () => {
    for (const division of ['mt-hamilton', 'santa-teresa', 'pcal', 'marin-county']) {
      const counted = classified.filter((g) => g.countsFor === division);
      expect(counted.every((g) => g.official?.division === division)).toBe(true);
      expect(counted.length).toBe(games.filter((g) => g.official?.division === division && postseasonTag(g) === null).length);
    }
  });
});

// ---------------------------------------------------------------- synthetic cases

const fx = (division: string, dateKey: string, away: string, home: string): OfficialFixture => {
  const league = LEAGUES.find((l) => l.divisions.some((d) => d.id === division))!;
  const source = officialDocumentOf(division).source;
  return {
    id: `${division}:${dateKey}:${away}@${home}`, league: league.id, division, dateKey, time: null,
    awayName: away, homeName: home, awaySlug: away, homeSlug: home, source,
  };
};

describe('two-phase matcher: pass 3 assigns globally by smallest |Δdays|', () => {
  it('gives a moved contest to the nearer fixture, not to an earlier unplayed one', () => {
    const early = fx('mt-hamilton', '2026-09-17', 'leigh', 'gilroy');
    const late = fx('mt-hamilton', '2026-10-06', 'gilroy', 'leigh');
    // 11 days after the early fixture, 8 before the late one: a fixture-order greedy pass would
    // hand it to the early fixture.
    const moved = game({ home: 'leigh', away: 'gilroy', hs: 2, as: 1, date: '2026-09-28', official: null });
    const res = matchOfficialFixtures([moved], [early, late], optionsFor('bval'));
    expect(res.games[0].official).toMatchObject({ fixtureId: late.id, pass: 'rescheduled', scheduledDate: '2026-10-06' });
    expect(res.unmatched.map((f) => f.id)).toEqual([early.id]);
  });

  it('assigns two moved contests to the two fixtures by distance', () => {
    const early = fx('mt-hamilton', '2026-09-17', 'leigh', 'gilroy');
    const late = fx('mt-hamilton', '2026-10-06', 'gilroy', 'leigh');
    const a = game({ home: 'gilroy', away: 'leigh', hs: 1, as: 1, date: '2026-09-24', official: null });
    const b = game({ home: 'leigh', away: 'gilroy', hs: 0, as: 1, date: '2026-10-08', official: null });
    const res = matchOfficialFixtures([b, a], [late, early], optionsFor('bval'));
    expect(res.matched).toBe(2);
    expect(res.games.find((g) => g.contestId === a.contestId)?.official?.fixtureId).toBe(early.id);
    expect(res.games.find((g) => g.contestId === b.contestId)?.official?.fixtureId).toBe(late.id);
  });

  it('breaks a distance tie by fixture date, then fixture id', () => {
    const f1 = fx('mt-hamilton', '2026-09-20', 'leigh', 'gilroy');
    const f2 = fx('mt-hamilton', '2026-09-30', 'gilroy', 'leigh');
    const g = game({ home: 'gilroy', away: 'leigh', hs: 1, as: 0, date: '2026-09-25', official: null });
    const res = matchOfficialFixtures([g], [f2, f1], optionsFor('bval'));
    expect(res.games[0].official?.fixtureId).toBe(f1.id);
  });

  it('matches same-date ordered first, then same-date swapped (host conflict published)', () => {
    const f = fx('mt-hamilton', '2026-09-17', 'leigh', 'gilroy');
    const swapped = game({ home: 'leigh', away: 'gilroy', hs: 1, as: 0, date: '2026-09-17', official: null });
    const res = matchOfficialFixtures([swapped], [f], optionsFor('bval'));
    expect(res.games[0].official?.pass).toBe('same-date-swapped');
    expect(res.games[0].provenance.hostConflict).toBe(
      'the official BVAL schedule has Gilroy hosting; MaxPreps has Leigh, and MaxPreps is the only source of the two that states home and away.',
    );
  });
});

describe('two-phase matcher: excluded contests are never candidates', () => {
  it('never lets a contestType-2 contest consume a fixture, and publishes the league reason', () => {
    const f = fx('mt-hamilton', '2026-09-17', 'leigh', 'gilroy');
    const neutral = game({
      home: 'gilroy', away: 'leigh', hs: 2, as: 0, date: '2026-09-17', league: false,
      contestTypes: { home: 2, away: 2 }, official: null,
    });
    const res = matchOfficialFixtures([neutral], [f], optionsFor('bval'));
    expect(res.matched).toBe(0);
    expect(res.unmatched.map((x) => x.id)).toEqual([f.id]);
    expect(res.games[0].official).toBeUndefined();
    expect(res.reasons).toEqual([
      'MaxPreps marks Leigh v Gilroy on Thu Sep 17 as a tournament/neutral game (contestType 2), so it is not counted; the official BVAL schedule lists it as a league game.',
    ]);
    // It IS on the official schedule, so it does not get the "not on the schedule" note.
    expect(res.games[0].provenance.classificationNote).toBeUndefined();
    expect(classifyGames(res.games)[0].countsFor).toBeNull();
  });

  it('gives that reason only for a fixture dated before today', () => {
    const f = fx('mt-hamilton', '2026-10-13', 'leland', 'gilroy');
    const neutral = game({
      home: 'gilroy', away: 'leland', date: '2026-10-13', league: false, contestTypes: { home: 2, away: 2 }, official: null,
    });
    expect(matchOfficialFixtures([neutral], [f], optionsFor('bval', '2026-10-02')).reasons).toEqual([]);
    expect(matchOfficialFixtures([neutral], [f], optionsFor('bval', '2026-10-14')).reasons).toHaveLength(1);
  });

  it('never lets a postseason (contestType 4) contest consume a fixture', () => {
    const f = fx('mt-hamilton', '2026-09-17', 'leigh', 'gilroy');
    const ccs = game({ home: 'gilroy', away: 'leigh', hs: 2, as: 0, date: '2026-09-17', contestTypes: { home: 4, away: 4 }, official: null });
    // Before the CCS quarterfinals MaxPreps' playoff flag alone is no CCS tag (src/domain/games/classify.ts rule 2's date gate),
    // so the row is untagged here; the matcher still excludes it by its contestType (BVAL excludes 2 and 4).
    expect(postseasonTag(ccs)).toBeNull();
    const res = matchOfficialFixtures([ccs], [f], optionsFor('bval'));
    expect(res.matched).toBe(0);
    expect(res.games[0].official).toBeUndefined();
  });

  it('publishes the MCAL after-the-cut-off reason when the only candidate is dated Oct 23 or later', () => {
    const f = loadBundledFixtures('mcal').find((x) => x.dateKey === '2026-10-22')!;
    expect(f).toBeDefined();
    const late = game({ home: f.homeSlug!, away: f.awaySlug!, hs: 1, as: 0, date: '2026-10-23', official: null });
    expect(postseasonTag(late)?.kind).toBe('mcal-tournament');
    const res = matchOfficialFixtures([late], [f], optionsFor('mcal'));
    expect(res.matched).toBe(0);
    expect(res.games[0].official).toBeUndefined();
    const away = game({ home: f.awaySlug!, away: f.homeSlug! }).home.name;
    const home = late.home.name;
    expect(res.reasons).toEqual([
      `An MCAL contest between ${away} and ${home} on Fri Oct 23 is after the league's Oct 22 cut-off, so it is treated as tournament play. If it is the rescheduled league game from Thu Oct 22, add its contest id to LEAGUES.mcal.rules.leagueGameOverrides.`,
    ]);
  });

  it('publishes nothing for a real MCAL tournament game (contestType 4) after the cut-off', () => {
    const f = loadBundledFixtures('mcal').find((x) => x.dateKey === '2026-10-22')!;
    const qf = game({ home: f.homeSlug!, away: f.awaySlug!, hs: 1, as: 0, date: '2026-10-26', contestTypes: { home: 4, away: 4 }, official: null });
    const res = matchOfficialFixtures([qf], [f], optionsFor('mcal'));
    expect(res.matched).toBe(0);
    expect(res.reasons).toEqual([]);
  });
});

describe('two-phase matcher: the classification note', () => {
  const legs = [fx('mt-hamilton', '2026-09-17', 'leigh', 'gilroy'), fx('mt-hamilton', '2026-10-06', 'gilroy', 'leigh')];
  const leg1 = game({ home: 'gilroy', away: 'leigh', hs: 1, as: 0, date: '2026-09-17', official: null });
  const leg2 = game({ home: 'leigh', away: 'gilroy', hs: 1, as: 0, date: '2026-10-06', official: null });

  it('marks a same-division final that matched no fixture', () => {
    const friendly = game({ home: 'leigh', away: 'gilroy', hs: 3, as: 0, date: '2026-08-28', league: false, official: null });
    const res = matchOfficialFixtures([leg1, leg2, friendly], legs, optionsFor('bval'));
    expect(res.matched).toBe(2);
    const out = res.games.find((g) => g.contestId === friendly.contestId)!;
    expect(out.official).toBeUndefined();
    expect(out.provenance.classificationNote).toBe('Not on the official BVAL schedule; not counted.');
    expect(res.games.find((g) => g.contestId === leg1.contestId)?.provenance.classificationNote).toBeUndefined();
  });

  it('never marks a postseason game (postseasonTag ≠ null) or a game that is not final', () => {
    const ccs = game({ home: 'leigh', away: 'gilroy', hs: 3, as: 0, date: '2026-11-07', contestTypes: { home: 4, away: 4 }, official: null });
    const pending = game({ home: 'leigh', away: 'gilroy', date: '2026-08-28', league: false, official: null });
    const res = matchOfficialFixtures([leg1, leg2, ccs, pending], legs, optionsFor('bval'));
    expect(res.games.find((g) => g.contestId === ccs.contestId)?.provenance.classificationNote).toBeUndefined();
    expect(res.games.find((g) => g.contestId === pending.contestId)?.provenance.classificationNote).toBeUndefined();
  });

  it('logs a pair with three or more contests around its fixtures', () => {
    const extra = game({ home: 'leigh', away: 'gilroy', hs: 3, as: 0, date: '2026-09-24', league: false, official: null });
    const res = matchOfficialFixtures([leg1, leg2, extra], legs, optionsFor('bval'));
    expect(res.warnings.some((w) => /^Leigh v Gilroy: 3 contests between 2026-09-17 and 2026-10-06/.test(w))).toBe(true);
  });
});

// ---------------------------------------------------------------- legacy (SCVAL)

describe('legacy matcher: the Stage-0 SCVAL golden', () => {
  it('reproduces tests/golden/scval-corpus.json officialStamps exactly', () => {
    const golden = JSON.parse(readFileSync(path.join(REPO, 'tests', 'golden', 'scval-corpus.json'), 'utf8')) as {
      officialStamps: Record<string, string>;
      _meta: { officialMatched: number; officialUnmatched: number };
    };
    const { games, fixtures } = scvalCorpus();
    const res = matchOfficialFixtures(games, fixtures, optionsFor('scval', undefined));
    const stamps: Record<string, string> = {};
    for (const g of res.games) if (g.official) stamps[g.contestId] = g.official.scheduledDate;
    expect(stamps).toEqual(golden.officialStamps);
    expect(res.matched).toBe(golden._meta.officialMatched);
    expect(res.unmatched).toHaveLength(golden._meta.officialUnmatched);
    expect(res.reasons).toEqual([]);
    // The widened stamp: division, source, fixture id and pass.
    for (const g of res.games.filter((x) => x.official)) {
      expect(g.official!.division).toBe(g.leagueDivision);
      expect(g.official!.source).toBe('scval-pdf');
      expect(g.official!.fixtureId).toMatch(new RegExp(`^${g.leagueDivision}:${g.official!.scheduledDate}:`));
      expect(['same-date', 'same-date-swapped', 'rescheduled']).toContain(g.official!.pass);
    }
  });
});

describe('legacy matcher: a moved leg MaxPreps also hosts the other way round', () => {
  // SCVAL's Sep 9 Homestead @ Cupertino: MaxPreps has the 5-5 at Homestead, and its fixture in the ledger dates it Sep 11,
  // so neither same-date pass nor the same-host rescheduled pass finds it (update-data, 2026-11-15).
  it('matches it last, as rescheduled, with the host conflict published', () => {
    const f = fx('de-anza', '2026-09-09', 'homestead', 'cupertino');
    const moved = game({ home: 'homestead', away: 'cupertino', hs: 5, as: 5, date: '2026-09-11', official: null });
    const res = matchOfficialFixtures([moved], [f], optionsFor('scval', undefined));
    expect(res.matched).toBe(1);
    expect(res.unmatched).toEqual([]);
    expect(res.games[0].official).toMatchObject({ fixtureId: f.id, pass: 'rescheduled', scheduledDate: '2026-09-09' });
    expect(res.games[0].provenance.hostConflict).toBe(
      'the official De Anza grid has Cupertino hosting; MaxPreps has Homestead, and MaxPreps is the only source of the two that states home and away.',
    );
    expect(res.warnings).toContain('2026-09-09 homestead @ cupertino: MaxPreps has the host the other way round');
  });

  it('never takes the other leg’s contest from its own fixture', () => {
    const first = fx('de-anza', '2026-09-09', 'homestead', 'cupertino');
    const second = fx('de-anza', '2026-10-05', 'cupertino', 'homestead');
    // Only the second leg was played (at Homestead, as the grid has it): the first stays unmatched.
    const played = game({ home: 'homestead', away: 'cupertino', hs: 1, as: 1, date: '2026-10-05', official: null });
    const res = matchOfficialFixtures([played], [first, second], optionsFor('scval', undefined));
    expect(res.games[0].official).toMatchObject({ fixtureId: second.id, pass: 'same-date' });
    expect(res.unmatched.map((x) => x.id)).toEqual([first.id]);
  });
});

describe('legacy matcher: matching SCVAL fixtures to MaxPreps contests', () => {
  const applyOfficialFixtures = (games: readonly Game[], fixtures: readonly OfficialFixture[]) =>
    matchOfficialFixtures(games, fixtures, { matcher: 'legacy', isExcluded: () => false, rescheduleWindowDays: 14 });

  const fixture = (dateKey: string, away: string, home: string): OfficialFixture => ({
    id: `de-anza:${dateKey}:${away}@${home}`,
    league: 'scval',
    division: 'de-anza',
    dateKey,
    time: null,
    awayName: away.toUpperCase(),
    homeName: home.toUpperCase(),
    awaySlug: away as OfficialFixture['awaySlug'],
    homeSlug: home as OfficialFixture['homeSlug'],
    source: 'scval-pdf',
  });

  it('attaches game.official on an exact date + ordering match', () => {
    const g = game({ home: 'valley-christian', away: 'homestead', hs: 1, as: 0, date: '2026-09-09' });
    const res = applyOfficialFixtures([g], [fixture('2026-09-09', 'homestead', 'valley-christian')]);
    expect(res.matched).toBe(1);
    expect(res.unmatched).toHaveLength(0);
    const stamp: OfficialStamp = {
      scheduledDate: '2026-09-09',
      division: 'de-anza',
      source: 'scval-pdf',
      fixtureId: 'de-anza:2026-09-09:homestead@valley-christian',
      pass: 'same-date',
    };
    expect(res.games[0].official).toEqual(stamp);
  });

  it('lists a fixture with no contest', () => {
    const homesteadFixtures = scvalCorpus().fixtures.filter(
      (f) => f.division === 'de-anza' && (f.awaySlug === 'homestead' || f.homeSlug === 'homestead'),
    );
    expect(homesteadFixtures).toHaveLength(12);
    const res = applyOfficialFixtures([], homesteadFixtures);
    expect(res.matched).toBe(0);
    expect(res.unmatched).toHaveLength(12);
    expect(res.unmatched[0].dateKey <= res.unmatched[11].dateKey).toBe(true);
  });

  it('flags a contest the official grid calls a league game but MaxPreps does not', () => {
    const g = game({
      home: 'valley-christian',
      away: 'homestead',
      hs: 1,
      as: 0,
      date: '2026-09-09',
      league: false,
    });
    const res = applyOfficialFixtures([g], [fixture('2026-09-09', 'homestead', 'valley-christian')]);
    expect(res.leagueDisagreements).toHaveLength(1);
    expect(res.leagueDisagreements[0]).toMatch(/official De Anza grid/);
    // isLeague itself is NOT rewritten — the disagreement is logged, not resolved.
    expect(res.games[0].isLeague).toBe(false);
    // …and it is PUBLISHED on the game, not only logged: the standings tally on `isLeague`, so a
    // mis-flag silently drops a league result and MaxPreps' own table cannot catch it.
    expect(res.games[0].provenance.leagueFlagConflict).toMatch(/official De Anza grid/);
  });

  it('will not stamp an official league fixture onto a meeting months away', () => {
    // These two meet three times a season: both league legs plus a non-league preseason game.
    const preseason = game({
      home: 'cupertino',
      away: 'fremont',
      hs: 1,
      as: 0,
      date: '2026-08-28',
      league: false,
    });
    const res = applyOfficialFixtures(
      [preseason],
      [fixture('2026-09-16', 'fremont', 'cupertino')],
    );
    expect(res.matched).toBe(0);
    expect(res.unmatched).toHaveLength(1);
    expect(res.games[0].official).toBeUndefined();
  });

  it('still matches a leg that really moved, and prefers the league one', () => {
    const nonLeague = game({
      home: 'cupertino',
      away: 'fremont',
      hs: 1,
      as: 0,
      date: '2026-09-14',
      league: false,
    });
    const league = game({ home: 'cupertino', away: 'fremont', hs: 2, as: 0, date: '2026-09-18' });
    const res = applyOfficialFixtures(
      [nonLeague, league],
      [fixture('2026-09-16', 'fremont', 'cupertino')],
    );
    expect(res.matched).toBe(1);
    // The non-league game is two days closer; the league leg still wins.
    expect(res.games.find((g) => g.contestId === league.contestId)?.official?.scheduledDate).toBe(
      '2026-09-16',
    );
    expect(res.games.find((g) => g.contestId === nonLeague.contestId)?.official).toBeUndefined();
  });

  it('warns when MaxPreps has the host the other way round, and publishes the disagreement', () => {
    const g = game({ home: 'homestead', away: 'valley-christian', hs: 0, as: 2, date: '2026-09-09' });
    const res = applyOfficialFixtures([g], [fixture('2026-09-09', 'homestead', 'valley-christian')]);
    expect(res.matched).toBe(1);
    expect(res.warnings.some((w) => /host the other way round/.test(w))).toBe(true);
    // Home/away is NOT rewritten — SPEC §5.5.4 takes it only from MaxPreps' homeAwayType …
    expect(res.games[0].home.slug).toBe('homestead');
    // … but the disagreement survives the run on the game, like a league-flag disagreement does.
    const note = res.games[0].provenance.hostConflict ?? '';
    expect(note).toMatch(
      /official De Anza grid has Valley Christian hosting; MaxPreps has Homestead/,
    );
    // It is PROSE, not a log line: GameDetails prints it verbatim in the WHERE block, so it uses
    // the display name rather than the grid's UPPERCASE spelling, and carries no raw ISO date
    // (this is the same-date pass, and the page states that date two lines above).
    expect(note).not.toMatch(/[A-Z]{3}/);
    expect(note).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('matches a league leg that moved 29 days, the way the real De Anza grid did', () => {
    // The published grid has ST. IGNATIUS @ LOS ALTOS on Sep 9; it was played Oct 8. A ±14-day
    // cap rejected the only candidate, dropping the "Moved" note off a game the site lists and
    // publishing the empty Sep 9 slot as an unplayed fixture instead.
    const moved = game({
      home: 'los-altos',
      away: 'st-ignatius',
      hs: 0,
      as: 3,
      date: '2026-10-08',
    });
    const res = applyOfficialFixtures(
      [moved],
      [fixture('2026-09-09', 'st-ignatius', 'los-altos')],
    );
    expect(res.matched).toBe(1);
    expect(res.unmatched).toEqual([]);
    expect(res.games[0].official?.scheduledDate).toBe('2026-09-09');
    expect(res.games[0].dateKey).toBe('2026-10-08');
  });

  it('still refuses a NON-league meeting 29 days away, which is what the cap is for', () => {
    const friendly = game({
      home: 'los-altos',
      away: 'st-ignatius',
      hs: 0,
      as: 3,
      date: '2026-10-08',
      league: false,
    });
    const res = applyOfficialFixtures(
      [friendly],
      [fixture('2026-09-09', 'st-ignatius', 'los-altos')],
    );
    expect(res.matched).toBe(0);
    expect(res.games[0].official).toBeUndefined();
  });

  it('matches a rescheduled game and keeps the OFFICIAL date in scheduledDate', () => {
    const g = game({ home: 'valley-christian', away: 'homestead', hs: 1, as: 0, date: '2026-09-11' });
    const res = applyOfficialFixtures([g], [fixture('2026-09-09', 'homestead', 'valley-christian')]);
    expect(res.matched).toBe(1);
    expect(res.games[0].official?.scheduledDate).toBe('2026-09-09');
    expect(res.games[0].dateKey).toBe('2026-09-11');
    expect(res.warnings.some((w) => /official 2026-09-09, MaxPreps 2026-09-11/.test(w))).toBe(true);
  });

  it('never gives two fixtures the same contest, so the two legs stay distinct', () => {
    const leg1 = game({ home: 'valley-christian', away: 'homestead', hs: 1, as: 0, date: '2026-09-09' });
    const leg2 = game({ home: 'homestead', away: 'valley-christian', hs: 0, as: 3, date: '2026-10-05' });
    const res = applyOfficialFixtures(
      [leg1, leg2],
      [
        fixture('2026-09-09', 'homestead', 'valley-christian'),
        fixture('2026-10-05', 'valley-christian', 'homestead'),
      ],
    );
    expect(res.matched).toBe(2);
    expect(res.games.map((g) => g.official?.scheduledDate)).toEqual(['2026-09-09', '2026-10-05']);
  });

  it('leaves unmatched contests untouched', () => {
    const g = game({ home: 'los-altos', away: 'cupertino', hs: 4, as: 0, date: '2026-09-23' });
    const res = applyOfficialFixtures([g], []);
    expect(res.games[0].official).toBeUndefined();
  });
});

// ---------------------------------------------------------------- decide and apply

/**
 * Decide, then apply per game, checking what the decision says rather than another run of the same code: neither
 * changes an input game; a game with a stamp decision comes out stamped with exactly that stamp, one with only a
 * classification note comes out with that note and no stamp from this run, and one with no decision comes out as
 * the same object; every stamp is a matched fixture; a classification note is never on a stamped contest.
 * Returns the decisions and the games they were applied to, for the caller's known-value assertions.
 */
function decideAndApply(games: readonly Game[], fixtures: readonly OfficialFixture[], opts: MatchOptions) {
  const before = structuredClone(games);
  const decisions = decideOfficialMatches(games, fixtures, opts);
  const applied = games.map((g) => applyOfficialDecision(g, officialDecisionOf(decisions, g.contestId)));
  expect(games).toStrictEqual(before);

  for (const [i, g] of games.entries()) {
    const stamp = decisions.stamps.get(g.contestId);
    const note = decisions.classificationNotes.get(g.contestId);
    if (stamp) {
      expect(applied[i].official).toStrictEqual(stamp.stamp);
      expect(note).toBeUndefined();
    } else if (note !== undefined) {
      expect(applied[i].provenance.classificationNote).toBe(note);
      expect(applied[i].official).toBe(g.official);
    } else {
      expect(applied[i]).toBe(g);
    }
  }
  const { stamps, classificationNotes } = decisions;
  expect(stamps.size).toBe(decisions.matched);
  expect(decisions.unmatched.length + decisions.matched).toBe(fixtures.length);
  for (const id of classificationNotes.keys()) expect(stamps.has(id)).toBe(false);
  return { decisions, applied };
}

const passes = (d: ReturnType<typeof decideOfficialMatches>) => {
  const out: Record<string, number> = {};
  for (const { stamp } of d.stamps.values()) out[stamp.pass] = (out[stamp.pass] ?? 0) + 1;
  return out;
};

describe('decideOfficialMatches + applyOfficialDecision on the corpora', () => {
  it('the all-2026-10-02 corpus through BVAL, PCAL and MCAL (two-phase), each league on the previous one’s output', () => {
    let games = corpusGames();
    const seen: Array<{ unmatched: number; warnings: number; passes: Record<string, number> }> = [];
    for (const league of ['bval', 'pcal', 'mcal'] as const) {
      const { decisions, applied } = decideAndApply(games, loadBundledFixtures(league), optionsFor(league));
      seen.push({ unmatched: decisions.unmatched.length, warnings: decisions.warnings.length, passes: passes(decisions) });
      expect(decisions.classificationNotes.size).toBe(0);
      if (league === 'bval') {
        // Four Prospect games the official schedule lists as league games and MaxPreps flags non-league.
        expect(decisions.leagueDisagreements).toHaveLength(4);
        expect(decisions.leagueDisagreements.every((l) => /MaxPreps flags it non-league$/.test(l))).toBe(true);
        expect(decisions.leagueDisagreements.filter((l) => l.includes('Prospect'))).toHaveLength(4);
      } else expect(decisions.leagueDisagreements).toEqual([]);
      games = applied;
    }
    expect(seen).toEqual([
      { unmatched: 0, warnings: 0, passes: { 'same-date': 60 } },
      // Salinas at Santa Catalina is one of the nine: the ledger has it on Oct 22, and the league on Oct 29.
      { unmatched: 8, warnings: 13, passes: { 'same-date': 21, 'same-date-swapped': 4, rescheduled: 9 } },
      { unmatched: 0, warnings: 7, passes: { 'same-date': 65, 'same-date-swapped': 5, rescheduled: 2 } },
    ]);
    expect(games.filter((g) => g.official)).toHaveLength(60 + 34 + 72);
  });

  it('the Stage-0 SCVAL corpus through the legacy matcher', () => {
    const { games, fixtures } = scvalCorpus();
    const { decisions, applied } = decideAndApply(games, fixtures, optionsFor('scval', undefined));
    expect(decisions.unmatched).toHaveLength(2);
    expect(decisions.warnings).toHaveLength(6);
    expect(passes(decisions)).toEqual({ 'same-date': 90, rescheduled: 4, 'same-date-swapped': 2 });
    expect(applied.filter((g) => g.official)).toHaveLength(96);
    expect(decisions.classificationNotes.size).toBe(0);
  });
});

describe('decideOfficialMatches + applyOfficialDecision on the synthetic cases', () => {
  const legs = [fx('mt-hamilton', '2026-09-17', 'leigh', 'gilroy'), fx('mt-hamilton', '2026-10-06', 'gilroy', 'leigh')];
  const leg1 = game({ home: 'gilroy', away: 'leigh', hs: 1, as: 0, date: '2026-09-17', official: null });
  const leg2 = game({ home: 'leigh', away: 'gilroy', hs: 1, as: 0, date: '2026-10-06', official: null });

  it('a classification note, a pending game and a postseason game', () => {
    const friendly = game({ home: 'leigh', away: 'gilroy', hs: 3, as: 0, date: '2026-08-28', league: false, official: null });
    const ccs = game({ home: 'leigh', away: 'gilroy', hs: 3, as: 0, date: '2026-11-07', contestTypes: { home: 4, away: 4 }, official: null });
    const pending = game({ home: 'leigh', away: 'gilroy', date: '2026-08-29', league: false, official: null });
    const { decisions, applied } = decideAndApply([leg1, leg2, friendly, ccs, pending], legs, optionsFor('bval'));
    expect([...decisions.stamps.keys()]).toEqual([leg1.contestId, leg2.contestId]);
    expect(passes(decisions)).toEqual({ 'same-date': 2 });
    // Only the finished non-league game is noted; the postseason and pending ones are left alone.
    expect([...decisions.classificationNotes]).toEqual([[friendly.contestId, 'Not on the official BVAL schedule; not counted.']]);
    expect(officialDecisionOf(decisions, friendly.contestId)).toEqual({ classificationNote: 'Not on the official BVAL schedule; not counted.' });
    expect(applied[2]).not.toBe(friendly);
    expect(applied[3]).toBe(ccs);
    expect(applied[4]).toBe(pending);
    expect(decisions.unmatched).toEqual([]);
    // The one-call matcher is the same composition: a game with no decision is the object it was given.
    expect(applyOfficialDecision(pending, undefined)).toBe(pending);
    expect(matchOfficialFixtures([pending], [], optionsFor('bval')).games[0]).toBe(pending);
  });

  it('a host swap, a rescheduled leg and an excluded contest (two-phase)', () => {
    const swapped = game({ home: 'leigh', away: 'gilroy', hs: 1, as: 0, date: '2026-09-17', league: false, official: null });
    const moved = game({ home: 'leigh', away: 'gilroy', hs: 2, as: 1, date: '2026-09-28', official: null });
    const neutral = game({
      home: 'gilroy', away: 'leland', hs: 2, as: 0, date: '2026-09-17', league: false, contestTypes: { home: 2, away: 2 }, official: null,
    });
    const extra = fx('mt-hamilton', '2026-09-17', 'leland', 'gilroy');
    const { decisions, applied } = decideAndApply([swapped, moved, neutral], [...legs, extra], optionsFor('bval'));
    expect([...decisions.stamps].map(([id, v]) => [id, v.stamp.pass, v.stamp.fixtureId])).toEqual([
      [swapped.contestId, 'same-date-swapped', legs[0].id],
      [moved.contestId, 'rescheduled', legs[1].id],
    ]);
    // The neutral-site contest is excluded: no decision, and its fixture is left unmatched.
    expect(officialDecisionOf(decisions, neutral.contestId)).toBeUndefined();
    expect(applied[2]).toBe(neutral);
    expect(decisions.unmatched.map((f) => f.id)).toEqual([extra.id]);
    expect(decisions.warnings).toHaveLength(3);
    expect(decisions.reasons).toHaveLength(1);
    expect(decisions.leagueDisagreements).toHaveLength(1);
    expect(decisions.stamps.get(swapped.contestId)).toMatchObject({
      stamp: { pass: 'same-date-swapped' },
      hostNote: expect.stringMatching(/^the official BVAL schedule has Gilroy hosting/) as unknown,
      leagueFlagNote: expect.stringMatching(/MaxPreps flags it non-league$/) as unknown,
    });
    expect(applied[0].provenance.hostConflict).toMatch(/^the official BVAL schedule has Gilroy hosting/);
    expect(applied[0].provenance.leagueFlagConflict).toMatch(/MaxPreps flags it non-league$/);
  });

  it('keeps a league-flag conflict MaxPreps already published', () => {
    const own = { ...leg1, isLeague: false, provenance: { ...leg1.provenance, leagueFlagConflict: 'from MaxPreps' } };
    const { decisions, applied } = decideAndApply([own, leg2], legs, optionsFor('bval'));
    expect(decisions.leagueDisagreements).toHaveLength(1);
    expect(decisions.stamps.get(own.contestId)?.leagueFlagNote).toMatch(/MaxPreps flags it non-league$/);
    expect(applied[0].provenance.leagueFlagConflict).toBe('from MaxPreps');
    expect(applied[0].official?.pass).toBe('same-date');
  });
});

// ---------------------------------------------------------------- MCAL changes page

describe('MCAL officialChanges', () => {
  it('re-derives the config hash from the captured Schedir.htm', () => {
    const html = readFileSync(path.join(REPO, 'tests', 'fixtures', 'official', 'mcal-Schedir.htm'), 'utf8');
    const changes = getLeague('mcal').officialChanges!;
    expect(officialChangesCellText(html, changes.cellMarker)).toBe(
      'Girls Field Hockey: Oct 12: Marin Catholic vs Lick Wilmerding moved to Oct 15 (Varsity at 4:30pm and JV at 5:15pm) Sept 24: Lick Wilmerding vs Berkeley moved to Sept. 29. (Varsity at 4:30pm and JV at 5:30pm at City College of San Francisco)',
    );
    expect(officialChangesHash(html, changes.cellMarker)).toBe(changes.sha256);
    expect(officialChangesHash('<td>nothing here</td>', changes.cellMarker)).toBeNull();
  });

  it('matches the marker against the cell text, not its raw HTML', () => {
    // A tag inside the marker, or an entity in it, still finds the cell: the decoded text is read.
    expect(officialChangesCellText('<td>x</td><td><b>Girls</b> Field Hockey: Oct 12 moved</td>', 'Girls Field Hockey:'))
      .toBe('Girls Field Hockey: Oct 12 moved');
    expect(officialChangesCellText('<td>Boys &amp; Girls Field Hockey:&nbsp;none</td>', 'Boys & Girls Field Hockey:'))
      .toBe('Boys & Girls Field Hockey: none');
    expect(officialChangesHash('<td><i>Girls</i>&nbsp;Field Hockey: none</td>', 'Girls Field Hockey:'))
      .toBe(sha256Hex('Girls Field Hockey: none'));
  });
});

// ---------------------------------------------------------------- stepOfficial

interface Recorded {
  ctx: RunContext;
  sources: SourceStatus[];
  degraded: Array<{ league: LeagueId; state: Exclude<LeagueRunState, 'fresh'>; reason: string; cause?: string }>;
  warnings: string[];
}

function corpusTransport(overrides: Record<string, string | number | null> = {}): Transport {
  const manifest = JSON.parse(readFileSync(path.join(CORPUS, 'manifest.json'), 'utf8')) as {
    files: Record<string, string | number>;
  };
  return {
    mode: 'fixture',
    async get(key: ResourceKey) {
      const p = resourcePath(key);
      const entry = p in overrides ? overrides[p] : manifest.files[p];
      if (entry === undefined || entry === null) throw new FixtureMissing(key);
      if (typeof entry === 'number') throw new TransportError(`HTTP ${entry}`, `fixture:${p}`, entry);
      if (p in overrides) return { url: `fixture:${p}`, httpStatus: 200, body: entry };
      return { url: `fixture:${p}`, httpStatus: 200, body: readFileSync(path.join(CORPUS, entry), 'utf8') };
    },
  };
}

function makeCtx(opts: {
  transport?: Transport;
  previous?: Snapshot | null;
  leagues?: LeagueId[];
  official?: boolean;
} = {}): Recorded {
  const sources: SourceStatus[] = [];
  const degraded: Recorded['degraded'] = [];
  const warnings: string[] = [];
  const args = testRunArgs({
    fixtures: CORPUS, fetchedAt: FETCHED_AT, leagues: opts.leagues ?? null,
    sblive: false, official: opts.official ?? true, ccs: false, vnn: false,
  });
  const ctx: RunContext = {
    args,
    fetchedAt: FETCHED_AT,
    today: TODAY,
    previous: opts.previous ?? null,
    transport: opts.transport ?? corpusTransport(),
    source: (row) => void sources.push(row),
    degrade: (league, state, reason, cause) => void degraded.push({ league, state, reason, cause }),
    drop: () => undefined,
    leaguesInRun: () => opts.leagues ?? LEAGUES.map((l) => l.id),
    log: () => undefined,
    warn: (line) => void warnings.push(line),
  };
  return { ctx, sources, degraded, warnings };
}

describe('stepOfficial over the corpus', () => {
  const games = corpusGames();
  beforeEach(() => {
    breakBundle.league = null;
  });

  it('matches every league, checks every revision, and degrades nothing', async () => {
    const rec = makeCtx();
    const res = await stepOfficial(rec.ctx, games);
    expect(res.degradedDivisions.size).toBe(0);
    expect(res.revisedUpstream.size).toBe(0);
    expect(res.carriedDivisions.size).toBe(0);
    expect(rec.degraded).toEqual([]);
    expect(res.games).toHaveLength(games.length);
    const stamped = (source: string) => res.games.filter((g) => g.official?.source === source).length;
    expect(stamped('bval-docx')).toBe(60);
    expect(stamped('pcal-pdf')).toBe(34);
    expect(stamped('mcal-pdf')).toBe(72);
    expect(stamped('scval-pdf')).toBeGreaterThan(0);
    expect(res.unmatched.filter((f) => f.league === 'pcal')).toHaveLength(8);
    expect(res.unmatched.filter((f) => f.league === 'bval' || f.league === 'mcal')).toEqual([]);

    const rows = rec.sources.map((r) => [r.kind, r.scope?.division ?? r.scope?.league, r.status]);
    expect(rows).toEqual([
      ['official-schedule', 'de-anza', 'ok'],
      ['official-schedule', 'el-camino', 'ok'],
      ['standings-index', 'scval', 'skipped'],
      ['official-schedule', 'mt-hamilton', 'ok'],
      ['official-schedule', 'santa-teresa', 'ok'],
      ['official-revision-check', 'mt-hamilton', 'ok'],
      ['official-revision-check', 'santa-teresa', 'ok'],
      ['official-schedule', 'pcal', 'ok'],
      ['official-revision-check', 'pcal', 'ok'],
      ['official-schedule', 'marin-county', 'ok'],
      ['official-revision-check', 'marin-county', 'ok'],
      ['official-revision-check', 'mcal', 'ok'],
    ]);
    // Only the SCVAL divisions are live PDFs; no bundled division is ever "missing".
    expect(rec.sources.find((r) => r.kind === 'standings-index')?.error).toBe('not in corpus');
  });

  it('a revised BVAL document is read live and its fixtures used: no warning, no stale row, no league reason', async () => {
    // The revision moves Leigh @ Gilroy (Sep 17) to a 4pm start.
    const revised = readFileSync(path.join(REPO, 'tests', 'fixtures', 'official', 'bval-sched-A.txt'), 'utf8')
      .replace(/^Leigh @ Gilroy$/m, 'Leigh @ Gilroy 4pm');
    const rec = makeCtx({
      transport: corpusTransport({ 'official/revision/mt-hamilton': `${'a'.repeat(64)}\n`, 'official/text/mt-hamilton': revised }),
    });
    const res = await stepOfficial(rec.ctx, games);
    expect(res.revisedUpstream.size).toBe(0);
    expect(rec.degraded).toEqual([]);
    expect(rec.warnings.filter((w) => w.includes('mt-hamilton'))).toEqual([]);
    expect(rec.sources.find((r) => r.kind === 'official-revision-check' && r.scope?.division === 'mt-hamilton')?.status).toBe('ok');
    expect(rec.sources.find((r) => r.kind === 'official-schedule' && r.scope?.division === 'mt-hamilton')).toMatchObject({
      status: 'ok', rowCount: 30, label: expect.stringContaining('live document'),
    });
    const moved = res.fixtures?.find((f) => f.id === 'mt-hamilton:2026-09-17:leigh@gilroy');
    expect(moved?.time).toBe('16:00');
    expect(res.fixtures?.filter((f) => f.division === 'mt-hamilton')).toHaveLength(30);
    expect(res.games.filter((g) => g.official?.division === 'mt-hamilton')).toHaveLength(30);
  });

  it('a revised document that cannot be read: ONE warning, stale row, revisedUpstream, league reason — bundled fixtures still used', async () => {
    const rec = makeCtx({ transport: corpusTransport({ 'official/revision/mt-hamilton': `${'a'.repeat(64)}\n` }) });
    const res = await stepOfficial(rec.ctx, games);
    expect([...res.revisedUpstream]).toEqual(['mt-hamilton']);
    const reason = 'BVAL revised the Mt. Hamilton schedule after our copy (revised 9/20/26); official dates may be out of date.';
    expect(rec.sources.find((r) => r.kind === 'official-revision-check' && r.scope?.division === 'mt-hamilton')).toMatchObject({
      status: 'stale', error: reason, id: 'bval-docx',
    });
    expect(rec.degraded).toEqual([{ league: 'bval', state: 'partial', reason, cause: 'upstream revised' }]);
    expect(rec.warnings.filter((w) => w.includes('mt-hamilton'))).toEqual([
      `mt-hamilton: ${reason} (the new document could not be read: not in corpus)`,
    ]);
    expect(res.games.filter((g) => g.official?.division === 'mt-hamilton')).toHaveLength(30);
  });

  it('a revised BVAL document that does not parse keeps the bundled copy, with the parse error in its one warning', async () => {
    const rec = makeCtx({
      transport: corpusTransport({ 'official/revision/mt-hamilton': `${'a'.repeat(64)}\n`, 'official/text/mt-hamilton': 'not a schedule' }),
    });
    const res = await stepOfficial(rec.ctx, games);
    expect([...res.revisedUpstream]).toEqual(['mt-hamilton']);
    const mine = rec.warnings.filter((w) => w.includes('mt-hamilton'));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatch(/the new document could not be read: no "GAME TIMES:" line/);
    expect(res.fixtures?.filter((f) => f.division === 'mt-hamilton')).toHaveLength(30);
  });

  it('a revised PCAL document names no division (single-division league)', async () => {
    const rec = makeCtx({ transport: corpusTransport({ 'official/revision/pcal': 'b'.repeat(64) }) });
    await stepOfficial(rec.ctx, games);
    expect(rec.degraded.map((d) => d.reason)).toEqual(['PCAL revised its schedule after our copy; official dates may be out of date.']);
  });

  it('an MCAL changes-page edit: stale row scoped to the league, marin-county revisedUpstream', async () => {
    const rec = makeCtx({ transport: corpusTransport({ 'official/changes/mcal': 'c'.repeat(64) }) });
    const res = await stepOfficial(rec.ctx, games);
    const reason = 'MCAL posted a schedule change after our copy; official dates may be out of date.';
    expect(rec.sources.find((r) => r.scope?.league === 'mcal' && r.scope.division === undefined)).toMatchObject({
      kind: 'official-revision-check', status: 'stale', error: reason,
    });
    expect([...res.revisedUpstream]).toEqual(['marin-county']);
    expect(rec.degraded).toEqual([{ league: 'mcal', state: 'partial', reason, cause: 'schedule changes posted' }]);
    expect(res.games.filter((g) => g.official?.division === 'marin-county')).toHaveLength(72);
  });

  it('a failed revision fetch is an error row and nothing else', async () => {
    const rec = makeCtx({ transport: corpusTransport({ 'official/revision/pcal': 503 }) });
    const res = await stepOfficial(rec.ctx, games);
    expect(rec.sources.find((r) => r.kind === 'official-revision-check' && r.scope?.division === 'pcal')).toMatchObject({
      status: 'error', httpStatus: 503,
    });
    expect(res.revisedUpstream.size).toBe(0);
    expect(rec.degraded).toEqual([]);
  });

  it('a bundle that fails validation degrades its divisions with the verbatim reason', async () => {
    breakBundle.league = 'pcal';
    const rec = makeCtx();
    const res = await stepOfficial(rec.ctx, games);
    expect([...res.degradedDivisions]).toEqual(['pcal']);
    expect(rec.degraded).toEqual([
      {
        league: 'pcal', state: 'degraded',
        reason: "The official PCAL schedule file failed validation; league games are identified by MaxPreps' league flag this run.",
        cause: 'official file invalid',
      },
    ]);
    expect(rec.sources.find((r) => r.kind === 'official-schedule' && r.scope?.division === 'pcal')?.status).toBe('error');
    expect(res.games.some((g) => g.official?.division === 'pcal')).toBe(false);
    // The other leagues are untouched.
    expect(res.games.filter((g) => g.official?.division === 'marin-county')).toHaveLength(72);
  });

  it('carries the previous annotations of ONE failed SCVAL grid, per division', async () => {
    const first = await stepOfficial(makeCtx().ctx, games);
    const previous = {
      fetchedAt: '2026-10-01T15:00:00.000Z',
      games: first.games,
      officialFixtures: first.unmatched,
      sources: [],
    } as unknown as Snapshot;
    const rec = makeCtx({ transport: corpusTransport({ 'scval/pdf-text/de-anza': 503 }), previous });
    const res = await stepOfficial(rec.ctx, games);
    expect([...res.carriedDivisions]).toEqual(['de-anza']);
    expect(rec.sources.find((r) => r.scope?.division === 'de-anza')).toMatchObject({
      status: 'stale', carriedFrom: '2026-10-01T15:00:00.000Z', httpStatus: 503,
    });
    expect(rec.sources.find((r) => r.scope?.division === 'el-camino')?.status).toBe('ok');
    const stamp = (gs: Game[], division: string) =>
      gs.filter((g) => g.leagueDivision === division && g.official).map((g) => [g.contestId, g.official!.fixtureId]).sort();
    expect(stamp(res.games, 'de-anza')).toEqual(stamp(first.games, 'de-anza'));
    expect(stamp(res.games, 'el-camino')).toEqual(stamp(first.games, 'el-camino'));
    expect(res.unmatched.filter((f) => f.division === 'de-anza')).toEqual(first.unmatched.filter((f) => f.division === 'de-anza'));
  });

  it('a grid that failed in the previous run too keeps the stamp of when it was last read', async () => {
    const first = await stepOfficial(makeCtx().ctx, games);
    const previous = {
      fetchedAt: '2026-10-01T15:00:00.000Z',
      games: first.games,
      officialFixtures: first.unmatched,
      sources: [
        {
          id: 'scval-pdf', kind: 'official-schedule', scope: { league: 'scval', division: 'de-anza' },
          label: 'De Anza official schedule (PDF)', url: 'https://example.invalid/de-anza.pdf',
          fetchedAt: '2026-10-01T15:00:00.000Z', status: 'stale', carriedFrom: '2026-09-30T15:00:00.000Z',
        },
      ],
    } as unknown as Snapshot;
    const rec = makeCtx({ transport: corpusTransport({ 'scval/pdf-text/de-anza': 503 }), previous });
    await stepOfficial(rec.ctx, games);
    expect(rec.sources.find((r) => r.scope?.division === 'de-anza')).toMatchObject({
      status: 'stale', carriedFrom: '2026-09-30T15:00:00.000Z',
    });
  });

  it('touches only the leagues in the run', async () => {
    const rec = makeCtx({ leagues: ['scval'] });
    const res = await stepOfficial(rec.ctx, games);
    expect(new Set(rec.sources.map((r) => r.scope?.league))).toEqual(new Set(['scval']));
    expect(res.games.some((g) => g.official && g.official.source !== 'scval-pdf')).toBe(false);
  });

  it('--no-official: no request is made, bundled fixtures are still matched', async () => {
    const transport: Transport = { mode: 'fixture', get: vi.fn(async (key: ResourceKey) => { throw new FixtureMissing(key); }) };
    const rec = makeCtx({ transport, official: false });
    const res = await stepOfficial(rec.ctx, games);
    expect(transport.get).not.toHaveBeenCalled();
    expect(res.games.filter((g) => g.official?.source === 'bval-docx')).toHaveLength(60);
    expect(rec.sources.filter((r) => r.status === 'skipped').map((r) => r.kind)).toEqual([
      'official-schedule', 'official-schedule', 'standings-index',
      'official-revision-check', 'official-revision-check', 'official-revision-check', 'official-revision-check', 'official-revision-check',
    ]);
  });
});
