/**
 * Following club teams (DESIGN §41.8; docs/MULTI-SPORT.md, "A team's slug does not change during a season: follow lists
 * store it"): the storage key, the `<html>` stamp, the pre-paint script and the pure list rules, in an import-free leaf.
 * The pattern is the festival's (src/site/features/tournaments/event/event-follow-script.ts, DESIGN §35.7), with a list of its own: another
 * key, another attribute, so a club team and a festival team never mark each other, and no festival module is touched
 * (a build that has no club season ships none of this).
 *
 * The key lives HERE and not in the client hook for the reason src/site/prefs/pinned-team-script.ts gives: a server
 * module that imports a constant from a `'use client'` module gets a client reference, and interpolating that into a
 * script string once shipped an error message as a storage key.
 *
 * What is stored. `scvalfh.clubTeams`: the followed teams, space-separated, in this browser only, each as an ENTRY:
 * `<season>/<slug>` ('2025-26/g16aaa1nc'). A follow is of one team in one season. A team's slug is its USAV code in
 * lower case, or `<event key>-<row id>` for a team with no code; it does not change during a season
 * (src/domain/club-season/ncva-event-schema.ts), and a team given a code mid-season keeps its earlier slugs as `formerSlugs`, so a list that holds
 * one still finds the team (`aliasesOf`, `isFollowing`). A club gives its code to another group of players the next
 * season, so the slug alone would name two teams: the season in the entry keeps last season's follow on last season's
 * team (the second review of item 5b; the first version stored the bare slug). An entry of any other form (a bare slug
 * included) is dropped where it is read, and the next write leaves it out.
 *
 * The head script copies the list onto `<html data-club-follow="2025-26/slug …">` synchronously, before first paint,
 * and the pages' generated stylesheet (follow-css.ts) keys every mark off that one attribute: an entry has no space and
 * no quote, so it is one `~=` word and fits a quoted attribute selector. `<html>` survives client-side navigations. The
 * script is ES5 inside a try/catch, like the theme stamp: with storage blocked the page is unmarked.
 *
 * A value is checked where it is read: each entry against the pattern, duplicates dropped, at most CLUB_FOLLOW_MAX kept.
 * The head script carries no team data (it runs on every page of the build).
 */

/** The storage key. Not versioned, like the site's other keys (src/site/prefs/local-store.ts). */
export const CLUB_FOLLOW_KEY = 'scvalfh.clubTeams';

/** The `<html>` attribute the script and the hook stamp, and the stylesheet keys off. */
export const CLUB_FOLLOW_ATTR = 'data-club-follow';

/** How many teams one browser follows at most: a family's teams and their friends', with room to spare. */
export const CLUB_FOLLOW_MAX = 40;

/** The global the script leaves behind, so a same-tab write can restamp `<html>` with the script's own code. */
export const CLUB_FOLLOW_RESTAMP = '__sxClub';

/** The "Your teams" page: every followed team's card, and the one page that prunes the list (PruneFollows). */
export const CLUB_YOUR_TEAMS_PATH = '/club-season/your-teams';
/** The team finder on that page (DESIGN §46.1): where "Find a club team" leads from the hub, /teams and /clubs. */
export const CLUB_FIND_TEAM_PATH = `${CLUB_YOUR_TEAMS_PATH}#find`;

/**
 * A follow entry: a season (src/domain/club-season/ncva-event-schema.ts, 'YYYY-YY'), a slash, a team slug (src/core/schema-primitives.ts slugId). The
 * head script holds the same pattern as a literal.
 */
export const CLUB_FOLLOW_ENTRY = /^\d{4}-\d{2}\/[a-z0-9-]+$/;

/** The entry for a team slug in a season; throws for anything that would not be one (a build-time error, never a page's). */
export function followEntry(season: string, slug: string): string {
  const entry = `${season}/${slug}`;
  if (!CLUB_FOLLOW_ENTRY.test(entry)) throw new Error(`club follow: "${entry}" is not a season and a team slug`);
  return entry;
}

/**
 * A stored value → the followed entries, in stored order: well-formed, unique, at most CLUB_FOLLOW_MAX. The head script is
 * the same rule in ES5; tests/site/features/club-season/club-follow.test.ts runs both on the same inputs.
 */
export function parseClubFollows(value: string | null | undefined): string[] {
  const out: string[] = [];
  if (!value) return out;
  for (const entry of value.split(' ')) {
    if (out.length >= CLUB_FOLLOW_MAX) break;
    if (CLUB_FOLLOW_ENTRY.test(entry) && !out.includes(entry)) out.push(entry);
  }
  return out;
}

/**
 * Every entry a team of a season is followed by: its current slug's first, then those of the slugs it had earlier in
 * that season. Never another season's.
 */
export function aliasesOf(season: string, team: { slug: string; formerSlugs?: readonly string[] }): string[] {
  return [team.slug, ...(team.formerSlugs ?? [])].map((slug) => followEntry(season, slug));
}

/** Whether a followed list holds the team under any of its entries. */
export function isFollowing(follows: readonly string[], aliases: readonly string[]): boolean {
  return aliases.some((a) => follows.includes(a));
}

/**
 * The list after following or unfollowing a team (`aliases`: its entries, the current one first), or null when following
 * would pass CLUB_FOLLOW_MAX. Following drops every older entry of the team and keeps the current one (a list that held a
 * former slug's entry is rewritten to the team's current entry, in the same place); unfollowing drops all of them. Other
 * teams' entries, the same slug's in another season included, are never touched.
 */
export function withFollow(current: readonly string[], aliases: readonly string[], on: boolean): string[] | null {
  if (!on) return current.filter((s) => !aliases.includes(s));
  const at = current.findIndex((s) => aliases.includes(s));
  const rest = current.filter((s) => !aliases.includes(s));
  const next = at === -1 ? [...rest, aliases[0]] : [...rest.slice(0, at), aliases[0], ...rest.slice(at)];
  return next.length > CLUB_FOLLOW_MAX ? null : next;
}

/**
 * The list a page that holds every team's card (the "Your teams" page) leaves behind: an entry that is a card's entry is
 * kept; one of a slug the team had earlier in that season is rewritten to its current entry (in place; the team once,
 * however many of its entries were stored); any other entry names no team and season of this build and is dropped. Every
 * entry carries its season, so a former slug is matched in its own season only. null when nothing changes, and when
 * `cards` is empty (a page with no card says nothing about what a team is, so it never empties the list).
 */
export function pruneFollows(
  current: readonly string[],
  cards: readonly { entry: string; former: readonly string[] }[],
): string[] | null {
  if (cards.length === 0) return null;
  const target = new Map<string, string>();
  for (const c of cards) target.set(c.entry, c.entry);
  for (const c of cards) for (const f of c.former) if (!target.has(f)) target.set(f, c.entry);
  const next: string[] = [];
  for (const s of current) {
    const entry = target.get(s);
    if (entry !== undefined && !next.includes(entry)) next.push(entry);
  }
  return next.length === current.length && next.every((s, i) => s === current[i]) ? null : next;
}

/**
 * The head script (src/site/shell/RootShell.tsx, after the festival's, in the build that has the club league): stamps the followed
 * entries on load, leaves `window.__sxClub` for the hook's same-tab writes and restamps on another tab's `storage` event.
 * Every value is a constant of this module; comparisons are written `>` so nothing in it can ever read as a closing tag.
 */
export function clubFollowHeadScript(): string {
  return (
    `(function(){var d=document.documentElement,K='${CLUB_FOLLOW_KEY}',A='${CLUB_FOLLOW_ATTR}';` +
    `function s(){try{var v=localStorage.getItem(K),a=v?v.split(' '):[],o=[];` +
    `for(var i=0;a.length>i&&${CLUB_FOLLOW_MAX}>o.length;i++)if(/^\\d{4}-\\d{2}\\/[a-z0-9-]+$/.test(a[i])&&o.indexOf(a[i])==-1)o.push(a[i]);` +
    `if(o.length)d.setAttribute(A,o.join(' '));else d.removeAttribute(A)}catch(e){}}` +
    `s();try{window.${CLUB_FOLLOW_RESTAMP}=s}catch(e){}` +
    `try{window.addEventListener('storage',function(e){if(e.key===null||e.key===K)s()})}catch(e){}})();`
  );
}
