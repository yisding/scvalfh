# League rules — how each league's table is computed

The five Northern California leagues this site covers agree on the points (3 for a win, 1 for a tie, 0
for a loss) and the ordering key (points; the EAL uses points to decide its title and publishes no
standings, so this site extends them to the table). Four of them can end a league game in a tie; the EAL
decides a level varsity game with 1 v 1s. The four Southern California leagues (the Sunset and the San
Diego Section's City, North County and Metro conferences) publish no points rule, no standings and no
schedule at all: this site orders their tables by its own 3-1-0 points and says so on every page
(`orderScope: 'site'`). The Southern Section's five LA independents (Bonita, Chaminade, Glendora,
Harvard-Westlake and Thousand Oaks) are not a league; the site tables their games against each other by its
own 3-1-0 points: see [LA independents](#la-independents).
The leagues differ in the tiebreak chain, in how a tie among three or more teams is worked through, in how a division champion is
named and in what the postseason looks like. Every rule below is data in `src/catalog/leagues/config/` (a file per league) with the
by-law citation beside it; one engine (`src/domain/standings/engine.ts`) runs them, and `/about#rules-<league>`
prints them on the site. Where the documents say something this site cannot compute (a coin flip,
a blind draw, a play-in game), the teams **share a place** and the page says which rule decides it.
It never guesses an order.

Sources are the league's own documents as of 2026-10-02 (for the EAL, the CIF Northern Section's Field Hockey Guidelines, as of 2026-10-04; for the Sunset and the San Diego leagues, the Southern and San Diego Sections' documents and MaxPreps' schedules, as of 2026-10-06): see "Official sources" in each section and
`docs/DATA-SOURCES.md` for URLs, hashes and how the schedules are kept current. SCVAL's by-laws
are also quoted in `docs/BYLAWS-2026-27.md`.

## How the engine reads a tie

1. Teams are ordered by points; teams level on points form a *bucket*.
2. A bucket is resolved by walking the league's *chain* of stages in order. A stage that cannot
   separate the teams (all keys equal) is skipped; a stage that is *not applicable* is skipped too: when one of
   the tied teams has played none of the others, that is every stage read from the games among them (head-to-head,
   and their goal difference). SCVAL field hockey and soccer alone count such a team as 0.
3. **Multi-team procedure.** The leagues differ here, and the difference changes results:
   - `partition-restart` (SCVAL, PCAL, EAL, Sunset, San Diego): a stage splits the bucket into a better and a worse group;
     each group restarts the chain from its first stage, using only its own members.
   - `seed-one-restart` (BVAL, MCAL): a stage picks the *one* best team for the current place; the
     chain then restarts among the rest for the next place.
4. A stage the site cannot compute (`coin-flip`, `ccs-points`, or a rule that does not exist,
   `no-rule`) ends the walk: the remaining teams share a place, listed by name, with the league's
   citation as the footnote. A stage that compares the tied teams on the teams placed above or below them ends it
   too when one of those games has not been played, or when the tied teams fared differently against teams that are
   themselves tied and so have no order to read them in; the footnote says which. A tie further down, not settled
   yet, is read only as far as its own order is certain.
5. Only games that count toward the division table are used: two teams of the same division, a
   league game by the league's own evidence (SCVAL and EAL: MaxPreps' league flag; BVAL, PCAL
   and MCAL: it is on the official schedule; the Sunset, the LA independents and the San Diego divisions:
   any game between two members inside league play, whatever MaxPreps' flag says; the Sunset counts one game a
   pair, so the earlier meeting of a pair that met twice does not count), never a tournament, neutral or postseason game.
6. A team with no results is named and listed last, never ranked by merit and never shown as 0-0-0.
7. A tie at the top is shown as "Level on points at the top" until the league's regular phase is
   over; only then does the league's co-champion label appear.

Places use standard competition ranking: two teams sharing 3rd are both 3rd and the next is 5th.

## How a game's result is read: overtime, shootouts and level scores

Every final carries a recorded result, `Game.result` (`src/model/game.ts` GameResult), decided in one place
(`src/domain/results/result.ts`) and stored in the snapshot:

- **winner**: home, away, or nobody (a tie). Every W, L and T on the site is this (`sideOutcome`).
- **ending**: `regulation`, `overtime`, `shootout`, `forfeit`, or `unstated` (level in play, one side credited
  the win, and no source says how the level score was broken).
- **certainty**: `confirmed` (an official sheet, a cited correction, or a second source that corroborates it),
  `reported` (one source, nothing contradicts it: nearly every game), `inferred` (read from a rule or from
  two sources' scores, and the basis says which), `disputed` (another source records a different outcome, or
  MaxPreps' flags contradict its own score).
- **basis**: one sentence on what the record rests on, printed on the game page.

The score a game shows is always the score in play (regulation plus overtime): `home.score` / `away.score`.
A tiebreak tally is kept apart in `shootout`, the overtime periods in `otPeriods`, so goals for and against,
goal difference and the ratings never count a shootout as goals.

**How sources write a game settled after a level score** (read on the 2026 data):

| Source | Writes | Example |
|---|---|---|
| MaxPreps | the level score, one side marked W and the other L, no tally | Escondido 0, El Capitan 0, Escondido W |
| MaxPreps | or the shootout tally as the score of a regulation game | Tamalpais 3, Marin Catholic 1 (it was 0-0) |
| si.com, cifsshome.org | the level score plus one goal for the winner, as the San Diego officials' procedure credits it | Escondido 1-0 |
| si.com, cifsshome.org | or the level score plus the whole tally | Vista 3-2 where MaxPreps has 0-0; Mission Vista 4-3 where MaxPreps has 1-1 |
| San Diego Section bracket sheet | the score and the shootout apart | "1-1 (2-1 SO)" |
| a press report | everything | "scoreless after regulation and two overtimes … won 3-1 in the shootout" |

**Every source is wrong now and then, so they are weighed against each other.** The sources for a score are
MaxPreps' score and flags, si.com's and cifsshome.org's scores (kept on the game where they differ), the San
Diego Section's bracket sheet, a cited correction, and each team's own box score on MaxPreps: its scorers'
goals, its goalkeepers' goals against and overtime minutes, entered apart from the score (about 7% of the
sides with goals tracked do not total the game's score, so a box score never decides alone).

| The sources say… | Recorded | Example |
|---|---|---|
| two sources agree on another score, and no box score has MaxPreps' figure where they differ | that score, `inferred`; MaxPreps' kept in `provenance.adjudicated` | San Pasqual 0, Mission Hills 1 on MaxPreps; si.com 1-2 and Mission Hills' box score 2 goals: **1–2** |
| one source differs and a box score has MaxPreps' figure | MaxPreps' score, `confirmed` | Carmel 4, Santa Catalina 0; si.com 3-0; Carmel's box score 4 |
| one source gives a different outcome and nothing settles it | MaxPreps' score, `disputed` | Salinas 1, Santa Catalina 0; si.com 1-1 (until a reporter's post settled it as 1-1, 2026-12-22) |
| level with the winner marked, and both teams' box scores total the level score | the game was level in play, so it was settled after it: `shootout`, `inferred`, no tally | Saint Francis 1, Archbishop Mitty 1 (CCS semifinal): one goal in each box score |
| a goalkeeper's box score has overtime minutes and MaxPreps counts no overtime | one overtime period (`provenance.overtimeEvidence`) | Los Altos 2, Stevenson 2: 7 overtime minutes, the SCVAL period |

Two more rules came out of the data audit of 2026-11-13. With no other source's score at all, the two teams'
own box scores are enough when they agree with each other and not with MaxPreps (Pleasant Valley 6, Lassen 1:
Pleasant Valley's scorers total 7 and Lassen's goalkeeper conceded 7, so 7–1). And a box score that repeats
another of the same team's, player for player, is a copy filed under the wrong game and is no evidence: Westview's
box for its 0-0 with Poway on Aug 22 is its box for their 1-0 of Sep 12, so that game stays 0–0 and `disputed`
(cifsshome.org has 1-0) and is not rescored.

A level score with the winner marked and a forfeit are never rescored: the other sources' higher scores there
are the shootout (below) or a convention for a forfeit's nominal score. The site applies these when it loads the
snapshot, with the player-stats file of the same commit (`src/store/season/snapshot.ts`); a live pipeline run applies them with
the player-stats file on disk, so the stored record can trail a new box score by one run.

**What the site records**, in the order it is decided (`finalizeResults`, the pipeline's step 11c, and again
when a stored snapshot is loaded):

| A final that is… | Recorded as | Shown as |
|---|---|---|
| named in the fixture ledger’s result (src/domain/corrections/) (a cited report) | the goals in play, overtime and tally the source gives; MaxPreps' version kept in `provenance.resultCorrection`; `confirmed` | 0–0 `(3–1 SO)`, with the citation |
| a forfeit | the win and the loss; no goals for or against | `F` |
| decided on goals | `regulation` or `overtime`; an overtime win is a full win | `OT`, `2 OT`; basketball `3 OT` and up; soccer always `OT` |
| level, between two teams of a section whose rule ends every level varsity game with a shootout (the EAL; the San Diego Section outside a tournament), marked W and L | the marked side's win | EAL: `SO` (`inferred` from the rule and its box scores). San Diego: see the next three rows |
| level, marked W and L, in a **postseason** game, a **tournament** game (MaxPreps' contestType 2), or any **basketball** game | the marked side's win (`src/domain/postseason/tied-final.ts`): the game was played to a winner | see the next three rows |
| …and a second source records the level score **plus one goal** for the winner | `shootout`, `confirmed`, no tally | `SO`, "won in a shootout" |
| …and a second source records the level score **plus a tally** (both sides raised) | `shootout`, `inferred`, the tally stored with its source (`provenance.shootoutSource`) | 1–1 `(3–2 SO)` |
| …and nothing else, or a second score that may be a tally or another score (2-0 where MaxPreps has 0-0) | `unstated`, `reported` | the level score, no tag, "credited with the win"; the page says what each source has |
| level, marked W and L, in any other regular-season game | a tie, `disputed`; where si.com has a decisive score, that score is published instead (D2 rule 4a) | the level score; the page prints MaxPreps' flags |
| level, marked T and T or unmarked | a tie; `disputed` if another source gives a winner (Westview 0, Poway 0, Aug 22: cifsshome.org has 1-0) | the level score (`OT` if a period was played) |
| any score another source records with a different winner | the published score, `disputed` | the score; the page names the other source's |

A tournament game marked T and T stays a tie: pool games end level, and 22 of the 24 level tournament finals of
2026 are marked that way. A tournament game marked W and L was played to a winner (owner decision, 2026-11-13).

On 2026-11-14 the field hockey site's 964 finals record as 938 in play (44 of them in overtime), 3 forfeits, 19
shootouts (14 confirmed, 4 reported, 1 inferred), 2 rescored from two agreeing sources and 2 unstated (Huntington
Beach 0, Hockaday 0 and San Pasqual 0, Westview 0, whose pages show no shootout column); 2 of those in play are
disputed. The games this changed: Saint Francis 1, Archbishop Mitty
1 (CCS semifinal, Nov 11) was a tie in both teams' records while the bracket advanced Saint Francis; Huntington
Beach 0, Hockaday 0 and University 0, Gilroy 0 were ties; Mission Vista–Westview was published as si.com's 4-3
and is now 1–1 with a 3–2 shootout; Tamalpais–Marin Catholic was 3-1 and is now 0–0 after two overtimes with a
3–1 shootout; Vista–Escondido gained its 3–2 tally from cifsshome.org; Escondido–El Capitan and Canyon Crest
Academy–Rancho Bernardo are confirmed shootouts. Each team's record now equals MaxPreps' where it had differed
on these games. The CCS's own tie procedure for a playoff game was not read (cifccs.org refused the request for
its bylaws) [U]; the Saint Francis game's shootout and its 5–2 tally are from MaxPreps' own page for the game.

**Recorded from a better source on 2026-11-13** (the fixture ledger’s result, src/domain/corrections/): the shootout tallies MaxPreps'
game pages print and its schedule feed does not carry (Saint Francis 5–2 over Archbishop Mitty in the CCS
semifinal; Pleasant Valley 3–2 over Chico in the EAL Super Regional final); from the San Diego Section's bracket
sheet, Olympian 6–0 over Sage Creek (a quarterfinal MaxPreps still lists with no score) and the overtime in
Mission Bay 3–2 La Jolla Country Day; and from cifsshome.org, Helix 2–1 over Bonita Vista (Oct 7, unscored on
MaxPreps; one school-entered source, so `reported`). A correction can score a game MaxPreps lists with no score.

**Read from MaxPreps' game pages on 2026-11-14.** The page for a game (not the feed the pipeline reads) has a
box with a Final column, which is the goals in play, and after a shootout an SO column. Fourteen games now carry
what their page shows, each as a correction with its citation: the shootout tallies of Eastlake 2–0 Clairemont,
Mt. Carmel 2–0 Poway, University City 3–2 Rancho Bernardo, Cathedral Catholic 3–2 Canyon Crest Academy, Canyon
Crest Academy 3–1 Rancho Bernardo, Mission Vista 3–2 Westview, University 3–2 Gilroy and Chico 2–1 Davis; three
one-goal San Diego results whose page has an SO column and so are read as a level score and a shootout, the one
goal being the credit (La Jolla–Scripps Ranch, Mission Bay–Cathedral Catholic, Del Norte–Mission Hills; marked
`reported`, since no source says it in words); Vista–Escondido, whose tally is 3–2 on cifsshome.org and si.com
and 4–3 on MaxPreps' page (`reported`, 3–2); and two overtime counts that are period scores entered in overtime
columns (Hollister 3–1 Greenfield, Corning 2–0 Bella Vista: no overtime). A correction can also name the winner
of a tiebreak with no tally (`shootoutWinner`): Granite Hills 0, Hilltop 0 (Oct 30, East County Sports), and
Pleasant Valley 0, Chico 0 on Sep 2, which MaxPreps has as 1-0 after three overtimes and Chico's own account
calls double overtime and shootouts. Reading these pages in the pipeline, for every level final with the winner
marked, is the follow-up that would make the corrections unnecessary.

**Games the feeds do not carry** (owner decision, 2026-11-14: a game an official league or section source has is
on the schedule whether or not MaxPreps lists it).

- *A league's own fixture.* An official fixture no source lists is a game on the schedule
  (`src/domain/results/fixture-games.ts`, contest id `official:<date>-<away>-at-<home>`): the schedule's date, start
  and host, counted for its division, no score. Before its day it is scheduled; after it, "score not reported",
  never 0-0. It goes the day a source lists the game, which takes over its page: the same URL when the date is
  the same (`/game/<date>-<away>-at-<home>`), a redirect to the new one otherwise (the next run records it in
  `supersededGames` and the game's `aliases`; `src/domain/games/game-urls.ts`). On 2026-11-13 that is one PCAL fixture (Santa Catalina at
  Greenfield, Oct 6), 88 girls soccer fixtures and 26 boys basketball fixtures. The PCAL one has had a score since 2026-12-22 (Santa Catalina 2, Greenfield 1, a listing in
  the fixture ledger that names the league's fixture). The site adds them when it reads
  the snapshot; the stored file keeps them as fixtures for the pipeline's matcher.
- *A game from another official source* (the fixture ledger’s listings, src/domain/corrections/, each with its citation). Poway's forfeit to
  Valley Center on Oct 30 is on the San Diego Section's score listing (cifsshome.org) and on no MaxPreps schedule;
  it counts in the Palomar table, as the pair's second meeting. The Tournament of Champions third-place game,
  Edison 3–2 Newport Harbor in sudden-death overtime (Daily Pilot, Oct 30). And the EAL Super Regional of Oct 31,
  from the day's game schedule the owner gave (a Google Sheet, home listed first): Chico v Corning and Lassen v
  Bella Vista at 8:30; Davis v Chico and Pleasant Valley v Bella Vista at 10:00; fifth place Corning v Lassen at
  12:30; third place Davis v Bella Vista at 1:30; the final at 2:30. MaxPreps has two of the seven (Pleasant
  Valley 2–0 Bella Vista, and the final, Pleasant Valley over Chico 3–2 on 1 v 1s after double overtime). The
  other five are listed with the winner where a source names one (Chico over Corning and Davis, from Chico High
  field hockey's own account; Bella Vista over Lassen; Davis over Bella Vista for third, the owner citing Stick
  Together) and with no score: none is published, and none is guessed. A game listed that way carries W and L
  on its sides and no score, so the bracket advances the winner and no record counts the game. The event is
  drawn as a bracket on /playoffs (`#eal-bracket`, `src/site/shared/brackets/outside-tournament-bracket-view.ts`): the first
  round, the semifinals and the final, the top two on byes, then the third- and fifth-place games; no seed is
  printed.
- *A game reported before its day* (the fixture ledger’s listings, src/domain/corrections/, with `reportedOn`). An added game normally joins
  only a snapshot stamped on or after its own day; one with `reportedOn` joins every snapshot stamped on or after
  the day it was reported, so it is on the schedule before it is played: scheduled, then "score not reported"
  after its day, until a feed lists the pair that day (an earlier run's `official:` id then maps to the feed's
  contest in `supersededGames`). Its `jv` gives the JV game, which `src/domain/levels/jv-added.ts` lists
  (`added-jv:<date>-<away>-at-<home>`) until a JV game of the pair is listed within three days of it. Boys
  basketball: Santa Teresa at Cupertino, Tue Nov 24, 2026, varsity 7:00 and JV 5:30, non-league, given by the
  owner on 2026-11-14 with Cupertino's own printable schedule (chs.fuhsd.org, updated 11/11/26) and on neither
  school's MaxPreps schedule that day.
- *A league game MaxPreps types otherwise* (`leagueGameOverrides`). Granite Hills at Southwest, Oct 16, is on the
  Metro Conference schedule and typed a tournament game; it counts, so Metro South Bay is twelve games and
  Granite Hills 6-0. The two Hilltop at Granite Hills games on Oct 29 and 30 are both real (East County Sports).
- *A league game the schools moved* (`leagueGameOverrides` too). In a league whose tables count games between members
  inside its league-play dates (the PSAL in volleyball, basketball and soccer, the PCAL in the first two), a game the
  league's own schedule has inside those dates and the two schools played before or after them still counts. Each is
  named by its contest, with the date the league's schedule gives it (`src/catalog/leagues/config/<sport>/{pcal,psal}.ts`).
  The dates themselves stay the league's, so a non-league meeting of two members outside them counts for nothing.
- *A scrimmage is not a game.* Presentation at Willow Glen, Aug 31, is excluded, and so are five volleyball rows of
  Aug 24 and 25, 2026 that MaxPreps' own notes call scrimmages. So, in boys basketball, are El Camino
  at Woodside, Nov 18 (MaxPreps' own note says scrimmage), and Los Altos' unscored rows at Woodside and at Gunn, Nov 16
  and 17: the CCS calendar allows only scrimmages before Nov 19.
- *A forfeit a league records.* The AAA's boys basketball schedule marks June Jordan's first two Division 2 games as
  forfeits: Dec 8 to Lycée Français, which MaxPreps lists with no score, and Dec 10 to Ruth Asawa SOTA, which it does
  not list. Both count in the table, with no points for or against, and June Jordan's later games are excluded.
- *Where a final is played.* A Section round with one named site is at that site, a neutral one, whoever a feed
  lists as host: the San Diego Section's three finals are at La Jolla High School (`src/domain/postseason/round-site.ts`).
- *Where a playoff game is filed.* A San Diego Section playoff game is listed under the Section's playoffs on a
  day page, never under a conference, even when both teams are in one (Canyon Hills v Bishop's, the Open final).

To record a result from a better source, give the game's fixture in the ledger (`src/domain/corrections/<sport>.ts`,
docs/DATA-SOURCES.md §4.1) a `result`: both teams' goals in play, the overtime periods, the tally (or null) and the
citation. A game with no fixture yet gets one: its day, host and visitor, and `sources.maxpreps`, its MaxPreps
contest. The next load applies it and recomputes the two teams' records. A forfeit also names the team that forfeited
(`forfeitBy`), and its goals are a nominal score.

**A winner with no score.** Where a source names the winner of a game MaxPreps lists with no score and gives no
score, the fixture's result has `goals: null` and `winner`. The sides are marked W and L, the game stays "score not
reported", and its page says who won and from where (`provenance.reportedWinner`). The bracket advances the
winner and names a final's winner as champion; no record counts the game. When MaxPreps or the Section's sheet
scores the game, that score stands and the correction does nothing. San Diego finals, Sat Nov 14, 2026 (owner,
2026-11-15): Division I, San Marcos 4–2 Poway (three goals by Arden Pantel, one by Brenna Kirsch; an Instagram
post of the game, `reported`). The Open final, Bishop's v Canyon Hills, carries no correction: the owner's 1–0
(2026-11-15) was withdrawn on 2026-11-16 as wrong, and the game is MaxPreps' alone.

**Overtime.** An overtime record the rule cannot give is shown without its overtime tag and explained on the
game page (`overtimeDoubtOf`, `src/site/shared/games/how-decided.ts`). That applies to a regular-season game between
two teams of a section that plays one sudden-victory period and then a shootout: more than one period recorded
(Pleasant Valley 1, Chico 0, Sep 2: three), or one period and more than a goal between the sides (Corning 2,
Bella Vista 0, Oct 5). Either may be a shootout win stored as goals. Everywhere else MaxPreps' count stands. A
coach's note that says overtime where MaxPreps records none is believed (`overtimeFromNote`), with the count it
names ("3OT", "triple overtime"); in field hockey only on a level or one-goal score, since its overtime is
sudden victory, and in soccer and basketball on any score.

---

## SCVAL — Santa Clara Valley Athletic League (CCS)

**Divisions.** De Anza (7 teams, 12 league games each) and El Camino (8 teams, 14 league games each),
a double round robin inside each division; league play Sep 9 – Oct 28. Tables are per division.

**Points and order.** 3 for a win, 1 for a tie, 0 for a loss; standings are the order of points
(SCVAL Field Hockey By-Laws 2026-27, Article VI §2). Games between two members of the same division
are the only ones that count toward the division record (Article VI §1). Overtime is one 7-minute
sudden-victory period; still tied means the game ends in a tie (Article IV).

**Chain** (multi-team procedure: `partition-restart`; the chain restarts from the first stage once
any team is broken out):

| Stage | Rule | Citation |
|---|---|---|
| 1 | better head-to-head record among the tied teams | Article VI §3 |
| 2 | greater number of wins in division play | Article VI §4 |
| 3 | least goals given up between the tied teams | Article VI §5 |
| 4 | goal differential between the tied teams | Article VI §6 |
| 5 | coin flip (not computable; the teams share a place) | Article VI §7 |

If two tied teams never played each other, the head-to-head stage counts as zero for both and does
not separate them (the site's behaviour since launch, pinned by its golden tests).

**Co-champions.** A tie at the top of a division means co-champions (Article VI §2). The site's
label is "Co-champions".

**Postseason** (CCS ladder; SCVAL holds 7 of the 16 CCS berths): Article VII §2 — the first three
in each division are automatic qualifiers; fourth place plays in; the play-in loser and both
fifth-place teams are submitted for at-large consideration; 6th and below have no automatic berth.
On **Fri Oct 30** the four De Anza places meet the four El Camino places (#1 v #1 … #4 v #4);
#1 to #3 are for CCS seeding, not qualification, and #4 v #4 is the play-in for the 7th automatic berth. In 2026 the
schools played two of the four a day early: #1 St. Ignatius at Mitty and #3 Palo Alto at Valley
Christian (MaxPreps' venue field reads "SCVAL Crossover Game", and it marks the game a playoff) are
Thu Oct 29, #2 Saint Francis at Los Gatos and the #4 play-in Fri Oct 30. So each pairing in
`src/catalog/leagues/config/field-hockey/scval.ts` keeps the schedule's `date` (Oct 30) and carries a `window` (Oct 29–30): a De Anza–El
Camino game dated inside it is the crossover (`src/domain/games/classify.ts` rule 1, ahead of MaxPreps' playoff
flag), the pairing card takes the game's own date, and a seat two level teams spanned (Mitty and
Los Gatos, co-leaders of El Camino) narrows to the one the league paired. The CCS
championship follows (entries due Nov 2, quarterfinals Nov 7, semifinals Nov 11, final Nov 14).
The site's words (2026-10-29/30, `src/domain/postseason/play-in-outcomes.ts`, `src/site/features/playoffs/team-postseason-line.ts`): a crossover card reads "For CCS
seeding, not qualification."; only a team with an automatic berth, the play-in or at-large consideration gets the
crossover sentence on its team line, and 6th and lower read "No automatic berth; at-large berths are the CCS
committee’s call."; once the play-in is final its winner reads "Won the play-in" ("Won the 4th-place play-in: an
automatic CCS qualifier.") and its loser "Lost the play-in" ("Lost the play-in; SCVAL submits the loser for at-large
consideration.", Article VII §2), and a final crossover adds "<winner> beat <loser> <score> in the #n v #n crossover on
<date>; CCS uses it when it seeds." Never "eliminated". The CCS seeds are the committee's: the site prints them only
from `data/field-hockey/ccs-bracket-2026.json`, which the owner fills from the published MaxPreps bracket after the Nov 2 meeting
(each CCS division numbered 1-8; DESIGN §31.3).

**Official sources.** The two schedule grids as PDFs (De Anza and El Camino), read live every run and
parsed with `pdftotext`; the by-laws PDF; the standings index (polled for a 2026-27 standings
file). Membership comes from the grids.

**Known data gaps.** Wilcox is on De Anza's official grid but is not fielding a team in 2026, so De
Anza has 7 teams and its 14 grid fixtures are dropped. MaxPreps' De Anza table has 7 rows for the same
reason. MaxPreps' table is trusted for a full cross-check (record, goals, place and win percentage).
Scores MaxPreps lacks may be backfilled from si.com under the rules in `docs/DATA-SOURCES.md` (§5.2).

---

## BVAL — Blossom Valley Athletic League (CCS)

**Divisions.** Mt. Hamilton (6 teams: Branham, Christopher, Gilroy, Leigh, Leland, Willow Glen) and
Santa Teresa (6: Del Mar, Live Oak, Prospect, Silver Creek, Sobrato, Westmont); a home-and-home
double round robin inside each division, 10 league games each; league play Sep 17 – Oct 30.

**Points and order.** 3 for a win, 1 for a tie; division placement is the order of team points
(BVAL Field Hockey By-Laws, rev. 8/13/24, §6a). Overtime is one 7-minute 7v7 sudden-victory period;
still tied means a tie (§1a).

**Chain** (multi-team procedure: `seed-one-restart`; a stage that cannot be computed because two
teams never met is skipped):

| Stage | Rule | Citation |
|---|---|---|
| 1 | head-to-head; with three or more tied, a 3-1-0 mini-league among them | §6b |
| 2 | more division wins | §6c |
| 3 | head-to-head goal differential among the tied teams | §6d |
| 4 | fewest goals allowed in division play | §6e |
| 5 | coin flip (not computable; the teams share a place) | §6f |

**Co-champions.** "If there is a tie, both teams shall be declared Division Champions" (§6a). The
label is "Division co-champions".

**Postseason** (CCS ladder; BVAL holds 4 of the 16 CCS berths) — §7a:

| Division | Place | Outcome |
|---|---|---|
| Mt. Hamilton | 1st-3rd | BVAL #1-#3, automatic CCS qualifiers |
| Mt. Hamilton | 4th | plays at the Santa Teresa champion Sat Oct 31, 11 AM, for BVAL's 4th berth |
| Mt. Hamilton | 5th and lower | no automatic berth (at-large is the CCS committee's call) |
| Santa Teresa | 1st (the champion) | hosts Mt. Hamilton #4 on Oct 31 |
| Santa Teresa | 2nd and lower | no automatic berth |

BVAL's by-laws do not say whom it submits for at-large berths. The site never writes "eliminated";
places off the ladder read "No automatic berth". Once the play-in is final (2026-10-30,
`src/domain/postseason/play-in-outcomes.ts`) its winner reads "Won the play-in" ("Won the play-in: BVAL’s fourth automatic CCS
berth.") and its loser "Lost the play-in" ("Lost the play-in; no automatic berth remains, and at-large berths
are the CCS committee’s call."), and the play-in card adds "Winner: <team> — BVAL’s 4th automatic CCS berth".

**Official sources.** The two division schedules, Google Docs revised 9/20/26 (Mt. Hamilton) and
9/22/26 (Santa Teresa); 60 fixtures bundled in `data/field-hockey/official/bval-2026.json` and hash-checked every
run. The by-laws are a Google Doc. A league game counts when it matches a fixture; MaxPreps'
`contestType` 2 and 4 (tournament, neutral) never count.

**Known data gaps.** None in MaxPreps' two tables: each holds its division's six teams (read 2026-12-24). The
cross-check of Santa Teresa compares records only. BVAL
revised both schedules after the research copy was made; a new revision is flagged but never
applied automatically.

---

## PCAL — Pacific Coast Athletic League (CCS)

**Division.** One division of 7 teams (Carmel, Greenfield, Hollister, Monterey, Salinas, Santa
Catalina, Stevenson), a double round robin in 2026, 12 league games each; league play Sep 2 – Oct 29
(the last allowed league date is Oct 31). The site shows no division picker and no division label;
its table is "League table". (York plays JV only and is not covered.)

**Points and order.** 3 for a win, 1 for a tie; standings are the order of points (PCAL Sports
Rules — Field Hockey, Jan 2022, §1.7). Overtime applies only to single round robin or bracket play,
so a league tie is one point either way (§1.6.4).

**Chain.** PCAL's by-laws (rev. May 2025) break ties only for the two automatic CCS berths (§23.3),
so the chain is keyed by **where the tied points bucket starts**:

| Bucket starts at | Chain |
|---|---|
| 1st (co-/tri-champions) | head-to-head (§23.3, three level: a three-way head-to-head, then a two-way among those still level); then the record against each lower-placed team in standings order, one team at a time (§23.3.1(b)); then the CCS-points step, a coin flip or a blind draw |
| 2nd | head-to-head; then the record against each higher-placed team from the champion down (§23.3.3); then the record against each lower-placed team (§23.3.3(c)); then the CCS-points step, a coin flip or a blind draw |
| 3rd or lower | none: PCAL defines no tiebreak, so the teams stay level, listed by name |

The CCS-points step applies only to sports seeded by CCS points, and the coin flip or blind draw is
drawn by the Commissioner; the site cannot compute either, so those teams share a place.

**A comparison with a placed team stops the chain when it cannot be made** (§23.3.1(b) /
§23.3.3(c) for the lower-placed step, §23.3.3 for the higher-placed one). The walk compares the
tied teams' points against one placed team at a time; if the tied teams have not all met that team,
or have not met it equally often (an unplayed fixture, mid-season), nothing is invented: the chain
stops there and the teams stay level, on the CCS-points / coin-flip / blind-draw step, sharing a
place. It does not move on to the next placed team or the next step.

**Multi-team procedure: `partition-restart`** (PCAL By-laws §23.3.2, a-b). Three teams level for
first: the three-way head-to-head places the best and the worst of the three, and the two still
level restart with a two-way head-to-head. (A seed-one restart would wrongly re-run the pair that
already played its way through the three-way table.) If two teams never met, the head-to-head
stage is skipped rather than invented; a record-vs-placed-team stage that cannot be made stops the
chain instead (above).

**Co-champions.** Two teams level at the top are co-champions and three are tri-champions (By-laws
§22.3); the label is "Co-champions (tri-champions when three are level)".

**Postseason** (CCS ladder; PCAL holds 2 of the 16 CCS berths, down from 3 by the CCS Field Hockey
Committee report of 2025-11-20 §IV) — Rules §1.8.1: the top two of the final standings are
automatic CCS qualifiers. 3rd and lower have no automatic berth and may apply for an at-large
berth (By-laws §23.4). There are no PCAL pairings; the next game is the CCS bracket.

**Official sources.** One PDF schedule (2026 FINAL); 42 fixtures bundled in
`data/field-hockey/official/pcal-2026.json` and hash-checked every run. The grid's codes `STE CAR HOL MON SAL GRE
CAT` map to the registry; `CAT/YOR` and `SCAT` are Santa Catalina. A game counts when it matches a
fixture, including a game MaxPreps moved by up to two weeks.

**Known data gaps.** MaxPreps' PCAL table is **informational only**: MaxPreps is missing some of PCAL's
official league games and dates others differently (on 2026-10-02, 8 of the 42 fixtures had no
MaxPreps contest), so its records differ from ours. The cross-check shows league record only. This is
the league where si.com backfills do the most good; each one is listed on `/about#backfills`.

---

## MCAL — Marin County Athletic League (NCS)

**Division.** One division of 9 teams (Archie Williams, Redwood, Tamalpais, Berkeley, Lick-Wilmerding,
San Francisco University, Marin Catholic, Convent of the Sacred Heart, Marin Academy), a double round
robin of 16 league games each (Handbook §8a); league play Aug 24 – Oct 22. No division picker or
label; the table is "League table".

**Points and order.** 3 for a win, 1 for a tie (MCAL Field Hockey Handbook, rev. 10/19/24, §7a);
"the MCAL placement will be the order of team points" (§7a). There is no regular-season overtime
(Field Hockey Handbook §9, "there is no overtime in regular season play"; the General Rules have no
overtime text), so ties stand. If the season ends with games unplayed, the General Rules
replace points with winning percentage; the standings page notes this and will show that order if it
happens.

**Chain** (MCAL Tie-Breaking Criteria, rev. 3/26; multi-team procedure: `seed-one-restart`, "the
criteria will start over" for each next place):

| Stage | Rule | Notes |
|---|---|---|
| 1 | head-to-head winning percentage among the tied teams | skipped if any of the tied teams never met the others |
| 2 | record against the teams above the tie | skipped for a tie at the top, or if a team has no games against them |
| 3 | spring draw numbers, lowest wins: Archie Williams 1, Redwood 2, Tamalpais 3, Berkeley 4, Lick-Wilmerding 5, San Francisco University 6, Marin Catholic 7, Convent 8, Marin Academy 9 | draw numbers are distinct, so every place is decided except the last tournament place |

**The last tournament place (6th) is decided on the field.** The Criteria apply stages 1-3 to every
play-off position "except for the 6th place". For a points group that spans 6th and 7th:

- two teams, one of which won both meetings (2-0): the sweeper takes 6th;
- two teams that split, tied or have not both played: they share 6th (`play-in`) and a play-in game
  on **Fri Oct 23** decides it, hosted by the higher draw number;
- three teams tied on points for 5th-7th: draw numbers place the 5th seed and the other two share
  6th;
- a three-way or larger tie for 6th: stages 1-2 and then the draw number pick the two play-in
  teams; the remaining team is placed after them.

These last-place rules (the three-way 5th-7th draw and the play-in) are for teams tied **on
points** over those places. Inside a larger points tie, seeding one team at a time, a stage can
leave a subgroup level at its best mark (say three of five teams level on head-to-head); the
criteria then keep running among that subgroup alone to seed the one team ("the above criteria
will be used to break the tie, seeding one team"), and the last-place rules are not used for that
pick.

**Co-champions.** Equal points means co-MCAL Champions (§7a), labelled "MCAL co-champions". The
regular-season points leader is MCAL Champion; if a different team wins the tournament, it also
receives a pennant.

**Postseason** (a league tournament, not a section playoff; the NCS and CIF hold no field hockey
championship). Six teams qualify (the 2026 play-off sheet; the Handbook's §8b says four, and the
sheet and the 2025 tournament use six, so the site follows the sheet and says so):

| Seed | Outcome |
|---|---|
| 1-2 | semifinal bye (Wed Oct 28) |
| 3-6 | quarterfinal Mon Oct 26: 5 at 4 and 6 at 3 |
| 7th and lower | below the tournament line |

Play-in (only if needed) Fri Oct 23; quarterfinals Mon Oct 26; semifinals Wed Oct 28 (the
lowest-ranked remaining seed at #1, the highest-ranked remaining of seeds 3-6 at #2, confirmed by the
2025 bracket); final Fri Oct 30, all at 4:00 PM. The final was set for Tamalpais High School, 700
Miller Ave, Mill Valley (the play-off sheet; the schools' HomeCampus calendars name the turf "Tam Turf at
Bruce Grant Field/Sam Chapman Stadium") and moved to Redwood High School, 395 Doherty Dr, Larkspur, CA
94939: the MCAL's playoffs page has "Championship Game at Redwood" and "Moved to Redwood High School" (read
Nov 15, 2026), and MaxPreps still lists Tamalpais as host, so the fixture ledger’s host (src/domain/corrections/) puts the game at
Redwood and `finalSite` is Redwood; admission is adults $10, students, children and
seniors $5, pre-sale on GoFan, no booster passes or student body cards, lifetime MCAL, NCS and CIF
passes honored (the 2026 play-off sheet and the General Rules admission table); the General Rules add
that a playoff game at a higher seed's site "should not be considered" a home contest. The bracket
prints the venue, a Directions link and the admission line under the final (`finalSite`, src/catalog/leagues/config/field-hockey/mcal.ts),
and a finalist's Next card gets the Directions pill from the same address, since MaxPreps gives none.
Tournament games tied after two
overtimes go to a shootout (Handbook §9), and MaxPreps records the shootout tally as the score of a
regulation game: a one-goal result MaxPreps does not mark as overtime carries the shootout caveat
(`mayHideShootout`, src/domain/postseason/league-tournament.ts), an overtime goal (decider OT) carries none, and a result the
config sources in `resultNotes` prints that sentence instead. 2026: Tamalpais 3-1 Marin Catholic
(Wed Oct 28 semifinal) was 0-0 after two overtimes and a 3-1 shootout (Marin Independent Journal,
Oct 28, 2026); the two overtime wins (Marin Catholic 2-1 Lick-Wilmerding, Redwood 1-0 at
University) were overtime goals [V: Marin IJ]; and the final, Redwood 2-1 Tamalpais (Fri Oct 30), was
decided in regulation, its winner four minutes from the end of the fourth quarter (Redwood Bark, Nov 1, 2026), so
its note says that instead of the caveat. The title rule's source is the MCAL General Rules,
Pennants 1–3 (`https://www.mcalsports.org/Gen_rules/GeneralRules.pdf`): "If the winner of the playoffs
is different than the regular season winner, they will also be awarded a pennant."
Once the tournament is under way the site reads its results: each team's line says it is in the final, lost in a
round, or is the champion or runner-up (`tournamentOutcome`, src/domain/postseason/league-tournament.ts: "In the MCAL tournament final",
"Lost in the semifinal", "MCAL tournament champion"; a team lost, it is never "eliminated"), the home card and the
page lead with the next round's matchups or the champion, and after the final the title rule is applied in words
(the seed-1 points leader is the regular-season MCAL Champion; a different tournament winner also receives a
pennant). A level final MaxPreps does not flag W for one side decides nothing: the tournament stays in progress and
no champion is named until a winner is recorded. The final reads "3 Redwood at 1 Tamalpais", the game page's words:
the connector is "at" when the fixed site's own team is a finalist (2026-10-29).
Games dated **Oct 23 or later** between MCAL teams are tournament play
and never count in the league table, unless a maintainer lists a rescheduled league game as an
override.

**Official sources.** The 2026 schedule PDF (72 fixtures, bundled in `data/field-hockey/official/mcal-2026.json`
and hash-checked every run); the Handbook; the Tie-Breaking Criteria; the 2026 play-off sheet. Approved
schedule changes (two so far) are posted on the league's schedule-changes page, not in the PDF, so
that page's field hockey cell is hashed every run too.

**Known data gaps.** MaxPreps **orders its MCAL table by winning percentage**, not points, so its
places differ from ours; after Oct 22 it also counts tournament games in its league records, ours
never do. Its table is trusted for records and goals only (no place, no win percentage). Two of
MaxPreps' contests carry dates that differ from the official schedule after approved changes; the
official date is kept as the scheduled date. A MaxPreps ghost team (Del Norte of Crescent City) and
one spurious unscored contest are dropped on purpose (`/about#dropped`). MCAL's spring draw numbers
and the Tie-Breaking Criteria revision (3/26) are the league's; a new revision would change the
config by hand.

## EAL — Eastern Athletic League (NS)

**Division.** One division of 6 teams (Bella Vista, Chico, Corning, Davis, Lassen, Pleasant Valley), a
double round robin of 10 league games each (Guidelines §III.A.1); league play Aug 24 – Oct 28. "All
participating schools are considered to be in the same division" (§I), so the site shows no division
picker and no division label; the table is "League table". Red Bluff is still a 0-0-0 row in MaxPreps'
table but is not fielding a varsity team in 2026, so it is not covered. The league is the Northern
Section's, but two of its teams are not Northern Section schools: Chico, Corning, Lassen and Pleasant
Valley are, and Davis and Bella Vista are Sac-Joaquin Section schools that play field hockey in the
EAL. Pages that list the teams under the league print that note.

**Points and order.** 3 points for a win, 1 for a tie, 0 for a loss, "to determine the League
Championship" (CIF Northern Section Field Hockey Guidelines 2026-28, §VII.C.2). The Guidelines give no
rule for ordering the league table (the §III.E.1 Super Regional seeding criteria are quoted below and
not applied here), and the EAL publishes no standings, so the order of this site's table is our
computation: the same points, applied to every place. The standings page says so.

**Ties in a game.** A varsity game that is level after regulation gets one 10-minute sudden-victory
period, then 1 v 1s until there is a winner (§VII.E.4), so a league game never ends level. MaxPreps
records a 1 v 1 win as a level score with a win flag for one team and a loss flag for the other (Chico
1, Davis 1, 2026-09-28: Chico W, Davis L, and MaxPreps' standings count it as a Chico win). The site
counts the flags: that game is a win for Chico, a loss for Davis, and its goals stay 1-1. It shows an
"SO" mark ("decided on 1 v 1s" to a screen reader). The 1 v 1 tally is not shown. A level final
without those flags stays a tie. MaxPreps' record of the 2026-09-02 Pleasant Valley at Chico game
(1-0, three overtime periods) cannot be a real overtime count under §VII.E.4 and may be a 1 v 1 win
entered as a goal, so the game page shows the score as MaxPreps has it, with a note, and no overtime
mark. §VII.E.4 governs a varsity game, so the JV pipeline (`pnpm fetch-jv`) never reads a level EAL JV
final as a 1 v 1 win: a level JV score stays a tie, and W/L flags on one are kept as a contradiction.

**Chain** (multi-team procedure: `partition-restart`; no stage separates a bucket, so it is never used):

| Stage | Rule | Citation |
|---|---|---|
| 1 | no rule: the Guidelines break no tie in the league table (not computable; the teams share a place) | §VII.C; §III.E.1 |

Teams level on points share a place and the footnote cites the two clauses. The Super Regional
seeding criteria (§III.E.1) belong to the coaches and are not a table tiebreak.

**Co-champions.** "In the case of a tie, duplicate awards will be given" (§VII.C), so equal points at
the top means co-champions; the Guidelines add that a team must play all its league games unless the
vote waives it (§VII.C.1). The label is "EAL co-champions". It appears only after the regular phase is over and no
EAL league result is missing.

**Postseason** (the Super Regional, a Section-sanctioned, league-run tournament; the site draws no
bracket). "The top six (6) EAL/SRL schools will compete" (§III.E.1, §IV), Oct 30-31, 2026 (Fri-Sat), at
"an alternative site" (§III.E.1); the Section's playoff calendar lists the same dates with the site "TBA".
On 2026-10-29 the NFHS Network's CIFNS field hockey page listed "2026 CIFNS Field Hockey Postseason
Tournament - Part 1" (8:30 AM PDT) and "- Part 2" (1:30 PM PDT) at Pleasant Valley High School, Chico,
on Sat Oct 31, and nothing on Fri Oct 30; the Section's own pages were unreachable (CloudFront 403), so
the site keeps the official Oct 30–31 window and names the listing as the source of the site and the
streams (config `site`, `streams`; `/playoffs#eal` links both). There is no admission fee (Game
Management §VII). The `/playoffs#eal` card lists the Super Regional's games by day once MaxPreps has them, each
day headed by the round its rows' location names (2026-10-29); it is a results list, never a bracket or pairings.
2025's was at Pleasant Valley on Sat Nov 1 (NFHS "2025 CIFNS Field Hockey Regional");
Davis won it, 6-0 over Bella Vista in a semifinal and 2-1 in overtime over Chico in the final (MaxPreps,
contestType 5, the round in the row's location). With six teams, every team is inside
the top six, which is our application of the rule, not a Guidelines statement. The Guidelines' seeding
text is quoted verbatim and **not applied here**: "Seeding will be based on League record, Head-to-Head
Goal differential (Capped at six (6) per game, Goal against, Coin flip." Its punctuation does not say
whether that is four steps or five, and the coaches "set the criteria" (§II). The format is set at the
preseason tournament meeting (§IV) and none is published. A school with any score unreported by noon the
day after the last contest of the season is not eligible (§VII.J); results are reported to MaxPreps under
a separate rule (§XI.D), so this site never says MaxPreps feeds the seeding. NorCal and State
qualification are "Not Applicable" (§V, §VI).

**Official sources.** The Section's Field Hockey Guidelines 2026-28, a PDF with a creation date of
2026-06-10 (sha256 `68e73674a1f29bb24d827e842e5ab2adc7f58364ff1a54cd4ea2789377646020`), linked from
the Section's field hockey page (cifns.org/sports/fh/index), whose standings and schedule panels are
empty. There is no league website and no official EAL schedule or standings: league games are the games
MaxPreps marks as league games (as for SCVAL). On 2026-10-04 all 30 of them equalled, by date, away
team, home team and league flag, the 2026 grid on the EAL/SRL umpires' site (fieldhockeyumpires.org).
That grid is a cross-check only: it is not an official league or Section document, it is not linked
or bundled, and its times are JV start times. A league result is "missing" when MaxPreps marks a league
game dated before today and has no counted result for it.

**Known data gaps.** MaxPreps **orders its EAL table by winning percentage** (in 2025-26 it placed
6-4 Pleasant Valley above 7-5 Bella Vista), not points, so its places can differ from ours; its table
is trusted for records and goals only. It also lists Red Bluff (0-0-0, no games), which the site leaves
out. On 2026-10-04 two league games had no counted score at MaxPreps (2026-09-29 Pleasant Valley at
Corning and 2026-10-01 Corning at Chico), and they are listed on `/standings/eal`. The Section's Sport
Dates sheet gives a last contest of Oct 26 while the Guidelines say Oct 29; the last scheduled league
game is Oct 28 (Davis at home against Pleasant Valley), and the site uses the schedule. Prior-season
standings are not available (`/history/2025-26`): the EAL published none.

---

## Sunset — Sunset field hockey league (CIF Southern Section)

Tags: **[V]** read on the page or document named, 2026-10-06; **[U]** not verified (the reason is given).

**What it is.** A field-hockey-only grouping of eight Southern Section schools in Orange and Riverside
counties: Chaparral, Great Oak and Temecula Valley (Temecula), Edison, Huntington Beach and Marina
(Huntington Beach), Fountain Valley (Fountain Valley) and Newport Harbor (Newport Beach). It is **not**
the all-sports Sunset League, an Orange County league with different members (Los Alamitos and Corona
del Mar among them) [U: from a search snippet, not a league document]; the site names it "Sunset field
hockey league", in lower case because no source gives the grouping a title (MaxPreps and si.com say
"Sunset"), and its copy never writes "Sunset League" except beside "all-sports". MaxPreps' 2024-25
(`c538c7d2-…`) and 2025-26 (`1ab67ce6-…`) Sunset tables list these eight and two more, Bonita (La Verne)
and Chaminade (West Hills) [V]; the site lists those two with the LA independents (owner
decision, 2026-10-06; the section below says why). No Sunset website, bylaws, schedule or standings
document exists that we could find [U: not found, not proven absent]. For 2026-27, MaxPreps' Sunset
table (`aa46adc4-…`) lists five rows (Great Oak, Temecula Valley, Chaparral, Bonita, Chaminade) ordered by
conference winning percentage, and gives the five Orange County schools no league (a zero GUID) [V];
si.com's table, which the Section's own scores site (scores.cifss.org) shows, lists six of the eight,
Bonita and Chaminade, and two 0-0 rows (Westlake, Los Alamitos), and files Chaparral and Temecula Valley
under "Southwestern" [V].

**Which games count.** One league game for each pair of the eight, seven a team: a single round robin (owner
decision, 2026-11-14). All 28 pairs met outside a tournament between Aug 25 and Oct 20, 21 of them once and
seven twice [V: snapshot 2026-11-13]. The Section's schedule site, cifsshome.org, where each school enters its
own games, lists each game twice (once per school) with a game type [V: read 2026-11-14]: every one of the 21
single meetings is "League" in both entries, and for each of the seven pairs that met twice the later meeting
is "League" in both entries while the earlier one is "Non-League" in at least one. So the earlier meeting is a
non-league game (`rules.nonLeagueGames`, with the sentence its game page prints) and the later one is the
pair's league game:

| Pair | Non-league meeting | MaxPreps | cifsshome.org | League game | MaxPreps | cifsshome.org |
|---|---|---|---|---|---|---|
| Chaparral – Temecula Valley | Aug 25 | non-league | Non-League, Non-League | Oct 5 | league | League, League |
| Edison – Newport Harbor | Aug 26 | non-league | Non-League, Non-League | Oct 13 | league | League, League |
| Edison – Marina | Sep 3 | non-league | Non-League, Non-League | Sep 30 | league | League, League |
| Great Oak – Temecula Valley | Sep 4 | non-league | League, Non-League | Oct 2 | league | League, League |
| Chaparral – Great Oak | Sep 11 | league | League, Non-League | Oct 16 | league | League, League |
| Fountain Valley – Marina | Sep 11 | non-league | League, Non-League | Oct 12 | non-league | League, League |
| Edison – Fountain Valley | Sep 16 | non-league | League, Non-League | Oct 9 | league | League, League |

League play runs from Sep 15 (Chaparral at Edison, the first league game) to Oct 31 (the Section's last
allowable contest [V: 2026-27 Sports Calendar; Blue Book Bylaw 2006]); no document sets a first league date, so
Sep 15 is read off the games. Tournament (2) and postseason (4) rows never count. The classification stays
`membership` (owner decision, 2026-10-06; DESIGN §24.11): MaxPreps' league flag does not decide, because it
follows whichever scorekeeper entered the game [V: snapshot 2026-10-06]. It marks both Chaparral–Great Oak
meetings and neither Fountain Valley–Marina one, and the Orange County schools' games against each other are
flagged only when Edison enters them, so by the flag alone Fountain Valley, Marina and Newport Harbor would have
three league games each. From 2026-10-06 to 2026-11-14 the site counted every game between two of the eight,
which gave Edison ten games (first on 27 points) and Huntington Beach, unbeaten and the winner of their one
meeting, seven (second on 21). With one game a pair every team has seven: Huntington Beach 7-0, Edison 6-1,
Newport Harbor 5-2, Great Oak 4-3, Temecula Valley 3-4, Fountain Valley 2-5, Marina 1-6, Chaparral 0-7.
`gamesPerTeam` stays null, since no schedule is published and a set count means a double round robin, so the
site prints games played without "of N". MaxPreps also flags Great Oak's Aug 27 home win over Bonita; Bonita
is an independent here, so it counts for neither table [V].

**Points and order.** No league document awards points or orders the table, so the order is this site's
own 3-1-0 points (`orderScope: 'site'`), and every page says so instead of citing a league rule.

**Ties in a game.** Blue Book Article 200 adopts the NFHS rules and says nothing on overtime [V]. A game
between Sunset teams has ended level (Fountain Valley 1-1 Marina, Sep 11 [V], the pair's non-league meeting),
and two Sunset league games have been decided in overtime (Great Oak 2-1 Temecula Valley, Oct 2, one overtime
period [V]; Huntington Beach 1-0 Edison, Oct 8: cifsshome.org's note on one of its two entries says "Overtime"
[V: read 2026-11-14], MaxPreps records none, so the game's fixture in the ledger records one period), so each game is
recorded as it is reported: `leagueOvertime: 'none'` (D2 rule 4c, a phantom si.com 0-0, applies). The
Southern Section has no shootout rule (`SectionConfig.shootout` null).

**Chain** (multi-team procedure: `partition-restart`; no stage separates a bucket):

| Stage | Rule | Citation |
|---|---|---|
| 1 | no rule: no Sunset document exists that we could find (not computable; the teams share a place) | — |

**Co-champions.** No published rule names a champion; teams level on points at the top are shown level,
labelled "Sunset co-leaders" once league play is over.

**Tournament of Champions (not CIF).** Eight Southern Section teams, five Sunset (Huntington Beach, Newport
Harbor, Edison, Great Oak, Temecula Valley) and three LA independents (Harvard-Westlake, Bonita, Glendora),
play the Los Angeles Field Hockey Association's Tournament of Champions in the last full week of the season:
in 2026 round 1 Thu Oct 22, semifinals Tue Oct 27, the final and a third-place game Thu Oct 29 at Huntington
Beach High School [V: Harvard-Westlake Chronicle, Aug 25 2026 ("the Los Angeles Field Hockey Association
(LAFHA) Tournament of Champions"); Bonita's and Huntington Beach's own schedules name the rounds and sites;
MaxPreps, si.com and the CIF-SS widget carry the games]. No organizer publishes a site, a bracket or seeds,
so the site lists the games and never a seed. It is `SectionConfig.outsideTournament` (`TOC` in
`src/catalog/leagues/config/sections.ts`, window Oct 22–29): every game between two Southern Section teams dated inside the window
is tagged `outside-tournament` (ahead of MaxPreps' flag, which marks only Huntington Beach's rows as
playoffs) and counts in no table, so Edison's 3-0 over Great Oak on Oct 22 (round 1) is not a Sunset game.
Harvard-Westlake won the 2025 edition, 4-0 over Newport Harbor on Oct 25, 2025 [V: Chronicle, Nov 15 2025].

**Postseason.** None. "GIRL'S TEAM FIELD HOCKEY CHAMPIONSHIPS (No playoffs - See Bylaw 3500.2)" (Blue Book
2026-27 Bylaw 2011.1) and "No playoffs will be conducted by the CIF Southern Section Office when less than
20% of the membership field teams in that sport" (Bylaw 3500.2) [V]; the 2026-27 Sports Calendar lists
CIF-SS Preliminaries and Finals "N/A" and scores.cifss.org shows "No Brackets Found" [V]; CIF holds no
regional or state field hockey championship [V: cifstate.org]. The last Southern Section field hockey
championship was in 1984 [V: CIF-SS History #134]. The config's postseason kind is `no-postseason`: one
ladder rung for every place ("Tournament of Champions": the non-CIF Tournament of Champions is the postseason
for the Sunset and the LA independents; a team page says "In the Tournament of Champions" or "Not in the
Tournament of Champions"), no ladder line and no band.

**Official sources.** The Blue Book 2026-27 Field Hockey excerpt (Article 200, PDF), the 2026-27 Sports
Calendar and the Season Preview, all linked from cifss.org/sports/field-hockey/ [V]. The Season Preview's
list of participating schools names Bonita, Chaparral, Edison, Fountain Valley, Glendora, Great Oak,
Huntington Beach, Marina, Newport Harbor, Temecula Valley and Thousand Oaks; it omits the private schools
Chaminade and Harvard-Westlake, which do field teams [V]. Harvard-Westlake, Thousand Oaks and Glendora are
each the only field hockey team in their all-sports MaxPreps league (League B, Marmonte, Palomares) with no
league-flagged game [V], and Bonita and Chaminade play them and each other, so the site covers the five as
a group ([LA independents](#la-independents)), never as Sunset teams. Mayfair has a 2026-27 MaxPreps
team but no game and is not on the participating list [V].

**Known data gaps.** MaxPreps' Sunset table holds three of the eight (with Bonita and Chaminade) and orders
them by winning percentage; its records are labelled informational. No 2025-26 Sunset standings document exists that we could find
[U], so `/history/2025-26` shows none.

---

## The San Diego Section — City, North County and Metro conferences (CIF-SDS)

Tags as above.

**Alignment.** From the Section's 2026-27 League Alignment workbook [V] (CITY tab "LAST UPDATE: September
10, 2026"; NORTH COUNTY "UPDATED 9/20/26"; METRO undated): City Western 6 (Bishop's, Canyon Hills,
Cathedral Catholic, La Jolla, Mission Bay, Scripps Ranch); City Eastern 6 (Clairemont, La Jolla Country
Day, Mira Mesa, Patrick Henry, Point Loma, University City); Avocado 6 (Canyon Crest Academy, La Costa
Canyon, Mt. Carmel, Rancho Bernardo, San Marcos, Torrey Pines); Palomar 7 (Del Norte, Fallbrook, Mission
Vista, Poway, Rancho Buena Vista, San Dieguito Academy, Valley Center); Valley 6 (Escondido, Mission
Hills, Sage Creek, San Pasqual, Vista, Westview); Metro Mesa 5 (Bonita Vista, Eastlake, Helix, Olympian,
Otay Ranch); Metro South Bay 4 (El Capitan, Granite Hills, Hilltop, Southwest). The sheet also lists
Rancho Buena Vista under Valley; its league games are against Palomar teams and MaxPreps' Palomar table
lists it, so it is Palomar's here [V]. The 40 are exactly the 40 programs with results in the Section's
power rankings [V]. The site's league is the conference (City, North County, Metro) and its divisions are
the Section's leagues; the division names are ours [U: the sheet labels them WESTERN, EASTERN, NC
AVOCADO, NC PALOMAR, NC VALLEY, MESA and SOUTH BAY].

**Which games count.** The divisions play a double round robin: every pair of division-mates is
scheduled to meet twice on MaxPreps' schedules (leaving out contestType 2 and 4) [V: inventory
2026-10-06], (teams − 1) × 2 games a team: 10, 10, 10, 12, 10, 8 and 6. One pair is short of that:
on 2026-10-05 (Pacific) MaxPreps shows Metro Mesa with 19 of its 20 meetings, Bonita Vista and Helix meeting once
(Oct 23, `b9d43b5d-5000-4bdc-a50e-00c22f1544c4`) [V: the 2026-10-06 SoCal corpus], so unless a second
meeting is added, Bonita Vista and Helix play 7 league games, not 8. No league schedule exists to say
whether the second meeting is missing from MaxPreps or was never scheduled [U]. MaxPreps' league flag misses many of them (Patrick Henry 0 of 10 flagged, San
Pasqual 3, Vista 4, Mt. Carmel 4, Escondido 5, Southwest 2 of 6) [V], so these divisions use
classification `membership`: a game counts for a division when both sides are its members, neither row is
contestType 2 or 4, and it is dated inside league play, whatever MaxPreps' flag says. A game MaxPreps flags
between two divisions of one conference (Mission Bay's five against City Eastern teams [V]) counts in
neither table. Two stray Palomar rows are excluded in
The fixture ledger’s rejected and duplicate rows (src/domain/corrections/): Poway v Fallbrook on Oct 9 with no time, a third MaxPreps row for a
pair that already has both of its Palomar meetings on the schedule (Sep 15, `67865f1e`; Oct 13,
`0b3cfb7d`), and Mission Vista v Fallbrook on Oct 30 with no time, duplicating Oct 29 (the same home
side). League play starts at each division's first game between two members
(City Western Sep 1, City Eastern Sep 15, Palomar Sep 9, Avocado, Valley and Metro Mesa Sep 28, Metro South
Bay Oct 7) [V: inventory] and ends Oct 30, the Master Calendar's last contest [V]. **Conflict:** the San
Diego Field Hockey Officials Association's calendar ends the regular season on Thu Oct 29 [V]; the
Section's date is used.

**Points and order.** No conference or league document awards points, publishes standings or orders a
table that we could find [U: not found], so the order is this site's own 3-1-0 points (`orderScope:
'site'`). The Section's power rankings list each school's league record from game-type labels its schools
enter; they are not league standings and are not used.

**Ties in a game.** The Green Book leaves the tiebreaker procedure "for regular season and playoff contests"
to the preseason minutes (Bylaw 2000.1, special rule 3) [V], which are a Canva bulletin we could not read
[U]. The officials' association's 2026 Mercy & Overtime Procedures [V] are the operative text: varsity
regular season, a 10-minute 7 v 7 sudden-victory period, then a set of five 1 v 1 shootouts, then
sudden-victory shootouts; "a total of one goal is awarded for the winner of the set". So a league,
non-league or playoff varsity game does not end level, across all three conferences. The procedures are
headed "Varsity Overtime (regular season)" and "(Playoffs)" and do not cover invitational tournaments,
where seven games between San Diego teams (Aug 21, Aug 22, Sep 12) are recorded 0-0, T and T; the site
leaves a tournament row level (`SectionConfig.shootout.coversTournaments: false`). **MaxPreps often
records a game outside a tournament as a level score marked W and L** (eight 2026 finals, all with overtimePeriodsPlayed 0: Clairemont–Eastlake Sep 1,
Escondido–El Capitan Sep 1, Canyon Crest–San Pasqual Sep 4, Mt. Carmel–Poway Sep 11, San Pasqual–San
Dieguito Sep 14, Canyon Crest–Cathedral Sep 22, University City–Rancho Bernardo Sep 22, Westview–San
Pasqual Oct 2) [V]; the Section's own power-rankings site is inconsistent ("W (0-0)" and "W (2-0)") [V].
No box score carries a tally, and si.com and the Section's power rankings both record Mt. Carmel–Poway
(Sep 11) as 2-0 where MaxPreps has 0-0 marked W and L [V], so whether each of these was settled by a
shootout is [U]. The site counts the flagged team's win, for any two San Diego teams: the rule is the
Section's (`SectionConfig.shootout`), not a conference's. It shows MaxPreps' level score with no decider
tag and says only that the team was credited with the win on a level score, never that a shootout
decided it (`SectionConfig.shootout.inference: 'unverified'`; the EAL's 'verified' rests on the Chico–Davis
box score's "SO Win" column). How each source encodes a shootout in general is [U]. The rule is a varsity rule: the same procedures say "JV—No overtime", and the officials'
association's game format says of JV and frosh games "Teams tied at the end of regulation, game over"
[V], so a level JV final stays a tie, and the JV pipeline (`pnpm fetch-jv`, `level: 'jv'` in
`src/ingest/sources/maxpreps/games.ts`) never reads one as a shootout win, whatever MaxPreps flags.

**Chain** (multi-team procedure: `partition-restart`):

| Stage | Rule | Citation |
|---|---|---|
| 1 | no rule: the Green Book leaves tiebreaks to the preseason minutes, which we could not read (the teams share a place) | Green Book 2000.1, special rule 3 |

**Co-champions.** The league designates its champion: "In case of a tie for first place, the league is to
designate its automatic qualifier" (Green Book, general playoff bylaws) [V]. The site shows teams level on
points as level and labels them "{conference} co-leaders" once league play is over; it never names the
champion.

**Postseason** (`section-playoffs`; no place projected; since 2026-10-30 the Section's PUBLISHED bracket is drawn
from the owner file, below). Green Book 2026-27 Bylaw 2000.1
[V]: "There will be 3 competitive divisions with 8 teams in the Open Division and 12 teams in Divisions I
and II qualifying for the playoffs. Designated league champions (not co-champions or tri-champions) will
be guaranteed entry into a play-in game in the CIFSDS playoffs." The Commissioner places teams from the
approved power rankings with input from the coaches' advisory committee, with no appeal [V]; the eight
Open Division teams are drawn from Division I at the end of the regular season [V: division-placement
bylaw]. (The bylaw's play-in sentence names a seed position and is paraphrased on the site, never quoted:
copy rule SEED_CLAIM.) The 2026 Divisions sheet (dated 2025-12-23) puts 20 of the 40 in Division I and 20
in Division II [V]; each team's division is `playoffDivisionOf` in config. Open 8 plus Division I 12 is
20 places for 20 Division I schools, so every Division I team may well play [U: our arithmetic; the
Championship Bulletin that would say so returns the site shell instead of a PDF]. Division II has 12
places for its 20. Dates: Master Calendar playoffs Nov 2–12, finals Nov 14 [V]; seeding meeting Oct 31,
10 AM, by Zoom [V: advisory calendar]. Round dates come from the Section's 2026 Championship Bracket sheet
(since 2026-11-03; `SDS_BRACKET_SHEET_URL`) [V]: play-in (Division II) Mon Nov 2; first round Tue Nov 3
(Division I) and Wed Nov 4 (Division II); quarterfinals Thu Nov 5 (Open), Fri Nov 6 (I), Sat Nov 7 (II);
semifinals Tue Nov 10 (Open and I), Wed Nov 11 (II); finals Sat Nov 14 at La Jolla HS, 1:00 (II), 3:30 (I),
6:00 (Open). Until then they came from the officials' association's calendar [V page, not a Section
document], which lists Divisions I and II the other way round on every round before the finals. The site
attributes them to the sheet in the same sentence (`citations.roundDates`) and, since 2026-10-29, prints them as the
block's "Round dates" list on `/playoffs` (config `rounds`, the CCS key-dates list's markup), with links to the
association's calendar, to the Section's field hockey page (where the brackets are posted) and, since the owner
pasted it into `bracketSheetUrl` on 2026-11-03, to the Section's published brackets sheet; the block's sentence is dated
(before the meeting, when the Section seeds; from it on, where it posts) and the "bulletin is not reachable"
clause lives here and in DATA-SOURCES, not in fan copy. The ladder: 1st, "1st: at least a play-in if
named league champion" (the designated champion, which the league names, not this table); 2nd or lower, "Placed
by the Section" (badge "By selection"; the historical label until 2026-10-29 was "No league route", badge
"Selection only"). No CIF regional or state path [V: Master Calendar "N/A"].
**The brackets** (2026-10-30). After the Sat Oct 31 meeting the owner transcribes the Section's published sheet into
`data/field-hockey/sds-brackets-2026.json` (the three divisions' sizes, places, a play-in if any and the round dates, which
default to the officials' calendar and follow the sheet where it differs; the 2025 sheet put Division II's play-in on
Mon Nov 3 and its first round on Thu Nov 5) and runs `pnpm test` before committing it. The schema
(`src/domain/postseason/sds-brackets-schema.ts`) refuses a school outside the San Diego registry or listed twice, a field size other
than Open 8 / Division I 12 / Division II 12, a play-in on an 8-team field, rounds outside Nov 2–14, and an Open
Division school the Divisions sheet does not put in Division I. The site then draws those brackets on `/playoffs`
with MaxPreps' results joined to them, places as bare numerals and never the word "seed" (the pairings are the
Section's fixed template, 8 v 9, 5 v 12, 6 v 11, 7 v 10 then 1, 4, 3, 2, which the 2025 sheet confirms). Until then
the file is a placeholder and no San Diego bracket is drawn; each team's division still comes from
`playoffDivisionOf`.

**Official sources.** cifsds.org/sports/fh/index links the 2026 Divisions sheet, the League Alignment
workbook, the Green Book (a Google Doc, "Revised June 16, 2026"), the 2025 Championship Brackets sheet and
the power rankings [V]; the Championship Bulletin link is broken and the preseason and host-site
bulletins are unreadable Canva pages [U]. The overtime procedures and the round dates are the San Diego
Field Hockey Officials Association's (sdfhoa.weebly.com) [V].

**Known data gaps.** MaxPreps' tables do not follow the alignment [V]: its City - Eastern table leaves out
Patrick Henry and lists Madison (no 2026 varsity game); its Avocado table leaves out Mt. Carmel and Rancho
Bernardo; it has no Valley table at all (`maxprepsLeagueId: null`, the cross-check is skipped); its "Metro-
South Bay" table holds the five Metro Mesa teams; its "Grossmont" table holds El Capitan, Granite Hills
and Santana (no 2026 varsity game) and lists no league for Hilltop or Southwest. MaxPreps counts Mission
Bay's five games against City Eastern teams as league games, so its Mission Bay record (3-5-0 on Oct 5)
is not a City Western record. Every San Diego table is labelled informational. Madison, Santana, Castle
Park, Chula Vista, Montgomery and Sweetwater have a 2026-27 MaxPreps team but no game there or in the
power rankings [V]; search names each.

---

## LA independents (CIF Southern Section)

**Who.** Bonita (La Verne), Chaminade (West Hills), Glendora, Harvard-Westlake (Studio City) and Thousand
Oaks: five Los Angeles-area Southern Section schools in no field hockey league, grouped by this site as "LA
independents" (short name "LA"; the id and URL stay `independents`). Glendora, Harvard-Westlake and Thousand Oaks are each the only
field hockey team in their all-sports league on MaxPreps for 2026-27: the Palomares League (Glendora),
League B (Harvard-Westlake) and the Marmonte League (Thousand Oaks) [V: each team's MaxPreps team page,
2026-10-06]; MaxPreps' 2025-26 tables for the same three leagues list one field hockey team each [V:
2026-10-06]. Bonita and Chaminade are listed in MaxPreps' 2026-27 Sunset table (`aa46adc4-…`, with
Chaparral, Great Oak and Temecula Valley) and in si.com's Sunset table (shown on scores.cifss.org) [V:
2026-10-06], and were in MaxPreps' 2024-25 and 2025-26 Sunset tables [V]. They are independents here by
owner decision (2026-10-06), on this evidence: MaxPreps marks none of their nine 2026 games against the
five Orange County Sunset teams as a league game (Bonita: Marina Aug 18, Huntington Beach Aug 25,
Newport Harbor Sep 1, Edison Sep 10; Chaminade: Fountain Valley Aug 18, Edison Aug 20, Marina Aug 24,
Huntington Beach Sep 16, Newport Harbor Oct 6; all contestType 1) [V: snapshot 2026-10-06], and each
plays every other independent home and away (Bonita–Chaminade, –Glendora, –Harvard-Westlake and
–Thousand Oaks twice each; Chaminade–Glendora and –Harvard-Westlake twice, –Thousand Oaks three times)
[V]. MaxPreps does flag Bonita's Aug 27 game at Great Oak as a league game; it counts for neither table.
Nothing published groups the five.

**Which games count.** Every game between two of the five dated Sep 8 (Chaminade v Thousand Oaks and
Harvard-Westlake v Glendora, the first) to Oct 31 (the Section's last allowable contest), leaving out
tournament (2) and postseason (4) rows, whether or not MaxPreps marks it as a league game: classification
`membership`, as for the San Diego divisions. MaxPreps flags only Bonita's two games with Chaminade (Sep
29, Oct 13) [V]. Nine of the ten pairs meet home and away and one three times, so there is no fixed
schedule and `gamesPerTeam` is null: GP is shown without "of N", with no games-left or maximum-points
column, and when teams' counts differ by two or more the standings say that points favour teams that have
played more.

**Points and order.** No league exists to award points or order a table, so the order is this site's own
3-1-0 points (`orderScope: 'site'`), and every page that shows the table says so and says what it counts
(the division's note).

**Ties in a game.** No Southern Section rule on overtime is published (Blue Book Article 200 adopts NFHS
rules), so each game is recorded as reported, as for the Sunset; one game between two independents has
been decided in overtime (Glendora 2-1 Chaminade, Sep 24) [V].

**Chain** (multi-team procedure: `partition-restart`; no stage separates a bucket):

| Stage | Rule | Citation |
|---|---|---|
| 1 | no rule: no league exists (not computable; the teams share a place) | — |

**Co-champions.** No league names a champion; teams level on points at the top are shown level, labelled
"LA co-leaders" once the season is over.

**Postseason.** None, for the Sunset's reason: the CIF Southern Section holds no field hockey playoffs
(Blue Book 2026-27 Bylaws 2011.1 and 3500.2) and CIF holds no regional or state championship [V], so each
independent's season ends with its last game, Oct 31 at the latest (the Section's last allowable
contest). The config's postseason kind is `no-postseason`, with the one "Tournament of Champions" rung: the
tournament is the postseason the independents share with the Sunset. Three
of the five (Harvard-Westlake, Bonita, Glendora) play the Tournament of Champions, the non-CIF event
described under the Sunset and listed on `/playoffs#toc` with both groups' cards; its games carry the `outside-tournament` tag and count in no table.

**Official sources.** The Blue Book 2026-27 Field Hockey excerpt (Article 200) and cifss.org/sports/field-hockey/,
as for the Sunset. The Season Preview's list of participating schools names Bonita, Glendora and Thousand
Oaks and omits Chaminade and Harvard-Westlake, which field teams [V].

**Known data gaps.** No MaxPreps or si.com table gathers the five: MaxPreps' and si.com's Sunset tables
hold Bonita's and Chaminade's rows (skipped as `maxprepsExtraRows` of the Sunset, never compared), and
si.com's one-school league pages (Palomares 4235, League B 4207 and Marmonte 4213) are read for backfill
only. `/history/2025-26` marks the group unavailable: it is this site's grouping, so no 2025-26 table of
it was published.

---

## At a glance

| | SCVAL | BVAL | PCAL | MCAL | EAL |
|---|---|---|---|---|---|
| Section | CCS | CCS | CCS | NCS | NS |
| Teams / divisions | 15 / 2 | 12 / 2 | 7 / 1 | 9 / 1 | 6 / 1 |
| League games a team | 12 or 14 | 10 | 12 | 16 | 10 |
| Points (W / T / L) | 3 / 1 / 0 | 3 / 1 / 0 | 3 / 1 / 0 | 3 / 1 / 0 | 3 / 1 / 0 (title only) |
| First tiebreak | head-to-head | head-to-head (3+: 3-1-0 mini-league) | head-to-head (only for places 1-2) | head-to-head winning percentage | none (no rule) |
| Multi-team ties | partition, restart | one place at a time | partition, restart | one place at a time | — |
| League evidence | MaxPreps league flag + PDF grid | official schedule | official schedule | official schedule | MaxPreps league flag |
| Last resort | coin flip | coin flip | CCS points, coin flip or blind draw | draw number; 6th place by play-in | teams share a place |
| Postseason | CCS: 7 berths (top 3 per division + the #4 v #4 play-in, Fri Oct 30; crossovers #1-#3, Oct 29–30, for CCS seeding, not qualification); CCS QF Nov 7, SF Nov 11, F Nov 14 | CCS: 4 berths (Mt. Hamilton 1-3 + the play-in at the Santa Teresa champion, Sat Oct 31) | CCS: 2 berths (top 2) | MCAL tournament: top 6, byes 1-2; final Fri Oct 30, 4 PM at Tamalpais; results read as posted | Super Regional: top 6, Oct 30-31; games listed Sat Oct 31 at Pleasant Valley, Chico (NFHS Network); no pairings published; results listed by day |
| MaxPreps' table is trusted for | everything | everything (Santa Teresa: records only) | league record only | records and goals only | records and goals only |

| | Sunset | City | North County | Metro | Independents |
|---|---|---|---|---|---|
| Section | SS | SDS | SDS | SDS | SS |
| Teams / divisions | 8 / 1 | 12 / 2 | 19 / 3 | 9 / 2 | 5 / 1 (no league) |
| League games a team | 7 (one a pair; no schedule published) | 10 | 10 or 12 | 6 or 8 | no fixed number (games against each other) |
| Points (W / T / L) | this site's 3 / 1 / 0 (no league rule) | this site's 3 / 1 / 0 | this site's 3 / 1 / 0 | this site's 3 / 1 / 0 | this site's 3 / 1 / 0 |
| First tiebreak | none (no rule) | none (no rule) | none (no rule) | none (no rule) | none (no rule) |
| League evidence | division membership | division membership | division membership | division membership | division membership |
| Level games | stand as reported | Section shootout (a win) | Section shootout (a win) | Section shootout (a win) | stand as reported |
| Postseason | none (Blue Book 2011.1, 3500.2); five teams play the non-CIF Tournament of Champions, Oct 22–29 | Section playoffs Nov 2–14 (seeding meeting Oct 31; finals Nov 14 at La Jolla HS): Open 8, I 12, II 12, placed by the Section; the published bracket is drawn (owner file filled 2026-11-03) | same | same | none (Blue Book 2011.1, 3500.2); three teams play the Tournament of Champions |
| MaxPreps' table is trusted for | informational only | informational only | informational only (Valley: no table) | informational only | no table |

## What the site does with each league's rules

### SCVAL

Per the **SCVAL Field Hockey By-Laws 2026-27, Article VI** (verified copy in
`docs/BYLAWS-2026-27.md`; the table is built in `src/domain/standings/engine.ts` and its ties broken in `tiebreak.ts`
beside it):

- **§1** — double round robin; only games between two members of the *same* division count
  toward the division record.
- **§2** — **3 points for a win, 1 point for a tie.** Standings order by total points. A tie at
  the top of a division means co-champions.
- **§3-§6** — if teams are tied on points, work through the tiebreakers **in order, restarting
  from §3 once any team is broken out**: (§3) better head-to-head record among the tied teams;
  (§4) more wins in division play; (§5) fewest goals allowed among the tied teams' head-to-head
  games; (§6) goal differential among those same head-to-head games.
- **§7** — if still tied, the by-laws call for a coin flip. This site cannot compute that, so
  those teams **share a place** with a footnote citing §7, rather than guessing an order.

**Article VII** governs CCS qualification: places 1-3 in each division are automatic qualifiers;
4th place plays a play-in game (Oct 30) for the SCVAL's 7th auto-qualifier slot; the play-in
loser and both divisions' 5th-place teams go to CCS for at-large consideration; 6th and below are
out. The `/playoffs` page labels every row with its by-law citation. The #1-#3 crossovers (Oct 29-30, read
from a two-day window because the schools moved two of them a day early) are for CCS seeding, not
qualification. Once a play-in or crossover is final the site reads it (2026-10-30): the play-in's winner
"Won the play-in" ("an automatic CCS qualifier"), its loser "Lost the play-in" ("SCVAL submits the loser for
at-large consideration"), a crossover's result appended to both teams' lines; a team of 6th or lower reads "No
automatic berth; at-large berths are the CCS committee’s call." and no crossover sentence.

### BVAL

Per the **BVAL Field Hockey By-Laws (rev. 8/13/24)**: a home-and-home double round robin inside
each division (Mt. Hamilton and Santa Teresa, 10 league games a team), 3 points for a win and 1 for
a tie (§6a), standings in the order of points, and a tie at the top is co-champions of the
division. Ties on points: (§6b) head-to-head, and with three or more teams level a 3-1-0
mini-league among them; (§6c) more division wins; (§6d) head-to-head goal differential; (§6e)
fewest goals allowed in division play; (§6f) a coin flip, which this site cannot compute, so those
teams share a place. A multi-team tie is resolved one place at a time: the first place is decided,
then the chain restarts among the rest. The CCS ladder (§7a): Mt. Hamilton 1st-3rd are BVAL #1-#3;
Mt. Hamilton 4th plays at the Santa Teresa champion on Sat Oct 31 for BVAL's 4th berth; BVAL holds
4 of the 16 CCS berths. Once that play-in is final its winner reads "Won the play-in" (BVAL's fourth
automatic CCS berth) and its loser "Lost the play-in" (no automatic berth remains; BVAL's by-laws submit
no one for at-large), and the play-in card names the winner (2026-10-30). Which games count comes from BVAL's
official schedule, not from MaxPreps' league flag.

### PCAL

Per the **PCAL Sports Rules — Field Hockey (Jan 2022)** and the **PCAL By-laws (rev. May 2025)**:
one division, a double round robin in 2026, 3 points for a win and 1 for a tie (Rules §1.7),
standings in the order of points, two teams level at the top are co-champions and three are
tri-champions (By-laws §22.3). PCAL's by-laws break ties only for the two automatic CCS places
(§23.3): a tie whose points start at 1st or 2nd is worked through head-to-head (three level: the
three-way head-to-head, then a two-way among those still level), then, for 1st, the record against
each lower-placed team in standings order, and for 2nd the record against each higher-placed team
from the champion down and only then against each lower-placed team; what is left would be settled
by a coin flip or blind draw, which this site cannot compute. A tie for 3rd or lower has no rule and
is shown level. The top two are automatic CCS qualifiers (Rules §1.8.1; 3rd and lower may apply for
at-large under By-laws §23.4); PCAL holds 2 of the 16 CCS berths.

### MCAL

Per the **MCAL Field Hockey Handbook (rev. 10/19/24)** and the **MCAL Tie-Breaking Criteria
(rev. 3/26)**: one division, a double round robin of 16 league games a team (§8a), 3 points for a
win and 1 for a tie, "the MCAL placement will be the order of team points" (§7a), and equal points
at the top are co-MCAL champions. Ties on points: (1) head-to-head winning percentage; (2) record
against the teams above the tie; (3) the spring draw numbers, lowest first. The last tournament
place (6th) is decided on the field instead: a play-in on Fri Oct 23 unless one team swept the
head-to-head 2-0, so the site leaves it shared until then. MCAL has no regular-season overtime. The
top six make the MCAL tournament (seeds 1-2 get a bye to the Oct 28 semifinals, quarterfinals Mon
Oct 26, final Fri Oct 30, 4 PM, moved from Tamalpais to Redwood High School, 395 Doherty Dr, Larkspur; adults $10,
students $5, pre-sale on GoFan, from the league's play-off sheet). Once it is under way the site reads the
results: who is in the final, who lost where (a team "lost", never "was eliminated"), and the champion, with the
regular-season points leader named MCAL Champion and a different tournament winner also receiving a pennant; a
level final with no W flag names no champion. The bracket marks each decided game's winner and reads the final
"3 Redwood at 1 Tamalpais", as the game page does, because the final's site is a finalist's field. The North Coast Section holds no field hockey
championship, so this is not a section playoff and no MCAL page describes CCS berths. With an
incomplete schedule MCAL's General Rules rank by winning percentage instead of points; the
standings page notes that.

### EAL

Per the **CIF Northern Section Field Hockey Guidelines 2026-28**: one division of six teams (Bella
Vista, Chico, Corning, Davis, Lassen, Pleasant Valley; §I), a double round robin of ten league games
each (§III.A.1), Aug 24 - Oct 28. 3 points for a win, 1 for a tie and 0 for a loss, "to determine
the League Championship" (§VII.C.2); the Guidelines give no rule for ordering the league table (the
§III.E.1 Super Regional seeding criteria are not applied here), so this site orders the whole table by
the same points and says that it is our computation, not a league ruling. A tie for first
means co-champions ("In the case of a tie, duplicate awards will be given", §VII.C), labelled "EAL
co-champions" only after the regular phase and with no EAL result missing; any other tie is shown
level, because the Guidelines break none. A varsity game that is level gets a 10-minute
sudden-victory period and then 1 v 1s until there is a winner (§VII.E.4): MaxPreps records a 1 v 1
win as a level score with a win flag for one team and a loss flag for the other (Chico 1, Davis 1 on
2026-09-28), and the site counts the flags and marks the game "SO". It does not show the 1 v 1
tally, and it shows MaxPreps' three-overtime record of the 2026-09-02 Pleasant Valley at Chico game as
MaxPreps has it, with a note that the EAL plays one overtime period. The postseason is the Super
Regional, Oct 30-31 (top six EAL/SRL schools, no format published, no NorCal or State path;
§III.E.1, §IV-§VI). The NFHS Network's CIFNS listing has its games at Pleasant Valley High School, Chico, on
Sat Oct 31 (streams 8:30 AM and 1:30 PM PT; there is no admission fee), and the `/playoffs#eal` card lists the
games by day, with the round from MaxPreps' location field, once MaxPreps has them (in 2025 they were entered the
day after); no pairings or bracket are drawn. The Guidelines' seeding text is quoted on `/about` and never applied. See
`docs/LEAGUE-RULES.md` for the clauses and `docs/DESIGN.md` §22 for what the site does with them.

### Sunset

The Sunset (the site calls it the Sunset field hockey league; MaxPreps and si.com call it "Sunset") is
a field-hockey-only grouping of eight Southern Section schools
(Chaparral, Edison, Fountain Valley, Great Oak, Huntington Beach, Marina, Newport Harbor and Temecula
Valley), not the all-sports Sunset League, which has different members. MaxPreps' 2024-25 and 2025-26
Sunset tables list these eight and two more, Bonita and Chaminade, which the site lists with the
LA independents (owner decision, 2026-10-06, below). No Sunset website, schedule,
standings or rules document exists that we could find. **Which games count:** one league game for each
pair of the eight, seven a team, Sep 15 to Oct 31 (the Section's last allowable contest), outside
tournaments (owner decision, 2026-11-14). All 28 pairs met outside a tournament, seven of them twice; for each
of those seven, cifsshome.org (where each school enters its own games) has the later meeting as "League" in
both schools' entries and the earlier one as "Non-League" in at least one, so the earlier meeting is a
non-league game (`rules.nonLeagueGames` in `src/catalog/leagues/config/field-hockey/sunset.ts`; its game page says so) and every
team has seven league games. The classification stays `membership` (as for the San Diego divisions; owner
decision, 2026-10-06): MaxPreps' flag does not decide, because it follows whichever scorekeeper entered the
game (it marks both Chaparral–Great Oak meetings, neither Fountain Valley–Marina one, and none of the Orange
County schools' games against each other except Edison's). Until 2026-11-14 every game between two of the
eight counted, which put Edison (10 games, 27 points) above unbeaten Huntington Beach (7 games, 21 points).
No schedule is published, so `gamesPerTeam` is null: GP is shown without "of N" and there is no games-left
or maximum-points column. **Points:** no league rule is published, so this
site applies its own 3-1-0. **A level game** stays level: the Southern Section's Blue Book adopts the
NFHS rules and says nothing on overtime. A game between Sunset teams has ended level (Fountain Valley
1-1 Marina, Sep 11; MaxPreps does not mark it as a league game) and a Sunset league game has been
decided in overtime (Great Oak 2-1 Temecula Valley, Oct 2), so each game is recorded as reported. **Tiebreaks:** none is published, so teams level on points share a place; teams
level at the top read "Sunset co-leaders" once league play is over. **Postseason:** the Los Angeles Field Hockey
Association's Tournament of Champions, Oct 22–29, the postseason for both the Sunset and the LA independents.
CIF does not run it: the Southern Section holds no field hockey championship (Blue Book 2026-27 Bylaws 2011.1
and 3500.2) and CIF no regional or state one. Its eight teams are five Sunset and three LA independents; a
Sunset team not in it ends its season with its last game. The site names it, lists its games on `/playoffs#toc`, tags them
`outside-tournament` and counts them in no table (`TOC` in `src/catalog/leagues/config/sections.ts`, DESIGN §24.13). MaxPreps' 2026-27
Sunset table lists three of the eight with Bonita and Chaminade, ordered by winning percentage, and
si.com's lists six of the eight with Bonita, Chaminade and two 0-0 rows; both are shown as informational
only, and Great Oak's Aug 27 win over Bonita, which MaxPreps marks as a league game, is not counted
here.

### LA independents

Five Los Angeles-area Southern Section schools in no field hockey league, grouped by this site as "LA
independents" (short name "LA", `independents: true` in `src/catalog/leagues/config/field-hockey/independents.ts`; the id and URL stay
`independents`). Glendora,
Harvard-Westlake and Thousand Oaks are the only field hockey teams in their all-sports leagues (the
Palomares League, League B and the Marmonte League on MaxPreps' 2026-27 team pages; MaxPreps' 2025-26
tables for those three leagues each list one field hockey team too). Bonita and Chaminade sit in
MaxPreps' and si.com's 2026-27 Sunset tables (as in MaxPreps' 2024-25 and 2025-26 tables), but MaxPreps
marks none of their nine 2026 games against the five Orange County Sunset teams as a league game, and
each plays every other independent home and away, so the site lists them here (owner decision,
2026-10-06). **Which games count:** every game between two of the five, whether or not MaxPreps marks it
a league game (it marks only Bonita's two games with Chaminade), outside tournaments and inside Sep 8 to
Oct 31 (`classification: 'membership'`, as the San Diego divisions). Nine of the ten pairs meet home and
away and Chaminade–Thousand Oaks three times, so `gamesPerTeam` is null and GP is shown without "of N".
The one game MaxPreps flags between an independent and a Sunset team, Bonita at Great Oak on Aug 27,
counts for neither table. **Points, ties:** no league exists to publish a rule, so the table is this
site's own 3-1-0 and teams level on points share a place ("LA co-leaders" at the top once the
season is over). Every page that shows the table says it is this site's count of the five's games
against each other (the division's note). **Postseason:** the Tournament of Champions (above),
shared with the Sunset; Harvard-Westlake, Bonita and Glendora play in it, and an independent not in it ends
its season with its last game, Oct 31 at the latest. No MaxPreps or si.com table groups the five; the site reads their team schedules, and si.com's
Sunset page and one-school league pages for backfill only. Their games count in the Elo fit and on the
SoCal school boards, the league-record board included: their table's games are their league record.

### San Diego Section: City, North County and Metro

The San Diego Section's 40 teams play in seven leagues, which the site shows as divisions of three
conferences (City: City Western, City Eastern; North County: Avocado, Palomar, Valley; Metro: Metro
Mesa, Metro South Bay), from the Section's 2026-27 League Alignment. No conference or league publishes
a schedule, standings or a points rule that we could find. **Which games count:** classification
`membership`. A game counts for a division when both sides are its members, neither row is a
tournament or postseason contest, and it falls inside league play (from each division's first game
between two members to Oct 30, the Section's last regular-season day), whatever MaxPreps' league flag
says. The flag misses many of them (Patrick Henry 0 of 10, San Pasqual 3, Vista 4, Mt. Carmel 4).
Every pair of division-mates is scheduled to meet twice on MaxPreps: 10, 10, 10, 12, 10, 8 and 6 games
a team. The exception, on 2026-10-05 (Pacific), is Metro Mesa's Bonita Vista and Helix, who meet once
(Oct 23), so unless a second meeting is added each plays a game short of the eight. A game
MaxPreps flags between two divisions of one conference (Mission Bay's five against City Eastern
teams) counts in neither table, with a note. **Points:** no league rule is published, so this site
applies its own 3-1-0. **A level game:** the San Diego Field Hockey Officials Association's 2026
procedures give a league, non-league or playoff varsity game a 10-minute 7 v 7 sudden-victory period,
then 1 v 1 shootouts, and credit the shootout winner one goal; they do not cover invitational
tournaments, and several tournament games between San Diego teams have ended level and stay level here.
MaxPreps often records a game outside a tournament as a level score marked W and L, with no tally. The
site counts the flagged team's win, for any two San Diego teams (the rule is the Section's, not a
conference's), shows MaxPreps' score with no decider tag, and never says a shootout decided the game:
no box score carries a tally, and si.com and the Section's power rankings both record Mt. Carmel–Poway
(Sep 11) as 2-0 where MaxPreps has 0-0 marked W and L (`SectionConfig.shootout.inference`
'unverified'; the EAL's is 'verified' by the 2026-09-28 Chico–Davis box score's "SO Win" column). The
rule is varsity only: a level JV game stays a tie. **Tiebreaks:** the Green Book leaves them to the Section's preseason
minutes, which are not published in a form we could read, so teams level on points share a place; the
league designates its own champion, and teams level at the top read "{conference} co-leaders" once
league play is over. **Postseason:** the San Diego Section playoffs, Nov 2-14, finals Nov 14 at La Jolla
HS (Green Book 2026-27 Bylaw 2000.1): Open 8, Division I 12 and Division II 12, placed by the Section
from its power rankings with no appeal. A designated league champion (not co-champions) is guaranteed
at least a play-in, and every other team's only route is selection. Round dates and the finals site come
from the Section's 2026 bracket sheet (`SDS_BRACKET_SHEET_URL` in `src/catalog/leagues/config/sections.ts`, read
2026-11-03; the officials' association's calendar lists Divisions I and II the other way round before the
finals), which `/playoffs` lists with links to the sheet, that calendar and the Section's field hockey page. Each team's playoff division (I or
II) is from the Section's 2026 Divisions sheet; the site projects no place and prints no seed word. From 2nd
place down the ladder reads "Placed by the Section" (badge "By selection"). Once the Section publishes its
brackets after the Sat Oct 31 seeding meeting; the owner transcribed them into `data/field-hockey/sds-brackets-2026.json` on
2026-11-03, and `/playoffs#sds-bracket` draws them, places as bare numerals, with MaxPreps' results joined to each card (see
[Postseason bracket files](operations/curated-files.md#postseason-bracket-files)). MaxPreps' San Diego tables do not
follow the alignment (it has no Valley table, files Metro Mesa's five teams under "Metro- South Bay",
and its City Eastern, Avocado and "Grossmont" tables each leave out or add teams), so every San Diego table is
labelled informational and the known cause is printed beside the comparison.
