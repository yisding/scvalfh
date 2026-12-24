/**
 * The nav's per-league targets, shared by TopNav and BottomTabBar. A server-side module: it reads
 * src/catalog/leagues/leagues.ts, which tests/architecture/client-boundary.test.ts keeps out of client modules, so it
 * cannot live in the client NavLink.tsx beside the nav logic that consumes its output.
 */
import { LEAGUE_IDS, getLeague } from '../../catalog/leagues/leagues';
import { postseasonHref } from '../../domain/postseason/postseason-kind';
import type { LeagueId } from '../../model/ids';

/**
 * The league-aware targets of the four nav entries that have a per-league place (DESIGN §15.3),
 * built once from the league config and handed to the client `NavLink` as plain, serializable
 * objects. Scores → `/schedule/<id>`; Standings → `/standings/<id>`; Teams → `/teams#<id>`, the league's
 * section of the directory; Playoffs → `/playoffs/<id>` for a league with a tournament page of its own
 * (MCAL), else the league's section of /playoffs, `/playoffs#<id>`: the CCS leagues, the EAL, and in the
 * SoCal block the San Diego leagues and the Sunset (DESIGN §24.4). Every other entry keeps its one href.
 */
export function navLeagueHrefs(): Readonly<Record<string, Readonly<Record<LeagueId, string>>>> {
  const per = (f: (id: LeagueId) => string | null) =>
    Object.fromEntries(
      LEAGUE_IDS.flatMap((id) => {
        const href = f(id);
        return href === null ? [] : [[id, href] as const];
      }),
    );
  return {
    '/schedule': per((id) => `/schedule/${id}`),
    '/standings': per((id) => `/standings/${id}`),
    '/teams': per((id) => `/teams#${id}`),
    '/playoffs': per((id) => postseasonHref(getLeague(id))),
  };
}
