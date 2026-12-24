# One build per sport

# Multi-sport: what is shared, what is field hockey's, and the road to a second sport

The owner wants the site to cover more California high school sports, with basketball and soccer first.
This note records how the code divides between sports (an audit of every layer, 2026-11-04) and the
order of work. The first step, the sport seam in `src/catalog/sports/`, has landed, and so have a soccer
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

## The seam: `src/catalog/sports/`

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

- the fetchers: `src/catalog/teams/teams.ts`, `src/catalog/leagues/leagues.ts`, and in `src/ingest/sources/` the files `sblive.ts`,
  `cifss.ts`, `ccs.ts`, `vnn-ics.ts` and `http.ts`
- `scripts/season/fetch-prior-season.ts`
- the rating constants: `src/domain/ratings/ratings.ts` and `adjusted-scoring.ts`
- the player-stat lines: `src/domain/players/player-stats-schema.ts` and `note-stats.ts`
- the site's sport words in `src/site/metadata/site.ts`, `src/site/metadata/*`, the page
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
- **The pipeline machinery.** In `src/ingest/pipeline/`: `contract.ts`, `ledger.ts`, the transports, the
  corpus manifest, `read.ts` and the step order in `run.ts`. The MaxPreps clients already take a
  `sportSeasonId`.
- **The postseason shapes.** The `PostseasonConfig` kinds (ladder, league tournament, unbracketed,
  none, section playoffs), the live-bracket types and the round labels.
- **The UI primitives.**
  - In `src/site/ui/`: the form strip, monograms, score glyph, result, status and place chips,
    tags, empty states and berth meter.
  - The bracket drawing, the schedule lists, day navigation and timeline rail.
  - All of `src/site/prefs/`, and the top and bottom navigation.

## What is field hockey's (to separate, sport by sport)

- **League membership.** Each registry seed (`src/catalog/teams/registry/*.ts`) ties a school to one field hockey
  league and division, along with its `/field-hockey/` MaxPreps path, si.com team id and slug, and some
  aliases. SCVAL's field hockey divisions are not its basketball divisions.
- **Every league and postseason fact in `src/catalog/leagues/config/`.**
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
   - Split `Seed` into a sport-agnostic `School` (in `src/catalog/schools/`) and a per-sport team entry:
     league, division, coverage, si.com team, sport aliases.
   - `toTeam` joins the two into today's `Team`, so the snapshot does not change.
   - Store the MaxPreps school path and append `SPORT.maxpreps.slug` in `toTeam`.
   - Edit all 102 seeds and the seed fixtures (`tests/fixtures/seeds/*.json`) in the same PR.
3. **Per-sport folders.**
   - Move `src/catalog/leagues/config/` (minus the generic section fields), `src/catalog/teams/registry/` and the postseason
     instances under `src/catalog/sports/field-hockey/`.
   - Split `SectionConfig` into a generic section and a per-sport overlay.
   - Rename `holdsFieldHockeyChampionship`. Done as `holdsChampionship`, without a `schemaVersion` bump: a file
     under the old name is renamed on load (`renameChampionshipFlag`, `src/domain/snapshot/snapshot-migrate.ts`), and
     each sport's next refresh writes the new one.
4. **Per-sport data.**
   - Put each new sport's files under `data/<sport>/` behind a static import map
     (`src/catalog/sports/<sport>/bundled.ts`), because a Worker has no filesystem.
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

### Links between the sport sites

Each sport is its own site (`ncfh.net`, `soccer.ncfh.net`, `basketball.ncfh.net`, `volleyball.ncfh.net`), and each
links to the others (2026-11-16, owner's request):

- **The footer**, on every page: an "Other sports" row naming every other site by its program (`Girls Soccer`,
  `Boys Basketball`, …), from `src/catalog/sports/sites.ts` (`OTHER_SPORT_SITES`, `SPORT_SITE_ORIGINS`).
- **A team page**, in the rail before Elsewhere: an "Other sports" block linking the same school's team page on
  each other site whose registry holds the school (`src/catalog/schools/other-sports.ts`, which reads every sport's
  registry and matches on the MaxPreps school id). A school no other site covers (MCAL, the EAL, SoCal) gets no
  block; a field hockey PCAL school links its soccer and basketball pages (since 2026-11-25).

The origins are the production domains, not `SITE_URL`, so a preview or a local build links to the live sites.
A new sport or a new domain is one entry in `SPORT_SITE_ORIGINS`. Both blocks name other programs on purpose, so
`scripts/checks/assert-copy.ts` takes them out (`#site-sports`, `#other-sports`) before it holds a basketball or
volleyball page to its own sport's words.

## Guards that must keep passing

- `tests/domain/snapshot/golden.test.ts` and `tests/domain/standings/golden-pipeline.test.ts`. They are byte equality on the standings
  copy and the pipeline output: fix the engine, never the golden.
- `tests/architecture/client-boundary.test.ts` and `tests/architecture/build-only-boundary.test.ts`. A sport module a client
  can reach must stay a leaf.
- `tests/architecture/legacy-imports.test.ts`. No deleted `src/catalog/sports/current-season` name may come back.
- `tests/architecture/sport-choices.test.ts`. Every choice among sports names every sport ("Choosing among sports" above).
- `tests/ingest/sources/maxpreps-client.test.ts` and the si.com corpus fixtures, which hold exact URLs.
- `pnpm assert:prerender`, `assert:budgets` and `assert:copy` on the built site.
- First-load JS. Turbopack keeps a whole `as const` sport object once any of its fields is read,
  so client modules must not reach `src/catalog/sports/` through a hot leaf. `src/catalog/sports/deciders` takes `TIME_ZONE`
  from `src/core/time-zone.ts`, not from `src/catalog/sports/current-season.ts`, for this reason. Reaching the sport definition
  through `src/catalog/sports/deciders` put `/teams` 190 B over its budget.
