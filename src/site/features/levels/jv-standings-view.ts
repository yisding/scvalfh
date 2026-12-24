/**
 * The JV tables' view model: one block per division on `/jv` (`#<division>`), and a team's JV
 * place for its team page.
 *
 * Every number comes from src/store/levels/jv.ts (src/domain/levels/jv-standings.ts: JV league games take their varsity
 * counterpart's classification; tables order as the league's varsity tables do; a table is shown only once enough of the
 * played JV league games have a score). The copy says which of those it is, in words.
 *
 * SERVER-ONLY: reads src/store/levels/jv, which imports data/field-hockey/jv.json and the snapshot.
 */

import { listWords, ordinal, plural } from '../../../core/words';
import { monthDay } from '../../../core/dates';
import { recordString } from '../../../domain/games/record-words';
import { getJvClassification, getJvTable, getJvTables } from '../../../store/levels/jv';
import {
  JV_STANDINGS_MIN_REPORTED_SHARE,
  type JvClassification,
  type JvDivisionTable,
  type JvStandingRow,
} from '../../../domain/levels/jv-standings';
import { getDivision, getLeague, isSingleDivision } from '../../../catalog/leagues/leagues';
import { divisionHeading } from '../../../catalog/leagues/league-names';
import { orderHead, orderHeadWords, orderNoun, orderValue, ordersByRecord } from '../../../domain/standings/order';
import { AGAINST_ABBR, AGAINST_WORDS, FOR_ABBR, FOR_WORDS, RECORD_HEAD } from '../../words/score-words';
import { capitalized } from '../../words/capitalized';
import { jvSlotTeamFor } from '../../../domain/levels/jv-teams';
import { getTeamBySlug, teamsInDivision } from '../../../catalog/teams/teams';
import type { DivisionId, LeagueId, TeamSlug } from '../../../model/ids';
import type { Team } from '../../../model/team';
import { shortNameOf } from '../../words/team-short-name';
import { MAIN_LEVEL, SECOND_LEVEL } from '../../words/level-words';
import { jvTableHref } from './jv-counts-as';
import { HAS_MAXPREPS } from '../../../catalog/sports/current';

/** Where a second-level game is listed, as a sentence ends: on MaxPreps or si.com, or the league's own page (the VAL). */
const JV_SOURCES = HAS_MAXPREPS ? 'on MaxPreps or si.com' : 'on the league’s page';

export interface JvTableView {
  division: DivisionId;
  /** `de-anza`: the block's anchor on /jv; null in a single-division league, whose section is its anchor. */
  anchor: string | null;
  /** `De Anza JV` for a multi-division league, `SCVAL JV` for a single-division one. */
  title: string;
  status: JvDivisionTable['status'];
  /**
   * `team` is null for a JV slot team (York), which has no page; `mascot` is then its tile stem and
   * `slotHost` the school whose slot it plays (Santa Catalina), whose page lists its JV games.
   */
  rows: Array<{
    row: JvStandingRow;
    team: Team | null;
    mascot: string | null;
    slotHost: Team | null;
    /** The order column's cell: the row's points, or its winning percentage ('.750'). */
    orderText: string;
  }>;
  /** The table's column heads, the sport's and the league's: 'W-L-T' / 'W-L', 'Pts' / 'PCT', 'GF' / 'PF', 'GA' / 'PA'. */
  heads: {
    record: string;
    order: string;
    orderTitle: string;
    scoredFor: string;
    scoredForTitle: string;
    scoredAgainst: string;
    scoredAgainstTitle: string;
    /** 'JV league games counted', or '… of the 14 each team plays' where the league schedules the JV round. */
    gpTitle: string;
  };
  /**
   * The table lists its teams before any JV league game is played: every row unranked, no record yet. true
   * when the division has listed JV league games and none is played (`status` 'none-played' with rows).
   */
  preseason: boolean;
  /** "Ordered on the league record, as SCVAL's varsity tables are." / "Ordered on points (3 a win, 1 a tie)." */
  orderNote: string;
  /** "12 of the 56 games are listed from SCVAL's own schedule: MaxPreps does not have them yet." or null. */
  scheduleNote: string | null;
  /** "York plays the JV games of Santa Catalina, which fields varsity only, …" when the table has such a team. */
  slotNote: string | null;
  /** "12 of the 18 El Camino JV league games played so far have a score (2 are si.com’s †)." */
  coverage: string;
  /** "Through Sep 30." when the table is shown and has a counted final. */
  through: string | null;
  /** Why there is no table, when there is none. */
  emptyHeading: string | null;
  /** "Valley Christian has no JV league game on MaxPreps or si.com, so is not in the table." */
  absentNote: string | null;
  /** "Not counted: Valley Christian at Fremont, Sep 22 (no varsity game matches it)." Each game names its own reason. */
  uncountedNote: string | null;
}

/** Why an uncounted JV game is not counted, in words, for each reason src/domain/levels/jv-standings.ts gives. */
export const UNCOUNTED_REASON_WORDS: Readonly<Record<UncountedReason, string>> = {
  'no-varsity-counterpart': `no ${MAIN_LEVEL.long} game matches it`,
  ambiguous: `two ${MAIN_LEVEL.long} games are equally near it`,
  'varsity-postseason': `its ${MAIN_LEVEL.long} game is a postseason game`,
};

type UncountedReason = Extract<JvClassification, { kind: 'uncounted' }>['reason'];

const SHARE_WORDS = `${Math.round(JV_STANDINGS_MIN_REPORTED_SHARE * 100)}%`;

/** `De Anza JV` | `MCAL JV`. */
export function jvTableTitle(division: DivisionId): string {
  const heading = divisionHeading(division);
  return `${heading ?? getLeague(getDivision(division).leagueId).shortName} ${SECOND_LEVEL.short}`;
}

function viewOf(t: JvDivisionTable): JvTableView {
  const title = jvTableTitle(t.division);
  const isAre = (n: number) => `${n} ${n === 1 ? 'is' : 'are'}`;
  const marked = [
    t.sbliveScores > 0 ? `${isAre(t.sbliveScores)} si.com’s` : null,
    t.schoolSiteScores > 0 ? `${t.schoolSiteScores} from a school’s own athletics site` : null,
  ].filter((p): p is string => p !== null);
  const sblive = marked.length ? ` (${marked.join(', ')} †)` : '';
  const coverage =
    t.played === 0
      ? `No ${title} league game has been played yet${t.toCome > 0 ? `; ${isAre(t.toCome)} to come` : ''}.`
      : `${t.reported} of the ${plural(t.played, `${title} league game`)} played so far ${t.reported === 1 ? 'has' : 'have'} a score${sblive}.`;
  const emptyHeading =
    t.status === 'shown'
      ? null
      : t.status === 'none-played'
        ? t.rows.length === 0
          ? `No ${title} league games are listed.`
          : `No ${title} league games have been played yet.`
        : `Not enough ${title} results for a table yet.`;
  const absent = t.absent.map((slug) => shortNameOf(slug, slug));
  // No school of the division has a JV league game at all: one heading, one line, nothing else.
  const noneListed = t.rows.length === 0;
  const league = getLeague(t.league);
  const { rules } = league;
  const listed = t.played + t.toCome;
  return {
    heads: {
      record: RECORD_HEAD,
      order: ordersByRecord(rules) ? orderHead(rules) : 'Pts',
      orderTitle: orderHeadWords(rules),
      scoredFor: FOR_ABBR,
      scoredForTitle: capitalized(FOR_WORDS),
      scoredAgainst: AGAINST_ABBR,
      scoredAgainstTitle: capitalized(AGAINST_WORDS),
      gpTitle:
        t.gamesPerTeam === null
          ? `${SECOND_LEVEL.short} league games counted`
          : `${SECOND_LEVEL.short} league games counted, of the ${t.gamesPerTeam} each team plays`,
    },
    preseason: t.status === 'none-played' && t.rows.length > 0,
    orderNote: ordersByRecord(rules)
      ? `Ordered on the ${orderNoun(rules)}, as ${league.shortName}’s ${MAIN_LEVEL.long} tables are; teams level on it share a place.`
      : `Ordered on points (${rules.points.win} a win, ${rules.points.tie} a tie); teams level on points share a place.`,
    scheduleNote:
      t.fromSchedule > 0
        ? `${t.fromSchedule} of the ${plural(listed, 'listed game')} ${t.fromSchedule === 1 ? 'is' : 'are'} from ${league.shortName}’s own schedule, which sets the ${SECOND_LEVEL.short} round too: MaxPreps does not list ${t.fromSchedule === 1 ? 'it' : 'them'} yet.`
        : null,
    division: t.division,
    anchor: isSingleDivision(t.league) ? null : t.division,
    title,
    status: t.status,
    rows: t.rows.map((row) => ({
      row,
      team: row.slug ? getTeamBySlug(row.slug)! : null,
      mascot: row.slug ? null : (jvSlotTeamFor(row.jvFor ?? null)?.mascot ?? null),
      slotHost: !row.slug && row.jvFor ? (getTeamBySlug(row.jvFor) ?? null) : null,
      orderText: orderValue(rules, row.record),
    })),
    slotNote: slotNoteOf(t),
    coverage: noneListed
      ? `No ${title.endsWith(` ${SECOND_LEVEL.short}`) ? title.slice(0, -(SECOND_LEVEL.short.length + 1)) : title} school has a ${SECOND_LEVEL.short} league game ${JV_SOURCES}.`
      : t.status === 'too-few'
        ? `${coverage} A table needs ${SHARE_WORDS}.`
        : coverage,
    through: t.status === 'shown' && t.throughDate ? `Through ${monthDay(t.throughDate)}.` : null,
    emptyHeading,
    absentNote:
      absent.length && !noneListed
        ? `${listWords(absent)} ${absent.length === 1 ? 'has' : 'have'} no ${SECOND_LEVEL.short} league game ${JV_SOURCES}, so ${absent.length === 1 ? 'is' : 'are'} not in the table.`
        : null,
    uncountedNote: t.uncounted.length
      ? `Not counted: ${t.uncounted
          .map((g) => {
            const c = getJvClassification(g.contestId);
            const why = c?.kind === 'uncounted' ? ` (${UNCOUNTED_REASON_WORDS[c.reason]})` : '';
            return `${shortNameOf(g.away.slug, g.away.name)} at ${shortNameOf(g.home.slug, g.home.name)}, ${monthDay(g.dateKey)}${why}`;
          })
          .join('; ')}.`
      : null,
  };
}

/** The sentence that says who plays a varsity-only school's JV slot, when a division has one. */
function slotNoteOf(t: JvDivisionTable): string | null {
  const notes = teamsInDivision(t.division).flatMap((school) => {
    const slot = jvSlotTeamFor(school.slug);
    return slot
      ? [`${slot.name}, which fields ${SECOND_LEVEL.short} only, plays the ${SECOND_LEVEL.short} games of ${school.shortName}, which fields ${MAIN_LEVEL.long} only, in its place on ${getLeague(t.league).shortName}’s schedule.`]
      : [];
  });
  return notes.length ? notes.join(' ') : null;
}

/** A league's JV tables, in division order. */
export function buildJvTablesView(league: LeagueId): JvTableView[] {
  return getJvTables(league).map(viewOf);
}

/**
 * A team's JV line for its team page: `2nd in El Camino JV · 3-0-0` when its table is shown and it
 * has a result there; null otherwise. `href` is the table's anchor on /jv. On the page of a school whose
 * JV slot another team plays, that team's line, named: `York: 1st in PCAL JV · 4-0-1`.
 */
export function teamJvStanding(slug: TeamSlug): { line: string | null; href: string } | null {
  const team = getTeamBySlug(slug);
  if (!team) return null;
  const table = getJvTable(team.division);
  if (!table) return null;
  const href = jvTableHref(team.division);
  // A school whose JV slot another team plays (Santa Catalina) shows that team's row, named.
  const row = table.rows.find((r) => r.slug === slug) ?? table.rows.find((r) => r.slug === null && r.jvFor === slug);
  if (table.status !== 'shown' || !row || row.record.gp === 0) return { line: null, href };
  const whose = row.slug === slug ? '' : `${row.name}: `;
  return {
    line: `${whose}${row.shared ? 'T-' : ''}${ordinal(row.record.place)} in ${jvTableTitle(team.division)} · ${recordString(row.record)}`,
    href,
  };
}
