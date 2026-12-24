/**
 * The /tournaments route files (app/tournaments/**, DESIGN §57) for one edition, in the shapes the old per-event route
 * files had: each page and its `generateMetadata` take `{ params }` with the edition's own params only (the series and
 * edition are filled in), and each `generateStaticParams` returns this edition's params alone, without the two. So a
 * test of one event's pages reads as it did when the event had its own route folder, and still runs the real routes.
 *
 * The parameterless pages (hub, schedule, clubs) are async here, as the routes are: `await Hub(params({}))`.
 */

import type { Metadata } from 'next';
import type { ReactElement, ReactNode } from 'react';

import EditionLayoutRoute from '../../app/tournaments/[series]/[edition]/layout';
import EditionPageRoute, { generateMetadata as editionMetadata, generateStaticParams as editionParams } from '../../app/tournaments/[series]/[edition]/page';
import DivisionRoute, {
  generateMetadata as divisionMetadataRoute,
  generateStaticParams as divisionParamsRoute,
} from '../../app/tournaments/[series]/[edition]/[division]/page';
import ClubsRoute, { generateMetadata as clubsMetadataRoute, generateStaticParams as clubsParamsRoute } from '../../app/tournaments/[series]/[edition]/clubs/page';
import ClubRoute, { generateMetadata as clubMetadataRoute, generateStaticParams as clubParamsRoute } from '../../app/tournaments/[series]/[edition]/clubs/[club]/page';
import ScheduleRoute, {
  generateMetadata as scheduleMetadataRoute,
  generateStaticParams as scheduleParamsRoute,
} from '../../app/tournaments/[series]/[edition]/schedule/page';
import TeamRoute, { generateMetadata as teamMetadataRoute, generateStaticParams as teamParamsRoute } from '../../app/tournaments/[series]/[edition]/teams/[team]/page';
import { editionByParams, editionOfFestivalKey, editionOfUpcoming, nitqSeasonEdition, type TournamentEdition } from '../../src/domain/tournaments/editions';

type Props = { params: Promise<Record<string, string>> };

/** `{ params }` as a route file takes it, for the params given. */
export const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) }) as never;

export interface EditionRoutes {
  edition: TournamentEdition;
  /** Its pages' base: '/tournaments/festival/2026'. */
  base: string;
  Layout: (props: { children: ReactNode }) => Promise<ReactNode>;
  Hub: (props?: Props) => Promise<ReactElement>;
  hubMetadata: (props?: Props) => Promise<Metadata>;
  Schedule: (props?: Props) => Promise<ReactElement>;
  scheduleMetadata: (props?: Props) => Promise<Metadata>;
  Clubs: (props?: Props) => Promise<ReactElement>;
  clubsMetadata: (props?: Props) => Promise<Metadata>;
  Division: (props: Props) => Promise<ReactElement>;
  divisionMetadata: (props: Props) => Promise<Metadata>;
  divisionParams: () => Array<{ division: string }>;
  Club: (props: Props) => Promise<ReactElement>;
  clubMetadata: (props: Props) => Promise<Metadata>;
  clubParams: () => Array<{ club: string }>;
  Team: (props: Props) => Promise<ReactElement>;
  teamMetadata: (props: Props) => Promise<Metadata>;
  teamParams: () => Array<{ team: string }>;
  /** Whether the edition's own pages (hub, schedule, clubs) are prerendered. */
  prerendered: () => { edition: boolean; schedule: boolean; clubs: boolean };
}

/** The routes of one edition. */
export function editionRoutes(edition: TournamentEdition): EditionRoutes {
  const at = { series: edition.series, edition: edition.edition };
  const fill = (props?: Props) => ({ params: (props?.params ?? Promise.resolve({})).then((p) => ({ ...p, ...at })) }) as never;
  const own = <T extends object>(list: ReadonlyArray<{ series: string; edition: string } & T>): T[] =>
    list
      .filter((p) => p.series === at.series && p.edition === at.edition)
      .map((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'series' && k !== 'edition')) as unknown as T);
  const has = (list: ReadonlyArray<{ series: string; edition: string }>) => list.some((p) => p.series === at.series && p.edition === at.edition);
  return {
    edition,
    base: edition.path,
    Layout: ({ children }) => EditionLayoutRoute({ children, params: Promise.resolve(at) } as never),
    Hub: (props) => EditionPageRoute(fill(props)),
    hubMetadata: (props) => editionMetadata(fill(props)),
    Schedule: (props) => ScheduleRoute(fill(props)),
    scheduleMetadata: (props) => scheduleMetadataRoute(fill(props)),
    Clubs: (props) => ClubsRoute(fill(props)),
    clubsMetadata: (props) => clubsMetadataRoute(fill(props)),
    Division: (props) => DivisionRoute(fill(props)),
    divisionMetadata: (props) => divisionMetadataRoute(fill(props)),
    divisionParams: () => own(divisionParamsRoute()),
    Club: (props) => ClubRoute(fill(props)),
    clubMetadata: (props) => clubMetadataRoute(fill(props)),
    clubParams: () => own(clubParamsRoute()),
    Team: (props) => TeamRoute(fill(props)),
    teamMetadata: (props) => teamMetadataRoute(fill(props)),
    teamParams: () => own(teamParamsRoute()),
    prerendered: () => ({ edition: has(editionParams()), schedule: has(scheduleParamsRoute()), clubs: has(clubsParamsRoute()) }),
  };
}

/**
 * The routes of a live-family event's edition, by its key: 'festival', 'shootingstar', 'winterescape', 'nitq/brighton'.
 */
export const festivalRoutes = (key: string): EditionRoutes => editionRoutes(editionOfFestivalKey(key));

/** The routes of an announced event's edition, by its id: 'sunshine'. */
export const upcomingRoutes = (id: string): EditionRoutes => editionRoutes(editionOfUpcoming(id));

/** The NITQ season hub's routes. */
export const nitqSeasonRoutes = (): EditionRoutes => editionRoutes(nitqSeasonEdition());

/** The routes at /tournaments/<series>/<edition>, which must be an edition of the registry. */
export function routesAt(series: string, edition: string): EditionRoutes {
  const e = editionByParams(series, edition);
  if (!e) throw new Error(`no edition /tournaments/${series}/${edition}`);
  return editionRoutes(e);
}
