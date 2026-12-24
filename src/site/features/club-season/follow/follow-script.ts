import { FOLLOW_MAX, type FollowList } from '../../../prefs/follow-list';

/**
 * Following club teams (DESIGN §41.8): the list (src/site/prefs/follow-list.ts), the pre-paint script and the pure list
 * rules. No 'use client' module is imported here, so the root layout and the views can read the constants. Volleyball's
 * alone: a build with no club season ships none of it.
 *
 * What is stored: each followed team as an ENTRY, `<season>/<slug>` ('2025-26/g16aaa1nc'), one team in one season. A
 * team's slug is its USAV code in lower case, or `<event key>-<row id>` for a team with no code. It does not change
 * during a season (src/domain/club-season/ncva-event-schema.ts); a team given a code mid-season keeps its earlier slugs as
 * `formerSlugs`, so a list that holds one still finds the team (`aliasesOf`, `isFollowing`). A club gives its code to
 * another group of players the next season, so the slug alone would name two teams. An entry of any other form (a bare
 * slug included) is dropped where it is read, and the next write leaves it out.
 *
 * The head script copies the list onto `<html data-club-follow="2025-26/slug …">` before first paint, and the pages'
 * generated stylesheet (follow-css.ts) keys every mark off that one attribute: an entry has no space and no quote, so it
 * is one `~=` word and fits a quoted attribute selector. It is ES5 inside a try/catch and carries no team data.
 */

/** The "Your teams" page: every followed team's card, and the one page that prunes the list (PruneFollows). */
export const CLUB_YOUR_TEAMS_PATH = '/club-season/your-teams';
/** The team finder on that page (DESIGN §46.1): where "Find a club team" leads from the hub, /teams and /clubs. */
export const CLUB_FIND_TEAM_PATH = `${CLUB_YOUR_TEAMS_PATH}#find`;

/**
 * A follow entry: a season (src/domain/club-season/ncva-event-schema.ts, 'YYYY-YY'), a slash, a team slug (src/core/schema-primitives.ts slugId). The
 * head script holds the same pattern as a literal.
 */
export const CLUB_FOLLOW_ENTRY = /^\d{4}-\d{2}\/[a-z0-9-]+$/;

/** The list's key, `<html>` attribute and restamp global (follow-list.ts). */
export const CLUB_FOLLOWS: FollowList = {
  key: 'scvalfh.clubTeams',
  attr: 'data-club-follow',
  restamp: '__sxClub',
  entry: CLUB_FOLLOW_ENTRY,
};

/** The entry for a team slug in a season; throws for anything that would not be one (a build-time error, never a page's). */
export function followEntry(season: string, slug: string): string {
  const entry = `${season}/${slug}`;
  if (!CLUB_FOLLOW_ENTRY.test(entry)) throw new Error(`club follow: "${entry}" is not a season and a team slug`);
  return entry;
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
 * would pass FOLLOW_MAX. Following drops every older entry of the team and keeps the current one (a list that held a
 * former slug's entry is rewritten to the team's current entry, in the same place); unfollowing drops all of them. Other
 * teams' entries, the same slug's in another season included, are never touched.
 */
export function withFollow(current: readonly string[], aliases: readonly string[], on: boolean): string[] | null {
  if (!on) return current.filter((s) => !aliases.includes(s));
  const at = current.findIndex((s) => aliases.includes(s));
  const rest = current.filter((s) => !aliases.includes(s));
  const next = at === -1 ? [...rest, aliases[0]] : [...rest.slice(0, at), aliases[0], ...rest.slice(at)];
  return next.length > FOLLOW_MAX ? null : next;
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
 * entries on load (parseFollowList's rule in ES5), leaves `window.__sxClub` for the hook's same-tab writes and restamps on another tab's `storage` event.
 * Every value is a constant of this module; comparisons are written `>` so nothing in it can ever read as a closing tag.
 */
export function clubFollowHeadScript(): string {
  const { key, attr, restamp } = CLUB_FOLLOWS;
  return (
    `(function(){var d=document.documentElement,K='${key}',A='${attr}';` +
    `function s(){try{var v=localStorage.getItem(K),a=v?v.split(' '):[],o=[];` +
    `for(var i=0;a.length>i&&${FOLLOW_MAX}>o.length;i++)if(/^\\d{4}-\\d{2}\\/[a-z0-9-]+$/.test(a[i])&&o.indexOf(a[i])==-1)o.push(a[i]);` +
    `if(o.length)d.setAttribute(A,o.join(' '));else d.removeAttribute(A)}catch(e){}}` +
    `s();try{window.${restamp}=s}catch(e){}` +
    `try{window.addEventListener('storage',function(e){if(e.key===null||e.key===K)s()})}catch(e){}})();`
  );
}
