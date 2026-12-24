/**
 * The links the league's pages carry. A team links to its season page wherever it is named, and is plain text where it
 * has none (`clubHasRecord`); a round and a pool have one address each, built here.
 */
import type { LeagueAgeGroup, LeagueIndex, LeagueRound } from '../../../../domain/club-season/club-season';
import { ageGroupPath, teamPath } from '../../../../domain/club-season/club-season';
import type { NcvaPool } from '../../../../domain/club-season/ncva-event-schema';
import { followEntry } from '../follow/follow-script';
import { clubHasRecord } from './entries';

/** A team as a page prints it: the row's own name (a team's name can differ between its rows), its club, its page. */
export interface TeamRef {
  name: string;
  club: string | null;
  /** Its season page, or null: a team without a club record is plain text. */
  href: string | null;
  /** Its follow entry (`<season>/<slug>`, what a follow list stores) when it has a season page, else null. */
  follow: string | null;
}

export function teamRef(league: LeagueIndex, season: string, row: number): TeamRef {
  const t = league.teamOfRow.get(row)!;
  const href = teamPath(season, t.team, clubHasRecord);
  return { name: t.row.name, club: t.row.club, href, follow: href === null ? null : followEntry(season, t.team.slug) };
}

/** A pool's or bracket's anchor on its round page: its label in lower case ('16r1g1p1'). */
export function poolAnchor(pool: Pick<NcvaPool, 'label'>): string {
  return pool.label.toLowerCase();
}

export function roundPath(season: string, key: string, ageGroup: LeagueAgeGroup, round: LeagueRound): string {
  return `${ageGroupPath(season, key, ageGroup)}/${round.slug}`;
}
