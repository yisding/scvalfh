# Multi-sport: what is shared, what is field hockey's, and the road to a second sport

The owner wants the site to cover more California high school sports, with basketball and soccer first.
This note records how the code divides between sports (an audit of every layer, 2026-11-04) and the
order of work. The first step, the sport seam in `lib/sports/`, has landed, and so have a soccer
build, SCVAL girls soccer, 2026-27 ("Girls soccer: SCVAL" below), and a basketball build, SCVAL boys
basketball, 2026-27 ("Boys basketball: SCVAL" below), and a volleyball build, girls
volleyball across the CCS and the AAA, 2026 ("Girls volleyball: SCVAL and BVAL" below), and a middle school build read from a league's own site,
the VAL's girls soccer, 2026-27 ("Middle school girls soccer: the VAL" below). The rest is a plan.

## Decision: one sport per build

A sport is chosen at build time. Each sport is a separate build and deploy of this one codebase, on its
own origin (a subdomain such as `soccer.` is a hosting choice on top of this). We chose this over a
`/[sport]/…` route prefix for these reasons:

- Every route is prerendered. `scripts/checks/assert-prerender.ts` checks exact counts derived from one
  snapshot and one league config, and a prefix would turn every route family into sport × league.
- `scripts/checks/assert-budgets.ts` holds each page to its Stage-0 weight. The Worker bundles its data, so
  every sport in one Worker would put every sport's snapshot in it. The root layout's blocking head
  script also embeds a slug→league map that would then hold every sport's teams.
- Preferences live in `localStorage`: `scvalfh.league`, `scvalfh.region`, `scvalfh.theme` and the
  pinned team's slug. The same school slug (`cupertino`) names a different team in each sport, so one
  origin would mix them up.
- The copy-honesty rules in `scripts/checks/lib/copy-rules.ts` state league facts that are true for field hockey
  and may be false for another sport (for example "EAL school", Red Bluff, the Sunset "field hockey
  league"), so they are per sport by nature.

The cost: `/clubs`, `/commits` and `/recruiting` existed only for field hockey at first, so their presence
is per sport (`HAS_RECRUITING`: field hockey, volleyball since 2026-11-13, and girls soccer and boys basketball since
2026-11-21, so every high school build; the VAL's middle school build, `val-soccer`, has none; `/club-calendar` is
field hockey's and, since 2026-12-06, volleyball's, `HAS_CLUB_CALENDAR`; `/club-season`, the club season's hub, is
volleyball's alone, `HAS_CLUB_HUB`).
(`/jv` and `/history/2025-26` are every build's now.) A page that shows one school across several
sports would need links between origins: since 2026-11-16 the footer links every other sport's site and a team
page links the same school's page on each other site that covers it (`src/catalog/sports/sites.ts`,
`src/catalog/schools/other-sports.ts`; README, "Links between the sport sites").

## The seam: `lib/sports/`

| File | What it holds |
|---|---|
| `shape.ts` | Types only. `Sport` holds what all programs of a sport share: words, source identifiers, rating constants, stat lines. `SportSeason` holds one program's season and the MaxPreps ids it is read by. |
| `field-hockey.ts` | `FIELD_HOCKEY` and `FIELD_HOCKEY_GIRLS_SEASON`. Every value moved here unchanged from the literal it replaced, keeping its citation. |
| `soccer.ts`, `basketball.ts`, `volleyball.ts` | Each later sport's `Sport` and its SCVAL season (`SOCCER` and `SOCCER_GIRLS_SEASON`, and so on), in the same shape as field hockey's. |
| `val-soccer.ts` | The VAL's middle school season. It reuses `SOCCER`; what differs is the season, which is read from the league's own site. |
| `league-site.ts` | The URL of a level's schedule page on a league's own TeamSideline site, shared by the pipeline and the About page. |
| `sites.ts` | The five sport sites and their production origins, for the links from one site to the others. |
| `current.ts` | `SPORT_ID`, `SPORT` and `SPORT_SEASON`, the build's one switch point; `bySport`, the way every per-sport choice is made; `SPORT_FEATURES`, the pages a sport has beyond every build's (`HAS_RECRUITING`, `HAS_CLUB_CALENDAR`, `HAS_FESTIVAL`, `HAS_CLUB_HUB`); `SPORT_HOME`, what `/` is (`'scores'`, or volleyball's `'club-season'` from December 2026 to its August rollover), which `src/catalog/sports/home.ts` spells out for every server module (DESIGN §40); `DATA_DIR` (`data/<sport>`); and the derived words `GENDER_NAME` ('Girls'), `PROGRAM_WORDS` ('girls varsity') and `SPORT_AUDIENCE` ('girls varsity field hockey'). |

**Choosing among sports.** A value that differs by sport is `bySport({ 'field-hockey': …, soccer: …, basketball: …,
volleyball: … })`. The record must name every `SportId`, so adding a sport to `SPORT_IDS` is a type error at each
choice that has no value for it, never a silent fall into another sport's value (until 2026-11-18 these were
`IS_FIELD_HOCKEY ? … : IS_BASKETBALL ? … : soccer's` chains, whose last branch caught any sport not named). The
`IS_*` flags stay for a check about one sport alone. The one exception is a bundled data file: its loader keeps a
literal `process.env.SCVAL_SPORT === 'basketball' ? … : … : field hockey's` chain, because the bundler folds that
and leaves the other sports' files out of the build, which a `bySport` record would not. A file only field hockey
has (the festival's four) has no chain to sit in, so its loader tests the same literal,
`(process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey'`; gated on `IS_FIELD_HOCKEY` alone, those files
shipped in every other sport's Worker (about 700 KB of it, until 2026-12-06). A file two builds have (the club
calendar's, field hockey's and volleyball's since 2026-12-06) tests field hockey's literal first and then the
other's, `… === 'field-hockey' ? load(fieldHockey) : process.env.SCVAL_SPORT === 'volleyball' ? load(volleyball) :
EMPTY`, each branch a call, so the bundler folds it and the test does not read it as a chain that must name every
sport (`src/store/clubs/club-events.ts`). `tests/architecture/sport-choices.test.ts`
holds the rules: no multi-way `IS_*` chain anywhere, every data chain names every sport, each branch its own
file, and every module that imports a field hockey data file chooses on the literal. Every sport's data is under `data/<sport>/` (field hockey's moved from `data/` on 2026-11-18); `data/` itself
holds only those folders and the files kept by person across sports (`data/players.json`,
`data/player-identity.json`, `data/player-accounts.json`, `data/commitments.json`).

`shape.ts`, `field-hockey.ts` and `current.ts` are leaves, importing nothing but each other and the other sports'
definitions. They are on the client-safe allowlist in
`tests/architecture/client-boundary.test.ts`, but `current.ts` cannot be reached from a client module in practice: it imports
the other sports' definitions, which are not on the list, so a client module gets a per-build fact as a prop (NavLink's
and MoreMenu's `exact`, 2026-12-06). `src/catalog/sports/current-season.ts` derives its constants from the switch, keeping
their names and values. So do:

- the fetchers: `src/catalog/teams/teams.ts`, `src/catalog/leagues/leagues.ts`, and in `lib/sources/` the files `sblive.ts`,
  `cifss.ts`, `ccs.ts`, `vnn-ics.ts` and `http.ts`
- `scripts/season/fetch-prior-season.ts`
- the rating constants: `src/domain/ratings/ratings.ts` and `adjusted-scoring.ts`
- the player-stat lines: `src/domain/players/player-stats-schema.ts` and `note-stats.ts`
- the site's sport words in `src/site/metadata/site.ts`, `components/metadata/*`, the page
  descriptions and titles under `app/`, and the team, game and day views

`tests/catalog/sports/sports.test.ts` pins each moved value to the literal it replaced. The built pages are
byte-identical to the build before the seam.

## What is already cross-sport (keep)

- **Schools.** A team id is MaxPreps' school id, so it is the same in every sport. A school's name,
  short name, abbreviation, mascot, city, colors, address (`src/catalog/schools/table`), mascot tile, venue,
  si.com school id and VNN site id carry nothing sport-specific. The sport is chosen by the MaxPreps
  `sportSeasonId`. A si.com TEAM id is per sport (Homestead, si.com school 11004 in all three: field hockey
  458667, girls soccer 364703, boys basketball 155793), so each sport's registry records its own.
- **Regions and sections.** `REGIONS` is fully generic. A section's id, names, region and MaxPreps
  section id are generic too.
- **The domain types.** These are in `src/model/`: ids, `Team`, `Game` and its sides, status,
  provenance and venue, `Standing`, `TiebreakInfo`, the health and cross-check rows.
- **The engines.**
  - The standings accumulation and stage interpreter in `src/domain/standings/engine.ts`. A league's points rule is
    already config (`LeagueRules.points`).
  - The season-phase and window logic.
  - The least-squares rating fit in `src/domain/ratings/ratings.ts`. Its model is generic; only its constants
    are tuned to field hockey.
  - The date, time, place, streak and plural helpers in `src/core/dates.ts`.
  - `src/domain/games/game-id.ts`, `src/core/schema-primitives.ts` and `src/core/stable-json.ts`.
- **The pipeline machinery.** In `lib/pipeline/`: `contract.ts`, `ledger.ts`, the transports, the
  corpus manifest, `read.ts` and the step order in `run.ts`. The MaxPreps clients already take a
  `sportSeasonId`.
- **The postseason shapes.** The `PostseasonConfig` kinds (ladder, league tournament, unbracketed,
  none, section playoffs), the live-bracket types and the round labels.
- **The UI primitives.**
  - In `components/ui/`: the form strip, monograms, score glyph, result, status and place chips,
    tags, empty states and berth meter.
  - The bracket drawing, the schedule lists, day navigation and timeline rail.
  - All of `src/site/prefs/`, and the top and bottom navigation.

## What is field hockey's (to separate, sport by sport)

- **League membership.** Each registry seed (`lib/registry/*.ts`) ties a school to one field hockey
  league and division, along with its `/field-hockey/` MaxPreps path, si.com team id and slug, and some
  aliases. SCVAL's field hockey divisions are not its basketball divisions.
- **Every league and postseason fact in `lib/league-config/`.**
  - Divisions and MaxPreps league ids, games per team and league-play dates.
  - Official documents, tiebreak chains and citations, ladders, berths and pairings.
  - The CCS block (16 teams, D1/D2, key dates), the Tournament of Champions, the San Diego Open/D1/D2
    sizes and `DATA_QUALITY`.
  - Each section's field hockey overlay: `holdsChampionship` (`holdsFieldHockeyChampionship` until 2026-12-06), `rulesSource`, `shootout`,
    `seasonWindow`, `noChampionshipNote`, `outsideTournament`.
- **Official schedules.** `OFFICIAL_SOURCE_IDS`, `data/field-hockey/official/*`, the BVAL sheet ids and the SCVAL
  PDF grid year.
- **Ties and deciders.**
  - The `Outcome` 'T', `Decider` 'OT' | '2OT' | 'SO', the shootout override in `sideOutcome`, and the
    W-L-T record words.
  - Basketball has no ties and only overtime, with any number of periods. Soccer has ties and penalty
    kicks (shaped like 'SO', named differently).
  - Done (2026-11-13): `Sport.scoring.overtime` ('sudden-victory', 'two-halves', 'until-decided') and
    `Sport.scoring.tiebreak` (words and tag: 'a shootout' / 'SO', 'penalty kicks' / 'PK', none for
    basketball), mirrored in `src/core/words.ts` for client modules. The stored decider stays 'SO' in every
    sport. A level final marked W and L in a game that must have a winner (any postseason game; any
    basketball game) is the marked side's win (`src/domain/postseason/tied-final.ts`). Soccer's overtime is never
    counted ('OT'), basketball's always is ('3 OT'), and a coach's overtime note is believed on any score
    in both. docs/LEAGUE-RULES.md, "How a game's result is read", has the table.
  - Done (2026-11-13): `Game.result` and `src/domain/results/result.ts` are every sport's: the recorded winner, ending
    and certainty of each final, the reading of a second source's score, and cited corrections
    (the fixture ledger’s result, src/domain/corrections/, one list per sport).
- **Goal vocabulary.**
  - The `h2h-goal-diff`, `h2h-goals-against` and `division-goals-against` tiebreak stages.
  - The GF/GA/GD columns, legend and "no goal differential" in `src/site/features/standings/standings-table/`.
  - `GoalDiffBar`, the goal-margin strips, and the leaders' goals-per-game boards.
  - The stored keys `gf`/`ga`/`gd` are really for/against and can stay; only their labels change.
- **Ratings.** The Elo-adjusted scoring model (`src/domain/ratings/adjusted-scoring.ts`) is a Poisson goal
  model, which fits low scores only. Basketball needs a margin model (fitted 2026-12-03 to a cap of 40 and
  30 Elo per point, `src/catalog/sports/basketball.ts`), and a Gaussian or offense/defense rating in place of Poisson, so the model must
  become optional per sport.
- **Player stats.** The field and goalkeeper lines, the game-note regexes (goal, assist, save, hat
  trick) and the positions F/M/D/G. Basketball has points, rebounds, assists, steals, blocks and
  shooting percentages, and no goalkeeper group.
- **Calendar.** `SEASON_DISPLAY` is `<term> <first year>`, which is right for fall. A winter season
  spans "2026-27". `update-data.yml` runs only in August to December, and the cifsshome.org window
  opens Aug 1.
- **Copy.** Most of what remains is league or section prose: the /about sources and postseason
  sections, the /playoffs cards, the history cards, clubs, commits and recruiting. It belongs with the
  league data, not in a vocabulary object.

## Order of work

This is the plan as it was written on 2026-11-04, before any second sport. Steps 1 and 6 are done, and so is the
part of step 4 that put each sport's data under `data/<sport>/`. The four later sports were built ahead of steps 2,
3 and 5 by switching whole modules on the sport (the sections below say how), so those steps describe a
restructuring that has not happened: the registry and league config are still field hockey's at the root of `lib/`
with each other sport's beside them, and a school that plays several sports is still one seed per sport. (The
rename in step 3 is done, as `holdsChampionship`, by an upgrade on load and no schema version: 2026-12-06.)

1. **The sport seam (done).** Sport identifiers, words, rating constants and stat lines are read from
   `src/catalog/sports/current.ts`. No output changed.
2. **Schools apart from teams.**
   - Split `Seed` into a sport-agnostic `School` (in `lib/schools/`) and a per-sport team entry:
     league, division, coverage, si.com team, sport aliases.
   - `toTeam` joins the two into today's `Team`, so the snapshot does not change.
   - Store the MaxPreps school path and append `SPORT.maxpreps.slug` in `toTeam`.
   - Edit all 102 seeds and the seed fixtures (`tests/fixtures/seeds/*.json`) in the same PR.
3. **Per-sport folders.**
   - Move `lib/league-config/` (minus the generic section fields), `lib/registry/` and the postseason
     instances under `lib/sports/field-hockey/`.
   - Split `SectionConfig` into a generic section and a per-sport overlay.
   - Rename `holdsFieldHockeyChampionship`. Done as `holdsChampionship`, without a `schemaVersion` bump: a file
     under the old name is renamed on load (`renameChampionshipFlag`, `src/domain/snapshot/migrations/championship-flag.ts`), and
     each sport's next refresh writes the new one.
4. **Per-sport data.**
   - Put each new sport's files under `data/<sport>/` behind a static import map
     (`lib/sports/<sport>/bundled.ts`), because a Worker has no filesystem.
   - Add `--sport` to the pipeline's `RunArgs` and carry the definition on `RunContext`.
   - Make `update-data.yml`, `tests/operations/workflows.test.ts` and the assert scripts take the sport.
   - Field hockey's files moved from `data/*` to `data/field-hockey/` on 2026-11-18, so every sport's data is under `data/<sport>/`.
5. **Rules that vary by sport.**
   - Add `allowsTies`, the decider kinds and their words, and the record format (W-L-T or W-L) to
     `Sport`, and wire them into `recordString`, `OUTCOME_WORDS` and `describe-game.ts`.
   - Make standings columns config: points tables or win percentage, and GF/GA/GD or PF/PA/PD.
   - Make `adjustedScoring` nullable and stat columns per sport.
   - Hold the golden files (`tests/golden/`) for field hockey to byte equality throughout.
6. **The second sport.** Soccer first (SCVAL girls soccer is built: see above): its rules are closest to field hockey's (ties, 3-1-0, goal
   difference, goalkeepers). Then basketball. Each needs its own `SportSeason` read by
   `scripts/season/discover-season.ts`, league configs with citations, a registry and copy rules.

## Girls soccer: SCVAL (2026-11-06)

The owner asked for a girls soccer site covering SCVAL only. It is built ahead of steps 2-5, by switching
whole modules on the sport rather than splitting them, so field hockey's build is unchanged: every
prerendered page has the same text and markup as before (compared page by page, script chunk names
aside), and the field hockey tests, golden files and asserts pass as they were.

- **The switch.** `SCVAL_SPORT` (unset or `field-hockey`, or `soccer`), read once in
  `src/catalog/sports/current.ts` (`SPORT_ID`, `IS_FIELD_HOCKEY`, `DATA_DIR`, `HAS_HISTORY`, `HAS_RECRUITING`, `HAS_CLUB_CALENDAR`).
  `next.config.ts` (`env`) and `vite.config.ts` (`define`) inline it, so the browser, the prerender and a
  Worker agree.
- **The sport.** `src/catalog/sports/soccer.ts` (`SOCCER`, `SOCCER_GIRLS_SEASON`), its MaxPreps ids read live.
  `SportSeason` gained `hubPath` (the girls' hub is `/ca/soccer/girls/`; `/ca/soccer/` is the boys') and
  `hubSportSeasonId` (the hub's ssid is not the team season's, so the bootstrap step accepts exactly the one
  observed). The rating constants are field hockey's, not refitted.
- **The league and registry.** `src/catalog/leagues/config/soccer/scval.ts` (from the SCVAL Soccer By-Laws and the
  two 2026-27 girls schedules) and `src/catalog/teams/registry/soccer/scval.ts` (15 seeds; MaxPreps keeps Fremont in no
  league, so El Camino's table has seven rows and `maxprepsMissing: ['fremont']`). `src/catalog/leagues/leagues.ts`,
  `src/catalog/teams/teams.ts`, `src/catalog/leagues/config/sections.ts` (`SECTIONS`, `REGIONS`, `CCS`) and `data-quality.ts`
  pick the sport's entries.
- **The CCS block.** `src/catalog/leagues/config/soccer/sections.ts`, from the CCS 2026-27 Playoff Calendar, the
  Soccer Committee report of March 11, 2026 and the 2026-27 league alignments. Division 1 plays its
  semifinals and final a day before Divisions 2-5, so `CcsKeyDates` gained optional `semifinalsLast` /
  `finalsLast`, and `ccsRoundDays()` / `ccsLastDay()` print a round's days. What none of those documents
  says is null: the field's size and at-large count (`autoQualifiers.atLarge` / `total`), who hosts
  (`highSeedHostsThrough`), and MaxPreps' tournament (`tournament`, `bracketUrl`). Those fields are nullable
  in `CcsConfig`, the snapshot schema and every reader.
- **Data.** Under `data/soccer/`: the snapshot, JV, rosters, player stats and last season's games come
  from the usual fetchers (README, "Girls soccer"); the official fixtures are transcribed; the 2025-26
  archive (`history-2025-26.json`) is built by `scripts/season/build-history.ts` from SCVAL's standings
  PDF and a hand transcription of its all-league PDFs (`official/scval-all-league-2025-26.json`), and BVAL's
  standings sheet (added 2026-11-16), and
  validated like field hockey's; clubs, commits and the bracket files (the 2025 history brackets included: a
  CCS bracket's other schools are not in this registry) were empty placeholders the loaders served without field
  hockey's validation (the clubs and commits files until 2026-11-21: "Recruiting, winter builds" below).
- **Pages.** /history/2025-26 shows SCVAL's two divisions (final standings, varsity and JV, and the
  all-league teams), and its jump pills go to the divisions. /clubs, /clubs/[slug], /commits and /recruiting rendered
  a 404 and were linked from nowhere until 2026-11-21, when the build got them;
  the region toggle is hidden; copy that named field hockey's leagues or counted
  "N leagues" reads from config.

Not done yet, for the owner to decide or schedule:

- **Deploy.** The soccer site is a second Vercel project on soccer.ncfh.net (README, "Deploy notes"):
  `SCVAL_SPORT=soccer`, its own `SITE_URL`, and `scripts/vercel-ignore-build.sh` as each project's Ignored
  Build Step. `update-data-soccer.yml` refreshes `data/soccer/` Nov–Mar, and ci's `soccer` job builds and
  asserts it. Each sport also has its own Cloudflare Worker (`cloudflare.config.ts` names it from
  `SCVAL_SPORT`: `scvalfh`, `scvalfh-soccer`, `scvalfh-basketball`), built and deployed by Cloudflare Workers
  Builds on every push to `main` (README, "Cloudflare Workers"), and ci's `soccer` and `basketball` jobs build
  and package it. Not done: the
  smoke and axe passes on the soccer build (`scripts/checks/smoke-server.sh` and `scripts/checks/a11y-axe.mjs` name field
  hockey's leagues and regions).
- **The CCS Soccer Bylaws' allocation and hosting rule**, read by a person, to fill the nulls above, and
  MaxPreps' 2027 CCS tournament page once it exists.
- **Steps 2-5 below** still stand; the soccer build's per-module switches are what they would replace.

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
  turns into a listed JV game wherever MaxPreps has none (README, "JV games from the league's own schedule").
- **The CCS block.** `src/catalog/leagues/config/basketball/sections.ts`, from the CCS 2026-27 Playoff Calendar and the
  CCS basketball calendar feed. `CcsKeyDates.firstRound` and `ccsFirstDay()` carry a bracket that opens
  before the quarterfinals.
- **Data.** Under `data/basketball/`, from the usual fetchers; the roster parser accepts the Weight column
  basketball roster tables carry (and never stores it), and a deleted contest with no date is dropped before
  a schedule feed is held to its schema.
- **Deploy.** `update-data-basketball.yml`, ci's `basketball` job, the deploy gate and
  `scripts/vercel-ignore-build.sh` know the third sport. The hosting project and its domain are the owner's
  to create (README, "Deploy notes").

**BVAL (2026-11-13).** The owner asked for BVAL in both winter builds, so the ratings count SCVAL's games
against BVAL schools. Each sport has `lib/league-config/<sport>/bval.ts` and `lib/registry/<sport>/bval.ts`,
`LEAGUES` lists both leagues, the CCS block allocates BVAL's six automatic berths, and the BVAL schedules are
bundled by `scripts/season/build-bval-winter-fixtures.ts` (README, "BVAL in the winter builds"). The registries hold 41
teams each. /history/2025-26 shows BVAL's 2025-26 final standings from its sheets (owner, 2026-11-16; README,
"BVAL in the winter builds"), in the 2025-26 divisions, which `seasonAlignment` lets differ from 2026-27's.

**WCAL and WBAL, soccer only (2026-11-14).** The owner asked for the West Catholic and West Bay leagues on the
soccer site. `src/catalog/leagues/config/soccer/{wcal,wbal}.ts` and `src/catalog/teams/registry/soccer/{wcal,wbal}.ts` add 19 teams (60 in
the soccer registry; basketball stays at 41, so `src/catalog/teams/teams.ts` counts each sport's own), the CCS block allocates the
WCAL's two berths and the WBAL's four, and league games are read by membership, since neither league's schedule is
a document that holds still (README, "WCAL and WBAL in the soccer build"). /history/2025-26 has both leagues' 2025-26
final standings and all-league teams from their own documents, transcribed 2026-11-16 (README, "WCAL and WBAL last
season").

**PAL and SCCAL in both winter builds; WCAL and WBAL in basketball (2026-11-21).** The owner asked for the Peninsula
Athletic League and the Santa Cruz Coast Athletic League on both winter sites, and the WCAL and the WBAL on the
basketball site too. `src/catalog/leagues/config/{socce,basketbal}/{pal,sccal}.ts`, `src/catalog/leagues/config/basketball/{wcal,wbal}.ts`
and their registries add 22 soccer teams (82) and 38 basketball teams (79); a basketball seed for a school the soccer
registry holds is that soccer seed on its basketball page (`lib/registry/basketball/from-soccer.ts`, replaced on 2026-12-06 by
the school table, `src/catalog/schools/table`). Every new league
is read by membership. /history/2025-26 marks the new leagues unavailable until their documents are transcribed
(README, "PAL and SCCAL in the winter builds").

The PAL's 2025-26 standings (both sports) and the WCAL's and the WBAL's boys basketball standings were transcribed on
2026-11-21 (README, "PAL, WCAL and WBAL last season in the winter builds").

**PCAL and PSAL in both winter builds: every CCS league (2026-11-25).** The owner asked for the Pacific Coast Athletic
League and the Private School Athletic League on both winter sites, so each covers every league of the CCS.
`src/catalog/leagues/config/{socce,basketbal}/{pcal,psal}.ts` and their registries add 41 soccer teams (123) and 54 basketball
teams (133), each league read by membership from its own 2026-27 schedules. Neither league publishes standings, so
/history/2025-26 marks both unavailable; a team page on any site now links the same school on every site whose
registry holds it, field hockey's PCAL schools included (README, "PCAL and PSAL in the winter builds").

**The AAA and the CCS independents (2026-12-07).** The owner asked for the San Francisco Section's one league, the
Academic Athletic Association, on both winter sites, and for the CCS's associate members, which are in no league, on
the basketball site. `src/catalog/leagues/config/soccer/aaa.ts, src/catalog/leagues/config/basketball/aaa.ts` and their registries add 13 soccer teams (136) and
17 basketball teams. `src/catalog/leagues/config/basketball/independents.ts` adds eight more (158), a group like field
hockey's LA independents. The AAA is the first league of a second section (`sfs`). Its playoff field takes a fixed
number from each division, which the unbracketed postseason kind now records (`qualifiersByDivision`). Its 2025-26
standings come from cifsf.org (README, "AAA and CCS independents in the winter builds").

**Soccer's CCS independents (2026-12-15).** The owner asked for Oakwood and Luis Valdez Leadership Academy on the
soccer site: CCS schools in leagues for other sports, but in no girls soccer league. `src/catalog/leagues/config/soccer/independents.ts`
groups the two as the CCS independents, as the basketball build groups its associate members (138 teams). They play the
build's teams often, so the ratings now count those games (README, "CCS independents in the soccer build").

Not done yet: a refit of the rating constants on a finished basketball season; the new leagues' 2025-26 all-league
teams; the CCS Basketball Bylaws'
allocation and MaxPreps' 2027 tournament page; the smoke and axe passes on the
basketball build. MaxPreps' freshman season is read since 2026-11-25, in this build and the soccer one (README,
"Freshman games").

**Mascot tiles (2026-11-11).** The five schools the winter registries added (Gunn, Mountain View, MacDonald,
Milpitas and Wilcox) have their tiles in `public/mascots/`, fetched with `SCVAL_SPORT=soccer pnpm fetch-mascots
--only <slug>`; `NO_MASCOT_TILE`, which drew their initials while MaxPreps' image host answered 403, is gone.
Gunn's and Milpitas' are MaxPreps'; the other three are `SOURCE_OVERRIDES` (README, "School mascots"),
Wilcox's a file in `scripts/season/mascot-sources/`, the owner's choice of logo.
`tests/catalog/schools/mascots.test.ts` holds every sport's registry to its tiles from the one field hockey test run.

## Girls volleyball: SCVAL and BVAL (2026-11-14)

The owner asked for a volleyball site "like basketball and soccer", SCVAL and BVAL only, girls. It is the fourth
build (`SCVAL_SPORT=volleyball`), switched module by module like the other two, and the first of them made
with its season already played, so the postseason code ran on real results the day it was built.

- **The sport.** `src/catalog/sports/volleyball.ts` (`VOLLEYBALL`, `VOLLEYBALL_GIRLS_SEASON`), ids read from the hub
  (`maxpreps.com/ca/volleyball/`, the girls'), team contexts and the six leagues. `current.ts` gained
  `IS_VOLLEYBALL`; every data switch is four-way. `Sport.scoring.overtime` gained `'none'` and
  `Sport.stats.model` `'volleyball'`.
- **The score is sets.** `gf` / `ga` hold sets won and lost, labelled SW / SL / SD. `src/catalog/sports/deciders.ts` reads a
  volleyball build as a sport with no ties and no sudden-victory overtime.
- **The leagues and registry.** `src/catalog/leagues/config/volleyball/{scval,bval,sections}.ts` and
  `src/catalog/teams/registry/volleyball/{scval,bval}.ts` (the same 41 schools as basketball, in volleyball's divisions).
  The engine gained four tiebreak stages: `h2h-sets-won` and `h2h-set-ratio` (computed) and `set-points` and
  `second-meeting` (uncomputable terminals).
- **The official schedules.** `scripts/season/build-scval-volleyball-fixtures.ts` (the grid's bye cells are read and
  checked) and `scripts/season/build-bval-winter-fixtures.ts`, which now knows a third sport and passes over the
  play-in line of two BVAL documents.
- **The CCS block.** `CcsConfig.tournament` gained `otherBrackets`, so the tournament page is recognised and
  read as published where the championship has an Open Division and Divisions 3-5 as well; a build with no
  named divisions stores no `divisionsPublished`. `src/domain/games/classify.ts` rule 1d keeps CIF State bracket games out
  of the CCS.
- **The brackets, one per division (2026-11-14).** MaxPreps' tournament pages are server HTML that carries a
  whole bracket (every matchup, seed, result, and the ids that join one game to the next), so a build that names
  no CCS division of its own (`CCS.ccsDivisions` empty) reads them whole: `src/ingest/sources/maxpreps/tournament.ts`
  parses a page, step 09 (`src/ingest/pipeline/steps/brackets-step.ts` `stepBrackets`) stores every CCS division from the
  tournament page the bracket poll already reads, and one page per CIF State division a team of ours plays in
  (the `bracket.url` of its games; resource `tournament-bracket`, corpus path `maxpreps/tournament/<bracket id>`),
  as `playoffs.brackets`, each bracket carried from the previous snapshot when its page was not read. /playoffs
  draws one bracket per division (`src/site/shared/brackets/published-brackets-view.ts`, `TournamentBrackets.tsx`):
  the CIF State divisions first, each as the NorCal regional and the state final, then the CCS's Open Division and
  Divisions 1-5. Since 2026-11-29 every division is drawn, ours in it or not, and step 09 reads every CIF State
  division from the championship's division list (resource `tournament-divisions`; README "Every CCS division and
  NorCal regional"). A game's "Bracket" link lands on its own card, a CIF State game's included (`bracket-link.ts`). Basketball
  and soccer take the same path once MaxPreps publishes their brackets.
- **Stats.** The parser's column maps, the team tables, the box score and the player boards have a volleyball
  branch each, built on basketball's one-line-per-player model with rates per set played.
- **Data.** Under `data/volleyball/`, from the usual fetchers, and a corpus of the run
  (`tests/fixtures/corpus/volleyball-2026-11-14/`, captured with `--no-cifss`) that rebuilds the snapshot
  offline. `data/players.json` was rebuilt with the fourth sport.
- **JV rosters from the schools' sites** (added 2026-11-14). `data/volleyball/jv-rosters-school-sites.json`
  holds the 2026-27 JV lists 13 of the 41 schools publish themselves, found in a sweep of every school's
  site; README, "Girls volleyball", names each source and what was left out. Ten more schools' were added 2026-12-23.
- **Deploy.** `update-data-volleyball.yml` (Aug–Nov, twenty minutes after field hockey's refresh; weekly, Saturday mornings, since 2026-11-21), ci's
  `volleyball` job, the deploy gate's matrix and `scripts/vercel-ignore-build.sh` know the fourth sport. The
  hosting project and its domain are the owner's to create.

**Recruiting (2026-11-13).** The owner asked for "a search for recruiting pages, commits, and clubs for
volleyball like we did for field hockey". The volleyball build now has /clubs, /clubs/[slug], /commits and
/recruiting (`HAS_RECRUITING`), from `data/volleyball/{clubs,commits,rosters-enrichment,jv-profiles,instagram}.json`
(README, "Girls volleyball: recruiting"; DATA-SOURCES §1.11). What made the pages every recruiting build's:

- A profile or a commitment in the build's own sport names no sport, whichever build it is
  (`src/domain/players/rosters-schema.ts` and `src/site/features/commits/commit-view.ts` compare with `SPORT_ID`, where they
  compared with `'field-hockey'`).
- `src/store/clubs/clubs.ts` validates the file in every recruiting build; `SEARCHED_REGIONS` is per sport (volleyball:
  the Peninsula and the South Bay).
- /about#recruiting takes its sport words, and the few sentences about where the research looked, from the sport
  (`src/site/features/about/sections/RecruitingSection.tsx`).
- The copy rules: the tied-game pattern of a sport with no ties leaves a player's tie to a club
  (`CLUB_TIE_WORDS`), and a club's own description is data, so a club that also runs a boys' program is not the
  site naming another build's program.
- /club-calendar stayed field hockey's (`HAS_CLUB_CALENDAR`): `data/field-hockey/club-events.json` is field hockey
  research. Since 2026-12-06 volleyball has its own, `data/volleyball/club-events.json`, the NCVA's girls' events
  (the plan below, pull request 1).

**Recruiting, winter builds (2026-11-21).** The owner asked to "run the recruiting pages search for both soccer and
basketball". The soccer and basketball builds now have /clubs, /clubs/[slug], /commits and /recruiting
(`HAS_RECRUITING` is every high school build's; `val-soccer`, which lists no players, stays without them), from
`data/{soccer,basketball}/{clubs,commits,rosters-enrichment,jv-profiles}.json` (README, "Girls soccer and boys
basketball: recruiting"; DATA-SOURCES §1.15). The owner also asked that last season's soccer commitments of players
now on a roster be shown with no label of their own, that the two-year colleges' levels be added, and, when the
research found MaxPreps' winter rosters a season behind on grades, to "accept the players with outdated grades for
now". What made that possible:

- `SPORT_FEATURES` turns `recruiting` on for soccer and basketball. A file no round has filled (no `notes`, no
  records) is a placeholder (`isResearched` in `src/core/schema-primitives.ts`): its pages name no searched area and
  print no research date, and a clubs file may hold no club (`src/domain/clubs/clubs-schema.ts`). `SEARCHED_REGIONS` is a
  `bySport` choice (soccer: San Francisco, the Peninsula and the South Bay; basketball: none, since no directory
  lists the boys' travel programs), and so are the /about recruiting section's sport words.
- The copy rules read a player's commitment in another sport (a basketball player's football commitment) as data
  about the player, not the site naming another build's program (`scripts/checks/assert-copy.ts`); basketball, with no
  tied games, takes volleyball's exception for a player's tie to a club (`scripts/checks/lib/copy-rules.ts`).
- Last season's commitments: the four players of `data/soccer/prior-commits.json` on a 2026-27 roster were copied by
  hand into `data/soccer/commits.json` as ordinary commitments; the prior-commits files stay as the 2026-11-18
  record, and `tests/ingest/player-registry/prior-commits.test.ts` no longer forbids pages naming them.
- `COLLEGE_DIVISIONS` gained `njcaa` and `cccaa` in every sport's `commits.json` (`src/domain/players/commits-schema.ts`),
  worded "NJCAA" and "CCCAA" on /commits ("a CCCAA program").
- Since 2026-11-26 what is known about a player beyond one roster row is filed under her registry id, once for every
  build: her recruiting pages in `data/player-accounts.json`, her college commitment in `data/commitments.json`, and
  her ties to a sport's clubs in that sport's `clubs.json` `memberships`. Each build finds the people on its rows
  through `data/<sport>/team-rosters.json` and `data/<sport>/player-index.json`, which `pnpm build-players` writes, so a two-sport player's pages and
  commitment show on both builds' rosters from one record (README, "The player registry").
- Stale grades: a grade conflict in the roster overlay may be marked `rosterBehind` (`other` exactly `kept` + 1),
  and may cite a recruiting profile or a scouting site (`CONFLICT_KINDS`, `src/domain/players/rosters-schema.ts`). Profiles,
  club ties and commitments check a stated class year through one function, `classYearAgrees`
  (`src/store/players/rosters.ts`, called by `src/store/players/roster-join.ts`), which accepts the corrected class on a marked
  row. Until 2026-12-05 the roster kept MaxPreps' grade and said MaxPreps shows last season's; since then every
  page shows the corrected grade, marked as from the cited page, and the roster prints MaxPreps' own as the
  disagreement (README, "The rosters the pages read"). 109 basketball rows and 2 soccer rows carry the marker.
- Since 2026-12-05 every build's pages read `data/<sport>/team-rosters.json`, which `pnpm build-players` writes from
  the registry: a team's roster is read from a list of record (MaxPreps, a school's own list where MaxPreps lists
  nobody, or the one a person names in the overlay's `listOfRecord`), and a conflict marked `preferred` shows the
  cited page's value in place of the list's.

**WCAL and WBAL (2026-11-14).** The owner asked for the two leagues on the volleyball site too.
`src/catalog/leagues/config/volleyball/{wcal,wbal}.ts` and `src/catalog/teams/registry/volleyball/{wcal,wbal}.ts` add the same 19 schools
as soccer, in volleyball's own WBAL divisions (60 teams); league matches are read by membership, the corpus was
recaptured with all four leagues, and a second recruiting round (2026-11-14) covered the new schools (README, "WCAL
and WBAL in the volleyball build", "Girls volleyball: recruiting").

**The rest of the CCS and the AAA (2026-12-13).** The owner asked for volleyball across all of the CCS and the AAA,
"like basketball and soccer", independents included. `src/catalog/leagues/config/volleyball/{pal,sccal,pcal,psal,aaa,independents}.ts`
and their registries add 100 teams (160 in all), the `sfs` section joins `VOLLEYBALL_SECTIONS`, and four schools join
`src/catalog/schools/table/ccs.ts`. The season was over, so the data was fetched once with `--force`. Last season's standings
come from the AAA's own table; the other new leagues publish none that a script can read. Their recruiting sweep and the
PAL's own volleyball documents (its site refuses scripts) are not done (README, "The rest of the CCS and the AAA in the
volleyball build"). The volleyball Worker grew with the data, 2,859,357 B to 3,669,357 B gzip, so its line in
`scripts/checks/assert-budgets.ts` moved from baseline + 1700 KB to + 2500 KB (92 % used), by the rule of every earlier move.

Not done yet: a refit of the rating constants on finished seasons; the CCS Volleyball Bylaws' allocation;
BVAL's 2025-26 standings; "match" for "game" in the site's own copy; the
smoke and axe passes on the volleyball build; the volleyball programs' own Instagram
accounts. The club season has a plan, and its league half is built (items 1 to 8 under "Ready to build"; item 8b, the
tournaments and the Premier League are not): the next section.

## Club volleyball on the volleyball build (plan, 2026-12-06)

The owner asked for a plan to bring the area's club volleyball onto volleyball.ncfh.net, for the months after the
high school season (the build's last scheduled refresh was Nov 28; the club season runs January to May). **The league half is built** (2026-12-06: the club
season's home and the source; 2026-12-12: the weekly roster check, the event file, the join, the league's pages, the day
pages with the follow list and the hub's blocks, the club page, the school's side and the launch; "Ready to build",
items 1 to 8, each with what was built and what review corrected). Not built: item 8b (the Worker's deploy from GitHub
Actions, which needs the owner's token, account id and build settings), the tournaments and the Premier League ("Order
of work", step 5), and the other sports' grouping of a club's players by team. The plan was read again on 2026-12-12,
before items 5a to 8 were built ("Reviewed before the rest is built" below). The source and what was read from it are DATA-SOURCES §1.18; the map of what the plan reuses is
DESIGN §35 (`/festival`), §17 (clubs) and §39 (live indicators: none on the season sites, gated ones on the
tournament pages).

**What it is.** A club-season section in the volleyball build only, behind a new `clubLeague` flag in
`SPORT_FEATURES` (`src/catalog/sports/current.ts`; not `clubSeason`, which `club-rosters.json`'s `leagues[]` already uses
for a league's school year), starting with the NCVA Girls Power League (TM2Sign event 2585, Jan 9 –
May 23, 2027, 28 days of play). It is built like `/festival`: an event registry, one committed JSON file per event,
thin route files round shared page bodies, a refresh workflow that runs twice a day, and every 10 to 15 minutes
only on a one-off tournament's days ("Decided", the refresh cadence). It does not reuse
festival's schema, which holds goals, ties, Eastern time and TourneyMachine's bracket boxes; volleyball needs sets
and set points, Pacific time, and rounds that hold groups that hold pools and brackets. The fetcher and the pages
are built on last season's finished league (event 2136) and go live when the NCVA turns the 2027 league's results
on (§1.18, "The switch that says results are public"). The home page turns to the club season before that, in
the first pull request ("The home page and the high school season" below).

**Decided (owner, 2026-12-06).**

- The 30 clubs of the 2027 league registered in the local regions that had no record get one (done the same day,
  pull request #288: README, "Girls volleyball: recruiting", "The Power League's other local clubs"; one of them,
  Napa Storm, turned out to run in Napa). "Local" below means a league club with a record in
  `data/volleyball/clubs.json` in
  `LOCAL_REGIONS`: 63 of the league's 120 clubs.
- No permission step before launch ("Don't worry about the permission side"). The fetch still identifies itself
  and keeps to one request a second (below).
- A player links both ways between her high school team and her club team ("Players between school and club"
  below).
- One page per club, and the same page in every build ("One club page" below): "the one club page proposal is the
  direction".
- Soccer and basketball take the grouping of a club's players by team in mid-season, not after it.
- The roster matches the comparison reports at the 30 new clubs are added as ties now, in a pull request of their
  own (#288, with the clubs' records: 25 ties, the 24 first reported and one that the registry-built rosters
  brought up the same day).
- *A named player beside a court and an hour: as on the school pages, and no further.* A club team's page names
  the tracked players on it and lists its matches with court, site and time, as a school's team page holds its
  roster and its games. The pages that list matches by day, site, court or age group name teams only, and the club
  page's line for a team gives the date of its next day of play, not a court and an hour.
- *Work assignments are kept, not shown.* A team works (officiates) other matches on its days (9 of one team's 35
  rows, §1.18). The event file keeps each match's work team id and no page shows it, so showing them later is a
  page change only. Officials and staff are dropped.
- *The refresh cadence: often only on a tournament's days* (owner, 2026-12-06, after pull requests 1 and 2; this
  replaces "a day of play is re-read every 10 to 15 minutes"). A one-off tournament's days (the Golden State
  Challenge, Presidents Day, the Sierra qualifier, March Madness, the Bid Tournament, the Sunset Cup, the Far
  Western weeks) are re-read
  every 10 to 15 minutes, the tournament case (DESIGN §39.2), and "Live" is shown on its pages only inside the
  refresh windows `shortRefreshWindows` derives from the crons. Everything else is read twice a day, as the high
  school seasons are (§39.1), with the "Scores as of" stamp and no "Live": the Power League and the Premier League,
  on their days of play and between them. The two leagues are not tournaments: each is one event over five months,
  though a league day is played like one (pools and brackets on the courts of a few sites). The Power League's
  Region Championships (Mar 20–21, May 1–2, May 22–23) are rounds of the league's event, so they are read twice a
  day too; making them frequent would be a list of dates in the workflow, not a change of design. A league day
  ends late: on Jan 31, 2026 the last matches started at 8 PM and the last was scored at 9:58 PM Pacific, so the
  night run comes after 11 PM.
- *Field hockey's festival club pages stay as they are*, not folded into `/clubs/<slug>`: the festival lists clubs
  from other states that have no record here, so folding would drop them or add records the site does not keep.
- *Which teams get a page: the local clubs' teams* (about 375 of the 601 registered in the 14s to 18s). The whole
  league is fetched either way, because pools and standings need every opponent; a team with no page shows as an
  opponent and in the tables, as a school outside the site's leagues does.
- *Age groups: 14s to 18s*, the groups that can hold a high school player and that
  `pnpm fetch-club-rosters:volleyball` already reads. The league also has 10s to 13s (243 of its 844 registered
  teams). (Last season's archived league keeps its 13s too, this season's freshmen: decided in the plan's review of
  2026-12-12, "Reviewed before the rest is built", for the owner to confirm.)
- *Events: the Power League first*; then the Premier League (2587), the one-off tournaments (Golden State
  Challenge 2578, Presidents Day 2589, March Madness 2588, Bid Tournament 2586, Sunset Cup 2579), the Girls 18s
  Sierra National Qualifier (2584; added by the owner on 2026-12-06, after the review below) and the Far Western
  qualifier (2580 to 2582). Events on AES stay links (its robots.txt disallows the crawler). The
  NCVA's boys' events are out: the build is the girls' season. The tournaments add days to a Power League team's
  season (half of Presidents Day's teams last season were league teams, under the same USAV code). The Premier
  League does not: its teams are other teams, half with no USAV code (§1.18, "What identifies a team"), so it is
  a second league to follow, and the last thing to add.
- *New ties from a league roster stay a person's decision*, as now (`pnpm compare-club-rosters:volleyball`
  reports, a person adds the tie), and the roster fetch and the comparison run weekly from mid December to
  February, when the 2027 rosters fill. The comparison does not write ties itself; the two-way link would work the
  same if it did. On 2026-12-06 the owner settled the 13 rows then waiting (#290, and the last one after it): the 4 JV rows at
  clubs with an older record were tied; of the 9 matched only under another form of the name, 7 were tied and 1
  was ruled out in `clubs.json`'s new `notSame` list; the ninth, Palo Alto's JV Elle Martin ("Elle Maslin"), was
  ruled out the same way later that day, so none is waiting.
- *The home page is the club season's, from now* (owner, 2026-12-06; this replaces the notice above the scores
  first planned). In the volleyball build `/` becomes the club season's home in the first pull request, before
  the league's pages exist, and stays so until the build rolls to its next high school season in August. The high
  school season stays one click away and every address it has keeps working ("The home page and the high school
  season" below).
- *Last season's league is published as a record.* The finished 2026 league is the real-data test of every page,
  and the pages are then not empty before Jan 9.

**Players between school and club (owner, 2026-12-06).** A player on a tracked roster can be followed from her
high school team to her club team and back. The join already exists in the data and needs no new matching:

- *The key is the league's own team id.* A tie made from a league roster cites that roster's address
  (`…/scheduler-teams/<id>/roster`, source kind `league-roster`), and `<id>` is the team's row id in the event's
  feed. A helper reads the id (`src/domain/clubs/tm2-roster-address.ts`, a leaf the pages may load, which `rosterSource` in
  `src/ingest/club-rosters/club-rosters.ts` and the weekly check also call); the event file keeps every row id of each team (a team of the 17s or 18s has two
  or three in one league, §1.18); the build joins the two into `playerId → club teams` and
  `club team → playerIds`. The free-text `clubTeam` ("Vision 17 Blue") is never matched by name: the same name is
  another team a season later.
- *One link per season.* A team's id belongs to one event, so a tie's 2026 roster links last season's team and
  its 2027 roster this season's. On 2026-12-06 (with #288's and #290's ties), 492 players' current ties cite a
  2026 league roster (147 teams) and 14 a 2027 one (6 teams): 42 of the 594 rosters of the 2027 league's 14s to
  18s had players on 2026-11-27. So the 2027 links arrive as the rosters fill and a person adds the ties
  ("Decided" above), not on the day the pages ship.
- *Two levels, so a link never waits on a roster.* A current tie to a club that plays the event links the club's
  page in the event (through `clubSlugs`, no roster needed); a tie that cites one of the event's rosters links
  the team's page.
- *School to club.* On the team page's roster row and on `/recruiting`, the club line gains the team link
  (today it links `/clubs/<slug>` only). Later, on a school's team page, a block of its players by club team.
- *Club to school.* On a club team's page, "Players from tracked high school rosters" (the heading
  `/clubs/<slug>` uses): the roster's spelling of the name, school and grade, linking the row's anchor on the
  school's team page (`#player-…`, `src/site/shared/players/player-anchors.ts`). The club's page in the event counts
  them by team.
- *What stays as it is.* Only players on a tracked roster are named, by `/clubs/<slug>`'s rule for varsity and JV
  rows; the list is never called the team's roster, and a page's title and description name no player. The pages
  read the ties in `clubs.json`, never `club-rosters.json`, which stays unrendered and outside the bundle.
  (Reversed for a club team's season page by the owner on 2026-12-13: the page lists the team's whole league roster by
  name and jersey number, read from `club-rosters.json` at build time, still outside the bundle; DESIGN §43. Since §43.6 a player there may also show her own public SportsRecruits profile and commitment, from `club-recruiting.json`, read the same way. Everything else here stands.)
- *Checks.* A test holds every cited team id to a team of the right club in the event file (today: 510 of 511
  citations are of a kept roster, and every one's club agrees with the tie's; the other is a 2024 league roster
  behind a past tie, which links nothing; on 2026-12-12 the same count, by the kept copy, is 511 citations, and what the event
  file holds of them is under "Ready to build", item 4). A team with more than one row in an event has one USAV code: the event
  file keeps its row ids on one team, so any of them finds the page (all 147 cited 2026 teams have a code, and no
  two cited ids are one team). Exceptions were found on 2026-12-06 and 2026-12-12 (DATA-SOURCES §1.18, "What identifies a
  team"): one code on two teams in one division (TuoCo Elite 13/14 and 14s), one team under two codes
  (Danville 13 Mikey), one code and one `club_team_id` on two rows under two names (Vibe 12's), and five 18s teams
  entered twice in one division, once with no `club_team_id`; item 3 below says what the event file does with each. A weekly
  report names a tie whose cited roster no longer lists the player (she changed teams), for a person to move.
- *It widens which teams get a page.* A team with a tied player gets a page, but a team's page is under its club's record
  (`/clubs/<slug>/<season>/<team>`), so a team has an address only when the event file gives it a `clubSlug` (decided in the
  review of 2026-12-12; this replaces "whatever its club"). A tied team whose `clubSlug` is null, or is not the tie's club,
  fails item 4's check and a person settles it, by adding the club's name to `clubSlugs` and running `pnpm fetch-ncva --rejoin`,
  or by correcting the tie; so no page needs an address without a club, and a tie's link goes under the tie's club, which the
  check holds equal to the team's. Ties are made only at clubs with a record in the local regions, so today none is such.
- *Where a name meets a court and an hour.* Only on the team's own page, as on a school's ("Decided" above).

**One club page, and what the other sports get (owner, 2026-12-06: this is the direction).** Built as first
planned, volleyball would have two pages for a club (`/clubs/<slug>` and the club's page in the event, as
field hockey has `/clubs/sf-hawks` and `/festival/clubs/sf-hawks`), two lists of its teams (the "Teams and programs"
read from its site, and the league's) and two lists of its players. Instead, one home for each fact:

- *The club's page is `/clubs/<slug>`, and the only one.* The event has no club pages of its own; its standings,
  pools and schedule link here.
- *The team is the unit, and a team has one page for its season*, under its club
  (`/clubs/<slug>/<season>/<team>`), not one per event: the Power League dates, the tournaments and a qualifier are
  one schedule to the family that follows the team. The join across events is the team's USAV code
  (`G16RROCK2NC`), which is the same in every event of a season (checked on last season's league and Presidents
  Day: 170 shared codes, 169 under the same name); the id in an event's feed is not, and `club_team_id` is the
  club's slot for an age group, which holds other players a season later. A row with no code (15 of the league's
  889) is a team by its row id, in that event only. The code joins the Power League and the one-off tournaments
  and qualifiers only: the Premier League is a second league whose teams are other teams, so its rows never join
  a Power League team's season, and a Premier League team is its own team, by its code within that league (or
  its row id where it has none). A code found in both leagues (one of the Premier League's 218 last season, under
  another team's name) is reported for a person and joins nothing. Field hockey's
  festival and Shooting Star pages show the cost of the other way: the same team has a page in each.
- *The club page, in order:* who the club is (as now); its teams this season from the league's feed, by age group,
  each with its place, its next day of play and the tracked players on it (name and school; the grade, the status
  words and the sources are on the team's page); then the tracked players with no team this season (last season's
  team, an earlier club, a club a page only lists), in today's full rows; then the club's own programs, less the
  team lists the feed now gives; then the sources.
- *The season is said, not assumed.* A tie's team is last season's until this season's roster is posted: on
  2026-12-06, 492 players are on a 2026 team and 14 on a 2027 one. Players sit under "2025-26 teams" until their
  2027 roster is read, so a page never shows last year's team as this year's.
- *`/clubs` stays the list of clubs with a record, by region*, each row gaining its teams in the league. The 56
  league clubs with no record are counted in one line, not listed.
- *The other sports take the same page, not a second design.* The page is one set of parts, and a part shows only
  where a sport has the data: every sport has the club, its players and its sources; only volleyball has a feed
  of results, so only volleyball has team pages, places and schedules. A team page with no results would hold
  three to eight names and nothing else, so soccer and basketball get none until a league's results are read
  (ECNL's on Athlete One and The Passport's are candidates, unprobed).
- *Players by club team, across the board where the data carries it.* Counted on 2026-12-06, after #294, from
  each `clubs.json`, current ties only (a past or unknown tie is not on a team this season):

  | Build | Largest club | Its players, teams | Ties with no team | By team? |
  |---|---|---|---|---|
  | Soccer | MVLA | 92 on 13, 1 with none | 1 of 593 | Yes: about 7 a team, where today's list is 92 names by surname |
  | Basketball | San Jose Spartans | 29 on 6, 4 with none | 8 of 258 | Yes |
  | Volleyball | Mountain View | 78 on 39, 4 with none | 15 of 540 | By age group, then team: about 2 a team |
  | Field hockey | SF Hawks | 41 on 4, 21 with none | 64 of 149 | Mostly no: one list, the team a fact on the row |

  One rule for every build, so a reader can predict it: a club's players are grouped by team when at least two
  thirds of them have one, and listed as now otherwise; teams run oldest first; a player with no team follows
  under "No team named". That groups every club with a current tie in soccer (37) and volleyball (32), and 34 of
  basketball's 35. In field hockey it groups 5 of the 12, Rush (15 players, all with a team) and Myto (12 of 13)
  the largest, and leaves SF Hawks (20 of 41), HTC (14 of 27) and NorCal Impact (8 of 28) as they are. The soccer
  wording of a team (`src/site/words/club-team-words.ts`) already gives one shape to group on.
- *The same grouping from the school's side.* A school's team page keeps the club line on each roster row (DESIGN
  §17.4) and gains one summary above the roster's footnote: its players by club and team ("Vision 17 Blue 3 ·
  MVVC G 16 Red 2"), each linking the club's page, or the team's where there is one. In every build with the
  recruiting pages.
- *Order.* Volleyball first, while its school season is over and a change to its pages disturbs no one; soccer and
  basketball take the grouping in mid-season (owner, 2026-12-06), once volleyball's has been read on real pages;
  field hockey's festival club pages stay as they are ("Decided" above).

**The home page and the high school season (owner, 2026-12-06).** `/` is the score day view today (DESIGN, "Home
is Scores"). In the volleyball build it becomes the club season's home in the first pull request:

- *One switch.* A per-build `SPORT_HOME` in `src/catalog/sports/current.ts`: `'scores'` in every build but volleyball's,
  `'club-season'` there until the season rollover in August sets it back (README, "Rolling a build to a new
  season", gains the step). Every rule below reads it, so the switch and its undoing are one line each.
- *The club home.* `/` renders the club season's hub, whose own address is `/club-season`, as `/` and `/schedule`
  share the score view today. The hub keeps that address after August, so no link to it breaks. Before the
  league's pages land it holds the season's calendar (`/club-calendar`'s list: the Power League's days and sites,
  the tournaments, the qualifier), the local clubs and the way to the high school season; the league's standings,
  its next day of play and last season's final standings join it with the pages (pull request 5b). Its title and
  description name the club season; the visually hidden h1 still starts with the site name. The installed app
  (`app/manifest.ts`, `start_url` `/`) opens on it too.
- *The way to the high school season.* The club home's first block, above the fold on a phone: "High school
  season", with links to its final scores (`/schedule`), standings, playoffs and teams. The header and the phone
  bar keep their Scores, Standings, Playoffs and Teams items, unchanged and pointing where they point now. The
  header gains "Club season" and the More sheet a first row for it; the wordmark leads home, so to the club
  season.
- *Every high school address keeps its page.* Only `/` changes. `/schedule` stays today's score view and every
  game day; `/scores/<date>`, `/schedule/<league>`, `/standings`, `/playoffs`, `/teams/<slug>`, `/game/…`, the
  history, leaders, JV and recruiting pages are untouched. A test reads the volleyball build's sitemap from before
  the switch (committed as a fixture) and holds every address on it but `/` to a prerendered page of the same
  kind after it.
- *Links that meant "today's scores" stop pointing at `/`.* The date bar's Today cell
  (`src/site/features/schedule/DayNav.tsx`), the "next games" links in `ScoreDay.tsx` and `ScoresRegionBlock.tsx`, and
  `/standings/<league>`'s link to the next game day point at `/` when the day is today. Through one helper they
  point at `/schedule` while `/` is the club home. `/schedule`'s canonical and Open Graph address, `/` today,
  become `/schedule`.
- *What reads `/` as Scores stops doing so.* `NavLink`'s `SECTION_EXACT` (the Scores item lit on `/`) and the
  stale-day head script (`src/site/features/schedule/day-behind.ts`, which replaces `/`, and a click on a link to `/`,
  with a later `/scores/<date>`) act on `/schedule` only. The first-visit "Find your team" block moves with the
  score view to `/schedule`.
- *The other builds keep "Home is Scores".* Soccer's, basketball's and the VAL's seasons are under way, and
  field hockey has no club league here.
- *Gates.* `tests/site/routes/page-metadata.test.ts`, `assert:budgets`' entry for `/`, the prerender expectations, the
  smoke and axe samples of `/`, and DESIGN's "Home is Scores", which gains the volleyball exception.

**Reviewed after pull requests 1 and 2 (2026-12-06).** The plan holds: its order, its decisions and the event
file are unchanged, and the work is ahead of its dates (both pull requests landed on Dec 6, against "to mid
December"). What the review changed:

- *The cadence (owner; "Decided", the refresh cadence).* The league's workflow needs no derived crons: two fixed
  lines every day from launch to May 23, at 13:20 and 07:20 UTC (5:20 AM and 11:20 PM Pacific; an hour later in
  Pacific from Mar 14, as every refresh here), clear of the shared `update-data` group's hours (14:30 to about
  15:40 and 05:30 to about 06:40 UTC). They are UTC lines, as the other sports' are, so the gap holds across
  daylight saving. Every run is a whole-event read. The `filter[date]` day read is the tournaments' and moves to
  their pull request. The league adds at most two commits a day, one more sport refresh's load on Workers Builds.
- *Build minutes move to the tournaments, and must be settled before the first* (thought through with the owner
  on 2026-12-06). The tournaments' frequent days are 25: the Golden State Challenge (Jan 16–18), Presidents Day
  (Feb 13–15), the Sierra qualifier (Feb 26–28), March Madness (Mar 6–7), the Far Western's three weekends (Apr
  9–11, 16–18, 23–25), the Bid Tournament (May 8–9) and the Sunset Cup (May 29–31). At festival's cadence (six
  runs an hour over about ten hours) a tournament day is about 60 runs, most of which commit.
  - *What builds today* (the "Workers Builds" checks on `main`, 2026-12-04 to 06). Cloudflare's own Git
    integration builds a Worker for every push to `main` that its build watch paths take. Some are set already: a
    soccer or basketball refresh builds that sport's Worker only. A VAL refresh builds all five (nothing leaves
    out `data/val-soccer/`), and so does every other commit, a docs-only one included. A refresh pushes with the
    workflow's own token, so it starts no other workflow: `ci` does not run on it. How long one Workers Build takes
    is not on the checks (they are posted finished); ci's volleyball job builds the Next site and the Worker and
    checks both in about 2.7 minutes. The allowance, as remembered and to be read in the dashboard: 3,000 build
    minutes a month free, 6,000 paid, one build at a time on the free plan, so a tournament day's builds could
    also queue and the "Live" scores lag.
  - *The repository is public*, so GitHub Actions' standard runners cost nothing. That is the lever: a build made
    there spends no Cloudflare build minute.
  - *The options, least work first.*
    1. *Finish the watch paths* (pull request #300, merged on 2026-12-06, then the dashboard). Every Worker builds on everything (`*`)
       but `docs/*`, `tests/*`, `.github/*`, the root's Markdown (`README.md`, `AGENTS.md`, `CLAUDE.md`) and the
       other four sports' whole data folders: each build renders only its own sport's copy of a data file, chosen by
       the literal `process.env.SCVAL_SPORT` the build replaces (17 modules, `src/store/players/player-index.ts` and its
       siblings). So no NCVA-only exclusion is needed: the volleyball folder is out of the other four Workers whole.
       The shared files at `data/` itself stay in. `scripts/bundler/build-watch-paths.ts` is the record
       (`pnpm -s watch-paths` prints the lines to paste), and `tests/operations/build-watch-paths.test.ts` holds it to the code.
       It walks the build's imports from app/, components/, proxy.ts, cloudflare.config.ts and the two configs. It
       fails on any import of an excluded path, whether it names the file or a folder whose index it loads. It also
       fails on any use of a sport's data that a build other than that sport's would evaluate, which it checks by
       parsing the `SCVAL_SPORT` conditions around each use, not by looking for the text. Learned in the review:
       - every build still bundles and parses all five sports' data files (static imports, counted in the Worker
         gzip line), so a broken file in another sport's folder fails any build. The paths change when a site
         rebuilds, never what it bundles;
       - only a refresh that writes just `data/<sport>/` (scores, schedules) builds one Worker. The weekly roster
         refresh writes `data/players.json`, the person-filed files and every sport's rosters
         (`scripts/refresh/refresh-player-registry.sh`), so it builds all five, as it should; since 2026-12-20 so does a
         stats refresh that changes the registry (it is rebuilt over the stats too): one whose stats name a player
         the registry did not have, or give one a new name or jersey number;
       - the paths live only in Cloudflare (Workers & Pages → the Worker → Settings → Build → Build watch paths, or
         the Builds API's `path_includes`/`path_excludes`, which needs a user-owned token), never in the repository.
         Excludes apply first. `*` matches zero or more characters, and whether it crosses `/` is not documented. A
         push of 20 commits or more, of 3,000 files or more, or of none builds every Worker regardless;
       - a Workers Build's check run is posted already finished (0s), so a build's length must be read in the
         dashboard.
       A tournament commit then builds one Worker, not five. It helps today (a VAL refresh builds five Workers twice
       a day for one site), but a tournament day is still about 40 builds.
    2. *Fewer, cheaper commits.* Commit only when a shown fact changed (festival's content key: scores, standings,
       the schedule, never the read's time); every 15 minutes rather than 10; a window from the day's first
       posted match to an hour after its last; later, perhaps, only when a pool or bracket with a local team
       changed (half the field at a national qualifier is from other regions). About 25 to 35 builds a day.
    3. *Move the volleyball Worker's deploys to GitHub Actions* (recommended). The NCVA refresh job, after its
       push, runs `pnpm deploy:cloudflare` for the volleyball build (its own push starts no other workflow, so it
       deploys itself); a workflow on pushes to `main` that touch what the volleyball build reads does the same for
       people's commits; both are one concurrency group, each run builds `main`'s tip as it starts, a newer queued
       run replaces an older one, and a run whose commit is no longer the tip when it is ready to upload leaves the
       upload to the newer one. Then the volleyball Worker's Workers Builds connection is turned off, so one path
       uploads it and Cloudflare builds it never. The other four Workers stay on Workers Builds; they can move the
       same way later, which ends the build minutes altogether. Needs the owner: a Cloudflare API token that can
       edit Workers, saved with the account id as repository secrets, and the volleyball Worker's build settings
       (its build command and `SITE_URL`), read from the dashboard into the workflow. This is the GitHub Actions
       deploy removed on 2026-12-03 (README, "How the sites deploy"), which never ran because no token was set,
       now for one Worker and with one uploader. Moving only the tournament commits, and leaving people's commits
       on Workers Builds, would make two uploaders, where an older upload can land after a newer one; so the
       whole Worker moves.
    4. *Stop rebuilding for scores* (kept in reserve). The refresh writes the day's scores to Cloudflare storage
       (KV or R2) and the tournament pages read them in the browser; the file is committed and built once a
       night. No build during play at all, but a second way to render a score beside the prerendered one, a
       storage binding, and the first route that is not wholly static. Only if 3 leaves the scores too slow.
  - *Recommended.* 1 now; 2 with the first tournament's pull request; 3 before the Golden State Challenge (Jan 16),
    in a pull request of its own after the launch (8b). With 3 the tournaments spend no build minute, and 1 and 2
    still keep the repository's history and the Workers' version list shorter.
- *The event files would be bundled into the Worker, and the volleyball Worker's size is not checked.* Festival's
  and Shooting Star's files went into their Worker, and the Worker line in `scripts/checks/assert-budgets.ts` was raised
  twice for them. In ci's volleyball job `assert:budgets` runs before `build:cloudflare`, so that Worker is never
  measured. Pull request 2's `normalizeMatches` gives about 500 bytes a match: about 4.4 MB raw for the 2026
  league's 8,896 matches. The file keeps the 14s to 18s only (the age groups the plan follows; their opponents are
  in the same age groups), and the launch adds the 2027 file beside it. So pull request 3 gives the volleyball job
  a Worker line of its own (`--worker-only` after `build:cloudflare`), and 5a, where pages first import the files,
  keeps them out of the Worker: every page is prerendered, so a route module reads them at build time only.
- *A tournament's frequent lines come from its listed days, not its posted matches.* A round's pools may appear
  only days before it is played (§1.18, the 16s' first pools on the Monday before), so the posted matches cannot
  give the crons in advance. A tournament's lines are its listed days (`event_dates`) and a fixed window. A run on
  a day with no matches exits without writing, and a warning (never a failure, as festival's) names a match
  outside the window or a listed day that moved. No listed tournament spans Mar 14; the lines for days after it
  are an hour earlier in UTC.
- *Two pull requests split.* The weekly roster fetch and comparison need no event file, and their window opens in
  mid December, as the 2027 rosters fill (14 ties cite a 2027 roster today): they leave item 4 and land now, as
  2b. Item 5 held five page types (pull request 1 was 68 files for one hub page), so it is 5a (an age group and a
  team's season, built on the 2026 league) and 5b (the day of play, the follow list and the hub's league blocks).
  The smoke and axe gates the requirements name run on field hockey's build only in ci (pull request 1's
  departures), so 5a teaches them the volleyball build's club pages. Items 1 to 8 keep their numbers, which the
  merged commits cite.
- *Events.* The Girls Far Western qualifier is on TM2Sign as 2580, 2581 and 2582 (§1.18; missing from the events
  list), so the condition under "Decided", "if TM2Sign lists it", is met and it is among the tournaments.

**Reviewed before the rest is built (2026-12-12).** Read again six days on, against the code and the source. The
decisions stand. What this review changed or pinned down:

- *Where it stands.* Nothing was built between Dec 6 and Dec 12, and the review above was still an open pull
  request (#303), so 2b had not started while its window was opening. The 2027 league is still not public
  (event 2585 on Dec 12: the flag off, no age groups, no matches), so everything is still built on event 2136.
  Items 2b to 8 are to be built next, in order, one pull request each, each reviewed by a second reader looking
  for what is wrong with it before it merges (owner, 2026-12-12); none of them is built by this review.
- *What "built" covers.* Items 2b, 3, 4, 5a, 5b, 6, 7 and 8. Not 8b, which needs the owner's token and the
  Worker's build settings; not the tournaments and the Premier League, which follow the launch ("Order of work",
  step 5); and not soccer's and basketball's grouping by team, which waits until volleyball's has been read on
  real pages ("One club page", Order). Item 7's summary above a roster's footnote is built for every build with the
  recruiting pages but turned on in volleyball's only, behind the same switch the grouping uses, so the other
  builds take both in one line.
- *One key per event, in the file's name and in every address.* The registry's key for the Power League is
  `power-league` and the Premier League's `premier-league`; the file is `ncva-<key>-<season>.json` and a code-less
  team's slug `<key>-<row id>` ("Season names" and "A team with no code" below, changed from `league` and
  `premier`). The addresses, fixed here so the page items agree and the tournaments add pages without moving the
  league's: an age group is `/club-season/<season>/<key>/<age group>` (`/club-season/2025-26/power-league/16`), a
  day of play `/club-season/<season>/day/<date>` (one page for every event played that day), and a team
  `/clubs/<slug>/<season>/<team>` as already decided. `day` is therefore not a key an event can take.
- *The league's file is written only when a shown fact changed, from its first run* (option 2 under "Reviewed
  after pull requests 1 and 2", which had it arrive with the first tournament). The league plays on 28 days of
  135, so about four runs in five find nothing new, and each commit builds a Worker. `fetch-ncva` writes a
  file only when its content key (everything but the read's time) differs from the committed one, as
  `fetch-festival` does, so a quiet run commits nothing. "Scores as of" is then the time of the last read that
  changed something, which can only understate how fresh the page is.
- *Where a team's club comes from.* The feed names a club by its name; the tie between that name and a club's
  record is `clubSlugs` in `club-rosters.json`, which the pages must never read ("What stays as it is"; since
  2026-12-13 one reader takes the players' names from it for the team pages' rosters, DESIGN §43, and still not the club map). So the
  fetch, which is build-only, writes each team's club slug into the event file, and a test holds every slug in
  an event file to a record in `clubs.json`. A club that gains a record later gets its teams' pages at the next
  refresh; for a finished event, by running the fetch's re-join on the committed file, which reads nothing from
  the source.
- *2b's report.* The weekly run commits the refreshed `club-rosters.json` (the kept copy is what the comparison
  reads, and a tie cites it), prints both reports in the run's summary, and keeps one issue, edited in place and
  closed when both reports are empty, as the held-back issues are (`scripts/refresh/held-back-issues.sh`). It writes no
  tie.
- *A tournament before 8b.* The Golden State Challenge (Jan 16–18) is a week after the league's first day, and 8b
  waits on the owner. The frequent lines need 8b; until it is in place a tournament is read twice a day like the
  league, with no "Live". So no tournament waits on the token, and none spends build minutes for want of it.
- *The Worker's size is settled in item 3, not found out in 5a.* Item 3 adds the volleyball Worker's size line
  and shows, on a build, that a committed event file can be read by a prerender without entering the Worker;
  5a then only uses the loader. If that cannot be done, item 3 says so and stops for a decision, before any
  page is written against it.
- *What the second reader of #303 found* (2026-12-12; fixed with this review). "The tournaments' 22 frequent
  days" under "Refresh and deploy" was written before the Sierra qualifier's three were added: 25, as everywhere
  else; the cadence decision's list of tournaments left the Sierra qualifier out; "Open for the owner" still asked
  for #300 to be merged; the README still counted 8 events. §1.18 named Danville as one of the two codes on two
  rows of their own age group: the second is Vibe 12's, and Danville's is a third shape ("Checks" above, and item
  3). The roster fetch's rule read the 2026 league's five twice-entered 18s teams twice (not read then; the 2027
  18s are): a row with no `club_team_id` is now left out when its code has a row with one, and a code's division
  is its registered row's (`readOnce`, with a test of each shape). The kept copy is unchanged by it, checked on
  both leagues' live lists. The copy's own note said 588 teams were read on 2026-11-27; 591 were, and 588 are
  kept.
- *The roster copy was read again while this review was open* (#318, 2026-12-12, with the owner's decision of
  that day: an emptied or dropped club roster is carried forward, marked `carriedForward`, and its ties stand).
  That read used the rule as it was on `main`, so it read the three empty "18/17 League" rows again; the kept copy
  is that read without them (1,188 teams, 7,872 players; 81 of the 2027 league's 600 teams list players, and three
  more are carried). It changes what 2b reports: a tie whose roster was emptied or left the league now rests on a
  carried copy and still stands, so the report names it as carried, for a person to know, and the ties that need
  moving are those whose roster still lists other players and no longer lists her.
- *The night read after the last day.* The league's last day is May 23 Pacific, and its night read is 07:20 UTC
  on May 24, so the workflow's lines run to May 24 UTC, not "to May 23".
- *The archive keeps the 13s* (decided in this review, 2026-12-12, while item 3 was open; it departs from the
  owner's "Age groups: 14s to 18s" for the archive season only, and the owner can reverse it by changing the archive
  slot's ages). 20 current ties in `clubs.json` (20
  players of the class of 2030, this fall's freshmen) cite a 13s row of event 2136, and a file of the 14s to 18s
  could never join them to last season's team (item 4). Last season's 13s are this season's freshmen, so an
  `archive` entry keeps the 13s to 18s and a `current` entry the 14s to 18s (`NCVA_SLOT_AGES`, src/domain/club-season/ncva-events.ts);
  "Age groups" above stands for the current season.

**Open for the owner (2026-12-06).** Pull request #300 is merged (2026-12-06): paste `pnpm -s watch-paths` into each Worker's build
watch paths in the Cloudflare dashboard (option 1, now); read the real build allowance and one Workers Build's time. For option 3, before the Golden State Challenge (Jan 16): a
Cloudflare API token that can edit Workers and the account id, as repository secrets, and the volleyball Worker's
build settings. The Sierra qualifier is in (owner, 2026-12-06). Still open on 2026-12-12: all of the above but
the Sierra qualifier (whether the watch paths were pasted is not visible from the repository); and one look by a
person at the NCVA's public results view for event 2136 ("Not yet verified").

**Order of work.** The dates are targets: eight pull requests before the launch, across the holidays, is tight,
and the launch waits on the NCVA's switch (§1.18), not on a date. The numbers after each date are the pull
requests under "Ready to build".

1. *The home page (this week; 1).* `/` becomes the club season's home, with the club calendar and the way to the
   high school season ("The home page and the high school season" above). It needs nothing from the fetcher.
   (Done, 2026-12-06; its departures are under "Ready to build", item 1.)
2. *Foundations (to mid December; 2, 2b, 3 and 4).* `src/ingest/sources/tm2sign/` (addresses and a pure `normalize`,
   build-only) and `scripts/refresh/fetch-ncva.ts` on `HttpClient` with `POLITE_USER_AGENT` (the roster fetch sent Node's
   default User-Agent; it is moved over). The weekly roster fetch and comparison, from mid December to February
   ("Decided" above), so the 2027 teams gain their players. `lib/ncva/`: the event registry, the zod schema with
   its invariants, the loader (an empty file outside the volleyball build). A trimmed fixture captured from event
   2136. The join of ties to teams, on the 2026 league, where 492 players already have one.
   (The source and the roster fetch's move are done, 2026-12-06; their departures are under "Ready to build",
   item 2. `scripts/refresh/fetch-ncva.ts`, `lib/ncva/` and the fixture are done, 2026-12-12, under item 3; the weekly roster
   check is done under item 2b and the join under item 4, both 2026-12-12.)
3. *Pages (to Jan 2; 5a, 5b, 6 and 7).* An age group's page (season standings, then each
   round's groups, pools and brackets, a bracket drawn from the matches' tracking labels, §1.18); a team's page
   (place, league points by round, matches by day with set scores, court and site); then a schedule page per day
   of play, the follow list and the hub's league blocks. The club's page, which is `/clubs/<slug>` reworked ("One
   club page" above), and the grouping of its players by team in every build. The players' links in both
   directions.
   (The age group and team pages are done, 2026-12-12, under item 5a, with the rounds as pages of their own; the day
   page, the follow list and the hub's league blocks are done, 2026-12-12, under item 5b. The club page and the grouping of its players by
   team are done in volleyball's build, 2026-12-12, under item 6; soccer's and basketball's grouping is to come. The team links on the school's side and the summary are done in
   volleyball's build, 2026-12-12, under item 7, behind item 6's switch.)
4. *Launch (the week of Jan 4; 8).* The workflow lands with its two fixed daily lines, writing nothing until event
   2585's flag turns on; its first run after that is the first fetch.
   (Built 2026-12-12 under item 8, ahead of the week of Jan 4: it runs once it is merged to `main`; on 2026-12-12 the
   flag was still off, so it writes nothing until it turns on. 8b is not built.)
5. *From January.* The tournaments, each with its frequent lines from its listed days, its day read and "Live"
   inside its windows; the first, the Golden State Challenge (Jan 16–18), is a week after the league's first day,
   so the volleyball Worker deploys from GitHub Actions before it (8b; "Reviewed" above). The Sierra qualifier
   (Feb 26–28) is the third. Then the Premier League,
   read twice a day like the Power League.
6. *After May 23.* The league stays as the season's record, as the festival pages do, until the volleyball build
   rolls to 2027-28 in August: the 2026-27 league becomes the archived season and the 2025-26 one leaves the build
   ("Season names" below), and `/` returns to the score view for the new high school season.

**Requirements.**

- *Data.*
  - Nothing is published for an event or a round whose public flag is off. The event file records each flag as
    read. If a flag turns off after launch, the refresh commits the file with that flag off and its results
    left out (the schedule and teams stay), so the pages stop showing what the NCVA has withdrawn on the next
    build, and the run also opens an issue so a person looks. When the flag turns back on, the next refresh
    restores them.
  - The NCVA's own order, finishes and league points are printed (a fractional score as given); no tiebreak is
    recomputed, and a pool shows no rank until the source says it is complete (festival's rule, DESIGN §35). The
    feed has no pool table: a pool's wins, losses and sets are counted from its matches, and its order of finish
    is shown only where the source states it (the round's standings, or the next bracket's labels once they name
    teams).
  - The number of sets is read from each match (best of three, or three sets all played under the source's second
    scoring method; no match read holds a fourth set, §1.18, "Sets").
  - Officials and staff are dropped. A team's work (officiating) assignments are kept as each match's work team id
    and not shown.
  - A team's slug does not change during a season: follow lists store it. It is made from the USAV code, not the
    name, which a club can change mid-season. A team's id is per event, and its code names an age group, so last
    season's team and this season's are two records.
  - *A team with no code* (15 of the Power League's 889 rows last season, 209 of the Premier League's 427) has no
    identity across events, so it is a team of one event: its season page is that event's alone, under its club
    as any team's, and its slug is the event's key and its row id (`premier-league-48211`), which the event keeps for
    its whole run (the Premier League is one event from January to May). It joins no other event's team, and its
    follow entry is that slug. Two code-less rows of one event (a 17s or 18s team in two divisions) stay two
    teams. If the source gives it a code mid-season, the code's page takes over and the old slug forwards to it.
  - *Season names.* A club season is named as the build's school season is: the 2027 league is the volleyball
    build's 2026-27 (`seasonSpan`) and the finished 2026 league its archived 2025-26 (`archiveSeason`,
    `src/catalog/sports/all-seasons.ts`), and `<season>` in `/clubs/<slug>/<season>/<team>` is computed from them, never
    written out. `tests/architecture/season-names.test.ts` (#297) treats a data file whose name ends in a year
    (`-\d{4}(-\d{2})?.json`) and is imported by a page as a season file: it may be imported only by the modules
    the test lists, under the name `seasonFileNames` computes, with no other season's copy beside it. A name
    like `ncva-power-2026.json` or `ncva-2585.json` (an event id is four digits too) fails it. So an event's
    file is `ncva-<event>-<season>.json`, `<event>` being the event's key in the registry, the same word its
    addresses carry (the league's `ncva-power-league-2026-27.json` and `ncva-power-league-2025-26.json`; the
    Premier League's key is `premier-league`), `seasonFileNames` gives volleyball's, `lib/ncva/`'s loader joins the test's
    importers, and the test's list of season-file kinds gains each `ncva-<event>`. Rolling the build to a new
    season then rolls the event files with it.
  - The feed gives a court's site by name only; a small sourced table gives each site its city.
  - Times are Pacific; daylight saving starts on Mar 14, 2027, mid-season, which the cron derivation must handle.
- *Privacy and copy.*
  - No player is named from a club roster alone: only one already tied on a tracked roster ("Players between school
    and club"). No coach, official or staff member is named at all (DESIGN §17.2).
  - The volleyball copy rules ban "boys", the other sports' names and tie words (`NO_TIES_SPORT_CLAIMS`). Team and
    club names need the exemption festival's get (`EVENT_NAMES` in `scripts/checks/assert-copy.ts`). No match read ended
    one set each (§1.18, "Sets"); the schema still keeps `is_split`, and if one appears the page prints the sets
    ("1-1") with no word for it.
  - The NCVA, USA Volleyball and TM2Sign join the "Unofficial, not affiliated" text; the scope note
    (`SITE_SCOPE_NOTE`), the site description and /about say the site also follows the club season.
  - Every page says "Scores as of …, from the NCVA's results on TM2Sign". A "Live" mark only on a tournament's
    pages and only inside its refresh windows (DESIGN §39.2, as festival's pages), never from the last refresh
    alone; the leagues' pages, read twice a day, carry the stamp only.
- *Refresh and deploy.*
  - `update-data-ncva.yml`: for the leagues, two fixed lines every day from when the workflow lands to the night read after May 23 (May 24 UTC)
    (13:20 and 07:20 UTC, "Reviewed after pull requests 1 and 2" above), each run a whole-event read, which also
    finds a newly posted round or a moved match. A tournament adds its frequent lines on its listed days (every 10
    to 15 minutes in a fixed window), printed by a script from the event's `event_dates` and held to it by
    `tests/operations/workflows.test.ts`, as festival's are, with a warning when a match falls outside them. Until an event's
    flag first turns on the job writes nothing for it, so the workflow can land before the NCVA turns the 2027
    results on, and its first run after that is the one that publishes them.
  - *A tournament's day: the day's matches by `filter[date]`* (under ten requests) on each frequent run, and one
    whole-event read that night. The day read comes with the first tournament, not the launch.
  - *A day read updates its day; only a whole read replaces the file.* A `filter[date]` read upserts that day's
    matches by match id into the event file and leaves every other match, round, pool and team as it is. A match
    the file has on that day and the read lacks is kept, unless the day's read is complete (its last page
    reached) and the match has no score, in which case it has moved and the night's whole read places it. The
    file is replaced only by a whole-event read with every list read to its last page and the counts the source
    gives (`total`) matched.
  - *Its own concurrency group, `update-data-ncva`, with festival's retried push.* Not the shared `update-data`
    group: GitHub keeps one pending run per group and a newer one cancels it, and from January to March soccer's,
    basketball's and the VAL's refreshes hold that group at 6:30 to about 7:40 AM and 9:30 to about 10:40 PM
    Pacific every day (an hour later from Mar 14), as a day of play starts and when its night read would run. A
    run queued behind them would be dropped, which is why festival has its own group (`update-data-festival.yml`).
    This job's push is retried (pull with rebase, three tries, as festival's); only it writes the NCVA files, so a
    rebase never conflicts. The leagues' two daily runs are timed clear of those windows. The cost festival
    accepted for three days, that its push can land between another refresh's pull and push and fail that one
    (`update-data-sport.yml` pushes once, with no retry), comes back with the tournaments' 25 frequent days, so the
    first tournament's pull request gives `update-data-sport.yml` the same retried push.
  - A write that would drop scored matches is refused, whichever read it comes from. Festival leans on
    TourneyMachine's version stamp, which this feed does not have.
  - Every push to `main` builds the Workers its build watch paths take. The leagues' two runs a day are a sport
    refresh's load; the tournaments' frequent days are not, so before the first one the volleyball Worker deploys
    from GitHub Actions, where a public repository's builds cost nothing (8b; "Reviewed after pull requests 1 and
    2" above, options 1 to 4).
  - The event files stay out of the Worker (every page is prerendered), and the volleyball build's Worker is
    measured in ci against a line of its own.
- *Gates.*
  - `assert:prerender` (an entry per route family in `scripts/checks/lib/prerender-expectations.ts`), the sitemap, the
    smoke and axe samples (run on the volleyball build in ci since 5a, 2026-12-12; this said they ran on field
    hockey's only, true until then),
    `tests/architecture/data-boundary.test.ts` and `tests/architecture/build-only-boundary.test.ts`.
  - `assert:budgets`: a day's 400 matches will not fit a schedule page, so a day's page shows the local teams'
    matches and the age groups' pages hold the full lists.
  - /about's Privacy section counts what the browser stores; a follow list for the club season changes the count.
  - README, DESIGN (a new section), DATA-SOURCES §1.18 and this file.

**Settled on 2026-12-06** (§1.18): a bracket can be drawn from its matches' labels; no call gives a pool's
table; the tournaments and the Premier League have the Power League's shape; no match read ended one set each; a
team is its USAV code within a season, and neither its row id nor `club_team_id` across events or seasons.

**Not yet verified:** one look by a person at the NCVA's public results view for event 2136, to see the same set
scores; what a forfeit or a withdrawn team looks like in the feed; when the NCVA turns the 2027 league's results
on (the launch waits on it, not on a date here); and the Cloudflare build allowance and one Workers Build's real
time, against the tournaments' 25 frequent days (moot for the volleyball Worker once its deploys move to GitHub
Actions, option 3 under "Reviewed").

**Ready to build.** Every decision is taken (owner, 2026-12-06), and the ones most likely to be revisited can
change later without redoing the fetch or the schema: which teams have a page, which age groups and events are
read, and whether last season is published are each one list or one flag. In pull requests, each with its own
tests and green on its own:

1. *The club season's home.* `SPORT_HOME`, the `/club-season` hub rendered at `/`, `clubCalendar` on for
   volleyball in `SPORT_FEATURES` with a hand-kept `data/volleyball/club-events.json` (as field hockey's, from
   TM2Sign's events list and ncva.com, §1.18), the "High school season" block, the "Club season" header link and
   More row, and every change in "The home page and the high school season" above, with the sitemap test and the
   gates it names. **Done, 2026-12-06** (DESIGN §40), with these departures: the page's existence is its own flag,
   `clubHub` (`HAS_CLUB_HUB`), so `SPORT_HOME` decides only what `/` renders and the hub stays a page, linked from
   `/club-calendar`, after August; the hub is canonically `/` while it is home, as `/schedule` is where home is
   Scores; the header is tighter from 768 to 1279px for the seventh link (`data-tight`); the helper
   (`scoresDayHref`, `src/catalog/sports/home.ts`) also serves the date bar's step arrows, the 404 page's "Scores" link reads the
   same module's `TODAY_SCORES_PATH`, and the error page's "Scores" link is `/schedule` in every build, because that
   client page cannot read the switch; /about's Privacy
   sentence on where the league choice is seen follows the switch; the hub's "Local clubs" are the clubs with a
   record in the local areas (65), not the league's list, which comes with the feed; the smoke and axe scripts
   follow the switch, but CI runs them on field hockey's build only; `/schedule` imports the first-visit block
   with `await import()` inside a branch folded on the literal `process.env.SCVAL_SPORT === 'volleyball'`, so the
   other four builds' `/schedule` keeps its weight (field hockey's first-load JS 483,414 → 483,628 B; held by
   `tests/site/prefs/home-switch.test.ts`, which walks the page's static imports, since the new `/schedule` budget row's line
   is above the leak's weight); the sitemap test and its fixture last until the build rolls to
   2027-28, and every other test of the switch forces it (`tests/support/home-build.ts`), so the undo is the word and one
   test line (README, "Rolling a build to a new season", step 2). The calendar file left out the Girls 18s Sierra
   National Qualifier (TM2Sign 2584), a girls' event not then on the list under "Events" (added the same day, on
   the owner's decision), and links no registration or results page.
2. *The source.* `src/ingest/sources/tm2sign/` (addresses, paging, a pure `normalize`), and the roster fetch moved onto
   `HttpClient` and `POLITE_USER_AGENT`. No page changes. **Done, 2026-12-06** (DATA-SOURCES §1.18 and §1.17),
   with these departures: the roster script keeps its name and `.mjs` (its path is in the `builtBy` line it
   writes) and is run with `tsx` as the volleyball build, whose site `POLITE_USER_AGENT` names, and its entry
   refuses another build; it keeps its one unpaged team list per league, which the source answers whole, and reads
   it page by page only if that changes, so its requests are the same 1,187 and
   `tests/scripts/fetch-club-rosters-ncva.test.ts` holds its file to the bytes the script wrote before the move, from
   made-up answers in `tests/fixtures/tm2sign/`; it still reads a team listed twice once by `club_team_id`, within
   one event: `normalize` drops that id and nothing joins on it, and reading by USAV code instead would keep 588
   rosters of the 2026 league, not the committed 591: four of the committed rows would go (three second rows of
   17s teams that have no region and no `club_team_id`, read twice today, and one of two rows that share a code)
   and one row the rule skips today would come in (a 13s team whose `club_team_id` an earlier row also carries),
   none of them among the 147 rosters the ties cite; the kept file would change, so the rule waits for a person
   (settled the same day, owner: a row is skipped when its code was read in another division or its
   `club_team_id` was read already. By code alone would have dropped TuoCo Elite 14s, another team under TuoCo
   Elite 13/14's code, and read Danville 13 Mikey's one roster twice under its two codes; the combined rule drops
   only the three empty "18/17 League" rows, so the kept 2026 league is 588 rosters, its players unchanged, and
   the 2027 league is unchanged); `HttpClient`'s rules
   replace the script's (any 4xx but a 429 fails at once where every failure was retried; a 429, a 5xx, a timeout
   or a dropped connection gets three tries, about 1 s and then 2 s apart or the server's Retry-After (seconds only, capped at 30 s before the same ±20 % jitter, so at most about 36 s), a 15 s
   timeout, starts a second apart, a retry's too: the client's gate spaces only each address's first try, so
   `src/ingest/sources/tm2sign/requests.ts`'s `pacedFetch` wraps the fetch it is handed and spaces every attempt, and
   `src/ingest/sources/http.ts` is not changed); paging as corrected in §1.18 (only matches stop at 100 unpaged; the source's
   next-page address drops the filters; groups too come 20 to a page); no match of more than three sets exists in
   events 2136, 2147 or 2164, so that fixture is a 3-0 in three sets (the Premier League's 824778) and sets four
   and five are tested on an edited copy; a team row has no age-group field, so `normalize` gives its age group's
   id and the age its code starts with; the module also holds the reading of one JSON answer and the paging loop,
   each handed the caller's client, so it still opens no connection; the boundary test did not walk the Worker's
   entry, `proxy.ts`, and now does; the module also reads a roster (`normalizeRoster`: the players' names, never
   the staff), and the fetch builds its players from it; `normalize` drops what this plan drops and leaves a
   team's seed, finish, region, state and registration id unread, not dropped, for the pull request that needs
   one; the captures are in `tests/fixtures/tm2sign/`, eighteen answers of events 2136, 2164 and 2585, the
   officials' slots removed, no roster among them, read under a generic client name; and no event was read whole:
   that is item 3's first run.

   2b. *The weekly roster check* (split from item 4 on 2026-12-06; it needs no event file, and its window opens in
   mid December). A weekly workflow, mid December to February, that runs the roster fetch and the comparison for
   a person to read, and its report of a tie whose cited roster no longer lists the player. It commits the
   refreshed roster copy and keeps one issue for the two reports ("Reviewed before the rest is built"). It writes
   no tie.
   **Done, 2026-12-12** (README, "The weekly volleyball roster check"; DATA-SOURCES §1.17), with these departures:
   the workflow is `update-club-rosters-volleyball.yml`, on Tuesdays at 10:23 UTC (2:23 AM Pacific): cron cannot say
   "weekly from the 15th", so December has the dates 15, 22 and 29 and January and February every Tuesday, 11 runs from
   Dec 15 2026 to Feb 23 2027, and in a later year the same lines fire on whatever weekday the December dates fall
   until the fetch's league list is rolled (until then a run finds no new roster and commits nothing, but the issue
   stays open, edited each week, while the comparison's matches remain: 23 on 2026-12-12; and the first run commits
   once even if no roster changed, because the 2026 league's note was edited by hand). The owner's decision that
   emptied or dropped rosters are carried forward (#318) arrived the same day, after the check was first built, and
   changes what it reports: a tie on a carried roster is no finding, the report names such ties in a section of their
   own (the carried roster, since when the source stopped listing it; two Morgan Hill ties on 2026-12-12) and they
   neither open the issue nor keep it open, `emptied` is no kind of finding (a roster that lists nobody and is not
   carried is `not-listed` with 0 players), and `roster-gone` remains only for a team the copy never held or the fetch
   never kept (a read-once skip, a team that never listed anyone, an old copy, a tie added by hand); the content key
   carries `carriedForward`, so a team newly carried is a change and one carried again with the same days is not. A
   commit by the check never turns the suite red: the copy records the citations it no longer backs in a new
   `staleCitations` list (`ClubRostersFileSchema`; written by `pnpm moved-club-ties:volleyball --write`, which the
   workflow runs right after the fetch; omitted when empty), `tests/data/club-rosters-file.test.ts` holds every citation of
   a kept roster to be backed by the copy (player listed under her name as the tie gives it, club the tie's, the team's
   name and age group the tie's quote gives) or stored in the list, kind for kind, and the gate before the commit is
   the whole suite, `pnpm test`, on the tree to be committed. What refuses a copy regardless of the ties is only about
   the file alone: its contract, season, classes, address form, and a clubs map naming a club the copy no longer holds
   (which the fetch no longer writes: it drops such an entry, and prints the new club names no record is mapped to, for
   a person to add by hand). A copy is committed only when its content key differs (`src/ingest/club-rosters/club-rosters-change.ts`:
   everything but `fetchedAt` and the notes' dates; the plan left "changed" to the fetch's stamp), and a league for which
   more than a tenth of the teams it listed are not listed now (absent, or carried as `gone`) is refused as a short
   answer, which the plan did not ask for. The moved-ties report (`src/ingest/club-rosters/moved-ties.ts`,
   `pnpm moved-club-ties:volleyball`) reads the ties of players on this season's rosters (the pages' affiliations, 509
   citations of a kept roster on 2026-12-12: 505 by current ties, 4 by past ones, all backed), not every membership, and
   tells a season the copy does not keep by the source's `sourceDate` against the copy's `clubSeason`, since a TM2Sign
   address names no event; it gives where she is now from her club's teams, else from the league's teams of her exact
   name, which the plan did not ask for. The issue is `scripts/refresh/roster-check-issue.sh`, a mirror of
   `scripts/refresh/held-back-issues.sh` for one title with two reports, not a call of it; and a copy held back ends the run
   green, as the held-back refreshes do (red only for a push that fails, a report that crashed or an issue that could
   not be written). The file is in no build (`tests/scripts/moved-club-ties.test.ts` walks the build's imports), so the weekly
   commit rebuilds the volleyball Worker and changes no page.
   **Corrected after three reviews, 2026-12-12.** The first version could commit a copy that turned `pnpm test` red on
   `main`: its gate ran one test file, and other tests read the live copy and counted today's state. What changed: one rule
   decides whether the copy backs a citation (`checkCitations` in `src/ingest/club-rosters/moved-ties.ts`), and the file test asks that
   rule and requires each problem it finds to be stored, kind for kind; a citation with two problems stores both. The rule
   asks for her name exactly as the tie gives it, and a row that is only another form of her name is a new finding,
   `name-differs` (set the tie's `rosterName`, or it is another player). Ties of every status are checked, and a past tie's
   finding is stored and shown in a short section of its own that opens nothing. A `sourceDate` skips a citation only when it
   is a club season the copy does not keep. What does not depend on the copy is checked on every citation, stored or not.
   Every expectation the suite has of the live copy is in `tests/support/club-rosters-expectations.ts`, invariants only, and
   `tests/scripts/moved-club-ties.test.ts` holds copies built the way the run builds them to the same list. The gate is the whole
   suite on the tree to be committed, and again after a rebase that moved the base (the stored list written again, the
   commit amended); a red suite holds the copy and names the failed tests. The short-answer refusal counts the teams the
   source no longer lists, carried as `gone` or absent, because the carry kept the team count from moving; rosters newly
   emptied are committed and counted in the commit line. The issue is found by its title in any state and reopened, never
   opened twice; it tells a refresh committed but not pushed; and the reports are fenced so a name cannot close the block.
   A fourth review the same day found what was left. The simulation of the copies the run can commit had picked its ties
   from the live copy (an emptied wave or renamed teams there made it fail or crash): it now edits made-up teams and ties
   added to the fetch's fixture copy, with exact stored lists, and only `copyFailures` reads the live copy. A club renamed
   at the source left a clubs map nobody could repair: the fetch now keeps an entry while a team of the copy names the
   club, drops the rest, and names the new club names in its log, the commit line and the issue; a `club-differs` row names
   the team's club now and whether it is mapped; the remedy, a hand edit of `clubSlugs`, is documented. `--write` after a
   hand edit was a silent way past the suite: it now prints every entry it adds, and `ci`'s "Stale citations" step fails a
   pull request that stores an entry for a tie it adds or edits. The refusal tells a person what to do (nothing for a
   short answer; a hand refresh, with the commands, for an event gone or a rolled league list). A `name-differs` row says
   "remove the tie's rosterName" when the roster is back to her own name, and otherwise leads with "this may be another
   player". The suite is bounded by `timeout` in both steps that run it, so a hung suite is a held copy with a reason, and
   the issue is written whenever the decision step ran. A source of any kind whose address is a TM2Sign roster is checked.
   The issue's body is edited before a reopen, a report that ran and printed nothing is told from one that did not run, and
   with two open issues of the title the newest is edited and the log says so. A last pass on the bot review of #320
   (2026-12-12): every source of one address is checked; the verdict and the change line are one line whatever a club's
   name holds; a failed commit never closes the issue, which only the default branch writes; the rebase path compares
   again, never amends a commit upstream already holds, and regenerates both reports; the restore of the committed copy is
   checked; the three commands refuse a flag they do not know; `--write` reads the ties before the pages' drift filter,
   the list the file test reads; a base entry kept for a tie the change edits fails `ci`, which compares with the merge
   commit's first parent; a fence is sized from the text kept.
3. *The event file.* `lib/ncva/` (registry, schema, loader), `scripts/refresh/fetch-ncva.ts` (the whole-event read only;
   the day read comes with the first tournament), a trimmed fixture from event
   2136 (item 2's captures are in `tests/fixtures/tm2sign/`), and the 2026 league's 13s to 18s (the 13s added in the plan's review of 2026-12-12: "Reviewed before the rest is built") committed as `data/volleyball/ncva-power-league-2025-26.json`, with `seasonFileNames` and
   `tests/architecture/season-names.test.ts` taught the new kind ("Season names" above), and the volleyball job in ci measuring
   its Worker against a line of its own. Tests: the schema's invariants (every
   match's teams and pool exist, a team's row ids share its code, set points agree with sets won), the
   exceptions to "a code is a team" (§1.18): a code on two rows of one division with two `club_team_id`s is two
   teams, each by its row id as a code-less row is; a code on two rows of one division with one `club_team_id`, or
   with one on one row and none on the other, is one team with both row ids; and a club's team under two codes in
   one division (one `club_team_id`) is two teams in the file until a person joins them; the fetch reports each kind, the refusal to
   drop scored matches, that nothing is
   written before a public flag first turns on, that a flag turned off leaves its results out of the file, that a
   read which changes no shown fact writes nothing, and that every team's club slug is a record's ("Reviewed before
   the rest is built": the content key, the club's slug, and the proof that the file stays out of the Worker).
   **Done, 2026-12-12** (DATA-SOURCES §1.18, "The whole read"; README, "Girls volleyball"), with these departures:
   a registry entry names a season slot (`current` or `archive`), not a season, so 2136 is `power-league`'s
   `archive` and the file's season is computed from the build's; `day` is kept out of the keys, and
   `seasonFileNames` gives volleyball's names as a list (`ncvaEvents`). Each entry carries its ages, by its slot
   (`NCVA_SLOT_AGES`): **an archive entry keeps the 13s to 18s, a current one the 14s to 18s** (the plan's review, 2026-12-12; the owner's "Age groups" stands for the current season).
   Last season's 13s are this season's freshmen: 20 current ties in `data/volleyball/clubs.json` (20 players of the
   class of 2030) cite a 13s row of event 2136 (Vision 13 Gold, Blue and White, Panda 13-1, Academy West 13s, MVVC G
   13s, ENCORE 13, Red Rock 13), and with the 14s to 18s alone they could never reach last season's team. The loader does not
   import the file and so does not join the season-name test's importers: it reads `data/volleyball/` with
   `node:fs` while the pages are prerendered (inside a render, `generateStaticParams` or `generateMetadata`, never at
   a module's top), gives no events outside the volleyball build (a literal `process.env.SCVAL_SPORT` fold) and
   none on the Worker, and a page that shows the file is wholly prerendered (`dynamicParams = false`) and answers
   `notFound()` for what it does not find. The proof was a throwaway two-route page (built, measured, removed): in
   the Next build the file was only in the routes' `.nft.json` traces, in no server chunk; the Worker's bundle held
   none of five strings of the file, while its prerendered pages held the counts; in workerd the listed age group
   answered 200 with them and an unlisted one 404 (500 at first: vinext's Worker calls `generateStaticParams` for a
   path not prerendered, which is why the loader gives no events there). `tests/data/ncva-file.test.ts` keeps any
   `ncva-*.json` import out of `app/`, `components/`, `lib/`, `scripts/` and `proxy.ts`, a computed `import()` of a
   name in `data/volleyball/` and an `import.meta.glob` over `data/` with it. The Worker's line is
   baseline + 1700 KB (volleyball's Worker 2,859,357 B gzip over 347 files; scripts/checks/assert-budgets.ts); with the 13s
   the file bundled would cross it (about 3,208,076 B, against 3,166,451), but the test is what holds it out. The two
   exceptions became one rule, read with `teamClubSlots` (`src/ingest/sources/tm2sign/normalize.ts`, which `normalize` still
   leaves out): two rows of one code in one age group are two teams only when both carry a `club_team_id` and the
   two differ, each then a team by its row id (`power-league-<row id>`), as a code-less row is; otherwise one team
   holds every row. In the file: TuoCo's `G14TUCVBNC` is two teams (257024, 18 matches; 257026, 13); the five 18s
   entered twice in "18 Championship" (`G18MANGO1NC`, `G18SFJRS1NC`, `G18ENSPR1NC`, `G18SPARK1NC`, `G18SACVC1NC`)
   are one team each with all three rows (with the "18/17 League" row), and their matches name the early rows,
   which have no `club_team_id` (254662, 254664, 254679, 254686, 254689), the later rows none; Danville 13 Mikey
   (258001 `G13DANVB1NC`, 258110 `G13DANVC1NC`, one `club_team_id`) is two teams until a person joins them, the
   matches naming 258001 only. Vibe's `G12VVIBE3NC` (one `club_team_id`, two names) is a 12s team, outside the file;
   read with the 12s (a test), it is one team. The fetch reports each shape, rows of one team named two ways, and
   the clubs kept rows name that have no `clubSlugs` entry, counted over every kept row. A team's name and club are
   its first row's, each row keeps its own (All Set and All Set Juniors), and its club slug is the one any row's
   club maps to, by one rule for the fetch and `--rejoin` (`teamClubSlug`; two records fail both). A slug a team
   loses is kept in `formerSlugs`, but a slug two teams would each keep (a code that splits into teams by row) goes
   to neither and is reported for a person. A work team may be a row of an age group the file does not keep (a 13s
   row works a 14s match, 908167: a team of the archive's file, kept as an id alone in a current one's). A match's
   day is held to the event's days, since the 13s', 14s', 15s' and 16s' `division_dates` leave out the days of 993
   of their matches; a match keeps its pool only (its group, round and age group follow from it), drops its end
   time, and writes `split` and `tiebreaker` only when true; an age group's standings are left out while any of its
   rounds' flags is off. The fetch exits 3 after a write that found a flag turned off (never on a dry run, which
   writes nothing); refuses, besides a dropped score (`--allow-dropped-scores`; a flag explains a hidden result, never
   a match gone), a read that loses a standings line no flag explains or more matches or team rows than 1 % of the
   committed file's, at least 5 (`--allow-losses`), and writes fewer such losses with a list of them; takes
   `--capture` (on a dry run too), `--replay` (only with `--out`, so a capture never replaces the committed file) and
   `--rejoin` (`clubSlugs` applied again, no request); and writes one record a line. Measured: the 14s to 18s read
   twice (252 requests in 252 seconds each; the second changed no shown fact), then the 13s to 18s once, 286
   requests in 286 seconds, which wrote the committed file (`fetchedAt` 2026-12-12T07:12:51Z): 654 teams on 787
   rows (12 with no code, 422 with a club record), 7,695 matches (6 never played), 778 standings lines; 3,497,677 B,
   348,719 B gzip. All 503 `league-roster` citations in `clubs.json` of a row in the roster copy's 2026 league (20 of
   them 13s rows) name a row of a team in the file whose club record is the citation's club. The fixture
   (`tests/fixtures/tm2sign/whole-read-2136-2026-12-12T0615Z.json`) is the first read's capture cut to 25 answers,
   its envelopes' counts rewritten to the rows kept; its 13s answers are empty, so its 13s team rows have no match.
4. *The join.* Ties to teams by cited row id, with the check above.
   **Done, 2026-12-12** (README, "Girls volleyball"), with these departures: the join is `src/domain/clubs/club-teams.ts`
   (`joinClubTeams(entries, ties)`, pure, with the file's teams and the ties handed to it; it sits beside the ties and the
   kept-roster code, where the pages' other club code is, and `lib/ncva/` stays the file's registry, schema and loader), and
   the pages hand it `ncvaEvents()` and `getVarsityClubAffiliations()` with `getJvClubAffiliations()`, the ties
   `/clubs/<slug>` names players by. The helper that reads a row id out of a roster address is not beside `rosterSource`:
   `club-rosters.ts` is the comparison, 800 lines no page loads, and `src/ingest/sources/tm2sign/`, where `rosterTeamId` was, is
   build-only (`tests/architecture/build-only-boundary.test.ts`), so the one reader is now a leaf with no import,
   `src/domain/clubs/tm2-roster-address.ts`; `moved-ties.ts` and `rosterSource` (which had `TM2_TEAM`, now gone) call it, and
   `tm2sign.ts` re-exports it. The event is told by the tie's `sourceDate`, which a `league-roster` source gives as the
   league's club season ("2025-26"; every committed one has it): a row id is looked up in the files of that season, in all
   files when a source gives none. The result per player is her `ClubTeamLink`s (the event's key, the season, the team's
   slug and club slug, the tie's club and whether the two agree, the tie's currency, the row cited; newest season first,
   then current, unknown, past), per team its players in playerId order, `tiedTeams` (every team with a tied player, with
   the clubs of its ties), `clubEvents(clubSlug)` (the second level, from the teams' `clubSlug` alone), every citation
   with what became of it, and `unread`: every `league-roster` source no row id can be read from (none today: all 540 are
   TM2Sign roster addresses, and a test holds it at none, over every membership of the file and not only the ties the pages
   show). A link names no event on purpose: the page is one per club, season and team slug, so a code in two events of one
   season is one team. A season with no file (the 2027 league, a 2024 roster) is `no-event` and no error. The plan's
   "510 of 511 citations are of a kept roster" counted the kept copy's rosters, which hold the 13s. The event file keeps the
   13s of the 2026 league too (the archive entry's `ages` 13 to 18), decided in the plan's review of 2026-12-12: 20 current
   ties (20 players, class of 2030) cite last season's 13s rows, which are this season's freshmen, and could never resolve
   with the 14s to 18s alone. That departs from "Age groups: 14s to 18s" (owner, 2026-12-06) for the archive season only,
   and the owner can reverse it by changing that entry's ages (the 20 ties then link nothing and the check fails until a person
   says what to do). The check is `tests/domain/clubs/club-teams.test.ts`, written for the file with the 13s. Every citation of a season that has a file
   must resolve to a team of it at the tie's club (the tie's club slug is the team's `clubSlug`), with no exemption for an age
   group, and the test reads the ties and the event files only, never the kept roster copy, which a weekly bot re-commits
   without running the suite. A row of event 2136 missing from the file is caught by the source's season, which the file
   alone cannot tell from a 2027 row. Every league-roster source's `sourceDate` is held to the club-season form
   (`YYYY-YY`, the second year the first plus one; `src/domain/clubs/clubs-schema.ts`, `isClubSeason`, now also a load rule of
   `AffiliationSourceSchema`: no sport's committed data used another form, soccer's and basketball's are `2025-26`,
   `2026-27` or null), so a typo cannot read as a season with no file, and a citation with no file must be of a season
   with none. A player has one link per team of an event and season (the strongest status, that tie's club, the lowest row
   cited). The test pins invariants and no counts, since a person adds ties every week and a weekly commit of the copy moves
   numbers; the counts are here, dated. It also holds that no player's current ties cite two teams of one event (an
   exception is a line in the test, by decision), that every row of every team in the committed file finds its team,
   TuoCo's two teams (257024, 257026) and the five 18s teams of three rows, and that the module imports no data file and
   no build-only module. Measured on 2026-12-12 on the file without the 13s (the 736 memberships of `clubs.json`; 735 are ties of a player on this
   season's rosters, the ones the pages read): the memberships cite 511 league rosters, 492 current ties of the 2025-26
   league (all cite 147 rows; 472 resolved to 137 teams and 20 cited 10 rows of the 13s, which the file then lacked), 14
   current ties of the 2026-27 league (6 rosters; no file), 4 past ties of the 2025-26 league (resolved) and 1 past tie of
   2023-24 (no file). 476 citations resolved, 15 had no file, 20 were not in the file, none disagreed on club, and no
   player's current ties cite two teams of the event. **On the file with the 13s (confirmed the same day, with the command below): all 492 current ties of the 2025-26
   league resolve, to 147 teams**; the memberships' counts are `citations` 511 = `team` 496 + `noEvent` 15 + `notInFile` 0,
   `disagree` 0, `currentPlayers` 492 and `teams` 147. Every team a tie cites has a club record in the file, so none is without an address.
   Counted again after the recruiting round of 2026-12-12 merged (805 memberships): `citations` 540 = `team` 503 +
   `noEvent` 37 + `notInFile` 0, `disagree` 0, `currentPlayers` 469 and `teams` 147.

   ```
   pnpm -s exec tsx -e "import fs from 'node:fs'; import { readNcvaEvents } from './src/store/club-season/ncva'; import { joinClubTeams } from './src/domain/clubs/club-teams'; const m = JSON.parse(fs.readFileSync('data/volleyball/clubs.json', 'utf8')).memberships; const j = joinClubTeams(readNcvaEvents('.'), m); const n = (k: string) => j.citations.filter((c) => c.result.kind === k).length; const cur = j.citations.filter((c) => c.status === 'current' && c.result.kind === 'team'); console.log({ citations: j.citations.length, team: n('team'), noEvent: n('no-event'), notInFile: n('not-in-file'), disagree: j.citations.filter((c) => c.result.kind === 'team' && !c.result.clubAgrees).length, currentPlayers: new Set(cur.map((c) => c.playerId)).size, teams: j.tiedTeams.length })"
   ```
5. *The club season's pages*, behind `clubLeague`, in two pull requests (split on 2026-12-06), each with its
   prerender expectations, sitemap entries, copy-rule exemptions and budgets:

   5a. An age group (`/club-season/<season>/<key>/<age group>`) and a team's season
   (`/clubs/<slug>/<season>/<team>`), built on the 2026 league; the event files kept out of the Worker, by the
   loader item 3 proved; the smoke and axe scripts taught the volleyball build's club pages and run on it in ci.
   **Done, 2026-12-12** (DESIGN §41; README, "Live routes" and "Girls volleyball"), with these departures:
   - The rounds are pages of their own, `/club-season/<season>/<key>/<age group>/<round>` (44 for 2025-26), and the age
     group page holds the standings and a link per round. One page per age group would be 92,187 to 443,288 B of HTML
     gzip (level 6; the 14s 7.57 MB before compression), up to 3.7 × `schedule`'s baseline, past the 2.0 × line, which
     is the largest any page has (DESIGN §41.2).
   - A round whose results are not public has no page; the age group page lists it with a note. None is hidden in 2136.
   - A bare-number age group is titled with an s ("14s"); its address word is the number (`/14`).
   - A pool's finish is shown only where a later seat's tracking label states it and the pool is complete. The
     standings' per-round finishes are shown in the standings table, as given.
   - No city: the file's sites have none, and no sourced table gives one. The court and the site's name are shown.
   - The stamp is plain text with no link to the source.
   - The hub's league entry is one section per league with a link per age group; item 5b replaces it.
   - CI's sport job's timeout is raised from 20 to 30 minutes for the volleyball Worker's smoke and axe steps.
   - The smoke and axe scripts' branches for builds other than field hockey were run on the volleyball build only.
     The local axe run used axe-core 4.14 with the system Chrome; CI pins 4.13.
   - The join (`src/domain/clubs/club-teams.ts`), the fetch script and the schema are unchanged.

   Measured on 2026-12-12 at `SCVAL_BUILD_AT=2026-12-12T12:00:00Z`, against the commit before:
   - Volleyball: `assert:prerender` 1,971 → 2,444 pages (7 age groups, 44 rounds, 422 team seasons; all 473 hold their
     data), "Generating static pages" 3,859 → 4,332. The largest pages, HTML gzip level 9: age group 36,080 B (line
     0.4 × schedule, 48,178 B), round 65,099 B (0.7 ×, 84,311 B), team 20,436 B (0.2 ×, 24,089 B). First-load JS of the
     three routes 470.4 KB, the hub's. The Worker 2,859,357 → 2,879,174 B, under its line of 3,166,451 B; its bundle
     holds none of the event file's strings. Build time 2 m 50 s before, 1 m 24 s to 2 m 30 s over five runs
     after, on a machine shared with other builds (its noise is larger than the change).
   - Field hockey and soccer, each built before and after: the same pages (field hockey 2,364 by `assert:prerender`,
     4,112 generated; soccer 2,112 and 4,086), and every page, RSC payload, stylesheet and client chunk byte for byte
     the same once the random build id is taken out. Only server modules differ: the three new routes' (no params:
     404s), the sitemap's and the hub's (their code reads the league; they print the same), and those of `/`,
     `/game/[id]` and `/jv/game/[id]`, whose server bundles changed without changing what they print. Field
     hockey's smoke (`next start`) and axe (264 page loads, 0 serious or critical) pass before and after; the smoke
     run gains the league's 404 lines.
   - The volleyball Worker under `workerd`: the smoke run passes (every page of the sitemap, the league's samples,
     their 404s) and axe finds 0 serious or critical issues over 128 page loads of 26 routes, 5 of them league pages. The team
     pages' former-slug redirects are checked by the script but none exists in the 2026 file.

   **Corrected after review, 2026-12-12.**
   - A seat of a public round whose source is in a hidden round now names only that round ("From Round 1"), never
     its place or outcome; a hidden round's whole schedule stays off the pages (DESIGN §41.3).
   - A team has one page a season, with a section per event when it is in two; its players are the union over them.
   - A pool's finish prints only as a whole order of its teams: 11 complete pools of the 2026 file, whose later seats'
     labels are crossed or partial at the source, print none (DATA-SOURCES §1.18).
   - A team with no match says it is on the NCVA's team list with no match; a page's description names only what the
     page has; two club-mates of one name are told apart by their codes in the title and h1; the age group and team
     pages share one wording for standings not yet published; with the event's flag off, a team page says its
     matches, standing and schedule are not shown.
   - Of two same-named rounds the first keeps the bare address; a renamed age group or round still moves with no
     redirect (DESIGN §41.1).
   - The Worker scan reads every label shape (688 of the 9,934 were missed) and logs the number it searched.
   - Tests: a pool with unequal records and seats out of seed order; each pool's W and L against its matches'
     winners; a hidden round over the real file; two events in one season; teams with no match.
   - A set with a side over 99 points (18 sets on 18 matches, typed so at the source) prints "score mistyped at the
     source" in place of its points; the result, the sets count and the other sets stay (DESIGN §41.3).
   - *A match's day on a round of two days* (found in the pull request's review): a round page gave each match its time
     only, so in a round played over a weekend a reader could not tell the day. Each row of such a round now says its day.

   From the pull request's automated review (13 findings, each checked against the code; all real, but only the
   description count shows in the committed file: the other 12 need a state it does not reach yet, such as a second
   event, results held back, or a first snapshot, which the tests now build by reshaping it):
   - The prerender gate's team check expected "0 matches" on a page whose matches are held back (the event's flag off,
     or every match of the team in a hidden round); it now expects the page's "Not shown:" note there (DESIGN §41.5).
   - An age group's description counts the matches with a result (the 13s and 14s have 6 public matches with none).
   - Two teams of one club and season with one name, under two codes in two events, are told apart on both pages.
   - A complete pool whose matches seat fewer teams than it declares prints no finish (none in the 2026 file).
   - A team page's description says it has its standing whenever an event gives one, even with every match held back.
   - The gate expects a team page once a season, not once an event; the smoke samples take the chosen age group's
     own event.
   - Two age groups whose names slug alike get two addresses, by the rounds' rule; a later round whose name slugs to
     an earlier round's suffixed word takes another (DESIGN §41.1).
   - A team has a page only when its club slug names a club record, one check for every producer of a team address;
     a data test holds every event file's club slugs to the clubs file (all 48 of 2026 have a record).
   - A player with ties at two clubs both citing the team is one row with every tie's sources and the strongest tie's
     status, in item 4's order (none in the 2026 data).
   - Two data tests no longer fail on a first snapshot or a league seeded directly; the data tests also run over the
     archive reshaped to those two states.
   - From its second pass (6 findings, all real, none showing in the committed file): a tie adds its status and
     sources to a team's page only where the join read its roster as that team, by the source's own season, not by
     the row id alone; the finish test's own rule counts the pool's declared teams; the page test reads players by
     the team's season; DESIGN and README say what a source's label, the axe samples and a JV player's link are.

   5b. A day of play (`/club-season/<season>/day/<date>`), the follow list (and /about's count of what the
   browser stores) and the hub's league blocks.
   **Done, 2026-12-12** (DESIGN §41.7 to §41.10; README, "Live routes" and "Following club teams"), with these
   departures, each the builder's own decision for the owner to confirm unless it says otherwise:
   - One page for every day of a season, not one per event: when two events play on one day, the page has a section
     for each. The archived season has one event, so the committed pages show one section; two events on one day are
     held by `tests/site/features/club-season/club-hub.test.ts` on files built in memory.
   - A day listed in `event.dates` with no match has no page: the 2026 file lists 22 days and 20 have matches (Feb 28
     and Mar 1 have none). The hub's block names them in a sentence.
   - A day page lists the matches with a team that has a club record in either seat; the others' count is stated on
     the page. The 2026 days hold 178 of 212 matches (the first) to 535 of 593 (the busiest, May 9; the last, May 10,
     holds 427 of 476, and Feb 7 522 of 594); the page says where the rest are (the age groups' pages and their
     rounds'). Within a day: age group, site by name, time.
   - The follow list is the festival's pattern with modules of its own (`scvalfh.clubTeams`, `data-club-follow`,
     `src/site/features/club-season/follow/`), so no festival file changed. Its control is on the team page only. The day
     page's "Teams you follow" and stars are in the HTML, hidden, and shown by CSS for a followed team. The limit is 40,
     the festival's. A head script (491 B) is on every volleyball page.
   - /about counts five stored things in volleyball's build (field hockey's six and the other builds' four are
     unchanged), and says so with ", and the club teams you follow".
   - Withheld results follow 5a's rules: a day whose matches are all in hidden rounds, or any day with the event's flag
     off, is named nowhere (no page, no link, no count in the hub); a card has no place and gives a day only of a
     shown match; set points go through `pointsWords`; a team is one card a season, named by its page's title.
   - The hub's league blocks sit above the season calendar, so the hub's outline is High school season, Your teams, one
     block per league, Season calendar, Local clubs. 5a's section is gone. "Last season's final standings" is the
     finished state of the 2026 league's block (the top three of each age group, "Final standings"); no separate
     section exists while the archive is the only league.
   - The hub's league state is measured against the day the file was read (`fetchedAt`'s Pacific date), not the
     build's clock. No state shows "Live".
   - `hubLeagues` moved from `league-view.ts` to the new `hub-view.ts`; `TeamSeasonPage` is async (it imports the
     Follow button inside a branch the compiler folds, so other builds get no chunk); `TeamRef` gained `slug`.
     `src/site/prefs/local-store.ts` changed by its header comment only.
   - Budgets: a new line for the day page, 0.9 × `schedule` (the rule's 0.889, rounded up; the largest day is 88 % of
     it, a thin headroom), and one for the followed teams' page, 0.5 ×. No existing line moved.

   Corrected after review (the adversarial review of item 5b; each is a departure from what was first built, and each
   decision is the builder's or the reviewer's for the owner to confirm, none the owner's):
   - Builder: the day page's second sentence ("Not shown: N matches of rounds whose results the NCVA has not made
     public") is gone; it gave away that a hidden round plays that day and how many matches it holds.
   - Builder: a hub block whose later days are all withheld says neither "The league is finished" nor "Final standings"
     nor anything of days after (a "partial" state); a league with the flag on and no match posted no longer says the
     NCVA has not made its results public (2026-27 begins in that state).
   - Builder: every time-relative sentence of the hub says "when the scores were read", because the file is written only
     when a shown fact changes (item 8) and a page can be read days after the state it describes.
   - Reviewer's decision, to confirm: the 422 hidden cards left the home page for a page of their own,
     `/club-season/your-teams` (one address for the one list a browser keeps; `noindex`, not in the sitemap). The hub
     was 718,913 B raw and 58,158 B gzip (56.8 KB; RSC 32.7 KB) with them, against 5a's 145,903 B and 21.0 KB (RSC 11.9 KB); it
     keeps a sentence on how to follow and a link, shown once a team is followed, by CSS from the head script's stamp.
     The cost is one more page to open, which a reader who follows teams opens from the hub's link.
   - Builder: stored follow entries a build does not have are pruned on that page (they counted toward the 40 and kept
     the hub's empty sentence hidden for nothing), and a former slug is rewritten to the current one there.
   - Builder: the standings' scores read "1341.75 points"; the 2025-26 block says it is last season's under the page's
     "club season 2026-27"; the day page's "Teams you follow" is hidden until a team is followed; the Follow button is
     one element in both states, so focus is kept; the layout throws at build time for a build with both the festival
     and the club league, which would lose one head script.
   - Builder: the day-page and hub figures in DESIGN §41.7 to §41.10 were recounted from the file (the busiest day is
     535 of 593, not 594; the last, 427 of 476) and the section, which had been written twice, is one.
   - For the owner to see: team names come from the NCVA as given, and some carry a coach's name in the
     name the club chose ("VVA 17-Wiechmann"); with the cards on `/club-season/your-teams` and the day pages, they are
     now printed in more places than the team pages. Nothing here names a player, coach or official, and no name was
     changed.

   Corrected after a second review (2026-12-12; a second adversarial review of item 5b; each decision is the
   reviewer's or the builder's, made in review, none the owner's):
   - Builder: the hub hid its sentence on how to follow only in the documents. The stylesheet wrote the empty state's
     rule only beside cards, and the hub has none; it now writes it wherever the page has an empty state, so a followed
     team swaps the sentence for the "Your teams" link (the hub's sheet 78 → 142 B).
   - Builder: a league with a withheld round said "finished" (with "Final standings") when that round's matches fell on a
     day that also had shown matches, and "partial" when they had a day of their own, so the words depended on, and gave
     away, where a withheld round plays. Whether a round is withheld is public (the age group pages list every round); its
     days are not. The state is now told so whenever the event's results are public and any round is not shown, it is
     never "finished" then, every sentence says the NCVA had not made every round's results public and that only days
     with public results are named, the block names no listed day without a page, the first shown day is "First day with
     public results when read", and a league with some rounds withheld and nothing posted in the others says "no match of
     a round with public results had been posted" (the first version said "no round's results were public" of it, which
     was untrue).
   - Reviewer's decision: a follow is of one team in one season. A club gives its code to another group of players the
     next season, and the stored entry was the slug alone, so with a second season's file one stored slug revealed both
     seasons' cards (two cards with one React key), and last season's follow marked this season's team on the day pages
     and showed "Following" on its page. The stored entry, the `data-club-follow` stamp, the cards' and rows' attributes
     and the stylesheet's selectors are now `<season>/<slug>` (`2025-26/g16aaa1nc`), checked against one pattern in the
     head script and in `parseClubFollows`; pruning and the rewriting of a former slug work within a season. This departs
     from the plan's "its follow entry is that slug" by adding the season beside it. Nothing had shipped, so a stored
     bare slug is not migrated: it is dropped where it is read, throwing nothing. The followed teams' stylesheet grew from
     25,961 B to 34,401 B with it; the head script is 504 B in the page (491 B before).
   - Builder: a team whose `clubSlug` has no record in the clubs file has no team page, but the followed teams' page made
     it a card with no link and the day page counted it as a local team; the prerender gate's day check counted it too.
     All three now use the rule of every team address (`teamPath` with the club check); `dayIndex` takes the check as a
     parameter. No team of the committed files is in that state; the two files can drift.
   - Builder: a stored list that holds only teams the build has no page for showed the followed teams' page as a heading
     and nothing else until the pruning ran, and for good when the browser refused the write. The page now has a line,
     "None of the teams saved in this browser has a page on this site.", shown by its stylesheet for any stored list and
     hidden again by one selector per entry of the page's teams (17,915 B more of stylesheet; no `:has()`). The hub shows
     its "Your teams" link for such a list too.
   - Builder: a team page whose reader already follows 40 teams says so and now links "Your teams", which lists them and
     is the one page that drops the entries of teams the site no longer has.
   - Builder: the followed teams' page imported its pruning piece, a client component, statically; it now imports it in
     a branch folded on `SCVAL_SPORT`, as the team page does its Follow control. The route is what the hub is in the other
     builds: a static page that calls `notFound()`.
   - Builder: the comments in `src/site/prefs/local-store.ts` and the Privacy section said only a team page's Follow
     control writes the list; the pruning piece writes it too. /about now says, in volleyball's build, that opening "Your
     teams" removes the teams that no longer have a page here.
   - Builder: a card called the day the file was read "Next day of play when read"; the read may be in the middle of it,
     so it is now "Day of play when read". DESIGN §41.10 gave the followed teams' line as 60.2 KB where `assert:budgets`
     prints 58.8 KB for the same 60,222 B; every figure there and here is now the tool's (1,024 B to a KB), and §41.8 and
     §41.9 quote the followed teams' first stylesheet as one number, 25,961 B.
   - Tests added: the Follow control rendered in every state (one button, its names, storage unavailable, a refused
     write, the full list's link) and the pruning piece's gating, without a DOM (`FollowTeamView` and `pruneOnPage`, the
     two components' logic with no hook); a withheld round in four layouts with equal blocks and day pages; two
     in-memory seasons sharing codes; a club slug with no record, through the hub, the day page and the gate.
   - Measured from the components over the committed file, not built: the followed teams' stylesheet 25,961 → 52,316 B
     and its page body 13,458 → 15,054 B gzip; the largest day's stylesheet 32,260 → 42,740 B and its page body 31,926 →
     32,136 B gzip. A built page carries both twice, so the followed teams' page should be about 49,300 B gzip (48.1 KB)
     of its 58.8 KB line and the largest day about 96,000 B (93.8 KB) of its 105.9 KB. The builds are still to be run.

   **Corrected after the pull request's review (2026-12-12):**
   - A day page linked the age groups of its local matches only. An age group with public matches that day and no local
     team's match got no link, though its matches were in the count of the others, and an event with no local match
     that day got no link at all. The links now come from the day's public matches (`record.shown`), so a withheld
     round's matches give none; the listed matches are still the local ones. An event with no local match says where
     every match is, as the others do.
   - A day page took a team's follow aliases from the first event it played that day. A former slug can be one event's
     alone, so a team followed under another event's former slug had its card hidden and its name unstarred there. The
     aliases now come from every event of the season, as on the team's page and the followed teams' page.
   - The followed teams' page pruned the list it had rendered with and wrote that back, so a team followed in another
     tab between the render and the write was dropped. It now prunes the list as stored when it writes (the hook's
     `update`, which reads, checks and writes, and which Follow and Unfollow use too).
   - The followed teams' page printed one stamp, the oldest read of the event files, but chose each card's day against
     that team's own latest read. With two files read on different days, a card's "when read" meant a read the page
     did not name. Where the cards were read on more than one day, every card's label now says its own read ("Next
     day of play when read on Jan 5, 2027:"); cards all read on one day are unchanged, so the one-file build's page is
     too. (A second look at these fixes made it every card: naming the read on some cards and not on their neighbours
     left the neighbours to be misread.)
   - Tests added: a day whose one public match is not local, a day of withheld matches alone, and an age group whose
     one round is withheld beside one that is shown (the test files gained a second age group for it), for the links; the links
     counted for every day of the committed file from the JSON alone; a team followed under another event's former
     slug on a day page; a follow stored in another tab before the pruning writes, and storage unavailable at the
     write; two seasons' files read on different days on the followed teams' page.

   Measured on 2026-12-12 at `SCVAL_BUILD_AT=2026-12-12T12:00:00Z`, against item 5a as reviewed (the tree
   this item was built on, before items 6 and 7, and before the second review's corrections):
   - Volleyball: `assert:prerender` 2,444 → 2,465 pages (20 days and the followed teams' page, all with data),
     "Generating static pages" 4,332 → 4,353, the sitemap 2,435 → 2,455 addresses. The largest day page, HTML gzip level 9:
     95,594 B (1,856,027 B before compression), under its line of 0.9 × schedule (105.9 KB); the smallest is 40,222 B. The
     hub's `/` HTML 21.0 → 23.6 KB and RSC 11.9 → 13.5 KB; the followed teams' page 46,052 B gzip (45.0 KB, under its line
     of 0.5 × schedule, 58.8 KB; 626,454 B raw).
     First-load JS: the hub and the league's pages 470.4 KB, the team page 473.2 KB, the followed teams' page 472.4 KB.
     The Worker 2,850.5 KB, under its line of 3,166,451 B; its bundle holds none of the event file's strings.
   - Field hockey and soccer, each built from this tree and from that tree: every HTML page, RSC payload, stylesheet and
     client chunk byte for byte the same once the random build id is taken out (0 differ, compared); 45 server modules
     differ and 11 files are new, the new routes' own (the followed teams' page is a 404 there). Earlier runs of this
     comparison were not identical twice: a null child in the root layout and another in the Privacy section changed the
     serialized payload of every page, and a test helper's variable written with a `!` before it made Tailwind emit one
     more rule in every build's stylesheet; each was fixed and the builds repeated. A review then found the same fault in
     two documents of this item (a class name written out with a `!` before it); they are reworded, and the stylesheet
     compiled from this tree is byte for byte the one compiled from that tree (102,874 B, same SHA-1).
   - The volleyball Worker under `workerd`: the smoke run passes (every address of the sitemap, the league's samples
     including the followed teams' page's `noindex` and its missing sitemap entry, the day pages, their 404s) and axe
     finds no issue over 152 page loads (one page at a time; the hub's link, the followed teams' page and a day page are
     loaded with a team followed and their reveals asserted). The axe run used axe-core 4.14 from the repository's pnpm
     store and the Chromium of this machine; CI pins 4.13.
6. *The club page.* `/clubs/<slug>` reworked and `/clubs` gaining each club's teams; the grouping of players by
   team (volleyball's build first; the rule is shared, so soccer and basketball take it in a pull request of their
   own in mid-season).
   **Done, 2026-12-12** (DESIGN §17.7; README, "Girls volleyball"), with these departures:
   - The switch is a flag of its own, `clubTeamGroups` (`SPORT_FEATURES`, `HAS_CLUB_TEAM_GROUPS`), on in volleyball's
     build only, so soccer and basketball turn it on in one line, and item 7's summary can follow it. The rule is
     `groupByTeam` (`src/domain/clubs/club-team-groups.ts`), pure over the page's rows and each team's list of rows, with no
     event file; volleyball feeds it each team's `teamSeasonPlayers`, the list the team's page prints, so the two pages
     list the same players by one function. `src/domain/clubs/club-teams.ts` is unchanged; of
     `src/site/features/club-season/league-view.ts` only `teamTitle` is exported, so the club page names a team as its page does.
   - The two-thirds share is counted over the rows with a current listing (all rows when none is current), as the
     plan's table counts. A club that falls short shows its teams with their counts and its players as before. On the
     2025-26 file it groups 24 clubs, not the table's 32: the table counted teams as the ties name them, and a club page's
     teams are the event file's. Of the 24 league clubs not grouped, 22 have no row on a team; the rule decides two,
     White Stone (5 of its 9 current rows on a team) and Sand City (3 of 5), whose players are listed as before.
   - A past listing that cites a 2025-26 team is listed under that team, as the team's page lists it: the section is
     headed "2025-26 teams", so the season is said. A listing citing a roster of a season with no file (36 rows cite one
     of 10 rosters of the 2026-27 league; one a 2023-24 roster) has no team to list her under and stays under "No team
     page" in a full row until that file exists.
   - The rows not under a team are headed "No team page", not the plan's "No team named": 155 of the 233 print the
     team their tie names ("Academy West 18 National", a 2026-27 roster's team, a club's own list), which has no page
     here, so "No team named" would be untrue of them. "Yet" is left out: a row of an earlier club will get no page.
   - One section a season, each team once in it, linking its one page, however many of the season's events it is in
     (as item 5a's team pages); a season of two events names both in its meta and each team's events on its line. Its
     age group strip is by the age group's name, linking the first event's age group page that has it.
   - A team's line gives its standing in each age group of its with published standings, as its page words it ("Place
     15 of 55", "18/17 League: place 66 of 128", "No place given", "Not in the NCVA’s standings"; a team with two rows in
     one age group gets a line for each, by the name the row is entered under), and its count of tracked players. Its
     next day of play is the first day its page lists on or after the build's day, so never a day of a round or an event
     whose results are not public, and none for the archived season. It sits under its first row's age group; age
     groups run by the oldest age they hold, then the file's order of its age groups; teams by name within one.
   - "Teams and programs" is not cut. The feed gives last season's teams and the clubs' rows are this season's, from 9s
     to 18s and of other leagues and tiers, with their tryouts and dates, so no row is wholly a list the feed gives.
     Which rows to drop once the 2026-27 file holds the club's teams is for a person to mark; `clubs.json` has no field
     for it.
   - `/clubs` gives each club a count of teams a season ("49 teams in the NCVA Girls Power League 2025-26"), not the
     teams; a club in the line of clubs with no tied player carries it in brackets. The clubs with no record are
     counted in one note a season: 49 for the 2025-26 file (the plan's 56 are the 2027 league's).
   - `assert:budgets` gains volleyball lines for `/clubs` (0.2 × `schedule`) and the largest club page (0.4 ×); the
     pages had none.
   - `checkLeaguePages` holds every club page of a club with a team in a file to the stamp and a link to each team; smoke
     and axe sample the club with the most teams and a club with teams and no tracked player.
   - The pages add no name of a coach, official or staff member. A team's name is printed as the NCVA gives it, and
     many hold a coach's first name ("Red Rock 18 Katie - Redwood City"); the team pages print the same names.

   **Corrected after review, 2026-12-12.**
   - A team's next day of play comes from the days its page lists (`teamSeason`), so a round whose results are not
     public, or an event whose results are not, gives none; places come from the standings the file holds, which it
     holds for neither (DESIGN §41.3). Tested over copies of the real file with a round hidden and the event's flag off.
   - One section a season, each team once in it with its page's players (`teamSeasonPlayers`, the union over the
     season's events), counts and the description not doubled; tested with the file registered as two events.
   - Twin names are told apart by the team page's own title rule (`teamTitle`, exported): Danville's two "Danville 13
     Mikey" print with their codes.
   - A team's line prints every standing its page gives, a line a row, "No place given" and "Not in the NCVA’s
     standings" included (they were dropped); the description says the teams are listed, each linking its page, not
     "with their places" (two teams have none).
   - Age groups of one oldest age run in the file's order of its age groups, not the teams' order; "N are listed
     above, each under the team …".
   - The heading over the rows with no team is "No team page" (it was the plan's "No team named", untrue of the 155
     rows that print a team); a test holds that no row under it links a team page or is on a team's list.
   - The counts and sizes in this note, README and DESIGN §17.7 recounted on the tree after main's 805 memberships; the
     largest club page's budget line set by §24.6's rule from its size (0.4 ×, was 0.3 ×).
   - Tests: places, next days (on a day of play, before and after), the order of age groups and teams, each row printed
     once on the page (full rows counted in the HTML), the "listed above" count, each club's own /clubs entry and the
     note's counts, all against the file or the team page rather than the view; every mutant the review listed now
     fails a test.

   Measured on 2026-12-12 at `SCVAL_BUILD_AT=2026-12-12T12:00:00Z`, on main's `clubs.json` (805 memberships):
   - Counts on the 2025-26 file: 48 of the 67 clubs have league teams, 422 teams listed (147 with a tracked player); 24
     clubs have their players grouped; of the 803 rows the club pages list, 494 are under a team and 309 in full rows
     (233 of them at grouped clubs, under "No team page"; 22 at the league clubs not grouped; 54 at clubs with no team).
   - HTML gzip (level 9): `/clubs` 20,695 B (line 24,089 B); the largest club page 33,696 B (MVVC; Academy 30,847 B;
     line 48,178 B). Before item 6, on the earlier `clubs.json` (736 memberships): `/clubs` 19,559 B, the largest club
     page 36,382 B (Vision, every player in a full row). `assert:prerender` 2,444 pages (521 league pages hold their data, 48 of them club pages).
7. *The links from the school's side.* The roster row, `/recruiting`, and the summary above a roster's footnote
   (on in volleyball's build; the other builds with the recruiting pages take it with the grouping).
   **Done, 2026-12-12** (DESIGN §17.4 and §17.8; README, "Girls volleyball"), with these departures:
   - The switch is item 6's `clubTeamGroups`, not one of its own: the plan says the other builds "take it with the
     grouping", and one line then turns on the club page's grouping, the team links and the summary together. The links
     also need the event files (`clubLeague`), so a build with the switch on and no file links nothing. With the switch off
     and the files present (tested) nothing is rendered.
   - The link follows the club's link, in brackets, and says its season in its text: "Vision (2025-26: Vision 17 Blue)"
     (the brackets are plain text outside the link), read to a screen reader as "Storey Lewis’s club team in 2025-26:
     Vision 17 Blue". It is never worded as her team,
     her current team or this season's. The season-heading words are item 6's ("2025-26 teams"); the season is in the
     link itself because a roster row has no heading to carry it.
   - The tie is looked up through the join's citations (`CitationOutcome`), not `byPlayer`: `byPlayer` keeps one tie per
     team per player, so a player with ties to two clubs that cite one team would lose the agreeing tie's link. The
     committed data has no such player (the test holds the two equal), so the choice changes no page today. A link is
     given only when the cited team's `clubSlug` is the tie's club (`clubAgrees`) and `teamPath` gives an address, which is
     exactly `teamParams`; a team with another club's record or none has no link (tested by altering the file in memory),
     and the tie's club line is what it was.
   - A tie of any status that cites a team gets the link: an "Earlier club" entry may carry last season's team, which the
     season in the text and the entry's own label say. (24 of the 386 rows' links are on past ties, none on a listed one.)
   - Roster rows and JV rows both carry links (the club line is one component); only the varsity roster has the summary,
     since the JV list is its own section with its own footnote.
   - The summary ("Players by club team", an h3 in a `section` of its own) counts each player once on every line she is on;
     its groups are "2025-26 teams", newest season first, then "Clubs with no team page", whose lines are the clubs of
     players with a current tie and no linked team, each linking the club's page: the plan says "each linking the club's
     page, or the team's where there is one". The plan's "No team named" is not used: 70 of the 71 players under that group
     in the first build named a team in their tie's own free-text field, or cited a 2026-27 roster, so it was untrue of
     them; the free-text team is never matched by name and so is not made a team line, but it is not denied either. A
     listed or earlier tie with no team makes no line: it says nothing about where she plays. A player with ties to two
     clubs is on a line of each. A summary with no team line is not printed (a school with no tied player, a roster whose
     ties name no team of a file, a build with the switch off). The counts are of the rows' own club lines, so they equal
     the rows' links by construction, and a test recomputes them from the join.
   - The summary follows the roster's legend, not precedes it (the plan says "above the footnote"): the legend explains the
     list's marks and belongs directly under it, and a heading between them would put the legend, the Recruiting link and
     the coaches under "Players by club team". The summary is a `section` with `aria-labelledby`, so nothing but the
     summary is under its heading.
   - A team is worded as its page titles it: the rule (the code, or the row id, added when a club-mate of the season has
     the name, in any event of the season) is one function, `teamTitleAmong` (src/domain/club-season/club-season.ts), which the
     team's page (`teamTitle`, src/site/features/club-season/league-view.ts) and `school-club-teams.ts` both call; it is in
     `lib` because `school-club-teams.ts` cannot import the page's view module (that imports it). None of the 386
     linked teams is a twin today.
   - One link per team a season, whatever the event (the key is the page's address); tested with two events of one season.
   - `/recruiting` has no summary (the plan asks for the summary on the team page); its rows carry the links.
   - Item 6's join cache in `league-view.ts` is private and `league-view` imports `club-view`, which now imports the
     links, so `src/site/shared/players/school-club-teams.ts` builds its own join over the same ties: two joins in a build, each
     a few milliseconds.

   Measured on 2026-12-12 on the tree as committed (805 memberships), `SCVAL_BUILD_AT=2026-12-12T12:00:00Z`:
   - 386 roster rows on 54 of the 60 school pages carry a team link (362 on current ties, 24 on past, none on a listed
     one; no row has two, and the longest team name is 41 characters), 116 JV rows on 23 pages, 502 of `/recruiting`'s 828
     rows; 54 pages carry a summary, with 332 team lines and 61 "Clubs with no team page" lines (71 players, 70 of whom name a team in their tie's own free-text field and 17 cite a 2026-27 roster).
   - HTML gzip (level 9), against the commit before item 7: the largest school page 47,061 B (St. Ignatius) → 48,451 B (Los
     Altos, 46,543 B before; the budget's line is 56.7 KB, 6.0 × `teams`), 58 of the 60 school pages grew; `/recruiting` 151,595
     → 172,265 B (+13.6%; first built at 176,996 B, before the brackets left the link). It now has a line (below).
   - The soccer build, built before and after: all 2,115 HTML files, every RSC payload, segment and meta file (19,217 of
     19,267 files under `.next/server/app`) are byte for byte the same once the build id is taken out, and the 34 client
     chunks, stylesheets and media files have the same content-hashed names; the 50 that differ are server modules (`page.js`
     and their `.nft.json`, 24 routes' and the sitemap's) whose bundles changed without changing what they print.
   - The volleyball Worker: gzip 2,841.1 KB against its 3,092.2 KB line; its bundle holds none of the event files' strings;
     the smoke run passes, and axe over the 28 routes (136 page loads) finds 0 serious or critical issues, and over
     `/teams/los-altos`, `/teams/st-ignatius`, `/teams/los-gatos` and `/recruiting` (96 page loads, run against the Worker),
     the pages that carry the links and the summary, 0.

   **Corrected after review, 2026-12-12.**
   - "No team named" was untrue of 70 of the 71 players under it (they name a team in their tie, 17 cite a 2026-27 roster):
     the group is now "Clubs with no team page", true of every player under it; the note's quotation of the plan is
     corrected. (tests/domain/clubs/club-team-summary.test.ts, "puts a current tie with no team under “Clubs with no team page”".)
   - The club link's hover title (the tie's free-text team) is dropped beside a team link, which says its own season; 153
     varsity ties' free-text team differed from the linked team's name. Kept where there is no team link.
     (tests/site/shared/players/school-club-teams.test.ts, "reads each club line…"; mutant `hover-title-kept`.)
   - Four surviving mutants are killed: the accessible name is now computed (aria-hidden dropped, sr-only kept), a tie with
     two seasons' teams is tested for order, the summary's own use of the switch is tested with the links forced on, and the
     text around each team link (brackets, commas, the dot between groups) is held to a string built from the groups.
   - The accessible name is "…’s club team in 2025-26: Vision 17 Blue" (the brackets are outside the link and plain text),
     in DESIGN §17.4 and here; DESIGN §17.4 no longer describes a footnote about clubs that no component prints (the roster
     ends with its legend and a "Recruiting" link; `hasClubs` and `hasListedClub` in roster-view.ts are read only by tests
     and left alone).
   - The copy of the title rule the first version held is gone: the page and the school's side call one function
     (`teamTitleAmong`), and a test holds a linked team's words to it across every event of the season.
   - The summary is a `section` after the legend, so the legend stays under its list and nothing but the summary is under
     the h3 (the plan says "above the footnote"; the legend is the list's key).
   - The brackets left the link (about 300 B raw a link saved); `/recruiting` has a budget line, 1.7 × `schedule` (204,755 B
     against 172,265 B measured, by DESIGN §24.6's rule); the comment on `SummaryLine.label` is true again.

8. *Launch.* The 2027 event in the registry (`ncva-power-league-2026-27.json`), `update-data-ncva.yml` with its two fixed
   daily lines, its own concurrency group and retried push, a file written only when a shown fact changed, the scope
   and "not affiliated" text, README, DESIGN's new section and §1.18 brought up to what was
   built. The tournaments follow it, from January ("Order of work", step 5), the first bringing the day read, the
   frequent lines from listed days, "Live" inside their windows, the retried push in `update-data-sport.yml` and
   commits only on a shown change (option 2 under "Reviewed").
   **Done, 2026-12-12** (DESIGN §42; README, "The NCVA league refresh"; DATA-SOURCES §1.18, "The refresh"), with these
   departures (each decided in building item 8):
   - Event 2585's results were not public on 2026-12-12 (one request that day: its flag still off), so no
     `ncva-power-league-2026-27.json` is committed. The registry holds the entry with no file: a `current` entry may have
     none and the loader skips it, an `archive` entry's missing file still fails the build.
   - `pnpm fetch-ncva` with no `--event` reads the `current` entries only; the archive is read only when named.
   - A flag on with no 14s to 18s age group listed, with no file committed, writes nothing and opens the issue
     (`no-age-groups`) instead of failing.
   - The fetch writes a `--status` file (ids, outcomes, counts), and the workflow decides from it, never from the
     log, which holds the source's names.
   - "Until May 23" is a job, not a note: a run starts only before 2027-05-24T12:00:00Z, so May 24's 07:20 UTC run
     (the night read of May 23) is the last, and the month field runs December to May.
   - The gate before a commit is the whole suite, as item 2b's, and again after a rebase that moved the base.
   - A failed or refused fetch, or a held file, ends the run green with the one issue, "NCVA league refresh"; red only
     when no verdict was reached, the commit or the push failed, or the issue could not be written. The issue stays open
     while any public flag is off in the file as read.
   - The workflow runs only on the default branch, a manual run included; there is no repository-name guard for forks.
   - The scope sentence names no age group, and the description and the footer say where the club results come from.

   **Corrected after review** (2026-12-12, the adversarial review of item 8; rebased onto the reviewed 5a):
   - What the NCVA withdraws leaves the site on the next build. A flag turned off is committed and pushed even when the
     gate fails on it, before and after a rebase (the issue says the branch is red); the data tests run over the
     archive reshaped to its event flag off, to one round hidden and to an early file with its event flag off. With 5a
     under it, a flag-off 2026-27 file in each of the reviewer's five shapes passes every NCVA test file.
   - The issue opens only on a failure, a hold, a push gone wrong, a flag that turned off in this run, or a flag on with
     no age group; a round never public goes in the summary only. Its kind is a marker in its body: another kind
     comments (which notifies), the same kind edits, and an issue a person closed stays closed while its kind repeats.
     The departure above, "The issue stays open while any public flag is off in the file as read", is withdrawn.
   - **The gate is the whole suite and the volleyball build with ci's four checks** (`assert:prerender`,
     `assert:budgets`, `assert:copy`, `assert:text-runs`, under ci's commands and env), before the commit and again
     after a rebase that moved the base; a failure holds the file. This replaces the departure above, "The gate before
     a commit is the whole suite, as item 2b's". It is a departure from the plan, which named the suite alone, for the
     owner to confirm. Decision (mine, as reviewer of the plan): a pushed commit is the deploy and starts no ci run, so
     the build ci would have run is run before the push. Still not gated: the Worker build, the smoke test and axe; a
     failed deploy shows as the Workers Builds check on the commit (README).
   - One bound, `SUITE_TIMEOUT` (25 minutes; ci's test job has 20), for both suite runs, and `BUILD_TIMEOUT` (20
     minutes) for the build, each set once in the workflow; the step and job timeouts fit two gates, and a test ties
     them together. Item 2b's `update-data-sport.yml` keeps its own 10-minute bound (not touched here).
   - Every log printed to the run's log is between `::stop-commands::<token>` and `::<token>::` (a random token each
     time); the fetch strips control characters and line breaks from the names it logs, and its `::warning` names flags
     by id only.
   - `private` only when at least one event was read and every outcome is `private`; anything else unknown is `failed`
     with its reason.
   - The description promises no cadence and the scope note no "in full"; the footer's list has one "or"; /about gives
     the marks to "schools and clubs" on volleyball. Every other build's text and markup is byte for byte what it was
     before this item, pinned by `tests/site/features/about/club-scope-text.test.ts`.
   - A rebase conflict (a person committed the event file during the run) is not retried: nothing is pushed, with the
     reason. The `window` job has no permissions, and past the window each run warns and says so in its summary. The
     commit message says "a fact of the file changed" (the content key holds facts no page shows), and the file's time
     is the last change's (DESIGN §42.3).

   **Corrected after a second review (2026-12-12)** (the second adversarial review of item 8):
   - Only the withdrawal itself skips the gate. This narrows the first list's "A flag turned off is committed and pushed
     even when the gate fails on it", which let every other change of that read through ungated. The fetch writes, beside
     a file with a flag turned off, its withdrawal alone (`withdrawalOnly`: the committed file with only the newly
     withheld results and standings taken out, shaped by `withholdResults`, which the assembly now uses too). A whole
     read the gate passes is committed (`flag-off`); otherwise the withdrawal alone is gated, reported and committed
     whatever its gate says (`withdrawn`), and the rest waits for the next run's gate. The push falls back to it the same
     way after a failed re-gate. Each event file is decided from the `--status` file, and the exit code must agree with
     it, so another event's refusal no longer drops a withdrawal; a non-boolean flag still fails the read.
   - The issue writes only an issue the workflow's own identity opened (`gh` 2.89 prints the bot's login as
     `app/github-actions`; `github-actions` and `github-actions[bot]` are taken too), reads the last kind marker, and
     breaks `<!--` in the reason before fencing it. `scripts/refresh/roster-check-issue.sh` got the same author filter.
   - A clear run marks a closed issue `clear` (an edit, no comment), so a kind that recurs after a clear run reopens it;
     a person's close still holds while the same kind repeats with no clear run between.
   - The push runs `pnpm install --frozen-lockfile` before its gate when the rebase changed `package.json` or
     `pnpm-lock.yaml`; a failed install holds the push.
   - The issue hears the push's gate after the rebase and the gate on the withdrawal alone, and says the branch may be
     red when a withdrawal went out past a failed one.
   - The push gates at most once a run (decided in review); a base that moves again after it holds the push, but for a
     withdrawal, which goes out alone with no further gate. The refresh step's timeout is 120 minutes (the fetch and two
     gates) and the push step's 65 (one install and one gate); the test ties them to that worst case. This replaces the
     first list's "the step and job timeouts fit two gates".
   - The fetch prints no workflow command; `scripts/refresh/ncva-refresh.sh` prints the one `::warning` for a flag turned off
     after the fetch's stopped log, from the status, ids and counts checked as digits. This replaces the first list's
     "its `::warning` names flags by id only" (that line was printed inside the stopped block and never processed).
     `runCli`'s `FAILED:` line carries source text and is safe only inside that block and the issue's fence.
   - The commit's day is the Pacific date five hours before the run, so the night read after Mar 14 (00:20 PDT) is dated
     the league day it follows.
   - README names the Worker build `pnpm build:cloudflare`, says the gate is the suite and the volleyball build with
     its four checks and not the typecheck, lint, Worker build, smoke or axe, and says that every 2026-27 file, the first
     included, waits until every 2026-27 citation in `clubs.json` resolves to a team at the tie's club.
   - The issue step sets `GH_REPO`, and a test holds every step that runs `gh` to it.
   - 2026-12-14: the gate's build is the volleyball Worker (`pnpm build:cloudflare`, the build Workers Builds deploys),
     with ci's four checks run on its prerender (`assert:vinext --cloudflare`, `assert:budgets --vinext`,
     `assert:copy --vinext`, `assert:text-runs --vinext`), as ci's volleyball job now runs them; the Worker build is no
     longer ungated. `BUILD_TIMEOUT` is 25 minutes, the refresh step's timeout 130 and the push step's 70. This replaces
     the lines above that name `next build`, `assert:prerender`, 20, 120 and 65.
   - Known and not changed: the refresh job holds `issues: write` and the persisted `contents: write` token through the
     install, the suite and the build, as the repository's other data workflows do, which pin actions the same way.
   - Known and not changed: past the season window every scheduled run is green with a warning and no issue, and there is
     no manual override input; the turnover is a person's edit of the registry and `NCVA_READ_BEFORE`.
   - Known and not changed: with issues turned off in the repository the issue step fails and each run is red; the data
     push comes first and is not affected.
   - Known and not changed: the tests' `gh` stand-in ignores `--search` and `--state` (the script's `--jq` does the
     selecting); it now keeps only the fields `--json` names, so a filter on a field the call does not ask for fails.
   - Not changed: a read the fetch refuses (a dropped score) while a flag also turned off commits nothing for that event,
     its withdrawal included, until a person reruns it; and a fetch that did not complete commits nothing, even for an
     event it finished before the error.

   **Corrected after the pull request's review (2026-12-12):**
   - The push never lays a withdrawal alone over a change made to its event file on the branch during the run. The
     withdrawal alone is built from the file as checked out, so when a rebase that applied cleanly brought in a commit
     to that file (one that hid another round, say), the fallback would have undone it. The push now holds (`held`,
     nothing pushed, the next run reads again) when a withdrawal's event file differs between the base the run started
     on and the base it is on.
   - Every step of the push's withdrawal alone is checked (the checkout, the removal, the copy, the staging), each file
     is put in place whole (a copy beside it, renamed over it), and nothing is amended unless all succeeded; a failure
     holds the push. Before, a failed step was ignored and a half-made commit could go out as `withdrawn`.
   - The refresh's withdrawal alone is checked the same way: an event file not put back, or a withdrawal alone not put
     in place, fails the run (`failed`, nothing committed), and the work tree is put back, leftover copies included.
     Before, the whole read could be committed as `withdrawn`. A withdrawal alone made whole is still committed whatever
     its gate says.
   - The issue writes the new kind's marker last: it reopens a closed issue, comments, then edits the body. Before, the
     body went first, so a failed reopen left a closed issue marked with the new kind (read next as a person's close:
     silence), and a failed comment left a marker that made every later run edit only. A comment can now be posted
     twice, when the edit after it fails.
   - A withdrawal alone whose own gate failed, then rebased, gated again and passed is `withdrawn`, not
     `withdrawn-ungated`: the tree pushed passed. With no passing re-gate after it, the failed gate stands.
   - The `push-held` headline names every reason a push is held (the gate or the install failed, the base moved again
     after the one gate, or a withdrawal alone could not go out); before, it said the gate failed, which was false for
     the other reasons.
   - The issue's line for the flags off says the read withheld their results and leaves the headline to say whether that
     reached the branch; before, it said the pages leave them out, also when nothing was pushed.
   - `pnpm fetch-ncva` refuses a `--status` or `--capture` inside the `--withdrawals` folder, before anything is read.
   - The commit's day is taken from the instant the `window` job judged (its output `now`, through env, checked again),
     not the commit step's clock, which can be past the date line after a long gate.
   - The workflow tests' cron check reads a wildcard hour as every hour; before, it read it as none and would have
     passed a schedule that collides. No workflow in the repository uses one.
   - The workflow's header, and DESIGN §42, say what a fork does: its scheduled runs are off by GitHub's default, but a
     manual run on its default branch runs and reads TM2Sign under this site's User-Agent. No repository-name guard is
     added (the departure above stands: a guard on the name would stop the refresh silently if the repository were
     renamed or transferred).
   - README's season turnover names the command for the event just archived, `pnpm fetch-ncva --event power-league
     --season archive`: a plain `pnpm fetch-ncva` reads only `current` entries, so it no longer reads that event.

   **Corrected after it was merged (2026-12-12; in item 5b's pull request):**
   - `pnpm fetch-ncva`'s refusal of a `--status` or `--capture` inside the `--withdrawals` folder works out where the
     write would land: the path is walked a name at a time and every link followed, whether or not its target exists
     yet. Before, a link whose target was not there was compared by its own path, so these passed and the file was then
     written inside the folder: a link outside the folder pointing into it, a link to the folder itself while the run
     had not made it yet, and a chain of links ending in it. A path through more than 40 links (a loop) is refused.
   - The axe pass lays out every date group before it measures (`scripts/checks/a11y-axe.mjs`). ci's volleyball job failed once
     on this item's pull request on `/schedule/scval`, a page it does not touch: axe measured the rows of date groups
     the browser had not laid out (`content-visibility: auto`) and read two links as overlapping. It showed about one
     load in twenty with the CPU slowed six times, and none of 96 with the groups laid out. The pages are unchanged.

   8b. *The volleyball Worker deploys from GitHub Actions* (2026-12-06; option 3 under "Reviewed"), before the
   Golden State Challenge (Jan 16): the NCVA refresh deploys after its push, a workflow deploys people's commits,
   one concurrency group building `main`'s tip, a stale run leaving the upload to the newer one; then the Worker's
   Workers Builds connection is turned off. Needs the owner's token, account id and build settings.

## Middle school girls soccer: the VAL (2026-11-21)

The owner asked for a middle school soccer site covering the Valley Athletic League's season (valleyal.org), girls,
both levels, with MaxPreps no longer forced to be the primary source. It is the fifth build (`SCVAL_SPORT=val-soccer`),
and the first whose games are not MaxPreps': none of the VAL's eleven middle schools is on MaxPreps.

- **The primary source is the build's choice.** `SportSeason` is a union on `primary` (`src/catalog/sports/shape.ts`): a
  `MaxprepsSportSeason` carries MaxPreps' season ids, a `TeamsidelineSportSeason` the league site's origin and its
  two levels' page ids. `src/catalog/sports/current-season.ts` derives the MaxPreps constants only for a MaxPreps season (`''` otherwise,
  read by no step that runs). The pipeline's first stage is `primary` (renamed from `maxpreps`): `src/ingest/pipeline/primary.ts`
  runs MaxPreps' steps 02-06 unchanged, or `src/ingest/pipeline/steps/teamsideline-step.ts`, which keeps one `teamsideline`
  claim a game (`src/ingest/claims/types.ts`) and starts the view from them. Every later stage reads what `primary` published,
  whatever the source. The high school builds' pipeline output is unchanged (the pipeline, claims and golden suites).
- **The sport is soccer itself** (`src/catalog/sports/val-soccer.ts` reuses `SOCCER`); what differs is league-shaped:
  `src/catalog/leagues/config/val-soccer/{val,sections}.ts` and `src/catalog/teams/registry/val-soccer/val.ts`.
- **Config that was high-school-only became optional.** A section may be `none` (no CIF section, `maxprepsSectionId`
  null); `CCS` and the snapshot's `playoffs` are null in a build with no CCS block (`requireCcs()` for code that runs only
  for a CCS league); a division may meet once (`meetings: 1`); a league tournament may have a fixed bracket
  (`semifinals: 'fixed'`), no play-in (`lastSpot: null`), no fixed final site (`finalSite: null`) and its own shootout note.
- **Levels and players.** `src/site/words/level-words.ts` names the two levels ('JV'/'varsity' in every high school
  build, '6th/7th'/'7th/8th' here); `SPORT_LISTS_PLAYERS` keeps every player surface (rosters, stats, player boards, the
  cross-sport registry) out of the build.
- **Pages.** /about is `src/site/features/about/LeagueSiteAbout.tsx`; /playoffs shows the league's own tournament; recruiting,
  clubs and the club calendar are off; /history/2025-26 marks the league unavailable (it publishes no past standings).
- **Deploy.** `update-data-val-soccer.yml` (Nov 21 - Feb 11), ci's `val-soccer` job, the deploy gate's matrix
  (`SITE_URL_VAL_SOCCER`), `scripts/vercel-ignore-build.sh` and the Worker name `scvalfh-val-soccer`, served at
  https://mssoccer.ncfh.net since 2026-11-21.

Not done yet: comparing the league's own table with the computed one; the boys' season (Season #4); a smoke and axe pass
on this build.

## Guards that must keep passing

- `tests/domain/snapshot/golden.test.ts` and `tests/domain/standings/golden-pipeline.test.ts`. They are byte equality on the standings
  copy and the pipeline output: fix the engine, never the golden.
- `tests/architecture/client-boundary.test.ts` and `tests/architecture/build-only-boundary.test.ts`. A sport module a client
  can reach must stay a leaf.
- `tests/architecture/legacy-imports.test.ts`. No deleted `src/catalog/sports/current-season` name may come back.
- `tests/architecture/sport-choices.test.ts`. Every choice among sports names every sport ("Choosing among sports" above).
- `tests/ingest/sources/maxpreps/requests.test.ts` and the si.com corpus fixtures, which hold exact URLs.
- `pnpm assert:prerender`, `assert:budgets` and `assert:copy` on the built site.
- First-load JS. Turbopack keeps a whole `as const` sport object once any of its fields is read,
  so client modules must not reach `lib/sports/` through a hot leaf. `src/catalog/sports/deciders` takes `TIME_ZONE`
  from `src/core/time-zone.ts`, not from `src/catalog/sports/current-season.ts`, for this reason. Reaching the sport definition
  through `src/catalog/sports/deciders` put `/teams` 190 B over its budget.
