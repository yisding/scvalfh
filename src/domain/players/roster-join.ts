/**
 * The join data/<sport>/clubs.json and data/commitments.json both make to the rosters (DESIGN §17, §21:
 * commitments follow the clubs' matching rule), on team slug + the person's registry id, which every roster row
 * of a known person carries (src/store/players/rosters.ts).
 *
 * Every record must join to a row of its team at the level the caller gives rows for, and, when the row has a
 * grade, every class year a source states must be that grade's (or, where the row shows a corrected grade because
 * its list of record is a season behind, the class that list's own grade would mean: src/domain/players/class-years.ts
 * classYearAgrees). A club source marked `classYearDiffers` may be one year off that class year, and a league roster
 * that gives its team's birth years (`teamBirthYears`) any class those years admit (src/domain/clubs/clubs-schema.ts).
 *
 * Each of those rules reads the roster row, which every roster refresh rewrites, so a record that fails one
 * is roster drift (src/domain/players/roster-drift.ts), not a load failure: it is left out of the join, and of the
 * file the caller serves, and reported as `<label>: <team> / <player> (<subject>): <what>`. Only a team the
 * rosters do not hold still throws: no refresh removes a team.
 * What a file asks beyond that stays in its own loader: src/store/players/commits.ts also settles a class year
 * for a player with no grade, because /commits groups players by class year; clubs never show
 * one (src/store/clubs/clubs.ts).
 */

import { classYearAgrees } from './class-years';
import { type MergedPlayer } from './roster-row';
import { reportDrift } from './roster-drift';

/** The key a joined row is found by: team slug and the person's registry id. */
export function playerKey(teamSlug: string, playerId: string): string {
  return `${teamSlug} ${playerId}`;
}

/** The rows of one team a record may join: its varsity squad's, or its JV squad's. */
export interface JoinTeam {
  slug: string;
  players: readonly MergedPlayer[];
}

/** What a joinable record carries: who it names, and the class years its sources state. */
export interface RosterJoinRecord {
  teamSlug: string;
  /** The person's registry id: her row's, and what a drift report names the record by. */
  playerId: string;
  fullName: string;
  /**
   * `classYearDiffers`: a source whose class year may be one off the grade's; `teamBirthYears`: a roster whose class
   * year gives way to its team's birth years (src/domain/clubs/clubs-schema.ts).
   */
  sources: readonly { kind: string; statedClassYear: number | null; classYearDiffers?: true; teamBirthYears?: readonly number[] }[];
}

export interface RosterJoinOptions<R> {
  /** The file, as error messages name it. */
  label: 'clubs' | 'commitments';
  /** What the file lists, for the level message: "clubs list varsity rows only". */
  noun: string;
  /** The squad `teams` holds the rows of, for the message: a record whose person is on the other is not joined. */
  level?: 'varsity' | 'jv';
  /** The record's club or college, for the message's parenthesis. */
  subject: (r: R) => string;
}

/**
 * Joins every record to its merged roster row and checks it (see the header). Returns each joined row
 * by `playerKey`, and the records that joined, in file order: the ones the caller serves. A record that
 * does not join is reported as drift and is in neither.
 */
export function joinToRoster<R extends RosterJoinRecord>(
  records: readonly R[],
  teams: readonly JoinTeam[],
  season: string,
  { label, noun, subject, level = 'varsity' }: RosterJoinOptions<R>,
): { rows: Map<string, MergedPlayer>; joined: R[] } {
  const bySlug = new Map(teams.map((t) => [t.slug, t]));
  const rows = new Map<string, MergedPlayer>();
  const joined: R[] = [];
  for (const r of records) {
    const team = bySlug.get(r.teamSlug);
    if (!team) throw new Error(`${label}: ${r.teamSlug} / ${r.fullName} (${subject(r)}): no such team in the rosters`);
    const why = mismatch(r, team, season, level, noun);
    if (why !== null) {
      reportDrift({ file: label, teamSlug: r.teamSlug, who: `${r.fullName} (${subject(r)})`, key: r.playerId, what: why, leftOut: 'record' });
      continue;
    }
    rows.set(playerKey(r.teamSlug, r.playerId), team.players.find((p) => p.playerId === r.playerId)!);
    joined.push(r);
  }
  return { rows, joined };
}

/** Why the roster no longer supports a record, or null when it does. */
function mismatch(
  r: RosterJoinRecord,
  team: JoinTeam,
  season: string,
  level: 'varsity' | 'jv',
  noun: string,
): string | null {
  const row = team.players.find((p) => p.playerId === r.playerId);
  if (!row) return level === 'jv' ? `not on this team's JV roster: ${noun} list JV rows only` : `not on this team's varsity roster: ${noun} list varsity rows only`;
  if (r.fullName !== row.fullName) return `the roster spells this player "${row.fullName}"`;
  for (const s of r.sources) {
    if (s.statedClassYear === null) continue;
    // A source marked by hand as one year off the grade's class year (owner decision, 2026-11-25).
    if (s.classYearDiffers && (classYearAgrees(season, row, s.statedClassYear + 1) || classYearAgrees(season, row, s.statedClassYear - 1))) continue;
    // A roster whose class year its own team's birth years overrule (owner decision, 2026-12-14): born y, the class of y + 18 or y + 19.
    if (s.teamBirthYears?.some((y) => classYearAgrees(season, row, y + 18) || classYearAgrees(season, row, y + 19))) continue;
    if (!classYearAgrees(season, row, s.statedClassYear)) {
      return `${s.kind} source says class of ${s.statedClassYear}, the roster shows grade ${row.grade}`;
    }
  }
  return null;
}
