# Design: leaders and ratings (§16, §19, §20, §23, §27, §28)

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
results by a documented model (`src/domain/ratings/ratings.ts`; [How Elo ratings are computed](../ratings.md#how-elo-ratings-are-computed)), read as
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
[How Elo ratings are computed](../ratings.md#how-elo-ratings-are-computed) has the rest. No page prints a win probability for a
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

## 27. Elo-adjusted scoring amendment (2026-10)

The owner asked for two more rankings: Elo-adjusted points for players and Elo-adjusted goals for
teams. This section wins where §16, §20 and §23 disagree. Everything else stands: the boards are
tables ranked 1, 2, 2, 4, once per region with suffixed ids (§24), and the page ships no client
component. Like the Elo rating (§19.2, §20), both are estimates from a documented model
(`src/domain/ratings/adjusted-scoring.ts`; [Elo-adjusted goals and points](../ratings.md#elo-adjusted-goals-and-points)), never a status.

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
  the deciding reason is that this one builds on the site's one Elo table. The [Elo-adjusted goals and points](../ratings.md#elo-adjusted-goals-and-points) has the table and the caveats (extrapolation at the extremes, ratings that include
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
  and tested ([Elo-adjusted goals and points](../ratings.md#elo-adjusted-goals-and-points)): weighing each game's points by its own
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
