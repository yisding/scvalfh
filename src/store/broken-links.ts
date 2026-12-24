/**
 * data/broken-links.json: the NFHS Network streams and GoFan tickets MaxPreps gives that do not open their game
 * (DATA-SOURCES §1.19). The links are checked by hand; no refresh rewrites the file and no script reads GoFan.
 *
 * One file for every build; this module serves the build's sport. The rule (src/domain/links/broken-links.ts) runs where
 * each level's games are read, so every page, bracket and next-game card takes a game's links after it: varsity in
 * src/store/season/snapshot.ts, the JV in src/store/levels/jv.ts, freshman in src/store/levels/freshman.ts. The stored
 * files keep what MaxPreps said.
 *
 * Checked once at module scope, so a bad file fails at import. An entry no stored game needs is logged by the refresh
 * (scripts/refresh/fetch-data.ts).
 */

import bundled from '../../data/broken-links.json';
import { SPORT_ID } from '../catalog/sports/current';
import { brokenLinksOf, loadBrokenLinks, type SportLinks } from '../domain/links/broken-links';

const LINKS: SportLinks = brokenLinksOf(loadBrokenLinks(bundled), SPORT_ID);

export function getBrokenLinks(): SportLinks {
  return LINKS;
}
