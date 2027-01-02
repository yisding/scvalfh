# Design: the college rankings (§83)

## 83. Every NCAA field hockey team on one list: /college-rankings (2027-01-02)

Owner asks: a combined ranking of D-I, D-II and D-III "using the methodology this repo uses"; then "build it for college using all post pandemic school
year data and a page like /rankings currently. […] Don't give college teams their own individual pages, rosters, etc for now"; then "calibrate, but try not to
overfit, things like home field advantage goal equivalency, and how to carry forward ratings from season to season, since they may differ for college
compared to high school."

`/college-rankings` lists the latest season's 280 teams, all together and by division, beside the map of `/rankings`. It shows `data/field-hockey/college-rankings.json`, which
`pnpm build-college-rating` writes from six seasons of results, 15,284 games (DATA-SOURCES §1.22). No job refreshes it: a season is read and built by hand.

### 83.1 One fit for three divisions

The rating is the high schools' ([ratings.md](../ratings.md)), home side less visitor plus the home edge against the margin, by least squares, with three changes
(`src/ingest/college-rating/fit.ts`):

- **Every season at once.** The high schools' fit has one season and a start from the one before. Here the seasons are one system, each team's strength this season tied to its own last season.
  One home edge and one set of divisions then rest on all 15,284 games.
- **A level a division.** A division has a level, the same in every season, and a team a distance from it. Divisions hardly meet: 75 games in six seasons, 2 in 2021 and 12 to 19 a season since. A level a season would rest on a dozen games.
  Six schools changed divisions, and each brought its strength along, which ties the levels as well.
- **Likely places.** As the club rankings have (§65): the fit is a distribution over every strength at once, and the middle 80% of 1,000 exact draws of it is the likely range. The divisions' levels are in the draws,
  so a place overall is as unsure as they are.

The average D-I team comes out 5.7 goals better than the average D-II team, and that one 1.8 better than the average D-III team. Elo is the same strengths at 175 points a goal, 1500 the average of the teams with a place, as on the high schools' scale;
beside it, in a division, is the clubs' figure: goals a game better or worse than its average team.

### 83.2 The constants

Chosen on the seasons 2022 to 2025, with 2021 as the start, by forecasting each week's games from the games before it: 10,250 games with a winner. The measure is log loss at the scale that suits each setting best; ± is one
standard error, by week. Four numbers were chosen, one at a time, and a round one where its neighbors do as well. 2026 was left out (§83.3).

| Constant | High schools | College | What the forecasts say |
|---|---|---|---|
| A margin counts up to | 5 goals | **7** | 5 is worse by 0.0019 ± 0.0006; 6, 8, 10 and no cap are all within 0.0006. College scores run wider, and a 7-goal win says more than a 5-goal one |
| Carried into the next season | all of it | **all of it** | 90% is worse by 0.0006 ± 0.0003, 80% by 0.0026 ± 0.0008 and 70% by 0.0063 ± 0.0016, and 80% in every one of the four seasons. 105% is no better |
| What that start weighs | 1 game | **4 games** | 1 is worse by 0.0054 ± 0.0016, 2 by 0.0012, 6 by 0.0013; 3 and 5 are level. A college program changes less from a year to the next than a high school's team |
| A new team's pull to its division's average | 1 game | **a quarter** | 1 is worse by 0.0006; 0.1 to 0.5 are level |
| Elo points a goal | 175 | **175** | 170 is best, by 0.0002: kept at the high schools', so that a goal is worth the same on both |
| One game's variance about the fit | | **3** goals squared | 2.8 to 3.0, by season, from what the fit leaves |

**The home edge is fitted, not chosen: 0.33 goals ± 0.01**, 58 Elo points, a 58% chance between equals. It is one number, because it is the same wherever it is looked for:

| 2021 | 2022 | 2023 | 2024 | 2025 | D-I | D-II | D-III |
|---|---|---|---|---|---|---|---|
| 0.32 | 0.34 | 0.31 | 0.33 | 0.36 | 0.28 | 0.37 | 0.35 |

A season's has a standard error of 0.03, a division's 0.02 to 0.04. D-I's is lower by about two of them, 0.07 goals, which moves a chance by a point and is not worth a constant.

**Not tried, so as not to fit noise**: a level a conference, more weight on late games, a home edge a team, overtime and shootout wins as less than a goal (the feed does not tell them apart).

### 83.3 How well it predicts

`pnpm build-college-rating --check` plays each season again, day by day. 2022 to 2025 are the seasons the constants were chosen on; **2026 is the test**, run with them fixed.

| Season | Games with a winner | Winners picked | Log loss | Games between divisions | Likely places held, mid-October |
|---|---|---|---|---|---|
| 2022 | 2,568 | 82.4% | 0.378 | 12 of 13 | 83% |
| 2023 | 2,531 | 81.5% | 0.384 | 10 of 12 | 82% |
| 2024 | 2,585 | 81.4% | 0.393 | 13 of 16 | 82% |
| 2025 | 2,566 | 82.5% | 0.364 | 12 of 13 | 82% |
| **2026** | **2,521** | **81.8%** | **0.395** | **13 of 19** | **82%** |

- In 2026 these constants beat the high schools' by 0.0081 ± 0.0037 a game in log loss, and pick as many winners (81.75% against 81.79%): what they improve is the chances, not the picks.
- A chance can be believed, if a little less than it says: in 2026 favorites given 50-60% won 54%, 60-70% 63%, 70-80% 74%, 80-90% 81% and over 90% 96%.
- **2026 was not unseen in every way**: while it was asked whether a combined list could be made at all, other forms of the rating were tried on it. None of these constants was chosen there. The clean test is 2027.
- **Between divisions** the test is thin: 73 games in five seasons, 60 picked right. A place overall is best read with its bar.
- The likely places given in the middle of September held 75 to 85% of the time, in mid-October 82 to 83% overall and 83 to 84% in the division: "about four times in five", as the page says.

### 83.4 What the scoreboard got wrong, and how it showed

The NCAA's boards list a school under the division it is in today, whatever the season asked for. New Haven's 2021 games are all on the D-I board, and 19 of the 20 were against D-II teams. Read as they stand, the boards gave 79 games between
divisions in 2021, where there were 2, and not one school that moved before 2026. A school's division is therefore that of most of its opponents (`src/ingest/college-rating/results.ts`). For 2026 that agrees with the boards for every school; in
earlier seasons it differs for six, and all six moved: Lindenwood, Mercyhurst, New Haven, Queens (N.C.), Saint Francis (Pa.) and Stonehill. Lindenwood joined D-I in 2022 and played mostly D-II teams that fall, so it counts as D-II for that one season.

Conferences have the same fault, and only the latest season's are shown.

### 83.5 The page

- **The list, the map and the frame are `/rankings`' own** (§78). `src/site/features/tournaments/rankings/listing.ts` says what they need to know of a list: its views, what it calls an entry, its columns and its sentences. The clubs are one such list
  (`rankings-view.ts`), the teams the other (`src/site/features/college/college-view.ts`). What §78 and §80 decided holds for both.
- **The switch is Overall, D-I, D-II, D-III.** Overall a row has the division and Elo; in a division, goals against its average and Elo. Beside the town is the conference.
- **The select counts a state's teams in the division on show**, so "Pennsylvania (38)" is as long as its list.
- **`?division=`, `?state=` and `?team=`** open the page as it was left.
- **A search looks through every division.** A team found from another division's list shows its division, and pressing it goes to Overall.
- **An open row** has its places overall and in its division, last season's, its record and its rating. It links to nothing: there are no pages of college teams, by the owner's word.
- **A team needs five games** against NCAA teams in the season for a place. One 2026 team has none (Alfred, one game), and stands at the end without a number. Teams that dropped the sport are not listed.
- **The ways in** are the rows after Club rankings in the More sheet and the footer, a link under `/rankings`, and `/about#college-rankings`, which has the method.
