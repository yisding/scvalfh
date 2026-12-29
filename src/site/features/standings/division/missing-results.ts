/**
 * The league results a table lacks, in words: past fixtures with no counted result, postponed ones, and the finals
 * whose score came from si.com. A league with no schedule document (`official.mode: 'none'`, the EAL) has only the
 * games MaxPreps marks as its own, so no sentence calls them "official".
 */
import type { DivisionConfig, LeagueConfig } from '../../../../catalog/leagues/config/shape';
import { monthDay } from '../../../../core/dates';
import { gameHref } from '../../../../domain/games/game-id';
import type { TeamSlug } from '../../../../model/ids';
import type { Team } from '../../../../model/team';
import type { MissingOfficialResult } from '../../../../store/season/standings';

/** One official league game dated before today with no counted result, or one postponed (never counted as missing). */
export interface MissingRowView {
  key: string;
  dateKey: string;
  /** `Sep 4` */
  dateLabel: string;
  /** `Hollister at Carmel` (postponed rows add ` — Postponed`). */
  matchup: string;
  /** `Sep 4 Hollister at Carmel` — the two above, as one line. */
  text: string;
  /** `si.com reports A x-y B; not counted: <note>` when si.com has a score this site did not publish. */
  sbliveNote: string | null;
  /**
   * The game page when a contest exists (score pending, live, postponed, or any row of a league with
   * no official schedule), so the matchup links there as a listed game does everywhere else; null
   * for a fixture no source has published.
   */
  href: string | null;
}

/** The intro of the missing-results list, by whether the league has a schedule document, and by its classification. */
export function missingIntroText(league: LeagueConfig, official: DivisionConfig['official'], label: string): string {
  if (official.mode !== 'none') {
    return `Games on ${league.name}’s official schedule, dated before today, with no counted result yet:`;
  }
  return league.rules.classification === 'membership'
    ? `Games between two ${label} teams on MaxPreps’ schedules, dated before today, with no counted result yet:`
    : `Marked by MaxPreps as ${league.shortName} league games, dated before today, with no counted result yet:`;
}

/**
 * `⚑ 1 official league result missing — listed below the table.` / `… results …`. `official: false`
 * (a league with no schedule document, the EAL) drops the word: `⚑ 1 league result missing — …`.
 */
export function missingBannerText(n: number, opts: { official?: boolean } = {}): string {
  const kind = opts.official === false ? 'league' : 'official league';
  return n === 1
    ? `⚑ 1 ${kind} result missing — listed below the table.`
    : `⚑ ${n} ${kind} results missing — listed below the table.`;
}

/** The si.com backfill footnote under a table with a † (singular / plural, verbatim). */
export function backfillFootnoteText(n: number): string {
  return n === 1
    ? '† Includes 1 result from High School on SI (si.com) that MaxPreps does not have, counted under the site’s rules for missing or wrong scores (About → Sources).'
    : `† Includes ${n} results from High School on SI (si.com) that MaxPreps does not have, counted under the site’s rules for missing or wrong scores (About → Sources).`;
}

function teamShort(teams: readonly Team[], slug: TeamSlug | null, fallback: string): string {
  return (slug ? teams.find((t) => t.slug === slug)?.shortName : undefined) ?? fallback;
}

export function missingRowView(row: MissingOfficialResult, teams: readonly Team[], index: number): MissingRowView {
  const away = teamShort(teams, row.awaySlug, row.awayName);
  const home = teamShort(teams, row.homeSlug, row.homeName);
  const dateLabel = monthDay(row.dateKey);
  const matchup = row.kind === 'postponed' ? `${away} at ${home} — Postponed` : `${away} at ${home}`;
  return {
    key: `${row.dateKey}-${row.awaySlug ?? row.awayName}-${row.homeSlug ?? row.homeName}-${index}`,
    dateKey: row.dateKey,
    dateLabel,
    matchup,
    text: `${dateLabel} ${matchup}`,
    sbliveNote:
      row.kind === 'missing' && row.sblive
        ? `si.com reports ${away} ${row.sblive.away}-${row.sblive.home} ${home}; not counted: ${row.sblive.note}`
        : null,
    href: row.game ? gameHref(row.game) : null,
  };
}
