# Design: clubs, commitments and recruiting (§17, §21, §25, §45, §48)

## 17. Clubs amendment (2026-10)

The site gained club field hockey: which youth clubs the players on the 43 tracked varsity rosters
play for, or played for, according to public pages that name both. The data is `data/field-hockey/clubs.json`,
research done by hand on 2026-10-03 and checked twice (`docs/DATA-SOURCES.md` §1.1j2, [Clubs](../people/clubs.md#clubs)); nothing refreshes it. This section records what the pages answer, the rules they keep and
how they are laid out. Everything in §1-§15 still stands: static rendering, the rule-and-kicker
headers, two data hues, lists that reflow, the phone-first chrome.

### 17.1 Routes and what they answer

| URL | Answers | Pages |
|---|---|---|
| `/clubs` | "Which clubs do players here play for?" | 1 |
| `/clubs/[slug]` | "Who here plays for this club, and how do we know?" | 13 |

Both are static; `/clubs/[slug]` has `generateStaticParams` over the file and
`dynamicParams = false`, so `/clubs/nope` is the root 404. Every club gets a page, including the
seven no tracked player is tied to: what the club is and what it runs is true either way, and the
empty state says what was and was not found (§8).

- **`/clubs`.** A lede that answers the question in one sentence (players, schools, clubs, and the
  two clubs with the most ties), then one section per region in a fixed order (San Francisco, the
  Peninsula, the South Bay, the East Bay, Marin, the Central Coast, then the rest; §24.12 adds the
  Southern California areas before the rest, and scopes each section to its half of the site), then "How
  players are matched" (`#how-matched`): who is listed, the linking rule, the two-pass check and
  its date, what "current", "earlier" and "listed by" mean, and that recall is partial. Each club row: the
  display name linking its page, the full name and city, the count of tied players (current and
  earlier stated apart when both exist: "10 players: 2 current, 8 earlier or not known to be
  current"), and their schools.
- **`/clubs/[slug]`.** Identity (the display name with the full name under it in the same h1, the
  city and region, the founding year, the description, the website as an external pill), then
  "Players from tracked high school rosters", then "Teams and programs" when the club lists any,
  then "Where this comes from": the club's own roster pages and the other pages the record was read
  from ("Pages about the club"; a roster page is listed once, under the rosters, not again there),
  with a sentence saying that only tracked players are named here (and, where the club has a public
  roster, that it lists many more players than this page does). Each player row: the name; the
  school linking `/teams/<slug>#roster`, the grade and the club team when known (in soccer, in one
  shape for every club whatever the source wrote: the team's own name, then its league, then the
  birth years when the source gives them, as "Juventus ECNL G2010", "ECNL RL G2008/09", "Quicksilver
  Green GA", with no club name or age group (U17);
  `src/site/words/club-team-words.ts`; and where a tie cites a league roster, the team is one of
  that roster's, the one the league marks the player First Team on, not an older profile's "ECNL":
  data/soccer/clubs.json's notes, since 2026-11-25); the status (§17.3);
  and the source links. The list's lede says recall is partial, as the empty state does. In "Teams
  and programs", the page most programs were read from (when two or more were) is linked once, under
  the list ("Listed on the club’s site: Programs overview", or "Programs without a link of their own
  are listed on the club’s site: …" when some rows keep one); a row links its own page only when
  that page is another. Each link's accessible name is its own: a row's leads with the program ("U19
  Hawks Blue: SportsRecruits team page"), the shared one with the section ("Teams and programs:
  Program overview"), so it never reads as the same-named link under "Pages about the club".
- **In the volleyball build** (since 2026-12-12, §17.7) `/clubs/[slug]` is also the club's one page in the NCVA
  league: its teams by season and age group come after the club's links, its players are grouped by team, and `/clubs`
  gives each club its count of teams in the league.
- **Links in, not nav.** The tab bar and the desktop nav are unchanged and light nothing on these
  pages. `/clubs` is linked from `/teams` (one quiet line), from the Roster section of every team
  page (the "Club teams" header action, §17.4), and from `/about`'s sources (`#clubs-coverage`).
  A club page's eyebrow links back to `/clubs`.
- **The clubs from other states** are not here: each has its page at `/national-clubs/<club>` (§59), since it has no club
  ties to show. In field hockey's build `/clubs` is "California clubs", one switch away from that list, and a club's page
  here has its tournaments too (§75).
- **Metadata** follows the team pages: a club page's title is the club's full name (its og:title
  the display name), and its description names the club, its city and how many tracked players
  are tied to it, and ends "Unofficial and incomplete." as `/clubs`' does. No title or description
  names a player.

### 17.2 Privacy posture

The players are minors, so the pages are narrower than the data:

- **Only rows on the tracked varsity rosters are named**, joined on team slug + MaxPreps athleteId
  and shown under the roster's own spelling; JV rows are out. A club's own roster names many more
  players: the club page links it and names none of them. (One exception since 2026-12-13, the owner's
  decision, in the volleyball build alone: a club team's season page lists the team's whole NCVA league
  roster by name, §43. The rule holds on every other page of every build.)
- **A source's verbatim quote, an affiliation's `basis` and its `confidence` are never rendered.**
  They are not in the view types (`src/site/features/clubs/club-view.ts`), and `scripts/checks/assert-copy.ts`
  fails the build on any page whose text, entities decoded and RSC payload included, contains a
  basis, a whole fragment of a quote of 40 or more letters and digits, or an excerpt of one that long
  in which at least 20 letters and digits are not public names (schools, clubs, colleges, cities,
  rostered players: `scripts/checks/lib/public-terms.ts`), so a truncated quote is caught too while a school
  printed beside its city is not (`affiliationLeaks`, also run by `tests/site/features/clubs/club-view.test.ts` over
  the rendered routes). Both can name people who are not on the rosters. The one thing excused is a coincidence: a page not built from the clubs file that prints
  and cites the very document a quote copies (`/history/2025-26` prints the SCVAL all-league PDF,
  which four quotes cite) is not leaking it.
- **Metadata names no player.** A title or description travels further than the page.
- **Link labels are never read from a URL path**, only from the source kind and the host ("NCSA
  profile", "club roster", "Gilroy Dispatch"), apart from page-type tests (`/athlete/`, `/roster`,
  `/organization/`). A label stays true when a page moves, and a name in a slug is never printed.
- **Club records name no individual** (no coaches, no directors), and no source is social media.

### 17.3 Status words

Status is always written out, never a color or an icon, and "listed" is the third state: a club a
source names without saying whether the player is still with it is never worded as current,
whatever date the source gives.

| `asOf` | current | past | unknown |
|---|---|---|---|
| a day, month or year | Current, as of Jul 8, 2026 | Earlier, Jul 18, 2025 | Listed by the Gilroy Dispatch, Jul 18, 2025 |
| a season | Current, 2025-26 season | Earlier, 2024-25 season | Listed by NCSA, 2024-25 season |
| a range | Current, 2025–2026 | Earlier, 2019–2022 | Listed by NCSA, 2015–2018 |
| none | Current | Earlier | Listed by NCSA; no date given |

"Listed by" names the source whose own date is the `asOf`, else the first source. On a club page
the player list is split into "Current" and "Earlier" ("Earlier, or not known to be current" when a
listed tie is in it), with h3 labels only when both groups exist; each row states its own status
either way.

### 17.4 The roster club line

A player a public page ties to a club gets one line between the facts and the profile links:
"Club: SF Hawks", "Club: NorCal Impact · Earlier clubs: Fly FHC, Lightning", "Listed club: Fly
FHC". Groups run current, listed, earlier; within a group, the latest tie first. It is its own line,
like the profiles line, so it never dangles. The links are internal, to the club's page on this
site, with the `sx-action` box and no arrow; the visible label is `aria-hidden` and each link's
accessible name leads with the player ("Storey Lewis’s club: SF Hawks"). No footnote about clubs is printed: a roster
ends with its source legend ("From MaxPreps, as of …") and a "Recruiting" link, the Roster section header carries a "Club
teams" action to `/clubs` on every team page, empty rosters included, and what a "listed club" is and that recall is
partial are said on `/about#recruiting` ("Club lines"). The club's own page cites a source for each player.

In the volleyball build (`clubTeamGroups`, §17.8) a club's entry also carries the NCVA team her tie cites, when that team
has a page: the club's link as before, then a second link, "Vision (2025-26: Vision 17 Blue)" (the brackets are plain text outside
the link), to `/clubs/<club>/<season>/<team>`. The season is in the link's own text, so last season's team is never worded
as this season's or as her current team; the accessible name is "Storey Lewis’s club team in 2025-26: Vision 17 Blue", and
the team is worded as its page titles it (a club-mate of the same name is told apart by its code). A tie gets the link only
where the join gives a team of an event file whose club record is the tie's own club and whose page the build makes; a
tie with no such team keeps the line it had, byte for byte. A tie that cites the team in two events of one season has
one link, a team being one page a season; a tie that cites two seasons' teams has one link each, newest first. The link
follows the tie whatever its status, so an earlier club's entry may carry last season's team (the entry's own label says
"Earlier club"). Beside a team link the club's link carries no hover title (the tie's own free-text team is often another
season's than the one linked, and the link says its season); without one the title is as it was. The same line is on a JV player's row and on `/recruiting`, which draw it with the same component. Each
link is an `sx-action` target (28px, 44px on touch) that wraps inside itself, a team's name running to 41 characters.

### 17.5 Layout and accessibility

Lists, not tables (§10.8): the club index and the player, program and source lists are the roster's
grid card and reflow at 320 px and 400% zoom. Nothing long is `nowrap` (the status line, the
schools line, HTC's city and every source title wrap); only short facts and short labels are. The
index link and the section action are 44 px tall on a phone; every other standalone or in-row link
carries `sx-action`. Each section is a `<section aria-labelledby>` with a `SectionHeader`, and no
heading level is skipped. Regions follow the fixed order of §17.1 and, within a region, the clubs
with the most tied players come first, then by name: a reader meets the clubs that answer the
question first, and the first club page in the sitemap is the longest (`/clubs/sf-hawks`).
`scripts/checks/a11y-axe.mjs` checks `/clubs`, that page and the first club page with no tied player
(`/clubs/pac-heights`) in both themes at both widths. Nothing on these pages is a client component.

### 17.6 Not built, and deviations

*Field hockey's build since 2026-12-24 (§75): `/clubs` is a tab of the tournaments' row and a row of the More sheet and the
footer, and it and its largest club page have budgets.*

- **No nav item, and no nav lighting** on the clubs pages (the navigation is unchanged). "Club season" is a header
  item only in the volleyball build while the club season is its home (§40, 2026-12-06), and it is lit on `/` and
  `/club-season` alone: the clubs pages and /club-calendar still light nothing in the header.
- **No OG card.** The pages take the root card (`ROOT_OG_IMAGE`), so there is no page/image parity
  to assert for them.
- **No per-row confidence mark.** Medium-confidence ties are explained in words on `/clubs#how-matched`,
  and every row links the pages it rests on.
- **Aliases are not shown.** They mix team names ("U19 Hawks Blue") with club names, and one is a
  lacrosse club's name; `docs/DATA-SOURCES.md` §1.1j2 records the ones that matter.
- **"Teams and programs", not "Teams the club runs".** The clubs' lists include tournaments, camps,
  clinics and private lessons, which are not teams.
- **No budget for `/clubs`.** The page-weight budgets (§15.10) do not cover every index page
  (`/about` and `/history/2025-26` have none), and `main` has no `/clubs` baseline to measure
  against. The volleyball build has lines for `/clubs` and its largest club page since 2026-12-12 (§17.7), and for `/recruiting` since item 7 (1.7 × `schedule`, 204,755 B against 172,265 B measured, by §24.6's rule; 2.8 × since 2026-12-14, against 298,831 B on the Worker), where the
  league's teams make the pages grow with a file; the other builds still have none.

### 17.7 The club page in the club season (volleyball, 2026-12-12)

[One club page, and what the other sports get](club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06), and [Ready to build](club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06), item 6. In the volleyball
build `/clubs/<slug>` is the only page a club has in the NCVA league: the event has no club pages of its own, and its
standings, rounds and team pages link here (§41). Two switches decide it: `clubLeague` gives the event files (§41.1)
and `clubTeamGroups` (`SPORT_FEATURES`, `HAS_CLUB_TEAM_GROUPS`; volleyball's alone) turns on the teams and the grouping.
Every other build's club pages and `/clubs` are byte for byte what they were.

- **Order.** Who the club is and its links, as before; then one section per season the event files hold, newest first
  (a team in two events of a season is listed once in it, as it has one page, its events named on its line);
  then "Players from tracked high school rosters"; then "Teams and programs", "Tournaments and leagues" and "Where
  this comes from", as before.
- **The season is said, not assumed.** A season's section is headed "2025-26 teams", with the event and its team count
  in the meta ("NCVA Girls Power League 2025-26 · 49 teams"; both events, joined, in a season of two) and the read's stamp under it ("Scores as of …, from the
  NCVA’s results on TM2Sign", §41.3). Today the files hold the archived 2025-26 league only, so every team and every
  player under one is last season's; from January the 2026-27 file adds a section above it with the same code.
- **Teams by age group, oldest first.** An h3 strip per age group (its NCVA name, "16s" for a bare age), ordered by the
  oldest age it holds, then the file's order of its age groups; its action links the age group's standings (in a
  season of two events, a strip is by the age group's name and links the first event's page that has it). A team sits under its
  first row's age group (a 17s team entered in 17 Championship and 18/17 League is under 17 Championship) and, within
  it, by name. Every team of the club in the file is listed, one with no tracked player included.
- **A team's entry** (the roster's grid card, as the players' and programs'): its name as its page's title gives it
  (`teamTitle`: two club-mates of one name with their codes, "Danville 13 Mikey (G13DANVB1NC)") linking its season page
  (`/clubs/<slug>/<season>/<team>`), then on one line its standing in each age group with published standings, a line
  a row, worded as its page words it: "Place 15 of 55" in its own age group, "18/17 League: place 66 of 128" in another,
  "No place given", "Not in the NCVA’s standings", and for a team with two rows in one age group each by the name it is
  entered under ("18 Championship as SF Juniors 18 Black: place …"); its next day of play when one is still to come
  ("Next day of play: Jan 9, 2027": the first day its page lists on or after the build's day, so never a day of a round
  or an event whose results are not public, §41.3; none for a finished season); and how many of this site's tracked
  players its page lists ("4 tracked players"). An age group with no standings (none published, or a round hidden: the
  file then holds none) gives no line. The plan's "its place, its next day of play"
  is the line; no court and no hour ([Decided](club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06): a name meets a court and an hour only on the team's page).
- **Players by team.** When the club's players are grouped (below), each team's players follow its line, name and
  school only ("Amelie Bellemans (Castilleja), …", "(Monta Vista, JV)" for a JV player), each name linking her row on
  the school's team page (`#player-…`, `#jv-roster`); the grade, the status words and the sources are on the team's
  page. The list is the team page's own (`teamSeasonPlayers`, src/site/features/club-season/league/team-players.ts, the union over the
  season's events): the same players by the same function, a player under every team whose league roster her listing
  cites, a team of each season. It is the tracked
  players only, and is not the team's roster: the team's own page lists that, every player the NCVA's league roster
  names, since 2026-12-13 (§43).
- **The rule** (src/domain/clubs/club-team-groups.ts, `groupByTeam`; the plan's "one rule for every build"): a club's players
  are grouped by team when at least two thirds of its rows with a current listing are on a team (all its rows when none
  is current); otherwise the teams show their counts only and the players are listed as before. Grouped, the players'
  section keeps its h2 and count, says how many are listed under their team above, and lists the rest under an h3 "No
  team page", split current and earlier as before (h4 labels when both exist): a listing from the club's site or
  another source, a roster of a season with no file (the 2026-27 league's until it has one), an earlier club. The plan
  says "No team named", but most of these rows print the team their tie names (155 of the 233 on the 2025-26 file:
  "Academy West 18 National"); what they lack is a team with a page here, so the heading says that, and the sentence
  above it ends "the N below have no team page here". The rule
  reads rows and team lists only, so soccer and basketball can feed it their own teams.
- **"Teams and programs" stays whole.** The plan has the club's programs "less the team lists the feed now gives". The
  feed gives last season's teams and the clubs' own lists are this season's, from 9s to 18s and of other leagues and
  tiers, with their tryouts and dates, so no row is wholly a list the feed gives; dropping one would lose facts that
  have no other home on the page.
- **`/clubs`.** Each club's entry gains a line per season it has teams in ("49 teams in the NCVA Girls Power League
  2025-26"); a club in the line of clubs with no tied player carries it in brackets after its name. After the regions,
  one note per season counts its teams (a team in two of its events once) and the clubs with no record here, which are not listed ("…: 422 of the 48 clubs
  above that count teams in it, and 232 of 49 clubs with no record here, which are not listed. Teams as of …").
- **Metadata.** A club page's description adds "Its 49 teams in the NCVA Girls Power League 2025-26 are listed, each
  linking its page." (not "with their places": two teams have none). No title or description names a player.
- **Names.** The pages add no name of a coach, official or staff member. A team's name is printed as the NCVA gives it,
  and many hold a coach's first name ("Red Rock 18 Katie - Redwood City"), as on the team pages.
- **Gates.** `assert:prerender` holds every club page of a club with a team in a file to the stamp and a link to each
  of its teams (`checkLeaguePages`); smoke and axe sample the club with the most teams and a club with teams and no
  tracked player (`scripts/checks/lib/club-season-samples.ts`); `assert:budgets` has volleyball lines for `/clubs` and the
  largest club page; tests/domain/clubs/club-team-groups.test.ts holds the rule, tests/site/features/club-season/club-page-league.test.ts renders every
  club page (headings, the copy rule, no player in metadata, links only to pages made, each team's players its page's,
  places and next days against the file and the team page, each row printed once, each club's own /clubs entry), and
  tests/site/routes/club-page-league-events.test.ts renders copies of the file with a round hidden, the event's flag off, two
  events in one season, and age groups of one oldest age.

### 17.8 The school's players by club team (volleyball, 2026-12-12)

[Ready to build](club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06), item 7. On a school's team page, after the roster's list and its legend, the page
gains "Players by club team" (an h3 in a `section` of its own, so nothing after it falls under the heading), the roster's
players by the club teams their ties cite: one line of links per group, each a team's name linking its page and how many of
the roster's players are on it ("Vision 17 Blue 3 players"). The legend stays directly under the list it explains (the
plan puts the summary "above the footnote"; the legend is the list's key, so the summary follows it). The groups are
"2025-26 teams", newest season first (so a player of last season's team is never put under this season's), then "Clubs
with no team page": the clubs of players whose current tie has no team with a page on this site, each linking the club's
page. Those words are true of every player under them: such a tie may name a team in its own free-text field (never
matched by name) or cite a roster of a season with no file, so "no team named" would be untrue of most. The rule is
`summarizeClubTeams` (`src/domain/clubs/club-team-summary.ts`, pure), read from the rows' own club lines, so its counts are the
rows' links by construction:

- a player counts once on every line she is on; on two teams she is on both lines, and on two clubs' lines she is on
  both;
- a tie to a team counts whatever its status (current, listed or earlier), the season heading the group; a tie with no
  linked team counts under "Clubs with no team page" only when it is current, and a listed or earlier club makes no line;
- the roster's varsity rows only: the JV list is its own section with its own footnote, and its rows carry the team
  links but are not in the summary;
- nothing is printed when no row has a link to a team (a school with no tied player, a build with the switch off, a
  roster whose ties name no team of a file), since a summary of clubs alone only repeats the club lines;
- a team's name and a count only: no place, score, standing, schedule or round, so nothing of a round whose results are
  not public is in it; no player is named, and no title or description names one.

The switch is `clubTeamGroups`, the grouping's own (`HAS_CLUB_TEAM_GROUPS`; a build with the event files and the switch
off renders neither the links nor the summary), so soccer and basketball take both when they turn it on and feed it
teams. In the other builds the roster, JV roster and `/recruiting` render byte for byte as before: the new markup sits in
a fragment with the element that was already there (the legend; the club's own nowrap span). Gates: tests/domain/clubs/club-team-summary.test.ts
holds the rule; tests/site/shared/players/school-club-teams.test.ts renders every volleyball school page and `/recruiting`.

## 21. College commitments amendment (2026-10)

The site gained college commitments: which players on the tracked varsity rosters (43 then, 49 with
the EAL) a public page says have committed to play a sport in college, and where. It began with
field hockey only and took in every sport on 2026-10-04 (§21.7). The data is `data/commitments.json` (until
2026-11-26 `data/field-hockey/commits.json` (gone); one file for every build since, each commitment under its person),
research done by hand and checked twice (`docs/DATA-SOURCES.md` §1.1j3, [College commitments](../people/commitments.md#college-commitments)); nothing refreshes it. It follows the clubs amendment (§17) wherever the two could
differ: the same matching rule, the same privacy posture, the same row and list layout. This section
records what is new and where it departs.

### 21.1 The page and what it answers

| URL | Answers | Pages |
|---|---|---|
| `/commits` | "Who here has committed to play in college, and where?" | 1 |

Static, one page, no dynamic segment. A lede that answers the question in one paragraph (how many
players from how many schools have committed to how many colleges, at which levels and in which
sports: "Of them, 4 committed to NCAA Division I programs, 1 to an NCAA Division II program and 2 to
NCAA Division III programs. By sport, 5 in field hockey, 1 in lacrosse and 1 in soccer"; with one
sport, the sport goes in the level words instead: "all NCAA Division I field hockey programs"), then
one section
per class year (`#class-2027`, `#class-2028`; the earliest class first, `#class-unknown` last for a
player no source or roster gives a class year), then "Colleges" (`#colleges`; both now per region
with a region prefix, §21.8), then "How
commitments are matched" (`#how-matched`): who is listed, the linking rule, that social media is
used only from official accounts (so a commitment announced only on a player's own is not listed), the two-pass check and its date,
what "Committed", "Signed" and the "as of" date mean, and that recall is partial.

- **A commitment row** (`#<team slug>-<MaxPreps athleteId>`, never a name): the name; the school
  linking `/teams/<slug>#roster`, then the grade; the college (its display name, the official name
  when the display name is a short one, the sport, and the division of the college's team in that
  sport, in words); the status (§21.3); and the
  source links, labelled by kind and host. Within a class, rows run by school, then by the roster's
  name order.
- **A college row** (`#college-<slug>`, now `#<region>-college-<slug>`, §21.8): the display name, the official name, the place
  ("Stanford, CA"), then one line per program a player here committed to (the sport, its division
  and its conference when it has one: "Field hockey · NCAA Division I · ACC"), how many players here
  committed there and from which schools, and each program's page on the college's own athletics
  site ("Stanford field hockey", "St. Lawrence soccer", off-site links). Colleges run in
  alphabetical order by display name.
- **Nothing found** is a real state: the lede says no public page we found shows a commitment, one
  empty state stands where the classes would be, and the colleges section is left out.

### 21.2 Privacy posture

§17.2 applies unchanged, with `data/commitments.json` for `data/field-hockey/clubs.json`:

- **Only rows on the tracked varsity rosters are named**, joined on team slug + MaxPreps athleteId
  and shown under the roster's own spelling; JV rows and graduates are out. A commitment list or a
  news story names many more people; none of them appears.
- **A source's quote, a commitment's `basis` and its `confidence` are never rendered.** They are not
  in the view types (`src/site/features/commits/commit-view.ts`), and `scripts/checks/assert-copy.ts` fails the
  build on any page that shows a basis, a quote fragment or an excerpt of one (`commitmentLeaks` in
  `scripts/checks/lib/copy/private-quotes.ts`, the clubs rule with the same thresholds, public names and `printsItself`
  excuse), also run by `tests/site/features/commits/commit-view.test.ts` over /commits, the team pages and /about.
- **Metadata names no player**, and **link labels are never read from a URL path** beyond the
  page-type tests (`/athlete/`, `/athletes/`, `/athletic-scholarships/`).
- **Social media only from an official account** (revised 2026-10-12): a post by a college's
  athletics or team account, the player's high school's, or a club's is a source and a link,
  labelled by its owner and platform ("Valley Christian athletics on X"), never by its handle. A
  player's own post, or any other person's, is never a source or a link. This still costs recall:
  many commitments are announced only on a player's own Instagram. The how-matched section says so.

### 21.3 Status words

Written out, never a color or an icon. "Signed" only where a source says the player signed; every
other commitment is "Committed", which the page explains as: a page says the player has committed,
and no page used says the player has signed. The date is the
earliest a source gives for the commitment, which can be a page's own date rather than the day the
player decided, so it is always "as of":

| `asOf` | committed | signed |
|---|---|---|
| a day | Committed, as of Jun 15, 2026 | Signed, as of Nov 12, 2026 |
| a month | Committed, as of Jun 2026 | Signed, as of Nov 2026 |
| a year | Committed, as of 2026 | Signed, as of 2026 |
| none | Committed | Signed |

A commitment happens on a date, so `asOf` takes no season and no range (the schema refuses them,
unlike a club tie's).

### 21.4 Links in, not nav

The tab bar and the desktop nav are unchanged. `/commits` is linked from `/teams` (a second quiet
line under the clubs one), from `/about`'s sources (`#commits-coverage`, after `#clubs-coverage`),
and from the roster of any team page that has a committed player (§21.5), which is the link a
reader is most likely to follow. A team page with no commitment gets no new link: the Roster
header keeps its one action, "Club teams". The sitemap lists `/commits` with the last day the file
was checked as its `lastModified` (`capturedAt`, or a later college `checkedOn`), as it dates the
clubs pages by their file.

### 21.5 The roster commitment line

A committed player gets one line right under the facts, above any club line: "Committed:
Stanford", or "Signed: Stanford", and, in a sport other than field hockey, "Committed: St. Lawrence
(soccer)". The college is a link to the player's row on `/commits`, which cites the sources; it is
internal, so it has the `sx-action` box and no arrow, and its accessible name leads with the player
("Pat Example’s college commitment: Stanford", "Pat Example’s college soccer commitment: St.
Lawrence"), the visible label and the parenthesized sport hidden from assistive technology, exactly
as the club line (§17.4). It comes before the club line because
it is the newer and more specific fact about the player. A footnote appears on any roster with a
commitment line: the lines link to the player's entry on the college commitments page, which cites
a source for each; "Signed" appears only where a source says so; recall is partial.

### 21.6 Not built, and deviations

- **No page per college.** A college page would hold one or two rows; the college list on
  `/commits` carries what such a page would (level, conference, place, schools, program link).
- **No nav item and no OG card**, as for the clubs (§17.6): the page takes the root card.
- **No per-row confidence mark**, as for the clubs.
- **No graduates.** Players who finished high school before the roster season are not on the
  rosters, so they cannot be joined, and naming them would break §21.2.
- **No budget for `/commits`**, for §17.6's reason: `main` has no baseline to measure it against.
- **Gates.** `assert:prerender`, `assert-vinext-prerender.ts` and `smoke-server.sh` expect
  `/commits` among the fixed pages; `a11y-axe.mjs` checks it in both themes at both widths.

### 21.7 Every sport (2026-10-04)

A field hockey player's college commitment is often in another sport: many play lacrosse in the
spring or soccer in the winter, and commit there. Leaving those out made the page answer a narrower
question than its title asks, so a commitment now carries its `sport`, and any sport counts under the
same linking rule (the page must name the sport) and the same privacy posture.

- **The sport is named where it can differ.** A /commits row and a college's program lines always
  name it; the roster line names it only when it is not field hockey ("Committed: St. Lawrence
  (soccer)"), since a field hockey site's roster need not say "field hockey" beside every line.
- **A level belongs to a team, not a college.** A college's division and conference moved into
  `programs`, one per sport a player here committed to (Johns Hopkins plays field hockey and lacrosse
  in Division I and most sports in Division III). The lede counts programs, a college's team in one
  sport, so two players at one college in two sports are two programs.
- **No sport filter or per-sport section.** The page stays grouped by class year: with a handful of
  rows per class, the sport on each row reads faster than tabs would.
- **Not a commitment**, beside §21.1's list: a place on a college's club team (club lacrosse, club
  volleyball), which a recruiting profile can show as "committed".
- **Every college sport has its words.** `COMMIT_SPORTS` lists every sport the NCAA, NAIA and NJCAA
  hold a championship or an emerging-sport program in, plus squash and sailing, each with its words
  in `SPORT_WORDS` ("acrobatics and tumbling", "flag football"); the type checker keeps the two lists
  together, so a sport colleges add later is added to both.

### 21.8 NorCal and SoCal (2026-10-07)

With the Southern California commitments in (§24.12), one list by class year mixed two halves of the
state a reader rarely wants together. `/commits` now takes the `/recruiting` pattern (§25.1):

- **The `RegionSwitcher`** (the §24.3 pattern) sits under the page header, and each region's
  commitments sit in one `<div id="norcal|socal" data-region-scope>`, so a reader sees their own half;
  without JavaScript both render, NorCal first. A commitment's region is its school's league's
  (`commitRegion`, `src/site/features/commits/commit-view.ts`).
- **Each block** opens with the region's count sentence, the lede's counts for that half ("Southern
  California: 12 players from 7 schools have committed to 10 colleges. Of them, …"; with none, "no
  public page we found shows a commitment by a player here yet", and nothing else), then one h2 per
  class year (`#norcal-class-2027`, `#socal-class-unknown`), then that region's "Colleges"
  (`#norcal-colleges`).
- **A college row is per region** (`#norcal-college-<slug>`, `#socal-college-<slug>`): a college players
  from both halves committed to has a row in each, with only that region's programs, players and
  schools, and colleges sort by the region's own counts (then level, then name, as §21.1).
- **Unchanged:** the lede and `#how-matched` stay site-wide, and a player's row keeps its id
  (`#<team slug>-<athleteId>`), so a team page's commitment line still lands on it; a row in the hidden
  region opens its block (`:has(:target)`). With no commitment in the file the one empty state stands
  alone, with no switcher.

## 25. Recruiting amendment (2026-10)

The site's recruiting data lived in three places: each team page's roster (a player's recruiting
profile links, club line and commitment line), `/clubs` and `/commits`. A reader asking "who in my
league is being looked at, and where do they play?" had to open every school's page. `/recruiting`
gathers it on one page; the team rosters keep showing the same lines for their own players.

### 25.1 The page and what it answers

| URL | Answers | Pages |
|---|---|---|
| `/recruiting` | "Who here has a recruiting profile, a club or a college commitment?" | 1 |

Static, one page. A lede that answers the question in one paragraph (how many players from how many
schools are listed, then how many have committed, are tied to a club and have a recruiting profile),
the `RegionSwitcher` (the §24.3 pattern), the anchor-mode league chips, then one
`<div id="norcal|socal" data-region-scope>` per region: the region's count sentence, then one h2 per
league (`#<league>`, as on `/teams`) and one h3 per
school with a listed player (`#<team slug>`, its action "Full roster" to `/teams/<slug>#roster`, its
meta the school's counts: "7 players · 1 committed · 5 with a club · 6 with a profile"). Schools run
by name within a league. Last, "How this page
is built" (`#how-matched`): who is listed, the profile rule, links to the clubs' and the commitments'
`#how-matched`, the research dates, that none of it is part of the twice-daily update, and that recall
is partial.

**Only schools with a listed player appear** (owner decision, 2026-10-07). A school with nobody
listed is not named, linked or counted anywhere on the page: no "nothing found" line under its league,
and no "14 of 15 schools" in a league's or a region's count ("61 players at 14 schools"). A league
with no listed school has no section and no chip. Recall is partial, so an absence says nothing about a
school or its players, and naming the schools with none would read as if it did. So no league's
membership note is printed here either: each names or counts all of the league's schools ("Chico,
Corning, …", "eight Southern Section schools"), and the page has no section heading for it to qualify
(§22.5 asks for the EAL note where all six teams' schools are listed under a section or league heading).

### 25.2 The same rows as the team pages

A player row is a row of `buildRosterView` (varsity only, the roster's spelling) with at
least one of a commitment, a club or a profile, and its three lines are drawn by the roster's own
components (`Commitment`, `Clubs`, `Profiles`, exported from `src/site/features/teams/TeamRoster.tsx`), so the
two pages can never word a player apart. The facts (grade, position, height) are plain text: the †
for a value from another source is explained on the team page, which each school's heading links.
The privacy posture of §17.2 and §21.2 holds unchanged: nothing a data file keeps but never renders
reaches a view type, `assert:copy` counts `/recruiting` among the pages built from both files, and the
metadata names no player.

**Players alphabetical (owner's request, 2026-12-16).** A school's rows run by last name, then full name
(the roster's own `byName`), not in the roster's jersey order: the varsity rows first, then the JV rows,
each alphabetical. The team page keeps its jersey order. `/commits` keeps its order too: by class, then
school, then last name (§21.1; the owner confirmed it that day).

### 25.3 Links in, not nav

The tab bar and the desktop nav are unchanged. `/recruiting` is linked from `/teams` (a third quiet
line, after the clubs and commitments ones), from `/clubs` and `/commits` (`#how-matched`), and from
every team roster with a listed player, whose footnote links its own school's block
(`/recruiting#<slug>`; a block in the hidden region opens it, `:has(:target)`). The sitemap dates it by
the latest of the clubs file, the commitments file and the roster overlay.

### 25.3a JV players' recruiting profiles (2026-11-06)

The JV players' own recruiting pages (`data/player-accounts.json` since 2026-11-26, filed by person; shown by `src/store/levels/jv-profiles.ts`) are
linked by the varsity rule and drawn by the same `Profiles` line: on the team page, under the JV
roster row's facts (`src/site/features/levels/TeamLevelRoster.tsx`), with a footnote naming the platforms, the day
they were looked for and that recall is partial; on `/recruiting`, after the school's varsity rows,
each a row of the JV roster view whose facts lead with "JV" ("JV · Sophomore"). A JV row has profile
links only: the clubs and commitments are researched and joined on the varsity rows. The school's
meta counts it among its players and profiles, and the lede adds "and every JV player with a
recruiting profile" once one is listed. A school with only JV rows is listed like any other.

### 25.4 Not built

- **No filters** (committed only, by class year, by club): the page is static and adds no client
  module; the league chips and each school's counts carry the scanning.
- **No OG card**: the page takes the root card, as `/clubs` and `/commits` do.
- **No budget**, for §17.6's reason. **Gates**: `assert:prerender`, `assert-vinext-prerender.ts` and
  `smoke-server.sh` expect `/recruiting` among the fixed pages; `a11y-axe.mjs` checks it.

## 45. Club rosters of high school age and older (field hockey, 2026-12-13)

The owner's decision of 2026-12-13, after §44 shipped with no player in it: "Add all of them, including Roseville's, and
add Cal Cup 2025. Don't add U10 and U12. Do change the rule so that we can publish club rosters we find in the high
school age range." It replaces §44.1's "No players" and, for the club results' division pages alone, §17.2's "only
players on the tracked rosters are named" (as §43 did for volleyball's NCVA team pages).

### 45.1 The rule

- **A club team's roster is listed when it was published** by the event's organizer, a club about its own team, or a
  report (a newspaper's lineup), and only **in a division of high school age or older**: open, adult (men's, women's,
  masters', super), U19, U18, U16 and U14. U14 is the youngest, its players in the eighth and ninth grades; the
  owner's own list took Roseville FHC's U-14 roster and left out its U10 and U12 ones. **U12 and younger never**, and a
  division that mixes U12 with older players (Roseville's fall league's U12/U14/U16) counts as U12.
- **A name and a shirt number, nothing else**: the number only where the source prints one (a list's running count is
  not a number); no grade, class year, school, position, photo or contact. The sheet columns and tabs that hold more
  (the NCFHA sign-up tab's emails and phone numbers, its positions and availability) are never read. Team staff on a
  roster page are not players and are not copied.
- **Names as printed.** A "SURNAME Given" listing (Altius) is put in given-name-first order, its letters unchanged;
  anything that does not split that way is kept as printed.
- **No school is matched.** A roster's players are not joined to the tracked high school rosters or to the club ties of
  §17: the division page is the only page that names them, and the title and description name no player.

### 45.2 The data

`src/domain/tournaments/past-results-schema.ts`: a division gains `age` (`PAST_AGES`) and `rosters` (`[{ team, url, players: [{ name,
number }] }]`, strict); the file check refuses a roster in a division whose age is not in `ROSTER_AGES`, or with no age
given, or naming a team twice. Each roster links the page it is printed on (an Altius team page, Roseville's page, the
league's sheet, the report). `tests/data/past-results-file.test.ts` checks that no player key appears outside a roster and
that a U12 roster or an extra field is refused.

What was found and added (722 players):

- **Cal Cup 2026**: the Super Men's and Super Women's rosters on Altius, 18 teams.
- **Cal Cup 2025**, a new edition: Altius's Super Division (M) and (W), games, tables, final standings and 17 rosters;
  and the women's U19 division as the Gilroy Dispatch reported Infinity's title (its six games, the final over VCRD,
  and its 16-player lineup). No other 2025 division's results were found: Playbook lists only 2026's seasons.
- **NCFHA women's spring league 2026**: the sheet's three team tabs, names alone.
- **USA Gold Cup 2026**, a new edition (it leaves the missing list): Roseville FHC's page for its four teams, their
  scheduled games (no scores were ever published) and the Open, U-14 and Women rosters. Its U-12 roster is not listed.
- **Not added**: Roseville FHC's UC Davis 7s rosters (U10 and U12 only) and its fall league's (U8/U10 and a mixed
  U12/U14/U16 division, and the league is not archived, §44.1).

### 45.3 Pages

- **A division page** ends with h2 Rosters (→ h3 per team, `#roster-<key>`, its name linking its row), each with its
  player count, its club and the page it is from, and the players in the source's order in two or three columns. The
  link row above gains "Rosters".
- **An edition page** counts a division's rosters with its teams and games.
- **A club page's** section is now "Recent results" (§44.3; the anchor stays `#last-season`): the archive holds two
  Cal Cups, and each team with a roster links "Roster".
- **The hub's** "How these results were gathered" and **/about**'s club paragraphs say which players are listed.

## 48. One name for each player, part by part, shown the same everywhere (2026-12-14)

The owner, over one afternoon: "let's display nicknames on all of our rosters. Use the format First MiddleIfAny
(Nickname) Last"; "If there are multiple nicknames for someone display the one that is used by the most sources";
"Let's unify the logic across the board so that names show up consistently everywhere"; "don't show misspellings in
the roster but make sure they're tracked"; "Actually use quotes not parentheses across the board for nicknames"; and
"we are supposed to have our own authoritative name for each player independent from any source. Ideally we break it
down into each part of the name including any nicknames."

### 48.1 The name is the site's own, in parts

Every player of `data/players.json` has `nameParts` — `first`, `middle` (or null), `last` (one word or more, or null
for a one-word name) and `nickname` (or null) — and her `name` is the parts without the nickname. Neither is any
source's spelling: the sources' spellings are what the parts are read from, and every one stays in `names` /
`aliases` with its kind (a misspelling is kind `spelling`), so nothing a source said is lost and nothing it got wrong
is shown. The rule, in `src/domain/names/name-parts.ts`:

1. A person's decision (`data/player-identity.json` `names[].parts`) is the name, part for part: for a first name of
   two words ("Mary Kate"), a last name of two no source gives apart, a nickname no source gives.
   The first are Pacific Grove's sisters Audrey and Eden Pin Gamecho: MaxPreps writes "Audrey Pin (Gamecho)" and
   "Eden Pin Gamecho", their Hudl pages "Audrey Gamecho" and "Eden Gamecho". Pin and Gamecho are both family names,
   and which one is legal is not something the site records or guesses (they are minors, and a surname change is
   their family's business). Of three ways weighed — one last name of two words, Gamecho with Pin kept as another
   surname, Pin as a middle name — the owner chose the first (2026-12-14): last name `Pin Gamecho` for both, which
   shows both names, claims neither is the legal one, and reads the sisters alike. Matching is the same whichever:
   every spelling stays one of their names, and a last name with one of two surnames left out is another form of it.
2. Otherwise the parts are read off the official spelling (`src/domain/names/official-name.ts`, unchanged: the fullest
   spelling of the most sources). A nickname the spelling carries in parentheses or quotes is taken out into
   `nickname` ("Elizabeth (Ellie) Suarez" is `Elizabeth` / `Suarez` / `Ellie`, and her name is "Elizabeth Suarez");
   an aside that is no nickname is no part of the name ("Ava Bella (ah-Va) Spencer", a pronunciation). 44 players'
   names lost such an aside in the first build; the typed spelling is the first of their aliases.
3. The last name is the one a source gives as a last name — MaxPreps' rosters, a school's list and a club league's
   roster give names in parts, and each observation now keeps the source's `lastName` — the most observations' where
   two differ; else the last word with any particle before it ("De La Rosa", "van Eeden"); else the last word.
   The first word is the first name and the words between are the middle name. 453 last names are of two words or
   more, nearly all as a source gives them ("Mejia Palacios", "Sanchez Trillas").
4. The nickname is the one the most sources use: the official spelling's own, and what each spelling the registry
   files as a nickname adds to the first and middle names ("Sam" in "Sam Alvarado-Castillo"). A source counts once a
   season; on a tie the official spelling's, then the first. A short form beside a first name that is itself a short
   form ("Maddy" beside "Maddie") is a spelling, not a nickname.

An observation's `lastName` is left out of what makes two builds' statements the same (`said` in
`src/ingest/player-registry/build/`), so the first build that recorded it moved no player to a new id.

### 48.2 Shown the same everywhere

Every page shows 'First Middle "Nickname" Last' — straight double quotes, never parentheses — and every join still
goes by `name`. The build writes the shown name onto each roster line (`data/<sport>/team-rosters.json` `shownName`,
with `firstName` / `lastName` from the parts), and the pages read it from there: the team roster and JV roster
(`MergedPlayer.shownName`), and through `shownNameOf` (`src/store/players/rosters.ts`) the team stat tables, the game box
scores, the leaderboards, the commitments, a club's player list, a club team's roster and the all-league history
lines of a tracked school. A name no registry row stands behind (a club league roster's row of no tracked player)
has any nickname it carries written in quotes (`src/domain/names/nickname-quotes.ts`); parentheses that hold no nickname
stay as typed.
