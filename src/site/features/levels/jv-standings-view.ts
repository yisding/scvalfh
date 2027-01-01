/**
 * The JV tables' view model: one block per division on `/jv` (`#<division>`), and a team's JV
 * place for its team page.
 *
 * Every number comes from src/store/levels/jv.ts (src/domain/levels/jv-standings.ts: JV league games take their varsity
 * counterpart's classification; tables order as the league's varsity tables do; a table is shown only once enough of
 * the played JV league games have a score). How, and why a game is not counted, is on /about#jv and on the game's own
 * page.
 *
 * SERVER-ONLY: reads src/store/levels/jv, which imports data/field-hockey/jv.json and the snapshot.
 */

import { ordinal } from '../../../core/words';
import { recordString } from '../../../domain/games/record-words';
import { getJvTable, getJvTables } from '../../../store/levels/jv';
import type { JvDivisionTable, JvStandingRow } from '../../../domain/levels/jv-standings';
import { getDivision, getLeague, isSingleDivision } from '../../../catalog/leagues/leagues';
import { divisionHeading } from '../../../catalog/leagues/league-names';
import { orderHead, orderHeadWords, orderValue, ordersByRecord } from '../../../domain/standings/order';
import { AGAINST_ABBR, AGAINST_WORDS, FOR_ABBR, FOR_WORDS, RECORD_HEAD } from '../../words/score-words';
import { capitalized } from '../../words/capitalized';
import { jvSlotTeamFor } from '../../../domain/levels/jv-teams';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import type { DivisionId, LeagueId, TeamSlug } from '../../../model/ids';
import type { Team } from '../../../model/team';
import { SECOND_LEVEL } from '../../words/level-words';
import { jvTableHref } from './jv-counts-as';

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
  /**
   * The table's column heads, the sport's and the league's: 'W-L-T' / 'W-L', 'Pts' / 'PCT', 'GF' / 'PF', 'GA' / 'PA'.
   */
  heads: {
    record: string;
    order: string;
    orderTitle: string;
    scoredFor: string;
    scoredForTitle: string;
    scoredAgainst: string;
    scoredAgainstTitle: string;
  };
  /**
   * The table lists its teams before any JV league game is played: every row unranked, no record yet. true
   * when the division has listed JV league games and none is played (`status` 'none-played' with rows).
   */
  preseason: boolean;
  /** Why there is no table, when there is none. */
  emptyHeading: string | null;
}

/** `De Anza JV` | `MCAL JV`. */
export function jvTableTitle(division: DivisionId): string {
  const heading = divisionHeading(division);
  return `${heading ?? getLeague(getDivision(division).leagueId).shortName} ${SECOND_LEVEL.short}`;
}

function viewOf(t: JvDivisionTable): JvTableView {
  const title = jvTableTitle(t.division);
  const emptyHeading =
    t.status === 'shown'
      ? null
      : t.status === 'none-played'
        ? t.rows.length === 0
          ? `No ${title} league games are listed.`
          : `No ${title} league games have been played yet.`
        : `Not enough ${title} results for a table yet.`;
  const { rules } = getLeague(t.league);
  return {
    heads: {
      record: RECORD_HEAD,
      order: ordersByRecord(rules) ? orderHead(rules) : 'Pts',
      orderTitle: orderHeadWords(rules),
      scoredFor: FOR_ABBR,
      scoredForTitle: capitalized(FOR_WORDS),
      scoredAgainst: AGAINST_ABBR,
      scoredAgainstTitle: capitalized(AGAINST_WORDS),
    },
    preseason: t.status === 'none-played' && t.rows.length > 0,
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
    emptyHeading,
  };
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
