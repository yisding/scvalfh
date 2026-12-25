# Design: the volleyball club rating (§77)

## 77. A club rating for Northern California's girls' volleyball (2026-12-24)

Owner ask, 2026-12-24: improve field hockey's club rankings "and also do something similar for volleyball. Search for
additional events and games we can pull in to improve the ratings and also think through the methodology."

`data/volleyball/club-rating/<season>.json` ranks the region's girls' clubs at each age group from 12s to 18s, from every match held
of them. **No page shows it**: whether one should is the owner's to say, as it was for field hockey's, which `/rankings` has shown since
2026-12-25 (§78).

`pnpm build-volleyball-rating` writes it (`--season 2025-26`; `--check` tests it), from `data/volleyball/ranking-results/`, which
`pnpm fetch-volleyball-results` fills (DATA-SOURCES §1.20). The code is `src/ingest/volleyball-rating/`.

### 77.1 What is held

191 events, 167,005 matches with their set scores, from December 2022 to December 2026:

| Season | Events | Matches | What is in it |
|---|---|---|---|
| 2022-23 | 11 | 15,249 | the NCVA's alone; where the next season's expectations start |
| 2023-24 | 29 | 35,673 | the NCVA's, Las Vegas, the Pacific Northwest qualifier, Reno and Tahoe |
| 2024-25 | 56 | 47,980 | those, and 26 out-of-region events of AES |
| 2025-26 | 91 | 66,696 | those, the Junior Nationals, and the WCVBA's leagues and tournaments |
| 2026-27 | 4 | 1,407 | December's WCVBA jamborees and Fresno Heat's; the NCVA's season starts in January |

**Every match of an event counts, a match between two teams from elsewhere too**: it places the teams ours meet. Built only from
matches with a Northern California team in them, the rating called 72.3% of 2024-25's and 2025-26's matches against outside teams;
with all of them, 74.2%.

### 77.2 Who a team is

Volleyball has what field hockey does not: USA Volleyball's team code. `G16RROCK2NC` is a girls' 16s team, RROCK's second,
of the Northern California region. Most teams keep one all season, at every event and every company. **Not all do**: in the region's 2025-26,
40 codes of 1,700 are two teams', and Academy West's and North's first 13s have each other's code at half their events. So a team is
known by its code and its printed name together (`same-team.ts`):

- **One name with an age in it is one team**, whatever codes it is printed with, unless two clubs print it: "SVC 16-1" is Sabiduria's, and
  Spark's.
- **One code is one team where the names agree**, one's words being all in the other's. Where they do not, it is a team renamed, unless the two
  played on one day, have no age in common, or either also plays under another code: then they are two.
- **Two names that play at one event on one day are never one team**, however alike: "TuoCo Elite 13/14" and "TuoCo Elite 14s" are two.
- **A code is a place in a club, not a group of girls.** Next year's `G17RROCK2NC` is the club's second 17s team; most of the players may
  be the same, and nothing says so. The model carries a part of a team's level a year up (77.3) and never joins the two as one team.
- **A team with no code** (6% of entries: northern Nevada's league, vbschedule.com's events) is the team of its name; where that has no age
  (`Coleville`), it is the one coded team printed so, or its club's team of the division.
- **A club is its code and region.** Twenty-five clubs' second codes, and the clubs that print none, are tied by hand
  (`home-clubs.ts`). Same-named clubs that no evidence joins are left apart: "Ohana" is three codes.
- **Only the region's clubs are ranked** (code `NC`, which takes in northern Nevada). The rest are rated so that ours can be.

### 77.3 The model

A match says how far apart two teams are: **its mean margin a set, in points, counted as 18 at most.** A strength is a sum:

    strength = the age group + the team's number in its club + the club + the club at that age + the team itself

Each part but the first two is pulled to what is expected of it, and all of them are one least-squares fit (`fit.ts`). A team seen
twice stays near its club, and a club seen little near last season. Last season's parts carry forward: 0.9 of the club's,
0.6 of the club's at the age group (now a year older), 0.5 of the team's.

- **All ages are one fit**, so a 14s team that plays up in 15s is judged by whom it met. No penalty is set by hand.
- **A club is its best team of the age group**, as field hockey's owner asked of that rating (§51.1): the best one with 6 matches or
  more. The rating is that team's points a set over the average ranked club's, by its best team.
- **The range** is where the club stands in 200 draws of every strength: 80 of 100 fall inside it. `pTop` is the share in the top 10.
- **The chance of winning** a match comes from the expected margin and how unsure the two strengths are.
- **What is not in it**: finishing places, seeds, bids, or how important an event is. A match counts the same anywhere.

### 77.4 Does it work?

Every match of a season is forecast from the days before its own and the season before. The constants were chosen on 2024-25 and
2025-26. **2023-24 was kept back**: the constants were committed first, with what was expected of it (73 to 75.5% of winners, log loss 0.50
to 0.53, ranges that hold 80 to 86%), and it was scored once: 74.7% and 0.508. A review then found that a code can be two teams', and the
names rule of 77.2 replaced "one code, one team"; a second one found 37 teams that rule split and a few it joined. Both were settled by names, clubs
and dates, never by scores, and no constant moved; but they came after 2023-24 had been scored, so the table's 2023-24 is no longer a season nothing
had been learned beside.

| Matches with a team of the region | Winners picked | Log loss (a coin 0.693) | Margin error, points a set |
|---|---|---|---|
| **2023-24, kept back** | **75.3%** of 22,523 | **0.494** | 6.04 |
| 2024-25 | 74.4% of 30,330 | 0.508 | 5.91 |
| 2025-26 | 73.7% of 42,304 | 0.513 | 5.87 |

- **Against a plain Elo** on the same matches: at best 69.0%, 66.7% and 66.6%, on margins (log loss 0.577, 0.606 and 0.606); on wins and
  losses alone 66.0%, 63.9% and 63.8%.
- **It means the chances it gives.** On 2023-24, favourites given 65% won 66%, 75% won 76%, 85% won 85% and 95% won 96%.
- **The ranges hold, with room.** They claim 80%; before mid-February and before April they held 87% and 86% of clubs in 2023-24, 87% and 85%
  in 2024-25, 85% and 84% in 2025-26. They are 10 to 15 places wide, and 4 to 7 in a top ten.
- **Against the national systems.** Of two Northern California teams of one age group, AES's rating and ours agree which is better 80 to
  89 times in 100, and AES and OTTO agree 79 to 88 times. These systems read the same matches: that is agreement, not proof.

`tests/ingest/volleyball-rating/volleyball-rating-forecast.test.ts` keeps 2023-24's figures from slipping.

### 77.5 What to know when reading it

- **Early in a season it is mostly last season.** 2026-27 rests on two weekends of December, and clubs that play only the NCVA's events are
  not in it until January. The ranges say so: a tenth club's can be 15 places wide.
- **A club's best team in May need not be its best in January**: teams are re-made, and a code does not say so.
- **AES's events are read in part** (`partial`, which at SportWrench marks an event with matches not yet decided, and at TM2Sign one with
  rounds whose results are switched off): the divisions with a few of our teams give only those teams' matches, to keep the
  requests few. At 25 local tournaments of 2025-26 a pool's matches were read only where its table left a winner open, so what is held of
  them leans to brackets and close pools: AES's own tables count 17,392 easier pool results that are not here. The WCVBA's 2023-24 and 2024-25 seasons are at AES and not captured, so clubs that play only there have no
  history before 2025-26. They are worth most to the clubs outside the NCVA, and least to the top of the lists.
- **AES's two-set splits count as level**: December's jamborees play two sets and stop.

### 77.6 Tried, and left out

Some 60 variants on 2024-25 and 2025-26, by log loss:

- **Older matches counting less** (60 to 150 days' half-life): nothing. **A match counting by its sets**: nothing.
- **A bonus for winning beside the margin, or the share of points in place of the margin**: worse.
- **Caps from 8 to 25 points**: 8 and 12 are worse, and 18 to 25 the same.
- **Every other constant** moves log loss by 0.003 or less within any sensible range; tried again on 77.2's teams, the pulls and the
  carries moved it by 0.001 or less, and all stay. What is left is in the teams: more matches and
  better knowledge of who is who are worth more than another constant.

### 77.7 Keeping it up

After an event: `pnpm fetch-volleyball-results --tm2sign <number>` (or `--sportwrench`, `--aes`), then `pnpm
build-volleyball-rating`. A league still running is captured again when more of it has been played, and its file is replaced. Nothing
runs on a schedule. The season's coming events are in DATA-SOURCES §1.20.
