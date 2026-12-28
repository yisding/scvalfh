/**
 * What took the field in a rated game. At a championship (RCC, NCC) it is a club's one side per age group, shared across the
 * season's championships; at a showcase, an indoor event or a festival each team of each event is a side of its own (§51.4),
 * and one outing of a named team, whose level its outings share (§61). Indoor and outdoor teams of one name are two teams.
 *
 * An open team (§68.2) plays in one division for high school girls of every age, and tells half as much about each of its
 * club's U-16 and U-19. A 7v7 or co-ed team (§70), or one at an indoor event a club or a company runs (§81.2), tells about the
 * club's level at its age group, but shows no depth. A team no club claims is a club of its own, rated and never ranked.
 */

import type { DivisionKind, GameAge, GameRole } from '../../domain/club-rating/rated-event';
import { OPEN_AGES } from '../../domain/club-rating/rated-event';
import { printedName, type RatedGame } from './games';
import type { Resolver } from './identity';
import type { RatingParams } from './params';

export interface SideKey {
  /** The club the side counts for: a club slug, or `team:<event>:<age>:<name>` for a team no club claims. */
  club: string;
  age: GameAge;
  /** Unique within the fit. */
  side: string;
  /** The side's event, or null for a championship side. */
  event: string | null;
  attached: boolean;
  /** The named team the side is one outing of (§61): club, age group, surface (or division kind) and name; null for a championship side or a team no club claims. */
  team: string | null;
  /** What the club calls the named team, by club, and the number or colour in it (labels.ts); null for none, and wherever `team` is. */
  label: string | null;
  mark: string | null;
  /** Where the club's team played; null for a championship side, an open, 7v7 or co-ed team or a team no club claims. */
  surface: 'outdoor' | 'indoor' | null;
  /** Whether the team counts toward the club's depth: one with a `surface`, at an event that shows depth (RatedEvent.noDepth). */
  showsDepth: boolean;
  /** Its division's kind, for a 7v7 or co-ed team (§70). */
  kind: DivisionKind | null;
  /** Whether it plays in a lower flight, where the event has a top one (RatedEvent.topFlights, §81.8). */
  lower: boolean;
}

/** A game's weight in the fit: an outdoor game's 1 (a 7v7 one's too, §70.2), or the indoor or festival weight (§53.2, §55.3). */
export function gameWeight(game: RatedGame, p: RatingParams): number {
  if (game.role === 'indoor') return p.indoorWeight;
  if (game.role === 'festival' || game.role === 'coed') return p.festivalWeight;
  return 1;
}

const kindOf = (role: GameRole): DivisionKind | null => (role === 'small' || role === 'coed' ? role : null);

/**
 * The side a team in a game is. A team's name keys it with its letter case folded: an event that prints one team two
 * ways ("Elite U16 Black" in the pools, "ELITE U16 Black" in the tiers) fields one side, under both printed names. One
 * name in an event's 11v11 and 7v7 divisions ("Warhawks U14" at the 2026 Sunshine Showcase) is two sides.
 */
export function sideOf(game: RatedGame, team: string, resolver: Resolver): SideKey {
  // A check fits a season thirty times over, so a game's sides are read once for each registry.
  if (!sidesRead.has(resolver)) sidesRead.set(resolver, new WeakMap());
  const games = sidesRead.get(resolver)!;
  if (!games.has(game)) games.set(game, new Map());
  const sides = games.get(game)!;
  if (!sides.has(team)) sides.set(team, readSide(game, team, resolver));
  return sides.get(team)!;
}

const sidesRead = new WeakMap<Resolver, WeakMap<RatedGame, Map<string, SideKey>>>();

function readSide(game: RatedGame, team: string, resolver: Resolver): SideKey {
  const club = resolver.resolve(team, game.event).club;
  const { age } = game;
  const kind = kindOf(game.role);
  const name = `${kind === null ? '' : `${kind}:`}${team.trim().toLowerCase()}`;
  if (club === null) {
    const key = `team:${game.event}:${age}:${name}`;
    return { club: key, age, side: key, event: game.event, attached: false, team: null, label: null, mark: null, surface: null, showsDepth: false, kind, lower: false };
  }
  if (game.role === 'championship') return { club, age, side: `${club}|${age}|championship`, event: null, attached: true, team: null, label: null, mark: null, surface: null, showsDepth: false, kind, lower: false };
  const surface = game.role === 'showcase' ? 'outdoor' : 'indoor';
  const elevenOrIndoor = age !== 'open' && kind === null;
  const { own, mark } = resolver.label(printedName(game, team));
  return {
    club,
    age,
    side: `${club}|${age}|${game.event}|${name}`,
    event: game.event,
    attached: true,
    team: `${club}|${age}|${kind ?? surface}|${name}`,
    label: own === '' ? null : `${club}|${own}`,
    mark: mark === '' ? null : mark,
    surface: elevenOrIndoor ? surface : null,
    showsDepth: elevenOrIndoor && !game.noDepth,
    kind,
    lower: game.flight === 'lower',
  };
}

/** What makes another team of a club's its lesser one at an event and age group: an eleven, or a team in the top flight. */
type First = 'eleven' | 'top';
const firstKey = (first: First, event: string, age: GameAge, club: string) => `${first}|${event}|${age}|${club}`;

/**
 * The clubs that bring an eleven to each showcase, by event and age group: where a 7v7 side of theirs is the reserve (§70.3);
 * and those with a team in each top flight, where a team of theirs in a lower one is their lesser (§81.8).
 */
export function firstTeams(games: readonly RatedGame[], resolver: Resolver): Set<string> {
  const out = new Set<string>();
  for (const g of games) {
    if (g.role !== 'showcase' && g.flight !== 'top') continue;
    for (const team of g.teams) {
      const { club } = resolver.resolve(team, g.event);
      if (club === null) continue;
      if (g.role === 'showcase') out.add(firstKey('eleven', g.event, g.age, club));
      if (g.flight === 'top') out.add(firstKey('top', g.event, g.age, club));
    }
  }
  return out;
}

/** How far below its club's level a side is expected to play, in goals: `reserve` for a 7v7 side beside its club's eleven (§70.3), `lowerFlight` for one a flight below another of its club's (§81.8). */
export function heldBack(s: SideKey, firsts: ReadonlySet<string>, p: RatingParams): number {
  if (!s.attached || s.event === null) return 0;
  const beside = (first: First) => firsts.has(firstKey(first, s.event!, s.age, s.club));
  return (s.kind === 'small' && beside('eleven') ? p.reserve : 0) + (s.lower && beside('top') ? p.lowerFlight : 0);
}

/**
 * The age-group effects a side's strength reads, and how much of each: its own age group's alone, an open team's club's
 * U-16 and U-19 in equal parts (§68.2). A team no club claims has one of its own, whatever its division.
 */
export function levelsOf(s: SideKey): ReadonlyArray<{ age: GameAge; share: number }> {
  if (s.age !== 'open' || !s.attached) return [{ age: s.age, share: 1 }];
  return OPEN_AGES.map((age) => ({ age, share: 1 / OPEN_AGES.length }));
}

export const clubAgeKey = (club: string, age: GameAge) => `${club}|${age}`;

export const playedKey = (club: string, age: GameAge, kind: DivisionKind | null) => `${club}|${age}|${kind ?? ''}`;
