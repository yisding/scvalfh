/**
 * The address of a club's one page (DESIGN §75.1), read back: '/national-clubs/wc-eagles' is the registry's wc-eagles, and
 * '/clubs/htc' its htc-ca. Every test of a page that names clubs reads its links with these, whichever address each has.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { ClubPage } from '../../src/site/features/clubs/pages/ClubPage';
import { NationalClubPage } from '../../src/site/features/tournaments/clubs/NationalClubPage';
import { getNationalClubPage, siteClubsOfNational } from '../../src/store/tournaments/national-club-directory';

/** An address under either list, with its slug and its anchor ('' without one). */
const ADDRESS = /^\/(national-clubs|clubs)\/([a-z0-9-]+)(#.*)?$/;

export const isClubPath = (href: string): boolean => ADDRESS.test(href);

/** The registry club whose page an address is; null for no page, or for a /clubs one with no tournament on it. */
export function clubOfPath(href: string): string | null {
  const [, list, slug] = ADDRESS.exec(href) ?? [];
  if (list === undefined || slug === undefined) return null;
  const own = [...siteClubsOfNational()].find(([, site]) => site === slug)?.[0];
  const club = list === 'clubs' ? own : siteClubsOfNational().has(slug) ? undefined : slug;
  return club !== undefined && getNationalClubPage(club) ? club : null;
}

/** Every link to a club in some markup, in order: the registry club it leads to, or null for a dead one, and the anchor. */
export function clubLinks(html: string): Array<{ club: string | null; anchor: string }> {
  return [...html.matchAll(/ href="([^"]*)"/g)].flatMap((m) => (isClubPath(m[1]!) ? [{ club: clubOfPath(m[1]!), anchor: ADDRESS.exec(m[1]!)![3] ?? '' }] : []));
}

/** A registry club's page, at whichever address it has. */
export function renderClubPage(club: string): string {
  const site = siteClubsOfNational().get(club);
  return renderToStaticMarkup(site === undefined ? createElement(NationalClubPage, { slug: club }) : createElement(ClubPage, { slug: site }));
}
