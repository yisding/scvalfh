# Runbook: the scheduled refreshes

## The cron

`.github/workflows/update-data.yml` runs `pnpm fetch-data` on a schedule, **only in season**: twice
a day through the season (cron `0 14 * 8-11 *` and `0 5 * 8-11 *` — 7:00 AM and 10:00 PM Pacific
during PDT), and **once a week** since 2026-11-21, with the season over (cron `0 14 * 8-11 6`, Saturday
6:00 AM Pacific; owner decision: one more run, Nov 28, then the window closes). The crons are restricted
to Aug-Nov so they rarely fire out of season; the cron's months are UTC, and the last in-window run,
Nov 28 6:00 AM Pacific, is still November in UTC. A new season restores the two daily crons. A fire
outside the window stops at the workflow's own `window` job, before the checkout, the install and the
tests; its `SEASON_START` and `SEASON_END` are held to the sections' windows by
`tests/operations/workflows/`. The season itself is bounded by the scripts' own Aug 1 - Nov 28 Pacific window guard
(`inSeasonWindow` in `src/ingest/pipeline/steps/window-step.ts`, over the sections' season windows in
`src/catalog/leagues/config/sections.ts`; `fetch-player-stats` imports the same function): a run outside it exits without
writing anything. Right after `fetch-data` it runs `pnpm fetch-player-stats` (all 102 teams; see
[Player stats](../people/player-stats.md#player-stats)) and then `pnpm fetch-jv` (see [JV games](../jv-and-freshman.md#jv-games)), each allowed to fail without
stopping the run. It runs the refresh tests (`tests/refresh`; see [Tests](../development.md#tests)) against what it just wrote; if they fail, it tests
again without this run's `data/field-hockey/jv.json`, then (keeping the new JV file) without this run's
`data/field-hockey/player-stats.json`, and only then without either, so a JV or stats file the tests refuse never
blocks the snapshot commit and never costs the other file's refresh (the job Summary says when a file
was restored). It then commits `data/field-hockey/snapshot.json` +
`data/field-hockey/snapshot.meta.json`, `data/field-hockey/player-stats.json` and `data/field-hockey/jv.json` **only where they changed**,
in one commit; `data/field-hockey/claims.json` goes with the snapshot, and when only the run's timestamp moved it is
reverted with it. The commit is what triggers
your hosting provider's rebuild — that's the entire point of the job, so it deliberately does not
carry `[skip ci]`. The job fails, and commits nothing, only on a run abort or when the refresh tests still
fails after this run's JV and stats files are restored; a frozen or partial
league still publishes (with its reasons on the site). After a successful run it opens or updates
one issue per official schedule revised upstream and one per league frozen in this run and the
previous one, never more than one open issue per title.

A manual **Run workflow** (`workflow_dispatch`) takes the same switches as inputs: `force` (run
outside the season window), `skip_sblive` (`--no-sblive`), `leagues` (`--leagues`) and
`accept_regression` (`--accept-regression`, for a finals drop you have checked is real).

For this to work on a deployed copy of this repo:
1. **Push the repo to GitHub** with Actions enabled.
2. Under **Settings → Actions → General → Workflow permissions**, select **"Read and write
   permissions"** (the job needs `contents: write` to commit the refreshed snapshot back to the
   branch — already declared in the workflow, but the repo-level default must allow it).
3. Connect your host (see [Deploy notes](../deployment.md#building-and-deploying)) to redeploy automatically on push to `main` — most
   static hosts do this without any extra configuration once the repo is linked.

## The festival refresh

`.github/workflows/update-data-festival.yml` keeps `/tournaments/festival/2026` (the 2026 National Hockey Festival, Nov 26-28, Naples,
Fla.) current while games are on: `pnpm fetch-festival` reads TourneyMachine into `data/field-hockey/festival.json`,
`tests/data/festival-file.test.ts`, `tests/ingest/sources/tourneymachine/` and `tests/store/tournaments/festival-clubs.test.ts` run on it, and the
file is committed (`data: refresh festival <day> · <finals> of <games> games final`) only when its content changed.
Games start on the hour and last 55 minutes, so it runs every 10 minutes from 12 to 62 minutes after each slot ends
(:07, :17, :27, :37, :47 and :57 past the next hour, UTC crons; each run stops after a ~30-byte version check when
nothing changed upstream) and once more 2 h 15 min after each day's last slot. The crons are derived from the
festival's slots: `pnpm festival-crons` prints them for the committed file (`src/domain/tournaments/event-crons.ts`).
`tests/operations/workflows/` holds the workflow's lines to the derivation over a frozen copy of the slots as first
published (`tests/fixtures/festival/slots-2026.json`), so a slot TourneyMachine moves never fails the suite (which
also gates field hockey's Saturday refresh, ci and the deploy); instead the job's "Schedule drift check" step warns
on the run, with the lines to paste, when the fetched file's crons differ from the workflow's.

Each run first checks, with nothing checked out, that the Eastern date is Nov 26-28 and that TourneyMachine's
~30-byte version stamp differs from the committed file's `sourceVersion`; when they are equal the refresh job is
skipped, so a quiet run costs one tiny request. Any error in that check refreshes anyway. The job has its own
concurrency group, `update-data-festival`, so it never waits behind the other refreshes. A manual **Run workflow**
with `force` runs outside the dates and reads the whole feed whatever its version. Schedules run only from the
default branch.


## The Shooting Star refresh

`.github/workflows/update-data-shootingstar.yml` does the same for `/tournaments/shootingstar/2026` (Shooting Star Thanksgiving 2026,
Nov 27-29, Glen Allen and Midlothian, Va.): `pnpm fetch-festival --event shootingstar` writes
`data/field-hockey/shootingstar.json`, the festival's tests plus `tests/data/shootingstar-file.test.ts` run on it, and it
commits `data: refresh shootingstar <day> · <finals> of <games> games final` only on a content change, in its own
concurrency group. Its crons are `pnpm festival-crons --event shootingstar` over the slots as first published
(`tests/fixtures/shootingstar/slots-2026.json`). Like every scheduled workflow it runs only from `main` (DESIGN §37).

`.github/workflows/update-data-nitq.yml` keeps `/tournaments/nitq/2026-27` and its sites current through the qualifier season (DESIGN §49.8):
`pnpm fetch-nitq` reads each site playing within a fortnight from TourneyMachine's HTML pages, since the JSON feed is
closed for these tournaments (DATA-SOURCES §1.16d), into its entry in `data/field-hockey/nitq.json`, finding a site new
to the file in TourneyMachine's search; `--official` also reads USA Field Hockey's qualified-teams page into
`data/field-hockey/nitq-qualified.json` (DATA-SOURCES §1.16j). It runs every 10 minutes through each game day, reading only when a
playing site's version stamp moved, and daily through December and January to find newly posted sites and lists.
`tests/data/nitq-file.test.ts` runs on what it read, and it commits `data: refresh nitq …` only on a content change.

`.github/workflows/update-data-winterescape.yml` does the same for `/tournaments/winter-escape/2027` (the NFHCA Winter Escape Showcase,
Jan 15-17, 2027, Sanford, Fla.): `pnpm fetch-festival --event winterescape` reads TourneyMachine's HTML pages (the
tournament page and the four divisions shown; the showcase divisions are skipped; DATA-SOURCES §1.16i) into
`data/field-hockey/winterescape.json`; `tests/data/winterescape-file.test.ts` runs on it, and it commits `data: refresh
winterescape …` only on a content change. Its crons are `pnpm festival-crons --event winterescape` over the slots as
first published (`tests/fixtures/winterescape/slots-2027.json`): every 10 minutes from the first game's end to about an
hour after the day's last (DESIGN §54.5).

## The refresh timer

`workers/refresh-timer/` is a Cloudflare Worker, `scvalfh-refresh-timer`, that starts a tournament's refresh, or the NCVA
league's, when GitHub drops a run, and keeps `watch-tournaments.yml` running, which starts one when the
scores change ([why, and what it does](refreshes.md#the-timer)). A site's build neither contains nor deploys it.

**To set it up**, once, after its workflows' changes are on `main` (GitHub refuses an input the default branch does not have):

1. **Make the token.** On GitHub: Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new
   token. Resource owner `yisding`; Only select repositories, `scvalfh`; under Repository permissions, **Actions: Read and
   write** and nothing else (GitHub adds Metadata: Read-only). Choose an expiry after January, and note it.
2. **Deploy**, from a checkout of `main`, signed in to the Cloudflare account that has the sites:

   ```bash
   cd workers/refresh-timer
   npx wrangler@4.177.0 login
   npx wrangler@4.177.0 deploy
   ```

3. **Save the token** in the Worker. The command asks for it, so it is in no file and no shell history:

   ```bash
   npx wrangler@4.177.0 secret put GITHUB_DISPATCH_TOKEN
   ```

Cloudflare can take 15 minutes to start a new schedule. The free plan allows five schedules an account; this is one.

**To see that it works**: the Worker's logs in the dashboard have a line for each refresh due, "started" or "already
started", and one for each watch it started. A run it started is a `workflow_dispatch` in the workflow's history. The two
looks after a day's last run find it again, and say "already started". Outside a game day the only lines are the NITQ's
daily ones, at 11:24, 11:34 and 11:44 UTC in December and January, and the NCVA league's, at 7:34 to 7:54 and 13:34 to
13:54 UTC from December to May.

**To see that the scores are watched**: on a game day a `watch-tournaments` run is in progress, and its log has a line for
each refresh it started; such a run has the version it saw in its title. "could not read its version" every minute means
TourneyMachine does not answer it: then only the ten-minute lines start runs.

**When it fails**, the tick is an error in the dashboard with GitHub's answer in it. The next ones try again, and GitHub's
own schedule goes on. An error that stays:

| The error | What to do |
| --- | --- |
| `GITHUB_DISPATCH_TOKEN is not set` | step 3 |
| 401, "Bad credentials" | the token expired or was revoked: steps 1 and 3 |
| 403 or 404 | the token lacks Actions: Read and write, or is not for this repository: steps 1 and 3 |
| 422, "Unexpected inputs" | `schedule.ts` sends an input that the workflow on `main` does not take: merge it, or deploy `main` |

**After a change to `schedule.ts`**, a new season's lines above all, deploy again (step 2). The token stays. The watch reads
the same file from `main`, and needs nothing. **To stop it**,
delete the Worker in the dashboard, or take the crons out of `wrangler.jsonc` and deploy.

## The weekly volleyball roster check

`.github/workflows/update-club-rosters-volleyball.yml` (2026-12-12; [the plan](../design/club-season-plan.md), item 2b) re-reads
the NCVA Girls Power League's rosters while the 2027 league's fill, and tells a person what the new copy turned up. It runs
Tuesdays at 10:23 UTC (2:23 AM Pacific): December 15, 22 and 29 and every Tuesday of January and February, 11 runs from
Dec 15 2026 to Feb 23 2027, and no other month in any year (the lines carry no year, so a later winter fires the same
dates until the fetch's league list is rolled, and finds nothing new). Its steps:

- `pnpm fetch-club-rosters:volleyball` (about 1,190 requests, a second apart: 20 to 25 minutes) rewrites
  `data/volleyball/club-rosters.json`;
- `pnpm moved-club-ties:volleyball --write` stores in the copy, as `staleCitations`, every problem that
  `src/ingest/club-rosters/moved-ties.ts` `checkCitations` (the one rule for "the copy backs this citation") finds with a citation of
  one of its rosters, by a tie of any status, kind for kind (the key is left out when there are none, so today's file is
  unchanged). The fetch writes no such list, so **run `--write` after a fetch you run by hand too**. It is for after a
  fetch (and for the pull-request skew below), never after a hand edit of `clubs.json`: it prints each entry it adds under
  a warning, and `ci` fails a pull request that stores an entry for a tie it adds or edits (below);
- `pnpm club-rosters-changed <committed> <refetched>` decides whether the copy changed. The fetch dates the read, so a
  week with no roster change still writes different bytes: the copy is judged by its content key (everything but
  `fetchedAt` and the dates in the notes, so the stored list and each team's `carriedForward` are in it: a team newly
  carried is a change, the same team carried the next week with the same `lastListed` and `since` is not,
  `src/ingest/club-rosters/club-rosters-change.ts`, as the festival fetch's key leaves out its read's time), and when only the dates
  differ the committed bytes are put back and nothing is committed. A league the source answered short for is refused:
  more than a tenth of the teams it listed in the committed copy (not counting those already carried there) are not
  listed now, absent or carried forward as `gone` (the fetch carries a dropped team that had players, so the count of
  teams would hardly move). A wave of rosters the source lists with nobody on them is not refused: that is clubs emptying
  their rosters for a new season, which the carry rule is for (owner decision, 2026-12-12); the commit line says how many
  were newly carried and why;
- **the gate is the whole suite**, `pnpm test`, on exactly the tree to be committed (the branch's tip and the new copy;
  3 to 5 minutes). Only a copy that passes is committed, so a commit by this workflow cannot turn `pnpm test` red on
  `main`. `tests/data/club-rosters-file.test.ts` asks the copy for every problem `checkCitations` finds to be stored, so a player
  who moved, a roster that spells her name otherwise, a team renamed or now another club's are recorded and committed,
  never refused; a tie a person adds that the copy does not back still fails, a stored citation excuses only its own kind
  (a stored `not-listed` never excuses a wrong club) and never the tie's own quote and fields, and a person who moves a tie
  runs nothing (a stored entry that is no longer a finding is allowed; the next weekly run drops it). Every test that reads
  the live copy asks only what holds of any copy the run can commit (`tests/support/club-rosters-expectations.ts`, which
  `tests/scripts/moved-club-ties.test.ts` also runs on copies built the way the run builds them). A red suite holds the copy, and
  the issue names the tests that failed;
- the two reports: `pnpm compare-club-rosters:volleyball` (a high school player a league roster lists who has no tie
  to that club yet) and `pnpm moved-club-ties:volleyball` (below), both written to the run's summary;
- the copy is committed (`data: refresh volleyball club rosters <day> · <teams and players, rosters changed>`) and
  pushed with the festival's retried push (pull with rebase, three tries) only when it changed and passed. A person or a
  merged pull request can change the ties during the half hour a run takes, so after a rebase that moved the base the
  run writes the stored list again (amending its commit when it changed), compares the copy with the new base's again (a
  refusal, or no change left, holds it: nothing to push) and runs the whole suite again: what is pushed has passed on
  exactly the tree pushed, and if the suite fails there nothing is pushed and the copy is held. Both reports then run
  again on that tree, for the summary and the issue. If the rebase dropped the run's commit because the branch already
  held the same change, the refresh counts as pushed and the summary and the issue say so (a stored list that then
  changed is a commit of its own, never an amend of the branch's commit);
- one issue, "Club roster check: volleyball" (`scripts/refresh/roster-check-issue.sh`, after `scripts/refresh/held-back-issues.sh`),
  found by its exact title in any state, is opened when a current tie's citation is not backed or a match waits for a tie
  (not for the ties resting on carried rosters, nor for past ties' stored citations), or when the copy was not refreshed,
  committed or pushed; only a run on the default branch writes it (a manual run on another branch reports in its summary
  alone); it is edited in place by every later run, closed with a comment by the first run that finds both reports
  empty, and reopened, never opened a second time, by the next run that finds something. The reports carry names from a
  public site, so the issue and the summary fence them with `scripts/refresh/fenced-block.sh` (a fence longer than any run of
  backticks in the text, control characters stripped, a long report cut on a line boundary, saying so).

When the fetch fails, the list cannot be written, the copy is refused as short, or the whole suite fails on it, the
committed copy is put back, nothing is committed, and the summary and the issue say why; the run stays green, as the
held-back refreshes do. It ends red only for a push that fails three times (the issue then says the refresh was committed
in the run but not pushed, shows the unpushed copy's reports, and does not close), a `git commit` that fails (said in the
issue the same way; it never closes it), a report that crashed, or an issue that could not be written. One skew this workflow cannot close: a pull request whose checks ran before the weekly commit and
that merges after it is a tree nobody tested. If it adds or edits a tie on a roster the commit changed, `ci` on `main`
goes red on `tests/data/club-rosters-file.test.ts` ("… not in staleCitations"); a person runs `pnpm moved-club-ties:volleyball
--write` and commits the copy (or fixes the tie), or waits for the next weekly run, which stores the citation.

**`--write` is no way past the suite.** A tie a person adds or edits that the copy does not back fails
`tests/data/club-rosters-file.test.ts`; `--write` run after that edit would store the citation and make the test pass. So
`--write` prints every entry it adds ("newly stored, so now excused from the test suite (N): …", one line per entry with
the player's name), and `ci`'s "Stale citations" step (`pnpm stale-citations-check --base origin/main`,
`scripts/checks/stale-citations-check.ts`, the rule `src/ingest/club-rosters/moved-ties.ts` `staleEntriesForEditedTies`) fails a pull request
that stores an entry for a tie source the same change adds or edits (its club, club team, status or the source itself),
and an entry the base already stored for a tie the change edits while that entry still excuses a finding (an edit to
another wrong club cannot ride on the old club's entry). It compares with the first parent of the pull request's merge
commit, so a tie edited on `main` meanwhile is not put on the pull request. An entry for a tie the change leaves as it
was is allowed: that is the skew above, the copy moved under the tie; so is an entry that excuses nothing now. After a
hand edit, fix the tie until the suite passes; never store its citation.

**When a refresh is refused, or fails every week.** The issue's first block says why and what to do:

- *Refused as short* ("… not listed now"). A short answer from the source, a list cut off for a week: do nothing; the
  next weekly run reads again. If it repeats because the league's event is really gone, or because the fetch's `LEAGUES`
  was rolled to a new season (the 2026 league's teams are then all "not listed now"), refresh by hand, check, and commit:

  ```sh
  pnpm fetch-club-rosters:volleyball
  pnpm --silent moved-club-ties:volleyball --write
  git show HEAD:data/volleyball/club-rosters.json > /tmp/committed.json
  pnpm club-rosters-changed /tmp/committed.json data/volleyball/club-rosters.json   # still prints refused: read its counts
  pnpm test
  git add data/volleyball/club-rosters.json && git commit -m 'data: refresh volleyball club rosters by hand'
  ```

  There is no per-league override: one hand refresh is the decision that the league's answer is real.
- *The fetch fails* every week with a 404 on a league's team list: the event is gone. Remove it from `LEAGUES` in
  `scripts/refresh/fetch-club-rosters-ncva.mjs` (and its ties' citations go `roster-gone` once a hand refresh is committed as
  above).

**A club renamed at the source.** The copy maps a league's club to its `clubs.json` record through `clubSlugs`, kept by
hand. The fetch keeps an entry only while a team of the copy (a carried one included) names the club, and prints the
entries it drops and the new names no record is mapped to; the commit line and the issue say "N club names no longer in
the league: …; M new club names with no record mapped: …". The ties on the renamed club's teams turn up as
`club-differs`, whose row names the team's club now and says whether that name is mapped to no record (the club renamed,
or a new club) or to another record. The remedy is a hand edit: add the new name (`"tm2-<club name>": "<slug>"`) to
`clubSlugs` in `data/volleyball/club-rosters.json` and commit it; the copy then holds a team of that name, so the suite
passes, the next fetch keeps the entry, and the next `--write` drops the stored `club-differs` entries the map now backs.

**The first weekly run commits once** even if no roster changed: the 2026 league's note in the committed copy was edited
by hand (its count of second rows), and the fetch writes the note again. The content key keeps the notes' words (only
their read dates are left out), so that one week reads as a change; every week after that with no roster change commits
nothing.

The workflow writes no tie: a person adds or moves each one in `data/volleyball/clubs.json`. It has its own concurrency
group (`update-club-rosters-volleyball`), `contents: write` and `issues: write`, and needs no secret but the default token.
The file is under `data/volleyball/`, so a commit of it builds the volleyball Worker and no other; no page imports or
reads it, so the site it builds is the one already live.

## The NCVA league refresh

`.github/workflows/update-data-ncva.yml` (2026-12-12; [the plan](../design/club-season-plan.md), item 8; DESIGN §42) keeps the
volleyball build's club season current: twice a day it reads the 2027 NCVA Girls Power League (TM2Sign event 2585,
Jan 9 – May 23, 2027) whole with `pnpm fetch-ncva`, and commits `data/volleyball/ncva-<key>-<season>.json` (`ncva-power-league-2026-27.json` for this one) only
when a fact of the file changed (`ncvaContentKey`: everything the file holds but the read's time, so a fact no page shows,
such as a court or a label, counts too). The commit is the deploy: it is under `data/volleyball/`, so `deploy.yml`
rebuilds the volleyball Worker and no other. The file's "as of" time (`fetchedAt`) is the time of the last read that
changed a fact, not of the last read: a read that changed nothing writes nothing.

**The registry.** `src/domain/club-season/ncva-events.ts` holds two entries: `power-league` `archive` (event 2136, the finished 2026 league,
the committed `ncva-power-league-2025-26.json`) and `power-league` `current` (event 2585, the 2027 league, ages 14s to
18s). The current entry has **no file yet**: its results are not public (on 2026-12-12 its flag was off, its age groups
`[]` and its matches 0, DATA-SOURCES §1.18), and no 2026-27 file is committed before they are. A current entry may have no
file (`ncvaFileMayBeAbsent`): the loader (`src/store/club-season/ncva.ts`) skips it, so the pages, the join and the sitemap show the
archive alone until the first file lands, and the tests allow it (`tests/data/ncva-file.test.ts`, `tests/architecture/season-names.test.ts`).
An archive entry's missing file still fails the build, and so does a missing `data/volleyball/`.

**What a run does.** Two fixed lines a day, 13:20 and 07:20 UTC (5:20 AM and 11:20 PM Pacific standard time), months
December to May. A "League window" job, with nothing checked out and no permissions, lets a run through only before
`2027-05-24T12:00:00Z` (the 07:20 run on May 24 is the night read of May 23, the league's last day) and only on the default
branch. After that date every run reads nothing, prints a warning ("NCVA league window passed") and says so in its
summary, until a person turns the registry and the date over (below). Then `scripts/refresh/ncva-refresh.sh` runs the fetch (no
`--event`: the registry's current entries, never the archive) and decides from the fetch's `--status` file and git, never
from its log, which holds the source's names. On a file that changed it runs **the gate** (`scripts/refresh/ncva-gate.sh`): the
whole suite (`pnpm test`), then the volleyball Worker, the build `deploy.yml` uploads, and the four checks ci's
volleyball job runs on it, with ci's env (`SCVAL_SPORT=volleyball`: `pnpm build:cloudflare`, `assert:vinext --cloudflare`,
`assert:budgets --vinext`, `assert:copy --vinext`, `assert:text-runs --vinext`). It
puts back whatever it does not commit. The gate is the suite and the volleyball Worker with those four checks, and nothing
else: it does not run the typecheck, the lint, the smoke test or the axe pass, so it does not stand in
for everything ci would have caught (below). The workflow commits the event file (`data: refresh NCVA <day> · a fact of
the file changed · power-league 2026-27: <scored> of <matches> matches scored`; `<day>` is the Pacific date five hours
before the run's start as the window job read it, so the night read, 00:20 PDT from Mar 14, is dated the league day it
follows, however long the gate took) and pushes it with the festival's retried push (`scripts/refresh/ncva-push.sh`: pull with
rebase, three tries, never a force; the gate again, once, after a rebase that moved the base, with `pnpm install
--frozen-lockfile` first when the rebase changed `package.json` or `pnpm-lock.yaml`; a base that moves again after that
gate holds the push), writes the run's summary and keeps one issue,
"NCVA league refresh" (`scripts/refresh/ncva-refresh-issue.sh`). Its own concurrency group is `update-data-ncva`; its permissions
`contents: write` and `issues: write`; no secret. One bound, `SUITE_TIMEOUT` (25 minutes, ci's test job has 20), holds
the suite in every gate, and `BUILD_TIMEOUT` (25 minutes) the Worker and its checks. The refresh step's timeout (130 minutes) fits the
fetch and two gates (the whole read, then the withdrawal alone, below); the push step's (70) fits one install and one
gate; a test ties them together.

**What the NCVA withdraws leaves the site on the next build, and only that skips the gate.** A read that finds a public
flag turned off (the fetch's status: an event `written` with `flagsTurnedOff` above 0; its exit 3 alone decides nothing)
writes the file without those results, and the fetch also writes that event's *withdrawal alone*: the committed file with
just the newly withheld results and standings taken out and the flags as the source now has them, nothing else of the read.
If the gate passes on the whole read, the whole read is committed (`flag-off`). If it fails, the whole read is held, the
withdrawal alone is gated, and it is committed and pushed whatever that gate says (`withdrawn`): holding it back would keep
withdrawn results published. New scores, new or renamed teams and rows whose club is unmapped wait for the next run's
gate, and the issue says so. The same holds per event file with two current events: another event's new read waits, and
another event's refused read never holds a withdrawal back. After a rebase, a failed gate (or a base that moved again)
pushes the withdrawal alone and nothing else, unless the withdrawal's event file itself changed on the branch during the
run: the withdrawal alone was built from the file as checked out and would undo that change, so nothing is pushed and the
next run reads again. When a gate failed on what went out, and no later gate passed on the tree pushed, the issue says
the branch may be red until a person fixes it. A failed, empty or cut answer, a server error or an answer that does not parse fails the read
(the flag is read as a strict boolean), so it is never taken for a withdrawal. If the volleyball build itself fails, the
deploy fails and the site keeps the old pages until that is fixed.

**What is not gated.** The typecheck and the lint (ci's `check` job), the smoke test and the axe pass are ci's, and a commit pushed with the workflow's token starts no ci run. A failed deploy shows as
a failed `deploy` run in the Actions tab; nothing else reports it.

| The run finds | It writes | The run ends | The issue |
|---|---|---|---|
| the flag never on (today) | nothing (one request) | green | closed (or never opened) |
| the flag on, no 14s–18s age group listed yet | nothing (two requests) | green | open: the NCVA turned the results on before listing the age groups |
| no fact of the file changed (only the read's time) | nothing: the file is byte for byte as committed | green | closed |
| a fact changed, the gate passes | the file, committed and pushed | green | closed |
| a fact changed, the gate fails or times out | nothing: the file is put back | green | open, with the gate's failure |
| a flag that was on turned off, the gate passes on the whole read | the file, committed and pushed | green | open, naming the flags by id |
| a flag that was on turned off, the gate fails on the whole read (or another event's read was refused) | the withdrawal alone, committed and pushed whatever its own gate says; the rest waits | green | open; "the branch may be red" when the gate failed after the rebase, or on the withdrawal alone with no passing gate after a rebase |
| a round never public (its flag off since the league began) | as above, its results left out | green | no issue for it: the summary lists it |
| the fetch fails or times out, or reads no event, or gives an outcome the script does not know | nothing: the old file stays | green | open, with the fetch's last lines |
| the fetch refuses the read (a scored match dropped, more lost than a live season loses) | nothing | green | open: a person reads it and reruns by hand (below) |
| the push held after a rebase (the gate or the install before it failed on the rebased tree, or the base moved again after the one gate; a withdrawal goes out alone instead, unless its event file changed on the branch during the run or its withdrawal alone could not be made) | the commit stays in the run only | green | open, with the reason |
| the rebase conflicted (a person committed the event file during the run) | nothing pushed; not retried | green | open: the branch's file stands, the next run reads again on top of it |
| the push rejected three times | the commit stays in the run only | red | open |
| past the last day, or a manual run on another branch | nothing: the refresh job is skipped | green (a warning past the day) | untouched |

**The issue.** One issue, its kind in a marker at the end of its body (the last marker is the one read, and `<!--` in the
fenced reason is broken first, so no name can forge it). Only an issue the workflow's own identity opened is written; an
issue a person opens under the same title is left alone. It opens on a failure, a hold, a refused read, a flag that
turned off in this run or a push that went wrong; a round that was never public opens nothing. While it is open, a new run
of the same kind edits its body; a different kind (worse, or new) also comments, which notifies. A run that ends clear
closes it with a comment. A person may close it: the same kind again, run after run, leaves it closed, and a different
kind reopens it. A clear run also marks a closed issue `clear` (an edit, no comment), so the next finding of any kind,
the old one included, reopens it and notifies.

**The first file.** The workflow lands before the NCVA makes the results public; its first run after the flag turns on is
the first fetch and publishes the file once the gate passes on it. A person can make that first fetch by hand instead, or
check one, from the repository's root on an up-to-date `main`:

```sh
pnpm fetch-ncva --dry-run --capture /tmp/ncva-2585.json   # what the read would write; nothing written (about 5 minutes)
pnpm fetch-ncva                                          # writes data/volleyball/ncva-<key>-<season>.json
pnpm test                                                # the gate's first half
SCVAL_SPORT=volleyball pnpm build:cloudflare             # its second, the Worker, then each of these with SCVAL_SPORT=volleyball:
                                                         # pnpm assert:vinext --cloudflare, assert:budgets --vinext,
                                                         # assert:copy --vinext, assert:text-runs --vinext; look at /club-season
```

What to check on that first file, by hand or in the first run's summary and commit:

- the run printed `private` (flag still off: nothing to do) or wrote a file; `--status <file>` says the same as JSON;
- the age groups are the 14s to 18s, and, for a run that committed, the counts in the commit line are plausible for the
  first weekend (some matches scored, the rest not). A held run commits nothing and has no commit line: its summary and
  the issue give the reason;
- the sets the fetch prints with a side over 99 (a typing error at the source, printed "score mistyped at the source");
- the gate passes. The first 2026-27 file, and every later one, is committed only once every 2026-27 citation in
  `clubs.json` resolves to a team at the tie's club (`tests/domain/clubs/club-teams.test.ts`, "no exemption"): one row the NCVA has
  not listed, or one club name `clubSlugs` does not map, holds every result of the season until a person settles it,
  and the issue names it. If `tests/domain/clubs/club-teams.test.ts` fails, a tie in `data/volleyball/clubs.json` cites a row of the
  new file that does not hold: either no team of the event file has that row (the first 2026-27 file must hold the 10 rows of
  event 2585 that 36 citations in `clubs.json` cite; a row the NCVA has not listed yet is a wait, a row it renumbered is a
  citation to correct), or the row's club does not map to the tie's club (add the club's TM2Sign name to `clubSlugs` in
  `data/volleyball/club-rosters.json`, run `pnpm fetch-ncva --rejoin`, no request, and `pnpm test` again, and commit
  both);
- a refused read (exit 1, the reason printed): look at the dropped scores or the losses it lists, and if the source
  really changed them, run `pnpm fetch-ncva --allow-dropped-scores` or `--allow-losses` once, then the gate, and
  commit. Exit 3 means written with a flag that was on now off: the issue lists the event or round by id.

The fetch's log, which the run prints with workflow commands stopped and the summary and the issue show fenced, carries
the source's text unsanitized in one more place: `runCli`'s `FAILED: <message>` line (`scripts/lib/cli.ts`), which is safe
only because of that stop and that fence. The run's one annotation for a flag turned off is a `::warning` that
`scripts/refresh/ncva-refresh.sh` prints after the log, from the status (event ids and counts, each checked as digits).

A person who commits the event file by hand while a run is in progress (07:20 and 13:20 UTC, up to about three hours at
worst) makes that run's rebase conflict: the run pushes nothing, says so in its summary and the issue, and does not
retry; the hand-made file stands and the next run reads the source again on top of it.

**Turning the season over.** For the 2028 league: a new `current` entry in the registry (and the 2027 one becomes
`archive` when the build rolls, [Rolling a build to a new season](../season-rollover.md#rolling-a-build-to-a-new-season)), and `NCVA_READ_BEFORE` in the workflow moved to the
day after the new league's last day. Once the 2027 entry is `archive`, neither the workflow nor a plain `pnpm fetch-ncva`
reads it again (both read only `current` entries): its file under the archive's name is fetched by name, `pnpm
fetch-ncva --event power-league --season archive`, and the plain `pnpm fetch-ncva` reads the new current event. Rewrite the NCVA block of `tests/operations/workflows/` with them: it hard-codes the 2027
dates (it reads the last `event_dates` entry from the captured event 2585 record) and the event-2585 fixture its refresh
tests run on.

## Self-hosting the cron

If you're not using GitHub Actions, run the same commands (`fetch-player-stats` and `fetch-jv` are
optional, hence `|| true`) from any scheduler that can reach the internet on your host, twice a day
during the season:

```cron
0 7,22 * 8-11 * cd /path/to/scvalfh && pnpm fetch-data && (pnpm fetch-player-stats || true) && (pnpm fetch-jv || true) && pnpm build
```

Or by hand, any time:

```bash
pnpm fetch-data   # refresh data/field-hockey/snapshot.json, data/field-hockey/snapshot.meta.json and data/field-hockey/claims.json
pnpm build        # rebuild the static site from the new snapshot
pnpm start         # or redeploy the .next output to your host
                   # (vinext: pnpm build:vinext && pnpm start:vinext, or pnpm deploy:cloudflare
                   # for the Worker; see docs/deployment.md)
```

Flags on `fetch-data` (`pnpm fetch-data --help` prints them, as does the header of
`scripts/refresh/fetch-data.ts`):

| Flag | Effect |
|---|---|
| `--fixtures <dir>` | run entirely offline against a manifest-driven corpus (see [Corpus and capture](curated-files.md#corpus-and-capture)) |
| `--variant <dir>` | with `--fixtures`, overlay a variant corpus on top (repeatable) |
| `--capture <dir>` | live run that also records every response into a new corpus at `<dir>` |
| `--leagues scval,bval` | fetch only these leagues; the others are carried from the previous snapshot, frozen |
| `--accept-regression bval` | skip the finals-regression guard for these leagues, this run only |
| `--discard-previous` | start from nothing when the previous snapshot cannot be loaded. Without it such a run stops and writes nothing, because it would carry no league forward and could not see a final that went missing. A previous snapshot of another season is never carried, with or without the flag |
| `--out <path>`, `--dry-run`, `--fetched-at <iso>` | write elsewhere (the meta file and the claims file go beside it: `<name>.meta.json`, `<name>.claims.json`, or `claims.json` for a `snapshot.json`); validate and report without writing (captures included); pin the run's stamp |
| `--force` | bypass the Aug 1 - Nov 28 season-window guard |
| `--no-sblive`, `--sblive-full` | skip si.com; or also read every si.com team page (manual, never the cron default) |
| `--no-official` (alias `--no-scval`), `--no-ccs`, `--no-vnn`, `--no-cifss` | skip individual secondary sources (`--no-cifss`: the cifsshome.org cross-check) |

The fetch scripts (`fetch-data`, the other `fetch-*` scripts, `build-history` and
`discover-season`) identify themselves with one descriptive User-Agent that carries a contact
address (`POLITE_USER_AGENT` in `src/ingest/sources/http.ts`; si.com, which refuses a non-browser one, gets
a browser User-Agent instead). The club-roster fetches are apart: volleyball's sends it (since
2026-12-06, through `src/ingest/sources/http.ts`), soccer's reads through a local browser, basketball's two send
Node's default and field hockey's a browser's. Set `SCVAL_CONTACT=<email>` in the scripts' environment to put your
own deployment's address there. Only the scripts read it, at fetch time: it is not a build-time
file override, and the build and the site never use it.
