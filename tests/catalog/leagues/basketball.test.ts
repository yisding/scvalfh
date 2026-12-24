/**
 * The basketball build's own corrections (SCVAL_SPORT=basketball; docs/sports/basketball.md): the entries of
 * src/domain/corrections/basketball.ts as the pipeline and the loader read them, and the two AAA rows that are no league
 * game (src/catalog/leagues/config/basketball/aaa.ts). This file sets the switch before importing anything that reads
 * it, and vitest runs each test file in its own module graph, so field hockey's tests never see it. Nothing here reads a
 * file a refresh writes.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';

type Modules = {
  ledger: typeof import('../../../src/domain/corrections/ledger');
  entries: typeof import('../../../src/domain/corrections/basketball');
  dates: typeof import('../../../src/domain/corrections/date-correction');
  hosts: typeof import('../../../src/domain/corrections/host-correction');
  added: typeof import('../../../src/domain/results/added-games');
  results: typeof import('../../../src/domain/results/result-correction');
  classify: typeof import('../../../src/domain/games/classify');
  leagues: typeof import('../../../src/catalog/leagues/leagues');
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

  it('puts a game at the school its source names, with the visitor MaxPreps lists as host', () => {
    const cited = m.entries.BASKETBALL_LEDGER.fixtures.filter((f) => f.host);
    expect(cited.length).toBeGreaterThan(0);
    for (const f of cited) {
      const listed = m.builder.game({ home: f.away, away: f.home, date: f.dateKey, league: false, contestId: f.sources.maxpreps });
      const g = m.hosts.applyHostCorrection(listed);
      expect([g.home.slug, g.away.slug, g.site], m.ledger.fixtureKey(f)).toEqual([f.home, f.away, 'home']);
      expect(g.provenance.hostCorrection, m.ledger.fixtureKey(f)).toEqual({ maxprepsHome: f.away, source: f.host!.source, url: f.host!.url });
    }
  });

  it('reads the two morning starts as the afternoon and evening ones they are', () => {
    const start = (id: string) => {
      const f = m.ledger.LEDGER_VIEW.byContest.get(id)!;
      return m.dates.applyDateCorrection(m.builder.game({ home: f.home, away: f.away, date: f.dateKey, league: false, contestId: id }), m.ledger.LEDGER_VIEW.dates[id]).dateLocal;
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
