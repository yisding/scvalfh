# The scheduled refreshes

Each refresh is a GitHub workflow that reads a public source, tests what it wrote, and commits the files whose content
changed. The commit is the deploy: once it is pushed, the refresh starts `deploy.yml`, which rebuilds the site whose
`data/<sport>/` it touched ([deployment](../deployment.md#how-the-sites-deploy)). `ci` is apart from all of this: it
gates what a person changes, and never runs on a refresh's push.

## The table

Times are UTC, as cron fields are. "Held" means the committed file stays and an issue is open; the run is green.

| Workflow | When | Runs | Writes | Gate | What a failure leaves |
| --- | --- | --- | --- | --- | --- |
| update-data (field hockey) | Saturdays 14:00, Aug to Nov | [the season job](#the-sport-refreshes) | snapshot, player-stats, jv, the player registry | `vitest run tests/refresh`, and the registry's own test | A fetch that aborts or a snapshot the tests refuse: red, nothing committed. Any other file: held, the rest is committed |
| update-data-soccer | 5:30 and 14:30, Nov to Mar | the same, with the rosters on Monday's 14:30 run | the same, freshman, the roster files | the same | the same |
| update-data-basketball | 6:07 and 15:07, Nov to Mar | as soccer (Monday's 15:07 run) | as soccer | the same | the same |
| update-data-volleyball | Saturdays 14:20, Aug to Nov | the same, with the rosters every time | snapshot, player-stats, jv, the roster files, the registry | the same | the same |
| update-data-val-soccer | 6:30 and 15:30, Nov to Feb | the same | snapshot, jv | the same | the same |
| update-data-festival, -shootingstar, -winterescape | every 10 minutes while games are on | update-data-tournament: `fetch-festival --event …` | that event's file | the event's data tests | Red, nothing committed; the next run reads it all again |
| update-data-nitq | every 10 minutes on game days, and 11:17 daily, Dec and Jan | `fetch-nitq`, with `--official` once a day; `force` reads every site again | nitq.json, nitq-qualified.json | the event's data tests | A site not read keeps its entry, the others are committed, then red |
| watch-tournaments | while games are on, started by [the timer](#the-timer) | `scripts/refresh/watch-tournaments.ts`, for up to five hours | nothing: it starts the tournament refreshes | none | The next one starts within two minutes; the refreshes' own lines go on |
| update-data-ncva | 7:20 and 13:20, Dec to May, up to the league's last day | `fetch-ncva` through scripts/refresh/ncva-refresh.sh | ncva-\<event\>-\<season\>.json | the whole suite and a Worker build with its checks | Held, with the issue "NCVA league refresh" |
| check-refreshes | hourly, at :47 | [scripts/refresh/check-refreshes.ts](#when-one-fails) | nothing: it keeps the issues, and starts what never ran | none | The next one looks again |
| update-club-rosters-volleyball | Tuesdays 10:23, mid Dec to Feb | `fetch-club-rosters:volleyball`, then two reports | club-rosters.json | the whole suite | Held, with the issue "Club roster check: volleyball" |

A scheduled workflow runs only from the default branch, so a cron line does nothing until it is merged. The tournament
refreshes (the festival's, Shooting Star's, the Winter Escape's and the NITQ's) and the NCVA league's have a second starter,
[the timer](#the-timer).

## What every refresh does

- **It commits only a change of content.** Each file has a content key that leaves out the time of the read, so a run that
  finds nothing new writes the committed bytes back and commits nothing.
- **It works on the branch's tip.** The checkout names the branch, not the commit the run was queued at, so a run that
  waited behind another sees what that one pushed.
- **It rebases before it pushes.** One workflow writes each file, but for the player registry (data/players.json), which
  the sport refreshes all write, one run at a time and each from the tip. So a rebase does not conflict unless a person
  commits the same file by hand. A push that loses a race is tried again, three times in all.
- **The push has no `[skip ci]`.** `deploy.yml` compares commits, whatever their message.
- **A push made with a workflow's token starts no other workflow.** `ci` does not run on it, so the job's own gate is all
  that stands between the file and the site. The one start GitHub allows such a token is one asked for by name, so the step
  after each push starts `deploy.yml`. What can only warn, such as a check of the pages' copy, comes after that. A start
  that fails is a warning: the next deploy, or the daily one, makes it up.
- **It answers only for what it breaks.** Where a gate is tests, those that fail are run once more on the tree as it was
  before the read (scripts/refresh/blame.ts). A test that fails there too was broken by a merge: the run warns of it, and
  the scores go out. On December 23 and 24, 2026, one such test about one player's name kept every soccer score back.
- **Inputs reach a script through `env`**, never interpolated into it.

### When one fails

Every hour check-refreshes looks at the last runs of every workflow on `main`, and does one of three things
(scripts/refresh/check-refreshes.ts):

- **One that has failed for half an hour** gets an issue, "Failing on main: \<workflow\>", assigned to the repository's owner.
  The next good run closes it. GitHub's own notices of failed runs lie among those of every branch, and were not read.
- **One that failed before it read anything**, at the checkout or the install, is run again, once.
- **One that never ran**, twelve hours after a line of its schedule, is started. GitHub drops runs, and from December 14 to
  22, 2026, it began the season refreshes hours late, so a sooner start could read a source twice for one line.

It is GitHub's schedule that starts it, and [the timer](#the-timer) when that does not.

A green run can have read only part of what it asked for. A sport's refresh tells of that itself, once the same team has
failed twice running ([below](#the-sport-refreshes)).

### The hours, and who waits for whom

The five sport refreshes share the concurrency group `update-data`, since each may rebuild the one player registry. They
wait in line there (`queue: max`); without it GitHub keeps one waiting run a group and a newer one cancels it. A
tournament's scores cannot wait behind a season's refresh, so each tournament, the NCVA league and the club rosters have a
group of their own.

UTC hours 7 and 13 are the NCVA refresh's, and no other workflow that reads a source may have a cron in them
(tests/operations/workflows/update-data-ncva.test.ts). An event whose runs would fall there leaves the hour out
(src/domain/tournaments/live-events.ts `cronClearHoursUtc`; the NITQ's do). A new cron keeps off :00, GitHub's busiest
minute, and GitHub starts a scheduled run 5 to 15 minutes late as it is.

### The timer

GitHub drops scheduled runs, and says so nowhere: of the 72 the NITQ was due on each of its game days in December 2026,
it started 3 on the 19th, 2 on the 20th and 29 on the 27th, with none from 14:09 to 18:50 UTC. Every run that did start
succeeded. A sport's refresh, once or twice a day, can wait for the next one; a tournament's scores cannot. Nor should the
NCVA league's: its night read follows a day of several hundred matches, and from December 13 to 22, 2026, GitHub started
its two reads a day up to ten hours late, or only one of them.

So a small Cloudflare Worker, `workers/refresh-timer/`, keeps the schedule of those refreshes as well, and of the hourly
[check of all the workflows](#when-one-fails), which starts any other that GitHub does not. For the tournaments it keeps a
job running that does better than it: it notices new scores between two lines.

**A change starts a run.** While an event's lines are due, `watch-tournaments.yml` looks every minute. It reads the
committed file's version stamps and asks TourneyMachine for the stamp of each tournament playing that day or the day
before, some 30 bytes. One that differs starts the refresh, with the stamp in the run's title (the `change` input). It
does not start another while a run is under way, nor for the same stamp within ten minutes: a run can bring nothing new,
since TourneyMachine moves a stamp about hourly with no new score and can answer with a copy of the feed older than its
stamp. The job ends when no lines are due, or after five hours, since GitHub allows a job six.

**The timer keeps that job running.** Every two minutes while an event's lines are due, it asks GitHub whether the watch is
under way, and starts one if not. It does not look for changes itself, because TourneyMachine turns away requests from
Cloudflare (403, "you have been blocked", 2026-12-29), and answers the same ones from GitHub.

**A dropped line is made good.** Every ten minutes the timer looks for the latest cron line due in the last half hour
(`schedule.ts`, a copy of the workflows' own that tests/operations/refresh-timer.test.ts holds to them). It asks GitHub
whether a run has been created on `main` since, and starts one if not, as the **Run workflow** button would. GitHub's own
schedule stays on: it goes first when it works, and is what is left if the timer stops.

- **It decides nothing else.** What the workflow reads, its tests and its concurrency group are the
  same whoever starts it, so a game-day run too many costs a few small requests. A second daily run of the NITQ reads
  every site and USA Field Hockey's lists again, and one of the NCVA league the whole league. In a later year it starts
  runs that find nothing being played, and a watch that finds the same.
- **A start that fails is tried again**, a dropped line's at the next two looks, the watch's at the next tick, a change's a
  minute later, unless a run has appeared by then.
- **The NITQ's game-day runs** are started with `daily` off, so they read a site only when its version moved. A manual
  run has it on, and reads every site and USA Field Hockey's lists. Only a run that does so counts as the day's: the
  workflow puts "(daily)" in its title, since GitHub's list of runs does not give their inputs.
- **It looks for dropped lines at :04, :14 … :54**, and leaves GitHub five minutes to go first: a line at :09 is looked for
  at :14, the league's at :20 at :34.
- **When TourneyMachine gives the watch no stamp** it logs that and does nothing: the ten-minute lines still run. After half
  an hour in which GitHub answered none of its looks the watch ends in red.
- **It has no address** and holds one secret, a GitHub token for this repository alone. Setting it up, renewing the token
  and reading its failures: [the runbook](runbook.md#the-refresh-timer).
- **A cron line that changes** changes in the workflow and in `schedule.ts`, and the Worker is deployed again.

## The sport refreshes

A workflow a sport says when, and all five call one job, update-data-sport.yml. It runs these one after another, and each
script knows what its sport has: the VAL's build lists no players, so its `fetch-player-stats` says so and stops.

| Step | |
| --- | --- |
| `fetch-data` | the results, into the snapshot |
| `fetch-player-stats`, `fetch-jv`, `fetch-jv --level freshman`, `fetch-rosters --level all` | a group of files each |
| `season/check.ts` | holds them to the tests, and puts back what the tests refuse |
| `data-issues.ts` | the issues for what the results say that needs a person (below) |
| `season/commit.ts` | commits what changed |
| `push.sh`, with `season/recheck.ts` | pushes it, over whatever was pushed meanwhile |
| `season/report.ts` | the table on the run's page, and the issues for a person (below) |

`fetch-data` writes the snapshot. A league that cannot be read is frozen or degraded inside it, with its reasons on the
site, and the run still commits (DATA-SOURCES §5.1). The job fails, and commits nothing, only when the run aborts: season
ids changed, the assembled snapshot did not validate, or every source was down.

**Nothing else costs the day's scores.** The stats, the JV and freshman games and the rosters may each fail to be read,
team by team (src/ingest/team-files/team-scope.ts), and keep their previous rows. When the tests refuse what was read,
`check.ts` tries without each group of files in turn (scripts/refresh/season/hold-back.ts), and holds back the one they pass
without. Only a snapshot that breaks one of them with every group put back stops the commit.

**The player registry goes with the rosters and the stats** it is built from (scripts/refresh/season/registry.ts):
`check.ts` builds it again whenever one of them is new or was put back, and holds back the group it does not build from.
When a person corrected who is who while the refresh ran, `recheck.ts` does the same between the rebase and the push.

**An issue is how a person hears of it**, "Data refresh held back: \<sport\> \<group\>", since the run is green: a red one
would push nothing. The first run that commits the group again, or reads it and finds nothing new, closes it.

**A team that cannot be read twice running gets one too**, "Data refresh could not read: \<sport\> \<group\>", for the stats
and the JV and freshman games (scripts/refresh/season/unread.ts). One failure is most often the source's bad hour: on
December 29, 2026 si.com failed for 125 schools, and for none of them at the next run. But from December 19 to 22 the
stats of 11 schools failed at every run, and nobody was told. The files record how each team's read went, so the one
before this run's says who failed last time. A read that ends before it writes anything leaves no such record, and gets
its issue at once. The rosters are left out: a school with no JV list on MaxPreps answers 404 for it every time.

**The results have the same issue, and two of their own** (scripts/refresh/data-issues.ts): "League frozen: \<sport\>
\<league\>", when it is at two runs in a row, and "Official schedule revised: \<sport\> \<league\>", when a league changed its
document and the new one could not be read. Each is edited while it lasts and closed by the first run that finds it over.

**A better reader reads the old box scores again.** When the code that reads a box score changes, its version does, and
each run then reads up to 300 stored ones of an older version again, varsity and JV each
([Player stats](../people/player-stats.md)). That adds about two and a half minutes to each of the two steps, inside their
own time limits, and nothing once they are all read.

**The window.** Each script reads its season's window (src/ingest/pipeline/steps/window-step.ts, from the league configs)
and reads and writes nothing outside it, unless it is given `--force`. The window is Pacific and the cron UTC, which is 7 or
8 hours ahead: an evening run falls on the next UTC day, so a window that ends on the last day of a month needs the next
month in an evening run's cron.

**In season** field hockey ran at 5:00 and 14:00 UTC (10 PM, the evening's results, and 7 AM Pacific, what was entered
overnight) and volleyball at 6:20 and 14:20 (a match can run five sets, so an hour later). Since 2026-11-21, with their
seasons over, both have the Saturday run alone; a new season restores the two daily crons
([season rollover](../season-rollover.md)). One or two runs a day are allowed, never more
([few requests](../legal.md#what-we-do)). Soccer runs half an hour after field hockey's hours, basketball after soccer
(a quad day's varsity game tips at 7:45 PM), the VAL an hour after soccer.

**What differs** is each sport's own `secondary` in src/catalog/sports/\<sport\>.ts, the sources it is read from beside its
first, with the reasons there. One step is field hockey's alone: poppler, for the schedules it reads as PDFs.

## The TourneyMachine events

The festival, Shooting Star Thanksgiving, the Winter Escape and the [indoor qualifiers](#the-indoor-qualifiers-nitq) share one
job, update-data-tournament.yml. An event's own workflow says when it runs and what reads it.

| Step | What it does |
| --- | --- |
| Fetch the event | `fetch-festival` or `fetch-nitq`, with `--playing`: it asks nothing of anyone unless the event plays today or played yesterday, Eastern |
| Commit | scripts/refresh/commit-tournament.ts. With nothing new the run ends here, some 40 seconds after it started |
| Test what was committed | the event's own file test, and those of what the events share. A failure pushes nothing |
| Push, Start the deploy | as [every refresh](#what-every-refresh-does) |
| Two warnings | a page whose words no longer fit the event (tests/site/, the caller's `copy_tests`), and a schedule that no longer follows the games |

**The crons** are derived, not chosen: `pnpm festival-crons --event <event>` (src/domain/tournaments/event-crons.ts).
Games start on the hour and last 55 minutes. Six runs follow each slot's end, 12 to 62 minutes after it (:07 to :57), and
one a day follows the last slot by 2 h 15 min. Scores are entered at the fields 10 to 30 minutes after a slot, unevenly: on
Nov 26 2026, 18 minutes after the 9 AM slot ended, 4 of its 12 results were in. The early runs catch the quick ones, the
later ones the rest. Every run reads the whole feed, so a late score is caught by any of them. Day-of-week is `*`, because
cron fires on either day field when both are restricted.

The lines are the derivation over the slots as first published, frozen in tests/fixtures/\<event\>/slots-\<year\>.json, and
tournament-refreshes.test.ts holds them to that copy, never to the live file: the suite also gates other refreshes and
`ci`, and a slot TourneyMachine moves must fail none of them. When one moves, the refresh warns, and prints the lines to
paste (`pnpm festival-crons --event <event> --check`).

**The load.** The fetch first asks TourneyMachine for a version stamp of some 30 bytes (`TournamentResultsLastUpdated`, which
its own web app polls), and reads nothing more when it is the committed file's `sourceVersion`. So the source sees about 66
tiny requests an hour for a tournament being played, six of them these runs' and sixty the watch's, and the whole feed
only when its stamp has moved. The event's days carry the year the crons cannot, so the lines do nothing in a later year.
`force` reads the event on any day, whatever its stamp.

**The Winter Escape** has no JSON feed (it answers a redirect to an error page, as the NITQ's do), so its job reads the
tournament's HTML pages, one a division. The showcase divisions are not read (live-events.ts `skipDivisions`).

## The indoor qualifiers (NITQ)

Fourteen sites from Dec 12 to Jan 18, each a TourneyMachine tournament of its own, and a site is posted only days before it
is played. So the crons are not derived from slots. They run every ten minutes on the host table's game days, from 9:09 AM
to 8:59 PM Eastern, and once a day at 6:17 AM. The daily run reads every site in its window whatever its version, finds a
newly posted one in TourneyMachine's search, and reads USA Field Hockey's "NIT Qualified Teams" page. A site's window is
from 14 days before its first day to the day after its last (src/domain/tournaments/nitq-season.ts `nitqSiteActive`). With no
site in its window the run reads nothing. On a game day the runs ask only after the sites playing that day or the day
before.

A site that cannot be read keeps its committed entry. The others are committed first, and the job then ends red, so the
run says which. One that the search does not give is no failure, as it may be posted late: the runs warn of it from two days
before it plays, and from its first day it has an issue until it is read (scripts/refresh/unlisted-qualifiers.ts).

## The NCVA league

`pnpm fetch-ncva` reads the registry's current events (src/domain/club-season/ncva-events.ts) whole from TM2Sign's public
API, one request a second, about 250 requests for a league. An archived season is never read again.

**The hours.** A league day's last match is scored near 10 PM Pacific, so the 7:20 run follows it. [The timer](#the-timer)
starts a run that GitHub has not by 7:34 or 13:34. Both runs are clear of the `update-data` group's hours. The last run is
the night read of the league's last day: the "League window" job lets nothing through after 12:00 UTC on May 24, 2027, until
a person moves that date for a new season, and warns on every run after it.

**A flag decides what may be shown.** TM2Sign has a public flag for each event's results. Before it is first turned on,
the fetch makes one request and writes nothing. When a flag that was on is turned off, the results are withdrawn: the
committed file with just those taken out is committed, whatever the gate says, and the rest of the read waits.

**The gate is `ci`'s part for the file**: the whole suite, then the volleyball Worker's build and four of the checks `ci`
runs on it, one of which, the budgets, only warns (scripts/refresh/ncva-gate.sh). Not the typecheck, the lint, the smoke test or axe. It runs on exactly the tree
to be committed, and once more if a rebase moved the base. A base that moves again after that pushes nothing but a
withdrawal. A failed deploy shows as a failed `deploy` run.

**The issue is the signal.** A failed or refused fetch, or a held file, ends the run green and opens "NCVA league refresh"
(scripts/refresh/ncva-refresh-issue.sh). It is commented on when the kind of trouble changes, and closed by the first
clean run. The run is red only when nobody would hear of it otherwise: the decision did not finish, the commit or push
failed, or the issue could not be written.

**No text from the source is trusted.** Logs are printed with workflow commands stopped by a random token. Commit messages
and annotations carry counts and ids only. The summary and the issue quote the source only through
scripts/refresh/fenced-block.sh, whose fence no name can close.

**Branches.** A manual run works on the default branch alone, so no other branch gains a league commit and the issue is
written from one place. There is no guard on the repository's name: a rename would silently stop the refresh.

## The volleyball club rosters

Once a week, while the league's rosters fill, the job reads them again (about 1,190 requests at one a second, 20 to 25
minutes) and reports what a person should look at. **It writes no tie between a player and a club.** That is a person's
decision.

The scripts are in scripts/refresh/club-rosters/.

1. **Fetch.** The copy is written only when every roster was read.
2. **Check and commit** (check.ts, by the rules of judge.ts).
   - A tie in clubs.json cites the roster it came from. A citation the new copy no longer backs (she left, her name is
     spelled otherwise, the team was renamed) is stored in the copy as `staleCitations`, so it is written down, never
     refused. tests/data/club-rosters-file.test.ts fails on one that is not stored, which is how a wrong tie added by hand
     still fails.
   - The copy counts as changed by its content key, which leaves out the dates. A league that answers short is refused: more
     than a tenth of its teams not listed any more. A team whose source emptied or dropped its roster is carried forward
     (owner decision, 2026-12-12), so a wave of emptied rosters is not a short answer.
   - A changed copy must then pass the whole suite.
3. **Push** (push.sh, as every refresh). A rebase can bring in new ties, so after one the copy is judged again, suite and
   all, on the tree about to be pushed (recheck.ts). Refused there, nothing is pushed and the run ends red.
4. **Report** (report.ts). `moved-club-ties` lists the ties whose roster no longer backs them. `compare-club-rosters` lists
   the players a league roster names who have no tie to that club. Both go on the run's page and in one issue, which is
   edited in place (that sends no mail) and closed by the first run that finds nothing.

One gap stays open. A pull request tested before this commit and merged after it is a tree nobody tested, and a tie it adds
on a changed roster can fail on main. `ci` on main shows it, and the next weekly run stores the citation;
`pnpm moved-club-ties:volleyball --write` does it sooner.

A team's season page on the volleyball site lists its players from the copy (DESIGN §43), which is read while the page is
drawn and never bundled. So the commit deploys that site, and sends every team's page, since each says when its roster was
read. The crons carry no year and fire again each winter: until the fetch's league list is rolled to the new season, such
a run finds nothing new.
