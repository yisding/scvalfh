/**
 * JV and freshman game addresses that changed, by the slug a game had and the one it has now. A JV game's page is
 * `/jv/game/<slug>` and its OG image; the slug is the one a varsity game of the same facts would have (src/store/levels/jv.ts), and
 * the JV file keeps no slug history, so a JV game whose side was renamed has a new address and nothing carries the
 * old one. Where that happened to published pages, the old address is kept here and its URLs are 308s to the new ones
 * (next.config.ts `redirects()`, beside the renamed games' and teams'), so a link shared before the rename still
 * lands. A varsity game needs none of this: its old slug is one of its `aliases` (src/domain/games/game-urls.ts).
 *
 * A game listed at the wrong school has its two sides the other way round in its old address. Those are not written
 * here: they are worked out from the entries that give the games their host (src/domain/levels/level-hosts.ts
 * `rehostedSlugs`). Nor are those of the rows against "Non JV Opponent" that repeat a named game
 * (src/domain/levels/level-rows.ts `copySlugs`).
 *
 * Volleyball, 2026-12-13: the PAL, the SCCAL, the PCAL, the PSAL, the AAA and the CCS independents joined the
 * registry, so a side that was an outside school (MaxPreps' "KIPP San Jose Collegiate", "Washington" of San Francisco,
 * "The Kehillah School") is now a registry team named as the registry names it ("KIPP San Jose", "Washington (San
 * Francisco)", "Kehillah"). These are the 45 JV pages of the volleyball sitemap of 2026-12-06
 * (tests/fixtures/volleyball/sitemap-before-club-home.json) that moved, each to the page of the same contest now.
 *
 * Soccer, 2026-12-13: York plays Santa Catalina's PCAL JV games in field hockey only (src/domain/levels/jv-teams.ts
 * JV_OUTSIDE_TEAMS). Soccer had filed Santa Catalina's eight JV games as York's; they are Santa Catalina's again, at
 * the addresses that name it.
 *
 * Field hockey and soccer, 2026-12-24: a game MaxPreps files as a school's JV's that its freshman team played names that
 * side "Non-JV team" (src/domain/levels/jv-corrections.ts), and Fremont at Andrew Hill is the pair's only JV game of its
 * day, its second copy left out.
 *
 * Field hockey, soccer and basketball, 2026-12-24: a row that is another's second copy, or was left over when a game
 * moved, is not listed (jv-corrections.ts), and its address leads to the game. Christopher at Pioneer of Feb 5 is neither
 * and leads to the pair's game at Pioneer.
 *
 * Basketball, 2026-12-31: St. Francis and Monte Vista Christian meet on the PCAL's days again, and MaxPreps' row of Los
 * Altos at Cupertino, at a neutral site by its own word, took the place of the one from the SCVAL's schedule.
 *
 * Volleyball, 2026-12-24: four addresses of rows that are no longer listed, on that sitemap too. Lynbrook at Saratoga of
 * Sep 23 is the match the two played on Aug 31. The other three are left over from a schedule since redrawn
 * (jv-corrections.ts): each leads to the pair's JV match at the same school, or, for The King's Academy and Notre Dame
 * Belmont, to the one JV match the pair has listed.
 */

import type { GameRedirect } from './games';
import { bySport } from '../../catalog/sports/current';

export const RENAMED_JV_GAMES: Readonly<Record<string, string>> = bySport<Readonly<Record<string, string>>>({
  'field-hockey': {
    '2026-08-31-saint-francis-at-homestead': '2026-08-31-non-jv-team-at-homestead',
    '2026-09-17-saint-francis-at-lynbrook': '2026-09-17-non-jv-team-at-lynbrook',
    '2026-09-29-saint-francis-at-monta-vista': '2026-09-29-non-jv-team-at-monta-vista',
    '2026-10-07-lynbrook-at-saint-francis': '2026-10-07-lynbrook-at-non-jv-team',
    '2026-10-13-saint-francis-at-palo-alto': '2026-10-13-non-jv-team-at-palo-alto',
    '2026-09-25-great-oak-at-edison': '2026-09-24-edison-at-great-oak',
    '2026-10-09-stevenson-at-hollister': '2026-10-07-stevenson-at-hollister',
  },
  soccer: {
    '2026-11-30-woodside-at-aragon': '2026-11-30-non-jv-team-at-aragon',
    '2026-12-01-fremont-at-andrew-hill-2': '2026-12-01-fremont-at-andrew-hill',
    '2026-12-12-aragon-at-woodside': '2026-12-12-aragon-at-non-jv-team',
    '2026-12-08-mitty-at-non-jv-team': '2026-12-08-mitty-at-saint-francis',
    '2026-12-12-sacred-heart-prep-at-aptos': '2026-12-12-sacred-heart-cathedral-at-aptos',
    '2026-12-19-fremont-at-harbor-2': '2026-12-19-fremont-at-harbor',
    '2027-01-30-evergreen-valley-at-live-oak': '2027-02-01-evergreen-valley-at-live-oak',
    '2027-02-11-alisal-at-soledad': '2027-02-10-alisal-at-soledad',
    '2026-12-01-york-at-gonzales': '2026-12-01-santa-catalina-at-gonzales',
    '2026-12-04-seaside-at-york': '2026-12-04-seaside-at-santa-catalina',
    '2026-12-07-york-at-greenfield': '2026-12-07-santa-catalina-at-greenfield',
    '2027-01-08-york-at-stevenson': '2027-01-08-santa-catalina-at-stevenson',
    '2027-01-21-york-at-soledad': '2027-01-21-santa-catalina-at-soledad',
    '2027-01-29-stevenson-at-york': '2027-01-29-stevenson-at-santa-catalina',
    '2027-02-06-king-city-at-york': '2027-02-06-king-city-at-santa-catalina',
    '2027-02-12-soledad-at-york': '2027-02-12-soledad-at-santa-catalina',
  },
  basketball: {
    '2027-02-03-north-salinas-at-soledad': '2027-02-02-north-salinas-at-soledad',
    '2026-12-10-live-oak-at-westmont': '2026-12-10-westmont-vs-live-oak',
    '2026-12-17-gonzales-at-soledad': '2026-12-18-soledad-at-gonzales',
    '2027-01-02-los-altos-at-cupertino': '2027-01-02-los-altos-vs-cupertino',
    '2027-01-12-st-francis-watsonville-at-monte-vista-christian': '2027-01-13-st-francis-watsonville-at-monte-vista-christian',
    '2027-02-03-monte-vista-christian-at-st-francis-watsonville': '2027-02-04-monte-vista-christian-at-st-francis-watsonville',
    '2027-02-05-christopher-at-pioneer': '2027-01-13-christopher-at-pioneer',
    '2027-02-05-saint-francis-at-mitty': '2027-02-02-saint-francis-at-mitty',
    '2027-02-05-serra-at-bellarmine-2': '2027-02-05-serra-at-bellarmine',
    '2027-02-10-north-salinas-at-monta-vista': '2027-02-10-north-salinas-at-monte-vista-christian',
    '2027-02-11-st-francis-watsonville-at-alisal': '2027-02-10-st-francis-watsonville-at-alisal',
    '2027-02-16-sacred-heart-prep-at-menlo': '2027-02-12-sacred-heart-prep-at-menlo',
  },
  volleyball: {
    '2026-08-27-basis-independent-silicon-valley-at-notre-dame-san-jose': '2026-08-27-basis-silicon-valley-at-notre-dame-san-jose',
    '2026-08-27-mt-pleasant-at-kipp-san-jose-collegiate': '2026-08-27-mt-pleasant-at-kipp-san-jose',
    '2026-08-27-sacred-heart-cathedral-at-lincoln': '2026-08-27-sacred-heart-cathedral-at-lincoln-sf',
    '2026-08-28-kings-academy-at-basis-independent-silicon-valley': '2026-08-28-kings-academy-at-basis-silicon-valley',
    '2026-08-28-university-prep-academy-at-james-lick': '2026-08-28-university-prep-at-james-lick',
    '2026-09-01-basis-independent-silicon-valley-at-piedmont-hills': '2026-09-01-basis-silicon-valley-at-piedmont-hills',
    '2026-09-01-university-prep-academy-at-pinewood': '2026-09-01-university-prep-at-pinewood',
    '2026-09-02-the-kehillah-school-at-eastside': '2026-09-02-kehillah-at-eastside',
    '2026-09-03-pinewood-at-basis-independent-silicon-valley': '2026-09-03-pinewood-at-basis-silicon-valley',
    '2026-09-05-branham-vs-washington': '2026-09-05-branham-vs-washington-sf',
    '2026-09-05-el-camino-vs-branham': '2026-09-05-el-camino-ssf-vs-branham',
    '2026-09-05-independence-vs-washington': '2026-09-05-independence-vs-washington-sf',
    '2026-09-08-pinewood-at-the-kehillah-school': '2026-09-08-kehillah-at-pinewood',
    '2026-09-08-the-nueva-school-at-eastside': '2026-09-08-nueva-at-eastside',
    '2026-09-09-st-ignatius-at-lincoln': '2026-09-09-st-ignatius-at-lincoln-sf',
    '2026-09-10-basis-independent-silicon-valley-at-castilleja': '2026-09-10-basis-silicon-valley-at-castilleja',
    '2026-09-10-crystal-springs-at-the-nueva-school': '2026-09-10-crystal-springs-at-nueva',
    '2026-09-12-university-prep-academy-vs-palo-alto': '2026-09-12-university-prep-vs-palo-alto',
    '2026-09-14-latino-college-preparatory-academy-at-oak-grove': '2026-09-14-latino-college-prep-at-oak-grove',
    '2026-09-14-university-prep-academy-at-silver-creek': '2026-09-14-university-prep-at-silver-creek',
    '2026-09-15-basis-independent-silicon-valley-at-crystal-springs': '2026-09-15-basis-silicon-valley-at-crystal-springs',
    '2026-09-15-more-at-pinewood': '2026-09-15-thomas-more-at-pinewood',
    '2026-09-15-mountain-view-at-university-prep-academy': '2026-09-15-mountain-view-at-university-prep',
    '2026-09-16-cristo-rey-san-jose-jesuit-at-eastside': '2026-09-16-cristo-rey-san-jose-at-eastside',
    '2026-09-16-more-at-priory': '2026-09-16-thomas-more-at-priory',
    '2026-09-17-basis-independent-silicon-valley-at-sobrato': '2026-09-17-basis-silicon-valley-at-sobrato',
    '2026-09-17-castilleja-at-the-nueva-school': '2026-09-17-castilleja-at-nueva',
    '2026-09-17-university-prep-academy-at-valley-christian': '2026-09-17-university-prep-at-valley-christian',
    '2026-09-18-eastside-at-basis-independent-silicon-valley': '2026-09-18-eastside-at-basis-silicon-valley',
    '2026-09-23-sobrato-at-more': '2026-09-23-sobrato-at-thomas-more',
    '2026-09-25-gunn-at-basis-independent-silicon-valley': '2026-09-25-gunn-at-basis-silicon-valley',
    '2026-09-25-kipp-san-jose-collegiate-at-san-jose': '2026-09-25-kipp-san-jose-at-san-jose',
    '2026-09-28-evergreen-valley-at-university-prep-academy': '2026-09-28-evergreen-valley-at-university-prep',
    '2026-10-03-kipp-san-jose-collegiate-vs-macdonald': '2026-10-03-kipp-san-jose-vs-macdonald',
    '2026-10-03-lincoln-vs-kipp-san-jose-collegiate': '2026-10-03-lincoln-vs-kipp-san-jose',
    '2026-10-03-san-jose-vs-kipp-san-jose-collegiate': '2026-10-03-san-jose-vs-kipp-san-jose',
    '2026-10-06-latino-college-preparatory-academy-at-priory': '2026-10-06-latino-college-prep-at-priory',
    '2026-10-09-kipp-san-jose-collegiate-at-mt-pleasant': '2026-10-09-kipp-san-jose-at-mt-pleasant',
    '2026-10-10-riordan-vs-washington': '2026-10-10-riordan-vs-washington-sf',
    '2026-10-10-sacred-heart-cathedral-vs-washington': '2026-10-10-sacred-heart-cathedral-vs-washington-sf',
    '2026-10-10-st-ignatius-vs-washington': '2026-10-10-st-ignatius-vs-washington-sf',
    '2026-10-16-basis-independent-silicon-valley-at-presentation': '2026-10-16-basis-silicon-valley-at-presentation',
    '2026-10-16-kipp-san-jose-collegiate-at-andrew-hill': '2026-10-16-kipp-san-jose-at-andrew-hill',
    '2026-10-16-lincoln-at-riordan': '2026-10-16-lincoln-sf-at-riordan',
    '2026-10-23-washington-at-los-altos': '2026-10-23-washington-sf-at-los-altos',
    '2026-09-15-gunderson-at-live-oak': '2026-10-26-gunderson-at-live-oak',
    '2026-09-23-lynbrook-at-saratoga': '2026-08-31-lynbrook-at-saratoga',
    '2026-10-22-kings-academy-at-notre-dame-belmont': '2026-09-24-notre-dame-belmont-at-kings-academy',
    '2026-10-22-willow-glen-at-live-oak': '2026-10-08-willow-glen-at-live-oak',
  },
  'val-soccer': {},
});

/** The freshman games' addresses: the second copy of a game leads to the game (src/domain/levels/jv-corrections.ts). */
export const RENAMED_FRESHMAN_GAMES: Readonly<Record<string, string>> = bySport<Readonly<Record<string, string>>>({
  'field-hockey': {},
  soccer: {},
  basketball: {
    '2027-01-22-burlingame-at-san-mateo': '2027-01-23-san-mateo-vs-burlingame',
  },
  volleyball: {},
  'val-soccer': {},
});

/** A slug → slug table of a level's games (its renames, or its rehosted games), old to new. */
type Moves = Readonly<Record<string, string>>;

/**
 * The redirects of one level: every move whose new slug is a game of this build (`isGame`) and whose old one is not. A
 * page at a slug always beats a redirect from it.
 */
function levelRedirects(gamePath: string, moves: readonly Moves[], isGame: (slug: string) => boolean): GameRedirect[] {
  return moves
    .flatMap((m) => Object.entries(m))
    .filter(([old, slug]) => isGame(slug) && !isGame(old))
    .flatMap(([old, slug]) => [
      { source: `${gamePath}/${old}`, destination: `${gamePath}/${slug}`, permanent: true as const },
      { source: `${gamePath}/${old}/opengraph-image`, destination: `${gamePath}/${slug}/opengraph-image`, permanent: true as const },
    ]);
}

/** The JV's redirects; `rehosted` and `copies` are src/store/levels/jv.ts `getJvRehostedSlugs` and `getJvCopySlugs`. */
export function renamedJvGameRedirects(isJvGame: (slug: string) => boolean, rehosted: Moves = {}, copies: Moves = {}): GameRedirect[] {
  return levelRedirects('/jv/game', [RENAMED_JV_GAMES, rehosted, copies], isJvGame);
}

/** The freshman level's redirects; `rehosted` is src/store/levels/freshman.ts `getFreshmanRehostedSlugs`. */
export function renamedFreshmanGameRedirects(isFreshmanGame: (slug: string) => boolean, rehosted: Moves = {}): GameRedirect[] {
  return levelRedirects('/freshman/game', [RENAMED_FRESHMAN_GAMES, rehosted], isFreshmanGame);
}
