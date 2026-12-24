/**
 * A day's games as the Scores page lists them: by region, then by league or postseason event (SPEC §10.4; DESIGN §24.3).
 *
 * A league's group counts its league games and its postseason games apart (`MCAL · 1 postseason game`, `SCVAL · 2 league
 * games · 1 postseason game`; the league clause is dropped at zero). A postseason game no league owns (a San Diego playoff
 * game across conferences, a CCS game across leagues, a Tournament of Champions game) is filed under its event, named by
 * `postseasonTagOf(game)` ("Tournament of Champions · 1"), after the league groups and before "Non-league · N". Never "N
 * league games" for a game that counts for no table. tests/site/features/schedule/day-groups.test.ts holds it on built
 * games.
 */

import { DEFAULT_REGION, REGIONS } from '../../../catalog/leagues/config/sections';
import { LEAGUES, findDivision, regionOf } from '../../../catalog/leagues/leagues';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import { plural } from '../../../core/words';
import type { Game } from '../../../model/game';
import type { LeagueId, RegionId } from '../../../model/ids';
import { getBracketLink } from '../../shared/brackets/bracket-link';
import { postseasonTagOf } from '../../shared/games/describe-game';
import { slugOf } from './slug';

/**
 * The postseason event a game is filed under on a day page when no league's table or postseason owns it,
 * else null. Only a game that counts for no table (`countsFor` null) can be one: an `outside-tournament`
 * game (the Southern Section's Tournament of Champions) is the event's even when both sides share a league
 * (its tag carries `sunset`, and it is neither a Sunset game nor counted), and any tag with no league is the event's
 * (`section-playoffs` between two San Diego conferences, `ccs` between two leagues; src/domain/games/classify.ts).
 * The name is `postseasonTagOf(game)`, the chip's own words, so the heading and the chip cannot disagree;
 * a tag with no name ('other') has no event and falls to Non-league.
 *
 * A CCS game is always the event's, filed by its division once the bracket proves it ('CCS Division 2',
 * src/site/shared/brackets/bracket-link.ts), whatever leagues its sides are in: a quarterfinal between two
 * SCVAL schools belongs with the other seven, not under "SCVAL · 1 postseason game".
 */
function eventOf(game: Game): string | null {
  const tag = game.postseason;
  if (game.countsFor !== null || !tag) return null;
  if (tag.kind === 'ccs') return getBracketLink(game)?.division ?? postseasonTagOf(game);
  // A San Diego Section playoff game is the Section's event whatever conferences its sides are in, as a CCS game
  // is: an Open Division final between two City Western schools would read under "City" as one of the league's own.
  if (tag.kind !== 'outside-tournament' && tag.kind !== 'section-playoffs' && tag.leagueId !== null) return null;
  return postseasonTagOf(game);
}

/**
 * Where a group of a day's games sits on /playoffs, for its header's link: the one place every game links to (a
 * CCS division), else the bracket they share ('Section bracket' → `#sds-bracket`); null when they share none.
 */
function groupBracket(games: readonly Game[]): { href: string; label: string } | null {
  const links = games.map((g) => getBracketLink(g));
  if (links.length === 0 || links.some((l) => l === null)) return null;
  const hrefs = new Set(links.map((l) => l!.href));
  if (hrefs.size === 1) return { href: links[0]!.href, label: links[0]!.label };
  const labels = new Set(links.map((l) => l!.label));
  if (labels.size !== 1) return null;
  const label = links[0]!.label;
  if (label === 'Section bracket') return { href: '/playoffs#sds-bracket', label };
  const league = links[0]!.href.match(/^\/playoffs#([a-z-]+?)-(?:qf|sf|final|play-in)/)?.[1];
  return league && / bracket$/.test(label) ? { href: `/playoffs#${league}-bracket`, label } : null;
}

/** The league a game belongs to on a day page: its counted division's league, else its postseason league (never an event's). */
function gameLeague(game: Game): LeagueId | null {
  if (game.countsFor !== null) return findDivision(game.countsFor)?.leagueId ?? null;
  if (eventOf(game) !== null) return null;
  return game.postseason?.leagueId ?? null;
}

export interface DayGroup {
  /** A league id, a `postseason-<event>` id, or 'non-league'. */
  id: string;
  /**
   * `SCVAL · 1 league game` / `SCVAL · 5 league games` / `MCAL · 1 postseason game` /
   * `SCVAL · 2 league games · 1 postseason game` / `CCS · 4` / `Non-league · 3`
   */
  kicker: string;
  /** The group's name alone, its strip's heading: `SCVAL`, `CCS Division 1`, `Non-league`. */
  name: string;
  /** The league's id; null for an event's group and for Non-league. */
  leagueId: LeagueId | null;
  games: Game[];
  /** The games' shared place on /playoffs ('CCS bracket' at `#ccs-division-2`), linked from the group's header. */
  bracket: { href: string; label: string } | null;
  /** The round every game of the group is, as its bracket heads it ('Semifinals'); null when they share none. */
  round?: string | null;
}

/** The one round a group's games share in their bracket, else null. */
function groupRound(games: readonly Game[]): string | null {
  const rounds = new Set(games.map((g) => getBracketLink(g)?.round ?? null));
  const [only] = [...rounds];
  return rounds.size === 1 && only ? only : null;
}

/** Where an event's group sits when a day has several: the CCS, the San Diego Section, the outside tournament. */
const EVENT_RANK: Readonly<Record<string, number>> = { ccs: 0, 'section-playoffs': 1, 'outside-tournament': 2 };

/**
 * One day's games grouped by league (SPEC §10.4), config order, then one group per postseason event no
 * league owns (`CCS · 4`, `San Diego Section playoffs · 3`, `Tournament of Champions · 1`), then
 * `Non-league · <n>` for the rest. A game appears exactly once: in the league whose table it counts for (or
 * whose postseason it is), in its event's group, otherwise under Non-league.
 *
 * A league's group counts its two kinds of game apart, because a postseason game is not a league game
 * (it counts for no table: Game.countsFor is null): `MCAL · 1 postseason game` on the tournament's day,
 * `SCVAL · 2 league games · 1 postseason game` on a day with both, the league clause dropped when it is
 * zero. The day page calls it once per region (dayRegions), over that region's games.
 */
export function dayGroups(games: readonly Game[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const league of LEAGUES) {
    const mine = games.filter((g) => gameLeague(g) === league.id);
    if (mine.length === 0) continue;
    const played = mine.filter((g) => g.countsFor !== null).length;
    const post = mine.length - played;
    const clauses = [
      ...(played > 0 ? [plural(played, 'league game')] : []),
      ...(post > 0 ? [plural(post, 'postseason game')] : []),
    ];
    groups.push({
      id: league.id,
      leagueId: league.id,
      kicker: [league.shortName, ...clauses].join(' · '),
      name: league.shortName,
      games: mine,
      // A league's group links a bracket only when it holds nothing but postseason games (the MCAL tournament's day).
      bracket: played === 0 ? groupBracket(mine) : null,
      round: played === 0 ? groupRound(mine) : null,
    });
  }

  const events = new Map<string, { rank: number; games: Game[] }>();
  for (const game of games) {
    const name = eventOf(game);
    if (name === null) continue;
    const event = events.get(name) ?? { rank: EVENT_RANK[game.postseason?.kind ?? ''] ?? 3, games: [] };
    event.games.push(game);
    events.set(name, event);
  }
  for (const [name, event] of [...events].sort(([a, x], [b, y]) => x.rank - y.rank || a.localeCompare(b))) {
    groups.push({
      id: `postseason-${slugOf(name)}`,
      leagueId: null,
      kicker: `${name} · ${event.games.length}`,
      name,
      games: event.games,
      bracket: groupBracket(event.games),
      round: groupRound(event.games),
    });
  }

  const rest = games.filter((g) => gameLeague(g) === null && eventOf(g) === null);
  if (rest.length > 0) {
    groups.push({ id: 'non-league', leagueId: null, kicker: `Non-league · ${rest.length}`, name: 'Non-league', games: rest, bracket: null });
  }
  return groups;
}

/** The leagues with at least one side in these games, config order. */
export function leaguesInvolved(games: readonly Game[]): LeagueId[] {
  const ids = new Set<string>();
  for (const game of games) {
    for (const side of [game.home, game.away]) {
      const team = side.slug ? getTeamBySlug(side.slug) : undefined;
      if (team) ids.add(team.league);
    }
  }
  return LEAGUES.filter((l) => ids.has(l.id)).map((l) => l.id);
}

/** The regions of a game's registry sides: none, one, or both for a NorCal vs SoCal game. */
function sideRegions(game: Pick<Game, 'home' | 'away'>): Set<RegionId> {
  const out = new Set<RegionId>();
  for (const side of [game.away, game.home]) {
    const team = side.slug ? getTeamBySlug(side.slug) : undefined;
    if (team) out.add(regionOf(team.league));
  }
  return out;
}

/** Where a game sits on a day page: one region's block, or the NorCal vs SoCal block between them. */
export type DayPlace = RegionId | 'between-regions';

/**
 * A game's place on a day page (DESIGN §24.3). A league game, or a league's postseason game, sits in
 * its league's region, beside the rest of that league's games. Any other game sits in the region of
 * its registry sides: both NorCal, or one NorCal team and a team outside the registry,
 * is NorCal's 'Non-league'. A game with a registry side in each region is 'between-regions', listed
 * once, in its own block, never in either region's. No game in the snapshot has no registry side (the
 * feed is the 99 teams' schedules); one would fall to the default region rather than vanish.
 */
export function dayPlace(game: Game): DayPlace {
  const league = gameLeague(game);
  if (league !== null) return regionOf(league);
  const regions = [...sideRegions(game)];
  if (regions.length > 1) return 'between-regions';
  return regions[0] ?? DEFAULT_REGION;
}

/** One region's block of a day page. */
export interface DayRegion {
  id: RegionId;
  /** 'Northern California' | 'Southern California': the block's h2. */
  name: string;
  /** 'NorCal' | 'SoCal': the header badges and the description. */
  shortName: string;
  /** '' for NorCal, '-socal' for SoCal (the DESIGN-socal §2.4 id rule). */
  idSuffix: '' | '-socal';
  /** dayGroups over the block's games; a group id the other block can repeat ('non-league') takes idSuffix. */
  groups: DayGroup[];
  /** The block's own games (every group's), in the day's order. */
  games: Game[];
  /** Every game with a side in the region: the block's games plus the NorCal vs SoCal games, in the day's order. */
  withSide: Game[];
}

export interface DayRegions {
  /** Both regions, REGIONS order (NorCal first), each present even on a day it has no game. */
  regions: DayRegion[];
  /** The NorCal vs SoCal games, in the day's order. */
  between: Game[];
}

/**
 * A day's games by region, then by league (dayGroups within each region). Every game is in exactly one
 * place: one region's groups, or `between`.
 */
export function dayRegions(games: readonly Game[]): DayRegions {
  const place = new Map(games.map((g) => [g.contestId, dayPlace(g)]));
  const between = games.filter((g) => place.get(g.contestId) === 'between-regions');
  const regions = REGIONS.map((region): DayRegion => {
    const mine = games.filter((g) => place.get(g.contestId) === region.id);
    const idSuffix = region.id === 'norcal' ? ('' as const) : ('-socal' as const);
    return {
      id: region.id,
      name: region.name,
      shortName: region.shortName,
      idSuffix,
      groups: dayGroups(mine).map((group) => (group.leagueId === null ? { ...group, id: `${group.id}${idSuffix}` } : group)),
      games: mine,
      withSide: games.filter((g) => {
        const at = place.get(g.contestId);
        return at === region.id || at === 'between-regions';
      }),
    };
  });
  return { regions, between };
}

/**
 * A day's groups in the order the Scores page lists them (DESIGN §33): by each group's first start
 * time, the order `dayGroups` gave (leagues, events, Non-league) breaking ties; each group's games in
 * start-time order. The reader's own team's group and game are moved first by the page's CSS (the pin
 * lives in the browser), never here.
 */
export function groupsByStart(groups: readonly DayGroup[]): DayGroup[] {
  const sorted = groups.map((group) => ({
    ...group,
    games: [...group.games].sort((a, b) => a.dateLocal.localeCompare(b.dateLocal)),
  }));
  const first = (group: DayGroup) => group.games[0]?.dateLocal ?? '';
  return sorted
    .map((group, i) => ({ group, i }))
    .sort((a, b) => first(a.group).localeCompare(first(b.group)) || a.i - b.i)
    .map((x) => x.group);
}

/** The games with a side in `league`, in the order given: a league tab's slice of a day. */
export function gamesOfLeague(games: readonly Game[], league: LeagueId): Game[] {
  return games.filter((game) =>
    [game.away, game.home].some((side) => (side.slug ? getTeamBySlug(side.slug)?.league === league : false)),
  );
}
