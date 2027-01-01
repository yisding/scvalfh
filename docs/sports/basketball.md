# Boys basketball

`SCVAL_SPORT=basketball` builds the boys basketball site (SCVAL, BVAL, WCAL, WBAL, PAL, SCCAL, PCAL, PSAL, the CCS
independents and San Francisco's AAA) from `data/basketball/`. Every command takes it:

```bash
SCVAL_SPORT=basketball pnpm build-scval-basketball-fixtures     # data/basketball/official/scval-2026.json, from the two schedule texts
SCVAL_SPORT=basketball pnpm fetch-data                          # data/basketball/snapshot.json
SCVAL_SPORT=basketball pnpm fetch-rosters                        # data/basketball/rosters.json
SCVAL_SPORT=basketball pnpm fetch-rosters --level jv             # data/basketball/jv-rosters.json
SCVAL_SPORT=basketball pnpm fetch-rosters --level freshman       # data/basketball/freshman-rosters.json
SCVAL_SPORT=basketball pnpm fetch-jv                             # data/basketball/jv.json
SCVAL_SPORT=basketball pnpm fetch-jv --level freshman            # data/basketball/freshman.json ("Freshman games")
SCVAL_SPORT=basketball pnpm fetch-player-stats                   # data/basketball/player-stats.json
SCVAL_SPORT=basketball pnpm fetch-prior-season                   # data/basketball/prior-season.json (2025-26, seeds the ratings)
SCVAL_SPORT=basketball pnpm build                                # or pnpm build:vinext / build:cloudflare
SCVAL_SPORT=basketball pnpm exec tsx scripts/checks/assert-prerender.ts # and assert-budgets, assert-copy
```

What is basketball's own (each from a document read 2026-11-10, cited in
`src/catalog/leagues/config/basketball/scval.ts` and `src/catalog/sports/basketball.ts`):

- **The table is ordered on the league record, not on points** (SCVAL Basketball By-Laws Article VI §1: "A
  team's league record determines their finish in league play"): `LeagueRules.orderBy: 'win-pct'`, so the
  order column is PCT and a 3-0 team is ahead of a 3-1 team while De Anza's seven teams take turns on a bye.
  Ties are broken by head-to-head, then by the record against each other team from first place down
  (`record-vs-placed`), then by a blind coaches' vote and a coin flip, which this site cannot compute, so the
  teams stay level (`coaches-vote`).
- **No game ends level**, so records read W-L (`Sport.scoring.allowsTies`, `recordString` in `src/domain/games/record-words.ts`),
  and the for/against columns are PF, PA and PD.
- **The official schedule is a bundle built by a script**: `pnpm build-scval-basketball-fixtures` parses the
  text of the two schedule PDFs (`tests/fixtures/official/source/scval-basketball-boys-*.txt`) into 98
  fixtures, each with its varsity time and its JV game. Both documents head one column "FRIDAY, FEBRUARY 7";
  February 7, 2027 is a Sunday, when the By-Laws allow no game, so the column is read as Friday Feb 5
  (`DATE_CORRECTIONS`), which is the date MaxPreps has for all seven games.
- **CCS**: De Anza's top three and the El Camino champion are automatic (Article VI §2.1). The playoffs open
  with a first round on Fri Feb 19 (`keyDates.firstRound`, read through `ccsFirstDay`), before the
  quarterfinals, and a second on Sat Feb 20 (`keyDates.secondRound`); the Open Division's final is Fri Feb 26 and Divisions 1-5's Sat Feb 27. The field size and
  at-large count are `null`: the CCS Basketball Bylaws were not read (cifccs.org answers scripts with 405).
- **JV**: see [JV games from the league's own schedule](../jv-and-freshman.md#jv-games-from-the-leagues-own-schedule).
- **Ratings**: 30 Elo points per point of margin, margins capped at 40, fitted on 2025-26 (a day-by-day replay
  of its 1,403 finals between the 133 teams of 2026-12-03, before the AAA and its independents joined: Brier 0.1448 against 0.1531 at the earlier 25 and 20).
  How much of last season a team carries over is not fitted yet (it needs about 200 of this season's finals),
  so the Elo board still says to read a rating to the nearest 50 (`provisionalNote`). The Elo-adjusted scoring
  boards are not built (`Sport.ratings.adjustedScoring: null`: that model is a Poisson fit of goals).
  `src/catalog/sports/basketball.ts` has the numbers.
- **Player stats**: `Sport.stats.model: 'basketball'`. A player's one line (17 keys: points, field goals,
  three-pointers, free throws, rebounds, assists, steals, blocks, turnovers, fouls, minutes, games) is read
  from the "Shooting" and "Totals" groups of MaxPreps' rollup; there is no goalkeeper group and game notes
  credit nobody. A shooting percentage is over the games with attempts entered. The team page shows four small tables, the game page a box score per side, and /leaders has
  points, rebounds and assists per game, steals, blocks and three-pointers, beside the school boards (record,
  league record, points per game, points allowed, average margin, Elo). No team had 2026-27 stats on
  2026-11-10, so the parsers are tested on Palo Alto's 2025-26 sheets with invented player names
  (`tests/fixtures/basketball/`). A roster's positions read Guard, Forward and Center.
- **Overtime**: a game level after regulation plays extra periods until one team leads; a third overtime
  prints "3 OT".
- **Copy rules**: `scripts/checks/assert-copy.ts` fails a basketball page that says goal, tie, shutout, keeper or
  names another build's program (`NO_TIES_SPORT_CLAIMS` in `scripts/checks/lib/copy/other-sport-words.ts`), a tournament's own name
  aside.

Like soccer, it has /history/2025-26 (SCVAL's 2025-26 final standings and all-league first, second and third
teams), and, as soccer has since 2026-11-21, /clubs, /clubs/[slug], /commits and /recruiting ([Girls soccer and boys basketball: recruiting](../research/soccer-and-basketball.md#girls-soccer-and-boys-basketball-recruiting)). What it leaves out, as soccer does: /club-calendar, the VNN calendars and the region toggle.
Like soccer it reads si.com, under si.com's `basketball` segment (its boys basketball; `boys-basketball`
is a 404), with every team's si.com ids in `src/catalog/teams/registry/basketball/`. The SCVAL fields two official boys teams,
varsity and JV (By-Laws Article II); many schools also field a freshman team, whose games MaxPreps lists under a
season of its own, and the build reads those too, kept apart from both ([Freshman games](../jv-and-freshman.md#freshman-games)).

## Boys basketball: SCVAL (2026-11-10)

The owner asked for a boys basketball site covering SCVAL, "the same as the other sites", with as much JV
data as possible. It is the third build (`SCVAL_SPORT=basketball`), switched module by module like soccer;
where soccer could reuse field hockey's rules, basketball could not, so parts of step 5 landed with it.

- **The sport.** `src/catalog/sports/basketball.ts` (`BASKETBALL`, `BASKETBALL_BOYS_SEASON`), ids read live from the
  boys hub (`maxpreps.com/ca/basketball/`), Gunn's and Los Altos' season lists and both leagues. `current.ts`
  gained `IS_BASKETBALL`, and every `IS_FIELD_HOCKEY ? field hockey's : soccer's` data switch became
  three-way; `DATA_DIR` is `data/<sport>` for every sport but field hockey.
- **Step 5, partly.** `Sport.scoring` (`allowsTies`, the unit a team scores and the three column heads) is
  read by `src/site/words/score-words.ts`; `src/catalog/sports/deciders.ts` prints a record W-L for a sport with no ties
  (from the inlined `SCVAL_SPORT`, so the leaf still loads no sport definition). `LeagueRules.orderBy` gained
  `'win-pct'` (`src/domain/standings/order.ts` is the one place that knows the order column is PTS or PCT), the
  engine two tiebreak stages (`record-vs-placed`, the uncomputable `coaches-vote`) and `leagueOvertime`
  `'until-decided'`. `Sport.ratings.adjustedScoring` is nullable and null for basketball.
- **The league and registry.** `src/catalog/leagues/config/basketball/scval.ts` (the SCVAL Basketball By-Laws and the
  two 2026-27 boys schedules) and `src/catalog/teams/registry/basketball/scval.ts` (the same 15 schools as soccer, in
  basketball's own divisions; MaxPreps' two tables hold all 15).
- **The official schedule and the JV schedule.** `scripts/season/build-scval-basketball-fixtures.ts` writes the
  bundle from the schedules' text; each fixture carries its JV game (`jv`), which `src/domain/levels/jv-official.ts`
  turns into a listed JV game wherever MaxPreps has none ([JV games from the league's own schedule](../jv-and-freshman.md#jv-games-from-the-leagues-own-schedule)).
- **The CCS block.** `src/catalog/leagues/config/basketball/sections.ts`, from the CCS 2026-27 Playoff Calendar and the
  CCS basketball calendar feed. `CcsKeyDates.firstRound` and `ccsFirstDay()` carry a bracket that opens
  before the quarterfinals.
- **Data.** Under `data/basketball/`, from the usual fetchers; the roster parser accepts the Weight column
  basketball roster tables carry (and never stores it), and a deleted contest with no date is dropped before
  a schedule feed is held to its schema.
- **Deploy.** `update-data-basketball.yml`, ci's `basketball (workers)` job, the deploy gate and
  `scripts/vercel-ignore-build.sh` know the third sport. The hosting project and its domain are the owner's
  to create ([Deploy notes](../deployment.md#building-and-deploying)).

**BVAL (2026-11-13).** The owner asked for BVAL in both winter builds, so the ratings count SCVAL's games
against BVAL schools. Each sport has `src/catalog/leagues/config/<sport>/bval.ts` and `src/catalog/teams/registry/<sport>/bval.ts`,
`LEAGUES` lists both leagues, the CCS block allocates BVAL's six automatic berths, and the BVAL schedules are
bundled by `scripts/season/build-bval-winter-fixtures.ts` ([BVAL in the winter builds](../coverage.md#bval-in-the-winter-builds)). The registries hold 41
teams each. /history/2025-26 shows BVAL's 2025-26 final standings from its sheets (owner, 2026-11-16; [BVAL in the winter builds](../coverage.md#bval-in-the-winter-builds)), in the 2025-26 divisions, which `seasonAlignment` lets differ from 2026-27's.

**WCAL and WBAL, soccer only (2026-11-14).** The owner asked for the West Catholic and West Bay leagues on the
soccer site. `src/catalog/leagues/config/soccer/{wcal,wbal}.ts` and `src/catalog/teams/registry/soccer/{wcal,wbal}.ts` add 19 teams (60 in
the soccer registry; basketball stays at 41, so `src/catalog/teams/teams.ts` counts each sport's own), the CCS block allocates the
WCAL's two berths and the WBAL's four, and league games are read by membership, since neither league's schedule is
a document that holds still ([WCAL and WBAL in the soccer build](../coverage.md#wcal-and-wbal-in-the-soccer-build)). /history/2025-26 has both leagues' 2025-26
final standings and all-league teams from their own documents, transcribed 2026-11-16 ([WCAL and WBAL last season](../history.md#wcal-and-wbal-last-season)).

**PAL and SCCAL in both winter builds; WCAL and WBAL in basketball (2026-11-21).** The owner asked for the Peninsula
Athletic League and the Santa Cruz Coast Athletic League on both winter sites, and the WCAL and the WBAL on the
basketball site too. `src/catalog/leagues/config/{soccer,basketball}/{pal,sccal}.ts`, `src/catalog/leagues/config/basketball/{wcal,wbal}.ts`
and their registries add 22 soccer teams (82) and 38 basketball teams (79); a basketball seed for a school the soccer
registry holds is that soccer seed on its basketball page (`src/catalog/teams/registry/basketball/from-soccer.ts` (gone), replaced on 2026-12-06 by
the school table, `src/catalog/schools/table`). Every new league
is read by membership. /history/2025-26 marks the new leagues unavailable until their documents are transcribed
([PAL and SCCAL in the winter builds](../coverage.md#pal-and-sccal-in-the-winter-builds)).

The PAL's 2025-26 standings (both sports) and the WCAL's and the WBAL's boys basketball standings were transcribed on
2026-11-21 ([PAL, WCAL and WBAL last season in the winter builds](../history.md#pal-wcal-and-wbal-last-season-in-the-winter-builds)).

**PCAL and PSAL in both winter builds: every CCS league (2026-11-25).** The owner asked for the Pacific Coast Athletic
League and the Private School Athletic League on both winter sites, so each covers every league of the CCS.
`src/catalog/leagues/config/{soccer,basketball}/{pcal,psal}.ts` and their registries add 41 soccer teams (123) and 54 basketball
teams (133), each league read by membership from its own 2026-27 schedules. Neither league publishes standings, so
/history/2025-26 marks both unavailable; a team page on any site now links the same school on every site whose
registry holds it, field hockey's PCAL schools included ([PCAL and PSAL in the winter builds](../coverage.md#pcal-and-psal-in-the-winter-builds)).

**The AAA and the CCS independents (2026-12-07).** The owner asked for the San Francisco Section's one league, the
Academic Athletic Association, on both winter sites, and for the CCS's associate members, which are in no league, on
the basketball site. `src/catalog/leagues/config/soccer/aaa.ts, src/catalog/leagues/config/basketball/aaa.ts` and their registries add 13 soccer teams (136) and
17 basketball teams. `src/catalog/leagues/config/basketball/independents.ts` adds eight more (158), a group like field
hockey's LA independents. The AAA is the first league of a second section (`sfs`). Its playoff field takes a fixed
number from each division, which the unbracketed postseason kind now records (`qualifiersByDivision`). Its 2025-26
standings come from cifsf.org ([AAA and CCS independents in the winter builds](../coverage.md#aaa-and-ccs-independents-in-the-winter-builds)).

**Soccer's CCS independents (2026-12-15).** The owner asked for Oakwood and Luis Valdez Leadership Academy on the
soccer site: CCS schools in leagues for other sports, but in no girls soccer league. `src/catalog/leagues/config/soccer/independents.ts`
groups the two as the CCS independents, as the basketball build groups its associate members (138 teams). They play the
build's teams often, so the ratings now count those games ([CCS independents in the soccer build](../coverage.md#ccs-independents-in-the-soccer-build)).

Not done yet: a refit of the rating constants on a finished basketball season; the new leagues' 2025-26 all-league
teams; the CCS Basketball Bylaws'
allocation and MaxPreps' 2027 tournament page. MaxPreps' freshman season is read since 2026-11-25, in this build and the soccer one ([Freshman games](../jv-and-freshman.md#freshman-games)).

**Mascot tiles (2026-11-11).** The five schools the winter registries added (Gunn, Mountain View, MacDonald,
Milpitas and Wilcox) have their tiles in `public/mascots/`, fetched with `SCVAL_SPORT=soccer pnpm fetch-mascots
--only <slug>`; `NO_MASCOT_TILE`, which drew their initials while MaxPreps' image host answered 403, is gone.
Gunn's and Milpitas' are MaxPreps'; the other three are `SOURCE_OVERRIDES` ([School mascots](../links-and-mascots.md#school-mascots)),
Wilcox's a file in `scripts/season/mascot-sources/`, the owner's choice of logo.
`tests/catalog/schools/mascots.test.ts` holds every sport's registry to its tiles from the one field hockey test run.
