/**
 * The weekly roster check's reports of moved ties (.github/workflows/update-club-rosters-volleyball.yml;
 * `pnpm moved-club-ties:volleyball`, scripts/moved-club-ties.ts), over a current tie's cited league roster in the kept copy
 * (data/<sport>/club-rosters.json). Four findings (`StaleCitationKind`) say the copy no longer backs the citation:
 *
 *   not-listed    the cited roster is in the copy and no row of it is the player: she changed teams. `rosterPlayers` is
 *                 0 when the roster lists nobody at all (see below);
 *   roster-gone   the cited roster is not in the copy at all;
 *   club-differs  the roster lists her, but its team is another club's now (or a club the copy does not map);
 *   team-differs  the roster lists her, but the team's name or age group is not the one the tie's quote gives.
 * Each is a thing tests/club-rosters-file.test.ts once asked of every citation. `staleCitationsOf` turns the findings into the
 * list the copy stores (`staleCitations`), so a copy in which a club renamed a team or a player left is a copy the suite accepts.
 *
 * Carried-forward rosters (owner decision, 2026-12-12; scripts/lib/club-rosters-carry.mjs): when a team that was listed has
 * its roster emptied, or leaves the league's team list, the fetch keeps its last-read players and marks the team
 * `carriedForward`. That roster still lists her, so a tie citing it is not a finding (the owner decided such ties stand), and
 * `findCarriedTies` names it in a section of its own, with since when the source stopped listing the team, so a person knows
 * the tie stands on that decision and not on today's source. Because the fetch carries them, "emptied" and "left the league"
 * are no findings of their own. What is left of them: `roster-gone` is a cited team the copy never held or the fetch never
 * kept (a row its read-once rule leaves unread, a team that never listed anyone, a tie added by hand to an address that is
 * not in the copy, a copy written before the carry), and a roster of 0 players that is not carried is `not-listed` (it never
 * listed anyone, or was written before the carry).
 *
 * A roster is found by the team's row id in the citation's address (`…/scheduler-teams/<id>/roster`,
 * lib/sources/tm2sign.ts `rosterTeamId`), never by the free-text `clubTeam`. Only a current tie is checked: a past
 * tie is a fact about an earlier season. Only a citation of a league season the copy keeps is checked
 * (`leagues[].clubSeason`, against the source's `sourceDate`): a 2023-24 roster behind a past tie names a season the
 * copy never held, and a roster of a kept season that is missing is the finding.
 *
 * "Lists the player" is the comparison's own name rule (lib/players/club-rosters.ts), not a second one: a roster row
 * whose name folds to the same key as the player's name (`nameKey`) or to the name the tie says the roster spells
 * hers as (`rosterName`), or that is another form of her name (`isAnotherFormOf`: a nickname, a spelling, a middle
 * name). For where she is now, a team of the tie's club (any kept league) lists her under that rule, and, where the
 * club has none, a team of the cited league lists a row of exactly her name.
 *
 * Pure: it reads nothing and writes nothing. It writes no tie: a person moves the tie (README, "Club rosters in the
 * other sports"). Never imported by the site's build; the file it reads is never rendered.
 */

import { rosterTeamId } from '../sources/tm2sign';
import { clubKey, isAnotherFormOf, rosterName, type ClubRosterTeam, type ClubRostersFile, type StaleCitationKind } from './club-rosters';
import { nameKey } from './name-compare';

/** What the check reads of a tie: the pages' `ClubAffiliation`, or a membership with the row's name and school added. */
export interface TieToCheck {
  playerId: string;
  /** The name her high school row shows, which the comparison matches the roster's rows against. */
  fullName: string;
  /** Her school's team slug. */
  teamSlug: string;
  club: string;
  clubTeam: string | null;
  status: 'current' | 'past' | 'unknown';
  sources: ReadonlyArray<{ url: string; kind: string; sourceDate: string | null; rosterName?: string | undefined; quote?: string | undefined }>;
}

export type MovedTieKind = StaleCitationKind;
export type StaleCitation = { playerId: string; url: string; kind: MovedTieKind };

/** A team of the copy that lists her. */
export interface NowOn {
  /** The team is carried forward: its players are those of an earlier read, `since` the source stopped listing them. */
  carriedSince?: string;
  /** `club`: a team of the tie's club (any kept league); `league`: no team of her club lists her, a team of the cited league does. */
  scope: 'club' | 'league';
  league: string;
  teamName: string;
  clubName: string;
  division: string;
  url: string;
}

export interface MovedTie {
  kind: MovedTieKind;
  playerId: string;
  fullName: string;
  teamSlug: string;
  club: string;
  clubTeam: string | null;
  /** The cited roster's address. */
  url: string;
  /** The cited roster's team as the copy names it, or null when the copy no longer has it. */
  citedTeam: string | null;
  /** The players the cited roster lists now (0: it lists nobody), or null when the copy does not have it. */
  rosterPlayers: number | null;
  nowOn: NowOn[];
}

/** One citation of a kept season's TM2Sign roster by a current tie. */
interface Citation {
  tie: TieToCheck;
  source: TieToCheck['sources'][number];
  /** The cited team, or undefined when the copy has none with that row id. */
  team: ClubRosterTeam | undefined;
  /** The names the roster may list her under: her name, and the one the tie says the roster spells hers as. */
  listedAs: string[];
}

function citations(ties: readonly TieToCheck[], file: ClubRostersFile): Citation[] {
  const kept = new Set(file.leagues.map((l) => l.clubSeason).filter((s): s is string => s !== undefined));
  const byRowId = new Map<number, ClubRosterTeam>();
  for (const team of file.teams) {
    const id = rosterTeamId(team.url);
    if (id !== null) byRowId.set(id, team);
  }
  const out: Citation[] = [];
  for (const tie of ties) {
    if (tie.status !== 'current') continue;
    const cited = new Set<string>();
    for (const source of tie.sources) {
      if (source.kind !== 'league-roster' || cited.has(source.url)) continue;
      const id = rosterTeamId(source.url);
      if (id === null) continue;
      // A season the copy does not keep is not a finding; a source with no season is checked (a person reads it).
      if (source.sourceDate !== null && !kept.has(source.sourceDate)) continue;
      cited.add(source.url);
      const listedAs = [tie.fullName, source.rosterName].filter((n): n is string => n !== undefined && nameKey(n) !== '');
      out.push({ tie, source, team: byRowId.get(id), listedAs });
    }
  }
  return out;
}

const byPerson = <T extends { teamSlug: string; fullName: string; url: string }>(a: T, b: T) =>
  a.teamSlug.localeCompare(b.teamSlug) || a.fullName.localeCompare(b.fullName) || a.url.localeCompare(b.url);

/** The ties that cite a roster the copy should still list them on, in the order a person reads them: school, then player. */
export function findMovedTies(ties: readonly TieToCheck[], file: ClubRostersFile): MovedTie[] {
  const found: MovedTie[] = [];
  for (const { tie, source, team, listedAs } of citations(ties, file)) {
    const kind = problem(file, team, tie, source, listedAs);
    if (kind === null) continue;
    found.push({
      kind,
      playerId: tie.playerId,
      fullName: tie.fullName,
      teamSlug: tie.teamSlug,
      club: tie.club,
      clubTeam: tie.clubTeam,
      url: source.url,
      citedTeam: team?.teamName ?? null,
      rosterPlayers: team?.players.length ?? null,
      nowOn: nowOn(file, tie, listedAs, team?.league ?? leaguesOfSeason(file, source.sourceDate), source.url),
    });
  }
  return found.sort(byPerson);
}

/** A tie that rests on a carried-forward roster: the source no longer lists the team's players, the copy keeps the earlier read's. */
export interface CarriedTie {
  playerId: string;
  fullName: string;
  teamSlug: string;
  club: string;
  clubTeam: string | null;
  url: string;
  citedTeam: string;
  reason: 'emptied' | 'gone';
  /** The day the roster was last listed, and the day the source first stopped listing it. */
  lastListed: string;
  since: string;
}

/**
 * The current ties whose cited roster is carried forward and still lists her: not findings (the owner decided that such
 * ties stand, 2026-12-12), but a person should know which ties rest on the decision and not on the source.
 */
export function findCarriedTies(ties: readonly TieToCheck[], file: ClubRostersFile): CarriedTie[] {
  const out: CarriedTie[] = [];
  for (const { tie, source, team, listedAs } of citations(ties, file)) {
    if (team?.carriedForward === undefined || problem(file, team, tie, source, listedAs) !== null) continue;
    const { reason, lastListed, since } = team.carriedForward;
    out.push({ playerId: tie.playerId, fullName: tie.fullName, teamSlug: tie.teamSlug, club: tie.club, clubTeam: tie.clubTeam, url: source.url, citedTeam: team.teamName, reason, lastListed, since });
  }
  return out.sort(byPerson);
}

/** What is wrong with a citation, in the order a person reads it, or null when the copy backs it. */
function problem(file: ClubRostersFile, team: ClubRosterTeam | undefined, tie: TieToCheck, source: TieToCheck['sources'][number], listedAs: readonly string[]): MovedTieKind | null {
  if (team === undefined) return 'roster-gone';
  if (!lists(team, tie, listedAs)) return 'not-listed';
  if (file.clubSlugs[clubKey(team)] !== tie.club) return 'club-differs';
  // A TM2Sign quote names the team and the age group, then the row ("Team (16s) | Last, First").
  if (team.classYears !== undefined && source.quote !== undefined && !source.quote.startsWith(`${team.teamName} (${team.division}) | `)) return 'team-differs';
  return null;
}

/** The list the copy stores: each finding's player, address and kind, sorted and without repeats. */
export function staleCitationsOf(found: readonly MovedTie[]): StaleCitation[] {
  const key = (c: StaleCitation) => `${c.playerId}\n${c.url}\n${c.kind}`;
  const all = new Map(found.map((f) => [key(f), { playerId: f.playerId, url: f.url, kind: f.kind }]));
  return [...all.values()].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

/**
 * The copy as it is written to disk with `staleCitations` set to `stale`: the key sits where the schema lists it (before
 * `teams`) and is left out when the list is empty, so a copy with nothing stale is byte for byte the fetch's.
 */
export function withStaleCitations(raw: Record<string, unknown>, stale: readonly StaleCitation[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'staleCitations') continue;
    if (k === 'teams' && stale.length > 0) out.staleCitations = stale;
    out[k] = v;
  }
  return out;
}

/** Whether the roster has a row that is the player: her name, the name the tie says it spells hers as, or another form of hers. */
function lists(team: ClubRosterTeam, tie: Pick<TieToCheck, 'fullName'>, listedAs: readonly string[]): boolean {
  const keys = new Set(listedAs.map(nameKey));
  return team.players.some((p) => keys.has(nameKey(rosterName(p))) || isAnotherFormOf(tie.fullName, rosterName(p)));
}

/** The leagues of the copy whose club season is `season`, or all of them for a source that gives none. */
const leaguesOfSeason = (file: ClubRostersFile, season: string | null): string[] =>
  file.leagues.filter((l) => season === null || l.clubSeason === season).map((l) => l.id);

function nowOn(file: ClubRostersFile, tie: TieToCheck, listedAs: readonly string[], leagues: string | readonly string[], citedUrl: string): NowOn[] {
  const inLeagues = new Set(typeof leagues === 'string' ? [leagues] : leagues);
  const keys = new Set(listedAs.map(nameKey));
  const club: NowOn[] = [];
  const league: NowOn[] = [];
  for (const team of file.teams) {
    if (team.url === citedUrl) continue;
    const at = (scope: NowOn['scope']): NowOn => ({ scope, league: team.league, teamName: team.teamName, clubName: team.clubName, division: team.division, url: team.url, ...(team.carriedForward ? { carriedSince: team.carriedForward.since } : {}) });
    if (file.clubSlugs[clubKey(team)] === tie.club) {
      if (lists(team, tie, listedAs)) club.push(at('club'));
    } else if (inLeagues.has(team.league) && team.players.some((p) => keys.has(nameKey(rosterName(p))))) {
      league.push(at('league'));
    }
  }
  // A team of her club answers the question; the league's teams of her name are only where she might be.
  return club.length > 0 ? club : league;
}

const PROBLEM: Record<MovedTieKind, (f: MovedTie) => string> = {
  'roster-gone': () => 'roster gone from the kept copy (the league dropped the team, or the fetch now reads another of its rows)',
  'not-listed': (f) => (f.rosterPlayers === 0 ? 'the roster lists no players (it never did, or the copy was written before emptied rosters were carried forward)' : `the roster lists ${f.rosterPlayers} players and none is her`),
  'club-differs': () => 'the roster lists her, but its team is another club\'s now (or a club the copy does not map)',
  'team-differs': () => 'the roster lists her, but the team\'s name or age group is not the one the tie\'s quote gives (renamed, or moved to another age group)',
};

/** The report a person acts on: one block per finding, then the counts. `school` names a team slug as a person reads it. */
export function formatMovedTies(found: readonly MovedTie[], file: Pick<ClubRostersFile, 'fetchedAt'>, school: (slug: string) => string = (s) => s): string {
  const gone = found.filter((f) => f.kind === 'roster-gone').length;
  const lines = [`Ties whose cited league roster no longer lists the player (copy read ${file.fetchedAt}): ${found.length} (${found.length - gone} on a roster that changed, ${gone} roster gone from the copy)`];
  for (const f of found) {
    lines.push('');
    lines.push(`${f.fullName} (${f.playerId}), ${school(f.teamSlug)} [${f.teamSlug}]: tied to ${f.club}${f.clubTeam === null ? '' : `, ${f.clubTeam}`}`);
    lines.push(`  cited roster: ${f.citedTeam ?? 'not in the copy'} ${f.url}`);
    lines.push(`  problem: ${PROBLEM[f.kind](f)}`);
    if (f.nowOn.length === 0) lines.push('  now listed: on no other team of the club or the league in the copy');
    for (const n of f.nowOn) {
      lines.push(`  now listed: ${n.teamName} (${n.division}, ${n.clubName}; ${n.scope === 'club' ? 'her club' : 'the league, same name'}; ${n.league}${n.carriedSince ? `; carried forward since ${n.carriedSince}` : ''}) ${n.url}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

/**
 * The section of ties resting on a carried-forward roster (`findCarriedTies`): the tie, the carried roster, and since when the
 * source stopped listing it. Not findings: the owner decided they stand.
 */
export function formatCarriedTies(carried: readonly CarriedTie[], school: (slug: string) => string = (s) => s): string {
  const lines = [`Ties resting on a carried-forward roster (${carried.length}; owner decision, 2026-12-12: kept while the source does not list the team; not findings)`];
  for (const c of carried) {
    lines.push('');
    lines.push(`${c.fullName} (${c.playerId}), ${school(c.teamSlug)} [${c.teamSlug}]: tied to ${c.club}${c.clubTeam === null ? '' : `, ${c.clubTeam}`}`);
    lines.push(`  carried roster: ${c.citedTeam} ${c.url}`);
    lines.push(`  the source ${c.reason === 'emptied' ? 'lists nobody on it' : 'no longer lists the team'} since ${c.since}; the players are those of the read of ${c.lastListed}`);
  }
  return `${lines.join('\n')}\n`;
}
