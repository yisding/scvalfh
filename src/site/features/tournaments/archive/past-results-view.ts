/**
 * The views of the archive's tournament pages (DESIGN §44, §58): the finished editions of data/field-hockey/past-results
 * (last season's results of the club tournaments and national events Northern California club teams play in) and
 * ranking-results, each at /tournaments/<series>/<edition> (src/domain/tournaments/editions.ts archiveAddress). Pure: every
 * builder takes the editions it reads, so tests feed files built in memory; the pages call them with the files.
 *
 * What the pages say about a team is only what its edition's source states or what its games add up to:
 *   - its **record**: wins, losses and ties over every game with a score, a level game a source still names a
 *     winner of (a shoot-out) counted as that side's win, as TourneyMachine's own bracket does;
 *   - its **finish**: a placement the source states ("Champion", "2nd place"), else its place in its pool as the
 *     source ranks it ("2nd in Pool C"), shared ("tied 2nd") with a neighbour level on every figure the table prints;
 *     else nothing.
 */

import { clubDisplayName, getClub } from '../../../../store/clubs/clubs';
import { CLUB_REGION_SITE_REGION } from '../../../../domain/clubs/clubs-schema';
import { dateSpan, dateWithYear, shortDate } from '../../../../core/dates';
import { ordinal } from '../../../../core/words';
import type {
  PastDivision,
  PastEdition,
  PastGame,
  PastMissingEvent,
  PastPoolRow,
  PastRegion,
  PastTeam,
} from '../../../../domain/tournaments/past-results-schema';
import { teamClubSlugs } from '../../../../domain/tournaments/past-results-schema';
import type { RegionId } from '../../../../model/ids';
import { archiveAddress, editionOfShortPath } from '../../../../domain/tournaments/editions';

/** An archived edition's page: /tournaments/<series>/<edition> (DESIGN §58). */
export function editionHref(e: Pick<PastEdition, 'id' | 'series'>): string {
  return archiveAddress(e).path;
}

export function divisionHref(e: Pick<PastEdition, 'id' | 'series'>, d: Pick<PastDivision, 'slug'>): string {
  return `${editionHref(e)}/${d.slug}`;
}

/** A team's anchor on its division page. */
export function teamAnchor(t: Pick<PastTeam, 'key'>): string {
  return `t-${t.key}`;
}

/** A team's roster on its division page (DESIGN §45). */
export function rosterAnchor(t: Pick<PastTeam, 'key'>): string {
  return `roster-${t.key}`;
}

export function teamHref(e: Pick<PastEdition, 'id' | 'series'>, d: Pick<PastDivision, 'slug'>, t: Pick<PastTeam, 'key'>): string {
  return `${divisionHref(e, d)}#${teamAnchor(t)}`;
}

/** 'Jan 23–25, 2026'; 'Apr 18, 2026' for one day; 'Dec 20, 2025–Feb 14, 2026' for a winter league. */
export function editionWhen(e: Pick<PastEdition, 'start' | 'end'>): string {
  const end = e.end ?? e.start;
  if (e.start.slice(0, 4) !== end.slice(0, 4)) return `${dateWithYear(e.start)}–${dateWithYear(end)}`;
  return `${dateSpan(e.start, end)}, ${end.slice(0, 4)}`;
}

const isForfeit = (g: Pick<PastGame, 'label'>) => /forfeit$/i.test(g.label ?? '');

/** Whether a game is over: a score, a winner alone (a forfeit), or a forfeit by both, which has neither (§68.3). */
const isDecided = (g: Pick<PastGame, 'score' | 'winner' | 'label'>) => g.score !== null || g.winner !== null || isForfeit(g);

/** Whether the file was read before the edition's last day: a league's season captured while it is played (DESIGN §68.3). */
export function underWay(e: Pick<PastEdition, 'start' | 'end' | 'capturedOn' | 'divisions'>): boolean {
  return e.capturedOn <= (e.end ?? e.start) && e.divisions.some((d) => d.games.some((g) => !isDecided(g)));
}

/** Games that are over, forfeits included. */
export function playedGames(e: Pick<PastEdition, 'divisions'>): number {
  return e.divisions.reduce((n, d) => n + d.games.filter(isDecided).length, 0);
}

export const REGION_HEADINGS: Readonly<Record<PastRegion, string>> = {
  norcal: 'Northern California',
  socal: 'Southern California',
  national: 'National events',
};

const REGION_ORDER: readonly PastRegion[] = ['norcal', 'socal', 'national'];

// ---------------------------------------------------------------- a team

export interface Record3 {
  w: number;
  l: number;
  t: number;
}

/** '3-1-1' (wins, losses, ties). */
export function recordWords(r: Record3): string {
  return `${r.w}-${r.l}-${r.t}`;
}

/** A team's record over every game of the division with a score. */
export function teamRecord(d: Pick<PastDivision, 'games'>, key: string): Record3 & { games: number } {
  const r = { w: 0, l: 0, t: 0, games: 0 };
  for (const g of d.games) {
    const side = g.sides.findIndex((s) => s.team === key);
    if (side < 0 || g.score === null) continue;
    r.games += 1;
    if (g.winner === null) r.t += 1;
    else if (g.winner === side) r.w += 1;
    else r.l += 1;
  }
  return r;
}

function sameFigures(a: PastPoolRow, b: PastPoolRow): boolean {
  return a.w === b.w && a.l === b.l && a.t === b.t && a.pts === b.pts && a.gd === b.gd && a.gf === b.gf && a.ga === b.ga;
}

export interface PoolPlace {
  pool: string;
  rank: number;
  tied: boolean;
}

/** Each row's rank in its pool as the source orders it; rows level on every printed figure share the first one's. */
export function poolRanks(rows: readonly PastPoolRow[]): Array<{ rank: number; tied: boolean }> {
  const out: Array<{ rank: number; tied: boolean }> = [];
  rows.forEach((row, i) => {
    const prev = i > 0 ? rows[i - 1] : null;
    const next = i + 1 < rows.length ? rows[i + 1] : null;
    const rank = prev && sameFigures(prev, row) ? out[i - 1].rank : i + 1;
    out.push({ rank, tied: (prev !== null && sameFigures(prev, row)) || (next !== null && sameFigures(next, row)) });
  });
  return out;
}

export function poolPlace(d: Pick<PastDivision, 'pools'>, key: string): PoolPlace | null {
  for (const p of d.pools) {
    const i = p.rows.findIndex((r) => r.team === key);
    if (i >= 0) return { pool: p.name, ...poolRanks(p.rows)[i] };
  }
  return null;
}

/** 'Champion', '2nd place', '2nd in Pool C', 'tied 2nd in Pool C', or null. */
export function finishWords(d: Pick<PastDivision, 'placements' | 'pools'>, key: string): string | null {
  const placed = d.placements.find((p) => p.team === key);
  if (placed) return placed.place === 1 ? 'Champion' : `${ordinal(placed.place)} place`;
  const pool = poolPlace(d, key);
  if (!pool) return null;
  return `${pool.tied ? 'tied ' : ''}${ordinal(pool.rank)} in ${pool.pool}`;
}

// ---------------------------------------------------------------- clubs

export interface ClubLink {
  slug: string;
  name: string;
  href: string;
  siteRegion: RegionId | null;
}

export function clubLink(slug: string): ClubLink {
  const club = getClub(slug);
  return {
    slug,
    name: club ? clubDisplayName(club) : slug,
    href: `/clubs/${slug}`,
    siteRegion: club ? CLUB_REGION_SITE_REGION[club.region] : null,
  };
}

/**
 * The clubs on this site a team is tied to (DESIGN §44.1): one, its club's; or, for a joint squad (`joint`, §51.3),
 * each of its clubs, and the team is listed as the joint squad of them. Null for a team tied to no club here.
 */
export interface TeamTie {
  clubs: ClubLink[];
  joint: boolean;
}

export function teamTie(t: Pick<PastTeam, 'club' | 'joint'>): TeamTie | null {
  const slugs = teamClubSlugs(t);
  return slugs.length > 0 ? { clubs: slugs.map(clubLink), joint: t.club === null } : null;
}

/** "Northern California clubs’ teams" only when every club is one; "California clubs’ teams" when each is in the state. */
export function localTeamsHeading(clubs: ReadonlyArray<Pick<ClubLink, 'siteRegion'>>): string {
  if (clubs.every((c) => c.siteRegion === 'norcal')) return 'Northern California clubs’ teams';
  if (clubs.every((c) => c.siteRegion !== null)) return 'California clubs’ teams';
  return 'Teams of clubs on this site';
}

export interface LocalTeamRow {
  key: string;
  name: string;
  href: string;
  tie: TeamTie;
  division: string;
  record: string | null;
  finish: string | null;
}

function localTeams(e: PastEdition): LocalTeamRow[] {
  return e.divisions.flatMap((d) =>
    d.teams
      .flatMap((t) => {
        const tie = teamTie(t);
        return tie ? [{ t, tie }] : [];
      })
      .map(({ t, tie }) => {
        const r = teamRecord(d, t.key);
        return {
          key: `${d.slug}/${t.key}`,
          name: t.name,
          href: teamHref(e, d, t),
          tie,
          division: d.name,
          record: r.games > 0 ? recordWords(r) : null,
          finish: finishWords(d, t.key),
        };
      }),
  );
}

// ---------------------------------------------------------------- next edition

export interface NextLink {
  href: string;
  label: string;
}

/**
 * Where the next edition is on this site: its own page, else its club-calendar entry. A file's `next.href` is the
 * series' short address ('/festival'), the join key the files keep (DESIGN §57.4); the link goes to the edition it
 * stands for now (src/domain/tournaments/editions.ts), not through the redirect.
 */
export function nextLink(e: Pick<PastEdition, 'next'>): NextLink | null {
  if (e.next.href) return { href: editionOfShortPath(e.next.href)?.path ?? e.next.href, label: 'This year’s event page' };
  if (e.next.calendarId) return { href: `/club-calendar#${e.next.calendarId}`, label: 'This year’s edition on the club calendar' };
  return null;
}

// ---------------------------------------------------------------- the hub

export interface EditionCard {
  id: string;
  name: string;
  href: string;
  when: string;
  place: string | null;
  organizer: string;
  counts: string;
  champions: Array<{ division: string; team: string }>;
  local: LocalTeamRow[];
  next: NextLink | null;
}

export interface HubView {
  regions: Array<{ id: PastRegion; heading: string; editions: EditionCard[] }>;
  clubs: Array<ClubLink & { teams: number; events: number }>;
  missing: Array<PastMissingEvent & { when: string | null; next: NextLink | null }>;
  capturedOn: string | null;
  editionCount: number;
}

function counts(e: PastEdition): string {
  const teams = e.divisions.reduce((n, d) => n + d.teams.length, 0);
  const games = e.divisions.reduce((n, d) => n + d.games.length, 0);
  const parts = [`${e.divisions.length} ${e.divisions.length === 1 ? 'division' : 'divisions'}`];
  if (teams > 0) parts.push(`${teams} ${teams === 1 ? 'team' : 'teams'}`);
  if (games > 0) parts.push(`${games} ${games === 1 ? 'game' : 'games'}`);
  return parts.join(' · ');
}

function champions(e: PastEdition): EditionCard['champions'] {
  return e.divisions.flatMap((d) => {
    const champ = d.placements.find((p) => p.place === 1);
    const team = champ ? d.teams.find((t) => t.key === champ.team) : undefined;
    return team ? [{ division: d.name, team: team.name }] : [];
  });
}

export function editionCard(e: PastEdition): EditionCard {
  return {
    id: e.id,
    name: e.name,
    href: editionHref(e),
    when: editionWhen(e),
    place: e.place,
    organizer: e.organizer,
    counts: counts(e),
    champions: champions(e),
    local: localTeams(e),
    next: nextLink(e),
  };
}

/** Newest first within each region: the hub answers "how did it go last time" for the events coming up next. */
export function buildHubView(editions: readonly PastEdition[], missing: readonly PastMissingEvent[]): HubView {
  const regions = REGION_ORDER.map((id) => ({
    id,
    heading: REGION_HEADINGS[id],
    editions: editions
      .filter((e) => e.region === id)
      .sort((a, b) => b.start.localeCompare(a.start))
      .map(editionCard),
  })).filter((r) => r.editions.length > 0);

  const byClub = new Map<string, { teams: number; events: Set<string> }>();
  for (const e of editions) {
    for (const d of e.divisions) {
      for (const t of d.teams) {
        for (const slug of teamClubSlugs(t)) {
          const c = byClub.get(slug) ?? { teams: 0, events: new Set<string>() };
          c.teams += 1;
          c.events.add(e.id);
          byClub.set(slug, c);
        }
      }
    }
  }
  const clubs = [...byClub.entries()]
    .map(([slug, c]) => ({ ...clubLink(slug), teams: c.teams, events: c.events.size }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const capturedOn = editions.length > 0 ? editions.map((e) => e.capturedOn).sort().at(-1)! : null;
  return {
    regions,
    clubs,
    missing: [...missing]
      .sort((a, b) => (b.lastHeld ?? '').localeCompare(a.lastHeld ?? '') || a.name.localeCompare(b.name))
      .map((m) => ({
        ...m,
        when: m.lastHeld ? `${dateSpan(m.lastHeld, m.lastHeld)}, ${m.lastHeld.slice(0, 4)}` : null,
        next: m.calendarId ? { href: `/club-calendar#${m.calendarId}`, label: 'This year’s edition on the club calendar' } : null,
      })),
    capturedOn,
    editionCount: editions.length,
  };
}

// ---------------------------------------------------------------- an edition

export interface EditionDivisionRow {
  slug: string;
  name: string;
  href: string;
  format: string | null;
  counts: string;
  placements: Array<{ place: string; team: string; href: string }>;
}

export interface EditionView {
  edition: PastEdition;
  when: string;
  divisions: EditionDivisionRow[];
  local: LocalTeamRow[];
  localHeading: string;
  next: NextLink | null;
}

export function buildEditionView(e: PastEdition): EditionView {
  const local = localTeams(e);
  return {
    edition: e,
    when: editionWhen(e),
    divisions: e.divisions.map((d) => {
      const teams = d.teams.length;
      const games = d.games.length;
      const parts: string[] = [];
      if (d.format) parts.push(d.format);
      if (teams > 0) parts.push(`${teams} ${teams === 1 ? 'team' : 'teams'}`);
      if (games > 0) parts.push(`${games} ${games === 1 ? 'game' : 'games'}`);
      const rosters = d.rosters?.length ?? 0;
      if (rosters > 0) parts.push(`${rosters} ${rosters === 1 ? 'roster' : 'rosters'}`);
      return {
        slug: d.slug,
        name: d.name,
        href: divisionHref(e, d),
        format: d.format,
        counts: parts.join(' · '),
        placements: [...d.placements]
          .sort((a, b) => a.place - b.place)
          .map((p) => {
            const t = d.teams.find((x) => x.key === p.team)!;
            return { place: p.place === 1 ? 'Champion' : `${ordinal(p.place)} place`, team: t.name, href: teamHref(e, d, t) };
          }),
      };
    }),
    local,
    localHeading: localTeamsHeading(local.flatMap((t) => t.tie.clubs)),
    next: nextLink(e),
  };
}

// ---------------------------------------------------------------- a division

export interface PoolRowView {
  key: string;
  anchor: string;
  name: string;
  tie: TeamTie | null;
  rank: number;
  tied: boolean;
  row: PastPoolRow;
}

export interface GameSideView {
  key: string | null;
  name: string;
  href: string | null;
  seed: number | null;
  score: number | null;
  result: 'won' | 'lost' | null;
  local: boolean;
}

export interface GameView {
  key: string;
  time: string | null;
  field: string | null;
  sides: [GameSideView, GameSideView];
  note: string;
  local: boolean;
}

export interface DivisionView {
  edition: PastEdition;
  division: PastDivision;
  when: string;
  placements: EditionDivisionRow['placements'];
  pools: Array<{ name: string; rows: PoolRowView[] }>;
  /** Teams in no pool table (a write-up's, or a bracket's alone), each with its anchor. */
  otherTeams: Array<{ key: string; anchor: string; name: string; tie: TeamTie | null; record: string | null; finish: string | null }>;
  days: Array<{ id: string; heading: string; games: GameView[] }>;
  /** Games no source dates. */
  undated: GameView[];
  local: LocalTeamRow[];
  /** The teams' published rosters (DESIGN §45), in team-name order. */
  rosters: RosterView[];
}

export interface RosterView {
  key: string;
  anchor: string;
  name: string;
  /** The team's row on the page. */
  teamHref: string;
  tie: TeamTie | null;
  url: string;
  /** Any player has a shirt number: the list keeps a number column, blank for a player without one. */
  numbered: boolean;
  players: Array<{ key: string; name: string; number: number | null }>;
}

/** '14:30' → '2:30 PM'. */
export function clockWords(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

function stageWords(g: PastGame): string {
  switch (g.stage) {
    case 'pool':
      // The label repeats the pool, but for a forfeit's ("Pool A, forfeit"), which has no score to show it was decided.
      return g.label && isForfeit(g) ? g.label : (g.pool ?? 'Pool game');
    case 'crossover':
      // The label is usually "Crossover" itself ("Crossover 1" too): "Crossover, Crossover: …" said it twice.
      if (!g.label) return 'Crossover';
      return /^crossover\b/i.test(g.label) ? `${g.label}: in neither pool table` : `Crossover, ${g.label}: in neither pool table`;
    case 'bracket':
      return g.label ?? 'Bracket';
    case 'final':
      return g.label ?? 'Final';
    case 'placement':
      return g.label ?? 'Placement game';
    case 'league':
      return g.label ?? 'League game';
    default:
      return g.label ?? 'Game';
  }
}

export function gameNote(g: PastGame): string {
  const parts = [stageWords(g)];
  if (g.number) parts.push(g.number);
  if (g.score && g.score[0] === g.score[1] && g.winner !== null) parts.push(`${g.sides[g.winner].label} went through on a shoot-out`);
  return parts.join(' · ');
}

export function buildDivisionView(e: PastEdition, d: PastDivision): DivisionView {
  const team = new Map(d.teams.map((t) => [t.key, t]));
  const tieOf = (key: string | null) => {
    const t = key ? team.get(key) : undefined;
    return t ? teamTie(t) : null;
  };
  const pooled = new Set(d.pools.flatMap((p) => p.rows.map((r) => r.team)));
  const gameView = (g: PastGame, i: number): GameView => {
    const sides = g.sides.map((s, si) => ({
      key: s.team,
      name: s.team ? team.get(s.team)!.name : s.label,
      href: s.team ? `#${teamAnchor({ key: s.team })}` : null,
      seed: s.seed,
      score: g.score ? g.score[si] : null,
      result: g.winner === null ? null : g.winner === si ? 'won' : 'lost',
      local: tieOf(s.team) !== null,
    })) as [GameSideView, GameSideView];
    return {
      key: `${g.number ?? 'g'}-${i}`,
      time: g.time ? clockWords(g.time) : null,
      field: g.field,
      sides,
      note: gameNote(g),
      local: sides.some((s) => s.local),
    };
  };
  const dated = new Map<string, GameView[]>();
  const undated: GameView[] = [];
  const order = d.games
    .map((g, i) => ({ g, i }))
    .sort((a, b) => (a.g.date ?? '').localeCompare(b.g.date ?? '') || (a.g.time ?? '').localeCompare(b.g.time ?? '') || a.i - b.i);
  for (const { g, i } of order) {
    const v = gameView(g, i);
    if (g.date) dated.set(g.date, [...(dated.get(g.date) ?? []), v]);
    else undated.push(v);
  }
  const ev = buildEditionView(e);
  return {
    edition: e,
    division: d,
    when: editionWhen(e),
    placements: ev.divisions.find((x) => x.slug === d.slug)!.placements,
    pools: d.pools.map((p) => {
      const ranks = poolRanks(p.rows);
      return {
        name: p.name,
        rows: p.rows.map((r, i) => ({
          key: r.team,
          anchor: teamAnchor({ key: r.team }),
          name: team.get(r.team)!.name,
          tie: tieOf(r.team),
          ...ranks[i],
          row: r,
        })),
      };
    }),
    otherTeams: d.teams
      .filter((t) => !pooled.has(t.key))
      .map((t) => {
        const r = teamRecord(d, t.key);
        return {
          key: t.key,
          anchor: teamAnchor(t),
          name: t.name,
          tie: teamTie(t),
          record: r.games > 0 ? recordWords(r) : null,
          finish: finishWords(d, t.key),
        };
      }),
    days: [...dated.entries()].map(([date, games]) => ({ id: `day-${date}`, heading: shortDate(date), games })),
    undated,
    local: ev.local.filter((t) => t.division === d.name),
    rosters: (d.rosters ?? [])
      .map((r) => {
        const t = team.get(r.team)!;
        return {
          key: t.key,
          anchor: rosterAnchor(t),
          name: t.name,
          teamHref: `#${teamAnchor(t)}`,
          tie: teamTie(t),
          url: r.url,
          numbered: r.players.some((p) => p.number !== null),
          players: r.players.map((p, i) => ({ key: `${i}`, name: p.name, number: p.number })),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

// ---------------------------------------------------------------- a club

export interface ClubResultRow {
  key: string;
  edition: string;
  editionHref: string;
  when: string;
  division: string;
  team: string;
  teamHref: string;
  /** The team's roster on its division page, when one was published (DESIGN §45). */
  rosterHref: string | null;
  record: string | null;
  finish: string | null;
  /** A joint squad's other clubs (DESIGN §51.3), for "Joint squad with VCRD"; null for the club's own team. */
  jointWith: ClubLink[] | null;
}

/** A club's teams in the archive (its joint squads' among them), newest edition first, for its club page. */
export function buildClubResults(
  teams: ReadonlyArray<{ edition: PastEdition; division: PastDivision; team: PastTeam }>,
  club: string,
): ClubResultRow[] {
  return [...teams]
    .sort((a, b) => b.edition.start.localeCompare(a.edition.start) || a.division.name.localeCompare(b.division.name) || a.team.name.localeCompare(b.team.name))
    .map(({ edition, division, team }) => {
      const r = teamRecord(division, team.key);
      return {
        key: `${edition.id}/${division.slug}/${team.key}`,
        edition: edition.name,
        editionHref: editionHref(edition),
        when: editionWhen(edition),
        division: division.name,
        team: team.name,
        teamHref: teamHref(edition, division, team),
        rosterHref: division.rosters?.some((x) => x.team === team.key) ? `${divisionHref(edition, division)}#${rosterAnchor(team)}` : null,
        record: r.games > 0 ? recordWords(r) : null,
        finish: finishWords(division, team.key),
        jointWith: team.club === null && team.joint ? team.joint.filter((s) => s !== club).map(clubLink) : null,
      };
    });
}
