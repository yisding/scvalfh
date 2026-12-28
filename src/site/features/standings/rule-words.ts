/**
 * What orders a league's table and where its games come from, in words, by `rules.orderScope` and the league's
 * `official` config. The EAL uses its points only to decide its title and publishes no standings (`'title'`); the
 * Sunset and the San Diego leagues publish no points rule and no standings at all (`'site'`, DESIGN §24.5), so every
 * sentence says the order is this site's own, never that a league rule requires it. A table ordered on the league record
 * is never said to be ordered on points: its `rules.points` only count wins. Held by the tests of
 * tests/site/features/standings and tests/site/routes/eal-views.test.ts.
 */
import type { DivisionConfig, LeagueConfig } from '../../../catalog/leagues/config/shape';
import { standaloneName } from '../../../catalog/leagues/league-names';
import { HAS_MAXPREPS } from '../../../catalog/sports/current';
import { ordersByRecord } from '../../../domain/standings/order';
import type { OfficialSourceId } from '../../../model/ids';
import { officialSourceFormat } from '../../words/official-source-format';

/** The official schedule link's label, by source. */
export function officialScheduleLabel(source: OfficialSourceId): string {
  return `Official schedule (${officialSourceFormat(source)})`;
}

/**
 * What a league's table is ordered on, for a description: 'points (3 a win, 1 a tie)', or 'league record'
 * where the record orders it (src/domain/standings/order.ts). `own` puts "this site’s" before the points of a
 * league that publishes no points rule.
 */
export function orderedOnWords(league: LeagueConfig, own = false): string {
  if (ordersByRecord(league.rules)) return 'league record';
  return `${own ? 'this site’s ' : ''}points (3 a win, 1 a tie)`;
}

/** `3-1-0`: the league's points for a win, a tie and a loss, from config (never typed into copy). */
function pointsWords(league: LeagueConfig): string {
  const { win, tie, loss } = league.rules.points;
  return `${win}-${tie}-${loss}`;
}

/** The order of a `'site'` league's table: 'this site’s 3-1-0 points', or 'this site’s own, by the share of games won'. */
function siteOrderWords(league: LeagueConfig): string {
  return ordersByRecord(league.rules) ? 'this site’s own, by the share of games won' : `this site’s ${pointsWords(league)} points`;
}

/** 'The order is this site’s 3-1-0 points; no Sunset rule orders the table.', for a league whose order is the site's. */
export function siteOrderSentence(league: LeagueConfig): string {
  return `The order is ${siteOrderWords(league)}; no ${league.shortName} rule orders the table.`;
}

/**
 * `SCVAL ranks by points (Art. VI §2), and so do we.` — from the league's citations. A league that
 * uses points only for its title (`orderScope: 'title'`, the EAL) publishes no standings, so the
 * sentence says the order is the site's. A league with no points rule at all (`'site'`: the Sunset and
 * the San Diego leagues) gets the site's own order, said as the site's, never as a league rule.
 */
export function rankRuleText(league: LeagueConfig): string {
  const { shortName: short } = league;
  const cite = league.rules.citations.pointsShort;
  switch (league.rules.orderScope) {
    case 'table':
      return ordersByRecord(league.rules)
        ? `${short} ranks by league record (${cite}), and so do we.`
        : `${short} ranks by points (${cite}), and so do we.`;
    case 'title':
      return `${short} decides its title on points (${cite}) and publishes no standings; this site orders the whole table by the same points.`;
    case 'site':
      return siteOrderSentence(league);
  }
}

/** The legend's sentence on whose order the table is (by `rules.orderScope`). */
export function orderLegendText(league: LeagueConfig): string {
  const short = league.shortName;
  // Where the league is the subject it is its `standaloneName` ('North publishes no standings' reads
  // as a direction; 'North County publishes…' cannot). A group of independents is plural.
  const subject = standaloneName(league.id);
  const publishes = league.independents ? 'publish' : 'publishes';
  switch (league.rules.orderScope) {
    case 'table': {
      const chain = league.rules.tiebreaks.default;
      return chain[chain.length - 1] === 'coaches-vote'
        ? `This order is our computation from published results, not a league ruling: the official tiebreak, including any coaches’ vote or coin flip, belongs to ${short}.`
        : chain[chain.length - 1] === 'coin-flip'
        ? `This order is our computation from published results, not a league ruling: the official tiebreak, including any coin flip, belongs to ${short}.`
        : `This order is our computation from published results, not a league ruling: the official tiebreak belongs to ${short}.`;
    }
    case 'title':
      return `This order is our computation from published results, not a league ruling: ${subject} ${publishes} no standings.`;
    case 'site':
      return `This order is our computation from published results, not a league ruling: ${subject} ${publishes} no standings${
        ordersByRecord(league.rules) ? '' : ' and no points rule'
      }, so the order is ${siteOrderWords(league)}.`;
  }
}

/**
 * The Notes source line: `Scheduled per <SHORT>`, or where a league with no document's games come from:
 * MaxPreps' league flag (the EAL, the Sunset: 'contest-type'), or every game between two division members
 * on MaxPreps' schedules (the San Diego leagues: 'membership', whose flag misses many league games). A group
 * of independents (the LA independents, DESIGN §24.10) is in no league, so its line is the
 * division's own note: why the five are grouped and what the table counts.
 */
export function scheduledPerText(league: LeagueConfig, official: DivisionConfig['official']): string {
  if (official.mode !== 'none') return `Scheduled per ${league.shortName}`;
  if (league.independents) return official.note.replace(/\.$/, '');
  // The subject is the league alone, so it is its `standaloneName`: 'North publishes no schedule' could
  // be read as a direction, 'North County publishes no schedule' cannot. Every other league's is its short name.
  const subject = standaloneName(league.id);
  // A build read from the league's own site (the VAL): its schedule page is every game this site has.
  if (!HAS_MAXPREPS) return `League games are every game on ${subject}’s own schedule page`;
  // A league whose own schedule exists but is not transcribed here (soccer's WCAL and WBAL), and the games its config
  // counts or leaves out by name.
  if (official.scheduleUrl !== undefined) {
    const { leagueGameOverrides, nonLeagueGames } = league.rules;
    const moved = leagueGameOverrides.length ? ', or moved out of it by the schools' : '';
    const extra = nonLeagueGames ? ', except a meeting the league’s schedule does not have' : '';
    return `League games are every game between two division members on MaxPreps’ schedules inside league play${moved}${extra} (${subject}’s own schedule is not copied here)`;
  }
  return league.rules.classification === 'membership'
    ? `League games are every game between two division members on MaxPreps’ schedules (${subject} publishes no schedule)`
    : `League games as MaxPreps marks them (${subject} publishes no schedule)`;
}
