/**
 * Which tournament editions (lib/tournaments/registry.ts) have pages in this build, and the route params of their
 * pages (DESIGN §57.2). Field hockey's alone (HAS_FESTIVAL): another sport's build has no edition, and every
 * /tournaments route is a 404 there.
 *
 * An edition has pages when its build has what they read: a live-family edition its file (an NITQ site has none until
 * USA Field Hockey posts its schedule, lib/festival/festival.ts hasFestival), an announced one its facts in
 * lib/festival/upcoming-events.ts, the NITQ season always. A series has a page when one of its editions does.
 *
 * Server-only: it reads lib/festival/festival.ts, which loads the events' files.
 */

import { festivalClubs, hasFestival, type FestivalKey } from '../festival/festival';
import { getNationalClubs } from '../national-clubs/national-clubs';
import { UPCOMING_EVENT_IDS, type UpcomingEventId } from '../festival/upcoming-events';
import { HAS_FESTIVAL } from '../sports/current';
import type { ClubSlugRename } from './redirects';
import { TOURNAMENT_EDITIONS, TOURNAMENT_SERIES, editionByParams, type TournamentEdition, type TournamentSeries } from './registry';

/** An edition with the festival family's pages (hub, schedule, clubs, teams, divisions) and its file's key. */
export type LiveEdition = TournamentEdition & { festivalKey: FestivalKey };

/** Whether an edition has pages in this build. */
export function editionHasPages(e: TournamentEdition): boolean {
  if (!HAS_FESTIVAL) return false;
  if (e.kind === 'season') return true;
  if (e.state === 'announced') return e.upcomingId !== null && (UPCOMING_EVENT_IDS as readonly string[]).includes(e.upcomingId);
  return e.festivalKey !== null && hasFestival(e.festivalKey);
}

/** Every edition with pages, in the registry's order. */
export function builtEditions(): TournamentEdition[] {
  return TOURNAMENT_EDITIONS.filter(editionHasPages);
}

/** Every live-family edition with a file, in the registry's order. */
export function liveEditions(): LiveEdition[] {
  return builtEditions().filter((e): e is LiveEdition => e.kind === 'event' && e.state === 'live' && e.festivalKey !== null);
}

/** Every series with an edition that has pages, in the registry's order. */
export function builtSeries(): TournamentSeries[] {
  const built = new Set(builtEditions().map((e) => e.series));
  return TOURNAMENT_SERIES.filter((s) => built.has(s.slug));
}

/** The edition at these route params when it has pages, or undefined. */
export function builtEdition(series: string, edition: string): TournamentEdition | undefined {
  const e = editionByParams(series, edition);
  return e && editionHasPages(e) ? e : undefined;
}

/** The live-family edition at these route params, or undefined. */
export function liveEdition(series: string, edition: string): LiveEdition | undefined {
  const e = builtEdition(series, edition);
  return e && e.kind === 'event' && e.state === 'live' && e.festivalKey !== null ? (e as LiveEdition) : undefined;
}

/** The key of a live-family edition's file, from its route params; the params are generated from it, so it exists. */
export function festivalKeyOfParams(series: string, edition: string): FestivalKey {
  const e = liveEdition(series, edition);
  if (!e) throw new Error(`tournaments: no live edition /tournaments/${series}/${edition}`);
  return e.festivalKey;
}

/** The id of an announced edition's facts, from its route params. */
export function upcomingIdOf(e: TournamentEdition): UpcomingEventId {
  if (e.upcomingId === null) throw new Error(`tournaments: ${e.path} is not an announced event`);
  return e.upcomingId as UpcomingEventId;
}

/**
 * The params of a live-family edition's routes, generated bottom up as each page names its own segments: every
 * edition with a file, each with `each(key)`'s params ([{}] for a page with no segment of its own).
 */
export function liveEditionParams<T extends object>(each: (key: FestivalKey) => T[]): Array<{ series: string; edition: string } & T> {
  return liveEditions().flatMap((e) => each(e.festivalKey).map((p) => ({ series: e.series, edition: e.edition, ...p })));
}

/**
 * The club slugs renamed on the event pages when the per-event club files became one registry (DESIGN §56): a curated
 * club's former slugs (data/field-hockey/national-clubs.json `aliases`), per edition whose pages have the club, so its
 * old club page reaches the new one in one hop (lib/tournaments/redirects.ts clubRenameRedirects). Per edition, never
 * site-wide: a former slug that is another club's slug at an edition today (a team no curated club claims there takes
 * a slug from its own name) keeps its page.
 */
export function tournamentClubRenames(): ClubSlugRename[] {
  const registry = new Map(getNationalClubs().clubs.map((c) => [c.slug, c]));
  const out: ClubSlugRename[] = [];
  for (const e of liveEditions()) {
    const clubs = festivalClubs(e.festivalKey);
    const taken = new Set(clubs.map((c) => c.slug));
    for (const club of clubs) {
      if (!club.curated) continue;
      for (const from of registry.get(club.slug)?.aliases ?? []) {
        if (!taken.has(from)) out.push({ from, to: club.slug, festivalKeys: [e.festivalKey] });
      }
    }
  }
  return out;
}
