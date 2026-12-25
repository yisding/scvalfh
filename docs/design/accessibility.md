# Design: accessibility (§10)

## 10. Accessibility checklist

Every line is a gate, not an aspiration; §10.9 lists which ones CI enforces.

1. **Contrast — measured, not eyeballed.** The full matrix is §4.1. Body ink 18.91 / 16.43;
   secondary 7.69 / 8.55; muted **4.66 / 5.11 at its weakest plane** — AA for normal text
   everywhere, so there is no decorative gray that quietly fails. Accent 6.87 / 5.88. Chip ink
   on wash 5.80–8.28. Every mark (win, loss, tie, bar, accent) clears **3:1 on every plane it
   renders on**, with the one named exclusion in §4.1.
2. **No color-only meaning, anywhere.** Four ranked channels: **letter → written label →
   weight/lightness → hue** (§6.5). Ranked, not listed, so there is never a question which one
   is load-bearing. The GD bar's polarity is *position against a shared zero rule* and needs no
   hue at all.
3. **`forced-colors: active` works with no fallback path.** Chips become `Canvas`/`CanvasText`
   with a border; bars and the zero rule become `CanvasText`. Every meaning survives, because
   every meaning was already a letter, a word, a weight or a position.
4. **Semantics.** `StandingsTable` is a `<table>` with `<caption>`, `scope="col"`,
   `scope="row"`. Game lists are `<ol>` of `<details>`. `DivisionTabs` are **anchors, not ARIA
   tabs** — no keyboard trap to get wrong. The bracket is nested `<ol>`s that read as rounds in
   order. The bottom bar is a `<nav aria-label="Sections">` with `aria-current="page"`.
5. **Keyboard.** `:focus-visible` only, one visible style, 2px ring at 2px offset, on
   `a, button, input, select, summary, [role="tab"], [tabindex]` (an input never falls back to
   the browser's own ring);
   inset (`-2px`) inside `.sx-flush` clipped cards so the clip can't eat it; no `<th>` is
   focusable. A skip link to
   `#main`. **DOM order matches visual order at both breakpoints** — the desktop 2-column grids
   have *phone* source order.
6. **Screen-reader sentences, not glyph soup.** `FormStrip` announces *"Last 5 league games:
   loss, loss, loss, loss, loss."* A score announces *"Saint Francis 7, Homestead 0, final."*
   `⊘` and `↻` are `aria-hidden` with the written label beside them. The em dash for a missing
   score is `aria-hidden` with the visually hidden words *"score not reported."* Bars are
   `aria-hidden`; the numeral is the value. On `/rankings` the dash and its words are the stylesheet's
   (`content: "—" / "not ranked"` on an empty cell): in the markup of a thousand cells they would weigh 15 KB.
7. **Touch.** 44×44 minimum with **no overlapping hit areas** — the standings row is a 60px
   block-level `<a>` whose target is exactly the row (WCAG 2.5.8). Game rows 68px, chip links
   40px with 8px gaps, tab items 78×56. Bottom bar respects `env(safe-area-inset-bottom)`.
   One exception: the states' buttons on the map of /rankings are 25px high (§78.9).
8. **Zoom & reflow — 400%, not 200%.** No horizontal page scroll at 400px **or at 320px**.
   **400% zoom at 320px reflows to one column with no loss of content and no scrollable data
   table** — which is the actual reason the phone standings table is two lines of four columns
   instead of a 13-column scroller. `data-dense` claimed 200%; this spec clears the real bar,
   and no page relies on the scrollable-region exception. **[R-8]**
9. **CI gates.** (a) `axe-core` on every route, both themes, zero violations. (b) **Grayscale
   screenshot of every route at `filter: grayscale(1)` — must remain fully readable**, diffed
   against a baseline (`data-dense`'s best a11y idea: it turns "no color-only meaning" into a
   gate). (c) `forced-colors` screenshot of every route. (d) A Vitest assertion over the token
   map that every documented contrast pair still clears its floor (§4.1) — a token edit that
   breaks AA fails `pnpm test`. (e) A test asserting **no route renders `0-0` or `0 – 0` for a
   game whose status is not `final`**. (f) A test asserting `snapshot.teams.length === 16` and
   `abbr` uniqueness.
10. **Motion.** `prefers-reduced-motion: reduce` kills smooth scrolling and every
    transition. **Nothing on the site conveys meaning through motion.**
11. **Language & units.** `lang="en"`, `<time datetime>` on every date, every time labelled
    `PT`, all formatting done server-side in `America/Los_Angeles` so no client reformats a date.
12. **Privacy, stated on `/about#a11y`.** The site stores exactly three things, all in this
    browser only: a theme choice, a pinned team and the league the visitor chose to see on the home
    page (`localStorage` keys `scvalfh.theme`, `scvalfh.pinnedTeam`, `scvalfh.league`; the league
    key is written only by an explicit choice, never by following a link). No accounts, no
    analytics cookies, no third-party requests on any page (no hotlinked images, self-hosted
    fonts). *(Amended in §15; this item originally said "exactly two things". §24.3 added the region, and
    §35.7 a fifth key in field hockey's build alone, `scvalfh.festivalTeams`, the festival teams a reader follows;
    §41.8 a fifth key in volleyball's build alone, `scvalfh.clubTeams`, the club teams a reader follows.)*

---
