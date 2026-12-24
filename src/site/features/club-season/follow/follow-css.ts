import { CLUB_FOLLOWS, CLUB_FOLLOW_ENTRY } from './follow-script';

/**
 * Followed club teams, the CSS half (DESIGN §41.8; the pattern of
 * src/site/features/tournaments/event/event-follow-css.ts). The head script stamps
 * `<html data-club-follow="2025-26/slug …">` before first paint (follow-script.ts: an entry is a season and a team
 * slug); a page that has followable things renders this sheet, so a followed team is marked in the first paint, after
 * every client-side navigation, and with no React and no hydration: the page's HTML is the same for every reader and
 * the stylesheet does the rest, so nothing moves when the list is read.
 *
 * Markup hooks, all in the `data-club-*` namespace so the site's pinned-team rules (`data-team-slug`) and the
 * festival's (`data-fest-*`) never touch them. Every team hook's value is the team's current entry (`<season>/<slug>`),
 * so a team of one season never marks the team of another season that has its code:
 * - `[data-club-team="<entry>"]` wraps ONE team's name and a hidden star (`.sx-pin-note` carrying the word
 *   "Following"). A followed team's wrapper is bold and its star shows: a star and a bold name, never a fill or a bar
 *   (DESIGN §33, tests/architecture/design-rules.test.ts), and never colour alone (the star's word). Wrappers never
 *   nest.
 * - `[data-club-card="<entry>"]` (`cards: true`: the "Your teams" page's and the day page's "teams you follow" lists)
 *   ships `hidden` and is shown for a followed team.
 * - `[data-club-empty]` (`empty: true`: an empty state) is hidden once anything is followed.
 * - `[data-club-yours]` (`yours: true`: the hub's link to the "Your teams" page, the day page's "Teams you follow")
 *   ships `hidden` and is shown once anything is followed.
 * - `[data-club-stale]` (`stale: true`: the "Your teams" page) ships `hidden`, is shown once anything is followed, and
 *   is hidden again once a followed entry is one of `teams`: the line that says no stored team has a page here, for a
 *   list that holds only entries this build has no card for. Keyed off the stamp alone (one selector per entry, setting
 *   a custom property on `<html>`), not off the cards, so it needs no `:has()`: every entry of `teams` has a card on
 *   the page that asks for it.
 *
 * A team is followed under any of its entries (`aliases`: its current entry first, then those of its `formerSlugs` in
 * the same season), so the rule for a team names each: a list that still holds a slug the team has since left finds it.
 *
 * Inside `@layer base`, not unlayered: Tailwind's preflight hides `[hidden]` with an `!important` in that layer, and an
 * important declaration in a layer beats an unlayered one. In the same layer the more specific selector wins, and of
 * two as specific the later one.
 *
 * Every value is written quoted (an entry begins with a digit, so it is never a CSS identifier); anything that is not
 * an entry (CLUB_FOLLOW_ENTRY: digits, a hyphen, a slash, `[a-z0-9-]`) throws at build time, so a value can never break
 * out of the sheet.
 */
export interface ClubFollowTeam {
  /** The team's current entry: the value of its `data-club-team` and `data-club-card`. */
  entry: string;
  /** Every entry the team is followed by, the current one first. */
  aliases: readonly string[];
}

export interface ClubFollowCssOptions {
  /** The stars and bold names of `[data-club-team]` wrappers (default true). */
  marks?: boolean;
  /** The "teams you follow" cards. */
  cards?: boolean;
  /** Whether the page has an empty state (`[data-club-empty]`), hidden once anything is followed; default false. */
  empty?: boolean;
  /**
   * Whether the page has a `[data-club-yours]` block (ships `hidden`), shown once anything is followed; default false.
   */
  yours?: boolean;
  /**
   * Whether the page has a `[data-club-stale]` line (ships `hidden`), shown while no followed entry is one of `teams`;
   * default false.
   */
  stale?: boolean;
}

const ATTR = CLUB_FOLLOWS.attr;

const value = (v: string): string => {
  if (!CLUB_FOLLOW_ENTRY.test(v)) throw new Error(`club follow css: "${v}" is not a follow entry`);
  return `"${v}"`;
};

export function buildClubFollowCss(teams: readonly ClubFollowTeam[], opts: ClubFollowCssOptions = {}): string {
  const on = (alias: string, hook: string, entry: string) => `[${ATTR}~=${value(alias)}] [${hook}=${value(entry)}]`;
  const selectors = (hook: string) => teams.flatMap((t) => t.aliases.map((a) => on(a, hook, t.entry)));
  const rules: string[] = [];
  if (opts.marks ?? true) {
    rules.push('[data-club-team]{--sx-club-pin:none}', '[data-club-team]>.sx-pin-note[hidden]{display:var(--sx-club-pin)!important}');
    if (teams.length > 0) rules.push(`${selectors('data-club-team').join(',')}{--sx-club-pin:inline-block;font-weight:700}`);
  }
  if (opts.yours) rules.push(`html[${ATTR}] [data-club-yours]{display:block!important}`);
  if (opts.empty) rules.push(`html[${ATTR}] [data-club-empty]{display:none!important}`);
  if (opts.cards && teams.length > 0) rules.push(`${selectors('data-club-card').join(',')}{display:block!important}`);
  if (opts.stale) {
    // `[attr]` and `[attr~=…]` are as specific, so the later rule wins: shown for any list, hidden for one this page
    // knows.
    rules.push(`[${ATTR}]{--sx-club-stale:block}`);
    if (teams.length > 0) rules.push(`${teams.flatMap((t) => t.aliases.map((a) => `[${ATTR}~=${value(a)}]`)).join(',')}{--sx-club-stale:none}`);
    rules.push('[data-club-stale][hidden]{display:var(--sx-club-stale,none)!important}');
  }
  return `@layer base{${rules.join('')}}`;
}
