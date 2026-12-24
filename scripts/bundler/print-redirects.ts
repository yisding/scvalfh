/**
 * Prints every address the site redirects, as JSON, in the order the rules are tried. next.config.ts `redirects()` runs
 * it in a process of its own, so that the data the list is made from is gone once it is printed. The build's sport is
 * SCVAL_SPORT, as everywhere.
 *
 * The list is worked out from the same files the pages read, so a data commit's deploy brings the new ones. In order:
 *  - a game whose slug changed, being moved or having a side renamed: each alias (src/domain/games/game-urls.ts) is a
 *    308 to its page, as is its OG image. The older `/game/<id>` addresses are more than the 1,024 redirects a config
 *    may carry on Vercel, so proxy.ts answers those;
 *  - a team, and a JV or freshman game, whose slug changed (listed by hand, or worked out for a game given another
 *    host and for a second copy that is not listed: a level's file keeps no slug history);
 *  - field hockey: the awards draft's address, a 307 to the published post;
 *  - volleyball: a club team whose slug changed during an NCVA league (`formerSlugs`, DESIGN §41);
 *  - field hockey: the tournaments' short addresses, a 307 to the current edition, and their old ones, a 308 (DESIGN
 *    §57.3, §58.5); a club's page at one event, one of this site's clubs' at /national-clubs and an archived edition's only
 *    division, a 308 (§74.1, §74.2, §75.1).
 * tests/domain/tournaments/tournaments-redirects.test.ts holds the total under Vercel's limit, and
 * scripts/checks/smoke-server.sh checks both kinds of game address on all three servers.
 */

import type { NextConfig } from 'next';

import { IS_FIELD_HOCKEY } from '../../src/catalog/sports/current';
import { getTeamBySlug } from '../../src/catalog/teams/teams';
import { formerSlugRedirects } from '../../src/domain/club-season/addresses';
import { RANKING_RESULTS_DIR } from '../../src/domain/tournaments/past-results-schema';
import { tournamentRedirects } from '../../src/domain/tournaments/redirects';
import { ncvaEvents } from '../../src/store/club-season/ncva';
import { getClub } from '../../src/store/clubs/clubs';
import { getFreshmanGameBySlug, getFreshmanRehostedSlugs } from '../../src/store/levels/freshman';
import { getJvCopySlugs, getJvGameBySlug, getJvRehostedSlugs } from '../../src/store/levels/jv';
import { awardsRedirects } from '../../src/store/redirects/awards';
import { renamedGameRedirects } from '../../src/store/redirects/games';
import { renamedFreshmanGameRedirects, renamedJvGameRedirects } from '../../src/store/redirects/jv-games';
import { renamedTeamRedirects } from '../../src/store/redirects/teams';
import { getGames } from '../../src/store/season/games';
import { clubPageMoves, siteClubPageMoves } from '../../src/store/tournaments/club-page-moves';
import { PAST_RESULTS_DIR, readArchiveEditionKeys } from '../../src/store/tournaments/past-results';

const redirects: Awaited<ReturnType<NonNullable<NextConfig['redirects']>>> = [
  ...renamedGameRedirects(getGames()),
  ...renamedTeamRedirects((slug) => getTeamBySlug(slug) !== undefined),
  ...renamedJvGameRedirects((slug) => getJvGameBySlug(slug) !== undefined, getJvRehostedSlugs(), getJvCopySlugs()),
  ...renamedFreshmanGameRedirects((slug) => getFreshmanGameBySlug(slug) !== undefined, getFreshmanRehostedSlugs()),
  ...awardsRedirects(),
  ...formerSlugRedirects(ncvaEvents(), (slug) => getClub(slug) !== undefined),
  ...(IS_FIELD_HOCKEY
    ? tournamentRedirects(true, {
        clubMoves: clubPageMoves(),
        siteClubs: siteClubPageMoves(),
        past: readArchiveEditionKeys(process.cwd(), PAST_RESULTS_DIR),
        ranking: readArchiveEditionKeys(process.cwd(), RANKING_RESULTS_DIR),
      })
    : []),
];
process.stdout.write(JSON.stringify(redirects));
