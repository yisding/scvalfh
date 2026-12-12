/**
 * Whether the kept copy of a sport's club rosters (data/<sport>/club-rosters.json) backs each tie in clubs.json that cites
 * one of its rosters, and the weekly roster check's reports built on that (.github/workflows/update-club-rosters-volleyball.yml;
 * `pnpm moved-club-ties:volleyball`, scripts/moved-club-ties.ts).
 *
 * ONE rule, `checkCitations`: tests/club-rosters-file.test.ts asks it of every citation and requires each problem it finds
 * to be stored in the copy (`staleCitations`: player, address and kind); `--write` stores exactly what it finds. Nothing
 * else decides whether the copy backs a citation, so the writer and the test cannot disagree. The problems
 * (`StaleCitationKind`), in the order a person reads them:
 *
 *   roster-gone   the cited roster is not in the copy at all (then nothing else is asked);
 *   not-listed    the roster has no row of her name as the tie gives it (`rosterName`, else her name; by `nameKey`) and
 *                 none that is another form of it: she changed teams. `rosterPlayers` is 0 when it lists nobody;
 *   name-differs  no row of that exact name, but a row that is another form of her name (`isAnotherFormOf`: a nickname,
 *                 a spelling, a middle name): the roster spells her name otherwise now, so the tie's `rosterName` wants
 *                 setting, or the row is another player. Never silently taken for her: a teammate with her surname and a
 *                 nickname-form first name is not her;
 *   club-differs  the roster's team is another club's now (or a club the copy does not map);
 *   team-differs  the team's name or age group is not the one the tie's quote gives (a TM2Sign quote begins "Team (16s) | ").
 * A citation with two problems (not listed AND another club's) has both, and the copy stores both: a stored `not-listed`
 * never excuses a wrong club. What does not depend on the copy (the quote names the player, a TM2Sign source states no
 * class year, `rosterName` is another form of her name) is the file test's own, asked of every citation always.
 *
 * Which citations: a tie of ANY status (current, past, unknown) and a source of any kind whose address is a team of the
 * copy (found by address, and a TM2Sign roster also by the team's row id in it, lib/sources/tm2sign.ts `rosterTeamId`);
 * and a `league-roster` source with a TM2Sign roster address the copy does not have, unless its `sourceDate` is a club
 * season ("2025-26") the copy does not keep (`leagues[].clubSeason`): a 2023-24 roster behind a past tie names a season the
 * copy never held. A `sourceDate` of any other form is checked, not skipped (the clubs schema leaves it free text). Only a
 * current tie's problem is a row of the report that a person must act on (`findMovedTies` gives `status`); a past tie's is
 * stored and printed apart, and opens nothing.
 *
 * Carried-forward rosters (owner decision, 2026-12-12; scripts/lib/club-rosters-carry.mjs): a team the source emptied or
 * dropped keeps its last-read players, so a tie citing it is backed and no finding; `findCarriedTies` names the current
 * ones apart, with since when the source stopped listing the team.
 *
 * Pure: it reads nothing and writes nothing. It writes no tie: a person moves the tie (README, "Club rosters in the
 * other sports"). Never imported by the site's build; the file it reads is never rendered.
 */

import { rosterTeamId } from '../sources/tm2sign';
import {
  ClubRostersFileSchema,
  LEAGUE_ROSTER_KIND,
  clubKey,
  isAnotherFormOf,
  rosterName,
  type ClubRosterTeam,
  type ClubRostersFile,
  type StaleCitationKind,
} from './club-rosters';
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
  sources: ReadonlyArray<{
    url: string;
    kind: string;
    sourceDate: string | null;
    statedClassYear?: number | null | undefined;
    rosterName?: string | undefined;
    quote?: string | undefined;
  }>;
}

type Source = TieToCheck['sources'][number];
export type StaleCitation = { playerId: string; url: string; kind: StaleCitationKind };

/** One citation the copy answers for, and what (if anything) the copy does not back of it. */
export interface CheckedCitation {
  tie: TieToCheck;
  source: Source;
  /** The cited team, or undefined when the copy has none at that address. */
  team: ClubRosterTeam | undefined;
  /** What the copy does not back, in the order a person reads it; empty when it backs the citation. */
  problems: StaleCitationKind[];
  /** For `name-differs`: the roster's rows that are another form of her name, as the roster spells them. */
  spelledAs: string[];
}

/** A club season as a source dates a league roster ("2025-26"). */
const SEASON = /^\d{4}-\d{2}$/;

/** Every citation the copy answers for (see the header), with its problems. The one rule; nothing else decides it. */
export function checkCitations(ties: readonly TieToCheck[], file: ClubRostersFile): CheckedCitation[] {
  const kept = new Set(file.leagues.map((l) => l.clubSeason).filter((s): s is string => s !== undefined));
  const byUrl = new Map(file.teams.map((t) => [t.url, t]));
  const byRowId = new Map<number, ClubRosterTeam>();
  for (const team of file.teams) {
    const id = rosterTeamId(team.url);
    if (id !== null && !byRowId.has(id)) byRowId.set(id, team);
  }
  const out: CheckedCitation[] = [];
  for (const tie of ties) {
    const seen = new Set<string>();
    for (const source of tie.sources) {
      if (seen.has(source.url)) continue;
      const rowId = rosterTeamId(source.url);
      const team = byUrl.get(source.url) ?? (rowId === null ? undefined : byRowId.get(rowId));
      if (team === undefined) {
        if (source.kind !== LEAGUE_ROSTER_KIND || rowId === null) continue;
        if (source.sourceDate !== null && SEASON.test(source.sourceDate) && !kept.has(source.sourceDate)) continue;
      }
      seen.add(source.url);
      out.push({ tie, source, team, ...problemsOf(file, team, tie, source) });
    }
  }
  return out;
}

/** The name the tie says the roster lists her under. */
const listedAs = (tie: Pick<TieToCheck, 'fullName'>, source: Pick<Source, 'rosterName'>): string => source.rosterName ?? tie.fullName;

/** Whether a roster row's name is another form of hers (her row's name, or the one the tie says the roster uses). */
const anotherFormOfHer = (tie: Pick<TieToCheck, 'fullName'>, source: Pick<Source, 'rosterName'>, row: string): boolean =>
  isAnotherFormOf(tie.fullName, row) || (source.rosterName !== undefined && isAnotherFormOf(source.rosterName, row));

function problemsOf(file: ClubRostersFile, team: ClubRosterTeam | undefined, tie: TieToCheck, source: Source): Pick<CheckedCitation, 'problems' | 'spelledAs'> {
  if (team === undefined) return { problems: ['roster-gone'], spelledAs: [] };
  const problems: StaleCitationKind[] = [];
  let spelledAs: string[] = [];
  // A TM2Sign roster (one with age-group classes) lists her by name alone; a page that states a class year lists her
  // with the one the source states. A club page an older tie quotes in another shape is not a roster of rows.
  const stated = source.statedClassYear ?? null;
  if (team.classYears !== undefined || (source.kind === LEAGUE_ROSTER_KIND && stated !== null)) {
    const rows = team.classYears !== undefined ? team.players : team.players.filter((p) => p.gradYear === stated);
    const key = nameKey(listedAs(tie, source));
    if (!rows.some((p) => nameKey(rosterName(p)) === key)) {
      spelledAs = rows.map(rosterName).filter((n) => anotherFormOfHer(tie, source, n));
      problems.push(spelledAs.length > 0 ? 'name-differs' : 'not-listed');
    }
  }
  if (file.clubSlugs[clubKey(team)] !== tie.club) problems.push('club-differs');
  if (team.classYears !== undefined && source.quote !== undefined && !source.quote.startsWith(`${team.teamName} (${team.division}) | `)) problems.push('team-differs');
  return { problems, spelledAs };
}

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
  /** What the copy does not back of the citation, in the order a person reads it (at least one). */
  kinds: StaleCitationKind[];
  /** Only a current tie's finding is a row a person must act on; the others are stored and printed apart. */
  status: TieToCheck['status'];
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
  /** For `name-differs`: how the roster spells her name now. */
  spelledAs: string[];
  nowOn: NowOn[];
}

const byPerson = <T extends { teamSlug: string; fullName: string; url: string }>(a: T, b: T) =>
  a.teamSlug.localeCompare(b.teamSlug) || a.fullName.localeCompare(b.fullName) || a.url.localeCompare(b.url);

/** Every citation the copy does not back, of a tie of any status, in the order a person reads them: school, then player. */
export function findMovedTies(ties: readonly TieToCheck[], file: ClubRostersFile): MovedTie[] {
  const found: MovedTie[] = [];
  for (const { tie, source, team, problems, spelledAs } of checkCitations(ties, file)) {
    if (problems.length === 0) continue;
    found.push({
      kinds: problems,
      status: tie.status,
      playerId: tie.playerId,
      fullName: tie.fullName,
      teamSlug: tie.teamSlug,
      club: tie.club,
      clubTeam: tie.clubTeam,
      url: source.url,
      citedTeam: team?.teamName ?? null,
      rosterPlayers: team?.players.length ?? null,
      spelledAs,
      nowOn: nowOn(file, tie, source, team?.league ?? leaguesOfSeason(file, source.sourceDate), source.url),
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
 * The current ties whose cited roster is carried forward and backs them: not findings (the owner decided that such
 * ties stand, 2026-12-12), but a person should know which ties rest on the decision and not on the source.
 */
export function findCarriedTies(ties: readonly TieToCheck[], file: ClubRostersFile): CarriedTie[] {
  const out: CarriedTie[] = [];
  for (const { tie, source, team, problems } of checkCitations(ties, file)) {
    if (tie.status !== 'current' || team?.carriedForward === undefined || problems.length > 0) continue;
    const { reason, lastListed, since } = team.carriedForward;
    out.push({ playerId: tie.playerId, fullName: tie.fullName, teamSlug: tie.teamSlug, club: tie.club, clubTeam: tie.clubTeam, url: source.url, citedTeam: team.teamName, reason, lastListed, since });
  }
  return out.sort(byPerson);
}

/** The list the copy stores: each finding's player, address and each of its kinds, sorted and without repeats. */
export function staleCitationsOf(found: ReadonlyArray<Pick<MovedTie, 'playerId' | 'url' | 'kinds'>>): StaleCitation[] {
  const key = (c: StaleCitation) => `${c.playerId}\n${c.url}\n${c.kind}`;
  const all = new Map(found.flatMap((f) => f.kinds.map((kind) => ({ playerId: f.playerId, url: f.url, kind }))).map((c) => [key(c), c]));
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

/** The file's bytes as the command writes them. */
export const copyText = (raw: Record<string, unknown>, stale: readonly StaleCitation[]): string => `${JSON.stringify(withStaleCitations(raw, stale), null, 1)}\n`;

/**
 * What `pnpm moved-club-ties:volleyball --write` makes of a copy's text: the same copy with `staleCitations` set to what
 * `findMovedTies` finds now (dropping a stored entry that is no longer a finding). Throws on a copy that is not the schema's.
 */
export function writeStaleCitations(text: string, ties: readonly TieToCheck[]): { text: string; stale: StaleCitation[]; found: MovedTie[] } {
  const raw = JSON.parse(text) as Record<string, unknown>;
  const found = findMovedTies(ties, ClubRostersFileSchema.parse(raw));
  const stale = staleCitationsOf(found);
  return { text: copyText(raw, stale), stale, found };
}

/** The leagues of the copy whose club season is `season`, or all of them for a source that gives none (or another form). */
const leaguesOfSeason = (file: ClubRostersFile, season: string | null): string[] =>
  file.leagues.filter((l) => season === null || !SEASON.test(season) || l.clubSeason === season).map((l) => l.id);

/** Where the copy lists her now: a hint for the person who moves the tie, not a rule of backing. */
function nowOn(file: ClubRostersFile, tie: TieToCheck, source: Source, leagues: string | readonly string[], citedUrl: string): NowOn[] {
  const inLeagues = new Set(typeof leagues === 'string' ? [leagues] : leagues);
  const keys = new Set([tie.fullName, listedAs(tie, source)].map(nameKey));
  const club: NowOn[] = [];
  const league: NowOn[] = [];
  for (const team of file.teams) {
    if (team.url === citedUrl) continue;
    const at = (scope: NowOn['scope']): NowOn => ({ scope, league: team.league, teamName: team.teamName, clubName: team.clubName, division: team.division, url: team.url, ...(team.carriedForward ? { carriedSince: team.carriedForward.since } : {}) });
    if (file.clubSlugs[clubKey(team)] === tie.club) {
      if (team.players.some((p) => keys.has(nameKey(rosterName(p))) || anotherFormOfHer(tie, source, rosterName(p)))) club.push(at('club'));
    } else if (inLeagues.has(team.league) && team.players.some((p) => keys.has(nameKey(rosterName(p))))) {
      league.push(at('league'));
    }
  }
  // A team of her club answers the question; the league's teams of her name are only where she might be.
  return club.length > 0 ? club : league;
}

const PROBLEM: Record<StaleCitationKind, (f: MovedTie) => string> = {
  'roster-gone': () => 'roster gone from the kept copy (the league dropped the team, or the fetch now reads another of its rows)',
  'not-listed': (f) => (f.rosterPlayers === 0 ? 'the roster lists no players (it never did, or the copy was written before emptied rosters were carried forward)' : `the roster lists ${f.rosterPlayers} players and none is her`),
  'name-differs': (f) => `the roster now spells her name ${f.spelledAs.map((n) => `"${n}"`).join(' or ')}: set the tie's rosterName, or she is another player`,
  'club-differs': () => "the roster's team is another club's now (or a club the copy does not map)",
  'team-differs': () => "the team's name or age group is not the one the tie's quote gives (renamed, or moved to another age group)",
};

const KIND_WORDS: Record<StaleCitationKind, string> = {
  'not-listed': 'not listed',
  'name-differs': 'name spelled otherwise',
  'club-differs': 'club differs',
  'team-differs': 'team differs',
  'roster-gone': 'roster gone from the copy',
};

const tieLine = (f: Pick<MovedTie, 'fullName' | 'playerId' | 'teamSlug' | 'club' | 'clubTeam'>, school: (slug: string) => string) =>
  `${f.fullName} (${f.playerId}), ${school(f.teamSlug)} [${f.teamSlug}]: tied to ${f.club}${f.clubTeam === null ? '' : `, ${f.clubTeam}`}`;

const kindCounts = (found: readonly MovedTie[]): string =>
  (Object.keys(KIND_WORDS) as StaleCitationKind[]).map((k) => `${found.filter((f) => f.kinds.includes(k)).length} ${KIND_WORDS[k]}`).join(', ');

/**
 * The report a person acts on: one block per CURRENT tie's finding, then the counts. `school` names a team slug as a person
 * reads it. A finding of a tie that is not current is left out here (`formatPastFindings`).
 */
export function formatMovedTies(found: readonly MovedTie[], file: Pick<ClubRostersFile, 'fetchedAt'>, school: (slug: string) => string = (s) => s): string {
  const current = found.filter((f) => f.status === 'current');
  const lines = [`Current ties whose cited league roster no longer backs them (copy read ${file.fetchedAt}): ${current.length} (${kindCounts(current)})`];
  for (const f of current) {
    lines.push('');
    lines.push(tieLine(f, school));
    lines.push(`  cited roster: ${f.citedTeam ?? 'not in the copy'} ${f.url}`);
    for (const k of f.kinds) lines.push(`  problem: ${PROBLEM[k](f)}`);
    if (f.nowOn.length === 0) lines.push('  now listed: on no other team of the club or the league in the copy');
    for (const n of f.nowOn) {
      lines.push(`  now listed: ${n.teamName} (${n.division}, ${n.clubName}; ${n.scope === 'club' ? 'her club' : 'the league, same name'}; ${n.league}${n.carriedSince ? `; carried forward since ${n.carriedSince}` : ''}) ${n.url}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

/** The short section of findings of ties that are not current: stored in the copy, nothing to do, never a reason for the issue. */
export function formatPastFindings(found: readonly MovedTie[], school: (slug: string) => string = (s) => s): string {
  const past = found.filter((f) => f.status !== 'current');
  const lines = [`Past ties whose roster no longer backs them (${past.length}; stored in the copy; nothing to do: a past tie is a fact about an earlier season)`];
  for (const f of past) {
    lines.push('');
    lines.push(`${tieLine(f, school)} (${f.status})`);
    lines.push(`  cited roster: ${f.citedTeam ?? 'not in the copy'} ${f.url}`);
    for (const k of f.kinds) lines.push(`  problem: ${PROBLEM[k](f)}`);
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
    lines.push(tieLine(c, school));
    lines.push(`  carried roster: ${c.citedTeam} ${c.url}`);
    lines.push(`  the source ${c.reason === 'emptied' ? 'lists nobody on it' : 'no longer lists the team'} since ${c.since}; the players are those of the read of ${c.lastListed}`);
  }
  return `${lines.join('\n')}\n`;
}
