# Design: the club volleyball season (§40-§43, §46, §47)

## 40. The club season's home on the volleyball build (2026-12-06)

The volleyball build's high school season ended with its last scheduled refresh on Nov 28; the area's club season runs
January to May. The owner asked for club volleyball on the volleyball site and decided, on 2026-12-06, that `/` there
becomes the club season's home from the first pull request until the build rolls to its next high school season in
August, with every high school address keeping its page
([Club volleyball on the volleyball build](club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06),
"The home page and the high school season"). This section is that first pull request. It wins over §33's "Home is
Scores" and its Chrome line in the volleyball build; the other four builds keep both as they were.

### 40.1 The switch

- **`SPORT_HOME`** (src/catalog/sports/home-switch.ts): `'scores'` in every build, `'club-season'` in volleyball's. It
  decides what `/` renders and everything that follows from that, and nothing else. src/catalog/sports/home.ts spells it
  out once for every server module (`HOME_IS_SCORES`, `HOME_IS_CLUB_SEASON`, `HOME_PAGE_PATH`, `canonicalPath`,
  `TODAY_SCORES_PATH`, `scoresDayHref`, `homeExact`); a client module (NavLink, MoreMenu) gets what it needs as a prop,
  because it may not import src/catalog/sports/current.ts (tests/architecture/client-boundary.test.ts).
  src/catalog/sports/home.ts throws in a build whose home is the club season and which has no hub.
- **`clubHub`** (`SPORT_FEATURES`, `HAS_CLUB_HUB`; volleyball's alone) says the page `/club-season` exists. It is a flag
  of its own because the hub keeps its address after August, when `SPORT_HOME` goes back to `'scores'`; it is not
  pull request 5a's `clubLeague`. Every other build renders `/club-season` as a 404, and the sitemap and both prerender
  gates expect it only where the flag is set.
- **What follows the switch, and what follows the page.** The header link and the More sheet's first row follow
  `SPORT_HOME`: in August the header is six links again and the row goes. `/club-season` stays a page, listed in the
  sitemap and linked from `/club-calendar`'s link row ("Club season", wherever `HAS_CLUB_HUB`), so no link to it
  breaks.
- **The August undo** is volleyball's entry of `SPORT_HOMES` in home-switch.ts and one test line, volleyball's entry of
  `COMMITTED_HOME` in tests/site/prefs/home-switch.test.ts
  ([Rolling a build to a new season](../season-rollover.md#rolling-a-build-to-a-new-season), step 2). Every other test
  of the switch forces it (tests/support/home-build.ts `stubBuild(sport, home)`, a `vi.doMock` of home-switch.ts) and
  runs for both values, so both states stay tested whichever is committed. tests/site/shell/sitemap-club-home.test.ts
  and its fixture are the 2026-27 season's and are deleted at the rollover (40.5).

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
  `/schedule` alone (`dayAheadScript(homeIsScores)`), and does nothing in the volleyball build while its season is
  complete, when no page hands it the coming days (DayAhead.tsx). /about's Privacy paragraph says the league choice is seen "on the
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
  (src/catalog/sports/home-switch.ts SPORT_HOMES). With the static import the volleyball build's `/` weighed 492,358 B, `/schedule`'s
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
  forced each way; no hand-built today link left in app/ or src/site/. tests/support/home-build.ts is the helper that
  forces it.
- tests/site/features/club-season/club-season.test.ts: the hub at both addresses with the home forced each way (outline, first block, one
  link per local club, metadata, no client component), volleyball's /club-calendar and its copy rule, field
  hockey's /club-calendar reading as before, and `/club-season` a 404 in another build. tests/site/shell/club-season-nav.test.ts:
  the header, the phone bar, the More sheet's order and the footer with the home forced each way.
  tests/site/features/schedule/day-behind.test.ts, tests/site/routes/page-metadata.test.ts (field hockey's `/schedule` keeps canonical `/`),
  tests/store/clubs/sport-pages.test.ts, tests/data/club-events-file.test.ts and tests/site/shell/header-fit.test.ts gained their cases.
- tests/site/shell/sitemap-club-home.test.ts holds every address of the volleyball build's sitemap from before the switch
  (tests/fixtures/volleyball/sitemap-before-club-home.json, 1,960 addresses at 660f7a2) but `/` to a prerendered page
  of the same kind, by the prerender gates' own lists, except three games the corrections ledger rejects. It lasts until the build rolls to 2027-28, when that season's
  days, games and archive address leave the build; it is deleted then with its fixture.
- `assert:budgets` gains first-load JS rows for `/schedule` (every build: `standings` + 24 KB where home is Scores,
  `index` + 24 KB where it is the club season) and `/club-season` (`standings` + 24 KB, volleyball); the `/` lines
  weigh the hub in volleyball. No multiplier moved.
- The smoke run reads which page is canonically `/` from src/catalog/sports/home.ts (`HOME_PAGE_PATH`) and whether the
  hub exists from src/catalog/sports/features.ts (`HAS_CLUB_HUB`); the axe run aims its score-view probes at the same
  file's `TODAY_SCORES_PATH`. Field hockey's runs were unchanged by this section.
  (Corrected 2026-12-12: this said field hockey's runs were the only ones CI makes; CI has run both on the volleyball
  build too since item 5a, §41.5.)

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

[Ready to build](club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06), item 5a. The first pages that show an NCVA event file (`src/domain/club-season/`, DATA-SOURCES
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
  without one). A team's `formerSlugs` are permanent redirects to its page
  (`formerSlugRedirects`, src/domain/club-season/addresses.ts); the 2026 file has none.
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
  time (`src/site/features/club-season/league/`); none imports a data file. Their first-load JS is the hub's.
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
  the league's team names, clubs and slugs on the festival's footing in the elimination-word rule (`ELIMINATORS` in
  scripts/checks/lib/copy/printed-names.ts; none holds the word today).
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
  nor the club league, five in volleyball's, eight in field hockey's (`src/site/features/about/stored-things.ts`).
  §10.12 notes the key.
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
  owner to confirm ([the plan](club-season-plan.md), 5b): the cards moved to `/club-season/your-teams` (§41.8). The hub keeps the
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

- **The rule** (`orderStandings`, src/domain/club-season/standings-order.ts). Where any line carries a league point (a non-zero total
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

- **Before the first league round** (2026-12-31). An age group that has league rounds gives no points until the first is
  played, weeks after its qualifiers. Its lines are ordered the same way, and the note says that the points have not
  started and which round they start with (`pointsFrom`); a team's line adds "(no league points yet)".

## 42. Launch: the NCVA league's refresh and the club season's scope text (2026-12-12)

[Club volleyball on the volleyball build](club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06), item 8. The 2027 Power League (TM2Sign event 2585) in the
registry with no file yet, `update-data-ncva.yml` to read it twice a day, and the text that says the volleyball build also
follows the club season. On 2026-12-12 the event's results were not public (DATA-SOURCES §1.18), so nothing here has
read a 2027 match yet: the workflow lands first, and its first run after the NCVA turns the results on is the first fetch.
Every decision below not attributed to the plan was decided in building item 8. [The NCVA league refresh](../operations/runbook.md#the-ncva-league-refresh), is the
operator's page.

### 42.1 A registered event with no file

- `src/domain/club-season/ncva-events.ts` holds `power-league` `current` (event 2585, `NCVA_SLOT_AGES.current`: 14s to
  18s) beside the archive entry (2136). Its file, `ncva-power-league-2026-27.json`, is named by `ncvaEventFileNames` as
  every event file is, and is **not committed**: a file written before the results are public would be empty or, worse,
  hold results the NCVA has not published.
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
  reading. `tests/operations/workflows/` runs the step for every firing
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
  and nothing more: it does not run the typecheck, the lint, smoke or axe, so it is not all that ci would have caught (the gate's build was `next build` until 2026-12-14). A failure or a timeout holds the file, but for
  `assert:budgets`, which only warns: a size never holds the results back. After a rebase that moved the base, the push runs the same gate
  again, once a run (decided in the second review: at most one re-gate), after `pnpm install --frozen-lockfile` when the
  rebase changed `package.json` or `pnpm-lock.yaml` (a failed install holds like a failed gate); a failure, or a base
  that moves again after that gate, pushes nothing (`held`) but a withdrawal (below). One bound each, set once in the
  workflow: `SUITE_TIMEOUT` 25 minutes (ci's test job has 20) and `BUILD_TIMEOUT` 25 minutes. The refresh step's
  timeout (130 minutes) fits the fetch and two gates, the push step's (70) one install of 10 minutes and one gate, each
  bound with its 30-second kill window; a test ties them together and holds the push script to one gate call. Not
  gated: the typecheck, the lint, the smoke test and axe, which only ci runs and a pushed commit does not start; a failed deploy shows as a failed `deploy` run. The gate's build is a departure from the plan, which named the suite alone
  ([the plan](club-season-plan.md), item 8, for the owner to confirm).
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
| Footer (`SOURCE_LINE`) | "Scores come from MaxPreps, club results from the NCVA on TM2Sign. This is an unofficial site, not affiliated with any school, league, CIF section, the NCVA, USA Volleyball or TM2Sign." |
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
  graduated ([Club rosters in the other sports](../people/club-rosters.md#club-rosters-in-the-other-sports)). And the row that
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
  the volleyball Worker (`scripts/bundler/site-paths.mjs`). That workflow's gate is the whole suite, not the build: the suite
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
- **Tests.** `tests/ingest/sources/tm2sign/` (the roster read), `tests/scripts/fetch-club-rosters-ncva.test.ts` (a kept player is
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
normalizing names on club players' names." The rule is `src/domain/names/recase-name.ts` (`recaseNameParts`, by which a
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
and replaces [Players on club rosters alone are not people here](../people/registry.md#the-player-registry) for volleyball.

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
  identifier (`withoutClubPeople` in `src/ingest/player-registry/build/previous-registry.ts` strips them from the previous file), so nothing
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
  the site's own player address, as a volleyball page (`src/domain/players/roster-overlay-schema.ts`, `accounts-schema.ts`). Its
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
  2026-12-14 that refreshes are never blocked; `scripts/refresh/season/commit.ts` commits the file with them).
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

- **Read again, 2026-12-24.** Prep Dig's Recruiting table (a college marked "Committed"), which the first round did not
  read, and SportsRecruits' "Committed to" line gave 17 commitments more, each on a page the site already linked or its
  player's record already named. Each college is in the page's own words.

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
