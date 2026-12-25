/**
 * Names the data prints verbatim that hold a word the copy rules ban: a tournament, a club, a venue, a team. They are
 * the source's, not this site's copy, so check-every-page.ts takes them out of a page before it reads it for that word.
 */
import path from 'node:path';

import { SPORT } from '../../../../src/catalog/sports/current';
import { HAS_CLUB_RESULTS, HAS_NATIONAL_CLUBS } from '../../../../src/catalog/sports/features';
import { type FestivalKey } from '../../../../src/domain/tournaments/event-keys';
import { SPORT_WORDS } from '../../../../src/site/shared/players/commit-line';
import { profileLabel } from '../../../../src/site/shared/players/profile-links';
import { ncvaEvents } from '../../../../src/store/club-season/ncva';
import { getClubsFile } from '../../../../src/store/clubs/clubs';
import { getInstagramFile } from '../../../../src/store/links/instagram';
import { getCommitsFile } from '../../../../src/store/players/commits';
import { everyAccount } from '../../../../src/store/players/player-index';
import { getSnapshot } from '../../../../src/store/season/snapshot';
import { festivalClubs, getFestival, nitqSites } from '../../../../src/store/tournaments/live-event-files';
import { getNationalClubs } from '../../../../src/store/tournaments/national-clubs';
import { readPastEditions } from '../../../../src/store/tournaments/past-results';
import { readRankingEditions } from '../../../../src/store/tournaments/ranking-results';
import { noTiesSportClaims } from './other-sport-words';

const isName = (s: string | null | undefined): s is string => typeof s === 'string' && s.length > 0;

/**
 * Every name an NCVA event file prints (DESIGN §41; no file outside the volleyball build) that the other-sport rule
 * would read as copy. Only those are cut, so the thousands that hold no such word cost the check nothing.
 */
function ncvaNames(): string[] {
  const names = ncvaEvents().flatMap(({ file }) => [
    file.event.name,
    ...file.teams.flatMap((t) => [t.name, t.club, ...t.rows.flatMap((r) => [r.name, r.club])]),
    ...[file.sites, file.courts, file.ageGroups, file.rounds, file.groups, file.pools].flatMap((list) => list.map((x) => x.name)),
  ]);
  return [...new Set(names)].filter((n): n is string => isName(n) && noTiesSportClaims(n).length > 0);
}

/**
 * For the other-sport words (other-sport-words.ts): what may say "girls", "soccer" or "tie" and is not this site's
 * copy.
 */
export function printedNames(): string[] {
  const { clubs } = getClubsFile();
  return [
    ...getSnapshot().games.flatMap((g) => [g.venue.text, g.bracket?.tournament, g.home.name, g.away.name].filter(isName)),
    // What a club's own site says of itself: a club that also runs a boys' program is a fact about the club.
    ...clubs.flatMap((c) => [c.description, ...c.programs.flatMap((p) => [p.name, p.detail]), ...c.sources.map((s) => s.what)]).filter(isName),
    // A player's own profile in another sport ("NCSA basketball profile"), and a commitment in one: facts about the
    // player.
    ...everyAccount().filter((x) => x.sport !== undefined).map((x) => profileLabel(x)),
    ...new Set(getCommitsFile().commitments.filter((c) => c.sport !== SPORT.id).map((c) => SPORT_WORDS[c.sport])),
    ...ncvaNames(),
  ];
}

/** Every name of the tournaments, their archive, the national clubs and the NCVA league, with the forms pages carry. */
function eventNames(): string[] {
  const root = path.resolve(import.meta.dirname, '..', '..', '..', '..');
  const events = ['festival', 'shootingstar', ...nitqSites().map((s) => s.key)] as FestivalKey[];
  const club = (c: { name: string; slug: string; website?: string | null }) => [c.name, c.slug, ...(c.website ? [c.website.replace(/^https:\/\//, '')] : [])];
  return [
    ...events.flatMap((event) => [...getFestival(event).teams.flatMap((t) => [t.name, t.slug]), ...festivalClubs(event).flatMap(club)]),
    ...ncvaEvents().flatMap(({ file }) => file.teams.flatMap((t) => [t.slug, t.name, t.club ?? '', ...t.rows.flatMap((r) => [r.name, r.club ?? ''])])),
    // A team's name, its label on a game and its key (an anchor's and a row's).
    ...(HAS_CLUB_RESULTS ? [...readPastEditions(root), ...readRankingEditions(root)] : []).flatMap((e) =>
      e.divisions.flatMap((d) => [...d.teams.flatMap((t) => [t.name, t.key]), ...d.games.flatMap((g) => g.sides.map((x) => x.label))]),
    ),
    ...(HAS_NATIONAL_CLUBS ? getNationalClubs().clubs : []).flatMap(club),
    ...getInstagramFile().national.map((a) => a.handle),
  ];
}

/**
 * Those that hold "eliminat" ("SOMD Eliminators"), longest first, so a team's name goes before its club's shorter one.
 */
const ELIMINATORS = eventNames()
  .filter((n) => /eliminat/i.test(n))
  .sort((a, b) => b.length - a.length);

/**
 * Next streams a page's RSC payload as one string cut into `self.__next_f.push` chunks wherever its buffer fills, so a
 * name can straddle two of them ("U19 SOMD Eliminat" | "ors Blue"). vinext does the same with a script of its own
 * ("Southern Mar" | "yland Eliminators"). The seams are joined before the names are cut.
 */
const FLIGHT_SEAM =
  /"\]\)<\/script><script>self\.__next_f\.push\(\[1,"|"\)<\/script><script>\(\(self\[Symbol\.for\("vinext\.navigationRuntime"\)\][^<]*?\.rsc\.push\("/g;

export const withoutEventNames = (html: string): string => ELIMINATORS.reduce((h, n) => h.split(n).join(''), html.replace(FLIGHT_SEAM, ''));
