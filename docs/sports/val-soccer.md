# Middle school girls soccer: the VAL

`SCVAL_SPORT=val-soccer` builds the Valley Athletic League's girls soccer site from `data/val-soccer/` (owner request,
2026-11-21). Its primary source is the league's own TeamSideline site (`src/catalog/sports/val-soccer.ts`: `primary:
'teamsideline'`), so `fetch-data` reads two pages and nothing else:

```bash
SCVAL_SPORT=val-soccer pnpm fetch-data      # data/val-soccer/snapshot.json from the 7th/8th grade page (one request)
SCVAL_SPORT=val-soccer pnpm fetch-jv        # data/val-soccer/jv.json from the 6th/7th grade page (one request)
SCVAL_SPORT=val-soccer pnpm build           # or pnpm build:vinext / build:cloudflare
SCVAL_SPORT=val-soccer pnpm assert:prerender   # and assert:budgets, assert:copy
```

How it differs from the high school builds:

- **The pipeline's primary stage reads the league's page** (`src/ingest/pipeline/primary.ts`, `src/ingest/pipeline/steps/teamsideline-step.ts`):
  the page is parsed whole (`src/ingest/sources/teamsideline/page.ts`), checked to be the configured program and level, and read
  as games (`src/ingest/sources/teamsideline/games.ts`) whose contest ids are `teamsideline:<schedule id>-<away>-at-<home>`
  (one meeting a pair, so a moved game keeps its id) and `teamsideline:<schedule id>-g<n>` for a playoff game. A game
  with no score is scheduled until its day has passed and "score not reported" after it (postponed when the league's
  comment says so), and its page says we will update when the league posts the score, never MaxPreps. A page
  that cannot be read, or is another program's or level's, freezes the league, which with one league aborts the run:
  the previous snapshot stays. si.com, cifsshome.org, the VNN calendars and the CCS are never read.
- **The league** (`src/catalog/leagues/config/val-soccer/val.ts`): one table of eleven, a single round robin (ten games each,
  `meetings: 1`), 3-1-0 points and the league's playoff seeding tiebreakers (VAL Soccer Rules 18 and T1-T3), and a
  six-team league tournament with byes for 1st and 2nd and a fixed bracket (`semifinals: 'fixed'`: 1st hosts the
  winner of 4th v 5th, 2nd the winner of 3rd v 6th), its final at a field still to be set (`finalSite: null`).
  The rules can leave two teams level on a seed. The page's own playoff games then say who holds it, and they stand
  over the table wherever the two differ (`src/domain/postseason/league-tournament.ts` `publishedSeeds`).
- **No section and no CCS**: the league's section is `none` (`src/catalog/leagues/config/val-soccer/sections.ts`),
  `CCS` is null and the snapshot's `playoffs` is null; /playoffs shows the league's own tournament.
- **The levels are grades** (`src/site/words/level-words.ts`): 7th/8th grade is the main level and 6th/7th grade
  the second, on the /jv pages, which print "6th/7th" wherever a high school build prints "JV".
- **No players**: the build lists no roster, player or player statistic (`SPORT_LISTS_PLAYERS`), and is never read
  into `data/players.json`. Its roster and stats files are placeholders with every team `pending`.
- **Its own About page** (`src/site/features/about/LeagueSiteAbout.tsx`): the sources, rules and playoffs as they are for this
  build, under the anchors the other pages link to.
- **Ids of our own**: a school's id is `val-<slug>`; Cupertino and Sunnyvale Middle School are `cupertino-ms` and
  `sunnyvale-ms`. The league publishes no school colors, so every badge has one neutral pair.
- **Mascot tiles from the schools' own sites**: the league publishes no logos and MaxPreps carries none of these
  schools, so each tile is the logo on the school's own site (`SOURCE_OVERRIDES` in scripts/season/fetch-mascots.ts, read
  2026-11-28; `SCVAL_SPORT=val-soccer pnpm fetch-mascots --only <slug>`). Sunnyvale Middle School's is the Spartan
  helmet cropped from its "sms spartans" lockup; Lawson's site has only a 191×74 "Lawson Lightning" wordmark. Until
  then the tiles were the schools' initials (`scripts/build-initials-tiles.ts` (gone), removed with its last school).

The offline corpus is `tests/fixtures/corpus/val-soccer-2026-11-21/`, and the parser's fixtures are three captured
pages under `tests/fixtures/teamsideline/`. `update-data-val-soccer.yml` refreshes the data twice a day from Nov 21 to
Feb 11. It is served at https://mssoccer.ncfh.net by the Worker `scvalfh-val-soccer` (since 2026-11-21). Not done
yet: comparing the league's own table with the computed one (it is read but not compared), and the boys' season (Season #4, Feb 22 - Mar 25, the same build with the boys' schedule ids).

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

Not done yet: comparing the league's own table with the computed one; the boys' season (Season #4).
