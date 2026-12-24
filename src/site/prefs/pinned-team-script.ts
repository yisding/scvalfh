/**
 * The pinned-team highlight before first paint (DESIGN §3.2, §3.6): a head script marks every element carrying the
 * reader's `data-team-slug` with `data-pinned`. The pin lives in `localStorage` and nothing about it leaves the browser,
 * so the server cannot know it, and pages that only need ONE row marked stay static with no React and no layout shift.
 *
 * It waits for `DOMContentLoaded`, which fires once per document, so it covers hard loads only;
 * src/site/prefs/PinnedTeamMarks.tsx sets the same attribute after every client-side navigation and whenever the pin
 * changes. It is in <head> because React drops an inline <script> rendered inside <body>.
 *
 * An ATTRIBUTE, not a class: the script never touches an element's own className, which carries its utilities.
 * app/globals.css styles `.sx-pinned` and `[data-pinned]` identically, and the same rule reveals a visually hidden "your
 * team" note (`.sx-pin-note`), so the marker is never carried by colour alone (DESIGN §6.5). The note ships `hidden`, so
 * without the stylesheet no row claims to be "your team".
 *
 * Reading storage can throw (a private window, site data blocked): the page is then simply unmarked.
 */

/**
 * The storage key lives here and not in the 'use client' hook that also uses it: imported from a client module on the
 * server it is a client REFERENCE, which this script would print as the key.
 */
export const PINNED_TEAM_KEY = 'scvalfh.pinnedTeam';

/** The attribute both passes set. Kept here so the script and the component cannot drift. */
export const PINNED_TEAM_ATTR = 'data-pinned';

export const PINNED_TEAM_SCRIPT =
  `(function(){function m(){try{var s=localStorage.getItem('${PINNED_TEAM_KEY}');` +
  `if(!s||!/^[a-z0-9-]+$/.test(s))return;` +
  `var n=document.querySelectorAll('[data-team-slug="'+s+'"]');` +
  `for(var i=0;i<n.length;i++)n[i].setAttribute('${PINNED_TEAM_ATTR}','')}catch(e){}}` +
  `if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',m);else m()})();`;
