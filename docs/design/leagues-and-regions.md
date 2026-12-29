# Design: leagues and regions (§15, §22, §24, §29)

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
`components/home/home-types.ts` (gone) picks the visible form).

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
EAL pages. Five more rules (`scripts/checks/lib/copy/`, run by `scripts/checks/assert-copy.ts` over the visible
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
[Known limitations](../known-limitations.md#known-limitations)).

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

§22.5 is extended for Southern California. The new rules live in `scripts/checks/lib/copy/`. They run in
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
  SoCal). The budget in `tests/ui/home-weight.test.ts` (gone) is 118 KiB = 120,832 (89% used). On the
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

  **2026-12-15.** It is done, and next/og is out too ([What the Worker ships](../deployment.md#what-the-worker-ships)): the build puts a stub in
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
`src/site/features/standings/`, drawn by `components/standings/IndependentGroup.tsx` (gone)): the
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
| Copy: "play no league games", "no league table", "<SHORT> games" links to the schedule | The scope note: "plus the Southern Section’s five independents (Bonita, Chaminade, Glendora, Harvard-Westlake and Thousand Oaks), schools in no field hockey league". Standings links read "Independents standings" (`standingsLabel` in `src/catalog/leagues/league-names.ts`: "Independent standings" would read as "unofficial standings"); the overview and /teams count the independents' table ("Every division in SCVAL, …, Metro and the independents"); the preseason notice for the group reads "The first counted game between two of the independents is …", or, with none listed, "Games between two of the independents count from …". |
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
`classifyGame` under the current rules, so the first `pnpm fetch-data` after this change could not load the committed
flag-based snapshot: `readPrevious` caught the validation error and ran with no previous snapshot (no carry-forward for
a league whose feeds fail, no finals regression guard, and a meta file reporting every existing final as newly added:
"SCVAL +50 finals"). The regenerated file was complete, so nothing was lost, but a transient feed failure during such a
run would have dropped a league's published data. `loadSnapshot` now has a third upgrade beside v1 → v2 and "league
added" (`needsReclassification` / `reclassify`, src/domain/snapshot/migrations/reclassify.ts): when a v2 file's games no
longer classify as written (a rule changed, or a team moved between divisions, as Bonita and Chaminade did in §24.10;
since 2026-10-29 also a `postseason` tag that differs from the config's, as the SCVAL crossovers played Oct 29 did
before their pairings had a window), every game is re-resolved and reclassified under the current config and the
affected divisions' standings rows, cross-check rows, health counts, season windows and counts are recomputed by the
pipeline's own engine; the other divisions' rows stay byte-identical, and the counts that need a clock or a feed
(`previousCountedFinals`, `missingLeaguePast`, the feed and table states) stay as written. The tests load the committed
file rewritten under the flag rule, and with Bonita–Chaminade filed as a Sunset game, and get the committed file back
byte for byte. Rule changes still want a regenerated snapshot in the same PR (the site builds from the committed file
and should not depend on the upgrade), but the pipeline no longer starts from nothing when one lands.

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
- **Commitments** (`data/commitments.json`): twelve, ten in field hockey and two in lacrosse, at seven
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
