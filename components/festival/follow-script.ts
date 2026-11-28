/**
 * Following festival teams (/festival, DESIGN §35): the storage key, the `<html>` stamp and the pre-paint
 * script, in an import-free leaf.
 *
 * The key lives HERE and not in the client hook for the reason components/prefs/pinned-team-script.ts gives:
 * a server module that imports a constant from a `'use client'` module gets a client reference, and
 * interpolating that into a script string once shipped an error message as a storage key.
 *
 * The followed teams are a space-separated list of festival team slugs in `localStorage` (this browser only;
 * nothing leaves it). The head script copies the list onto `<html data-fest-follow="slug slug">`
 * synchronously, before first paint, and the festival layout's generated stylesheet
 * (components/festival/follow-css.ts) keys every mark off that one attribute: a followed team's star and
 * bold name, its "Your teams" card. `<html>` survives client-side navigations, so unlike the pinned team
 * there is no second pass after a route change. The script is ES5 inside a try/catch, like the theme stamp:
 * with storage blocked the page is simply unmarked.
 *
 * A value is checked where it is read: each slug against SLUG, duplicates dropped, at most FEST_FOLLOW_MAX
 * kept. The known-slug check (a team renamed or withdrawn mid-event) is the client's
 * (FestivalFollowSync), which has the festival's slugs; the head script runs on every page of the site and
 * carries none of them.
 */

/** The storage key. Not versioned, like the site's other keys (components/prefs/local-store.ts). */
export const FEST_FOLLOW_KEY = 'scvalfh.festivalTeams';

/** The `<html>` attribute the script and the hook stamp, and the stylesheet keys off. */
export const FEST_FOLLOW_ATTR = 'data-fest-follow';

/** How many teams one browser follows at most: a family's teams and their friends', with room to spare. */
export const FEST_FOLLOW_MAX = 40;

/** The global the script leaves behind, so a same-tab write can restamp `<html>` with the script's own code. */
export const FEST_FOLLOW_RESTAMP = '__sxFest';

/**
 * Each event's follow list (lib/festival/events.ts; DESIGN §37): its own storage key, `<html>` attribute, restamp
 * global and over-stamp, so a team slug of one event (both have 'u16-…' slugs) never marks a team of the other, and
 * each event's stale-slug cleanup (FestivalFollowSync) never drops the other's follows. The festival's are the
 * constants above, unchanged.
 */
export type FollowEventId = 'festival' | 'shootingstar';

export interface FollowConfig {
  key: string;
  attr: string;
  restamp: string;
  /** Stamped once the reader's clock passes the home notice's window. */
  overAttr: string;
  /** The home notice's own hook, hidden under `overAttr` (app/globals.css). */
  noticeAttr: string;
}

export const FOLLOW_CONFIG: Readonly<Record<FollowEventId, FollowConfig>> = {
  festival: {
    key: FEST_FOLLOW_KEY,
    attr: FEST_FOLLOW_ATTR,
    restamp: FEST_FOLLOW_RESTAMP,
    overAttr: 'data-fest-over',
    noticeAttr: 'data-festival-notice',
  },
  shootingstar: {
    key: 'scvalfh.shootingStarTeams',
    attr: 'data-star-follow',
    restamp: '__sxStar',
    overAttr: 'data-star-over',
    noticeAttr: 'data-star-notice',
  },
};

/** A festival team slug (lib/festival/festival-schema.ts slugId). */
const SLUG = /^[a-z0-9-]+$/;

/**
 * A stored value → the followed slugs, in stored order: well-formed, unique, at most FEST_FOLLOW_MAX.
 * The script below is the same rule in ES5; tests/ui/festival-follow.test.ts runs both on the same inputs.
 */
export function parseFollows(value: string | null | undefined): string[] {
  const out: string[] = [];
  if (!value) return out;
  for (const slug of value.split(' ')) {
    if (out.length >= FEST_FOLLOW_MAX) break;
    if (SLUG.test(slug) && !out.includes(slug)) out.push(slug);
  }
  return out;
}

/**
 * The head script (app/layout.tsx, after the pinned-team script). It stamps on load, leaves
 * `window.__sxFest` for the hook's same-tab writes, and restamps on another tab's `storage` event. No `<`
 * anywhere in it (comparisons are written `>`), so nothing in it can ever read as a closing tag.
 */
export function followScriptFor(c: Pick<FollowConfig, 'key' | 'attr' | 'restamp'>): string {
  return (
    `(function(){function s(){try{var h=document.documentElement,v=localStorage.getItem('${c.key}'),` +
    `a=v?v.split(' '):[],o=[];for(var i=0;a.length>i&&${FEST_FOLLOW_MAX}>o.length;i++)` +
    `if(/^[a-z0-9-]+$/.test(a[i])&&o.indexOf(a[i])==-1)o.push(a[i]);` +
    `if(o.length)h.setAttribute('${c.attr}',o.join(' '));else h.removeAttribute('${c.attr}')}catch(e){}}` +
    `s();try{window.${c.restamp}=s;window.addEventListener('storage',function(e){` +
    `if(e.key===null||e.key==='${c.key}')s()})}catch(e){}})();`
  );
}

export const FEST_FOLLOW_SCRIPT = followScriptFor({ key: FEST_FOLLOW_KEY, attr: FEST_FOLLOW_ATTR, restamp: FEST_FOLLOW_RESTAMP });

/** The `<html>` attribute stamped once the home page's festival notice is past its window (FestivalNotice.tsx). */
export const FEST_OVER_ATTR = 'data-fest-over';

/**
 * The head script as the root layout ships it: FEST_FOLLOW_SCRIPT, then one statement that stamps
 * `<html data-fest-over>` when the reader's clock is at or past `closesMs`, the instant the home page's festival
 * notice comes down (festivalNoticeCloses, embedded at build time). The notice is static and field hockey's last
 * scheduled build of the season is the festival's own last day, so without this it would stay up until the next code
 * push; app/globals.css hides `[data-festival-notice]` under the stamp. A whole number, so nothing but digits is
 * interpolated; `>=` and no `<`, like the rest.
 */
export function festivalHeadScript(closesMs: number, others: ReadonlyArray<{ event: FollowEventId; closesMs: number }> = []): string {
  // One loop over every event's config (the festival's first, then Shooting Star's: DESIGN §37), not a copy of
  // FEST_FOLLOW_SCRIPT per event: the same stamp, restamp global, `storage` listener and over-stamp, each event on
  // its own key and attributes. Every value is a constant of FOLLOW_CONFIG or a whole number checked here.
  const rows = [{ event: 'festival' as FollowEventId, closesMs }, ...others].map(({ event, closesMs: ms }) => {
    if (!Number.isSafeInteger(ms)) throw new Error(`follow-script: ${ms} is not an instant in ms`);
    const c = FOLLOW_CONFIG[event];
    return `['${c.key}','${c.attr}','${c.restamp}',${ms},'${c.overAttr}']`;
  });
  return (
    `(function(){var d=document.documentElement,C=[${rows.join(',')}];` +
    `function s(c){try{var v=localStorage.getItem(c[0]),a=v?v.split(' '):[],o=[];` +
    `for(var i=0;a.length>i&&${FEST_FOLLOW_MAX}>o.length;i++)if(/^[a-z0-9-]+$/.test(a[i])&&o.indexOf(a[i])==-1)o.push(a[i]);` +
    `if(o.length)d.setAttribute(c[1],o.join(' '));else d.removeAttribute(c[1])}catch(e){}}` +
    `function f(c){s(c);try{window[c[2]]=function(){s(c)}}catch(e){}try{Date.now()>=c[3]&&d.setAttribute(c[4],'')}catch(e){}}` +
    `for(var j=0;C.length>j;j++)f(C[j]);` +
    `try{window.addEventListener('storage',function(e){for(var j=0;C.length>j;j++)if(e.key===null||e.key===C[j][0])s(C[j])})}catch(e){}})();`
  );
}
