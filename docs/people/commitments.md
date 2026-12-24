# College commitments

`data/commitments.json` (one file for every build since 2026-11-26; field hockey's research was
`data/field-hockey/commits.json` (gone)) holds which players a public page says have committed to play a sport in college
(their own sport, or any other), and those colleges. A commitment (`commitments`, filed by the person's registry id,
one per person, shown on her varsity row in every build she is on) has
the college, the `sport`, a `status` (`committed`, or `signed` only where a source says so), `asOf` (the earliest date a kept
source gives for it: a day, a month or a year, never after `capturedAt`), a `confidence` (`high` or
`medium`) and its sources: URL, kind, a verbatim quote of at most 300 characters, and the school,
class year and date the page states. `basis` says, for maintainers, what the match rests on. A
college record (`colleges`) has its name and display name, city and state, one `programs` entry per
sport a player here committed to it in (the NCAA division, or NAIA, or since 2026-11-21 NJCAA or
CCCAA, that team plays in, its
conference and its page on the college's athletics site: a college's teams can sit in different
divisions and conferences), and the pages each fact was read from; the file holds only colleges and
programs somebody committed to.

The rules are the clubs' (see [Clubs](clubs.md#clubs)): the same linking rule (the page names the player and the
college in the context of one sport, and either the high school, or a class year that agrees with the
roster grade plus a location in the school's half of the state), the same privacy posture (only tracked varsity
rows, by the roster's spelling; quotes and bases kept, never rendered, and `pnpm assert:copy` fails
on a leak through `commitmentLeaks` in `scripts/checks/lib/copy/private-quotes.ts`). Unlike the clubs, a social-media
post counts when an official account posted it (since 2026-10-12): a college's athletics or team
account, the player's high school's, or a club's, cited as an `official-social` source naming that
account and a non-social page proving it is the owner's. A player's own post never counts, which
costs recall: many commitments are announced only on a player's own Instagram, and those are not
listed. A page drawn by a script (a SportsRecruits profile's TEAMS block or "Committed to … on" date, a
club's `/committed/` page) may be cited since 2026-11-13, quoting what it shows once rendered, when two
separate rendered reads agree, as the club ties have been read since 2026-10-05. College
interests, offers, visits, camps and watchlists are not commitments, and neither is a place on a
college's club team. A commitment in another sport counts (since 2026-10-04): the site is about
field hockey, but its players commit to lacrosse, soccer and other college teams too, and every
page names the sport.

Checked at load (`src/domain/players/commits-schema.ts`, then the join in `src/store/players/commits.ts`): college slugs are
unique, every commitment names a college that has a program in its sport, every college and every
program has a commitment, a college has one program per sport, one commitment per player; https only, never social media except an `official-social` source that is a post by the account it names; a source for every college and commitment; the file's
`season` is `data/field-hockey/rosters.json`'s; every commitment joins a non-JV row of that team under its own
`fullName`; every stated class year agrees with the row's grade (or the grade above it on a row marked
`rosterBehind`), or, for a row with no grade, the sources agree with each other on a class a high school roster of
the season can hold.

**When a roster refetch breaks it.** As for the clubs: a commitment whose player's row `pnpm fetch-rosters`
drops or respells, or the overlay marks JV, is roster drift, left out of the site and reported as
`commits: <team> / <player> (<college>): <what>` (`pnpm roster-drift`, a warning on the refresh's run page). A
player index of another season than the rosters' still throws at import. Re-check the commitment's sources, then
edit or drop it by hand. On a rollover the seniors graduate: their commitments stay in the file, shown nowhere, and
the new season's research adds the new class's.

`src/store/players/commits.ts` is the read API: `getCommitments()` in display order (class, then school, then
name), `getColleges()` (alphabetical by display name), `getCollege(slug)`, `commitProgram(commitment)` (its
college's team in its sport, with that team's level), `getCollegeCommitments(slug)`,
`getTeamCommitments(team)`, `getPlayerCommitment(team, athleteId)` and `commitClassOf(commitment)`.
`src/site/features/commits/commit-view.ts` builds the page and the roster line and chooses every word they
say. `/commits` is one static page (DESIGN §21): one section per class year, then the colleges, then
how commitments are matched; every team page with a committed player shows a commitment line under
that player's facts ("Committed: Colgate", or "Committed: St. Lawrence (soccer)" in another sport),
linking the player's row there. The gates know the
page: `assert:prerender`, `assert-vinext-prerender.ts` and `smoke-server.sh` expect it among the
fixed pages, and `a11y-axe.mjs` checks it.

## Soccer and basketball: last season's commitments

`data/soccer/prior-commits.json` and `data/basketball/prior-commits.json` hold which of the 2025-26 varsity
juniors (class of 2027) and sophomores (class of 2028) a public page says have committed to, or signed with, a
college team, in their own sport or any other, as researched on 2026-11-18. They stay as that research's record;
no page reads them. On 2026-11-21 the four players of the soccer file who are on a 2026-27 roster, Allison Park
(Leland), Kailani Bock (Leland), Isabella Cain (Los Gatos) and Brooke Neschleba (Los Altos), were copied by hand
into `data/soccer/commits.json` (gone) as ordinary commitments, with no label of their own (owner decision), and re-read
that day (Park's is signed now: Illinois' release of 2026-11-11 could be read); /commits and the rosters show them
from there (from `data/commitments.json` since 2026-11-26, which holds every build's commitments). The other four, Saara Lahtela, Teagan Kaefer, Abby Nelson and Avery Edson, are on no 2026-27 roster
MaxPreps listed on 2026-11-21 and are not shown. The basketball file holds none. `tests/ingest/player-registry/prior-commits.test.ts` no
longer fails when something under `app/` or `src/site/` names the files. Last season's seniors are not included.

They follow `data/commitments.json`'s rules ("College commitments") and reuse its source, college and program shapes
(`src/ingest/player-registry/prior-commits-schema.ts`), with these differences:

- A commitment names its player by the registry's `playerId` ([The player registry](registry.md#the-player-registry)), with MaxPreps' `careerId`
  checked against it, because these players are last season's rows, not this season's roster rows. `grade` is
  the 2025-26 grade (10 or 11). A player the registry has never seen is named instead by `careerId` and
  `seasonRoster` (the team's MaxPreps `…/25-26/roster/` page).
- `joinPriorCommits` checks every commitment against the registry: the player exists, has a varsity stint in
  the file's sport at that team in 2025-26 or 2026-27, is known under `fullName`, and agrees with `grade` (each
  season's stint grade, the registry's class year and every class year a source states).
- A program's level may be `njcaa` or `cccaa` (two-year colleges). Until 2026-11-21 only these files took them;
  since then every sport's `commits.json` does too, and /commits words them "NJCAA" and "CCCAA".

Coverage, researched 2026-11-18 (the method is DATA-SOURCES §1.13): **soccer, 8 commitments**, all in soccer, at
four schools. Saara Lahtela (Homestead) and Teagan Kaefer (Los Gatos) signed with Santa Clara, whose release of
Nov 12, 2026 names both with their high schools. Abby Nelson (Los Gatos) committed to Cal, Avery Edson (Los Gatos)
to Hawaii, Allison Park (Leland) to Illinois and Brooke Neschleba (Los Altos) to Brandeis, all high confidence.
Kailani Bock (Leland) to UC San Diego and Isabella Cain (Los Gatos, class of 2028) to Princeton are medium: each
rests on TopDrawerSoccer's commitment lists, matched by class year and hometown. **Basketball: none** among 216
juniors, 64 sophomores and 7 ungraded rows. Recall is partial (each file's `notes` say where).
