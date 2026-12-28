/**
 * What a standings page says of its order in the sports whose tables are ordered on the league record
 * (LeagueRules.orderBy 'win-pct': basketball and volleyball): the uneven-games footnote (page-footnotes.ts), the rank
 * rule and the legend (rule-words.ts). Config only: no snapshot is read.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

async function loadSport(sport: string) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  return {
    leagues: await import('../../../../src/catalog/leagues/leagues'),
    order: await import('../../../../src/domain/standings/order'),
    footnotes: await import('../../../../src/site/features/standings/page-footnotes'),
    words: await import('../../../../src/site/features/standings/rule-words'),
  };
}

afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe.each(['basketball', 'volleyball'])('a table ordered on the league record (%s)', (sport) => {
  let m: Awaited<ReturnType<typeof loadSport>>;
  beforeAll(async () => {
    m = await loadSport(sport);
  });

  it('is never said to be ordered on points, or to favour the team that has played more', () => {
    for (const league of m.leagues.LEAGUES) {
      expect(m.order.ordersByRecord(league.rules), league.id).toBe(true);
      const sentences = [
        ...league.divisions.map((d) => m.footnotes.unevenGpFootnote(league.id, { min: 1, max: 4, scheduled: d.gamesPerTeam })),
        m.words.rankRuleText(league),
        m.words.orderLegendText(league),
      ];
      for (const s of sentences) expect(s, league.id).not.toMatch(/\bpoints?\b/);
    }
  });

  it('says the independents’ order is this site’s, by the share of games won', () => {
    const league = m.leagues.getLeague('independents');
    expect(m.footnotes.unevenGpFootnote('independents', { min: 0, max: 6, scheduled: null })).toBe(
      'Teams have played between 0 and 6 games against other Independents teams, and there is no fixed league schedule, so some records rest on more games than others. ' +
        'The order is this site’s own, by the share of games won; no Independents rule orders the table.',
    );
    expect(m.words.rankRuleText(league)).toBe(
      'The order is this site’s own, by the share of games won; no Independents rule orders the table.',
    );
    expect(m.words.orderLegendText(league)).toBe(
      'This order is our computation from published results, not a league ruling: the CCS independents publish no standings, so the order is this site’s own, by the share of games won.',
    );
  });

  it('says a league’s own rules order it, with a fixed schedule and without', () => {
    const order = 'The order is the share of league games won, as AAA rules require.';
    expect(m.footnotes.unevenGpFootnote('aaa', { min: 0, max: 3, scheduled: null })).toBe(
      `Teams have played between 0 and 3 games against other AAA teams, and there is no fixed league schedule, so some records rest on more games than others. ${order}`,
    );
    expect(m.footnotes.unevenGpFootnote('aaa', { min: 3, max: 11, scheduled: 12 })).toBe(
      `Teams have played between 3 and 11 of 12 league games, so some records rest on more games than others. ${order}`,
    );
  });
});
