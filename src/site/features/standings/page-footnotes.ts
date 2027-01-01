/**
 * The games-played gap of a league's table when its teams are not level on games (DESIGN §15.7), printed under the
 * league's last table.
 */
import type { LeagueConfig } from '../../../catalog/leagues/config/shape';
import { getLeague } from '../../../catalog/leagues/leagues';
import { ordersByRecord } from '../../../domain/standings/order';
import type { LeagueId } from '../../../model/ids';
import { siteOrderSentence } from './rule-words';

/** The uneven-GP footnote's last sentence: whose order the table is, by `rules.orderScope`. */
function unevenOrderSentence(league: LeagueConfig): string {
  switch (league.rules.orderScope) {
    case 'table':
      return ordersByRecord(league.rules)
        ? `The order is the share of league games won, as ${league.shortName} rules require.`
        : `The order is points, as ${league.shortName} rules require.`;
    case 'title':
      return `The order is points, which ${league.shortName} uses to decide its title.`;
    case 'site':
      // Never "rules require": no Southern California league publishes a points rule (copy-rules).
      return siteOrderSentence(league);
  }
}

/**
 * The games-played sentence of the uneven-GP footnote (DESIGN §15.7), or null when every team with results
 * has played within one game of the others. With a fixed schedule (`scheduled` = DivisionConfig.gamesPerTeam)
 * it reads 'Teams have played between 9 and 12 of 16 league games, so points favour teams that have played
 * more.' A league with no fixed schedule (gamesPerTeam null: the Sunset and the independents, whose schedules
 * are their teams' own) has no "of N" to say; its sentence says what the gap is instead. A table ordered on the league record
 * favours no team for playing more, so there the gap is only what each record rests on. The rest of the footnote,
 * how the table is ordered, is unevenGpFootnote's below, which reads this.
 */
export function unevenGamesSentence(
  leagueId: LeagueId,
  spread: { min: number; max: number; scheduled: number | null },
): string | null {
  if (spread.max - spread.min < 2) return null;
  const { rules, shortName } = getLeague(leagueId);
  const effect = ordersByRecord(rules)
    ? 'some records rest on more games than others'
    : 'points favour teams that have played more';
  const played = `Teams have played between ${spread.min} and ${spread.max}`;
  if (spread.scheduled !== null) return `${played} of ${spread.scheduled} league games, so ${effect}.`;
  // 'membership' with no fixed schedule (the Sunset, the LA independents): every game between two members counts,
  // so the gap is in games played against each other; 'contest-type' with none (no league today): MaxPreps' flag.
  const games =
    rules.classification === 'membership'
      ? `games against other ${shortName} teams`
      : `of the games MaxPreps marks as ${shortName} league games`;
  return `${played} ${games}, and there is no fixed league schedule, so ${effect}.`;
}

/**
 * The uneven-GP footnote (DESIGN §15.7), or null when every team has played within one game of the
 * others. MCAL adds its incomplete-schedule rule; a league whose points decide only its title (EAL)
 * does not say its rules require the order, and a 'site' league says the order is the site's. A league
 * with no fixed schedule (`scheduled` null: the Sunset) gets unevenGamesSentence's no-"of N" variant.
 */
export function unevenGpFootnote(
  leagueId: LeagueId,
  spread: { min: number; max: number; scheduled: number | null },
): string | null {
  const games = unevenGamesSentence(leagueId, spread);
  if (games === null) return null;
  const league = getLeague(leagueId);
  const base = `${games} ${unevenOrderSentence(league)}`;
  const incomplete = league.rules.citations.incomplete;
  return incomplete
    ? `${base} If the season ends with games unplayed, ${incomplete}; we will show that order then.`
    : base;
}
