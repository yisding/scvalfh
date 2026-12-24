# Design: the decision log (the note on this copy, §12-§14)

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
> `data/field-hockey/commits.json` (gone); §21 records them, and §1.1 lists the route.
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
