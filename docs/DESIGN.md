> **§33 UI refresh (2026-11-12) — wins over everything below where they disagree.**
> The owner asked for a modern, simpler, more usable UI after the header stamp was found cut off at 1280,
> and rejected the earlier card look and a black-and-yellow draft as AI design tropes; the direction was
> then checked against Awwwards-level sites and against FotMob, SofaScore and StatMuse, and corrected once
> after a blind review. What changed, and which earlier decisions it reverses:
> - **No live indicators (§39, 2026-12-03)**: the live board, the "Live" status and the live red described in
>   this list were removed; a game in progress at the last refresh reads as a game still to play. §39 wins
>   over the lines below where they mention them.
> - **The club season's home on the volleyball build (§40, 2026-12-06)**: there `/` is the club season's hub, not
>   the score view, until the build rolls to its next high school season in August; §40 wins over "Home is Scores"
>   and the Chrome line below for that build.
> - **Planes**: the page is white (`--sx-bg` = `--sx-surface` = `#ffffff`; dark a neutral charcoal
>   `#121417`). A solid navy band (`--sx-band` `#0c1b33`; dark `#0c1c3a` with a 1px edge) is the header,
>   the footer and the LIVE BOARD. A tint (`--sx-surface-2` `#f1f4f9` / `#1c1f24`) is used for group
>   title strips and row hover only. The grey canvas, ring cards and their radii and shadows (§26) are
>   gone. Rows are separated by a 1px light line; sections by space, never by a rule.
> - **Live board**: on the Scores page for today, while any game is live, the band continues under the
>   header and holds the live games (white 40–48px scores, "Live", the period, "Updated 3:42 PM"). Those
>   games are not repeated in the list below. No live game, no board.
> - **Colour**: light = one ink (`--sx-text` `#0c1b33`) with every grey on its hue; dark = near-neutral
>   greys (all r ≤ g ≤ b). One accent blue (`--sx-accent` `#1747d1` / `#8fb0ff`) for the selected bar,
>   focus, "Today", the your-team star and a hovered link. Hue otherwise marks results and state: a solid
>   green W chip, an outlined red L chip, a green 2px qualification line, `--sx-live` red for Live. §4.1's
>   matrix is superseded by the contrast floors of tests/site/ui/contrast.test.ts. "No per-league hue" stands.
> - **Type**: text is Public Sans (variable). Figures AND titles are Barlow Semi Condensed 500/600/700
>   (`--font-num`; `.sx-num` / `font-mono` for figures, a base rule for `h1`, `h2` and the wordmark); this
>   replaces Geist Mono (§4.2 is reversed). The scale has a gap: 15px group strips, 22px section heads,
>   then the page title at 36–60px, used only where the title is the page's identity. Score pages have a
>   visually hidden h1. No text under 12px. No uppercase styling, no letter-spacing.
> - **Chrome**: the navy top bar holds the wordmark (the home link), Scores, Standings, Playoffs, Teams,
>   Leaders, JV (and, in the volleyball build while the club season is home, Club season: §40) and a team search (a field from 1024, a magnifier link to /teams below). The freshness
>   stamp, the "Report an error" pill, the theme button and the phone "See something missing?" bar left the
>   header (§1.3, §7.15 superseded). "Updated 3:42 PM" is plain text beside the scores (the live board's
>   head, else the league row); the long form is in the footer; a bordered notice under the bar appears
>   only when the data is stale. Region is one segmented switch in the league row at every width, plus a
>   text button in the footer and the More sheet. The theme follows the device, with one text button
>   ("Dark mode" / "Light mode") in the footer and the More sheet. tests/site/shell/header-fit.test.ts proves the
>   header row fits for every build. Bar heights (48/64) and sticky offsets are unchanged.
> - **Phone bar**: five text cells on the page colour, Scores, Standings, Playoffs, Teams, More; each
>   cell is its word plus an equal share of the spare width.
> - **Selection**: bold + a 3px accent bar; unselected items are `--sx-text-2` (white on the band).
> - **Home is Scores**: `/` is the score day view for today (date bar: 3 / 5 / 7 game days by its own
>   width, step arrows, Calendar; then the day's games grouped under competition strips; the reader's
>   league standings in a rail from 768). "Latest results" and "Next up" appear only when today has no
>   games. The separate home feed and its your-team strip are gone. Not in the volleyball build from December
>   2026 to its August rollover (§40): there the same view is `/schedule`.
> - **Rows and tables**: one `GameRow`, one shape, three columns: a status slot (start time / Final / Live
>   / Postponed), two team lines, the scores flush right. A list 44rem wide or more lays its rows in two
>   or three columns. In a final the loser is grey. On a mouse team names link to teams and the row to
>   the game; on touch the row is one link. Groups sit under a tint strip. One `StandingsTable` with
>   logos, untinted column heads over an ink rule, grouped columns (W L T Pts | GF GA GD | Overall |
>   Last 5; no Pct beside Pts), 16px Last 5 chips and the labelled qualification line; the full table is
>   capped at 47rem. Leaders are a grid of top-5 boards; a player row is the name over the school, then the
>   roster's grade and position on a line of their own (restored 2026-11-16), and links the player's roster
>   row on the team page (`#player-<name>`, src/site/shared/players/player-anchors.ts), as the team page's stats
>   tables link each name. GD bars, LEFT/MAX columns, recap sentences and
>   per-row link trios are gone.
> - **Logos**: the real files, drawn straight on the page (a corner a quarter of the side, restored
>   2026-11-16; no tile or border).
> - **Your team**: an accent star after the name; a bold name in tables. No bar, tint or fill.
> - **Motion**: row hover 120ms, the More sheet 160ms, a live-dot pulse; all under
>   `prefers-reduced-motion: no-preference`. Nothing else moves.
> - **Pages**: /teams is a team directory; standings live on /standings. Method prose lives on /about only.
> Typeface-dependent proofs: tests/support/text-metrics.ts is Public Sans 12px/500.

> **Note on this copy.** This is the implementation-ready design record produced during the
> design stage, kept verbatim below for history. **Sections 1-14 describe the single-league
> (SCVAL, 15-team) site as designed; §15 took it to four leagues and 43 teams (today's counts are in
> the later paragraphs of this note), and §15
> ("Multi-league amendment (2026-10)") at the end of this file records what that changed and
> which decisions below it reverses. Where §15 and an earlier section disagree, §15 wins.** One
> decision in it was later overridden by
> `docs/BYLAWS-2026-27.md` (fetched after this document was written): **§1.2's "No PTS column"
> is superseded — the by-laws (Article VI §2) make points the official ordering key, so the
> standings table DOES show a PTS column.** See `README.md` ("How standings are computed") and
> `docs/BYLAWS-2026-27.md` for the current rule.
>
> **Later still: now five leagues and 49 teams (§22).** The Eastern Athletic League joined as a
> fifth league in a third section, the Northern Section; §22 at the end of this file records what
> that changed and wins where it disagrees with §15 or anything above it.
>
> **Later again: nine leagues and 99 teams in five sections and two regions (§24).** The Southern
> Section's Sunset field hockey league and the San Diego Section's City, North County and Metro
> conferences joined on 2026-10-06, behind a NorCal/SoCal region toggle (default NorCal). The site
> stays "NorCal High School Field Hockey" (owner decision, 2026-10-06); §24 records what the amendment
> changed and wins where it disagrees with §22 or anything above it. Later the same day the Southern
> Section's three independents (Glendora, Harvard-Westlake and Thousand Oaks, no league games) joined:
> 102 teams in nine leagues and one group with no table, and North County's short name became "North"
> (§24.9). Later still, Bonita and Chaminade moved from the Sunset to the independents, and the
> group of five got a table of its games against each other (§24.10, which wins over §24.9).
>
> **§25-§32 follow** (2026-10 to 2026-10-31: recruiting, the visual refresh, Elo-adjusted scoring, the
> leaders reading, the independents on /leaders, text width, the postseason week and brackets, and one
> postseason shape for every league). Each dated amendment wins over anything above it.
>
> **`SPEC §n` and `BUILD-BRIEF` in code comments** refer to the build-time research spec and
> build brief, which are not kept in this repo. Their §1.x sections survive, condensed, as
> `docs/DATA-SOURCES.md` §1.x; every other section number does NOT match DATA-SOURCES' numbering,
> so treat it as historical. New comments cite DESIGN, DATA-SOURCES, LEAGUE-RULES or BYLAWS
> sections instead.
>
> **Wilcox has since been removed.** Every Wilcox row, wireframe and "no results reported"
> example below predates the news that Wilcox is not fielding a team this season. The site then
> had 15 teams (De Anza 7, El Camino 8), and since the multi-league amendment (§15) SCVAL's 15 were
> 15 of the site's 43 (102 since §24); Wilcox's grid fixtures are dropped at parse time (it is in
> SCVAL's `withdrawnNames` in `src/catalog/leagues/config/field-hockey/scval.ts`, which replaced `WITHDRAWN_SCHOOL_NAMES`). The
> no-results state itself still applies to any fielded team with nothing reported.
>
> One number in it is **not reachable as written**: §13's "`/` under **120 KB** gzipped including
> fonts". The App Router's own client runtime is ~150 KB gzipped on a page that ships no
> interactive code at all, so nothing this site does to its own code can get under 120 KB without
> leaving the framework. Measured on `/` at 390×844 against `next start` (CDP
> `encodedDataLength`, every non-RSC response): **236 KB over 13 requests** — framework and app JS
> ~150 KB (498 KB uncompressed first-load, per `.next/diagnostics/route-bundle-stats.json`),
> document 22 KB, CSS 10 KB, the two woff2 faces 53 KB. The half of §13 that IS a statement about
> this site's own code holds with room to spare: the client modules total ~23 KB gzipped (gzip -9
> of the app-owned chunks listed in `.next/diagnostics/route-bundle-stats.json`: ~6.7 KB shared,
> plus 8.4 KB on `/`, 7.2 KB on `/schedule` and 0.9 KB on `/teams/[slug]`) against
> the "≤ 40 KB beyond the framework" allowance, with no chart JS and no image anywhere on the
> critical path. LCP, TBT and CLS all sit inside their §13 targets as written (CLS measures
> 0.0000 on `/`).
>
> **So the budget to wire into §12's Lighthouse gate is 40 KB of app JS beyond the framework plus
> a 240 KB ceiling on the whole critical path for `/`** — figures the site holds today and that a
> regression can break, rather than one it failed on the day it was written. Two ways to buy the
> difference were measured and rejected: `preload: false` on Geist Mono saves only the ~550 bytes
> of its own `<link>` (the kickers ask for the face above the fold either way), and dropping the
> mono family for `ui-monospace` would save its 23 KB at the cost of §4.2's numerals, which are
> the type system. See the comment above the font calls in `app/layout.tsx`.
>
> One layout in it was **deliberately not built as drawn**: §3.7's 3fr/2fr desktop split for
> `/teams/[slug]`, with NEXT / LAST / FORM / SPLITS / WHO WE HAVEN'T BEATEN in a right rail. The
> page is one column with two paired 2-up blocks instead, and the row lists are capped at a 46rem
> measure, because a game-log row stretched across the full 1120px main column puts "vs Los Altos"
> and its "FINAL" about 850px apart — a distance the eye has to bridge to read a single row. The
> rationale also lives at the top of `app/teams/[slug]/page.tsx`; it is recorded here so the
> deviation reads as a decision rather than an omission.
>
> One count in it is **out of date**: §7's and §13's "**four** client modules in the whole app"
> (`ThemeToggle`, `PinControl`, `MyTeamCard`, `ScheduleFilters`). The count has grown with the
> multi-league work, so no number is kept here: `git grep -l "^'use client'" app components` and
> tests/architecture/client-boundary.test.ts, which finds every client module itself, are the live
> inventory. The number mattered beyond bookkeeping — "without a fifth client module" was once
> written down as the reason the pinned-team highlight had to be an inline script rather than a
> component, a constraint that had already been spent. What the §13
> budget actually rations is **bytes, not modules**, and that half holds: ~23 KB gzipped against the
> 40 KB allowance (see the note on §13 above).
>
> **The clubs pages came later still.** `/clubs`, `/clubs/[slug]` and a club line on each team
> page's roster were added from `data/field-hockey/clubs.json` (researched 2026-10-03); §17 ("Clubs amendment
> (2026-10)") records what they answer, the privacy rules they keep and how they are laid out, and
> §1.1 lists the two routes. `/commits` and a commitment line on team rosters followed, from
> `data/field-hockey/commits.json`; §21 records them, and §1.1 lists the route.
>
> **The postseason fortnight (§31, 2026-10-29/30).** "This week in the postseason" on `/playoffs` and the
> home page, the CCS bracket drawn from MaxPreps' feeds with seeds from an owner file, the San Diego
> Section's published bracket drawn from a second owner file, the MCAL and play-in results read into every
> surface, and the EAL's results listed: §31 records them and wins where it disagrees with §3.8, §7.11, §8,
> §22.4 or §24.4-§24.8.
>
> **One shape for every league's postseason (§32, 2026-10-31).** A "Where every league stands" board leads each
> region of `/playoffs`; every league has a headed section of the same shape, MCAL's and the EAL's included; the
> CCS bracket sits under the CCS intro; the deciding games come before the tables; one status vocabulary ("No
> automatic berth", "Automatic-berth line"); a crossover-day game is named by its pairing; a team's Next card
> shows its unlisted play-in. §32 wins where it disagrees with §3.8, §15.8, §31.1 or §31.2.
>
> Everything else below (routes, tokens, component signatures, rendering rules, empty states,
> a11y, build checklist) reflects what was built.

---

# SCVAL Girls Varsity Field Hockey — Fall 2026
## FINAL DESIGN SPEC — implementation-ready

**Status:** this is the spec to build. It starts from the winning `phone-first` architecture,
grafts the ideas both judges flagged from `editorial` and `data-dense`, and resolves every
weakness either judge named. Every weakness resolution is marked **[R-n]** and indexed in §13.

**Verified stack in this repo** (`/home/yi/Code/scvalfh`): `next@16.4.6`,
`tailwindcss@4.3.5`, React 19, TypeScript. Geist + Geist_Mono are present in
`next/font/google`'s font data. No UI kit, no chart library — inline SVG and CSS only.
One static JSON snapshot, rebuilt twice daily by cron (.github/workflows/update-data.yml).

**The product test.** Every decision is settled by one question: *does this help a parent
standing on the turf at Homestead at 5:40pm on a Tuesday, one-handed, on cellular?*
If not, it goes below the fold, on desktop, or nowhere.

**The brand move** (grafted from `editorial`, which both judges called the best visual
idea in the set): the **rule-and-kicker** — a 1px hairline with an 11px tracked uppercase
Geist Mono kicker sitting on it, right-aligned action link. It opens every section on
every page. Ten lines of CSS, and it is the entire visual signature. `phone-first` had no
equivalent moment; this is it. **[R-9]**

### The eight decisions everything else follows from

1. **Two data hues, and nothing else.** Only *win* and *loss* get a reserved hue. Tie is
   hueless. Nothing is marked LIVE (see R-12). **Divisions have no hue at
   all** — they live in separate tables and are named in text, which deletes the cross-role
   collision that failed in both rival specs (§6.4, runs R-C/R-D). **[R-15]**
2. **The goal-differential bar carries no hue.** Polarity is carried by which side of a
   shared zero rule the bar extends, plus the signed numeral. Grafted from `editorial`;
   §6.3 shows the hued alternative hard-failing the validator. **[R-1]**
3. **Bottom tab bar on phone, five tabs** — Home / Scores / Standings / Teams / Playoffs.
   `/teams` is now a tab; "find my school" was a top-three task with no phone nav entry.
   **[R-3]**
4. **League membership is a repo constant left-joined against the feed.** De Anza's
   MaxPreps table has **seven** rows — Wilcox is absent, not 0-0-0. Deriving rows from the
   feed silently drops a school from the league. This is the single worst bug the site
   could ship. (`data-dense` §9.1, adopted wholesale as §12.1.) **[R-6]**
5. **One optional personalization: pin a team.** `localStorage`, no account, every access
   in `try/catch`, with designed recovery states.
6. **Per-game URLs.** `/game/[id]` — 174 static pages with generated OG cards, because a
   single final score is the most-shared object on this site. **[R-4]**
7. **No `searchParams` in any page signature.** Verified against this repo:
   `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/page.md:119` —
   "`searchParams` is a **Request-time API** whose values cannot be known ahead of time.
   Using it will opt the page into **dynamic rendering** at request time." Filters are a
   client component under `<Suspense>` over a complete server-rendered list.
8. **Two charts ship, total.** The GD column in standings, and the per-game margin strip
   on team pages. §6.2 lists what was rejected and why.

---

## 1. Information architecture

### 1.1 Routes — exact and complete

| URL | Answers first | Rendering | Params |
|---|---|---|---|
| `/` | "What just happened, and when's the next one?" | static | — |
| `/standings` | "Where do we stand?" Both divisions, De Anza first, `#de-anza` / `#el-camino` anchors | static | — |
| `/schedule` | "What's the whole season look like?" All ~174 contests, date-grouped | static shell + client filters | — |
| `/scores/[date]` | "What were Tuesday's scores?" One day's slate | static, `generateStaticParams` over every date with a contest (~50) | `date` = `YYYY-MM-DD` |
| `/game/[id]` | "What was the final, and can I send it to the group chat?" | static, `generateStaticParams` over all 174 games | `id` = the game's slug (`2026-10-06-santa-catalina-at-greenfield`: README, "Game URLs"); every URL it had before redirects to it |
| `/teams` | "Find my school." 16 monogram tiles by division | static | — |
| `/teams/[slug]` | "How is *my* team doing?" | static, `generateStaticParams` over 16 | `slug` = `homestead`, `los-gatos`, … |
| `/playoffs` | "Are we in, and who do we play?" Two modes on `snapshot.playoffs.seededAt` | static | — |
| `/history/2025-26` | "How did last year finish?" 2025-26 final standings + all-league awards | static | — |
| `/about` | "Where does this come from and can I trust it?" | static | — |
| `/clubs` *(§17)* | "Which clubs do players here play for?" The youth clubs by region, each with its tied players' count and schools | static | — |
| `/clubs/[slug]` *(§17)* | "Who here plays for this club, and how do we know?" | static, `generateStaticParams` over `data/field-hockey/clubs.json` (13, a club with no tied player included) | `slug` = `sf-hawks`, `fly-fhc`, … |
| `/commits` *(§21)* | "Who here has committed to play in college, and where?" Players by class year, then the colleges | static | — |

Machine routes: `/sitemap.xml` (`app/sitemap.ts`), `/robots.txt` (`app/robots.ts`),
`/manifest.webmanifest`, and `opengraph-image.tsx` at the root plus under
`teams/[slug]/`, `scores/[date]/` and `game/[id]/` via `ImageResponse`.

**Why `/game/[id]` exists** (it was `phone-first`'s largest product gap). A final score is
the object people actually share, and a `<details>` row inside a date page has no URL, no OG
card, and nothing to land on. The page is not "one paragraph": it is the shareable
scoreboard — both teams' monograms and records, the line score with its decider, the
result sentence, venue with a directions link, stream and ticket links, both teams' form
strips going into the game, the head-to-head history between these two schools this season,
and the MaxPreps box-score deep link. 174 pages of that is ~180 KB of extra HTML across the
whole build and it prerenders in the same pass. **[R-4]**

### 1.2 Deliberately absent

- **No search.** 16 teams, 10 pages; `/teams` beats a search box.
- **No login, notifications or comments.** A cron-fed snapshot has nothing to gate.
- **No division sub-routes.** Both tables fit one page and the page's job is comparison;
  the "tabs" are `#de-anza` / `#el-camino` anchors, so they work with JS off and are
  shareable. A tab that *hides* the other division is a worse deal here.
- **No standings-position bump chart, no GF/GA dual axis, no GF-vs-GA scatter, no
  home/away pie, no 8×8 heatmap on phone, no sparkline in a stat tile.** §6.2.
- **No `WHO'S HOT`, no remaining-schedule-strength bars, no `PTS` column, no 8×8 tiebreak
  matrix.** These serve a coach; the brief names a parent first. Both judges flagged them
  as `data-dense`'s audience drift and they are not imported. **[R-11]**
- **No live clock, no named-player lede, no `cacheLife('minutes')`, no `LiveRefresh`.**
  The snapshot is a once-daily cron of auto-generated one-sentence recaps with no player
  names and no game clock. `/about` says so in plain words, and a game MaxPreps marks in
  progress renders exactly like a scheduled one: a static page published hours earlier cannot
  know whether the game is still on, so a `LIVE` marker would go stale. **[R-12]**

### 1.3 Global chrome — measured

**Phone (390×664 logical).**

| Element | Height | Behaviour |
|---|---|---|
| Top bar | **44px** | `position: sticky; top: 0`. Wordmark (or `←` + page title) · freshness stamp · theme toggle, **all on one line** |
| Content | — | 16px side gutter; full-bleed zero-radius lists |
| Bottom tab bar | **56px** + `env(safe-area-inset-bottom)` | `position: fixed; bottom: 0`; in Firefox `sticky` as the body's last child (Firefox for Android did not draw the fixed bar while its toolbar was collapsed) |

Permanent chrome is **100px of 664 (15.1%)**, down from `phone-first`'s 104px, and the
freshness stamp moves *into* the top bar rather than occupying its own 28px row — a real
28px returned to the fold on every page. **[R-5]**

**Desktop (≥768px).** 56px sticky top bar: wordmark + 7 nav links + theme toggle. No
sidebar, no bottom bar (`body { padding-bottom: 0 }`). Content max-width 1120px, centered,
24px gutters.

**Every page** ends in the `Attribution` footer: *"Data from MaxPreps and SBLive/SI"* with
live deep links, the snapshot timestamp, and the not-affiliated line.

---

## 2. The reference data every wireframe in this spec is drawn against

`phone-first`'s wireframes used invented numbers (Homestead 4-1-0, form `WWW`), and both
judges flagged that the layout was never stress-tested against the real distribution. Every
figure below comes from the verified MaxPreps league payloads in this session's scratchpad
(`da.json`, `ec.json`, snapshot **2026-09-28**). **All §3 wireframes use these numbers and
nothing else.** **[R-6]**

**De Anza — the source table has SEVEN rows. Wilcox is absent.**

| # | Team | League | Pct | GF | GA | GD | Form (old→new) |
|---|---|---|---|---|---|---|---|
| 1 | St. Ignatius | 3-0-0 | 1.000 | 14 | 3 | **+11** | W W W |
| 2 | Saint Francis | 4-1-0 | .800 | 36 | 6 | **+30** | W W L W W |
| 3 | Los Altos | 2-1-1 | .625 | 9 | 8 | **+1** | W T L W |
| 4 | Valley Christian | 2-1-1 | .625 | 6 | 14 | **−8** | L W W T |
| 5 | Fremont | 1-4-0 | .200 | 5 | 18 | **−13** | L W L L L |
| 6 | Cupertino | 0-5-0 | .000 | **0** | 23 | **−23** | L L L L L |
| 7 | Homestead | 0-5-0 | .000 | **0** | 24 | **−24** | L L L L L |
| — | **Wilcox** | **—** | **—** | **—** | **—** | **—** | **—** (absent from source) |

**El Camino — eight rows.**

| # | Team | League | Pct | GF | GA | GD | Form |
|---|---|---|---|---|---|---|---|
| 1 | Los Gatos | 5-0-0 | 1.000 | 32 | 6 | **+26** | W W W W W |
| 2 | Archbishop Mitty | 4-1-0 | .800 | 24 | 9 | +15 | W W L W W |
| 3 | Presentation | 3-1-1 | .700 | 18 | 11 | +7 | W L W T W |
| 4 | Saratoga | 2-2-1 | .500 | 14 | 16 | −2 | T W L W L |
| 5 | Palo Alto | 2-3-0 | .400 | 12 | 17 | −5 | W L W L L |
| 6 | Santa Clara | 1-3-1 | .300 | 10 | 19 | −9 | L T L W L |
| 7 | Lynbrook | 1-4-0 | .200 | 7 | 18 | −11 | L L W L L |
| 8 | Monta Vista | 0-4-0 | .000 | **0** | 43 | **−43** | L L L L |

**Seven facts in that data that changed the design.** (Full detail in §12.)

1. **Wilcox is absent from the feed** → membership is a repo constant, left-joined. **[R-6]**
2. **Three teams have a genuine league GF of `0`** (Cupertino, Homestead, Monta Vista). So
   "never render a missing score as 0-0" is a *discrimination* problem, not an avoidance
   problem: a real `0` and a `null` must be told apart at 13px on a phone. §5.3.
3. **GD spread differs by ~19 goals between divisions** — De Anza `|GD|max = 30`, El Camino
   `|GD|max = 43`. A single shared bar domain squashes every De Anza bar; the domain is
   **per division**. **[R-2]**
4. **MaxPreps ranks St. Ignatius (3-0-0, 1.000) above Saint Francis (4-1-0, .800)** — the
   league sorts on win percentage, not wins. Our sort matches the source by construction.
5. **Los Altos and Valley Christian are both 2-1-1, separated by 9 goals of differential**
   (+1 vs −8). That pair is why GD earns a visual mark at all.
6. **The pinned-team example in every wireframe is Homestead at 0-5-0 with a genuine
   `0` GF and an `L L L L L` form strip.** The design is stress-tested against the worst
   row in the league, not a flattering one. **[R-6]**
7. **The example MaxPreps disagreement is Fremont**: we compute 1-4-0, MaxPreps publishes
   2-4-0. It is published in-page, not resolved silently. §9.

**Recap shape** (§5.8): the site writes its own sentence, winner first: *"Santa Clara won
their away El Camino Division league game against Saratoga 3–2."* MaxPreps' own sentence (*"On
9/24, the Saratoga varsity field hockey team lost their home conference game against Santa
Clara (CA) by a score of 3-2."*) is no longer stored or printed.

---

## 3. Page-by-page wireframes

Phone frames are drawn to **390px** and must not break at 360px or 400px. Desktop frames are
drawn to **1280px**. `[HM]` = a `TeamMonogram`. `(W)` `(L)` `(T)` = a `ResultChip`.
`▓` = the pinned team's 2px accent left rule.
A rule-and-kicker header renders as `──── KICKER ─────────────── action →`.

**Fold arithmetic.** Usable content height on a 390×664 viewport is
`664 − 44 (top bar) − 56 (bottom bar) = 604px`. Every page below states what fits in it.

### 3.1 Home — `/`

**Fold budget, pinned:** top bar 44 · `MY TEAM` kicker 28 · `MyTeamCard` 240 ·
`LATEST SCORES` kicker 28 · 3 × `GameRow` 68 = 204. **Total 544 of 604**, leaving 60px so the
fourth row *peeks* — the correct signal that the list continues.

**Fold budget, not pinned:** top bar 44 · `PinPrompt` 88 · kicker 28 · 6 × `GameRow` 68 =
408. **Total 568 of 604.** Six rows, designed as its own composition rather than as a gap.

```
PHONE 390px  —  /   (pinned: Homestead)
┌────────────────────────────────────────────────┐ 0
│ SCVAL FIELD HOCKEY   Sun 5:04 AM · Wk 4   [◐] │ 44  sticky; stamp is IN the bar
├────────────────────────────────────────────────┤
│ ──── MY TEAM ──────────────── change team →   │ 28  rule-and-kicker
│▓ [HM] Homestead  Mustangs · De Anza            │
│▓ ────────────────────────────────────────────  │
│▓ LAST                            Thu Sep 24    │ 11px mono kicker
│▓ (L) Homestead        0                        │ 20px mono; loser 400 wt, --ink-2
│▓     Saint Francis    7    FINAL               │ winner 600 wt, --ink
│▓ "Homestead lost their home conference game    │ 13px, 2 lines max
│▓  against Saint Francis by a score of 7-0."    │
│▓ ────────────────────────────────────────────  │
│▓ NEXT            Tue Sep 29 · 5:30 PM · league │
│▓ at Los Altos                                  │ 17px / 600
│▓ [ Directions ↗ ] [ Stream ↗ ] [ Tickets ↗ ]  │ 3 chips, 40px tall, 8px gaps
│▓ ────────────────────────────────────────────  │
│▓ FORM  oldest → newest                         │
│▓ (L)(L)(L)(L)(L)   0-5-0 league · 1-7-0 overall│ 240 total  MyTeamCard
├────────────────────────────────────────────────┤ ← fold ≈ 544
│ ──── LATEST SCORES ─── Thu Sep 24 · all 12 →  │ 28
├────────────────────────────────────────────────┤
│ (W) Saint Francis     7                        │
│     Homestead         0   FINAL            ⌄  │ 68  whole row → /game/[id]
├────────────────────────────────────────────────┤
│ (W) Los Gatos         4                        │
│     Saratoga          1   FINAL            ⌄  │ 68
├────────────────────────────────────────────────┤
│ ( ) Mitty             —                        │
│     Presentation      —   NOT REPORTED     ⌄  │ 68  em dash, NEVER 0-0
├────────────────────────────────────────────────┤
│ (⊘) Wilcox                                  NL │
│ │   Valley Christian      CANCELLED         ⌄  │ 68  2px left rule = non-league
├────────────────────────────────────────────────┤
│              See all 12 games  →               │ 48
├────────────────────────────────────────────────┤
│ ──── DE ANZA ──────────────── full table →    │ 28
│ 1 [SI] St. Ignatius   3-0-0   +11  ──▐▐▐      │
│ 2 [SF] Saint Francis  4-1-0   +30  ──▐▐▐▐▐▐▐  │ 44 per row, top 4
│ 3 [LA] Los Altos      2-1-1    +1  ──▐        │
│ 4 [VC] Valley Chr.    2-1-1    −8  ▐▐──       │
├────────────────────────────────────────────────┤
│ ──── EL CAMINO ────────────── full table →    │ 28
│ 1 [LG] Los Gatos      5-0-0   +26  ──▐▐▐▐▐▐   │
│ … 3 more rows …                                │
├────────────────────────────────────────────────┤
│ ──── NEXT UP ───────────────── Tue Sep 29 →   │ 28
│ 5:30 PM   Homestead at Los Altos               │
│ 5:30 PM   Lynbrook at Monta Vista              │ 3 × 44
│ 6:00 PM   Palo Alto at Santa Clara             │
├────────────────────────────────────────────────┤
│ ──── CCS PLAYOFFS ─────────────── bracket →   │ 28
│ Seeding meeting Mon Nov 2.                     │
│ ▮▮▮▮▮▮▮░░░░░░░░  7 / 16                        │ 88  BerthMeter
│ SCVAL holds 7 of 16 automatic berths.          │
│ QF Nov 7 · SF Nov 11 · Final Nov 14            │
├────────────────────────────────────────────────┤
│ Data from MaxPreps ↗ and SBLive/SI ↗           │
│ Snapshot Sun Sep 28, 5:04 AM PT · About        │ 96  Attribution
│ Unofficial. Not affiliated with SCVAL or CCS.  │
├────────────────────────────────────────────────┤
│  ⌂ Home  ▤ Scores  ▦ Table  ◇ Teams  ⑃ CCS   │ 56  fixed, 5 tabs × 78px
└────────────────────────────────────────────────┘
```

Bottom tab bar arithmetic: 5 tabs × **78px** = 390px exactly. Each tab is 78×56 (well past
the 44×44 minimum), a 20px glyph over a 10px/600 Sans label, active tab gets
`--sx-accent` ink + a 2px top rule + `aria-current="page"`. Labels are short enough to never
truncate at 360px (`Home` `Scores` `Table` `Teams` `CCS` — 5 chars max). **[R-3]**

```
DESKTOP 1280px  —  /
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ SCVAL FIELD HOCKEY  Home Standings Schedule Teams Playoffs History About    Sun 5:04 AM PT     [◐]  │ 56
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ─── MY TEAM ─────────────────────── change →  │ ─── DE ANZA ──────────────────── full table →       │
│ ┌───────────────────────────────────────────┐ │  #  TEAM              LG     GD            L5       │
│ │▓ [HM] Homestead Mustangs · De Anza · 7th  │ │  1  [SI] St. Ignatius 3-0-0   +11 ──▐▐▐   (W)(W)(W) │
│ │▓ LAST Thu Sep 24        NEXT Tue Sep 29   │ │  2  [SF] St Francis   4-1-0   +30 ──▐▐▐▐▐▐▐ (W)(W)(L)(W)(W)│
│ │▓ (L) Homestead     0    5:30 PM           │ │  3  [LA] Los Altos    2-1-1    +1 ──▐    (W)(T)(L)(W) │
│ │▓     St Francis    7    at Los Altos      │ │  4  [VC] Valley Chr.  2-1-1    −8 ▐▐──   (L)(W)(W)(T)│
│ │▓ "Homestead lost …"     [Dir][Str][Tix]   │ │  5  [FR] Fremont      1-4-0   −13 ▐▐▐──  (L)(W)(L)(L)(L)│
│ │▓ ───────────────────────────────────────  │ │  6  [CU] Cupertino    0-5-0   −23 ▐▐▐▐▐── (L)(L)(L)(L)(L)│
│ │▓ FORM (L)(L)(L)(L)(L)  0-5-0 · 1-7-0      │ │  7  [HM] Homestead ▓  0-5-0   −24 ▐▐▐▐▐▐── (L)(L)(L)(L)(L)│
│ └───────────────────────────────────────────┘ │  8  [WX] Wilcox         —       —    ·    no results │
│                                               │  Bars scaled to De Anza |GD| max = 30.              │
│ ─── LATEST SCORES · THU SEP 24 ───── all →   │ ─── EL CAMINO ────────────────── full table →       │
│ ┌────────────────┬────────────────┬────────┐ │  … 8 rows, |GD| max = 43 …                          │
│ │(W) St Francis 7│(W) Los Gatos  4│( ) Mitty —│ ├─────────────────────────────────────────────────────┤
│ │    Homestead  0│    Saratoga   1│   Pres.  —│ │ ─── CCS PLAYOFFS ───────────── bracket →            │
│ │ FINAL   box ↗  │ FINAL   box ↗  │NOT REPORTED│ │ ▮▮▮▮▮▮▮░░░░░░░░  7 / 16                             │
│ └────────────────┴────────────────┴────────┘ │ Seeding Mon Nov 2 · QF Nov 7 · F Nov 14             │
│  … 3 more rows of GameCards, 3-up …          │                                                      │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Data from MaxPreps ↗ and SBLive/SI ↗ · Snapshot Sun Sep 28 5:04 AM PT · About · Unofficial          │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
     2fr                                                              1fr    (1 col below 900px)
```

The desktop grid's **source order is the phone order**, so a screen reader and a
400%-zoom reader both get: my team → latest scores → standings → playoffs.

(2026-10-30: in the postseason weeks each region's "This week in the postseason" strip, at most eight rows, sits
above the latest results, outside every league panel: §31.1.)

### 3.2 Standings — `/standings`

**The phone row is two lines at 60px** — grafted from `editorial`, which both judges said
reads better than cramming five columns into a 358px box, and which lets the form strip be
**Last 5 on phone and desktop alike** rather than `phone-first`'s inconsistent Last 3 /
Last 5. **[R-7]**

**Fold budget:** top bar 44 · division tabs 44 · caption 28 · header row 30 = 146, leaving
**458px = 7.6 rows of 60px**. Rows **1–7 of 8** are above the fold, beating `phone-first`'s
1–6. **Zero horizontal scroll, zero gestures.**

```
PHONE 390px  —  /standings
┌────────────────────────────────────────────────┐
│ ← Standings          Sun 5:04 AM          [◐] │ 44 sticky
├────────────────────────────────────────────────┤
│ [ De Anza ]  [ El Camino ]                     │ 44 sticky anchor tabs
├────────────────────────────────────────────────┤
│ ──── DE ANZA ──── league games only · Sep 28  │ 28  rule-and-kicker
├──┬─────────────────────┬───────┬───────────────┤
│# │ TEAM                │ W-L-T │      GD       │ 30 header, 11px mono caps, sticky
├──┼─────────────────────┼───────┼───────────────┤
│1 │[SI] St. Ignatius    │ 3-0-0 │  ──▐▐▐   +11  │
│  │  (W)(W)(W)  ·  5-1-0 overall                │ 60   ← two-line row
├──┼─────────────────────┼───────┼───────────────┤
│2 │[SF] Saint Francis   │ 4-1-0 │  ──▐▐▐▐▐▐▐+30 │
│  │  (W)(W)(L)(W)(W)  ·  7-2-0 overall          │ 60
├──┼─────────────────────┼───────┼───────────────┤
│3 │[LA] Los Altos       │ 2-1-1 │  ──▐      +1  │
│  │  (W)(T)(L)(W)  ·  4-3-1 overall             │ 60
├──┼─────────────────────┼───────┼───────────────┤
│4 │[VC] Valley Christian│ 2-1-1 │  ▐▐──     −8  │
│  │  (L)(W)(W)(T)  ·  3-4-1 overall             │ 60
├──┼─────────────────────┼───────┼───────────────┤
│5 │[FR] Fremont         │ 1-4-0 │ ▐▐▐──    −13  │
│  │  (L)(W)(L)(L)(L)  ·  2-6-0 overall       ⚑ │ 60  ⚑ = MaxPreps mismatch
├──┼─────────────────────┼───────┼───────────────┤
│6 │[CU] Cupertino       │ 0-5-0 │▐▐▐▐▐──   −23  │
│  │  (L)(L)(L)(L)(L)  ·  0-8-0 overall          │ 60
├──┼─────────────────────┼───────┼───────────────┤
│7 │[HM] Homestead     ▓ │ 0-5-0 │▐▐▐▐▐▐──  −24  │
│  │  (L)(L)(L)(L)(L)  ·  1-7-0 overall          │ 60  ▓ = pinned
├──┼─────────────────────┼───────┼───────────────┤ ← fold ≈ 604
│— │[WX] Wilcox          │   —   │     ·     —   │
│  │  no results reported yet                    │ 60  sorted last, still a link
├──┴─────────────────────┴───────┴───────────────┤
│ GD = league goals for − goals against. Bars    │
│ are scaled to this division only (|GD| max 30),│
│ so De Anza and El Camino bars are not          │ 96 footnote, 13px --ink-3
│ comparable to each other. A real 0 shows as 0; │
│ a score we don't have shows as —. Wilcox is    │
│ in the league but absent from the source table. │
│ Forfeits count in W-L-T, not in GF/GA/GD.      │
├────────────────────────────────────────────────┤
│ ⚑ Fremont: we compute 1-4-0, MaxPreps shows    │
│   2-4-0. We show our computation. Details →    │ 56
├────────────────────────────────────────────────┤
│ ──── EL CAMINO ── league games only · Sep 28  │ #el-camino
│ … same 8-row table, |GD| max = 43 …            │
├────────────────────────────────────────────────┤
│ How standings are computed  →                  │ 48 → /about#standings
├────────────────────────────────────────────────┤
│ Attribution footer · bottom tab bar            │
└────────────────────────────────────────────────┘
```

**Phone column arithmetic** in the 358px content box (390 − 2×16 gutter):

*Line 1:* `#` 18 · monogram 24 + 6 gap · team name 150 (ellipsis) · `W-L-T` 52 (mono
tabular) · GD cell 108 = **358**. The GD cell is a 72px track (36px each side of a centered
1px zero rule) + 4px gap + 32px signed number.
*Line 2:* 48px indent (clears `#` + monogram) · `FormStrip` 5 × 20 + 4 × 2 gaps = 108 ·
8px gap · overall record 130 = **294 ≤ 358**. **[R-7]**

**The whole two-line row is one `<a>`** to `/teams/[slug]`, 60px tall, with `display: block`
so its hit area is exactly the row and **never overflows into the neighbouring row** — the
overlapping-target bug both judges flagged in `data-dense`. **[R-10]**

```
DESKTOP 1280px  —  /standings
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ top nav                                                                                              │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│  Standings · 2026 SCVAL girls field hockey          League games only · through Thu Sep 24           │
│  ─── DE ANZA ───────────────────────────────────────────────────────────────────────────────────────  │
│  ┌────────────────────────────────────────────────────────────────────────────────────────────────┐  │
│  │ #  TEAM              LEAGUE  PCT   OVERALL  GF  GA        GD        STK  HOME   AWAY  NEUT  L5 │  │
│  ├────────────────────────────────────────────────────────────────────────────────────────────────┤  │
│  │ 1  [SI] St.Ignatius  3-0-0  1.000  5-1-0    14   3  ────▐▐▐▐   +11  W3  2-0-0 1-0-0 0-0-0 WWW │  │
│  │ 2  [SF] Saint Francis 4-1-0  .800  7-2-0    36   6  ────▐▐▐▐▐▐▐▐▐▐+30 W2 3-0-0 1-1-0 0-0-0 WWLWW│ │
│  │ 3  [LA] Los Altos    2-1-1   .625  4-3-1     9   8  ────▐        +1  W1  2-0-1 0-1-0 0-0-0 WTLW│  │
│  │ 4  [VC] Valley Chr.  2-1-1   .625  3-4-1     6  14  ▐▐▐───       −8  T1  1-1-0 1-0-1 0-0-0 LWWT│  │
│  │ 5  [FR] Fremont ⚑    1-4-0   .200  2-6-0     5  18  ▐▐▐▐▐──     −13  L3  1-1-0 0-3-0 0-0-0 LWLLL│ │
│  │ 6  [CU] Cupertino    0-5-0   .000  0-8-0     0  23 ▐▐▐▐▐▐▐▐──   −23  L5  0-2-0 0-3-0 0-0-0 LLLLL│ │
│  │ 7  [HM] Homestead ▓  0-5-0   .000  1-7-0     0  24 ▐▐▐▐▐▐▐▐▐─   −24  L5  0-3-0 0-2-0 0-0-0 LLLLL│ │
│  │ —  [WX] Wilcox         —       —     —       —   —       ·        —   —    —     —   0-0-0  no results│
│  └────────────────────────────────────────────────────────────────────────────────────────────────┘  │
│  Bars are scaled to this division only: De Anza |GD| max = 30. El Camino's table uses 43, so the two │
│  are not comparable. The zero line is the hairline. GF `0` is a real zero; `—` means not reported.   │
│  NEUT is all 0-0-0 today and fills in with the CCS rounds in November. Forfeits count in W-L-T only. │
│  ⚑ Fremont: our computed 1-4-0 differs from MaxPreps' 2-4-0 (MaxPreps ↗). We show our computation.   │
│                                                                                                      │
│  ─── EL CAMINO ──── … same 13-column table, |GD| max = 43 …                                          │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

The **`NEUT` column ships now, full of zeros** rather than appearing mid-season — a column
that materialises in November breaks the reader's model of the table (`data-dense` §9.5).

### 3.3 Schedule & results — `/schedule`

**Fold budget:** top bar 44 · filter row 48 · count line 24 · timeline rail 36 · date header
34 = 186, leaving **418px = 6.1 `GameRow`s**. Six results above the fold.

All 174 contests are in the HTML. Each date group carries
`content-visibility: auto; contain-intrinsic-size: auto 480px`, so the page stays
Ctrl-F-able with no pagination and no virtualization (`data-dense`'s idea; measured win on
the longest page on the site).

```
PHONE 390px  —  /schedule
┌────────────────────────────────────────────────┐
│ ← Schedule           Sun 5:04 AM          [◐] │ 44
├────────────────────────────────────────────────┤
│ [ All teams ▾ ][ Both divisions ▾ ][ League ⃞ ]│ 48 sticky ScheduleFilters
│ 174 games · 96 final scores · 76 to come       │ 24 aria-live="polite"
├────────────────────────────────────────────────┤
│ ↑ Aug 21  ● Sep 28  Oct 28  ⑃ Nov 7–14 ↓      │ 36 TimelineRail (anchor links)
├────────────────────────────────────────────────┤
│ THU SEP 24 · 12 games                  share →│ 34 sticky DateHeader → /scores/…
├────────────────────────────────────────────────┤
│ 5:30 (W) Saint Francis    7                    │
│      ( ) Homestead        0   FINAL         ⌄ │ 68
├────────────────────────────────────────────────┤
│ 5:30 (W) Los Gatos        4                    │
│          Saratoga         1   FINAL         ⌄ │ 68
├────────────────────────────────────────────────┤
│ 6:00     Mitty            —                    │
│          Presentation     —   NOT REPORTED  ⌄ │ 68
├────────────────────────────────────────────────┤
│ 6:00 (W) Los Altos        2                    │
│          Valley Christian 2   FINAL      2 OT ⌄│ 68  decider as superscript
├────────────────────────────────────────────────┤
│ 6:00 (⊘) Wilcox                             NL │
│ │        Menlo School         CANCELLED     ⌄ │ 68  2px left rule + NL tag
├────────────────────────────────────────────────┤
│ 7:00     Palo Alto        TBA                  │
│          Santa Clara          TIME TBA      ⌄ │ 68
├────────────────────────────────────────────────┤ ← fold ≈ 604
│ TUE SEP 29 · 6 games                           │
│ 5:30     Homestead at Los Altos                │
│          Los Altos HS · Stream ↗ · Tix ↗    ⌄ │ 68
├────────────────────────────────────────────────┤
│ … expanded <details> panel, when tapped: …     │
│ ┌────────────────────────────────────────────┐ │
│ │ "Homestead lost their home conference game │ │
│ │  against Saint Francis by a score of 7-0." │ │ 148
│ │ Homestead HS, 21370 Homestead Rd, Cupertino│ │
│ │ [ Directions ↗ ] [ NFHS stream ↗ ]         │ │
│ │ [ Tickets ↗ ]    [ MaxPreps box ↗ ]        │ │
│ │ Full game page →                           │ │ → /game/[id]
│ └────────────────────────────────────────────┘ │
└────────────────────────────────────────────────┘
```

**Filters, exactly.** One row above everything it scopes — never inside a card, never per
section. `ScheduleFilters` is the only client component on this page. The **complete,
unfiltered, server-rendered list is already in the HTML**; the filter toggles `hidden` on
`data-*`-tagged rows and date groups (a group whose every child is hidden hides itself).
Consequences: the page is useful before hydration, works fully with JS off, filtering costs
zero network, and no `searchParams` reaches a page signature. Active filters echo back as
removable mono chips (`HOMESTEAD ✕`) so state is always visible (`editorial`). The week
"pager" is plain anchor `<a href="#2026-09-24">` links in the `TimelineRail` — real,
shareable, JS-free URLs, and a `/scores/[date]` page exists for every one of them.

```
DESKTOP 1280px  —  /schedule
┌──────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ top nav                                                                                              │
├──────────────────────────────────────────────────────────────────────────────────────────────────────┤
│  Schedule & results                                                                                  │
│  ┌────────────────────────────────────────────────────────────────────────────────────────────────┐  │
│  │ Team [All ▾]  Division [Both ▾]  Type [All ▾]  State [All ▾]   HOMESTEAD ✕  LEAGUE ✕   clear   │  │
│  │ 174 games · 96 final scores · 76 to come · 2 cancelled                                         │  │
│  └────────────────────────────────────────────────────────────────────────────────────────────────┘  │
│  Aug ─────────── Sep ──────────●── Oct ─────────── │ Nov  CCS                                        │ 40
│  ─── THU SEP 24 · 12 GAMES ──────────────────────────────────────────────── share this day →         │
│  ┌──────────────────────────┬──────────────────────────┬──────────────────────────┐                  │
│  │ 5:30 (W) St Francis   7  │ 5:30 (W) Los Gatos    4  │ 6:00 ( ) Mitty        —  │                  │
│  │      ( ) Homestead    0  │      ( ) Saratoga     1  │      ( ) Presentation —  │                  │
│  │ FINAL                    │ FINAL                    │ SCORE NOT REPORTED       │                  │
│  │ "Homestead lost their …" │ "Saratoga lost their …"  │ We'll update when        │                  │
│  │ Homestead HS · box ↗     │ Los Gatos HS · box ↗     │ MaxPreps posts it.       │                  │
│  └──────────────────────────┴──────────────────────────┴──────────────────────────┘                  │
│  … 3 more rows, 3-up at ≥1120px, 2-up at ≥768px, 1-up (GameRow) below 768px …                        │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 3.4 One day — `/scores/[date]`

The same `DateHeader` + `GameRow` list as one group of `/schedule`, with no filters, an
`ImageResponse` OG card naming the date and the headline result, and `← previous day` /
`next day →` anchors to the neighbouring dates that have contests. This is the URL the
`share →` action on a date header copies.

(2026-10-29: a postseason game is counted apart from a league's league games, and one no league owns is filed in
an event group such as "CCS · 4" or "San Diego Section playoffs · 3": §31.7.)

### 3.5 One game — `/game/[id]`  **[R-4]**

```
PHONE 390px  —  /game/2026-09-24-homestead-saint-francis
┌────────────────────────────────────────────────┐
│ ← Thu Sep 24                              [◐] │ 44
├────────────────────────────────────────────────┤
│ FINAL · league · Homestead HS                  │ 28 11px mono kicker
│                                                │
│  [SF] Saint Francis                        7   │ 32px mono, 600, --ink
│       4-1-0 De Anza                            │
│  ──────────────────────────────────────────────│ zero-ish hairline
│  [HM] Homestead                            0   │ 32px mono, 400, --ink-2
│       0-5-0 De Anza                            │ 176  ScoreBoard
├────────────────────────────────────────────────┤
│ "Homestead lost their home conference game     │
│  against Saint Francis by a score of 7-0."     │ 56 14px, --ink-2
├────────────────────────────────────────────────┤
│ ──── DETAILS ────────────────────────────────  │
│ Thu Sep 24, 2026 · 5:30 PM PT                  │
│ Homestead HS, 21370 Homestead Rd, Cupertino    │ 128
│ [ Directions ↗ ] [ NFHS stream ↗ ]             │
│ [ Tickets ↗ ]    [ MaxPreps box score ↗ ]      │ "MaxPreps game ↗" if not final
├────────────────────────────────────────────────┤
│ ──── FORM GOING IN ──────────────────────────  │
│ Saint Francis  (W)(W)(L)(W)  → then W          │ 84
│ Homestead      (L)(L)(L)(L)  → then L          │
├────────────────────────────────────────────────┤
│ ──── THESE TWO THIS SEASON ──────────────────  │
│ Sep 24  (W) Saint Francis 7 – 0 Homestead      │ 96
│ Oct 15      at Saint Francis · 5:30 PM         │
│ Season series: Saint Francis leads 1-0.        │
├────────────────────────────────────────────────┤
│ Attribution footer · bottom tab bar            │
└────────────────────────────────────────────────┘
```

Desktop is the same content in a 2fr/1fr grid: scoreboard + recap + head-to-head left,
details card right. `generateMetadata` gives it a real title
(*"Saint Francis 7, Homestead 0 — Sep 24, 2026"*) and `opengraph-image.tsx` renders that
same line score on the card, so a link pasted into a group text previews the score itself.

### 3.6 Teams index — `/teams`

```
PHONE 390px  —  /teams
┌────────────────────────────────────────────────┐
│ ← Teams                                   [◐] │ 44
├────────────────────────────────────────────────┤
│ ──── DE ANZA ────────────────── standings →   │ 28
│ ┌───────────┬───────────┬───────────┐          │
│ │   [CU]    │   [FR]    │   [HM] ▓  │          │
│ │ Cupertino │  Fremont  │ Homestead │          │ 3-up, 116px tiles
│ │  0-5-0    │  1-4-0    │  0-5-0    │          │
│ ├───────────┼───────────┼───────────┤          │
│ │   [LA]    │   [SF]    │   [SI]    │          │
│ │ Los Altos │St Francis │St Ignatius│          │
│ │  2-1-1    │  4-1-0    │  3-0-0    │          │
│ ├───────────┼───────────┼───────────┤          │
│ │   [VC]    │   [WX]    │           │          │
│ │Valley Chr.│  Wilcox   │           │          │
│ │  2-1-1    │    —      │           │          │
│ └───────────┴───────────┴───────────┘          │
├────────────────────────────────────────────────┤
│ ──── EL CAMINO ──────────────── standings →   │
│ … 8 tiles, same grid …                         │
└────────────────────────────────────────────────┘
```

Tiles are 116×116 with a 40px monogram, the school name at 13px/600 (two lines allowed), and
the league record in 13px mono. The whole tile is the link. 4-up at ≥768px, 8-up at ≥1120px.

### 3.7 Team page — `/teams/[slug]`

**Fold budget:** top bar 44 · `TeamIdentity` 84 · `StatTile` row 76 · `LAST` block 100 ·
`NEXT` block 104 = 408, leaving **196px** — the second stat-tile row (76) and the `FORM`
block (60) also land. The parent's three questions plus the season shape, no scrolling.

```
PHONE 390px  —  /teams/homestead
┌────────────────────────────────────────────────┐
│ ← Homestead                               [◐] │ 44
├────────────────────────────────────────────────┤
│ ┌────┐  Homestead  Mustangs                    │
│ │ HM │  De Anza · Cupertino, CA · 7th of 8     │ 84  monogram 56px
│ └────┘  [ ★ Pin this team ]                    │
├────────────────────────────────────────────────┤
│  0-5-0            1-7-0            L5          │
│  LEAGUE           OVERALL          STREAK      │ 76 StatTile ×3
├────────────────────────────────────────────────┤
│ ──── LAST · THU SEP 24 · LEAGUE ─────────────  │
│ (L)  Homestead 0   Saint Francis 7   FINAL  ⌄ │ 100
│ "Homestead lost their home conference game …"  │
├────────────────────────────────────────────────┤
│ ──── NEXT · TUE SEP 29 · 5:30 PM · LEAGUE ───  │
│ at Los Altos                                   │ 104
│ [ Directions ↗ ] [ Stream ↗ ] [ Tickets ↗ ]   │
├────────────────────────────────────────────────┤
│  0 / 24           −24              0.0         │
│  GOALS F / A      GOAL DIFF        GOALS/GAME  │ 76 StatTile ×3
├────────────────────────────────────────────────┤ ← fold ≈ 604 + FORM
│ ──── FORM · LEAGUE · OLDEST → NEWEST ────────  │
│ (L)(L)(L)(L)(L)      ▔▔▔ most recent           │ 60
├────────────────────────────────────────────────┤
│ ──── MARGIN BY LEAGUE GAME ──────────────────  │
│  ──────────────────────────────────  0         │
│   ▌  ▌   ▌  ▌  ▌  ?  ?  ?  ?  ?  ?  ?  ?  ?   │ 128 MarginStrip
│   ▌      ▌  ▌  ▌            −7 ← worst loss    │
│   H  A   H  A  H  A  H  A  H  A  H  A  H  A    │ 15 H/A/N glyph row
│  ▸ Show as table                               │ 28 <details> twin
├────────────────────────────────────────────────┤
│ ──── SPLITS ─────────────────────────────────  │
│  Home 0-3-0 · Away 0-2-0 · Neutral 0-0-0       │ 56
├────────────────────────────────────────────────┤
│ ──── WHO WE HAVEN'T BEATEN ──────────────────  │
│ Still to play: Los Altos (Sep 29), Valley      │ 80
│ Christian (Oct 6), Wilcox (Oct 13) …           │
├────────────────────────────────────────────────┤
│ ──── LEAGUE GAME LOG · 5 of 14 ──────────────  │
│ Sep  9 (L) 0–4  vs Fremont          FINAL   ⌄ │
│ Sep 12 (L) 0–6  at Cupertino        FINAL   ⌄ │ 52 each
│ Sep 17 (L) 0–5  at St. Ignatius     FINAL   ⌄ │
│ Sep 19 (L) 2–2  vs Los Altos   2 OT FINAL   ⌄ │
│ Sep 24 (L) 0–7  vs Saint Francis    FINAL   ⌄ │
│ Sep 29 ( )  —   at Los Altos      5:30 PM   ⌄ │
├────────────────────────────────────────────────┤
│ ──── NON-LEAGUE · 3 GAMES ───────────────────  │
│ Aug 21 (W) 2–1  vs Menlo School     FINAL   ⌄ │ 52 each — own eyebrow,
│ Aug 28 (L) 1–3  at Sacred Heart     FINAL   ⌄ │      never interleaved
│ Sep  4 (L) 0–2  vs Notre Dame       FINAL   ⌄ │
├────────────────────────────────────────────────┤
│ ──── ELSEWHERE ──────────────────────────────  │
│ MaxPreps: Homestead field hockey ↗              │ 80
│ SBLive/SI: Homestead ↗                          │
└────────────────────────────────────────────────┘
```

Non-league games sit under **their own eyebrow**, never interleaved with league games
(`editorial`), so `0-5-0 in league` is never contradicted by a `(W)` in the list beneath it.

Desktop is 3fr/2fr: identity + 5 stat tiles + `MarginStrip` + the two game logs on the left;
`NEXT`, `LAST`, `FORM`, `SPLITS` and `WHO WE HAVEN'T BEATEN` in a right rail that collapses
below 900px. Source order is the phone order.

### 3.8 Playoffs — `/playoffs`

Two modes on `snapshot.playoffs.seededAt`. Today, and for the next five weeks, mode 1 is live,
so it is built first.

```
PHONE 390px  —  /playoffs   (BEFORE Nov 2 — not seeded)
┌────────────────────────────────────────────────┐
│ ← CCS Playoffs                            [◐] │ 44
├────────────────────────────────────────────────┤
│ NOT SEEDED YET                                 │ 11px mono, --ink-3
│ The CCS seeding meeting is Mon Nov 2. The games │ 76
│ appear here as MaxPreps lists them.            │
├────────────────────────────────────────────────┤
│ ──── SCVAL's SHARE OF THE FIELD ─────────────  │
│ ▮▮▮▮▮▮▮░░░░░░░░░                    7 / 16     │ 88  BerthMeter, 8px tall
│ 7 of 16 CCS berths are automatic to SCVAL.      │
├────────────────────────────────────────────────┤
│ ┌──────────┬──────────┬──────────┐             │
│ │ SAT NOV 7│ WED NOV11│ SAT NOV14│             │ 84 3 StatTiles
│ │ QUARTERS │ SEMIS    │ FINAL    │             │
│ └──────────┴──────────┴──────────┘             │
├────────────────────────────────────────────────┤
│ ──── HOW IT WORKS ──────────────────────────   │
│ Single elimination. Two divisions of 8 teams —  │
│ 16 berths total. SCVAL receives 7 automatic     │ 120
│ berths. The rest are filled by the CCS seeding  │
│ committee. Official bracket ↗ (not yet posted)  │
├────────────────────────────────────────────────┤ ← fold ≈ 604
│ ──── PROJECTION · NOT OFFICIAL ──────────────  │
│ Ordered by league record through Sep 28 only.   │ 24 13px --ink-3
│ No probabilities — we have no model.            │
├──┬──────────────────────────┬──────────────────┤
│  │ TEAM                     │ STATUS           │ 30
├──┼──────────────────────────┼──────────────────┤
│1 │[LG] Los Gatos      5-0-0 │ In · auto berth  │ 48
│2 │[SI] St. Ignatius   3-0-0 │ In · auto berth  │ 48
│3 │[SF] Saint Francis  4-1-0 │ In · auto berth  │ 48
│4 │[MI] Mitty          4-1-0 │ In · auto berth  │ 48
│5 │[PR] Presentation   3-1-1 │ In · auto berth  │ 48
│6 │[LA] Los Altos      2-1-1 │ In · auto berth  │ 48
│7 │[VC] Valley Chr.    2-1-1 │ In · last auto   │ 48
├══┼══════════════════════════┼══════════════════┤ ← 2px rule = the 7th berth
│8 │[SG] Saratoga       2-2-1 │ Bubble · at-large│ 48
│9 │[PA] Palo Alto      2-3-0 │ Bubble · at-large│ 48
│10│[SC] Santa Clara    1-3-1 │ Out              │ 48
│… │                          │                  │
│16│[WX] Wilcox           —   │ Not ranked       │ 48
├──┴──────────────────────────┴──────────────────┤
│ The 2px rule marks the 7th automatic berth.     │
│ Every status is a written word — no color-only.  │ 56
│ Berths are assigned by the CCS committee.       │
└────────────────────────────────────────────────┘
```

```
PHONE 390px  —  /playoffs   (AFTER Nov 2 — seeded; vertical rounds, never a tree)
┌────────────────────────────────────────────────┐
│ [ Division I ]  [ Division II ]                │ 44 anchor tabs
│ ──── DIVISION I · QUARTERFINALS · SAT NOV 7 ─  │ 28
│ (W) 1 Los Gatos          4                     │
│     8 Santa Clara        0   FINAL          ⌄ │ 68 BracketGame = GameRow
│     4 Los Altos          2                     │
│ (W) 5 Saint Francis      3   FINAL          ⌄ │ 68
│ … 2 more …                                     │
│ ──── SEMIFINALS · WED NOV 11 ────────────────  │
│     1 Los Gatos                                │
│     5 Saint Francis    6:00 PM · Watsonville   │ 68
│ ──── FINAL · SAT NOV 14 ─────────────────────  │
│     TBD                                        │
│     TBD                1:00 PM · venue TBD     │ 68  never a blank box
│ ──── HOMESTEAD'S PATH ───────────────────────  │
│ Homestead is not in the CCS field.             │ 40  PathSummary (pinned)
└────────────────────────────────────────────────┘
```

Desktop (seeded) is a 3-column CSS grid; connectors are `::before`/`::after` elbows made of
1px borders. **No SVG, no library, no absolute positioning.** Phone is the same `rounds`
array as stacked `GameRow` groups — a horizontally scrolling tree on a 390px screen is a
usability failure and is not offered. **There is no greyed-out skeleton bracket before
Nov 2**: a skeleton bracket reads as real data (`editorial`).

**As built for the 2026 postseason (2026-10-29/30, §31 wins over the wireframes above).** The page opens each
region with "This week in the postseason" (§31.1). The not-seeded state's "Not seeded yet" sentence, the berth
meter, the key dates (each round with the CCS calendar's site words) and the projection tables stand; the
league intros and the home card footer are dated around the Mon Nov 2 meeting (§31.2). Seeded means a path to
draw (`paths.length > 0`), not `bracketPublished`: one path per proven CCS division under its own `h3` ("CCS
Division 1", "CCS Division 2"), seeds from `data/field-hockey/ccs-bracket-2026.json`, pairing cards ("Winner of 1 v 8", "TBD")
where MaxPreps lists no game yet, and each unplayed card's date, time, location and Tickets / NFHS stream pills
(§31.3); the anchor tabs and the "Homestead's path" block of the second wireframe were not built. The EAL card
lists the Super Regional's results (§31.6); the San Diego block lists the round dates and, once the owner file is
filled, draws the Section's published brackets (`#sds-bracket`, §31.5). `/playoffs/mcal` leads with a "Next" or
"Champion" block and reads the results in its seeds table (§31.4).

### 3.9 History — `/history/2025-26`

Two `StandingsTable`s in `variant="archive"` (final records only, no GD bars, no form — the
PDF has no game-level data), then the all-league awards as two `<dl>`s (First Team / Second
Team) and the overall award lines. Every award line names the player, then school · grade ·
position, the way the roster and `/leaders` print a player (the grade a word: "Senior"); a part no
source gives is left out. Credits `scval.com` beside the global attribution line,
because the two source PDFs are SCVAL's.

### 3.10 About — `/about`

Phone: one column of rule-and-kicker sections. Desktop: 3fr prose / 1fr sticky TOC.
Sections, in order, each with a stable anchor:

`#sources` — "Data from MaxPreps and SBLive/SI" with both deep links; the one sentence about
mascot images (amended 2026-10-13, §12.4: "each school is shown with its MaxPreps mascot, copied
to this site rather than hotlinked").
`#updates` — "Rebuilt twice daily by cron, about 10 PM and 7 AM Pacific
(.github/workflows/update-data.yml). A game that finished at 7pm Thursday appears that night if
its score is entered by about 10 PM, otherwise Friday morning. **Live scores are not
collected** — a game MaxPreps marks as in progress is shown as scheduled, with no score and no “live” label."
`#standings` — §11's eight rules, verbatim. Linked from every standings table footnote.
`#conventions` — the nine-row result-rendering table from §5.2, verbatim.
`#cross-check` — the published MaxPreps comparison log (§9), every mismatch with a deep link.
`#gaps` — Wilcox's absence from the De Anza source; the empty `NEUT` column; no player names.
`#corrections` — the forum's Data errors thread (`DATA_CORRECTIONS_URL`), what to include in a
report, and the advice to check the primary source and the cross-check log first.
`#a11y` — the contrast floor, the no-color-only rule, the keyboard model, and the statement
that the site stores nothing but a theme choice, a pinned team and the league the visitor chose
to see (§15), all locally.

---

## 4. Visual system

### 4.1 Color tokens — every value measured, none asserted

Four planes per mode. Every number below is output from
`contrast()` exported by the dataviz validator; the script that produces this table ships as
the Vitest test in §8.4, so a token edit that breaks a floor **fails `pnpm test`**
(`editorial`'s best idea, adopted as a gate). **[R-16]**

| Role | Token | Light | Dark | Measured |
|---|---|---|---|---|
| Page plane | `--sx-bg` | `#f6f7f8` | `#0b0d10` | body background |
| Card surface | `--sx-surface` | `#ffffff` | `#14171b` | the chart surface |
| Subtle plane | `--sx-surface-2` | `#f2f4f6` | `#1c2026` | table header, zebra, **row hover** |
| Chrome plane | `--sx-surface-3` | `#e6e9ec` | `#252a31` | chip track, disabled, active tab pill |
| Hairline | `--sx-border` | `#d9dde2` | `#2b3138` | 1.36 / 1.37 vs surface |
| Strong rule | `--sx-border-strong` | `#b9c0c8` | `#3d444d` | 1.84 / 1.83 — zero line, dividers |
| Primary ink | `--sx-text` | `#0e1116` | `#f2f5f8` | **18.91 / 16.43** surface · 17.15 / 14.95 s2 · 15.52 / 13.20 s3 |
| Secondary ink | `--sx-text-2` | `#4a5461` | `#aab4bf` | **7.69 / 8.55** · 6.97 / 7.78 · 6.31 / 6.87 |
| Muted ink | `--sx-text-3` | `#5d6874` | `#919ba5` | **5.68 / 6.37** · 5.15 / 5.79 · **4.66 / 5.11** — AA on all four planes |
| Accent | `--sx-accent` | `#1558b0` | `#4f95ee` | **6.87 / 5.88** · 6.24 / 5.35 |
| Accent ink | `--sx-accent-ink` | `#0f4a96` | `#9cc6f8` | **6.50 / 7.55** on accent wash |
| Accent wash | `--sx-accent-wash` | `#d4e1f3` | `#213043` | also the `BerthMeter` track — fill:track = **5.19 / 4.38** |
| **Win mark** | `--sx-win` | `#036a34` | `#179765` | **6.74 / 4.84** surface · 6.11 / 4.40 s2 |
| Win ink | `--sx-win-ink` | `#03562a` | `#5fd39c` | **6.67 / 7.49** on win wash |
| Win wash | `--sx-win-wash` | `#d5e3d8` | `#1c302a` | chip ground |
| **Loss mark** | `--sx-loss` | `#df6860` | `#e9523f` | **3.34 / 4.92** surface · 3.03 / 4.47 s2 · *2.74* / 3.95 s3 |
| Loss ink | `--sx-loss-ink` | `#a32f28` | `#ff9c8c` | **5.80 / 6.88** on loss wash |
| Loss wash | `--sx-loss-wash` | `#fde4e1` | `#3e2625` | chip ground |
| **Tie (hueless)** | `--sx-tie` | `#55606d` | `#8b959f` | **6.40 / 5.90** — no hue by design |
| Tie ink | `--sx-tie-ink` | `#414b56` | `#c3ccd6` | **6.71 / 8.28** on tie wash |
| Tie wash | `--sx-tie-wash` | `#dee0e3` | `#2b2f35` | |
| **Bar ink** | `--sx-bar` | `#4a5461` | `#aab4bf` | **7.69 / 8.55** — the *only* GD/margin mark color |
| Zero rule | `--sx-zero` | `#b9c0c8` | `#3d444d` | the diverging midpoint is a neutral gray, never a hue |
| Focus ring | `--sx-focus` | `#1558b0` | `#4f95ee` | = accent, 6.87 / 5.88 (≫ 3:1) |
| Selection | `--sx-select` | `#cbdaf0` | `#213043` | |

**The two lintable exclusions** (`editorial`'s idea — named, published, and asserted in the
test rather than left to reviewer memory):

1. **In light mode, the `--sx-loss` mark never sits on `--sx-surface-3`** (2.74, below the
   3:1 mark floor). `--sx-surface-3` is *chrome only* — chip tracks, disabled controls, the
   active tab-bar pill. Row hover/press is `--sx-surface-2`, where loss measures **3.03** and
   every other mark clears comfortably. Nothing on the site puts a result mark on plane 3.
2. **No token pair below AA is permitted for text at any size.** The weakest ink/plane pair in
   the whole system is `--sx-text-3` on `--sx-surface-3` at **4.66 light / 5.11 dark** — both
   clear 4.5:1, so there is no "decorative gray" on this site that quietly fails.

**Game states are not hues.** They are ink + a written label:

| State | Ink | Chip | Written label | Extra |
|---|---|---|---|---|
| `final` | `--sx-text` score, `--sx-text-3` label | `W`/`L`/`T` | `FINAL` | winner 600 / loser 400 |
| `scheduled` | `--sx-text-2` | none | the time, or `TIME TBA` | — |
| `unreported` | `--sx-text-3` | empty **outlined** chip | `SCORE NOT REPORTED` | "We'll update when MaxPreps posts it." |
| `cancelled` | `--sx-text-3` | neutral `⊘` chip | `CANCELLED` | the *time* gets `line-through`; names never do |
| `postponed` | `--sx-text-3` | neutral `↻` chip | `POSTPONED` | `→ new date` when known, else `→ TBD` |

**School colors are never a data encoding.** They appeared only inside `TeamMonogram`, which
enforced letter contrast at build time (§7.1); since 2026-10-13 the tile is the school's mascot
(§12.4) and no school color is drawn anywhere. Sixteen uncontrolled brand hues blow past both
the 8-slot categorical ceiling and the all-pairs cap of three, so they are decoration with a
guardrail. **Divisions get no hue either** (§6.4).

### 4.2 `app/globals.css` — ready to paste

```css
@import "tailwindcss";

/* The `dark:` variant follows the toggle AND the OS. Tokens carry the theme, so
   `dark:` should be rare — it is for the handful of non-color facts that differ
   (e.g. `dark:shadow-none`). */
@custom-variant dark {
  &:where([data-theme="dark"], [data-theme="dark"] *) { @slot; }
  @media (prefers-color-scheme: dark) {
    &:where(:root:not([data-theme="light"]), :root:not([data-theme="light"]) *) { @slot; }
  }
}

/* ── Light (default) ─────────────────────────────────────────────────────── */
:root {
  color-scheme: light;

  /* planes */
  --sx-bg:            #f6f7f8;
  --sx-surface:       #ffffff;
  --sx-surface-2:     #f2f4f6;   /* table header, zebra, ROW HOVER */
  --sx-surface-3:     #e6e9ec;   /* chrome only — never hosts a result mark (light) */
  --sx-border:        #d9dde2;
  --sx-border-strong: #b9c0c8;

  /* ink */
  --sx-text:          #0e1116;
  --sx-text-2:        #4a5461;
  --sx-text-3:        #5d6874;

  /* accent — links, focus, LIVE, the berth meter */
  --sx-accent:        #1558b0;
  --sx-accent-ink:    #0f4a96;
  --sx-accent-wash:   #d4e1f3;   /* doubles as the meter track */

  /* the two reserved data hues + the hueless third state */
  --sx-win:           #036a34;
  --sx-win-ink:       #03562a;
  --sx-win-wash:      #d5e3d8;
  --sx-loss:          #df6860;
  --sx-loss-ink:      #a32f28;
  --sx-loss-wash:     #fde4e1;
  --sx-tie:           #55606d;
  --sx-tie-ink:       #414b56;
  --sx-tie-wash:      #dee0e3;

  /* data-viz: ONE ink for every bar on the site, and a neutral zero */
  --sx-bar:           #4a5461;
  --sx-zero:          #b9c0c8;

  --sx-focus:         #1558b0;
  --sx-select:        #cbdaf0;

  /* radii */
  --sx-r-tag: 4px;
  --sx-r-chip: 6px;
  --sx-r-card: 10px;
  --sx-r-card-lg: 14px;

  /* the only two shadows in the system */
  --sx-shadow-sticky: 0 1px 0 var(--sx-border);
  --sx-shadow-raised: 0 1px 2px rgb(14 17 22 / 0.05), 0 2px 12px rgb(14 17 22 / 0.05);

  /* motion */
  --sx-dur-tap: 120ms;
  --sx-dur-ui: 200ms;
  --sx-ease: cubic-bezier(0.2, 0, 0.2, 1);
}

/* ── Dark, under the OS setting when no data-theme is stamped ────────────── */
@media (prefers-color-scheme: dark) {
  :root:where(:not([data-theme="light"])) {
    color-scheme: dark;
    --sx-bg:            #0b0d10;
    --sx-surface:       #14171b;
    --sx-surface-2:     #1c2026;
    --sx-surface-3:     #252a31;
    --sx-border:        #2b3138;
    --sx-border-strong: #3d444d;
    --sx-text:          #f2f5f8;
    --sx-text-2:        #aab4bf;
    --sx-text-3:        #919ba5;
    --sx-accent:        #4f95ee;
    --sx-accent-ink:    #9cc6f8;
    --sx-accent-wash:   #213043;
    --sx-win:           #179765;
    --sx-win-ink:       #5fd39c;
    --sx-win-wash:      #1c302a;
    --sx-loss:          #e9523f;
    --sx-loss-ink:      #ff9c8c;
    --sx-loss-wash:     #3e2625;
    --sx-tie:           #8b959f;
    --sx-tie-ink:       #c3ccd6;
    --sx-tie-wash:      #2b2f35;
    --sx-bar:           #aab4bf;
    --sx-zero:          #3d444d;
    --sx-focus:         #4f95ee;
    --sx-select:        #213043;
    /* shadows do not read on #0b0d10 — the hairline does the work */
    --sx-shadow-raised: none;
  }
}

/* ── Dark, under the explicit toggle (wins over the OS in both directions) ── */
:root[data-theme="dark"] {
  color-scheme: dark;
  --sx-bg:            #0b0d10;
  --sx-surface:       #14171b;
  --sx-surface-2:     #1c2026;
  --sx-surface-3:     #252a31;
  --sx-border:        #2b3138;
  --sx-border-strong: #3d444d;
  --sx-text:          #f2f5f8;
  --sx-text-2:        #aab4bf;
  --sx-text-3:        #919ba5;
  --sx-accent:        #4f95ee;
  --sx-accent-ink:    #9cc6f8;
  --sx-accent-wash:   #213043;
  --sx-win:           #179765;
  --sx-win-ink:       #5fd39c;
  --sx-win-wash:      #1c302a;
  --sx-loss:          #e9523f;
  --sx-loss-ink:      #ff9c8c;
  --sx-loss-wash:     #3e2625;
  --sx-tie:           #8b959f;
  --sx-tie-ink:       #c3ccd6;
  --sx-tie-wash:      #2b2f35;
  --sx-bar:           #aab4bf;
  --sx-zero:          #3d444d;
  --sx-focus:         #4f95ee;
  --sx-select:        #213043;
  --sx-shadow-raised: none;
}

/* ── Tailwind theme. `inline` is required: the utilities must resolve the
      var() at use-site so the dark overrides above take effect. ─────────── */
@theme inline {
  /* fonts — the variables come from next/font in layout.tsx */
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);

  /* colors → bg-surface, text-ink-2, border-hairline, bg-win, fill-bar, … */
  --color-bg:           var(--sx-bg);
  --color-surface:      var(--sx-surface);
  --color-surface-2:    var(--sx-surface-2);
  --color-surface-3:    var(--sx-surface-3);
  --color-hairline:     var(--sx-border);
  --color-rule:         var(--sx-border-strong);
  --color-ink:          var(--sx-text);
  --color-ink-2:        var(--sx-text-2);
  --color-ink-3:        var(--sx-text-3);
  --color-accent:       var(--sx-accent);
  --color-accent-ink:   var(--sx-accent-ink);
  --color-accent-wash:  var(--sx-accent-wash);
  --color-win:          var(--sx-win);
  --color-win-ink:      var(--sx-win-ink);
  --color-win-wash:     var(--sx-win-wash);
  --color-loss:         var(--sx-loss);
  --color-loss-ink:     var(--sx-loss-ink);
  --color-loss-wash:    var(--sx-loss-wash);
  --color-tie:          var(--sx-tie);
  --color-tie-ink:      var(--sx-tie-ink);
  --color-tie-wash:     var(--sx-tie-wash);
  --color-bar:          var(--sx-bar);
  --color-zero:         var(--sx-zero);

  /* type scale — 8 steps, two of them fluid. No three steps inside 2px. */
  --text-kicker: 0.6875rem;                    /* 11 — mono caps, the kicker voice */
  --text-kicker--line-height: 1;
  --text-kicker--letter-spacing: 0.10em;
  --text-kicker--font-weight: 600;

  --text-micro: 0.75rem;                       /* 12 — tab labels, chip letters */
  --text-micro--line-height: 1rem;
  --text-micro--font-weight: 500;

  --text-meta: 0.8125rem;                      /* 13 — timestamps, footnotes, recaps, cells */
  --text-meta--line-height: 1.125rem;

  --text-body: 0.9375rem;                      /* 15 — default reading size, team names */
  --text-body--line-height: 1.375rem;

  --text-lead: 1.0625rem;                      /* 17 — the next-game line, card leads */
  --text-lead--line-height: 1.5rem;
  --text-lead--font-weight: 600;

  --text-score: 1.25rem;                       /* 20 — mono tabular scores in lists */
  --text-score--line-height: 1.5rem;
  --text-score--font-weight: 600;

  --text-h1: clamp(1.375rem, 1.1rem + 1.1vw, 1.75rem);    /* 22 → 28 */
  --text-h1--line-height: 1.15;
  --text-h1--letter-spacing: -0.02em;
  --text-h1--font-weight: 600;

  --text-figure: clamp(1.75rem, 1.4rem + 1.6vw, 2.5rem);  /* 28 → 40 — stat values */
  --text-figure--line-height: 1;
  --text-figure--letter-spacing: -0.02em;
  --text-figure--font-weight: 600;

  /* named layout constants used in the fold arithmetic of §3 */
  --spacing-gutter:    1rem;      /* 16px phone side gutter */
  --spacing-gutter-lg: 1.5rem;    /* 24px desktop */
  --spacing-topbar:    2.75rem;   /* 44px phone */
  --spacing-topbar-lg: 3.5rem;    /* 56px desktop */
  --spacing-tabbar:    3.5rem;    /* 56px */
  --spacing-row:       3.75rem;   /* 60px two-line standings row */
  --spacing-gamerow:   4.25rem;   /* 68px game row */

  --radius-tag:     var(--sx-r-tag);
  --radius-chip:    var(--sx-r-chip);
  --radius-card:    var(--sx-r-card);
  --radius-card-lg: var(--sx-r-card-lg);

  --shadow-sticky: var(--sx-shadow-sticky);
  --shadow-raised: var(--sx-shadow-raised);

  --ease-sx: var(--sx-ease);
}

@layer base {
  html { -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }

  body {
    background: var(--sx-bg);
    color: var(--sx-text);
    font-family: var(--font-sans), ui-sans-serif, system-ui, sans-serif;
    font-size: 0.9375rem;
    line-height: 1.375rem;
    font-synthesis-weight: none;
    -webkit-font-smoothing: antialiased;
    /* room for the fixed bottom tab bar + the notch */
    padding-bottom: calc(var(--spacing-tabbar) + env(safe-area-inset-bottom));
  }
  @media (min-width: 768px) { body { padding-bottom: 0; } }

  /* Mono is the voice of facts; Sans is the voice of names and prose. Nothing else. */
  .sx-num {                     /* digits that stack in a column */
    font-family: var(--font-mono), ui-monospace, monospace;
    font-variant-numeric: tabular-nums;
  }
  .sx-figure {                  /* large standalone numbers — never tabular */
    font-family: var(--font-sans), ui-sans-serif, system-ui, sans-serif;
    font-variant-numeric: proportional-nums;
  }

  /* The signature move: a 1px rule with an 11px mono kicker sitting on it. */
  .sx-kicker {
    display: flex; align-items: center; gap: 0.75rem;
    font-family: var(--font-mono), ui-monospace, monospace;
    font-size: var(--text-kicker); font-weight: 600;
    letter-spacing: 0.10em; text-transform: uppercase;
    color: var(--sx-text-3);
    border-top: 1px solid var(--sx-border);
    padding-top: 0.5rem; margin-bottom: 0.5rem;
    min-height: 1.75rem;
  }
  .sx-kicker > .sx-kicker-rule { flex: 1 1 auto; height: 1px; background: var(--sx-border); }
  .sx-kicker > a { margin-left: auto; color: var(--sx-accent); }

  /* Long lists stay in the HTML without costing layout on first paint. */
  .sx-dategroup { content-visibility: auto; contain-intrinsic-size: auto 480px; }

  ::selection { background: var(--sx-select); }

  :where(a, button, input, select, summary, [role="tab"], [tabindex]):focus-visible {
    outline: 2px solid var(--sx-focus);
    outline-offset: 2px;
    border-radius: var(--sx-r-tag);
  }

  @media (prefers-reduced-motion: reduce) {
    html { scroll-behavior: auto; }
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }

  @media (forced-colors: active) {
    /* Hue is gone. The letter, the written label and the bar's side of the zero
       rule already carry every meaning, so nothing needs a fallback channel. */
    .sx-chip { forced-color-adjust: none; border: 1px solid CanvasText;
               background: Canvas; color: CanvasText; }
    .sx-bar  { forced-color-adjust: none; background: CanvasText; }
    .sx-zero { forced-color-adjust: none; background: CanvasText; }
  }
}
```

### 4.3 Type scale in practice

| Token | px / line-height | Weight | Family | Used for |
|---|---|---|---|---|
| `text-kicker` | 11 / 1, `+0.10em`, caps | 600 | **Mono** | every section kicker, `FINAL`, `NL`, `OT`, column heads, tags |
| `text-micro` | 12 / 16 | 500 | Sans | chip letters, bottom-tab labels |
| `text-meta` | 13 / 18 | 400 | Sans | timestamps, footnotes, recaps, dense table cells |
| `text-body` | 15 / 22 | 400 / 600 | Sans | default prose, team names in rows |
| `text-lead` | 17 / 24 | 600 | Sans | the next-game line, card leads |
| `text-score` | 20 / 24 | 600 | **Mono, tabular** | scores in every list |
| `text-h1` | clamp 22 → 28 | 600 | Sans | page titles |
| `text-figure` | clamp 28 → 40 | 600 | Sans, **proportional** | stat-tile values; **one per view** at the top of the clamp |

**The typographic rule, in one sentence:** *Mono is the voice of facts, Sans is the voice of
names and prose, and nothing else.* Mono + `tabular-nums` only where digits stack vertically
— scores in a list, standings columns, axis ticks, game-log dates. Large standalone numbers
use Sans with **proportional** figures, because `tabular-nums` makes `−24` look loose at
40px. Headlines cap at an **18-character measure**; prose caps at **62ch**. Never a serif or
display face anywhere.

### 4.4 Spacing, radii, borders, shadows, motion

- **Spacing:** 4px base. Canonical steps 2 · 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64. Phone side
  gutter 16px, desktop 24px, content max-width 1120px. Vertical rhythm: 8 inside a row,
  12 between rows, 32 between kicker sections on phone, 48 on desktop.
- **Tap targets:** 44×44 minimum, never overlapping. Standings row **60px** (the whole
  two-line row is one block-level `<a>`; its hit area is exactly the row). Game row 68px.
  Chip links 40px tall with 8px gaps. Bottom tab items 78×56.
- **Radii:** tag 4 · chip 6 · card 10 (phone) / 14 (desktop) · pill 999. **Tables and
  full-bleed phone lists have no radius** — they run edge to edge, buying 32px of width back
  at 390px.
- **Borders:** one hairline, `1px solid var(--sx-border)`. Rows are separated by
  `border-bottom` only; never a box per row. The zero line in a diverging bar is
  `--sx-zero`, **solid, never dashed**. Non-league games get a 2px left border in
  `--sx-border-strong` **plus** the `NL` tag — a shape-and-word cue, not a hue.
- **Shadows:** two, neither decorative. `--sx-shadow-sticky` (a 1px hairline) on the sticky
  bar, scrolled or not, and `--sx-shadow-raised` under cards. The bar never swaps to the raised
  shadow: `data-sticky="scrolled"`, like the `.sx-on-fill` and `.sx-sticky-head` focus hooks,
  was not adopted, and globals.css carries none of them. Dark mode sets
  `--sx-shadow-raised: none` and leans on the border. **Neither token is self-referential**
  — each is a literal value in `:root`, aliased once into `@theme inline`. **[R-17]**
- **Motion:** 120ms tap feedback (`background-color` → `--sx-surface-2`), 200ms for the theme
  swap and `<details>` disclosure. Nothing else animates. No page
  transitions; no skeleton flash — a re-filter holds the previous render at `opacity: .6`.
  All of it collapses under `prefers-reduced-motion: reduce`.
- **Focus:** `:focus-visible` only — 2px `--sx-focus`, 2px offset, 4px radius, on links,
  buttons, inputs (the team finder's search field), selects, summaries, tabs and `[tabindex]`;
  inside a `.sx-flush` card (`overflow: clip`) the ring is drawn inset (`outline-offset: -2px`) so the
  clip cannot eat it (globals.css). No table header cell is focusable, so the `editorial` inset
  ring on sticky heads was dropped with the unused `.sx-sticky-head` hook. Accent-vs-surface is
  6.87 light / 5.88 dark, far past 3:1.
- **Print:** one unlayered `@media print` block at the end of globals.css. Paper is always light
  (the light token values, copied, for `:root` and `:root[data-theme="dark"]`; a white body), so a
  dark-theme reader never prints pale ink on white. The chrome (`.sx-chrome-top`,
  `.sx-chrome-bottom`), every `.sx-js-only` control, the league chip rows, the report line and the
  jump pills (`.sx-print-hide`, `.sx-jump`) are hidden; nothing is sticky; rows, small cards and
  insets avoid a page break inside.

---

## 5. Domain contract and result rendering

### 5.1 Shared types — the contract the whole UI is written against

`src/model/`. These are also the Zod schema's output types, so the cron fails loudly rather
than shipping a fake scoreline (`data-dense`'s best structural idea).

```ts
export type Division = 'de-anza' | 'el-camino';
export type TeamSlug =
  | 'cupertino' | 'fremont' | 'homestead' | 'los-altos' | 'saint-francis'
  | 'st-ignatius' | 'valley-christian' | 'wilcox'
  | 'los-gatos' | 'lynbrook' | 'mitty' | 'monta-vista'
  | 'palo-alto' | 'presentation' | 'santa-clara' | 'saratoga';

export type GameStatus =
  | 'scheduled'
  | 'in_progress'      // possible in the feed; always rendered as a scheduled window
  | 'final'
  | 'unreported'       // played, no score published — NEVER 0-0
  | 'cancelled'
  | 'postponed';

export type Outcome  = 'W' | 'L' | 'T';                      // only when status === 'final'
export type Decider  = 'REG' | 'OT' | '2OT' | 'SO' | 'FORFEIT';
export interface Record3 { w: number; l: number; t: number }

/** A non-SCVAL opponent has a name and nothing else: no monogram fill, no link. */
export type TeamRef = { kind: 'league'; slug: TeamSlug } | { kind: 'outside'; name: string };

export interface Team {
  slug: TeamSlug;
  name: string;          // "Saint Francis"
  short: string;         // "St Francis"  — desktop table
  abbr: string;          // "SF"          — monogram, hand-assigned, unique-asserted
  mascot: string; city: string; division: Division;
  colors: { primary: string; secondary: string; onPrimary: '#0e1116' | '#ffffff' };
  league: Record3; overall: Record3;
  home: Record3; away: Record3; neutral: Record3;
  goalsFor: number | null;      // a real 0 is 0; null means nothing reported
  goalsAgainst: number | null;
  streak: { kind: Outcome; n: number } | null;
  links: { maxpreps: string; sblive: string };
  hasReportedResults: boolean;  // false ⇒ rank null, sorted last, every cell an em dash
}

export interface Game {
  id: string;                    // "2026-09-24-homestead-saint-francis"
  date: string;                  // ISO date, America/Los_Angeles
  time: string | null;           // null ⇒ TIME TBA
  site: 'home' | 'away' | 'neutral';
  home: TeamRef; away: TeamRef;
  homeScore: number | null;      // null, never coerced to 0
  awayScore: number | null;
  status: GameStatus;
  decider: Decider | null;       // null unless status === 'final'
  shootout: { home: number; away: number } | null;
  forfeitBy: 'home' | 'away' | null;
  isLeague: boolean;
  venue: { name: string; address?: string } | null;   // address lazy
  streamUrl: string | null; ticketUrl: string | null; boxScoreUrl: string | null;
  note: string | null;           // "Cancelled — poor air quality"
}

export interface Snapshot {
  generatedAt: string;           // ISO instant
  teams: Team[];                 // ALWAYS 16 — built from the repo constant, left-joined
  games: Game[];
  playoffs: { seededAt: string | null; autoBerths: 7; totalBerths: 16;
              seedingDate: string; dates: { qf: string; sf: string; final: string };
              rounds: BracketRound[] };
  crossCheck: { slug: TeamSlug; field: string; ours: string; theirs: string; url: string }[];
}
```

**Zod invariants that fail the cron rather than the reader** (`src/domain/snapshot/snapshot-schema.ts`):

```ts
// 1. A final game must have two numbers.
.refine(g => g.status !== 'final' || (g.homeScore !== null && g.awayScore !== null),
        'final game with a null score')
// 2. A non-final game must have no numbers.
.refine(g => g.status === 'final' || (g.homeScore === null && g.awayScore === null),
        'non-final game carrying a score')
// 3. A decider exists only on a final.
.refine(g => (g.decider !== null) === (g.status === 'final'), 'decider/status mismatch')
// 4. Shootout data only with decider === 'SO'.
.refine(g => (g.shootout !== null) === (g.decider === 'SO'), 'shootout/decider mismatch')
// 5. Exactly 16 teams, slugs matching TEAMS, abbrs unique.
.refine(s => s.teams.length === 16 && new Set(s.teams.map(t => t.abbr)).size === 16)
```

### 5.2 `renderScore` — the single place the never-0-0 rule lives

One pure function. Every score on the site goes through it; nothing else reads
`homeScore`/`awayScore` directly. Grafted from `data-dense`, with `editorial`'s
winner-by-weight channel folded in.

```ts
export type ScoreView =
  | { kind: 'final'; home: number; away: number; outcome: Outcome;   // outcome vs `home`
      decider: Decider; shootout: { home: number; away: number } | null }
  | { kind: 'scheduled'; time: string | null }     // time === null ⇒ TIME TBA
  | { kind: 'unreported' }
  | { kind: 'cancelled'; note: string | null }
  | { kind: 'postponed'; newDate: string | null };

export function renderScore(g: Game): ScoreView {
  if (g.status === 'cancelled')  return { kind: 'cancelled', note: g.note };
  if (g.status === 'postponed')  return { kind: 'postponed', newDate: null };
  if (g.status === 'unreported') return { kind: 'unreported' };
  // in_progress falls through: a once- or twice-daily snapshot cannot keep a LIVE label true
  if (g.status !== 'final' || g.homeScore === null || g.awayScore === null)
    return { kind: 'scheduled', time: g.time };
  const outcome: Outcome =
    g.decider === 'SO' && g.shootout
      ? (g.shootout.home > g.shootout.away ? 'W' : 'L')
      : g.homeScore > g.awayScore ? 'W' : g.homeScore < g.awayScore ? 'L' : 'T';
  return { kind: 'final', home: g.homeScore, away: g.awayScore,
           outcome, decider: g.decider ?? 'REG', shootout: g.shootout };
}
```

**The nine-row rendering table. No gaps, no exceptions.**

| Case | Score slot | Written label | Chip | Row treatment | Counts in standings |
|---|---|---|---|---|---|
| **Final, regulation** | `7` / `0` — **winner 600 wt in `--sx-text`, loser 400 wt in `--sx-text-2`** | `FINAL` | `W`/`L` on each side; `T` on both when drawn | winner's line also gets a 3px `--sx-win` left rule | yes |
| **Final, `0-0` draw** | `0` / `0` — rendered **only** when `status === 'final'` and both scores are literally `0` | `FINAL` | `T` on both | both lines 400 wt | yes, as T |
| **Final, OT** | `2 – 2` then `2 OT` as a mono superscript tag | `FINAL` + `OT` | `W`/`L` as normal | — | yes; an OT win is a win |
| **Final, shootout** | `1 – 1` then `(4–3 SO)` in `--sx-text-3` mono | `FINAL` + `SO` | `W`/`L` **from the shootout** | — | yes, as a win; the *goal* score stays 1-1 so GF/GA stay right |
| **Forfeit** | `1 – 0` then an `F` tag and a `†` | `FINAL` + `FORFEIT` | `W`/`L` | recap names the forfeiting side | **W-L-T yes; GF/GA/GD no**, and excluded from `MarginStrip`; `†` footnote under every total that excludes it |
| **Scheduled** | **no score cells at all** — the time takes the column in `--sx-text-2`, or `TIME TBA` | the time / `TIME TBA` | none | `vs`/`at` + venue; stream and ticket chips when present | no |
| **In progress** | rendered exactly as **Scheduled** — no `LIVE` label, which a once- or twice-daily snapshot cannot keep true | the time / `TIME TBA` | none | as Scheduled | no |
| **Score not reported** | `—` / `—` (em dash, `--sx-text-3`, `aria-label="score not reported"`) | `SCORE NOT REPORTED` | **empty outlined** chip — never a `T` | body line "We'll update when MaxPreps posts it." | **no**, and excluded from GF/GA/GD/streak/form/MarginStrip |
| **Cancelled** | no score cells; the two teams joined by `vs` | `CANCELLED` | neutral `⊘` | the **time** gets `line-through`; the names stay `--sx-text-2` and are never faded below contrast; `note` shown if present | no; removed from "games remaining" too |
| **Postponed** | no score cells | `POSTPONED` + `→ NOV 2` if known, else `→ TBD` | neutral `↻` | links to the new date when it exists | no |
| **Non-league** | identical to the above | extra `NL` mono tag | as above | 2px `--sx-border-strong` left rule; in team-page lists, grouped under a `NON-LEAGUE` eyebrow, never interleaved. A non-SCVAL opponent renders as plain text — **no monogram fill, no link** | league table no; overall record yes |

### 5.3 `0` is not `null`, and they must be told apart at 13px

Three teams in the live payload have a genuine league GF of `0` (§2). So the constraint is a
*discrimination* problem:

- A real **`0`** renders as the mono glyph `0` in **`--sx-text`** — full-strength ink.
- A **`null`** renders as an em dash **`—`** in **`--sx-text-3`**, `aria-hidden` on the glyph
  with the visually-hidden words "not reported".
- **No cell is ever blank and no cell ever coerces.** The type is `number | null` with no
  default anywhere in the pipeline.
- The standings footnote says it out loud — *"A real 0 shows as 0; a score we don't have
  shows as —"* — because a reader who sees `0 GF` will otherwise file a bug.
- CI asserts that **no route renders the string `0-0` or `0 – 0` for a game whose status is
  not `final`** (§10.9).

### 5.4 League vs non-league

Marking the majority is noise, so **league games carry no tag** in a league context.
Non-league games carry three redundant cues, none of them a hue:

1. The mono word `NL` (`NON-LEAGUE` where there is room) in `--sx-text-3`.
2. A **2px `--sx-border-strong` left rule** on the row.
3. In `MarginStrip`, an **outline column** — 1.5px stroke, no fill — a *shape* difference
   (`data-dense`). Never a second hue and never a lighter step. **[R-14]**

Non-league games are excluded from the league table **by construction** (the aggregate
iterates `games.filter(g => g.isLeague && g.status === 'final')`), and included in the
overall record. On a team page they sit under their own eyebrow.

### 5.5 Form strips

Last **5** league results everywhere — phone, desktop, home mini-table, team page. No
context shows a different window. **[R-7]**

- Oldest → newest, left to right, with the direction stated **in words** once per page.
- Each chip is a `ResultChip` with the **letter** `W`/`L`/`T` as the primary encoding, a wash
  ground, a 1px ring, and ink that clears AA on its own wash (6.67 / 5.80 / 6.71 light;
  7.49 / 6.88 / 8.28 dark). A **2px surface gap** separates chips — the gap does the
  separating, never a stroke around each chip.
- The newest chip carries a 2px `--sx-text` underline plus the visually-hidden words
  "most recent".
- **`unreported` and `cancelled` games are skipped, not shown as dots** — the strip is a
  record of results, and a placeholder square would read as a result.
- Fewer than 5 league games: render only what exists, no placeholder squares. **Zero games:
  render the words `no results` in `--sx-text-3`,** not an empty row of boxes.
- One `aria-label` sentence for the whole strip: *"Last 5 league games: loss, loss, loss,
  loss, loss."* — never five separate letters.
- A caption notes the excluded games: `+ 3 non-league`.

### 5.6 Goal differential — a hueless ink bar  **[R-1]**

**Decision: the GD bar carries no hue at all.** `editorial`'s argument is airtight and both
judges endorsed it: a bar has no adjacent letter to lean on, so a hued bar makes the CVD
failure load-bearing; and a blue↔red diverging pair would mean *blue = good* on a page where
*green = win* — two contradictory polarity languages in one table. §6.3 shows the hued
alternatives hard-failing the validator.

- **One ink**, `--sx-bar` (`#4a5461` light, 7.69:1 on the card; `#aab4bf` dark, 8.55:1).
- **Polarity is position** relative to a shared 1px `--sx-zero` rule that runs the full
  column height: positive extends right, negative extends left. Pre-attentive, non-color,
  fully grayscale-safe, and correct in `forced-colors` with no fallback path.
- **The signed numeral is always printed** adjacent (`+30`, `−24`, mono tabular). This is a
  table cell, so the *value is the content* and the bar is the redundant encoding. The bar
  itself is `aria-hidden`.
- **Domain is per division**, computed at build as `max(|gd|)` over that division's teams —
  De Anza **30**, El Camino **43** on the reference snapshot. A single shared domain of 43
  would squash Saint Francis's `+30` to 70% of track and every other De Anza bar
  proportionally, making the page's main event the less readable of the two tables. **The
  domain is printed in each table's footnote** and the footnote says the two tables are not
  comparable to each other, so the per-division scale is disclosed rather than assumed.
  **[R-2]**
- **Marks:** 8px thick on phone, 10px on desktop (well under the 24px cap); 4px rounded
  **outer** data-end, **square at the zero baseline**; 2px surface gap from the adjacent
  cell's content; no stroke around the bar.
- **`gd === 0`** renders a 2px square tick on the zero rule plus the numeral `0` — never an
  invisible zero-width bar.
- **`gd === null`** renders a `·` on the zero rule and `—` in the numeral slot. Never `0`.
- **Color never follows rank.** Re-sorting or filtering the table never repaints anything,
  because there is nothing hued to repaint.

### 5.7 `MarginStrip` — the second and last chart

Same language rotated to columns. One series → **no legend box**; the kicker
`MARGIN BY LEAGUE GAME` names it. A 2-item key *does* appear for the fill-vs-outline
non-league distinction, because that is a second encoding, not a second series.

**Geometry, computed for the 358px phone content box** (`phone-first` skipped this
arithmetic; here it is): a 14-slot league season. Left value gutter 40px leaves a 318px
track. 14 columns × **18px** + 13 × **2px** gaps = 252 + 26 = **278 ≤ 318**, with 40px spare
for the extreme labels. Columns are 18px — under the 24px cap — and each column's hit area is
18 + 6 padding each side = **30px ≥ 24px minimum**. Height: 56px above the zero rule + 1px
rule + 56px below + 15px glyph row = **128px**, which includes the axis band, so the
container never gets a nested scrollbar. Desktop: 24px columns, 4px gaps, 200px tall.

- y = **goal margin** (goals for − against) on **one** symmetric axis, clamped to the team's
  own range. There is no second axis; goals for and goals against live in the table twin.
- x = **game order**, not a time scale — the August non-league block would otherwise
  compress to nothing.
- **Unplayed games get a `?` tick on the axis with no column**, and the axis continues to
  game 14, so the reader sees how much season is left (`data-dense`). **[R-14]**
- **An `H`/`A`/`N` glyph row** sits under the axis. Home/away/neutral is never a color.
- **Exactly three direct labels:** the best margin, the worst margin, and the most recent.
  Everything else is in the tooltip and the table.
- **Tooltip on hover and keyboard focus, with zero JavaScript.** Each column is an `<a>` to
  `/game/[id]`; the tooltip is a sibling `<span>` revealed by CSS `:hover` / `:focus-visible`
  on the wrapper. It never gates a value. **[R-18]**
- **A `▸ Show as table` `<details>` sits immediately below** holding the same numbers as a
  real `<table>`. This is the relief channel and it is always present, never a fallback.
- Ties render as a 2px tick on the zero rule. **Forfeits are excluded entirely** (they have
  no goal margin), and the caption says so.

### 5.8 The result sentence

The recap is auto-generated, not editorial, so it gets no prominence: 13px `--sx-text-2`,
clamped to 2 lines, below the hairline, and suppressed entirely in dense team-page tables.

It is the site's own sentence (`resultSentence`, src/site/shared/games/describe-game.ts), written from
the score, the venue and the site's own classification, never MaxPreps' recap, which the
pipeline no longer stores. MaxPreps wrote from the away side, so half its sentences opened on
the loser, and its "conference" / "non-conference" was its own league flag, which the
membership rule overrides. The sentence is always winner first:

- `<winner> won their home|away|neutral-site <context> against <loser> 3–1.`, the context
  being the site's own (`De Anza Division league game`, `MCAL semifinal game`, `CCS playoff
  game`, `non-league game`), plus ` in overtime` or ` by forfeit` where they apply;
- a tie leads with the home team: `<home> tied their home <context> against <away> 1–1.`;
- a shootout win with no tally says so in the section's words (`on 1 v 1s after a 1–1 tie`);
  where the section's shootouts are unverified it says only that MaxPreps credits the win.

Because the sentence restates the score, the recap is never the only place a score appears,
and its absence is never an empty state.

---

## 6. Data-viz decisions

### 6.1 Form: what is a table, what is a tile, what is a chart

Per the form heuristic, the answer is *usually not a chart*, and on this site it almost never
is.

| Thing | Form | Why |
|---|---|---|
| League standings | **Table** — 4 visual columns on phone in 2 lines, 13 on desktop | Eight teams × ten measures. "More than ~7 classes that all carry meaning → a table." A chart of this is a worse table. |
| Record, GF/GA, streak, goals per game | **StatTile row** | "A handful of headline numbers → a KPI row of stat tiles." A grouped bar chart of a team's own five numbers is the textbook mistake. |
| The team-page record | **One `text-figure` value** per tile, max one at the top of the clamp per view | The single number a page leads with. |
| Last night's results | **Rows** | Scores are text. There is no magnitude question. |
| Form (last 5) | **Chip strip with letters** | Five ordered categorical states, each carrying a letter. A micro-table, not a chart. |
| **Goal differential** | **Diverging bar column, hueless ink** ✅ | Polarity against a baseline, one row per team, one scale per table. Comparing sixteen signed integers down a column is slow; comparing bar lengths is instant. |
| **Margin by game** | **Diverging column micro-chart, hueless ink** ✅ | The one genuine change-over-time question a parent asks: "are the losses getting closer?" One series, signed, ≤14 points. |
| SCVAL's share of the CCS field | **Meter** | "A single ratio against a limit → a meter." `7 / 16` printed, accent fill on an accent-wash track. Not a pie of two slices. |
| Playoff projection | **Table with written status words** | A categorical outcome per team, and we have no probability model. |
| Playoff bracket | **CSS-grid tree** | A diagram, not a chart. |

**Two charts ship. That is the entire data-viz surface area.**

### 6.2 Rejected charts, and why

- **Standings position over time (bump chart).** Eight lines that cross constantly. Crossing
  lines are an all-pairs form in practice, and the documented all-pairs cap is **three**
  series. Eight cannot be fixed by re-ordering or re-stepping; the answer is fewer series or
  facets, and neither tells the story. Cut.
- **Goals for vs goals against, two axes.** A dual-axis chart is the #1 charting mistake —
  the alignment of two scales invents a correlation. Even on one axis (both are goals) a
  two-line chart of a 5-game sample is noise. Both numbers are already stat tiles and their
  difference is the GD bar. **Explicitly banned by the brief.** Cut.
- **Scatter of GF vs GA, one dot per team.** Scatter is an all-pairs form: 16 teams need 16
  distinguishable hues against a cap of three. Cut.
- **Pie/donut of home vs away.** A 2-slice pie is a stat tile with extra steps. Rendered as
  `Home 0-3-0 · Away 0-2-0 · Neutral 0-0-0`. Cut.
- **Heatmap of the 8×8 division round-robin.** Genuinely a grid-magnitude problem, but a
  parent on a sideline does not have an 8×8 question and each cell would be 40px at 390px.
  Reconsider as a desktop-only extra *after* launch; never phone. Cut for v1. **[R-11]**
- **Any sparkline in a stat tile.** A 14-game season has no trend shape worth 12 points, and
  `MarginStrip` covers it honestly. `data-dense` argued this and then shipped one anyway;
  we don't. **[R-13]**
- **Playoff-berth probability bars.** *Nothing.* We have no probability model. A bar chart of
  invented percentages is the worst anti-pattern on this list. The `BerthMeter` shows the one
  real ratio (`7 / 16`) and the projection table shows ordered **words**.
- **Remaining-schedule-strength bars, and a `PTS` 3-1-0 column.** Coach tools, and the PTS
  column is not an SCVAL standing. Cut. **[R-11]**

### 6.3 Why the GD bar is ink — the validator says so

If the GD column had its own diverging pair (as `data-dense` shipped), the standings row
would carry four hues at once: GD-positive, GD-negative, win and loss. Run on the actual
on-screen set:

```
$ node validate_palette.js "#2a78d6,#e34948,#036a34,#df6860" --mode light --surface "#ffffff" --pairs all
Palette (light, surface #ffffff, categorical): 4 slots
  [PASS] Lightness band         all 4 inside L 0.43–0.77
  [PASS] Chroma floor           all 4 >= 0.1
  [FAIL] CVD separation         worst all-pairs #df6860↔#e34948 ΔE 3.8 (deutan) · tritan 6.0
  [FAIL] Normal-vision floor    worst all-pairs #df6860↔#e34948 ΔE 5.5 (normal) — below 15
  [PASS] Contrast vs surface    all 4 >= 3:1
  → FAILED — fix the marked checks                                              exit=1
```

Two different reds meaning two different things, five and a half ΔE apart, in a 60px row. The
same test on `data-dense`'s exact shipped row reproduces the judges' figures verbatim:

```
$ node validate_palette.js "#2a78d6,#e34948,#0ca30c,#d03b3b" --mode light --surface "#ffffff" --pairs all
  [FAIL] CVD separation         worst all-pairs #0ca30c↔#e34948 ΔE 2.5 (deutan) · tritan 4.7
  [FAIL] Normal-vision floor    worst all-pairs #d03b3b↔#e34948 ΔE 4.8 (normal) — below 15
  → FAILED                                                                      exit=1

$ node validate_palette.js "#3987e5,#e66767,#0ca30c,#d03b3b" --mode dark --surface "#14171b" --pairs all
  [FAIL] CVD separation         worst all-pairs #d03b3b↔#0ca30c ΔE 4.1 (deutan) · tritan 5.1
  [FAIL] Normal-vision floor    worst all-pairs #d03b3b↔#e66767 ΔE 9.9 (normal) — below 15
  → FAILED                                                                      exit=1
```

There is no re-stepping that fixes this, because the *roles* collide, not the hexes: a
quantity and a state cannot share a hue family in one visual field. **An ink bar removes the
hues rather than negotiating with them**, and it is the only GD encoding that is correct in
`forced-colors: active` with no fallback path.

### 6.4 Why divisions have no hue  **[R-15]**

`editorial` shipped a De Anza / El Camino categorical pair alongside its status hues and never
validated the combination. Run:

```
$ node validate_palette.js "#2a78d6,#eb6834,#036a34,#df6860" --mode light --surface "#ffffff" --pairs all
  [FAIL] CVD separation         worst all-pairs #df6860↔#eb6834 ΔE 5.0 (deutan) · tritan 2.4
  [FAIL] Normal-vision floor    worst all-pairs #df6860↔#eb6834 ΔE 5.0 (normal) — below 15
  → FAILED                                                                      exit=1

$ node validate_palette.js "#3987e5,#d95926,#179765,#e9523f" --mode dark --surface "#14171b" --pairs all
  [FAIL] CVD separation         worst all-pairs #e9523f↔#d95926 ΔE 2.3 (deutan) · tritan 3.1
  [FAIL] Normal-vision floor    worst all-pairs #e9523f↔#d95926 ΔE 4.0 (normal) — below 15
  → FAILED                                                                      exit=1
```

Division orange and loss coral are **4.0 ΔE apart in dark mode** and they coexist in any mixed
schedule list. `data-dense` caught this and removed orange; we go one step further and remove
the *channel*: the two divisions live in separate tables under separate kickers, are named in
text everywhere they appear, and need no color at all. **The site has no categorical palette.**
That is the cheapest possible resolution and it is also the correct one — division is an
identity the reader already has from the heading.

### 6.5 W / L / T without color-only meaning

Every result carries **four** redundant encodings, in this priority order:

1. **A letter** — `W`, `L`, `T` inside the chip. The primary channel. It survives grayscale,
   CVD, `forced-colors`, and a screenshot pasted into a group text.
2. **A written label** — `FINAL`, `SCORE NOT REPORTED`, `CANCELLED`, `POSTPONED`, spelled out in
   `text-kicker`, never abbreviated to a dot.
3. **Weight and lightness on the number itself** — the winner's score is 600 weight in
   `--sx-text`, the loser's 400 in `--sx-text-2`. Who won survives *total* desaturation with
   no chip at all (`editorial`'s fourth channel, folded into `GameRow`). **[R-19]**
4. **Hue** — win green, loss coral, tie neutral gray. The *last* channel, and the only
   optional one.

Plus `aria-label` on every chip and a sentence-form `aria-label` on every strip and score.
**There is no state anywhere on this site whose only difference is color**, and §10.9 makes
that a CI gate rather than a claim.

**Tie is deliberately hueless.** A tie is the "nothing happened either way" state, and a
neutral gray is exactly the diverging midpoint the rules ask for. It also removes the third
hue that would otherwise have to survive CVD beside green and coral. One decision satisfying
two rules.

**`ResultChip` has one visual treatment, not two.** Wash ground + 1px ring at the mark hue +
letter in the ink token. There is no `solid` variant, so the raw `--sx-loss` mark never
becomes a load-bearing fill under a letter. `editorial` claimed fill-vs-outline as a redundant
channel, but its `W` and `T` were both solid, so the channel distinguished only `L`; that
oversold channel is dropped in favour of the honest one (#3 above). **[R-20]**

### 6.6 Palette validation — the final runs

Surfaces validated: light card `#ffffff`, light plane `#f6f7f8`, light subtle plane `#f2f4f6`;
dark card `#14171b`, dark plane `#0b0d10`, dark subtle planes `#1c2026` and `#252a31`.
**`--pairs all` throughout**, because a `W` chip, an `L` chip and an accent `LIVE` pill can all
sit in the same visible list — the adjacent-only pairlist would hide a real collapse.

The complete on-screen hue set is **three slots**: win, loss, accent. There is nothing else.
The GD/margin bars are one ink, ties are gray, divisions have no hue, and school colors are
never an encoding.

#### ✅ The result pair, both modes, all four page planes

```
$ node validate_palette.js "#036a34,#df6860" --mode light --surface "#ffffff" --pairs all
Palette (light, surface #ffffff, categorical): 2 slots
  [PASS] Lightness band         all 2 inside L 0.43–0.77
  [PASS] Chroma floor           all 2 >= 0.1
  [PASS] CVD separation         worst all-pairs #df6860↔#036a34 ΔE 10.4 (protan) · tritan 34.0
  [PASS] Normal-vision floor    worst all-pairs #df6860↔#036a34 ΔE 31.3 (normal)
  [PASS] Contrast vs surface    all 2 >= 3:1
  → ALL CHECKS PASS                                                             exit=0

$ node validate_palette.js "#036a34,#df6860" --mode light --surface "#f6f7f8" --pairs all
  … identical figures …                          → ALL CHECKS PASS              exit=0

$ node validate_palette.js "#179765,#e9523f" --mode dark --surface "#14171b" --pairs all
Palette (dark, surface #14171b, categorical): 2 slots
  [PASS] Lightness band         all 2 inside L 0.48–0.67
  [PASS] Chroma floor           all 2 >= 0.1
  [PASS] CVD separation         worst all-pairs #e9523f↔#179765 ΔE 9.0 (protan) · tritan 34.8
  [PASS] Normal-vision floor    worst all-pairs #e9523f↔#179765 ΔE 29.4 (normal)
  [PASS] Contrast vs surface    all 2 >= 3:1
  → ALL CHECKS PASS                                                             exit=0

$ node validate_palette.js "#179765,#e9523f" --mode dark --surface "#0b0d10" --pairs all
  … identical figures …                          → ALL CHECKS PASS              exit=0
```

#### ✅ The full on-screen set — win + loss + accent, every plane it renders on

```
$ node validate_palette.js "#036a34,#df6860,#1558b0" --mode light --surface "#ffffff" --pairs all
Palette (light, surface #ffffff, categorical): 3 slots
  [PASS] Lightness band         all 3 inside L 0.43–0.77
  [PASS] Chroma floor           all 3 >= 0.1
  [PASS] CVD separation         worst all-pairs #df6860↔#036a34 ΔE 10.4 (protan) · tritan 4.8
  [PASS] Normal-vision floor    worst all-pairs #1558b0↔#036a34 ΔE 22.0 (normal)
  [PASS] Contrast vs surface    all 3 >= 3:1
  → ALL CHECKS PASS                                                             exit=0

$ node validate_palette.js "#036a34,#df6860,#1558b0" --mode light --surface "#f6f7f8" --pairs all
  → ALL CHECKS PASS   (same ΔE figures; contrast all ≥ 3:1)                      exit=0

$ node validate_palette.js "#036a34,#df6860,#1558b0" --mode light --surface "#f2f4f6" --pairs all
Palette (light, surface #f2f4f6, categorical): 3 slots
  [PASS] Lightness band · [PASS] Chroma floor
  [PASS] CVD separation         worst all-pairs #df6860↔#036a34 ΔE 10.4 (protan) · tritan 4.8
  [PASS] Normal-vision floor    worst all-pairs #1558b0↔#036a34 ΔE 22.0 (normal)
  [PASS] Contrast vs surface    all 3 >= 3:1        ← loss = 3.03 on the hover plane
  → ALL CHECKS PASS                                                             exit=0

$ node validate_palette.js "#179765,#e9523f,#4f95ee" --mode dark --surface "#14171b" --pairs all
Palette (dark, surface #14171b, categorical): 3 slots
  [PASS] Lightness band         all 3 inside L 0.48–0.67
  [PASS] Chroma floor           all 3 >= 0.1
  [PASS] CVD separation         worst all-pairs #e9523f↔#179765 ΔE 9.0 (protan) · tritan 7.6
  [PASS] Normal-vision floor    worst all-pairs #4f95ee↔#179765 ΔE 21.8 (normal)
  [PASS] Contrast vs surface    all 3 >= 3:1
  → ALL CHECKS PASS                                                             exit=0

$ node validate_palette.js "#179765,#e9523f,#4f95ee" --mode dark --surface "#0b0d10" --pairs all
  → ALL CHECKS PASS                                                             exit=0
$ node validate_palette.js "#179765,#e9523f,#4f95ee" --mode dark --surface "#1c2026" --pairs all
  → ALL CHECKS PASS                                                             exit=0
$ node validate_palette.js "#179765,#e9523f,#4f95ee" --mode dark --surface "#252a31" --pairs all
  → ALL CHECKS PASS                                                             exit=0
```

**Seven planes, two modes, all-pairs, zero failures.** The one honest caveat: the *reported*
tritan figures are low — 4.8 light and 7.6 dark on win↔loss. Tritanopia is rare and the
validator does not gate on it, but this is precisely why the letter is channel 1, the written
label is channel 2, and the winner's weight is channel 3. Under tritan simulation the green
and the coral converge and a `W` still reads as a `W`. No design change; a reason the design
is already right.

#### ❌ Rejected — a third status hue for LIVE

```
$ node validate_palette.js "#036a34,#df6860,#a5730a" --mode light --surface "#ffffff" --pairs all
  [WARN] CVD separation         worst all-pairs #a5730a↔#df6860 ΔE 7.7 (protan) · tritan 11.5
  [FAIL] Normal-vision floor    worst all-pairs #a5730a↔#df6860 ΔE 13.9 (normal) — below 15
  → FAILED                                                                      exit=1

$ node validate_palette.js "#179765,#e9523f,#f0a72a" --mode dark --surface "#14171b" --pairs all
  [FAIL] Lightness band         outside band: [["#f0a72a",0.78]]
  → FAILED                                                                      exit=1
```

The normal-vision floor is a hard gate that secondary encoding does not excuse, and in dark
mode the 0.48–0.67 band forbids a bright gold outright. Every amber that *did* pass a grid
search came out a light-mode olive (`#928a07`) or a dark-mode brown at 3.05:1 (`#8d5901`) —
legal and ugly. **So the amber slot was deleted rather than tolerated**, and `LIVE` moved to
the accent + a pulsing dot + the word. `editorial` shipped `#fab219` here anyway; a passing
alternative existed and this is it.

#### ❌ Rejected — the documented status scale as-is

For the record, the reference `good / critical / warning` steps do not clear this product's
bar, which is why a product-specific instance was derived:

```
$ node validate_palette.js "#0ca30c,#d03b3b,#fab219" --mode light --surface "#ffffff"
  [FAIL] Lightness band         outside band: [["#fab219",0.811]]
  [FAIL] CVD separation         worst adjacent #d03b3b↔#0ca30c ΔE 4.1 (deutan) · tritan 24.4
  [WARN] Contrast vs surface    below 3:1 — relief required: [["#fab219",1.83]]
  → FAILED                                                                      exit=1
```

`ΔE 4.1` between good and critical is the classic red/green collapse. The shipped pair gets
**10.4 light / 9.0 dark** by spreading the two hues apart in *lightness* as well as hue —
which is also why win reads as a deep forest green and loss as a lighter coral, and why
darkening the coral for extra contrast is not available (a test at `#d6564e` clears 3:1 on
every plane but collapses CVD separation from 10.4 to **5.5**, `exit=1`; the lightness spread
*is* the CVD margin).

#### Not run through the categorical validator, on purpose

- **Ink, surface and structure tokens.** These are not a categorical palette. Checked with
  WCAG text contrast instead — the full matrix is §4.1, weakest pair `--sx-text-3` on
  `--sx-surface-3` at 4.66 light / 5.11 dark, both AA.
- **Chip inks on their own washes.** Text-on-fill pairs: weakest is loss ink on loss wash at
  **5.80 light / 6.88 dark**. All AA.
- **`--sx-bar`.** A single gray ink; it sits below the chroma floor *by design* and running
  the categorical validator on it would FAIL for the wrong reason. Checked as WCAG contrast:
  **7.69 light / 8.55 dark** on the card, 6.31 / 6.87 on the chrome plane — far past the 3:1
  mark floor everywhere it renders.
- **The GD diverging scale.** Two arms of one ink plus a neutral gray midpoint — there is no
  multi-step ramp, so there is no lightness monotonicity to validate.
- **The `BerthMeter` track.** One ratio, accent fill on accent-wash track; fill-to-track
  contrast measured at **5.19 light / 4.38 dark**, and `7 / 16` is printed, so the value is
  never carried by the fill alone.
- **No ordinal ramp is defined.** `data-dense` built a 4-step blue ordinal ramp for berth
  tiers, which passed `--ordinal` but made one hex mean three things (link accent, positive
  differential, "likely" tier) — a collision both judges flagged. Our berth statuses are
  **written words** with a 2px rule after the 7th berth, so the ramp is unnecessary and is
  not shipped. **[R-21]**
- **School colors.** Not a palette — 16 uncontrolled brand hues, never used as an encoding.
  `TeamMonogram` enforces per-school letter contrast at build time (§7.1).

### 6.7 Interaction layer

- **GD bar:** the whole 60px standings row is the hit target and links to the team page.
  Focus shows the same outline as hover. No tooltip — the numeral is printed beside the bar.
- **MarginStrip:** each column is an `<a>` to `/game/[id]` with a ≥30px hit area; hover and
  `:focus-visible` reveal a CSS-only tooltip with date, opponent, H/A/N, score, margin and
  league flag. **The tooltip never gates a value** — the `<details>` table twin is directly
  below.
- **Filters:** one row, above everything they scope, on `/schedule` only. Never per-card,
  never per-section. Re-filtering never repaints a mark, because color follows the entity's
  *state*, not its row number.
- **Refetch:** there is none. The page is static; a new snapshot is a new deploy. A re-filter
  holds the previous list at `opacity: .6` — no skeleton flash, no layout jump.
  *(The festival pages are the one exception, §35.7: a GET of one small festival page every three
  minutes while the tab is visible, read only for its scores stamp, to say "New scores are in" —
  never a refetch of the page itself.)*

---

## 7. Component inventory

Everything is a **Server Component** unless marked **`'use client'`**. There are **four**
client modules in the whole app, counted honestly: `ThemeToggle`, `PinControl`, `MyTeamCard`
(which *imports* `PinControl` — one module, not two) and `ScheduleFilters`.
`phone-first` claimed six and listed a softer set; two of those are deleted outright — the
`DivisionTabs` scroll-spy (anchor tabs don't need one) and the `MarginStrip` tooltip (CSS
`:hover` / `:focus-visible` does it). **[R-18]**

### 7.1 `TeamMonogram`

> **Amended 2026-10-13 (§12.4).** The tile is now the school's MaxPreps mascot, self-hosted as
> square WebPs in `public/mascots/`, written by `pnpm fetch-mascots` (scripts/season/fetch-mascots.ts):
> one file per tile size at 1× and at 2× (src/catalog/schools/mascots.ts, 20–128px), each resized from the full
> source and lightly sharpened, so the browser draws it pixel for pixel (`src` 1×, `srcset` 2×)
> instead of resampling a larger file into a blurred 24px row tile. It is an `<img>` with an empty
> alt, the same rounded square (`border-radius: 25%`) and a 1px `--sx-border` ring drawn as an
> inset outline (a border would shrink the image to 22px and resample it again). The props are
> `team: Pick<Team, 'slug' | 'name'>`, `size`, `decorative`, `className`. A school we do not track
> keeps `GhostMonogram`'s letters. The letter-and-color tile below is the original design.

```ts
interface TeamMonogramProps {
  team: Pick<Team, 'abbr' | 'name' | 'colors'>;
  size?: 20 | 24 | 40 | 56;        // 24 = table row, 40 = teams tile, 56 = team page
  decorative?: boolean;            // default true → aria-hidden when the name is adjacent
}
```

A rounded square (`--radius-tag` at 20, `--radius-chip` above) filled with the school's
**primary** color, carrying the 2-letter `abbr` in `colors.onPrimary` at 600 weight, Sans,
sized 10 / 11 / 15 / 20px. A 1px `--sx-border` ring keeps a near-white primary from vanishing
into the surface; a 2px inset of `colors.secondary` on sizes ≥40 gives the second school color
a place to live without touching legibility.

**`colors.onPrimary` is computed by the cron, never by eye:** whichever of `#0e1116` /
`#ffffff` has higher WCAG contrast on `colors.primary`, asserted ≥ 4.5:1. If neither clears it
(a mid-value gold), the build steps the *fill*'s OKLCH L until one does, capped at 3 steps, and
records the adjustment in the snapshot so it is auditable. **No third-party image request is
ever made** — this is the whole answer to the no-hotlinking constraint, by construction. The
source's `schoolMascotUrl` is read and discarded, and `/about#sources` says so in one sentence.

### 7.2 `SectionHeader` — the rule-and-kicker  **[R-9]**

```ts
interface SectionHeaderProps {
  kicker: string;                  // "LATEST SCORES" — uppercased by CSS, passed sentence-free
  meta?: string;                   // "Thu Sep 24" — sits right of the kicker, --sx-text-3
  action?: { href: string; label: string };   // right-aligned link
  as?: 'h2' | 'h3';                // default h2
}
```

A 1px hairline with the 11px/600/`+0.10em` mono kicker sitting on it, the optional meta beside
it, and the action link pushed right. Ten lines of CSS (`.sx-kicker` in §4.2) and it opens
every section on every page. This is the entire brand.

### 7.3 `StandingsTable`

```ts
type StandingsVariant = 'phone' | 'desktop' | 'mini' | 'archive';
interface StandingsTableProps {
  division: Division;
  rows: StandingsRow[];            // already sorted & ranked by src/domain/standings/engine.ts
  gdDomain: number;                // max |gd| for THIS division — never global
  variant: StandingsVariant;       // phone 2-line, desktop 13-col, mini top-4, archive final
  caption: string;                 // "De Anza Division league standings through Sep 24"
  berthRuleAfter?: number;         // draw a 2px rule after row N (the 7th auto berth)
  footnotes?: string[];            // rendered under the table, 13px --sx-text-3
}
interface StandingsRow {
  rank: number | null;             // null when hasReportedResults === false
  team: Team;
  league: Record3; overall: Record3;
  pct: number | null;
  gf: number | null; ga: number | null; gd: number | null;
  home: Record3; away: Record3; neutral: Record3;
  streak: Team['streak'];
  form: FormEntry[];               // last 5 LEAGUE results, oldest first
  note?: string;                   // "no results reported yet"
  flags: { forfeitAffectsGoals?: boolean; maxprepsMismatch?: CrossCheckEntry };
}
```

A real `<table>` with `<caption>` (visually hidden on phone, shown on desktop as the
"through …" line), `<thead>` with `scope="col"`, and the team cell as `<th scope="row">`.
`variant="phone"` renders the two-line 60px row of §3.2; the values it omits live on the team
page, never behind a tooltip. Header is `position: sticky` under the anchor tabs; its cells
hold nothing focusable, so they carry no focus ring of their own.

**No client-side sorting.** `data-dense` shipped a `SortableTableHead`; the table has one
correct order (league win pct desc, §11.7) and re-sorting it is a coach's affordance that
costs a client component and a whole `aria-sort` surface. Desktop readers who want another
order have `/teams/[slug]`.

A row with `hasReportedResults === false` renders **last** in the division, `rank` as `—`,
every numeric cell as `—`, `gd` as a `·` on the zero rule, and its `note` on line 2. It is
**never `0-0-0`, never `.000`, never rank 8 by merit** — and it is still a link.
`flags.maxprepsMismatch` puts a `⚑` on the row and the full sentence in a footnote with the
deep link.

### 7.4 `GameRow` / `GameCard` / `ScoreBoard`

```ts
interface GameViewProps {
  game: Game;
  perspective?: TeamSlug;          // orients "vs / at" and the W/L/T from this team's side
  density: 'row' | 'card' | 'line';// phone list / desktop grid / one-line "next up"
  showDate?: boolean;
  showRecap?: boolean;             // default true on /schedule and /, false in dense tables
  defaultExpanded?: boolean;
}
interface ScoreGlyphProps { side: SideView; size?: 'score' | 'board' | 'meta' }  // one side of describeGame(); the never-0-0 rule itself lives in renderScore (§5.2)
interface ScoreBoardProps { game: Game }   // the /game/[id] hero
```

`GameRow` is a two-line stack — **away team on top, home team below** — each line
`[chip] [monogram] [name] … [score]`. The score column is mono/tabular so scores align down
the list; the winner's number is 600 weight in `--sx-text` and the loser's 400 in
`--sx-text-2`. The status label sits right of the home score in `text-kicker`.

The row is a `<details>` / `<summary>` pair, so **expand works with zero JavaScript**. Venue
address, stream, tickets, box score and the `/game/[id]` link live in the panel, so 174 venue
addresses never enter the initial payload of any list page. The MaxPreps link reads "MaxPreps box
score" only for a final and "MaxPreps game" otherwise, since there is no box score to promise. On desktop the same data renders
as a `GameCard` in a 3-up grid (2-up at 768px, `GameRow` below) with the recap and venue always
visible and nothing to expand.

Deciders render as **mono superscript tags** after the score: `2–2 ᴼᵀ`, `1–1 (4–3 ˢᴼ)`,
`1–0 ᶠ` (`editorial`). Every score pair carries an `aria-label` sentence: *"Saint Francis 7,
Homestead 0, final"*, *"Mitty versus Presentation, score not reported"*, *"Wilcox at Valley
Christian, cancelled"*.

### 7.5 `ResultChip`

```ts
interface ResultChipProps {
  kind: Outcome | 'pending' | 'cancelled' | 'postponed';
  size?: 16 | 20 | 24;             // 20 = standings form strip, 24 = game row
}
```

A square with the **letter inside** — `W`, `L`, `T`, an empty outline for `pending`, `⊘` for
cancelled, `↻` for postponed. Wash ground, 1px ring at the mark hue, glyph in the ink token
(5.80–8.28:1 everywhere, §4.1). **One treatment only** — no `solid` variant (§6.5).
`aria-label` is `"Win"` / `"Loss"` / `"Tie"` / `"Score not reported"` / `"Cancelled"` /
`"Postponed"`. No `title` attribute — touch devices never see it. The `⊘` and `↻` glyphs are
`aria-hidden` with the written label beside them.

### 7.6 `FormStrip`

```ts
interface FormStripProps {
  entries: FormEntry[];            // oldest → newest, league only, max 5
  size?: 20 | 24;                  // 20 in tables, cards and the game page; 24 on the team page
  label: string;                   // "Homestead last 5 league games"
}
interface FormEntry {
  outcome: Outcome; href?: string; opponent?: string;
  score?: string; date?: string;   // href (gameHref(game)) links the chip; standings strips pass outcomes only (toFormEntries)
}
```

Row of `ResultChip`s with a **2px surface gap** between them. Newest gets a 2px `--sx-text`
underline + visually-hidden "most recent". Each chip with an `href` links to `/game/[id]` with
`aria-label="Loss 0-7 vs Saint Francis, Sep 24"`. One sentence `aria-label` on the strip.
Rules for zero/partial/skipped games are in §5.5. The direction caption and the `+ N non-league`
caption are rendered by the page around the strip, not by the strip: the team page puts the
direction in its Form heading and the count of other games on a line of its own.

### 7.7 `StatTile`

```ts
interface StatTileProps {
  label: string;                   // sentence case or mono caps; no trailing colon
  value: string | number | null;   // null → "—", and the tile keeps its full height
  sub?: string;                    // "league games only", "7th of 8"
  emphasis?: 'default' | 'hero';   // 'hero' = top of the text-figure clamp, ONE per view
  srLabel?: string;                // spoken in place of label: "L5" → "5 losses in a row"
  srValue?: string;                // spoken in place of value: "0 / 52" → "0 for, 52 against"
  className?: string;
}
```

Each tile is unboxed (§26.1): a hairline over it (`border-t border-rule pt-2 md:pt-3`), not an
`.sx-card`, and it holds one `<dl>` group: the `<dt>` label in `text-meta`
`--sx-text-3`, then the `<dd>` value in `.sx-figure` (Sans, **proportional** figures), then an
optional `<dd>` `sub` in `text-meta` `--sx-text-2` (a step smaller below 768px). The row is
2-up below 768px and 4-up above. **No sparkline** (§6.2). `null` renders `—` and the
tile reserves its footprint so the row never reflows.

### 7.8 `GoalDiffBar`

```ts
interface GoalDiffBarProps {
  value: number | null;            // null → a `·` on the zero rule, "—" in the numeral slot
  domain: number;                  // max |gd| for THIS division
  track?: 56 | 64;                 // phone and mini 56px (28 per arm), desktop 64px (the default)
  thickness?: 8 | 10;
}
```

Two `<div>`s either side of a 1px `--sx-zero` rule, both filled `--sx-bar`. Width is
`|value| / domain` of the arm. 4px rounded outer data-end, square at the baseline, no stroke.
`aria-hidden` — the signed numeral in the adjacent cell is the accessible value. §5.6.

### 7.9 `MarginStrip`

```ts
interface MarginStripProps {
  team: Team;
  games: Game[];                   // chronological, league only, played + remaining
  slots?: number;                  // default 14 — the full league season
  height?: 128 | 200;              // phone / desktop, INCLUDING the axis band
}
```

Inline SVG (the one SVG on the site), or plain flex `<div>`s — either is acceptable; the spec
constrains geometry, not markup. Columns 18px/2px gap phone, 24px/4px desktop. Non-league is
never in this chart. Unplayed slots are a `?` tick. `H`/`A`/`N` glyph row under the axis.
Exactly three direct labels. CSS-only tooltip. `<details>` table twin below. §5.7.

### 7.10 `BerthMeter`

```ts
interface BerthMeterProps { claimed: 7; total: 16; label: string }
```

8px tall, `--sx-accent` fill on an `--sx-accent-wash` track (a lighter step of the same hue, so
state reads across the whole bar), 4px rounded fill end, `7 / 16` printed at the right,
`role="img"` with the full sentence *"7 of 16 CCS berths are automatic to SCVAL"* as
`aria-label`. One ratio against a limit → a meter, not a pie, not a bar chart.

### 7.11 `PlayoffBracket` / `PlayoffProjection`

```ts
interface PlayoffBracketProps {
  division: 'I' | 'II';
  rounds: BracketRound[];
}
interface BracketRound { name: 'Quarterfinals' | 'Semifinals' | 'Final';
                         date: string; games: BracketGame[] }
type BracketGame = Game & { seeds: { home: number | null; away: number | null } };

interface PlayoffProjectionProps {
  rows: { team: Team; league: Record3; standing: number;
          status: 'auto' | 'last-auto' | 'bubble' | 'out' | 'unranked';
          note: string }[];        // note is the WRITTEN status, e.g. "In · auto berth"
  autoBerths: 7; totalBerths: 16; seedingDate: string; asOf: string;
}
```

Desktop bracket = a 3-column CSS grid; connectors are `::before` / `::after` elbows made of 1px
borders. **No SVG, no library, no absolute positioning.** Phone = the same `rounds` array as
stacked `GameRow` groups under round kickers. Unplayed slots read `TBD`, never a blank box;
seeds always show, because a seed is information before a score. The winner's row gets 600
weight **and** a 2px `--sx-text` left rule, never color alone.

Every projection status is a **written word**; the 2px rule after row 7 is the redundant cue.
There are **no percentages anywhere**, because there is no model — and the card is always
capped by *"Berths are assigned by the CCS committee. Nothing here is official until Nov 2."*

(2026-10-30, §31.2–§31.4: the props above are the first draft. `buildBrackets(playoffs, seeds)` returns paths of
rounds of `BracketCard`s, a game with its seeds or a pairing of seed sides, "Winner of" sides or TBD; a division is
proven from the feed's `bracket.name` or the seed file, never guessed; rounds are windows on the key dates; with
seeds the quarterfinal slots are 1v8, 4v5, 3v6, 2v7. Seeds show only from the owner file. The winner rule, 600
weight and the inset 2px `--sx-text` rule, is applied on the CCS bracket, the MCAL bracket and the San Diego
bracket, each with a screen-reader sentence. The card's cap is now dated: "Berths are assigned by the CCS
committee. Nothing here is official until the seeding meeting." through Nov 2, "Berths were assigned by the CCS
committee on Mon Nov 2; results update twice a day." after it. The San Diego bracket shares the history drawer,
`BracketView` over `BracketDivisionView`, §31.5.)

### 7.12 `MyTeamCard` + `PinControl` — **`'use client'`**

```ts
interface MyTeamCardProps { teams: TeamSnapshot[] }   // all 16, pre-serialized by the server
interface PinControlProps {
  slug: TeamSlug; leagueId: LeagueId; label: string;   // label: pinLabel(), 'Pin Leigh, Mt. Hamilton · BVAL'
  knownSlugs?: readonly TeamSlug[];                    // a pin outside the snapshot is cleared
}
type TeamSnapshot = {
  team: Team; last: Game | null; next: Game | null; form: FormEntry[]; rank: number | null;
};
```

`localStorage['scvalfh.pinnedTeam']`. **Every read and write is in `try/catch`**, and the
component renders the `PinPrompt` fallback when storage is unavailable, empty, or holds a slug
that is no longer in the snapshot (in which case it clears storage and says *"That team is no
longer in the data."*). **No layout shift:** the card's height is reserved server-side at 240px
(88px for `PinPrompt`) and content swaps after mount. The UI states plainly that the pin lives
in this browser only.

`PinControl` is an action button, not a toggle: no `aria-pressed`. Its visible label says what a
tap does, "Pin this team" or "Unpin this team" (the same verb as the home card's "Unpin"), followed
by an sr-only "— <team>, saved/pinned in this browser only". The star fills and the pill takes the
accent wash while the team is pinned (keyed on `data-pinned`, never colour alone: the words change
too). `md:min-w-40` (160 px) holds both labels, so the button's left edge never moves. It is
`invisible` until the stored pin has been read: the footprint stays and no state is guessed.
Without JS the whole control is `sx-js-only`, so there is neither a dead button nor an empty band
where it would sit. When a different team is pinned, a one-line `text-meta` note says "This
replaces your pinned team." (there is one pin): under the button on a phone, and from 768px
positioned under its right edge, out of the row's flow (the hero's bottom padding holds it), so
showing or hiding the note never moves the button or squeezes the title. The stale-pin sentence
stays in the row's flow.

### 7.13 `ScheduleFilters` — **`'use client'`**

```ts
interface ScheduleFiltersProps {
  teams: Team[];
  initial: FilterState;            // parsed from the URL on mount, inside <Suspense>
  counts: { total: number; final: number; upcoming: number; cancelled: number };
}
interface FilterState {
  team: TeamSlug | 'all';
  division: Division | 'all';
  type: 'all' | 'league' | 'non-league';
  state: 'all' | 'final' | 'upcoming';
}
```

Reads `useSearchParams()` and writes with `router.replace(href, { scroll: false })`, wrapped in
`<Suspense>` so everything above it prerenders. Verified in this repo:
`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-search-params.md:181` —
"During production builds, a static page that calls `useSearchParams` from a Client Component
**must be wrapped in a `Suspense` boundary**, otherwise the build fails." One filter row above
everything it scopes. `team` is a native `<select>` (16 options; a custom listbox is worse on
every phone); the rest are pill groups, whose selected pill is inverse ink with a ✓, the league
chip's selected state (§15.4), never the accent wash. Live count via `aria-live="polite"`. Active filters
echo as removable mono chips. Zero results is a designed state (§8).

### 7.14 `ThemeToggle` — **`'use client'`**

```ts
interface ThemeToggleProps {
  className?: string;
}
```

Three states — **System / Light / Dark** — cycled by one 44×44 button whose glyph shows the
*current* state and whose visually hidden sentence (its whole accessible name, no `aria-label`)
names both: "Light theme is on. Switch to dark theme." Writes `data-theme` on `<html>` and mirrors
to `localStorage['scvalfh.theme']`, both in `try/catch`. A ~300-byte blocking inline script in
`layout.tsx` stamps the attribute before first paint, so there is no flash and no CLS;
`color-scheme` on `:root` keeps form controls and scrollbars in step. The button is `sx-js-only`:
without JS it could not do anything, and the OS scheme still applies.

The browser chrome follows an explicit choice too. The layout's two `theme-color` metas follow
the OS (`media`), so for Light or Dark the script, and `applyTheme` on a tap, prepend one
media-less `<meta id="sx-theme-color">` with that theme's `--sx-bg` (the first matching meta wins);
System removes it. The two hex values are one exported constant (`THEME_COLOR` in
src/site/prefs/theme-script.ts) that the layout and both scripts read; the added meta writes
them in upper case, because React 19 adopts an existing meta with the same name and content (it
ignores `media`) and then drops it on the next client-side navigation. Rewriting the layout's own
metas does not hold either: Next re-creates them on every client-side navigation.

### 7.15 `Attribution`

```ts
interface AttributionProps {
  snapshotAt: string;              // ISO instant
  now?: string;                    // the instant staleness is measured against (the build)
}
```

Always visible, never a tooltip, on **every** page: **"Data from MaxPreps and High School on SI
(si.com)"**, each name a real link to the source. The footer is rendered once, by the root
layout, so it carries only the global attribution and takes no per-page props: the *team's* and
*game's* own source pages are deep-linked on the rows themselves, in `GameSources` on
`/game/[id]` and on the team page, and `/history/2025-26`'s `scval.com` credit sits in that
page's body (§3.9). Plus the snapshot timestamp in Pacific, a link to `/about`, and the
not-affiliated line. The footer OPENS with the corrections call-out: a raised card across both
columns, **"See something missing?"** and an accent pill, **"Report a data error ↗"**, to the
forum's Data errors thread (`DATA_CORRECTIONS_URL`). The team page's Elsewhere row ends with the
same pill, beside the sources a reader checks a score or roster entry against. The top bar
carries it too (`SiteHeader`): from 1120px (70rem) a ringed **"Report an error ↗"** pill beside
the stamp; below that a second, non-sticky line under the bar, **"See something missing? Report
a data error ↗"**, that scrolls away with the page, so the sticky stack stays the 48/64px bar.
Never in the phone tab bar (navigation only). `text-meta` `--sx-text-2` (7.69 / 8.55 — well past
AA).

**Stale-snapshot treatment** (`editorial`): at > 36h the footer stamp switches to `--sx-text`
body ink on `--sx-accent-wash` and reads **"Not updated since Oct 2, so newer scores may be
missing. Why?"**, the *Why?* linking to `/about#updates`; the top bar's compact stamp becomes a
single pill link, **"Updated 2 days ago"**, to the same place. Neither appears once
`getSitePhase() === 'complete'`: the scheduled update stops on purpose then, and the footer reads
*"Season complete — final update <date>."* in quiet grey. Never hide a failure behind a
timestamp nobody reads.

### 7.16 Small shared pieces

`Tag` (`NL` `OT` `SO` `F` — mono 11px, 4px radius, `--sx-surface-3` fill) · `StatusChip`
(Tag's sentence-case sibling for a postseason status phrase, accent only for an automatic
qualifier) ·
`StatusLabel` · `DateHeader` (sticky, `text-kicker`, with a `Day page` link, `dayHref`, to `/scores/[date]`) ·
`TimelineRail` (anchor links to date-group ids) · `DivisionTabs` (plain `<a href="#de-anza">`
anchors, 44px, `scroll-margin-top` equal to the sticky stack; **no scroll-spy**) ·
`LeagueJumpLinks` (the "Jump to <league>" pills on `/standings`, `/schedule` and `/playoffs`,
each shown before paint only for the remembered league by the league-scope stylesheet) ·
`EmptyState` · `ExternalLink` (adds `↗`, `rel="noopener"`, and a visually-hidden "opens in a
new tab") · `MissingValue` (an aria-hidden `—` plus visually hidden words such as "not recorded",
§5.3) · `PlaceMark` (a team's place in the two notations, `T7` in a table and `T-7th` in a pill
or tile, with an sr-only "tied for 7th", or a dash and "not ranked" before any result; src/site/words/place-words's
`placeMark` / `placeWords` are the same notation as strings) · `Arrow` (a link's direction arrow, `→` `←` `↑` `↓`, aria-hidden so the link's name is its
words alone; never baked into a data string) · `OverviewDivisionBlock` (one division of the
/standings and /teams overviews: its h4, its `CompactStandingsTable` and its `Full <division>
table →` link, §18.1) · `BottomTabBar` · `TopNav` · `LastUpdated` (`<time dateTime>`, formatted
server-side in `America/Los_Angeles` so it never hydration-mismatches).

---

## 8. Empty and edge states

**The house rule** (`editorial`): *say what is true, say when it changes.* Every state below is
a designed composition, not a blank area. `EmptyState` is a heading, one sentence, and at most
one action — no illustrations, no icons, no dashed borders, and **never a greyed-out skeleton**,
because a skeleton reads as real data.

| State | Where | What renders |
|---|---|---|
| **Preseason** (before Aug 21) | `/`, `/standings` | Home leads with a `PreseasonCard`: *"The season starts Fri Aug 21. League play begins Wed Sep 9."* Standings render **all 16 rows**, every record `0-0-0`, every GD a `·` on the zero rule, sorted alphabetically with rank `—` and the caption *"No games played yet — sorted alphabetically."* The structure is visible from day one, so a parent learns the page before it matters. "Latest scores" becomes "First games" listing Aug 21. |
| **Non-league only** (Aug 21 – Sep 8) | `/standings` | A banner above both tables: *"League play starts Wed Sep 9. These tables count league games only — the 38 non-league games played so far are on the schedule."* Tables stay in the preseason shape. This is the single most likely source of confused email, so it gets a full sentence. |
| **No results reported for the latest day** | `/`, `/scores/[date]` | The day's section still renders, every row `SCORE NOT REPORTED` with `—` scores, and a heading note: *"12 games played Thursday; no scores reported yet. Scores usually appear the next morning."* Home then **falls back to the most recent day that does have results, labelled with its date** — never silently showing stale data as if it were last night. |
| **A single cancelled game** | everywhere | §5.2: `CANCELLED`, struck-through *time* (never the names), `⊘` chip, `--sx-text-3` ink, no score cells, excluded from every total and from "games remaining". The expanded panel carries `note` when the source gives one. |
| **A whole day cancelled** (rain, air quality) | `/scores/[date]` | *"All 6 games on Oct 3 were cancelled."* Rows still listed, so the page is not empty and the URL stays shareable. |
| **A filter returning nothing** | `/schedule` | *"No contests match these filters."* plus **the active filter chips, still visible, still removable**, so the reader can see exactly what to remove. Not an empty div. |
| **Playoffs not yet seeded** | `/playoffs` | The full pre-Nov-2 layout of §3.8: `NOT SEEDED YET`, the `BerthMeter`, the three round dates as tiles, the berth math in prose, the official-bracket deep link (*"not yet posted"*), and the projection table with every status written out and a 2px rule after the 7th berth. **No bracket skeleton.** |
| **Seeded, rounds unplayed** | `/playoffs` | Real bracket with unplayed slots as `TBD` and the scheduled time/venue in each. Seeds always shown. (2026-10-30, §31.3: "seeded" means a path to draw, `paths.length > 0`; a slot MaxPreps has not listed is a pairing card, "Winner of 1 v 8" or "TBD", only when the seed file is filled; seeds show only from it. An unplayed game card prints "Sat Nov 7 · time TBA" and its location.) |
| **A CCS division posted, its games not yet read** | `/playoffs` | "CCS has posted CCS Division 1; its games appear here after the next update." (from `playoffs.divisionsPublished`, while that division has nothing to draw; 2026-10-30) |
| **Nothing postseason in the next week** | `/playoffs`, `/` | The "This week in the postseason" strip is not rendered at all, never an empty strip (§31.1). |
| **Team with no reported results** (Wilcox) | `/standings`, `/teams/wilcox` | Standings: sorted **last**, rank `—`, every cell `—`, GD `·`, note *"no results reported yet"*, and a table footnote naming the team and saying it is in the league but absent from the source. Still a link. Team page: identity block, links and the **full schedule** all render normally; the `StatTile` row shows `—` in every tile at full height; `FormStrip` and `MarginStrip` are replaced by one `EmptyState` — *"No results reported for Wilcox. Their schedule is below, and MaxPreps may have results we haven't picked up yet ↗"*. **A team with no data still gets a complete, useful page.** |
| **A team with a genuine `0`** (Cupertino, Homestead, Monta Vista) | `/standings`, `/teams/[slug]` | `0` renders as full-strength mono `0`; the standings footnote distinguishes it from `—` in words (§5.3). `GOALS/GAME` reads `0.0`, not `—`. The `MarginStrip` renders five real columns below the zero rule; `worst loss −7` is direct-labelled. Nothing is hidden because it is unflattering. |
| **A non-SCVAL opponent** | `/schedule`, team pages | Plain text name, **no monogram fill, no link, no record**. A `TeamRef` of kind `outside` cannot fake its way into the design. |
| **Team not in the CCS field** | `/teams/[slug]` | The playoffs block reads *"Homestead is not in the CCS field"* with a link to the bracket, rather than disappearing. |
| **Pinned team removed from the snapshot** | `/`, `/teams/[slug]` | `MyTeamCard` catches the unknown slug, clears storage, renders `PinPrompt`, and says *"That team is no longer in the data."* |
| **`localStorage` unavailable** | `/`, `PinControl`, `ThemeToggle` | Every access is in `try/catch`. Pin falls back to `PinPrompt` with the button hidden; the theme toggle still works for the session and simply doesn't persist. **The page is fully correct without storage.** |
| **Snapshot stale** (> 36h) | every page | §7.15 — the footer stamp becomes body ink and reads *"Not updated since <date>, so newer scores may be missing. Why?"*; the top bar shows the pill *"Updated N days ago"*, linking to `/about#updates`. Neither shows when `getSitePhase() === 'complete'`. |
| **Reader's day past the snapshot's** (no refresh landed since: one failed, or never ran, as on 2026-12-02) | `/`, `/schedule` (`/schedule` alone while `/` is the club season's home, §40), the date bar and calendar everywhere, the league schedule's rail | A blocking head script (src/site/features/schedule/day-behind.ts) compares the reader's clock with the Pacific midnights the build baked in for the next eight days and stamps `<html data-day-behind data-day-ahead="k">` (k days past; 8 is more than a week). `/` and `/schedule` then open on the latest game day up to the reader's (`location.replace`, before first paint), and a click on a link to either (the wordmark, the Scores tab) goes there too; a link that means the snapshot's own day (the date bar, a "Next games" link) carries `data-keep-day` and is left alone. CSS alone moves the date bar's and calendar's "Today" to the cell k days later (`data-ahead-day`), relabels the snapshot's cell with its weekday, turns its "No games today." into "No games on <day>." when no game day has passed since (the snapshot's view then stays on `/`) and hides the league schedule's Today chip. No banner (owner decision, 2026-12-03): the header's 36-hour stale strip stays the one freshness alarm. Server-rendered text never changes, so nothing hydrates differently; without JavaScript the build's own words stand. An open tab relabels at midnight (one timer, and a check whenever it is shown again) but is never redirected. Not when `getSitePhase() === 'complete'`. A refresh that finds no new score on a new Pacific day still commits the snapshot (the update workflows compare `today` as well as `contentHash`), so a working refresh always moves the day. |
| **A standings disagreement with MaxPreps** | `/standings`, `/about#cross-check` | A `⚑` on the row and a footnote: *"Fremont: we compute 1-4-0, MaxPreps shows 2-4-0 (MaxPreps ↗). We show our computation."* §9. |

---

## 9. The cross-check log — the site's credibility mechanism

The source payload already carries `conferenceStandingPlacement`,
`conferenceWinningPercentage`, `conferenceContestsPlayed`, `streak` and `streakResult`. So the
cross-check is a **direct field comparison, not a reimplementation**: for each of the 16 teams,
compare our computed `(w, l, t, gf, ga, pct, place)` against the source's, and write every
mismatch into `snapshot.crossCheck`. ~20 lines in the build step.

- Every mismatch is **published**: a `⚑` on the standings row, a footnote under that table, and
  a full table on `/about#cross-check` with our number, theirs, and a deep link to their page.
- We always **show our own computation** and say so. Trust is built by publishing the
  disagreement, not by silently picking a side.
- The log doubles as the cron's QA tool: a spike in mismatches means the extractor drifted.
- MaxPreps ranking St. Ignatius (3-0-0, 1.000) above Saint Francis (4-1-0, .800) confirms the
  league sorts on **win percentage, not wins**, so our sort (§11.7) agrees with the source by
  construction rather than by luck.

---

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
   `aria-hidden`; the numeral is the value.
7. **Touch.** 44×44 minimum with **no overlapping hit areas** — the standings row is a 60px
   block-level `<a>` whose target is exactly the row (WCAG 2.5.8). Game rows 68px, chip links
   40px with 8px gaps, tab items 78×56. Bottom bar respects `env(safe-area-inset-bottom)`.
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

## 11. Scoring and rendering rules — published verbatim on `/about#standings`

These are design decisions because they change what the UI can honestly show. Every standings
footnote links here.

1. **Standings count league games only** (Sep 9 – Oct 28). Non-league games appear in the
   overall record and nowhere else.
2. **League membership is the repo's list of 16, not the feed's.** De Anza's source table has
   seven rows; **Wilcox is absent, not 0-0-0**. We render all eight and say so.
3. **Computed, then cross-checked.** Records are computed from game results and compared field
   by field against MaxPreps' published table. A disagreement is **shown**, not resolved
   silently (§9).
4. **A missing score is never zero.** `homeScore: null` renders `—`. No total, average,
   differential, bar, chip, streak or form entry is ever derived from a null score. **A real `0`
   renders as `0` in full-strength ink** and is distinguishable from `—` at 13px (§5.3).
5. **OT and shootout wins are wins.** Displayed with an `OT` / `SO` superscript. In a shootout
   the *goal* score stays level (`1–1`) so GF/GA stay correct, and the W/L comes from the
   shootout.
6. **Forfeits count in W-L-T, not in goals.** Displayed `1–0 ᶠ` with the forfeiting side named
   in the recap; excluded from GF / GA / GD and from `MarginStrip`; and footnoted with a `†`
   under **every** total that excludes them.
7. **Cancelled and postponed games count for nothing** and are never rendered with a score.
   They are also removed from "games remaining".
8. **Sort order:** league win percentage desc (ties counting as half a win, CIF convention) →
   head-to-head → goal differential → goals against asc → alphabetical. **Teams with no
   reported games sort last with a `—` rank.** The chain is printed here so a ranking is never a
   mystery, and the table footnote states separately that our display order is not a ruling —
   the official tiebreak belongs to the league.
9. **Goal-differential bars are scaled per division**, and each table's footnote prints its
   domain (De Anza 30, El Camino 43 on the reference snapshot) and says the two tables are not
   comparable to each other.
10. **All times are America/Los_Angeles**, formatted server-side.

---

## 12. Appendix A — what the real data forced into this design

Adopted wholesale from `data-dense` §9, which both judges called the single most valuable
passage produced in the whole exercise, and extended with the resolutions this spec makes.
Every figure comes from the verified payloads `da.json` / `ec.json` (snapshot 2026-09-28) plus
the CCS and SCVAL PDFs.

### 12.1 De Anza's source table has SEVEN rows  **[R-6]**

`layoutProps.headerData.teamsCount === 7` and `tableData.length === 7`. **Wilcox is not in the
source at all** — not "0-0-0", not last place: *absent*. Official 2026-27 membership lists
eight. Any design that derives its rows from the feed array silently drops a school from the
league, which is the worst bug this site could ship.

**Resolution:** `src/catalog/teams/teams.ts` holds a hand-maintained membership constant. `src/domain/standings/engine.ts`
**left-joins** it against the feed, so the table always has 16 rows across two divisions and a
missing school lands in the designed no-results state (§8) rather than vanishing. A Zod
invariant asserts `snapshot.teams.length === 16` and CI asserts it again.

### 12.2 Zero is a real score, and it is not null

Live payload: Cupertino league GF **0** (GA 23), Homestead league GF **0** (GA 24), Monta Vista
league GF **0** (GA 43). This makes "never render a missing score as 0-0" *harder*, not easier.
**Resolution:** §5.3 — full-strength mono `0` vs muted em dash with `aria-label`, a standings
footnote saying so out loud, a Zod schema that rejects a final with a null score *and* a
non-final carrying one, and a CI test on the literal string.

### 12.3 Goal differentials are enormous and asymmetric  **[R-2]**

Real league GD spread on 2026-09-28: De Anza **+30 to −24**; El Camino **+26 to −43**.
**Resolution:** `GoalDiffBar`'s `domain` is per division, computed at build; the domain is
printed in each footnote; and the footnote says the two tables are not comparable. The
`MarginStrip` axis clamps to the team's own range, because a −7 single-game margin is normal in
this league and a generic ±3 range would be wrong. "Blowout is normal" is also *why* GD earns a
mark at all: Los Altos and Valley Christian are both 2-1-1, separated by 9 goals.

### 12.4 The source carries a mascot image URL. We read it and discard it

> **Amended 2026-10-13: the mascots are now shown, self-hosted.** The tile in every row, card and
> hero is the school's MaxPreps logo. `pnpm fetch-mascots` reads each registry team's
> `image.maxpreps.io/school-mascot/{a}/{b}/{c}/{id}.gif` (the address the feeds publish as
> `schoolMascotUrl`, derived from the team's MaxPreps id, fetched at native size: with a size query
> MaxPreps crops a non-square logo to fill the square), trims the white margin, insets the art
> clear of the rounded corners (a full-bleed logo is drawn to the edge, and one on a solid colour
> block fills the tile with that colour, padded so the art sits in the middle; amended 2026-11-28,
> when the art of a transparent logo or an uneven block was found up to 9px off centre), and commits a square WebP per school for every tile
> size at 1× and 2× to `public/mascots/` (§7.1). That answers each objection below: nothing is
> hotlinked and no page makes a third-party request; every tile is the same size and inset; the
> requests are same-origin, under 1 KB on average for a row tile and lazy below the fold; and each logo sits on its own
> white square with the hairline ring, which reads on the dark theme too. `Team.mascotUrl` stays
> null in the snapshot. tests/catalog/schools/mascots.test.ts fails for a registry team without its tiles.
> A school whose MaxPreps mascot does not hold up as a tile (too small, or squeezed out of
> proportion) takes the same mark from a better source instead (`SOURCE_OVERRIDES` in the script):
> the school's own site for Monta Vista (a 68×68 MaxPreps gif), Lassen, Mira Mesa, Redwood and
> Saratoga, plus Patrick Henry's crest (the emblem the school uses on its site and social media, by
> the owner's choice), and SBLive/SI for Rancho Bernardo, La Costa Canyon, Marina, Live Oak and Huntington
> Beach. A different design is never swapped in. The original reasoning follows.

`schoolMascotUrl` is right there in `tableData`. The constraint forbids hotlinking and the
design doesn't want it: third-party asset, inconsistent size and background, 16 network requests
on the standings page, and it would fail in dark mode. `TeamMonogram` uses the hand-assigned
`abbr` for letters and `schoolColor1` / `schoolColor2` for fill and inset, with ink chosen by
measured contrast. `/about#sources` says this in one sentence.

### 12.5 There is a NEUTRAL-site split, not just home/away

`homeWins/Losses/Ties`, `awayWins/Losses/Ties` **and** `neutralWins/Losses/Ties` all exist. CCS
games are at neutral sites and some non-league tournaments are too. **Resolution:** `Team`
carries `neutral: Record3`, the desktop table has a `NEUT` column (all `0-0-0` today, honest,
56px), `Game.site` is `'home' | 'away' | 'neutral'`, and `MarginStrip`'s glyph row has a third
glyph `N`. **The column ships empty rather than appearing in November**, because a column that
materialises mid-season breaks the reader's model of the table.

### 12.6 The source publishes its own placement and pct, so the cross-check is cheap

See §9. The one substantive finding: MaxPreps ranks St. Ignatius (3-0-0, 1.000) above Saint
Francis (4-1-0, .800), so the league sorts on win percentage.

### 12.7 Recaps are one auto-generated sentence, always the same shape

Verified: *"On 9/24, the Saratoga varsity field hockey team lost their home conference game
against Santa Clara (CA) by a score of 3-2."* **Resolution:** §5.8 — the site writes its own
sentence from the score instead, winner first, 13px `--sx-text-2`, 2-line clamp, never
prominent, never an empty state.
**This is also why there is no live clock and no named-player lede anywhere in this spec**: the
payload contains neither, and inventing them in the most valuable rectangle on the site was
`editorial`'s one disqualifying move. **[R-12]**

### 12.8 Source map (for the implementer)

| Need | Source | Extraction |
|---|---|---|
| Division standings + colors + acronym + splits + streak | `maxpreps.com/ca/field-hockey/26-27/league/santa-clara-valley--{de-anza,el-camino}/?leagueid=…` | `<script id="__NEXT_DATA__" …>` → `props.pageProps.layoutProps.tableData[]`. **Match with `<script id="__NEXT_DATA__"[^>]*>`** — a `crossorigin` attribute sits between `id` and `type` |
| Contest IDs by date | same league scoreboard payload | `contestIdsByDate[]` |
| Per-game score, venue | `maxpreps.com/ca/field-hockey/game/…` | the `ld+json` block whose `@type === "SportsEvent"` (two blocks exist; the other is `BreadcrumbList`); it also exposes full `homeTeam` / `awayTeam` objects |
| Official CCS bracket | `maxpreps.com/tournament/…/2026-central-coast-section-field-hockey-championship.htm` | currently `<div class="not-published">This tournament bracket will go live when published.</div>` — which is exactly the §8 not-seeded state, and the authoritative link to put beside our projection |
| CCS dates & format | `2026-27_CCS_Playoff_Dates.pdf`, `field_hockey_bylaws_2026-27.pdf` | `pdftotext -layout`; fixed-width columns where date/day cells are **blank on continuation rows** — carry the last non-blank date forward |
| Prior-season final standings | `scval.com/standings/2025-26 Field Hockey standings.pdf` | `pdftotext -layout`; four stacked blocks in order DeAnza V, El Camino V, DeAnza JV, El Camino JV — **take blocks 1 and 2 only** |
| All-league awards | `scval.com/standings/SCVAL 2025-26 Field Hockey all league.pdf` | `pdftotext -layout`; an `OVERALL LEAGUE AWARDS:` section of `Award: School- Player` lines, then whitespace-aligned First/Second team tables |

Because two sources are scval.com PDFs, `/history/2025-26` additionally credits `scval.com`.
**The global attribution string stays exactly "Data from MaxPreps and SBLive/SI" on every
page**, with deep links, as the brief requires.

### 12.9 Site slug ↔ source slug map, and the abbr collision

Site slugs are chosen for humans and are **decoupled** from MaxPreps slugs; the mapping is an
explicit constant, never derived by string munging (`mitty` ≠ `archbishop-mitty`,
`st-ignatius` ≠ `st-ignatius-college-preparatory`, and St. Ignatius' MaxPreps school URL sits
under `/ca/san-francisco/`, not a Santa Clara city path).

```ts
// src/catalog/teams/teams.ts — the membership constant. THIS is the league, not the feed.
export const TEAMS = [
  // site slug          display              short          abbr  division     maxpreps slug
  ['cupertino',         'Cupertino',         'Cupertino',   'CU', 'de-anza',   'cupertino'],
  ['fremont',           'Fremont',           'Fremont',     'FR', 'de-anza',   'fremont'],
  ['homestead',         'Homestead',         'Homestead',   'HM', 'de-anza',   'homestead'],
  ['los-altos',         'Los Altos',         'Los Altos',   'LA', 'de-anza',   'los-altos'],
  ['saint-francis',     'Saint Francis',     'St Francis',  'SF', 'de-anza',   'saint-francis'],
  ['st-ignatius',       'St. Ignatius',      'St Ignatius', 'SI', 'de-anza',   'st-ignatius-college-preparatory'],
  ['valley-christian',  'Valley Christian',  'Valley Chr.', 'VC', 'de-anza',   'valley-christian'],
  ['wilcox',            'Wilcox',            'Wilcox',      'WX', 'de-anza',   'wilcox'],
  ['los-gatos',         'Los Gatos',         'Los Gatos',   'LG', 'el-camino', 'los-gatos'],
  ['lynbrook',          'Lynbrook',          'Lynbrook',    'LY', 'el-camino', 'lynbrook'],
  ['mitty',             'Archbishop Mitty',  'Mitty',       'MI', 'el-camino', 'archbishop-mitty'],
  ['monta-vista',       'Monta Vista',       'Monta Vista', 'MV', 'el-camino', 'monta-vista'],
  ['palo-alto',         'Palo Alto',         'Palo Alto',   'PA', 'el-camino', 'palo-alto'],
  ['presentation',      'Presentation',      'Presentation','PR', 'el-camino', 'presentation'],
  ['santa-clara',       'Santa Clara',       'Santa Clara', 'SC', 'el-camino', 'santa-clara'],
  ['saratoga',          'Saratoga',          'Saratoga',    'SG', 'el-camino', 'saratoga'],
] as const;
```

Abbreviations are **hand-assigned and asserted unique at build**. `SC` Santa Clara vs `SG`
Saratoga is the one collision that needed resolving; the source's `schoolNameAcronym` is used
only when it happens to be unique, otherwise this table wins. `TeamMonogram` therefore never
renders two identical squares in one division.

---

## 13. Appendix B — resolution index

Every weakness either judge named against the winner, and every graft they asked for.

| # | Judge finding | Resolution | § |
|---|---|---|---|
| R-1 | GD bar painted in win/loss hues — same green means both "won" and "positive quantity" | Bar is **hueless ink**; polarity is side-of-zero + the signed numeral. Hued alternatives shown failing the validator | 5.6, 6.3 |
| R-2 | One GD scale shared across both divisions squashes De Anza | **Per-division domain** (30 / 43), printed in each footnote, with "not comparable" stated | 5.6, 12.3 |
| R-3 | `/teams` has no phone nav entry | **Five-tab** bottom bar, 78px each = 390px exactly | 1.3, 3.1 |
| R-4 | No per-game URL, so no OG card for the most-shared object | **`/game/[id]`**, 174 static pages + per-game `opengraph-image` | 1.1, 3.5 |
| R-5 | 104px (16%) of permanent chrome | Top bar to **44px** with the freshness stamp merged into it; 100px total, and 28px returned to every fold | 1.3 |
| R-6 | Wireframe data invented; layout never stress-tested; Wilcox would be dropped | Every wireframe drawn against the **verified 2026-09-28 payload**, pinned team is **Homestead 0-5-0 with a genuine 0 GF and LLLLL**; membership is a repo constant left-joined | 2, 12.1 |
| R-7 | Phone shows Last 3, everything else Last 5 | **Last 5 everywhere**, enabled by the two-line 60px phone row; column arithmetic summed to 358px | 3.2, 5.5 |
| R-8 | Reflow claimed at 200% (data-dense) | **400% at 320px**, one column, no scrollable data table | 10.8 |
| R-9 | Least distinctive of the three; 11 type steps, three inside 2px | **Rule-and-kicker** as the signature move; type scale cut to **8 steps with 2 clamps** | 4.2, 4.3, 7.2 |
| R-10 | 44px targets overflowing 40px rows (data-dense) | Standings row is a **60px block-level `<a>`**; hit area is exactly the row | 3.2, 10.7 |
| R-11 | Audience drift: WHO'S HOT, schedule strength, PTS, 8×8 matrix | **All cut**, named as cut | 1.2, 6.2 |
| R-12 | Live clock and named-player lede that the data cannot produce | **Deleted**; no `cacheLife('minutes')`, no `LiveRefresh`, no `LIVE` label (an in-progress game renders as scheduled); `/about#updates` says live scores are not collected | 1.2, 5.2, 12.7 |
| R-13 | Sparkline in a stat tile after arguing against it | **No sparkline anywhere** | 6.2, 7.7 |
| R-14 | Non-league as a second hue / lighter step | **Outline column** (shape) in `MarginStrip`; `NL` word + 2px rule in lists; `?` tick for unplayed games and the `H/A/N` glyph row adopted | 5.4, 5.7 |
| R-15 | Untested cross-role collision between division hues and status hues | **Divisions have no hue.** The collision is shown failing at ΔE 4.0–5.0 and the channel is deleted | 6.4 |
| R-16 | Contrast asserted in prose, not gated | **Vitest assertion over the token map**, plus two named lintable exclusions | 4.1, 10.9 |
| R-17 | `@theme inline` shadows self-referential and dead (editorial) | Shadows are literal values in `:root`, aliased **once** into `@theme inline` | 4.2, 4.4 |
| R-18 | Client-component count softer than claimed | **Four** modules, named; scroll-spy and the JS tooltip deleted (CSS `:focus-visible` does the tooltip) | 7, 5.7 |
| R-19 | Winner-by-weight is a free fourth channel (editorial) | Adopted into `ScoreCell` / `GameRow`: winner 600 in `--sx-text`, loser 400 in `--sx-text-2` | 5.2, 6.5 |
| R-20 | Fill-vs-outline oversold as a redundant channel | `ResultChip` has **one** treatment; the honest fourth channel is the score's weight | 6.5, 7.5 |
| R-21 | One hex meaning three things (accent / GD-positive / "likely" tier) | No ordinal ramp ships; berth statuses are **written words** + a 2px rule; `BerthMeter` is the only accent mark on `/playoffs` | 6.6, 7.10, 7.11 |

**Grafted, with credit:** rule-and-kicker · hueless GD bar · `ScoreCell` as the never-0-0
owner with superscript deciders · winner-by-weight · contrast-as-a-test · `outline-offset: -2px`
on sticky heads · fluid clamps · the two-line phone standings row · "say what is true, say when
it changes" · active filter chips on zero results · non-league under its own eyebrow ·
stale-snapshot footer · per-game URLs with OG cards (all *editorial*). §9 wholesale ·
`renderScore` + Zod contract · per-division GD domain · cross-role palette validation ·
published cross-check log · greyscale CI gate · build-time recap cleanup · empty `NEUT` column ·
`content-visibility` on date groups · "who we haven't beaten" · `BerthMeter` + ordinal word
chips · `MarginStrip`'s outline/`?`-tick/`H-A-N` treatment · slug map and abbr uniqueness assert
(all *data-dense*).

*Later (2026-10):* `ScoreCell` was retired once no route rendered it. The never-0-0 owner is
`describeGame` (src/site/shared/games/describe-game.ts) over `renderScore`, and every score glyph goes through
`ScoreGlyph` (§7.4). R-19 and the line above are kept as the record of what was adopted.

*Later (2026-10):* the server-side pin channel (`highlightSlug` on `StandingsTable`,
`DivisionStandings` and `PlayoffBracket`, drawing `.sx-pinned`) was removed: no static page can
know the pin, so no caller ever passed it. A pinned row is marked only by `[data-pinned]` on its
`data-team-slug` (§15), and `.sx-pinned` survives as the home pinned card's static class.

---

## 14. Build checklist, ordered by dependency

Nothing in a later step can be correct before the step above it. Each step ends in something
verifiable.

**1 — Data contract.** `src/catalog/teams/teams.ts` (the 16-team membership constant + slug/abbr map, with
the build-time uniqueness assert) and `src/domain/snapshot/snapshot-schema.ts` (the Zod schema and all five
invariants of §5.1, the left-join against the feed, the cross-check step, and the recap
cleanup of §5.8). *Done when:* the schema **rejects** a final game with a null score, a
non-final carrying a score, and a feed that yields fewer than 16 teams — and the cross-check
emits the Fremont mismatch.

**2 — Tokens and theme.** `app/globals.css` from §4.2 verbatim, plus the ~380-byte pre-paint
theme script in `layout.tsx` and `next/font/google` `Geist` + `Geist_Mono` (`latin`, `swap`).
*Done when:* an empty page is correct in light, dark, OS-dark-with-a-light-stamp,
`prefers-reduced-motion`, and `forced-colors: active` — **before any component exists.**

**3 — Contrast gate.** The Vitest suite of §10.9(d) over the token map, asserting §4.1's table
and the two named exclusions. *Done when:* changing one token hex fails `pnpm test`.

**4 — Result primitives.** `renderScore` · `ScoreCell` · `StatusLabel` · `Tag` ·
`ResultChip` · `FormStrip` · `TeamMonogram` (with the build-time `onPrimary` computation).
*Done when:* all **eleven** rows of §5.2's table are unit-tested, including the genuine `0-0`
final and the shootout whose goal score stays level.

**5 — Chrome and the signature.** `SectionHeader` (rule-and-kicker) · `TopNav` ·
`BottomTabBar` (5 × 78px) · `Attribution` with the stale-snapshot state · `EmptyState` ·
`ExternalLink` · `LastUpdated` · `ThemeToggle`. *Done when:* a bare page at 390px has exactly
100px of chrome and the kicker reads right in both themes.

**6 — Standings.** `GoalDiffBar` → `StandingsTable` (`phone` first, then `desktop`, `mini`,
`archive`) → `/standings`. This is the hardest layout on the site. *Done when:* **rows 1–7 of
8 are above the fold at 390×664 with zero horizontal scroll**, the per-division domain is in
the footnote, Wilcox renders in the no-results state, and the `⚑` footnote is live. If seven
rows don't fit, the type scale is wrong and everything after this inherits the mistake.

**7 — Games.** `GameRow` / `GameCard` / `ScoreBoard` → `/game/[id]` (+ `generateMetadata`,
`opengraph-image`) → `/scores/[date]` → `/schedule` **with the complete list server-rendered
first**, then `ScheduleFilters` layered on inside `<Suspense>`. *Done when:* `/schedule` is
fully usable with JavaScript disabled and filtering makes no network request.

**8 — Teams.** `StatTile` → `/teams` → `/teams/[slug]`: identity, tiles, `LAST`, `NEXT`,
`FORM`, then `MarginStrip` **with its `<details>` table twin built at the same time**, splits,
"who we haven't beaten", and the two game logs under separate eyebrows. *Done when:* Wilcox's
page is complete and useful with no results at all, and Homestead's `MarginStrip` renders five
real columns below the zero rule.

**9 — Personalization.** `PinControl` → `MyTeamCard` → the `/` composition, both the pinned
and unpinned folds. *Done when:* the page is correct with `localStorage` blocked, with an
unknown pinned slug, and with no pin at all — and CLS is 0 in all three.

**10 — Playoffs.** `BerthMeter` → `PlayoffProjection` → `/playoffs` in the **not-seeded mode
first** (it is the live state for the next five weeks) → `PlayoffBracket` (phone rounds, then
the desktop CSS-grid elbows). *Done when:* there is no skeleton bracket before Nov 2 and every
status is a written word.

**11 — Long tail.** `/history/2025-26` · `/about` with all eight anchors and the cross-check
table · `app/sitemap.ts` · `app/robots.ts` · `manifest.webmanifest` · root and per-team OG
images. *Done when:* every standings footnote's `/about#standings` link resolves to the right
anchor.

**12 — Gates.** Wire §10.9 into CI: `axe` on every route in both themes · the **grayscale
screenshot diff** · the `forced-colors` screenshot · the token-contrast suite · the
"no `0-0` on a non-final" assertion · the 16-teams / unique-abbr assertion · a Lighthouse
budget check. *Done when:* a PR that recolors a chip and drops the letter **fails**.

**13 — Performance pass.** Verify the budgets: all 10 route families prerendered
(`generateStaticParams` over 16 teams, ~50 dates, 174 games); **four** client modules and
first-load JS ≤ 40 KB gzipped beyond the framework; zero chart JS; zero image requests on the
critical path; `content-visibility` on `/schedule`'s date groups; the snapshot split so
`/` never ships 174 venue addresses. Targets: **LCP < 1.2s** on 4G / mid-tier Android (the LCP
element on `/` is text), **TBT < 100ms**, **CLS < 0.02**, `/` under **120 KB** gzipped
including fonts. Caching: immutable hashed assets, HTML
`s-maxage=300, stale-while-revalidate=86400`. *(Superseded 2026-10-08: HTML is now
`public, max-age=0, must-revalidate` with an ETag, because browsers honored the
`stale-while-revalidate` and showed day-old scores; see `next.config.ts`.)*

---

*End of spec. The palette in §6.6 passes `--pairs all` on seven surfaces across both modes with
`exit=0`; the contrast matrix in §4.1 is measured output, not assertion; and §13 accounts for
every weakness both judges raised.*

---

## 15. Multi-league amendment (2026-10)

The site was designed (§1-§14) for one league: SCVAL's 15 teams. It now covers **four leagues and
43 teams**: SCVAL, BVAL and PCAL in the CIF Central Coast Section, and MCAL in the North Coast
Section. Sections 1-14 are kept as written for history; this section lists what changed and wins
wherever it disagrees with them. The rule that every other part of the design still stands is
deliberate: static rendering, no `searchParams`, "today" from the snapshot's `fetchedAt`, the
rule-and-kicker headers, two data hues, the never-0-0 rule and the phone-first chrome are all
unchanged.

### 15.1 Decisions this reverses

| Earlier decision | Now | Why |
|---|---|---|
| §1.2 "No search. 16 teams, 10 pages; `/teams` beats a search box." | A zero-network team finder (`src/catalog/teams/team-search.ts`, `src/site/shared/search/TeamFinder.tsx`) over a pre-serialized 43-team index: it filters the server-rendered list on `/teams` and pins a team from the home page. Results are ordinary links or buttons in DOM order with a polite live region; no combobox. Without JavaScript the full grouped list is the page. | 43 schools across four leagues is too many to scan; "find my school" is the first task of every visitor. |
| §1.2 "No division sub-routes." | `/standings/[league]` and `/schedule/[league]` (4 pages each) and `/playoffs/[league]` (leagues with their own tournament: MCAL). `/standings` stays an all-league page of compact tables whose `#de-anza` and `#el-camino` anchors still resolve with no JavaScript; `/schedule` becomes a light index that keeps `#YYYY-MM-DD` anchors. | One 500-game schedule page would break the "every list page stays fast" budget; a shared "/standings/bval" link should preview BVAL. |
| §3.1's wireframe labels the fifth phone tab "CCS" (decision 3 above already calls it Playoffs) | "Playoffs" (still 5 tabs: 78 px each at 390 px, 64 px at 320 px, where the label measures about 47-52 px). | MCAL is in the North Coast Section, which has no field hockey championship, so "CCS" would be false for a quarter of the teams. |
| §3.1 / §7.12 the 15-tile team picker on the home page | The finder plus per-league team lists inside each league panel (and four league cards on a first visit). | A 43-tile picker does not fit a phone fold; each league's tiles are server-rendered in its own panel. |
| §10.12 "exactly two things stored" | Three: theme, pinned team and the league (`scvalfh.league`). | See 15.3. |
| §3.1's 240 px reserved height for the pinned card | The pinned card's height is **measured** at its longest real content and set per breakpoint on the card box. | The built card already exceeded 240 px (up to about 370 px below 390 px wide), and the new postseason line makes it longer. |

### 15.2 Routes

All static; every dynamic route has `generateStaticParams` and `dynamicParams = false`, and an
unknown param is a 404 (including its OG image).

| URL | Answers | Pages |
|---|---|---|
| `/` | "What just happened in **my** league, and when is my team's next game?" | 1 |
| `/standings` | every division as a compact full table, grouped section → league → division, with `#ccs #ncs #scval #de-anza #el-camino #bval #mt-hamilton #santa-teresa #pcal #mcal #marin-county` | 1 |
| `/standings/[league]` | "Where do **we** stand?" the full page for one league | 4 |
| `/schedule` | league cards, recent and next game days grouped by league, and an "Every game day" index of `#YYYY-MM-DD` rows | 1 |
| `/schedule/[league]` | one league's whole season with the client filters | 4 |
| `/scores/[date]` | one day grouped by league, then "Non-league" | one per game date |
| `/game/[id]` | the shareable game, at its slug (`<date>-<away>-at-<home>`); every URL it had before, its old id URL included, redirects to it | one per game |
| `/teams`, `/teams/[slug]` | find my school (grouped section → league → division); one team | 1 and 43 |
| `/playoffs` | the CCS picture: `#scval #bval #pcal`, key dates, bracket | 1 |
| `/playoffs/[league]` | league tournaments: `/playoffs/mcal` | 1 |
| `/history/2025-26`, `/about` | 2025-26 history by league (SCVAL and BVAL tables and awards; PCAL and MCAL marked unavailable, with the reason); per-league rules, health, sources, backfills, dropped contests | 1 each |

Headings on the grouped pages (`/standings`, `/teams`): a section is an h2 `SectionHeader`
(kicker `Central Coast Section` or `North Coast Section`), each league an h3, each division a plain
h4 (omitted for PCAL and MCAL, which have one division and no division label anywhere).

### 15.3 The remembered league and the pre-paint scope

A visitor can choose the league they care about; the home page then shows only that league's panel.
The choice is `localStorage['scvalfh.league']` (a league id, or `all`) and is written **only** by an
explicit act: a tap on a home league chip, the "Show <league> here" button on a league card, or
pinning a team (which writes the team's league). Following a link and tapping a link-mode chip never
write it, so a pasted `/standings/bval` does not change anyone's home page.

Two separate inline `<head>` scripts run before first paint: the unchanged pinned-team script and a
new prefs script that stamps `<html data-league data-pin data-js>` (and `data-pin-stale` for a stored
pin that is no longer a team). Generated CSS then shows only that league's panel and hides the rest
with `display: none`, so **every league's content is in the static HTML**, switching is a pure
attribute change, there is no CSS reordering (DOM order is visual order) and layout shift is 0.
With JavaScript off or storage blocked there is no attribute, the page is the first-visit view
("Find your team" and four league cards, never an SCVAL default) and every link works. After
hydration the Scores, Table and Playoffs links follow the page's league, or the remembered one.
Focus after a write moves to the league panel heading or the My-team heading (WCAG 2.4.3).

### 15.4 LeagueSwitcher

One component, three modes: `scope` (home: buttons that write the league, disabled until
hydrated, with a polite live region), `link` (`/standings/[league]`, `/schedule/[league]`: plain
links that never write) and `anchor` (`/standings`, `/teams`, `/playoffs`: `#id` links, plus a
route link where a league has its own page, as /playoffs' tournament leagues do; a `#id` chip is a
plain `<a>`, a route chip a `<Link prefetch={false}>`). The chip is `text-micro` weight 600,
`min-h-11 min-w-11` with 6 px of side padding (`.sx-league-chip`, `padding-inline: 0.375rem`; 0.5rem until §30), 3 px between the check and the word, a 4 px gap between chips and `flex-wrap`, so 200% text zoom wraps instead of clipping. Measured at 320 px the five-chip row (All, SCVAL, BVAL, PCAL, MCAL) is
about **273 px**, inside the 288 px content width. There are no visible section captions: the chips
sit in two lists labelled for assistive technology ("Central Coast Section" and "North Coast
Section") separated by a hairline. The selected chip is inverse ink (`--sx-text` fill,
`--sx-surface` text, §26.1), weight 600, and a drawn check (`.sx-check`, `aria-hidden`), never
color alone, so it survives the §10.9b grayscale gate. It keeps that fill under the pointer: the
hover plane applies only to unselected chips. Scope and link chips always lay the check out and show
it only on the selected chip, so a chip has one width in every state and on every league page; the
check is a 0.6667em box drawn by a CSS mask, never the ✓ glyph, which the served Geist subset lacks
(its width came from a system font). Measured 2026-10-18: a per-league row (All and five NorCal
chips) is 347 px, one line from 390 px on every league page; SoCal's is 335 px, one line from
375 px; at 375 px NorCal is two lines on every league page. The schedule filter pills (§7.13) draw
their selected state the same way: inverse ink and the drawn check, not the accent wash.

### 15.5 Leagues get no hue

§6.4 removed a categorical hue for divisions because a division-orange failed the validator against
loss-coral and the fix was to need no color at all. That extends to leagues: **the four leagues have
no color anywhere**, not in chips, bars, badges, the OG cards or the berth meters. A league is named
in text (`SCVAL`, `BVAL`, `PCAL`, `MCAL`), by the panel it sits in and by its section kicker. The
two data hues remain win and loss only.

### 15.6 Home page: league panels and the fold

The home page's composition, in DOM order: the page header (visible h1 "NorCal High School Field Hockey Teams", with
the four league names in its sr-only title), the My-team slot (hidden until there is a pin, a league
or a stale pin), the scope `LeagueSwitcher`, the first-visit "Find your team" block, then one
`<section data-scope="<league>">` per league (phase lead, latest scores, mini standings, next games,
the league's team tiles, the postseason card and a one-line strip of the other leagues' leaders),
and a cross-league "latest" block shown on the first visit.

Mini standings are driven by each division's config, never by a map keyed by division id in the
component: SCVAL 4 rows, no line; Mt. Hamilton 4 rows with an "Automatic-berth line" after 3 (the "AQ line"
before §32.4); Santa Teresa 3 rows with a "Play-in host" line after 1; PCAL 7 rows with an "Automatic-berth line"
after 2; MCAL 7 rows with a
"Tournament line" after 6. The line is a labelled separator row, never only a rule (WCAG 1.3.1).
MCAL's postseason card has no berth meter and no CCS date: NCS pages describe no CCS concept.

**Fold targets** (phone, measured in a real browser by `scripts/checks/a11y-axe.mjs`, which prints the
measured values in CI; this section states the targets, never a measurement):

- pinned team, 390 x 664: the whole pinned card is above the fold;
- pinned team, 390 x 844: at least 2 Latest rows are above the fold as well;
- a league chosen but no team pinned, 390 x 664: at least 2 Latest rows are above the fold (the
  estimate that makes it plausible is top bar 48 + header about 100 + My-team heading 44 + compact
  slot 128 + switcher 44 + panel heading 44 + Latest heading 44, about 452 px, leaving the rows
  within the 608 px between the bars).

The pinned card's own height is measured at its longest real content (two-line Next, a team with no
results, the longest postseason line) at 320, 360, 390 and 768 px and recorded in a comment at the
component; this supersedes §3.1's 240 px. The pinned card's postseason line is one line that fits
a 320px card (288px of text) and shows the short form: "Today: <label>" during the regular season,
"Final: <label>" after it. For a place shared across two rungs, whose full label carries a tiebreak
citation, the card shows the two rungs' badges plus "(tied)" instead (e.g. "Today: Play-in or No AQ
route (tied)"; `HomeTeamView.postseasonShort`, set only for those ties). The full sentence ("If the
season ended today: <label>" / "Final place: <label>") remains the line's accessible text and its
`title`, and lives in full on the team page (`postseasonCardLine` in
`components/home/home-types.ts` picks the visible form).

### 15.7 GP, LEFT, MAX and the missing-results line

The standings table gains a **GP** column everywhere (the phone two-line row carries
`<counted>/<scheduled> GP`) and, on desktop, **LEFT** (league games with no counted result yet:
still to play, or played and not reported) and **MAX** (the most points a team could reach if it won
all of them: a ceiling, not a projection). Where teams have played unequal numbers of games a footnote
says that points favor teams that have played more. Above the table, a single line, "⚑ 1 official
league result missing — listed below the table" (or "⚑ N official league results missing …"), links to the official
league games dated in the past with no counted result; they are listed by team and date and never
counted. A result sourced from si.com carries a † on the row with a footnote (see 15.9). PCAL's and
BVAL's co-champion label appears only after the league's regular phase.

### 15.8 Copy rules

- **Kickers are sentence case and rendered as written** (`SectionHeader` does not transform case):
  `Central Coast Section`, `League table`, never an upper-cased label.
- **No "eliminated"**, anywhere, in any case. Places off the ladder read "No automatic berth" in all
  three CCS leagues (§32.4, 2026-10-31; before it BVAL and PCAL read "No automatic-berth route" and SCVAL
  "No automatic path").
- **MaxPreps' internal label for PCAL's table is never shown.** It is data only (see
  `docs/DATA-SOURCES.md` §2); the site says "PCAL". The one lowercase slug inside a MaxPreps link
  is the only allowed occurrence of it in built output.
- A missing score is never rendered as 0-0.
- Counts use real plurals; no "result(s)".
- No CCS concept inside an MCAL page's `<main>` (no "automatic qualifier", "at-large", "CCS
  Division", "CCS picture"); no division label on PCAL or MCAL pages.
- "Co-champions" appears only after that league's regular phase.
- Branding: `NorCal High School Field Hockey` (header wordmark `NorCal HS Field Hockey`, `NorCal HS FH`
  below 1280px; no FH badge), with a scope note naming exactly the
  four leagues. `scripts/checks/assert-copy.ts` scans the built HTML for the rules above.

### 15.9 si.com and the source line

Owner decision D2 lets si.com backfill MaxPreps under ten mechanical rules (see
`docs/DATA-SOURCES.md` §5.2). The design consequence is a marker, never a color: a game row's status
chip carries a † with the accessible text "Score via si.com" for such a score, the game page's source
line reads "Score via High School on SI (si.com)" with both links, a standings row that includes one
carries a † and a footnote, and `/about#backfills` lists every one with both values and the rule.
On a game row the † is StatusLabel's SourceMark, a sans footnote mark, not a `Tag` (§7.16).

### 15.10 Budgets

Fail CI (`scripts/checks/assert-budgets.ts`), against baselines captured from `main` before the change:
`data/field-hockey/snapshot.json` at most 1.6 MB raw (warn above 1.2 MB); `/` HTML gzip and RSC gzip each at
most 2.2 x baseline (2.0 x until 2026-10-03; see §16.4); first-load client JS for `/`, `/schedule/<league>`, `/teams` and
`/standings/<league>` each at most baseline + 20 KB (24 KB since the dependency update of 2026-11-10: `scripts/checks/assert-budgets.ts`; this catches the config, registry or zod
leaking into the browser: the client boundary forbids it); `/standings` (overview) at most 1.0 x its
baseline gzip; each `/standings/<league>` and `/schedule/<league>` at most 1.25 x; the `/schedule`
index at most 0.5 x; `/teams` at most 3.0 x; `/playoffs` at most 2.0 x; the Cloudflare Worker at
most baseline + 600 KB. The original §13 budgets (LCP, TBT, CLS, 40 KB of app JS beyond the
framework) still apply.

(Extended by §22: a fifth league, the EAL, in a third section, the Northern Section; 49 teams.)
(Extended by §24: nine leagues in five sections and two regions, 99 teams; the page-weight
multipliers and the Worker allowance were raised from a measurement on 2026-10-06, §24.6. With the
three independents, 102 teams, no page line moved, §24.9; the five independents' table, §24.10.)

## 16. Leaders amendment (2026-10)

The site gains one page, `/leaders`: leaderboards across all four leagues. §1.2 kept "who's hot"
style material off the site because it served a coach rather than a parent; the owner has since
asked for site-wide leaders, so this section adds them and wins where §1-§15 disagree. Everything
else stands: static rendering, "today" from the snapshot, no new hue (§6.4, §15.5), no new chart
(decision 8: the boards are tables), and the copy rules of §15.8.

### 16.1 The page

| URL | Answers | Pages |
|---|---|---|
| `/leaders` | "Who leads the whole site?" `#players` (most points, assists, saves, clean sheets) and `#schools` (best record, best league record, most goals per game, fewest goals allowed per game, most clean sheets); each board has its own anchor (`#most-points`, `#best-record`, …) | 1 |

The page is built by `src/site/features/leaders/leaders-view.ts` from the two files every other page reads,
so a player's line is the one on their team page and a school's record is the one in its standings row.
Each board is one table (`src/site/features/leaders/LeaderBoardTable.tsx`): place, name (the player's team
and league on a second line, then the grade and position the team page's roster gives, or the
school's league), and at most three numeric columns, so a 320px phone needs no scroller. The column a board ranks on is bold. Boards sit one per row on a phone and
two per row from 1024px. It has no OG card of its own (`ROOT_OG_IMAGE`, like `/schedule`).
(Amended by §23: `#schools` now comes first, the Elo board is its last board, and a player board
opens to 25th.)

### 16.2 Ranking and honesty

- **Shared places.** Standard competition ranking (1, 2, 2, 4), printed as `T2` with "tied for 2nd"
  for a screen reader, as the standings tables do; tied rows are listed by name. A board lists the
  places up to 10th and never more than 15 rows: a tie for the last place shown that would pass 15 is
  counted in a line ("4 more players share 10th, with 2 assists each.") instead, and a tie for 1st
  that long is the whole board ("16 goalkeepers share 1st, …"), never an empty-board message. The
  goals-per-game boards split equal rates by more games played, so a shared place there is an
  equal rate over the same number of games. (Superseded by §23: a board lists every row tied for
  its last place, however many, and no line counts a tie instead.)
- **Player boards rank only what coaches enter.** A stat a team does not track is null for its
  players (src/domain/players/player-stats-schema.ts) and never ranks as a 0; a 0 never makes a board. The heading
  meta says how many teams a board covers ("From 11 teams"), the note under it names the shorter of
  the two lists (the teams that do enter the stat, or the teams with stats that do not), the section
  names every team with no stats at all, and every team whose totals are behind its finals, by the
  team page's own `gamesSinceUpdate` rule. "Clean sheets" are MaxPreps' goalkeeper shutouts.
- **School boards cover every team.** Records are the `Standing` rows (`overall`: every final;
  `computed`: the league games the table counts). Clean sheets and goals per game come from the same
  finals, with forfeits left out as the standings leave them out of goals (§11.6). A record or a rate
  needs at least half the median team's number of results, rounded up (a 1-0 team does not top a
  table of ten-game seasons); the teams below the line are named with their count. A forfeit counts
  toward a record but not toward a rate, so a school that the rate boards leave out for that reason
  is named in a sentence of its own. The league-record
  board compares win percentages, not points, because leagues play different numbers of league games.
- **The pinned team.** Every row carries `data-team-slug`, so the pinned-team script and
  `PinnedTeamMarks` draw the accent rule and the hidden "Your team" note on the pinned team's rows (on
  a player board, all of its players).

### 16.3 Navigation and the top bar

Leaders is the eighth desktop nav link (after Teams). The phone bar keeps its five tabs (§15.1); the
footer links `/leaders` at every width, as it does the archive, and every team page's Player stats
heading links to `/leaders#players`. Eight links needed room in the 64px bar, measured in Chromium
with the widest stamp ("Updated Nov 30 12:48 PM") forced in: the nav capsules' side padding is 8px
below 1024px (it was 10px, which put the theme toggle 21px into the right gutter at 768); the stamp
returns at 944px (59rem) instead of 896, leaving about 29px; and its weekday waits for 1280, since at
1024 it left about 3px. `src/site/shell/SiteHeader.tsx` records the numbers. (Superseded by
§18: Leaders is now a phone tab, the desktop nav is back to seven links, and the header spacing is
back to what it was.)

### 16.4 Budgets

`/leaders` HTML gzip at most 1.0 x the `standings` baseline (about 28 KB on 2026-10-03; nine boards
of at most 15 rows cannot grow with the season), and its first-load JS at most the `standings`
baseline + 20 KB (24 KB since 2026-11-10). The page ships no client component of its own. (The HTML line is 1.2 x since §23.)

The home page's budget moved from 2.0 x to 2.2 x its baseline the same day. The 2026-10-03 data
refresh had taken `/` to 51.2 KB HTML gzip, over the 49.9 KB line, before any of this. Two savings
came first:
- the monogram tile's eight utility classes became one `.sx-monogram` rule;
- the pinned card's 43 views now carry only a `slug` and read the team's name, short name and
  colors from the search index the card already receives, where they had been a second copy in
  every view.

The small home tiles (20 and 24px) also stopped shipping the second school color, which a monogram
draws only from 40px. That took `/` to 48.1 KB HTML and 28.4 KB RSC. The new line (54.9 KB HTML,
33.9 KB RSC) leaves about 12% for what the season adds to the page (postseason lines and cards),
not for a new section.

---

## 17. Clubs amendment (2026-10)

The site gained club field hockey: which youth clubs the players on the 43 tracked varsity rosters
play for, or played for, according to public pages that name both. The data is `data/field-hockey/clubs.json`,
research done by hand on 2026-10-03 and checked twice (`docs/DATA-SOURCES.md` §1.1j2, README
"Clubs"); nothing refreshes it. This section records what the pages answer, the rules they keep and
how they are laid out. Everything in §1-§15 still stands: static rendering, the rule-and-kicker
headers, two data hues, lists that reflow, the phone-first chrome.

### 17.1 Routes and what they answer

| URL | Answers | Pages |
|---|---|---|
| `/clubs` | "Which clubs do players here play for?" | 1 |
| `/clubs/[slug]` | "Who here plays for this club, and how do we know?" | 13 |

Both are static; `/clubs/[slug]` has `generateStaticParams` over the file and
`dynamicParams = false`, so `/clubs/nope` is the root 404. Every club gets a page, including the
seven no tracked player is tied to: what the club is and what it runs is true either way, and the
empty state says what was and was not found (§8).

- **`/clubs`.** A lede that answers the question in one sentence (players, schools, clubs, and the
  two clubs with the most ties), then one section per region in a fixed order (San Francisco, the
  Peninsula, the South Bay, the East Bay, Marin, the Central Coast, then the rest; §24.12 adds the
  Southern California areas before the rest, and scopes each section to its half of the site), then "How
  players are matched" (`#how-matched`): who is listed, the linking rule, the two-pass check and
  its date, what "current", "earlier" and "listed by" mean, and that recall is partial. Each club row: the
  display name linking its page, the full name and city, the count of tied players (current and
  earlier stated apart when both exist: "10 players: 2 current, 8 earlier or not known to be
  current"), and their schools.
- **`/clubs/[slug]`.** Identity (the display name with the full name under it in the same h1, the
  city and region, the founding year, the description, the website as an external pill), then
  "Players from tracked high school rosters", then "Teams and programs" when the club lists any,
  then "Where this comes from": the club's own roster pages and the other pages the record was read
  from ("Pages about the club"; a roster page is listed once, under the rosters, not again there),
  with a sentence saying that only tracked players are named here (and, where the club has a public
  roster, that it lists many more players than this page does). Each player row: the name; the
  school linking `/teams/<slug>#roster`, the grade and the club team when known (in soccer, in one
  shape for every club whatever the source wrote: the team's own name, then its league, then the
  birth years when the source gives them, as "Juventus ECNL G2010", "ECNL RL G2008/09", "Quicksilver
  Green GA", with no club name or age group (U17);
  `src/site/words/club-team-words.ts`; and where a tie cites a league roster, the team is one of
  that roster's, the one the league marks the player First Team on, not an older profile's "ECNL":
  data/soccer/clubs.json's notes, since 2026-11-25); the status (§17.3);
  and the source links. The list's lede says recall is partial, as the empty state does. In "Teams
  and programs", the page most programs were read from (when two or more were) is linked once, under
  the list ("Listed on the club’s site: Programs overview", or "Programs without a link of their own
  are listed on the club’s site: …" when some rows keep one); a row links its own page only when
  that page is another. Each link's accessible name is its own: a row's leads with the program ("U19
  Hawks Blue: SportsRecruits team page"), the shared one with the section ("Teams and programs:
  Program overview"), so it never reads as the same-named link under "Pages about the club".
- **In the volleyball build** (since 2026-12-12, §17.7) `/clubs/[slug]` is also the club's one page in the NCVA
  league: its teams by season and age group come after the club's links, its players are grouped by team, and `/clubs`
  gives each club its count of teams in the league.
- **Links in, not nav.** The tab bar and the desktop nav are unchanged and light nothing on these
  pages. `/clubs` is linked from `/teams` (one quiet line), from the Roster section of every team
  page (the "Club teams" header action, §17.4), and from `/about`'s sources (`#clubs-coverage`).
  A club page's eyebrow links back to `/clubs`.
- **The clubs from other states** are not here: each club at the national tournaments has its page at
  `/national-clubs/<club>` (§59), since a club with no tied player has no club ties to show. `/clubs` links that
  index, and a club here with a national page links it ("Every tournament for SF Hawks").
- **Metadata** follows the team pages: a club page's title is the club's full name (its og:title
  the display name), and its description names the club, its city and how many tracked players
  are tied to it, and ends "Unofficial and incomplete." as `/clubs`' does. No title or description
  names a player.

### 17.2 Privacy posture

The players are minors, so the pages are narrower than the data:

- **Only rows on the tracked varsity rosters are named**, joined on team slug + MaxPreps athleteId
  and shown under the roster's own spelling; JV rows are out. A club's own roster names many more
  players: the club page links it and names none of them. (One exception since 2026-12-13, the owner's
  decision, in the volleyball build alone: a club team's season page lists the team's whole NCVA league
  roster by name, §43. The rule holds on every other page of every build.)
- **A source's verbatim quote, an affiliation's `basis` and its `confidence` are never rendered.**
  They are not in the view types (`src/site/features/clubs/club-view.ts`), and `scripts/checks/assert-copy.ts`
  fails the build on any page whose text, entities decoded and RSC payload included, contains a
  basis, a whole fragment of a quote of 40 or more letters and digits, or an excerpt of one that long
  in which at least 20 letters and digits are not public names (schools, clubs, colleges, cities,
  rostered players: `scripts/checks/lib/public-terms.ts`), so a truncated quote is caught too while a school
  printed beside its city is not (`affiliationLeaks`, also run by `tests/site/features/clubs/club-view.test.ts` over
  the rendered routes). Both can name people who are not on the rosters. The one thing excused is a coincidence: a page not built from the clubs file that prints
  and cites the very document a quote copies (`/history/2025-26` prints the SCVAL all-league PDF,
  which four quotes cite) is not leaking it.
- **Metadata names no player.** A title or description travels further than the page.
- **Link labels are never read from a URL path**, only from the source kind and the host ("NCSA
  profile", "club roster", "Gilroy Dispatch"), apart from page-type tests (`/athlete/`, `/roster`,
  `/organization/`). A label stays true when a page moves, and a name in a slug is never printed.
- **Club records name no individual** (no coaches, no directors), and no source is social media.

### 17.3 Status words

Status is always written out, never a color or an icon, and "listed" is the third state: a club a
source names without saying whether the player is still with it is never worded as current,
whatever date the source gives.

| `asOf` | current | past | unknown |
|---|---|---|---|
| a day, month or year | Current, as of Jul 8, 2026 | Earlier, Jul 18, 2025 | Listed by the Gilroy Dispatch, Jul 18, 2025 |
| a season | Current, 2025-26 season | Earlier, 2024-25 season | Listed by NCSA, 2024-25 season |
| a range | Current, 2025–2026 | Earlier, 2019–2022 | Listed by NCSA, 2015–2018 |
| none | Current | Earlier | Listed by NCSA; no date given |

"Listed by" names the source whose own date is the `asOf`, else the first source. On a club page
the player list is split into "Current" and "Earlier" ("Earlier, or not known to be current" when a
listed tie is in it), with h3 labels only when both groups exist; each row states its own status
either way.

### 17.4 The roster club line

A player a public page ties to a club gets one line between the facts and the profile links:
"Club: SF Hawks", "Club: NorCal Impact · Earlier clubs: Fly FHC, Lightning", "Listed club: Fly
FHC". Groups run current, listed, earlier; within a group, the latest tie first. It is its own line,
like the profiles line, so it never dangles. The links are internal, to the club's page on this
site, with the `sx-action` box and no arrow; the visible label is `aria-hidden` and each link's
accessible name leads with the player ("Storey Lewis’s club: SF Hawks"). No footnote about clubs is printed: a roster
ends with its source legend ("From MaxPreps, as of …") and a "Recruiting" link, the Roster section header carries a "Club
teams" action to `/clubs` on every team page, empty rosters included, and what a "listed club" is and that recall is
partial are said on `/about#recruiting` ("Club lines"). The club's own page cites a source for each player.

In the volleyball build (`clubTeamGroups`, §17.8) a club's entry also carries the NCVA team her tie cites, when that team
has a page: the club's link as before, then a second link, "Vision (2025-26: Vision 17 Blue)" (the brackets are plain text outside
the link), to `/clubs/<club>/<season>/<team>`. The season is in the link's own text, so last season's team is never worded
as this season's or as her current team; the accessible name is "Storey Lewis’s club team in 2025-26: Vision 17 Blue", and
the team is worded as its page titles it (a club-mate of the same name is told apart by its code). A tie gets the link only
where the join gives a team of an event file whose club record is the tie's own club and whose page the build makes; a
tie with no such team keeps the line it had, byte for byte. A tie that cites the team in two events of one season has
one link, a team being one page a season; a tie that cites two seasons' teams has one link each, newest first. The link
follows the tie whatever its status, so an earlier club's entry may carry last season's team (the entry's own label says
"Earlier club"). Beside a team link the club's link carries no hover title (the tie's own free-text team is often another
season's than the one linked, and the link says its season); without one the title is as it was. The same line is on a JV player's row and on `/recruiting`, which draw it with the same component. Each
link is an `sx-action` target (28px, 44px on touch) that wraps inside itself, a team's name running to 41 characters.

### 17.5 Layout and accessibility

Lists, not tables (§10.8): the club index and the player, program and source lists are the roster's
grid card and reflow at 320 px and 400% zoom. Nothing long is `nowrap` (the status line, the
schools line, HTC's city and every source title wrap); only short facts and short labels are. The
index link and the section action are 44 px tall on a phone; every other standalone or in-row link
carries `sx-action`. Each section is a `<section aria-labelledby>` with a `SectionHeader`, and no
heading level is skipped. Regions follow the fixed order of §17.1 and, within a region, the clubs
with the most tied players come first, then by name: a reader meets the clubs that answer the
question first, and the first club page in the sitemap is the longest (`/clubs/sf-hawks`).
`scripts/checks/a11y-axe.mjs` checks `/clubs`, that page and the first club page with no tied player
(`/clubs/pac-heights`) in both themes at both widths. Nothing on these pages is a client component.

### 17.6 Not built, and deviations

- **No nav item, and no nav lighting** on the clubs pages (the navigation is unchanged). "Club season" is a header
  item only in the volleyball build while the club season is its home (§40, 2026-12-06), and it is lit on `/` and
  `/club-season` alone: the clubs pages and /club-calendar still light nothing in the header.
- **No OG card.** The pages take the root card (`ROOT_OG_IMAGE`), so there is no page/image parity
  to assert for them.
- **No per-row confidence mark.** Medium-confidence ties are explained in words on `/clubs#how-matched`,
  and every row links the pages it rests on.
- **Aliases are not shown.** They mix team names ("U19 Hawks Blue") with club names, and one is a
  lacrosse club's name; `docs/DATA-SOURCES.md` §1.1j2 records the ones that matter.
- **"Teams and programs", not "Teams the club runs".** The clubs' lists include tournaments, camps,
  clinics and private lessons, which are not teams.
- **No budget for `/clubs`.** The page-weight budgets (§15.10) do not cover every index page
  (`/about` and `/history/2025-26` have none), and `main` has no `/clubs` baseline to measure
  against. The volleyball build has lines for `/clubs` and its largest club page since 2026-12-12 (§17.7), and for `/recruiting` since item 7 (1.7 × `schedule`, 204,755 B against 172,265 B measured, by §24.6's rule; 2.8 × since 2026-12-14, against 298,831 B on the Worker), where the
  league's teams make the pages grow with a file; the other builds still have none.

### 17.7 The club page in the club season (volleyball, 2026-12-12)

docs/MULTI-SPORT.md, "One club page, and what the other sports get", and "Ready to build", item 6. In the volleyball
build `/clubs/<slug>` is the only page a club has in the NCVA league: the event has no club pages of its own, and its
standings, rounds and team pages link here (§41). Two switches decide it: `clubLeague` gives the event files (§41.1)
and `clubTeamGroups` (`SPORT_FEATURES`, `HAS_CLUB_TEAM_GROUPS`; volleyball's alone) turns on the teams and the grouping.
Every other build's club pages and `/clubs` are byte for byte what they were.

- **Order.** Who the club is and its links, as before; then one section per season the event files hold, newest first
  (a team in two events of a season is listed once in it, as it has one page, its events named on its line);
  then "Players from tracked high school rosters"; then "Teams and programs", "Tournaments and leagues" and "Where
  this comes from", as before.
- **The season is said, not assumed.** A season's section is headed "2025-26 teams", with the event and its team count
  in the meta ("NCVA Girls Power League 2025-26 · 49 teams"; both events, joined, in a season of two) and the read's stamp under it ("Scores as of …, from the
  NCVA’s results on TM2Sign", §41.3). Today the files hold the archived 2025-26 league only, so every team and every
  player under one is last season's; from January the 2026-27 file adds a section above it with the same code.
- **Teams by age group, oldest first.** An h3 strip per age group (its NCVA name, "16s" for a bare age), ordered by the
  oldest age it holds, then the file's order of its age groups; its action links the age group's standings (in a
  season of two events, a strip is by the age group's name and links the first event's page that has it). A team sits under its
  first row's age group (a 17s team entered in 17 Championship and 18/17 League is under 17 Championship) and, within
  it, by name. Every team of the club in the file is listed, one with no tracked player included.
- **A team's entry** (the roster's grid card, as the players' and programs'): its name as its page's title gives it
  (`teamTitle`: two club-mates of one name with their codes, "Danville 13 Mikey (G13DANVB1NC)") linking its season page
  (`/clubs/<slug>/<season>/<team>`), then on one line its standing in each age group with published standings, a line
  a row, worded as its page words it: "Place 15 of 55" in its own age group, "18/17 League: place 66 of 128" in another,
  "No place given", "Not in the NCVA’s standings", and for a team with two rows in one age group each by the name it is
  entered under ("18 Championship as SF Juniors 18 Black: place …"); its next day of play when one is still to come
  ("Next day of play: Jan 9, 2027": the first day its page lists on or after the build's day, so never a day of a round
  or an event whose results are not public, §41.3; none for a finished season); and how many of this site's tracked
  players its page lists ("4 tracked players"). An age group with no standings (none published, or a round hidden: the
  file then holds none) gives no line. The plan's "its place, its next day of play"
  is the line; no court and no hour (MULTI-SPORT, "Decided": a name meets a court and an hour only on the team's page).
- **Players by team.** When the club's players are grouped (below), each team's players follow its line, name and
  school only ("Amelie Bellemans (Castilleja), …", "(Monta Vista, JV)" for a JV player), each name linking her row on
  the school's team page (`#player-…`, `#jv-roster`); the grade, the status words and the sources are on the team's
  page. The list is the team page's own (`teamSeasonPlayers`, src/site/features/club-season/league-view.ts, the union over the
  season's events): the same players by the same function, a player under every team whose league roster her listing
  cites, a team of each season. It is the tracked
  players only, and is not the team's roster: the team's own page lists that, every player the NCVA's league roster
  names, since 2026-12-13 (§43).
- **The rule** (src/domain/clubs/club-team-groups.ts, `groupByTeam`; the plan's "one rule for every build"): a club's players
  are grouped by team when at least two thirds of its rows with a current listing are on a team (all its rows when none
  is current); otherwise the teams show their counts only and the players are listed as before. Grouped, the players'
  section keeps its h2 and count, says how many are listed under their team above, and lists the rest under an h3 "No
  team page", split current and earlier as before (h4 labels when both exist): a listing from the club's site or
  another source, a roster of a season with no file (the 2026-27 league's until it has one), an earlier club. The plan
  says "No team named", but most of these rows print the team their tie names (155 of the 233 on the 2025-26 file:
  "Academy West 18 National"); what they lack is a team with a page here, so the heading says that, and the sentence
  above it ends "the N below have no team page here". The rule
  reads rows and team lists only, so soccer and basketball can feed it their own teams.
- **"Teams and programs" stays whole.** The plan has the club's programs "less the team lists the feed now gives". The
  feed gives last season's teams and the clubs' own lists are this season's, from 9s to 18s and of other leagues and
  tiers, with their tryouts and dates, so no row is wholly a list the feed gives; dropping one would lose facts that
  have no other home on the page.
- **`/clubs`.** Each club's entry gains a line per season it has teams in ("49 teams in the NCVA Girls Power League
  2025-26"); a club in the line of clubs with no tied player carries it in brackets after its name. After the regions,
  one note per season counts its teams (a team in two of its events once) and the clubs with no record here, which are not listed ("…: 422 of the 48 clubs
  above that count teams in it, and 232 of 49 clubs with no record here, which are not listed. Teams as of …").
- **Metadata.** A club page's description adds "Its 49 teams in the NCVA Girls Power League 2025-26 are listed, each
  linking its page." (not "with their places": two teams have none). No title or description names a player.
- **Names.** The pages add no name of a coach, official or staff member. A team's name is printed as the NCVA gives it,
  and many hold a coach's first name ("Red Rock 18 Katie - Redwood City"), as on the team pages.
- **Gates.** `assert:prerender` holds every club page of a club with a team in a file to the stamp and a link to each
  of its teams (`checkLeaguePages`); smoke and axe sample the club with the most teams and a club with teams and no
  tracked player (`scripts/checks/lib/club-season-samples.ts`); `assert:budgets` has volleyball lines for `/clubs` and the
  largest club page; tests/domain/clubs/club-team-groups.test.ts holds the rule, tests/site/features/club-season/club-page-league.test.ts renders every
  club page (headings, the copy rule, no player in metadata, links only to pages made, each team's players its page's,
  places and next days against the file and the team page, each row printed once, each club's own /clubs entry), and
  tests/site/routes/club-page-league-events.test.ts renders copies of the file with a round hidden, the event's flag off, two
  events in one season, and age groups of one oldest age.

### 17.8 The school's players by club team (volleyball, 2026-12-12)

docs/MULTI-SPORT.md, "Ready to build", item 7. On a school's team page, after the roster's list and its legend, the page
gains "Players by club team" (an h3 in a `section` of its own, so nothing after it falls under the heading), the roster's
players by the club teams their ties cite: one line of links per group, each a team's name linking its page and how many of
the roster's players are on it ("Vision 17 Blue 3 players"). The legend stays directly under the list it explains (the
plan puts the summary "above the footnote"; the legend is the list's key, so the summary follows it). The groups are
"2025-26 teams", newest season first (so a player of last season's team is never put under this season's), then "Clubs
with no team page": the clubs of players whose current tie has no team with a page on this site, each linking the club's
page. Those words are true of every player under them: such a tie may name a team in its own free-text field (never
matched by name) or cite a roster of a season with no file, so "no team named" would be untrue of most. The rule is
`summarizeClubTeams` (`src/domain/clubs/club-team-summary.ts`, pure), read from the rows' own club lines, so its counts are the
rows' links by construction:

- a player counts once on every line she is on; on two teams she is on both lines, and on two clubs' lines she is on
  both;
- a tie to a team counts whatever its status (current, listed or earlier), the season heading the group; a tie with no
  linked team counts under "Clubs with no team page" only when it is current, and a listed or earlier club makes no line;
- the roster's varsity rows only: the JV list is its own section with its own footnote, and its rows carry the team
  links but are not in the summary;
- nothing is printed when no row has a link to a team (a school with no tied player, a build with the switch off, a
  roster whose ties name no team of a file), since a summary of clubs alone only repeats the club lines;
- a team's name and a count only: no place, score, standing, schedule or round, so nothing of a round whose results are
  not public is in it; no player is named, and no title or description names one.

The switch is `clubTeamGroups`, the grouping's own (`HAS_CLUB_TEAM_GROUPS`; a build with the event files and the switch
off renders neither the links nor the summary), so soccer and basketball take both when they turn it on and feed it
teams. In the other builds the roster, JV roster and `/recruiting` render byte for byte as before: the new markup sits in
a fragment with the element that was already there (the legend; the club's own nowrap span). Gates: tests/domain/clubs/club-team-summary.test.ts
holds the rule; tests/site/shared/players/school-club-teams.test.ts renders every volleyball school page and `/recruiting`.

## 18. Teams and standings amendment (2026-10)

The phone's Table tab and Teams tab showed the same 43 teams in the same grouping (section → league
→ division, with the same anchors), one as standings and one as tiles to find a school in. They are
now one page, `/teams`, and the freed tab goes to the leaderboards. This section wins where §1-§17
disagree.

### 18.1 The page

`/teams` ("Teams and standings") keeps its search box and league chips, and under each division the
team tiles are replaced by that division's compact standings table: place (`T7` when shared), team
(monogram and short name, a link to the team page), GP, W-L-T, PTS, the league's labelled ladder
line, and a `Full <division> table →` link to `/standings/<league>#<division>`. It is the
/standings overview's own table, built by the same view (`buildOverviewDivision`) and drawn by the
same block (`OverviewDivisionBlock`: the h4, the table and the link), so the two pages cannot
disagree about a place. Every registry team is a row; a team with no results is listed
last with dashes, never 0-0-0.

The search filters the tables in place: it hides the rows that do not match (`data-team-tile` on
each team row), the ladder rows while a query is active (`data-hide-while-searching`, since a ladder
line means nothing between filtered rows) and any division, league or section left with no visible
row. Without JavaScript the search is not painted and the full tables are the page.

`/standings` and `/standings/<league>` stay as they are: the overview keeps its old anchors for links
in the wild, and the league pages are where every table's full view lives.

### 18.2 Navigation

| | Before | Now |
|---|---|---|
| Phone tabs | Home, Scores, Table, Teams, Playoffs | Home, Scores, Teams, Leaders, Playoffs |
| Desktop nav | Home, Standings, Schedule, Teams, Leaders, Playoffs, History, About | Home, Schedule, Teams, Leaders, Playoffs, History, About |

Teams is lit (`aria-current="true"`) on every `/standings` page as well as on team pages, and it
follows the league the way Table did: after hydration it points at the page's league, else the
remembered one, as `/teams#<league>`, that league's tables. Leaders' glyph is a podium (1st in the
middle), not a bar chart, which would read as statistics. "Leaders" is about 50px at 12px/500
against the 56px label limit. The footer's "Season leaders" link (§16.3) is gone: the phone has
the tab now.

With seven links the header goes back to its spacing before §16, measured in Chromium with the
widest stamp ("Updated Nov 30 12:48 PM") forced in: 10px capsule padding below 1024px, the stamp
back from 896px with about 33px to spare, and its weekday from 1024 (about 95px to spare).

### 18.3 Budgets

`/teams` HTML gzip stays within 3.0 x its baseline: 24.3 KB on 2026-10-03 (it was 23.2 KB with the
tiles), against 28.4 KB.

## 19. Probabilities amendment (2026-10)

The site was designed to show no probabilities anywhere, because it had no model to compute them
from (§3.8, §6.1, §6.2, §7.11). The owner retired that rule on 2026-10-03, ahead of team ratings
fitted to the season's results. This section wins where §1-§18 disagree. Everything else stands:
a status is still a written word, never a color alone (§7.11, WCAG 1.3.1), nothing on the site is
official, and the copy rules of §15.8 apply to any new number.

### 19.1 Decisions this reverses

| Earlier decision | Now |
|---|---|
| §6.2 "Playoff-berth probability bars. *Nothing.* We have no probability model." | No longer ruled out, and not built. A berth probability needs a model of the games still to play; until one exists, the `BerthMeter` and the projection's written statuses are the playoff picture. |
| §6.1 the playoff projection is a table of status words because "we have no probability model" | Still a table of status words, because a team's place under its league's by-laws is a categorical outcome. The "no model" reason is withdrawn. |
| §7.11 "There are **no percentages anywhere**, because there is no model" | Withdrawn. The projection card keeps its written statuses and its "Nothing here is official" cap. |
| §3.8's wireframe line "No probabilities — we have no model." | It describes `/playoffs` as it is: see 19.2. |

### 19.2 What a probability must be

A probability may appear where a model the site documents computes it from the snapshot's results.
It is never invented or entered by hand, it reads as an estimate, and its page links to how it is
computed, as the standings link to their rules. It never replaces or reorders a by-law status: a
place in a table, a berth and a seed come from the league's rules alone.

`/playoffs` still says "There are no probabilities on this page, because there is no model behind
it", which stays true while no model feeds that page. A change that puts a probability there
rewrites that sentence in the same commit.

## 20. Elo ratings amendment (2026-10)

Every team gets an Elo rating: on its own page, and the ten highest on `/leaders`. This section
wins where §1-§19 disagree. Everything else stands: static rendering, "today" from the snapshot,
no new hue (§6.4, §15.5) and no new chart (decision 8: the rating is a card and a table). It is the
first number on the site that comes from a model, so it keeps §19.2: computed from the snapshot's
results by a documented model (`src/domain/ratings/ratings.ts`; README "How Elo ratings are computed"), read as
an estimate, linked to its method, and never a status: it orders no table, berth or seed.

### 20.1 The rating

Elo points (1500 is the average rated team; 400 points is about 10-to-1), fitted to the whole
season at once rather than game by game, because one season of about ten games a team leaves
classic Elo near where it started. The fit is least squares on goal margin capped at 5, with a home
edge where a game has a host, and each team starts from its rating over last season's finals
(`data/field-hockey/prior-season.json`, read once a season by `pnpm fetch-prior-season`), carried over in full
and counting for one game. 175 points is a goal: the value that best fits Elo's expected-score
curve over two replayed seasons. It counts every final between two of the 43 teams and nothing
else: no forfeit, no game against a school outside the four leagues, this season or last. A given
snapshot always builds the same numbers (one linear solve in a fixed order).

Replayed day by day, each day predicted from only the games before it, the start from last season
raised the winners picked from 79% to 89% in 2026 (through Oct 2) and from 84% to 88% in 2025-26;
the README's "How Elo ratings are computed" has the rest. No page prints a win probability for a
game; the board's note says only what a 400-point gap means on the scale.

### 20.2 Where it shows

| Place | What |
|---|---|
| Team page, under the stat tiles (`#elo`) | **Collapsed on purpose.** A closed disclosure under "How these numbers are counted", whose summary says only "Elo rating": a family checking its team's page meets the record first and never a low number it did not ask for. Opened: "<rating> points · <where it stands>" (the team's place on the board when the board lists it, "preseason, from 2025-26" before its first counted final, "provisional, from N games" below the board's minimum, otherwise "from N games"), a sentence or two on what the number means, and `How it is computed` → `/leaders#elo-rating`. A team with neither a final this season nor one last season reads "Not rated", never 1500. A team page never names a place below the board's top 10. `#elo` is the `<details>` itself, so a board link lands on the summary in every browser. This is the one team-specific fact in a disclosure, against the rule that keeps them for generic legends and methodology: the owner's choice, because the rating is an estimate and not a result. |
| `/leaders`, last school board (`#elo-rating`; first until §23) | "Highest Elo rating": the top 10 places (standard competition ranking, as every board), GP (games counted) and Elo, each row linking to the team's `#elo`. The minimum is half the median of this season's games the fit counts, rounded up, over every rated team (those yet to play included) and with no 1-game floor, once that median reaches 6 games: until then it is 0 and the board ranks every rated team, last season's starts included, with the meta "Preseason ratings included", and the section's notes say when the minimum starts (owner decision, 2026-12-03, threshold raised from 4 to 6 on 2026-12-11: a team that opens against schools outside the leagues, as Riordan, St. Ignatius and Mitty in basketball, was dropping off the board while it held one of the highest ratings). The teams that have played but are under it are named in the section's notes. The Elo-adjusted boards keep a 1-game floor. The board's note says how the rating is computed, including the home edge it found and the season it started from. |

### 20.3 Budgets

`/leaders` gains a tenth board of at most 15 rows and stays inside its 1.0 × standings HTML budget
(§16). The team page gains one closed disclosure of about 800 bytes of HTML before gzip. The server bundle gains
`data/field-hockey/prior-season.json` (about 100 KB raw, one line per game), which no page sends to a browser.

## 21. College commitments amendment (2026-10)

The site gained college commitments: which players on the tracked varsity rosters (43 then, 49 with
the EAL) a public page says have committed to play a sport in college, and where. It began with
field hockey only and took in every sport on 2026-10-04 (§21.7). The data is `data/commitments.json` (until
2026-11-26 `data/field-hockey/commits.json`; one file for every build since, each commitment under its person),
research done by hand and checked twice (`docs/DATA-SOURCES.md` §1.1j3, README "College
commitments"); nothing refreshes it. It follows the clubs amendment (§17) wherever the two could
differ: the same matching rule, the same privacy posture, the same row and list layout. This section
records what is new and where it departs.

### 21.1 The page and what it answers

| URL | Answers | Pages |
|---|---|---|
| `/commits` | "Who here has committed to play in college, and where?" | 1 |

Static, one page, no dynamic segment. A lede that answers the question in one paragraph (how many
players from how many schools have committed to how many colleges, at which levels and in which
sports: "Of them, 4 committed to NCAA Division I programs, 1 to an NCAA Division II program and 2 to
NCAA Division III programs. By sport, 5 in field hockey, 1 in lacrosse and 1 in soccer"; with one
sport, the sport goes in the level words instead: "all NCAA Division I field hockey programs"), then
one section
per class year (`#class-2027`, `#class-2028`; the earliest class first, `#class-unknown` last for a
player no source or roster gives a class year), then "Colleges" (`#colleges`; both now per region
with a region prefix, §21.8), then "How
commitments are matched" (`#how-matched`): who is listed, the linking rule, that social media is
used only from official accounts (so a commitment announced only on a player's own is not listed), the two-pass check and its date,
what "Committed", "Signed" and the "as of" date mean, and that recall is partial.

- **A commitment row** (`#<team slug>-<MaxPreps athleteId>`, never a name): the name; the school
  linking `/teams/<slug>#roster`, then the grade; the college (its display name, the official name
  when the display name is a short one, the sport, and the division of the college's team in that
  sport, in words); the status (§21.3); and the
  source links, labelled by kind and host. Within a class, rows run by school, then by the roster's
  name order.
- **A college row** (`#college-<slug>`, now `#<region>-college-<slug>`, §21.8): the display name, the official name, the place
  ("Stanford, CA"), then one line per program a player here committed to (the sport, its division
  and its conference when it has one: "Field hockey · NCAA Division I · ACC"), how many players here
  committed there and from which schools, and each program's page on the college's own athletics
  site ("Stanford field hockey", "St. Lawrence soccer", off-site links). Colleges run in
  alphabetical order by display name.
- **Nothing found** is a real state: the lede says no public page we found shows a commitment, one
  empty state stands where the classes would be, and the colleges section is left out.

### 21.2 Privacy posture

§17.2 applies unchanged, with `data/field-hockey/commits.json` for `data/field-hockey/clubs.json`:

- **Only rows on the tracked varsity rosters are named**, joined on team slug + MaxPreps athleteId
  and shown under the roster's own spelling; JV rows and graduates are out. A commitment list or a
  news story names many more people; none of them appears.
- **A source's quote, a commitment's `basis` and its `confidence` are never rendered.** They are not
  in the view types (`src/site/features/commits/commit-view.ts`), and `scripts/checks/assert-copy.ts` fails the
  build on any page that shows a basis, a quote fragment or an excerpt of one (`commitmentLeaks` in
  `scripts/checks/lib/copy-rules.ts`, the clubs rule with the same thresholds, public names and `printsItself`
  excuse), also run by `tests/site/features/commits/commit-view.test.ts` over /commits, the team pages and /about.
- **Metadata names no player**, and **link labels are never read from a URL path** beyond the
  page-type tests (`/athlete/`, `/athletes/`, `/athletic-scholarships/`).
- **Social media only from an official account** (revised 2026-10-12): a post by a college's
  athletics or team account, the player's high school's, or a club's is a source and a link,
  labelled by its owner and platform ("Valley Christian athletics on X"), never by its handle. A
  player's own post, or any other person's, is never a source or a link. This still costs recall:
  many commitments are announced only on a player's own Instagram. The how-matched section says so.

### 21.3 Status words

Written out, never a color or an icon. "Signed" only where a source says the player signed; every
other commitment is "Committed", which the page explains as: a page says the player has committed,
and no page used says the player has signed. The date is the
earliest a source gives for the commitment, which can be a page's own date rather than the day the
player decided, so it is always "as of":

| `asOf` | committed | signed |
|---|---|---|
| a day | Committed, as of Jun 15, 2026 | Signed, as of Nov 12, 2026 |
| a month | Committed, as of Jun 2026 | Signed, as of Nov 2026 |
| a year | Committed, as of 2026 | Signed, as of 2026 |
| none | Committed | Signed |

A commitment happens on a date, so `asOf` takes no season and no range (the schema refuses them,
unlike a club tie's).

### 21.4 Links in, not nav

The tab bar and the desktop nav are unchanged. `/commits` is linked from `/teams` (a second quiet
line under the clubs one), from `/about`'s sources (`#commits-coverage`, after `#clubs-coverage`),
and from the roster of any team page that has a committed player (§21.5), which is the link a
reader is most likely to follow. A team page with no commitment gets no new link: the Roster
header keeps its one action, "Club teams". The sitemap lists `/commits` with the last day the file
was checked as its `lastModified` (`capturedAt`, or a later college `checkedOn`), as it dates the
clubs pages by their file.

### 21.5 The roster commitment line

A committed player gets one line right under the facts, above any club line: "Committed:
Stanford", or "Signed: Stanford", and, in a sport other than field hockey, "Committed: St. Lawrence
(soccer)". The college is a link to the player's row on `/commits`, which cites the sources; it is
internal, so it has the `sx-action` box and no arrow, and its accessible name leads with the player
("Pat Example’s college commitment: Stanford", "Pat Example’s college soccer commitment: St.
Lawrence"), the visible label and the parenthesized sport hidden from assistive technology, exactly
as the club line (§17.4). It comes before the club line because
it is the newer and more specific fact about the player. A footnote appears on any roster with a
commitment line: the lines link to the player's entry on the college commitments page, which cites
a source for each; "Signed" appears only where a source says so; recall is partial.

### 21.6 Not built, and deviations

- **No page per college.** A college page would hold one or two rows; the college list on
  `/commits` carries what such a page would (level, conference, place, schools, program link).
- **No nav item and no OG card**, as for the clubs (§17.6): the page takes the root card.
- **No per-row confidence mark**, as for the clubs.
- **No graduates.** Players who finished high school before the roster season are not on the
  rosters, so they cannot be joined, and naming them would break §21.2.
- **No budget for `/commits`**, for §17.6's reason: `main` has no baseline to measure it against.
- **Gates.** `assert:prerender`, `assert-vinext-prerender.ts` and `smoke-server.sh` expect
  `/commits` among the fixed pages; `a11y-axe.mjs` checks it in both themes at both widths.

### 21.7 Every sport (2026-10-04)

A field hockey player's college commitment is often in another sport: many play lacrosse in the
spring or soccer in the winter, and commit there. Leaving those out made the page answer a narrower
question than its title asks, so a commitment now carries its `sport`, and any sport counts under the
same linking rule (the page must name the sport) and the same privacy posture.

- **The sport is named where it can differ.** A /commits row and a college's program lines always
  name it; the roster line names it only when it is not field hockey ("Committed: St. Lawrence
  (soccer)"), since a field hockey site's roster need not say "field hockey" beside every line.
- **A level belongs to a team, not a college.** A college's division and conference moved into
  `programs`, one per sport a player here committed to (Johns Hopkins plays field hockey and lacrosse
  in Division I and most sports in Division III). The lede counts programs, a college's team in one
  sport, so two players at one college in two sports are two programs.
- **No sport filter or per-sport section.** The page stays grouped by class year: with a handful of
  rows per class, the sport on each row reads faster than tabs would.
- **Not a commitment**, beside §21.1's list: a place on a college's club team (club lacrosse, club
  volleyball), which a recruiting profile can show as "committed".
- **Every college sport has its words.** `COMMIT_SPORTS` lists every sport the NCAA, NAIA and NJCAA
  hold a championship or an emerging-sport program in, plus squash and sailing, each with its words
  in `SPORT_WORDS` ("acrobatics and tumbling", "flag football"); the type checker keeps the two lists
  together, so a sport colleges add later is added to both.

### 21.8 NorCal and SoCal (2026-10-07)

With the Southern California commitments in (§24.12), one list by class year mixed two halves of the
state a reader rarely wants together. `/commits` now takes the `/recruiting` pattern (§25.1):

- **The `RegionSwitcher`** (the §24.3 pattern) sits under the page header, and each region's
  commitments sit in one `<div id="norcal|socal" data-region-scope>`, so a reader sees their own half;
  without JavaScript both render, NorCal first. A commitment's region is its school's league's
  (`commitRegion`, `src/site/features/commits/commit-view.ts`).
- **Each block** opens with the region's count sentence, the lede's counts for that half ("Southern
  California: 12 players from 7 schools have committed to 10 colleges. Of them, …"; with none, "no
  public page we found shows a commitment by a player here yet", and nothing else), then one h2 per
  class year (`#norcal-class-2027`, `#socal-class-unknown`), then that region's "Colleges"
  (`#norcal-colleges`).
- **A college row is per region** (`#norcal-college-<slug>`, `#socal-college-<slug>`): a college players
  from both halves committed to has a row in each, with only that region's programs, players and
  schools, and colleges sort by the region's own counts (then level, then name, as §21.1).
- **Unchanged:** the lede and `#how-matched` stay site-wide, and a player's row keeps its id
  (`#<team slug>-<athleteId>`), so a team page's commitment line still lands on it; a row in the hidden
  region opens its block (`:has(:target)`). With no commitment in the file the one empty state stands
  alone, with no switcher.

## 22. Eastern Athletic League amendment (2026-10)

The site gained a fifth league, the **Eastern Athletic League (EAL)**, in a third section, the CIF
Northern Section: six teams in one division (Bella Vista, Chico, Corning, Davis, Lassen, Pleasant
Valley), so it now covers **five leagues and 49 teams** in three sections. This section wins where
§1-§21 disagree. Everything else stands: static rendering, no `searchParams`, leagues get no hue
(§15.5), the copy rules of §15.8 (extended in §22.5). The rules, sources and dates behind it are in
`docs/LEAGUE-RULES.md` (EAL section) and `docs/DATA-SOURCES.md`; every fact below is a captured or
sourced one, dated 2026-10-04 unless it says otherwise.

### 22.1 Decisions this reverses

| Earlier decision | Now | Why |
|---|---|---|
| 43 teams, four leagues, two sections (§15; six MaxPreps league tables) | **49 teams, five leagues, three sections** (CCS, NCS and the Northern Section, `ns`); seven MaxPreps league tables. The EAL is last in `LEAGUES`, so every existing order stays put. | The EAL's six teams. Red Bluff, still a 0-0-0 row in MaxPreps' EAL table, is not fielding a varsity team in 2026 and is left out as Wilcox and York are. |
| Every league has an official schedule that decides which games are league games | The EAL has none: `official.mode: 'none'`. Its league games are the games MaxPreps marks as league games, as for SCVAL. "League result missing" is defined without fixtures: a game MaxPreps counts for the division, dated before today, with no counted result (a postponed one reads as postponed). | The Section's Guidelines are the only EAL document and they contain no schedule or standings; the Section's field hockey page has empty panels and there is no league website. The one grid found, on the EAL/SRL umpires' site, equalled MaxPreps' 30 league games, but it is not an official document, so it is never called official, linked or bundled. |
| A varsity league game may end in a tie (§15, the four leagues) | An EAL game ends on 1 v 1s. MaxPreps records a 1 v 1 win as a level score with a W flag for one team and an L flag for the other, so the game gets decider `SO`, no stored tally, and the flags decide the result everywhere (`sideOutcome` in `src/domain/games/score.ts` is the one W/L/T helper). Snapshot invariant 4 is now one-directional: shootout data exists only when the decider is `SO`, and an `SO` game may carry no tally. | Guidelines §VII.E.4: a varsity game gets one 10-minute sudden-victory period, then 1 v 1s until there is a winner. Chico 1, Davis 1 (2026-09-28) is the one such game so far; MaxPreps' standings count it as a Chico win. Goals stay as recorded, so it adds a goal for and a goal against to each side. |
| Two postseason kinds: a CCS ladder and a league tournament with a bracket | Three: `'unbracketed-tournament'` states the rule and the dates, ranks nothing into a bracket and draws none. | The Super Regional's format and seeding are the coaches' to set and no bracket is published (Guidelines §IV). |
| Every division draws a ladder line | `ladderLine` may be null. The EAL has none: all six teams sit inside the top six. | Six teams, six qualifiers. A line would sit after the last row. |
| MaxPreps' table has the registry's teams, less any it leaves out | It may also hold rows that are known not to be members: `maxprepsExtraRows` (EAL: Red Bluff). The rule is `maxprepsTeamCount + maxprepsMissing.length − extra rows = expectedTeams` (7 + 0 − 1 = 6). | Red Bluff's row would otherwise raise an unknown-school warning on every run. |
| `Team.section` is the school's CIF section | It is the section of the team's field hockey league, where its field hockey postseason is held. `LeagueConfig.membershipNote` says so where it matters. | Davis and Bella Vista are Sac-Joaquin Section schools that play field hockey in the EAL; the Section's own 2026-27 member list names neither. |
| Every league's document orders the table by points | `LeagueRules.orderScope` is `'table'` (the four earlier leagues) or `'title'` (the EAL): its document uses points only to decide the champion, gives no rule for ordering the league table and publishes no standings, so this site orders the table by the same points as its own computation and says so. | Guidelines §VII.C.2 and §VII.C. A table order looks like a league ruling unless the page says whose it is. |
| Scope note: "Teams from other sections appear only as opponents" | "Teams outside these five leagues appear only as opponents." | With Davis and Bella Vista in the registry, the old sentence would have been false. |

### 22.2 Routes and counts

| URL | Now |
|---|---|
| `/standings/[league]` | 5 pages |
| `/schedule/[league]` | 5 pages |
| `/teams/[slug]` | 49 pages |
| `/playoffs/[league]` | unchanged: MCAL only. `/playoffs/eal` and its OG card are 404s, like `/playoffs/scval`. |
| `/playoffs` | stays the CCS page and gains an EAL card with `id="eal"`, so the EAL chip and jump link resolve |
| `/standings` | anchors `#ns` and `#eal` as well as the §15.2 list |
| `/history/2025-26` | gains `#eal`, marked unavailable with the reason (22.7) |

The prerender after `pnpm build:vinext` on 2026-10-04 (49 teams, 396 games, 57 game days) is 1059
routes. The sitemap lists 536 URLs: 10 fixed pages, 396 `/game/`, 57 `/scores/`, 49 `/teams/`, 5
`/standings/`, 5 `/schedule/`, 1 `/playoffs/mcal` and 13 `/clubs/`. The clubs follow-up (§22.9) adds
three club pages: the sitemap then lists 539 URLs (16 `/clubs/`), and the prerender after
`pnpm build:vinext` is 1062 routes.

### 22.3 The third section in the switcher and the five league cards

`LeagueSwitcher` is unchanged in kind (§15.4): the chips are All and five leagues, in **three**
lists labelled for assistive technology ("Central Coast Section", "North Coast Section", "Northern
Section"), with no visible caption. The home "Find your team" grid is two columns from 390 px; with
five cards the last one spans both columns (`min-[390px]:col-span-2`, applied when the count is
odd), so the grid reads 2 + 2 + 1, never an orphan half-card.

Measured on the home page with no stored league, identical on `next start` and `vinext start`
(`scripts/checks/a11y-axe.mjs`, 2026-10-04; wrapping is accepted):

| Viewport | Switcher | Cards | Wholly above the fold |
|---|---|---|---|
| 320 × 664 and 320 × 844 | wraps to 2 rows, bottom at 254 px | one column, 288 px wide, at 426-702, 714-1006, 1018-1270, 1282-1554 and 1566-1838 | 0 at 664 tall, 1 at 844 tall |
| 360 × 664 and 360 × 844 | 2 rows, bottom at 254 px | one column, 328 px wide, at 426-678, 690-910, 922-1122, 1134-1334 and 1346-1566 | 0 at 664 tall, 1 at 844 tall |
| 390 × 664 and 390 × 844 | 1 row, bottom at 204 px | two-up, 173 px wide: cards 1-2 at 376-732, cards 3-4 at 744-1060; card 5 spans both columns (358 px wide) at 1072-1272 | 0 at 664 tall, 2 at 844 tall |

When the switcher wraps, the Northern Section's list (EAL) moves to row 2 on its own. The hairline
in front of a section is drawn by that section's list (a `::before` on its `<ul>`), not as a
separate flex item, so it moves with the list and starts row 2. It is never left at the end of
row 1 (`tests/site/prefs/league-switcher.test.ts`). Row positions and heights do not change.

The §15.6 fold targets, read from the same run: with a team pinned (Tamalpais) at 390 × 664 the
My-team slot ends at 604 px against a fold of 608 px, so that target is met. With a team pinned at
390 × 844 the Latest rows end at 925 and 1009 px, so none is above the fold, and with no pin and
`league=bval` at 390 × 664 the first Latest row sits at 676 px, also below it. Both misses are
reported by the script, not failed, and they were not compared with the four-league tree.

### 22.4 EAL postseason surfaces

The Super Regional (Oct 30–31; the top six EAL/SRL schools; no format published, and since 2026-10-29 a site listed by the NFHS Network; no NorCal or
State path) has no bracket, so every surface that would show one states the rule and the dates
instead. The seeding text of Guidelines §III.E.1 is quoted on `/about` as written and **never
applied**: no seeding projection, no seeded bracket and no seed word anywhere for the EAL.

| Surface | What it says |
|---|---|
| Home `PostseasonCard` | kicker "Postseason"; "Super Regional, Oct 30–31 — the top six qualify"; the league's note; link "Postseason →" to `/playoffs#eal`. No berth meter and no CCS date. |
| Home phase lead, tournament phase | "The Super Regional is Oct 30–31; the NFHS Network’s CIFNS listing has its games at Pleasant Valley High School, Chico on Sat Oct 31." + "Pairings are not published; results appear here as MaxPreps posts them." (config `site`, 2026-10-29; before a listing names a site: "its format and site are not published yet") (the "playoffs" lead is for CCS leagues only) |
| `/playoffs` EAL card | "Following an EAL team?" and the league's note (which names the listed site, the stream times and the free admission), a row of stream links and the NFHS Network's CIFNS page (config `streams`, `site.url`), the qualification citation, and a link to the Guidelines PDF; since 2026-10-29 the Super Regional's results by day under the "How to watch" row, or, from Oct 30 with none on MaxPreps, "No Super Regional game is on MaxPreps yet; in 2025 the results were entered the day after." (§31.6) |
| Team page | kicker "Super Regional picture"; "The top six schools play the Super Regional, Oct 30–31, and every EAL team is one of the six; the NFHS Network’s CIFNS listing has the games at Pleasant Valley High School, Chico on Sat Oct 31."; the Next card's bracket sentence "No pairings are published; we list each Super Regional game as MaxPreps posts it."; with no result yet, "in the Super Regional picture" |
| `/standings/eal` band | heading "Super Regional, as things stand", link "Postseason" to `/playoffs#eal`, legend the qualification citation; no 2 px rule, since there is no line |
| `/schedule/eal` rail chip | "Super Regional Oct 30–31" (to a screen reader "Super Regional, Oct 30 to 31") |
| Game page, a game between two EAL teams on or after Oct 30 | "Super Regional game — it does not count in the league table."; the tag reads "EAL Super Regional", and the kicker "EAL Super Regional semifinal" (or final) when the row's location names the round (2026-10-29) |
| Top nav "Playoffs" for an EAL reader | `/playoffs#eal` |

### 22.5 Copy rules

§15.8's "no CCS concept inside an MCAL page's `<main>`" becomes: no CCS concept (no "automatic
qualifier", "at-large", "CCS Division", "CCS picture", "holds N of 16", bare "CCS" outside the allowed
MCAL link) inside any non-CCS league's page and the `/playoffs` EAL card. No division label appears on
EAL pages. Five more rules (`scripts/checks/lib/copy-rules.ts`, run by `scripts/checks/assert-copy.ts` over the visible
text of every built page and over its `<title>`, description metas and `title`, `aria-label` and `alt`
attributes (`attributeText`: what a link preview prints and assistive technology reads), and by
`tests/site/words/copy-honesty.test.ts` over every view model, which also runs a second pass over the EAL
corpus):

1. **The umpire grid is never "official".** A sentence that mentions an umpire and "official" fails.
2. **Davis and Bella Vista are never a "Northern Section school" or "member".** A clause that names one
   of them and says so fails.
3. **Red Bluff is only "not fielding a varsity team in 2026".** "Cancelled", "withdrew", "dropped" and
   "no program" near its name fail: MaxPreps shows a Red Bluff JV game in 2026, so there is a program.
4. **Never "EAL school(s)" or "EAL member(s)".** "EAL" always means the field hockey EAL/SRL grouping,
   not the all-sports EAL, which is a different set of schools (the Section's 2026-28 realignment lists
   Chico, Enterprise, Foothill, Pleasant Valley, Red Bluff and Shasta; Corning is in the Westside
   League and Lassen in the Northern Athletic League). Copy says "EAL teams".
5. **No seed words on EAL pages** (standings, schedule, team pages and the `/playoffs` card): no
   "1st seed", "No. 1 seed", "#1 seed", "a 3-seed", "top seed", "top-seeded", "the sixth seed", "the
   lowest seed", "seed No. 1", "seeded third" and the like. The Super Regional takes six teams, so the
   rule covers the ordinal words through "sixth", wider than the first pattern (ordinal digits,
   "No. N", "top", "first", "second"). "Seeding", "seeds are set" and "the top six" pass.

The **membership note** ("Chico, Corning, Lassen and Pleasant Valley are Northern Section schools;
Davis and Bella Vista are Sac-Joaquin Section schools that play field hockey in the EAL.") is printed
wherever the six EAL teams' schools are listed under a section or league heading: under the header of
`/standings/eal`, in the EAL block of `/standings` and of `/teams`, and on the `/about` EAL source card.
The home league card ("NS · 6 teams") and the search group label the league's section, a league-level
fact, and carry no school claim and no note. Team pages print no section.

### 22.6 Budgets

Measured after the change (`next build` with `SCVAL_BUILD_AT` 2026-10-04T12:00:00Z), gzip bytes, from
the four-league tree to this one (the two trees also differ in data):

| Page | Before | After | Limit |
|---|---|---|---|
| `/` HTML | 49,255 | 52,466 | 56,214 (2.2 ×; 93%) |
| `/` RSC | 29,100 | 31,908 | 34,747 (92%) |
| `/standings` | 19,842 | 21,701 | — |
| `/schedule` | 34,943 | 39,113 | — |
| `/teams` | 25,316 | 27,546 | 29,043 (3.0 ×; 95%, the tightest) |
| `/playoffs` | 28,349 | 29,585 | — |
| `/leaders` | 29,187 | 29,545 | — |
| `/standings/eal` | — | 24,840 | 41,410 |
| `/schedule/eal` | — | 51,762 | 150,555 |
| Largest team page (Tamalpais) | 41,576 | 41,605 | 58,086 |

The EAL's team pages are 28,496 (Corning) to 37,276 bytes (Davis). First-load client JS changed by at
most 49 bytes on any route (`/` 504,322 to 504,371, against a limit of 515,098; `/teams` 485,628 to
485,650, against 490,367), so no league config reaches a browser bundle. The serialized home team views
are 51,215 bytes on `data/field-hockey/snapshot.json` for 49 teams (budget 61,440). `data/field-hockey/snapshot.json` is
979,296 bytes (limit 1,600,000), and the Cloudflare Worker is 1805.5 KB gzip against 1992.2 KB. **No
multiplier was raised.** `tests/golden/page-weights-main.json` is untouched.

The `dist/server/prerendered-routes` folder is 163,011,433 bytes (537 `.html`, 536 `.rsc`, 522
`.route`); twice that is 326,022,866 bytes against `cacheMaxMemorySize` of 384 MB (402,653,184 bytes,
2.47 ×), so the setting stays.

### 22.7 Data and history

- **Snapshot compatibility.** A schema-version 2 file written before a configured league existed still
  loads: `loadSnapshot` adds the missing league (its teams, section, standings rows and a `degraded`
  health row that says the file predates it) and re-resolves every game side. The committed
  `data/field-hockey/snapshot.json` was regenerated by `pnpm fetch-data` on 2026-10-04 (`fetchedAt`
  2026-10-04T13:04:21.846Z) and loaded through that upgrade with no `--accept-regression`.
  `tests/fixtures/corpus/variants/finals-regression/previous-snapshot.json` is **frozen**: it stays a
  four-league file and exercises the upgrade in the pipeline tests.
- **The regenerated snapshot** holds 49 teams and 396 games (294 league, 228 finals, 6 pending, 3
  backfilled). The EAL's 40 games include 30 league games and 21 finals. EAL health is `fresh` with 6 of
  6 team feeds ok; two missing league results are reported (the two games MaxPreps holds without a score:
  2026-09-29 Pleasant Valley at Corning and 2026-10-01 Corning at Chico).
- **Corpora.** `tests/fixtures/corpus/all-2026-10-02` was not extended: under it the EAL is "not
  fetched in this run", as BVAL, PCAL and MCAL are under the `scval` corpus. A new corpus,
  `tests/fixtures/corpus/eal-2026-10-04` (19 files: the manifest, 1 bootstrap, the league meta and standings, 6
  schedules, 7 si.com scoreboards, 2 si.com team-games pages), was captured live and replays with no
  missing resource; it drives `tests/ingest/pipeline/eal.test.ts`, the EAL view tests and the second
  copy-honesty pass.
- **History 2025-26: `unavailable`** (`data/field-hockey/history-2025-26.json`, `leagues.eal`, checked 2026-10-04).
  The EAL published no 2025-26 final standings of its own, the Section's field hockey page and Playoff
  Center post none, and the site does not show standings from newspapers or third-party sites. The
  three pages checked are listed on the card.
- **Prior season and Elo.** `data/field-hockey/prior-season.json` was refetched for all 49 teams on 2026-10-04: 412
  finals, 31 of them between two EAL teams and 13 between one EAL team and another registry team
  (Pleasant Valley 4, Chico 3, Bella Vista 3, Davis 3; Corning and Lassen have none). Those 13 games
  connect the EAL to the other leagues for the Elo fit (§20); a game decided on 1 v 1s is level there,
  because the fit uses goals. §20.1's "43 teams" is the figure of the replay dated 2026-10-02, not the
  size of the fit now.

### 22.8 Not built, and deviations

- **No EAL bracket and no seed projection.** The Guidelines' seeding text is quoted, never applied
  (22.4). (Since 2026-10-29 the card lists the Super Regional's games as MaxPreps posts them, by day and
  round, which is a results list, not a bracket: §31.6.)
- **1 v 1 tallies are not shown.** MaxPreps' box score keeps a "SO Win" column in slot `b7` (seen on
  one game: Chico 2, Davis 1), but the repo parses no box-score slots and the mapping is confirmed on
  one game only. Storing it is a later option, once it is confirmed on more games.
- **Impossible overtime counts are shown as MaxPreps has them, with a caveat.** MaxPreps records 3
  overtime periods on the 1-0 Pleasant Valley at Chico game of 2026-09-02, but the EAL plays one
  overtime period and then 1 v 1s; the game page says MaxPreps may have recorded a 1 v 1 win as a goal
  and shows no overtime mark. That reading rests on one newspaper report, so the copy says only "may
  have".
- **Club records for D-City FHC (Davis), Roseville FHC and Chico Hotshots came in a follow-up
  (§22.9).** The 2026-10-04 sweep found these clubs near the six EAL teams' schools; all three were
  added the same day, with five more ties. Three
  Davis players were tied to the existing NorCal Impact club (NFHCA 2026 high school watchlist,
  2026-08-27). No college commitment was found for any EAL player: a field hockey sweep, then the
  same day's every-sport round (§21.7), first run over the 43 earlier teams and then over the EAL's
  95 varsity rows, found none (`docs/DATA-SOURCES.md` §1.1j3; the same day's recruiting-profiles
  research ran SportsRecruits' profile probe for those rows in every sport and NCSA and FieldLevel
  probes for field hockey, but SportsRecruits' athlete search was not run for them).
- **No school-athletics enrichment sweep for EAL rosters.** `data/field-hockey/rosters-enrichment.json`'s six EAL
  entries hold players' own recruiting pages only (swept 2026-10-04: 33 profiles for 29 players, none
  for Bella Vista or Corning) and say the school-athletics roster sweep (grade, height, number,
  position, coaches) has not been done. Corning has no roster or player stats at MaxPreps on
  2026-10-04 (roster `empty`, stats
  `none`).
- **`/clubs` stopped dating its checks.** Its sentence "each was checked twice on {capturedOn}" now
  reads "each was checked twice, in two separate passes, when it was added.", because the old one
  would have dated the three Davis ties, added on 2026-10-04, to 2026-10-03. The clubs file holds one
  `capturedAt` (2026-10-03, the first sweep); later work appears in its notes and in each record's
  `checkedOn`. A club page dates only its own record: Oct 3, 2026 on the 2026-10-03 records, and Oct
  4, 2026 on D-City's, Roseville FHC's and Chico Hotshots' (§22.9). `/about` drops the date in the
  same way.
- **The form-strip chip for a 1 v 1 game** reads as a loss for the losing side with the score 1–1;
  the 1 v 1 wording is on the game page and the "Earlier" line.
- **`/about`'s counts sentence prints the weekday** ("Games between two EAL teams on or after Fri
  Oct 30 are Super Regional games."), as the existing official-fixtures sentence does.

### 22.9 Clubs near the EAL teams' schools (2026-10-04)

Three club records were added on 2026-10-04 from the clubs the EAL sweep met: **D-City FHC** (Davis,
founded 2019, a spring club at the UC Davis field), **Roseville FHC** (Roseville, founded 2024) and
**Chico Hotshots** (Chico, a TeamLinkt club listing U12-U19 and adult teams for spring 2026). Each was
read from its own site that day, and both of its verifiers confirmed its facts. `/clubs/[slug]` goes
from 13 pages to 16.

- **Regions.** `sacramento`, in `CLUB_REGIONS` since §17 and unused until now, is labelled
  "Sacramento area" ("Sacramento" alone would read as the city). A new region, `north-state` ("North
  State"), holds Chico Hotshots. Neither is in `SEARCHED_REGIONS`, so `/clubs` never says "no club
  based in" either. Instead, `#how-matched` prints "The Sacramento area and the North State were not
  searched for every club, so other clubs may be based there." That sentence is built for any region
  that holds a club and was not searched, `elsewhere` apart.
- **Ties.** Three Davis players already tied to NorCal Impact are tied to D-City as well. Kira Kelly
  and Amelia Zedonis read "Listed by the NFHCA, Aug 28, 2025": the 2025 watchlist names D-City, the
  2026 one NorCal Impact. Kate Loscutoff reads "Earlier, 2024", from her own NCSA profile. The Davis
  roster shows "Club: NorCal Impact · Listed club: D-City" and "… · Earlier club: D-City". Two
  Pleasant Valley players are tied to Chico Hotshots by their own MaxPreps career pages: Lilah
  Letcher ("Current, as of Sep 29, 2026") and Kate Panighetti ("Current, as of May 20, 2026"). Each
  of the five was confirmed by two verifiers working apart. Roseville FHC has no tied player: one
  archived league roster name matches a Bella Vista row, with no school or class year.
- **Two sentences every club page shares** were made exact.
  - The empty state now says "No public page we found ties one of them to this club" instead of
    "names one of them with this club", because a bare name on a club page is not a tie.
  - The no-roster sentence says "We found no public roster page naming this club’s players" instead
    of "… for this club". D-City has a roster page that holds only placeholders, and Chico Hotshots'
    team rosters are switched off.
- **Shared hosts.** D-City's site is a Google Site and Chico Hotshots' is on TeamLinkt. "The club's
  own site" is now `clubSiteKey`: the host, or on a shared host the host plus the site's path
  segments (two on `sites.google.com`, one on `leagues.teamlinkt.com`). Davis High's Google Site and
  other TeamLinkt leagues are therefore never labelled a club's own site
  (`src/site/features/clubs/club-view.ts`, `src/site/features/commits/commit-view.ts`).
- **Sitemap dates.** `/clubs` and every club page carry `getClubsLastChecked()`, as `/commits` does:
  the file's `capturedAt`, or a later record's `checkedOn` (2026-10-04).
- **Not built.** The Sacramento Hockey Academy (a 2025 club on one Davis player's NCSA profile) was
  not researched. Neither the Sacramento area nor the North State was swept for every club.

## 23. Leaders layout amendment (2026-10)

The owner reordered `/leaders`, asked for longer player boards, and dropped the cap on ties. This
section wins where §16 and §20 disagree. Everything else stands: the boards are tables, ranked 1, 2,
2, 4 as §16.2 says, and the page ships no client component.

- **Schools first.** `#schools` comes before `#players`, and the jump links follow ("Schools",
  "Players"). The intro names the schools first. `scripts/checks/assert-copy.ts` fails the build when the
  Players section comes first, since the check that every team without player stats is named reads
  from `#players` to the end of `<main>`.
- **The Elo board is the last school board.** Best record, best league record, most goals per game,
  fewest goals allowed per game, most clean sheets, then highest Elo rating. Its anchor
  (`#elo-rating`), its top 10 and every team-page link to it are unchanged, and its minimum stays
  last in the section's notes.
- **No cap on ties.** Every board, school or player, lists every row tied for its last place,
  however many. §16.2's 15-row cap and its count lines ("4 more players share 10th, …", "16
  goalkeepers share 1st, …") are gone: a tie for 10th of twenty players is twenty-nine rows, and a
  tie for 1st is the whole board. A board is empty only when nobody qualifies.
- **Player boards open to 25th.** A player board still lists the places up to 10th, and the places
  from 11th to 25th wait in a closed `<details>` under it, "Show 15 more players" ("… goalkeepers"
  on the keeper boards), so the page reads as it did and opens with zero JavaScript. The expanded
  places follow the same rule: a tie for 25th is listed whole. A tie is never split between the two
  tables, so the expanded rows always start at a new place. The summary counts the rows behind it,
  never "the top 25", because a board can have fewer or, with a tie, more.
- **A second table, not hidden rows.** The extra rows are a second table, with its own head,
  caption ("…, continued") and card of the same width, inside the `<details>`. The disclosure opens
  below its summary as every other one on the site does (`disclosure-script.ts` keeps the summary
  under the finger), the columns line up with the first table, and the sticky head is there while
  the reader scrolls through 15 more rows. The card takes `ps-0`, so it keeps the board's full width
  instead of the disclosure body's hang under the summary text.
  School boards are unchanged: no disclosure.
- **Budget.** On the 2026-10-04 data the four player boards gained 51 rows behind their
  disclosures, taking `/leaders` from 29,328 to 34,664 bytes of HTML gzip, over the 1.0 x `standings`
  line (33,128). The line moved to 1.2 x (39,754). Listing the assists board's ten-way tie for 24th
  in full took it to 35,499 (89%). Without the cap, a long tie is the one way the page can grow: the
  places are fixed, but not the rows that share them, so a big early-season tie can approach the
  line, and `assert:budgets` says so. First-load JS is unchanged.

## 24. Southern California amendment (2026-10)

The site gained four leagues in two more sections and a second region. The CIF Southern Section's
Sunset (named on the site the **Sunset field hockey league**, lower case because no source gives it a
title; MaxPreps and si.com call it "Sunset") has ten teams in one division: Bonita, Chaminade, Chaparral, Edison,
Fountain Valley, Great Oak, Huntington Beach, Marina, Newport Harbor and Temecula Valley. It is a
field-hockey-only grouping, not the all-sports Sunset League. The CIF San Diego Section adds three
conferences with 40 teams in seven divisions:

- **City**: City Western 6, City Eastern 6
- **North County**: Avocado 6, Palomar 7, Valley 6
- **Metro**: Metro Mesa 5, Metro South Bay 4

The site now covers **nine leagues and 99 teams in five sections and two regions**. Northern
California is the CCS, NCS and the Northern Section. Southern California is the Southern Section
(`ss`) and the San Diego Section (`sds`). This section wins where §1-§23 disagree. Everything else
stands: static rendering, no `searchParams`, leagues get no hue (§15.5), and the copy rules of §15.8
and §22.5, extended in §24.5. The Southern Section's three independents and North County's new short
name ("North") came later the same day: §24.9 records them, and 24.1-24.8 describe the 99-team site
before them.

The rules, sources and dates behind it are in `docs/LEAGUE-RULES.md` (the Sunset and San Diego
Section sections) and `docs/DATA-SOURCES.md`. Every number below was measured on 2026-10-06 unless
it says otherwise.

### 24.1 Decisions this reverses

| Earlier decision | Now | Why |
|---|---|---|
| 49 teams, five leagues, three sections, one region (§22); seven MaxPreps league tables | **99 teams, nine leagues, five sections, two regions** (`RegionId` `'norcal' \| 'socal'`, `SectionConfig.region`). The four leagues follow the EAL in `LEAGUES` (Sunset, City, North County, Metro), so every existing order stays put. The MaxPreps sweep is 1 + 2 × 14 tables + 99 teams = 128 requests. | The Southern Section's one field hockey grouping and the San Diego Section's three conferences: every Southern California team with a 2026 varsity league schedule. |
| Every division has a MaxPreps league table | `maxprepsLeagueId` may be null. North County's **Valley** division has none, so its metadata and table are never requested, it has no MaxPreps source row, and the cross-check is skipped with the reason "MaxPreps publishes no table for this division". | MaxPreps has no Valley league for 2026-27. Inventing a URL or a source row would be dishonest. |
| Every division has a fixed number of league games (`gamesPerTeam`) | It may be null, and only the **Sunset** uses that. GP is shown bare, the LEFT and MAX columns and the maximum-points sentence are hidden, and the uneven-games footnote drops "of N". When the spread is two games or more, the footnote says points favour teams that have played more. | The Sunset has no league schedule and no round robin. Of its 45 pairs, 9 meet twice, 30 once and 6 never. A Sunset league game is a game between two of the ten that MaxPreps marks as a league game. |
| A league game is the one MaxPreps flags (`contest-type`) or one on the official schedule (`official-fixtures`) | A third rule, **`membership`**, for the seven San Diego divisions. A game counts when both sides are members of the division, neither row is a tournament or postseason contest (contestType 2 or 4), and it falls inside league play, whatever MaxPreps' flag says. A flagged game between two divisions of one conference counts in neither table and carries a note. | Every pair of division-mates is scheduled twice on MaxPreps, except Bonita Vista and Helix (Metro Mesa), who meet once on 2026-10-05 Pacific (§24.7). MaxPreps' league flag misses many of these games. Patrick Henry has 0 of 10 flagged, San Pasqual 3, Vista 4 and Mt. Carmel 4. Mission Bay's five games against City Eastern teams are flagged although they are cross-division. |
| A league document orders the table (`orderScope` `'table'`), or decides only the title (`'title'`, the EAL) | A third scope, **`'site'`**, for all four Southern California leagues. No league document awards points or orders a table, so the order is this site's own 3-1-0 points. Every page says so ("The order is this site’s 3-1-0 points; no {league} rule orders the table."). | No Sunset document exists that we could find, and no San Diego conference publishes standings. The Section's power rankings carry league records built from game-type labels, which are not standings. |
| Three postseason kinds (§22.1) | Five. **`'no-postseason'`** (the Sunset and the LA independents) has one ladder rung for every place ("Tournament of Champions": that non-CIF tournament is their postseason; since 2026-11-01, until then "No section playoffs"), no ladder line and no standings band. **`'section-playoffs'`** (City, North County, Metro) is the San Diego Section playoffs on Nov 2–14. Its two rungs are 1st, "1st: at least a play-in if named league champion" (the label never calls the table's leader the champion; the pinned card shows "1st, at least a play-in if champion" to fit 320px), and 2nd or lower, "Placed by the Section" (badge "By selection"; until 2026-10-29 the historical label "No league route", badge "Selection only"). It projects no seed; since 2026-10-30 it draws the Section's published bracket once the owner transcribes it (§31.5). A game between two teams of the Section, dated from Nov 2 or marked contestType 4, is tagged "San Diego Section playoffs" whether or not the sides share a conference. | Southern Section Blue Book 2026-27 Bylaws 2011.1 and 3500.2: no field hockey playoffs, so the non-CIF Tournament of Champions is the Sunset and LA independents' postseason. San Diego Section Green Book 2026-27 Bylaw 2000.1: Open 8, Division I 12 and Division II 12, placed by the Section from its power rankings. A designated league champion is guaranteed at least a play-in, and the league names that champion, not this table. |
| A level score with W and L flags is a shootout (`SO`) between two teams of one league with `leagueOvertime 'shootout'` (§22.1) | The rule is **section-based**. Both sides must be teams of one section whose `SectionConfig.shootout` is set: the Northern Section ("1 v 1s") or the San Diego Section ("a shootout"). The snapshot invariant, normalize, backfill, the game page and every shootout sentence read the section's `words` and `citation`. EAL output is byte-identical. JV games are exempt (`level: 'jv'`). `shootout.inference` says what copy may claim: 'verified' (the Northern Section: the 2026-09-28 Chico 1, Davis 1 box score has an "SO Win" column) prints "won on 1 v 1s" and the `SO` tag; 'unverified' (San Diego) counts the flagged team's win but prints no decider tag and says only "credited with the win" on a level score. `shootout.coversTournaments` false (San Diego) leaves a tournament row (contestType 2) level. | The San Diego Field Hockey Officials Association's 2026 procedures apply across all three conferences to league, non-league and playoff varsity games: a 10-minute 7 v 7 sudden-victory period, then 1 v 1 shootouts, with one goal credited to the winner. They do not cover invitational tournaments, where seven games between San Diego teams are 0-0 ties (Aug 21, Aug 22, Sep 12). MaxPreps recorded eight San Diego finals outside tournaments as level W/L scores by 2026-10-05 Pacific, four of them between conferences, with no tally; si.com and the Section's power rankings record Mt. Carmel–Poway (Sep 11) as 2-0, so the site does not assert a shootout. The JV procedure is "No overtime". |
| A neutral brand, "California High School Field Hockey" (`SITE_NAME`), wordmark "California HS Field Hockey" / "CA HS FH", home h1 "California High School Field Hockey Teams" (built on 2026-10-06 and reverted the same day) | **The brand stays NorCal (owner decision, 2026-10-06)**: `SITE_NAME`, the wordmark, the h1 and the manifest are unchanged from §22 ("NorCal High School Field Hockey", "NorCal HS Field Hockey" / "NorCal HS FH", "NorCal High School Field Hockey Teams", "NorCal FH"); the description and scope note name both regions. `SITE_DESCRIPTION` leads with NorCal: "… for the 49 NorCal girls varsity field hockey teams in SCVAL, BVAL and PCAL (CCS), MCAL (NCS) and EAL (Northern Section), and for the 50 Southern California teams in Sunset (Southern Section) and City, North County and Metro (San Diego Section). …" | The site is NorCal Field Hockey ("ncfh"); Southern California's results are covered, but the focus is NorCal, and the toggle's default is NorCal. With Southern California selected, the "Southern California" region heading under the h1 says what is shown. |
| Scope note: "Teams outside these five leagues appear only as opponents." (§22.1) | Built from config: "Covers the CIF Central Coast Section (SCVAL, BVAL, PCAL), the North Coast Section’s MCAL, the Northern Section’s EAL, the Southern Section’s Sunset field hockey league and the San Diego Section’s City, North County and Metro conferences. Teams outside these nine leagues, including the Southern Section’s Glendora, Harvard-Westlake and Thousand Oaks, appear only as opponents." | Glendora, Harvard-Westlake and Thousand Oaks are each the only field hockey team in their all-sports league and play no league games. |
| One remembered preference scopes the site: the league (§15.3) | A second one, **the region** (`scvalfh.region`, `'norcal'` or `'socal'`). See 24.3. The site now stores four things in the browser: theme, pinned team, league and region. | Showing both regions at once doubles every index page. Hiding one by default keeps a NorCal reader's site as it was. |
| An id appears once per page | **The id suffix rule**: an id that a region block repeats gets `-socal` on the Southern California copy, and NorCal keeps today's ids. Examples are `#latest-every-league-socal`, `#schools-socal`, `#players-socal` and `#elo-rating-socal`. | Old links keep working, and both regions render without JavaScript. |
| `LeagueConfig.region` is plain-words geography | It is renamed **`cities`**. "Region" now means NorCal or SoCal. Club regions (`CLUB_REGIONS`) and venue `address.region` are separate and unchanged. | One word, one meaning. |
| `/playoffs` is the CCS page with cards for other leagues (§22.2) | It is **"Playoffs"**, with a `#norcal` block (the CCS content under an h2 "CCS playoffs", the MCAL pointer and the EAL card) and a `#socal` block (24.4). | A Southern California reader has no CCS. |
| One site phase: the least advanced league's | `combinedPhase()` is computed per region (`getRegionPhase`). It is preseason only when every league is, and complete only when every league is. | Metro South Bay's first league game is Oct 7, so a whole-site "least advanced" would have read preseason for everyone. |
| A NorCal school's acronym resolves to it | 16 acronyms now collide (`EXPECTED_ACRONYM_COLLISIONS`), and seven NorCal acronyms stop resolving: BVHS, FHS, MCHS, MHS, MVHS, VCHS and WHS. | Each now names schools in both regions. Search finds them by name instead. |

### 24.2 Routes and counts

| URL | Now |
|---|---|
| `/standings/[league]` | 9 pages |
| `/schedule/[league]` | 9 pages |
| `/teams/[slug]` | 99 pages |
| `/playoffs/[league]` | Unchanged: MCAL only. `/playoffs/sunset`, `/playoffs/city` and `/playoffs/socal` are 404s. |
| `/playoffs` | "Playoffs", with `#norcal` and `#socal` blocks. The Sunset, City, North County and Metro cards carry `id="sunset"`, `"city"`, `"north-county"` and `"metro"`. |
| `/standings`, `/teams` | Region wrappers `#norcal` and `#socal`, plus the anchors `#ss`, `#sds`, `#sunset`, `#city`, `#north-county`, `#metro`, `#city-western`, `#city-eastern`, `#avocado`, `#palomar`, `#valley`, `#metro-mesa` and `#metro-south-bay` |
| `/history/2025-26` | Gains `#sunset`, `#city`, `#north-county` and `#metro`, each marked unavailable with its reason (24.7) |
| `/scores/[date]` | By region, as the other index pages (owner decision, 2026-10-06): `<section id="norcal" data-region-scope="norcal">` under an h2 "Northern California" holding its league groups (config order) and its Non-league group (both sides NorCal, or a NorCal team and a team outside the registry), as h3s; then, only on a day that has one, the unscoped `#between-regions` (h2 "NorCal vs SoCal") for the games with a side in each region, which no region block repeats; then `#socal` ("Southern California"), its repeated ids suffixed (`#non-league-socal`). A region with no game keeps its block with one sentence ("No Southern California games on this day."; "varsity" and a pointer when it has JV games that day). JV: `#jv` and `#jv-socal`, each region-scoped and omitted when empty. The header badges, the "Full season" links and the description go per region only when both regions have a game ("NorCal: 6 games" … "SoCal: 9 games"; a NorCal vs SoCal game counts in both, as on `/schedule`'s every-day rows); a one-region day keeps its whole-day header and description. The region switcher sits under the header. (2026-10-29, §31.7: inside a region a league group counts its league and postseason games apart, "MCAL · 1 postseason game", and a postseason game no league owns joins an event group, "CCS", "San Diego Section playoffs" or "Tournament of Champions", after the league groups and before Non-league.) |

The snapshot has 99 teams, 871 games and 64 game days. The sitemap lists **1,080 URLs**:

- 11 fixed pages (`/`, `/about`, `/clubs`, `/commits`, `/jv`, `/leaders`, `/playoffs`, `/schedule`, `/standings`, `/teams` and `/history/2025-26`)
- 9 `/standings/` and 9 `/schedule/` pages
- 1 `/playoffs/mcal`
- 871 `/game/`, 64 `/scores/` and 99 `/teams/` pages
- 16 `/clubs/` pages

After `pnpm build:vinext`, `scripts/checks/assert-vinext-prerender.ts` reports 2,143 prerendered routes. That is those 1,080 pages plus their OG images and the metadata routes, and the sitemap matches the prerendered pages exactly.

### 24.3 The region toggle

**Storage.** `scvalfh.region` is written only by an explicit act:

- the region switcher;
- `setLeague(id)`, which writes the league's region alongside the league;
- pinning, which goes through `setLeague`.

Links never write it.

**Pre-paint stamp.** The prefs script stamps `data-region="socal"` only for Southern California; no
attribute means NorCal. The first rule that applies sets the region:

1. a valid stored league (the region is that league's);
2. the stored region (the pinned team's league counts only if it is in that region);
3. a valid pin;
4. NorCal.

The script ships the map once, non-default regions only (`R={"socal":"sunset city north-county metro"}`),
and exposes `window.__sxRegionOf`. Nothing is added to a client bundle.

**What gets hidden.** Without JavaScript both regions render, NorCal first, in DOM order, so the
layout never shifts. With JavaScript, `league-scope-css.ts` hides the other region's
`[data-region-scope]` blocks. A deep link to an anchor inside a hidden region opens it (`:has(:target)`,
plus `:target` on the wrapper itself). On `/teams`, a search shows both regions' lists.

**The control.** `RegionSwitcher` lives in `src/site/prefs/LeagueSwitcher.tsx`, with its state in
`src/site/prefs/use-league.ts`. There is no new client module and no header toggle.

- Markup: `<div role="group" aria-label="Region">` around two `aria-pressed` buttons, "NorCal" and "SoCal".
- Style: a segmented control at `min-h-11 min-w-11`, `sx-js-only`, disabled until hydrated.
- Announcement: a polite live region says "Showing Southern California.", and "All" becomes "Showing every Southern California league."

**Where it renders.**

- On the home page, it leads the scope row, followed by a hairline.
- As its own row under the page header on `/standings`, `/teams`, `/schedule`, `/scores/[date]`, `/playoffs`, `/jv` and `/history/2025-26`.
- On `/leaders` and `/history`, above the sticky division tabs, whose pills are region-scoped.
- On `/about`, at the top of the content column.
- Per-league pages show only their own region's league chips, plus All.

**Home page.** One Find-your-team block stays outside the region wrappers, and its finder searches
all 99 teams. Its card grid is two region-scoped lists, each under an h3 naming the region, and the
odd-count column span is computed per region. League cards are now h4. The status line counts each
region's teams ("49 NorCal teams", "50 SoCal teams"). A Southern California league card shows the
short form "1st, at least a play-in" because the full rung label is too wide for the 288 px card line.

**Measured** (2026-10-06, Chromium 141 through `scripts/checks/a11y-axe.mjs` and a Playwright probe
against `next start` of this build; the stamp that day read "Updated Oct 5 8:19 PM", 137 px on a
phone and 166 px with its weekday, narrower than the widest stamp §22.3 and SiteHeader.tsx were
measured with):

| Viewport | Region row | Switcher (All + the region's chips) | League cards | Wholly above the fold |
|---|---|---|---|---|
| 320 × 664 and 320 × 844 | 253–301 px, 133 px wide | 6 chips in 2 rows (3 with the region row), bottom 403 px | one column, 288 px wide, at 613–865, 877–1169, 1181–1433, 1445–1717, 1729–1949 | 0 at either height |
| 360 × 664 and 360 × 844 | 233–281 px, 133 px wide | 2 rows (3 with the region row), bottom 383 px | one column, 328 px wide, at 593–793 … 1461–1681 | 0 |
| 390 × 664 and 390 × 844 | 233–281 px, 133 px wide | 1 row (2 with the region row), bottom 333 px | two-up, 173 px wide; card 5 spans both columns at 1239–1439 | 0 |

The region row costs the home page one 48 px row plus its gap: the switcher's bottom moves from
§22.3's 254 px to 403 px at 320 and 360, and from 204 px to 333 px at 390. The §15.6 fold targets,
read from the same run: with Tamalpais pinned at 390 × 664 the My-team slot ends at 677 px against a
fold of 608 px (§22.3 had 604 px; the Oct 5 corrections line under the top bar and the region row
sit above it), so that target is missed; the two Latest-rows targets are missed as they were in
§22.3. The script reports the misses; it does not fail on them.

The header: the wordmark is unchanged ("NorCal HS FH" below 1280 px, "NorCal HS Field Hockey" from
1280 px; §24.1), so the widths measured in Chromium on 2026-10-04 and recorded in
`src/site/shell/SiteHeader.tsx` stand, as do §22.3's measurements; the region row and the fold
figures above are this build's. The home-page keyboard probe passed: Tab to "SoCal", Enter stamps
`data-region="socal"`, renders the SoCal blocks, hides the NorCal ones and keeps focus on the
button. axe-core 4.13 found 0 serious or critical violations over 176 page loads (the install is
pinned to 4.13: 4.14.0, published 2026-10-05, flags three pre-existing label patterns — see
README "Known limitations").

### 24.4 Southern California postseason surfaces

| Surface | Sunset and LA independents (`no-postseason`; the Tournament of Champions is their shared postseason, 2026-11-01) | San Diego leagues (`section-playoffs`) |
|---|---|---|
| Home `PostseasonCard` | Kicker "Postseason". The league's note ("The Sunset’s postseason is the Tournament of Champions, Oct 22–29, which it shares with the LA independents. …"; until 2026-11-01 "The CIF Southern Section holds no field hockey playoffs …") and the tournament's note. | Kicker "Postseason". The qualification line: "San Diego Section playoffs, Nov 2–14 (finals Nov 14 at La Jolla HS): Open 8, Division I 12, Division II 12, placed by the Section from its power rankings; a designated league champion gets at least a play-in." Link "San Diego Section playoffs →". |
| `/playoffs` | The Tournament of Champions section (`#toc`, §24.13), holding the `#sunset` and `#independents` cards side by side (each: the note, which of its teams play in it, the Blue Book link) and the games under both | The San Diego Section intro: the qualification line, the round dates attributed to the officials' association, the Green Book and power-rankings links, and "the Section publishes brackets after the Oct 31 seeding meeting". It holds the `#city`, `#north-county` and `#metro` cards, each with every team's playoff division (I or II) from the Section's 2026 Divisions sheet, dated 2025-12-23. No bracket, no seed. (2026-10-29/30, §31.5: the "Round dates" list and the links row, the dated bracket sentence, the footnote once under the cards, and `#sds-bracket`, the Section's published brackets from the owner file, between the round dates and the cards; still no seed word and no projected place.) |
| `/standings/<league>` | A "Postseason" card with the league's note (the Tournament of Champions) instead of the band. No LEFT or MAX column. | Band headed "San Diego Section playoffs: the league route, as things stand", with the qualification line as its intro |
| Team page | "In the Tournament of Champions" or "Not in the Tournament of Champions" and the note (the tournament is the Sunset and LA independents' postseason; 2026-11-01). No "Projected" line. | Kicker "San Diego Section playoffs picture". The rung ("Placed by the Section" from 2nd down, 2026-10-29), the qualification line, and "The Section lists {team} in Division {I\|II}; Open Division teams are drawn from Division I at the end of the regular season." No "Projected" line. |
| `/schedule/<league>` rail chip | None | "Section playoffs Nov 2–14" |
| Game page | — | "San Diego Section playoffs game — it does not count in the league table." San Diego division labels drop "Division" ("League game · City Western"), because there "Division" means a playoff division. |
| Top nav "Playoffs" | `/playoffs#sunset` | `/playoffs#city`, `#north-county` or `#metro` |

### 24.5 Copy rules

§22.5 is extended for Southern California. The new rules live in `scripts/checks/lib/copy-rules.ts`. They run in
`scripts/checks/assert-copy.ts` over every built page's visible and attribute text, and in
`tests/site/words/copy-honesty.test.ts` over the view models.

1. **Never "Sunset League"**, except in a sentence that also says "all-sports" (`SUNSET_LEAGUE_CLAIM`).
   The rule is case-sensitive, so "Sunset league games" (MaxPreps' flag) passes.
2. **Never "Sunset school(s)" or "Sunset member(s)"** (`SUNSET_SCHOOL_CLAIM`). Copy says "Sunset teams".
3. **Never "rules require"** on any page or card of an `orderScope 'site'` league (`RULES_REQUIRE_CLAIM`).
4. **The non-CCS bans of §22.5 apply to every Southern California page.** San Diego copy says
   "placed by the Section" or "by selection", never "at-large" or "automatic qualifier". The Green
   Book's tie sentence uses "automatic qualifier", so it is paraphrased: "the league designates which
   team goes forward".
5. **The seed-word ban** applies to `section-playoffs` and `no-postseason` pages and cards.
   "Seeding meeting" passes. The Green Book sentence that names "the lowest-seeded team" is never
   quoted (SEED_CLAIM).
6. **The co-champion check excuses postseason citations.** The Green Book's "(not co-champions or
   tri-champions)" is a rule quote, not a declaration.

Teams level at the top read "{league} co-leaders" once league play is over, and the site never names
a San Diego champion. A site-ordered league's zero-games note reads "No {league|division} games
counted for X yet", not "no results reported".

### 24.6 Budgets

Measured with `next build` at `SCVAL_BUILD_AT` 2026-10-06T12:00:00Z. All figures are gzip bytes.

The columns:

- **2026-10-04** is §22.6's "after" (the five-league tree on that day's snapshot; `/leaders` after
  §23).
- **Before** is the five-league tree (commit 43807a3) built at the same instant on its own 49-team
  snapshot (fetched 2026-10-05T21:22Z, 397 games). The pre-amendment code cannot load the 99-team
  file, so the two trees differ in data as well as code.
- **After** is this tree on the committed 99-team snapshot (fetched 2026-10-06T03:19Z, 871 games).

| Page | 2026-10-04 | Before | After | Limit (multiplier; % used) |
|---|---|---|---|---|
| `/` HTML | 52,466 | 52,077 | 99,016 | 112,429 (4.4 ×, was 2.2 ×; 88%) |
| `/` RSC | 31,908 | 31,341 | 61,010 | 69,494 (4.4 ×, was 2.2 ×; 88%) |
| `/standings` | 21,701 | 22,643 | 34,040 | 39,754 (1.2 ×, was 1.0 ×; 86%) |
| Largest `/standings/<league>` | — | 39,466 (SCVAL) | 50,431 (North County) | 59,630 (1.8 ×, was 1.25 ×; 85%) |
| Largest `/schedule/<league>` | — | 143,078 (SCVAL) | 213,698 (North County) | 240,888 (2.0 ×, was 1.25 ×; 89%) |
| `/schedule` | 39,113 | 38,622 | 62,263 | 72,266 (0.6 ×, was 0.5 ×; 86%) |
| `/teams` | 27,546 | 28,165 | 44,318 | 50,341 (5.2 ×, was 3.0 ×; 88%; 5.6 × since 2026-11-03, below) |
| `/playoffs` | 29,585 | 29,970 | 37,375 | 43,224 (2.3 ×, was 2.0 ×; 86%; 3.3 × since 2026-10-30, 4.0 × since 2026-11-03, below) |
| `/leaders` | 35,499 | 38,549 | 66,035 | 76,194 (2.3 ×, was 1.2 ×; 87%) |
| Largest team page (Tamalpais) | 41,605 | 45,893 | 49,311 | 58,086 (6.0 ×, unchanged; 85%) |

**How the multipliers were set.** Each line that was over its limit, or within 5% of it, got
ceil10(measured × 1.12 / baseline) / 10, one line at a time. Before the raise, nine lines were over:

- `/` HTML and RSC: 176%
- `/standings`: 103%
- the per-league standings loop: North County 122%, SCVAL 105%
- the per-league schedule loop: North County 142%, City 101%
- `/schedule`: 103%
- `/teams`: 153%
- `/leaders`: 166%
- the Worker

`/playoffs` was within 1% of its line (99.4%).

**2026-10-30 (§31).** `/playoffs` alone, by the same rule: the "This week" strips, the Tournament of Champions'
games, the SCVAL crossovers and the EAL results, each in the site's twin game-row markup, built to 54,338 B on
the committed snapshot (126% of 43,224), so 2.3 × → 3.3 × (62,017 B; 88%). The drawn brackets will add about
8 KB (§31.3).

**2026-11-03.** By the same rule, built on that day's committed snapshot (both bracket files still empty):
`/playoffs` had grown with the postseason games the data refreshes added since Oct 30 to 66,694 B (107.5% of
62,017), so 3.3 × → 4.0 × (75,172 B; 89%); `/teams`, at 47,931 B (95.2% of 50,341), was within 5% of its
line, so 5.2 × → 5.6 × (54,214 B; 88%). Every other multiplier line had more than 5% left.

`tests/golden/page-weights-main.json` is untouched. The design review's estimates were not used
(`/` 3.3–3.5 ×, `/teams` 6.5 ×, `/standings` 1.5 ×, `/schedule` 0.75 ×, `/leaders` 2.4 ×).

**Other pages.** The other league pages:

- `/standings/<league>`: City 38,571, BVAL 37,827, Metro 31,403, Sunset 30,216, EAL 28,741
- `/schedule/<league>`: City 151,813, SCVAL 146,131, Sunset 113,751, Metro 89,982, EAL 56,411

The Southern California team pages run from 27,900 (Southwest) to 45,382 bytes (Canyon Hills).

**First-load client JS** (before → after, uncompressed bytes):

| Route | Before | After | Change | Limit |
|---|---|---|---|---|
| `/` | 504,471 | 506,818 | +2,347 | 515,098 |
| `/schedule/[league]` | 489,050 | 491,294 | +2,244 | 509,175 |
| `/teams` | 486,099 | 488,494 | +2,395 | 490,367 |
| `/teams/[slug]` | 476,240 | 477,272 | +1,032 | 490,367 |
| `/standings/[league]` | 477,128 | 479,372 | +2,244 | 490,367 |
| `/leaders` | 474,664 | 479,372 | +4,708 | 490,367 |

The growth is the region switcher's state in the existing `LeagueSwitcher` and `use-league` modules;
`/leaders` also gained the switcher and region-aware tabs. No config reaches a client bundle and the
"+ 20 KB" rule stands. `/teams` is the tightest, with 1,873 bytes left, so the next client-side
addition there will cross it.

**Data and the build.**

- **Snapshot.** `data/field-hockey/snapshot.json` is 2,009,846 bytes against the new caps of 3,200,000 (warn
  2,400,000; 63% used). It has 165 source rows against a cap of 280 (59%). Both caps were raised
  from 1.6 MB / 1.2 MB and 140 sources (`src/ingest/pipeline/steps/assemble-step.ts`).
- **Home team views.** The serialized views are 107,545 bytes for 99 teams (52,868 NorCal, 54,577
  SoCal). The budget in `tests/ui/home-weight.test.ts` is 118 KiB = 120,832 (89% used). On the
  offline corpus they are 65,819.
- **Prefs script.** It is 2,454 bytes against a line of 2,816 (87% used). The design had proposed
  3,072.
- **vinext cache.** After `pnpm build:vinext`, `dist/server/prerendered-routes` holds 367,917,653
  bytes: 1,081 `.html` files (212,432,952 bytes), 1,080 `.rsc` (112,804,113) and 1,062 `.route`
  (42,680,588). That is 2.26 × the 2026-10-04 folder. Twice it is 735,835,306 bytes, so
  `cacheMaxMemorySize` went from 384 MB, which was 1.09 × and under the 2 × rule, to **768 MB**
  (805,306,368 bytes, 2.19 ×).
- **Cloudflare Worker.** After `pnpm build:cloudflare` it is 2,245,128 bytes gzip over 237 files
  (8,417,439 raw). The five-league tree built the same way the same day measured 1,916,727 bytes
  over 236 files, and §22.6 recorded 1805.5 KB. The old line was baseline + 600 KB = 2,040,051, so
  the allowance became **baseline + 1000 KB = 2,449,651 (92% used)**: the measurement plus about
  10%, rounded to 100 KB. Of the +328,401 bytes, 323,888 are the nine bundled data files: 728,330
  bytes gzip -9 against 404,442. The breakdown is in `scripts/checks/assert-budgets.ts`.
- **Cloudflare's own limit.** Its Workers limits page (developers.cloudflare.com/workers/platform/limits/,
  read 2026-10-06) sets 64 MiB uncompressed on both the Free and Paid plans, and says there is no
  compressed size limit. The Worker's 8.0 MiB raw is 13% of that.
- **Game box scores (2026-10-24).** The game pages' box scores ride in `data/field-hockey/player-stats.json`
  (`games`: 846 box scores, 4,811 player lines, 57,945 bytes of gzip -9 JSON), which the Worker
  bundles. After `pnpm build:cloudflare` the Worker was 2,486,508 bytes gzip over 246 files, over
  the 2,449,651 line; without the box scores it would have been about 2,428,000 (99%), since the
  data had grown since 2026-10-06. The box scores were trimmed first (no team totals, 8-digit row
  digests), then by the same rule the allowance became **baseline + 1300 KB = 2,756,851 (90%
  used)**. Every other line is unchanged.

  **2026-11-14 (owner decision).** Main measured 2,755,624 B over 269 files, 99.96% of that line: three
  more builds had been added (soccer, basketball, volleyball), and every sport's Worker bundles every
  sport's league configs and registries. The WCAL and WBAL volleyball configs added 1,783 B and put it
  556 B over. By the same rule the allowance became **baseline + 1600 KB = 3,064,051 (90% used)**.
  Keeping each sport's Worker to its own configs would take that growth back out; it is not done yet.

  **2026-12-15.** It is done, and next/og is out too (README, "What the Worker ships"): the build puts a stub in
  place of next/og once the prerender has drawn every image (`scripts/bundler/worker-prerender-only.ts`) and folds
  `bySport` so each Worker holds only its own sport's registry and league configs (`scripts/bundler/fold-by-sport.ts`).
  Measured before → after, gzip -9 KB: field hockey 3,073.4 → 2,102.3, soccer 2,972.6 → 1,991.4, basketball
  3,295.6 → 2,310.2, volleyball 3,700.2 → 2,707.6, the VAL's 1,966.7 → 984.3. By the same rule the lines came down
  to **baseline + 1000 KB** (field hockey, 87.9% used), **+ 800 KB** (soccer, 90.8%), **+ 1200 KB** (basketball,
  89.1%), **+ 1600 KB** (volleyball, 90.5%) and **− 300 KB** (the VAL, 90.1%).

### 24.7 Data and history

- **The snapshot** was regenerated by a live `pnpm fetch-data` (`fetchedAt` 2026-10-06T03:19:11Z).
  It holds 99 teams and 871 games: 505 league games, 531 finals and 11 pending. All nine leagues are
  `fresh`. The four Southern California leagues have no missing league result; SCVAL has 2, BVAL 1
  and the EAL 2.
  - By league (a game between two leagues counts in each): Sunset 120 games, 18 league, 98 finals;
    City 164, 60, 111; North County 244, 102, 159; Metro 93, 31, 60.
  - Nine games are `SO`: the EAL's one and eight between San Diego teams.
  - The snapshot schema version is unchanged. Region is derived from config and never stored.
- **Corpus.** `tests/fixtures/corpus/socal-2026-10-06` (8.2 MB) was captured live with `--leagues
  sunset,city,north-county,metro --no-official --no-ccs --no-vnn`. That was 65 MaxPreps requests
  (1 + 2 × 7 + 50) and 78 source rows, all ok. Its manifest id is `capture-2026-10-05`, the run's
  Pacific day. `tests/ingest/pipeline/socal.test.ts` replays it and pins:
  - Valley's skip;
  - the membership counts per division (Patrick Henry's 10 games count, though MaxPreps flags none);
  - every division a full double round robin except Metro Mesa, which has 19 of 20 meetings (Bonita
    Vista and Helix meet once on MaxPreps);
  - Mission Bay's five cross-division notes;
  - the eight San Diego `SO` finals.
- **Elo bridge.** The fit is one table over all 99 teams (§20), with constants set on NorCal seasons.
  Comparisons between the regions rest on few games:
  - **This season: 7 finals** between the regions, all against San Diego teams (City–SCVAL 3, North
    County–SCVAL 2, City–MCAL 2), and 8 more scheduled (City–SCVAL 5, North County–MCAL 2, North
    County–EAL 1).
  - **Last season: 11 finals** (Leigh, Gilroy and Mitty against San Diego and Sunset teams).
  - **Within Southern California: 38 finals** between Sunset and San Diego teams this season.

  The `/leaders` Elo notes print the counts from the data at build time: "on one scale across all nine
  leagues; comparisons between NorCal and SoCal rest on 7 games between the regions this season and
  11 last season, so treat them as rough". Each region has its own boards and qualifying minimum. A
  team page names its place on its own region's board.
- **Prior season.** `data/field-hockey/prior-season.json` was refetched over all 99 teams. It holds 896 finals:
  412 NorCal (unchanged), 473 between Southern California teams and 11 between the regions. It
  excludes 113 deleted rows, 25 not final, 51 outside the registry and 1 forfeit.
- **Rosters and stats.**
  - `data/field-hockey/rosters.json`: 1,617 players across 99 entries, 84 of them with players.
  - `data/field-hockey/player-stats.json`: 758 players on 62 of 99 teams.
  - `data/field-hockey/jv.json`: 531 games (208 final) for 91 of 99 schools, with si.com JV ids for 98.
  - `data/field-hockey/rosters-enrichment.json`: the 50 Southern California entries are unswept stubs that say so.
- **History 2025-26: `unavailable`** for `sunset`, `city`, `north-county` and `metro`, checked 2026-10-06.
  - **Sunset:** no league website or standings document was found. The Southern Section holds no
    field hockey playoffs, and the Sunset table on scores.cifss.org is SBLive's.
  - **San Diego leagues:** the cifsdshome power-rankings widget (year_id=175) lists records from
    game-type labels, not league standings. Each card links '2025 CIFSDS playoff brackets (Google
    Sheet)' under "also published".
  - Nothing third-party is shown.

### 24.8 Not built

- **Independents.** Harvard-Westlake, Thousand Oaks and Glendora appear only as opponents (built
  later the same day, §24.9). So do Madison, Santana, Castle Park, Chula Vista, Montgomery and
  Sweetwater (no 2026 varsity game), and Mayfair. Search prints a sentence for each.
- **No San Diego seed projection or power-ranking replication.** (Since 2026-10-29 the block also prints
  the Section's round calendar and links its field hockey page and, once published, its brackets sheet.) The site
  states the rule, the dates and each team's playoff division. The Section seeds at its Oct 31 meeting.
  **Reversed in part on 2026-10-30 (§31.5):** a San Diego bracket IS drawn, but only the Section's PUBLISHED one,
  transcribed by the owner into `data/field-hockey/sds-brackets-2026.json` after the meeting and joined to MaxPreps' results;
  with the placeholder file nothing is drawn. Places print as bare numerals, never with the word "seed", and no
  place is projected.
- **No club or commitment sweep for Southern California.** The 50 teams' rosters have no club or
  commitment lines, and `/clubs` and `/commits` cover the 49 NorCal teams' schools. (Built later, for
  all 53 SoCal teams: §24.12.)
- **No rosters-enrichment sweep for Southern California.** Its entries are stubs. (The recruiting-page
  part was built later: §24.12. The school-athletics sweep was not.)
- **No header-level region toggle.** The switcher sits in each page's content.
- **No 1 v 1 tallies**, as in §22.8. That covers the San Diego shootouts too.
- **The si.com statewide scoreboard is read only as far as its first page.** It server-renders the
  first 24 games of a day, and the rest load through a client-side API the pipeline does not call.
  The parser warns ("si.com scoreboard lists N of M games…") and treats a missing row as unread,
  never as an absent game.
- **The playoff division sheet is not re-checked.** If the Section re-sheets before Oct 31, the
  Division I/II labels on `/playoffs` and team pages go stale.

### 24.9 The Southern Section independents, and North's short name (2026-10-06, later)

> **Superseded in part by §24.10 (the same day, later):** the group has five members (Bonita and
> Chaminade joined it from the Sunset) and a table of their games against each other. The "no table",
> "no league games" and "three" rows below describe the state between the two decisions; §24.10 says
> what stands.

Glendora, Harvard-Westlake and Thousand Oaks joined on 2026-10-06, so every California team we found
with a 2026 varsity game on MaxPreps is covered: **102 teams, 49 NorCal and 53 SoCal, in nine leagues
and one group of three independents**. Each is the only field hockey team in its all-sports league on
MaxPreps (Glendora: the Palomares League; Harvard-Westlake: League B; Thousand Oaks: the Marmonte
League), and MaxPreps' 2025-26 tables for the same three leagues list one team each, so they play no
league games and have no league table. The rules and sources are in `docs/LEAGUE-RULES.md` ("Southern
Section independents") and `docs/DATA-SOURCES.md` §2.1 and §3.1. This subsection wins where 24.1-24.8
disagree.

| Earlier decision | Now | Why |
|---|---|---|
| The three appear only as opponents (24.1 scope note, 24.8) | **A group, not a league**: `LeagueId` `'independents'` (name "Southern Section independents", short name "Independent", section `ss`), after Metro in `LEAGUES`, with one division `independents` (3 teams, `gamesPerTeam` null, `maxprepsLeagueId` null, `official.mode` 'none'). Its registry is `src/catalog/teams/registry/field-hockey/independents.ts`, transcribed from `tests/fixtures/seeds/registry-seed-ss.json`. | They have a 2026 varsity schedule and the Southern Section rules, but no league. Shown only as opponents, their 37 games were invisible except from the other side. |
| Three classifications (`contest-type`, `official-fixtures`, `membership`) | A fourth, **`independent`**: `src/domain/games/classify.ts` returns null for every game of the group, so `countsFor` is always null; `DivisionHealth.classification` and the snapshot schema take the value. | A game between two independents (Harvard-Westlake 5, Glendora 0 on Sep 8) is not a league game: they share no league. |
| "Nine leagues" is `LEAGUES.length` | **`LEAGUES_WITH_TABLES`** (9; renamed `LEAGUES_PROPER` in §24.10) and **`INDEPENDENT_LEAGUES`** (1) in `src/catalog/leagues/leagues.ts`; every count of leagues uses the first and names the independents apart: "nine leagues and the Southern Section's three independents", "all four SoCal leagues and three independents", `coveredLeagueWords()`, `independentsWords()`. The site never prints "ten leagues" (a `leaders-view-live` test checks). | They are not a league, and a tenth "league" with no games would be a false count. |
| Scope note: "Teams outside these nine leagues, including … Glendora, Harvard-Westlake and Thousand Oaks, appear only as opponents." | "Covers the CIF Central Coast Section (SCVAL, BVAL, PCAL), the North Coast Section’s MCAL, the Northern Section’s EAL, the Southern Section’s Sunset field hockey league and the San Diego Section’s City, North and Metro conferences, plus the Southern Section’s three independents (Glendora, Harvard-Westlake and Thousand Oaks), which play no league games. Other teams appear only as opponents." `SITE_DESCRIPTION` says "… for the 53 Southern California teams in Sunset (Southern Section), City, North and Metro (San Diego Section) and three Southern Section independents." | The old note's exception is now covered. |
| North County's short name "North County" | **"North"** (owner decision, 2026-10-06: "North County" made the chip too wide). The name ("North County Conference") and search are unchanged: search keys are the short name and the name, so "North County" still finds it. Where the short name would stand alone as a control's target or a sentence's subject, a new `LeagueConfig.standaloneName` is used through `standaloneName(id)`: "Jump to North County ↓", "Show North County here", "(North County publishes no schedule)". Every other league's is its short name, except the independents' ("Jump to the independents ↓", "Show the independents here"). The scope note's noun is the shared last word: "City, North and Metro conferences". | "Jump to North ↓", alone on a pill, reads as a direction; "Show Independent here" names nothing. In a list ("City, North and Metro"), a label ("North · Palomar") or a row tag ("Poway · North") the context makes it the league. |
| A league not fetched reads "<SHORT> was not fetched in this run." | For a group: "The Southern Section independents were not fetched in this run." Every league's sentence is unchanged. | "Independent was not fetched" names nothing. |
| `DATA_QUALITY.notCovered` named the three | They are removed from it; River Valley (Yuba City, Sac-Joaquin Section), North Salinas and Notre Dame (Salinas) are added: "… has no 2026 varsity game on MaxPreps, so it has no page here." Each team's 2026-27 schedule read returned no game on 2026-10-06 (Wilcox's too; it was already listed). | Search answers for every California school a reader might look for. |

**Routes and counts.** `/standings/[league]` and `/schedule/[league]` have 10 pages each (`independents`
added), `/teams/[slug]` 102, `/playoffs/independents` is a 404, `/playoffs` has an `#independents`
card, `/history/2025-26` an `#independents` section. `next build` prerenders **1,093 pages** (11 fixed,
10 + 10 league pages, `/playoffs/mcal`, 879 games, 64 score days, 102 teams, 16 clubs), and the sitemap
lists the same 1,093 URLs. The MaxPreps sweep is 1 + 2 × 14 + 102 = **131 requests**: no table gathers
the three, so only their schedules are read.

**Where a table would be** (`IndependentGroupView` from `independentGroupView` in
`src/site/features/standings/standings-view.ts`, drawn by `components/standings/IndependentGroup.tsx`): the
group's note, the official note of its division, and its three team links, each `[data-team-slug]` with
the hidden "Your team." note and, on `/teams`, the finder's `data-team-tile` hook. No place, PTS, GP,
ladder line, caption or legend.

| Surface | The independents |
|---|---|
| `/standings`, `/teams` | An h3 "Southern Section independents" (no h4) over the group block; `/teams` says "each in its division’s standings table (the independents play no league games, so they have none)". The overview's header lists only the nine leagues ("Every division in …"), and its points sentence names only the site-ordered leagues. |
| `/standings/independents` | Header "Southern Section · no league games, so no table", the block under "No league table", the no-postseason card and the Blue Book links; never a "league play starts" notice (`buildNotice` returns null). |
| `/schedule/independents` | "Independent teams: schedule and results"; "every contest involving the independents, all of them non-league games". |
| Home | The panel's lead is "No league games." with "These teams play no league games, so there is no table; their first game is Tue Aug 18." only while that date is ahead (none in season); the mini table is the block under "No league table" with no PTS legend; "Independent teams" lists them; the other-leagues strip reads "Independent: No league table". The card says "Show the independents here" and links "Independent games →" (`/schedule/independents`). A pinned independent's card reads "Independent · no league table", its form is over all games and it has no table link. |
| Team page | Identity "Tartans · Independent · Glendora". The tiles are Place ("Independent", "no league table"), Overall (all opponents), Streak (all games), Goals and Goal diff, with a sentence that there is no place, league record, GP or MAX and that every figure counts all games. Form ("All games, oldest to newest"), the margin strip ("All games · N played") and the splits count every game; there is no "Who we haven't beaten"; the League games section says every game is in the list of all games. The standings link is "Southern Section independents →". The OG card uses the overall record. |
| Game page | Each independent side reads "No league games · Independent"; "Form going in" says "Plays no league games" (both sides: "Neither side plays league games."). An opponent's line on another team's page reads "10-3-1 overall · Independent" (or "no results yet"). |
| `/playoffs` | The header adds "the Tournament of Champions (the Sunset and the LA independents)" (2026-11-01); the `#independents` card has the group's note, naming the Tournament of Champions as its postseason. The top nav's Playoffs goes to `/playoffs#independents`. |
| `/leaders` | On every SoCal board ("schools in all four SoCal leagues and three independents"), except Best league record ("all four SoCal leagues"): they have no league record (superseded by §24.10's table and §29: they are on that board too). The Elo notes say "across all nine leagues and the Southern Section’s three independents". |
| `/jv` | "Southern Section independents JV": "Glendora, Harvard-Westlake and Thousand Oaks play no league games, so their JV teams have no league table either. Their JV games are on their team pages: …", each name linking the team's `#jv`; a JV game between two of them is non-league (reason `independent`). |
| `/history/2025-26` | `unavailable`: "Glendora, Harvard-Westlake and Thousand Oaks played as independents in 2025-26 too: there was no league table to publish.", checked 2026-10-06 against MaxPreps' 2025-26 Palomares, League B and Marmonte tables. The header says "… are unavailable: we found no official 2025-26 final standings. The Southern Section independents had no league table to publish." |
| `/about` | A rules card ("No league · SS") with the group's note and Article 200, a source card, no cross-check, the roster line "for all 102 teams in all nine leagues and the three Southern Section independents". |
| Search, OG | The group is a search entry ("the Southern Section independents"; aliases "Independents", "independent"). The region OG cards (the root's and `/standings`') list no independents row in their SoCal column; their footer reads "9 leagues, 3 independents · 102 teams · …". |

**Data (2026-10-06).** The runs, in order, with logs kept outside the repo:

- `pnpm fetch-prior-season`: 936 finals between two of the 102 teams (412 NorCal, 513 SoCal, 11
  between the regions; 40 involve an independent), excluding 113 deleted rows, 26 not final, 16 outside
  the registry and 1 forfeit.
- `pnpm fetch-rosters --leagues independents`: Glendora 19, Harvard-Westlake 25, Thousand Oaks 21;
  1,682 players on 87 of the 102 teams.
- `pnpm fetch-player-stats --leagues independents`: Harvard-Westlake 18 players, Glendora and Thousand
  Oaks none; 776 players on 63 of the 102.
- `pnpm fetch-jv --leagues independents`: Glendora 8 games (4 final), Harvard-Westlake 13 (7), Thousand
  Oaks none; 533 games (209 final) for 93 of the 102, si.com JV pages for 101.
- `pnpm fetch-data`: `fetchedAt` 2026-10-06T05:58:34Z, 102 teams, 879 games (506 league), 539 finals, 12
  pending, all nine leagues and the independents fresh; 131 MaxPreps, 21 si.com and 8 official-host
  requests; 166 of 168 source rows ok (the CCS calendar and bracket, skipped before Oct 25). The
  independents have 37 games, 29 final, none counted. `data/field-hockey/snapshot.json` is 2,034,943 bytes.
- `data/field-hockey/history-2025-26.json` was regenerated offline with the independents' entry.
  `data/field-hockey/rosters-enrichment.json` has three unswept stubs for them.

**Budgets.** `pnpm assert:budgets` passes with no line raised: `/` HTML 100.2 KB of 109.8, `/teams` 44.8
of 49.2, `/leaders` 66.2 of 74.4, `/playoffs` 37.2 of 42.2, `/standings/independents` 14.6 and
`/schedule/independents` 49.2 KB. Two test lines were raised by the 1.12 × rule: the home team views
(110,556 bytes for 102 teams) from 118 to **121 KiB**, and the prefs script (2,537 bytes, three more
slugs and one more league) from 2,816 to **3,072 B**.

**Not built.** No league table, standings, ladder, co-leaders or champion for the independents, ever.
No enrichment sweep for them (stubs, as for the other 50 SoCal teams). `scripts/season/discover-season.ts`
probes each of the three and asks a human to check that each is still its league's only field hockey
team; it does not decide that itself.

### 24.10 Bonita and Chaminade are independents, and the independents have a table (2026-10-06, later still)

Owner decisions, 2026-10-06: "I believe Chaminade and Bonita should be classified as independents and
not Sunset", and "let's give the independents a standings table also". Both checked against the
sources before the change, and both built.

**What the sources say about Bonita and Chaminade.** MaxPreps' 2026-27 Sunset table (`aa46adc4-…`)
lists them with Chaparral, Great Oak and Temecula Valley, and si.com's Sunset table (the one the
Section's scores site, scores.cifss.org, shows) lists them with six of the eight; MaxPreps' 2024-25 and
2025-26 Sunset tables listed them too, and si.com's team profiles say "Sunset". No published document
calls them independents. Against that: MaxPreps marks none of their nine 2026 games against the five
Orange County Sunset teams as a league game (Bonita: Marina Aug 18, Huntington Beach Aug 25, Newport
Harbor Sep 1, Edison Sep 10; Chaminade: Fountain Valley Aug 18, Edison Aug 20, Marina Aug 24,
Huntington Beach Sep 16, Newport Harbor Oct 6; all contestType 1), while it does mark the Temecula
three's games against those schools; and each of the two plays every one of Glendora, Harvard-Westlake
and Thousand Oaks, and each other, home and away (all ten pairs of the five meet, nine of them twice,
Chaminade–Thousand Oaks three times). The one MaxPreps league flag between the two and a Sunset team is
Bonita at Great Oak, Aug 27. So the site lists them with the independents, says on every surface that
MaxPreps and si.com list them in the Sunset, and skips their MaxPreps Sunset rows as the Sunset's
`maxprepsExtraRows` (a registry team of another division may be one; `src/catalog/teams/teams.ts`).

**The group gets a table.** The five are still not a league, and nothing calls them one: a new
`LeagueConfig.independents: true` flag carries the group identity (`isIndependentLeague`,
`INDEPENDENT_LEAGUES`, `LEAGUES_PROPER`, the renamed `LEAGUES_WITH_TABLES`), and "nine leagues and
five independents" stays the count. The `'independent'` classification is gone: the group is a
`'membership'` division, as the San Diego divisions are, so every game between two of the five dated
Sep 8 to Oct 31 (tournament and postseason rows left out) counts for its table, whatever MaxPreps'
flag says, ordered by this site's 3-1-0 points (`orderScope: 'site'`, `gamesPerTeam` null since the
pairs meet two or three times; `assertLeagues` now allows null on a membership division with no
document). Everything built for "a group with no table" is removed: `IndependentGroup.tsx`,
`IndependentGroupView`, the `independent` fields of the division, overview and mini views, the
independents' branches on the team page (overall-only tiles, "All games" form and margins, no "Who we
haven't beaten"), the game page ("Plays no league games"), the JV page and tables, the home panel's
lead and pinned card, the standings pages and the about page's `IndependentRules`. The independents
now render through every league path, and the site's "league game" vocabulary covers the group's games
on the strength of the division's note, printed under its tables and on /about: "The table counts
every game between two of the five, whether or not MaxPreps marks it as a league game (it marks only
Bonita's two games with Chaminade), and orders them by this site's 3-1-0 points."

| Earlier decision (§24.9) | Now |
|---|---|
| Sunset: ten teams, Aug 18 first league date, MaxPreps table five of ten | Eight teams (Chaparral, Edison, Fountain Valley, Great Oak, Huntington Beach, Marina, Newport Harbor, Temecula Valley), `leaguePlay.first` Aug 25 (Chaparral–Temecula Valley), MaxPreps table three of eight plus the two extra rows, `miniRows` 8; the knownCause says Great Oak's Aug 27 win over Bonita, which MaxPreps counts, is not counted here. The overtime citation names only Fountain Valley 1-1 Marina. |
| Independents: three, `classification: 'independent'`, no table | Five, `independents: true`, `classification: 'membership'`, `leaguePlay` Sep 8 to Oct 31, `expectedTeams` 5, `maxprepsMissing` all five, `miniRows` 5, cities "Glendora, La Verne, Studio City, Thousand Oaks and West Hills", a `membershipNote` under the heading. |
| Copy: "play no league games", "no league table", "<SHORT> games" links to the schedule | The scope note: "plus the Southern Section’s five independents (Bonita, Chaminade, Glendora, Harvard-Westlake and Thousand Oaks), schools in no field hockey league". Standings links read "Independents standings" (`standingsLabel` in `src/catalog/leagues/leagues.ts`: "Independent standings" would read as "unofficial standings"); the overview and /teams count the independents' table ("Every division in SCVAL, …, Metro and the independents"); the preseason notice for the group reads "The first game between two of the independents is …". |
| Standings notes: "League games are every game between two division members on MaxPreps’ schedules (<league> publishes no schedule)" | For the group, the Notes source line is the division's own note (why the five are grouped, what the table counts); captions read "Southern Section independents standings", never "Independent league standings"; the home mini table's kicker is "Table", not "League table"; the standings page's title is "Independents standings". |
| Leaders: the league-record board left the independents out because they had no league record | Still left out: their table is not a league record (the board's scope stays "all four SoCal leagues"); every other SoCal board says "and five independents". (Superseded by §29: the code never left them out, and the owner wants them on the board.) |
| The region OG cards listed no independents row; `/history/2025-26` said "had no league table to publish" | The SoCal column of the root and `/standings` OG cards gets an "Independents" row (its division label: the short name is an adjective) with the table's leader clause; the history page and `/about` say "The Southern Section independents are this site’s grouping, so no table of them was published." |
| `/history/2025-26`: "played as independents in 2025-26 too" | "The Southern Section independents are this site’s grouping, so no 2025-26 table of them was published: Glendora, Harvard-Westlake and Thousand Oaks had no league table, and MaxPreps listed Bonita and Chaminade in its Sunset table.", with MaxPreps' 2025-26 Sunset table added to what was checked. |

**Data (2026-10-06, 12:00Z).** `pnpm fetch-data` again: 102 teams, 879 games (524 league), 542 finals,
9 pending; the independents' table counts 21 games (13 final), the Sunset 15 (its 18 less Great Oak–Bonita
and Bonita–Chaminade twice). `data/field-hockey/history-2025-26.json` regenerated offline. The per-team files
(rosters, player stats, JV, enrichment) were reordered to the registry's new order with the two teams'
`division` rewritten, their contents unchanged.

### 24.11 The Sunset counts every game between its eight teams, and the independents are "LA" (2026-10-06, later still)

Owner decisions, 2026-10-06: "count all matches between the 8 Sunset schools" (option 2 of the Great Oak
analysis) and "rename Independents to LA".

**Why the Sunset moved to membership.** Great Oak's league record was 3-1 on MaxPreps' Sunset table, 2-2 on
si.com's and 2-1 on this site's flag-based table, and the difference was only which games MaxPreps'
scorekeepers had labelled "League": Great Oak's two games with Temecula Valley are flagged non-league
(Sep 4) and league (Oct 2); Temecula Valley's games against the five Orange County schools are all flagged,
Great Oak's and Chaparral's mostly not; the Orange County schools' games against each other are flagged
only when Edison enters them. MaxPreps also lists the Sep 24 Great Oak–Edison loss twice (its overall record
6-10-2 against our 6-9-2; the pipeline drops the duplicate). The three Temecula schools play a full
home-and-away round robin among themselves (si.com files two of them under "Southwestern"), and each plays
each Orange County school about once, so the "league" is two clusters with crossover games and the flag
decided, game by game, which crossovers counted. Counting every game between the eight (classification
`'membership'`, the San Diego divisions' and the LA independents' rule) removes the flag from the table
without inventing a structure the schedules do not show. `leaguePlay` stays Aug 25 (Chaparral–Temecula
Valley, now counted) to Oct 31; `gamesPerTeam` stays null (the pairs meet once or twice). The Notes source
line reads "League games are every game between two division members on MaxPreps’ schedules (the Sunset
publishes no schedule)"; the uneven-games footnote for a membership division with no fixed schedule reads
"Teams have played between N and M games against other Sunset teams"; the knownCause says MaxPreps counts
only its flagged games. Great Oak is 4-2 with every game counted; the table counts 35 games (15 under the
flag) on the 2026-10-06 snapshot.

**"LA".** The group's name is "LA independents" and its short name "LA" (the five are Los Angeles-area
schools: La Verne, West Hills, Glendora and Studio City in Los Angeles County, Thousand Oaks in Ventura
County). The division label is "LA", the standalone name "the LA independents" ("Show the LA independents
here"; "LA" alone names a place), the co-leaders label "LA co-leaders", links read "LA standings", the
schedule page "LA teams: schedule and results". The id, the URL (`/standings/independents`) and the
`independents: true` flag are unchanged, as are the "nine leagues and five independents" counts and the
"five Southern Section independents" clause built from the section's label. `standingsLabel` no longer
special-cases the group.

**Snapshot compatibility: the "rules changed" upgrade.** The schema checks every game's `countsFor` against
`classifyGame` under the current rules, so the first `pnpm fetch-data` after this change could not load the
committed flag-based snapshot: `readPrevious` caught the validation error and ran with no previous snapshot
(no carry-forward for a league whose feeds fail, no finals regression guard, and a meta file reporting every
existing final as newly added: "SCVAL +50 finals"). The regenerated file was complete, so nothing was lost,
but a transient feed failure during such a run would have dropped a league's published data. `loadSnapshot`
now has a third upgrade beside v1 → v2 and "league added" (`needsReclassification` / `reclassify`,
src/domain/snapshot/snapshot-migrate.ts): when a v2 file's games no longer classify as written (a rule changed, or a team moved
between divisions, as Bonita and Chaminade did in §24.10; since 2026-10-29 also a `postseason` tag that differs
from the config's, as the SCVAL crossovers played Oct 29 did before their pairings had a window), every game is re-resolved and reclassified under the
current config and the affected divisions' standings rows, cross-check rows, health counts, season windows and
counts are recomputed by the pipeline's own engine; the other divisions' rows stay byte-identical, and the
counts that need a clock or a feed (`previousCountedFinals`, `missingLeaguePast`, the feed and table states)
stay as written. The tests load the committed file rewritten under the flag rule, and with Bonita–Chaminade
filed as a Sunset game, and get the committed file back byte for byte. Rule changes still want a regenerated
snapshot in the same PR (the site builds from the committed file and should not depend on the upgrade), but
the pipeline no longer starts from nothing when one lands.

**Data (2026-10-06).** `pnpm fetch-data`, started from the flag-based snapshot through the upgrade above: 102
teams, 879 games (544 league, up from 524), 542 finals, 9 pending; `data/field-hockey/history-2025-26.json` regenerated
(the group's name); the per-team files' `source` strings renamed.

### 24.12 Recruiting profiles, clubs and commitments for Southern California (2026-10-06, latest)

The NorCal research of §17, §21 and the overlay's recruiting pages, repeated for the 53 Southern
California teams' schools (842 varsity rows, eight teams with none) under the same rules, with a
Southern California location standing for a Northern California one. The method, the counts and the
gotchas are in `docs/DATA-SOURCES.md` §1.1j, §1.1j2 and §1.1j3; every candidate was re-opened by a
checker and, separately, by a refuter, and only what both kept is in the files.

- **Recruiting profiles** (`data/field-hockey/rosters-enrichment.json`): 267 for 202 players (134 Hudl, 64 NCSA,
  55 SportsRecruits, 14 FieldLevel). The SoCal entries stop being stubs: each holds its profiles and
  per-team notes, and, like the EAL's, no coaches or sources, so a SoCal team page still says other
  public sources have not been checked. The roster shows a FieldLevel link as it shows the others.
- **Clubs** (`data/field-hockey/clubs.json`): twelve club records and 76 ties for 68 players at 23 schools (one, Abigail Karlander's, on the
  revised nickname rule below). Five
  club regions join `CLUB_REGIONS` after the North State, `ventura`, `los-angeles`, `orange-county`,
  `inland-empire` and `san-diego` ("Ventura County", "Los Angeles", "Orange County", "the Inland
  Empire", "San Diego"), and all five join `SEARCHED_REGIONS`: the Inland Empire, which holds no club,
  is named in the "no club based …" sentence with the Peninsula and the Central Coast. HTC moves from
  `elsewhere` to `san-diego` (every HTC California season trains in La Jolla or Chula Vista), so no club
  is `elsewhere` now and its heading does not render; its page gains the region label "San Diego".
  `/clubs/[slug]` goes from 16 pages to 28.
- **`/clubs` and the region toggle.** `CLUB_REGION_SITE_REGION` (`src/domain/clubs/clubs-schema.ts`) gives each club
  region its half of the site; each region's section carries that `data-region-scope`, under a
  `RegionSwitcher` row below the page header (the §24.3 pattern), so a reader sees their own half's
  clubs; `elsewhere` would show under both. Without JavaScript every section renders, NorCal's first.
  The first section of each half takes the first section's top margin. The lede, the count line and
  `#how-matched` stay site-wide (the lede now reads "148 players from 48 schools are tied to 15 of these
  28 clubs, the most to SF Hawks (32) and HTC (30)").
- **Commitments** (`data/field-hockey/commits.json`): twelve, ten in field hockey and two in lacrosse, at seven
  schools, to eight new colleges (Richmond, Johns Hopkins, Michigan, Michigan State, Muhlenberg,
  Harvard, Oregon, Columbia) and a new field hockey program at Cal. Sami Lee's (Columbia) is on the
  revised nickname rule. `/commits` was not region-scoped then: one list by
  class year, each row naming the school. It is now (§21.8).
- **Copy.** The rule sentence on `/clubs` and `/commits` (`#how-matched`) no longer says "a Northern
  California location": it reads "a location in the school’s half of the state, Northern or Southern
  California". It also says when a nickname counts (owner decision, 2026-10-06): when the page
  otherwise meets the rule and a second page, or the player's own, backs the match (before, only on a
  page naming the school).

Not built: the school-athletics roster sweep for the 53 teams (grades, heights, numbers, positions,
coaches), SportsRecruits' athlete search for their rows, and a club record for Poway Mystix, whose site
could not be reached.

### 24.13 The Tournament of Champions, a postseason no CIF section runs (2026-10-29)

Owner request, 2026-10-29: "Can we add the tournament of champions to our postseason page?"

**What it is.** The Los Angeles Field Hockey Association's Tournament of Champions: eight Southern Section teams,
five Sunset and three LA independents, in the last full week of the season (2026: round 1 Thu Oct 22, semifinals
Tue Oct 27, the final and a third-place game Thu Oct 29 at Huntington Beach High School). CIF does not run it,
publishes nothing about it, and the Blue Book's "no playoffs" (2011.1, 3500.2) stands; so does the site's copy
that a Sunset team's season ends with its last game, which is true for the five that are not in it. Sources are
a school newspaper and two schools' own schedules (DATA-SOURCES §1.8); no organizer site, bracket or seeding
exists, so the site never prints a seed (copy rule 5 already bans a seed word on these pages).

**Model.** `SectionConfig.outsideTournament: OutsideTournamentConfig | null` (`TOC` on the Southern Section,
null elsewhere): name, short name, organizer, a date window, the rounds by date with the schools' labels, the
eight entrants by slug (src/catalog/teams/teams.ts asserts each is a Southern Section team in a no-postseason league), the
final's site, a note and the sources. A new postseason tag kind, `outside-tournament` (via
`outside-tournament-window`), goes on every game between two registry teams of that section's no-postseason
leagues dated inside the window (src/domain/games/classify.ts rule 1b, ahead of MaxPreps' contestType, which marks only
Huntington Beach's rows). The membership classifier already leaves a tagged game out of every table, so
Edison's round-1 win over Great Oak no longer counts as a Sunset game (Edison 9-1, 27 points, not 10-1, 30).

**Surfaces.** `/playoffs#toc`: since 2026-11-01 a section of its own, the postseason the Sunset and the LA
independents share (`OutsideTournament.tsx` over `buildOutsideTournamentView`; until then a block under the
Sunset card, which the LA card pointed to). It opens with its heading ("Tournament of Champions · Oct 22–29 ·
the postseason for the Sunset and the LA independents") and the note, then the two leagues' cards side by side
(`#sunset`, `#independents`: each league's note naming the tournament as its postseason, which of its teams
play in it and which do not, the Blue Book link for why CIF runs none), then, under both, the games
(`#toc-games`) by day with the round label (`GameList`, so each game carries its chips, directions, stream and
tickets and links its page; a day config names no round for shows its date alone), a finals / to-come count
and the sources. The home Postseason card of the Sunset and the LA independents carries the event's note. A
team's postseason chip reads "In the Tournament of Champions" or "Not in the Tournament of Champions", and its
sentence adds "Edison is one of its eight teams." (or "is not"). A game page reads "Tournament of Champions" as its
kicker and "Tournament of Champions game (Los Angeles Field Hockey Association, not a CIF event) — it does not
count in any league table." as its note; the chip in every list is "Tournament of Champions".

**The 2025 tournament on /history/2025-26 (2026-11-03).** Owner request: "Add the 2025 Tournament of Champions
to the historical data." `data/field-hockey/history-brackets-2025-26.json` gains `tournaments.toc`, drawn as `#toc` after the
LA independents (pill "TOC", SoCal-scoped) with the section brackets' drawer: a champion card ("Tournament of
Champions champion · Harvard-Westlake · Beat Newport Harbor 4-0 in the final"), one bracket of three rounds
(First round Oct 21, Semifinals Oct 23, Final Oct 25 at Ted Slavin Field), the third-place game as one line
under it, and a source line saying the bracket is drawn from the games because none was published. No seed:
the sides carry `seed: null` and the drawn lines leave the number column empty. The one level game no source
explains (Bonita 1-1 Newport Harbor) reads "Newport Harbor and Bonita drew 1-1; Newport Harbor went through."
with "Tiebreak not reported" under the card, never a shootout it cannot cite. The Sunset and LA unavailable
cards point to it; the "no champion on an unavailable card" check reads past the event's name.

**The postseason first, laid out as this season's (2026-11-16).** Owner request: "move the CCS results to the top of
the page", "make the tournament of champions display consistent with this year's", and CCS results for the other
sports. /history/2025-26 now opens on the postseason, before any league (`#ccs` in NorCal; `#sds`, then `#toc`, in
SoCal), and `#toc` is laid out as /playoffs lays out the 2026 event: the dates beside the heading ("Oct 21–25"),
the bracket as `#toc-bracket` with the third-place game as a card under the final (a "Third place" column on a
wide screen, shown with the final's tab on a phone), the line saying what the bracket is drawn from, the note,
and the two Chronicle articles as a link row. It keeps the champion card the section blocks open with. The
soccer, basketball and volleyball archives open on `#ccs` (every division's champion as a row, then every
division drawn by the /playoffs view) and `#cif` (every CIF State division's NorCal regional and the state final;
2026-11-29), from MaxPreps' pages read whole (DATA-SOURCES "2025-26 CCS and CIF State brackets").
On /playoffs the Tournament of Champions' note no longer repeats whose postseason it is, and a live CCS card
spells out how a final was decided ("Shootout", "Overtime") as every other bracket on the site does, where it
printed the score chip's tag ("SO").

**MCAL copy reads the results (2026-10-29).** `LeagueTournamentProjection.champion` is the final's winner once it
has one (a level final with no W flag completes nothing); `tournamentOutcome(projection, slug)` is one team's
standing in the bracket (champion, runner-up, in the final, lost in a round, alive, below the line, or projected),
and `tournamentOutcomeCopy` its label and sentence ("In the MCAL tournament final" / "Redwood plays Tamalpais in the
MCAL tournament final, Fri Oct 30, 4 PM PT at Tamalpais."; "Lost in the semifinal" / "University lost its MCAL
tournament semifinal to Redwood, 1–0 in overtime, on Wed Oct 28."; "MCAL tournament champion" / "Tamalpais won the
MCAL tournament, beating Redwood 3–1 in the final on Fri Oct 30."; never "eliminat…"). `tournamentHeadline` is the
champion's sentence or the next round's matchups ("Final Fri Oct 30, 4 PM PT at Tamalpais: 3 Redwood at 1
Tamalpais"; "at" since the site team is a finalist, §31.4). They feed the team postseason line and the pinned card (the outcome label, no "Final place:" lead), the
home phase lead and Postseason card (the headline in place of the static round list), `/playoffs/mcal` (a
"Champion" or "Next" block above the seeds, the header meta, the seeds table's status column and the OG card) and,
after the final, the title rule applied: the seed-1 points leader is the regular-season MCAL Champion; a different
tournament winner "also receives a pennant" (General Rules, Pennants 3). The static round list and the ladder
labels remain while the picture is only projected from the table; the optional play-in clause drops once its day
has passed.

**The honesty line is the accessor's.** `TeamPostseasonLine.caveat` (src/site/features/playoffs/team-postseason-line.ts) replaces the component's
unconditional "Projected from the table today; nothing here is official.": a CCS ladder prints it, a league
tournament prints it while its picture is still read from the table and "From the results as posted; nothing
here is official." once a tournament result is in, and the EAL (every team is in the six), a San Diego league (the
Section places teams) and the Sunset print none. Before 2026-10-29 the line sat under a San Diego card that had
just said the Section places teams, and under Redwood's card two tournament wins into the MCAL bracket.

**Data.** Two rows the event exposed are excluded by config: a second Harvard-Westlake 6-0 Temecula Valley on
Oct 23 and a scoreless Newport Harbor at Glendora on Oct 22 (the game moved to Oct 24). The third-place game is
not on MaxPreps. Not built: a bracket (none is published), a champion line (the final is tonight), the 2025
edition on /history (its games are in data/field-hockey/prior-season.json, but the Sunset is "unavailable" there and the
copy rules forbid naming a winner in an unavailable league's section).

## 25. Recruiting amendment (2026-10)

The site's recruiting data lived in three places: each team page's roster (a player's recruiting
profile links, club line and commitment line), `/clubs` and `/commits`. A reader asking "who in my
league is being looked at, and where do they play?" had to open every school's page. `/recruiting`
gathers it on one page; the team rosters keep showing the same lines for their own players.

### 25.1 The page and what it answers

| URL | Answers | Pages |
|---|---|---|
| `/recruiting` | "Who here has a recruiting profile, a club or a college commitment?" | 1 |

Static, one page. A lede that answers the question in one paragraph (how many players from how many
schools are listed, then how many have committed, are tied to a club and have a recruiting profile),
the `RegionSwitcher` (the §24.3 pattern), the anchor-mode league chips, then one
`<div id="norcal|socal" data-region-scope>` per region: the region's count sentence, then one h2 per
league (`#<league>`, as on `/teams`) and one h3 per
school with a listed player (`#<team slug>`, its action "Full roster" to `/teams/<slug>#roster`, its
meta the school's counts: "7 players · 1 committed · 5 with a club · 6 with a profile"). Schools run
by name within a league. Last, "How this page
is built" (`#how-matched`): who is listed, the profile rule, links to the clubs' and the commitments'
`#how-matched`, the research dates, that none of it is part of the twice-daily update, and that recall
is partial.

**Only schools with a listed player appear** (owner decision, 2026-10-07). A school with nobody
listed is not named, linked or counted anywhere on the page: no "nothing found" line under its league,
and no "14 of 15 schools" in a league's or a region's count ("61 players at 14 schools"). A league
with no listed school has no section and no chip. Recall is partial, so an absence says nothing about a
school or its players, and naming the schools with none would read as if it did. So no league's
membership note is printed here either: each names or counts all of the league's schools ("Chico,
Corning, …", "eight Southern Section schools"), and the page has no section heading for it to qualify
(§22.5 asks for the EAL note where all six teams' schools are listed under a section or league heading).

### 25.2 The same rows as the team pages

A player row is a row of `buildRosterView` (varsity only, the roster's spelling) with at
least one of a commitment, a club or a profile, and its three lines are drawn by the roster's own
components (`Commitment`, `Clubs`, `Profiles`, exported from `src/site/features/teams/TeamRoster.tsx`), so the
two pages can never word a player apart. The facts (grade, position, height) are plain text: the †
for a value from another source is explained on the team page, which each school's heading links.
The privacy posture of §17.2 and §21.2 holds unchanged: nothing a data file keeps but never renders
reaches a view type, `assert:copy` counts `/recruiting` among the pages built from both files, and the
metadata names no player.

**Players alphabetical (owner's request, 2026-12-16).** A school's rows run by last name, then full name
(the roster's own `byName`), not in the roster's jersey order: the varsity rows first, then the JV rows,
each alphabetical. The team page keeps its jersey order. `/commits` keeps its order too: by class, then
school, then last name (§21.1; the owner confirmed it that day).

### 25.3 Links in, not nav

The tab bar and the desktop nav are unchanged. `/recruiting` is linked from `/teams` (a third quiet
line, after the clubs and commitments ones), from `/clubs` and `/commits` (`#how-matched`), and from
every team roster with a listed player, whose footnote links its own school's block
(`/recruiting#<slug>`; a block in the hidden region opens it, `:has(:target)`). The sitemap dates it by
the latest of the clubs file, the commitments file and the roster overlay.

### 25.3a JV players' recruiting profiles (2026-11-06)

The JV players' own recruiting pages (`data/player-accounts.json` since 2026-11-26, filed by person; shown by `src/store/levels/jv-profiles.ts`) are
linked by the varsity rule and drawn by the same `Profiles` line: on the team page, under the JV
roster row's facts (`src/site/features/levels/TeamJvRoster.tsx`), with a footnote naming the platforms, the day
they were looked for and that recall is partial; on `/recruiting`, after the school's varsity rows,
each a row of the JV roster view whose facts lead with "JV" ("JV · Sophomore"). A JV row has profile
links only: the clubs and commitments are researched and joined on the varsity rows. The school's
meta counts it among its players and profiles, and the lede adds "and every JV player with a
recruiting profile" once one is listed. A school with only JV rows is listed like any other.

### 25.4 Not built

- **No filters** (committed only, by class year, by club): the page is static and adds no client
  module; the league chips and each school's counts carry the scanning.
- **No OG card**: the page takes the root card, as `/clubs` and `/commits` do.
- **No budget**, for §17.6's reason. **Gates**: `assert:prerender`, `assert-vinext-prerender.ts` and
  `smoke-server.sh` expect `/recruiting` among the fixed pages; `a11y-axe.mjs` checks it.

## 26. Visual refresh amendment (2026-10)

A pass to take the site off the generic template look (Geist on pale gray, every block a
soft-shadowed rounded card, every control a capsule, a tinted pill for the current page) and back
toward this spec's own idea of a ruled scoreboard. It wins over §4.4 and §7.2 where they disagree.

### 26.1 Decisions this reverses

- **The section rule is back (§7.2, R-9).** A page-level h2 sits under a 2px ink rule, an h3 under
  a 1px `--sx-border-strong` hairline; in-card labels (`size="label"`) stay bare. Kickers remain
  sentence case (§15.8). Stacked headings on `/standings` now have a visible rank.
- **Flat surfaces.** `--sx-shadow-raised` is a transparent zero layer in light mode too, so a card is
  its 1px ring and nothing else, as dark mode always was; hover (`.sx-lift`) darkens the ring rather
  than floating the card.
- **Radii.** tag 4 · chip 8 · control 10 · card 8 · card-lg 10. `control` (new) is the selectors:
  league, region and filter chips, division tabs and the date rail. Buttons and link pills use
  `chip`. A full pill survives only where the shape is the meaning (the dashed "pending" chip) and
  for the round theme toggle.
- **Selected selector = inverse ink** (`--sx-text` fill, `--sx-surface` text: the measured
  18.91 / 16.43 pair swapped), not accent wash plus an ink ring. The check glyph stays. The pre-paint
  scope stylesheet draws the same state.
- **Top-bar current page = ink, semibold, 2px ink underline**, not an accent-wash capsule. The phone
  tab bar keeps its wash capsule.
- **Team stat tiles are unboxed**: a hairline over label, value, sub; a box-score line rather than
  eight floating cards.

### 26.2 Home: the latest results first

On a first visit (no remembered league) the cross-league "Latest from every … league" block now comes
before "Find your team" and the league cards. With the finder first, a 390 x 844 phone's first screen
held no score at all; the league cards are a directory, not news. DOM order is still reading order.
From 768px the latest block's league groups run two-up, so a score sits next to its team names
instead of across a 1,100px row. §15.6's composition is otherwise unchanged.

### 26.3 Copy: no implementation words

Reader-facing text does not describe how the page is drawn or built: no pixel sizes ("2px rule" is
"the labelled line"), no "ink", "rendering", "pipeline", "snapshot", "run", "static", "API" or
`localStorage`. The About page says "update" for a data refresh. Comments and pipeline logs are
unaffected.

### 26.4 Not changed, and recommended next

- **Typeface.** Geist is the create-next-app default and reads as such. A face with more character
  (a variable grotesque with a width axis, condensed for headings and figures) would do the most
  for the site's identity, but `tests/support/text-metrics.ts` is calibrated to Geist's advances and the
  tab-label and pin-label tests depend on it, so a swap must re-measure those tables.
- **The phone "See something missing?" bar** takes 44px of every page's fold (§1.3 budgets the
  chrome at 100px) and repeats the header's and footer's report links.
- **Long intros.** `/leaders` and `/playoffs` open with five to nine lines of method before any
  data; the caveats could move into a disclosure under a one-line lead.

### 26.5 Consistency pass (2026-10-13)

Rules this pass set, so later work keeps them:

- **Measures.** From 768px a game list (Home's latest and next slates, `/schedule` day blocks, JV
  day games) is capped at 48rem, left-aligned; from 1024px so are the compact standings tables
  (`/standings`, `/teams`), the `/jv` tables and the tournament seeds table. Home's My-team card and
  its header stop at 36rem (576px, still wider than a 390 phone card, so its 24.5rem floor holds);
  Home's "Other leagues" list keeps the 46rem measure, each row's arrow right after its text. A section header with an action over one of
  these (Home's slates, a `/schedule` day row, `/playoffs` seeds, `/jv` and `/teams` league
  headers) takes the same cap, so the action sits over the list it opens. Below those widths every
  one still bleeds or fills the column.
- **Pills.** `.sx-pill` has 10px of block padding: a one-line pill keeps its 40/44px, and a
  label that wraps (the `/about` PDF pills, Home's 2-up "Show <LEAGUE> here" buttons at 390) is
  60px, with even space above and below, rather than text touching its edges.
- **PageHeader.** Below 1024px the aside stacks under the title block, 16px down and left-aligned,
  on every page. From 1024px it sits beside the title and the title block keeps at least 28rem; an
  aside too wide for that wraps under the title, right-aligned, with a 16px row gap (no current
  aside does). Amended by §30: from 768px the aside sat beside the title or under it by its own
  width, so one route's header changed height by league. The `/history` league jump pills show from
  768px at every width.
- **Jump targets** rely on `html`'s `scroll-padding-top` (6.5rem on a phone, 7.5rem from 768px)
  alone; no section adds its own `scroll-mt-*`.
- **Whole-row links.** Compact standings, `/jv`, `/history` standings and `/leaders` school-board
  rows are one link each: the name link's `::after` stretches over a `relative` row. A `/leaders`
  player-board row is about the player, so its school stays an inline link in the meta line. The JV table carries the
  team monogram and the pinned row's "Your team." note like the compact table, and its names wrap
  to two lines rather than truncating.
- **Grid lists (§10.8).** A short last row is finished by aria-hidden filler cells
  (`components/ui/GridRowFiller.tsx`) with the same `border-t border-divider` hairline, shown only
  where the count leaves the row short. No container gap rules, no new elevation, no hue.
- **Separators.** In a dotted or comma list the dot or comma sits inside the nowrap span of the
  item before it, then a plain space, so no line starts with one. A no-break space after an
  inline-flex `.sx-action` link does not do this: the link is an atomic inline.
- **Schedule filters.** The More-filters tray floats over the list from 1024px (Escape and a press
  outside close it); below that it is an in-flow inset tray. Removing a filter chip moves focus to
  the chip now in its place, or to the count line when none is left. The timeline rail's `● Today`
  chip reads `● Next` on a day with no game and jumps to the next game day.
- **Team page.** From 768px the Last card uses the Next card's 44px pills ("Full game page",
  "MaxPreps box score" or "MaxPreps game", "NFHS stream"). In "Who we haven't beaten" an
  official-only fixture dated today or later reads "next <date>"; "unreported" is for past-dated
  ones only. A game-log row whose content box is under 16.75rem (large text) moves the opponent and
  status to a second line.
- **Pin focus.** After an unpin the team's tile takes focus only when it is on screen; otherwise
  the My-team finder does, with `preventScroll`.
- **Playoffs.** In Key dates the league label follows the title. A lone pairing card under a
  "Play-in" header shows only its date and time, and "they move with every result" is said once:
  on the unsettled card, or in the footer when every pairing is settled.
- **Copy.** The standings legend's subject is the league's `standaloneName` ("North County
  publishes no standings…"; "the LA independents publish…"). Spoken row labels give the record in
  words with real plurals ("1 point"). `/about` cross-check rows print dates with `shortDate` in a
  `<time>`.

## 27. Elo-adjusted scoring amendment (2026-10)

The owner asked for two more rankings: Elo-adjusted points for players and Elo-adjusted goals for
teams. This section wins where §16, §20 and §23 disagree. Everything else stands: the boards are
tables ranked 1, 2, 2, 4, once per region with suffixed ids (§24), and the page ships no client
component. Like the Elo rating (§19.2, §20), both are estimates from a documented model
(`src/domain/ratings/adjusted-scoring.ts`; README "Elo-adjusted goals and points"), never a status.

- **The model.** A Poisson attack-defense model anchored on Elo (Maher 1982; Dixon-Coles 1997;
  shrinkage as Baio-Blangiardo 2010): log expected goals = μ + h·host + a·s_team + u_team −
  (d·s_opp + v_opp), with `s` the Elo strength in goals and the corrections u, v pulled toward 0
  (standard deviation 0.3, `RIDGE_SIGMA`; the slopes a, d have a weak prior, `SLOPE_SIGMA`, so a
  season of a few games cannot run them off). A game counts as exp(−defense + h·host) games against
  an average defense; a team's adjusted rate is its goals over its weighted games with one game
  against an average defense added (`SHRINK_GAMES`), and its schedule factor is its games over its
  weighted games with the same game added. Chosen by a day-by-day replay of both seasons scored on
  Poisson log-likelihood, against no adjustment, the opponent's Elo alone (an earlier draft of these
  boards: a tenfold fall in goals per 1000 points) and an attack-defense model with no Elo. It has the
  best likelihood on the board's teams; the no-Elo model is about level overall and better on RMSE, so
  the deciding reason is that this one builds on the site's one Elo table. The README's "Elo-adjusted
  goals and points" has the table and the caveats (extrapolation at the extremes, ratings that include
  the game weighed, lagging player totals).
- **Most Elo-adjusted goals per game** (`#adjusted-goals`), the school board after "Most goals per
  game": GP (games counted), Avg (raw goals per game over the same games) and Adj (two places,
  ranked on as printed; equal rates split by more games, as the raw board does). It counts the Elo
  fit's games and has the Elo board's minimum, so the section's Elo note now reads "The
  Elo-adjusted goals board and the Elo board need at least …". A team that has not scored is never
  listed.
- **Most Elo-adjusted points** (`#adjusted-points`), the player board after "Most points": Pts,
  × (the team's schedule factor, two places; "Schedule factor" to a screen reader) and Adj (Pts
  times the × as printed, one place, ranked on as printed). Season totals have no per-game split,
  so this is the only adjustment the data in hand allows. MaxPreps' per-game box scores were read
  and tested (README "Elo-adjusted goals and points"): weighing each game's points by its own
  opponent predicted a player's later points worse than the team's schedule, so they are not
  fetched. Only a player whose team is past the Elo board's minimum is
  ranked; the note names any team that enters points but has no factor yet, and its "From N teams"
  counts only the teams with one. Like every player board, it lists to 10th and opens to 25th.
- **Order.** Schools: best record, best league record, most goals per game, most Elo-adjusted goals
  per game, fewest goals allowed per game, most clean sheets, highest Elo rating (still last).
  Players: most points, most Elo-adjusted points, most assists, most saves, most clean sheets.
- **Budget.** On the 2026-10-15 data the two boards in each region took `/leaders` from 69,683 to
  79,350 bytes of HTML gzip, over the 2.3 × `standings` line (76,194). By §24.6's rule (measured
  × 1.12 / baseline, rounded up to one decimal) the line moved to 2.7 × (89,446): 89%. First-load
  JS is unchanged.

## 28. Leaders reading amendment (2026-10)

A review of `/leaders` found it hard to read rather than wrong: on a phone the 12-line intro came
before any data, a region's twelve boards ran about 14,000px with only "Schools" and "Players" to
jump to, and the Elo, adjusted-goals and adjusted-points notes ran to eight to twelve lines each
under their tables. This section wins where §16, §23 and §27 disagree. Everything else stands: the
boards, their order, ids, ranking and minimums, the per-region halves (§24), and no client
component (every change below is zero-JavaScript HTML).

- **A shorter intro.** Two sentences: what is ranked and where the numbers come from. The
  cross-region sentence ("comparisons between NorCal and SoCal rest on N games …") is the Elo
  board's to say and was said twice; it now lives only there.
- **A board index per section.** Under each section heading, one canvas pill per board, in board
  order, linking to its anchor ("Record", "League record", "Goals", "Adjusted goals", "Goals
  allowed", "Clean sheets", "Elo rating"; "Points", "Adjusted points", "Assists", "Saves", "Keeper
  clean sheets"). The labels are `LeaderBoard.navLabel`, unique within a section. Screen-only
  (`sx-print-hide`), a `<nav>` named for its section.
- **Note, then method.** A board's `note` is what it counts and what it leaves out, always shown.
  A board that derives a number (the Elo rating, Elo-adjusted goals, Elo-adjusted points) also
  carries a `method`, behind a closed "How it’s worked out" disclosure under the note: how the
  fit works, how the ratings start, the shrinkage, and the cross-region caveat. Whatever a reader
  needs to read a row (the Elo scale, what × is, the coverage sentence, the unsettled-model
  warning) stays in the note.
- **The section notes are the grid's last cell.** "Who qualifies" (schools) and "Whose stats are
  here" (players), each an h3 like a board's, sit after the last board in the same grid, so from
  1024px they fill the cell beside the odd board out instead of starting below a hole. The teams
  with no stats are still named in `#players`, as `assert-copy` checks.
- **The lag list is closed.** Whose totals lag the scores ran to twenty teams in one sentence by
  midseason. It is now a closed disclosure, "19 teams’ totals lag the scores", over a list ("Archie
  Williams: 5 games since Mon Sep 28"), most games behind first. The teams with no stats and the
  carried-forward note stay open.
- **Code.** `src/site/features/leaders/leaders-view.ts` only assembles a region now. The boards live in
  `school-boards.ts`, `player-boards.ts` and `elo-board.ts` (which the team pages read their place
  from), the shared ranking in `ranking.ts`, the region words and id suffix in `scope.ts`, the view
  types in `types.ts`, and a section's markup in `LeaderSection.tsx`. A column key is the closed
  union `LeaderColumnKey`, so `LeaderBoardTable`'s width maps cannot miss a renamed column.

## 29. The independents' table is their league on /leaders (2026-10)

A review of §28 found the SoCal "Best league record" board ranking independents (Harvard-Westlake
2nd, 7-0-0, on the 2026-10-17 data) under a caption that said "all four SoCal leagues", as §24.10
required. The board had never filtered them: §24.10 changed only the caption, while the board read
every team's `computed` record, and since §24.10 the independents have one (their table's games).
Owner decision, 2026-10-17: the independents are treated as a league here. This section wins where
§24.9 and §24.10 disagree. The count words stand: "nine leagues and five independents", never "ten
leagues" (§24.9).

- **The board.** Best league record ranks the independents beside the four leagues' teams, by
  their table's record, and they count toward its minimum and its "not there yet" list. Its caption
  says what every other SoCal board says: "schools in all four SoCal leagues and five independents".
- **The note.** Where a region has independents, the board's note says what their record is:
  "League games only, as the standings count them; the independents’ table counts their games
  against each other." NorCal's note is unchanged.
- **Code.** `BoardScope.leaguesOnly`, which existed only for that caption, is gone; `BoardScope`
  carries the region's independents count for the note instead (`src/site/words/league-words.ts`).

## 30. Text-width amendment (2026-10)

The owner reported that layouts differed because text widths differed. An audit measured every
route at 320–1440px (Playwright, `getBoundingClientRect`) and found the same component laid out
differently by the length of its words: a status that fit beside a name in one row and wrapped under
it in the next, a column sized by the longest label in one table and not its neighbour, a chip a
check wider on its own league's page, and fallback fonts that were not the width of Geist. This
section wins where earlier sections disagree.

**The rule.** Geometry comes from the layout, never from the text. A column, slot or track that
repeats down a list, across sibling tables or cards, or across a league's pages has a fixed width,
or one taken from a shared grid; text that does not fit wraps or ellipsizes inside it. A row grows
only when its content genuinely cannot fit (a name that wraps, SCORE NOT REPORTED), never because a
neighbouring label is longer.

- **Game summary rows** (GameRow, Home's latest rows; the shared `SummaryLead`). The 80px lead holds
  three fixed slots: clock 16px, status and decider tag 16px on one line, chips 20px, reserved when
  empty. That is 52px, the two team lines' height, so every row is 76px whatever its labels say.
  SCORE NOT REPORTED (two caps lines, 84px), a shootout tally, a 2 OT tag with the †, a postseason
  chip or a wrapped team name still grow their row. Home's latest rows are GameRow's lead and team
  lines without the mascot tiles. JV day rows: a 24px status or clock slot over a 20px chips slot,
  every row 60px. A postseason chip is a phrase, not a code: a wrapping capsule, never a Tag in a
  fixed tag track; in "Next up" (whose tag track is a fixed 4rem) it takes its own line.
- **Game log.** Under 25rem of row width the opponent ends line 1 and the status is always line 2,
  under the result chip; from 25rem the status has its own track (7.5rem, 10rem from 30rem, 14rem
  from 40rem), left-aligned, so FINAL starts at one x down a log. §26.5's large-text rule stands.
- **Form going in, official fixtures.** Below 768px the form strip always sits under the name. A
  league's official fixtures put the status under the date in a 5.25rem lead and the division under
  the matchup; on a team page the status is a fixed 4.75rem and a team outside the registry gets the
  ghost monogram.
- **Tables.** Tables that repeat on a page, side by side or stacked, take their column widths from
  `table-fixed`, a `<colgroup>` or explicit widths no shorter than their longest value; content-sized
  `w-px` columns are for one-off tables only. The /playoffs projection is `table-fixed` from 768px
  (Status 55%, 13rem from 1024px; the monogram hides at 768–1023), `/history` decides its Overall
  column once per league, and the /about cross-check, MCAL seeds and awards columns are fixed.
- **Numbers that stack** sit in a right-aligned `inline-block` of `min-w-[Nch]` sized to the longest
  value (the phone standings' "10/12 GP" and "10-1-0 overall"), so the words after them start at one
  x. A mark after a value (the backfill †) hangs into the cell's padding and never moves the digits.
  Below 390px the phone standings' League column is 56px with 1px of left padding (PTS takes 4px of
  right padding instead), so a six-character record fits without the column growing in some tables.
- **Connectors.** "at" or "vs" between two names never ends a line: on a phone it wraps with the
  second name; from 768px a pairing is three columns (side, connector, side).
- **Cells side by side line up line for line.** Where grid cells with a fixed number of lines sit
  side by side (Home's league cards, `/commits` and club player cells, bracket rounds), each cell is
  a subgrid of the parent's rows (`grid-rows-subgrid row-span-N`; `GridRowFiller` spans N too), with
  `gap-y-0` because a subgrid inherits the parent's row gap. Lists whose cells vary in line count
  (`/recruiting`, `/clubs`) are exempt. A league card's "Show <LEAGUE> here" button is one size per
  breakpoint: full width and 60px tall two-up below 640px, 200px wide from 640px.
- **Brackets.** Every card in a bracket is one height: when any game has a note, every card keeps a
  one-line note row, ellipsized, with the whole note in the card's screen-reader sentence. Round
  headings and the byes row share subgrid rows across rounds. Round columns start at 768px for up to
  three rounds and at 1024px for four or five.
- **Leading slots and status columns belong to the table.** If any row has a jersey number, every
  row keeps the box (a dash, "No number listed" to a screen reader). "Who we haven't beaten" keeps a
  92px status column; where the league has no fixed schedule it widens to 148px from 640px, and below
  that "no league game listed" wraps inside it.
- **State never changes width.** A selected chip, pill or nav item holds its semibold width at rest
  (`.sx-weight-hold`: a hidden zero-height semibold copy of the label), so the current or pending item
  never moves the others. Chips always lay out their check (§15.4). The schedule filter selects are
  fixed from 768px (team 13rem, division 12rem), so "More filters" sits at one x per league shape.
  PageHeader stacks below 1024px (§26.5).
- **Fonts.** Fallbacks are metric-matched, so the swap to Geist moves nothing. Sans keeps next/font's
  "Geist Fallback" (Arial at 104.76%) plus a bold face (Arial Bold at 99.3%, weights 600–900; the
  body sets `font-synthesis-weight: none`). Geist Mono's fallback is a system monospace with its line
  metrics ("Geist Mono Fallback"; Consolas, 0.55em wide, size-adjusted to 109.13%), never Arial,
  which next/font picked at 134.59% and which made mono text 25–32% wider until Geist Mono loaded.
  The theme's font stacks end in a generic family, so a machine without Arial no longer falls to
  serif. A pinned team's own page hides "This replaces your pinned team." before first paint (a
  server-rendered style keyed to its slug), instead of showing it and shifting the page by 28px.
- **League share card.** Place and stats are fixed tracks and the name takes the rest on one line;
  a card with three or more division columns puts the stats under the name rather than ellipsize it.

**Not changed (owner calls).** League games still carry their league chip in a league context
(§5.4 says they carry none; the README says JV rows carry it), and the decider tag stays in the
status line rather than after the score (§7.4). Home's mini standings keep their GD bars on phones,
where about a third of the names wrap; `/leaders` player rows keep their full school · league ·
grade · position line, which wraps on some rows. The arrows →, ← and ↗ are still glyphs from a
system font (the served Geist subset lacks them); tests pin them as text.

## 31. Postseason week and brackets (2026-10-29)

The last regular-season week and the postseason overlap: on Thu Oct 29 the Tournament of Champions final and two
of the SCVAL crossovers; Fri Oct 30 the MCAL final (4 PM at Tamalpais), the other two crossovers and the SCVAL
play-in; Sat Oct 31 the BVAL play-in (11 AM), the EAL Super Regional (listed at Pleasant Valley, Chico) and the San
Diego Section's seeding meeting (10 AM); Mon Nov 2 the CCS entries (noon) and seeding meeting (1 PM) and the San
Diego play-ins; the San Diego rounds Nov 3–12; the CCS quarterfinals Sat Nov 7, semifinals Wed Nov 11 and finals
Sat Nov 14, the day of the San Diego finals at La Jolla HS. This section records what the site does for that
fortnight, built 2026-10-29/30. It wins where §3.8, §7.11, §8, §22.4 and §24.4–§24.8 disagree; those sections
carry a dated pointer here. The facts and sources are in `docs/LEAGUE-RULES.md` and `docs/DATA-SOURCES.md` §1.4,
§5.5 and §5.6.

The product test is §0's parent on the turf: who plays whom, when, where, how to get there or watch, what the
result was, who goes on, and what it means for my team. Every rule of §15.8, §22.5 and §24.5 stands: no
"eliminat…", no seed word on an EAL, San Diego or Sunset surface (SEED_CLAIM; "seeding meeting" and bare numerals
pass), no CCS word outside the CCS surfaces, "EAL teams", whole sentences as single text nodes, every league fact
in `lib/league-config/`, today from `getToday()`, `prefetch={false}` and `sx-action` on standalone links, server
components only.

### 31.1 "This week in the postseason", on `/playoffs` and the home page

One strip per region: on `/playoffs` `#this-week-norcal` after the CCS intro and `#this-week-socal` first in
`#socal`; on the home page `#this-week` and `#this-week-socal` above the latest results, each in a
`data-scope="none"` wrapper inside its region's `data-region-scope`, so a league switch never hides it
(`components/home/HomeThisWeek.tsx`). Kicker "This week in the postseason", meta the window's dates.

- **Window and rows** (`components/playoffs/this-week.ts buildThisWeek`, pure): from two days before today to
  seven after. A game row is any game with a postseason tag other than `other` and a registry side in the
  region; a final prints its score sentence with no time, an unplayed game `<time or "Time TBA"> · <away>
  <at|vs> <home>`. An event row comes from config when no game stands for it yet: NorCal's pairing MaxPreps does
  not list (the BVAL play-in, 11 AM), the EAL's listed day (`site`, with the stream times from `streams`), the
  CCS seeding meeting (1:00 PM PT) and a league tournament's round still ahead with no game; SoCal's seeding
  meeting (no time: 10 AM is in no config field) and every row of the San Diego `rounds` calendar. An event gives
  way to a game of its league on its day. Rows sort by day, then time (TBA last), then contest id, under one
  `h3` per day ("Today · Thu Oct 29", "Tomorrow · Fri Oct 30", "Sat Oct 31").
- **Labels** (an `sx-badge` after the row's one `sx-action` link): `CCS quarterfinal` (by date window),
  `SCVAL crossover · #1 v #1`, `SCVAL play-in for the 7th CCS berth`, `BVAL play-in for the 4th CCS berth`,
  `MCAL final`, `EAL Super Regional semifinal` (the round from the row's location), else the game's chip
  (`Tournament of Champions`, `San Diego Section playoffs`). `#1 v #1` is a seat, not a seed claim.
- **Caps**: 12 rows a region on `/playoffs`, 8 on the home page (`HOME_THIS_WEEK_CAP`); past the cap the oldest
  results go first, and a last row `+N more on the schedule` links `/schedule`. An empty window renders nothing
  (§8: no empty strip). Both pages build their inputs in one place, `components/playoffs/this-week-inputs.ts`,
  so the two strips cannot disagree; each page chooses only the cap. `/playoffs`'s sitemap date is the
  snapshot's `fetchedAt`, so the strip changes no content date.

### 31.2 The CCS ladder leagues: the crossover window, the play-ins and the dated card

- **The SCVAL crossover reads a two-day window** (`PairingConfig.window`, Oct 29–30): the schools moved #1 and #3
  to Thu Oct 29, so a De Anza–El Camino game dated inside the window is the crossover (`src/domain/games/classify.ts` rule 1),
  the pairing card prints the game's own date, and a seat two level teams spanned narrows to the team the league
  paired. The pairing purpose is `crossover (for CCS seeding, not qualification)` (historical: until 2026-10-29 "helps CCS ordering"):
  the card reads "For CCS seeding, not qualification." and the key-dates detail "Crossover (for CCS seeding, not
  qualification). Play-in for the SCVAL 7th automatic qualifier." CCS surfaces are outside SEED_CLAIM.
- **Who gets the crossover sentence.** Only a team whose ladder status is an automatic berth, the play-in or
  at-large consideration; SCVAL 6th and lower ('out') read "No automatic berth; at-large berths are the CCS
  committee’s call." (§32.4) (Cupertino, 7th, no longer reads that it plays a crossover).
- **Play-in and crossover results** (`src/domain/postseason/play-in-outcomes.ts ccsOutcomeFor`, from the pairing's matched,
  final game): the winner's label "Won the play-in" with "Won the 4th-place play-in: an automatic CCS qualifier."
  (SCVAL) or "Won the play-in: BVAL’s fourth automatic CCS berth."; the loser's "Lost the play-in" with "Lost the
  play-in; SCVAL submits the loser for at-large consideration." (Article VII §2) or "Lost the play-in; no
  automatic berth remains, and at-large berths are the CCS committee’s call." (BVAL; §32.4). A final crossover
  keeps the ladder label and appends "Archbishop Mitty beat St. Ignatius 2–0 in the #1 v #1 crossover on Thu Oct
  29; CCS uses it when it seeds." The pinned card shows the play-in label alone (no "Final place:" lead); the
  play-in card adds "Winner: <team> — <purpose>" under a final play-in for an automatic berth; the team line's
  caveat becomes "From the results as posted; CCS’s bracket is the official record." The wording is chosen from
  config (same-place seats, `autoBerths`, an `at-large` rung), never from a league id. The CCS rounds' own
  outcomes ("won a quarterfinal") are not built.
- **Hosting words.** `CCS.highSeedHostsThrough: 'quarterfinals'` (the 2026 CCS calendar: quarterfinals "at Home
  Sites", semifinals "at Neutral Sites", finals "at Neutral Site"); each round's detail quotes the calendar
  ("At the higher seed’s field (CCS calendar: “at Home Sites”)."), and `confirmKeyDates` checks the calendar's
  site words every run. No sentence promises a bracket "that evening": the games appear "after the next
  update" (§5.6 of DATA-SOURCES has the cadence). "— not yet posted" follows the official-bracket link only while
  the MaxPreps page says so.
- **Dated words.** The home CCS card's footer is "Berths are assigned by the CCS committee. Nothing here is
  official until the seeding meeting." through Mon Nov 2 and "Berths were assigned by the CCS committee on Mon
  Nov 2; results update twice a day." from the day after (`ccsOfficialSentence`: the Nov 2 runs start before the
  1 PM meeting, so "were assigned" would be false that day). The `/playoffs` league intros read "Ordered by
  league points; nothing here is official until Mon Nov 2." before the meeting and "Ordered by league points. CCS
  seeded the field on Mon Nov 2; results update twice a day." from it ("every status below is a written word" is
  dropped). The CCS phase lead links "Who is in" (`/playoffs#<league>`) before the quarterfinals and "Bracket"
  from them.

### 31.3 The CCS bracket: data path and bracket-model v2

- **Data.** A MaxPreps row whose `contest.tournamentId` is a real GUID gets `Game.bracket` (division name,
  published flag, tournament, matchup, canonical URL); rule 1c tags a game in the CCS championship `ccs` via
  `maxpreps-bracket`; MaxPreps' playoff flag makes a CCS game only from Nov 7; `playoffs.games` is derived
  (`src/store/postseason/ccs-bracket.ts`): tagged `ccs` and dated from the quarterfinals, or marked published. The MaxPreps
  tournament page is read per division and positively (`playoffs.divisionsPublished`); a page it does not
  recognise carries the previous state. DATA-SOURCES §1.4 has the fields, the 2025 evidence and the rules.
- **The seed file.** `data/field-hockey/ccs-bracket-2026.json` holds the sixteen seeds the owner copies from the published
  MaxPreps page after the Mon Nov 2 meeting: `{ "season", "retrievedOn", "source": { "label", "url" },
  "divisions": [ { "name": "Division 1", "seeds": [ { "seed": 1, "slug": "…" }, … 8 ] }, { "name": "Division 2", … } ]
  }`, each division numbered 1-8 as MaxPreps and CCS print them (the committee's 9-16 is Division 2's grouping,
  never a printed number). `src/domain/postseason/ccs-bracket-schema.ts` refuses anything else (eight seeds a division, 1..8 once
  each, CCS-league registry slugs, none twice, `retrievedOn` and `source` once filled). Until it is filled
  `getCcsSeeds()` is null and the bracket prints no seed. **Run `pnpm test` before committing a bracket file.**
- **The model** (`src/site/shared/brackets/bracket-model.ts buildBrackets(playoffs, seeds)`, rewritten 2026-10-30 and
  held to the 2025 championship rebuilt on 2026's dates, `tests/fixtures/ccs/bracket-2025.ts`):
  - a game's division is proven, never guessed: the feed's `bracket.name`, else the seed file holding a side, else
    the connected component it shares with a proven game; paths are one per proven division, `CCS Division 1` and
    `CCS Division 2` under their own `h3`; unproven games draw as before (`Bracket 1` / `Bracket 2`, or one `CCS
    bracket`), and two proven divisions in one component (feeds that disagree) draw one unproven path;
  - rounds are windows on the key dates (before Nov 7 'other', named by date; [QF, SF) quarterfinals; [SF, F)
    semifinals; from the final's date the final), so a quarterfinal moved to Mon Nov 9 stays a quarterfinal and its
    card prints "Mon Nov 9 · 4:00 PM PT";
  - with seeds the quarterfinals stand in the slot order 1v8, 4v5, 3v6, 2v7 (the pairing set the 2025 CCS and San
    Diego brackets confirm; the order is this model's, so the connectors are true) and the semifinal holding the
    lowest of 1, 8, 4, 5 comes first;
  - a slot with no game is a **pairing card**, never a blank box: both seeds and names for a quarterfinal from the
    seed file, "Winner of 1 v 8" for a later side until its feeder is final (then the winner), "TBD" when the
    feeder is itself undecided; the higher seed is the bottom line, as GameRow draws away over home. A pairing
    card links nothing; its screen-reader sentence is "Quarterfinal: 8 Palo Alto v 1 St. Ignatius. Not listed on
    MaxPreps yet."
  - an unplayed game card prints its date and time ("Sat Nov 7 · time TBA"), the location without its leading
    "@ ", and Tickets / NFHS stream pills from the row, outside the game link; a final keeps its status line, and
    the winner's line is 600 weight with the inset 2px `--sx-text` rule (§7.11).
- **The page.** `seeded = paths.length > 0` (a path to draw, not `bracketPublished`). The footnote with two proven
  divisions: "CCS numbers each division’s eight teams 1-8; CCS Division 2 holds the committee’s overall seeds
  9-16."; a division the page shows as posted with nothing to draw yet: "CCS has posted CCS Division 1; its games
  appear here after the next update."
- **Budget.** The postseason's game rows took `/playoffs` to 54,338 B gzip on 2026-10-30, over the 2.3 × line
  (43,224); by §24.6's rule the line moved to 3.3 × (62,017 B, 88%). Measured on the rendered page body (no
  layout), the full 2025-shaped bracket adds about 3.8 KB gzip and the San Diego bracket (§31.5) about 4.2 KB, so
  with both files filled `/playoffs` lands near the new line: the PR that fills a file re-measures
  (`scripts/checks/assert-budgets.ts`). On 2026-11-03 the line moved to 4.0 × (75,172 B), §24.6. Later that day, with the
  CCS seeds and the San Diego brackets filled and the MCAL tournament drawn in its `#mcal` section, the page measured
  83,957 B (111.7 %), so 5.1 × (95,844 B, 88%).

### 31.4 MCAL: the shootout, the venue and the results

- **Shootout and overtime.** A one-goal tournament result MaxPreps does not mark as overtime carries the shootout
  caveat (`mayHideShootout`), an overtime goal none, and a result the config sources in `resultNotes` prints that
  sentence instead (the Oct 28 Tamalpais 3–1 Marin Catholic semifinal: 0–0 after two overtimes, a 3–1 shootout,
  Marin IJ; and the Oct 30 final, Redwood 2–1, decided in regulation, Redwood Bark). The overtime citation is the Handbook §9; the title rule's is the General Rules, Pennants 1–3.
- **The final's venue.** `finalSite` holds Redwood High School, 395 Doherty Dr, Larkspur, CA 94939 (the final was
  moved there from Tamalpais, per the MCAL's playoffs page; the fixture ledger’s host (src/domain/corrections/) makes the game itself
  Tamalpais at Redwood, since MaxPreps still lists Tamalpais as host), and the
  admission line (adults $10; students, children and seniors $5; pre-sale on GoFan; no booster passes or student
  body cards; lifetime MCAL, NCS and CIF passes honored); the bracket prints the venue sentence, a Directions link
  (`mapsSearchHref`) and the admission under the Final, and a finalist's Next card gets the Directions pill.
- **Results-aware copy** (§24.13's paragraph has the engine): `/playoffs/mcal` gains a `#headline` block above the
  seeds, "Next" with the next round ("Final Fri Oct 30, 4 PM PT at Redwood: 1 Tamalpais at 3 Redwood") or
  "Champion" with the champion's sentence and the pennant sentence; the header meta, `generateMetadata` and the
  OG card follow it; the seeds table's Status column reads the outcome ("In the MCAL tournament final", "Lost in
  the semifinal") instead of the ladder label. The NCS note ("Not a section playoff", whose "North Coast
  Section" the copy gate requires) stays above the bracket.
  The connector is "at" when a slot's settled team is the final's site team (the game page's words), "vs" only at
  a fixed site neither finalist hosts. A decided game's winner gets the 600-weight line with the inset rule, and its
  screen-reader sentence adds "Redwood won and advances to the final." / "Tamalpais wins the MCAL tournament."
  The team page's Next card says "The MCAL league season ended Thu Oct 22 and the MCAL tournament started Mon Oct
  26." in the right tense for the day (the optional play-in is never the start) and, once the tournament is
  seeded, "The bracket and results are on the MCAL tournament page."

### 31.5 San Diego: round dates, "Placed by the Section" and the published bracket

- **Round dates and links** (config `rounds`, the San Diego Field Hockey Officials Association's calendar;
  since 2026-11-03 the Section's own bracket sheet, which swaps Divisions I and II before the finals and is
  linked as `bracketSheetUrl`, `docs/LEAGUE-RULES.md`):
  `#sds-round-dates` lists the eleven rows (play-ins Mon Nov 2 to the finals Sat Nov 14 at La Jolla HS) with
  links to that calendar, to the Section's field hockey page (`bracketsPageUrl`, where the brackets are posted)
  and, once the owner pastes it, to the Section's sheet (`bracketSheetUrl`). The block's sentence is dated: before
  the Sat Oct 31 meeting "The Section places teams at its Sat Oct 31 seeding meeting and posts its brackets on its
  field hockey page afterwards; …", after it "The Section posts its brackets on its field hockey page after its Sat
  Oct 31 seeding meeting; …", with the sheet linked "The Section has published its brackets; …", and with a
  drawn bracket "The Section has published its brackets; the brackets below are the Section’s, with results as
  MaxPreps posts them." (`sectionBracketSentence(ps, seedingDate, today, drawn)`; never the word "seeds").
- **The ladder's second rung is "Placed by the Section"** (badge "By selection", phrase "placed by the Section from
  its power rankings"), in place of the historical "No league route" / "Selection only" (until 2026-10-29; §24.1, §24.4). The 60-word footnote
  prints once under the three conference cards, not in each.
- **The bracket file** `data/field-hockey/sds-brackets-2026.json` (placeholder `{ "season": "2026-27", "retrievedOn": null,
  "source": null, "divisions": [] }`) is what the owner fills after the meeting from the Section's sheet (about 20
  minutes): per division `{ "id": "open" | "division-1" | "division-2", "label", "size": 8 | 12, "rounds": [ {
  "name", "date", "time"?, "site"? } ], "seeds": [ { "seed": n, "slug" } ], "playIn"?: { "date", "forSeed": 11 |
  12, "home", "away" } }` plus `retrievedOn` and `source { label, url }`. The round dates live in the file (they
  default to the officials' calendar; in 2025 the Division II play-in was Mon Nov 3 and its first round Thu Nov 5).
  `src/domain/postseason/sds-brackets-schema.ts` refuses a field size the config does not give, a place out of order, a school
  outside the San Diego registry or in two places, a play-in on an 8-team field, rounds out of order or outside
  Nov 2–14, and an Open Division school that the Divisions sheet does not put in Division I. **Run `pnpm test`
  before committing a bracket file.** The "seed" in the file's keys is never printed.
- **The builder** (`src/store/season/sds-brackets.ts buildSdsBrackets`, `getSdsBrackets()` null on the placeholder): the
  Section's fixed template (12 teams: 8v9, 5v12, 6v11, 7v10, then 1, 4, 3 and 2 against those winners; 8 teams:
  1v8, 4v5, 3v6, 2v7), each card joined to the `section-playoffs` game between the teams that can stand in its two
  places, dated from the day before its round to the day before the next (the Section moves single games by a
  day), winners flowing on; a later round's game proves who came through an unposted earlier card. Not-yet-known
  places read "Winner of 8 v 9", "Winner of the play-in".
- **The drawing** (`#sds-bracket`, between the round dates and the cards, outside every conference card): one
  sentence, "The Section’s published brackets, from its 2026 Championship Brackets sheet (retrieved <date>);
  results as MaxPreps posts them.", and the sheet link; then Open Division, Division I and Division II under `h3`s
  ("8 teams", "12 teams"). Cards print bare numerals ("Bishop’s (2) beat Mission Bay (7) 4–1.", "Torrey Pines (1)
  plays Canyon Crest Academy (8), Thu Nov 5."), "no score was posted" for an inferred winner, never "seed", never
  "eliminat…", never a champion's name. A joined card is one link to its game page.
- **One drawer for both brackets.** `src/site/features/history/HistoryBracket.tsx` now exports `BracketView` over a
  shared `BracketDivisionView` (`src/site/features/history/bracket-view.ts`: TBD sides, winner or none, score or none,
  status, time, site, href); `/history/2025-26` maps its archive into it and renders byte-identically, and the
  live San Diego bracket maps `LiveBracketDivision` into it (`src/site/shared/brackets/sds-bracket-view.ts`).
- **The projection caveat** prints only where something is projected (`TeamPostseasonLine.caveat`): a CCS ladder,
  an MCAL picture still read from the table; none for the EAL, a San Diego league or the Sunset.

### 31.6 EAL: the listed site, the streams and the results

The Super Regional card and lines name the NFHS Network's listing (Pleasant Valley High School, Chico, Sat Oct
31; streams 8:30 AM and 1:30 PM PT; config `site`, `streams`), with the Guidelines' free admission, and the card
has a "How to watch" row. Under it, the results list (`src/site/features/playoffs/UnbracketedResults.tsx` over
`buildUnbracketedResults`): the league's `league-postseason` games by day (`#eal-results-<date>`), each day
headed by the rounds its rows' locations name ("Semifinals and final", since 2025's were on one day;
`src/domain/postseason/round-from-venue.ts roundFromLocation`), each game a `GameList` row with its chips, directions, stream and
tickets. With no game yet, from the first tournament day: "No Super Regional game is on MaxPreps yet; in 2025 the
results were entered the day after." A game page's kicker reads "EAL Super Regional semifinal" when the row's
location names the round. No pairing, bracket or seed is drawn (§22.4, §22.8).

### 31.7 `/scores/<date>`: a postseason game is never a league game

A league's group counts its two kinds apart: "MCAL · 1 postseason game", "SCVAL · 2 league games · 1 postseason
game", the league clause dropped at zero. A postseason game no league owns (a San Diego playoff game across
conferences, a CCS game across leagues, a Tournament of Champions game) is filed in an event group named by its
chip, after the league groups and before Non-league, in the order CCS, San Diego Section playoffs, Tournament of
Champions (`src/site/features/schedule/day-summary.ts`; ids `postseason-<slug>`, `-socal` in the SoCal block).

### 31.8 Not built

- No projected San Diego places and no power-ranking replication: the San Diego bracket is drawn only from the
  Section's published sheet, transcribed into the file (§24.8's reversal covers that case alone).
- No merged CCS 1-16 order, no skeleton bracket, no percentages, no new `/playoffs/<x>` route.
- No parser for the published MaxPreps page or the Section's sheet; the two owner files are the switches.
- No "GoFan only" ticket sentence for the CCS (unverified, DATA-SOURCES §1.4 [L]); no extra cron runs.
- From the plan, not built in this round: the San Diego team line's own division's round dates and a link to the
  sheet; the EAL team line's result sentence; muting past rows in the date lists; the CCS rounds' outcome labels
  ("Won a quarterfinal", "In the CCS field").

## 32. One shape for every league's postseason (2026-10-31)

A review of every postseason surface (three passes: the page's architecture, the components and words, and a
parent's tasks on a 390px phone) found the same facts in up to five places on `/playoffs`, the CCS bracket at the
very bottom whatever the phase, MCAL and the EAL as grey boxes under "This week" while their chips promised
sections, two words for one status ("No automatic path" in SCVAL, "No automatic-berth route" in BVAL and PCAL),
the SCVAL play-in called a "crossover" on its game page and chips, and a team page telling Willow Glen "No more
games… we will list a playoff game as soon as CCS publishes the bracket" the day before its play-in. This section
records the fix. Every rule of §15.8 (as amended below), §22.5, §24.5 and §31 stands.

### 32.1 The principle

Every league's postseason is told the same way, in the same order, in the same words: what the postseason is, where
the league stands, what is next, then the detail. The phase decides what leads: before a bracket exists the deciding
games and the tables; once it exists the bracket.

### 32.2 `/playoffs`: the board and one section per league

- **"Where every league stands"** (`#board-norcal`, `#board-socal`; `components/playoffs/board-view.ts`,
  `PostseasonBoard.tsx`) is each region's first block: one row per league, in the order its sections follow. A row
  is the league's name (a link to its section), its postseason in a phrase from config (`CCS championship · 7 of 16
  berths`, `MCAL tournament · 6 teams`, `Super Regional, Oct 30–31 · the top six qualify`, `San Diego Section
  playoffs, Nov 2–14 · placed by the Section`, `Tournament of Champions, Oct 22–29 · eight teams`, one row for the
  Sunset and the LA independents, linking `#toc`) and its next dated item, or the
  tournament's champion once it is decided (§32.3). Next is read from the same rows as "This week" (each row now carries its
  `leagueIds`; the CCS seeding meeting is scoped to the CCS leagues, the San Diego calendar to the three San Diego
  leagues), so the board never names a game or date the strip does not. No phrase carries a CCS word outside the CCS
  rows or a seed word anywhere.
- **Every league has a section headed `<SHORT> — <name>`**, MCAL's (`#mcal`: the tournament's champion or next
  round, that the North Coast Section holds no championship, and `MCAL tournament: bracket and seeds →`) and the
  EAL's (`#eal`, a `<section>` now, its rule, streams, results and Guidelines unchanged) included. Every league chip
  and jump link lands on its section (`#mcal` too, with a down arrow). `scripts/checks/assert-copy.ts` holds `#mcal` to the
  non-CCS bans.

### 32.3 Order, and what was cut

NorCal: board → This week → CCS playoffs (intro) → Bracket → SCVAL, BVAL, PCAL → At-large berths → Key dates → MCAL
→ EAL. SoCal: board → This week → San Diego Section playoffs → Sunset → LA independents.

- **The board is a status list, not a second "This week"**: each row is one line on a desktop and two or three on a
  phone (about 450px for NorCal's five at 390px): the names, the path and one dated Next, never "Today" (the page is
  a snapshot read on later days): `Sat Oct 31 · 11 AM PT · BVAL play-in`, or `Fri Oct 30 · 2 games` linking the
  league's section when the day holds several rows; a decided tournament reads `Result:` and its champion. The San
  Diego Section's three leagues share one row (`City · North · Metro`, linking `#sds-playoffs`). Results stay in the
  strip under it.
- **The bracket sits under the CCS intro in every phase**: before seeding it is the one "Not seeded yet:" sentence
  (moved there from the intro, so it is said once), after seeding the drawn bracket.
- **Inside a CCS league the deciding games come first** (`#<league>-pairings`: the crossover and play-in cards), then
  the division tables, then "How to read the projection". The pairings' meta gives their full span (`Thu Oct 29 –
  Fri Oct 30`). "Pairings follow the current league tables, so they move with every result" prints only while the
  league is in its regular phase.
- **"The field" and its three berth meters are gone**: the CCS header's meta (`SCVAL 7, BVAL 4, PCAL 2, 3
  at-large`) and each league's intro (`SCVAL holds 7 of the 16 CCS berths`) already said it.
- **At-large berths** sits under the tables whose "At-large consideration" it explains; Key dates, the full
  calendar, follows (this week's dates are in the board and the strip).
- **The two region blocks are labelled regions** ("Northern California", "Southern California"), so a screen reader
  tells the two "Where every league stands" apart when both render (no JavaScript).
- **Every link to a pairing lands on its cards**: the BVAL play-in's row in "This week" and on the board goes to
  `#bval-pairings`, as the team pages' postseason link does.
- **`/playoffs/mcal`**: the header's description no longer repeats the live line (the metadata description keeps
  it); "Not a section playoff" moves under the bracket; once the tournament is seeded or under way the play-in and
  bracket come before the seeds (`LeagueTournament`: seeds first only while `status === 'projected'`); the
  data-health note stays first either way.

### 32.4 One vocabulary, one matchup order

- **Statuses** (amends §15.8): a place off the ladder reads **"No automatic berth"** in all three CCS leagues (the
  badge `No AQ`); the divider after the automatic places reads **"Automatic-berth line"**. Kept: "Automatic
  qualifier", "At-large consideration", "Play-in game Oct 30", "Hosts the play-in Oct 31", "Play-in host",
  "Tournament line". Never "eliminat…".
- **A crossover-day game is named by its pairing** (`src/store/season/postseason-round-label.ts pairingRoundOf`): the SCVAL #4 v
  #4 game is "SCVAL play-in" on its game page, its chip, `/scores` and the home card; the others "SCVAL crossover".
- **A matchup card reads as its game** once MaxPreps lists it: visitor first, then `at` the home side (`vs` at a
  neutral site), so the card, its screen-reader sentence and its own link agree ("Santa Clara at Los Altos"); "(host)"
  stays only on a config host seat the game also has at home (`LeaguePairings.tsx asListed`). Before that, a host
  seat is read "visitor at host" and a pairing with no host keeps the config's seat order and `vs`.
- **"Pairings follow the current league tables"** prints only while a league game of the league is still to play
  (read from the games, not the phase window, which a late non-league game stretches).
- **The /standings legend** reads `the heavier line under 3rd marks the automatic-berth line` (the full table draws
  the line as a border with no label).

### 32.5 A team's Next, and the links in

- **An unlisted pairing is a team's Next** (`team-schedule.ts pendingPairingFor`): a team holding a crossover or play-in
  seat alone, with no league game left, sees it on its page's Next card (date, time, purpose, opponent or seat words,
  host, and that the pairing follows today's tables while it can still change) and on the pinned home card
  (`pairingNext`, composed on the server so the client card only prints strings), each linking
  `/playoffs#<league>-pairings`.
- **The empty state's heading is one sentence on both surfaces**: "No more games on <name>’s published schedule.";
  the team page follows it with the seeding meeting's day ("CCS seeds the field on Mon Nov 2; we list each CCS game
  as MaxPreps posts it.", "seeded" from that day), which the pinned card has no room for. The crossover window is
  told as "is" before its first day, "runs" while it is under way and "was" after; a team's own played crossover or
  play-in in the past tense.
- **A pairing comes before a later game**: when the team also has a game or fixture listed after its unlisted
  play-in, both surfaces show the play-in.
- **The team page's postseason link** goes to `#<league>-pairings` while the team's pairing is still to play, else
  `#<league>`.

### 32.6 Not built

- No per-team "your postseason" strip on `/playoffs` (the pinned home card and the team page carry it); no sticky
  in-page nav; no folding of the CCS tables into `<details>` after seeding (the content would still weigh the same).
- The SoCal chips' order (Sunset, LA, then the San Diego leagues) still differs from the sections' (San Diego, then
  Sunset and LA); one play-in purpose phrasing ("for SCVAL's 7th automatic CCS berth") across the strip, the card and
  the team page.
- One time format site-wide ("11 AM PT" from `leagueClockPT` beside "4:00 PM PT" from `timeOfDayPT`) and one
  matchup component for the MCAL, CCS and San Diego brackets are left for a later pass.

## 34. Club calendar amendment (2026-11)

The high school season ends in November; the club season runs from December to July. The site
gained one page for it: `/club-calendar`, the tournaments, league days and national events Northern
California club teams play in, from the build's `data/<sport>/club-events.json`: field hockey's (research by hand
on 2026-11-13, read from the organizers' own pages; `docs/DATA-SOURCES.md` §1.9) and, since 2026-12-06,
volleyball's (the NCVA's girls' events, read from ncva.com and TM2Sign's public events list; §1.18; README "Club
calendar"). Nothing refreshes either. Everything in §1-§32 still stands.

### 34.1 Where it fits, and why

- **Under Clubs, not a new family.** The page answers "when and where do the clubs play?", the
  question after /clubs' "which clubs?". It takes the recruiting family's tab row with Clubs lit as a
  club page lights it (`exact={false}`): a fourth tab would crowd the row at 320 px for a page about
  clubs, not recruiting.
- **A top-level route.** `/club-calendar`, not `/clubs/calendar`: `/clubs/<slug>` is the club pages'
  family, whose prerendered files are checked against the club slugs exactly
  (`scripts/checks/lib/prerender-expectations.ts`), and a static sibling of `[slug]` would also take a name a
  future club could need. The More tab is lit on it, as on /clubs (`MORE_ROUTES`).
- **Links in, not nav** (§17.6 holds): `/clubs` links it under its tabs; every club page with an event
  has a "Tournaments and leagues" section (the events it hosts or its own pages list: those coming up
  in calendar order, then those with no dates posted, then those already over, latest first; each
  "Hosts", "On its schedule", "Hosted" or "Played", linking `/club-calendar#<event id>`), with a "Club
  calendar" header action.
- **Field hockey's and volleyball's** (`HAS_CLUB_CALENDAR`; volleyball's since 2026-12-06): every other build
  renders it as a 404, though the club pages are every high school build's (`HAS_RECRUITING`, since 2026-11-21), and the sitemap lists it only where
  both are set.

### 34.2 The page

Header: "Club calendar", with "Northern California" and "As listed <day>" on its one meta line. A
lede says what is listed and that fixtures are posted by each event, usually in the week before it,
so the event's own links are the way to its schedule. Then, in order:

1. **One section per month** with an event coming up on the day the list was read
   (`#month-2026-12`), after an "Under way" section (`#under-way`) for a league part-way through its season, each event an h3 entry with its anchor id: kind and dates (a `<time>`), a
   "Dates tentative" note where the organizer says so, the league days, where, who plays and who
   runs it, the host club and "On the schedules of" the clubs whose own pages list it (internal links), one sentence,
   then the links out: "Event page", "Fixtures and results", "Register" (each only when it is its own
   page), and "Also read from" the other pages the entry rests on.
2. **Dates not announced yet** (`#not-announced`): events that recur whose next dates were not
   posted, each "Usually <when> · last held <span>". An event with no posted date is never given one.
3. **Where club fixtures are posted** (`#where-posted`): the standing pages (association calendars,
   tournament sites, the national events calendar), each with a sentence and, where offered, its
   calendar feed.
4. **Earlier in 2026** (`#earlier`): events over by the day the list was read, latest first, for
   their results pages.
5. **How this list is made** (`#how-made`): organizers' pages only, never social media; a club is
   named on an event only when its own page lists it; incomplete and not updated with each change; a link to
   report a missing event.

**The split is the day the list was read, not the build's clock.** Field hockey builds run with the
high school data refresh (August to December), so a split on the build instant would leave a
January event "coming up" until August. The page prints the day instead, and every row carries its
own dates. That matters more in the volleyball build, which keeps deploying through the club season: an event stays
"coming up" until a person re-reads the file and moves its `capturedAt`. The page's three sport-specific phrases
(the sport's name, "fields" or "sites", and where the list was read from) come from
`src/site/features/club-calendar/calendar-words.ts` (2026-12-06), so volleyball's page names no other sport. Volleyball's
club season hub (`/club-season`, §40) prints the same list of coming events.

### 34.3 Layout and accessibility

Lists, not tables (§10.8), one column (an entry is too long for `sx-auto` columns); nothing long is
`nowrap`. Each section is a `<section aria-labelledby>` with a `SectionHeader`; month headings are h2,
event names h3, no level skipped. Every external link's accessible name leads with the event or
resource ("Cal Cup: Fixtures and results"), so a link list never holds a column of bare "Event page"
links. Per-row internal links carry `prefetch={false}`. Nothing on the page is a client component.
`scripts/checks/a11y-axe.mjs` checks it in both themes at both widths. It takes the root OG card.

### 34.4 Not built

- No per-event pages, no `.ics` of our own (the organizers' feeds are linked), no Southern California
  list yet (the region toggle does not scope the page: it says "Northern California" in its header).
- No automatic refresh: club events are posted on many small sites in many shapes, and a wrong date
  costs a family a drive. The file is re-read by hand.

## 35. National Hockey Festival amendment (2026-11-26)

*Since §57 (2026-12-20) these pages are at `/tournaments/festival/2026`; `/festival` and its old addresses redirect there.*

USA Field Hockey's 2026 National Hockey Festival is played Nov 26–28 at the Paradise Coast Sports Complex in
Naples, Fla.: 118 teams in eight divisions, 295 games on 12 fields, results posted on TourneyMachine. Families of
the site's Northern California players travel to it, and the event was live on the day this was built. The site
gained one family of pages for it, `/festival`, field hockey's build alone. Everything in §1-§34 still stands
except where this section says otherwise (§35.4 times, §35.7 the freshness poll).

### 35.1 Data

- **One committed file, refreshed by a job.** `data/field-hockey/festival.json` is TourneyMachine's public results
  feed trimmed and normalized by `src/ingest/sources/tourneymachine/feed-event.ts` (`normalizeFestival`, a pure function over the
  raw JSON) and written by `scripts/refresh/fetch-festival.ts` (`pnpm fetch-festival`); its schema and joins are
  `src/domain/tournaments/event-file-schema.ts`, its loader `src/store/tournaments/live-event-files.ts` (docs/DATA-SOURCES.md). Pages read only
  the committed file: the browser never calls TourneyMachine, and `lib/sources` stays out of app/ and components/.
- **What is kept.** The tournament (name, dates, venue, the venue's time zone and UTC offset, links to
  TourneyMachine's results and USA Field Hockey's event page), the fields, each division (key, slug, the feed's
  name, a short label, format, pools with their teams in TourneyMachine's order, §35.5), each team (its pool record
  as TourneyMachine computes it: W, L, T, points, GF, GA, GD) and each game (number, division, pool or placement,
  start in venue time and UTC, field, two sides, score, status, exhibition flag, and a placement game's place in
  its bracket). **Dropped on purpose:** the team colours (random on every request: every run would commit), the
  video fields and the blank city/state fields.
- **Team names as printed.** A team's name and a resolved bracket side are the feed's own words with two changes
  (`displayTeamName` in src/domain/tournaments/event-names.ts; owner decisions, 2026-11-26): every age token's `u` is
  capitalised ("Atlanta FHC u10" → "Atlanta FHC U10"), so a division's teams read alike; and a short list of words
  is written as the site writes them: capitals that are not acronyms ("ROB SHORT ACADEMY U19" → "Rob Short Academy
  U19", "IFHCK ICE" → "IFHCK Ice", "IFHCK SPIRIT" → "IFHCK Spirit") and "Norcal" → "NorCal" ("NorCal Wolves U16").
  It is a list, not a rule, because a capitalised word is usually an acronym (AGH, HTC, IFHCK). Nothing else is
  restyled, and slugs and club matching are case-blind, so no URL moves.
- **Finals, not a bracket** (owner decision, 2026-11-26). There is no knockout bracket: every Saturday game is a
  one-off final between pool places the feed names, and the pages say so. A game between the same place of two
  pools is the "1st-place final", "2nd-place final" and so on; one between places of a single pool is "Final: 1st v
  2nd", then "3rd v 4th" (`finalLabel`). The division page calls the section "Finals", heads each column with its
  pools ("Pool R v Pool S", "Pool A"), and opens with a line built from the pairings ("No knockout bracket: on
  Saturday each team plays the team that finished in the same place in the paired pool … Pools P and Q have no
  finals."). Each side still reads as the feed's slot ("Pool R 1st") over the team that fills it. No word of the
  "eliminat-" family is used anywhere (the copy gate).
- **Checked against USA Field Hockey, not only TourneyMachine** (owner ask, 2026-11-26). The festival is a
  "showcase event" in USA Field Hockey's regulations (November 1, 2026, roster rule ii), not a championship; they
  call the Saturday games "crossover competition" and send a tied one straight to a shoot-out (D.4); "USA Field Hockey
  will approve any and all formats of competition" (E.1). The event page's format is "All teams are guaranteed five
  games", which is why six-team pools (U16, U14 Co-Ed) play pool games only. There is no division champion: the
  festival awards Pool Champion medals (its 2024 recap: "teams competed … for the title of Pool Champion … Twenty-four
  teams went home with medals"), one per pool or per pair of crossover pools ("U-19 Girls … Pool A: Texas Pride …
  Pool E/F: TC Shore"). So the pages say a paired pools' 1st-place final decides their champion and an unpaired
  pool's table winner is its own; a single pool's "1st v 2nd" game is not said to decide its champion, because no
  source says so. Sources: usafieldhockey.com/events/2026/november/26/festival (its regulations PDF), the 2026
  preview, and usafieldhockey.com/news/2024/december/03/2024-national-hockey-festival-concludes.
- **Commit only on a content change.** `festivalContentKey` ignores `fetchedAt` alone, so a run that finds the
  same results writes nothing; the feed's version stamp (`sourceVersion`) is content, so a version bump with new
  results commits. TourneyMachine also moves its version about once an hour with no new result (5:01:59, 6:02:01,
  7:02:03 PM UTC on 2026-11-26); that commits too, by design, so the next checks stop at the 30-byte read instead
  of downloading the whole feed each time. `fetchedAt` therefore moves with the results and with those hourly
  bumps, and the sitemap's `lastModified` for every festival page is that stamp (the club pages the later of it and the curated clubs file's `checkedOn`), never
  `Date.now()`.

### 35.2 Clubs

TourneyMachine has teams, not clubs. `data/field-hockey/festival-clubs.json` (since 2026-12-20 the `festival` event of
`data/field-hockey/national-clubs.json`, §56) is a curated map, checked by hand on
2026-11-26 against USA Field Hockey's participating-clubs page: each club's display name (as that page lists it),
the lower-case name prefixes its teams start with, and, only with a quoted source, its region, whether it is a
California club (Northern or Southern) and its slug in `data/field-hockey/clubs.json`. A team joins the club with
the longest matching prefix (prefixes are unique, so there is no tie); a team no club matches gets an automatic
club from its own name, so a team added mid-event never breaks the refresh. Today every team resolves to a curated
club except the adult teams "Stars" and "Stripes".

- **California teams.** San Francisco Hawks U16 and U19 (`sf-hawks`), Hayward Hawks (U12, `hayward-hawks`) and
  NorCal Wolves U16 (`norcal-impact`, worded as NorCal Impact's Wolves team only with the evidence quote) are
  Northern California; HTC CA U19 (`htc`, San Diego) is Southern California. HTC's U16 team is its East Coast
  team, so HTC is two festival clubs, `htc` and `htc-ca`, both linked to the one site club: only HTC CA U19 is
  listed as a California team.
- **Linked both ways.** A festival club with a site club links `/clubs/<slug>` ("Club page on this site"), and
  that club page links back ("At the National Hockey Festival"; HTC's names both of its festival clubs). Checked
  against all 28 registry clubs; the false friends (New Heights and Pacific Heights, Windy City and D-City, Lonestar
  Orange and OC Field Hockey Club, Mid-Jersey Knights and San Marcos Knights, Red Lions Hockey Club and Lions Hockey
  Club of Fremont) are not linked.
- **Results, not explanations** (owner decision, 2026-11-26). A team card, club page or team page prints no note on
  how a team was matched to its club: the sourcing stays in the clubs' `evidence` (national-clubs.json since §56; docs/DATA-SOURCES.md).
- **Profile on every club and team page** (owner ask, 2026-11-26). A club page and each of its team pages print
  the same hometown (in the header line), one-sentence description (at most 25 words, curated or inherited from the
  site club) and "Club website" link (`clubProfile` in src/site/features/tournaments/event/event-club-view.ts); a test holds every team
  page to its club page. Each field appears only with a quoted source. Still empty on 2026-11-26: Excelsior and
  Weston (no source says which club sends the team; the owner placed both on 2026-11-28: Jamaica and Weston, Fla.), Stars and Stripes (no source says who they are), and the
  descriptions of Beastie (Maryland, from USA Field Hockey's Club Finder) and FireStyx (Fleetwood, Pa.).

### 35.3 Routes

All prerendered from the file (`dynamicParams = false`), all on the root OG card, all in the sitemap, all gated
on `HAS_FESTIVAL` (`SPORT_FEATURES.festival` in src/catalog/sports/current.ts; every other build renders them as 404s,
has no params for them and lists none):

| Route | What |
|---|---|
| `/festival` | The hub: a status line from the data, Your teams, California teams, latest results, up next, divisions, clubs, about these results |
| `/festival/schedule` | Every game by day, then time slot; "Only my teams" |
| `/festival/clubs` | The clubs A–Z, California clubs first (Northern, then Southern California) |
| `/festival/clubs/[club]` | One club: its teams, one merged club schedule, then each team's games, pool table and placement paths |
| `/festival/teams/[team]` | One team: record, games, pool table, placement path, Follow |
| `/festival/[division]` | One division: pools, its bracket, its schedule |

Division slugs are `u10`, `u12`, `u14-coed`, `u14-7v7`, `u14-11v11`, `u16`, `u19` and `adult`; a team's slug is
its division's slug and its name without age tokens (`u16-san-francisco-hawks`). The static `schedule`, `clubs`
and `teams` segments outrank `[division]`, and the schema refuses those three words as division slugs. The
registries hold the family exactly: `scripts/checks/lib/prerender-expectations.ts` lists the three fixed pages and the
three families (the fixed `festival/schedule` and `festival/clubs` pages sit in the division pages' folder and are
not counted as divisions), `scripts/checks/smoke-server.sh` checks the sitemap's counts and the 404s,
`scripts/checks/a11y-axe.mjs` runs the fixed pages, a page of each family and a run with a followed team, and
`scripts/checks/assert-budgets.ts` holds their HTML and first-load JS (§35.8).

**Surfacing** (§17.6's "links in, not nav" holds for the header and the four tabs): a "Festival" row in the phone
bar's More sheet (the More tab is lit on every festival page), a section head on `/` ("National Hockey Festival",
"Naples, Fla. · Nov 26–28", "Results and brackets") while the build instant is between a week before the first day
and three days after the last, and the club-page links of §35.2 (a site club with two festival clubs lists the
California one first). The home head also comes down on the reader's clock: field hockey has no scheduled build
after the festival (its weekly refresh's last run is the festival's last day, and other sports' refreshes do not
rebuild its Worker), so the festival head script (§35.7) stamps `<html data-fest-over>` once `Date.now()` reaches
the window's close (the end of the venue's day three days after the last, embedded at build time), and the global
stylesheet hides `[data-festival-notice]` under it. The home head is a section head, not a strip: a
strip's right end does not wrap, and the meta and the link do not fit a 320 px row together. It is not a filled
banner.

**No site chrome at the bottom on a phone** (owner ask, 2026-11-26). Below 48rem the festival layout hides the
fixed tab bar and the footer, and drops the body and scroll padding that cleared the bar: on a phone their Scores,
Standings, Playoffs and Teams read as the festival's own sections. Both stay in the HTML and come back as soon as
the reader leaves /festival. The header's wordmark leads back to the site, and FestivalChrome's "Scores as of …,
from TourneyMachine" line keeps the source on every page (SPEC §6). From 48rem up the footer shows as everywhere
else.

### 35.4 Times: ET first (a recorded deviation from §10.11)

The feed's times are naive Eastern wall-clock times, and every reader who needs them is at the venue. Festival
pages show venue time labelled ET as the primary time ("8:00 AM ET" in rows), with Pacific time beside it in slot
headings ("Thu Nov 26 · 8:00 AM ET · 5:00 AM PT") and in the freshness stamp ("Scores as of 3:42 PM ET · 12:42 PM
PT"). This is the one place the site labels a time anything but PT. The offset is stored (`utcOffset`, −05:00 for
all three days) and validated: every game's UTC start is its venue start plus five hours. `<time datetime>` carries
the UTC instant.

The site footer (§33) keeps its "All times Pacific." under the festival pages too: it is the root layout's, and it
describes the league pages and the league data's "Updated" stamp beside it. Every time a festival page shows carries
its zone ("ET", "PT"), or sits under a slot or section heading that does, so no festival time is left to
that line. A festival-specific footer was not worth a
second layout for three days.

### 35.5 Results and ties

Points 3/1/0, and the pool order is TourneyMachine's rank (the tiebreak order of the event's regulations, D.2–D.4,
quoted briefly in "About these results"), with one exception: teams level on every figure the feed carries (points,
wins, goal difference, goals for) are listed alphabetically by TourneyMachine until the event staff fill the
placement sides, and the head-to-head result, shoot-out or coin toss that settles them (D.2) is not in the feed. So
such teams share a rank ("=1" in the table, "tied for 1st of 6" in words), and a place among them is never settled
by the table: a placement side it feeds stays "Now: <team>" (provisional) even when the pool is complete, the game
is filed under no team until TourneyMachine names one, and the team's placement path keeps every place of the tie
open ("Tied for 1st now."). A place is settled by the table only when the pool is complete and its team is strictly
apart from both neighbours. Once settled, the game is the team's everywhere (its page, its card, its club's
schedule and team section), with its score and result chip, whether or not TourneyMachine fills the side, and a
team is never shown as its own opponent (in a one-pool division, the slot it holds now prints alone). Placement games tied at full time are decided by a shoot-out and the
feed has no shoot-out field, so such a game shows "Tied — shoot-out" and no winner is picked. Scores follow the
site's score rules (an en dash, never 0, for a missing score). The site is unofficial; the corrections link is the
site's usual thread.

### 35.6 Refresh: six checks an hour per slot hour

A slot is a distinct start time; games last 55 minutes (two 25-minute halves and a 5-minute break, or four
12-minute quarters). The job `.github/workflows/update-data-festival.yml` runs 12, 22, 32, 42, 52 and 62 minutes
after each slot ends (:07, :17, :27, :37, :47 and :57 past the next hour, clear of the :00 rush on GitHub's
scheduler; six an hour since 2026-11-27, up from three), plus one catch-up
per day 2 h 15 min after the day's last slot. The cron lines are derived from the file's slots
(`src/domain/tournaments/event-crons.ts`). tests/operations/workflows.test.ts holds the derivation to the YAML on a frozen copy of the
slots as first published (`tests/fixtures/festival/slots-2026.json`), never on the live file: the whole suite also
gates field hockey's own Saturday refresh and ci, and a slot TourneyMachine moves must not fail any of
them. Drift is reported instead: after its tests, the refresh job compares `pnpm festival-crons` with its own cron
lines and leaves a warning (never a failure) on the run when they differ, the cue to paste the new lines. Each run first reads TourneyMachine's ~30-byte "last updated" stamp
and stops when it equals the committed `sourceVersion`: no install, no download, no commit, no deploy. Only a
changed stamp downloads the ~275 KB feed, runs the festival tests and commits on a content change; Cloudflare
Workers Builds redeploys the push in about 2.5 minutes. So a score entered at the field appears here a few minutes
after the check that finds it; score entry itself lags the games by 10–30 minutes.

### 35.7 Following teams, and the freshness notice

- **Follow, saved in this browser only.** A Follow control on every team (and "Follow all N teams" on a club page)
  stores the team's slug under `scvalfh.festivalTeams` (space-separated, validated against the pattern and the
  build's own team slugs where it is read, at most 40). It is the fifth stored thing (§10.12), field hockey's alone,
  written only by a Follow control. The control follows PinControl's convention (§7.12): it says the state and
  offers the action, is invisible until ready, is at least 44 px tall, and is replaced by one sentence when storage
  is unavailable.
- **Painted before first paint, by CSS.** A tiny head script (in the root layout, after the pinned-team script)
  stamps `<html data-fest-follow="slug slug">`; the festival layout's generated stylesheet reveals each followed
  team's hidden "Your teams" card and marks its name with the accent star (with hidden words, "Following") and a
  bold name. The attributes are `data-fest-*`, never `data-team-slug`, so the site's pinned-team marks never pick
  them up. With no JavaScript the hub explains how following works and shows every other section unchanged.
- **The freshness notice: the one network request.** ncfh.net sends no ETag or Last-Modified (vinext on Cloudflare
  Workers; checked 2026-11-26), so the notice compares content, not headers. Every festival page prints a stamp of
  the results alone (`festivalResultsStamp`: each game's status, score and teams, each pool's order and each team's
  record, hashed) as `data-fest-stamp` on its "Scores as of" line, so the stamp moves with the scores and nothing
  else: not with TourneyMachine's hourly version bumps, which move `fetchedAt` (§35.1), and not with another sport's
  deploy, which changes the bytes and the build id. While a festival tab is visible, a small client component GETs one small festival
  page, `/festival/clubs`, with `cache: 'no-store'` every three minutes (and once when a hidden tab comes back),
  reads its stamp and compares it with its own page's; when they differ it shows "New scores are in. Reload" and
  stops (src/site/features/tournaments/event/freshness-poll.ts). It does not poll at all without a stamp of its own, stops when a
  response carries none (it cannot tell), pauses while the tab is hidden and never runs once every game is final.
  It asks only our own static origin, and it is the only polling on the site (§6.7 otherwise holds: no refetch).

### 35.8 Gates and budgets

- **Prerender.** Both prerender gates expect the three fixed pages and exactly one page per division, club and
  team; another sport's build expects none and skips the six routes (`SKIPPED_ROUTES`).
- **Budgets.** `main` has no baseline for these pages (§17.6), so each is held to a multiple of the `schedule`
  baseline HTML gzip (120,444 B), set by §24.6's rule (measured × 1.12 / baseline, rounded up to one decimal) from
  the larger of two builds: the committed file (24 of 295 games final) and the same file with every game final and
  every placement side named, the event's end state. The first-load JS of all five routes is held to the
  `standings` baseline + 24 KB (their client modules, the follow controls, the filter and the notice, take plain
  props and import no data).

  | Page (HTML gzip) | Today | All final | Limit (multiplier; % used at the larger) |
  |---|---|---|---|
  | `/festival` | 47,812 | 45,868 | 60,222 (0.5 ×; 79%) |
  | `/festival/schedule` | 52,036 | 57,099 | 72,266 (0.6 ×; 79%) |
  | `/festival/clubs` | 27,373 | 27,373 | 36,133 (0.3 ×; 76%) |
  | Largest division (U19) | 34,356 | 35,858 | 48,178 (0.4 ×; 74%) |
  | Largest club (Gateway) | 41,779 | 41,459 | 48,178 (0.4 ×; 87%) |
  | Largest team | 22,136 | 21,854 | 36,133 (0.3 ×; 61%) |

- **Not built.** No per-page OG card, no live scores in the browser, no push notification, no account, no
  calendar export, no pages for another USA Field Hockey event. The pages stay after the event as its record.

## 36. The region switch on every region-scoped page (2026-11-26)

Owner request: a page whose content is split by region shows the NorCal/SoCal switch at its top, as
`/leaders` does. `/commits`, `/clubs`, `/recruiting` and `/about` had none of their own (only the footer
and the More sheet switched them); each now renders a `ScopeBar` with no league row and no stamp under
its header (under the recruiting family's tabs on the first three), the §21.8 and §25.1 placement
again. One tab row a page still holds: the switch is the region control, not a tab row. `/commits`
draws it only when there is a commitment and `/clubs` only when there is a club (nothing to switch
otherwise). A one-region build draws nothing (`SINGLE_REGION`). The footer and the More sheet keep
their text button. This supersedes §33's "the footer and the More sheet carry it" for these four pages;
everything else in §1-§35 still stands.

## 37. Shooting Star Thanksgiving amendment (2026-11-28)

*Since §57 (2026-12-20) these pages are at `/tournaments/shootingstar/2026`; `/shootingstar` and its old addresses redirect there.*

Owner ask, 2026-11-28: "Create a site for the Shooting Star field hockey tournament under ncfh.net/shootingstar. Do
the same things we did for the Festival tournament." Performance Sport Events' Shooting Star Thanksgiving 2026 is
played Nov 27–29 at two sites about 30 minutes apart, Glover Park (Glen Allen, Va.) and River City Sportsplex
(Midlothian, Va.): 296 teams in six divisions, 730 games on 26 fields, results on TourneyMachine. It was on its
second day when this was built. §35 holds for it whole, with one family of pages under `/shootingstar`, except where
this section says otherwise.

### 37.1 One code path, two events

- **The events.** `src/domain/tournaments/live-events.ts` lists each event's facts: URL base, titles, TourneyMachine id, the
  organizer's page and rules document, data file names, refresh workflow and commit prefix, the game length it states
  (55 minutes for both) and its tiebreak (`tiebreak`: USA Field Hockey's, or Shooting Star's club packet), and the feed's quirks
  (`skipDivisions`, `crossoverGames`, `defaultFormat`, `siteNames`). Every loader getter, view builder and page takes
  the event (`festival` by default, so every §35 call is unchanged).
- **The pages.** The six page bodies live in `src/site/features/tournaments/event/pages/` and take the event; `app/festival/**` and
  `app/shootingstar/**` are thin route files around them, and both layouts render
  `src/site/features/tournaments/event/pages/EventLayout.tsx`. A §35 page's markup and copy are unchanged; Shooting Star's differ only
  where its data or its sources do (§37.3).
- **The data.** `data/field-hockey/shootingstar.json` (the same schema, `src/domain/tournaments/event-file-schema.ts`, with three
  optional additions: a field's `site`, the tournament's `venues` and the `crossover` game kind) and
  `data/field-hockey/shootingstar-clubs.json` (the clubs schema unchanged; since 2026-12-20 the `shootingstar` event of
  `data/field-hockey/national-clubs.json`, §56). docs/DATA-SOURCES.md §1.16a.

### 37.2 Routes and surfacing

The same six routes as §35.3 under `/shootingstar` (`/shootingstar`, `/shootingstar/schedule`, `/shootingstar/clubs`,
`/shootingstar/clubs/[club]`, `/shootingstar/teams/[team]`, `/shootingstar/[division]`; divisions `u12`, `u14-coed`,
`u14-7v7`, `u14-11v11`, `u16`, `u19`), prerendered, on the root OG card, in the sitemap, gated on `HAS_FESTIVAL`,
and in the same registries (prerender expectations, smoke, axe, budgets). A "Shooting Star" row after "Festival" in
the More sheet (its tab lit on these pages), a home section head ("Shooting Star Thanksgiving", "Glen Allen and
Midlothian, Va. · Nov 27–29", "Results and pool tables") in the same window rule as §35.3, below the festival's,
with its own over-stamp (`<html data-star-over>`, hiding `[data-star-notice]`). A site club whose slug a Shooting
Star club names would link both ways ("At Shooting Star Thanksgiving"); none does today. The phone chrome rule of
§35.3 holds.

### 37.3 What the pages say differently

- **No finals.** TourneyMachine lists no placement game, so no Finals section, placement path or "Saturday final"
  line is drawn, and the metadata says "pool tables", not "finals". A division says "No finals in this division:
  each pool's winner is recognized", the club packet's words ("Each Pool winner will be recognized by the Shooting
  Star staff").
- **Crossover games.** A pool-stage game between two pools of a division is a row like any other, its note "Pool H v
  Pool L" where a pool game's is its pool, and on a team's list "Crossover, Pool H v Pool L: not in the pool table".
  It is in neither table (as TourneyMachine counts it) and never settles a place; the division's note counts them.
- **Two sites.** A field prints with its site, "Glover Park Field 22" and "River City Field 3", in every card, team
  game list and "Next" line; the place line names both towns. In a game row (schedule, division, hub) the narrow
  status slot (4.25rem, 3.25rem on a 320px phone, never wrapped) holds "Field 22" alone and the site goes on the note
  line ("U16 · Pool E · P1 · River City", "Exhibition" after it where it applies): with the site in the slot it ran into the team names on a phone
  (2026-11-28).
- **The event's own rules** (its club packet, DATA-SOURCES §1.16a): 55-minute games (on the division pages, as the
  festival's), 3/1/0 points, and the tiebreak order points, head-to-head, goal difference capped at 8 goals a game,
  goals allowed, goal difference against the next-ranked team repeated down the pool, co-champions. "About these results" quotes it, and the
  division page's note says why GD can differ from GF less GA. A rank is shared ("=1") only between neighbours level
  on points, head-to-head, goal difference and goals allowed (`tieAt` with `tiebreak: 'shootingstar'`; the festival
  keeps §35.5's rule); step 5 is not computed, so a tie it breaks stays shared, never wrongly ordered.
- **No California teams** are at the event, so the hub has no California section and the club index no California
  groups; the code is the §35 code and draws them as soon as a curated club is flagged.

### 37.4 Following and freshness

Shooting Star keeps its own follow list: storage key `scvalfh.shootingStarTeams`, `<html data-star-follow>`, restamp
global `__sxStar` (src/site/features/tournaments/event/event-follow-script.ts `FOLLOW_CONFIG`), stamped by the same root head script after
the festival's. Separate because both events have `u16-…` slugs and each event's stale-slug cleanup would otherwise
drop the other's follows. The head script is one ES5 loop over both events' configs (`festivalHeadScript`), 779 B on
2026-11-28 against 1,190 B for two copies; tests/site/features/tournaments/festival-follow.test.ts runs it as the layout ships it, with a
cap of 896 B. It is the sixth stored thing (§10.12), field hockey's alone. The freshness poll asks
`/shootingstar/clubs` for Shooting Star pages.

### 37.5 Refresh

`.github/workflows/update-data-shootingstar.yml` is §35.6's job for this event: its own concurrency group, window
Nov 27–29 Eastern, `pnpm fetch-festival --event shootingstar`, the festival tests plus
`tests/data/shootingstar-file.test.ts`, the drift check against `pnpm festival-crons --event shootingstar`, commits
"data: refresh shootingstar …", beside the festival's. Cron lines derived from
the slots as first published (frozen: `tests/fixtures/shootingstar/slots-2026.json`). It fires only once on `main`.

### 37.6 The copy gate

The event has a club called "SOMD Eliminators". Its team and club names and slugs are proper nouns, so
`scripts/checks/assert-copy.ts` cuts exactly those strings (`EVENT_NAMES`, every event team or club name or slug holding
"eliminat") before its /eliminat/i check; this site's own words are still held to it.

### 37.7 Gates and budgets

The prerender gates expect `shootingstar.html`, `shootingstar/schedule.html`, `shootingstar/clubs.html` and one page
per division, club and team (6, 98 and 296 on 2026-11-28); another sport's build skips the six routes. Budgets, by
§35.8's rule against the `schedule` baseline (120,444 B), from the committed file (338 of 730 games final) with 5%
more for the end state; the first-load JS of the five dynamic and hub routes is held to `standings` + 24 KB like
the festival's (474–477 KB, the same client modules):

| Page (HTML gzip) | Measured | Limit (multiplier) |
|---|---|---|
| `/shootingstar` | 91,545 | 108,400 (0.9 ×) |
| `/shootingstar/schedule` | 122,563 | 144,533 (1.2 ×) |
| `/shootingstar/clubs` | 43,660 | 60,222 (0.5 ×) |
| Largest division (U19) | 66,621 | 84,311 (0.7 ×) |
| Largest club (NorthEast Elite) | 45,397 | 60,222 (0.5 ×) |
| Largest team | 27,644 | 36,133 (0.3 ×) |

The Worker's gzip line moved from `baseline + 1600 KB` to `baseline + 1900 KB` (scripts/checks/assert-budgets.ts): the two
bundled event files and the ~400 more paths took ci's measure to 3,054,797 B, 99.7 % of the old line. The new line
is the repo's rule for it (the measure plus about 10 %, rounded to 100 KB), 91 % used.

### 37.8 Clubs by win rate (2026-11-28)

Owner ask: the clubs list of both events can be ordered A–Z (as written, the default and the no-JS order) or by win
rate, with an option row above the list (src/site/features/tournaments/event/ClubSort.tsx, `.sx-seg` with `aria-pressed`, as "Only my
teams"). Win rate is the club's teams' pool records added up, ties as half a win: (W + ½T) ÷ games played, printed
beside the record ("4-1-1 in pool games · 75% win rate"). Highest first, then more games played, then A–Z; a club
with no game played last. Each group is ordered on its own (the festival's California groups stay first). A third
option, "Teams" (owner ask, same day), puts the clubs with most teams first, then A–Z. The server writes the rows
A–Z with each row's win-rate and team-count places (`data-win-rank`, `data-teams-rank`), so the client only moves
rows; nothing goes in the URL or in storage.

## 38. Winter Escape and Sunshine Showcase, before their schedules (2026-11-29)

*Since §57 (2026-12-20) the Winter Escape's pages are at `/tournaments/winter-escape/2027` and the Sunshine Showcase's at `/tournaments/sunshine-showcase/2027`; the short names redirect there.*

Owner ask, 2026-11-29: "Add pages for the Winter Escape and the Sunshine Showcase tournaments like the other two."
The NFHCA Winter Escape Showcase (Jan 15–17, 2027, Boombah Sports Complex, Sanford, Fla.; the NFHCA with Performance
Sport Events, who run Shooting Star) and USA Field Hockey's Sunshine Showcase (Jan 22–24, 2027, ESPN Wide World of
Sports Complex, Kissimmee, Fla.) both post their schedules on TourneyMachine, and neither had on 2026-11-29
(DATA-SOURCES §1.16b). §35's pages are built from the feed's teams, pools and games, so there is nothing yet for them
to show. Owner decision, same day: ship a pre-event page for each now, and build the §35 family when the schedule is out.

### 38.1 One page each

- **The events.** `src/domain/tournaments/upcoming-events.ts` lists each event's facts: URL base, title, organizer and its page,
  dates, venue and town, the divisions as the organizer lists them, the format (games guaranteed and the like), game
  hours where posted, where the schedule will appear, last year's TourneyMachine results where the id is known, the
  club-calendar entry (data/field-hockey/club-events.json) where there is one, and `sources`, each with a verbatim
  quote that backs what is printed. Pure and import-free, like `src/domain/tournaments/live-events.ts`.
- **The page.** `/winterescape` and `/sunshine`, thin route files around
  `src/site/features/tournaments/event/pages/UpcomingEventPage.tsx`. Its status line comes first and says "Schedule not posted yet."
  The sections follow, each an h2: Schedule (where it will appear and what this page will then carry, the venue and
  organizer, last year's results, the organizer's list of college coaches), Divisions, Format, Game hours (Eastern,
  as posted, with what the organizer says about them; Sunshine only until 2026-12-12, §38.4), the clubs entered,
  linked to their /clubs pages (SF Hawks for Sunshine, from the club calendar; HTC for Winter Escape, from the
  registry, §38.4) and About this page (each source and its quote, the day checked). There are no tabs, freshness line, follow list or layout: those are the feed's. The site's chrome stays,
  because the §35.3 phone rule hides the tab bar only where the event's own tabs replace it.
- **Surfacing.** More sheet rows "Winter Escape" and "Sunshine Showcase" after "Shooting Star" (More tab lit on
  them), the sitemap (stamped with `checkedOn`, weekly), the prerender expectations' fixed pages, smoke's sitemap check
  and the axe route list; another sport's build skips both routes (`HAS_FESTIVAL`). No home notice: §35.3's window
  opens a week before the first day, and the notice is the feed's.
- **Tests.** tests/domain/tournaments/upcoming-events.test.ts: the registry's links and quotes (the printed divisions are in the
  quotes), the club-calendar join, the pages' status-first order and facts, no game, pool or tab
  markup, metadata, More sheet, sitemap and prerender expectations; the soccer, volleyball and basketball tests hold
  the routes skipped there.

### 38.2 Copy

Facts only as the organizer states them, in the site's style ("Sanford, Fla.", "Jan 15–17, 2027", "8 AM – 10 PM
ET"); Sunshine's divisions verbatim ("U-14 Girls (11v11)"). Nothing about game length or tiebreaks: neither 2027 page
states them yet (Sunshine's regulation links are placeholders), and last year's documents are not this year's.

### 38.3 When a schedule is posted

The event joins `src/domain/tournaments/live-events.ts` as Shooting Star did (§37.1): its TourneyMachine id and quirks (read the
feed first, as DATA-SOURCES §1.16a did), `data/field-hockey/<event>.json` and `<event>-clubs.json`, its follow config
(src/site/features/tournaments/event/event-follow-script.ts), layout, the five other route files, the refresh workflow and its frozen
slots, and the gates' registries (prerender, smoke, axe, budgets, copy). Its `/base` page then renders `HubPage` in
place of `UpcomingEventPage`, so the URL stays, and its entry here goes.

### 38.4 Re-check, 2026-12-12

Owner ask, 2026-12-12: "are there any updates on the January ones?", then "Go ahead and update everything." Neither
schedule was posted (DATA-SOURCES §1.16b), so both pages stay pre-event pages; what the organizers had added is on them.

- **Game hours on both.** The NFHCA page now carries a schedule by day, and Performance Sport Events' page (which
  answers a plain request) splits Saturday around a 2 to 4 PM showcase break: Winter Escape's `hours`, where it had
  none. `hoursNotes` is new, a sentence each under the hours: that break, and Sunshine's Sunday end times by division.
- **Winter Escape's divisions** are the organizer's four (Open 11v11; U14, U12 and U10 7v7), not the NFHCA page's two
  lines, with the roster sizes and "does not recognize pool winners" in Format.
- **College coaches.** `coachList` links each organizer's list of coaches signed up, in the Schedule section.
- **Clubs the calendar does not carry.** The club calendar is Northern California's and leaves the Winter Escape out,
  but HTC's own page says it takes two West Coast teams (HTC California, a San Diego club in clubs.json). The registry's
  new `clubs` names such a club, with its page among `sources`; the page joins it to the calendar's entrants. The
  section is headed "Northern California clubs" only when every club listed is one (by `CLUB_REGION_SITE_REGION`),
  "California clubs" when every one is in the state, and "Clubs entered" once one is based elsewhere (`clubsHeading`); its "Club calendar" link shows only when the calendar supplied a club; its anchor is
  `#clubs` (was `#norcal`). The About sentence says where the clubs came from.
  Since 2026-12-21 the calendar lists the Winter Escape too, at the owner's ask (`winter-escape-2027`, with NorCal
  Impact, whose page lists the trip, and HTC; DATA-SOURCES §1.9), and the registry's `winter-escape/2027` edition names
  it as its `calendarId` (§57.1).
- **Left off the pages:** registration status (closed or waitlisted on both) and team check-in, which are the clubs'
  business, not a follower's.

### 38.5 Winter Escape's schedule is posted, 2026-12-20

Owner ask, 2026-12-20: "Create a PR for the Winter Escape update." TourneyMachine has the Winter Escape's schedule
(posted 2026-12-17, linked from Performance Sport Events' page), so §38.3 happens: `/winterescape` is an event of
`src/domain/tournaments/live-events.ts` (§54), its registry entry here is gone, and `UPCOMING_EVENT_IDS` is `['sunshine']`. What the
pre-event page said that the hub still says is in its "About these results": the organizers, the venue, the Open
division's classes and five games, no pool winners, the Saturday showcase break, the college coaches' list. The
Sunshine Showcase's schedule was not posted on 2026-12-20; its page is unchanged.

## 39. No live indicators on the season sites; gated ones on the tournament pages (2026-12-03)

Owner decision, 2026-12-03, after the basketball site showed nine 7:00 and 7:30 PM games under "Live" with no score
from an 8:34 PM refresh until the next morning's: "Let's not mark games as live based on the last refresh." This
restores R-12 (§1.2, §5.2 row 7) and reverses §33's live board.

### 39.1 The season sites

- **Nothing is marked live.** The live board (`components/schedule/LiveBoard.tsx`, `.sx-liveboard`, `.sx-livegame*`),
  the "Live" status of a game row, the game page's board and a bracket cell (`.sx-live`, its pulse), the date bar's
  "2 live" count, and the tokens `--sx-live` and `--sx-band-live` are deleted. A row has three states: final,
  upcoming, off (`src/site/shared/games/summary.tsx` `rowState`).
- **A game in progress at the last refresh** keeps `status: 'live'` in the snapshot (the source's fact: the cross-checks
  and the standings' missing-game list read it) and renders as a game still to play: its start time in the status
  slot, no score, in the day's list like any other. The next refresh brings its final.
- **Why not the reader's clock.** A label worked out from the start time and the browser's clock would not go stale,
  but it would be a guess (a game length per sport, no late starts, no postponements, no time-TBA games) for a site
  that has no score to show beside it: the refreshes are twice a day at most. The start time already says it.
- **The stamp.** "Updated 3:42 PM" is at the end of the league row on every Scores page (it sat in the board's head
  while a board showed). The navy band is the header and the footer only.

### 39.2 The tournament pages (§35, §37)

Their feed is re-read every 10 minutes while games are played (§35.6), so "Live", a team's "Now" and a score so far
are true then, and only then. The pages are static, and a refresh commits only when the feed changed, so neither the
build nor the file's `fetchedAt` can say whether the refreshes are still running; the reader's clock can.

- **The windows.** `src/domain/tournaments/event-crons.ts` `shortRefreshWindows`: one per unbroken run of slot refreshes (a
  day of the event), from its first scheduled run to 20 minutes after its last (GitHub's lateness plus one interval).
  The day's catch-up run is not one.
- **The clock.** `src/site/features/tournaments/event/FestivalLiveWindow.tsx` (client, rendered by the event's layout only when the
  file has a game in progress) stamps `<html data-fest-live>` while the reader's clock is inside a window, at each
  edge and whenever the tab is shown again; `src/site/features/tournaments/event/live-window.ts` is the import-free logic.
- **The words.** Every live word and in-progress score carries `data-fest-live-only`, hidden without the stamp; a
  team's "Now" sits beside a `data-fest-live-off` "Next", and a team's row gives its start time in place of the score
  so far (`src/site/features/tournaments/event/LiveWords.tsx`; the schedule row, the team list, the finals box, the team card, the
  team and club pages). Without JavaScript, between an event's days and after it, such a game reads as one still to
  play.
- **Now.** Both 2026 events are over and every game in both files is final (295 and 730), so no page carries a live
  word or the clock; tests/site/features/tournaments/festival-live.test.ts holds that, and the gating on edited copies of the file.

## 40. The club season's home on the volleyball build (2026-12-06)

The volleyball build's high school season ended with its last scheduled refresh on Nov 28; the area's club season
runs January to May. The owner asked for club volleyball on the volleyball site and decided, on 2026-12-06, that `/`
there becomes the club season's home from the first pull request until the build rolls to its next high school
season in August, with every high school address keeping its page (docs/MULTI-SPORT.md, "Club volleyball on the
volleyball build", "The home page and the high school season"). This section is that first pull request. It wins over
§33's "Home is Scores" and its Chrome line in the volleyball build; the other four builds keep both as they were.

### 40.1 The switch

- **`SPORT_HOME`** (src/catalog/sports/current.ts): `'scores'` in every build, `'club-season'` in volleyball's. It decides what
  `/` renders and everything that follows from that, and nothing else. src/catalog/sports/home.ts spells it out once for every
  server module (`HOME_IS_SCORES`, `HOME_IS_CLUB_SEASON`, `HOME_PAGE_PATH`, `canonicalPath`, `TODAY_SCORES_PATH`,
  `scoresDayHref`, `homeExact`); a client module (NavLink, MoreMenu) gets what it needs as a prop, because it may not
  import src/catalog/sports/current.ts (tests/architecture/client-boundary.test.ts). src/catalog/sports/home.ts throws in a build whose home is the club
  season and which has no hub.
- **`clubHub`** (`SPORT_FEATURES`, `HAS_CLUB_HUB`; volleyball's alone) says the page `/club-season` exists. It is a flag
  of its own because the hub keeps its address after August, when `SPORT_HOME` goes back to `'scores'`; it is not
  pull request 5a's `clubLeague`. Every other build renders `/club-season` as a 404, and the sitemap and both prerender
  gates expect it only where the flag is set.
- **What follows the switch, and what follows the page.** The header link and the More sheet's first row follow
  `SPORT_HOME`: in August the header is six links again and the row goes. `/club-season` stays a page, listed in the
  sitemap and linked from `/club-calendar`'s link row ("Club season", wherever `HAS_CLUB_HUB`), so no link to it
  breaks.
- **The August undo** is the word in current.ts and one test line, volleyball's entry of `COMMITTED_HOME` in
  tests/site/prefs/home-switch.test.ts (README, "Rolling a build to a new season", step 2). Every other test of the switch forces
  it (tests/support/home-build.ts `stubBuild(sport, home)`, a `vi.doMock` of src/catalog/sports/current.ts) and runs for both values,
  so both states stay tested whichever is committed. tests/site/shell/sitemap-club-home.test.ts and its fixture are the 2026-27
  season's and are deleted at the rollover (40.5).

### 40.2 The hub

- **One body at two addresses.** src/site/features/club-season/pages/ClubSeasonPage.tsx, rendered by app/club-season/page.tsx
  and, while the club season is home, by app/page.tsx. The page `/` renders is canonically `/` at both its addresses,
  as `/schedule` is canonically `/` in a build whose home is Scores: while the club season is home `/club-season`'s
  canonical and og:url are `/`; after August they are `/club-season` (`canonicalPath`). `/` keeps its WebSite JSON-LD
  and its own root card (app/opengraph-image.tsx); `/club-season` takes the root card (`ROOT_OG_IMAGE`). The
  installed app opens on `/` (`app/manifest.ts`, unchanged), so on the hub.
- **Title and description** name the club season: "Club season 2026-27 — <wordmark>" (absolute, so both addresses
  print the same `<title>`: the layout's template does not apply to app/page.tsx), and a description that counts the
  leagues and tournaments and the local clubs and says "Unofficial."
- **The h1** stays visually hidden and starts with the site name ("<site>, club season 2026-27"), as on every score
  page. The hub has no date bar, so its visible title is the lit "Club season" header item (the More cell on a phone)
  and its first section head.
- **The outline** (as first built; the order and the calendar's short entries are §46.2's since 2026-12-13), in source order: h2 "High school season", then h2 "Season calendar" (an "Under way" strip and one
  h3 strip per month, each event an h4 with its `id`, so `/#ncva-power-league-2027` works as on /club-calendar), then
  h2 "Local clubs" (an h3 per area, each club a link to `/clubs/<slug>`). No level is skipped.
- **The first block**, "High school season" (meta: the school season's name), links to the final scores
  (`/schedule`, "Final scores" once the season is complete, "Scores" before), Standings, Playoffs and Teams, in the
  header's order. It is the page's first `<section>` and carries `data-first`: after the hidden h1 it is not
  `:first-child`, and without it the block would start 40px down instead of 20px. At 390×664 it ends near 200px; the
  phone bar's top edge is at 611px.
- **The calendar** is /club-calendar's view (src/site/features/club-calendar/calendar-view.ts): the events not over on the
  day the list was read, never on the build's clock (§34.2); the section head prints that day and links
  /club-calendar, which alone keeps the earlier events, where fixtures are posted and how the list is made.
- **"Local clubs"** are the clubs of the build's clubs.json with a record in the local areas (`LOCAL_REGIONS`, moved
  to src/domain/clubs/clubs-schema.ts beside `CLUB_REGIONS`): 65 in six areas on 2026-12-06. It is not the league's list,
  which arrives with the league's feed (pull request 5b), and the page does not call them the league's clubs.
- **Nothing on it is a client component** (src/site/features/club-season/** holds no `'use client'`).

### 40.3 The score view while the hub is home

- **`/schedule` is today's score view** at its own address: canonical and og:url `/schedule`, the h1 "Scores, <day>",
  and the first-visit "Find your team" block, which moves with the score view (app/schedule/page.tsx passes it as
  ScoreDay's `before` only where `/` is not the score view).
- **The links that meant today** go through `scoresDayHref` (src/catalog/sports/home.ts): the date bar's Today cell and its step
  arrows (src/site/features/schedule/DayNav.tsx), the "Next games" links of ScoreDay.tsx and ScoresRegionBlock.tsx (two
  sites) and `/standings/<league>`'s link to the next game day. The 404 page's "Scores" reads the same module's
  `TODAY_SCORES_PATH`, the same address. Each points at `/` where home is Scores and at `/schedule` here.
- **What read `/` as Scores.** NavLink's `SECTION_EXACT` is gone: the server bars pass `exact={['/']}` to the link
  whose page the home page is (`homeExact`). The stale-day head script (src/site/features/schedule/day-behind.ts, §8) acts on
  `/schedule` alone (`dayAheadScript(…, homeIsScores)`; byte-for-byte as before where it is `true`); the volleyball
  build emits none while its season is complete. /about's Privacy paragraph says the league choice is seen "on the
  scores pages", not "on the home page".
- **What this changed in the other four builds**, whose pages show what they showed:
  - the error page's "Scores" link is `/schedule` in every build (it was `/`; the same view, canonically `/` there),
    because app/error.tsx is a client module with no props and cannot read the switch;
  - nothing else: their `/schedule` keeps its weight. app/schedule/page.tsx imports the first-visit block
    (src/site/features/home/ScheduleFindYourTeam) with `await import()` only inside a branch folded on the literal
    `process.env.SCVAL_SPORT === 'volleyball'`, because Next counts a client module a route's server modules import
    statically as that route's, rendered or not: a static import cost field hockey's `/schedule` +9,517 B of
    first-load JS for a block it never renders. Field hockey, built at 2026-12-06T12:00:00Z: `/schedule` first-load
    JS 483,414 → 483,628 B (`/about` + 1,180 B, as before), with no block in it.
- **The volleyball build**, same instant: `/schedule` first-load JS 482,627 → 492,358 B and HTML 493,302 → 524,967 B
  (the block and its search index; 43.9 KB gzip of its 70.6 KB line); `/` 492,144 → 481,661 B of first-load JS and
  44.2 → 20.7 KB of HTML gzip (the hub); `/club-season` 481,661 B of first-load JS, the same page's.
- **`/` carries only the page it renders.** app/page.tsx imports the score view and its blocks
  (src/site/features/home/HomeScoreDay.tsx) with `await import()` only inside a branch on the literal
  `process.env.SCVAL_HOME`, which next.config.ts's `env` and vite.config.ts's `define` inline from SPORT_HOME
  (src/catalog/sports/current.ts SPORT_HOMES). With the static import the volleyball build's `/` weighed 492,358 B, `/schedule`'s
  weight, for a "Find your team" chunk it never renders (10,697 B; found driving the built site, 2026-12-06). Field
  hockey's `/` keeps the block: 493,145 B at 2026-12-06T12:00:00Z (`/about` 482,448 B). tests/site/prefs/home-switch.test.ts
  holds the import.

### 40.4 Chrome

- **The header** gains "Club season" as its seventh and last link (after JV; tests/site/shell/tab-labels.test.ts needs the
  first four to be the phone bar's tabs), while the club season is home. Scores, Standings, Playoffs, Teams, Leaders
  and JV are unchanged and point where they pointed. The wordmark still leads to `/`, so to the club season. The
  footer's index is unchanged: the plan adds the club season to the header and the More sheet only.
- **What lights where.** Club season is lit on `/` and `/club-season`; Scores on `/schedule`, a day and a game. On a
  phone no tab is lit on `/`: the More cell is (`moreIsCurrent`), as on `/club-season`. With the switch set back,
  Scores is lit on `/` and the More cell on `/club-season`.
- **The More sheet's first row** is the club season's, above the reader's team: BottomTabBar's `MORE_LEAD`, passed as
  MoreMenu's `lead`; `MORE_LINKS` is unchanged. One selector lets it sit there: `.sx-more-sheet > ul > li[hidden] +
  li` became `li[hidden]:first-child + li`, so with the hidden pinned row second the next row keeps the rule under the
  club season's row; with no lead it matches what it matched.
- **The tight header.** "Club season" is 87.39px (Public Sans 700 at 15px, measured in Chromium); a seventh link would
  overflow the row by 70.59px at 768 and 26.59px at 1024. A header with more than six links carries `data-tight` and
  is tighter from 768 to 1279: at 768 link padding 5px and nav margin 12px (712.59 of 720px); at 1024 link padding
  10px and an 11rem search field (942.59 of 976px); from 1280 the normal padding and a 13rem field (1002.59 of
  1136px). tests/site/shell/header-fit.test.ts proves the three sums. No other build carries `data-tight`.

### 40.5 Gates and tests

- tests/site/prefs/home-switch.test.ts: src/catalog/sports/home.ts's helpers for both homes; each build's committed home (`COMMITTED_HOME`);
  the volleyball build's `/schedule` (canonical, first-visit block, Today cell) and /about's sentence with the home
  forced each way; no hand-built today link left in app/ or components/. tests/support/home-build.ts is the helper that
  forces it.
- tests/site/features/club-season/club-season.test.ts: the hub at both addresses with the home forced each way (outline, first block, one
  link per local club, metadata, no client component), volleyball's /club-calendar and its copy rule, field
  hockey's /club-calendar reading as before, and `/club-season` a 404 in another build. tests/site/shell/club-season-nav.test.ts:
  the header, the phone bar, the More sheet's order and the footer with the home forced each way.
  tests/site/features/schedule/day-behind.test.ts, tests/site/routes/page-metadata.test.ts (field hockey's `/schedule` keeps canonical `/`),
  tests/store/clubs/sport-pages.test.ts, tests/data/club-events-file.test.ts and tests/site/shell/header-fit.test.ts gained their cases.
- tests/site/shell/sitemap-club-home.test.ts holds every address of the volleyball build's sitemap from before the switch
  (tests/fixtures/volleyball/sitemap-before-club-home.json, 1,960 addresses at 660f7a2) but `/` to a prerendered page
  of the same kind, by the prerender gates' own lists. It lasts until the build rolls to 2027-28, when that season's
  days, games and archive address leave the build; it is deleted then with its fixture.
- `assert:budgets` gains first-load JS rows for `/schedule` (every build: `standings` + 24 KB where home is Scores,
  `index` + 24 KB where it is the club season) and `/club-season` (`standings` + 24 KB, volleyball); the `/` lines
  weigh the hub in volleyball. No multiplier moved.
- The smoke run reads which page is canonically `/` from src/catalog/sports/home.ts (`HOME_PAGE_PATH`) and whether the hub exists
  from src/catalog/sports/current.ts (`HAS_CLUB_HUB`); the axe run aims its
  score-view probes at `SCVAL_A11Y_SCORE_VIEW` (default `/`; `/schedule` for volleyball). Field hockey's runs were
  unchanged by this section. (Corrected 2026-12-12: this said field hockey's runs were the only ones CI makes; CI
  has run both on the volleyball build too since item 5a, §41.5.)

### 40.6 Not built

(Corrected 2026-12-12, when item 5a was built: this list said the age-group and team pages were not built and that
the smoke and axe passes had not run in CI on the volleyball build. Both are now false, §41.)

- The league's standings, its next day of play and last season's final standings on the hub; the day pages; the
  reworked club page (pull requests 5b to 7; the source they read, pull request 2, is built: DATA-SOURCES §1.18). The
  age-group and team pages are built (§41); the "not affiliated" and scope text and the refresh are built (§42, item 8,
  2026-12-12).
- A local smoke run of the volleyball build on 2026-12-06 failed only the 44 lines it failed before this change
  (field hockey constants on /sitemap.xml, /standings and /playoffs). Since 2026-12-12 the smoke script reads those
  from the build, passes on the volleyball build, and runs with axe in CI's volleyball job (§41.5).

## 41. The NCVA league's pages on the volleyball build (2026-12-12)

docs/MULTI-SPORT.md, "Ready to build", item 5a. The first pages that show an NCVA event file (`lib/ncva/`, DATA-SOURCES
§1.18), built on the archived 2026 Power League (event 2136, `data/volleyball/ncva-power-league-2025-26.json`,
every round public and played). Item 5b adds the day page (§41.7), the follow list (§41.8) and the hub's league
blocks (§41.9); §41.10 has its measurements.

### 41.1 The flag and the addresses

- **`clubLeague`** (`SPORT_FEATURES`, `HAS_CLUB_LEAGUE`; volleyball's alone) says the league's pages exist. In
  every other build their routes have no params (the loader `ncvaEvents()` gives `[]` outside volleyball), so they
  are 404s, and the prerender gates skip their families (`SKIPPED_ROUTES`).
- **An age group**: `/club-season/<season>/<key>/<age group>` (`/club-season/2025-26/power-league/14`). The age
  group's word is its NCVA name slugged (`14`, `17-championship`, `18-17-league`); a bare-number name is titled with
  an s ("14s"), as the NCVA says it. Two age groups of one event whose names slug alike ("18/17 League" and "18-17
  League") get two words by the rounds' rule below (`ageGroupSlugs`); the index holds each age group's word, and the
  params, every link and the prerender gate read it there.
- **A round of an age group**: `/club-season/<season>/<key>/<age group>/<round>` (`…/14/round-1`), the round's
  name slugged; when two rounds of one age group have one name, the first by order keeps the bare word and each later
  one gets `-<order>` (`roundSlugs`), so a round added mid-season does not move a published address. The words are
  given in order, each the first of its candidates still free: a later round whose own name slugs to a word an
  earlier round holds ("Round 1-2" after a second "Round 1") takes `-<order>` in turn, and a taken suffixed word a
  further `-2`, `-3`; a word is never reserved for a later round, since that would move the earlier one's address.
  Known limit: an age group or round the NCVA renames, or one inserted before another of its name, moves an address
  with no redirect; only a team's slug has `formerSlugs`.
- **A team's season**: `/clubs/<club>/<season>/<team>`, the team's `slug` (its USAV code in lower case) under its
  `clubSlug`. A team has one page for its season, not one per event: a code in two events of one season is one team,
  and its page has a section per event (its name as an h2, that event's standing and matches under it; with one
  event, as in every committed season, the page is as it was). A team has a page only when its `clubSlug` names a
  record of the clubs file: one check (`teamPath` with `clubHasRecord`, i.e. `getClub`) decides it for every producer
  of a team address (the params and so the sitemap, every link, the redirects, the prerender gate and the smoke
  samples); any other team is plain text wherever it is named. That the slugs are good is the data's to hold: item
  4's check fails the suite when a tied team's club has no record, and tests/data/ncva-club-season-data.test.ts fails it
  for any team of any event file whose `clubSlug` has none (all 48 of the 2026 file have one). When two teams of one
  club and season share a name, in any event of the season, the title and h1 add the code (or the row id of a team
  without one). A team's `formerSlugs` are permanent redirects to its page (next.config.ts `redirects()`,
  `formerSlugRedirects`); the 2026 file has none.
- **A day of play**: `/club-season/<season>/day/<date>` (`/club-season/2025-26/day/2026-05-09`), one page for every
  Pacific day on which any event file of the season has a match in a round with public results (§41.7).
- **The hub** (item 5a) gained one section per league after "Local clubs": its name, "Standings, pools and brackets
  by age group", and a link per age group. Item 5b replaced it with the league blocks above the calendar (§41.9).

### 41.2 One page per round, not one per age group

The plan asked for one page per age group, split by round if the budgets would not hold it. They would not. Measured
on the 2026 file, an age group page with every round's pools, brackets and matches would be, in HTML gzip (level 6):
13s 364,495 B; 14s 443,288 B; 15s 432,257 B; 16s 413,356 B; 17 Championship 99,745 B; 18 Championship 92,187 B; 18/17
League 343,430 B. The 14s are 7.57 MB of HTML before compression. The largest is 3.7 × `schedule`'s baseline
(120,444 B), and the largest line any page has is 2.0 ×. So the age group page holds the standings and a link per
round with what it holds (pools, brackets, matches), and each round is a page of its own under the age group's
address. A round whose results are not public has no page; the age group page lists it with a note.

### 41.3 What the pages show

- **A match says its day where the round has more than one.** A round's heading names its days. When there is more
  than one (a weekend: 114 pools of the 2026 file have matches on two days), each pool row prints its day before the
  points ("Jan 10 · 25-22, 25-20 · Court 3, …") and each bracket box before the time ("Jan 11, 9:00 AM PT"); a
  one-day round prints none (`MatchView.day`, `startDay`). The status slot is too narrow for a date, so a row's day
  is on its note line.
- **A team's name is never cut.** A club's teams differ at the end of their names ("Red Rock 14 Cristine/Robin -
  Redwood City"), so in the league's tables (`.sx-clubtable`), match rows (`.sx-club-games`) and bracket boxes a name
  wraps; none ends in an ellipsis. The season standings have a column per round, eight for the 14s: on a 375px phone
  those left the name one or two letters and put the points off the page. A standings table with more than three
  round columns therefore stacks while it is under 40rem wide (`data-stack`, a container query): a team's place, name
  and total are one line, and its rounds run on under them, "R3 1 (300)" being the round, the finish and the league
  points earned there. It is the same table laid out by the stylesheet, so nothing is in the HTML twice and the
  page weighs what it did (§41.2; a second copy of the rounds for the phone was tried and added 10 KB gzip to the
  14s' page, a quarter of it). It stays a table to a screen reader, each round cell under its own column head
  (tests/site/features/club-season/club-league-names.test.ts).
- **Every number is the file's.** Standings in the NCVA's order, with place, finish and league score as given
  (fractions as given; no tiebreak is recomputed), where the NCVA gives league points; in an age group where it gives
  none, by each team's last finish, with that order's places (§41.12). For each round with a column, each team's finish and, when any
  line has a non-zero score, the points it earned there (the 18 Championship's are all 0, so it has no points
  column). Pool tables count matches and sets won and lost from the matches (`poolTable`); a split match (one set
  each) counts in sets for both sides and in matches for neither, and prints "1-1" with no word. A finish prints
  only where a later seat's tracking label states it (`16R1G1P1-2nd`, `placesStated`; a place two seats give to two
  teams is dropped), only when the source calls the pool complete, only when its matches seat as many teams as the
  pool declares (its `teams`; none of the 2026 file's pools differs), and only when the stated places are a whole order
  of the pool's teams (`placesCover`): a place naming a team outside the pool, or places that cover only some of
  its teams, leave the pool with no finish at all rather than a partial column (11 pools of the 2026 file, the
  source's crossed labels, DATA-SOURCES §1.18). Brackets are drawn from the matches' tracking
  labels: a match fed by another match of the same bracket sits a column to its right (`bracketColumns`), and each
  seat's source is in words ("Winner of match 1", "2nd in Qualifier Round 1, Seeds 1-6, Pool 1"; a label that names
  nothing in the file prints as given).
- **A hidden round stays hidden everywhere.** A seat of a public round whose source is a place or an outcome in a
  round whose results are not public prints only that round's name ("From Round 1"), never "2nd in" or "Winner of";
  the team in the seat stays, since the source publishes it in the public round (`seatSourceWords`, `sourceRound`).
  A hidden round's whole schedule is withheld: it has no page, and a team page lists none of its matches. That is
  stricter than the schema's rule, under which the schedule and the teams stay in the file. With the event's flag
  off, a team page says its matches, standing and schedule are not shown and its description promises none.
- **A mistyped set prints no points.** A set with a side over 99 points (`23-252`; 18 sets on 18 matches of the 2026
  file, typing errors at the source, which the file keeps as stated) prints "score mistyped at the source" in its
  place, as text a screen reader reads there; the match's result, its sets count and its other sets print as given
  (`setPointsLegible`, `pointsWords`).
- **Courts and sites.** The court and the site's name. No city: the file's sites have none, and the plan's "city
  where the sourced table gives it" has no sourced table yet.
- **Times** are the start in Pacific time; a team's days are Pacific days, ordered by the instant (a day across the
  DST change orders as played).
- **The stamp.** Every page prints "Scores as of <fetchedAt, PT>, from the NCVA’s results on TM2Sign", as plain
  text (no link to the source). Nothing on these pages says "Live" (§39).
- **Empty states** say what is missing and why: an age group with no standings yet (one wording on the age group
  page and its teams' pages), an empty bracket ("No match of this bracket is posted."), a team with no linked
  player, a team's hidden rounds, and a team on the NCVA's team list with no match in the event ("On the NCVA’s team
  list for this event, with no match in it."; two in the 2026 file). A page's description names only what it has:
  an age group's counts the matches with a result, not every match of its public rounds (the 13s and 14s of the
  2026 file have 6 public matches with none), and a team's says it has its standing whenever any event of its season
  gives one, even when every match of its season is held back.

### 41.4 Players and privacy

Since 2026-12-13 the section is the team's "Roster" (§43, the owner's decision): every player the NCVA's league roster
names, with the tracked players below in the place of their roster rows. What follows is how a tracked player's row is
made, unchanged; only "It is never called the team's roster" no longer holds.

A team page's last section was "Players from tracked high school rosters": the players whose club tie (§17.2) cites
one of the team's league-roster rows, from `joinClubTeams(...).playersOf` (`src/domain/clubs/club-teams.ts`, item 4), each
with the roster's spelling, school, grade, JV where she is on a JV list (for a team in two events of a season, the
union over them, each player once), "Listed with <club>" when the tie's club
differs, the tie's status and sources, and a link to her row on the school's team page. It was never called the team's
roster (until §43), and the page's title and description name no player. No coach, official, staff member or work assignment is
shown, though the file has work teams. A player with ties at two clubs that both cite the team is one row: its status
and its "Listed with" club are the strongest tie's, in the order item 4's join keeps one link a team by (current,
unknown, past; then the smaller club slug), and its sources are every such tie's, the strongest tie's first and a
shared address once, each worded as its own tie's club page words it (a league roster reads "league team roster",
with no club's name; none in the 2026 data). A tie cites the team only where the join read its roster as this team in
one of the page's events, by the source's own season: a tie whose roster is of a season with no file adds neither its
status nor its sources to an older team's page.

### 41.5 Weight, the Worker and the gates

- **Server components only** (item 5b adds one client leaf, the team page's Follow button, §41.8); the pages read the loader at build
  time (`src/site/features/club-season/league-view.ts`); none imports a data file. Their first-load JS is the hub's.
- **No new CSS.** Every class the pages use was already in the shared stylesheet, so the other builds' CSS, and
  so their pages, are byte for byte what they were. A bracket's columns stack on a phone and sit two to a row from
  1024px, the festival's placement bracket's layout (§35); a first draft with one row of all columns added three
  Tailwind rules to every build's stylesheet (+29 B gzip) and was dropped for that reason. A bracket's team link is
  at least 24px tall (`min-h-6`), since a seat with no source line holds it alone (the first axe run on the Worker
  found 41 links under 24px on one round page).
- **The Worker** holds no part of the event file: `assert-vinext-prerender.ts --cloudflare` scans the bundle for the
  file's `fetchedAt`, its source and every match and pool label, read by their shape (`LABEL_SHAPE`, which every
  label of every committed file has: tests/data/ncva-club-season-data.test.ts), and logs the number it searched for.
- **`assert:prerender`** expects every age group, round and team page (`leagueFamilies`) and checks that a prerendered
  page holds its data (`checkLeaguePages`): the stamp and every standings row on an age group page, the first scored
  match's points on a round page, and for each event of a team page the match count and the first scored match's
  points from the team's side, or, where no match is shown because the results are held back (the event's flag off,
  or every match of the team in a hidden round), the "Not shown:" note the page prints in place of a count. It expects
  a team page once a season, however many events it is in, and only for a team with a page (`teamPath`). The sitemap
  lists them (age groups 0.5, rounds 0.4, teams 0.3).
- **`assert:copy`** exempts the names the file prints verbatim (event, teams, clubs, sites, courts, age groups,
  rounds, groups, pools) as proper nouns, only those the volleyball rule would hit (none in the 2026 file), and holds
  the league's team names, clubs and slugs on the festival's footing in the elimination-word rule (`EVENT_NAMES`;
  none holds the word today).
- **Smoke and axe** (`scripts/checks/smoke-server.sh`, `scripts/checks/a11y-axe.mjs`) learned the other builds: the sitemap's named
  paths, anchors and club counts come from the build's own data, and the field hockey probes (the regions, la jolla,
  the festival) run in field hockey's build only. `scripts/checks/lib/club-season-samples.ts` names the league pages both
  sample: an age group (the one with the most standings lines over every event, at its own event's address), a
  round of it, a team with players, one with none, one with three rows. Smoke alone also follows each former slug's
  redirect (the committed file has none) and asks for the addresses that must be 404s; axe reads the samples only.
  CI's sport job runs both against the volleyball Worker under `workerd` (its timeout raised from 20 to 30 minutes).
- **Tests.** tests/domain/club-season/ncva-club-season.test.ts (every pure function, on an in-memory file), tests/data/ncva-club-season-data.test.ts
  (invariants over every committed file, no counts, and over the archive reshaped to a first snapshot and to a league
  seeded directly), tests/site/features/club-season/club-league.test.ts (every page rendered: one h1, no skipped level, the copy rule, the
  stamp, no player named in metadata, links only to pages made, none in other builds), and
  tests/site/features/club-season/club-league-states.test.ts (the pages and the gates over the file reshaped to states a new season passes
  through: a round's or an event's results held back, two events in one season, colliding names, a stale club slug).

### 41.6 Measured (2026-12-12)

The volleyball build at `SCVAL_BUILD_AT=2026-12-12T12:00:00Z`, against the same build of the commit before:

- **Pages.** `assert:prerender` 1,971 → 2,444 pages (7 age groups, 44 rounds, 422 team seasons; all 473 hold their
  data); Next's "Generating static pages" 3,859 → 4,332. The Worker build prerenders 4,340 routes and its sitemap
  lists 2,435 addresses.
- **HTML gzip** (level 9, `assert:budgets`), each line by §24.6's rule (measured × 1.12 / baseline, rounded up to
  one decimal): the largest age group page (14s) 36,080 B, line 0.4 × schedule (48,178 B); the largest round page
  (14s League 2, 1,382,750 B before compression) 65,099 B, line 0.7 × (84,311 B; 0.61 by the rule, rounded up); the
  largest team page 20,436 B, line 0.2 × (24,089 B). No existing line moved.
- **First-load JS** of the three routes: 470.4 KB, the hub's, under `standings` + 24 KB (482.9 KB).
- **The Worker** (gzip, level 9): 2,859,357 → 2,879,174 B (+19,817 B: the routes' code, no data), under its line of
  3,166,451 B (baseline + 1700 KB).
- **The other builds.** Field hockey and soccer, each built before and after: the same pages (2,364 and 2,112), and
  every page, RSC payload, stylesheet and client chunk byte for byte the same once the random build id is taken out.
  Only server modules differ (the new routes', the sitemap's, the hub's and three whose bundles moved).
- **Build time** (`pnpm build`, on a machine shared with other builds and tests): volleyball 2 m 50 s before, 1 m 24 s
  to 2 m 30 s over five runs after (1 m 32 s the last); field hockey 1 m 23 s and 1 m 16 s before, 1 m 23 s and
  1 m 24 s after. The noise is larger than the change.

### 41.7 A day of play

The plan: "a day's 400 matches will not fit a schedule page, so a day's page shows the local teams' matches and the
age groups' pages hold the full lists" (Requirements, `assert:budgets`), and the hub's reviewed entry, "a day of play
`/club-season/<season>/day/<date>` (one page for every event played that day)".

- **Which matches.** The matches of teams that have a page on this site in either seat, in a round whose results are
  public. A team has a page when its `clubSlug` names a record of the clubs file: the check every team address passes
  (`teamPath` with `clubHasRecord`), which `dayIndex(league, isClub)` takes as a parameter, and which the prerender
  gate's day check uses too. The first version counted any `clubSlug` (`clubSlug !== null`), so a team whose club slug
  had no record (the event file and the clubs file can drift; no team of the committed files is in that state) was
  "local" on the day page with no page to link (the second review of item 5b). A match of a hidden round is on no page; a day whose every match is hidden has no page
  (`dayIndex`, src/domain/club-season/club-day.ts). A day listed in `event.dates` with no match gets no page either: the hub names
  it, as text with no link (the archived file lists Feb 28 and Mar 1 with no match). The 2026 file has 20 days with
  matches; the local matches are 178 of 212 on the first (Jan 10), 535 of 593 on the busiest (May 9), 427 of 476 on the
  last (May 10) and 522 of 594 on the day with most matches in all (Feb 7), so the page cannot hold the whole day, and
  says so.
- **Which day.** A match's day is the Pacific date of its start instant, never the UTC date: a match at 11:59 PM PST on
  Mar 13 is Mar 13, one at 12:00 AM PST is Mar 14, and Mar 14, 2027 is 23 hours long. Within a day, matches are in the
  order of the instant (`byInstant`: start, then court, then the label in reading order, so match 2 comes before match
  10), so the fall-back hour's two 1:30 AMs are in the order played. tests/domain/club-season/ncva-club-day.test.ts holds both changes.
- **Grouping.** Age group (the file's order), then site (alphabetical by name), then time. The court is a column of
  the match row. Each age group heading says how many of the day's matches it holds and links the age group's page.
- **Two events on one day.** One page per season and day, one section per event (its title, "535 of 593 matches", the
  note and the age groups under it). The stamp is the oldest `fetchedAt` among the events, so no score is older than
  the stamp says. The page is built from `dayViewOf(entries, season, day)`, which tests/site/features/club-season/club-hub.test.ts gives two
  in-memory events; the archived season has one, so no committed page shows it.
- **Says what it lists.** Each event's section carries: "This page lists the matches of the local clubs’ teams, the
  teams that have a page on this site; the other N matches of the day are not listed here. Every match of an age group
  is on its page and its rounds’ pages." with the age groups' links: one for each age group with a public match that
  day, local or not (`record.shown`), so they lead to every match the section leaves out; an event with no local match
  that day says "No match of a team with a page on this site." and the same second sentence, with its links. The first
  version linked only the age groups of the local matches, so an age group with no local match that day got no link
  though its matches were counted among the others (the pull request's review of item 5b; on the committed file every
  age group with a public match on a day has a local one too, so no page changed). N counts the matches of rounds with public
  results only, and nothing is said of the others: no sentence, number or mark says that a hidden round plays that day
  (the review of item 5b found the first version's "Not shown: N matches of rounds whose results the NCVA has not made
  public" gave away a hidden round's schedule; it is gone, and tests/site/features/club-season/club-hub.test.ts holds a day with a hidden
  round to the page without it). tests/data/ncva-club-day-data.test.ts recounts N for every day of the committed file from
  the JSON alone.
- **Links.** A team name goes to its season page, a match's "Qualifier Round 1 · Pool 3 · match 2" to its pool or
  bracket on the round page, the age group heading to its page; previous and next day join the season's days. The
  day page is linked from the hub's league block (every day), a team page's day strips ("Day of play") and a round
  page's dates.
- **Withheld results (§41.3).** A match of a round whose results are not public, or of any round while the event's flag
  is off, is on no day page, in no count and in no link; a day whose matches are all of that kind has no page and is
  named nowhere (`dayIndex`). Set points go through `pointsWords`, so a set with a side over 99 prints "score mistyped
  at the source". A seat filled from a hidden round prints "From <round name>" (`seatSourceWords`). A team's card is
  one a team and season whatever events hold it, named by the team page's title (its code when a club-mate has the same
  name), and its day jump goes to its first shown match.
- **Outline.** h1 the day; h2 "Teams you follow" (the whole block ships `hidden` and a rule shows it once a team is
  followed, so a reader who follows nothing sees none of it; none is listed when none of the followed plays that day);
  h2 per event; h3 age group; h4 site. No level is skipped.
- **Weight.** The largest day (Sat May 9, 2026, 535 local matches of 593) is 1,856,027 B of HTML, 95,594 B gzip
  (level 9); the smallest is 40,222 B (Jan 11). A new line, 0.9 × `schedule` (§24.6's rule: 95,594 × 1.12 /
  120,444 = 0.889, rounded up) = 108,400 B: the largest day is 88 % of its line, a headroom of
  12 %, thin. A season with more local teams, or two events on one day, may need the line looked at.
  No existing line moved.

### 41.8 The follow list

The plan: "A team's slug does not change during a season: follow lists store it", a team with no code has "its follow
entry … that slug", "If the source gives it a code mid-season, the code's page takes over and the old slug forwards
to it", and "/about's Privacy section counts what the browser stores; a follow list for the club season changes the
count."

- **What is stored.** `scvalfh.clubTeams`: follow entries, space-separated, at most 40 (§35.7's number), each a
  season and a team slug, `2025-26/g16aaa1nc`, checked against `^\d{4}-\d{2}/[a-z0-9-]+$` where read (the head script
  and `parseClubFollows` hold the same pattern; an entry of any other form is dropped there, and the next write leaves it
  out). A follow is of one team in one season: a club gives its code to another group of players the next season, so a
  slug alone named two teams. The first version stored the bare slug; with a second season's file one stored slug
  revealed both seasons' cards (and two cards had one React key), and following last season's team marked this
  season's on the day pages and showed "Following" on its page (the second review of item 5b decided the season is part
  of the entry). Nothing had shipped, so a stored bare slug is not migrated: it is dropped where it is read, which
  throws nothing and leaves the page unmarked. /about's Privacy section counts four things in a build with neither the festival
  nor the club league, five in volleyball's, six in field hockey's (`PrivacySection`; field hockey's text is
  unchanged). §10.12 notes the key.
- **The festival's pattern, with a list of its own.** A head script in the root layout (only when `HAS_CLUB_LEAGUE`)
  stamps `<html data-club-follow="2025-26/slug …">` before first paint; generated CSS in `@layer base` keys every mark
  off that attribute, with every value quoted (`[data-club-follow~="2025-26/g16aaa1nc"] [data-club-card="2025-26/g16aaa1nc"]`:
  an entry has no space or quote, so it is one `~=` word; `buildClubFollowCss` throws at build time on anything else).
  The cards' `data-club-card`, the day rows' `data-club-team` and the `data-club-former` of a card carry entries too.
  The festival's modules are untouched: another key and another attribute, so a club team and a festival team never
  mark each other. The script is 504 B in the page (487 B of script; 491 B before the season went into the entry) and
  ships on every volleyball page; with storage blocked
  the page is unmarked. It takes the place of the festival's script in the head (a build with both would lose one, so
  `app/layout.tsx` throws at build time for such a build, and tests/site/features/club-season/club-follow.test.ts holds that no sport has
  both).
- **No layout shift, no hydration mismatch, a no-JS state.** The cards of a day page's "Teams you follow" and of the
  followed teams' page are in the HTML for every reader, `hidden`; a rule shows a followed team's. A day page's rows
  star and bold a followed team through a hidden "Following" note. The hub holds no card (below). Nothing is rendered
  from the list, so the server's HTML is the client's. With no JavaScript the hub and the followed teams' page say how
  following works and the cards stay hidden; the button is `sx-js-only`. The stamp says only that something is stored:
  a list that holds only teams this build has no page for (a team a later file dropped, or another season's) still
  shows the hub's "Your teams" link, and the followed teams' page then shows no card and says "None of the teams saved
  in this browser has a page on this site." (`[data-club-stale]`, below).
- **Where it is controlled.** On a team's season page (`FollowTeamButton`, a client component: 2.8 KB of the team
  page's first-load JS, loaded by that route alone). The button follows PinControl's convention (§7.12), as the festival's does: it says the
  state ("Following" with a star) and offers the action, is invisible until ready, 44 px tall, and gives one sentence
  when storage is unavailable. It is one `<button>` element in both states, changing its words and look, so keyboard
  focus stays on it after Follow or Unfollow (the first version swapped two buttons and lost focus). With 40 teams
  stored, Follow is disabled and the sentence beside it reads "You follow 40 teams, the most this browser keeps. To
  follow this one, unfollow another from its page; Your teams lists them.", with "Your teams" a link to the followed
  teams' page, which also drops the entries of teams the build no longer has (the first version's sentence pointed
  nowhere, and pruning happens only there). A refused write is said in a `role="status"` line beside the control. Its
  markup is `FollowTeamView` (no hook), so tests/site/features/club-season/club-follow.test.ts renders every state. A build with no club
  league has no chunk: the import sits in a branch the compiler folds on `process.env.SCVAL_SPORT`.
- **A followed former slug still finds the team.** Every rule is over `aliasesOf(season, team)` (the entries of its
  slug, then of its `formerSlugs`, all in its season), taken from the team's record in every event of the season, since
  a former slug can be one event's alone (`<event key>-<row id>`; the day page took them from the first event the team
  played that day until the pull request's review of item 5b). The generated CSS has a selector per alias, `isFollowing` finds
  the team under any, following it again writes the current entry in place of the former one, and unfollowing removes
  all of them. The 2026 file has no
  former slug; tests/site/features/club-season/club-follow.test.ts and club-hub.test.ts use one.
- **The followed teams' page** (`/club-season/your-teams`, the reviewer's decision after item 5b's first version put
  the 422 cards on the hub, §41.9). One address, not one a season, because a browser keeps one list of entries across
  seasons: a reader has one page to open, with each card naming its season when the build has several. It carries a
  hidden card for each team and season of the build (keyed by its entry, so two seasons' teams of one code are two cards
  with two keys) and the stylesheet that shows a followed team's (a selector per alias; the hub no longer carries it):
  52,316 B on the 2025-26 file, 25,961 B before the second review (the season in every value is 8,440 B of the
  difference, the stale line's rules 17,915 B). With nothing followed it says how to follow. With a list that holds no
  entry of the page's teams it shows `[data-club-stale]`, "None of the teams saved in this browser has a page on this
  site. Follow a team from its page and it is listed here.": the line ships `hidden`, a rule shows it under any stamp
  (`[data-club-follow]` sets `--sx-club-stale: block` on `<html>`), and a rule with one `[data-club-follow~="<entry>"]`
  selector per alias of the page's teams, as specific and later, sets it back to `none`. It is keyed off the stamp, not
  off the cards, so it needs no `:has()` and no sibling order: every entry of those selectors has a card on the page.
  Before it, such a list hid the empty state and revealed no card, so the page showed a heading and nothing else until
  `PruneFollows` ran, and for good when the browser refused the write. `noindex` in its metadata
  (robots `index: false, follow: false`), no sitemap entry (scripts/checks/assert-vinext-prerender.ts exempts it from "every
  prerendered page is listed" and fails if the sitemap lists it), `generateStaticParams` none and no params, so
  `dynamicParams` has nothing to say; it is a fixed page of the volleyball build, in the prerender expectations, the
  smoke samples (which check the `noindex` and the missing sitemap entry), the axe samples (with a followed team) and
  the budgets. In the other builds it is what the hub is there: a static route whose page calls `notFound()`
  (`yourTeamsView()` is null without a league), and its one client import (`PruneFollows`) sits in a branch the
  compiler folds on `process.env.SCVAL_SPORT`, as the team page's Follow control does (the first version imported it
  statically).
- **Pruning (the review's S6).** On that page one client component, `PruneFollows`, renders nothing and, once the stored
  list is read, applies `pruneFollows` (follow-script.ts, pure) against the page's cards: a stored entry that is a
  card's entry stays, the entry of a slug a team had earlier in that season becomes the team's current entry (once,
  however many of its entries were stored; a former slug matches in its own season only, since every entry carries
  one), and any other entry is dropped, so a team the build no longer has stops counting toward the 40 and stops
  stamping `data-club-follow` for nothing. A page with no card changes nothing. The cards carry `data-club-former` for the
  former entries and the component reads the page, so the list is not in the page twice. Its gating (nothing read or
  written before the list is read or with storage unavailable; a write only when the list changes) is `pruneOnPage`,
  tested without a DOM. It prunes the list as stored when it writes (`updateFollows`, the hook's read, check and write,
  which Follow and Unfollow use too), not the list it rendered with: the first version wrote back the rendered list, so a
  team followed in another tab between the render and the write was dropped (the pull request's review of item 5b).
  Following from a team page
  already writes the current slug; before this the rewrite was unreachable (a stored former slug showed "Unfollow").
  The one page a prune cannot reach is a reader who never opens it: such a list keeps its stale entries until they do.
  A very old cached copy of the page, open beside a newer build's list, would drop a team the old copy has no card for.
- **Scope.** A follow is of one team in one season. A new season's team is another record, and its entry another
  season's even where its code is the same, so last season's entry finds last season's team only: its card on the
  followed teams' page, never this season's card, marks or "Following" (tests/site/features/club-season/club-hub.test.ts holds it over two
  in-memory seasons whose teams share their codes).
- **What the plan does not fix.** It fixes the entry (the slug; the season beside it is the second review's) and the
  count; the control's place (the team page
  only), the cards (a day page's and the followed teams' page) and the limit of 40 are this item's.

### 41.9 The hub's league blocks

The plan: "the league's standings, its next day of play and last season's final standings join it with the pages"
(item 5b); "Every page says 'Scores as of …' … A 'Live' mark only on a tournament's pages".

- **Order.** (Since 2026-12-13 a league of another season than the page's sits below the calendar, and a finished
  league's days of play are one line to open: §46.2.) High school season, "Your teams" (§41.8), one block per league, the season calendar, the local clubs; the
  league blocks sit above the season calendar because the league's days are the nearest dates on the page.
- **A block** holds: the league's name and its first and last day; the stamp; when the league is of another season than
  the page's (the page is headed "club season 2026-27"; the 2025-26 block is last season's), a sentence saying so; one
  sentence for where it stood; the day or days to look at; "Days of play" (a link to every day with a page, and the days
  listed with none); "Age groups", each a link with the top three of its standings, each score labelled ("1341.75
  points": the bare number meant nothing), under "Final standings" once the league is finished, else "Standings" (an age
  group with none says why).
- **Nothing depends on when it is read.** The league's state comes from the file's `fetchedAt`, and the file is
  rewritten only when a shown fact changes (item 8), so a page can be read days after the scores were. Every
  time-relative sentence therefore says "when the scores were read" or names a date: "When the scores were read, the
  league was between days of play", "Next day of play when read", "Most recent day of play when read"; a league's "First
  day of play" and "Last day of play" are true whenever read. No sentence says "now", "yet", "ahead" or "today"
  (tests/site/features/club-season/club-hub.test.ts runs every state's words against that list).
- **States** are measured against the day the file was read (the Pacific date of `fetchedAt`), never the build's
  clock, so a rebuild moves no league (`leagueState`). No result shown (with its reason: the event's flag is off, "the
  NCVA had not made this league's results public"; the flag is on and every round withheld, "no round's results were
  public"; the flag is on, some rounds withheld and nothing posted in the public ones, "no match of a round with public
  results had been posted"; the flag is on, no round withheld and no match posted, "no match had been posted"; the
  first sentence was untrue for the last three, and the last is the state 2026-27 will begin in); with the flag off the
  block names no day at all, and otherwise the first listed day from the read on is "Next day listed when read", as
  text with no link. Before the first day: results are public and the first day had not come. A day of play: the read day has a page; it is "Day of play
  when read" and the next day follows. Between days: the latest past day and the next listed one. Finished: every
  listed day is past, "Last day of play", no next day, and the standings are final. Partial: every shown day is past
  but a round's results are not public: the block says neither that the league is finished nor anything about days
  after, only the days with results and that the NCVA had not made every round's results public (the first version said
  "The league is finished" and "Final standings" there).
- **A withheld round, wherever its matches are.** Whether a round is withheld is public (the age group pages list
  every round, with a note for one not shown); which days its matches are on is not. So the state is told `withheld`
  whenever the event's results are public and any round of any listed age group is not shown, from the rounds' flags
  alone, and with it the block names only the days with a page: no listed day without one (in the date range, the days
  of play or the sentence on days with no match), since naming such a day would tell whether a withheld round plays on
  it. Every state's sentence then ends "The NCVA had not made every round's results public; only days with public
  results are named here.", and before the first shown day the day to look at is "First day with public results when
  read", not "First day of play" (a withheld round may have played earlier). The first version told the state only when
  some day held withheld matches alone: a withheld round's match on a day that also had a shown one left the league
  "finished" with "Final standings" (and its age groups' standings withheld), and the words differed with the layout
  (the second review of item 5b). tests/site/features/club-season/club-hub.test.ts builds one league with the withheld match on a shown day,
  on a day of its own before and after, and with none, and holds the four blocks and their day pages equal at three
  reads. No state carries a
  "Live" mark. A day listed by the source with no match (Feb 28 and Mar 1 in the archive) is never linked and is named
  once, in a sentence that says the NCVA listed it and no match was posted when the scores were read; a day whose
  matches are all in rounds not yet public is not named at all (in no date range, count or sentence; the `emptyNote` and
  the range are tested with the filter), and a standing is shown only for an age group whose rounds are all public
  (`noStandingsWords` otherwise, the age group page's own words).
- **The finished league's record** is the 2026 Power League's final standings per age group: the top three lines, and
  the age group's page for the rest. "Last season's final standings" is this block while the archive is the only
  league in the registry; a second league joins as a second block.
- **Your teams, on the hub, is a sentence and a link.** (Since 2026-12-13 also "Find a club team", for every reader: §46.1.) The first version put a hidden card for each of the 422 teams on
  the hub: `/` HTML 56.8 KB gzip against 5a's 21.0 (58,158 B; 718,913 B raw, the cards 186,463 B and the reveal stylesheet
  25,961 B, the one the followed teams' page then carried,
  and the cards again in the RSC payload, 32.7 KB against 11.9). The reviewer's decision, recorded as a departure for the
  owner to confirm (docs/MULTI-SPORT.md, 5b): the cards moved to `/club-season/your-teams` (§41.8). The hub keeps the
  sentence on how to follow and a hidden link "Your teams" to that page; the head script's `data-club-follow` stamp
  swaps one for the other through a 142-byte stylesheet (it hides `[data-club-empty]` and shows `[data-club-yours]`),
  before first paint, so no script runs on the hub and nothing moves. The first version's 78-byte sheet showed the link
  and never hid the sentence: `buildClubFollowCss` wrote the empty state's rule only beside cards, which the hub has
  none of (the second review of item 5b). Measured before the second review (§41.10): the hub `/` HTML 24,182 B gzip
  (167,046 B raw), RSC 13,782 B gzip, against 5a's 21.0 KB and 11.9 KB (the difference is the league blocks
  themselves); the followed teams' page 626,454 B raw, 46,052 B gzip, RSC 26,229 B gzip, 0.5 × `schedule` (rule:
  46,052 × 1.12 / 120,444 = 0.43, rounded up).
  A card says only what the team's page shows: the name (the title rule), the age groups, the club and the season when
  the build has several, and its next day of play when the scores were read (its most recent, once none is ahead),
  linking the day page ("Day of play when read" when the team plays on the day the file was read: the read may be in
  the middle of it, and the first version called it "Next day of play"). A card's day is chosen against its own team's
  latest read and the page's stamp is the oldest read, so where the cards were read on more than one day every card names its own:
  "Next day of play when read on Jan 5, 2027:" (until the pull request's review of item 5b a card of another read said "when read"
  of a read the page did not name; with one file every card is read on one day and none changes); no place (the standing line has its own gate),
  and a day only of a shown match, so a hidden round, an event with its flag off or a team with no match gives no day.
  A card is about 450 B. A card is made only for a team whose `teamPath` is not null (a `clubSlug` with no record in the
  clubs file has no team page; the first version made a card with no link for it).
- **Tests.** tests/domain/club-season/ncva-club-day.test.ts (every pure function, both DST changes, all states), tests/data/ncva-club-day-data.test.ts
  (invariants of every committed file, and the day pages' counts and age group links recounted from the JSON), tests/site/features/club-season/club-hub.test.ts
  (blocks per state and their words, two events on one day, a followed former slug, the hub block without cards and its
  stylesheet, a withheld round in four layouts, two seasons whose teams share a code, a club slug with no record, a day with no local match, a former slug of
  another event on a day page, two files read on different days on the followed teams' page, the /about sentence, the
  sitemap), tests/site/features/club-season/club-withheld.test.ts (a copy of the committed file with results withheld: no day, standing, place
  or "finished"), tests/site/features/club-season/club-follow.test.ts (the head script run in `node:vm`, the list rules, the pruning and its
  gating, a follow stored in another tab before the pruning writes, the CSS, the Follow control's every state rendered)
  and tests/site/features/club-season/club-league.test.ts, which renders every page, the followed teams' page and each day page, like the others
  (one h1, no skipped level, the copy rule, the stamp, no "Live").

### 41.10 Measured, item 5b (2026-12-12)

The volleyball build at `SCVAL_BUILD_AT=2026-12-12T12:00:00Z`, against the same build of item 5a as reviewed (the tree this
item was built on, before items 6 and 7). Every figure here was measured before items 6 and 7 merged and before the
second review's corrections; KB are `assert:budgets`' own (1,024 B):

- **Pages.** `assert:prerender` 2,444 → 2,465 pages (20 day pages and the followed teams' page added; 7 age groups, 44
  rounds, 20 days, 422 team seasons; all 493 hold their data); Next's "Generating static pages" 4,332 → 4,353; the sitemap lists
  2,455 addresses (2,435 before; the followed teams' page is not one).
- **HTML gzip** (level 9, `assert:budgets`). The day pages: largest 95,594 B (Sat May 9, 2026; 1,856,027 B before
  compression), smallest 40,222 B (Jan 11); the line is 0.9 × `schedule`, 105.9 KB (§41.7 says how thin). The
  followed teams' page 46,052 B (45.0 KB; its line 0.5 ×, 58.8 KB). The hub: `/` HTML 21.0 → 23.6 KB (`/club-season` 24,182 B, 167,046 B before
  compression, from 145,903 B), RSC 11.9 → 13.5 KB, under the existing lines of 109.8 and 67.9 KB (4.4 × `index`). The
  age group, round and team lines held (35.5, 64.0 and 20.6 KB). No existing line moved.
- **First-load JS.** The hub, the age group, round and day pages: 470.4 KB, unchanged. The team page 470.4 → 473.2 KB (the
  Follow button's chunk) and the followed teams' page 472.4 KB (the pruning piece and the hook's shared chunk); no other
  route loads them. The head script is 491 B on every page.
- **After the second review, not yet built.** Measured from the components over the committed file (not a build): the
  followed teams' stylesheet 25,961 → 52,316 B, its page body 214,303 → 244,214 B raw and 13,458 → 15,054 B gzip
  (level 9); the largest day's stylesheet 32,260 → 42,740 B and its page body 617,944 → 637,032 B raw, 31,926 →
  32,136 B gzip; the hub's sheet 78 → 142 B; the head script 491 → 504 B. A built page carries its stylesheet and its
  marks twice (the HTML and the RSC payload, where every quote is escaped), so the built followed teams' page should be
  about 49,300 B gzip (48.1 KB; about 690,000 B raw) against its line of 60,222 B (58.8 KB), and the largest day about
  96,000 B gzip (93.8 KB; about 1,900,000 B raw) against 108,400 B (105.9 KB). To be measured by the next build.
- **The Worker** (gzip, level 9): 2,850.5 KB against its line of 3,166,451 B (3,092.2 KB); its bundle holds none of the
  event file's strings.
- **The other builds.** Field hockey and soccer, each built from this tree and from that tree (16,668 and 16,657 files
  for field hockey, 14,817 and 14,806 for soccer): every HTML page, RSC payload, stylesheet and client chunk is byte for
  byte the same once the random build id is taken out (compared, not assumed: 0 HTML, 0 CSS, 0 RSC and no static chunk
  differ). What differs is 45 server modules and 11 new files, the new routes' own (the day route's two files and the
  followed teams' route, whose page is a 404 in those builds, as the hub's is). The comparison is of the two builds'
  `.next` trees. The Tailwind stylesheet was also compiled directly from both source trees, documents included (the
  scanner reads every `.md` file): 102,874 B and the same SHA-1 for that tree and this one, so no sentence of any
  document of this item makes a class. (The first version of this item wrote one class name with a `!` before it in two
  documents and a test helper, which made every build's stylesheet one rule longer.)

### 41.11 The club page as the league's club page (item 6, 2026-12-12)

The event has no club pages: a team page's club link leads to `/clubs/<slug>`, which lists the club's teams once a season by age group, with their standings, their next day of play from the days
their own pages list (none from a hidden round) and the stamp, and its players under their teams (§17.7). A team's
players on the club page and on the team's page are one list (`teamSeasonPlayers`), and its name one title (`teamTitle`). `checkLeaguePages`
counts the club pages among the league pages that must hold their data (521 on the 2025-26 file: 473 and 48 club pages).

### 41.12 Standings best first where the NCVA gives no points (2026-12-13)

The NCVA's place is a ranking only where its lines carry league points. In the 2026 file, the 13s to 16s and the 18/17
League have league rounds, and their lines are in points order, place 1 to the last, with no total under one below it.
The 17 and 18 Championship have no league round: every total is 0, and the NCVA lists the teams in the order of the
first round's pools, which were filled in a zig-zag of seeds (Pool 1 holds seeds 1, 24 and 25, Pool 2 holds 2, 23 and 26,
and so on). Its "place 2" in the 18s was Lakas 18 Power, 24th in all three rounds, and the winner of the final brackets,
UVA 18 Matt, was its 13th. Printed as given, that order read as a ranking and was none.

- **The rule** (`orderStandings`, src/domain/club-season/club-season.ts). Where any line carries a league point (a non-zero total
  or a round's score, the test the Score column already used), the lines keep the NCVA's order and places. Where none
  does, the lines are ordered by each team's finish in the last round it has one in. An age group's finishes are on one
  scale: the 18 Championship's Round 3 places its four Championship brackets 1 to 36 and its Challenger brackets 37 to
  55, so a last finish ranks a team against every other. On a tie, the finish in the later round ranks first, then
  the finish in the round before, and so on. Lines still tied keep the file's order and share a place (1, 2, 2, 4). A
  line with no finish goes last with no place. Each place is then the order's own, not the file's. Every finish and
  score is still as given, and no points total is computed.
- **Everywhere at once.** The index (`leagueOf`) holds the ordered lines, so the age group page, a team's standing
  line, the club page's lines and the hub's top three (`standingsTop`) all read one order and one set of places.
  `teamSeason` reads a team's line from the index, not the file.
- **The page says whose order it is.** A points age group keeps its note and caption ("in the NCVA’s order"). A
  last-finish age group's note says that the NCVA gives no points and its own list follows the first round's pools,
  that the order is the site's, by each team's finish in the last round it played, and which round that is ("Round 3
  for all but one team" in the 17s, where Apex 17 played Round 1 only and its 50th there places it). The caption
  says the same, and the team page's line reads "Place 1 of 55, by finish in the last round played".
- **The 2026 result.** 18 Championship: UVA 18 Matt, Academy West 18 National, Vision 18 Blue. 17 Championship:
  Vision 17 Gold, Absolute 17 Black, VVA 17-Wiechmann. In both, the places run 1 to the last with no gap or tie
  (tests/data/ncva-club-season-data.test.ts).

## 42. Launch: the NCVA league's refresh and the club season's scope text (2026-12-12)

docs/MULTI-SPORT.md, "Club volleyball on the volleyball build", item 8. The 2027 Power League (TM2Sign event 2585) in the
registry with no file yet, `update-data-ncva.yml` to read it twice a day, and the text that says the volleyball build also
follows the club season. On 2026-12-12 the event's results were not public (DATA-SOURCES §1.18), so nothing here has
read a 2027 match yet: the workflow lands first, and its first run after the NCVA turns the results on is the first fetch.
Every decision below not attributed to the plan was decided in building item 8. README, "The NCVA league refresh", is the
operator's page.

### 42.1 A registered event with no file

- `src/domain/club-season/ncva-events.ts` holds `power-league` `current` (event 2585, `NCVA_SLOT_AGES.current`: 14s to 18s) beside the
  archive entry (2136). Its file, `ncva-power-league-2026-27.json`, is named by `seasonFileNames` as every event file is,
  and is **not committed**: a file written before the results are public would be empty or, worse, hold results the NCVA
  has not published.
- **A current entry may have no file; an archive one may not** (`ncvaFileMayBeAbsent`). The loader skips a missing
  current file, so the hub, the league pages, the sitemap and the join show the archive alone, exactly as before the
  entry; a missing archive file, or a missing `data/volleyball/`, still throws at build time. The tests that walk the
  registry (`tests/data/ncva-file.test.ts`, `tests/architecture/season-names.test.ts`) allow the one and still fail the other.
- **The fetch reads the current entries by default** (no `--event`), never an archive one: the finished league does
  not change, and re-reading its 286 pages twice a day would cost TM2Sign requests and the run five minutes for nothing.
  `--event power-league --season archive` still reads it by hand; `--rejoin` with no `--event` re-joins every file.
- **The flag on with no age group listed** (the NCVA can turn the results on before posting the 14s to 18s) writes
  nothing when no file is committed (`no-age-groups`, exit 0, two requests) instead of failing every run; with a file
  committed, an age group gone is still an error.

### 42.2 The workflow's lines, its window and its branch

- **Two fixed lines**, `20 13 * 1-5,12 *` and `20 7 * 1-5,12 *` (the plan's 13:20 and 07:20 UTC): 5:20 AM and 11:20 PM
  Pacific standard time, an hour later from Mar 14. The night line follows a league day's last match (near 10 PM); both
  are clear of the shared `update-data` group's hours and of every other workflow's cron hours, and neither is on :00.
- **The window is a job, not a note.** The month field runs December to May in any year, so a `window` job with nothing
  checked out compares the run's start with `NCVA_READ_BEFORE: '2027-05-24T12:00:00Z'` and skips the refresh job (its
  checkout included) from then on: May 24's 07:20 run, the night read of May 23 (the league's last day), still reads, even
  started up to 4 h 40 min late; its 13:20 run and every one after read nothing until a person turns the registry and the
  date over for the next league, and each says so: a `::warning` ("NCVA league window passed") and a paragraph in the
  run's summary, so a forgotten turnover is seen (corrected after review). A malformed clock fails the job rather than
  reading. `tests/operations/workflows.test.ts` runs the step for every firing
  from Dec 12, 2026 to Jun 1, 2028, and takes the last day from event 2585's captured `event_dates`.
- **The default branch only.** The `window` job's condition is `github.event_name == 'schedule' || github.ref_name ==
  github.event.repository.default_branch`: a schedule fires only on the default branch, and a manual run (no inputs) on
  another branch skips both jobs, so no other branch gains an NCVA commit and the issue is written only from `main`. On
  a fork, GitHub leaves scheduled workflows off by default, but a manual run on the fork's default branch runs and reads
  TM2Sign under this site's User-Agent. No repository-name guard stops it (decided in building item 8, as the other
  workflows have none: a guard on the name would stop the refresh silently if the repository were renamed or
  transferred).
- **Its own concurrency group**, `update-data-ncva`, never cancelled in progress, shared with no other workflow: the
  shared `update-data` group is busy at the hours a league day starts and ends, and GitHub keeps only one pending run per
  group.
- **Permissions** `contents: write` and `issues: write` for the refresh job, none (`permissions: {}`) for the `window`
  job, and no secret. The actions are pinned exactly as every other
  workflow pins them (the test holds them equal).

### 42.3 What a run commits, and who hears of it

- **One decision script**, `scripts/refresh/ncva-refresh.sh`, from the fetch's `--status` file (ids, outcomes and counts;
  JSON), its exit code and `git status`, never from its log, which holds the source's names: `failed`, `refused`,
  `private`, `no-age-groups`, `unchanged`, `written`, `flag-off`, `withdrawn` or `held`. Each event file is decided from
  the status; the exit code must be the one the status calls for (1 with a refusal, else 3 with a flag turned off, else
  0), or the run is `failed`. What changed in the work tree must be exactly what the status says was written, or the run
  is `failed`. `private` needs at least one event read and every outcome `private`;
  no event read, or an outcome the script does not know, is `failed` with that reason, never a clear (corrected after
  review).
- **A file is written only when a fact of the file changed.** The fetch compares content keys (`ncvaContentKey`:
  everything but `fetchedAt`, so a fact no page shows, such as a court or a label, counts too) and writes whole or not at
  all, so a read that changes only its time leaves the bytes as committed and git sees no change; there is nothing to
  commit. Tested at both layers: the fetch (a replayed read with a new `--fetched-at` leaves the file byte for byte, one
  changed score writes it) and the script (a stand-in fetch that writes nothing commits nothing).
- **The "as of" time is the last change's, not the last read's.** `fetchedAt` moves only with a write, so between writes
  the file says when its facts last changed. Every page that words something relative to the file's time ("as of", a
  round "in progress", a day "today") must stay true for as long as no fact changes: it may say what was so at that time,
  never what a reader should take to be so now.
- **The gate** (`scripts/refresh/ncva-gate.sh`) is the whole suite (`pnpm test`) and then the volleyball Worker with ci's four
  checks, under ci's commands and env (`SCVAL_SPORT=volleyball`: `pnpm build:cloudflare`, `assert:vinext --cloudflare`,
  `assert:budgets --vinext`, `assert:copy --vinext`, `assert:text-runs --vinext`), on exactly the tree to be committed,
  and nothing more: it does not run the typecheck, the lint, smoke or axe, so it is not all that ci would have caught (the gate's build was `next build` until 2026-12-14). A failure or a timeout holds the file. After a rebase that moved the base, the push runs the same gate
  again, once a run (decided in the second review: at most one re-gate), after `pnpm install --frozen-lockfile` when the
  rebase changed `package.json` or `pnpm-lock.yaml` (a failed install holds like a failed gate); a failure, or a base
  that moves again after that gate, pushes nothing (`held`) but a withdrawal (below). One bound each, set once in the
  workflow: `SUITE_TIMEOUT` 25 minutes (ci's test job has 20) and `BUILD_TIMEOUT` 25 minutes. The refresh step's
  timeout (130 minutes) fits the fetch and two gates, the push step's (70) one install of 10 minutes and one gate, each
  bound with its 30-second kill window; a test ties them together and holds the push script to one gate call. Not
  gated: the typecheck, the lint, the smoke test and axe, which only ci runs and a pushed commit does not start; a failed deploy shows as the Workers Builds check on the commit. The gate's build is a departure from the plan, which named the suite alone
  (docs/MULTI-SPORT.md item 8, for the owner to confirm).
- **What the NCVA withdraws leaves the site on the next build, and only the withdrawal skips the gate** (narrowed in the
  second review). An event file `written` with a flag turned off is a withdrawal; the fetch also writes its withdrawal
  alone (`withdrawalOnly` in `src/ingest/ncva/ncva-event.ts`: the committed file with only the flags that turned off turned
  off and `withholdResults`, the one rule that shapes every file under its flags, applied; a flag turned on stays off
  there, and the time stays the committed file's). A whole read the gate passes is committed (`flag-off`). Otherwise
  every other event file is put back, the withdrawal alone is gated and reported, and it is committed whatever that
  says (`withdrawn`); new scores, teams and unmapped clubs of the read wait for the next run's gate. Another event's
  refused read holds nothing back but its own. After a rebase, a failed gate or a base that moved again sends the
  withdrawal alone (the push rewrites a `flag-off` commit to it) with no further gate, the push's state `withdrawn`,
  unless a withdrawal's event file changed on the branch during the run (the withdrawal alone, built from the file as
  checked out, would undo that change) or a step of the rewrite failed: then nothing is pushed (`held`; corrected in
  the pull request's review). The
  flag is a strict boolean in the source's schema, so a failed, empty, cut, 5xx or unparsable answer fails the read and
  is never a withdrawal. The data tests run
  over the archive reshaped to its event flag off, to one round hidden and to an early file with its event flag off
  (`tests/data/ncva-club-season-data.test.ts`), so a page assertion that fails on such a file fails in ci first.
- **The retried push** is festival's: pull with rebase, three tries, a failed rebase undone, a wait between tries, never
  a force; `scripts/refresh/ncva-push.sh`. A rebase that dropped the commit because the branch already held it counts as
  pushed. A rebase that conflicts (a person committed the event file during the run) is not retried: nothing is pushed,
  the branch's file stands and the next run reads again on top of it (`conflict`).
- **Green with an issue, red only when nobody would otherwise hear.** A failed or refused fetch, a held file, a flag
  turned off in this run, a flag on with no age group and a push held or conflicted all end the run green and open (or
  edit, or reopen) the one issue, "NCVA league refresh" (`scripts/refresh/ncva-refresh-issue.sh`). A round that was never public
  opens nothing; the summary lists it. Only an issue the workflow's own identity opened is written (`gh` gives the bot's
  login as `app/github-actions`; `github-actions` and `github-actions[bot]` are taken too), and every `gh` call names the
  repository (`GH_REPO`). The issue's kind is the last marker in its body (`<!--` in the fenced reason is broken first):
  the same kind edits the body, another kind also comments (a comment notifies, an edit does not), a clear run closes it
  with a comment, and a closed issue stays closed while the kind it was closed on repeats with no clear run between; a
  clear run marks a closed issue `clear` (an edit), so a later finding of any kind reopens it. The new kind's marker is
  written last, after the reopen and the comment, so a failed reopen or comment is tried again by the next run (a
  comment can then be posted twice). The issue hears the gate
  on the whole read, on the withdrawal alone and after the rebase, and says "the branch may be red" when a withdrawal
  went out past any of them that failed, unless a re-gate after the rebase passed on the tree pushed. The run ends red when the decision step did not finish, the
  commit failed, the push failed three times, or the issue could not be written.
- **Untrusted text.** The fetch log and the reason go to the summary and the issue only through
  `scripts/refresh/fenced-block.sh`; every log printed to the run's log (the fetch's, the suite's, the build's) is between
  `::stop-commands::<token>` and `::<token>::`, a token read from `/dev/urandom` each time, so no line of the source can
  act as a workflow command; the fetch strips control characters and line breaks from every name it logs and prints no
  workflow command. The run's one annotation is a `::warning` that `scripts/refresh/ncva-refresh.sh` prints after the fetch's
  stopped log, built from the status: event ids and counts, each checked as digits (an annotation printed inside the
  stopped log would never be processed). `runCli`'s `FAILED: <message>` line (`scripts/lib/cli.ts`) carries the source's text
  unsanitized and is safe only because the log is printed inside the stop-commands block and fenced in the issue. The
  commit message is the Pacific day (five hours before the instant the `window` job judged, never the commit step's own
  clock, so the night read is dated the league day it follows after daylight time starts, however long the gate took), "a fact of the file changed" and the counts ("data: refresh NCVA <day> · a fact of the file changed · power-league 2026-27: <scored> of <matches> matches
  scored"); no `${{ }}` expression appears in any `run:` block (each value reaches the shell as an environment variable;
  a test checks every run block of the workflow).

### 42.4 The scope and "not affiliated" text (volleyball only)

The plan: "The NCVA, USA Volleyball and TM2Sign join the 'Unofficial, not affiliated' text; the scope note
(`SITE_SCOPE_NOTE`), the site description and /about say the site also follows the club season." On the volleyball
build (`HAS_CLUB_LEAGUE`), from `src/site/metadata/site.ts`:

| Where | Volleyball build |
|---|---|
| Footer (`SOURCE_LINE`) | "Scores come from MaxPreps and SI.com, club results from the NCVA on TM2Sign. This is an unofficial site, not affiliated with any school, league, CIF section, the NCVA, USA Volleyball or TM2Sign." |
| Disclaimer (`DisclaimerProse`, /about#not-affiliated) | "… CIF-CCS, MaxPreps, SI, the NCVA, USA Volleyball or TM2Sign. Records are computed …" |
| /about's "In full" | "… MaxPreps, Sports Illustrated, the Northern California Volleyball Association (NCVA), USA Volleyball and TM2Sign; none of them endorses or operates this site. All team names, colors and marks belong to their respective schools and clubs. … On the club season pages, the NCVA’s own results and standings are the source of truth for anything that matters competitively." |
| Scope note (`SITE_SCOPE_NOTE`, footer and /about#sources) | "… Other teams appear only as opponents. The club season pages follow the NCVA’s Girls Power League: last season’s results, and this season’s once the NCVA makes them public." |
| Description (`SITE_DESCRIPTION`: meta, manifest, structured data) | "… (CCS). Also the club season, the NCVA’s Girls Power League. Built from MaxPreps and the NCVA’s results on TM2Sign; unofficial." |

- The bodies are one list (`CLUB_SEASON_BODIES`), empty on every other build. `DisclaimerProse` and
  `NotAffiliatedSection` render their old JSX unchanged when the list is empty and a club variant when it is not, so
  every other build's markup is byte for byte what it was (a rewritten JSX shifts React's text-node markers even where
  the words agree); `tests/site/features/about/club-scope-text.test.ts` pins every other build's five texts, as strings and as
  `renderToString` markup, against `tests/fixtures/club-scope-text-before.json` (taken before this item), and the volleyball
  wording.
- Every volleyball text holds whatever the month: the description promises no cadence ("Built from", not "Rebuilt twice
  daily": the league is read only in its window), the scope promises no "in full", the footer's list has one "or", and
  /about gives the marks to "schools and clubs", since club names appear on the club pages (corrected after review).
- The scope sentence follows the schools' "Other teams appear only as opponents.", which still ends the schools' part,
  and promises no more than the files hold: last season's league is the committed archive, this season's waits on the
  NCVA. It names no age group, so it never needs changing when the registry's ages do.

### 42.5 Not built

- 8b, the volleyball Worker deployed from GitHub Actions: the commit is still the deploy through Workers Builds.
- The tournaments, the Premier League, the day read, the frequent lines, "Live", and any change to
  `update-data-sport.yml` ("Order of work", step 5).

## 43. The full roster on a club team's page (volleyball, 2026-12-13)

The owner's decision of 2026-12-13: "For the club volleyball season, let's list the full roster, not just the players
that are associated with high schools we cover. If we know the player's high school list it (in the same way we list
the club for high school players) but show all players on all teams." It reverses, on one page of one build, §17.2's
"only rows on the tracked rosters are named" and §41.4's "never called the team's roster", and the kept copy of the
league's rosters, which was "never rendered", is now read by the build.

### 43.1 What the page shows

- **The section** is the team page's last, headed "Roster" (it was "Players from tracked high school rosters"; its
  id is still `players`), with the count of the list and, when any row has one, how many have a high school listed
  ("12 players · 3 with a high school listed").
- **Every player the NCVA's league roster of the team names**, by the two names the roster gives, as it spells them
  (spaces collapsed; no recasing: the names are the source's, as a team's name is, §17.7), with her jersey number on
  that roster (since the same day's second decision, §43.5), and nothing else: no link, no school, no grade, no class,
  no position. The kept copy holds none of those for a player (`tests/store/clubs/league-rosters.test.ts` holds it to the two
  names and the number).
- **A player whose high school is known** is shown as the page always showed her: by her high school roster's
  spelling, with the school (its face and name, linking her row on the school's team page), JV, the grade and her
  position on the school's roster where the row has them (the position since §43.5), "Listed with <club>" when the
  tie's club differs, the tie's status and its sources (§41.4). Her high
  school is known when a club tie of a player on this site's varsity rosters or JV lists cites one of the team's
  league-roster rows: the same join as before (`joinClubTeams`), never a match on a name made by the page. She takes
  the place of the roster row that is hers: the first row, not yet taken, of a name her tie says the roster lists her
  under (the source's `rosterName`, else her row's name; by `nameKey`), so she is never listed twice. A tracked player
  the roster does not list under any such name (the roster changed since the tie was made; the weekly roster check
  reports it for a person to move) is listed all the same, as she was, until the tie is moved.
- **Order.** By last name, then name; a tracked player by her high school row's name, among the others.
- **The note above the list** says when the roster was read and from where ("Roster as of Dec 11, 2026, from the
  NCVA’s team roster on TM2Sign."; the copy's `fetchedAt` as a Pacific day), that a high school is shown only for a
  player on the tracked rosters whose club listing cites the roster, with the public pages behind it (or that no
  tracked player is linked to the team), and that "a player with no school listed may still play for one, here or
  elsewhere": the absence of a school is never a statement about the player.
- **A carried roster** (§17.7's weekly check; the owner's decision of 2026-12-12: a roster the source emptied keeps
  the players it last listed) says so in place of the stamp: "Roster as the NCVA’s team roster on TM2Sign last listed
  it, on Nov 27, 2026; on Dec 11, 2026 it listed no player."
- **Empty states.** "The NCVA’s roster of this team lists no player." for a roster the copy holds with nobody on it;
  "This site has no copy of the NCVA’s roster of this team, so its players are not listed." for a team none of whose
  rows has a roster in the copy (a team entered with no USAV code, whose roster the source answers empty; six of the
  2025-26 file's team pages); and, where such a team has tracked players, they are listed under "This site has no
  copy of the NCVA’s roster of this team: only players linked to it are listed."
- **The club page is unchanged** (§17.7): each team's entry counts and lists the tracked players only, name and
  school, and links the team's page, where the roster is. `/clubs/<slug>`'s "only players on the tracked rosters are
  named here" is still true of that page. No other page names a player of a league roster: not the age group, round
  or day pages, the hub, a school's page or `/recruiting`.
- **Metadata.** The title and description name no player, as before, and are unchanged.
- **/about** (volleyball build only, `HAS_CLUB_LEAGUE`): "Only players already on these rosters are named" gains
  "One kind of page names more: a club team’s page in the NCVA league lists the team’s roster as the NCVA publishes it,
  by name and jersey number alone, with a high school only for a player on these rosters."; "How players are matched to
  clubs" says the same of "They are not named here", and that a high school comes "with her grade and position where its
  roster gives them". Every other build's text is as it was.

### 43.2 Where the roster comes from

- **The kept copy**, `data/volleyball/club-rosters.json` (`pnpm fetch-club-rosters:volleyball`, DATA-SOURCES §1.17),
  read by one module, `src/store/clubs/league-rosters.ts`, at build time with `node:fs`, never imported, exactly as the
  event files are (§41.5, `src/store/club-season/ncva.ts`): the 1.8 MB file is in no bundle and no Worker, and the reader gives
  nothing outside the volleyball build or on the Worker. It parses only what the page prints or needs to find a
  roster: a team's league and address, its players' two names and number, the rows of the same roster, and the day a carried
  roster was last listed. No other module of a build names the file (`tests/scripts/moved-club-ties.test.ts`, "the kept
  roster copy reaches a build through one reader only").
- **The key** is the tie join's: a kept team is a team row of the event's feed (the row id in its roster's address),
  and a team of an event file keeps every row id it is entered under, so any of its rows finds its roster, in the
  club season the copy's league is for (`leagues[].clubSeason`). A team in two events of a season has the union.
- **What the fetch keeps for the pages** (changed with this decision). It kept only the age groups that can hold a
  player in high school this season; it now also keeps any age group the league's event file keeps
  (`src/domain/club-season/ncva-events.ts` `ages`, by the event's id): the 2026 league's 18s, 53 teams, 52 listing players, 618
  players. They were kept with no class (`classYears: []`), never compared; later the same day (owner's decision)
  they took the classes of 2027 and 2028, the players who played up on them, since their own classes have
  graduated (README, "Club rosters in the other sports"). And the row that
  is read for a team entered under two codes names the other row (`sameRoster`), so the second code's page finds the
  one roster (Danville 13 Mikey, row 258110). The 53 rosters were read on 2026-12-13 and added to the read of
  2026-12-12; nothing else of the copy changed.
- **Measured, 2025-26 file and the copy of 2026-12-13:** 422 team pages; 416 with a roster in the copy; 413 listing
  players, 5,011 rows in all, 502 of them tracked players, each of whom took a roster row (none is listed beside her
  own roster row); 9 with no player (6 with no roster in the copy, 3 whose roster lists nobody).
- **Teams with no page** are unchanged: a team whose club has no record in the clubs file has no season page (§41.1),
  so its roster is shown nowhere (232 teams of 49 clubs on the 2025-26 file). Listing those needs their clubs'
  records, which are researched by hand.

### 43.3 What still holds, and what does not

- Holds: no coach, official, staff member or work assignment is shown, and the copy keeps no staff; a source's quote,
  a tie's `basis` and `confidence` are never rendered; metadata names no player; no link label is read from a path;
  no source is social media; a tracked player is named by her high school roster's spelling.
- No longer holds, on a volleyball club team's season page only: "only rows on the tracked rosters are named". A
  player on no tracked roster is named there, by the name the NCVA publishes on its public team roster, with her
  jersey number there (§43.5).
- The other sports' kept copies (soccer, basketball, field hockey) are still never rendered and read by no build: the
  reader names the volleyball copy alone, and the test above fails on any other.

### 43.4 Refresh and gates

- The copy is refreshed by the weekly roster check (`update-club-rosters-volleyball.yml`, mid December to February),
  whose commit now changes the team pages' rosters; a push to `main` that changes `data/volleyball/` already builds
  the volleyball Worker (the build watch paths). That workflow's gate is the whole suite, not the build: the suite
  renders every team page with its roster from the committed files (`tests/site/features/club-season/club-team-roster.test.ts`,
  `tests/site/features/club-season/club-league.test.ts`, which also runs the volleyball copy rule over each page), and the build's own
  checks (budgets, `assert:copy`, `assert:text-runs`) run on the next pull request or push that starts ci. Not
  added: the build as a gate of the weekly commit (the NCVA refresh has one, §42.3).
- `tests/store/clubs/league-rosters.test.ts` holds the reader; `tests/site/features/club-season/club-team-roster.test.ts` every team page's roster
  (each roster player once, a tracked player in her row's place, a number and a name alone for any other, the count, the stamp
  and the empty states, the club page's lists unchanged) and the merge on rosters built in memory;
  `tests/scripts/fetch-club-rosters-ncva.test.ts` the fetch's new rows.
- The team page grows by its roster: a dozen short list items. Its weight line and the gates' samples are unchanged.

### 43.5 Jersey numbers, and a tracked player's high school position (2026-12-13, the second decision)

The owner asked the same day, "Is there a way to get the positions in the roster?" The NCVA's roster gives none: a
player there is `first_name`, `last_name` and `uniform_number` (one live roster read to confirm; the roster's only
`position` is a staff member's role). What was offered: the position on her high school roster for a player already
linked to a school, and the jersey number for every player. The owner: "Yes, add the high school position and the
jersey number too."

- **The jersey number** is the league roster's own, kept in the copy as a player's `number` (an integer; the
  fetch's `normalizeRoster` reads `uniform_number`, and the copy's contract allows `number` on a TM2Sign roster
  alone). It is printed before the name as a school's roster prints one (`JerseyNumber`: read aloud as "Number 7",
  copied with a space), in a column that is dropped when no row of the list has a number; a row with none in a list
  that has them is a dash read as "No number listed". A tracked player has the number of the roster row she takes:
  the club's, never her high school number, and none when the roster does not list her. The note above the list
  says "Numbers are that roster’s."
- **Where the numbers came from.** Each roster of the copy that lists players was read again on 2026-12-13 under a
  generic client name (712 rosters, 1.2 s apart, no 403 or 429), and each number was added to the kept player
  of the same two names: 8,456 of the copy's 8,490 players (every one of the 712 rosters listed the same
  players in the same order as the kept read; the numbers run from 1 to 99, none twice on a roster). Nothing else of
  the copy changed, and `fetchedAt` is still the read of 2026-12-12; the three carried rosters list nobody at the
  source, so their 34 players keep no number. The weekly read writes every number again.
- **Her high school position** is the position on her row of this site (MaxPreps' codes or the school list's
  words, as the school's team page prints it: `rowPositionWords`), after her grade on the line that starts with her
  school: "Archbishop Mitty · Junior · Outside hitter". The note says the grade and position are "on that school’s
  roster": it is where she plays for her school, which the club team may not share. 420 of the 502 tracked players
  on the 2025-26 file's team pages have one. No position is shown for any other player: no source read here gives
  one.
- **Not done.** A club position for every player. The sources that have one are each club's own roster page and
  SportsRecruits team pages: one source a club, uneven, and joined to a league roster by name alone for some 4,500
  players on no tracked roster. Not looked into further.
- **Tests.** `tests/ingest/sources/tm2sign/normalize.test.ts` (the roster read), `tests/scripts/fetch-club-rosters-ncva.test.ts` (a kept player is
  two names and a number, by the roster's own), `tests/store/clubs/league-rosters.test.ts` (the reader, and the committed copy's
  player keys), `tests/site/features/club-season/club-team-roster.test.ts` (each page's numbers are its roster's, a tracked player's her
  row's; her school position among her facts; the merge in memory).

### 43.6 Jersey order, no evidence on the roster, recruiting pages and commitments (2026-12-13, the third decision)

The owner, the same day: "for the club rosters let's make them more similar to the school rosters. Order them by
jersey number, not name. Also, I don't really want to see a bunch of evidence for the school link on the roster.
What I do want to see is any recruiting pages, even for the players who aren't linked to our schools", then "I want
to see recruiting pages and commits."

- **Order.** By jersey number, the smaller first, as a school's roster is; a row with no number (a tracked player the
  roster does not list, or a roster with no numbers) comes after every numbered one; rows of one number, or of none,
  by last name and name. The row is a school roster's: number, name in medium weight, then the lines under it.
- **No evidence on the roster.** A tracked player's line is her school (the link to her row there), her grade and her
  position on that school's roster, and nothing about how she was tied to it: the tie's status ("Current, 2025-26
  season") and its "Sources:" line are gone from this page. They are still on the club's page, which lists every
  tie with its sources, and the note above the list links it ("the club’s page lists the public pages behind each
  link"). `TeamPlayerView` keeps `status` and `sources` for the join's tests; the page prints neither.
- **A tracked player's recruiting.** Under her school line, what her school's roster shows under her name, by the
  same two calls (`profileLinks(p.profiles)` and `playerCommitLine`): "Committed: Stanford" linking her row on
  /commits, then her own profiles ("NCSA profile", "SportsRecruits profile", "Hudl profile"). 351 of the 529 tracked
  rows on the team pages show a profile, 10 a commitment.
- **Any other player's recruiting** (the part that names more than before). A player of no tracked roster shows her
  own public SportsRecruits profile and the college that profile says she has committed to, where her club's public
  player list leads to them. This is the owner's decision, against §43.1's "a name and nothing more": the profile is
  one the player or her family published for college coaches to find.
  - *The source.* A club on SportsRecruits can publish a player list (the page it embeds on its own site): its teams,
    each player's name and graduating class, and a link to her profile. SportsRecruits' public club index (2,512
    clubs) was searched for the 63 clubs with a record on the league rosters; 687 club pages whose address looked
    like a volleyball club's were read once each to find them by website. Five lists are an NCVA club's and name its
    league players: Academy, City Beach, Lakas, Marin and SF Elite (464 players listed). The other clubs publish no
    list there. Fusion has one but no team on the kept league rosters; SF Elite's second list names none of its
    league players; three lists are same-named clubs in other states.
  - *The rule* (`src/store/clubs/club-recruiting.ts`): the list is the team's club's; it names the player exactly as the
    league roster does (case, accents and punctuation aside); it has no other player of that name; and her class is
    one the team's age group admits (no older than its oldest age allows, at most two classes younger than its
    youngest: playing up, never down). A tracked player's row is never looked up there.
  - *The file*, `data/volleyball/club-recruiting.json` (`pnpm fetch-club-recruiting:volleyball`): per kept player her
    name and class as the list gives them, her profile's address, and the college of her profile's "Committed to"
    line. A list player is kept only when her name is on one team of the club a season (a name on two may be two
    girls), and when her own profile gives the same class (a row with no class takes her profile's). No photo,
    position, height, school, town or contact is copied. Read on 2026-12-13 under a plain browser's client name, a
    second apart: 235 players kept, 6 of them with a commitment; 204 lines on the team pages show a profile.
    Read at build time by the one reader, never imported, so nothing of it is in the Worker.
  - *What it does not reach.* NCSA and Hudl publish no club lists, so a page there is known only for a tracked
    player, found by a person. Clubs' own "college commitments" pages were not gathered. A commitment here is the
    college's name as the profile writes it, plain text: a player of no tracked roster has no row on /commits.
- **The note** above the list says what a recruiting page and a commitment are when any row shows one ("A recruiting
  page is the player’s own public profile, and a commitment is one a public page reports.").
- **Tests.** `tests/site/features/club-season/club-team-roster.test.ts` (every page: jersey order; no status and no "Sources:"; a tracked
  row's pages and commitment are her school roster's; any other row's are the rule's and nothing else; the merge in
  memory), `tests/store/clubs/club-recruiting.test.ts` (the rule, the contract, the committed file held to what a read would
  keep today, the one reader), `tests/ingest/sources/sportsrecruits-club.test.ts` (the list, the profile line, the selection).

### 43.7 Names typed in capitals or with none (2026-12-13)

The owner: "I also see a number of players' names with all caps or all lower case. Use the same rules we use for
normalizing names on club players' names." The rule is `src/domain/names/confirmed-spellings.ts` (`recaseNameParts`, by which a
MaxPreps roster's names are read): the roster read (`normalizeRoster`) now applies it, so the kept copy holds the
recased names, and the copy was rewritten by the same function without a new read (235 of 8,490 players: "MURIEL
HARRIS" is "Muriel Harris", "hannah wu" is "Hannah Wu", "Adalynn Mckinney" is "Adalynn McKinney"). A compare reads
names without case (`nameKey`), so no tie changed. Two gaps the club rosters showed were closed in the shared rule,
for every roster it reads: a two-letter word typed in capitals beside a shouted one ("KATHERINE VU", "Jessy DE
CASTRO"; the first name's first word is kept, so "AJ SMITH" is "AJ Smith"), and a first or last name of one word
with no capital beside a cased one ("abigail Johnson", "Addie sanford"). Left as typed: a lowercase word within a
longer name ("Giada De ranieri", "Kylie marie Martinez Morales": the rule takes it for a particle), capitals inside
a word ("MaKenzie", "YiFei") and nicknames in quotes or parentheses.

### 43.8 Links the roster's other forms of a name were hiding (2026-12-13)

The owner: "Regina Stella Broshear should be linked with Mitty where she's listed as just Stella Broshear", then
"Check if any other players are missing a link." Her Vision tie now cites Vision 16 Gold's 2025-26 league roster
(`rosterName` "Regina Stella Broshear"), so she is on that team's page with her school. `isAnotherFormOf` learned
the two forms the check turned up: a middle name gone by (three words and their last two) and a second surname left
out (three words and their first two); the nickname table gained "Brie" for Gabrielle and "Iuliia" for Julia.
`pnpm compare-club-rosters:volleyball` then lists no match left uncited. A looser sweep of the kept copy (a shared
surname with first names close, or one name's words within the other) gave 35 pairs; three are plainly one player
and are linked: Brie Eisenberg (Sacred Heart Prep; "Gabrielle Eisenberg" on Academy West 16 National, a source added
to her Academy tie), Marlenne Monge (Independence; "Marlenne Monge Caceres" on UVAC Urban Volleyball 16 Andrew) and
Julia Koksheneva (Leigh; "Iuliia Koksheneva" on Stingray 15 Black). Three more were likely and left for the owner's
word, which was "Go ahead and link": Eve Dixon (Palo Alto) and "Genevieve Dixon" of Red Rock 15 Devin HYBRID; Bella
Herrera (Saint Francis JV) and "Issabella Herrera" of MVVC G 15 Red; Devin Caditan (Piedmont Hills, class of 2027)
and "Devynn Caditan" of Tropical Touch's 2025-26 18s. Each is a new tie on the roster alone (medium, current for
2025-26), resting on the owner's word, and the nickname table gained the three forms. The rest read as other people
(sisters, common names, clubs far away) or were already ruled on.

**The 2026 league's 18s.** The same day the kept copy's 2026 18s were first compared with the high school rosters, on
the classes of 2027 and 2028 who played up on them (§43.2), and the 19 matches the comparison then reported were tied
in a change of their own (the file's note "Ties on the 2026 18s rosters, 2026-12-13"), with Maia Wadhwani on the
owner's word. Those 18s team pages show a school for each of them. With those ties and the ones above,
`pnpm compare-club-rosters:volleyball` lists no match left uncited.

## 44. Last season's club results (2026-12-13)

*2026-12-20*: since §58 these pages are under `/tournaments`, and `/club-results` redirects there.

"For the club tournaments, get last year's results, rosters, etc., and make them easy to navigate", including the
small Northern California events (UC Davis 11v11 and the like), not only the ones with pages of their own. Field
hockey only (`src/catalog/sports/current.ts` `clubResults`, `HAS_CLUB_RESULTS`). DATA-SOURCES §1.16c has every source.

### 44.1 What "last year's results" holds

- **One file per finished edition**, `data/field-hockey/past-results/<id>.json` (`src/domain/tournaments/past-results-schema.ts`):
  divisions, each with its teams, the source's pool tables in its order, every game (number, day, time, field, stage,
  sides, score, winner) and the final places a source states. Nothing is computed that the source does not print: a
  table is the organizer's, a place is the organizer's (or one a report states), and a division with only a champion
  has only that.
- **Fourteen editions**: the last edition of every event on the club calendar that published results, and of the
  national events with pages here. National: the 2025 Festival and Shooting Star Thanksgiving, the 2026 Winter Escape,
  Sunshine Showcase, three NIT weekends (U-14, U-16, Richmond) and NCC. Northern California: the 2026 Region 11 RCC
  (Stanford), Infinity Spring Fling, Stanford 6s, NCFHA women's league and BAFHA men's league. Southern California:
  the 2026 Cal Cup, where many Northern California clubs play.
- **The events that published nothing** are listed, not dropped: `data/field-hockey/past-results-missing.json` names
  each (UC Davis 11v11 and 7s, Cal 6s, Bay Area Hawks Cup, Queens of the Turf, Thunderstruck, the SSA Games, USA Gold
  Cup (an edition since §45), Khalsa Cup, 4Goals) with what was looked at, so a reader knows it was looked for and where.
- **No players** (as first built; §45 replaced it the same day). "Rosters" were the teams each club entered, and no file
  held a player, even where an organizer published rosters (the Cal Cup's Super divisions, the NCFHA sheet,
  Roseville's pages).
- **A team is a club's only when a source ties it**: the club's own name on the team, the club's own page, or the
  site's earlier ties (festival-clubs.json, now national-clubs.json, §56). Each edition's `clubNote` says how. Ambiguous names stay untied: HTC
  teams that do not say which coast, "Lightning" outside California. *2026-12-20*: a joint squad of clubs on this site
  has `club` null and its clubs in `joint` (§51.3). Rush Devils' five teams (Region 11 and NCC at U-16 and U-19, the
  Winter Escape's Open) are listed among the local teams as "Joint squad of RUSH and VCRD" and on both clubs' pages.
- **Left out**: the NIT U-10/U-12 weekend and the fifteen NIT qualifiers (no calendar entry, no California team), and
  Roseville's fall 2026 league (this season, and its printed tables contradict its games).
- **Kept elsewhere** (§50): the 2026 Regional Club Championships of Regions 3 to 10, captured as inputs to a national
  club rating into `data/field-hockey/ranking-results/`, which no page reads.

### 44.2 Pages

- **`/club-results`**, the hub, in the Clubs tab's group (RecruitingTabs `clubs`) and the More sheet ("Club
  results"): a jump row, then one section per region (Northern California, Southern California, National events), each
  edition a card with its dates, place, counts, champions, the teams of the clubs on this site with their finish, and
  links to every division and to this year's edition; then "By club" (each club with teams, to its own page's
  section); "No results found"; and how the results were gathered.
- **`/club-results/<edition>`**: the local teams, the divisions with their places, and an About section with the
  notes, the club note and every source with its quote.
- **`/club-results/<edition>/<division>`**: places, the note, the local teams, the pool tables (club teams marked
  `.sx-self`, each row an anchor `#t-<team>`), any team in no table, and every game by day.
- Every route is static (`dynamicParams = false`), in the sitemap, the prerender gate's families and the a11y sample.

### 44.3 Where a reader meets it

- A club's page: "Last season's results" (`#last-season`), each team with its event, division, record and finish.
- The club calendar: an entry's own results ("Results") or its last edition's ("Last year's results"), first in its
  link row.
- `/sunshine`, `/winterescape`, `/festival`, `/shootingstar`: a line to last year's edition.

### 44.4 Built at build time

The edition files are read with node:fs while the pages prerender and never imported (as the NCVA files, §41), so
the Worker carries none of their 3 MB; on the Worker the loader gives nothing and every page is served prerendered.
`tests/data/past-results-file.test.ts` fails on an import of one. TourneyMachine editions are captured by
`pnpm fetch-past-results` (`src/ingest/tournament-captures/past-results-editions.ts` lists them, with sources, club ties, placements a
report gives and the non-competition divisions it skips); the hand-read editions were written from the organizers'
pages, as DATA-SOURCES §1.16c says.

## 45. Club rosters of high school age and older (field hockey, 2026-12-13)

The owner's decision of 2026-12-13, after §44 shipped with no player in it: "Add all of them, including Roseville's, and
add Cal Cup 2025. Don't add U10 and U12. Do change the rule so that we can publish club rosters we find in the high
school age range." It replaces §44.1's "No players" and, for the club results' division pages alone, §17.2's "only
players on the tracked rosters are named" (as §43 did for volleyball's NCVA team pages).

### 45.1 The rule

- **A club team's roster is listed when it was published** by the event's organizer, a club about its own team, or a
  report (a newspaper's lineup), and only **in a division of high school age or older**: open, adult (men's, women's,
  masters', super), U19, U18, U16 and U14. U14 is the youngest, its players in the eighth and ninth grades; the
  owner's own list took Roseville FHC's U-14 roster and left out its U10 and U12 ones. **U12 and younger never**, and a
  division that mixes U12 with older players (Roseville's fall league's U12/U14/U16) counts as U12.
- **A name and a shirt number, nothing else**: the number only where the source prints one (a list's running count is
  not a number); no grade, class year, school, position, photo or contact. The sheet columns and tabs that hold more
  (the NCFHA sign-up tab's emails and phone numbers, its positions and availability) are never read. Team staff on a
  roster page are not players and are not copied.
- **Names as printed.** A "SURNAME Given" listing (Altius) is put in given-name-first order, its letters unchanged;
  anything that does not split that way is kept as printed.
- **No school is matched.** A roster's players are not joined to the tracked high school rosters or to the club ties of
  §17: the division page is the only page that names them, and the title and description name no player.

### 45.2 The data

`src/domain/tournaments/past-results-schema.ts`: a division gains `age` (`PAST_AGES`) and `rosters` (`[{ team, url, players: [{ name,
number }] }]`, strict); the file check refuses a roster in a division whose age is not in `ROSTER_AGES`, or with no age
given, or naming a team twice. Each roster links the page it is printed on (an Altius team page, Roseville's page, the
league's sheet, the report). `tests/data/past-results-file.test.ts` checks that no player key appears outside a roster and
that a U12 roster or an extra field is refused.

What was found and added (722 players):

- **Cal Cup 2026**: the Super Men's and Super Women's rosters on Altius, 18 teams.
- **Cal Cup 2025**, a new edition: Altius's Super Division (M) and (W), games, tables, final standings and 17 rosters;
  and the women's U19 division as the Gilroy Dispatch reported Infinity's title (its six games, the final over VCRD,
  and its 16-player lineup). No other 2025 division's results were found: Playbook lists only 2026's seasons.
- **NCFHA women's spring league 2026**: the sheet's three team tabs, names alone.
- **USA Gold Cup 2026**, a new edition (it leaves the missing list): Roseville FHC's page for its four teams, their
  scheduled games (no scores were ever published) and the Open, U-14 and Women rosters. Its U-12 roster is not listed.
- **Not added**: Roseville FHC's UC Davis 7s rosters (U10 and U12 only) and its fall league's (U8/U10 and a mixed
  U12/U14/U16 division, and the league is not archived, §44.1).

### 45.3 Pages

- **A division page** ends with h2 Rosters (→ h3 per team, `#roster-<key>`, its name linking its row), each with its
  player count, its club and the page it is from, and the players in the source's order in two or three columns. The
  link row above gains "Rosters".
- **An edition page** counts a division's rosters with its teams and games.
- **A club page's** section is now "Recent results" (§44.3; the anchor stays `#last-season`): the archive holds two
  Cal Cups, and each team with a roster links "Roster".
- **The hub's** "How these results were gathered" and **/about**'s club paragraphs say which players are listed.

## 46. The club pages read on a phone (volleyball, 2026-12-13)

The owner walked the club pages on a phone as a parent would and asked for them to be easier to use: a parent could
not get to their own team quickly, and each page read as a full record rather than an answer. This section is that
pass. It changes layout, order and wording; no number, source or rule of §40 to §44 changes, and every sentence about
time is still about the read (§41.9). The other builds' pages are unchanged: every difference sits in a branch on
`HAS_CLUB_LEAGUE` or in a module only the volleyball build renders.

### 46.1 Finding a team

- **A finder for club teams** on `/club-season/your-teams`, under "Teams you follow": h2 "Find a team" (`#find`), a
  search field over every team with a page (422 on the 2025-26 file) by team name, club and age group ("Vision 15").
  Every word of the query has to begin a word of the name or the facts line, so "15" is the 15s and not a team
  numbered 115; accents and punctuation are read as typed without them (`matchTeams`, pure,
  tests/site/features/club-season/club-friendly.test.ts). At most 20 results are drawn; a wider match says how many there are and asks for
  the club or the age.
- **It adds no data to any page.** The page already ships a hidden card per team (§41.8); the finder reads the cards
  from the page at the first keystroke (the name, the address, the facts line, now marked `data-club-facts`, and the
  follow entries), as `PruneFollows` reads them. Each result links the team's page and carries the Follow control, so
  a reader follows from the result; the page's stylesheet then shows the team's card above with no reload.
  `FindClubTeam` is a client module of that route alone, imported in a branch folded on `process.env.SCVAL_SPORT`,
  and the whole finder is `sx-js-only`: with no JavaScript the page says, as before, to follow a team from its page.
- **Where a reader meets it.** The hub's "Your teams" block is now one sentence and a link row: "Your teams" (hidden
  until a team is followed, first in the row) and "Find a club team", for every reader. `/clubs` leads its link row
  with "Find a club team". `/teams`, where the header's search lands and which holds the high school teams only, says
  "High school teams" under its title and links "Looking for a club team? Find a club team".
- **Not built: club teams in the header's search.** The header's field is a form to `/teams?q=`, whose finder filters
  that page's own list and whose client chunk sits within bytes of its budget (§24.6); club teams there would mean a
  second index on every page of every build. The link from `/teams` is the bridge.

### 46.2 The hub leads with what is coming

- **Order**: High school season (still first, §40.2), Your teams, a block per league of the page's own season, the
  season calendar, a block per league of another season, the local clubs. Until 2026-27's file lands, the only league
  is last season's, so the calendar now starts on the first phone screen; before this it began about three screens
  down, under last season's 20 days of play. A league of the page's season keeps its place above the calendar
  (§41.9: its days are the nearest dates on the page).
- **A league block** names the days to look at, then the age groups, then its days of play. A finished league's days
  are one line to open ("Days of play: 20 days", a `<details>`), since they are its record and not what a reader came
  for; a league being played lists them under an h3 as before. The sentence for a league of another season is "These
  are the 2025-26 season’s results, not the 2026-27 season’s."
- **A calendar entry on the hub is short**: the name, the kind and dates, the date note, where, and the links out,
  then "Full details" to its entry on `/club-calendar` (`ClubEventList`'s `compact`). The league days, who plays, who
  runs it, the clubs, the summary and "Also read from" stay on `/club-calendar`, whose entries are unchanged. Each
  entry keeps its `id`, so `/#<event>` still works. The hub went from 7,473 to 5,233 px tall at 390 px wide.

### 46.3 A team's page

- **The record** is in the "Matches" head: "26 matches · Won 25, lost 1 · times PT", counted from the matches the
  page shows (a split match has no winner and is in neither count; a team with no decided match prints no record).
- **A day at one site says the site once**, as "At Cal Expo" under the day's strip, and each match keeps its court; a
  day at several sites prints each match's site as before. The strip's link to the day page reads "Whole day".

### 46.4 Long pages

- **A day of play** with more than one age group gains "On this page:", a link per age group to its matches on the
  page (the busiest day is 535 matches). The links to the age groups' own pages stay above it.
- **Standings on a phone.** A stacked table (§41.3) printed every team's rounds as a second line under its name, 142
  times in the 15s. Stacked, the rounds are now behind one checkbox over the table, "Show each round: finish, then
  league points": a rule under the same container query hides the round cells until the box is checked
  (`ROUNDS_TOGGLE_CSS`, an inline sheet on the age group pages alone, so no build's stylesheet changes). No script.
  Wide, the control is not drawn and the table is whole. It is still one table with each round cell in the HTML once.
  The 15s' page is 7,423 px tall at 390 px wide, from 12,939.

### 46.5 The clubs list

In a build with the league's teams, an entry of `/clubs` no longer prints "Schools: …" (up to fifteen names a club):
the club's page lists every player with her school, and the list is found by name and area. A nav under the title
jumps to each area, each link carrying its section's `data-region-scope`. `/clubs` is 7,685 px tall at 390 px wide,
from 10,925. The other builds' lists are as they were.

### 46.6 Not built

- **A "Club" tab on the phone bar.** Six words do not fit a 320 px phone at the label's large-text cap
  (tests/site/shell/tab-labels.test.ts), so a club tab would have to replace a high school tab; that is the owner's to
  decide. The club season stays the More sheet's first row and the wordmark's target (§40.4).
- **A followed team's card on the hub.** The cards for 422 teams were moved off the hub for weight (§41.9); the hub
  links "Your teams" and the finder instead.
- **A shorter stamp, and a glossary of the NCVA's names** ("Seeds 1-12", "Gold Division"). The stamp is held by the
  prerender gate and §41.3; the names are printed as the NCVA gives them and this site has no sourced definition of
  them.
- **"Add to calendar" and map links.** An event's sites are prose in the calendar file ("San Mateo Event Center,
  Capital Sports Center (McClellan) …"), not places a link could be made from.

## 47. Club players as people, with their own pages and schools (volleyball, 2026-12-14)

The owner's decision of 2026-12-14: "For club players in volleyball without a high school link see if you can find
evidence of a high school link through recruiting pages. Link all the recruiting pages you can find for the players.
Let's give volleyball club players a full player record in our data jsons like high school players. If you find links
to schools outside of our covered high schools display them also." It extends §43.6's "any other player's recruiting"
and replaces README's "Players on club rosters alone are not people here" for volleyball.

### 47.1 Club people in the registry

- **Who.** Every player a club team's league roster in the kept copy names (`data/volleyball/club-rosters.json`, both
  leagues: the 2025-26 and 2026-27 club seasons), of a club with a record, whose row no club tie of a school player
  cites (`data/volleyball/clubs.json`, a `league-roster` source of that roster naming her as the roster does). A cited
  row is that school player's, as before, and never anyone else's. 4,303 people on the committed copy.
- **One person, several rows.** The rows of one club under one name (`nameKey`) are one person across the club seasons
  (a 15s player of 2025-26 on the club's 16s of 2026-27), unless one season lists the name on two teams, or two rows'
  age groups admit no class in common: then each team's row is a person of its own (her identifier names the roster).
  Rows of two clubs are joined only by hand (`alsoOn` in `data/volleyball/club-people.json`, from a page naming both).
- **The record** is the registry's (`src/ingest/player-registry/registry-schema.ts`): a level `club` (`PLAYER_LEVELS`), a stint a
  club season on a club (its `team` is the club's slug, its season the registry's "25-26"), observations of the new
  source `club-roster` (the roster's address, the name as it gives it, the jersey number), an identifier of kind
  `club-roster` (sport, club, name key, and the roster when the name was split), and a class year only where her own
  pages give one (a league roster gives none). `counts.clubOnly` counts them.
- **Built after the school registry and appended to it** (`src/ingest/player-registry/club-people.ts`,
  `src/ingest/player-registry/registry-file.ts` `buildSettledRegistry`): the school resolver never reads a club stint or a club
  identifier (`withoutClubPeople` in `src/ingest/player-registry/registry-build.ts` strips them from the previous file), so nothing
  about the school players changed. Ids are kept from build to build by identifier, minted as the resolver mints them
  otherwise (never a school player's), and a club person whose every row a new club tie cites hands her id to that
  school player as a former id (her pages follow her). One no roster lists any more keeps her record, its stints
  `gone`; a namesake who appears later on a team whose age group has no place for the class her pages give is
  somebody else, with an id of her own (her pages stay with the first).
- **Rebuilt with the registry**, whenever `pnpm build-players` runs (a volleyball refresh whose rosters or player
  stats changed runs it): the weekly club roster check commits the copy alone, so the club people follow a refreshed
  copy at the next rebuild.

### 47.2 Files filed under a club person

- **Her recruiting pages**: `data/player-accounts.json`, as a school player's, with `linkedBy` naming the round
  `{ build: 'volleyball', list: 'club' }`. A new platform, **Prep Dig** (`prepdig`, the volleyball site of PrepSoccer's
  and Prep Hoops' network), linked only where the page reads "Player Claimed: This player is currently claimed", at
  the site's own player address, as a volleyball page (`src/domain/players/rosters-schema.ts`, `accounts-schema.ts`). Its
  label is "Prep Dig profile".
- **What her pages say of her**: `data/volleyball/club-people.json` (`src/ingest/player-registry/club-people-schema.ts`): her high
  school as her pages name it (name, city, state, and `team` when it is a school of the volleyball build), the college
  her page says she has committed to, the rows of another club that are hers (`alsoOn`), each with the pages it rests
  on, what each states (school, class, club), a confidence and a basis. Research, kept keyed by the build. A middle
  school is refused. A record the build cannot keep there (her person a school player's now, a club tie having taken
  her rows; or the second of two records that became one person's and disagree on her school or commitment) is set
  aside in the file's `toMove`, with a warning, for a person to move what it holds (a commitment to
  `data/commitments.json`, the sources to the tie's in `clubs.json`) and delete: research is never dropped on its own,
  and the build never fails on it, which would hold back a refresh's rosters (the owner's rule of 2026-12-01 and
  2026-12-14 that refreshes are never blocked; `scripts/refresh/refresh-player-registry.sh` commits the file with them).
- **What the pages read**: `data/volleyball/club-player-index.json`, written by `pnpm build-players`
  (`src/ingest/player-registry/club-player-index-build.ts`), read at build time by `src/store/clubs/club-player-index.ts` (never imported,
  nothing of it on the Worker): a roster's address and a name key → the person; per person with something to show,
  her school as a tuple, her commitment, her class as her pages give it and her pages. The roster's "High school:"
  line ends with her class ("Class of 2028") where her pages give one: no school roster of this site lists her to
  give her grade (the owner's ask of 2026-12-14).

### 47.3 The research (2026-12-14)

- **The targets.** The 4,371 club roster names (club and name) of the kept copy no tie cites, over both club
  seasons.
- **SportsRecruits**: an address probe of each name (about 22,700 addresses: first_last bare and with suffixes, and the
  usual variants), a page counted only when it carries a user id (a missing profile answers 200), then each live
  volleyball page's public data call for its clubs, teams, high schools, class and commitment. **Hudl**: the public
  athlete search by name (volleyball, California), then each profile's own data (its teams with their organizations
  and years, class, location). **Prep Dig**: an address probe of each name, its "About" line (class, school, club).
  NCSA's pages answer only a browser challenge now and were not read.
- **The rule.** A page is hers when it names her exactly as the roster does (by `nameKey`), states no class her rows'
  age groups exclude, and either names her club or one of its teams (by the club's name, short name, aliases or the
  league's club name), or, naming no club, gives a class her team's age group admits and places her in the area this
  site covers (a hometown or school town among the covered schools' and clubs' towns, or a covered school), as the
  only page of her name found on that platform. A page naming only other clubs is not hers. At most one page a
  platform: the one that names her club, then the one that says most (a club often makes her a new Hudl account each
  season; the others are left out). A Prep Dig page she has not claimed is a source for her school only.
- **The school** is the one her linked pages name (a Hudl team marked varsity, JV or freshman, or an organization that
  is a school; a SportsRecruits high school affiliation; Prep Dig's "attends"); two pages naming two schools are left
  for a person. It is a covered school when its name (or an alias) is one school of the volleyball build's and its
  town agrees; "Monte Vista" in Danville is not Monte Vista Christian, and a "Saint Francis" with no town is decided
  by hand. Any other school is shown by the fullest name its pages give, with its town.
- **Read twice.** Every page linked or cited was read again the same day, and kept only where the second read agreed
  (live, the same name, class and school; a Prep Dig page's claim).
- **The clubs' own lists.** A SportsRecruits profile §43.6's rule finds on a club's public player list is filed under
  the club person too (176 of the lists' 235 pages; 20 more are school players' pages), so the row's link no longer rests on the list alone.
- **Found.** 2,152 pages linked for 1,816 club people (1,670 Hudl, 360 SportsRecruits, 122 Prep Dig); the high schools of 619 of them (175 at schools this site covers, 444 elsewhere) and 20 commitments in `data/volleyball/club-people.json`; 70 roster rows whose pages named a covered school's player became club ties of that player (49 new, 21 grown), with 83 of their pages filed under them. Two girls who changed clubs between the seasons, each with a Hudl page naming both, are one person each (`alsoOn`). Decided by hand: 15 schools (two pages naming two schools: the later, or the one more pages name; a "Saint Francis" or "Foothill" with no town, by the club's area: Mountain View, Pleasanton), one roster row judged a school player's (Vivi Casamento of Saint Francis, Genevieve on Red Rock's roster, `ONE_PLAYER_NAMES`), and two pages left out that matched two club people of one name with no club on the page.

### 47.4 Pages

- **A club team's roster** (§43): a club person's row shows, under her name, "High school:" and her school, linking
  the school's team page when this site covers it (with its logo) and otherwise its name and town in brackets; then
  her commitment and her own recruiting pages in the school rosters' order and words. A tracked player's row is as
  before. The section's count "with a high school listed" counts both; the note says where a club person's school is
  from ("For any other player, a high school is the one her own public recruiting pages name, when they do; a school
  this site covers links its page.").
- **/about** says how a club person's pages are found and what is shown of them.
- **Not done.** A club person on a covered school's page: her school's lists do not name her, and a school page lists
  only its lists. A club person's pages on the club's page. Club persons of the other sports' club rosters.

### 47.5 Tests

`tests/ingest/player-registry/club-people.test.ts` (the rules, the build of people and ids, the file's contract, the index),
`tests/ingest/player-registry/players-registry.test.ts` (every club-people record is a club person's under her official name; the index is
what the build writes), `tests/site/features/club-season/club-team-roster.test.ts` (each row's school, pages and commitment are the index's,
then the club list's; the school line's markup; the merge in memory), `tests/domain/players/player-accounts.test.ts` (Prep Dig).

## 48. One name for each player, part by part, shown the same everywhere (2026-12-14)

The owner, over one afternoon: "let's display nicknames on all of our rosters. Use the format First MiddleIfAny
(Nickname) Last"; "If there are multiple nicknames for someone display the one that is used by the most sources";
"Let's unify the logic across the board so that names show up consistently everywhere"; "don't show misspellings in
the roster but make sure they're tracked"; "Actually use quotes not parentheses across the board for nicknames"; and
"we are supposed to have our own authoritative name for each player independent from any source. Ideally we break it
down into each part of the name including any nicknames."

### 48.1 The name is the site's own, in parts

Every player of `data/players.json` has `nameParts` — `first`, `middle` (or null), `last` (one word or more, or null
for a one-word name) and `nickname` (or null) — and her `name` is the parts without the nickname. Neither is any
source's spelling: the sources' spellings are what the parts are read from, and every one stays in `names` /
`aliases` with its kind (a misspelling is kind `spelling`), so nothing a source said is lost and nothing it got wrong
is shown. The rule, in `src/domain/names/name-parts.ts`:

1. A person's decision (`data/player-identity.json` `names[].parts`) is the name, part for part: for a first name of
   two words ("Mary Kate"), a last name of two no source gives apart, a nickname no source gives.
   The first are Pacific Grove's sisters Audrey and Eden Pin Gamecho: MaxPreps writes "Audrey Pin (Gamecho)" and
   "Eden Pin Gamecho", their Hudl pages "Audrey Gamecho" and "Eden Gamecho". Pin and Gamecho are both family names,
   and which one is legal is not something the site records or guesses (they are minors, and a surname change is
   their family's business). Of three ways weighed — one last name of two words, Gamecho with Pin kept as another
   surname, Pin as a middle name — the owner chose the first (2026-12-14): last name `Pin Gamecho` for both, which
   shows both names, claims neither is the legal one, and reads the sisters alike. Matching is the same whichever:
   every spelling stays one of their names, and a last name with one of two surnames left out is another form of it.
2. Otherwise the parts are read off the official spelling (`src/domain/names/official-name.ts`, unchanged: the fullest
   spelling of the most sources). A nickname the spelling carries in parentheses or quotes is taken out into
   `nickname` ("Elizabeth (Ellie) Suarez" is `Elizabeth` / `Suarez` / `Ellie`, and her name is "Elizabeth Suarez");
   an aside that is no nickname is no part of the name ("Ava Bella (ah-Va) Spencer", a pronunciation). 44 players'
   names lost such an aside in the first build; the typed spelling is the first of their aliases.
3. The last name is the one a source gives as a last name — MaxPreps' rosters, a school's list and a club league's
   roster give names in parts, and each observation now keeps the source's `lastName` — the most observations' where
   two differ; else the last word with any particle before it ("De La Rosa", "van Eeden"); else the last word.
   The first word is the first name and the words between are the middle name. 453 last names are of two words or
   more, nearly all as a source gives them ("Mejia Palacios", "Sanchez Trillas").
4. The nickname is the one the most sources use: the official spelling's own, and what each spelling the registry
   files as a nickname adds to the first and middle names ("Sam" in "Sam Alvarado-Castillo"). A source counts once a
   season; on a tie the official spelling's, then the first. A short form beside a first name that is itself a short
   form ("Maddy" beside "Maddie") is a spelling, not a nickname.

An observation's `lastName` is left out of what makes two builds' statements the same (`said` in
`src/ingest/player-registry/registry-build.ts`), so the first build that recorded it moved no player to a new id.

### 48.2 Shown the same everywhere

Every page shows 'First Middle "Nickname" Last' — straight double quotes, never parentheses — and every join still
goes by `name`. The build writes the shown name onto each roster line (`data/<sport>/team-rosters.json` `shownName`,
with `firstName` / `lastName` from the parts), and the pages read it from there: the team roster and JV roster
(`MergedPlayer.shownName`), and through `shownNameOf` (`src/store/players/rosters.ts`) the team stat tables, the game box
scores, the leaderboards, the commitments, a club's player list, a club team's roster and the all-league history
lines of a tracked school. A name no registry row stands behind (a club league roster's row of no tracked player)
has any nickname it carries written in quotes (`src/domain/names/nickname-quotes.ts`); parentheses that hold no nickname
stay as typed.

## 49. National Indoor Tournament Qualifier (2026-12-18)

*Since §57 (2026-12-20) the season hub is at `/tournaments/nitq/2026-27` and each site's pages at `/tournaments/nitq-<site>/2027`; `/nitq` and every old NITQ address redirect there.*

Owner ask, 2026-12-18: "Can we add a tournament page for the national indoor qualifier?" USA Field Hockey's 2026-27
National Indoor Tournament Qualifiers are regional indoor events for U-16 and U-19 girls' teams; SF Hawks enter the one
at the Legacy Center, Brighton, Mich. (U-16 Saturday Dec 19, U-19 Sunday Dec 20; data/field-hockey/club-events.json
`nitq-2026-27`). Its schedule is on TourneyMachine (41 teams, 12 pools, 71 games on two courts), so it joins the
`/festival` family as §38.3 describes, as a third event under `/nitq`: §35 and §37 hold for it except where this
section says otherwise. It is built the day before play starts, with no game played.

### 49.1 The pages source

TourneyMachine's JSON feed answers a 302 for this tournament (DATA-SOURCES §1.16d), so the event reads the HTML pages
instead (`source: 'pages'` in `src/domain/tournaments/live-events.ts`): `src/ingest/sources/tourneymachine/pages-event.ts` turns the tournament page
and its two division pages (parsed by `src/ingest/sources/tourneymachine/pages.ts`, which also reads the bracket drawing's game
boxes) into the same `FestivalFile`. What the pages lack the event supplies or the normalizer derives:

- **Venue.** None on the pages: the event's `venue` (the Legacy Center's address from USA Field Hockey's page). The
  schema's venue `lat`/`lng` became optional; no page reads them.
- **Keys.** Divisions are keyed 1, 2 in page order; a pool is `<IDDivision>-<letter>`; a game is division × 10,000
  (+ 1,000 for a "B" game) + its number.
- **Live state.** None: a game with a score is final, one without is to come. The hub says so.
- **Crossover sources.** A side reads "Pool A 1st Place" until the staff fill it with a team's name, after which the
  page no longer says which place it came from. The committed file's source for that game is kept; with none, the
  team's own pool and place in TourneyMachine's table.
- **Format.** The divisions name no 11v11 or 7v7; the schema's format enum gains `'Indoor'` (`defaultFormat`).

### 49.2 Crossovers, not finals

Every "B" game is fed from pool places: paired pools meet by place (Pool A v Pool F: 1st v 1st, 2nd v 3rd both ways,
4th v 4th; B v E; C v D), as TourneyMachine draws them. They are the schema's `placement` games, so the bracket,
placement path and "If 1st in Pool E" lines are §35's; only the words differ. `placementWord: 'crossovers'`
(`placementNouns` in `src/domain/tournaments/live-events.ts`) makes the section, nav, link and metadata words "Crossovers", each game
"1st v 1st crossover", and the division's summary `crossoversSummary` (src/site/features/tournaments/event/division-view.ts). Nothing
says champion or finals: USA Field Hockey takes "the top 12 teams" to the NIT across all the qualifiers, and no source
says how a qualifier's results count, so the pages do not guess. (Superseded for who qualifies by §49.7: USA
Field Hockey's lists show 12 per age group per site.) The home notice's "finals" line is the festival's only
(`placementWord === 'finals'`).

### 49.3 Rules

From USA Field Hockey's indoor regulations (1 November 2026; `rulesUrl`): two 12.5-minute halves with a 2-minute
halftime (E.b; `statedGameWords`, on the division pages), 3/1/0 points (D.a), the tiebreak order points, matches won,
goal difference, goals for, head-to-head, shoot-out (D.b; `tiebreak: 'usafh'`, the festival's), and a crossover level
at the end going straight to a shoot-out (D.b.viii). "About these results" says each, with the regulations linked. The
division page's note does not repeat the festival's "TourneyMachine lists them alphabetically": the NITQ's pages list
level teams in their own order (Pool A at 0-0 starts with Texas Pride Red), so it says that order settles nothing.

### 49.4 Routes, surfacing, following

The six routes under `/nitq` (divisions `u16`, `u19`), prerendered and in every registry as §37.2. An "Indoor qualifier"
row after "Shooting Star" in the More sheet, and a home notice ("National Indoor Tournament Qualifier in Brighton",
"Brighton, Mich. · Dec 19–20") below the other two, with its own over-stamp (`<html data-nitq-over>`). SF Hawks
(`san-francisco-hawks`, site club `sf-hawks`) is a Northern California club, so the hub draws the California section,
and the site's SF Hawks club page links "At the National Indoor Tournament Qualifier". Follows: key
`scvalfh.nitqTeams`, `<html data-nitq-follow>`, restamp `__sxNitq`; the head script with the third row is 862 B,
under its 896 B line.

### 49.5 Refresh

`.github/workflows/update-data-nitq.yml`, §37.5's job with `--event nitq`, the NITQ tests (`tests/data/nitq-file.test.ts`)
and copy check (`tests/site/routes/nitq-pages.test.ts`). Games start every 30 minutes and are scheduled as 27 (`scheduleGameMinutes`),
so the derived runs are every 10 minutes through each day. The derivation's first runs fall in UTC hour 13, which the
NCVA refresh keeps clear of every other workflow, so the event lists it in `cronClearHoursUtc` and
`festivalCrons(slots, clearHoursUtc)` leaves those runs out; the 9:09 AM ET run reads the first games. The job fires
only once the file is on `main`.

### 49.6 Budgets

By §37.7's rule (measured × 1.12 over the `schedule` baseline, 117.6 KB, rounded up to 0.1), from the larger of the
committed file and the same file with every game final and every crossover side named, built 2026-12-18:

| Page (HTML gzip) | Committed | All final | Limit (multiplier) |
|---|---|---|---|
| `/nitq` | 27.3 KB | 28.9 KB | 0.3 × |
| `/nitq/schedule` | 24.5 KB | 25.7 KB | 0.3 × |
| `/nitq/clubs` | 20.0 KB | 20.2 KB | 0.2 × |
| Largest division (U16) | 27.2 KB | 29.2 KB | 0.3 × |
| Largest club (Pinnacle) | 26.9 KB | 28.4 KB | 0.3 × |
| Largest team | 18.5 KB | 18.8 KB | 0.2 × |

First-load JS is held to `standings` + 24 KB like the other events' (475–479 KB). The data files are 69 KB and 9 KB
raw, small beside Shooting Star's.

Re-measured 2026-12-20 with every game final, after §49.7 added "Qualified for the NIT" and "Last weekend" to the hub:
`/nitq` 36.5 KB, so its line is 0.4 × (36.5 × 1.12 = 40.9 KB, rounded up); the largest division 31.2 KB, club 28.9 KB
and team 18.9 KB stay under theirs.

### 49.7 Who qualified, and last weekend's qualifier (2026-12-20)

Owner ask, 2026-12-20: "For NITQ let's add the previous week's results to the page. Let's also make it more obvious
which teams have qualified."

**The rule.** USA Field Hockey's season page says only "Only the top 12 teams advance to the NIT", which §49.2 read as
12 across all qualifiers. Its lists say otherwise: "2027 NIT Qualified Teams"
(`usafieldhockey.com/events/2027/february/12/nit/qualified`, read 2026-12-20; it lists Collegeville alone so far) and
the 2026 NIT's page before it name 12 teams per age group per site. At every site run in this event's format (six pools,
then 1st v 1st, 2nd v 3rd both ways and 4th v 4th crossovers) the 12 were exactly each pool's winner and the winner of
each 2nd v 3rd crossover: Collegeville's U-16 and U-19 (December 12-13, 2026) and Ithaca's (December 2025), checked
name by name against the captures in `data/field-hockey/ranking-results/`. So `src/site/features/tournaments/event/qualify-view.ts`
reads the crossovers that way, for an event with `qualifying` (src/domain/tournaments/live-events.ts; the NITQ alone):

- a side of a 1st v 1st crossover is in as soon as it plays (named, or alone at 1st of a finished pool);
- a 2nd v 3rd crossover's winner is in and its loser out; a level one went to a shoot-out TourneyMachine does not post,
  so both stay open;
- a side of a 4th v 4th crossover is out; and once a division's 12 places are taken, so is every team left (U-19's one
  pool of four has no 4th v 4th crossover).

**Where it shows.** A "Qualified for the NIT" section right under the hub's status line (each age group's teams, pool
winners first, each with how: "1st in Pool A", "Won 2nd v 3rd crossover, 4–1 v FDL U19 White"; how many of its 12
places are decided; USA Field Hockey's list linked, and the rule said in words), the same for one age group on its
division page (`#qualified`, in its "On this page" row), a line on every team card ("Qualified for the NIT · …" in the
win colour, or "Did not qualify for the NIT · …"), and an "NIT" row on the team page. The words carry the meaning; the
colour repeats it. Until USA Field Hockey posts the site's list the section says the marks are unofficial. Nothing says
"eliminated" or "champion" (§49.2).

**Last weekend.** (Superseded by §49.8, which replaced it.) The hub printed the qualifier played the weekend before,
Collegeville's, from a file built by hand out of its capture in `ranking-results/` and USA Field Hockey's list. Once
every site is its own set of pages, that weekend is a site like any other.

### 49.8 The season, weekend by weekend (2026-12-20)

*The addresses below are as built; since §57 the hub is `/tournaments/nitq/2026-27` and a site's pages `/tournaments/nitq-<site>/2027`.*

Owner ask, 2026-12-20: "So I want the NITQ page to continue to track the qualifiers through each weekend. Think through
what the best way to display that would be. Don't be afraid to change anything existing."

**Shape.** The 2026-27 season is fourteen qualifiers on six weekends, Dec 12 to Jan 18 (USA Field Hockey's "2026-27
NITQ Host Locations" table, `NITQ_SEASON` in `src/domain/tournaments/nitq-season.ts`), each its own TourneyMachine tournament, up
to four on one weekend. A family fan follows a team through one site, but the question the season asks is "who has
gone on to the NIT so far", across sites. So:

- **`/nitq` is the season hub** (`src/site/features/tournaments/event/pages/NitqSeasonPage.tsx`, view
  `src/site/features/tournaments/event/nitq-season-view.ts`): a status line ("Weekend 2 of 6 · 2 of 14 sites played · 68 of 324 NIT
  places decided"); the weekend under way, else the last one played ("This weekend" / "Last weekend"), then "Next",
  each site a card with its venue, dates, status line, how many of each age group it has sent on, and links to its
  results and schedule; "Qualified for the NIT", per age group (with the NIT's own dates) per site, every team that has
  gone on, linked to its team page at its site, the site marked "Official" once USA Field Hockey lists it; the
  California teams under the site they played; all fourteen sites in date order, those with no posted schedule
  unlinked; About. What has started and finished is the files' game statuses, never the clock (§35).
- **Each site is a festival-family tournament** at `/nitq/<site>` (`app/nitq/[site]/…`: hub, schedule, divisions,
  clubs, club, team), keyed `nitq/<slug>` (`FestivalKey` in `src/store/tournaments/live-event-files.ts`). Its facts are the NITQ's with
  its own base, title ("Indoor Qualifier: Ithaca"), tournament and venue (`nitqSiteEvent`, `src/domain/tournaments/live-events.ts`),
  so §49.1 to §49.7 hold per site. Its chrome adds an "All sites" tab to `/nitq`. Only sites with a file get pages
  (`dynamicParams = false`), so a site appears when its schedule is posted, with no code change.
- **Old URLs** (`/nitq/schedule`, `/nitq/clubs/…`, `/nitq/teams/…`, `/nitq/u16`, `/nitq/u19`), which were Brighton's,
  redirect permanently to Brighton's (`nitqLegacyRedirects`, next.config.ts).

**Data.** `data/field-hockey/nitq.json` is now `{ sites: { <slug>: FestivalFile } }` (`NitqSeasonFileSchema`,
`src/domain/tournaments/nitq-schema.ts`: each key a registry site, its first day the registry's, no tournament twice).
`scripts/refresh/fetch-nitq.ts` (`pnpm fetch-nitq`) reads each site playing within a fortnight of today: a site new to the file
is found in TourneyMachine's search (customer USA Field Hockey, the site's first day and town), then read from its
HTML pages as §49.1, the venue named by the registry or else by the tournament's title ("2026 Ithaca College NITQ").
A site that cannot be read keeps its committed entry and fails the run after the rest are written. `fetch-festival`
refuses `--event nitq`. Team slugs are made unique across the season at load (a later site's colliding slug takes
`-<site>`), since the follow list keys off a slug alone. All sites share one curated clubs file (since 2026-12-20 the
`nitq` event of `data/field-hockey/national-clubs.json`, §56).

**USA Field Hockey's lists.** `data/field-hockey/nitq-qualified.json` (`NitqOfficialFileSchema`) is its "NIT Qualified
Teams" page, read by `pnpm fetch-nitq --official` (`src/ingest/sources/usafh-nit-qualified.ts`; DATA-SOURCES §1.16j): per site
and age group, the heading, the tournament its Results link opens, and the names as printed. A list is tied to a site
by that tournament and to teams by their words (`nitqNameWords`: lower case, no "U16"/"U19", no punctuation, sorted);
a name no team has is read as a misspelling when exactly one team the list has not otherwise named is one letter
from it (Ithaca's U-19 list of 2026-12-21 printed "Sure Orange" for Surge Orange; never a digit); when every name hits exactly one team, the list overrides §49.7's reading for that division (`withOfficial`,
`src/site/features/tournaments/event/qualify-view.ts`) and the marks say "Official". `tests/site/features/tournaments/nitq-qualify.test.ts` holds the rule to
every list committed, so a site played to another format shows in the refresh's copy check.

**Following.** One list for the season (`scvalfh.nitqTeams`, `<html data-nitq-follow>`). Each site's layout ships its
own teams' marks; the season hub ships marks for the teams it names. A site hub's "Your teams" empty state is hidden
per followed slug (`emptyBySlug`, `src/site/features/tournaments/event/event-follow-css.ts`), not by the attribute alone, since a team
followed at another site is not one of this site's. No page-load sync runs for the NITQ (shipping every slug would
cost more than the stamp it would correct).

**Refresh.** `.github/workflows/update-data-nitq.yml` runs every 10 minutes through each site's game days (14:00 to
01:59 UTC on the season's Saturdays, Sundays and Monday Jan 18), reading only when a playing site's version stamp
moved, and daily at 11:17 UTC through December and January to find newly posted sites and read USA Field Hockey's
lists. It runs the file tests before committing, and the page and qualify tests as a non-blocking copy check.

**Budgets.** By §49.6's rule, each site line now holds the largest page of its kind across the posted sites,
re-measured 2026-12-20 with four sites (Ithaca's, 88 of 96 games final, the largest but for the club page): site hub
32.8 KB (0.4 ×), schedule 27.7 (0.3 ×), clubs 22.5 (0.3 ×, up from 0.2), division 31.9 (0.4 ×, up from 0.3), club
28.8 (0.3 ×), team 18.8 (0.2 ×). The season hub grows with every team qualified: 25.9 KB with 68 of 324 places
decided, and about 31.7 KB projected for a full season (Brighton's results copied to all fourteen sites add 5.8 KB of
gzip to the page's markup), so 0.4 × (`NITQ_SEASON_HUB`). First-load JS of the six routes stays at `standings` + 24 KB
(475.6–478.8 KB).

**Surfacing.** The home notice spans the season ("National Indoor Tournament Qualifiers", "14 sites · Dec 12–Jan 18")
and links `/nitq`; the More sheet row reads "Indoor qualifiers". A club page links each site its teams played.

## 50. Regional Club Championships kept for a national rating (2026-12-19)

Owner ask, 2026-12-19, after reading USA Field Hockey's December club rankings against their own results: "Can we add
the other regional championships to the repo?" The 2026 Regional Club Championships (RCC) of Regions 3 to 10 are kept as
data for a game-by-game national club rating, and **the site prints none of them** (the owner's choice the same day,
"Data only"): no California team plays in them, as §44.1 left the NIT qualifiers out for the same reason. Region 11's
edition stays in the /club-results archive (§44), where it was.

- **One file per TourneyMachine tournament**, `data/field-hockey/ranking-results/<id>.json`, in the archive's shape
  (`src/domain/tournaments/past-results-schema.ts`): 21 files, 27 divisions (U-14, U-16 and U-19 of each region), 522 games, every one
  with a score. Most regions played each age group on its own weekend, often at its own venue, and an edition has one
  set of dates and one place, so Region 3's U-14 is `rcc-region-3-u14-2026`; Regions 7 and 8S played U-14 and U-19
  together (`rcc-region-7-u14-u19-2026`), Regions 9 and 10 all three (`rcc-region-9-2026`). `series` is the region
  (`rcc-region-3`), shared by its tournaments.
- *2026-12-20*: since §58 the site prints each file as a tournament edition, its teams tied to no club.
- **Captured by the archive's script**, from its own list: `src/ingest/tournament-captures/ranking-results-editions.ts` (each division's
  USA Field Hockey quotes, final standings and qualifiers) and `pnpm fetch-past-results --set ranking`, which writes to
  the ranking folder. `scripts/lib/ranking-results.ts` reads the folder for scripts and tests; no module under `app/`,
  `components/` or `lib/` names it (`tests/data/ranking-results-file.test.ts`), so the Worker and the pages carry none of it.
- **Places are USA Field Hockey's "Final Standings"**, in TourneyMachine's spelling of each team, and they can differ
  from a round robin's table order (Region 10 U-14: Lone Star 4th, Aim 5th, though the table prints Aim first). Two
  divisions list two teams first (Region 6 U-19, whose final was 0–0, and Region 8N U-14): their first two places are
  left open and the division note quotes the page.
- **No team is tied to a club**: none of these clubs is on the site, and HTC's Region 4 teams do not say which coast.
  `next` is empty (no page here holds a next edition); `region` is `national`.
- **For a rating**: a pool game level at full time was decided by a shoot-out, and TourneyMachine marks the shoot-out's
  winner on the game while its table counts the game a tie (40 such games). A rating should read the score, a draw;
  the test holds every pool table to its games counted that way. USA Field Hockey's 2026 RCC pages list Regions 3 to 11
  only: there is no Region 1 or 2 event to capture.
- **Not built here**: the rating itself, and the team identity it needs across events: a club's "U19 Red" at a
  showcase need not be the team it sends to its RCC, and a club may rest its best players at an event. §51 thinks
  these through.

## 51. A national club rating: the open questions, thought through (2026-12-19)

Owner ask, 2026-12-19: "Think through all of the remaining things including the Rush Devils." Nothing here is built:
this section is the design a rating would follow, each point checked against the data the repo holds (§44's archive
and §50's regional championships) and USA Field Hockey's pages, so the build can start from decisions rather than
questions. Numbers marked *(exploratory)* come from a throwaway least-squares model on the 12 months to 2026-11-30
(594 to 801 games per age group, §50's regionals included, teams matched to clubs by name with the corrections in
51.2); they size the effects and are not a ranking.

### 51.1 What is rated

- **Girls' outdoor 11v11 at U-14, U-16 and U-19**, the three divisions USA Field Hockey ranks. Left out: 7v7 and
  co-ed divisions (the 2026 Festival scored its U-14 7v7 pool as its top 11v11 pool, §50's sources show why that is
  wrong), indoor (the NIT and NITQ; USA Field Hockey keeps indoor rankings separate, "TBD"), and the Winter Escape's
  single open division, except a game whose two teams both name their age ("Live Oak Field Hockey 16"). *Since revised:
  indoor is rated (§53.2, §55), the open division too (§68.2), and 7v7 and co-ed divisions at U-14 and older (§70).*
- **Games, not placements.** Each game's score is read as goals for and against: a rating of each side's strength from
  margins and opponents. Going to an event earns nothing; more games only make a rating surer. This is the fix for the
  bias the December rankings showed: a points table pays clubs for attending.
- **A club is its best team**, as USA Field Hockey counts a club ("only the points achieved by the highest scoring
  team shall be counted"), not an average of its teams.

### 51.2 Which club a team is

Names are the largest source of error, and no source ties a TourneyMachine team to a club. The exploratory matcher,
working on names, merged clubs that USA Field Hockey's own table (club and state) keeps apart:

- **Aim FH** (Mo., Region 10) and **AIM Athletes** (Conn., Region 4);
- **HTC FHC** (Conn., Region 4; the Festival's U-16 "HTC" is theirs in USA Field Hockey's table) and **HTC-CA** (Calif.):
  `festival-clubs.json` already keeps them apart (`htc`, `htc-ca`) under the site's one HTC club page, and a rating
  must too, as two clubs;
- **Premier FHC** (Mass.), **Pine Tree Premier** (Maine) and **Bluegrass Premier** (Ky.);
- **RUSH** and **Rush Devils** (51.3);
- and leaves open ones it cannot settle: "Strikers" (Strikers Field Hockey, Mass., at Region 3; Souderton Strikers,
  Pa.; a "Strikers U16" at Shooting Star), "Wolves" (Washington Wolves, Md.; NorCal Wolves, a NorCal Impact team),
  "Knights" (Mid-Jersey Knights; Knights FHC, Calif.), "Saints", "Elite", Next Level PA and MD.

So the rating needs **an identity file** (since 2026-12-20 part of `data/field-hockey/national-clubs.json`, §56), built as the site builds `festival-clubs.json`: each (event, team name) tied
by hand to a club with its state and the page that shows it, a team no page ties left as its own entity, never merged
on a guessed name (§44.1's rule). USA Field Hockey's ranking PDFs (club and state per age group) and its RCC results
pages (§50) are the spine; a club's own site and the event's club list settle the rest.

### 51.3 Joint squads: Rush Devils, and they are not alone

**Rush Devils** is a joint squad of RUSH (San Diego) and the Ventura County Red Devils (VCRD) (DATA-SOURCES "Southern
California gotchas": the SoCal Field Hockey Federation's NCC pages, USA Field Hockey's registration "Rush Devils,
Encinitas"). It plays USA Field Hockey's championships only: Region 11 (8–0 across U-16 and U-19), the NCC (U-16 19th,
U-19 20th), and one open-division team at the Winter Escape. Under their own names RUSH and VCRD play the Cal Cup.
USA Field Hockey's December table ranks **Rush Devils as its own California club** (U-16 #26, U-19 #29) and VCRD
separately (U-16 #103); RUSH is not in it.

The choice decides where RUSH and VCRD stand *(exploratory, U-19)*: rated as its own entity, Rush Devils is #38, RUSH
#105 and VCRD #71; credited to RUSH, RUSH is #42; credited to VCRD, VCRD is #39. Crediting either club moves it up 23 to
63 places (U-16 and U-19) for players who are partly the other club's.

**Proposed**: Rush Devils is its own rated entity and its own line in a club list, labelled as the joint squad of RUSH
and VCRD, credited to neither. This is what USA Field Hockey does, and the site's own rule for players (a page naming
only "Rush Devils" ties a player to neither club). RUSH and VCRD are rated on their own games. A weak link is allowed
in the model only as a starting point: before its first game a joint squad starts at the stronger parent's rating; its
results never move the parents'.

*2026-12-20 (§44.1)*: an archived team now carries `joint`, its clubs, with `club` null, so Rush Devils' results
are listed with RUSH and with VCRD, labelled as their joint squad. It ties a team's results only: a player is still
tied to neither club through it.

**The same pattern elsewhere**: Alpha Hockey (Md.) and Empower FHA (Del.) enter Region 7 apart and USA Field Hockey
ranks them apart, but play the showcases together as "Alpha/Empower" and "Alpha-Empower" (Shooting Star 2025 and
2026, Sunshine 2026), and a "Breakaway Recruit - Empower" team played Shooting Star 2026. Neither club has Sunshine
points in the December table. So the identity file has a third kind of entry beside "club" and "unknown": **joint
squad, of clubs X and Y**, found by a slash, hyphen or "X" between two club names and confirmed on a page; HTC CA's
Cal Cup teams ("Funky Monkeys", "Sushi Rolls", "Burritos") show the opposite case, one club under playful names.

### 51.4 Which side a club sent

WC Eagles U-19 won Region 5 (5–0, 38–0) and the NCC (6–0, 41–1); at Shooting Star 2026 "WC Eagles U19 1" went 0–5,
0–27, and lost 9–0 to South Jersey Edge's *second* team, while "WC Eagles U19 2" went 3–1–1. A team's name says
nothing about who played, and a number on it says nothing about which side is stronger.

- **A team at an event is its own entity, tied to its club.** The club's RCC and NCC entry is its A side, one entity
  across both (the events where a club enters one team per age group); every showcase team is a separate entity whose
  rating starts at the club's and moves with its own games. *(Exploratory)*: WC Eagles' A side rates +7.0 goals a game
  above an average team, "U19 1" at Shooting Star −1.2; the 8-goal gap stays with that team and the club is untouched.
  Read as one team per club, the same games take WC Eagles from +5.9 to +3.8: they stay first, a less dominant club
  would fall far.
- **Flag, never delete**: a team-event far below its club's rating gets a note in the output ("a side well below the
  club's usual", with the games); dropping games by hand invites arguments about which.
- **Margins are capped at 5 goals**: 273 games in the repo's results (every division, indoor included) have one side scoring 10 or more; past 5 a margin
  says little more about strength.
- **A shoot-out is a draw**: 40 RCC games level at full time carry the shoot-out winner's mark (§50); the score, not
  the mark, is the result.

### 51.5 Seasons and age-ups

USA Field Hockey's 2026-27 club-events age chart ("effective August 1, 2026 … only for the 2026-27 season (August 1,
2026 - July 31, 2027)", events page, `Events_Age_Chart_2026-27.pdf`) makes each age group two school-year birth
cohorts: U-19 born August 2008 to July 2010, U-16 August 2010 to July 2012, U-14 August 2012 to July 2014. So on
August 1 half of every age group moves up and U-19's older half leaves: the U-19 side that won the NCC in June has lost
half its players by Thanksgiving, by rule.

- **A season is August 1 to July 31.** Within it, games count fully; a club's rating does not decay inside a season.
- **A new season starts from a prior, not from last season's rating**: a club's new U-16 from half its old U-16 and
  half its old U-14 (the cohorts that make it up), each pulled toward average; U-19 from old U-19 and U-16; U-14 from
  old U-14 alone (U-12 is not rated), pulled harder. The prior's weight is a few games', so a club's own new results
  take over after its first event.
- **Until the first cross-region event of a season** (Thanksgiving's Festival and Shooting Star, played the same weekend
  with no team at both, then Sunshine in January), a season's rating is mostly its prior: publish nothing new before
  Sunshine.

### 51.6 Coverage

- **Rank only what games connect.** *(Exploratory, last 12 months, with §50's regionals)*: 12 to 14 clubs per age group
  sit in the top 25 in at least 90% of resamplings and 22 to 28 more contend for the rest; 27 to 38 are sure of the top
  50, with ranks 26 to 50 moving 22 to 35 places (the middle 80% of their resampled ranks). A top 25 with ranges is defensible; 26 to 50 is a tier, not an order.
- **The West** reaches the rest through few games: at U-14, five (Sunshine); at U-16 and U-19 some 40 to 60 (NCC,
  Festival, Sunshine, Shooting Star), most of them Rush Devils', SF Hawks' and HTC-CA's. A West club's place is less sure
  than an East club's of the same rating, and the output should say so.
- **Unanchored clubs**, seen only at showcases with no RCC or NCC side, are flagged: their best side may never have
  played.
- **Still missing**: the 2025 RCCs, summer and fall club events, and anything not on TourneyMachine; no forfeit is
  marked on TourneyMachine's pages and none was seen in §50's, but a rating should drop any game an organizer later
  marks as one.

### 51.7 Checking it

- **Predict before publishing**: fit on games before an event, predict its games (the NCC 2026 from everything before
  June 22), and compare the hit rate and goal error with USA Field Hockey's points order on the same games. A rating
  that does not beat the points table is not worth publishing.
- **Ranges, not single places**, from resampling each event's games; ties within a range are stated as ties.

### 51.8 Decisions for the owner

1. Whether a rating is shown on the site at all, and where (§50 keeps the regionals out of every page). *Open: §52
   builds the rating and its file, no page.*
2. Rush Devils and other joint squads as their own lines (proposed, 51.3), or shared with the parent clubs. *Decided
   2026-12-19 (§52.2): a joint squad whose clubs play together a lot is ranked as one line, its clubs' own teams
   counted as its sides.*
3. Whether the identity file (51.2) is worth building by hand: it is most of the work, and the rating is only as good
   as it. *Built, §52.1.*

## 52. The national club rating, built (2026-12-19)

Owner asks, 2026-12-19: "Let's build the club identity file and the rating code. Let's rate clubs on a per age group
basis. I think top 10 plus rank ranges makes sense for now." And on joint squads: "Can you see how often they play
together? If it's a lot we can rank the joint team instead of the individual teams." This builds §51's design as
scripts and data; **no page shows it** (§51.8 item 1 is still open), and the season it rates today is provisional until
the Sunshine Showcase (52.6).

- `data/field-hockey/club-rating/club-identity.json`: the club identity file (52.1), contract `src/ingest/club-rating/rating-schema.ts`.
  Since 2026-12-20 it is part of the national club registry, `data/field-hockey/national-clubs.json`, contract
  `src/domain/tournaments/national-clubs-schema.ts` (§56).
- `src/ingest/club-rating/`: `events.ts` (the events rated, by hand), `games.ts` (their games), `identity.ts` (team →
  club), `model.ts` (the fit, the prior, the resampling), `build.ts` (a season's rating and the §51.7 checks).
- `pnpm build-club-rating [--season 2025-26] [--check]` writes `data/field-hockey/club-rating/<season>.json`: each age
  group's top 10 with rank ranges, the clubs whose range reaches into the top 10, and the sides behind each club. *Since
  §73, every ranked club.*
- `tests/ingest/club-rating/club-rating-model.test.ts` (the rules, on made-up games) and `tests/data/club-rating-file.test.ts` (the identity
  file against every rated game, the checks, and this season's file against a rebuild).

### 52.1 The identity file

> §64.1 (2026-12-22) ties 21 of the names left out since, and moves one that was tied wrongly.

171 clubs, each with lower-case `match` prefixes tried as `festival-clubs.json`'s are (§35: the longest prefix a team
name starts with, at a word boundary, after a leading age token, so 'U 16 Saints Hockey Rocks' is tried as 'saints
hockey rocks'), and its name and state as USA Field Hockey's December 2026 rankings print them (`usafh`, the three PDFs
in `sources`; DATA-SOURCES §1.16f). 131 clubs are in those rankings; 40 are not, and their state is null but for RUSH
(San Diego County, DATA-SOURCES "Southern California gotchas") and Alpha/Empower (Alpha Hockey's Maryland). `teams` holds 15
names a prefix cannot settle: 3 Next Level teams tied to the Pennsylvania club, and 12 left out, each with why.

The rankings PDFs list, per club and age group, where it scored ("R3 5th", "U14F1 1" for Sunshine's U-14 flight 1,
"U16O 1" for Festival pool O), and that settles most of §51.2's open names:

- a bare **"Premier"** at Region 3 is Premier FHC (Mass.), a bare **"Pine Tree"** Pine Tree Premier (Maine), a bare
  **"Wolves"** at Region 7 Washington Wolves (Md.), a bare **"HTC"** at Region 4 and the 2026 Festival HTC FHC (Conn.),
  **"Seacoast"** at Region 3 Seacoast United (N.H.): the rankings give those clubs the places those names took;
- **"Bluegrass Elite"** and **"Bluegrass Sky"** are Bluegrass Premier's (Region 9 U-19 5th; Festival 2026 U-19), and
  **"Saints Hockey Rocks"** Saints FHC's (Region 8N U-19 4th; Sunshine flight wins);
- **"Strikers"** at Region 3 and Sunshine 2026 is Strikers Field Hockey (Mass.); the two Shooting Star "Strikers"
  teams are left out, as are Shooting Star's "STYX" (High Styx, Maine Styx or Firestyx), "Rise" (Rise Field Hockey,
  Ill., or Rise Up FHC, N.C.), "AIM" (Aim FH or AIM Athletes), "Rye Knots", Cal Cup's "Lightning Black" and "Breakaway
  Recruit - Empower";
- **Next Level**: where both clubs play (Shooting Star 2025 and 2026, Sunshine 2026), every Pennsylvania team says
  "PA" ("Next Level-PA U14" won Sunshine's U-14 flight 1, which the rankings credit to Next Level (PA)), so a Next Level
  team that does not is the Maryland club's;
- **FDL** is Fer De Lance (Mich.), **FHL** FH Life (Ohio), **WCU** Worcester County United, **OKFHC** Oklahoma Field
  Hockey Club, **GMG** Green Mountain Girls, by the region places the rankings give them.

A team no prefix or `teams` entry ties is rated on its own, per event, and never ranked; the build names every such
team and the test fails until each is tied or listed, so a new event's teams are tied by hand before it is rated.

### 52.2 Joint squads: how often they play together

Counted on every rated game (2025-26 and 2026-27 so far):

| Joint squad | Age | As the squad | Its clubs under their own names |
|---|---|---|---|
| Rush Devils (RUSH + Ventura County Red Devils) | U-16 | 9 (Region 11, NCC) | RUSH 4 (Cal Cup) |
| | U-19 | 9 (Region 11, NCC) | RUSH 5, VCRD 5 (Cal Cup) |
| Alpha/Empower (Alpha Hockey + Empower FHA) | U-14 | 10 (Shooting Star 2026, Sunshine 2026) | Alpha 4 (Region 7), Empower 5 (Shooting Star 2025) |
| | U-16 | 10 (Shooting Star 2025) | Alpha 5 (Shooting Star 2026), Empower 5 (Region 7) |
| | U-19 | 16 (Shooting Star 2025, Sunshine 2026) | Alpha 9 (Region 7, Shooting Star 2026) |
| Elevate/SURGE | U-14 | 5 (Shooting Star 2026) | Elevate and Electric Surge some 50 games apart |

- **Rush Devils** plays every USA Field Hockey game; its clubs play only Cal Cup apart, never each other. **Ranked as
  one line**, RUSH's and VCRD's Cal Cup teams counted as Rush Devils sides (`joint.together`).
- **Alpha/Empower** is about half joint; at Region 7 only one of the two enters each age group (Alpha U-14 and U-19,
  Empower U-16) and they have never met. It behaves as one program: **ranked as one line**, each club's teams its
  sides. "Breakaway Recruit - Empower" is left out: no page says whose players it had.
- **Elevate/SURGE** is one team at one event, and no page says which SURGE: its own line, both parents ranked apart.

Flipping `together` to false ranks a squad's clubs apart again, the squad on its championship games alone.

### 52.3 What is rated

`src/ingest/club-rating/events.ts` lists each event and each division it rates, by the name the file prints, and its
age group; an event or division not listed is not read. 2025-26: Shooting Star 2025, Festival 2025, Sunshine 2026, the
21 regional files of §50 and Region 11's, Cal Cup 2026 (U-16 and U-19 11v11) and the NCC: 2,162 games. 2026-27 so far:
Festival 2026 and Shooting Star 2026, read from the live files (`festival.json`, `shootingstar.json`), which must hold
the tournament the entry names: 765 games. Left out: the Winter Escape's open division (its teams mostly name no age),
Cal Cup 2025 (May 2025, a season with nothing else held), indoor, 7v7, co-ed and adult divisions. *Revised by §53.2: the
build now also reads the 2026 National Indoor Tournament and the indoor qualifiers, as indoor events (4,565 games in
all). Revised by §68: it reads the Winter Escape's open division too, each team half U-16 and half U-19. Revised by §70: it
reads 7v7 and co-ed divisions at U-14 and older.*

**Before Festival 2027 replaces `festival.json`** (and Shooting Star 2027 `shootingstar.json`), the 2026 events must be
archived and their entries moved to `archive`, or the build stops: it checks the tournament id.

### 52.4 The model, and how its weights were chosen

§51's model, with its weights set on 2025-26: fit on the season's games before February 1 (Thanksgiving's two showcases
and Sunshine, as a post-Sunshine launch would be), predict the spring championships (506 decisive games between two
rated clubs).

| Club pull `lambdaClub` | Side pull `lambdaSide` | Winners picked | Margin error (goals) |
|---|---|---|---|
| 0.05 (§51's exploratory) | 1 | 71.5% | 2.67 |
| 1 | 1 | 71.5% | 2.53 |
| **3** | **1** | **72.9%** | **2.52** |
| 6 | 1 | 72.7% | 2.52 |
| 10 | 1 | 71.9% | 2.52 |

So a club's effect is pulled toward its prior with three games' weight, and a side's deviation from its club with one.
The weak pull of §51's exploratory model let a club seen at one showcase float: Elevate/SURGE, 5–0 at Shooting Star
2026 U-14, rated second.

- **Prior** (§51.5; *the half is now whole, §53.5*): a club's new U-14 effect is half its old U-14's; its U-16 half the mean of its old U-16 and U-14;
  its U-19 half the mean of its old U-19 and U-16 (one of the two where it had only one). Half because Thanksgiving
  2026's games fit 2025-26's aged-up effects best at 0.58 (U-14), 0.31 (U-16) and 0.49 (U-19) of their size. A club last
  season did not see starts at 0, an average club.
- **A club's rating** is its best side's strength (*since §60, its championship side's, or what its depth expects of that side*); it is ranked when it is in club-identity.json (now national-clubs.json, §56), of a US state (or of unknown
  state: not in USA Field Hockey's rankings), and has 4 games this season. Clubs from Canada and England are rated, so
  their games count, and not ranked.
- **Ranges** (until §64.3): 200 resamplings of each event's games (seeded, so a rebuild is identical), the 10th and 90th percentile
  of each club's rank; `pTop` is the share of resamplings that put it in the top 10.
- **Flags**: `west` (a western state, §51.6), `one-event` (seen at one event this season), `state-unknown`.

### 52.5 The checks (§51.7)

*Superseded by §53.1: `pnpm build-club-rating --check` now runs the forward-chain test.* As first built, it printed:

| Check | U-14 | U-16 | U-19 |
|---|---|---|---|
| 2025-26 fit before February → spring championship winners | 73% of 149 | 71% of 187 | 75% of 170 |
| 2025-26, aged up, alone → 2026-27's games so far | 72% of 114 | 63% of 224 | 70% of 225 |

The first is what a post-Sunshine launch would have done last season. On the same spring games, a USA Field Hockey-style
points order (the events held by February) picked 62%, 69% and 66% (the exploratory comparison of 2026-12-19, not
rebuilt here: USA Field Hockey's table is not in the repo).

### 52.6 Why this season waits for Sunshine

- **Festival and Shooting Star do not meet.** In 2026-27, no club played both at U-14, one did at U-16 (SF Hawks) and
  one at U-19 (Blue Star); in 2025-26 none, three and two. Until Sunshine mixes them, this season's two pools are tied
  only by last season's priors, and a club's place between them is mostly last season's.
- **A club's showcase side need not be its best** (§51.4), and before the regionals no side of the season is known to
  be. WC Eagles, first at every age in 2025-26, is 20th at U-19 in 2026-27: its two Shooting Star teams went 0–5 (0–27)
  and 3–1–1, and the second is its best side so far. The file shows each listed club's sides, so such a case can be
  read, never edited away.
- So `2026-27.json` is built, tested and marked `championships: false`; it is not for publishing.

**After Sunshine 2027** (January 22–24): capture it into the archive (`fetch-past-results`, a new entry beside
`sunshine-showcase-2026` in `src/ingest/tournament-captures/past-results-editions.ts`), add it to `RATED_EVENTS`, tie its new team names
(the test lists them), run `pnpm build-club-rating`, and read every top-10 club's flags and sides before anything is
shown. The Winter Escape 2027's open division is added the same way (§68.2).

## 53. The national club rating, sharpened: indoor games, programs, the forward-chain test (2026-12-20)

Owner asks, 2026-12-20, after the experiments of that day: "Go ahead and do it. Also add the other NITQ data then
because we will have more of those in the coming weeks." And: "Collect the additional data also." This revises §52's
model in four ways and replaces its checks with a stricter test; **no page shows the rating** still (§51.8 item 1).

### 53.1 The forward-chain test

§52.5's checks each made one cut (February 1, or the season's start); too coarse to tell two models apart. `pnpm
build-club-rating --check` (`checkRating` in `src/ingest/club-rating/build.ts`) now predicts **every event of a
season from the season's games dated before its first day**, with the season's priors, never from its own or later
games, and reports each season, kind of event (championship, showcase, indoor) and age group: the share of decisive
games whose winner the rating picked (a level prediction of a decisive game is a miss) and the root-mean-square error
of the capped margin, draws included. A game counts when both teams' clubs are tied and known beforehand, from the
season's earlier games or the prior.

| Before §53.8's data | Winners picked | Margin error (goals) |
|---|---|---|
| 2025-26 championships (RCC, NCC) | 75.2% of 618 | 2.29 |
| 2025-26 showcases | 60.7% of 323 | 2.95 |
| 2025-26 indoor | 62.8% of 980 | 3.16 |
| 2026-27 showcases (Thanksgiving, from 2025-26 alone) | 68.4% of 579 | 2.52 |

How each change moved 2025-26's championships, on the 527 games where both clubs were known from outdoor games or the
prior (the experiments' set) and on all 618:

| Model | 527 games | All 618 |
|---|---|---|
| §52's (no indoor games, no program) | 71.0% (2.42) | 70.4% (2.50) |
| + indoor games | 77.0% (2.23) | 76.1% (2.32) |
| + program only | 72.5% (2.37) | 72.5% (2.43) |
| **+ both, as built** | **76.1% (2.20)** | **75.2% (2.29)** |

The program costs about a point of championship winners against indoor games alone, and buys margin error there and
about two points of showcase and indoor winners (2026-27's showcases 68.0% against 65.6% without it, before Meadowbrook
was added), so it stays. The experiments' scratch harness reached 77.8% with indoor games alone on the same 527 games;
the build is a point under it, from the hand review of the indoor teams' clubs (53.6) and the qualifiers added since.
With so many close games and draws, about three in four to four in five championship winners is likely the ceiling of
any rating from these data.

### 53.2 Indoor games

The 2026 National Indoor Tournament (U-14's two waves, U-16's and U-19's pools and tiers, archived for /club-results)
and every National Indoor Tournament Qualifier captured (DATA-SOURCES §1.16g) are rated as `indoor` events: each team
of each event its own side, like a showcase's, and each game at `indoorWeight` 1, an outdoor game's weight. Indoor
results are evidence of a club's strength only: USA Field Hockey's indoor ranking, if any, is not this. Weights 0, 0.5,
1 and 1.5 were tried: 0 lost four points of championship winners, 0.5 to 1.5 were within a point of each other.

### 53.3 A program across age groups

A side's strength is now **program + age-group effect + the side's deviation**, all three age groups of a season fit
at once (`fitSeason`). The program, shared by a club's U-14, U-16 and U-19, is pulled toward 0 with `lambdaProgram` 3
(three games' worth; 1 and 10 were worse), so a club strong at one age group starts above average at the others until
their own games say otherwise. A team no club claims has no program. The normal equations are solved by conjugate
gradients with the diagonal as preconditioner (`solveNormal`): a season holds some 3,000 sides, too many for §52's
dense solve two hundred times over, and a season with resampling builds in about six seconds.

### 53.4 How a game is predicted

`predictStrength`: at a championship, the club's championship side if it has played, else its best side (its rating);
at a showcase or indoor event, its **effect** (program + age-group effect), since a club need not bring its best there
(§51.4): showcase margin error 3.12 against 3.00 in the experiments. Best side stays the rating and the ranking order:
at championships it picked 71.2% against the effect's 66.8%. *Revised by §60: the best side stood in for a club's depth,
and the depth itself predicts better.* The rating file now carries each club's `effect` beside
its `rating`.

### 53.5 Last season's weight

`priorShrink` is 1 at every age group (§52.4's 0.5 was set under a weaker club pull). First chosen on 2026-27's
showcases alone; confirmed once 2024-25 was captured (§53.8) and 2025-26 had a prior too: over both seasons' events,
1 picks 65.9% of winners, 0.75 65.5%, 0.5 65.0% and 0.25 64.2%, with margin error within 0.03 of each other (0.75 and
0.5 edge 1 on showcase margin error alone).

### 53.6 The indoor teams' clubs

Every indoor team is tied by hand as §52.1's are, in `data/field-hockey/club-rating/club-identity.json` (since
2026-12-20 `data/field-hockey/national-clubs.json`, §56; renamed from
`clubs.json`: `scripts/refresh/refresh-player-registry.sh` commits every `data/*/clubs.json` git finds, and git's `*` crosses
folders). Added: the indoor-only clubs USA Field Hockey ranks (Hereford, Stealth, Majestx, Richmond Panthers United)
and others it does not (CNY, Capital District Stampede, Recon, Norlanco Stix, Stateline, TGT, Long Island); prefixes for
"Next Level (PA)", "MJK" (Mid-Jersey Knights), "PGH Venom", "SOMD" and others; and `teams` entries for names a prefix
cannot settle (Freedom HKY's "FREEDOM 1", ELITE's "ELITE U16 Black", Hartford Havoc's "Havoc Blue"), each with why.
Left out, with why: "Stampede U14" and "Stampede U16 Lime" (two New York Stampedes), "Power Blue" (PA Power or
PowerHouse), "U 19 SHR". A team an event prints in two letter cases is one side under both names, and a game between
two teams of one club is one of the club's games.

### 53.7 Adding a qualifier, and what is still to collect

- **2026-27's qualifiers** are on TourneyMachine: once one has finished, add a line to `src/ingest/tournament-captures/nitq-editions.ts`
  (its TourneyMachine id, dates, venue and its row of USA Field Hockey's host table), then `pnpm fetch-past-results
  --set ranking --edition nitq-<site>-<NIT year>` (a qualifier is named for the NIT it leads to: December 2026's are
  2027's), tie its new team names (the test lists them) and `pnpm
  build-club-rating`. The rating reads every qualifier listed.
- **2025-26's** were not on TourneyMachine: `pnpm fetch-nitq-sheets` reads USA Field Hockey's PDF sheets
  (`src/ingest/tournament-captures/nitq-sheets.ts`), one per site and age group, listed in `NITQ_SHEET_SITES` with the aliases a sheet's
  crossovers need ("NL Blue" for "Next Level u16 Blue"). Most of 2025-26's sites turned out to be on TourneyMachine
  after all (§53.8); Meadowbrook alone posted sheets, and The Training Center's results are nowhere to be found.
- **2024-25**: captured (§53.8), but for the 2024 Shooting Star, two 2025 regional brackets and Region 5's U-19 sheet.
- The Winter Escape's open division, left out here because its teams name no age, is rated since §68.2, 2025's with it.
- **Every other event still to capture is listed in §68.4.**

### 53.8 The 2024-25 season, and where the rating stands (2026-12-20)

> Where it stands now: §66.4.

Owner asks, 2026-12-20, before merging: "So before merging I thought we said we could get the accuracy up to 80+.
What changed?", then "Ok let's wait for the 24-25 data and see where we are." 80% was never measured: the best was
77.8% of 2025-26's championship winners in a scratch harness, with "about three in four to four in five" as the likely
ceiling (§53.1).

**Captured** (DATA-SOURCES §1.16h, `src/ingest/tournament-captures/rating-history-editions.ts`, `src/ingest/tournament-captures/nitq-editions.ts`), all as
rating inputs only: the 2024 National Hockey Festival, the 2025 Sunshine Showcase, the 2025 National Indoor
Tournament (U-14, U-16, U-19), 17 TourneyMachine tournaments of the 2025 Regional Club Championships, the 2025 NCC, 14
of 2024-25's 14 qualifier sites (ten on TourneyMachine, four as sheets) and 13 more of 2025-26's (on TourneyMachine: the
season's pages link none, but the tournaments exist). The rated games went from 4,565 to 9,651, with Cal Cup 2025's U-19 division, left out while 2024-25 had nothing else (§52.3), now rated beside them. Not found: the 2024
Shooting Star, the 2025 Winter Escape, the 2025 Region 7 U-16 and Region 8N U-14 brackets (USA Field Hockey links no
results), Region 5's 2025 U-19 sheet (one PDF, not read) and The Training Center's 2026 qualifier. 87 new team names
needed a hand tie (`club-identity.json`), and Cal Cup 2025's "SoCal Whipits" one more: 23 new clubs, prefixes for spellings ("HHFHC" is Hartford Havoc, "Rye
Academy" Rye FHA, "W C EAGLES"), and 19 names left out for want of a source ("Elite", "Thunder", "Storm"). Brighton's and Ithaca's 2026-27 qualifiers
(December 19-20) then added 167 games. Ithaca's U-19 had "Surge Orange" and "Surge Black", and both are
Electric Surge's colors (USA Field Hockey's 2016 U-14 NIT team list prints "Electric Surge Black" and "Electric Surge
Orange"), so "Surge Orange", one of the 19 until then, is tied too. "SI Huskies" and "Stampede U19 Black" are left out.

**The forward-chain test**, as built (2024-25 has no prior, so its numbers are a first season's):

| Season, events | Winners picked | Margin error |
|---|---|---|
| 2024-25 championships | 71.4% of 569 | 2.46 |
| 2025-26 championships | 74.5% of 685 | 2.30 |
| — U-14 / U-16 / U-19 | 71.8% / 78.2% / 72.9% | |
| 2025-26 showcases | 62.5% of 1,052 | 2.73 |
| 2025-26 indoor | 64.3% of 2,190 | 3.17 |
| 2026-27 showcases | 68.7% of 588 | 2.56 |
| All seasons, all events | 65.8% of 6,569 | 2.89 |

What 2024-25 adds, on the same 2025-26 games predicted with and without it: championships 75.1% against 74.6% (642
games, margin error 2.29 against 2.31), showcases 65.8% against 62.9% (407), indoor 63.5% against 60.6% (1,682). It also
lets 2025-26's showcases and indoor games be predicted at all for clubs with no earlier 2025-26 game: 1,052 showcase
games against 407. 2026-27's showcases are unchanged (68.7%). §53's parameters were swept again on both seasons: no
change is worth a point (`lambdaClub` 5 gains 0.3 overall; `lambdaProgram` 1 gains 1.3 on championships and loses as
much on showcases and indoor), so they stay.

So the rating picks about three championship winners in four. A quarter of decisive championship games go against
the better-rated team, many by a goal; more data has moved that by half a point, not five.

## 54. NFHCA Winter Escape Showcase (2026-12-20)

*Since §57 (2026-12-20) these pages are at `/tournaments/winter-escape/2027`; `/winterescape` and its old addresses redirect there.*

Owner ask, 2026-12-20: "Create a PR for the Winter Escape update." The NFHCA Winter Escape Showcase (Jan 15–17, 2027,
Boombah Sports Complex, Sanford, Fla.; the NFHCA with Performance Sport Events) posted its schedule on TourneyMachine
on 2026-12-17: 136 teams and 340 games in an Open 11v11 division and 7v7 divisions for U10, U12 and U14. It leaves
§38's pre-event page (§38.5) and joins the `/festival` family as a fourth event under `/winterescape`, read from
TourneyMachine's HTML pages as §49's `/nitq` is. §35, §37 and §49.1 hold for it except where this section says
otherwise. Five California teams play, all in the Open division: HTC CA and HTC CA 2, Myto, RUSH Devils and NorCal
Wolves (a NorCal Impact team).

### 54.1 What the pages source learned

`src/ingest/sources/tourneymachine/pages-event.ts` and `src/ingest/sources/tourneymachine/feed-event.ts` (DATA-SOURCES §1.16i):

- **Divisions left out.** The tournament page lists three showcases beside the four divisions (GK/Shooter Showcase,
  READY2PLAY, UCS): sessions for individual players. `skipDivisions` now applies to the pages source too, and
  `scripts/refresh/fetch-festival.ts` does not fetch their pages. A division's key is still its place in the page's full list
  (Open 2, U10 4, U12 5, U14 6). A division added or removed before another would move that key; nothing outside one
  read depends on it (URLs use slugs, and the committed file's games are matched by division slug and game number).
- **"OPEN Division".** No age in the name: `divisionLabels` gives it slug `open` and short "Open", after the aged
  divisions and before adults.
- **Fields by letter.** "Boombah Sports Complex - A1": `tmPageField` gives id `field-a1`, name "Field A1" and a
  number that orders A1…C4 (letter × 100 + number); "Legacy Center - Field 1" reads as before.
- **Pool places without "Pool".** "A 1st Place" is Pool A's 1st.
- **A side fed by another game.** "Bracket Winner B1" and "Bracket Loser B1" (U12's B21 and B22). The schema's side
  gains `from: { game, outcome: 'winner' | 'loser' }`: a placement side has exactly one origin, a pool place
  (`source`), another placement game of its division (`from`) or, below, words alone (`labelOnly`). Once the staff
  name the team, the committed file's `from` is kept, as its `source` is (§49.1).
- **Stand-in entries.** U10's pool table lists "U10 1st Place*" and "U12 5th Place*" as if they were teams, with one
  game, P11, between them. An entry pair that each play only that game and are both named as a place (or, on a later
  read, whose game the committed file already holds as such) is taken out of the pool and the teams, and the game is
  a placement game on the next free row of the first bracket column. "U10 1st Place" in a one-pool division is that
  pool's 1st (`source`); "U12 5th Place" names no pool of this division and U12 has two, so the side is
  `labelOnly: true`: the pages print TourneyMachine's words and claim nothing more. If the entry is later renamed to
  a team of the division, the side takes that team.

### 54.2 Placement games, not finals or crossovers

`placementWord: 'placement'` (`placementNouns`: "Placement games", "placement game"). The club packet says only that
"7v7 will be awarded medals", not which games decide them, so nothing is called a final, a title or a champion.

- A game's label is what feeds it: "1st v 4th", "Winners of B1 and B2", "Losers of B1 and B2", "1st v U12 5th Place"
  (`finalLabel`). A fed side reads "Winner of B1" until TourneyMachine names the team; the pages do not read the
  feeder's score ahead of it.
- The division's summary (`placementSummary`, src/site/features/tournaments/event/division-view.ts) says the pairings in words, pool
  by pool as TourneyMachine has them (U12: "Pool A: 1st v 4th and 2nd v 3rd. Pool B: 1st v 2nd and 3rd v 4th. Then
  B21 (winners of B1 and B2) and B22 (losers of B1 and B2)."; U14: Pools B and C by place, "Pool A has no placement
  games"; U10's P11 with TourneyMachine's words for its other side), then the packet's sentence.
- The bracket's columns are titled by the pools that feed them, following `from` back to the pools (`sourcePools`);
  two pools that no game pairs read "Pools A and B", not "Pool A v Pool B".
- A team's placement path (§35) reads "If 2nd in Pool A: plays Pool A 3rd", and a pool no placement game is fed from
  says its pool games are the whole schedule.

### 54.3 The Open division, and no tiebreak claimed

The Open division is pool play alone: 12 pools of 8 or 10, each team playing five games inside its pool, so a pool is
not a round robin. The division page says so, with the packet's "does NOT recognize pool winners for the 11 vs 11 age
divisions": "No placement games in this division, and the showcase recognizes no pool winners in 11v11. Each team
plays 5 games, all against teams of its own pool, so not every team of a pool meets."

The packet states no points system and no tiebreak order. `tiebreak: 'points'` is new: tables stay in TourneyMachine's
order with its points column, two neighbours level on points share a rank ("=1"), and the pages name no rule that
would separate them (no "3 points for a win", no goal difference order, no head-to-head or shoot-out). A placement
side fed by a shared rank stays open until TourneyMachine names the team; the path says the order is the one the
event staff post.

The packet says nothing of a placement game level at the end either, so `placementTie: 'unstated'` (the other three
events' rules send one to a shoot-out, `'shoot-out'`): a level final score shows as it is, with no winner and without
the other events' "Tied — shoot-out" note, and a side that game feeds stays its slot ("Winner of B1") until
TourneyMachine names the team (review of PR #392).

**Between two rounds of placement games** (review of PR #392). U12's B21 and B22 are fed by B1 and B2 (`from`). A
team's placement path lists them under the game that feeds them, each with its condition and no score read ahead:
"Then B21 with a win (Sun 10:00 AM ET · Field C1) or B22 with a loss (Sun 10:00 AM ET · Field C2)"; once
TourneyMachine names the team in one, "Then plays …". After B1 is final and before B21 names its teams, the team has
no next game on the schedule, yet its schedule is not over: `TeamCardModel.fedAhead` ('B1') makes the card's and the
team page's Next line "A placement game, set by its result in B1", not "No more games on the schedule". Once the
feeding game is decided only the team's own outcome counts; a level one keeps both.

Games are "55 minute games (2 x 25 min halves)" (`statedGameMinutes` and `scheduleGameMinutes` 55). One venue, so a
game row shows its field alone ("Field B3"). Saturday's 2 to 4 PM showcase break is said in "About these results";
only 7v7 games are listed in it.

### 54.4 Routes, surfacing, following

The six routes under `/winterescape` (divisions `u10`, `u12`, `u14`, `open`), prerendered and in every registry as
§37.2; `app/winterescape/page.tsx` renders `HubPage` where it rendered `UpcomingEventPage`, so the URL holds. The More
sheet's "Winter Escape" row stays. A home notice ("NFHCA Winter Escape Showcase", "Sanford, Fla. · Jan 15–17", "Results
and pool tables") comes after the other three, with its own over-stamp (`<html data-wes-over>`). The hub's California
section lists NorCal Wolves under Northern California and HTC CA, Myto and RUSH Devils under Southern California; the
site's club pages for NorCal Impact, HTC and Myto link "At the NFHCA Winter Escape Showcase" (HTC's two, California
first). RUSH Devils is a joint squad (§51.3), so it links no site club. Follows: key `scvalfh.winterEscapeTeams`,
`<html data-wes-follow>`, restamp `__sxWes`. The head script with the fourth row is 950 B, over its 896 B line; the
line is re-set by its own rule (measure × 1.12, rounded up to 128 B) to 1,088 B.

Clubs (`data/field-hockey/winterescape-clubs.json`, since 2026-12-20 the `winterescape` event of
`data/field-hockey/national-clubs.json`, §56): 75 curated, 68 of them carried from the other events' files with
their evidence where the match prefix fits these team names (the organizer and the name strings are Shooting Star's);
Myto, RUSH Devils, Next Level (PA) and Pine Tree Premier are new, with quotes (DATA-SOURCES §1.16i). Shooting Star's
Next Level is the Maryland club and is not carried: USA Field Hockey lists "Next Level (PA)" at Lancaster, Pa.

### 54.5 Refresh

`.github/workflows/update-data-winterescape.yml`, §49.5's job with `--event winterescape`, the event's tests
(`tests/data/winterescape-file.test.ts`) and copy check (`tests/site/features/tournaments/winterescape-pages.test.ts`), window Jan 15–17 Eastern.
Games start on the hour and are scheduled as 55 minutes, so the derived runs are every 10 minutes (:07 to :57) from
the first slot's end until about an hour after the day's last, with one catch-up a day. The earliest run is 14:07
UTC, so UTC hour 13 (the NCVA refresh's) is untouched and `cronClearHoursUtc` is empty. Five page reads a refresh,
the Open division's about 1.1 MB. The frozen slots are `tests/fixtures/winterescape/slots-2027.json`. The job fires
only once the file is on `main`.

### 54.6 Budgets

By §37.7's rule (measured × 1.12 over the `schedule` baseline, 117.6 KB, rounded up to 0.1), from the larger of the
committed file and the same file with all 340 games final and every placement side named, built 2026-12-20:

| Page (HTML gzip) | Committed | All final | Limit (multiplier) |
|---|---|---|---|
| `/winterescape` | 49.1 KB | 51.5 KB | 0.5 × |
| `/winterescape/schedule` | 60.2 KB | 66.1 KB | 0.7 × |
| `/winterescape/clubs` | 34.9 KB | 35.5 KB | 0.4 × |
| Largest division (Open) | 62.1 KB | 66.1 KB | 0.7 × |
| Largest club (Key Biscayne) | 33.3 KB | 35.7 KB | 0.4 × |
| Largest team | 22.9 KB | 23.3 KB | 0.3 × |

First-load JS is held to `standings` + 24 KB like the other events' (476–479 KB). The data files are 281 KB and 77 KB
raw: the game file is the largest of the four events' after Shooting Star's, the Open division's 265 pool games being
most of it.

**The vinext server's memory cache.** The event's 233 pages (466 `.html` and `.rsc` files, 57,204,546 bytes) took
`dist/server/prerendered-routes` from 763,620,234 to 820,824,780 bytes, past `cacheMaxMemorySize`'s 768 MB
(805,306,368 bytes): `vinext start` evicted the earliest-seeded routes while seeding, and the pull request's vinext
smoke answered `x-nextjs-cache: MISS` for 619 pages (`/schedule`, the JV game pages, the festival's club pages). The
setting had not been measured since 2026-10-06 (367,917,653 bytes) and was at 0.95 × before this change. By its own
rule in `next.config.ts` (at least 2 × the folder, rounded up to a multiple of 128 MB) it is now **1,664 MB**
(1,744,830,464 bytes, 2.13 ×).

## 55. The National Indoor Festivals in the club rating (2026-12-20)

Owner asks, 2026-12-20: "Should we add the NIF OC to our club rankings algorithm?", then, after the answer (neutral on
the forward-chain test, but it fills a thin 2026-27 and is USA Field Hockey's own event): "Ok let's add both the NIF and
the NIF OC." USA Field Hockey's National Indoor Festivals, February's in Virginia Beach (NIF) and since December 2025
a second in Ocean City, Md. (NIF OC), are now rating inputs, captured like the qualifiers (DATA-SOURCES §1.16k,
`src/ingest/tournament-captures/nif-editions.ts`). §51.1 had left out "indoor events other than USA Field Hockey's"; the festivals are
USA Field Hockey's, and they were missing only because nobody had captured them. No page shows the rating still.
(`data/field-hockey/club-events.json` leaves the festivals out of the NorCal club calendar for its own reason, no
Northern California club lists them; that stays.)

### 55.1 What is rated

The 2025 and 2026 NIF and the 2025 and 2026 NIF OC: 591 games in the girls' divisions, every division captured. Rated:
U-16 and U-19 at all four, and U-14 only where TourneyMachine names it girls (the 2025 NIF's "Girls U-14", the 2026
NIF OC's "U-14 Girls"). Each event
offered a U-14 Co-Ed beside U-14 Girls; the 2026 NIF and the 2025 NIF OC print one "U14", and the 2026 NIF's holds
teams from the 2025 NIF's co-ed U-14, so neither is rated as a girls' division (*since §70 those two and the 2025 NIF's
"Co-Ed U-14" are rated, as divisions co-ed teams play in*). U-10 and U-12 are co-ed and
never rated. The 2026 NIF OC (Dec. 19-20) was captured on 2026-12-21, once all 201 of its games were scored.

### 55.2 The teams' clubs

Tied by hand as §53.6's were (`club-identity.json`, checked 2026-12-20; now `national-clubs.json`, §56), most by the clubs' existing prefixes. New:

- **Clubs** seen nowhere else, each with every age group under one name: Delaware Surge ("Delaware Surge Kona",
  "… U16 Pipeline"; never Electric Surge's or Elevate/SURGE's "Surge"), RAM, CFHC, Beastie Elite, Steel FHC and
  Sistas with Stix. None is in USA Field Hockey's December 2026 rankings, so none has a state.
- **SFH is not SF Hawks.** The prefix "sfh" was San Francisco Hawks'; it is now a club of its own (*Sun Field Hockey,
  §62*). Shooting Star's
  club file (`shootingstar-clubs.json`) already kept "SFH" apart as a club outside California, and its teams play
  eastern events: "SFH U14 Purple" and "SFH U14 Orange" at the 2026 U-14 NIT in Manheim, Pa., where SF Hawks played as
  "SF Hawks U14 COED"; "SFH U16" at Shooting Star 2026 and the Millersville qualifier; three teams at the Ocean City
  festivals. Those three earlier names (2025-26 and 2026-27 games) leave SF Hawks' rating; the 2025-26 championships
  check went from 74.3% to 74.5% of winners with it.
- **A prefix** "paac" for PA Accelerated: USA Field Hockey's 2021-22 qualifier assignments list "PAAC TOUGH" under the
  club PA Accelerated.
- **`teams` entries**: "Little FireStyx" and "… II" (Firestyx's U-14; Firestyx plays every other age group at the same
  festival), "Xtremee" (NoVa Field Hockey Xtreme, whose U-16 team at the same festival is "Xtreme"), Summit's "U16 Monroe", "U16 Madison" and "U19 Kinsman" (its 2025 NIF teams were "Summit Monroe",
  "Summit Madison" and "Summit Kinsman"), "Nova Extreme" (NoVa Field Hockey Xtreme) and "Hammer U16 Blue" (Hammers).
- **Left out**, with why: "Hockey Rocks" and "Hockey Rocks Gold" (Saints FHC plays as "Saints Hockey Rocks", in the
  same division as "Hockey Rocks", and no page says whether the bare name is Saints'), "STORM U16" and "STORM U19"
  (as §53.6's "Storm"), "Rebels U16".

Of the 2,024 team names the rating already read, only the three SFH names changed club (each checked against the file
before).

### 55.3 A festival's weight

At an indoor game's weight (1, §53.2) the festivals cost the forward-chain test (§53.1) about a point of 2025-26
championship winners: almost all of it from the 2026 NIF, played two months before the regionals. The 2025 NIF and the
2025 NIF OC alone moved nothing. A festival is where clubs bring their second and third teams ("HTC 3", "Hammers Blue
2"); its own games are the hardest the rating predicts (about half their winners), and at full weight they move a
club's program, which its championship side shares (§53.3). So festivals are a role of their own, `festival`, with
`festivalWeight` (`src/ingest/club-rating/model.ts`), and the check reports them apart.

| Festival games' weight | 2024-25 championships | 2025-26 championships | 2025-26 showcases | 2026-27 showcases | Every outdoor game |
|---|---|---|---|---|---|
| Not rated (before) | 71.4% (2.456) | 74.5% (2.305) | 62.5% (2.736) | 68.5% (2.555) | 68.5% (2.549) |
| 0 | 71.3% (2.454) | 74.5% (2.304) | 62.6% (2.743) | 68.5% (2.557) | 68.5% (2.552) |
| **0.25, as built** | **71.5% (2.453)** | **74.5% (2.307)** | **62.7% (2.740)** | **68.5% (2.557)** | **68.5% (2.551)** |
| 0.5 | 71.1% (2.459) | 74.0% (2.314) | 62.8% (2.741) | 68.5% (2.558) | 68.4% (2.554) |
| 1 (an indoor game's) | 71.1% (2.463) | 73.6% (2.321) | 62.5% (2.741) | 68.2% (2.560) | 68.1% (2.556) |

Winners picked (margin error in goals), measured on 2026-12-21 with all four festivals and the SFH split (55.2). "Every
outdoor game" pools the championship and showcase lines of all three seasons. "Not rated" and 0 differ only in which games the check can predict: at 0 a
club the festivals alone had shown counts as known, so its later games are predicted too. 0.25 is within a fifth of a
point of leaving the festivals out on every outdoor line, and keeps their games in the fit. `tests/ingest/club-rating/club-rating-forecast.test.ts` holds the
championships within half a point and a hundredth of a goal of leaving them out (the winners over both seasons together
since §68.5).

### 55.4 What the festivals add

Clubs USA Field Hockey ranks but the rating saw seldom (Delaware Surge, RAM and the Virginia and Maryland clubs whose
indoor season is the festivals), and, from the December festival in Ocean City, games early in a season that has few
(2026-27 had the Thanksgiving showcases and the first qualifiers alone; the 2026 NIF OC adds 128 games). Their own
games are predicted at 56% (2024-25), 51% (2025-26) and 54% (2026-27, the NIF OC) of winners; the check prints them as
`festival`.

### 55.5 Adding a festival

Once one has finished: a line in `src/ingest/tournament-captures/nif-editions.ts` (its TourneyMachine id, from USA Field Hockey's event
page; its girls' divisions, U-14 only where TourneyMachine names it girls), `pnpm fetch-past-results --set ranking
--edition <id>`, its new team names tied (`tests/data/club-rating-file.test.ts` lists them), `pnpm build-club-rating` for
each season it changes, and the rated-game count in that test.

## 56. One national club registry (2026-12-20)

Owner ask, 2026-12-20: the tournament pages and the national clubs better organized and unified. Field hockey had three
lists of clubs outside California that did not know about each other: one curated clubs file per tournament
(`festival-clubs.json`, `shootingstar-clubs.json`, `nitq-clubs.json`, `winterescape-clubs.json`, §35.2, §37, §49.8,
§54.4), which repeated 71 of their 145 club slugs with the same region, website, description and evidence, and the
rating's club identity file (`club-rating/club-identity.json`, §52.1), which named 131 of those clubs again, 44 of the
tournament slugs under another slug. They are now one file, `data/field-hockey/national-clubs.json`. `data/field-hockey/clubs.json` (the 28
California clubs with players and club ties, `/clubs`) is not part of it; a registry club links to one of those by
`siteClub`, as before. Each registry club with a team at a tournament here has a page listing all of them,
`/national-clubs/<club>` (§59).

### 56.1 The file

- **`clubs`**: each club once. `slug`; `name`, the display name the tournament pages print; `state` and `usafh` as USA
  Field Hockey's December 2026 rankings list it, with the identity file's `note` and `joint`; `ratingName` where the
  rating printed another name (73 clubs, so the rating files print what they printed); `match`, its prefixes; the
  profile the tournament files carried (`region`, `california`, `norCal`, `siteClub`, `website`, `description`, each
  only with `evidence`); `aliases`, the slugs its tournament pages had before (44); and `programOf`, the club it is a
  team or program of.
- **`teams`**: the identity file's name-keyed ties, for the rating.
- **`events`**, by the event's data name (`festival`, `shootingstar`, `nitq`, `winterescape`): that file's own
  `checkedOn` and `sources`; `clubs`, the slugs of the clubs researched for it; `overrides`, what the event says of a
  club otherwise (an extra prefix, or the name, region, website or description its pages printed); and `teams`, a team
  name tied to one of its clubs or to none.

The contract is `src/domain/tournaments/national-clubs-schema.ts`, the read rules `src/domain/tournaments/national-club-registry.ts` (an event's view of its
clubs, `eventClubs`; `tieTeam`; `rootClub`; `findNationalClub`, which also takes an old slug), and the bundled file is
`src/store/tournaments/national-clubs.ts`, which checks every `siteClub` against `clubs.json` at import. None of them reads
the filesystem. The tests are `tests/store/tournaments/national-clubs.test.ts`.

### 56.2 One rule ties a team to a club

`src/domain/tournaments/national-club-match.ts` is the one rule both sides use: an exact `teams` entry, else the longest prefix the name
starts with at a word boundary, after lower case and a leading age token are taken off, else no club. It is the
rating's old rule, which also takes off TourneyMachine's '*' and reads "U 16" and "16U" as age tokens; every team of
the four tournaments resolves as it did under the pages' old rule.

- **At an event** (`src/store/tournaments/live-event-files.ts` `resolveFestivalClubs`) a team is tried against the event's own clubs
  only: their prefixes, the event's extra prefixes (which win over another listed club's), and the event's `teams`. A
  team none ties takes an automatic club of its own name, as in §35.2.
- **For the rating** (`src/ingest/club-rating/identity.ts`) a team is tried against every club and the registry's
  `teams`; a program's team counts for its parent, and a joint squad ranked together takes its members' teams (§51.3).

An event lists its clubs because a prefix that is right for the rating can be wrong at an event that was researched
without it. Tried against every club, 156 of the 718 teams of the four tournaments would have changed club, most of them
at NITQ sites read after their clubs were (Collegeville, Downingtown, Ithaca), where a team no club was researched for
takes an automatic club by design.

### 56.3 How the files were merged

- **The rating's slug wins.** Where a tournament club was a rating club under another slug (`san-francisco-hawks` and
  `sf-hawks`, `fhl` and `fh-life`, `htc` and `htc-fhc`), the two are one club under the rating's slug, and the
  tournament slug is an alias. Its tournament pages moved with it (`/festival/clubs/sf-hawks`); the old URLs are not
  sent on yet.
- **Programs.** A tournament club that is a team or program of a rating club, not the club itself, stays a club of its
  own with `programOf`: NorCal Wolves (NorCal Impact's) and Omega Blue (Omega's). Its pages are unchanged, and the
  rating counts its games as the parent's, as before. HTC CA stays its own club, not a program: the rating ranks HTC-CA
  apart from HTC FHC (§51.2).
- **Profiles.** Where two tournament files said different things of one club, the most recently checked file gives the
  club's value (Winter Escape, then the NITQ, then Shooting Star, then the festival); a null is no claim. The older
  event keeps what its pages printed as an override, so no page changed: Blue Star, Mid-Jersey Knights and Summit at the
  festival, Next Level (PA) at Shooting Star, and the descriptions Shooting Star and Winter Escape did not carry.
  Evidence is the union of every file's, each quote once.
- **Prefixes.** A tournament prefix is the club's own unless the rating ties that text, or a team name it lists,
  elsewhere; then it is the event's. So "styx" and "rise" are Shooting Star's and Winter Escape's alone (the rating
  left "STYX 16" and "Rise U19" untied until §69.3, and ties each such name by hand), as are "alpha - empower", "elevate/surge" and Shooting Star's three (and, until §63 tied it club-wide, "sws")
  Next Level (PA) names.
- **One team tie.** Winter Escape's "Ambush" is tied to no club: Charlotte Ambush is a Winter Escape club, and its
  rating prefix "ambush" would otherwise have taken a team the event left unattributed.

Every team of the four tournaments has the club, name and profile it had (only the slugs above changed), every name
the rating reads resolves as before, and both rating files rebuild byte for byte.

### 56.4 The teams no club claimed (2026-12-21)

Owner ask, 2026-12-21: "go ahead and do the research." A team ties only to the clubs researched for its event (§56.2),
so the three NITQ sites read on 2026-12-20 with no research, and the 23 Winter Escape teams the first pass left, stood
as 124 clubs made from team names: "MAYHEM Blaze" and "MAYHEM Blizzard" were two clubs, and neither was Mayhem. The
research (DATA-SOURCES §1.16d and §1.16i) put each club on its event's list where a page or the name itself settles
it:

| Event | Clubs made from names, before | After | Teams still with no club |
|---|---|---|---|
| NITQ, Collegeville | 34 | 1 | Stampede U16 Lime |
| NITQ, Ithaca | 38 | 1 | Stampede U19 Black |
| NITQ, Downingtown | 37 | 1 | U19 Purple |
| Winter Escape | 15 | 4 | YOLO TEAM 1 and 2, Storm U14, Storm/LIFT, Ambush |

- **No rule changed.** The `nitq` list grew from 9 clubs to 50 and the `winterescape` list from 75 to 86; four clubs
  are new (RNY Field Hockey, Rocky Mountain FHC, Cross River Combo, Live Oak Field Hockey). A team left with no club
  is a `teams` entry of its event tied to none, so the next read does not look like new work.
- **A name alone is enough when it is the club's own** and USA Field Hockey's club finder shows one club of it. A
  bare word two clubs share is not: "Stampede", "Storm" and "Purple" stay untied, as the rating leaves them.
- **One correction.** Elite H is a New York club, not CT Elite; its Connecticut region and website are gone.
- **Addresses.** A club made from a name had a page at its name's slug. Those 95 pages are gone and are not
  redirected: they were two days old at the NITQ sites and a week old at the Winter Escape, and a name-made club's
  address was never stable (a new team could regroup it).
- The festival's two name-made clubs (the adult teams Stars and Stripes) are by design (§35.2).

## 57. One home for the tournament pages: /tournaments (2026-12-20)

Owner ask, 2026-12-20: "So I want all of the tournament pages to be better organized and unified … Feel free to move
URLs around also although ideally there would be a redirect from the old URL." Five events had grown five top-level
route folders (`/festival`, `/shootingstar`, `/winterescape`, `/sunshine`, `/nitq` with each site under it), five
More-sheet rows and as many lists of paths in the gates. They now live under one address, one route tree and one
registry. No page's content changed, beyond a breadcrumb at the top of each edition's pages.

### 57.1 The registry

`src/domain/tournaments/editions.ts` is pure (it reads `NITQ_SEASON` alone) and safe for any module. A tournament is a
**series** (the National Hockey Festival, Shooting Star Thanksgiving, the NFHCA Winter Escape Showcase, the Sunshine
Showcase, the NITQ season and each NITQ site) with **editions**, one a year. An edition's address is
`/tournaments/<series>/<edition>`:

| Edition | Address | Kind, state | Keyed by |
|---|---|---|---|
| National Hockey Festival 2026 | `/tournaments/festival/2026` | event, live | `festival` |
| Shooting Star Thanksgiving 2026 | `/tournaments/shootingstar/2026` | event, live | `shootingstar` |
| NFHCA Winter Escape Showcase 2027 | `/tournaments/winter-escape/2027` | event, live | `winterescape` |
| Sunshine Showcase 2027 | `/tournaments/sunshine-showcase/2027` | event, announced | upcoming id `sunshine` |
| The 2026-27 NITQ season | `/tournaments/nitq/2026-27` | season, live | `FESTIVAL_EVENTS.nitq` |
| Each NITQ site | `/tournaments/nitq-<site>/2027` | event, live | `nitq/<site>` |

Each edition carries its state, its club calendar id (`calendarId`), its archive id (`archiveId`: the series' archive
name and the edition, `national-hockey-festival-2026`, since the archive files name the festival's series that way),
the series' short address (`shortPath`, `/festival`), the address its pages had before (`legacyPath`) and, for an NITQ
site, the season it belongs to (`parentPath`). The registry finds an edition from a festival key, an upcoming id, a
calendar id, an archive id, a short address or the route's params. `src/domain/tournaments/live-events.ts` and
`src/domain/tournaments/upcoming-events.ts` take each event's `base` from it, so every page, link, follow card and feed that
built its paths from `base` moved with it.

`src/store/tournaments/tournaments.ts` is the server side: which editions have pages in this build (`editionHasPages`: a live
event once its data file is committed, an announced one while its id is known, the season always, and none outside
field hockey), and the params each route prerenders.

### 57.2 The routes

```
app/tournaments/page.tsx                                 the index
app/tournaments/[series]/page.tsx                        a series: its editions
app/tournaments/[series]/[edition]/layout.tsx            the edition's layout, with the breadcrumb
app/tournaments/[series]/[edition]/page.tsx              the hub: an event's, the season's or an announced event's
app/tournaments/[series]/[edition]/schedule/page.tsx
app/tournaments/[series]/[edition]/clubs/page.tsx
app/tournaments/[series]/[edition]/clubs/[club]/page.tsx
app/tournaments/[series]/[edition]/teams/[team]/page.tsx
app/tournaments/[series]/[edition]/[division]/page.tsx
```

Every dynamic route sets `dynamicParams = false`, so an address no edition has is a 404. The edition page dispatches
by kind: the NITQ season to its hub (§49.8), an announced event to its page before the schedule (§38), and a live event
to the hub of §35. The static segments `schedule`, `clubs` and `teams` outrank `[division]`, and a test holds every
division slug clear of them. The index lists the editions under way or just played (latest first), then those coming
(soonest first), each with a status line from its own data, never the reader's clock, and links to last season's
results (`/club-results`, on this index since §58) and the club calendar. An NITQ site is listed on the season's hub, not the index. The old
route folders and `components/festival/pages/nitq-routes.ts` are gone.

### 57.3 The redirects

`src/domain/tournaments/redirects.ts`, in field hockey's build alone, in this order (the first match wins):

1. **Renamed club slugs** (`clubRenameRedirects`): a `{ from, to }` pair sends the old club page, at its old address
   and (for Brighton) the single-site address, to the new club page in one hop. `next.config.ts` passes
   `tournamentClubRenames()` (`src/store/tournaments/tournaments.ts`): each curated club's former slugs in the club registry
   (§56), per edition whose pages have the club, 75 pairs today. A former slug that is another club's slug at an
   edition keeps its page. No rule's source is under `/tournaments`: an old slug never had an address there.
2. **The single-site NITQ addresses** of Dec 18-20, 2026 (`/nitq/schedule`, `/nitq/clubs/…`, `/nitq/teams/…`, `/nitq/u16`,
   `/nitq/u19`): 308 straight to Brighton's pages, before the site rules could read `schedule` as a site.
3. **Short names** (`/festival`, `/shootingstar`, `/winterescape`, `/sunshine`, `/nitq`): 307, temporary, to the series'
   current edition, so next year's edition can take the name.
4. **Old deep links**: 308, permanent, `/festival/:path+` to `/tournaments/festival/2026/:path+`, the same for Shooting
   Star and the Winter Escape, and for each NITQ site its old hub (`/nitq/brighton`) and its pages under it.

That is 42 rules with fourteen sites, 63 in `next.config.ts` in all on 2026-12-20, against Vercel's 1,024 a config;
`tests/domain/tournaments/tournaments-redirects.test.ts` runs `next.config.ts`' whole list through Next's own matcher, checks each old
address reaches its page in one hop, checks the order, and fails past 200 tournament rules or 900 in all. No moved
route had an Open Graph image of its own (each takes the root card), so there is no image to redirect. The follow
lists' localStorage keys (`scvalfh.festivalTeams` and the rest) did not change, so a reader's followed teams carry over.

### 57.4 The archive's link to this year's page

A past edition's `next.href` (`data/field-hockey/past-results/*.json`) keeps the series' short address (`/festival`).
It is the join key: a hub finds last year's results with `pastEditionForPage(edition.shortPath)`, and the archive's
"This year's event page" link resolves it through the registry (`editionOfShortPath`) to the edition's address, so
it never costs a redirect. §58.4 changed the hub's direction: it finds last year through its series. The data files were not rewritten; `tests/domain/tournaments/tournaments-registry.test.ts` holds every
`next.href` to a short address the registry knows.

### 57.5 Surfacing, and adding an event

The More sheet has one "Tournaments" row (beside "Club results", gone since §58) for the five. The home page's notices, the club
pages' event links, the freshness poll (`/tournaments/festival/2026/clubs`, a literal in the client leaf, which
`tests/site/features/tournaments/festival-freshness.test.ts` holds to the registry), the sitemap and the gates follow the registry. The club
calendar now links an entry that is an edition with pages here to it ("Tournament page on this site").

The gates derive from the registry where they can import it (`scripts/checks/lib/prerender-expectations.ts`,
`scripts/checks/assert-budgets.ts`, the smoke script's facts). To add a live event now:

- its edition in `src/domain/tournaments/editions.ts` (series, edition, `festivalKey`, `calendarId`, short and old addresses);
- its entry in `src/domain/tournaments/live-events.ts`, its data file, its `events` block in `data/field-hockey/national-clubs.json`
  (§56), and its lines in `src/store/tournaments/live-event-files.ts`' file and clubs maps;
- `EventLayout`'s own-event maps (`OwnEvent`, slugs and stylesheet) and the follow script's config (`FOLLOW_CONFIG`);
- its refresh workflow (`.github/workflows/update-data-<event>.yml`) and `tests/operations/workflows.test.ts`;
- its HTML budget lines in `scripts/checks/assert-budgets.ts` (the size multiples are per event);
- its literal addresses in `scripts/checks/a11y-axe.mjs` and `scripts/checks/smoke-server.sh`, which cannot import TypeScript.

An announced event turning live (§38.5) changes its edition's `state` and gains the above; its address stays.

## 58. Every archived edition under /tournaments (2026-12-20)

Owner ask, 2026-12-20, the same as §57's: the tournament pages "better organized and unified", old addresses
redirected. After §57 the live events lived under `/tournaments` and last season's results under `/club-results`
(§44), and the 76 editions kept for the club rating (§50) had no page. Every archived edition is now an edition of its
series under `/tournaments`, with the same header as a live one, and `/club-results` redirects there.

### 58.1 The editions

Each file of `data/field-hockey/past-results/` (16) and `data/field-hockey/ranking-results/` (79) is an edition at
`/tournaments/<series>/<edition>`: its file's `series`, and its id without the series and a dash
(`cal-cup-2026` is `/tournaments/cal-cup/2026`; `rcc-region-3-u14-2026` is `/tournaments/rcc-region-3/u14-2026`). The
archive's series `national-hockey-festival` is the URL series `festival`
(`src/domain/tournaments/editions.ts` `archiveAddress`). A live edition wins an address both have: the 2027 qualifiers at
Brighton, Collegeville and Ithaca are live editions, so their ranking files have no page of their own. That leaves 92
archived editions (16 past, 76 ranking-only) with 213 division pages.

`src/domain/tournaments/editions.ts` stays pure. `src/store/tournaments/archive.ts`, beside `tournaments.ts`, is the archive's side:
it reads both folders with node:fs at build time (`getPastEditions`, and `getRankingEditions` in
`src/store/tournaments/ranking-results.ts`, moved from `scripts/lib/`), never imports a file, and gives nothing on the Worker
or outside field hockey (`HAS_CLUB_RESULTS`). An archived edition has state `archive`, kind `event`, its set (`past` or
`ranking`), a label (`2026`, `2026 (U-14)`) and its file. Two files at one address fail the build.

A series with no live edition takes its name from its newest edition's, less the year and the age groups ("2026
Regional Club Championship, Region 8S (U-14 and U-19)" is "Regional Club Championship, Region 8S"), and its organizer
from the same file. A qualifier site is "Indoor Qualifier: <city>", under the NITQ season. Four names are set by hand,
where the editions' own names differ by age group or say nothing of the place: the NIT's Richmond, U-14 and U-16
weekends and the Virginia Beach National Indoor Festival. Forty-two series have an archived edition: 17 of the
registry's and 25 of the archive's alone. `tests/store/tournaments/tournaments-archive.test.ts` holds every name.

### 58.2 The pages

`[edition]/page.tsx` and `[division]/page.tsx` dispatch an archived edition to `ArchiveEditionPage` and
`ArchiveDivisionPage` (`src/site/features/tournaments/archive/pages/`, the old `/club-results` bodies). The schedule, clubs, club and
team routes stay live-only, and no archived division is named `schedule`, `clubs` or `teams` (the test reads all 219).
The header is a live edition's: the breadcrumb, then a tab row of the Overview and each division (`.sx-tabs`). Nothing
new is computed: no follow cards, no schedule page, no status line. The edition page adds "Other years", the series'
other editions with dates and place.

A ranking-only edition uses the same pages. Its teams are tied to no club, so it has no local teams' section, and its
About section says "Its teams are not tied to the clubs on this site." A division with no places says
"The source names no champion." Rosters follow §45. The ranking files' notes no longer say no page prints them.

A series page lists every edition, live and archived, newest first, each archived one with its dates, place and
champions.

### 58.3 The index

`/tournaments` keeps its live and coming editions first, then takes over the old hub: "Last season" (`#last-season`,
each past edition a card by region, `#norcal`, `#socal`, `#national`, each card anchored at its file id), "By club"
(`#by-club`), "No results found" (`#not-found`) and how the results were gathered (`#how-made`). Then "More results"
(`#more-results`): the ranking-only editions as a compact list by series, each year a link, with one sentence on what
they are. An "On this page" row links each section and the club calendar. The More sheet's "Club results" row is gone;
"Tournaments" covers it. A club page's "Club results" action links `/tournaments#last-season`.

### 58.4 Last year's link

§57.4 is simpler now. A live or announced edition finds last year's results through its own series
(`lastArchiveEdition` in `src/store/tournaments/tournaments.ts`: the newest archived edition of the series), so every NITQ
site's hub links its 2026 qualifier too. The archive's "This year's event page" link still resolves `next.href`
through `editionOfShortPath`, as §57.4 says.

### 58.5 The redirects

`src/domain/tournaments/redirects.ts` `clubResultsRedirects` adds, last, all 308s in field hockey's build alone:
`/club-results` to `/tournaments`, and for each past edition `/club-results/<id>` and `/club-results/<id>/:division` to
its edition and division pages here, one hop each. `next.config.ts` reads the past files' ids and series at config time
(`readPastEditionKeys`). That is 33 rules, 176 in `next.config.ts` in all on 2026-12-20. The ranking-only editions had
no old address, so they need none. An anchor on an old address (`/club-results#cal-cup-2026`) is kept by the browser
and lands on the same card of the index.

### 58.6 The gates

- `scripts/checks/lib/prerender-expectations.ts` reads both folders from the repository root (the gate runs from a scratch
  directory) and counts the archived editions and their divisions among the tournament families; `club-results` is out
  of the fixed pages.
- `scripts/checks/smoke-server.sh` counts the archive's divisions among the sitemap's `/tournaments` pages, fetches a past
  edition and division, the festival's 2025 edition and a ranking-only edition and division, checks three of the 308s,
  and 404s for an unknown year, an unknown division, an archived edition's `schedule` and `clubs`, and an unknown
  `/club-results` id.
- `scripts/checks/a11y-axe.mjs` samples an archive-only series page, a past edition and division and a ranking-only edition
  and division.
- `scripts/checks/assert-budgets.ts` moves the three `/club-results` lines to the index and the largest archived edition and
  past division, and adds a line for the largest ranking-only division. Measured on 2026-12-21 against `schedule`'s
  117.6 KB, by §24.6's rule: the index 40.7 KB (0.4 ×), the Cal Cup's edition page 27.3 KB (0.3 ×), the NIT's 2026
  U-14 Wave 2 64.0 KB (0.7 ×), the NIT's 2025 U-14 Wave 2, the largest ranking-only division, 57.7 KB (0.6 ×).
- `scripts/checks/assert-copy.ts` cuts the ranking files' team names, as the past files', before its "eliminat" check. It
  first joins the seams of Next's streamed payload, which split "SOMD Eliminators" across two chunks on the National
  Indoor Festival's U19 page.
- `tests/data/ranking-results-file.test.ts` now holds that no module imports a ranking file and that only
  `src/store/tournaments/ranking-results.ts` reads the folder.

## 59. Every tournament for a club: /national-clubs (2026-12-20)

Owner ask, 2026-12-20: the national clubs better organized and unified, but not under `/clubs`. `/clubs` is where the
owner goes to see club ties (§17), and a club from another state has none. So each club of the registry (§56) that
played at a tournament this site has pages for gets a page of its own at `/national-clubs/<club>`, listing every
tournament it played here. Field hockey only (`SPORT_FEATURES.nationalClubs`, `HAS_NATIONAL_CLUBS`); every other
build has no such route, and `/national-clubs` is its 404.

### 59.1 The routes

| URL | Answers | Pages |
|---|---|---|
| `/national-clubs` | "Which clubs played the tournaments here, and where are they from?" | 1 |
| `/national-clubs/[club]` | "Where has this club played, and how did each team do?" | 225 |

Both are static. `[club]` has `generateStaticParams` over the pages and `dynamicParams = false`, so
`/national-clubs/nope` is the root 404. The code is `src/store/tournaments/national-club-directory.ts` (which team is whose, and which
club has a page), `src/store/tournaments/national-club-archive.ts` (the archived editions, the tournaments family's),
`src/site/features/tournaments/clubs/national-club-view.ts` (the view models) and `src/site/features/tournaments/clubs/NationalClubsPages.tsx`.
The route files are thin.

- **The index.** California's clubs first, then one section per state A to Z (by its full name; a country such as
  Canada or England is a heading of its own), then the clubs with no state, under "No state listed". A row of links
  jumps to each section. A club is California's when the registry says so (`state` CA, `california`, or a `siteClub`).
  Each row: the club's name linking its page, its hometown where the registry gives one, and its number of events. A
  joint squad's row says whose it is ("Joint squad of RUSH and Ventura County Red Devils (VCRD)"). The intro links
  `/clubs` for California's players and club ties.
- **A club's page.** The club's name; its region (or its state's name) only as the registry has it; the registry's
  description and website where present, printed as they are. A club with a page on `/clubs` links it ("SF Hawks on
  this site: players and club ties"), and that page links back (§59.4). Then its tournaments, newest first, grouped by
  school-year season (Aug 1 to Jul 31, "2026-27 season"), each edition with its name, dates and place, linked to its
  page. Under each edition, each of the club's teams: its division, its record, its finish, and at an NITQ site its
  qualify status ("Qualified", "Did not qualify for the NIT"). A team links its own page at a live edition, or its row
  on the archived division's page (`#t-<key>`).
- **Nothing is computed that the source pages do not print.** A live team's record, place and qualify status are the
  event pages' own (`src/site/features/tournaments/event/qualify-view.ts` `cardOf`); an archived team's record and finish are the
  archive pages' own (`src/site/features/tournaments/archive/past-results-view.ts` `teamRecord`, `finishWords`). There is no total,
  no rating and no ranking. No page names a player: `tests/site/features/tournaments/national-clubs-pages.test.ts` checks every page's text
  against every roster name the site holds.

### 59.2 Which team is whose

- **At a live edition** a team is the club's when the event's own resolution (`src/store/tournaments/live-event-files.ts`, §56.2)
  gives it a curated club. A team that took an automatic club of its own name belongs to no national club.
- **In the archive** (`data/field-hockey/past-results/*.json`, `data/field-hockey/ranking-results/*.json`) a team is
  tied by `tieTeam(file, name)` with no event, and only in an edition and division the club rating reads. Everywhere
  else in the archive a team is no one's. The registry's prefixes were checked against the rating's events; tried on
  every division of every archived file they would tie teams nobody checked.
- **Programs fold into their parent.** A team of a program (`programOf`: NorCal Wolves, Omega Blue) is listed on the
  parent's page with "Program: Omega Blue". A program has no page of its own. An alias needs no page or redirect.
- **One page per root club** with at least one tied team in an edition with pages: 225 on 2026-12-21 (221 the day before, §56.4), from 708 teams at
  the live editions and 4,724 in 86 archived editions.

An archived edition with pages under `/tournaments` (an NITQ site this season) is read from its live file alone, so no
team is listed twice.

### 59.3 One definition of "rated"

The rating's list of events and divisions moved from `scripts/` to `lib/club-rating/` (`rated-events.ts`,
`nitq-editions.ts`, `nif-editions.ts`, `history-editions.ts`, with the capture types in `capture-config.ts`), so the
site and the rating read one list. `isRatedArchiveDivision(id, division)` is the site's question. The old modules under
`scripts/lib/` re-export the new ones, and both rating files rebuild byte for byte (`tests/data/club-rating-file.test.ts`).
The site still never imports `scripts/`. `src/store/tournaments/national-club-archive.ts` reads no file itself: its list is the
tournaments family's archive (`src/store/tournaments/archive.ts`, §58), so it holds nothing on the Worker or in another
sport's build, and `src/store/tournaments/ranking-results.ts` stays the one module that reads `ranking-results/`
(`tests/data/ranking-results-file.test.ts`).

### 59.4 Joint squads, and the links with /clubs

- **A joint squad** (`joint` in the registry: RUSH Devils, Alpha/Empower) has a page of its own, which says whose joint
  squad it is and links each member club's page. Each member's page lists the squad's teams too, each labelled "Joint
  squad with" the other club, as the archive labels a joint team (§51.3, `TeamTieLinks`).
- **A registry club's `siteClub`** links its page to `/clubs/<siteClub>` and back. `/clubs/htc` links both of its
  national pages (HTC CA and HTC FHC). Two were set on 2026-12-20, each with a quote the repository already held, copied
  into its evidence: NorCal Impact (`norcal-impact`, the club's own page on its U16 silver at the 2026 Cal Cup) and
  Infinity Sports (`infinity`, the Gilroy Dispatch on Infinity's 2025 Cal Cup title). None was set from a name alone
  (§35.2). RUSH, VCRD and Knights FHC were left without one: the repository holds no quote with its page for them.
  Knights FHC (`knights-fhc`) was set on 2026-12-21, from the page the owner gave: the club's About page is headed "ABOUT
  KNIGHTS FHC GIRLS FIELD HOCKEY" under the name "San Marcos Knights Field Hockey Club", the `clubs.json` club's.
  The same day "Knights FHC", U-19 at the 2025 Sunshine Showcase, was moved from it to Mid-Jersey Knights on a guess
  ("probably the mid Jersey Knights"); the club's own post showed the next day that the team is the California club's (§69.3).
  Bulldogs (`bulldogs`, Moorpark) was set on 2026-12-22: USA Field Hockey's rankings and the club's own site print the one
  full name, "Bulldogs Field Hockey Club", and both place it in California.
  D-City (`d-city`) was set on 2026-12-21, when the owner placed the club in Davis: its own site says "D City Field
  Hockey Club, Davis California", so it is a Northern California club with its hometown, and leaves "No state listed".
- **A joint squad's /clubs links** come from the archive's hand-checked joint ties instead: the archived teams the
  registry ties to the squad carry `joint` lists of `clubs.json` clubs, and those must agree (the build fails if they
  do not). So `/clubs/rush` and `/clubs/vcrd` each link "RUSH Devils, joint squad with VCRD" (or RUSH), and the
  squad's page links both. On a live event's hub and Clubs page, the squad's California row reads "Joint squad of RUSH
  and VCRD", each linked to its `/clubs` page.
- **Where an explicit archive tie and the registry disagree** (a team tied by hand to one `/clubs` club, while the
  registry ties it to a club whose `siteClub` is another), the test fails and the disagreement is reported. None did on
  2026-12-20. Many hand ties have no registry tie (Cal Cup boys', adult and mixed divisions, BAFHA, Gold Cup), since
  those divisions are not rated.

### 59.5 Surfacing and gates

- **Links in.** The More sheet's "National clubs" row, after "Tournaments". A curated club's page at a live event
  ("Every tournament for SF Hawks"), and one line on each event's Clubs page. The link rows of `/tournaments` and
  `/clubs`, and each `/clubs/<slug>` with a national page. The sitemap lists the index and every club page.
- **Gates.** `scripts/checks/lib/prerender-expectations.ts` expects one page per club from the input (the events' files and
  the archive read from the repository), `scripts/checks/assert-prerender.ts` prints the count, `scripts/checks/smoke-server.sh`
  checks the sitemap's count and the 404s, `scripts/checks/a11y-axe.mjs` runs the index, AGH, RUSH Devils and HTC CA, and
  `scripts/checks/assert-budgets.ts` holds the index and the largest club page (NATIONAL_INDEX, NATIONAL_CLUB).
- **The page cache.** With §58's 253 pages and these 222, `dist/server/prerendered-routes` went from 820,824,780 to
  979,885,283 bytes (measured 2026-12-21 after `pnpm build:vinext`), so by the rule in `next.config.ts` (at least 2 ×
  the folder, rounded up to a multiple of 128 MB) `cacheMaxMemorySize` is now **1,920 MB**, from 1,664 MB (1.78 ×).
- **The archive's addresses.** An archived edition links `/tournaments/<series>/<edition>` and its division page
  below it (§58). `archiveEditionPath` and `archiveDivisionPath` in `src/store/tournaments/national-club-archive.ts` take them from the
  registry's `archiveAddress`, the same function the archive's pages and redirects use.

## 60. The national club rating: a club's depth (2026-12-21)

Owner ask, 2026-12-21: "See if you can improve our club ranking methodology." One change is made, measured by the
forward-chain test (§53.1); the others tried are listed in 60.5 so they are not tried again. **No page shows the
rating** still (§51.8 item 1).

### 60.1 What was wrong

A club's rating was its best side's strength (§52.4, §53.4), and a side is each team of each showcase and indoor event
(§51.4). A side plays about five games, and its deviation from the club is pulled toward 0 with one game's weight, so a
side's strength carries about a goal of luck. The best of many such sides is partly the luckiest, so the more sides a
club had (two teams at six events are twelve) the higher it was likely to stand, for attending, which is what §51.1 set
out to stop. It showed three ways:

- **Rank ranges were wide**: 2025-26's U-19 top 10 spanned 15.6 places each on average, and one club was in the top 10
  in 90% of resamplings.
- **Championship margins were overstated where clubs had few games** (clubs with 1 to 5 games that season: the
  result moved 0.62 goals for every goal predicted).
- **One bad or good weekend moved a club far**: WC Eagles, first at every age in 2025-26, was 20th at U-19 in 2026-27 on
  two Shooting Star teams (§52.6).

And the best side was standing in for something real. Regressing 2024-25's and 2025-26's 896 championship games in
which neither club's championship side had yet played, on what the rating knew beforehand:

| Predictors of the margin | Margin error | Winners |
|---|---|---|
| The clubs' effects alone | 2.62 | 71.1% |
| + how far each club's best side stood above its effect (§53.4's predictor) | 2.50 | 73.9% |
| + instead, the expected best of the most teams each club fielded at one event (60.2) | 2.32 | 75.8% |
| + both | 2.31 | 76.7% |

Once the number of teams is known, the best side's own margin adds almost nothing (its weight falls from 0.66 to
0.24). A club's effect is its teams' average level (§53.3); its championship side is its best team; and how far the best
stands above the average grows with how many teams the club has.

### 60.2 The change

> §66 (2026-12-22) counts depth over a club's two deepest events, an indoor team as 0.8 of an outdoor one; `depthSpread`
> is 3.

- **Depth**: for a club and age group, the most teams it fielded at one event of the season, championships apart
  (`depth` in `src/ingest/club-rating/model.ts`; WC Eagles' U-16 is 11, from the 2026 U-16 NIT). Teams at one event,
  never events attended: a club that goes to six events with one team has a depth of 1.
- **The championship side's prior**: its deviation is pulled, with the same one game's weight, not toward 0 but toward
  `depthSpread` × the expected largest of `depth` standard normal draws (`expectedBest`: 0 for one team, 0.56 for two,
  0.85 for three, 1.03 for four, 1.16 for five, 1.54 for ten). `depthSpread` is 2 goals, the spread of a club's teams
  around its effect. Showcase and indoor sides are pulled toward 0 as before: they are the teams the average is of.
- **A club's rating** is its championship side's strength once that side has played, and till then its effect plus the
  same lift, what its depth expects of that side. It is no longer the best of its sides. The file lists every side as
  before, each club's `depth` beside its `effect`, and `method.depthSpread`.
- **Predicting** (`predictStrength`): a championship game by the two ratings; a showcase or indoor game by the effects,
  unchanged.

### 60.3 What it does to the forward-chain test

| | Before | With depth |
|---|---|---|
| 2024-25 championships | 71.5% of 575, 2.444 | 72.0%, 2.265 |
| — U-14 / U-16 / U-19 | 70.8% / 72.1% / 71.5% | 74.0% / 74.1% / 67.7% |
| 2025-26 championships | 74.5% of 685, 2.300 | 76.8%, 2.169 |
| — U-14 / U-16 / U-19 | 72.8% / 77.4% / 72.9% | 75.7% / 76.6% / 77.9% |
| 2024-25 showcases | 69.8% of 305, 2.530 | 69.8%, 2.530 |
| 2025-26 showcases | 62.7% of 1,060, 2.740 | 63.1%, 2.724 |
| 2026-27 showcases | 68.5% of 588, 2.557 | 67.5%, 2.550 |
| Indoor, all seasons | 62.9% of 3,505, 3.185 | 62.8%, 3.185 |
| All seasons, all events | 64.9% of 7,116, 2.937 | 65.1%, 2.913 |

Winners picked, then margin error in goals. The margin error is the measure to read: one season's championships are
some 600 decisive games, so a share of winners is good to about 1.7 points either way, and no change of a point is
evidence by itself (2024-25's U-19 fell 3.8 points, 7 games, while its margin error fell from 2.29 to 2.27). The margin
error falls in both seasons and in each of their six age groups.
`tests/data/club-rating-file.test.ts` holds the championships to more winners and a tenth of a goal less error with depth
than without, in both seasons.

Since this section the check also caps a predicted margin at `cap`, as the result is capped: a nine-goal forecast of a
game that can count five is five. That alone took the "before" column from §55.3's 2.453 and 2.307 to 2.444 and 2.300.

`depthSpread`, on the same test (championships; the other lines move by hundredths):

| `depthSpread` | 2024-25 | 2025-26 |
|---|---|---|
| 0, rating still the championship side or the effect | 68.5%, 2.576 | 72.7%, 2.383 |
| 1 | 71.3%, 2.379 | 75.6%, 2.235 |
| 1.5 | 71.8%, 2.312 | 76.8%, 2.192 |
| **2** | **72.0%, 2.265** | **76.8%, 2.169** |
| 2.5 | 71.8%, 2.245 | 76.9%, 2.169 |
| 3 | 72.3%, 2.246 | 76.1%, 2.190 |

2 to 3 are level; 2 is taken as the smallest of them, and it agrees with the model's own weights (a side's pull of one
game says a club's teams spread about as far as one game's margin does, some 2.5 goals). The first row is why the best
side was there at all: with neither it nor depth, the rating loses three points.

### 60.4 What it does to the rating

> The rank ranges and shares in this table are the old resampling's, which were far too narrow (§64.3).

| Top 10 | Mean rank range, places | Clubs in the top 10 in 90% of resamplings | Clubs kept |
|---|---|---|---|
| 2025-26 U-14 | 10.5 → 6.3 | 5 → 7 | 5 |
| 2025-26 U-16 | 10.2 → 6.0 | 4 → 6 | 6 |
| 2025-26 U-19 | 15.6 → 7.7 | 1 → 4 | 5 |
| 2026-27 U-14 | 5.8 → 5.1 | 6 → 6 | 6 |
| 2026-27 U-16 | 12.6 → 6.0 | 4 → 6 | 5 |
| 2026-27 U-19 | 13.4 → 5.4 | 4 → 7 | 7 |

Ranges are about half as wide, and about half of each top 10 changed. WC Eagles stays first at every age in 2025-26
(`tests/data/club-rating-file.test.ts`), and in 2026-27 is 7th at U-19, from 20th (§52.6). Elevate/SURGE's one Shooting Star
team (§52.4 met it once already) leaves 2026-27's U-14 top 10. 2026-27 is still provisional until the Sunshine Showcase (§52.6): it has
no championship side yet, so every club there rates effect plus lift.

**What to watch**: a club's depth counts what the registry ties to it, so a club with teams left untied (§52.1) reads
shallower than it is; and an indoor team is smaller than an outdoor one, so a club fields more of them. The lift grows
slowly past four teams, which limits both. Depth is this season's only: a club's first championship game before any
showcase or indoor event of its own has no lift, as before.

### 60.5 Tried and left out

Each on the same test, alone or beside depth. None moved the lines in one direction by more than their noise:

- **An indoor goal worth less than an outdoor one** (indoor margins × 0.5 to 0.8): outdoor margin error within 0.015.
- **A club's own indoor offset** (a term only its indoor games share): a point of 2025-26 championship winners for a
  point or more of showcase and indoor winners.
- **Recent games weighing more** (a game's weight halving every 60, 120 or 240 days): no one direction. At 60 days,
  two points more of 2025-26's championship winners and a point and a half fewer of 2026-27's showcase winners; at 120
  and 240, within half a point.
- **A capped margin read as "at least five"** rather than five (censored least squares): under a point.
- **A cap of 3, 4 or 6**: winners within a point or two, up on one line and down on the next (margin errors under
  different caps do not compare).
- **A different pull for the championship side**, and a prior below average for a club last season did not see: nothing.
- **Depth for every side**, each side pulled toward the mean of the best "teams sent" of the club's depth: championships
  as good, showcases up to three points worse. A club's one team at a showcase is not reliably its best.
- **Events attended** predicts championship results too (the regression of 60.1 prefers a count of all sides to depth
  alone, 2.21 against 2.32). Left out on purpose: it would pay a club for attending (§51.1).
- **§53's weights again**, beside depth (`lambdaProgram` 1, `lambdaClub` 5, `lambdaSide` 0.5 and 2, `festivalWeight` 0
  and 1): none worth a point, so they stay.

## 61. The national club rating: a named team across events (2026-12-21)

Owner ask, 2026-12-21, on §60: "Should showcase and indoor matches all be treated separately? Look at the numbers."
Since §51.4 each team of each showcase or indoor event is a side of its own, tied to its club and to nothing else: "WC
Eagles Red" at one qualifier and "WC Eagles Red" at the next were two sides that shared only the club. The numbers say
that is right against the club and wrong against the team's own earlier events. **No page shows the rating** still.

### 61.1 The numbers

**Do a club's teams differ from each other, lastingly?** Each side's deviation from its club's effect, 2024-25 and
2025-26, sides of four games or more (3,060; 1,290 of them carry a name the club used at another event that season),
paired with the club's sides at its other events:

| Pairs of one club's sides at two events | Same team name | Another name |
|---|---|---|
| Both outdoor | r = 0.42 (172 pairs) | −0.17 (626) |
| Both indoor | 0.22 (862) | −0.17 (5,462) |
| One indoor, one outdoor | 0.17 (616) | −0.09 (5,822) |

A named team carries part of its level to its next event, more outdoors than indoors, and little across surfaces. (The
negative figures are what deviations from a shared average do.)

**What grouping predicts best?** The forward-chain test (§53.1) with a side defined each way, §60's model otherwise,
predicting a showcase or indoor game from the club's effect:

| A side is | Championships 2024-25 | 2025-26 | Showcases, three seasons | Indoor | All |
|---|---|---|---|---|---|
| each team of each event (§51.4) | 72.0%, 2.265 | 76.8%, 2.169 | 69.8 / 63.1 / 67.5% | 62.8%, 3.185 | 65.1%, 2.913 |
| a club's teams at one event, together | 71.3%, 2.324 | 74.2%, 2.231 | 68.9 / 63.0 / 67.3% | 62.1%, 3.191 | 64.3%, 2.927 |
| a club's outdoor teams, and its indoor teams | 72.3%, 2.333 | 75.8%, 2.207 | 63.0 / 61.8 / 67.0% | 62.8%, 3.184 | 64.4%, 2.926 |
| every team but the championship side, together | 71.3%, 2.338 | 75.8%, 2.186 | 65.6 / 62.7 / 66.3% | 62.7%, 3.169 | 64.5%, 2.909 |
| the club, championship side included | 63.8%, 2.817 | 69.5%, 2.585 | 62.0 / 61.2 / 60.0% | 58.9%, 3.284 | 60.5%, 3.049 |

Every pooling costs the championships, and the last, one side per club, costs eight points: a club's showcase and indoor
teams are not its championship side (§51.4 stands), nor each other. But one team under one name is one team:

### 61.2 The change

A side at a showcase or indoor event is now **one outing of a named team**: the club, the age group, the surface
(outdoor for a showcase, indoor for an indoor event or festival) and the team's name, letter case folded
(`SideKey.team`). The named team has a level of its own, pulled toward 0 with `lambdaTeam` 1 (one game's weight), that
every outing shares; each outing keeps its own deviation as before (`lambdaSide`). A side's strength is program +
age-group effect + its team's level + its own deviation. Championship sides and teams no club claims have no such
term, and a club's depth, effect and rating are read as in §60. `predictStrength` gives a showcase or indoor game the
club's effect plus the team's level when the team has played before that season; a new name starts at the club's level.

A partial link, not one side per name: the correlations of 61.1 are 0.2 to 0.4, and rosters change under a name (§51.4).

### 61.3 What it does to the forward-chain test

| | §60 | With named teams |
|---|---|---|
| 2024-25 championships | 72.0% of 575, 2.265 | 73.0%, 2.251 |
| 2025-26 championships | 76.8% of 685, 2.169 | 76.8%, 2.135 |
| 2024-25 showcases | 69.8% of 305, 2.530 | 68.2%, 2.563 |
| 2025-26 showcases | 63.1% of 1,060, 2.724 | 62.1%, 2.690 |
| 2026-27 showcases | 67.5% of 588, 2.550 | 67.5%, 2.563 |
| 2024-25 indoor | 61.1% of 1,132, 3.215 | 66.1%, 3.046 |
| 2025-26 indoor | 64.0% of 2,186, 3.165 | 66.3%, 3.091 |
| 2026-27 indoor | 59.9% of 187, 3.240 | 65.2%, 3.201 |
| All seasons, all events | 65.1% of 7,116, 2.913 | 66.5%, 2.850 |

The gain is indoors, where a club's teams meet the same field at qualifier after qualifier: 3.4 points of winners over
3,505 decisive games (about four times what chance moves a share that size) and a tenth of a goal, in each of the three
seasons. Championship margins improve a little in both seasons, because a club's effect is no longer moved by which of
its named teams an event happened to draw. Showcases are level: few outdoor teams have an earlier outdoor event that
season to be known from. `tests/data/club-rating-file.test.ts` holds the indoor gain (two points, 0.05 goals) and the
championships no worse.

`lambdaTeam` at 0.5, 1, 2 and 4: indoor winners 66.5%, 66.2%, 65.8% and 64.4%; 0.5 costs 2024-25's showcases 0.07 goals,
so 1. A side's own pull of 2 or 4 beside it (`lambdaSide`) gains a point of championship winners and loses as much margin
on 2026-27's showcases: left at 1. One team per name across both surfaces predicts the same as per surface (66.5%,
2.846 overall), so the surfaces stay apart, as 61.1's 0.17 suggests.

### 61.4 What it does to the rating

Little, by design: a club is still rated by its championship side or its effect and depth (§60). In 2025-26 each top
10 keeps all ten of its clubs, none moving more than a place, and 2026-27's keep eight to ten; see `git diff` of `data/field-hockey/club-rating/`.
A side's `rating` in the file now includes its named team's level.

### 61.5 Looked at after, and left out

- **The prior** (§51.5, §53.5), again beside §60 and §61: a club's new age group weighing its own old age group 0.35
  to 1 against the younger one's (0.5 as built), `priorShrink` 0.6 and 0.75, a club's program as the prior of an age
  group last season did not see it in, `lambdaClub` 2 and 5, `festivalWeight` 0 and 0.5. Every line within half a point
  and 0.04 goals, no one direction: all stay.
- **A championship side better than its depth says, again next season.** How far a club's 2024-25 championship side
  stood above its effect and lift predicts 2025-26's championship margins a little beyond the rating (weight 0.41;
  margin error 2.12 to 2.08, winners 77.3% to 78.8%, fitted to the 693 games it is measured on). One season is all there
  is to test it on, so it is not built. Worth trying again once 2026-27's championships are played: the forward-chain
  test would then have two seasons of it.

## 62. SFH is Sun Field Hockey (2026-12-21)

Owner ask, 2026-12-21: "For SFH, check to see if it was Summit Field Hockey, Seacoast Field Hockey or Sun Field
Hockey." §55.2 had split "SFH" from San Francisco Hawks as a club of its own with no name or state. It is **Sun Field
Hockey**, of Cecil County, Md., and the registry's two clubs (`sfh`, and `sun-field-hockey` with only the 2025 U-14
NIT's teams) are now one, `sun-field-hockey`, with the prefix "sfh", the old slug as an alias and state MD.

- **The club's own site** (sunfieldhockey.com, read 2026-12-21): "players can benefit from playing field hockey at SFH",
  "in and around Cecil County, Maryland" (formerly Rising Sun Area Field Hockey Club), and its indoor travel teams are
  "U14 Purple", "U14 Orange", "U16 Purple", "U16 Orange", "U16 White".
- **The same teams a year apart**: "Sun Field Hockey Orange" and "Sun Field Hockey Purple" at the 2025 U-14 NIT, "SFH
  U14 Orange" and "SFH U14 Purple" at the 2026 U-14 NIT.
- **The club's own schedule for the 2026 Ocean City festival** (a poster the owner supplied, headed "Sun Field Hockey,
  December 19-20"): U14 Purple against Warhawks Black, Typhoon Elite, AVA Magic Violet, High Styx Storm and Shore Byrds
  Herons; U16 Purple against HTC, Shore Byrds Owls, High Styx Heat and Xtreme; U16 Orange against Majestx, Hammers Gray,
  High Styx Inferno and AVA Magic Violet. Those are the pool games of "SFH U14 Purple", "SFH U16 Purple" and "SFH U16
  Orange" in `nif-ocean-city-2026.json`, opponent for opponent.
- **Not Summit or Seacoast**: both New Hampshire clubs play the same divisions under their own names ("Summit Lincoln"
  and "Seacoast U14" in the SFH teams' wave of the 2026 U-14 NIT, "Summit U16" in "SFH U16"'s division at Shooting Star
  2026), and Summit names its teams for mountains (§55.2).

Its events held: the 2025 and 2026 U-14 NIT, the 2025 and 2026 Ocean City festivals, the 2026 Millersville qualifier and
Shooting Star 2026 (U-16). The club is not in USA Field Hockey's December 2026 rankings, so its state comes from its
own site, as RUSH's does (§52.1); with a state it loses the `state-unknown` flag. The forward-chain test is unchanged
(championships 73.0% and 76.8%), with ten more games predictable now that the 2025 teams give the club a prior.


## 63. A state for the clubs USA Field Hockey's rankings leave out (2026-12-21)

Owner ask, 2026-12-21: "CNY looks like Central New York … PPA is probably … in Pennsylvania. Research the other clubs
that don't have a state/location." 80 of the registry's clubs had no `state`, because `state` was read only from USA
Field Hockey's December 2026 rankings; the rating printed them bare and flagged them `state-unknown`.

- **41 already had a town.** Their `region`, with its evidence, named the state (CNY, Binghamton, N.Y.; PPA, Nazareth,
  Pa.; Speedy Beast Dragons, Richmond, Va.); `state` now says it too. Polar Bears is "Canada", Excelsior "Jamaica".
- **29 were looked up** (web search, 2026-12-21) and given a state only from a page that says it: the club's own site,
  or USA Field Hockey's 2021 qualifier assignments, whose rows read team, club, state ("TGT Emerald Team Golden Triangle
  PA"). A town is claimed only where a fetched page gave it; a search snippet alone gave nothing. Delaware Surge and
  SoCal Whipits take their state from their name, and say so in `note`. True North and West Vancouver (WVFHC) are in the
  December 2026 U-16 rankings under Canada, so they gain `usafh` as well.
- **Two were another club's letters.** "SWS" is Sistas With Stix (USA Field Hockey's feature: "Sistas With Stix (SWS)
  was founded in 2020 in South Jersey"), and "PFHC Black U16" is Princeton FHC's (the club's site signs itself PFHC and
  lists the Sunshine Showcase). Each is now a prefix and alias of that club, as SFH is of Sun Field Hockey (§62), and
  the rating counts their games together.
- **Eight stay without a state**, each with why in `note`: Banana Devils, Bearcats, DragonRunners (a Cal Cup guest
  side), HB Field Hockey, Highland Field Hockey, Steel FHC and Elevate/SURGE, for which no page was found, and PlayPro
  Global, a touring agency for Latin American players. CFHC is read as Cleveland Field Hockey Club (its own
  abbreviation, its 2021 team name "CFHC U16 Kilimanjaro", its festival gold), not Centercourt, which enters by name.

## 64. The national club rating: more teams tied, indoor depth, honest ranges, win odds (2026-12-22)

Owner asks, 2026-12-22: "Look at the rank ranges and also at matching more teams to clubs (correctly)", "Calculate the
win percentage also and see how well the model does", and "Let's make the change for the indoor/outdoor depth
calculation also." **No page shows the rating** still.

### 64.1 More teams tied to clubs

41 names were left out of the rating's clubs (240 of 20,818 team appearances). 21 are now tied; 20 names (94 appearances)
stay out. The evidence is USA Field Hockey's qualifier **site assignments** (DATA-SOURCES §1.16l), which say how many
teams each club sends to each site: where every other team at a site is accounted for, the one left over is the club
that is one short. Its "NIT Qualified Teams" pages settle others by printing the fuller name.

| Name as printed | Club | Why |
|---|---|---|
| Tsunami, Thunder, Lightning | Norlanco Stix | Qualified Teams prints "Norlanco Stix Tsunami" and "… Thunder"; Lightning is its second U-16 team at Ursinus |
| Power Blue | PA Power | Qualified Teams prints "PA Power Blue" |
| U16 Chi | TCOYO | Qualified Teams prints "TCOYO Chi" |
| Six "Stampede" names | Williamsville Stampede | assigned to those sites; Capital District Stampede is assigned to Fitchburg alone |
| U 19 SHR, Saint | Saints FHC | three U-19 teams assigned to Virginia Beach, the other two named; Region 8N's standings |
| UN1TEDFH | Worcester County United | its site is headed "UN1TED FIELD HOCKEY" |
| U16 Hawks | San Francisco Hawks | assigned to Louisville; the NFHCA lists its "U16 Hawks Blue" |
| NEON, Shore Field Hockey, SI Huskies, Rebels U16, U16 Rise, Lions Cub Club | Hartford Havoc, TC Shore, Strong Island, MD Rebels, Rise Field Hockey (new), Lions Cub Club (new) | each entry's `note` |

The lists also showed a **wrong tie**: "Typhoon" at Collegeville's 2025 U-19 qualifier was read as Typhoon Elite (Va.),
which was assigned to North Lake alone. It is Norlanco Stix's second team there, so the bare prefix "typhoon" is gone.

**A word any club could use is tied only where it was checked.** Such an entry lists its `events`, and
`tests/data/club-rating-file.test.ts` fails when the name turns up at another one, until someone checks whose it is there.

> §69.3 (2026-12-22) ties the Strikers, STYX, Rise and Bulldogs names below, from USA Field Hockey's older rankings.

**Left out**, for want of a page: Storm, STORM U16 and U19 (Cleveland is the club one short at Brighton 2025, but
nothing says it names a team Storm), Strikers U16 and U19, the four STYX, Rise U19 (two spellings), Rye Knots, AIM,
Bulldogs, Breakaway Recruit - Empower, Lightning Black, Elite, Hockey Rocks, Hockey Rocks Gold and College Connection.

### 64.2 An indoor team is less of a team

> §66 (2026-12-22) replaces this rule: 0.6 was too harsh, and depth is no longer one event's.

Depth (§60) was the most teams a club fielded at one event, on any surface. An indoor squad is about half the size of an
outdoor one, so a club looked deeper after an indoor event. Depth is now the larger of its outdoor teams at one event
and **0.6** of its indoor teams at one (`indoorTeam`, `depthOf`); `expectedBest` is read between whole numbers. With depth
no longer overstated, each team of it is worth more: `depthSpread` goes from 2 to **3**. The file gives both counts
(`fielded`) beside `depth`.

Championships, winners picked and margin error, all with 64.1's ties:

| `indoorTeam`, `depthSpread` | 2024-25 | 2025-26 |
|---|---|---|
| 1, 2 (as it was) | 73.4%, 2.254 | 76.9%, 2.134 |
| 1, 3 | 73.1%, 2.234 | 76.5%, 2.160 |
| 0.8, 3 | 74.0%, 2.214 | 77.1%, 2.114 |
| 0.6, 2 | 72.8%, 2.284 | 78.2%, 2.115 |
| **0.6, 3** | **73.1%, 2.228** | **77.8%, 2.097** |
| 0.5, 3 | 73.4%, 2.258 | 76.9%, 2.104 |
| 0 (indoor teams not counted), 2 | 71.9%, 2.445 | 75.9%, 2.171 |

The gain is small, about 0.03 goals a season, and the winners picked do not move beyond chance. It does not hang on
the season it was picked on: 2024-25's best pair (0.8, 3) and 2025-26's (0.6, 2.75) each beat the old one on the other
season too.

**Tried and left out**: adding the two surfaces up (outdoor teams + 0.6 of indoor) predicts better still (2.173 and
2.056 at a spread of 2.5), as counting events attended did in §60.5, and for the same reason it is not used: a club would
rise for entering both kinds of event (§51.1). Outdoor depth alone wherever a club has any, a smaller spread indoors, and
the average of the two were all worse than the larger of the two.

### 64.3 Honest rank ranges

> §65 (2026-12-22) takes the championship side still to play out of the ranges: they now say where a club stands today.
> The New columns below are the ranges before that.

**What was wrong.** A range was the middle 80% of a club's rank over 200 resamplings of the season's games. Each
refit kept last season's starting point and the club's depth as if they were known exactly, and a club known mostly from
last season hardly moved. Tested on past seasons, for clubs ranked on a given day, against where the same clubs stood at
the season's end by the same method:

| Ranges as of | Clubs | Old: held the final rank | New | Old width | New width |
|---|---|---|---|---|---|
| 2024-12-22 | 116 | 28% | 83% | 8 | 28 |
| 2025-04-26, before the championships | 372 | 45% | 86% | 15 | 63 |
| 2025-12-22 | 259 | 29% | 85% | 11 | 51 |
| 2026-04-04, before the championships | 399 | 49% | 85% | 14 | 60 |

An 80% range should hold about 80%, a little more here because a range includes both its ends. The widths are over
every ranked club; the top 15 span about 22 before the championships.

**What it is now** (`drawRanks`). The fit's pulls are a prior, so the fit is the middle of a distribution over every
strength at once. Each of 1,000 draws shakes every game's margin and every starting point by its own uncertainty, solves
the season again and ranks the clubs; a club whose championship side has not played draws that side too. That is an
exact draw from the model's posterior, not an approximation of it. `strengthVar` sets its scale, 1 goal² per unit.

**Is that scale right?** Two games of one team at one event share its strength and not their luck, so how far the
rating misses in both together measures the strength's uncertainty alone. Measured against what the model says:
championships 0.77 and 0.93 to 0.96 (2024-25 and 2025-26), showcases 1.9 to 2.0 and 2.4 to 2.7 (2025-26 on), indoor
1.7 to 2.6 and 1.9 to 2.2. So 1 is about right, a little wide outdoors and a little narrow indoors.
`tests/ingest/club-rating/club-rating-model.test.ts` holds the draws to the variance `forecastGames` computes another way.

**Limits.** Mid-championship (June 15) the ranges hold 92% and 96%: by then most of the season is in both sides of the
comparison, so it says only that they are not too narrow. A final range has nothing later to be tested against. Depth
is still what the club has shown so far; that it may bring more teams later is not drawn, and the December rows above
include whatever that costs.

### 64.4 Win odds

A game's margin is taken as normal around the difference of the two strengths, with the variance of that difference (64.3)
plus the game's own luck (`gameVar`: 3.1 goals² outdoors, 4.7 indoors, 27 at the indoor festivals); within 0.4 of a goal
of level is a draw (`gameOdds`, `forecastGames`). In a championship game of ordinary uncertainty:

| Better by | Win | Draw | Lose | Win, if someone must |
|---|---|---|---|---|
| 0.5 goals | 52% | 13% | 35% | 60% |
| 1 | 60% | 12% | 28% | 68% |
| 2 | 75% | 9% | 15% | 83% |
| 3 | 86% | 6% | 7% | 92% |

`pnpm build-club-rating --odds u19 "WC Eagles" "Windy City"` gives any pair's, as of the season's games.

**How good they are.** `--check` scores every forecast by log loss (the penalty for the chance given to what happened;
lower is better) against a coin flip that knows how often such games are drawn. To be fair, the numbers here are with
the odds' four constants fitted on 2024-25 alone and scored on the later seasons, and the reverse:

| Games | Log loss | Coin flip | Brier | Coin flip |
|---|---|---|---|---|
| Championships | 0.705 | 0.890 | 0.406 | 0.559 |
| Showcases | 0.932 | 0.976 | 0.552 | 0.598 |
| Indoor | 0.879 | 0.944 | 0.527 | 0.583 |
| Festivals | 0.935 | 0.914 | 0.576 | 0.569 |
| All | 0.867 | 0.945 | 0.516 | 0.583 |

Favourites of decisive games, the same way: given 50-60%, they won 56%; 60-70%, 63%; 70-80%, 74%; 80-90%, 82%
(said 85%); 90% and up, 92% (said 95%). As built, with the constants fitted on all three seasons, every band is within
two points (`--check`).

So the odds are useful for championships, modest for showcases and indoor games, and **no better than a coin flip at the
National Indoor Festivals**, which is why §55.3 weighs those a quarter. They also say too many championship games will be
drawn (10% against 7%). The model's other constants were chosen on these same seasons (§53, §60, 64.2), so only games not
yet played are a clean test: 2027's championships should be scored before anything is tuned on them.

### 64.5 Where the rating stands

> Superseded by 66.4.

> The ranges and 90% counts in the second table are §65's predecessors; its own are in 65.3.

The forward-chain test, winners picked and margin error, before this section and after:

| | Before | After |
|---|---|---|
| 2024-25 championships | 73.2% of 575, 2.251 | 73.1% of 580, 2.228 |
| 2025-26 championships | 76.8% of 685, 2.136 | 77.8%, 2.097 |
| 2025-26 showcases | 62.3% of 1,065, 2.692 | 62.6%, 2.691 |
| 2025-26 indoor | 66.4% of 2,196, 3.089 | 66.4% of 2,238, 3.088 |
| 2026-27 showcases | 67.3% of 588, 2.565 | 67.7%, 2.560 |
| All seasons, all events | 66.6% of 7,147, 2.850 | 66.7% of 7,244, 2.846 |

It picks winners about as well as it did. What changed is what it admits:

| Top 10 | Mean range, places | In the top 10 in 90% of draws | Clubs kept |
|---|---|---|---|
| 2025-26 U-14 / U-16 / U-19 | 6.1 → 6.5 / 5.9 → 4.6 / 8.0 → 5.5 | 7 → 8 / 6 → 7 / 5 → 7 | 9 / 10 / 10 |
| 2026-27 U-14 / U-16 / U-19 | 4.2 → 17.3 / 5.2 → 20.8 / 4.0 → 26.0 | 6 → 3 / 7 → 1 / 8 → 0 | 7 / 7 / 8 |

A finished season's order is about as sure as it looked. This December's is not: in 2026-27 only WC Eagles at U-14 and
U-16, and Main Line and Texas Pride at U-14, are in the top 10 in nine draws of ten, and at U-19 nobody is. That
is one more reason to wait for the Sunshine Showcase before publishing (§51.5, §52.6).

## 65. The rank ranges say where a club stands today (2026-12-22)

Owner ask, 2026-12-22, on §64.3: "So I think the range should represent what the estimated rank of the club is right now,
not at the end of the season." **No page shows the rating** still.

### 65.1 The change

Until a club's championship side has played, §64.3's ranges also drew how far that side would stand from what the club's
depth expects of it, with a spread of a goal. That is a forecast: nothing about it is known in December, and it was about
three quarters of a rating's variance and half of a top-10 range's width. `drawRanks` now ranks each draw by the rating
clubs are listed by, so a range is as unsure as the club's level is (the games so far and last season's start) and no
more. A club whose championship side has played is read by that side, as before.

Ranks and ratings do not move; `range`, `pTop` and the contenders do. Win odds (§64.4) keep the unseen side: a
championship game is played by it.

### 65.2 Are they honest?

The final rank is the wrong test of a range about today, since clubs change place when their championship sides play. So
`checkRanges` asks where the clubs stood *that day* as the whole season tells it: each club's level with every game
counted, and the depth it had shown by then. Hindsight is unsure too and is drawn the same way; the share of it inside an
honest 80% range is about 80%, or a little more, as a range includes both its ends.

| Ranges as of | Clubs | §52's resampling | §65 | Width, all clubs | Width, top 10 |
|---|---|---|---|---|---|
| 2024-12-22 | 116 | 47% | 87% | 8 → 21 | 4 → 9 |
| 2025-04-26, before the championships | 372 | 41% | 81% | 15 → 40 | 5 → 7 |
| 2025-12-22 | 259 | 33% | 82% | 11 → 36 | 4 → 9 |
| 2026-04-04, before the championships | 399 | 40% | 81% | 14 → 36 | 4 → 7 |

So the first ranges were too narrow by this test as well, though not by as much as against the final rank.

**How far to trust that.** Hindsight shares the earlier games and the model's own scale, so the test catches ranges that
leave something out, as the resampling did, and barely notices a wrong `strengthVar` (0.6 would hold 79%, 2 would hold
84%). Two others look at the scale itself, and disagree:

- **How far levels moved** between the day and the season's end was 1.8 times (squared) what the model expects: a scale
  that is too small, or clubs that really change during a season, which the model does not allow for.
- **Two different teams of one club**, at one event against different clubs, share only the club's level. Indoors their
  misses go together 1.1 times as much as the model says (80% sure of 0.5 to 1.7; 534 clubs at an event). Outdoors they go
  *against* each other, since a club splits its players into a stronger and a weaker team, so it measures nothing there.

`strengthVar` stays 1, between them.

**What they do not say**: where a club will finish. For the top 10 on those four days, these ranges held the final rank
54% of the time, against 85% for §64.3's.

### 65.3 What it does to the ranges

> Before §66, which moves some ranks and widens December's ranges a little (66.4).

| Mean top-10 range, places | §52's | §64.3 | Now |
|---|---|---|---|
| 2025-26 U-14 / U-16 / U-19 | 6.1 / 5.9 / 8.0 | 6.5 / 4.6 / 5.5 | 4.6 / 4.5 / 5.4 |
| 2026-27 U-14 / U-16 / U-19 | 4.2 / 5.2 / 4.0 | 17.3 / 20.8 / 26.0 | 8.9 / 10.4 / 11.3 |

In 2026-27, 4, 3 and 3 clubs are in today's top 10 in nine draws of ten (3, 1 and 0 before). WC Eagles at U-19 goes from
1-13 to 1-4.

## 66. The national club rating: depth shown twice (2026-12-22)

Owner ask, 2026-12-22: "Fix the depth bonus for clubs with few events", after Myto's U-19 (0-7-3 in 2025-26, two teams at Cal
Cup) ranked 59th, above San Francisco Hawks (8-5-1). **No page shows the rating** still.

### 66.1 Is the bonus wrong for them?

Yes. In the 901 championship games of 2024-25 and 2025-26 where neither club's championship side had played yet, how much of the
bonus (`lift`) showed in the result, by how many events the club had played (least squares, beside the clubs' effects):

| Events | 1 | 2 | 3 | 4 or more |
|---|---|---|---|---|
| Of each goal of bonus, came true | 0.30 ± 0.19 | 0.88 ± 0.11 | 0.81 ± 0.11 | 1.02 ± 0.07 |

One event is one weekend's entry list: a club can fill a nearby event with teams it does not otherwise have.

### 66.2 The change

Depth is the **average of the club's two deepest events** (`secondEvent` 0.5, `depthOf`), and a second event it has not played
counts as one team, just as one it played with one team does. So depth shown once is half believed and depth shown twice is
believed; and, as §51.1 wants, **no event pays by itself**: going again with one team changes nothing, and a third event as
deep as the first two adds nothing. Scaling the bonus by the number of events was the obvious fix and was tried, but it
pays a club for attending, and predicts no better.

The rule and §64.2's indoor weight depend on each other, so the three constants were chosen together. The championships
as `--check` runs them, and again from only the games before December 22, January 20, February 10 and March 15 (a mean of
eight margin errors, both seasons):

| `indoorTeam`, `secondEvent`, `depthSpread` | 2024-25 | 2025-26 | From earlier dates | One event, several teams |
|---|---|---|---|---|
| 1, 0, 2 (§60) | 2.254 | 2.134 | 2.302 | −0.27 |
| 0.6, 0, 3 (§64.2) | 2.228 | 2.097 | 2.313 | −0.31 |
| 0.6, 0.5, 3.5 | 2.232 | 2.087 | 2.310 | −0.02 |
| **0.8, 0.5, 3** | **2.205** | **2.087** | **2.279** | **0.00** |
| 0.8, 0.25, 3 | 2.200 | 2.099 | 2.283 | −0.20 |
| 0.8, 0.75, 3.5 | 2.216 | 2.090 | 2.303 | +0.24 |
| 1, 0.5, 3 | 2.188 | 2.107 | 2.276 | −0.02 |

The last column is how many goals a game such clubs did better than their rating said. Half is right for it, and nothing
else moves it.

**`indoorTeam` is not settled.** 0.6 was partly making up for depth shown once, and underrates clubs whose depth is all
indoors (by 0.35 to 0.4 goals). Under the new rule 2024-25 prefers no discount at all and 2025-26 prefers 0.6 to 0.8; 0.8 is
between them, and as good as 1 overall. It keeps §64.2's ask.

### 66.3 What it does not fix

Clubs with **one event and one team** also do worse than their rating (by 0.2 goals on those dates, and by much more when
one event is all they have by the spring). They have no bonus to correct. Clubs that play little are weaker than their few
games show, which is §60.5's finding that events attended predict championships; using it would pay for attending.

### 66.4 Where the rating stands

| | §64.5 | Now |
|---|---|---|
| 2024-25 championships | 73.1% of 580, 2.228 | 73.3%, 2.205 |
| 2025-26 championships | 77.8% of 685, 2.097 | 77.7%, 2.087 |
| All seasons, all events | 66.7% of 7,244, 2.846 | 66.8%, 2.844 |

The odds stay as sure as they say (every band within two points over all events) and the ranges hold 81% on both seasons'
championship eves. All of these constants were chosen on these seasons; 2027's championships are the clean test (§64.4).

- **2025-26**: Myto's U-19 goes from 59th to 84th, below San Francisco Hawks (78th), and Coastal Clash's U-16 from 49th to 66th.
- **2026-27**: most clubs have one event so far, so bonuses are smaller. U-19's first is now Windy City (two teams at the
  Festival, three at Brighton), with WC Eagles second on one event's two teams; WC Eagles is still first at U-14 and U-16. A
  top-10 range averages 12.3, 10.8 and 13.3 places at U-14, U-16 and U-19 (8.9, 10.4 and 11.3 before), since clubs
  that were apart by their bonuses are closer.

## 67. The national club rating against the 2026 NCC, and Texas Pride (2026-12-22)

Owner asks, 2026-12-22: "How well did the pre-NCC and post-NCC rankings line up with the NCC results", "Check why we might have
missed U-19 by so much on the pre-NCC", and "look into the Region 10 issue". **Nothing in the model changes**; this says why.

### 67.1 The rankings against the final places

Rank correlation between a club's rank and its final place (22 places at U-16, where 18th and 20th are open, DATA-SOURCES),
with the rating fitted on the games before June 22, 2026, and on the whole season, which has the NCC's own games in it:

| | U-14 | U-16 | U-19 |
|---|---|---|---|
| Before the NCC | 0.81 | 0.81 | 0.59 |
| After it | 0.92 | 0.88 | 0.79 |
| What the model expects before it | 0.73 | 0.75 | 0.57 |
| Knowing every side's true strength | 0.77 | 0.79 | 0.67 |
| Had the higher-rated club won every game | 0.98 | 0.96 | 0.84 |

The last three rows replay the event's own pools and bracket: the first two of them 4,000 times, with strengths drawn from the
fit (§64.3) and each game's own noise, the last once with neither. The rating before the NCC picked 75% of its 193 decisive games (76%, 74% and 76% by age).

**So U-19 was not predicted worse; its places say less.** Third in a pool of three places no better than 17th, and U-19's
draw put the entrants rated 3rd, 4th and 5th in one pool and those rated 18th, 20th and 22nd in another. Gateway went 2-4 and
placed 8th; X-Calibur went 3-2 and placed 17th. The field was closer too: apart from WC Eagles, its ratings spread 1.0
goals, against 1.4 at U-14 and 1.3 at U-16. **Games, not places, are the test of this rating.**

### 67.2 Region 10 is Texas Pride

Against other regions' clubs at the NCC, Region 10's did 0.7 goals a game better than forecast in 2025 and 0.95 in 2026.
Texas Pride alone did 1.5 and 1.7 better over its three teams; the region's others did 0.2 and 0.5, within luck.

Texas Pride's NCCs are past luck. Shuffle every team's result at every event, a club's teams at one event tending to miss
together as they do, and one of the 45 clubs at the two NCCs ends this far from its forecasts 0.5% of the time. It repeated,
too: of the 17 clubs with two or more teams at both, it was the furthest above forecast each year. By kind of event (goals a
game better than forecast, ± one standard error by team):

| | All | 2024-25 | 2025-26 | 2026-27 so far |
|---|---|---|---|---|
| NCC (36 games) | +1.6 ± 0.4 | +1.5 | +1.7 | |
| National Indoor Tournaments (92) | +1.1 ± 0.4 | +0.2 | +1.8 | |
| Regional championships (24) | +0.1 ± 0.35 | −0.5 | +0.7 | |
| Showcases (116) | −0.1 ± 0.4 | 0.0 | −0.35 | +0.5 |
| Indoor qualifiers (64) | −0.4 ± 0.6 | −0.3 | 0.0 | −1.1 |

**It is the NCC, both years.** The indoor finals did not repeat (22nd of 70 clubs above forecast in 2025, first in 2026), and
on their own are what luck gives some club among a hundred; so is a gap this large in some club's mix of the five kinds, 12%
of the time. A stronger squad for the finals would look like this, but the regional championships are a championship side's
too and show nothing over two seasons. There it met only its region's clubs, and never beat Windy City in six games. Results
alone cannot say why.

### 67.3 What was tried, and left out

How far a club's championship side ends above what its depth expects does carry over (r 0.58 between the two seasons, 88
clubs), and the rating forgets it each summer. Adding it to the next season's prior, by club or as its region's mean, forwards
and backwards since there are only two seasons (margin error at the NCC):

| | 2026 from 2025 | 2025 from 2026 | The same, without Texas Pride's games |
|---|---|---|---|
| Now | 1.765 | 1.908 | 1.667, 1.835 |
| The club's | 1.721 | 1.872 | 1.673, 1.825 |
| Its region's mean | 1.726 | 1.869 | 1.672, 1.831 |

The gain is one club's, one to one and a half standard errors, and the club's own makes the regional championships slightly worse
(2.198 to 2.205, 2.338 to 2.347). Leaving indoor games out takes Texas Pride's gap to 1.0 but helps the other clubs in no
consistent way; counting only the games since January, or since March, widens it. A term for one club would be a fit to its past, so there is none.
Read Texas Pride's rank as probably a little low, and **try the carry again after the 2027 NCC**, the first with two seasons
behind it.

### 67.4 Level forecasts

A forecast of exactly level has no favourite, so `--check` leaves it out of the bands that ask how often favourites win. It is
still a miss in the share of winners picked. None of the 8,023 forecasts so far is level, so no figure changes.

## 68. The national club rating: more events, and the Winter Escape's open division (2026-12-22)

Owner ask, 2026-12-22: "Yes, add the Winter Classic and the Junior Premier leagues. Also solve the Winter Escape data
issue. And add the other tournaments to the docs as events for us to capture." The rating now reads 11,978 games, 1,569 more
than before. Sources: DATA-SOURCES §1.16m. **No page shows the rating** still; the events themselves have pages, as every
file of `ranking-results/` does (§58).

### 68.1 The Cape Ann Winter Classic

Cape Ann's indoor tournament in Fitchburg, Mass., December 19-20, 2026: 40 teams, 80 games at U-14, U-16 and U-19, rated as
`indoor`. Tournaments run by clubs or by the coaches' association are listed in `src/domain/club-rating/club-event-editions.ts`.

### 68.2 An open division's team is half its club's U-16 and half its U-19

**The ages were never missing.** The NFHCA's Winter Escape plays one 11v11 division for every high school age: "11v11 games for
2027-2030 grads", a few eighth graders allowed. So a team there is no age group's, and only 26 of the 213 teams of 2025 and 2026 name an age.

An open team (`open`, `GAME_AGES`) is therefore read as **half its club's U-16 and half its U-19**: its strength is the
club's program, plus half of each age group's effect, plus the named team's level and the side's own deviation (§52.4,
§61). One game is one row of the fit, so it counts once and tells half as much about each age group. An open team shows no
depth (§60: depth is teams of one age group), and its games are not games of either (`openGames` beside `games` in the file),
so a club cannot be ranked on them alone. They move both effects, and with them the next season's prior.

The 2025 edition, which §53.8 says was not found, was: its TourneyMachine id was in DATA-SOURCES §1.16b. Two seasons to
test on, then. Margin error at the later championships, and at the Winter Escape itself forecast from what came before it
(both in goals):

| The open division read as | 2024-25 championships | 2025-26 championships | Winter Escape 2025 | Winter Escape 2026 |
|---|---|---|---|---|
| Not rated | 2.205 | 2.087 | | |
| **Half U-16, half U-19** | **2.194** | **2.089** | **2.505** | **2.286** |
| U-19 | 2.211 | 2.091 | 2.508 | 2.323 |
| U-16 | 2.191 | 2.095 | 2.562 | 2.304 |
| Both, each game counted twice | 2.200 | 2.101 | | |

The differences are small, but half and half is best or within 0.003 of it in every column. It also lets 20 more 2024-25
championship games be forecast (clubs first seen at the Winter Escape).

**After the 2027 edition** (January 15-17; the file already refreshes itself, §54), move this entry from `UPCOMING_EVENTS`
(`src/ingest/club-rating/forecast-events.ts`, §72.3) to `RATED_EVENTS` and rebuild.
Not before: the file changes while it is played, and the rating's own files would no longer match it.

```ts
{
  id: 'winter-escape-2027',
  source: 'live',
  role: 'showcase',
  live: { file: 'winterescape.json', tournamentId: 'h202612141629277157413823fd9174a' },
  divisions: { 'OPEN Division': 'open', 'U14 7v7 Division': 'u14' },
  kinds: { 'U14 7v7 Division': 'small' }, // §70
},
```

### 68.3 Junior Premier Hockey's leagues

The Junior Premier Indoor League (JPIL: U-16 and U-19, December to February) and Outdoor League (JPOL: 11v11, April to June)
are the largest club competitions the rating did not read: 1,138 games since December 2024, 1,035 of them with a score. `pnpm
fetch-jph-results` reads them from AltiusLive, one edition per season (`jpil-2027`), one division per competition
(`src/domain/club-rating/jph-editions.ts`).

- **Roles.** JPIL is `indoor` and JPOL a `showcase`. A club may enter Elite and its region's league with two teams, so neither
  is a championship side; reading JPOL 2026 as a championship took the margin error at the events after it from 2.10 to 2.39.
- **One name, two squads.** In 2025 three clubs (South Jersey Edge, Warhawks, Alley Cats) each entered one squad in Elite and
  another in its region's league under one name, on some days at two fields at once. They are rated as two sides, the division
  after the name (`separateDivisions`); at the National Indoor Tournament a name in the pools and in the tiers stays one team.
- **"Coed" is a setting, not a co-ed division.** Six of the 28 competitions are marked so. Junior Premier Hockey lets a boy play for a
  girls' club team if its opponents agree, at most one on the field indoors and two outdoors, none in JPOL Elite. They are the
  same girls' club teams, so all are rated; without the marked ones the 2024-25 gain at other events shrinks from 0.053 to 0.008
  (squared goals). Divisions where teams enter as co-ed are rated apart (§70).
- **Not rated**: 22 forfeits (listed with their winner and no score) and 15 played friendlies.
- **Names.** Five clubs are printed another way (Power House FH, NoVa FH Xtreme, Majestyx, Blue Stars, Cross-River Combo),
  each tied by its region, with the page in its registry entry.
- **This winter's league is under way** (20 of 101 games played by December 22). Its page says so and lists the games to come. Run
  `pnpm fetch-jph-results --edition jpil-2027` and `pnpm build-club-rating` after each playing day.

### 68.4 Events to capture

**Watch for the TourneyMachine id while an event is current.** Its search
(`https://api.tourneymachine.com/v2/Tournaments/Search?query=hockey&per_page=100`) lists only current and coming events; a
finished one is found only by its id. Check it weekly from October to June, and write new ids here.

*Next, in order of date:*

| Event | When | How |
|---|---|---|
| National Indoor Tournament Qualifiers, 11 sites left | Dec 27, 2026 to Jan 18, 2027 | §53.7. Downingtown is `h202612191954499434c2b27ecd9c841` |
| Santa Jam, Hampton, N.H. | Dec 27, 2026 | `h20261202183243513f47c8431098145`: see below |
| Arctic Bash, Hampton, N.H. | Jan 2-3, 2027 | `h20261222153341402e646898c429545`: see below |
| JPIL 2026-27, the rest | to Feb 13, 2027 | `fetch-jph-results --edition jpil-2027` |
| Winter Escape 2027 | Jan 15-17, Sanford, Fla. | the line in §68.2 |
| Sunshine Showcase 2027 | Jan 22-24, Kissimmee, Fla. | §52.6's steps, its U-14 7v7 and co-ed divisions as `small` (§70.2) |
| National Indoor Tournament and Festival 2027 | February | as 2026's (§53.8, §55) |
| JPOL 2027 | April to June | new competition ids, listed at jph.altiusrt.com/competitions |
| Regional and National Club Championships 2027 | April to July | as 2026's (§50, §44) |

**The two in New Hampshire** (found 2026-12-23; TourneyMachine lists both under the organizer "Zero Gravity Basketball", as it
does Shooting Star's Nor'easter and the Winter Escape) are in New England, one of the two places a new event would help most
(below). Their pages listed teams that day and no games played:

- **Arctic Bash** first: U-14, U-16 and U-19, 19 teams, every one tied already (North East Elite, Seacoast United, Summit, WCUFHA,
  Premier, Allegiance, Strikers). Its "OPEN U10/U12" is too young to rate.
- **Santa Jam** is small: five U-14 teams and three in an "Open U16/U19", which would be an `open` division (§68.2). Four names need
  a club: Billerica Blaze U14, Londonderry, STYX - HS (Maine Styx?) and Eagles House Team. Its U-10 and U-12 are too young.

After each: read its divisions' format, then add it to `src/domain/club-rating/club-event-editions.ts`.

*Outdoor 11v11 events the rating has never read:*

| Event | Last held | What it adds, and what is missing |
|---|---|---|
| Battle of the Giants (Texas Pride's) | Jun 12-14, 2026, Duke; 2024 and 2025 at Lafayette College, Easton, Pa. | Windy City, Focus, Bull City, Centercourt, Warhawks and Texas Pride, just before the NCC: the strongest field of any. No scores published; ask Texas Pride (txpridefh.com/battle-of-the-giants.html) |
| Spring Flick (Premier Sticks) | Apr 18-19, 2026, United Sports, Downingtown, Pa. | U-14, U-16, U-19 in spring, when there is little else. No results found; unitedsports.net/premiersticksfh |
| United Club League, spring, and Pre-Festival | Mar 28 to May 17, 2026; November | 11v11 at United Sports. No results found |
| Windy City Pumpkin Classic | Oct 25, 2026, Northfield, Ill. | 24 U-14 teams, in October, before any other event. On TourneyMachine about two weeks before |
| Southern Showdown | Apr 18-19, 2026, Charlotte, N.C. | the South, thin in the rating |
| Regional Cup | May 9-10, 2026, St. Louis | the Midwest, thin too |
| UC Davis 11v11 | February | **California**: its Region 11 championship is the hardest to forecast (half its games have a club not seen before). Last year's scores were never posted: ask the organizer |

*Smaller indoor events, optional* (each on TourneyMachine):

| Event | When | Id |
|---|---|---|
| Shooting Star Nor'easter, Manheim, Pa. | Dec 28-29, 2026 | `h20261208202602877c5486f0e852a46` |
| HCRP Resolution Rumble, Ellicott City, Md. | Dec 27, 2026 | `h20261215130524581ae7123c9584b4d` |
| H2O B'more Bash | Feb 6, 2027 | `h20260803123335974a2a3418f026049` |
| Premier Sticks Winter Series, Downingtown, Pa. | Saturdays to Feb 27, 2027, each day a tournament of its own | December 19's is captured (§72.1); the others' ids are found in the search each week |

**Where a new event would help most** is where clubs meet nobody else's: New England (margin error 2.51 at its two regional
championships, and 38 of their 219 games had a club not seen before) and California (20 of 41), before these additions.

**Tested and left out:** the Premier Sticks United Club League, indoor (`h2026081020400639631f43ba446f046`). The rating picked 52%
of its winners, and its own earlier days did not predict its later ones.

### 68.5 What it changed

The forward-chain test (§53.1) over the games it could already forecast, before and after:

| | Margin error | Winners picked |
|---|---|---|
| 2024-25 championships | 2.205 → 2.179 | 425 → 418 of 580 |
| 2025-26 championships | 2.087 → 2.087 | 532 → 532 of 685 |
| 2024-25 other events | 2.984 → 2.975 | 1,048 → 1,050 of 1,607 |
| 2025-26 other events | 3.005 → 2.999 | 2,254 → 2,261 of 3,495 |

**A small gain in margins, and none to speak of in winners** (two more of 6,367). Three of the four margins are better by one and a half
to two standard errors, and the 2025-26 championships are level. The seven fewer winners in 2024-25 are eleven lost and four gained,
in games forecast nearly level (by a fifth of a goal on average).

Those near-level games also moved one test. `tests/ingest/club-rating/club-rating-forecast.test.ts` held the winners lost to counting the National
Indoor Festivals (§55.3) under half a point in each season; half a point of one season is three games. The new
games make it four in 2024-25 (432 against 436 of 598) and two the other way in 2025-26 (532 against 530 of 685), so it now holds it
over both seasons' 1,283 decided games together, and the margin error in each season as before.

This season's top tens keep their places but for a step or two, with one real move: Uprise goes from 17th to 9th at U-19, its
rating from 1.96 to 2.57. Its three JPIL games on December 19 (8-1, 4-0 and 7-4, forecast at +2.0, −0.2 and +0.4) give 0.41 of
that 0.61; the rest is its U-16 side's two wins in the same league, through the program, and last season's leagues. Without
the three games it is 12th, as clubs near it fell and 9th to 22nd stand within three quarters of a goal. No one game carries
it, but the margins do: had it won all three by one goal, it would be 12th too. Its range is 5th to 27th, and it ended the
last two seasons 32nd and 33rd. Four more clubs can be ranked at U-14 and U-16, and three more at U-19.

## 69. The national club rating: a check of its games and club ties (2026-12-22)

Owner ask, 2026-12-22: "Look for data quality issues and club/team matching gaps for the rankings and fix them." Every
rated game and every club tie was read again, and the ties compared with the places USA Field Hockey's rankings credit
to each club. The rating now reads 11,983 games, and 75 of its 23,966 team appearances have no club, down from 145.

**Found sound**: no team plays itself; no game is held twice (25 pairs met twice on a day, always at different scores); no
team is printed under two names at one event. The printed pool tables agree with the games in 4,840 of 4,913 rows, and the
other rows looked into are the source's own doing (a starred game left out of a team's table, a table that counts
crossovers). Clubs play their own state's regional championship, but for a few near a border or far from any.

### 69.1 A name in both waves of the U-14 National Indoor Tournament is two teams

"Krossfire U14" and "U14 Hammers Gold" each played five games in Wave 1 and five in Wave 2 of the 2025 tournament, in
different pools. The rating read each pair as one team playing ten games, so both clubs looked a team shallower than they
were. The two U-14 tournaments now keep their waves apart (`separateDivisions`, §68.3). In 2024-25 Krossfire goes from 65th to
44th at U-14, and Hammers from 85th to 69th. The 2026 waves share no name. The U-16 and U-19 tournaments' pools and tiers are
still one team at two stages.

### 69.2 An exhibition game counts

TourneyMachine's live feed marks a game an exhibition when it is left out of the standings. Five of Shooting Star 2026's U-19
games are: each is a fifth game for two teams whose records count their other four. The rating left them out, yet it kept
the starred games of finished events, whose pages show no more than the star (DATA-SOURCES §1.16k). They are played
games, so both kinds count, and an event's games no longer change when it moves to the archive.

### 69.3 Clubs and names

USA Field Hockey's rankings up to July 2026 also credit Shooting Star Thanksgiving, which the December 2026 lists dropped
(DATA-SOURCES §1.16f). They settle most of what §64.1 left open:

| Name as printed | Club | Why |
|---|---|---|
| STYX, STYX 16, 19, u16, u19, Green, White | Maine Styx | credited with Shooting Star 2024 at U-14, U-16 and U-19; its site calls the club STYX; High Styx and Firestyx write their names out |
| Rise U16, U19, u19 | Rise Field Hockey (Ill.) | credited with Shooting Star 2023 and 2024 at U-16 and U-19; Rise Up FHC plays the same division under its own name; the 2027 Winter Escape prints "Rise Field Hockey" |
| Strikers U16, U19 | Strikers Field Hockey (Mass.) | Souderton Strikers enter the same event as "Souderton Strikers", as they did in 2019; the event's own page already said so |
| Bulldogs | Bulldogs Field Hockey Club (Moorpark, Calif., new; the `/clubs/bulldogs` club) | credited with this team's place in flight 8 of the 2025 Sunshine Showcase |

- **Jackals is The St. James, and DMV Prime is a new club** (the owner, 2026-12-22): The St. James took Jackals over and gave it its
  own name in 2025, and Jackals' founder and a group of its coaches left and founded DMV Prime. The St. James club's Instagram
  profile says it was formerly Jackals, and local parents wrote the same of both clubs that May (dcurbanmom.com). Jackals' teams and
  games are St. James' now, so its 2024-25 season is the start of St. James' 2025-26 one. USA Field Hockey's July 2026 U-14 and U-19
  rankings moved Jackals' places to DMV Prime instead; its December 2026 U-16 rankings list both. A credit follows points, not
  a club's name.
- **What a tie to one successor costs.** Jackals' results help forecast both clubs: over 57 DMV Prime games in 2025-26 the margin error
  is 2.29 with no history and 1.91 with Jackals'; over 11 St. James games, 2.91 and 2.53. The registry gives a club's history to one club,
  so DMV Prime starts 2025-26 with none, as before. Over the whole season the choice is worth 0.002 of a goal.
- **"Rise" was listed twice**: a Virginia club on the Shooting Star and Winter Escape pages, from a Rise Up league match, and
  Rise Field Hockey in the rating. They are one, and the Illinois club's.
- **Addresses.** `jackals` (now St. James') and `rise` are aliases now, so their pages under `/national-clubs`, two days old, are gone (§59.2).
- **Wrong profiles.** Peak FH (Vt.) carried the region, website and description of Peak Field Hockey of Colorado Springs, on the
  festival's page too; they are the Colorado club's alone now. Rise Up FHC is a South Carolina club, not a Virginia one.
- **States found**: HB Field Hockey (Calif., the U-16 rankings) and Highland Field Hockey (Brampton, Ontario).
- **Still with no club** (15 names): Storm, STORM U16 and U19, AIM, Elite, Hockey Rocks and Hockey Rocks Gold, Rye Knots,
  Lightning Black (*tied since, §70.5*), Breakaway Recruit - Empower, and the sides that are no club's (College Connection, TEAM YOLO 1 and 2, the
  two NFHCA House Teams).

**Knights FHC is the San Marcos club.** The rankings credit the "Knights FHC" of the 2025 Sunshine Showcase's U-19 to the
California Knights; the registry tied it to Mid-Jersey Knights, on a guess of 2026-12-21. The rankings are not always right
about whose a team is: they give X-Calibur's place at the 2025 Festival (U-19 pool S) to HTC FHC, which had no team there, and Rise Up FHC's flight
win at Sunshine 2025 to Rise Field Hockey. Here they are. The owner found the club's own post of 2025-01-23, "Good luck to our
U19 team who traveled to Orlando to play in the Sunshine Showcase", on `@knights_fhc`, the account the San Marcos club's site
links. The entry is gone, and the club's prefix ties the team.

### 69.4 A name left out lists its events too

A tie to a word any club could use names the events it was checked at, and a test fails when it turns up at another
(§64.1). A name left out did not, so "Storm", looked up for one qualifier, stayed untied without a word at two Winter Escapes.
Every name with no club now lists its events, under the same test.

### 69.5 Tried, and left out: one team under two spellings

A named team (§61) is linked from event to event by its exact name, so "NEE BLACK" and "North East Elite Black" are two teams.
Linking them (the club's own words, the age and "FHC" dropped, plain misspellings folded, two teams of one event never joined) predicts
no better: margins over all events went from 2.833 to 2.834, 2.841 to 2.840 and 2.795 to 2.796 in the three seasons, all within chance. So
names stay as printed.

### 69.6 What it changed

The forward-chain test (§53.1) over the games it could already forecast, before and after:

| | Margin error | Winners picked |
|---|---|---|
| 2024-25 championships | 2.190 → 2.187 | 432 → 433 of 598 |
| 2025-26 championships | 2.087 → 2.086 | 532 → 532 of 685 |
| 2024-25 other events | 2.985 → 2.984 | 1,371 → 1,372 of 2,136 |
| 2025-26 other events | 2.952 → 2.952 | 2,669 → 2,669 of 4,078 |
| 2026-27, all so far | 2.801 → 2.801 | 632 → 637 of 971 |

It can also forecast 74 games it could not, and four of Knights FHC's it could no longer. The gain is small, as a change to under one appearance in a hundred should make it.
No club enters or leaves a top ten in either season, and none changes place there; what moves is the clubs named above, further down.

## 70. The national club rating: 7v7, 6v6 and co-ed games (2026-12-22)

Owner ask, 2026-12-22: "See if you can add 6v6, 7v7 and coed games to our ranking methodology. Think through how you can
do this while preserving or ideally enhancing our ranking accuracy." §51.1 had left these divisions out by argument, never
by test. The argument was about places: USA Field Hockey scored a 7v7 pool as if it were its top 11v11 one. This rating
reads margins and opponents, so a 7v7 win can only say what a 7v7 win says. Whether that is worth anything was measurable.

**It is, at U-14.** The rating now reads 507 more games, 12,490 in all: 385 of 7v7, girls' and co-ed, and 122 in indoor
divisions co-ed teams play in. U-14 margins are forecast better, the championships no worse, and U-16 and U-19 are as they
were (70.6).

### 70.1 First, a gain that was not one

Added as they were, the games seemed to help by a third more than they do. That part of the gain was still there with the
games weighing nothing, and with their results flipped at random, so it was not from their results. `predictStrength` read
a club not yet seen at an age group this season as last season's level there, and ignored what the club's other age groups
had said of its program since. One game of any weight put the club in the fit, whose level is program + age effect, and so
switched that knowledge on.

The forecast now adds the program itself (`levelBefore`), which is what the fit says of such a club and what the odds'
variance already assumed. That is a small gain of its own (0.046 squared goals a game at U-14), it changes no rating, and
**everything below is measured against the rating with it**, so none of it is credited to the new games.

### 70.2 What is rated, and how

A division of an event can now be of another kind than the event (`kinds` in `src/domain/club-rating/rated-events.ts`):

| Kind | What | Weight | Divisions |
|---|---|---|---|
| `small` | seven or six a side outdoors, girls' or co-ed | an 11v11 showcase game's | U-14 7v7 at the Festivals (2024 to 2026), Sunshine (2025, 2026), Shooting Star (2025, 2026) and Cal Cup 2026; U-19 at the 2026 Infinity Spring Fling |
| `coed` | an indoor division co-ed teams play in | a National Indoor Festival game's (0.25) | the 2025 NIF's "Co-Ed U-14", and the "U14" of the 2026 NIF and the 2025 Ocean City festival, where co-ed and girls' teams share pools (§55.1) |

- **A side of its own.** "Warhawks U14" played both the 11v11 and the 7v7 of the 2026 Sunshine Showcase: two teams, two
  sides, and two named teams (§61). Both draw on one club level and one program.
- **No depth.** These teams are not counted in a club's depth (§60). The file prints their games apart (`smallGames`,
  `coedGames`), as it does an open team's.
- **A club can be ranked on 7v7 games** (owner, 2026-12-22: "Allow clubs to be ranked on 7v7 results"): they count toward
  the four a club needs, and a club with fewer than four others is flagged `7v7`. Co-ed indoor games do not count. This
  changes who is ranked, no rating and no forecast. Such clubs are read fairly: in the 232 games they went on to play in
  other U-14 divisions, they did 0.27 goals better than forecast (± 0.26), and the forecast missed by 2.95, as for clubs
  with four to seven other games (2.94).
- **Margins as they are.** A 7v7 U-14 game ends as far apart as an 11v11 one (3.22 goals on average against 3.23), so
  nothing is rescaled.
- **Odds.** 7v7 winners are harder to call, so a 7v7 game's own variance is 10 against an 11v11 game's 3.1 (`gameVar`;
  anything from 7 to 15 does as well on 210 games). A co-ed indoor game takes the festivals'.

**6v6 is ready, and has no games yet.** A 6v6 division is `small`, like a 7v7 one. The one event held, the 2026 Stanford
6s, was captured with no scores, and the 2026 Cal 6s (6v6) and UC Davis 7s posted none. When one does, name its divisions
in `RATED_EVENTS` with their `kinds`.

### 70.3 The reserve side

A club that brings an eleven to an event keeps its stronger players for it. Against a club that brought only a 7v7 side,
its 7v7 side did 1.31 goals worse than the two clubs' levels say (± 0.29, over 89 games), much the same in girls' and in
co-ed divisions. So where a club has an eleven at the same event and age group, its 7v7 side is expected `reserve` = 1
goal below the club's level, in the forecast and in the fit. A narrow loss by a reserve side no longer reads as a poor
result.

| `reserve` | 7v7 games forecast (margin error) | U-14, squared error against no new games |
|---|---|---|
| 0 | 3.07 | -0.135 |
| 0.5 | 3.00 | -0.126 |
| **1** | **2.95** | **-0.116** |
| 1.5 | 2.93 | -0.103 |

U-14 as a whole is forecast a hair worse for it, its championships a hair better (-0.066 against -0.052) and the 7v7 games
much better; 1 is the round number between, and half a goal either way changes little.

### 70.4 Tried, and chosen between

Squared margin error per game at U-14, against the rating without the new games (70.1), over the 1,860 U-14 games both can
forecast; t is the change over its standard error, games of one event and age group taken together.

| New games | U-14 | t |
|---|---|---|
| Girls' 7v7 alone | -0.097 | -2.5 |
| Co-ed 7v7 alone | -0.022 | -2.1 |
| All 7v7 | -0.114 | -2.6 |
| Co-ed indoor alone | -0.001 | -0.1 |
| **All, as built** | **-0.116** | **-3.1** |

The trials below were run before Bull City's indoor teams were tied (70.5), when "as built" was -0.113.

- **Chance does not do this.** Thirty copies with the new games' winners flipped at random changed U-14 by +0.006 on
  average, and the best of them by -0.060.
- **Weights.** 7v7 games help a little more the more they weigh (-0.100 at a quarter, -0.109 at a half, -0.113 at an 11v11
  game's), and co-ed ones weighed less than girls' do no better. So 7v7 weighs what 11v11 does and there is no new weight
  to tune.
- **Reserve sides at full weight.** A reserve side's games at half, a quarter or no weight forecast U-14 a little worse
  (-0.109, -0.105, -0.068).
- **Co-ed indoor** neither helps nor hurts, at any weight from none to an indoor game's. It is in because it was asked for
  and does no harm, at the weight §55.3 set for festivals.
- **Depth.** Counting a 7v7 or co-ed team as a quarter, half or whole of an eleven in the club's depth did not forecast
  the championships better.
- **U-12 and U-10 stay out.** They are nearly all co-ed and 7v7. Added on top, as an age group of their own sharing the
  club's program, they moved U-14 by -0.016 (t -0.5) and the championships slightly the wrong way, and scrambled U-12
  results did as well as the real ones.

### 70.5 The teams' clubs

180 names play the new divisions, and most were tied already by the registry's prefixes. New
(`data/field-hockey/national-clubs.json`):

| Name as printed | Club | Why |
|---|---|---|
| Kings; LA Tigers (Cal Cup 2026 U-14) | Kings Field Hockey Club, LA Tigers (new; `/clubs/kings`, `/clubs/la-tigers`) | the archive's own ties |
| Lightning Black (Cal Cup 2026 U-14 and U-16) | Lightning Youth Field Hockey, Los Altos Hills (new; `/clubs/lightning`) | the archive's own tie, and the club's calendar lists California Cup 2026. A bare "Lightning" elsewhere is still Norlanco Stix's (§64.1) |
| Fly19 Black; Impact Cheetahs, Impact Badgers | San Jose Fly; NorCal Impact | the archive's own ties |
| Bulldogs Field Hockey Club; Atlanta Field Hockey Club | Bulldogs; Atlanta FHC | the clubs' full names, now prefixes |
| STYX u14, STYX U14 | Maine Styx | as §69.3's |
| U14 Hawks | San Francisco Hawks | as "U16 Hawks" at the same event |
| Philly Hockey U14 | Philly Hockey Club | the December 2026 rankings give the club a U-14 place at that showcase |
| Cville U14 Black; U14 BLUE Eliminators | Focus; SOMD Eliminators | the same festival prints "Focus Cville U14 White" and "U16 SOMD Eliminators Blue" |
| U14 BLACK INDOOR (NIF 2026) | Bull City | it won Pool E, and USA Field Hockey's [recap](https://www.usafieldhockey.com/news/2026/february/18/2026-nif-wraps-up-in-virginia-beach) gives U-14 "E: Bull City Black" (the owner saw it) |
| U14 BRONZE INDOOR (NIF 2026) | Bull City | inferred: the only other team there named that way, and Bull City enters a Black and a Bronze side together elsewhere |
| U14 Lafayette | Summit | a White Mountains peak, as "U16 Monroe" (§55.2); the 2025 U-14 NIT prints "Summit Lafayette" |

Left with no club: SC Elite, and STORM U14 (as §55.2's).

The national club pages (§59.3) list a team only in a division the rating reads, so they now list these teams too, and the
three new clubs have pages.

### 70.6 What it changed

The forward-chain test (§53.1) over the 9,502 games the rating could already forecast, before this section and after all
of it:

| | Margin error | Winners picked |
|---|---|---|
| 2024-25 championships | 2.191 → 2.194 | 440 → 445 of 607 |
| 2025-26 championships | 2.086 → 2.074 | 532 → 533 of 685 |
| U-14, championships | 2.197 → 2.178 | 302 → 309 |
| U-14, other events | 3.031 → 3.001 | 836 → 833 |
| U-16, U-19 and open | 2.828 → 2.827 | 4,541 → 4,535 |
| All | 2.835 → 2.828 | 5,679 → 5,677 of 8,532 |

**A real gain in U-14 margins, and none in how many winners it picks overall.** It can also forecast 94 more 11v11 and
indoor games, of clubs first seen at 7v7, and picks 59 of their 85 winners. The new games themselves are hard: it picks
103 of 192 at 7v7 and 66 of 98 in co-ed indoor. The rank ranges still hold about as often as they say (81.5% and 80.8%,
for 80%).

**U-14 ranks more clubs**: 142 in 2025-26, 24 of them on 7v7 games alone, and 83 in 2026-27, 23 of them so. Hayward Hawks
is one, 39th in 2025-26 (9-1, at the 2025 Festival and Cal Cup 2026). The file lists the top ten and the clubs whose range
reaches it, so most of them are ranked and not listed. *Since §73 it lists every one.*

**2025-26's top tens are unchanged**, in names and order, at every age. In 2026-27, with no championship played yet:

- **U-14**: Key Biscayne enters 5th, on five 7v7 games alone: it won them all at the 2026 Festival, 43-0, and its range is
  4th to 20th. Bull City goes from 5th to 15th: its 11v11 side went 2-2-1 at Shooting Star, and its 7v7 side lost there by
  11-0 and 12-0, 3-0 and 1-0 and drew one. That reading is the one the test bears out (70.4), but it rests on five games.
  The six clubs from 6th to 11th stand within a sixth of a goal of each other.
- **U-16**: Warhawks and IFHCK swap 10th and 11th. **U-19**: Uprise and Bull City swap 8th and 9th.

**After the 2027 Winter Escape**, its "U14 7v7 Division" goes in with the line §68.2 gives.

## 71. The national club rating: Region 5's 2025 U-19 championship (2026-12-23)

Owner ask, 2026-12-23, after "Are there any tournaments that our club ratings don't yet ingest but really should?": "Add Region
5 & backlog". The backlog's two new events are in §68.4.

§53.8 left out the 2025 Region 5 U-19 championship (April 26-27, 2025, Spring City, Pa.) because USA Field Hockey posted it only as a PDF. It
is the qualifiers' kind of sheet (§53), so `pnpm fetch-nitq-sheets --edition rcc-region-5-u19-2025` now reads it: 8 clubs, 20 games,
all scored, rated as a `championship`. Its entry is `HISTORY_SHEET_EDITIONS` in `src/domain/club-rating/history-editions.ts`.

- **Two days on one page.** The games below "DAY TWO BEGINS" take the sheet's `dayTwo`; a sheet with a second day and an entry
  without one, or the reverse, stops the capture.
- **Names.** The second day is in capitals, with "ELEC SURGE" and "XCALIBUR" shortened; the entry's aliases name each team as the
  first day does. All eight were tied to clubs already.
- **Checked** against USA Field Hockey's final standings: the last four games, for 1st, 3rd, 5th and 7th, give its order.

**It changes little**, as twenty games of the season before should: no top ten changes in names or order in either season.
In the forward-chain test (§53.1) the 2025-26 championships go from 77.9% to 78.1% of winners picked with the same margin error
(2.071), and showcases and indoor events lose 0.1 to 0.2 points of winners with theirs the same. All of that is within luck; it is in because it is a
championship, not for a gain.

Still missing from the 2025 regionals: Region 7 U-16 and Region 8N U-14, whose results USA Field Hockey does not link.

## 72. The national club rating: three more events, Thanksgiving's odds, and frozen forecasts (2026-12-23)

Owner asks, 2026-12-23: "Think through how we can further improve the club ratings/rankings for field hockey", then "Do both"
(capture December's events and freeze forecasts) and "Also do the Thanksgiving odds correction." **No page shows the
rating** still.

### 72.1 Three more December tournaments

The rating reads 12,682 games, 172 more than in §71. All three are indoor, six a side
(DATA-SOURCES §1.16m), and rated as `indoor`: H2O's Holiday Hockey (32 games), Howard County Recreation and Parks' Holiday
Hockey (43, its three finals never scored) and December 19 of Premier Sticks' Indoor Winter Series (100). Each says something:
forecast from the games before it, the margin error was 2.82, 2.50 and 2.79 goals, against 2.96, 3.51 and 3.03 for
calling every game level.

- **One boy, or two, may play** in some of these divisions. They are the same girls' club teams, as in Junior Premier Hockey's
  (§68.3), so they are not `coed`.
- **"DE Silvertips", "DE Bullsharks" and "DE Baysharks"** are read as Delaware Sharks', which plays as "DE Sharks". This is
  inferred: no page names them.
- **What moved in 2026-27.** At U-14 Southern Maryland Eliminators enter 5th on four games, won by 7, 3, 3 and 7 goals, with a
  range of 4th to 21st; Horizon and Freedom HKY enter 7th and 9th. At U-16 H2O goes from 17th to 6th, and at U-19 PowerHouse
  from 17th to 8th. Every newcomer's range runs to 17th or beyond.

### 72.2 Pools drawn by strength

At Shooting Star and the National Hockey Festival, forecasts ran too sure: a goal of forecast margin came true as 0.52 of a goal
in 2025 and 0.68 in 2026. The reason is the draw. Of the variance in last season's levels among the teams entered, 27% to 30%
lay between pools, where a random draw puts 15% to 16% (1,000 shuffles each; p 0.001 to 0.03 at all four). The 2026 Sunshine
Showcase's pools show none of it (20% against 25%). Two teams put in one pool are closer than their clubs' levels say.

So `RatedEvent.seededPools` marks the four, and there a forecast's margin **and its variance** are multiplied by
`seededMargin`, 0.6: what one more look at the two teams, finding them level, would do to both.

| Showcase games, margin error and odds' log loss | Thanksgiving 2025 (703) | Thanksgiving 2026 (721) |
|---|---|---|
| As it was | 2.604, 0.998 | 2.566, 0.973 |
| 0.8 | 2.559, 0.990 | 2.530, 0.967 |
| **0.6** | **2.538, 0.984** | **2.527, 0.965** |
| 0.5 | 2.536, 0.982 | 2.537, 0.967 |

Fitted on one year and tried on the other, the margin gains hold: 2025's error falls clearly (t -4.0), 2026's within its noise
(t -1.2). Showcase favourites given 80-90% said 84% and won 78%; they now say 84% and win 82%. **It moves odds alone**: the
favourite stays the favourite, and no rating or rank reads it. Telling the fit itself which teams shared a pool was tried too,
and predicts no better. Mark Thanksgiving 2027's events when they are listed, and any other only after the same shuffle.

### 72.3 Forecasts frozen before the games

Every constant of this model was chosen on the seasons it is tested on, so §64.4 asked for games not yet played. `pnpm
club-forecasts` now writes what the rating says of each game before its day to
`data/field-hockey/club-rating/forecasts/<event>.json`: the margin, the odds, the clubs the teams were read as, the model's
constants and the games it knew. A game is frozen once, only before its own day (UTC), and never changed; the contract
refuses anything else, and the commit dates it.

The routine, for an event in `src/ingest/club-rating/forecast-events.ts`:

1. **A day or two before**: capture the newest results, `pnpm club-forecasts`, commit and merge before the first game. Run it
   again on later evenings for games whose teams have become known.
2. **After**: capture the event under the same id, move its entry to the rated events, tie its new names.
3. `pnpm club-forecasts --score`.

Frozen on 2026-12-23: 185 games of the Downingtown qualifier, the Resolution Rumble, the Nor'easter and the Arctic Bash. **Still
to freeze: Junior Premier's league before January 9, 16 and 30 and February 13, the Winter Escape before January 15**, the
Sunshine Showcase, the National Indoor Tournament, and above all the 2027 championships. Judge a change to the model by these
games first. Santa Jam (Hampton, N.H., Dec 27) is not forecast: most of its teams are towns', schools' or no club's.

### 72.4 Tried, and left out

About 45 variants on 9,913 forecasts (winners picked, log loss and margin error, errors clustered by event):

- **A club's state or region as a term of its own, a margin read as a ratio, a log or a square root, a bonus for winning, less
  weight on surprising results** (Student's t), **championship games at double weight**: nothing, or worse.
- **Last season's level held harder for clubs seen more in it**: better over 2025-26 (t -2.7 to -4.1), and nothing over 2026-27
  (t 0.1), so not taken. The nearest miss; try it on the frozen games.
- **Who played**: AltiusLive's match pages have a line-up table, empty in the 21 matches looked at.

**What is left to gain.** Were every side's true strength known, the model's own noise says 79% of championship winners would be
picked, against 76% now; where the side had already played it is 76%, and 76% is what it picks. At showcases it is 81%
against 65%, and by the model's own account most of that gap is which players a club brought, not how good the club is. More
events and better knowledge of the teams are worth more than another constant.

## 73. The national club rating lists every club (2026-12-23)

Owner ask, 2026-12-23: "Let's update our own club rating so that it covers the entire set of clubs not just the top 10." §52's
top 10 was the owner's "for now". **No page shows the rating** still.

An age group in `data/field-hockey/club-rating/<season>.json` now has:

- **`clubs`**, every ranked club, best first, each with what the top 10 had: rating, depth, range, games, flags and sides. It takes the
  place of `top`, `contenders` (the clubs whose range reached the top 10) and the count `ranked`.
- **`unranked`**, every other club seen, by name, with why: `abroad`, or `few-games`. The rules for a rank are §52.4's and §70.2's as they
  were: a club of the United States, or of unknown state, with four games of its own.

| Clubs | U-14 | U-16 | U-19 |
|---|---|---|---|
| 2025-26, listed before | 16 | 15 | 13 |
| 2025-26, ranked, and not | 142, 4 | 150, 17 | 161, 12 |
| 2026-27, listed before | 21 | 20 | 20 |
| 2026-27, ranked, and not | 90, 1 | 102, 4 | 119, 6 |

**No rating, rank or range moves**: every ranked club was already in the draws (§64.3), and the file cut the list. The ranges'
own test (§65.2) was always over every ranked club, so it speaks for the whole list.

- **Read the range, not the place, in the middle of the list.** Clubs there stand close together: a range spans up to 64 places
  in 2025-26 and up to 55 in 2026-27.
- **`topSize` stays 10**, as the top that `pTop` speaks of and that no team without a club may rate into (`unattachedAbove`). Below it
  such a team is left out, as `teams` in the registry says and why: in 2026-27 one with five games, "Breakaway Recruit -
  Empower", which would be 41st at U-19.
