# Design: the college rankings (§83)

## 83. Every NCAA field hockey team on one list: /college-rankings (2027-01-02)

Owner asks: a combined ranking of D-I, D-II and D-III "using the methodology this repo uses"; then "build it for college using all post pandemic school
year data and a page like /rankings currently. […] Don't give college teams their own individual pages, rosters, etc for now"; then "calibrate, but try not to
overfit, things like home field advantage goal equivalency, and how to carry forward ratings from season to season, since they may differ for college
compared to high school."

`/college-rankings` lists the latest season's 280 teams, all together and by division, beside the map of `/rankings`. It shows `data/field-hockey/college-rankings.json`, which
`pnpm build-college-rating` writes from six seasons of results, 15,341 games (DATA-SOURCES §1.22). No job refreshes it: a season is read and built by hand.

### 83.1 One fit for three divisions

The rating is the high schools' ([ratings.md](../ratings.md)), home side less visitor plus the home edge against the margin, by least squares, with three changes
(`src/ingest/college-rating/fit.ts`):

- **Every season at once.** The high schools' fit has one season and a start from the one before. Here the seasons are one system, each team's strength this season tied to its own last season.
  One home edge and one set of divisions then rest on all 15,341 games.
- **A level a division.** A division has a level, the same in every season, and a team a distance from it. Divisions hardly meet: 75 games in six seasons, 2 in 2021 and 12 to 19 a season since. A level a season would rest on a dozen games.
  Five schools moved up a division, and each brought its strength along, which ties the levels as well.
- **A school that moves down starts as a new team.** One has: Saint Francis (Pa.), 14-5 in D-I in 2025 and 3-9 in D-III in 2026. Tied to its past it was forecast far too strong all season (a log loss of 1.98 over its 12 games, where a coin has 0.69; 0.22 as a new team),
  and it pulled all of D-III up: with the tie, D-I is 7.6 goals above D-III, and without it 8.3, where the three seasons before have 8.1 to 8.3. The other five are better forecast with the tie than without it (0.15 against 0.38 on average). That
  the rule rests on one school is why it goes by the direction of the move alone.
- **Likely places.** As the club rankings have (§65): the fit is a distribution over every strength at once, and the middle 80% of 1,000 exact draws of it is the likely range. The divisions' levels are in the draws,
  so a place overall is as unsure as they are.

The average D-I team comes out 6.1 goals better than the average D-II team, and that one 2.2 better than the average D-III team; `/about` says "about 6" and "about 2", because the cap on a margin is in them (5.2 and 1.8 with a cap of 5). Elo is the same strengths at 175 points a goal, 1500 the average of every team of the season, with a place or without:
an average of the ranked alone would swing by hundreds of points in September, while the first teams get their places. Beside it, in a division, is the clubs' figure: goals a game better or worse than its average team.

### 83.2 The constants

Chosen on the seasons 2022 to 2025, with 2021 as the start, by forecasting each week's games from the games before it: 10,297 games with a winner. The measure is log loss at the scale that suits each setting best; ± is one
standard error, by week. Four numbers were chosen, one at a time, and a round one where its neighbors do as well. 2026 was left out (§83.3). They were chosen with a shootout as a win by one goal. With it level, and on the 10,106 games
won in play, no difference below moves by more than 0.0002.

| Constant | High schools | College | What the forecasts say |
|---|---|---|---|
| A margin counts up to | 5 goals | **7** | 5 is worse by 0.0018 ± 0.0005; 6, 8, 10 and no cap are all within 0.0006. College scores run wider, and a 7-goal win says more than a 5-goal one |
| Carried into the next season | all of it | **all of it** | 90% is worse by 0.0006 ± 0.0003, 80% by 0.0024 ± 0.0008 and 70% by 0.0061 ± 0.0016, and 80% in every one of the four seasons. 105% is no better |
| What that start weighs | 1 game | **4 games** | 1 is worse by 0.0054 ± 0.0016, 2 by 0.0012, 6 by 0.0013 and 5 by 0.0005; 3 is level. A college program changes less from a year to the next than a high school's team |
| A new team's pull to its division's average | 1 game | **a quarter** | 1 is worse by 0.0006; 0.1 to 0.5 are level |
| Elo points a goal | 175 | **175** | 170 is best, by 0.0002: kept at the high schools', so that a goal is worth the same on both |
| One game's variance about the fit | | **3** goals squared | 2.8 to 3.0, by season, from what the fit leaves |

**The home edge is fitted, not chosen: 0.33 goals ± 0.01**, 59 Elo points, a 58% chance between equals. It is one number, because it is the same in every season and division:

| 2021 | 2022 | 2023 | 2024 | 2025 | D-I | D-II | D-III |
|---|---|---|---|---|---|---|---|
| 0.33 | 0.34 | 0.32 | 0.34 | 0.37 | 0.31 | 0.38 | 0.35 |

A season's has a standard error of 0.03, a division's 0.02 to 0.04.

**No edge in D-I from November 1 on** (`hasHost` in `src/ingest/college-rating/results.ts`). Its conferences play their tournaments at one school's field, and the first rounds of the national championship are played four teams to a field, so the side the boards
call home is mostly not at home. The scores say the same: an edge of −0.05 ± 0.09 goals in those 391 games, against 0.31 before November. Without it the winners picked in them go from 74.3% to 79.8%, and the forecasts are better in each of the five seasons. D-II and D-III
keep theirs, and the scores have it: 0.18 ± 0.12 and 0.29 ± 0.07 in their 222 and 704 games of November on. This was found by looking through the results of all six seasons, 2026's among them, so 2027 is its first test.

**A shootout counts as level** (`marginOf` in `src/ingest/college-rating/results.ts`), as it does for the high schools and the clubs, and as a win in a team's record. The boards store it as a win by one goal, and 314 games are marked (DATA-SOURCES §1.22). The reason is what
a shootout is: the two sides were level when play ended, and the one rated higher won 152 of 279 (54%), against 68% of the games won by one goal in play. It makes the forecasts of other games neither better nor worse (0.0001 ± 0.0001 a game). A team moves
0.6 places on average and five at most.

**Tried, and left out**: overtime wins as half a goal (no better: 0.0002 ± 0.0002 worse), and goals past the fifth at half their worth in place of the cap (better by 0.0008 ± 0.0003, nearly all of it in two of the five seasons, and a team moves one place).
**Not tried, so as not to fit noise**: a level a conference, more weight on late games, a home edge a team.

### 83.3 How well it predicts

`pnpm build-college-rating --check` plays each season again, day by day. 2022 to 2025 are the seasons the constants were chosen on; **2026 is the test**, run with them fixed. A game that went to a shootout has no winner to pick here.

| Season | Games won in play | Winners picked | Log loss | Games between divisions | Misses, of what the fit allows for |
|---|---|---|---|---|---|
| 2022 | 2,532 | 82.7% | 0.370 | 12 of 13 | 1.04 |
| 2023 | 2,489 | 82.4% | 0.373 | 10 of 12 | 0.94 |
| 2024 | 2,574 | 82.1% | 0.387 | 13 of 16 | 0.99 |
| 2025 | 2,511 | 83.3% | 0.352 | 12 of 13 | 0.97 |
| **2026** | **2,434** | **82.9%** | **0.374** | **15 of 18** | **1.00** |

- In 2026 these constants beat the high schools' by 0.0096 ± 0.0042 a game in log loss (fitted anew each week, each at the scale that suits it best), and pick as many winners.
- A chance can be believed, if a little less than it says: over the five seasons favorites given 55% won 53%, 65% 66%, 75% 74%, 85% 84% and 96% 97%.
- **2026 was not unseen in every way**: while it was asked whether a combined list could be made at all, other forms of the rating were tried on it. None of these constants was chosen there, but the two rules for a school that moves down and for D-I's November games were. The clean test is 2027.
- **Between divisions** the test is thin: 73 games in five seasons, 62 of the 72 won in play picked right, and the misses are 1.27 of what the fit allows for, where 1 ± 0.17 is honest. A place overall is less sure than its bar says, which `/about` says too.
- **How sure a place is** rests on the last column: the squared misses over what the fit allows for, the luck of a game and its own doubt about the two teams. It is 0.99 over all five seasons, and 0.94, 0.96 and 1.02 within D-I, D-II and D-III. With half the luck
  in the fit it would be 2. So the page can say there are about four chances in five that a team belongs within its bar.
- `--check` prints another figure, which looks like that and is not: how often a mid-October range held the places the whole season's fit gives, drawn with their own doubt (82 to 83% overall). It compares the fit with itself, and with the luck of a game halved or doubled it still says 76 to 85%.
  It can find a fault in the draws, and none in the model.

### 83.4 What the scoreboard got wrong, and how it showed

The NCAA's boards list a school under the division it is in today, whatever the season asked for. New Haven's 2021 games are all on the D-I board, and 19 of the 20 were against D-II teams. Read as they stand, the boards gave 79 games between
divisions in 2021, where there were 2, and not one school that moved before 2026. A school's division in a past season is therefore that of most of its opponents (`src/ingest/college-rating/results.ts`). A season read while it is the latest takes the boards' word, which is right then, and is better early on: a school may open against three of another division. For 2026 the two agree for every school; in
earlier seasons it differs for six, and all six moved: Lindenwood, Mercyhurst, New Haven, Queens (N.C.), Saint Francis (Pa.) and Stonehill. Lindenwood joined D-I in 2022 and played mostly D-II teams that fall, so it counts as D-II for that one season.

Conferences have the same fault, and only the latest season's are shown.

**They also leave out scores.** 64 rows of the six seasons say a game is over, or never say so, and have no score. 57 were played, 35 of them from October 5 to 7, 2022, and November 5 to 7, 2024, when D-I's conferences had their tournaments. They are read from the schools' own pages into
`data/field-hockey/college-corrections.json` (DATA-SOURCES §1.22), with one game the boards have on the wrong day and one with its sides swapped.

### 83.5 The page

- **The list, the map and the frame are `/rankings`' own** (§78). `src/site/features/tournaments/rankings/listing.ts` says what they need to know of a list: its views, what it calls an entry, its columns and its sentences. The clubs are one such list
  (`rankings-view.ts`), the teams the other (`src/site/features/college/college-view.ts`). What §78 and §80 decided holds for both.
- **The first line says the season and whose ratings these are**, and a row says "in 2026", not "this season": the page stands unchanged from one December to the next September.
- **The switch is Overall, D-I, D-II, D-III.** Overall a row has the division and Elo; in a division, goals against its average and Elo. Beside the town is the conference.
- **The select counts a state's teams in the division on show**, so "Pennsylvania (38)" is as long as its list. A state whose teams are all in other divisions says so and how many it has overall. In a state the map draws no dot for a team of a division that is not on show.
- **`?division=`, `?state=` and `?team=`** open the page as it was left.
- **A search looks through every division**, by name, other names (`also` in `college-schools.json`, "St." for "Saint", "D3"), town, state and conference. The nearest name is first, and Enter opens it. "University", "college" and the small words are dropped when nothing has them all. Its box says "Find a college", since the header's searches high school teams. A team found from another division's list shows its division, and pressing it goes to Overall.
- **An open row** has its places overall and in its division, last season's, its record and its rating. It links to nothing: there are no pages of college teams, by the owner's word.
- **A team needs five games** against NCAA teams in the season for a place. One 2026 team has none (Alfred, one game), and stands at the end without a number. Teams that dropped the sport are not listed.
- **A new season waits** until half of each division's teams have a place (`rankable` in `src/ingest/college-rating/build.ts`): September 16 to 20 in the seasons since 2022, and by then every team had played. Until that day the build keeps the finished season.
- **The ways in** are the rows after Club rankings in the More sheet and the footer, a link under `/rankings`, and `/about#college-rankings`, which has the method.
