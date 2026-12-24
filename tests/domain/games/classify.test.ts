/** Classification (DATA-SOURCES §3.1): postseason tags, then countsFor, decided once and persisted. */

import { describe, expect, it, vi } from 'vitest';

import { postseasonTagOf } from '../../../src/site/shared/games/game-kind';
import { requireCcs } from '../../../src/catalog/leagues/config/sections';
import {
  classifyGame,
  classifyGames,
  crossDivisionNote,
  isLeagueGame,
  leaguesOf,
  nonLeagueGameNote,
  postseasonTag,
} from '../../../src/domain/games/classify';
import type { Game } from '../../../src/model/game';
import { LEAGUES } from '../../../src/catalog/leagues/leagues';
import { game, type GameSpec } from '../../support/game-builder';
import { readGoldenSnapshot } from '../../support/helpers';

/**
 * Two contests a league has declared league games: MCAL's despite its Oct 23 postseason window, and the San Diego
 * City Conference's ('membership') whatever its day.
 */
const { OVERRIDE_ID, MOVED_ID } = vi.hoisted(() => ({
  OVERRIDE_ID: '00000000-0000-4000-8000-0000000c0de1',
  MOVED_ID: '00000000-0000-4000-8000-0000000c0de2',
}));

// Adds one leagueGameOverrides entry to each of the two; every other value is the real config.
vi.mock('../../../src/catalog/leagues/leagues', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/catalog/leagues/leagues')>();
  return {
    ...actual,
    LEAGUES: actual.LEAGUES.map((l) => {
      const named = { mcal: OVERRIDE_ID, city: MOVED_ID }[l.id as string];
      return named ? { ...l, rules: { ...l.rules, leagueGameOverrides: [...l.rules.leagueGameOverrides, named] } } : l;
    }),
  };
});

describe('classify: official-fixtures leagues (BVAL, PCAL, MCAL)', () => {
  it('counts a stamped Live Oak–Prospect final for Santa Teresa even when MaxPreps types it non-league', () => {
    const g = game({
      home: 'live-oak', away: 'prospect', hs: 2, as: 1, date: '2026-09-29',
      league: false, contestTypes: { home: 1, away: 1 },
    });
    expect(g.official?.division).toBe('santa-teresa');
    expect(g.postseason).toBeNull();
    expect(g.countsFor).toBe('santa-teresa');
    expect(classifyGame(g)).toBe('santa-teresa');
  });

  it('never counts by membership alone', () => {
    const g = game({ home: 'leigh', away: 'leland', hs: 1, as: 0, official: null });
    expect(g.leagueDivision).toBe('mt-hamilton');
    expect(g.isLeague).toBe(true);
    expect(g.countsFor).toBeNull();
  });

  it.each([
    ['bval', 'leigh', 'leland'],
    ['pcal', 'carmel', 'salinas'],
    ['mcal', 'tamalpais', 'redwood'],
  ])('never counts contestType 2 or 4 for %s', (_league, home, away) => {
    for (const ct of [2, 4]) {
      const one = game({ home, away, hs: 1, as: 0, contestTypes: { home: 0, away: ct } });
      expect(one.countsFor, `contestType ${ct}`).toBeNull();
    }
  });

  it('tags a contestType 4 game: MCAL tournament inside MCAL, CCS elsewhere', () => {
    const mcal = game({ home: 'tamalpais', away: 'redwood', hs: 1, as: 0, contestTypes: { home: 4, away: 4 } });
    expect(mcal.postseason).toEqual({ kind: 'mcal-tournament', leagueId: 'mcal', via: 'contest-type-4' });
    // CCS from the quarterfinal date (Nov 7): before it, MaxPreps' flag on a CCS pair is no CCS game (see the CCS
    // bracket cases).
    const bval = game({ home: 'leigh', away: 'leland', hs: 1, as: 0, date: '2026-11-07', contestTypes: { home: 4, away: 0 } });
    expect(bval.postseason).toEqual({ kind: 'ccs', leagueId: 'bval', via: 'contest-type-4' });
    const cross = game({ home: 'leigh', away: 'cupertino', hs: 1, as: 0, date: '2026-11-07', contestTypes: { home: 4, away: 4 } });
    expect(cross.postseason).toEqual({ kind: 'ccs', leagueId: null, via: 'contest-type-4' });
  });

  it('never tags an NCS (MCAL) team’s contestType 4 game outside the MCAL tournament as CCS', () => {
    // An MCAL team against a non-registry opponent (a showcase, an out-of-section event): 'other'.
    const base = game({ home: 'tamalpais', away: 'redwood', hs: 1, as: 0, contestTypes: { home: 4, away: 4 } });
    const outside: Game = {
      ...base,
      away: { ...base.away, teamId: '11111111-2222-4333-8444-555555555555', slug: null, name: 'Outside Prep' },
      leagueDivision: null,
      postseason: null,
    };
    const tag = postseasonTag(outside);
    expect(tag).toEqual({ kind: 'other', leagueId: null, via: 'contest-type-4' });
    expect(postseasonTagOf({ postseason: tag })).toBeNull();
    // An MCAL team against a CCS team: not a CCS game either.
    const vsCcs = game({ home: 'tamalpais', away: 'leigh', hs: 1, as: 0, contestTypes: { home: 4, away: 4 } });
    expect(vsCcs.postseason).toEqual({ kind: 'other', leagueId: null, via: 'contest-type-4' });
    expect(postseasonTagOf(vsCcs)).toBeNull();
    // A CCS team against a non-registry opponent is still requireCcs().
    const ccsBase = game({ home: 'leigh', away: 'leland', hs: 1, as: 0, date: '2026-11-07', contestTypes: { home: 4, away: 4 } });
    const ccsOutside: Game = {
      ...ccsBase,
      away: { ...ccsBase.away, teamId: '11111111-2222-4333-8444-555555555555', slug: null, name: 'Outside Prep' },
      leagueDivision: null,
      postseason: null,
    };
    expect(postseasonTag(ccsOutside)).toEqual({ kind: 'ccs', leagueId: null, via: 'contest-type-4' });
  });

  it('treats an MCAL pair on or after Oct 23 as the MCAL tournament, not a league game', () => {
    const g = game({ home: 'tamalpais', away: 'redwood', hs: 2, as: 1, date: '2026-10-24' });
    expect(g.postseason).toEqual({ kind: 'mcal-tournament', leagueId: 'mcal', via: 'league-postseason-window' });
    expect(g.countsFor).toBeNull();
    const before = game({ home: 'tamalpais', away: 'redwood', hs: 2, as: 1, date: '2026-10-22' });
    expect(before.postseason).toBeNull();
    expect(before.countsFor).toBe('marin-county');
  });

  it('counts a late MCAL game listed in leagueGameOverrides', () => {
    const g = game({ home: 'tamalpais', away: 'redwood', hs: 2, as: 1, date: '2026-10-24', contestId: OVERRIDE_ID });
    expect(g.postseason).toBeNull();
    expect(g.countsFor).toBe('marin-county');
  });

  it('a degraded division falls back to contest-type, never to membership', () => {
    const degradedDivisions = new Set(['mt-hamilton']);
    const typed = game({ home: 'leigh', away: 'leland', hs: 1, as: 0, official: null, league: true });
    const untyped = game({ home: 'leigh', away: 'leland', hs: 1, as: 0, official: null, league: false });
    expect(classifyGame(typed, { degradedDivisions })).toBe('mt-hamilton');
    expect(classifyGame(untyped, { degradedDivisions })).toBeNull();
    expect(classifyGame(typed)).toBeNull();
    // A degraded division still never counts a postseason or excluded contest.
    const ct2 = game({ home: 'leigh', away: 'leland', hs: 1, as: 0, official: null, contestTypes: { home: 2, away: 0 } });
    expect(classifyGame(ct2, { degradedDivisions })).toBeNull();
  });
});

describe('classify: SCVAL (contest-type evidence)', () => {
  it('a Fremont–Cupertino final MaxPreps types non-league counts for nothing', () => {
    const g = game({ home: 'fremont', away: 'cupertino', hs: 2, as: 2, date: '2026-08-28', league: false });
    expect(g.official).toBeUndefined();
    expect(g.countsFor).toBeNull();
  });

  it('tags an Oct 30 De Anza–El Camino game as the crossover', () => {
    const g = game({ home: 'saint-francis', away: 'mitty', hs: 1, as: 0, date: '2026-10-30', league: false });
    expect(g.postseason).toEqual({ kind: 'scval-crossover', leagueId: 'scval', via: 'config-pairing' });
    expect(g.countsFor).toBeNull();
  });

  it('tags a De Anza–El Camino game inside the crossover window (Oct 29) as the crossover, even when MaxPreps marks it a playoff', () => {
    // 2026: Mitty v St. Ignatius (#1 v #1) was played Thu Oct 29, a day ahead of the schedule's Fri Oct 30.
    const moved = game({ home: 'mitty', away: 'st-ignatius', hs: 1, as: 0, date: '2026-10-29', league: false });
    expect(moved.postseason).toEqual({ kind: 'scval-crossover', leagueId: 'scval', via: 'config-pairing' });
    expect(moved.countsFor).toBeNull();
    // Valley Christian v Palo Alto (#3 v #3), also Oct 29, carries MaxPreps' playoff type: rule 1 still wins.
    const flagged = game({
      home: 'valley-christian', away: 'palo-alto', hs: 2, as: 1, date: '2026-10-29', league: false,
      contestTypes: { home: 4, away: 4 },
    });
    expect(flagged.postseason).toEqual({ kind: 'scval-crossover', leagueId: 'scval', via: 'config-pairing' });
    // A day before the window is not a crossover.
    const early = game({ home: 'mitty', away: 'st-ignatius', hs: 1, as: 0, date: '2026-10-28', league: false });
    expect(early.postseason).toBeNull();
  });

  it('tags an Oct 31 Santa Teresa–Mt. Hamilton game as the BVAL play-in', () => {
    const g = game({ home: 'live-oak', away: 'gilroy', hs: 1, as: 0, date: '2026-10-31' });
    expect(g.postseason).toEqual({ kind: 'bval-play-in', leagueId: 'bval', via: 'config-pairing' });
  });

  it('tags a De Anza pair on or after Nov 7 as CCS and does not count it', () => {
    for (const date of ['2026-11-07', '2026-11-14']) {
      const g = game({ home: 'saint-francis', away: 'st-ignatius', hs: 1, as: 0, date });
      expect(g.postseason).toEqual({ kind: 'ccs', leagueId: 'scval', via: 'ccs-window' });
      expect(g.countsFor).toBeNull();
    }
    const before = game({ home: 'saint-francis', away: 'st-ignatius', hs: 1, as: 0, date: '2026-11-06' });
    expect(before.countsFor).toBe('de-anza');
  });

  it('reduces to isLeague && leagueDivision on every game of the frozen 2026-10-02 snapshot', () => {
    // The file's own tags are cleared, so every one below is classifyGames' own.
    const untagged = (readGoldenSnapshot().games as Game[]).map((g) => ({ ...g, postseason: null, countsFor: null }));
    const classified = classifyGames(untagged);
    expect(classified).toHaveLength(158);
    for (const g of classified) {
      expect(g.postseason, g.contestId).toBeNull();
      expect(g.countsFor, g.contestId).toBe(g.isLeague ? g.leagueDivision : null);
    }
  });
});

describe('classify: EAL (contest-type evidence, no official schedule)', () => {
  it('counts a game MaxPreps marks a league game between two EAL teams, with no official stamp', () => {
    const g = game({ home: 'chico', away: 'davis', hs: 2, as: 1, date: '2026-09-21' });
    expect(g.official).toBeUndefined();
    expect(g.postseason).toBeNull();
    expect(g.countsFor).toBe('eal');
    // The last scheduled league day still counts.
    expect(game({ home: 'davis', away: 'pleasant-valley', hs: 0, as: 1, date: '2026-10-28' }).countsFor).toBe('eal');
  });

  it('counts a 1 v 1 win like any other league game', () => {
    const g = game({ home: 'chico', away: 'davis', hs: 1, as: 1, date: '2026-09-28', results: { home: 'W', away: 'L' } });
    expect(g.decider).toBe('SO');
    expect(g.countsFor).toBe('eal');
  });

  it('never counts a game MaxPreps does not mark as a league game', () => {
    const g = game({ home: 'chico', away: 'davis', hs: 2, as: 1, league: false });
    expect(g.leagueDivision).toBe('eal');
    expect(g.countsFor).toBeNull();
  });

  it('never counts a contestType 2, 4 or 5 row (tournament, postseason, 2025’s EAL tournament code)', () => {
    for (const ct of [2, 4, 5]) {
      const one = game({ home: 'lassen', away: 'corning', hs: 3, as: 0, date: '2026-09-15', contestTypes: { home: 0, away: ct } });
      expect(one.isLeague, `contestType ${ct}`).toBe(true);
      expect(one.countsFor, `contestType ${ct}`).toBeNull();
    }
  });

  it('tags a contestType 4 game between two EAL teams as the league’s postseason', () => {
    const g = game({ home: 'chico', away: 'pleasant-valley', hs: 1, as: 0, date: '2026-10-20', contestTypes: { home: 4, away: 4 } });
    expect(g.postseason).toEqual({ kind: 'league-postseason', leagueId: 'eal', via: 'contest-type-4' });
    expect(g.countsFor).toBeNull();
  });

  it('tags a game between two EAL teams on or after Oct 30 as the Super Regional, not a league game', () => {
    for (const date of ['2026-10-30', '2026-10-31']) {
      const g = game({ home: 'chico', away: 'pleasant-valley', hs: 2, as: 1, date });
      expect(g.postseason).toEqual({ kind: 'league-postseason', leagueId: 'eal', via: 'league-postseason-window' });
      expect(g.countsFor).toBeNull();
    }
    const before = game({ home: 'chico', away: 'pleasant-valley', hs: 2, as: 1, date: '2026-10-29' });
    expect(before.postseason).toBeNull();
    expect(before.countsFor).toBe('eal');
  });

  it('tags an EAL team’s contestType 4 game against a CCS team as other, never CCS or the EAL postseason', () => {
    const g = game({ home: 'chico', away: 'cupertino', hs: 1, as: 0, contestTypes: { home: 4, away: 4 } });
    expect(g.postseason).toEqual({ kind: 'other', leagueId: null, via: 'contest-type-4' });
    expect(g.countsFor).toBeNull();
    const mcal = game({ home: 'davis', away: 'tamalpais', hs: 1, as: 0, date: '2026-10-31' });
    expect(mcal.postseason).toBeNull();
    expect(mcal.countsFor).toBeNull();
  });

  it('never gives SCVAL the league-postseason tag', () => {
    const late = game({ home: 'saint-francis', away: 'st-ignatius', hs: 1, as: 0, date: '2026-10-31' });
    expect(late.postseason).toBeNull();
    expect(late.countsFor).toBe('de-anza');
    const ct4 = game({ home: 'saint-francis', away: 'st-ignatius', hs: 1, as: 0, date: '2026-11-07', contestTypes: { home: 4, away: 0 } });
    expect(ct4.postseason).toEqual({ kind: 'ccs', leagueId: 'scval', via: 'contest-type-4' });
    expect(ct4.countsFor).toBeNull();
    // A tournament row never counts toward a league record, in SCVAL as everywhere: a game one row flags league (0) and
    // the other tournament (2) is not a league game.
    const ct2 = game({ home: 'saint-francis', away: 'st-ignatius', hs: 1, as: 0, contestTypes: { home: 0, away: 2 } });
    expect(ct2.countsFor).toBeNull();
  });
});

describe('classify: the LA independents (membership, DESIGN §24.10)', () => {
  it('counts a game between two independents inside the group’s span, flagged by MaxPreps or not', () => {
    // Harvard-Westlake 5, Glendora 0 on Sep 8 (MaxPreps: non-league) and Bonita 2, Chaminade 1 on Sep 29 (MaxPreps:
    // a Sunset league game): both count for the group's table.
    for (const league of [true, false]) {
      const g = game({ home: 'harvard-westlake', away: 'glendora', hs: 5, as: 0, date: '2026-09-08', league });
      expect(g.leagueDivision, `league flag ${league}`).toBe('independents');
      expect(g.countsFor, `league flag ${league}`).toBe('independents');
      expect(classifyGame(g), `league flag ${league}`).toBe('independents');
      expect(g.postseason).toBeNull();
    }
    expect(game({ home: 'chaminade', away: 'bonita', hs: 1, as: 2, date: '2026-09-29' }).countsFor).toBe('independents');
    // A tournament row never counts; nor does a game before the group's first (Sep 8).
    expect(
      game({ home: 'harvard-westlake', away: 'glendora', hs: 5, as: 0, date: '2026-09-08', contestTypes: { home: 2, away: 2 } }).countsFor,
    ).toBeNull();
    expect(game({ home: 'harvard-westlake', away: 'glendora', hs: 5, as: 0, date: '2026-09-01', league: false }).countsFor).toBeNull();
  });

  it('counts no game against a league team, flagged or not, and leaves that team’s league untouched', () => {
    const g = game({ home: 'great-oak', away: 'harvard-westlake', hs: 2, as: 4, date: '2026-08-18' });
    expect(g.countsFor).toBeNull();
    // Bonita at Great Oak, Aug 27: MaxPreps marks it a Sunset league game; Bonita is an independent here, so it
    // counts for neither table.
    const flagged = game({ home: 'great-oak', away: 'bonita', hs: 1, as: 0, date: '2026-08-27' });
    expect(flagged.leagueDivision).toBeNull();
    expect(flagged.countsFor).toBeNull();
    const sunset = game({ home: 'chaparral', away: 'great-oak', hs: 0, as: 2, date: '2026-10-16' });
    expect(sunset.countsFor).toBe('sunset');
  });
});

describe('classify: San Diego (membership, DATA-SOURCES §3.1)', () => {
  // City Western's leaguePlay is Sep 1 – Oct 30; every pair of division-mates meets twice on MaxPreps'
  // schedules, flagged by MaxPreps or not.
  it('counts a game between two City Western teams whether or not MaxPreps flags it a league game', () => {
    const flagged = game({ home: 'la-jolla', away: 'scripps-ranch', hs: 2, as: 1, date: '2026-09-15' });
    expect(flagged.countsFor).toBe('city-western');
    const unflagged = game({
      home: 'la-jolla', away: 'scripps-ranch', hs: 2, as: 1, date: '2026-09-15',
      league: false, contestTypes: { home: 1, away: 1 },
    });
    expect(unflagged.isLeague).toBe(false);
    expect(unflagged.countsFor).toBe('city-western');
    // Patrick Henry: MaxPreps flags none of its league games (inventory read Mon Oct 5 Pacific).
    const henry = game({ home: 'patrick-henry', away: 'point-loma', hs: 0, as: 3, date: '2026-09-22', league: false });
    expect(henry.countsFor).toBe('city-eastern');
    expect(henry.official).toBeUndefined();
  });

  it('never counts a tournament (contestType 2) or postseason (4) row, on either side', () => {
    for (const types of [{ home: 2, away: 2 }, { home: 0, away: 2 }, { home: 1, away: 4 }]) {
      const g = game({ home: 'la-jolla', away: 'scripps-ranch', hs: 1, as: 0, date: '2026-09-15', contestTypes: types });
      expect(g.countsFor, JSON.stringify(types)).toBeNull();
    }
  });

  it('counts only inside the division’s leaguePlay (Metro South Bay from Oct 7, every division to Oct 30)', () => {
    expect(game({ home: 'hilltop', away: 'southwest', hs: 1, as: 0, date: '2026-10-06' }).countsFor).toBeNull();
    expect(game({ home: 'hilltop', away: 'southwest', hs: 1, as: 0, date: '2026-10-07' }).countsFor).toBe('metro-south-bay');
    expect(game({ home: 'hilltop', away: 'southwest', hs: 1, as: 0, date: '2026-10-30' }).countsFor).toBe('metro-south-bay');
    const late = game({ home: 'hilltop', away: 'southwest', hs: 1, as: 0, date: '2026-10-31' });
    expect(late.postseason).toBeNull();
    expect(late.countsFor).toBeNull();
  });

  it('counts a game leagueGameOverrides names on a day before or after leaguePlay, and only between division-mates', () => {
    const moved = (date: string, over: Partial<GameSpec> = {}) =>
      game({ home: 'la-jolla', away: 'scripps-ranch', hs: 2, as: 1, date, contestId: MOVED_ID, ...over });
    for (const date of ['2026-08-29', '2026-10-31']) {
      expect(moved(date, { contestId: undefined }).countsFor, date).toBeNull();
      expect(moved(date).countsFor, date).toBe('city-western');
      // Another league's pair, and two divisions of this one, count in no table however they are named.
      expect(moved(date, { away: 'eastlake' }).countsFor, date).toBeNull();
      expect(moved(date, { home: 'mission-bay', away: 'clairemont' }).countsFor, date).toBeNull();
    }
    expect(moved('2026-08-29', { hs: undefined, as: undefined, status: 'scheduled' }).countsFor).toBe('city-western');
  });

  it('counts a scheduled division game too (a missing league result is any past one without a score)', () => {
    const g = game({ home: 'escondido', away: 'vista', date: '2026-10-12', league: false });
    expect(g.status).toBe('scheduled');
    expect(g.countsFor).toBe('valley');
  });

  it('counts a game MaxPreps flags between two City divisions in neither table, and says why', () => {
    // Mission Bay (City Western) played five City Eastern teams that MaxPreps marks as league games.
    const g = game({ home: 'mission-bay', away: 'clairemont', hs: 1, as: 2, date: '2026-09-16' });
    expect(g.leagueDivision).toBeNull();
    expect(g.countsFor).toBeNull();
    const note = 'MaxPreps marks this as a league game; it is between two divisions of the City Conference, so it counts in neither table.';
    expect(g.provenance.classificationNote).toBe(note);
    expect(crossDivisionNote(g)).toBe(note);
    expect(classifyGames([{ ...g, provenance: { ...g.provenance, classificationNote: undefined } }])[0].provenance.classificationNote).toBe(note);
    // Unflagged, it is a plain non-league game: no note.
    const plain = game({ home: 'mission-bay', away: 'clairemont', hs: 1, as: 2, date: '2026-09-16', league: false });
    expect(plain.provenance.classificationNote).toBeUndefined();
    // Two conferences are two leagues: no note either.
    expect(game({ home: 'mission-bay', away: 'eastlake', hs: 1, as: 2, date: '2026-09-16' }).provenance.classificationNote).toBeUndefined();
  });

  it('never notes a cross-division game of a fixture-backed league (SCVAL: golden-gated)', () => {
    const g = game({ home: 'fremont', away: 'mitty', hs: 0, as: 3, date: '2026-09-16' });
    expect(g.countsFor).toBeNull();
    expect(g.provenance.classificationNote).toBeUndefined();
    expect(crossDivisionNote(g)).toBeNull();
  });

  it('keeps an existing classification note (the official match’s own)', () => {
    const g = game({ home: 'mission-bay', away: 'clairemont', hs: 1, as: 2, date: '2026-09-16' });
    const own = { ...g, provenance: { ...g.provenance, classificationNote: 'Not on the official schedule; not counted.' } };
    expect(classifyGames([own])[0].provenance.classificationNote).toBe('Not on the official schedule; not counted.');
  });
});

describe('classify: the San Diego Section playoffs tag (section-playoffs)', () => {
  it('tags a contestType 4 game between two San Diego teams, sharing a conference or not', () => {
    const same = game({ home: 'la-jolla', away: 'scripps-ranch', hs: 1, as: 0, date: '2026-11-04', contestTypes: { home: 4, away: 4 } });
    expect(same.postseason).toEqual({ kind: 'section-playoffs', leagueId: 'city', via: 'contest-type-4' });
    expect(same.countsFor).toBeNull();
    const across = game({ home: 'la-jolla', away: 'torrey-pines', hs: 1, as: 0, date: '2026-11-04', contestTypes: { home: 0, away: 4 } });
    expect(across.postseason).toEqual({ kind: 'section-playoffs', leagueId: null, via: 'contest-type-4' });
    expect(postseasonTagOf(across)).toBe('San Diego Section playoffs');
    expect(postseasonTagOf(same)).toBe('San Diego Section playoffs');
  });

  it('tags a game between two San Diego teams on or after Nov 2 by date, never as one league’s postseason', () => {
    const same = game({ home: 'la-jolla', away: 'scripps-ranch', hs: 3, as: 1, date: '2026-11-02' });
    expect(same.postseason).toEqual({ kind: 'section-playoffs', leagueId: 'city', via: 'section-postseason-window' });
    expect(same.countsFor).toBeNull();
    const across = game({ home: 'eastlake', away: 'torrey-pines', hs: 0, as: 0, date: '2026-11-14', results: { home: 'L', away: 'W' } });
    expect(across.postseason).toEqual({ kind: 'section-playoffs', leagueId: null, via: 'section-postseason-window' });
    expect(across.decider).toBe('SO');
    expect(game({ home: 'la-jolla', away: 'scripps-ranch', hs: 3, as: 1, date: '2026-11-01' }).postseason).toBeNull();
  });

  it('never tags a San Diego team against a team of another section as the Section playoffs', () => {
    const sunset = game({ home: 'torrey-pines', away: 'great-oak', hs: 1, as: 0, date: '2026-11-05', contestTypes: { home: 4, away: 4 } });
    expect(sunset.postseason).toEqual({ kind: 'other', leagueId: null, via: 'contest-type-4' });
    expect(game({ home: 'torrey-pines', away: 'great-oak', hs: 1, as: 0, date: '2026-11-05' }).postseason).toBeNull();
  });
});

describe('classify: Sunset (membership, no postseason; DESIGN §24.11)', () => {
  it('counts a game between two of the eight inside Sep 15 – Oct 31, flagged by MaxPreps or not, tournament rows aside', () => {
    expect(game({ home: 'marina', away: 'fountain-valley', hs: 0, as: 2, date: '2026-10-12' }).countsFor).toBe('sunset');
    // Fountain Valley 2-0 at Marina, Oct 12: MaxPreps marks it non-league; it counts.
    expect(game({ home: 'marina', away: 'fountain-valley', hs: 0, as: 2, date: '2026-10-12', league: false }).countsFor).toBe('sunset');
    expect(
      game({ home: 'marina', away: 'fountain-valley', hs: 0, as: 2, date: '2026-10-12', contestTypes: { home: 0, away: 2 } }).countsFor,
    ).toBeNull();
    // Before the first league game (Chaparral at Edison, Sep 15): nothing counts.
    expect(game({ home: 'edison', away: 'marina', hs: 1, as: 1, date: '2026-09-14', league: false }).countsFor).toBeNull();
    // A Sunset team against an independent: never a Sunset game, flagged or not (Bonita at Great Oak, Aug 27).
    expect(game({ home: 'great-oak', away: 'bonita', hs: 1, as: 0, date: '2026-08-27' }).countsFor).toBeNull();
  });

  it('counts one league game a pair: the earlier meeting of a pair that met twice is a non-league game, with its note', () => {
    // Fountain Valley at Edison, Sep 16 (inside league play; cifsshome.org: League in one entry, Non-League in the
    // other) and the pair's league game, Oct 9 (League in both).
    const first = game({ home: 'edison', away: 'fountain-valley', hs: 7, as: 0, date: '2026-09-16', league: false, contestId: 'ee4807e9-e585-4d86-b92d-0f4fe84a5a56' });
    const second = game({ home: 'fountain-valley', away: 'edison', hs: 0, as: 11, date: '2026-10-09' });
    expect(first.countsFor).toBeNull();
    expect(second.countsFor).toBe('sunset');
    // Chaparral at Great Oak, Sep 11: MaxPreps flags both meetings; only the Oct 16 one counts.
    expect(game({ home: 'great-oak', away: 'chaparral', hs: 6, as: 0, date: '2026-09-11', contestId: '252ac948-674c-4374-aa07-5a0fa074ef17' }).countsFor).toBeNull();
    // Flagged a league game on MaxPreps or not, a named game does not count.
    expect(game({ home: 'edison', away: 'fountain-valley', hs: 7, as: 0, date: '2026-09-16', contestId: 'ee4807e9-e585-4d86-b92d-0f4fe84a5a56' }).countsFor).toBeNull();
    const note = 'Edison and Fountain Valley met twice; this earlier game is not counted as a Sunset league game. Their league game is the Oct 9 meeting, which both schools list as a league game on cifsshome.org.';
    expect(nonLeagueGameNote(first)).toBe(note);
    expect(nonLeagueGameNote(second)).toBeNull();
    const [classified, other] = classifyGames([first, second]);
    expect(classified.provenance.classificationNote).toBe(note);
    expect(other.provenance.classificationNote).toBeUndefined();
    // Each of the eight is named in the list so that every team is left with seven league games: Edison and
    // Fountain Valley lose two each, Chaparral, Great Oak, Marina and Temecula Valley two, Newport Harbor one,
    // Huntington Beach none (it met every team once).
    const sunset = LEAGUES.find((l) => l.id === 'sunset')!;
    expect(Object.keys(sunset.rules.nonLeagueGames ?? {})).toHaveLength(7);
  });

  it('tags a contestType 4 Sunset game other: the Southern Section holds no playoffs', () => {
    const g = game({ home: 'edison', away: 'marina', hs: 2, as: 1, date: '2026-10-20', contestTypes: { home: 4, away: 4 } });
    expect(g.postseason).toEqual({ kind: 'other', leagueId: 'sunset', via: 'contest-type-4' });
    expect(g.countsFor).toBeNull();
  });

  it('tags a Southern Section game inside the Tournament of Champions window as the tournament’s, whatever MaxPreps’ type', () => {
    // Round 1, Thu Oct 22: MaxPreps marks Huntington Beach's row a playoff (4) and Edison's a non-league game (1).
    const flagged = game({ home: 'huntington-beach', away: 'bonita', hs: 3, as: 0, date: '2026-10-22', league: false, contestTypes: { home: 4, away: 4 } });
    expect(flagged.postseason).toEqual({ kind: 'outside-tournament', leagueId: null, via: 'outside-tournament-window' });
    const plain = game({ home: 'edison', away: 'great-oak', hs: 3, as: 0, date: '2026-10-22', league: false });
    expect(plain.postseason).toEqual({ kind: 'outside-tournament', leagueId: 'sunset', via: 'outside-tournament-window' });
    // A tournament game never counts for the Sunset table, even inside its league play.
    expect(plain.countsFor).toBeNull();
    // The final, Thu Oct 29, a Sunset team against an LA independent: no shared league.
    const final = game({ home: 'huntington-beach', away: 'harvard-westlake', date: '2026-10-29', league: false });
    expect(final.postseason).toEqual({ kind: 'outside-tournament', leagueId: null, via: 'outside-tournament-window' });
    // Inside the window, a game with a side not in the tournament (Marina, Fountain Valley) is not the tournament's.
    const nonEntrant = game({ home: 'marina', away: 'fountain-valley', hs: 1, as: 0, date: '2026-10-23' });
    expect(nonEntrant.postseason).toBeNull();
    expect(nonEntrant.countsFor).toBe('sunset');
    const mixed = game({ home: 'edison', away: 'marina', hs: 2, as: 0, date: '2026-10-23' });
    expect(mixed.postseason).toBeNull();
    // Before the window a Sunset game is a Sunset game; a San Diego Section game inside it is not the tournament's.
    const earlier = game({ home: 'edison', away: 'great-oak', hs: 1, as: 0, date: '2026-10-20' });
    expect(earlier.postseason).toBeNull();
    expect(earlier.countsFor).toBe('sunset');
    const sds = game({ home: 'la-jolla', away: 'poway', hs: 1, as: 0, date: '2026-10-22', league: false });
    expect(sds.postseason).toBeNull();
  });
});

describe('classify: helpers', () => {
  it('lists the leagues of the registry sides', () => {
    expect(leaguesOf(game({ home: 'leigh', away: 'cupertino' }))).toEqual(['bval', 'scval']);
    expect(leaguesOf(game({ home: 'tamalpais', away: 'redwood' }))).toEqual(['mcal']);
    const g = game({ home: 'leigh', away: 'cupertino' });
    expect(leaguesOf({ ...g, away: { ...g.away, teamId: null, slug: null, name: 'Scripps Ranch' } })).toEqual(['bval']);
  });

  it('keeps an existing postseason tag and computes a missing one', () => {
    const g = game({ home: 'saint-francis', away: 'st-ignatius', hs: 1, as: 0, date: '2026-10-01' });
    const tagged = classifyGames([{ ...g, postseason: { kind: 'other', leagueId: null, via: 'contest-type-4' } }]);
    expect(tagged[0].postseason?.kind).toBe('other');
    expect(postseasonTag(g)).toBeNull();
  });

  it('isLeagueGame reads countsFor only', () => {
    expect(isLeagueGame({ countsFor: 'de-anza' })).toBe(true);
    expect(isLeagueGame({ countsFor: null })).toBe(false);
  });
});

describe('classify: the CCS bracket (rule 1c, the rule-2 gate and the widened 2b; 2026-10-29)', () => {
  const BRACKET: Game['bracket'] = {
    tournamentId: requireCcs().tournament!.id,
    bracketId: requireCcs().tournament!.division1BracketId,
    tournament: '2026 Central Coast Section Field Hockey Championship',
    name: 'Division 1',
    published: true,
    matchupId: null,
    url: requireCcs().bracketUrl!,
  };

  it('(a) tags a game whose MaxPreps row names the CCS tournament as the bracket, across two CCS leagues', () => {
    // Saint Francis (SCVAL) at Leigh (BVAL) on the quarterfinal date, typed non-league by MaxPreps.
    const g: Game = { ...game({ home: 'leigh', away: 'saint-francis', date: '2026-11-07', league: false }), bracket: BRACKET };
    expect(postseasonTag(g)).toEqual({ kind: 'ccs', leagueId: null, via: 'maxpreps-bracket' });
    // The name is the fallback for a re-created tournament under a new id; another tournament's row is not
    // requireCcs().
    const renamed: Game = { ...g, bracket: { ...BRACKET, tournamentId: '11111111-2222-4333-8444-555555555555' } };
    expect(postseasonTag(renamed)).toEqual({ kind: 'ccs', leagueId: null, via: 'maxpreps-bracket' });
    const other: Game = { ...renamed, bracket: { ...renamed.bracket!, tournament: 'Some Invitational' } };
    expect(postseasonTag(other)).toEqual({ kind: 'ccs', leagueId: null, via: 'ccs-window' }); // the date rule, not the feed
    expect(postseasonTag({ ...other, dateKey: '2026-11-03', dateLocal: '2026-11-03T16:00:00' })).toBeNull();
    // Before the quarterfinals too: the feed says which bracket, so the date is not needed.
    const early: Game = { ...game({ home: 'leigh', away: 'saint-francis', date: '2026-11-03', league: false }), bracket: BRACKET };
    expect(postseasonTag(early)).toEqual({ kind: 'ccs', leagueId: null, via: 'maxpreps-bracket' });
    for (const x of [g, renamed, early]) expect(classifyGames([{ ...x, postseason: null }])[0].countsFor, x.contestId).toBeNull();
  });

  it('(b) keeps a crossover the crossover even when MaxPreps files it under the CCS tournament (rule 1 first)', () => {
    const g: Game = { ...game({ home: 'saint-francis', away: 'mitty', hs: 1, as: 0, date: '2026-10-29', league: false }), bracket: BRACKET };
    expect(postseasonTag(g)).toEqual({ kind: 'scval-crossover', leagueId: 'scval', via: 'config-pairing' });
    expect(classifyGames([{ ...g, postseason: null }])[0].countsFor).toBeNull();
  });

  it('(c) tags two CCS teams of different leagues inside the bracket window as CCS by date (2b widened)', () => {
    // 2025 had cross-league rounds (Mitty @ Leigh, Monterey @ Los Altos, Willow Glen @ Carmel).
    const g = game({ home: 'carmel', away: 'saint-francis', hs: 1, as: 0, date: '2026-11-11', league: false, contestTypes: { home: 1, away: 1 } });
    expect(g.postseason).toEqual({ kind: 'ccs', leagueId: null, via: 'ccs-window' });
    expect(g.countsFor).toBeNull();
    const today = game({ home: 'carmel', away: 'saint-francis', hs: 1, as: 0, date: '2026-10-29', league: false, contestTypes: { home: 1, away: 1 } });
    expect(today.postseason).toBeNull();
    expect(today.countsFor).toBeNull();
  });

  it('(d) does not read MaxPreps’ playoff flag on two CCS teams as a CCS game before the quarterfinals', () => {
    // MaxPreps typed the 2026 Valley Christian v Palo Alto crossover 4/4; a flag alone proves no bracket game.
    const g = game({ home: 'leigh', away: 'cupertino', hs: 1, as: 0, date: '2026-11-03', league: false, contestTypes: { home: 4, away: 4 } });
    expect(g.postseason).toBeNull();
    expect(g.countsFor).toBeNull();
    const inWindow = game({ home: 'leigh', away: 'cupertino', hs: 1, as: 0, date: '2026-11-07', league: false, contestTypes: { home: 4, away: 4 } });
    expect(inWindow.postseason).toEqual({ kind: 'ccs', leagueId: null, via: 'contest-type-4' });
    // The gate is for CCS pairs only: an MCAL team's flagged game against a CCS team stays 'other' on any date.
    const mixed = game({ home: 'tamalpais', away: 'leigh', hs: 1, as: 0, date: '2026-11-03', contestTypes: { home: 4, away: 4 } });
    expect(mixed.postseason).toEqual({ kind: 'other', leagueId: null, via: 'contest-type-4' });
  });

  it('(e) tags a contestType-5 neutral pair of EAL teams on Oct 31 as the Super Regional, and on Oct 29 as nothing', () => {
    // 2025's Super Regional rows: contestType 5, homeAwayType 2, the round in contest.location.
    const base = game({ home: 'davis', away: 'chico', hs: 2, as: 1, date: '2026-10-31', league: false, contestTypes: { home: 5, away: 5 } });
    const neutral: Game = { ...base, site: 'neutral', venue: { text: 'Championship Final' } };
    expect(postseasonTag(neutral)).toEqual({ kind: 'league-postseason', leagueId: 'eal', via: 'league-postseason-window' });
    expect(classifyGames([{ ...neutral, postseason: null }])[0].countsFor).toBeNull();
    const before = { ...neutral, dateKey: '2026-10-29', dateLocal: '2026-10-29T12:00:00' };
    expect(postseasonTag(before)).toBeNull();
    expect(classifyGames([{ ...before, postseason: null }])[0].countsFor).toBeNull();
  });
});

describe('a tournament game never counts toward a league record', () => {
  it('holds in every league’s config', () => {
    for (const league of LEAGUES) expect(league.rules.excludeContestTypes, league.id).toContain(2);
  });

  it('leaves a game between division-mates out of the table when either row is a tournament row', () => {
    const pairs: Array<[string, string]> = [
      ['homestead', 'cupertino'], // SCVAL: MaxPreps' league flag
      ['chico', 'davis'], // EAL: MaxPreps' league flag
      ['torrey-pines', 'la-costa-canyon'], // San Diego: membership
      ['great-oak', 'edison'], // Sunset: membership
    ];
    for (const [home, away] of pairs) {
      const league = game({ home, away, hs: 1, as: 0, date: '2026-09-22', official: null });
      for (const contestTypes of [{ home: 2, away: 2 }, { home: 0, away: 2 }, { home: 2, away: 0 }]) {
        const tourney = game({ home, away, hs: 1, as: 0, date: '2026-09-22', official: null, contestTypes });
        expect(tourney.leagueDivision, `${home} v ${away}`).toBe(league.leagueDivision);
        expect(classifyGame(tourney), `${home} v ${away} ${JSON.stringify(contestTypes)}`).toBeNull();
      }
    }
  });
});
