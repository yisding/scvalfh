/**
 * One division's full table on /standings/<league> (DESIGN §15.7): its rows, the words around them and its notes.
 *
 * Pure: records come in (standings, teams, cross-check rows, per-row context, missing results) and strings and arrays
 * go out, so a test can run it over any snapshot. League facts (headings, ladders, citations, official sources, the
 * cross-check trust) come from config, never from a map keyed by division id. What it decides is a by-law:
 *
 *  - src/domain/standings/engine.ts has ranked the rows; nothing here sorts them again.
 *  - A league with no fixed schedule (`gamesPerTeam` null: the Sunset) has no "of N", so no LEFT or MAX column.
 *  - Places can be SHARED (a coin flip, a blind draw, a play-in), so the ladder line is counted, not assumed.
 *  - A division label is rendered only through `divisionHeading()`: a single-division league has none, and MaxPreps'
 *    own table names are never a string here.
 */
import { comparisonOf, mismatchNotes } from './comparison';
import { standingsRows } from '../standings-rows';
import type { LeagueConfig } from '../../../../catalog/leagues/config/shape';
import { getDivision, getLeague, leagueStandingsUrl, regionOf } from '../../../../catalog/leagues/leagues';
import { divisionHeading } from '../../../../catalog/leagues/league-names';
import { shortDate } from '../../../../core/dates';
import { postseasonHref } from '../../../../domain/postseason/postseason-kind';
import { crossCheckSkipReason } from '../../../../domain/standings/cross-check';
import type { DivisionId, LeagueId, TeamId } from '../../../../model/ids';
import type { CrossCheckRow } from '../../../../model/run-report';
import type { Standing } from '../../../../model/standings';
import type { Team } from '../../../../model/team';
import type { MissingOfficialResult, StandingContext } from '../../../../store/season/standings';
import { ladderLineAfter, ladderRow } from '../ladder-line';
import { officialScheduleLabel, rankRuleText, scheduledPerText } from '../rule-words';
import type { StandingsRowData } from '../standings-table/types';
import type { ComparisonView, MismatchNote } from './comparison';
import type { MissingRowView } from './missing-results';
import { backfillFootnoteText, missingBannerText, missingIntroText, missingRowView } from './missing-results';

export interface DivisionView {
  division: DivisionId;
  leagueId: LeagueId;
  /** `divisionHeading(division)`: null for a single-division league. */
  heading: string | null;
  /** The section kicker: the heading, or `League table` for a single-division league. */
  kicker: string;
  /** How a sentence names this table: the heading, or the league's short name. */
  label: string;
  rows: StandingsRowData[];
  context: ReadonlyMap<TeamId, StandingContext>;
  /** The table's `<caption>`, visually hidden. */
  caption: string;
  /** Division-specific notes (pending games, no league results yet), visible in the Notes block. */
  footnotes: string[];
  /** 1-based row index to draw the 2px ladder line after (`DivisionConfig.ladderLine`). */
  berthRuleAfter?: number;
  /** A league with no postseason (the Sunset): `postseason.note` and its source link; null for every other league. */
  noPostseason: { note: string; sourceLabel: string; sourceUrl: string } | null;
  /**
   * `/playoffs#<league>` for a CCS league or an unbracketed tournament (its card on /playoffs),
   * `/playoffs/<league>` for a league tournament.
   */
  playoffsHref: string;
  mismatches: MismatchNote[];
  comparison: ComparisonView;
  /** Rows of kind 'missing', then the postponed ones (listed after them, never counted). */
  missing: MissingRowView[];
  postponed: MissingRowView[];
  /**
   * `Games on <League>’s official schedule, dated before today, with no counted result yet:`, or, for
   * a league with no schedule document, `Marked by MaxPreps as <SHORT> league games, dated before
   * today, with no counted result yet:`.
   */
  missingIntro: string;
  /** The one-line banner above the table; null when nothing is missing. */
  missingBanner: string | null;
  /** The banner's link target, `missing-<division>`. */
  missingId: string;
  /** The † footnote; null when no counted score came from si.com. */
  backfillFootnote: string | null;
  /** The league's schedule document; null when it publishes none (`official.mode: 'none'`). */
  officialSchedule: { href: string; label: string } | null;
  /**
   * `Scheduled per <SHORT>` — the source line beside the official schedule link; for a league with no
   * document, `League games as MaxPreps marks them (<SHORT> publishes no schedule)`.
   */
  scheduledPer: string;
  /**
   * The Notes block's sentence after a place difference MaxPreps' win-percentage order explains
   * (`rankRuleText`, from config).
   */
  rankRule: string;
  /** MaxPreps' table for this division; null when MaxPreps publishes none (the San Diego Section's Valley). */
  sourceUrl: string | null;
  /** Why there is no MaxPreps table to link or compare (`crossCheckSkipReason`), or null. */
  sourceSkipped: string | null;
  throughDate: string | null;
  leagueFinals: number;
  pendingLeagueGames: number;
}

export interface DivisionViewInput {
  division: DivisionId;
  /** Already sorted and ranked by src/domain/standings/engine.ts. */
  standings: readonly Standing[];
  teams: readonly Team[];
  /** Cross-check rows of the league (filtered to this division's teams here). */
  crossCheck: readonly CrossCheckRow[];
  /** `getStandingContext(division)`. */
  context: ReadonlyMap<TeamId, StandingContext>;
  /** `getMissingOfficialResults(division)`. */
  missing: readonly MissingOfficialResult[];
  /** Counted finals of this division whose score came from si.com. */
  backfilledGames: number;
  /** dateKey of the most recent league game with a published result. */
  throughDate: string | null;
  leagueFinals: number;
  pendingLeagueGames: number;
  /**
   * src/store/season/postseason.ts `isPlayoffPictureReady(league)`: false while too few league games are in for the
   * table to speak for the postseason, so the table draws no qualification line. Default true.
   */
  pictureReady?: boolean;
}

/**
 * What a sentence calls the table. "Division" only for NorCal, where the leagues call their groupings divisions
 * (SCVAL's De Anza, BVAL's Mt. Hamilton). The San Diego Section's alignment calls City Western or Palomar a league
 * inside a conference, and its own "Division I" / "Division II" are playoff tiers, so a SoCal caption reads "Palomar
 * league standings". A group of independents is named in full: 'LA independents standings', never 'Independent
 * league standings' (DESIGN §24.10).
 */
function tableWords(league: LeagueConfig, heading: string | null): string {
  if (heading) return regionOf(league.id) === 'socal' ? `${heading} league standings` : `${heading} Division league standings`;
  return league.independents ? `${league.name} standings` : `${league.shortName} league standings`;
}

/** The division's own notes. In words, not a list of column codes: "anywhere above" is the whole claim. */
function footnotesOf(pendingLeagueGames: number, leagueFinals: number): string[] {
  const notes: string[] = [];
  if (pendingLeagueGames > 0) {
    notes.push(
      pendingLeagueGames === 1
        ? '1 past league game has no score yet, so it isn’t counted anywhere above.'
        : `${pendingLeagueGames} past league games have no score yet, so they aren’t counted anywhere above.`,
    );
  }
  if (leagueFinals === 0) {
    notes.push('No league result has been published yet, so no team has a record or a place.');
  }
  return notes;
}

export function buildDivisionView(input: DivisionViewInput): DivisionView {
  const config = getDivision(input.division);
  const league = getLeague(config.leagueId);
  const { postseason } = league;
  const heading = divisionHeading(input.division);
  const label = heading ?? league.shortName;
  const rows = standingsRows(input.standings, input.teams);

  // COUNTED, not assumed (ladderLineAfter). A division with no line (the EAL: every team is inside
  // the Super Regional's top six) draws none.
  const line = config.ladderLine;
  const berthRuleAfter = (input.pictureReady ?? true) ? (ladderLineAfter(rows.map(ladderRow), line?.after) ?? undefined) : undefined;

  const mismatches = mismatchNotes(rows, input.crossCheck);
  const missingOfKind = (kind: MissingOfficialResult['kind']) =>
    input.missing.filter((r) => r.kind === kind).map((r, i) => missingRowView(r, input.teams, i));
  const missing = missingOfKind('missing');

  const through = input.throughDate ? shortDate(input.throughDate) : null;
  const words = tableWords(league, heading);
  return {
    division: input.division,
    leagueId: league.id,
    heading,
    kicker: heading ?? 'League table',
    label,
    rows,
    context: input.context,
    caption: through
      ? `${words}, league games only, through ${through}. Computed from published results; unofficial.`
      : `${words}. No league game has been reported yet.`,
    footnotes: footnotesOf(input.pendingLeagueGames, input.leagueFinals),
    ...(berthRuleAfter ? { berthRuleAfter } : {}),
    noPostseason:
      postseason.kind === 'no-postseason'
        ? { note: postseason.note, sourceLabel: postseason.sourceLabel, sourceUrl: postseason.sourceUrl }
        : null,
    playoffsHref: postseasonHref(league),
    mismatches,
    comparison: comparisonOf(config, label, input.teams, mismatches),
    missing,
    postponed: missingOfKind('postponed'),
    missingIntro: missingIntroText(league, config.official, label),
    missingBanner:
      missing.length > 0 ? missingBannerText(missing.length, { official: config.official.mode !== 'none' }) : null,
    missingId: `missing-${input.division}`,
    backfillFootnote: input.backfilledGames > 0 ? backfillFootnoteText(input.backfilledGames) : null,
    officialSchedule:
      config.official.mode === 'none'
        ? null
        : { href: config.official.scheduleUrl, label: officialScheduleLabel(config.official.source) },
    scheduledPer: scheduledPerText(league, config.official),
    rankRule: rankRuleText(league),
    sourceUrl: leagueStandingsUrl(input.division),
    sourceSkipped: crossCheckSkipReason(input.division),
    throughDate: input.throughDate,
    leagueFinals: input.leagueFinals,
    pendingLeagueGames: input.pendingLeagueGames,
  };
}
