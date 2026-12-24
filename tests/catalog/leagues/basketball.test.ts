/**
 * The basketball build's own corrections (SCVAL_SPORT=basketball; docs/sports/basketball.md): the entries of
 * src/domain/corrections/basketball.ts as the pipeline and the loader read them, and the two AAA rows that are no league
 * game (src/catalog/leagues/config/basketball/aaa.ts). This file sets the switch before importing anything that reads
 * it, and vitest runs each test file in its own module graph, so field hockey's tests never see it. Nothing here reads a
 * file a refresh writes.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { Game } from '../../../src/model/game';

type Modules = {
  ledger: typeof import('../../../src/domain/corrections/ledger');
  entries: typeof import('../../../src/domain/corrections/basketball');
  dates: typeof import('../../../src/domain/corrections/date-correction');
  hosts: typeof import('../../../src/domain/corrections/host-correction');
  added: typeof import('../../../src/domain/results/added-games');
  results: typeof import('../../../src/domain/results/result-correction');
  classify: typeof import('../../../src/domain/games/classify');
  leagues: typeof import('../../../src/catalog/leagues/leagues');
  teams: typeof import('../../../src/catalog/teams/teams');
  crossLevel: typeof import('../../../src/domain/games/cross-level');
  slugs: typeof import('../../../src/domain/games/game-slug');
  builder: typeof import('../../support/game-builder');
};

let m: Modules;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'basketball');
  vi.resetModules();
  m = {
    ledger: await import('../../../src/domain/corrections/ledger'),
    entries: await import('../../../src/domain/corrections/basketball'),
    dates: await import('../../../src/domain/corrections/date-correction'),
    hosts: await import('../../../src/domain/corrections/host-correction'),
    added: await import('../../../src/domain/results/added-games'),
    results: await import('../../../src/domain/results/result-correction'),
    classify: await import('../../../src/domain/games/classify'),
    leagues: await import('../../../src/catalog/leagues/leagues'),
    teams: await import('../../../src/catalog/teams/teams'),
    crossLevel: await import('../../../src/domain/games/cross-level'),
    slugs: await import('../../../src/domain/games/game-slug'),
    builder: await import('../../support/game-builder'),
  };
});

describe('the basketball fixture ledger', () => {
  it('is this build’s ledger, and passes its own checks', () => {
    // Importing the ledger asserts it (src/domain/corrections/ledger.ts assertLedger), against the basketball registry.
    expect(m.ledger.LEDGER).toBe(m.entries.BASKETBALL_LEDGER);
    expect(() => m.ledger.assertLedger(m.entries.BASKETBALL_LEDGER)).not.toThrow();
  });

  it('cites each neutral site against the host MaxPreps lists, on MaxPreps’ page of that very game', () => {
    const neutral = m.entries.BASKETBALL_LEDGER.fixtures.filter((f) => f.neutral);
    expect(neutral.length).toBeGreaterThan(0);
    for (const f of neutral) {
      const id = f.sources.maxpreps!;
      const key = m.ledger.fixtureKey(f);
      expect(m.ledger.LEDGER_VIEW.hosts[id], key).toEqual({ home: f.home, neutral: true, source: f.neutral!.source, url: f.neutral!.url });
      expect(f.neutral!.url, key).toContain(`?c=${id}`);
      // A place the row's own note names, or, where the row has none, one MaxPreps names on other games of the event.
      expect(f.neutral!.source, key).toMatch(/^An? .+, (as MaxPreps’ own location note says \(“.+”\)|which MaxPreps names on .+ games there); MaxPreps lists .+ as host$/);
    }
  });

  it('puts a game at the school its source names, where MaxPreps lists the visitor as host or a neutral site', () => {
    const cited = m.entries.BASKETBALL_LEDGER.fixtures.filter((f) => f.host);
    expect(cited.length).toBeGreaterThan(0);
    for (const f of cited) {
      const key = m.ledger.fixtureKey(f);
      const neutral = /; MaxPreps lists it at a neutral site$/.test(f.host!.source);
      if (!neutral) expect(f.host!.source, key).toMatch(/; MaxPreps lists .+ as host$/);
      // A host outside the registry (College Park) is listed under its name only.
      const school = m.teams.getTeamBySlug(f.home) ? f.home : 'june-jordan';
      const built = m.builder.game({ home: f.away, away: school, date: f.dateKey, league: false, contestId: f.sources.maxpreps });
      const listed: Game = {
        ...built,
        site: neutral ? 'neutral' : 'home',
        ...(school === f.home ? {} : { away: { ...built.away, slug: null, name: 'College Park' } }),
      };
      const g = m.hosts.applyHostCorrection(listed);
      expect([m.slugs.sideSlug(g.home), g.away.slug, g.site], key).toEqual([f.home, f.away, 'home']);
      expect(g.provenance.hostCorrection, key).toEqual({ maxprepsHome: f.away, ...(neutral ? { maxprepsNeutral: true } : {}), source: f.host!.source, url: f.host!.url });
    }
  });

  it('has a school’s own tournament at that school: James Lick’s, Westmont’s, Palma’s and Watsonville’s', () => {
    const own = m.entries.BASKETBALL_LEDGER.fixtures.filter((f) => f.host?.source.endsWith('MaxPreps lists it at a neutral site'));
    expect(own.map((f) => `${f.dateKey} ${f.away} at ${f.home}`)).toEqual([
      '2026-12-02 aragon at james-lick',
      '2026-12-03 mountain-view at westmont',
      '2026-12-04 fremont at westmont',
      '2026-12-11 soquel at palma',
      '2026-12-11 hollister at watsonville',
      '2026-12-12 pajaro-valley at watsonville',
    ]);
    // The row's own note, MaxPreps' notes on the tournament's other games, or the NFHS Network's channel.
    for (const f of own) expect(f.host!.source, m.ledger.fixtureKey(f)).toMatch(/as MaxPreps’ own location note says \(“|which MaxPreps names on|which the NFHS Network has on/);
  });

  it('has the two Mission games of Rancho San Juan and St. Francis where and when the league’s schedule has them', () => {
    const { byContest, hosts } = m.ledger.LEDGER_VIEW;
    const [first, second] = ['b38fe612-8ffa-4c82-b26c-9bff0fa09b10', 'eb7f0479-687f-4322-897a-ec71753c822b'];
    expect(byContest.get(first)).toMatchObject({ dateKey: '2027-01-05', home: 'st-francis-watsonville', away: 'rancho-san-juan' });
    expect(byContest.get(second)).toMatchObject({ dateKey: '2027-01-27', home: 'rancho-san-juan', away: 'st-francis-watsonville' });
    const listed = {
      ...m.builder.game({ home: 'st-francis-watsonville', away: 'rancho-san-juan', date: '2027-01-26', status: 'scheduled', contestId: second }),
      dateLocal: '2027-01-26T19:00:00',
    };
    const g = m.hosts.applyHostCorrection(m.dates.applyDateCorrection(listed, m.ledger.LEDGER_VIEW.dates[second]));
    expect([g.dateLocal, g.home.slug, g.site]).toEqual(['2027-01-27T19:00:00', 'rancho-san-juan', 'home']);
    expect(g.provenance).toMatchObject({ dateCorrection: { maxprepsDateLocal: listed.dateLocal }, hostCorrection: { maxprepsHome: 'st-francis-watsonville', url: hosts[second].url } });
  });

  it('drops the second Mission row of each pair St. Francis entered twice, for the one the league’s schedule has', () => {
    const { duplicates, byContest } = m.ledger.LEDGER_VIEW;
    expect(duplicates).toMatchObject({
      '5c6d00f5-c6a2-4105-b2a4-993266d2de49': 'eb93690c-9c88-44e8-8a58-f97856530685',
      '0713580b-64aa-4f29-866f-9b04d5126c18': '3c5ddf8e-93ec-4938-8583-45b32ad837fe',
    });
    expect(byContest.get('eb93690c-9c88-44e8-8a58-f97856530685')).toMatchObject({ dateKey: '2027-01-12', home: 'st-francis-watsonville', away: 'monte-vista-christian' });
    expect(byContest.get('3c5ddf8e-93ec-4938-8583-45b32ad837fe')).toMatchObject({ dateKey: '2027-02-10', home: 'alisal', away: 'st-francis-watsonville' });
  });

  it('lists South San Francisco’s two Ocean games with Jefferson from the PAL’s schedule, each a league game', () => {
    const listed = m.ledger.LEDGER_VIEW.listed.filter((a) => a.away === 'jefferson');
    expect(listed.map((a) => a.reportedOn)).toEqual(['2026-12-24', '2026-12-24']);
    const games = listed.map((a) => m.added.addedGame(a, '2026-12-24T15:00:00.000Z')!);
    expect(games.map((g) => [g.dateLocal, g.home.slug, g.site, g.status, g.countsFor])).toEqual([
      ['2027-01-15T19:45:00', 'south-san-francisco', 'home', 'scheduled', 'ocean'],
      ['2027-02-05T19:45:00', 'south-san-francisco', 'neutral', 'scheduled', 'ocean'],
    ]);
    // The row MaxPreps has for the second is Jefferson's, against no school: it is dropped until MaxPreps names one.
    const row = m.builder.game({ home: 'jefferson', away: 'south-san-francisco', date: '2027-02-05', status: 'scheduled', contestId: '48be38b3-81d2-48b4-876c-6dbf95538a47' });
    expect(m.ledger.rejectionOf({ ...row, away: { ...row.away, teamId: m.crossLevel.NON_VARSITY_OPPONENT_ID, slug: null } })).toMatch(/“Non Varsity Opponent”, Feb 5/);
    expect(m.ledger.rejectionOf(row)).toBeUndefined();
  });

  it('lists KIPP San Francisco at O’Connell from the AAA’s schedule, a Division 1 game', () => {
    const listed = m.ledger.LEDGER_VIEW.listed.filter((a) => a.away === 'kipp-sf');
    const games = listed.map((a) => m.added.addedGame(a, '2026-12-24T15:00:00.000Z')!);
    expect(games.map((g) => [g.dateLocal, g.home.slug, g.site, g.status, g.countsFor])).toEqual([
      ['2027-01-15T17:30:00', 'oconnell', 'home', 'scheduled', 'aaa-d1'],
    ]);
  });

  it('keeps one of the two rows for Crystal Springs at Priory, which the WBAL’s schedule has once: the one with a time', () => {
    const { duplicates, byContest } = m.ledger.LEDGER_VIEW;
    expect(duplicates['8d47b524-de9a-485b-accf-24b89a4c63d1']).toBe('995e5998-086c-4b98-b591-4cc40e6b6ced');
    expect(byContest.get('995e5998-086c-4b98-b591-4cc40e6b6ced')).toMatchObject({ dateKey: '2027-02-02', home: 'priory', away: 'crystal-springs' });
  });

  it('reads the two morning starts as the afternoon and evening ones they are', () => {
    const start = (id: string) => {
      const f = m.ledger.LEDGER_VIEW.byContest.get(id)!;
      const cited = m.ledger.LEDGER_VIEW.dates[id];
      const row = m.builder.game({ home: f.home, away: f.away, date: f.dateKey, league: false, contestId: id });
      return m.dates.applyDateCorrection({ ...row, dateLocal: `${cited.from}:00` }, cited).dateLocal;
    };
    expect(start('f25cff42-9713-4897-84fb-808d878f7bcb')).toBe('2026-12-05T15:30:00');
    expect(start('d2a51d06-7686-4a09-aec3-27138937c086')).toBe('2026-12-11T18:30:00');
  });

  it('records June Jordan’s two forfeits in Division 2: one MaxPreps lists with no score, one it does not list', () => {
    const at = '2026-12-24T15:00:00.000Z';
    const listed = m.builder.game({ home: 'june-jordan', away: 'lycee-francais', date: '2026-12-08', status: 'score-pending', contestId: '6e09a26b-633f-4077-b0d8-eb8112ece4c4' });
    const absent = m.added.addedGame(m.ledger.LEDGER_VIEW.listed.find((a) => a.forfeitBy !== null)!, at)!;
    for (const g of [m.results.applyResultCorrection(listed), absent]) {
      expect([g.status, g.isForfeit, g.forfeitBy, g.home.slug, g.home.result, g.away.result, g.countsFor], g.contestId).toEqual(['final', true, 'home', 'june-jordan', 'L', 'W', 'aaa-d2']);
    }
    expect([absent.dateKey, absent.away.slug]).toEqual(['2026-12-10', 'ruth-asawa-sota']);
  });
});

describe('the AAA: a second game its schedule does not have', () => {
  it('is no league game, with the sentence its page prints, and the pair’s game on the schedule is one', () => {
    const rows = m.leagues.getLeague('aaa').rules.nonLeagueGames!;
    for (const [away, once, day, id] of [
      ['galileo', '2027-01-20', '2027-01-30', '546cb8cc-a39b-4257-8997-49cb5dd3439d'],
      ['lincoln-sf', '2027-01-15', '2027-02-06', 'fb916934-d4e3-4674-8715-8472c62bef84'],
    ]) {
      const second = m.builder.game({ home: 'lowell', away, date: day, contestId: id });
      expect([second.countsFor, m.classify.nonLeagueGameNote(second)], id).toEqual([null, rows[id]]);
      expect(m.builder.game({ home: 'lowell', away, date: once }).countsFor, away).toBe('aaa-d1');
    }
  });
});
