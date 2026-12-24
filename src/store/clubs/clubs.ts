/**
 * The read API for data/<sport>/clubs.json — the sport's youth clubs, and which players on its rosters a public
 * page ties to one (SPEC §1.1j2, DESIGN §17).
 *
 * The file is research, written by hand and checked twice; no script rebuilds it (see src/domain/clubs/clubs-schema.ts),
 * and `pnpm build-players` only keeps its `memberships` keyed (a retired id rewritten to the one that stayed, `name`
 * to the official one). It is imported so the build bundles it, for the reason src/store/players/rosters.ts
 * gives: a Worker has no project filesystem. It is validated once at module scope — the schema,
 * then the join to the rosters the schema cannot see — so a bad file fails at import time rather
 * than half-way through a render.
 *
 * There is no env override. src/store/players/rosters.ts has one because a script rewrites those files and a
 * child-process test swaps them; nothing else writes clubs.json, and the tests that need a bad file
 * build one in memory and pass it to `loadClubs`. So this module reads no file of its own.
 *
 * The file names each tie by person (`memberships`: a registry id, data/players.json). This season's rosters name
 * every row by the person too (src/store/players/rosters.ts), so the tie is served as her row's: an `affiliation` on her
 * varsity row, whichever list her team's varsity squad is read from, else a `jvAffiliation` on her JV row. A person
 * on no row of this sport this season (she graduated, moved away, or plays another sport) has her ties kept in the
 * file and shown nowhere: that is not drift, it is the season.
 *
 * Every tie must agree with every class year a source states, when the row has a grade (a player with no grade
 * anywhere has nothing to check): src/store/players/roster-join.ts, shared with src/store/players/commits.ts, whose check asks
 * more because /commits shows a class year; a club page never does.
 *
 * A roster refetch can break a tie that held when it was written: `pnpm fetch-rosters` changes a tied player's
 * grade so that a source's class year no longer agrees. That is roster drift (src/domain/players/roster-drift.ts), not
 * a load failure, so one record no longer holds back a refresh's every roster change: the tie is left out of
 * what this module serves and reported (`pnpm roster-drift`, a warning on the refresh's run page). The file
 * itself keeps it: re-check that membership's sources, then edit or drop it by hand. Never prune it
 * automatically. A player index of another season (a rollover nobody rebuilt the registry for) throws at import.
 */

import bundledFieldHockey from '../../../data/field-hockey/clubs.json';
import bundledBasketball from '../../../data/basketball/clubs.json';
import bundledVolleyball from '../../../data/volleyball/clubs.json';
import bundledSoccer from '../../../data/soccer/clubs.json';
import bundledValSoccer from '../../../data/val-soccer/clubs.json';
import {
  CLUB_REGIONS,
  ClubsFileSchema,
  type Club,
  type ClubAffiliation,
  type ClubRegion,
  type ClubsFile,
  type ClubsView,
} from '../../domain/clubs/clubs-schema';
import { goneFrom } from '../players/player-index';
import { reportDrift } from '../../domain/players/roster-drift';
import { joinToRoster, playerKey, type JoinTeam } from '../players/roster-join';
import { getAllEnrichedRosters, getAllJvSquads, getRosterSeason, type MergedPlayer } from '../players/rosters';
import type { TeamSlug } from '../../model/ids';
import { bySport } from '../../catalog/sports/current';
import { HAS_RECRUITING } from '../../catalog/sports/features';
import { isResearched, validateData } from '../../core/schema-primitives';

/** This build's copy (data/<sport>/: src/catalog/sports/current.ts DATA_DIR). */
const bundled = process.env.SCVAL_SPORT === 'basketball' ? bundledBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledSoccer : bundledFieldHockey;

/** The rows a tie may join: every team's varsity squad, and every team's JV squad. */
export interface ClubJoinRows {
  varsity: readonly JoinTeam[];
  jv: readonly JoinTeam[];
}

const siteRows = (): ClubJoinRows => ({ varsity: getAllEnrichedRosters(), jv: getAllJvSquads() });

/**
 * Parse `raw` against the contract, then check the join the schema cannot see (see the header).
 * Throws on the first failure: a schema failure lists the first ten issues with their paths. Runs once at module
 * scope on the bundled file; the tests call it on files built in memory.
 */
export function loadClubs(raw: unknown, rows: ClubJoinRows = siteRows(), season: string = getRosterSeason()): ClubsView {
  return loadAndJoin(raw, rows, season).file;
}

/**
 * The file's memberships as the ties of this season's rows (see the header): each person on her varsity row, else
 * her JV row, named as that row is; a person on none of this sport's rows this season, in neither.
 */
function tiesOfRows(memberships: ClubsFile['memberships'], rows: ClubJoinRows): Pick<ClubsView, 'affiliations' | 'jvAffiliations'> {
  const home = (teams: readonly JoinTeam[]) => {
    const out = new Map<string, { team: string; name: string }>();
    for (const t of teams) for (const p of t.players) if (p.playerId !== null && !out.has(p.playerId)) out.set(p.playerId, { team: t.slug, name: p.fullName });
    return out;
  };
  const varsity = home(rows.varsity);
  const jv = home(rows.jv);
  const out: Pick<ClubsView, 'affiliations' | 'jvAffiliations'> = { affiliations: [], jvAffiliations: [] };
  for (const m of memberships) {
    const { playerId } = m;
    const tie = { club: m.club, clubTeam: m.clubTeam, status: m.status, asOf: m.asOf, confidence: m.confidence, sources: m.sources, basis: m.basis };
    const at = (r: { team: string; name: string }): ClubAffiliation => ({ teamSlug: r.team, playerId, fullName: r.name, ...tie });
    const onVarsity = varsity.get(playerId);
    const onJv = jv.get(playerId);
    if (onVarsity) out.affiliations.push(at(onVarsity));
    else if (onJv) out.jvAffiliations.push(at(onJv));
    else {
      // On a row this season that no source lists any more (a coach dropped it): roster drift, kept and reported.
      const team = goneFrom(playerId);
      if (team !== null) {
        reportDrift({ file: 'clubs', teamSlug: team, who: `${m.name} (${m.club})`, key: playerId, what: 'no roster row lists this player any more', leftOut: 'record' });
      }
    }
  }
  return out;
}

/** loadClubs, plus the roster row each tied player (varsity or JV) joined to, by `playerKey`. */
function loadAndJoin(raw: unknown, rows: ClubJoinRows, season: string): { file: ClubsView; rows: Map<string, MergedPlayer>; unjoined: readonly ClubAffiliation[] } {
  const { memberships, ...disk } = validateData('clubs', ClubsFileSchema, raw);
  const file: ClubsView = { ...disk, season, ...tiesOfRows(memberships, rows) };
  // Before the join's drift filter: every tie of a player on this season's rows, which the kept club-roster copy answers for.
  const unjoined = [...file.affiliations, ...file.jvAffiliations];
  // A tie the roster no longer supports is left out of the file this module serves (src/domain/players/roster-drift.ts).
  const varsity = joinToRoster(file.affiliations, rows.varsity, season, { label: 'clubs', noun: 'clubs', subject: (a) => a.club });
  const jv = joinToRoster(file.jvAffiliations, rows.jv, season, { label: 'clubs', noun: 'jvAffiliations', subject: (a) => a.club, level: 'jv' });
  file.affiliations = varsity.joined;
  file.jvAffiliations = jv.joined;
  const joined = varsity.rows;
  // A person is on one squad, so the maps never share a key.
  for (const [key, row] of jv.rows) joined.set(key, row);
  return { file, rows: joined, unjoined };
}

/**
 * The ties the kept club-roster copy answers for (`pnpm moved-club-ties:volleyball --write`, which stores the citations
 * the copy no longer backs): every tie of a player on this season's rows, varsity then JV, BEFORE the join leaves out a
 * tie its row no longer supports (a stated class year off the grade, a name the row spells otherwise). The file test
 * (tests/data/club-rosters-file.test.ts, through tests/support/helpers.ts `clubsViewOf`) holds the copy to the same list, so the writer
 * never leaves out a citation the test requires. The pages read `getClubsFile()`, the joined list.
 */
export function loadClubTiesForCopy(raw: unknown, rows: ClubJoinRows = siteRows(), season: string = getRosterSeason()): readonly ClubAffiliation[] {
  return loadAndJoin(raw, rows, season).unjoined;
}

/** The file, and the merged roster row each tied player joined to at load time, by `playerKey`. */
// Club affiliations are researched for every build with the recruiting pages (src/catalog/sports/features.ts HAS_RECRUITING),
// so each such build validates and joins its file, a placeholder with no club yet included (a round not yet run).
// The VAL's middle school build lists no players and has no recruiting pages: its file is served as it is.
const { file, rows: ROW_BY_PLAYER, unjoined: UNJOINED } = HAS_RECRUITING
  ? loadAndJoin(bundled, siteRows(), getRosterSeason())
  : {
      // Served as it is, with no ties: the build lists no players, so no row is anybody.
      file: {
        builtBy: (bundled as unknown as ClubsFile).builtBy,
        capturedAt: (bundled as unknown as ClubsFile).capturedAt,
        notes: (bundled as unknown as ClubsFile).notes,
        clubs: (bundled as unknown as ClubsFile).clubs,
        season: getRosterSeason(),
        affiliations: [],
        jvAffiliations: [],
      } satisfies ClubsView,
      rows: new Map<string, MergedPlayer>(),
      unjoined: [] as readonly ClubAffiliation[],
    };

/** The varsity ties the pages list. */
const VARSITY: readonly ClubAffiliation[] = file.affiliations;

function push<V>(map: Map<string, V[]>, key: string, value: V): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

const BY_SLUG = new Map<string, Club>(file.clubs.map((c) => [c.slug, c]));
/** Every club has an entry, an empty one when no tracked player is tied to it. File order. */
const BY_CLUB = new Map<string, ClubAffiliation[]>(file.clubs.map((c) => [c.slug, []]));
const BY_TEAM = new Map<string, ClubAffiliation[]>();
const BY_PLAYER = new Map<string, ClubAffiliation[]>();
for (const a of VARSITY) {
  push(BY_CLUB, a.club, a);
  push(BY_TEAM, a.teamSlug, a);
  push(BY_PLAYER, playerKey(a.teamSlug, a.playerId), a);
}

/**
 * A player's clubs: current first, then unknown, then past (file order within each), so a reader
 * meets what is true now before what was only listed, or what was.
 */
const STATUS_RANK: Record<ClubAffiliation['status'], number> = { current: 0, unknown: 1, past: 2 };
for (const list of BY_PLAYER.values()) list.sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status]);

/** The name a club goes by on this site: its short name when it has one ("SF Hawks"), else its name. */
export function clubDisplayName(club: Pick<Club, 'name' | 'shortName'>): string {
  return club.shortName ?? club.name;
}

/**
 * Display order (DESIGN §17.5): region in CLUB_REGIONS order, then the most tied players
 * first, then display name. /clubs, the sitemap and generateStaticParams all use it, so the first
 * club page is the fullest one.
 */
const ORDERED: readonly Club[] = [...file.clubs].sort(
  (a, b) =>
    CLUB_REGIONS.indexOf(a.region) - CLUB_REGIONS.indexOf(b.region) ||
    BY_CLUB.get(b.slug)!.length - BY_CLUB.get(a.slug)!.length ||
    clubDisplayName(a).localeCompare(clubDisplayName(b)),
);

/** The file as the pages read it: capturedAt, notes and builtBy, the clubs, and the ties of this season's rows. */
export function getClubsFile(): ClubsView {
  return file;
}

/** The bundled file's ties before the join's drift filter (loadClubTiesForCopy): what the kept club-roster copy answers for. */
export function getClubTiesForCopy(): readonly ClubAffiliation[] {
  return UNJOINED;
}

/**
 * The last day the file was checked: its capturedAt (the first sweep), or a later club record's
 * checkedOn. The sitemap's date for the clubs pages (src/store/players/commits.ts getCommitsLastChecked's pattern).
 */
export function getClubsLastChecked(): string {
  return [file.capturedAt, ...file.clubs.map((c) => c.checkedOn)].sort().at(-1)!;
}

/** Every club, in display order (DESIGN §17.5). */
export function getClubs(): readonly Club[] {
  return ORDERED;
}

export function getClub(slug: string): Club | undefined {
  return BY_SLUG.get(slug);
}

/** Every club slug, in display order: generateStaticParams and the sitemap. */
export function getClubSlugs(): string[] {
  return ORDERED.map((c) => c.slug);
}

/**
 * The ties for players on JV rows, in file order. The listings below (getClubAffiliations,
 * getTeamClubAffiliations, getPlayerClubs) hold varsity rows only; the pages list these beside them
 * (src/site/features/clubs/club-view.ts: a club page's players and counts, the JV roster's club line), each
 * marked JV. getAffiliatedPlayer resolves their rows like any other tie's.
 */
export function getJvClubAffiliations(): readonly ClubAffiliation[] {
  return file.jvAffiliations;
}

/** The JV ties to one club, in file order; [] for an unknown slug or a club with none. */
export function getClubJvAffiliations(slug: string): readonly ClubAffiliation[] {
  return file.jvAffiliations.filter((a) => a.club === slug);
}

/** Every varsity tie the pages list, in file order. The /clubs lede counts these with the JV ties. */
export function getVarsityClubAffiliations(): readonly ClubAffiliation[] {
  return VARSITY;
}

/** The affiliations tied to one club, in file order (the view sorts); [] for an unknown slug. */
export function getClubAffiliations(slug: string): readonly ClubAffiliation[] {
  return BY_CLUB.get(slug) ?? [];
}

/** Every affiliation of one team's players, in file order. */
export function getTeamClubAffiliations(teamSlug: TeamSlug): readonly ClubAffiliation[] {
  return BY_TEAM.get(teamSlug) ?? [];
}

/** One varsity player's clubs, by her team and registry id: current, then unknown, then past. [] for a player no source ties to a club. */
export function getPlayerClubs(teamSlug: TeamSlug, playerId: string): readonly ClubAffiliation[] {
  return BY_PLAYER.get(playerKey(teamSlug, playerId)) ?? [];
}

/**
 * The roster row an affiliation joined to at load time: the name, grade and level the team
 * page shows. Every affiliation has one (loadClubs checked), so this throws only for a team and
 * person no affiliation names.
 */
export function getAffiliatedPlayer(a: Pick<ClubAffiliation, 'teamSlug' | 'playerId'>): MergedPlayer {
  const row = ROW_BY_PLAYER.get(playerKey(a.teamSlug, a.playerId));
  if (!row) throw new Error(`src/store/clubs/clubs.ts: no roster row for ${a.teamSlug} / ${a.playerId}`);
  return row;
}

/**
 * The areas the notes say were swept for clubs, by sport. Field hockey's: the six of notes[4] and the five Southern
 * California areas of the 2026-10-06 sweep. Volleyball's: the South Bay and the Peninsula, the area of the 41
 * SCVAL and BVAL schools (data/volleyball/clubs.json's notes). /clubs names those that hold none; a region that
 * holds a club but is not here (field hockey's sacramento and north-state; volleyball's east-bay and
 * central-coast) is said not to have been searched for every club. A build whose clubs file is still a placeholder
 * (isResearched) names none of them: nothing was searched yet (src/site/features/clubs/club-view.ts).
 */
export const SEARCHED_REGIONS: readonly ClubRegion[] = bySport<readonly ClubRegion[]>({
  'field-hockey': [
    'san-francisco',
    'peninsula',
    'south-bay',
    'east-bay',
    'marin',
    'central-coast',
    'ventura',
    'los-angeles',
    'orange-county',
    'inland-empire',
    'san-diego',
  ],
  // The 2026-11-21 round. Soccer: every club of NorCal Premier's directory, Girls Academy's member lists and Cal
  // North District 2's list in San Francisco, San Mateo and Santa Clara counties was looked at; Santa Cruz County was
  // too, but not the rest of the Central Coast, so 'central-coast' is not here.
  soccer: ['san-francisco', 'peninsula', 'south-bay'],
  // Basketball: no public directory lists the boys' travel programs (the circuits' team lists are images, drawn by
  // script or refuse automated reads), so no area was searched for every club and /clubs claims none.
  basketball: [],
  volleyball: ['peninsula', 'south-bay'],
  // No recruiting pages (src/catalog/sports/features.ts SPORT_FEATURES): nothing reads this.
  'val-soccer': [],
});

/**
 * Whether this build's clubs file holds research (src/core/schema-primitives.ts isResearched): false for a placeholder no
 * round has filled yet, whose pages then say no club is listed yet rather than name an area as searched.
 */
export function clubsResearched(): boolean {
  return isResearched(file.notes, file.clubs.length);
}
