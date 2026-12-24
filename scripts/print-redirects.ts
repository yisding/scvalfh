/**
 * Prints every address the site redirects, as JSON, in the order the rules are tried. next.config.ts `redirects()` runs it
 * in a process of its own, so that the data the list is made from is gone once it is printed. The build's sport is
 * SCVAL_SPORT, as everywhere.
 *
 * A game's page is `/game/<slug>` (lib/game-slug.ts), and the slug follows the game: one moved to another day,
 * or whose host or opponent's name changed, has a new slug, and the one it had is an alias (`Game.aliases`,
 * lib/game-urls.ts). Each such alias is a 308 to the page it is at now, and the same for its OG image
 * (lib/game-aliases.ts). Built at build time from the games as the pages read them (lib/data.ts), so a data
 * commit's redeploy brings the new ones; vinext bakes them into its server entry, so the Worker has them too.
 *
 * The OLD ID URLS (`/game/<MaxPreps GUID>` and the rest) are not here: there is one per game published before
 * slugs, more than the 1,024 redirects a config may carry on Vercel, so proxy.ts answers those.
 * scripts/smoke-server.sh checks both kinds on all three servers.
 *
 * A team whose slug changed (lib/team-aliases.ts) has the same: its old `/teams/<slug>` and OG image are 308s to
 * the new ones. So does a JV game page whose slug changed when a side was renamed (lib/jv/jv-aliases.ts): the JV file
 * keeps no slug history, so those are listed by hand.
 *
 * In volleyball's build, a club team whose slug changed during an NCVA league (a row with no code given one: the
 * event file's `formerSlugs`) has its old season page address 308 to the new one (lib/ncva/club-season.ts
 * formerSlugRedirects, for a team whose club has a record: the pages' own check; DESIGN §41). Read from the event
 * files here, in Node, as the prerender reads them; another build reads none (`ncvaEvents()` is []).
 *
 * In field hockey's build, the awards draft's old address, `/draft/awards`, is a 307 to the published post on
 * Stick Together (lib/awards.ts); and the tournament pages' short and old addresses (lib/tournaments/redirects.ts,
 * DESIGN §57.3): each series' short address ('/festival', '/nitq', …) a 307 to its current edition, each old deep
 * link ('/festival/schedule', '/nitq/brighton/u16', and Brighton's single-site '/nitq/u16' of Dec 18-20, 2026) a
 * 308 to the same page under /tournaments, and each club slug renamed by the club registry (lib/tournaments/tournaments.ts
 * tournamentClubRenames, DESIGN §56) a 308 to its new club page; and the archive's old addresses (DESIGN §58.5):
 * '/club-results' a 308 to /tournaments, and each past edition's '/club-results/<id>' and its divisions a 308 to the
 * edition's pages under /tournaments, from the files' ids and series, read here in Node as the NCVA files are.
 * tests/tournaments-redirects.test.ts holds the total well under Vercel's 1,024.
 */

import type { NextConfig } from 'next';

import { awardsRedirects } from '../lib/awards';
import { getGames } from '../lib/data';
import { renamedGameRedirects } from '../lib/game-aliases';
import { getJvGameBySlug } from '../lib/jv/jv';
import { renamedJvGameRedirects } from '../lib/jv/jv-aliases';
import { formerSlugRedirects } from '../lib/ncva/club-season';
import { ncvaEvents } from '../lib/ncva/ncva';
import { readPastEditionKeys } from '../lib/past-results/past-results';
import { getClub } from '../lib/players/clubs';
import { IS_FIELD_HOCKEY } from '../lib/sports/current';
import { renamedTeamRedirects } from '../lib/team-aliases';
import { getTeamBySlug } from '../lib/teams';
import { tournamentRedirects } from '../lib/tournaments/redirects';
import { tournamentClubRenames } from '../lib/tournaments/tournaments';

const redirects: Awaited<ReturnType<NonNullable<NextConfig['redirects']>>> = [
  ...renamedGameRedirects(getGames()),
  ...renamedTeamRedirects((slug) => getTeamBySlug(slug) !== undefined),
  ...renamedJvGameRedirects((slug) => getJvGameBySlug(slug) !== undefined),
  ...awardsRedirects(),
  ...formerSlugRedirects(ncvaEvents(), (slug) => getClub(slug) !== undefined),
  ...tournamentRedirects(IS_FIELD_HOCKEY, tournamentClubRenames(), IS_FIELD_HOCKEY ? readPastEditionKeys(process.cwd()) : []),
];
process.stdout.write(JSON.stringify(redirects));
