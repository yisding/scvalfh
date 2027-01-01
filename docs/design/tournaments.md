# Design: club events and tournaments (§34, §35, §37, §38, §44, §49, §54, §57-§59, §74, §75, §80, §82)

## 34. Club calendar amendment (2026-11)

The high school season ends in November; the club season runs from December to July. The site
gained one page for it: `/club-calendar`, the tournaments, league days and national events Northern
California club teams play in, from the build's `data/<sport>/club-events.json`: field hockey's (research by hand
on 2026-11-13, read from the organizers' own pages; `docs/DATA-SOURCES.md` §1.9) and, since 2026-12-06,
volleyball's (the NCVA's girls' events, read from ncva.com and TM2Sign's public events list; §1.18; [Club calendar](../club-calendar.md#the-club-calendar)). Nothing refreshes either. Everything in §1-§32 still stands.

### 34.1 Where it fits, and why

- **Under Clubs, not a new family.** The page answers "when and where do the clubs play?", the
  question after /clubs' "which clubs?". It takes the recruiting family's tab row with Clubs lit as a
  club page lights it (`exact={false}`): a fourth tab would crowd the row at 320 px for a page about
  clubs, not recruiting.
- **A top-level route.** `/club-calendar`, not `/clubs/calendar`: `/clubs/<slug>` is the club pages'
  family, whose prerendered files are checked against the club slugs exactly
  (`scripts/checks/lib/prerender/`), and a static sibling of `[slug]` would also take a name a
  future club could need. The More tab is lit on it, as on /clubs (`MORE_ROUTES`).
- **Links in, not nav** (§17.6 holds; *revised by §74.6: field hockey's calendar takes the tournaments' tab row*): `/clubs` links it under its tabs; every club page with an event
  has a "Tournaments and leagues" section (the events it hosts or its own pages list: those coming up
  in calendar order, then those with no dates posted, then those already over, latest first; each
  "Hosts", "On its schedule", "Hosted" or "Played", linking `/club-calendar#<event id>`), with a "Club
  calendar" header action.
- **Field hockey's and volleyball's** (`HAS_CLUB_CALENDAR`; volleyball's since 2026-12-06): every other build
  renders it as a 404, though the club pages are every high school build's (`HAS_RECRUITING`, since 2026-11-21), and the sitemap lists it only where
  both are set.

### 34.2 The page

Header: "Club calendar", with "Northern California" and "As listed <day>" on its one meta line. A
lede says what is listed and that fixtures are posted by each event, usually in the week before it,
so the event's own links are the way to its schedule. Then, in order:

1. **One section per month** with an event coming up on the day the list was read
   (`#month-2026-12`), after an "Under way" section (`#under-way`) for a league part-way through its season, each event an h3 entry with its anchor id: kind and dates (a `<time>`), a
   "Dates tentative" note where the organizer says so, the league days, where, who plays and who
   runs it, the host club and "On the schedules of" the clubs whose own pages list it (internal links), one sentence,
   then the links out: "Event page", "Fixtures and results", "Register" (each only when it is its own
   page), and "Also read from" the other pages the entry rests on.
2. **Dates not announced yet** (`#not-announced`): events that recur whose next dates were not
   posted, each "Usually <when> · last held <span>". An event with no posted date is never given one.
3. **Where club fixtures are posted** (`#where-posted`): the standing pages (association calendars,
   tournament sites, the national events calendar), each with a sentence and, where offered, its
   calendar feed.
4. **Earlier in 2026** (`#earlier`): events over by the day the list was read, latest first, for
   their results pages.
5. **How this list is made** (`#how-made`): organizers' pages only, never social media; a club is
   named on an event only when its own page, or since 2027-01-01 the event's own schedule, lists it; incomplete and not updated with each change; a link to
   report a missing event.

**The split is the day the list was read, not the build's clock.** Field hockey builds run with the
high school data refresh (August to December), so a split on the build instant would leave a
January event "coming up" until August. The page prints the day instead, and every row carries its
own dates. That matters more in the volleyball build, which keeps deploying through the club season: an event stays
"coming up" until a person re-reads the file and moves its `capturedAt`. The page's three sport-specific phrases
(the sport's name, "fields" or "sites", and where the list was read from) come from
`src/site/features/club-calendar/calendar-words.ts` (2026-12-06), so volleyball's page names no other sport. Volleyball's
club season hub (`/club-season`, §40) prints the same list of coming events.

### 34.3 Layout and accessibility

Lists, not tables (§10.8), one column (an entry is too long for `sx-auto` columns); nothing long is
`nowrap`. Each section is a `<section aria-labelledby>` with a `SectionHeader`; month headings are h2,
event names h3, no level skipped. Every external link's accessible name leads with the event or
resource ("Cal Cup: Fixtures and results"), so a link list never holds a column of bare "Event page"
links. Per-row internal links carry `prefetch={false}`. Nothing on the page is a client component.
`scripts/checks/a11y-axe.mjs` checks it in both themes at both widths. It takes the root OG card.

### 34.4 Not built

- No per-event pages, no `.ics` of our own (the organizers' feeds are linked), no Southern California
  list yet (the region toggle does not scope the page: it says "Northern California" in its header).
- No automatic refresh: club events are posted on many small sites in many shapes, and a wrong date
  costs a family a drive. The file is re-read by hand.

## 35. National Hockey Festival amendment (2026-11-26)

*Since §57 (2026-12-20) these pages are at `/tournaments/festival/2026`; `/festival` and its old addresses redirect there.*

USA Field Hockey's 2026 National Hockey Festival is played Nov 26–28 at the Paradise Coast Sports Complex in
Naples, Fla.: 118 teams in eight divisions, 295 games on 12 fields, results posted on TourneyMachine. Families of
the site's Northern California players travel to it, and the event was live on the day this was built. The site
gained one family of pages for it, `/festival`, field hockey's build alone. Everything in §1-§34 still stands
except where this section says otherwise (§35.4 times, §35.7 the freshness poll).

### 35.1 Data

- **One committed file, refreshed by a job.** `data/field-hockey/festival.json` is TourneyMachine's public results
  feed trimmed and normalized by `src/ingest/sources/tourneymachine/feed-event.ts` (`normalizeFestival`, a pure function over the
  raw JSON) and written by `scripts/refresh/fetch-festival.ts` (`pnpm fetch-festival`); its schema and joins are
  `src/domain/tournaments/event-file-schema.ts`, its loader `src/store/tournaments/live-event-files.ts` (docs/DATA-SOURCES.md). Pages read only
  the committed file: the browser never calls TourneyMachine, and `src/ingest/sources` stays out of `app/` and `src/site/`.
- **What is kept.** The tournament (name, dates, venue, the venue's time zone and UTC offset, links to
  TourneyMachine's results and USA Field Hockey's event page), the fields, each division (key, slug, the feed's
  name, a short label, format, pools with their teams in TourneyMachine's order, §35.5), each team (its pool record
  as TourneyMachine computes it: W, L, T, points, GF, GA, GD) and each game (number, division, pool or placement,
  start in venue time and UTC, field, two sides, score, status, exhibition flag, and a placement game's place in
  its bracket). **Dropped on purpose:** the team colours (random on every request: every run would commit), the
  video fields and the blank city/state fields.
- **Team names as printed.** A team's name and a resolved bracket side are the feed's own words with two changes
  (`displayTeamName` in src/domain/tournaments/event-names.ts; owner decisions, 2026-11-26): every age token's `u` is
  capitalised ("Atlanta FHC u10" → "Atlanta FHC U10"), so a division's teams read alike; and a short list of words
  is written as the site writes them: capitals that are not acronyms ("ROB SHORT ACADEMY U19" → "Rob Short Academy
  U19", "IFHCK ICE" → "IFHCK Ice", "IFHCK SPIRIT" → "IFHCK Spirit") and "Norcal" → "NorCal" ("NorCal Wolves U16").
  It is a list, not a rule, because a capitalised word is usually an acronym (AGH, HTC, IFHCK). Nothing else is
  restyled, and slugs and club matching are case-blind, so no URL moves.
- **Finals, not a bracket** (owner decision, 2026-11-26). There is no knockout bracket: every Saturday game is a
  one-off final between pool places the feed names, and the pages say so. A game between the same place of two
  pools is the "1st-place final", "2nd-place final" and so on; one between places of a single pool is "Final: 1st v
  2nd", then "3rd v 4th" (`finalLabel`). The division page calls the section "Finals", heads each column with its
  pools ("Pool R v Pool S", "Pool A"), and opens with a line built from the pairings ("No knockout bracket: on
  Saturday each team plays the team that finished in the same place in the paired pool … Pools P and Q have no
  finals."). Each side still reads as the feed's slot ("Pool R 1st") over the team that fills it. No word of the
  "eliminat-" family is used anywhere (the copy gate).
- **Checked against USA Field Hockey, not only TourneyMachine** (owner ask, 2026-11-26). The festival is a
  "showcase event" in USA Field Hockey's regulations (November 1, 2026, roster rule ii), not a championship; they
  call the Saturday games "crossover competition" and send a tied one straight to a shoot-out (D.4); "USA Field Hockey
  will approve any and all formats of competition" (E.1). The event page's format is "All teams are guaranteed five
  games", which is why six-team pools (U16, U14 Co-Ed) play pool games only. There is no division champion: the
  festival awards Pool Champion medals (its 2024 recap: "teams competed … for the title of Pool Champion … Twenty-four
  teams went home with medals"), one per pool or per pair of crossover pools ("U-19 Girls … Pool A: Texas Pride …
  Pool E/F: TC Shore"). So the pages say a paired pools' 1st-place final decides their champion and an unpaired
  pool's table winner is its own; a single pool's "1st v 2nd" game is not said to decide its champion, because no
  source says so. Sources: usafieldhockey.com/events/2026/november/26/festival (its regulations PDF), the 2026
  preview, and usafieldhockey.com/news/2024/december/03/2024-national-hockey-festival-concludes.
- **Commit only on a content change.** `festivalContentKey` ignores `fetchedAt` alone, so a run that finds the
  same results writes nothing; the feed's version stamp (`sourceVersion`) is content, so a version bump with new
  results commits. TourneyMachine also moves its version about once an hour with no new result (5:01:59, 6:02:01,
  7:02:03 PM UTC on 2026-11-26); that commits too, by design, so the next checks stop at the 30-byte read instead
  of downloading the whole feed each time. `fetchedAt` therefore moves with the results and with those hourly
  bumps, and the sitemap's `lastModified` for every festival page is that stamp (the club pages the later of it and the curated clubs file's `checkedOn`), never
  `Date.now()`.

### 35.2 Clubs

TourneyMachine has teams, not clubs. `data/field-hockey/festival-clubs.json` (gone) (since 2026-12-20 the `festival` event of
`data/field-hockey/national-clubs.json`, §56) is a curated map, checked by hand on
2026-11-26 against USA Field Hockey's participating-clubs page: each club's display name (as that page lists it),
the lower-case name prefixes its teams start with, and, only with a quoted source, its region, whether it is a
California club (Northern or Southern) and its slug in `data/field-hockey/clubs.json`. A team joins the club with
the longest matching prefix (prefixes are unique, so there is no tie); a team no club matches gets an automatic
club from its own name, so a team added mid-event never breaks the refresh. Today every team resolves to a curated
club except the adult teams "Stars" and "Stripes".

- **California teams.** San Francisco Hawks U16 and U19 (`sf-hawks`), Hayward Hawks (U12, `hayward-hawks`) and
  NorCal Wolves U16 (`norcal-impact`, worded as NorCal Impact's Wolves team only with the evidence quote) are
  Northern California; HTC CA U19 (`htc`, San Diego) is Southern California. HTC's U16 team is its East Coast
  team, so HTC is two festival clubs, `htc` and `htc-ca`, both linked to the one site club: only HTC CA U19 is
  listed as a California team.
- **Linked both ways.** A festival club with a site club links `/clubs/<slug>` ("Club page on this site"), and
  that club page links back ("At the National Hockey Festival"; HTC's names both of its festival clubs). Checked
  against all 28 registry clubs; the false friends (New Heights and Pacific Heights, Windy City and D-City, Lonestar
  Orange and OC Field Hockey Club, Mid-Jersey Knights and San Marcos Knights, Red Lions Hockey Club and Lions Hockey
  Club of Fremont) are not linked.
- **Results, not explanations** (owner decision, 2026-11-26). A team card, club page or team page prints no note on
  how a team was matched to its club: the sourcing stays in the clubs' `evidence` (national-clubs.json since §56; docs/DATA-SOURCES.md).
- **Profile on every club and team page** (owner ask, 2026-11-26). A club page and each of its team pages print
  the same hometown (in the header line), one-sentence description (at most 25 words, curated or inherited from the
  site club) and "Club website" link (`clubProfile` in src/site/features/tournaments/event/club-profile.ts); a test holds every team
  page to its club page. Each field appears only with a quoted source. Still empty on 2026-11-26: Excelsior and
  Weston (no source says which club sends the team; the owner placed both on 2026-11-28: Jamaica and Weston, Fla.), Stars and Stripes (no source says who they are), and the
  descriptions of Beastie (Maryland, from USA Field Hockey's Club Finder) and FireStyx (Fleetwood, Pa.).

### 35.3 Routes

*Revised by §57 (the addresses) and §74: an event has no club pages (§74.1), and Tournaments is a header link (§74.6).*

All prerendered from the file (`dynamicParams = false`), all on the root OG card, all in the sitemap, all gated
on `HAS_FESTIVAL` (`SPORT_FEATURES.festival` in src/catalog/sports/features.ts; every other build renders them as 404s,
has no params for them and lists none):

| Route | What |
|---|---|
| `/festival` | The hub: a status line from the data, Your teams, California teams, latest results, up next, divisions, clubs, about these results |
| `/festival/schedule` | Every game by day, then time slot; "Only my teams" |
| `/festival/clubs` | The clubs A–Z, California clubs first (Northern, then Southern California) |
| `/festival/clubs/[club]` | One club: its teams, one merged club schedule, then each team's games, pool table and placement paths |
| `/festival/teams/[team]` | One team: record, games, pool table, placement path, Follow |
| `/festival/[division]` | One division: pools, its bracket, its schedule |

Division slugs are `u10`, `u12`, `u14-coed`, `u14-7v7`, `u14-11v11`, `u16`, `u19` and `adult`; a team's slug is
its division's slug and its name without age tokens (`u16-san-francisco-hawks`). The static `schedule`, `clubs`
and `teams` segments outrank `[division]`, and the schema refuses those three words as division slugs. The
registries hold the family exactly: `scripts/checks/lib/prerender/` lists the three fixed pages and the
three families (the fixed `festival/schedule` and `festival/clubs` pages sit in the division pages' folder and are
not counted as divisions), `scripts/checks/smoke-server.sh` checks the sitemap's counts and the 404s,
`scripts/checks/a11y-axe.mjs` runs the fixed pages, a page of each family and a run with a followed team, and
`scripts/checks/assert-budgets.ts` holds their HTML and first-load JS (§35.8).

**Surfacing** (§17.6's "links in, not nav" holds for the header and the four tabs): a "Festival" row in the phone
bar's More sheet (the More tab is lit on every festival page), a section head on `/` ("National Hockey Festival",
"Naples, Fla. · Nov 26–28", "Results and brackets") while the build instant is between a week before the first day
and three days after the last, and the club-page links of §35.2 (a site club with two festival clubs lists the
California one first). The home head also comes down on the reader's clock: field hockey has no scheduled build
after the festival (its weekly refresh's last run is the festival's last day, and other sports' refreshes do not
rebuild its Worker), so the festival head script (§35.7) stamps `<html data-fest-over>` once `Date.now()` reaches
the window's close (the end of the venue's day three days after the last, embedded at build time), and the global
stylesheet hides `[data-festival-notice]` under it. The home head is a section head, not a strip: a
strip's right end does not wrap, and the meta and the link do not fit a 320 px row together. It is not a filled
banner.

**No site chrome at the bottom on a phone** (owner ask, 2026-11-26). Below 48rem the festival layout hides the
fixed tab bar and the footer, and drops the body and scroll padding that cleared the bar: on a phone their Scores,
Standings, Playoffs and Teams read as the festival's own sections. Both stay in the HTML and come back as soon as
the reader leaves /festival. The header's wordmark leads back to the site, and FestivalChrome's "Scores as of …,
from TourneyMachine" line keeps the source on every page (DATA-SOURCES §6). From 48rem up the footer shows as everywhere
else.

### 35.4 Times: ET first (a recorded deviation from §10.11)

The feed's times are naive Eastern wall-clock times, and every reader who needs them is at the venue. Festival
pages show venue time labelled ET as the primary time ("8:00 AM ET" in rows), with Pacific time beside it in slot
headings ("Thu Nov 26 · 8:00 AM ET · 5:00 AM PT") and in the freshness stamp ("Scores as of 3:42 PM ET · 12:42 PM
PT"). This is the one place the site labels a time anything but PT. The offset is stored (`utcOffset`, −05:00 for
all three days) and validated: every game's UTC start is its venue start plus five hours. `<time datetime>` carries
the UTC instant.

The site footer (§33) keeps its "All times Pacific." under the festival pages too: it is the root layout's, and it
describes the league pages and the league data's "Updated" stamp beside it. Every time a festival page shows carries
its zone ("ET", "PT"), or sits under a slot or section heading that does, so no festival time is left to
that line. A festival-specific footer was not worth a
second layout for three days.

### 35.5 Results and ties

Points 3/1/0, and the pool order is TourneyMachine's rank (the tiebreak order of the event's regulations, D.2–D.4,
quoted briefly in "About these results"), with one exception: teams level on every figure the feed carries (points,
wins, goal difference, goals for) are listed alphabetically by TourneyMachine until the event staff fill the
placement sides, and the head-to-head result, shoot-out or coin toss that settles them (D.2) is not in the feed. So
such teams share a rank ("=1" in the table, "tied for 1st of 6" in words), and a place among them is never settled
by the table: a placement side it feeds stays "Now: <team>" (provisional) even when the pool is complete, the game
is filed under no team until TourneyMachine names one, and the team's placement path keeps every place of the tie
open ("Tied for 1st now."). A place is settled by the table only when the pool is complete and its team is strictly
apart from both neighbours. Once settled, the game is the team's everywhere (its page, its card, its club's
schedule and team section), with its score and result chip, whether or not TourneyMachine fills the side, and a
team is never shown as its own opponent (in a one-pool division, the slot it holds now prints alone). Placement games tied at full time are decided by a shoot-out and the
feed has no shoot-out field, so such a game shows "Shoot-out, result not posted" and no winner is picked. Scores follow the
site's score rules (an en dash, never 0, for a missing score). The site is unofficial; the corrections link is the
site's usual thread.

### 35.6 Refresh: six checks an hour per slot hour

A slot is a distinct start time; games last 55 minutes (two 25-minute halves and a 5-minute break, or four
12-minute quarters). The job `.github/workflows/update-data-festival.yml` runs 12, 22, 32, 42, 52 and 62 minutes
after each slot ends (:07, :17, :27, :37, :47 and :57 past the next hour, clear of the :00 rush on GitHub's
scheduler; six an hour since 2026-11-27, up from three), plus one catch-up
per day 2 h 15 min after the day's last slot. The cron lines are derived from the file's slots
(`src/domain/tournaments/event-crons.ts`). tests/operations/workflows/ holds the derivation to the YAML on a frozen copy of the
slots as first published (`tests/fixtures/festival/slots-2026.json`), never on the live file: the whole suite also
gates field hockey's own Saturday refresh and ci, and a slot TourneyMachine moves must not fail any of
them. Drift is reported instead: after its tests, the refresh job compares `pnpm festival-crons` with its own cron
lines and leaves a warning (never a failure) on the run when they differ, the cue to paste the new lines. Each run first reads TourneyMachine's ~30-byte "last updated" stamp
and stops when it equals the committed `sourceVersion`: no install, no download, no commit, no deploy. Only a
changed stamp downloads the ~275 KB feed, runs the festival tests and commits on a content change; `deploy.yml`
then redeploys the site, in two to three minutes. So a score entered at the field appears here a few minutes
after the check that finds it (since 2026-12-29 watch-tournaments.yml checks every minute, docs/operations/refreshes.md); score entry itself lags the games by 10–30 minutes.

### 35.7 Following teams, and the freshness notice

- **Follow, saved in this browser only.** A Follow control on every team (and "Follow all N teams" on a club page)
  stores the team's slug under `scvalfh.festivalTeams` (space-separated, validated against the pattern and the
  build's own team slugs where it is read, at most 40). It is the fifth stored thing (§10.12), field hockey's alone,
  written only by a Follow control. The control follows PinControl's convention (§7.12): it says the state and
  offers the action, is invisible until ready, is at least 44 px tall, and is replaced by one sentence when storage
  is unavailable.
- **Painted before first paint, by CSS.** A tiny head script (in the root layout, after the pinned-team script)
  stamps `<html data-fest-follow="slug slug">`; the festival layout's generated stylesheet reveals each followed
  team's hidden "Your teams" card and marks its name with the accent star (with hidden words, "Following") and a
  bold name. The attributes are `data-fest-*`, never `data-team-slug`, so the site's pinned-team marks never pick
  them up. With no JavaScript the hub explains how following works and shows every other section unchanged.
- **The freshness notice: the one network request.** The notice compares content, not headers. Every festival page prints a stamp of
  the results alone (`festivalResultsStamp`: each game's status, score and teams, each pool's order and each team's
  record, hashed) as `data-fest-stamp` on its "Scores as of" line, so the stamp moves with the scores and nothing
  else: not with TourneyMachine's hourly version bumps, which move `fetchedAt` (§35.1), and not with another sport's
  deploy, which changes the bytes and the build id. While a festival tab is visible, a small client component GETs
  `/tournaments/stamps.json`, a few hundred bytes with every live event's stamp, with `cache: 'no-store'` every minute (and
  once when a hidden tab comes back), and compares its event's with its own page's; when they differ it shows "New scores
  are in. Reload" and stops (src/site/features/tournaments/event/freshness-poll.ts). It does not poll at all without a
  stamp of its own, stops when the file has none for the event (it cannot tell), pauses while the tab is hidden and never
  runs once every game is final. It asks only our own static origin, and it is the only polling on the site (§6.7
  otherwise holds: no refetch). Until 2026-12-29 it read a whole page, the event's club index, every three minutes.

### 35.8 Gates and budgets

- **Prerender.** Both prerender gates expect the three fixed pages and exactly one page per division, club and
  team; another sport's build expects none and skips the six routes (`SKIPPED_ROUTES`).
- **Budgets.** `main` has no baseline for these pages (§17.6), so each is held to a multiple of the `schedule`
  baseline HTML gzip (120,444 B), set by §24.6's rule (measured × 1.12 / baseline, rounded up to one decimal) from
  the larger of two builds: the committed file (24 of 295 games final) and the same file with every game final and
  every placement side named, the event's end state. The first-load JS of all five routes is held to the
  `standings` baseline + 24 KB (their client modules, the follow controls, the filter and the notice, take plain
  props and import no data).

  | Page (HTML gzip) | Today | All final | Limit (multiplier; % used at the larger) |
  |---|---|---|---|
  | `/festival` | 47,812 | 45,868 | 60,222 (0.5 ×; 79%) |
  | `/festival/schedule` | 52,036 | 57,099 | 72,266 (0.6 ×; 79%) |
  | `/festival/clubs` | 27,373 | 27,373 | 36,133 (0.3 ×; 76%) |
  | Largest division (U19) | 34,356 | 35,858 | 48,178 (0.4 ×; 74%) |
  | Largest club (Gateway) | 41,779 | 41,459 | 48,178 (0.4 ×; 87%) |
  | Largest team | 22,136 | 21,854 | 36,133 (0.3 ×; 61%) |

- **Not built.** No per-page OG card, no live scores in the browser, no push notification, no account, no
  calendar export, no pages for another USA Field Hockey event. The pages stay after the event as its record.

## 37. Shooting Star Thanksgiving amendment (2026-11-28)

*Since §57 (2026-12-20) these pages are at `/tournaments/shootingstar/2026`; `/shootingstar` and its old addresses redirect there.*

Owner ask, 2026-11-28: "Create a site for the Shooting Star field hockey tournament under ncfh.net/shootingstar. Do
the same things we did for the Festival tournament." Performance Sport Events' Shooting Star Thanksgiving 2026 is
played Nov 27–29 at two sites about 30 minutes apart, Glover Park (Glen Allen, Va.) and River City Sportsplex
(Midlothian, Va.): 296 teams in six divisions, 730 games on 26 fields, results on TourneyMachine. It was on its
second day when this was built. §35 holds for it whole, with one family of pages under `/shootingstar`, except where
this section says otherwise.

### 37.1 One code path, two events

- **The events.** `src/domain/tournaments/live-events.ts` lists each event's facts: URL base, titles, TourneyMachine id, the
  organizer's page and rules document, data file names, refresh workflow and commit prefix, the game length it states
  (55 minutes for both) and its tiebreak (`tiebreak`: USA Field Hockey's, or Shooting Star's club packet), and the feed's quirks
  (`skipDivisions`, `crossoverGames`, `defaultFormat`, `siteNames`). Every loader getter, view builder and page takes
  the event (`festival` by default, so every §35 call is unchanged).
- **The pages.** The six page bodies live in `src/site/features/tournaments/event/pages/` and take the event; the routes under
  `app/tournaments/[series]/[edition]/` are thin files around them, and both layouts render
  `src/site/features/tournaments/event/pages/EventLayout.tsx`. A §35 page's markup and copy are unchanged; Shooting Star's differ only
  where its data or its sources do (§37.3).
- **The data.** `data/field-hockey/shootingstar.json` (the same schema, `src/domain/tournaments/event-file-schema.ts`, with three
  optional additions: a field's `site`, the tournament's `venues` and the `crossover` game kind) and
  `data/field-hockey/shootingstar-clubs.json` (gone) (the clubs schema unchanged; since 2026-12-20 the `shootingstar` event of
  `data/field-hockey/national-clubs.json`, §56). docs/DATA-SOURCES.md §1.16a.

### 37.2 Routes and surfacing

The same six routes as §35.3 under `/shootingstar` (`/shootingstar`, `/shootingstar/schedule`, `/shootingstar/clubs`,
`/shootingstar/clubs/[club]`, `/shootingstar/teams/[team]`, `/shootingstar/[division]`; divisions `u12`, `u14-coed`,
`u14-7v7`, `u14-11v11`, `u16`, `u19`), prerendered, on the root OG card, in the sitemap, gated on `HAS_FESTIVAL`,
and in the same registries (prerender expectations, smoke, axe, budgets). A "Shooting Star" row after "Festival" in
the More sheet (its tab lit on these pages), a home section head ("Shooting Star Thanksgiving", "Glen Allen and
Midlothian, Va. · Nov 27–29", "Results and pool tables") in the same window rule as §35.3, below the festival's,
with its own over-stamp (`<html data-star-over>`, hiding `[data-star-notice]`). A site club whose slug a Shooting
Star club names would link both ways ("At Shooting Star Thanksgiving"); none does today. The phone chrome rule of
§35.3 holds.

### 37.3 What the pages say differently

- **No finals.** TourneyMachine lists no placement game, so no Finals section, placement path or "Saturday final"
  line is drawn, and the metadata says "pool tables", not "finals". A division says "No finals in this division:
  each pool's winner is recognized", the club packet's words ("Each Pool winner will be recognized by the Shooting
  Star staff").
- **Crossover games.** A pool-stage game between two pools of a division is a row like any other, its note "Pool H v
  Pool L" where a pool game's is its pool, and on a team's list "Crossover, Pool H v Pool L: not in the pool table".
  It is in neither table (as TourneyMachine counts it) and never settles a place; the division's note counts them.
- **Two sites.** A field prints with its site, "Glover Park Field 22" and "River City Field 3", in every card, team
  game list and "Next" line; the place line names both towns. In a game row (schedule, division, hub) the narrow
  status slot (4.25rem, 3.25rem on a 320px phone, never wrapped) holds "Field 22" alone and the site goes on the note
  line ("U16 · Pool E · P1 · River City", "Exhibition" after it where it applies): with the site in the slot it ran into the team names on a phone
  (2026-11-28).
- **The event's own rules** (its club packet, DATA-SOURCES §1.16a): 55-minute games (on the division pages, as the
  festival's), 3/1/0 points, and the tiebreak order points, head-to-head, goal difference capped at 8 goals a game,
  goals allowed, goal difference against the next-ranked team repeated down the pool, co-champions. "About these results" quotes it, and the
  division page's note says why GD can differ from GF less GA. A rank is shared ("=1") only between neighbours level
  on points, head-to-head, goal difference and goals allowed (`tieAt` with `tiebreak: 'shootingstar'`; the festival
  keeps §35.5's rule); step 5 is not computed, so a tie it breaks stays shared, never wrongly ordered.
- **No California teams** are at the event, so the hub has no California section and the club index no California
  groups; the code is the §35 code and draws them as soon as a curated club is flagged.

### 37.4 Following and freshness

Shooting Star keeps its own follow list: storage key `scvalfh.shootingStarTeams`, `<html data-star-follow>`, restamp
global `__sxStar` (src/site/features/tournaments/event/event-follow-script.ts `FOLLOW_CONFIG`), stamped by the same root
head script after the festival's. Separate because both events have `u16-…` slugs and each event's stale-slug cleanup
would otherwise drop the other's follows. The head script is one ES5 loop over both events' configs
(`eventFollowHeadScript`), 779 B on 2026-11-28 against 1,190 B for two copies;
tests/site/features/tournaments/event-follow.test.ts runs it as the layout ships it, with a cap of 896 B. It is the
sixth stored thing (§10.12), field hockey's alone. The freshness poll asks `/shootingstar/clubs` for Shooting Star
pages.

### 37.5 Refresh

`.github/workflows/update-data-shootingstar.yml` is §35.6's job for this event: its own concurrency group, window
Nov 27–29 Eastern, `pnpm fetch-festival --event shootingstar`, the festival tests plus
`tests/data/shootingstar-file.test.ts`, the drift check against `pnpm festival-crons --event shootingstar`, commits
"data: refresh shootingstar …", beside the festival's. Cron lines derived from
the slots as first published (frozen: `tests/fixtures/shootingstar/slots-2026.json`). It fires only once on `main`.

### 37.6 The copy gate

The event has a club called "SOMD Eliminators". Its team and club names and slugs are proper nouns, so
`pnpm assert:copy` cuts exactly those strings (`ELIMINATORS` in `scripts/checks/lib/copy/printed-names.ts`: every event
team or club name or slug holding "eliminat") before its /eliminat/i check; this site's own words are still held to it.

### 37.7 Gates and budgets

The prerender gates expect `shootingstar.html`, `shootingstar/schedule.html`, `shootingstar/clubs.html` and one page
per division, club and team (6, 98 and 296 on 2026-11-28); another sport's build skips the six routes. Budgets, by
§35.8's rule against the `schedule` baseline (120,444 B), from the committed file (338 of 730 games final) with 5%
more for the end state; the first-load JS of the five dynamic and hub routes is held to `standings` + 24 KB like
the festival's (474–477 KB, the same client modules):

| Page (HTML gzip) | Measured | Limit (multiplier) |
|---|---|---|
| `/shootingstar` | 91,545 | 108,400 (0.9 ×) |
| `/shootingstar/schedule` | 122,563 | 144,533 (1.2 ×) |
| `/shootingstar/clubs` | 43,660 | 60,222 (0.5 ×) |
| Largest division (U19) | 66,621 | 84,311 (0.7 ×) |
| Largest club (NorthEast Elite) | 45,397 | 60,222 (0.5 ×) |
| Largest team | 27,644 | 36,133 (0.3 ×) |

The Worker's gzip line moved from `baseline + 1600 KB` to `baseline + 1900 KB` (scripts/checks/assert-budgets.ts): the two
bundled event files and the ~400 more paths took ci's measure to 3,054,797 B, 99.7 % of the old line. The new line
is the repo's rule for it (the measure plus about 10 %, rounded to 100 KB), 91 % used.

### 37.8 Clubs by win rate (2026-11-28)

Owner ask: the clubs list of both events can be ordered A–Z (as written, the default and the no-JS order) or by win
rate, with an option row above the list (src/site/features/tournaments/event/ClubSort.tsx, `.sx-seg` with `aria-pressed`, as "Only my
teams"). Win rate is the club's teams' pool records added up, ties as half a win: (W + ½T) ÷ games played, printed
beside the record ("4-1-1 in pool games · 75% win rate"). Highest first, then more games played, then A–Z; a club
with no game played last. Each group is ordered on its own (the festival's California groups stay first). A third
option, "Teams" (owner ask, same day), puts the clubs with most teams first, then A–Z. The server writes the rows
A–Z with each row's win-rate and team-count places (`data-win-rank`, `data-teams-rank`), so the client only moves
rows; nothing goes in the URL or in storage.

## 38. Winter Escape and Sunshine Showcase, before their schedules (2026-11-29)

*Since §57 (2026-12-20) the Winter Escape's pages are at `/tournaments/winter-escape/2027` and the Sunshine Showcase's at `/tournaments/sunshine-showcase/2027`; the short names redirect there.*

Owner ask, 2026-11-29: "Add pages for the Winter Escape and the Sunshine Showcase tournaments like the other two."
The NFHCA Winter Escape Showcase (Jan 15–17, 2027, Boombah Sports Complex, Sanford, Fla.; the NFHCA with Performance
Sport Events, who run Shooting Star) and USA Field Hockey's Sunshine Showcase (Jan 22–24, 2027, ESPN Wide World of
Sports Complex, Kissimmee, Fla.) both post their schedules on TourneyMachine, and neither had on 2026-11-29
(DATA-SOURCES §1.16b). §35's pages are built from the feed's teams, pools and games, so there is nothing yet for them
to show. Owner decision, same day: ship a pre-event page for each now, and build the §35 family when the schedule is out.

### 38.1 One page each

- **The events.** `src/domain/tournaments/upcoming-events.ts` lists each event's facts: URL base, title, organizer and its page,
  dates, venue and town, the divisions as the organizer lists them, the format (games guaranteed and the like), game
  hours where posted, where the schedule will appear, last year's TourneyMachine results where the id is known, the
  club-calendar entry (data/field-hockey/club-events.json) where there is one, and `sources`, each with a verbatim
  quote that backs what is printed. Pure and import-free, like `src/domain/tournaments/live-events.ts`.
- **The page.** `/winterescape` and `/sunshine`, thin route files around
  `src/site/features/tournaments/event/pages/UpcomingEventPage.tsx`. Its status line comes first and says "Schedule not posted yet."
  The sections follow, each an h2: Schedule (where it will appear and what this page will then carry, the venue and
  organizer, last year's results, the organizer's list of college coaches), Divisions, Format, Game hours (Eastern,
  as posted, with what the organizer says about them; Sunshine only until 2026-12-12, §38.4), the clubs entered,
  linked to their /clubs pages (SF Hawks for Sunshine, from the club calendar; HTC for Winter Escape, from the
  registry, §38.4) and About this page (each source and its quote, the day checked). There are no tabs, freshness line, follow list or layout: those are the feed's. The site's chrome stays,
  because the §35.3 phone rule hides the tab bar only where the event's own tabs replace it.
- **Surfacing.** More sheet rows "Winter Escape" and "Sunshine Showcase" after "Shooting Star" (More tab lit on
  them), the sitemap (stamped with `checkedOn`, weekly), the prerender expectations' fixed pages, smoke's sitemap check
  and the axe route list; another sport's build skips both routes (`HAS_FESTIVAL`). No home notice: §35.3's window
  opens a week before the first day, and the notice is the feed's.
- **Tests.** tests/domain/tournaments/upcoming-events.test.ts: the registry's links and quotes (the printed divisions are in the
  quotes), the club-calendar join, the pages' status-first order and facts, no game, pool or tab
  markup, metadata, More sheet, sitemap and prerender expectations; the soccer, volleyball and basketball tests hold
  the routes skipped there.

### 38.2 Copy

Facts only as the organizer states them, in the site's style ("Sanford, Fla.", "Jan 15–17, 2027", "8 AM – 10 PM
ET"); Sunshine's divisions verbatim ("U-14 Girls (11v11)"). Nothing about game length or tiebreaks: neither 2027 page
states them yet (Sunshine's regulation links are placeholders), and last year's documents are not this year's.

### 38.3 When a schedule is posted

The event joins `src/domain/tournaments/live-events.ts` as Shooting Star did (§37.1): its TourneyMachine id and quirks (read the
feed first, as DATA-SOURCES §1.16a did), `data/field-hockey/<event>.json` and `<event>-clubs.json`, its follow config
(src/site/features/tournaments/event/event-follow-script.ts), layout, the five other route files, the refresh workflow and its frozen
slots, and the gates' registries (prerender, smoke, axe, budgets, copy). Its `/base` page then renders `HubPage` in
place of `UpcomingEventPage`, so the URL stays, and its entry here goes.

### 38.4 Re-check, 2026-12-12

Owner ask, 2026-12-12: "are there any updates on the January ones?", then "Go ahead and update everything." Neither
schedule was posted (DATA-SOURCES §1.16b), so both pages stay pre-event pages; what the organizers had added is on them.

- **Game hours on both.** The NFHCA page now carries a schedule by day, and Performance Sport Events' page (which
  answers a plain request) splits Saturday around a 2 to 4 PM showcase break: Winter Escape's `hours`, where it had
  none. `hoursNotes` is new, a sentence each under the hours: that break, and Sunshine's Sunday end times by division.
- **Winter Escape's divisions** are the organizer's four (Open 11v11; U14, U12 and U10 7v7), not the NFHCA page's two
  lines, with the roster sizes and "does not recognize pool winners" in Format.
- **College coaches.** `coachList` links each organizer's list of coaches signed up, in the Schedule section.
- **Clubs the calendar does not carry.** The club calendar is Northern California's and leaves the Winter Escape out,
  but HTC's own page says it takes two West Coast teams (HTC California, a San Diego club in clubs.json). The registry's
  new `clubs` names such a club, with its page among `sources`; the page joins it to the calendar's entrants. The
  section is headed "Northern California clubs" only when every club listed is one (by `CLUB_REGION_SITE_REGION`),
  "California clubs" when every one is in the state, and "Clubs entered" once one is based elsewhere (`clubsHeading`); its "Club calendar" link shows only when the calendar supplied a club; its anchor is
  `#clubs` (was `#norcal`). The About sentence says where the clubs came from.
  Since 2026-12-21 the calendar lists the Winter Escape too, at the owner's ask (`winter-escape-2027`, with NorCal
  Impact, whose page lists the trip, and HTC; DATA-SOURCES §1.9), and the registry's `winter-escape/2027` edition names
  it as its `calendarId` (§57.1).
- **Left off the pages:** registration status (closed or waitlisted on both) and team check-in, which are the clubs'
  business, not a follower's.

### 38.5 Winter Escape's schedule is posted, 2026-12-20

Owner ask, 2026-12-20: "Create a PR for the Winter Escape update." TourneyMachine has the Winter Escape's schedule
(posted 2026-12-17, linked from Performance Sport Events' page), so §38.3 happens: `/winterescape` is an event of
`src/domain/tournaments/live-events.ts` (§54), its registry entry here is gone, and `UPCOMING_EVENT_IDS` is `['sunshine']`. What the
pre-event page said that the hub still says is in its "About these results": the organizers, the venue, the Open
division's classes and five games, no pool winners, the Saturday showcase break, the college coaches' list. The
Sunshine Showcase's schedule was not posted on 2026-12-20; its page is unchanged.

## 44. Last season's club results (2026-12-13)

*2026-12-20*: since §58 these pages are under `/tournaments`, and `/club-results` redirects there.

"For the club tournaments, get last year's results, rosters, etc., and make them easy to navigate", including the
small Northern California events (UC Davis 11v11 and the like), not only the ones with pages of their own. Field
hockey only (`src/catalog/sports/features.ts` `clubResults`, `HAS_CLUB_RESULTS`). DATA-SOURCES §1.16c has every source.

### 44.1 What "last year's results" holds

- **One file per finished edition**, `data/field-hockey/past-results/<id>.json` (`src/domain/tournaments/past-results-schema.ts`):
  divisions, each with its teams, the source's pool tables in its order, every game (number, day, time, field, stage,
  sides, score, winner) and the final places a source states. Nothing is computed that the source does not print: a
  table is the organizer's, a place is the organizer's (or one a report states), and a division with only a champion
  has only that.
- **Fourteen editions**: the last edition of every event on the club calendar that published results, and of the
  national events with pages here. National: the 2025 Festival and Shooting Star Thanksgiving, the 2026 Winter Escape,
  Sunshine Showcase, three NIT weekends (U-14, U-16, Richmond) and NCC. Northern California: the 2026 Region 11 RCC
  (Stanford), Infinity Spring Fling, Stanford 6s, NCFHA women's league and BAFHA men's league. Southern California:
  the 2026 Cal Cup, where many Northern California clubs play.
- **The events that published nothing** are listed, not dropped: `data/field-hockey/past-results-missing.json` names
  each (UC Davis 11v11 and 7s, Cal 6s, Bay Area Hawks Cup, Queens of the Turf, Thunderstruck, the SSA Games, USA Gold
  Cup (an edition since §45), Khalsa Cup, 4Goals) with what was looked at, so a reader knows it was looked for and where.
- **No players** (as first built; §45 replaced it the same day). "Rosters" were the teams each club entered, and no file
  held a player, even where an organizer published rosters (the Cal Cup's Super divisions, the NCFHA sheet,
  Roseville's pages).
- **A team is a club's only when a source ties it**: the club's own name on the team, the club's own page, or the
  site's earlier ties (festival-clubs.json, now national-clubs.json, §56). Each edition's `clubNote` says how. Ambiguous names stay untied: HTC
  teams that do not say which coast, "Lightning" outside California. *2026-12-20*: a joint squad of clubs on this site
  has `club` null and its clubs in `joint` (§51.3). Rush Devils' five teams (Region 11 and NCC at U-16 and U-19, the
  Winter Escape's Open) are listed among the local teams as "Joint squad of RUSH and VCRD" and on both clubs' pages
  (*since 2026-12-26 on the squad's own page alone, §59.4*).
- **Left out**: the NIT U-10/U-12 weekend and the fifteen NIT qualifiers (no calendar entry, no California team), and
  Roseville's fall 2026 league (this season, and its printed tables contradict its games).
- **Kept elsewhere** (§50): the 2026 Regional Club Championships of Regions 3 to 10, captured as inputs to a national
  club rating into `data/field-hockey/ranking-results/`, which no page reads.

### 44.2 Pages

- **`/club-results`**, the hub, in the Clubs tab's group (RecruitingTabs `clubs`) and the More sheet ("Club
  results"): a jump row, then one section per region (Northern California, Southern California, National events), each
  edition a card with its dates, place, counts, champions, the teams of the clubs on this site with their finish, and
  links to every division and to this year's edition; then "By club" (each club with teams, to its own page's
  section); "No results found"; and how the results were gathered.
- **`/club-results/<edition>`**: the local teams, the divisions with their places, and an About section with the
  notes, the club note and every source with its quote.
- **`/club-results/<edition>/<division>`**: places, the note, the local teams, the pool tables (club teams marked
  `.sx-self`, each row an anchor `#t-<team>`), any team in no table, and every game by day.
- Every route is static (`dynamicParams = false`), in the sitemap, the prerender gate's families and the a11y sample.

### 44.3 Where a reader meets it

*Superseded by §74.1: a club's results are on its one page under `/national-clubs`.*

- A club's page: "Last season's results" (`#last-season`), each team with its event, division, record and finish.
- The club calendar: an entry's own results ("Results") or its last edition's ("Last year's results"), first in its
  link row.
- `/sunshine`, `/winterescape`, `/festival`, `/shootingstar`: a line to last year's edition.

### 44.4 Built at build time

The edition files are read with node:fs while the pages prerender and never imported (as the NCVA files, §41), so
the Worker carries none of their 3 MB; on the Worker the loader gives nothing and every page is served prerendered.
`tests/data/past-results-file.test.ts` fails on an import of one. TourneyMachine editions are captured by
`pnpm fetch-past-results` (`src/ingest/tournament-captures/past-results-editions.ts` lists them, with sources, club ties, placements a
report gives and the non-competition divisions it skips); the hand-read editions were written from the organizers'
pages, as DATA-SOURCES §1.16c says.

## 49. National Indoor Tournament Qualifier (2026-12-18)

*Since §57 (2026-12-20) the season hub is at `/tournaments/nitq/2026-27` and each site's pages at `/tournaments/nitq-<site>/2027`; `/nitq` and every old NITQ address redirect there.*

Owner ask, 2026-12-18: "Can we add a tournament page for the national indoor qualifier?" USA Field Hockey's 2026-27
National Indoor Tournament Qualifiers are regional indoor events for U-16 and U-19 girls' teams; SF Hawks enter the one
at the Legacy Center, Brighton, Mich. (U-16 Saturday Dec 19, U-19 Sunday Dec 20; data/field-hockey/club-events.json
`nitq-2026-27`). Its schedule is on TourneyMachine (41 teams, 12 pools, 71 games on two courts), so it joins the
`/festival` family as §38.3 describes, as a third event under `/nitq`: §35 and §37 hold for it except where this
section says otherwise. It is built the day before play starts, with no game played.

### 49.1 The pages source

TourneyMachine's JSON feed answers a 302 for this tournament (DATA-SOURCES §1.16d), so the event reads the HTML pages
instead (`source: 'pages'` in `src/domain/tournaments/live-events.ts`): `src/ingest/sources/tourneymachine/` turns the tournament page
and its two division pages (parsed by `src/ingest/sources/tourneymachine/pages.ts`, which also reads the bracket drawing's game
boxes) into the same `FestivalFile`. What the pages lack the event supplies or the normalizer derives:

- **Venue.** None on the pages: the event's `venue` (the Legacy Center's address from USA Field Hockey's page). The
  schema's venue `lat`/`lng` became optional; no page reads them.
- **Keys.** Divisions are keyed 1, 2 in page order; a pool is `<IDDivision>-<letter>`; a game is division × 10,000
  (+ 1,000 for a "B" game) + its number.
- **Live state.** None: a game with a score is final, one without is to come. The hub says so.
- **Crossover sources.** A side reads "Pool A 1st Place" until the staff fill it with a team's name, after which the
  page no longer says which place it came from. The committed file's source for that game is kept; with none, the
  team's own pool and place in TourneyMachine's table.
- **Format.** The divisions name no 11v11 or 7v7; the schema's format enum gains `'Indoor'` (`defaultFormat`).

### 49.2 Crossovers, not finals

Every "B" game is fed from pool places: paired pools meet by place (Pool A v Pool F: 1st v 1st, 2nd v 3rd both ways,
4th v 4th; B v E; C v D), as TourneyMachine draws them. They are the schema's `placement` games, so the bracket,
placement path and "If 1st in Pool E" lines are §35's; only the words differ. `placementWord: 'crossovers'`
(`placementNouns` in `src/domain/tournaments/live-events.ts`) makes the section, nav, link and metadata words "Crossovers", each game
"1st v 1st crossover", and the division's summary `CROSSOVERS_SUMMARY` (src/site/features/tournaments/event/division-view.ts). Nothing
says champion or finals: USA Field Hockey takes "the top 12 teams" to the NIT across all the qualifiers, and no source
says how a qualifier's results count, so the pages do not guess. (Superseded for who qualifies by §49.7: USA
Field Hockey's lists show 12 per age group per site.) The home notice's "finals" line is the festival's only
(`placementWord === 'finals'`).

### 49.3 Rules

From USA Field Hockey's indoor regulations (1 November 2026; `rulesUrl`): two 12.5-minute halves with a 2-minute
halftime (E.b; `statedGameWords`, on the division pages), 3/1/0 points (D.a), the tiebreak order points, matches won,
goal difference, goals for, head-to-head, shoot-out (D.b; `tiebreak: 'usafh'`, the festival's), and a crossover level
at the end going straight to a shoot-out (D.b.viii). "About these results" says each, with the regulations linked. The
division page's note does not repeat the festival's "TourneyMachine lists them alphabetically": the NITQ's pages list
level teams in their own order (Pool A at 0-0 starts with Texas Pride Red), so it says that order settles nothing.

### 49.4 Routes, surfacing, following

The six routes under `/nitq` (divisions `u16`, `u19`), prerendered and in every registry as §37.2. An "Indoor qualifier"
row after "Shooting Star" in the More sheet, and a home notice ("National Indoor Tournament Qualifier in Brighton",
"Brighton, Mich. · Dec 19–20") below the other two, with its own over-stamp (`<html data-nitq-over>`). SF Hawks
(`san-francisco-hawks`, site club `sf-hawks`) is a Northern California club, so the hub draws the California section,
and the site's SF Hawks club page links "At the National Indoor Tournament Qualifier". Follows: key
`scvalfh.nitqTeams`, `<html data-nitq-follow>`, restamp `__sxNitq`; the head script with the third row is 862 B,
under its 896 B line.

### 49.5 Refresh

`.github/workflows/update-data-nitq.yml`, §37.5's job with `--event nitq`, the NITQ tests (`tests/data/nitq-file.test.ts`)
and copy check (`tests/site/routes/nitq-pages.test.ts`). Games start every 30 minutes and are scheduled as 27 (`scheduleGameMinutes`),
so the derived runs are every 10 minutes through each day. The derivation's first runs fall in UTC hour 13, which the
NCVA refresh keeps clear of every other workflow, so the event lists it in `cronClearHoursUtc` and
`festivalCrons(slots, clearHoursUtc)` leaves those runs out; the 9:09 AM ET run reads the first games. The job fires
only once the file is on `main`.

### 49.6 Budgets

By §37.7's rule (measured × 1.12 over the `schedule` baseline, 117.6 KB, rounded up to 0.1), from the larger of the
committed file and the same file with every game final and every crossover side named, built 2026-12-18:

| Page (HTML gzip) | Committed | All final | Limit (multiplier) |
|---|---|---|---|
| `/nitq` | 27.3 KB | 28.9 KB | 0.3 × |
| `/nitq/schedule` | 24.5 KB | 25.7 KB | 0.3 × |
| `/nitq/clubs` | 20.0 KB | 20.2 KB | 0.2 × |
| Largest division (U16) | 27.2 KB | 29.2 KB | 0.3 × |
| Largest club (Pinnacle) | 26.9 KB | 28.4 KB | 0.3 × |
| Largest team | 18.5 KB | 18.8 KB | 0.2 × |

First-load JS is held to `standings` + 24 KB like the other events' (475–479 KB). The data files are 69 KB and 9 KB
raw, small beside Shooting Star's.

Re-measured 2026-12-20 with every game final, after §49.7 added "Qualified for the NIT" and "Last weekend" to the hub:
`/nitq` 36.5 KB, so its line is 0.4 × (36.5 × 1.12 = 40.9 KB, rounded up); the largest division 31.2 KB, club 28.9 KB
and team 18.9 KB stay under theirs.

### 49.7 Who qualified, and last weekend's qualifier (2026-12-20)

Owner ask, 2026-12-20: "For NITQ let's add the previous week's results to the page. Let's also make it more obvious
which teams have qualified."

**The rule.** USA Field Hockey's season page says only "Only the top 12 teams advance to the NIT", which §49.2 read as
12 across all qualifiers. Its lists say otherwise: "2027 NIT Qualified Teams"
(`usafieldhockey.com/events/2027/february/12/nit/qualified`, read 2026-12-20; it lists Collegeville alone so far) and
the 2026 NIT's page before it name 12 teams per age group per site. At every site run in this event's format (six pools,
then 1st v 1st, 2nd v 3rd both ways and 4th v 4th crossovers) the 12 were exactly each pool's winner and the winner of
each 2nd v 3rd crossover: Collegeville's U-16 and U-19 (December 12-13, 2026) and Ithaca's (December 2025), checked
name by name against the captures in `data/field-hockey/ranking-results/`. So `src/site/features/tournaments/event/qualify-view.ts`
reads the crossovers that way, for an event with `qualifying` (src/domain/tournaments/live-events.ts; the NITQ alone):

- a side of a 1st v 1st crossover is in as soon as it plays (named, or alone at 1st of a finished pool);
- a 2nd v 3rd crossover's winner is in and its loser out; one left level went to a shoot-out whose winner is not posted,
  so both stay open;
- a side of a 4th v 4th crossover is out; and once a division's 12 places are taken, so is every team left (U-19's one
  pool of four has no 4th v 4th crossover).

**Where it shows.** (Revised by §74.4: a division page has no such section, its crossovers say it.) A "Qualified for the NIT" section right under the hub's status line (each age group's teams, pool
winners first, each with how: "1st in Pool A", "Won the 2nd v 3rd crossover, 4–1 v FDL U19 White"; how many of its 12
places are decided; USA Field Hockey's list linked, and the rule said in words), the same for one age group on its
division page (`#qualified`, in its "On this page" row), a line on every team card ("Qualified for the NIT · …" in the
win colour, or "Did not qualify for the NIT · …"), and a "Qualifying" row on the team page. The words carry the meaning; the
colour repeats it. Until USA Field Hockey posts the site's list the section says the marks are unofficial. Nothing says
"eliminated" or "champion" (§49.2).

**Last weekend.** (Superseded by §49.8, which replaced it.) The hub printed the qualifier played the weekend before,
Collegeville's, from a file built by hand out of its capture in `ranking-results/` and USA Field Hockey's list. Once
every site is its own set of pages, that weekend is a site like any other.

### 49.8 The season, weekend by weekend (2026-12-20)

*The season page's order, its "Last weekend" and its count of 324 places are revised by §74.4.*

*The addresses below are as built; since §57 the hub is `/tournaments/nitq/2026-27` and a site's pages `/tournaments/nitq-<site>/2027`.*

Owner ask, 2026-12-20: "So I want the NITQ page to continue to track the qualifiers through each weekend. Think through
what the best way to display that would be. Don't be afraid to change anything existing."

**Shape.** The 2026-27 season is fourteen qualifiers on six weekends, Dec 12 to Jan 18 (USA Field Hockey's "2026-27
NITQ Host Locations" table, `NITQ_SEASON` in `src/domain/tournaments/nitq-season.ts`), each its own TourneyMachine tournament, up
to four on one weekend. A family fan follows a team through one site, but the question the season asks is "who has
gone on to the NIT so far", across sites. So:

- **`/nitq` is the season hub** (`src/site/features/tournaments/event/pages/NitqSeasonPage.tsx`, view
  `src/site/features/tournaments/event/nitq-season-view.ts`): a status line ("Weekend 2 of 6 · 2 of 14 sites played · 68 of 324 NIT
  places decided"); the weekend under way, else the last one played ("This weekend" / "Last weekend"), then "Next",
  each site a card with its venue, dates, status line, how many of each age group it has sent on, and links to its
  results and schedule; "Qualified for the NIT", per age group (with the NIT's own dates) per site, every team that has
  gone on, linked to its team page at its site, the site marked "Official" once USA Field Hockey lists it; the
  California teams under the site they played; all fourteen sites in date order, those with no posted schedule
  unlinked; About. What has started and finished is the files' game statuses, never the clock (§35). Since 2026-12-31 a
  past last day also ends a site or any live event, judged by the day the data was read (`isOver`,
  src/domain/tournaments/event-slots.ts): "Final results · 1 game with no score posted", nothing next, and a site that
  never posted a schedule says "No schedule was posted".
- **Each site is a festival-family tournament** at `/nitq/<site>` (`app/nitq/[site]/` (gone): hub, schedule, divisions,
  clubs, club, team), keyed `nitq/<slug>` (`FestivalKey` in `src/domain/tournaments/event-keys.ts`). Its facts are the
  NITQ's with its own base, title ("Indoor Qualifier: Ithaca"), tournament and venue (`nitqSiteEvent`,
  `src/domain/tournaments/live-events.ts`), so §49.1 to §49.7 hold per site. Its chrome adds an "All sites" tab to
  `/nitq`. Only sites with a file get pages (`dynamicParams = false`), so a site appears when its schedule is posted,
  with no code change.
- **Old URLs** (`/nitq/schedule`, `/nitq/clubs/…`, `/nitq/teams/…`, `/nitq/u16`, `/nitq/u19`), which were Brighton's,
  redirect permanently to Brighton's (`nitqLegacyRedirects`, src/domain/tournaments/redirects.ts).

**Data.** `data/field-hockey/nitq.json` is now `{ sites: { <slug>: FestivalFile } }` (`NitqSeasonFileSchema`,
`src/domain/tournaments/nitq-schema.ts`: each key a registry site, its days and age groups the registry's, every division
indoor, every crossover between two pool places, no tournament twice).
`scripts/refresh/fetch-nitq.ts` (`pnpm fetch-nitq`) reads each site playing within a fortnight of today: a site new to the file
is found in TourneyMachine's search (customer USA Field Hockey, the site's first day and one of its towns), then read from its
HTML pages as §49.1, the venue named by the registry or else by the tournament's title ("2026 Ithaca College NITQ").
A site that cannot be read, or that the schema refuses, keeps its committed entry and fails the run after the rest are
written. `fetch-festival` refuses `--event nitq`. A game's `settledBy` is its scorer's note of a shoot-out or a forfeit, which the pages print beside
the score in the archive's words ("Won on a shoot-out", "Forfeit"). A team TourneyMachine renames keeps its slug, so its
page's address and its followers hold; five renamed before 2026-12-31 redirect (`renamedTeamRedirects`). Team slugs are made unique across the season at load (a later site's colliding slug takes
`-<site>`), since the follow list keys off a slug alone. All sites share one curated clubs file (since 2026-12-20 the
`nitq` event of `data/field-hockey/national-clubs.json`, §56).

**USA Field Hockey's lists.** `data/field-hockey/nitq-qualified.json` (`NitqOfficialFileSchema`) is its "NIT Qualified
Teams" page, read by `pnpm fetch-nitq --official` (`src/ingest/sources/usafh-nit-qualified.ts`; DATA-SOURCES §1.16j): per site
and age group, the heading, the tournament its Results link opens, and the names as printed. A list is tied to a site
by that tournament and to teams by their words (`nitqNameWords`: lower case, no "U16"/"U19", no punctuation, sorted);
a name no team has is read as a misspelling when exactly one team the list has not otherwise named is one letter
from it (Ithaca's U-19 list of 2026-12-21 printed "Sure Orange" for Surge Orange; never a digit); when every name hits exactly one team, the list overrides §49.7's reading for that division (`withOfficial`,
`src/site/features/tournaments/event/qualify-view.ts`) and the marks say "Official". `tests/site/features/tournaments/nitq-qualify.test.ts` holds the rule to
every list committed, so a site played to another format shows in the refresh's copy check. A list from a site with no
results here (one that posts sheets) is on the season page under its own heading, its names as printed, and in the count.

**Following.** One list for the season (`scvalfh.nitqTeams`, `<html data-nitq-follow>`). Each site's layout ships its
own teams' marks; the season hub ships marks for the teams it names. A site hub's "Your teams" empty state is hidden
per followed slug (`emptyBySlug`, `src/site/features/tournaments/event/event-follow-css.ts`), not by the attribute alone, since a team
followed at another site is not one of this site's. No page-load sync runs for the NITQ (shipping every slug would
cost more than the stamp it would correct).

**Refresh.** `.github/workflows/update-data-nitq.yml` runs every 10 minutes through each site's game days (14:00 to
01:59 UTC on the season's Saturdays, Sundays and Monday Jan 18), reading only when a playing site's version stamp
moved, and daily at 11:17 UTC through December and January to find newly posted sites and read USA Field Hockey's
lists. It runs the file tests before committing, and the page and qualify tests as a non-blocking copy check.

**Budgets.** By §49.6's rule, each site line now holds the largest page of its kind across the posted sites, re-measured
2026-12-20 with four sites (Ithaca's, 88 of 96 games final, the largest but for the club page): site hub 32.8 KB (0.4
×), schedule 27.7 (0.3 ×), clubs 22.5 (0.3 ×, up from 0.2), division 31.9 (0.4 ×, up from 0.3), club 28.8 (0.3 ×), team
18.8 (0.2 ×). The season hub grows with every team qualified: 25.9 KB with 68 of 324 places decided, and about 31.7 KB
projected for a full season (Brighton's results copied to all fourteen sites add 5.8 KB of gzip to the page's markup),
so 0.4 × (`NITQ.season` in `scripts/checks/lib/budgets/tournament-pages.ts`). First-load JS of the six routes stays at
`standings` + 24 KB (475.6–478.8 KB).

**Surfacing.** The home notice spans the season ("National Indoor Tournament Qualifiers", "14 sites · Dec 12–Jan 18")
and links `/nitq`; the More sheet row reads "Indoor qualifiers". A club page links each site its teams played.

## 54. NFHCA Winter Escape Showcase (2026-12-20)

*Since §57 (2026-12-20) these pages are at `/tournaments/winter-escape/2027`; `/winterescape` and its old addresses redirect there.*

Owner ask, 2026-12-20: "Create a PR for the Winter Escape update." The NFHCA Winter Escape Showcase (Jan 15–17, 2027,
Boombah Sports Complex, Sanford, Fla.; the NFHCA with Performance Sport Events) posted its schedule on TourneyMachine
on 2026-12-17: 136 teams and 340 games in an Open 11v11 division and 7v7 divisions for U10, U12 and U14. It leaves
§38's pre-event page (§38.5) and joins the `/festival` family as a fourth event under `/winterescape`, read from
TourneyMachine's HTML pages as §49's `/nitq` is. §35, §37 and §49.1 hold for it except where this section says
otherwise. Five California teams play, all in the Open division: HTC CA and HTC CA 2, Myto, RUSH Devils and NorCal
Wolves (a NorCal Impact team).

### 54.1 What the pages source learned

`src/ingest/sources/tourneymachine/` and `src/ingest/sources/tourneymachine/` (DATA-SOURCES §1.16i):

- **Divisions left out.** The tournament page lists three showcases beside the four divisions (GK/Shooter Showcase,
  READY2PLAY, UCS): sessions for individual players. `skipDivisions` now applies to the pages source too, and
  `scripts/refresh/fetch-festival.ts` does not fetch their pages. A division's key is still its place in the page's full list
  (Open 2, U10 4, U12 5, U14 6). A division added or removed before another would move that key; nothing outside one
  read depends on it (URLs use slugs, and the committed file's games are matched by division slug and game number).
- **"OPEN Division".** No age in the name: `divisionLabels` gives it slug `open` and short "Open", after the aged
  divisions and before adults.
- **Fields by letter.** "Boombah Sports Complex - A1": `tmPageField` gives id `field-a1`, name "Field A1" and a
  number that orders A1…C4 (letter × 100 + number); "Legacy Center - Field 1" reads as before.
- **Pool places without "Pool".** "A 1st Place" is Pool A's 1st.
- **A side fed by another game.** "Bracket Winner B1" and "Bracket Loser B1" (U12's B21 and B22). The schema's side
  gains `from: { game, outcome: 'winner' | 'loser' }`: a placement side has exactly one origin, a pool place
  (`source`), another placement game of its division (`from`) or, below, words alone (`labelOnly`). Once the staff
  name the team, the committed file's `from` is kept, as its `source` is (§49.1).
- **Stand-in entries.** U10's pool table lists "U10 1st Place*" and "U12 5th Place*" as if they were teams, with one
  game, P11, between them. An entry pair that each play only that game and are both named as a place (or, on a later
  read, whose game the committed file already holds as such) is taken out of the pool and the teams, and the game is
  a placement game on the next free row of the first bracket column. "U10 1st Place" in a one-pool division is that
  pool's 1st (`source`); "U12 5th Place" names no pool of this division and U12 has two, so the side is
  `labelOnly: true`: the pages print TourneyMachine's words and claim nothing more. If the entry is later renamed to
  a team of the division, the side takes that team.

### 54.2 Placement games, not finals or crossovers

`placementWord: 'placement'` (`placementNouns`: "Placement games", "placement game"). The club packet says only that
"7v7 will be awarded medals", not which games decide them, so nothing is called a final, a title or a champion.

- A game's label is what feeds it: "1st v 4th", "Winners of B1 and B2", "Losers of B1 and B2", "1st v U12 5th Place"
  (`finalLabel`). A fed side reads "Winner of B1" until TourneyMachine names the team; the pages do not read the
  feeder's score ahead of it.
- The division's summary (`placementSummary`, src/site/features/tournaments/event/division-view.ts) says the pairings in words, pool
  by pool as TourneyMachine has them (U12: "Pool A: 1st v 4th and 2nd v 3rd. Pool B: 1st v 2nd and 3rd v 4th. Then
  B21 (winners of B1 and B2) and B22 (losers of B1 and B2)."; U14: Pools B and C by place, "Pool A has no placement
  games"; U10's P11 with TourneyMachine's words for its other side), then the packet's sentence.
- The bracket's columns are titled by the pools that feed them, following `from` back to the pools (`sourcePools`);
  two pools that no game pairs read "Pools A and B", not "Pool A v Pool B".
- A team's placement path (§35) reads "If 2nd in Pool A: plays Pool A 3rd", and a pool no placement game is fed from
  says its pool games are the whole schedule.

### 54.3 The Open division, and no tiebreak claimed

The Open division is pool play alone: 12 pools of 8 or 10, each team playing five games inside its pool, so a pool is
not a round robin. The division page says so, with the packet's "does NOT recognize pool winners for the 11 vs 11 age
divisions": "No placement games in this division, and the showcase recognizes no pool winners in 11v11. Each team
plays 5 games, all against teams of its own pool, so not every team of a pool meets."

The packet states no points system and no tiebreak order. `tiebreak: 'points'` is new: tables stay in TourneyMachine's
order with its points column, two neighbours level on points share a rank ("=1"), and the pages name no rule that
would separate them (no "3 points for a win", no goal difference order, no head-to-head or shoot-out). A placement
side fed by a shared rank stays open until TourneyMachine names the team; the path says the order is the one the
event staff post.

The packet says nothing of a placement game level at the end either, so `placementTie: 'unstated'` (the other three
events' rules send one to a shoot-out, `'shoot-out'`): a level final score shows as it is, with no winner and without
the other events' "Shoot-out, result not posted" note, and a side that game feeds stays its slot ("Winner of B1") until
TourneyMachine names the team (review of PR #392).

**Between two rounds of placement games** (review of PR #392). U12's B21 and B22 are fed by B1 and B2 (`from`). A
team's placement path lists them under the game that feeds them, each with its condition and no score read ahead:
"Then B21 with a win (Sun 10:00 AM ET · Field C1) or B22 with a loss (Sun 10:00 AM ET · Field C2)"; once
TourneyMachine names the team in one, "Then plays …". After B1 is final and before B21 names its teams, the team has
no next game on the schedule, yet its schedule is not over: `TeamCardModel.fedAhead` ('B1') makes the card's and the
team page's Next line "A placement game, set by its result in B1", not "No more games on the schedule". Once the
feeding game is decided only the team's own outcome counts; a level one keeps both.

Games are "55 minute games (2 x 25 min halves)" (`statedGameMinutes` and `scheduleGameMinutes` 55). One venue, so a
game row shows its field alone ("Field B3"). Saturday's 2 to 4 PM showcase break is said in "About these results";
only 7v7 games are listed in it.

### 54.4 Routes, surfacing, following

The six routes under `/winterescape` (divisions `u10`, `u12`, `u14`, `open`), prerendered and in every registry as
§37.2; `app/winterescape/page.tsx` (gone) renders `HubPage` where it rendered `UpcomingEventPage`, so the URL holds. The More
sheet's "Winter Escape" row stays. A home notice ("NFHCA Winter Escape Showcase", "Sanford, Fla. · Jan 15–17", "Results
and pool tables") comes after the other three, with its own over-stamp (`<html data-wes-over>`). The hub's California
section lists NorCal Wolves under Northern California and HTC CA, Myto and RUSH Devils under Southern California; the
site's club pages for NorCal Impact, HTC and Myto link "At the NFHCA Winter Escape Showcase" (HTC's two, California
first). RUSH Devils is a joint squad (§51.3), so it links no site club. Follows: key `scvalfh.winterEscapeTeams`,
`<html data-wes-follow>`, restamp `__sxWes`. The head script with the fourth row is 950 B, over its 896 B line; the
line is re-set by its own rule (measure × 1.12, rounded up to 128 B) to 1,088 B.

Clubs (`data/field-hockey/winterescape-clubs.json` (gone), since 2026-12-20 the `winterescape` event of
`data/field-hockey/national-clubs.json`, §56): 75 curated, 68 of them carried from the other events' files with
their evidence where the match prefix fits these team names (the organizer and the name strings are Shooting Star's);
Myto, RUSH Devils, Next Level (PA) and Pine Tree Premier are new, with quotes (DATA-SOURCES §1.16i). Shooting Star's
Next Level is the Maryland club and is not carried: USA Field Hockey lists "Next Level (PA)" at Lancaster, Pa.

### 54.5 Refresh

`.github/workflows/update-data-winterescape.yml`, §49.5's job with `--event winterescape`, the event's tests
(`tests/data/winterescape-file.test.ts`) and copy check (`tests/site/features/tournaments/winterescape-copy.test.ts`), window Jan 15–17 Eastern.
Games start on the hour and are scheduled as 55 minutes, so the derived runs are every 10 minutes (:07 to :57) from
the first slot's end until about an hour after the day's last, with one catch-up a day. The earliest run is 14:07
UTC, so UTC hour 13 (the NCVA refresh's) is untouched and `cronClearHoursUtc` is empty. Five page reads a refresh,
the Open division's about 1.1 MB. The frozen slots are `tests/fixtures/winterescape/slots-2027.json`. The job fires
only once the file is on `main`.

### 54.6 Budgets

By §37.7's rule (measured × 1.12 over the `schedule` baseline, 117.6 KB, rounded up to 0.1), from the larger of the
committed file and the same file with all 340 games final and every placement side named, built 2026-12-20:

| Page (HTML gzip) | Committed | All final | Limit (multiplier) |
|---|---|---|---|
| `/winterescape` | 49.1 KB | 51.5 KB | 0.5 × |
| `/winterescape/schedule` | 60.2 KB | 66.1 KB | 0.7 × |
| `/winterescape/clubs` | 34.9 KB | 35.5 KB | 0.4 × |
| Largest division (Open) | 62.1 KB | 66.1 KB | 0.7 × |
| Largest club (Key Biscayne) | 33.3 KB | 35.7 KB | 0.4 × |
| Largest team | 22.9 KB | 23.3 KB | 0.3 × |

First-load JS is held to `standings` + 24 KB like the other events' (476–479 KB). The data files are 281 KB and 77 KB
raw: the game file is the largest of the four events' after Shooting Star's, the Open division's 265 pool games being
most of it.

**The vinext server's memory cache.** The event's 233 pages (466 `.html` and `.rsc` files, 57,204,546 bytes) took
`dist/server/prerendered-routes` from 763,620,234 to 820,824,780 bytes, past `cacheMaxMemorySize`'s 768 MB
(805,306,368 bytes): `vinext start` evicted the earliest-seeded routes while seeding, and the pull request's vinext
smoke answered `x-nextjs-cache: MISS` for 619 pages (`/schedule`, the JV game pages, the festival's club pages). The
setting had not been measured since 2026-10-06 (367,917,653 bytes) and was at 0.95 × before this change. By its own
rule in `next.config.ts` (at least 2 × the folder, rounded up to a multiple of 128 MB) it is now **1,664 MB**
(1,744,830,464 bytes, 2.13 ×).

## 57. One home for the tournament pages: /tournaments (2026-12-20)

Owner ask, 2026-12-20: "So I want all of the tournament pages to be better organized and unified … Feel free to move
URLs around also although ideally there would be a redirect from the old URL." Five events had grown five top-level
route folders (`/festival`, `/shootingstar`, `/winterescape`, `/sunshine`, `/nitq` with each site under it), five
More-sheet rows and as many lists of paths in the gates. They now live under one address, one route tree and one
registry. No page's content changed, beyond a breadcrumb at the top of each edition's pages.

### 57.1 The registry

`src/domain/tournaments/editions.ts` is pure (it reads `NITQ_SEASON` alone) and safe for any module. A tournament is a
**series** (the National Hockey Festival, Shooting Star Thanksgiving, the NFHCA Winter Escape Showcase, the Sunshine
Showcase, the NITQ season and each NITQ site) with **editions**, one a year. An edition's address is
`/tournaments/<series>/<edition>`:

| Edition | Address | Kind, state | Keyed by |
|---|---|---|---|
| National Hockey Festival 2026 | `/tournaments/festival/2026` | event, live | `festival` |
| Shooting Star Thanksgiving 2026 | `/tournaments/shootingstar/2026` | event, live | `shootingstar` |
| NFHCA Winter Escape Showcase 2027 | `/tournaments/winter-escape/2027` | event, live | `winterescape` |
| Sunshine Showcase 2027 | `/tournaments/sunshine-showcase/2027` | event, announced | upcoming id `sunshine` |
| The 2026-27 NITQ season | `/tournaments/nitq/2026-27` | season, live | `FESTIVAL_EVENTS.nitq` |
| Each NITQ site | `/tournaments/nitq-<site>/2027` | event, live | `nitq/<site>` |

Each edition carries its state, its club calendar id (`calendarId`), its archive id (`archiveId`: the series' archive
name and the edition, `national-hockey-festival-2026`, since the archive files name the festival's series that way),
the series' short address (`shortPath`, `/festival`), the address its pages had before (`legacyPath`) and, for an NITQ
site, the season it belongs to (`parentPath`). The registry finds an edition from a festival key, an upcoming id, a
calendar id, an archive id, a short address or the route's params. `src/domain/tournaments/live-events.ts` and
`src/domain/tournaments/upcoming-events.ts` take each event's `base` from it, so every page, link, follow card and feed that
built its paths from `base` moved with it.

`src/store/tournaments/tournaments.ts` is the server side: which editions have pages in this build (`editionHasPages`: a live
event once its data file is committed, an announced one while its id is known, the season always, and none outside
field hockey), and the params each route prerenders.

### 57.2 The routes

```
app/tournaments/page.tsx                                 the index
app/tournaments/[series]/page.tsx                        a series: its editions
app/tournaments/[series]/[edition]/layout.tsx            the edition's layout, with the breadcrumb
app/tournaments/[series]/[edition]/page.tsx              the hub: an event's, the season's or an announced event's
app/tournaments/[series]/[edition]/schedule/page.tsx
app/tournaments/[series]/[edition]/clubs/page.tsx
app/tournaments/[series]/[edition]/clubs/[club]/page.tsx (gone; see §74.1)
app/tournaments/[series]/[edition]/teams/[team]/page.tsx
app/tournaments/[series]/[edition]/[division]/page.tsx
```

Every dynamic route sets `dynamicParams = false`, so an address no edition has is a 404. The edition page dispatches
by kind: the NITQ season to its hub (§49.8), an announced event to its page before the schedule (§38), and a live event
to the hub of §35. The static segments `schedule`, `clubs` and `teams` outrank `[division]`, and a test holds every
division slug clear of them. The index lists the editions under way or just played (latest first), then those coming
(soonest first), each with a status line from its own data, never the reader's clock, and links to last season's
results (`/club-results`, on this index since §58) and the club calendar. An NITQ site is listed on the season's hub, not the index. The old
route folders and `components/festival/pages/nitq-routes.ts` (gone) went with them.

### 57.3 The redirects

*Revised by §74.1: a club's old address at an event, renamed or not, is a 308 to its page under `/national-clubs`.*

`src/domain/tournaments/redirects.ts`, in field hockey's build alone, in this order (the first match wins):

1. **Renamed club slugs** (`clubRenameRedirects`): a `{ from, to }` pair sends the old club page, at its old address
   and (for Brighton) the single-site address, to the new club page in one hop. `next.config.ts` passes
   `tournamentClubRenames()` (since §74.1 `clubPageMoves()` in `src/store/tournaments/club-page-moves.ts`): each curated club's former slugs in the club registry
   (§56), per edition whose pages have the club, 75 pairs today. A former slug that is another club's slug at an
   edition keeps its page. No rule's source is under `/tournaments`: an old slug never had an address there.
2. **The single-site NITQ addresses** of Dec 18-20, 2026 (`/nitq/schedule`, `/nitq/clubs/…`, `/nitq/teams/…`, `/nitq/u16`,
   `/nitq/u19`): 308 straight to Brighton's pages, before the site rules could read `schedule` as a site.
3. **Short names** (`/festival`, `/shootingstar`, `/winterescape`, `/sunshine`, `/nitq`): 307, temporary, to the series'
   current edition, so next year's edition can take the name.
4. **Old deep links**: 308, permanent, `/festival/:path+` to `/tournaments/festival/2026/:path+`, the same for Shooting
   Star and the Winter Escape, and for each NITQ site its old hub (`/nitq/brighton`) and its pages under it.

That is 42 rules with fourteen sites, 63 in `next.config.ts` in all on 2026-12-20, against Vercel's 1,024 a config;
`tests/domain/tournaments/tournaments-redirects.test.ts` runs `next.config.ts`' whole list through Next's own matcher, checks each old
address reaches its page in one hop, checks the order, and fails past 200 tournament rules or 900 in all. No moved
route had an Open Graph image of its own (each takes the root card), so there is no image to redirect. The follow
lists' localStorage keys (`scvalfh.festivalTeams` and the rest) did not change, so a reader's followed teams carry over.

### 57.4 The archive's link to this year's page

A past edition's `next.href` (`data/field-hockey/past-results/*.json`) keeps the series' short address (`/festival`).
It is the join key: a hub finds last year's results with `pastEditionForPage(edition.shortPath)`, and the archive's
"This year's event page" link resolves it through the registry (`editionOfShortPath`) to the edition's address, so
it never costs a redirect. §58.4 changed the hub's direction: it finds last year through its series. The data files were not rewritten; `tests/domain/tournaments/tournaments-registry.test.ts` holds every
`next.href` to a short address the registry knows.

### 57.5 Surfacing, and adding an event

*Revised by §74.6: Tournaments is also a header and footer link in field hockey's build.*

The More sheet has one "Tournaments" row (beside "Club results", gone since §58) for the five. The home page's notices, the club
pages' event links, the freshness poll (`/tournaments/festival/2026/clubs`, a literal in the client leaf, which
`tests/site/features/tournaments/event-freshness.test.ts` holds to the registry), the sitemap and the gates follow the registry. The club
calendar now links an entry that is an edition with pages here to it ("Tournament page on this site").

The gates derive from the registry where they can import it (`scripts/checks/lib/prerender/`,
`scripts/checks/assert-budgets.ts`, the smoke script's facts). To add a live event now:

- its edition in `src/domain/tournaments/editions.ts` (series, edition, `festivalKey`, `calendarId`, short and old addresses);
- its entry in `src/domain/tournaments/live-events.ts`, its data file, its `events` block in `data/field-hockey/national-clubs.json`
  (§56), and its lines in `src/store/tournaments/live-event-files.ts`' file and clubs maps;
- `EventLayout`'s own-event maps (`OwnEvent`, slugs and stylesheet) and the follow script's config (`FOLLOW_CONFIG`);
- its refresh workflow (`.github/workflows/update-data-<event>.yml`) and `tests/operations/workflows/`;
- its HTML budget lines in `scripts/checks/assert-budgets.ts` (the size multiples are per event);
- its literal addresses in `scripts/checks/a11y-axe.mjs` and `scripts/checks/smoke-server.sh`, which cannot import TypeScript.

An announced event turning live (§38.5) changes its edition's `state` and gains the above; its address stays.

## 58. Every archived edition under /tournaments (2026-12-20)

Owner ask, 2026-12-20, the same as §57's: the tournament pages "better organized and unified", old addresses
redirected. After §57 the live events lived under `/tournaments` and last season's results under `/club-results`
(§44), and the 76 editions kept for the club rating (§50) had no page. Every archived edition is now an edition of its
series under `/tournaments`, with the same header as a live one, and `/club-results` redirects there.

### 58.1 The editions

Each file of `data/field-hockey/past-results/` (16) and `data/field-hockey/ranking-results/` (79) is an edition at
`/tournaments/<series>/<edition>`: its file's `series`, and its id without the series and a dash
(`cal-cup-2026` is `/tournaments/cal-cup/2026`; `rcc-region-3-u14-2026` is `/tournaments/rcc-region-3/u14-2026`). The
archive's series `national-hockey-festival` is the URL series `festival`
(`src/domain/tournaments/editions.ts` `archiveAddress`). A live edition wins an address both have: the 2027 qualifiers at
Brighton, Collegeville and Ithaca are live editions, so their ranking files have no page of their own. That leaves 92
archived editions (16 past, 76 ranking-only) with 213 division pages.

`src/domain/tournaments/editions.ts` stays pure. `src/store/tournaments/archive.ts`, beside `tournaments.ts`, is the
archive's side: it reads both folders with node:fs at build time (`getPastEditions` in
`src/store/tournaments/past-results.ts`, and `getRankingEditions` in `src/store/tournaments/ranking-results.ts`), never
imports a file, and gives nothing on the Worker or outside field hockey (`HAS_CLUB_RESULTS`). An archived edition has
state `archive`, kind `event`, its set (`past` or `ranking`), a label (`2026`, `2026 (U-14)`) and its file. Two files at
one address fail the build.

A series with no live edition takes its name from its newest edition's, less the year and the age groups ("2026
Regional Club Championship, Region 8S (U-14 and U-19)" is "Regional Club Championship, Region 8S"), and its organizer
from the same file. A qualifier site is "Indoor Qualifier: <city>", under the NITQ season. Four names are set by hand,
where the editions' own names differ by age group or say nothing of the place: the NIT's Richmond, U-14 and U-16
weekends and the Virginia Beach National Indoor Festival. Forty-two series have an archived edition: 17 of the
registry's and 25 of the archive's alone. `tests/store/tournaments/tournaments-archive.test.ts` holds every name.

### 58.2 The pages

*Superseded by §74.2: the editions of one division have no division page, and an archived page says who won and how.*

`[edition]/page.tsx` and `[division]/page.tsx` dispatch an archived edition to `ArchiveEditionPage` and
`ArchiveDivisionPage` (`src/site/features/tournaments/archive/pages/`, the old `/club-results` bodies). The schedule, clubs, club and
team routes stay live-only, and no archived division is named `schedule`, `clubs` or `teams` (the test reads all 219).
The header is a live edition's: the breadcrumb, then a tab row of the Overview and each division (`.sx-tabs`). Nothing
new is computed: no follow cards, no schedule page, no status line. The edition page adds "Other years", the series'
other editions with dates and place.

A ranking-only edition uses the same pages. Its teams are tied to no club, so it has no local teams' section, and its
About section says "Its teams are not tied to the clubs on this site." A division with no places says
"The source names no champion." Rosters follow §45. The ranking files' notes no longer say no page prints them.

A series page lists every edition, live and archived, newest first, each archived one with its dates, place and
champions.

### 58.3 The index

*Superseded by §74.6.*

`/tournaments` keeps its live and coming editions first, then takes over the old hub: "Last season" (`#last-season`,
each past edition a card by region, `#norcal`, `#socal`, `#national`, each card anchored at its file id), "By club"
(`#by-club`), "No results found" (`#not-found`) and how the results were gathered (`#how-made`). Then "More results"
(`#more-results`): the ranking-only editions as a compact list by series, each year a link, with one sentence on what
they are. An "On this page" row links each section and the club calendar. The More sheet's "Club results" row is gone;
"Tournaments" covers it. A club page's "Club results" action links `/tournaments#last-season`.

### 58.4 Last year's link

§57.4 is simpler now. A live or announced edition finds last year's results through its own series
(`lastArchiveEdition` in `src/store/tournaments/tournaments.ts`: the newest archived edition of the series), so every NITQ
site's hub links its 2026 qualifier too, and one that had none that season its last one, as "The last results here". The archive's "This year's event page" link still resolves `next.href`
through `editionOfShortPath`, as §57.4 says.

### 58.5 The redirects

`src/domain/tournaments/redirects.ts` `clubResultsRedirects` adds, last, all 308s in field hockey's build alone:
`/club-results` to `/tournaments`, and for each past edition `/club-results/<id>` and `/club-results/<id>/:division` to
its edition and division pages here, one hop each. `next.config.ts` reads the past files' ids and series at config time
(`readPastEditionKeys`). That is 33 rules, 176 in `next.config.ts` in all on 2026-12-20. The ranking-only editions had
no old address, so they need none. An anchor on an old address (`/club-results#cal-cup-2026`) is kept by the browser
and lands on the same card of the index.

### 58.6 The gates

- `scripts/checks/lib/prerender/` reads both folders from the repository root (the gate runs from a scratch
  directory) and counts the archived editions and their divisions among the tournament families; `club-results` is out
  of the fixed pages.
- `scripts/checks/smoke-server.sh` counts the archive's divisions among the sitemap's `/tournaments` pages, fetches a past
  edition and division, the festival's 2025 edition and a ranking-only edition and division, checks three of the 308s,
  and 404s for an unknown year, an unknown division, an archived edition's `schedule` and `clubs`, and an unknown
  `/club-results` id.
- `scripts/checks/a11y-axe.mjs` samples an archive-only series page, a past edition and division and a ranking-only edition
  and division.
- `scripts/checks/assert-budgets.ts` moves the three `/club-results` lines to the index and the largest archived edition and
  past division, and adds a line for the largest ranking-only division. Measured on 2026-12-21 against `schedule`'s
  117.6 KB, by §24.6's rule: the index 40.7 KB (0.4 ×), the Cal Cup's edition page 27.3 KB (0.3 ×), the NIT's 2026
  U-14 Wave 2 64.0 KB (0.7 ×), the NIT's 2025 U-14 Wave 2, the largest ranking-only division, 57.7 KB (0.6 ×).
- `scripts/checks/assert-copy.ts` cuts the ranking files' team names, as the past files', before its "eliminat" check. It
  first joins the seams of Next's streamed payload, which split "SOMD Eliminators" across two chunks on the National
  Indoor Festival's U19 page.
- `tests/data/ranking-results-file.test.ts` now holds that no module imports a ranking file and that only
  `src/store/tournaments/ranking-results.ts` reads the folder.

## 59. Every tournament for a club: /national-clubs (2026-12-20)

*Revised by §75: a club of `/clubs` has its tournaments on its page there, and `/national-clubs` lists the other states'.
Since §82 a youth club with no team at a tournament here can have a page too.*

Owner ask, 2026-12-20: the national clubs better organized and unified, but not under `/clubs`. `/clubs` is where the
owner goes to see club ties (§17), and a club from another state has none. So each club of the registry (§56) that
played at a tournament this site has pages for gets a page of its own at `/national-clubs/<club>`, listing every
tournament it played here. Field hockey only (`SPORT_FEATURES.nationalClubs`, `HAS_NATIONAL_CLUBS`); every other
build has no such route, and `/national-clubs` is its 404.

### 59.1 The routes

*The index and the club's page are as §74.3 now has them; the page's order below is superseded.*

| URL | Answers | Pages |
|---|---|---|
| `/national-clubs` | "Which clubs played the tournaments here, and where are they from?" | 1 |
| `/national-clubs/[club]` | "Where has this club played, and how did each team do?" | 225 |

Both are static. `[club]` has `generateStaticParams` over the pages and `dynamicParams = false`, so
`/national-clubs/nope` is the root 404. The code is `src/store/tournaments/national-club-directory.ts` (which team is whose, and which
club has a page), `src/store/tournaments/national-club-archive.ts` (the archived editions, the tournaments family's),
`src/site/features/tournaments/clubs/club-page-view.ts` and `national-index-view.ts` beside it (the view models), and
`src/site/features/tournaments/clubs/NationalClubPage.tsx` and `src/site/features/tournaments/clubs/NationalClubsIndexPage.tsx`.
The route files are thin.

- **The index.** California's clubs first, then one section per state A to Z (by its full name; a country such as
  Canada or England is a heading of its own), then the clubs with no state, under "No state listed". A row of links
  jumps to each section. A club is California's when the registry says so (`state` CA, `california`, or a `siteClub`).
  Each row: the club's name linking its page, its hometown where the registry gives one, and its number of events. A
  joint squad's row says whose it is ("Joint squad of RUSH and Ventura County Red Devils (VCRD)"). The intro links
  `/clubs` for California's players and club ties.
- **A club's page.** The club's name; its region (or its state's name) only as the registry has it; the registry's
  description and website where present, printed as they are. A club with a page on `/clubs` links it ("SF Hawks on
  this site: players and club ties"), and that page links back (§59.4). Then its tournaments, newest first, grouped by
  school-year season (Aug 1 to Jul 31, "2026-27 season"), each edition with its name, dates and place, linked to its
  page. Under each edition, each of the club's teams: its division, its record, its finish, and at an NITQ site its
  qualify status ("Qualified", "Did not qualify for the NIT"). A team links its own page at a live edition, or its row
  on the archived division's page (`#t-<key>`).
- **Nothing is computed that the source pages do not print.** A live team's record, place and qualify status are the
  event pages' own (`src/site/features/tournaments/event/qualify-view.ts` `cardOf`); an archived team's record and finish are the
  archive pages' own (`src/site/features/tournaments/archive/team-results.ts` `teamRecord`, `finishWords`). There is no total,
  no rating and no ranking. No page names a player: `tests/site/features/tournaments/national-clubs-pages.test.ts` checks every page's text
  against every roster name the site holds.

### 59.2 Which team is whose

- **At a live edition** a team is the club's when the event's own resolution (`src/store/tournaments/live-event-files.ts`, §56.2)
  gives it a curated club. A team that took an automatic club of its own name belongs to no national club.
- **In the archive** (`data/field-hockey/past-results/*.json`, `data/field-hockey/ranking-results/*.json`) a team is
  tied by `tieTeam(file, name)` with no event, and only in an edition and division the club rating reads (*and, by §74.1,
  in the U8 to U12 divisions and by the archive's hand ties*). Everywhere else in the archive a team is no one's. The registry's prefixes were checked against the rating's events; tried on
  every division of every archived file they would tie teams nobody checked.
- **Programs fold into their parent.** A team of a program (`programOf`: NorCal Wolves, Omega Blue) is listed on the
  parent's page with "Program: Omega Blue". A program has no page of its own. An alias needs no page or redirect.
- **One page per root club** with at least one tied team in an edition with pages: 225 on 2026-12-21 (221 the day before, §56.4), from 708 teams at
  the live editions and 4,724 in 86 archived editions.

An archived edition with pages under `/tournaments` (an NITQ site this season) is read from its live file alone, so no
team is listed twice.

### 59.3 One definition of "rated"

The rating's list of events and divisions moved from `scripts/` to `src/domain/club-rating/` (`rated-events.ts`,
`nitq-editions.ts`, `nif-editions.ts`, `history-editions.ts`, with the capture types in `capture-config.ts`), so the
site and the rating read one list. `isRatedArchiveDivision(id, division)` is the site's question. The old modules under
`scripts/lib/` re-export the new ones, and both rating files rebuild byte for byte (`tests/data/club-rating-file.test.ts`).
The site still never imports `scripts/`. `src/store/tournaments/national-club-archive.ts` reads no file itself: its list is the
tournaments family's archive (`src/store/tournaments/archive.ts`, §58), so it holds nothing on the Worker or in another
sport's build, and `src/store/tournaments/ranking-results.ts` stays the one module that reads `ranking-results/`
(`tests/data/ranking-results-file.test.ts`).

### 59.4 Joint squads, and the links with /clubs

*Revised by §74.1 and §75.1: `/clubs/htc` is HTC CA alone, and a club of `/clubs` has one page, there.*

- **A joint squad** (`joint` in the registry: RUSH Devils, Alpha/Empower) has a page of its own, which says whose joint
  squad it is and links each member club's page. Each member's page lists the squad's teams too, each labelled "Joint
  squad with" the other club, as the archive labels a joint team (§51.3, `TeamTieLinks`). *Since 2026-12-26 its teams are on its
  own page alone: below.*
- **A registry club's `siteClub`** links its page to `/clubs/<siteClub>` and back. `/clubs/htc` links both of its
  national pages (HTC CA and HTC FHC). Two were set on 2026-12-20, each with a quote the repository already held, copied
  into its evidence: NorCal Impact (`norcal-impact`, the club's own page on its U16 silver at the 2026 Cal Cup) and
  Infinity Sports (`infinity`, the Gilroy Dispatch on Infinity's 2025 Cal Cup title). None was set from a name alone
  (§35.2). RUSH, VCRD and Knights FHC were left without one: the repository holds no quote with its page for them.
  Knights FHC (`knights-fhc`) was set on 2026-12-21, from the page the owner gave: the club's About page is headed "ABOUT
  KNIGHTS FHC GIRLS FIELD HOCKEY" under the name "San Marcos Knights Field Hockey Club", the `clubs.json` club's.
  The same day "Knights FHC", U-19 at the 2025 Sunshine Showcase, was moved from it to Mid-Jersey Knights on a guess
  ("probably the mid Jersey Knights"); the club's own post showed the next day that the team is the California club's (§69.3).
  Bulldogs (`bulldogs`, Moorpark) was set on 2026-12-22: USA Field Hockey's rankings and the club's own site print the one
  full name, "Bulldogs Field Hockey Club", and both place it in California.
  D-City (`d-city`) was set on 2026-12-21, when the owner placed the club in Davis: its own site says "D City Field
  Hockey Club, Davis California", so it is a Northern California club with its hometown, and leaves "No state listed".
- **A joint squad's /clubs links** come from the archive's hand-checked joint ties instead: the archived teams the
  registry ties to the squad carry `joint` lists of `clubs.json` clubs, and those must agree (the build fails if they
  do not). So `/clubs/rush` and `/clubs/vcrd` each link "RUSH Devils, joint squad with VCRD" (or RUSH), and the
  squad's page links both. On a live event's hub and Clubs page, the squad's California row reads "Joint squad of RUSH
  and VCRD", each linked to its `/clubs` page.
- **RUSH Devils and Alpha/Empower are clubs of their own (2026-12-26, club-rating.md §52.2).** Where the registry has `joint.together` false, the squad's
  teams, titles and next event are on its own page alone: a member's page says "Its teams with VCRD play as RUSH Devils, which has a
  page of its own", counts only its own tournaments on `/clubs`, and no longer has an anchor for an event only the squad played, so an
  archived page's "Joint squad of RUSH and VCRD" there links the tops of their pages (`siteClubTournamentPage`). With `together` true,
  which no squad has now, the squad's teams are on its clubs' pages as before.
- **Where an explicit archive tie and the registry disagree** (a team tied by hand to one `/clubs` club, while the
  registry ties it to a club whose `siteClub` is another), the test fails and the disagreement is reported. None did on
  2026-12-20. Many hand ties have no registry tie (Cal Cup boys', adult and mixed divisions, BAFHA, Gold Cup), since
  those divisions are not rated.

### 59.5 Surfacing and gates

- **Links in.** (Revised by §74.1 and §74.6.) The More sheet's "National clubs" row, after "Tournaments". A curated club's page at a live event
  ("Every tournament for SF Hawks"), and one line on each event's Clubs page. The link rows of `/tournaments` and
  `/clubs`, and each `/clubs/<slug>` with a national page. The sitemap lists the index and every club page.
- **Gates.** `scripts/checks/lib/prerender/` expects one page per club from the input (the events' files and
  the archive read from the repository), `scripts/checks/assert-prerender.ts` prints the count, `scripts/checks/smoke-server.sh`
  checks the sitemap's count and the 404s, `scripts/checks/a11y-axe.mjs` runs the index, AGH, RUSH Devils and HTC CA, and
  `scripts/checks/assert-budgets.ts` holds the index and the largest club page (NATIONAL_INDEX, NATIONAL_CLUB).
- **The page cache.** With §58's 253 pages and these 222, `dist/server/prerendered-routes` went from 820,824,780 to
  979,885,283 bytes (measured 2026-12-21 after `pnpm build:vinext`), so by the rule in `next.config.ts` (at least 2 ×
  the folder, rounded up to a multiple of 128 MB) `cacheMaxMemorySize` is now **1,920 MB**, from 1,664 MB (1.78 ×).
- **The archive's addresses.** An archived edition links `/tournaments/<series>/<edition>` and its division page
  below it (§58). `archiveEditionPath` and `archiveDivisionPath` in `src/domain/tournaments/archive-editions.ts` take them from the
  registry's `archiveAddress`, the same function the archive's pages and redirects use.

## 74. One page per club, and results that say how they were won (2026-12-24)

Owner ask, 2026-12-23: redesign the tournaments and the national clubs "from a parent or student or coach's
perspective", since "festival clubs still have their own pages rather than being unified", "it's hard to tell why WC
Eagles won the NCCs. There should be some kind of bracket and better explanations. Also, the clubs in the NCC don't link
to the club pages", and "in the NITQ we don't show who won the 1st vs 1st crossover games on the main page. Aim for ease
of use, consistency, and elimination of redundancy." It wins over §35.3, §44.3, §57.5, §58.2, §58.3, §59.1 and §59.4
where they differ. Three rules run through it: a club has one page, a game prints once and under what it decided, and a
page says only what its source states.

### 74.1 One page for each club

- **A club's tournaments are on one page**, `/national-clubs/<club>`, or `/clubs/<club>` for one of this site's (§75.1). An
  event has no page for a club:
  `/tournaments/<series>/<edition>/clubs/<club>` is gone, and every old address of one is a 308 to the club's page at
  the event's anchor (`#festival-2026`; `clubPageRedirects`, `src/domain/tournaments/redirects.ts`). A program's leads to
  its parent's. Fitchburg's clubs had automatic names until its teams were tied by hand, so a table there says which club
  each was. A club still tied to no registry club leads to its event's Clubs tab.
- **A club's name is a link to that page, everywhere**: a live event's Clubs tab and team pages, the clubs entered in an
  event whose schedule is not out, and every archived page, opened at the event (`src/store/tournaments/club-pages.ts`). A name tied to no club is plain text. In a live
  event's games and tables a team's name leads to the team's page, which names its club.
- **HTC is two clubs.** HTC CA, HTC's California program, is `/clubs/htc`; HTC of Madison, Conn. (`htc-fhc`) is at
  `/national-clubs/htc-fhc`.
- **A club's results are its registry ties and the archive's hand ties** (`club` and `joint` in
  `data/field-hockey/past-results/`). The registry's rule reads the divisions the rating does and the U8 to U12 ones, whose
  teams play under the same names (`src/domain/club-rating/national-club-teams.ts`); a boys' or an adult team is on the page
  only by a hand tie.
- **Every name a club's teams play under at a qualifier is in the registry**: last seasons' 75 qualifier clubs are on the
  `nitq` list of `data/field-hockey/national-clubs.json` too, so a team that comes back is tied when its site's schedule
  goes up. A program is at an event under its parent's name, and under the parent's entry where both are there.
- **An age beside a team's name is left out where the name says it** (`ageBeside`,
  `src/site/features/tournaments/event/team-row.ts`): "SF Hawks U16 0-2-2", not "… U16 0-2-2 U16"; a title is "SF Hawks U16 at
  the …", not "SF Hawks U16 (U16)".
- **One naming.** An edition is its series' name and its year ("National Club Championship 2026", "NIT Qualifier,
  Brighton, 2025–26"); the organizer's own title is in the page's About section alone. Ages are "U14"
  (`src/site/features/tournaments/archive/division-words.ts`). "California teams" is the one heading for them.
- **One rule for a California club**: `isCaliforniaClub` (`src/domain/tournaments/national-club-registry.ts`), its state, its
  flag or its `/clubs` page. The list of clubs, a live event's California section and an archived edition's all use it.
- **The refresh warns** of a team no club claims whose name a registry club elsewhere would match. It never ties one by
  itself: "Ambush" at the Winter Escape is not Charlotte Ambush.

### 74.2 Archived results

- **An edition's page** leads with who won: one line per division ("WC Eagles won, 7–0 v Texas Pride"), its age linking
  the division, then the California teams with record and finish, then About. A division whose source names no champion
  says "no champion named" with its pools and teams, where the event plays for one, and "1st place shared" where its note
  says two share it.
- **An event with no champion says who its pool winners beat** (`divisionFirsts`,
  `src/site/features/tournaments/archive/division-view.ts`): a qualifier's 1st v 1st games, winner first, as a live season's
  page has them (§74.4), and the other pool winners of an event that names pool winners (`crownsPoolWinners`,
  `src/domain/tournaments/archive-editions.ts`), folded past six. The Winter Escape names nobody (§54), so nor does its page.
- **An edition of one division has no division page.** The edition's page is it, and the old address redirects.
- **A division's page**, in order: "How <the champion> won" (the final in a sentence, how the division was played where
  the pools and the bracket fit the sentence, then the champion's games in order, each round named), the California teams,
  the bracket, the games after the pools that no bracket holds, the final places with each team's run to unfold, the
  games for lower places (folded), the pools each with its games, the games between pools, the rest of the games, rosters
  and sources. With a champion and no game known it is "Winner" and one line.
- **A champion with no final gets a reason.** Where every two teams met as often as any other, the page says so, and gives
  both sides' goals when the second team's record is the same; else it says that the source names no final.
- **Games between two pools have their own section, after the pools.** Some of TourneyMachine's tables count them and some
  do not, so a game is headed by what its sides' tables show ("Counted in neither pool's table", "Counted in both pools'
  tables"), and by nothing where the figures do not say. A pool whose table counts more results than the source lists
  games for says so.
- **What a record leaves out is beside it**: a forfeit with no score is in no record, so a team's line says "Lost 2 by
  forfeit". A game of an event that is over with neither score nor winner is "No score posted".
- **A round robin for places is not a knockout**: a level game among three teams that all meet is a tie, and names no
  winner from the places its sides ended in.
- **A bracket is worked out from the results** (`src/domain/tournaments/knockout.ts`): the files hold games by day, not by
  round. The page says so. It is drawn only where the games make a tree and the event plays for a title: never for the
  Festival, a qualifier or another event of one game for a place, whose last games are not finals (`playsForTitle`).
- **"Champion" and "won" need a source that states first place**, of an event that plays for one: TourneyMachine prints a
  "champion" of a festival or a showcase too, where its organizer names pool winners. A division with none says "No champion is named.", and
  one whose games make a tree prints its last game as the final, worked out from the results. An event of one game for a
  place says nothing of a champion, since it never had one.
- **A part of a division has no champion of it.** The 2025 Sunshine Showcase played several knockouts, split by pool
  place, and TourneyMachine names the winner of a lower one; the 2026 Winter Bash played each age group in halves, and it names the
  winner of one. The capture drops a champion whose knockout left out some pool's winner, unless that winner was seeded below every team
  in it (`wonOf`, DATA-SOURCES §1.16h).
- **A table its source does not rank gives no place** (`isRanking`, `src/site/features/tournaments/archive/team-results.ts`).
  The Winter Escape's Open pools were posted in no order, an unbeaten team below one that lost, so the page prints them
  as posted, says the order ranks nobody, and puts no team "7th".
- **A level knockout game names who went through only when its scorer noted a shoot-out, or a later round or a stated place proves it.**
  TourneyMachine's winner's mark is on the first side of every level game, so it proves nothing and is not read (DATA-SOURCES §1.16c).
- **A team's row opens at its anchor** (`#t-<team>`), on load and from a link on the page
  (`src/site/ui/OpenAtHash.tsx`), since the row may be inside a fold. It is put in view again a frame later: a phone's
  bracket folds its earlier rounds as the page starts and moves what is under it.
- **Opponents are links in the champion's run alone.** The folded runs name them in plain text, since the list a run is folded
  in links every one of them.

### 74.3 A club's page and the list of clubs

- **The page**: the club and where it is from; **Next**; **Titles**; then its seasons, the newest with results open and
  the others folded.
- **Next** holds every event ahead, soonest first: a live event's games by time for the soonest (Eastern first, §35.4),
  one line a team for the later ones; the NIT its teams have qualified for, from the qualifiers' results; and the club
  calendar's tournaments that the club's own page lists, with the day those dates were read. "Ahead" is judged by the
  newest day in the data files (`src/store/tournaments/data-day.ts`), never the reader's clock, and by the club's own games:
  an event is over for a club once its teams' are all final and none is to come, whoever else still plays (`eventOver`,
  `src/site/features/tournaments/clubs/club-next.ts`). Once a game of the soonest
  event is final its teams' records follow the schedule ("Results so far", at every event under way, as two can share a
  weekend), and once all are, the event moves to its season. With nothing ahead it says that none was found, not that none
  is posted: these are the sources the site reads.
- **Titles** are championships a source states, by tournament and year.
- **A team's row** is its name, age, record and finish, and leads to its games: its page at a live event, its row on an
  archived one (`src/site/features/tournaments/event/ClubTeamRows.tsx`). The qualifiers' season page uses the same row. An
  event's own hub keeps its cards, which have what a row has no room for on the day: Follow, the last game and the next.
- **Following stays per event.** Events reuse a team's slug, so the marks are scoped to each event's part of the page
  (`src/site/features/tournaments/clubs/club-follow-css.ts`).
- **The list of clubs** starts with a box that finds a club by name, town, a short name its teams play under or a program
  of its
  (`src/site/features/tournaments/clubs/club-find.ts`), and reads `?q=`. California's clubs are found too, and lead to their
  own pages (§75.3). When the team search on `/teams` or the home page finds nothing in field hockey's
  build, it offers the same search.

### 74.4 The qualifiers

- **Every site's 1st v 1st results are on the season's page**, winner first, newest site first, and never folded: both
  sides had qualified, and it is the one game that ranks them. Winning a 2nd v 3rd crossover qualified a team too; those of
  the older sites are folded.
- **The season's page**, in order: where the season stands; this weekend, or the next; the California teams; who qualified,
  by age group; all sites; About. "Last weekend" is gone, since its results lead the list of who qualified.
- **A division's page groups the crossovers by what they decide**: "1st v 1st · both already qualified", "2nd v 3rd ·
  winner qualifies", "4th v 4th". They come first once played, the winner marked "Qualified" where the game decided it, so
  the page needs no list of its own of who did. The page's Schedule repeats them by time, for the day itself.
- **Before a site plays**, its page has one line on how a team qualifies.
- **Who goes on is said only where the count is known** (`readsTwelve`, `src/site/features/tournaments/event/qualify-view.ts`).
  USA Field Hockey sends 12 teams of an age group from a site, which is its pool winners and its 2nd v 3rd winners at a
  site of six pools. Fitchburg's 2027 site has 12 pools an age group and 1st v 1st crossovers, and no page says how many
  go on. Its results print, its page says the number is not posted, and nobody is marked "Qualified" until USA Field
  Hockey's list names them. For the same reason the season's page counts who has qualified and gives no total.
- **The rule is said by age group** (`placesRule`, `src/site/features/tournaments/event/NitqQualified.tsx`): 12 and how, where the
  format is that one; the number on USA Field Hockey's list, where it is not; and that nobody has said, before there is a
  list. The season's page says the first once and names the sites it does not fit.
- **A crossover's result is "won the 2nd v 3rd crossover"**, in every list and on every page. A level one is "Shoot-out,
  result not posted", the one phrase for it at every live event (`SHOOTOUT_WORDS`,
  `src/site/features/tournaments/event/model/sides.ts`).
- **A team's page has no section on where its place could send it once that is settled**: its games say where it went.
- **"This weekend"** is a weekend with a site whose schedule is posted, through its last day. "Next" is the one after the
  last weekend begun, which a weekend is once its first day is past, posted or not.

### 74.5 One rule for a record

A record is every game with a score, a level one as a tie and an exhibition with the rest. It is the same on a team's
page, its club's, an event's lists and an archived division's places. Pool records are in the pool tables, and order the
Clubs tab by win rate (§37.8). A shoot-out's winner counts only where the source prints it.

### 74.6 The index, the calendar and the way in

- **`/tournaments`**: what is on or was just played; what is coming, from the site's own events and the club calendar's
  tournaments, with the day those dates were read; then every tournament with results as one line under California,
  National or clubs' own, its name the series' page, its years the editions, and who won the newest when three divisions
  or fewer say. The nine regions outside California are one row. The events with no published results are folded. No team
  is listed: a club's page has them. Year links keep the old hub's anchors (`#cal-cup-2026`).
- **`/tournaments/nitq`** lists every site's past seasons.
- **One tab row**, Tournaments, Clubs (§75.3) and Calendar (`src/site/features/tournaments/TournamentTabs.tsx`), heads the
  three. The calendar's "Earlier" keeps, folded, only the events with no results on this site, archived or on the event's own
  pages (`resultsPathOfCalendarEvent`, `src/store/tournaments/tournaments.ts`), and every link to an entry that has left goes
  to those results.
- **Every page of an event names the event, its place and its dates** above its tabs, and has the edition's year in its
  title: a team's page is most often opened from a message. Days are dates ("Sat Nov 28, 9:00 AM ET"), since a page is
  read weeks later too.
- **An event's hub** changes its order once every game is final: results by age group first (each final for 1st place,
  and the winners of the pools that feed none where the event's rules recognize them, §35.5, §37), then the California teams, the
  reader's teams and About. While it is ahead or on, the reader's teams lead, then California's, the latest results, what
  is next and the age groups. The list of clubs is the Clubs tab's alone.
- **Tournaments is a header link** in field hockey's build, its seventh (the row is drawn tight, §40), and Tournaments and
  Clubs are in the footer (§75.3). This revises "links in, not nav" (§17.6, §57.5): a family that follows a club
  all winter had no way in but the More sheet. The phone bar keeps its four tabs. Other sports' navigation is unchanged.

### 74.7 Gates

- **Prerender** (`scripts/checks/lib/prerender/`): one page per registry club with a result or an entry (at `/clubs` for this
  site's own, §75.1) and none under an event, and no division page for an edition of one division.
- **Budgets** (`scripts/checks/lib/budgets/tournament-pages.ts`), measured 2026-12-24, each the multiple of `schedule`
  (117.6 KB) that holds it with room: the largest past division 82.2 KB (0.8 ×) and ranking-only division 70.3 KB (0.7 ×),
  since each prints a game where it decided something and again in its teams' folded runs; the largest club page 34.7 KB
  (0.4 ×), the list of clubs 31.0 KB (0.3 ×); the qualifiers' season 26.0 KB with 3 of 14 sites played (0.4 ×). First-load
  JS stays at `standings` + 24 KB on all nine routes.
- **Tests over every archived edition** (`tests/site/features/tournaments/archive-division.test.ts`): each game is printed
  once outside a team's run, no page but one whose source states a champion says "won" of a division, and no event that
  plays for no title has a bracket. `tests/domain/tournaments/knockout.test.ts` reads each bracket without the places its source
  states and finds them again.
- **Clubs** (`tests/store/tournaments/national-clubs.test.ts`): an event says nothing of a club that its entry does not.
- **Redirects**: `tests/domain/tournaments/tournaments-redirects.test.ts` sends every old club address in one hop to a page of the
  build.

## 75. California's clubs are listed once (2026-12-24)

Owner ask, 2026-12-24: "there's a duplication and not really any link between the California clubs on the national clubs
and California clubs pages. Think through how best to make that work." Twenty-one clubs were on both `/clubs` and
`/national-clubs`, under two names and two descriptions, with half of what this site knows of each on either page. It
wins over §17.6, §59.1, §59.4, §74.1, §74.3 and §74.6 where they differ.

### 75.1 One page, at /clubs for this site's own

- **A club in `data/field-hockey/clubs.json` has one page, `/clubs/<club>`**, in this order: what it is and its links; what
  its teams play next, its titles and its seasons (`src/site/features/tournaments/clubs/ClubTournaments.tsx`, the same part
  every club's page has, §74.3); its players here; its programs; its leagues and play days; sources. Under the name is a
  row of jumps to the parts that have something in them, since the page is long. A club with no team at a tournament here
  has neither the part nor the row.
- **It is `/clubs`, not `/national-clubs`,** because the owner keeps `/clubs` for club ties (§59), every sport's build has
  that route, and team pages, rosters and commitments link it.
- **Every other club keeps `/national-clubs/<club>`**: the other states', and the three California ones known from the
  tournaments alone (HB Field Hockey, SoCal Whipits and the joint squad RUSH Devils), whose breadcrumb leads to
  California's list.
- **One function gives a club's address** (`clubPagePath`, `src/store/tournaments/national-club-directory.ts`), so an event, an
  archived page, the search and a squad's members all lead there, opened at the event.
- **The old addresses are 308s, in one hop**: `/national-clubs/<club>` to `/clubs/<club>` (`siteClubRedirects`,
  `src/domain/tournaments/redirects.ts`), and a club's old page at an event straight to the final page. A browser keeps the
  anchor.

### 75.2 One name and one description

`clubs.json` holds a club's website and description, and a registry club with a `siteClub` may hold neither
(`src/domain/tournaments/national-clubs-schema.ts`, rule 9): two files had let two descriptions of one club differ. The
registry's name is the `/clubs` display name (the other clubs' rule is club-rating.md §76.13). So HTC's California program is "HTC CA" on a school's roster too, with its
own town and description (it had all of HTC's), and "HTC" is the club of Madison, Conn. everywhere. A club's team pages at
an event print the same description, one sentence of at most 40 words (the registry's own are at most 25).

### 75.3 Two lists, one tab

- **`/clubs` is "California clubs"**, by area: each club once, with its players here and how many tournaments its teams have
  played, then "More Southern California clubs" for the ones known from the tournaments alone.
- **`/national-clubs` is every other state's.** California is the first of its links to a state, and leads to `/clubs`. The box
  finds California's clubs as well, listed under it, since a family looking for a club may not know which list it is on.
- **Both are the Clubs tab** of the tournaments' row (Tournaments, Clubs, Calendar), with one switch in the same place on
  each, California and National (`src/site/features/tournaments/clubs/ClubLists.tsx`). The NorCal and SoCal switch is beside
  it on `/clubs` alone: it is the site's own setting, and other states have no such half.
- **The More sheet and the footer have one row, Clubs**, to `/clubs`. *Since 2026-12-25 a second follows it, Club rankings,
  to `/rankings` (§78), which `/clubs`, `/national-clubs` and `/tournaments` link in a line under their heads. It is not a
  tab, for the reason below.*
- **`/commits` and `/recruiting` keep a tab row of their two**, and the three link one another in the last line of each
  (`src/site/features/recruiting/RecruitingFoot.tsx`): a page has one tab row, and `/clubs` is now in the tournaments'.
  Only field hockey's build differs; the others have no national clubs, and their pages are what they were.
- **Not one list of 238 clubs**: under `/clubs` it would bury the ties the owner goes there for, and the players' counts and
  schools mean nothing for a club from another state.
- **Not a fourth tab, nor a switch of three (NorCal, SoCal, National)**: four tabs do not fit a phone, and the two halves
  of California are a setting the whole site follows, where National is another page.

### 75.4 Gates

- **Tests** (`tests/site/features/tournaments/national-clubs-pages.test.ts`): the two lists have every club once between them,
  each at an address with a page; a club of `/clubs` has none at `/national-clubs`, and the name `/clubs` gives it; every jump
  has its part. `tests/site/features/tournaments/club-page.test.ts` reads the tournaments part of every club, wherever its page
  is, and `tests/site/features/tournaments/club-find.test.ts` finds every club from the one box.
- **Redirects**: `tests/domain/tournaments/tournaments-redirects.test.ts` and `scripts/checks/smoke-server.sh`.
- **Budgets**: `/clubs` 19.6 KB (0.2 × `schedule`) and its largest club page, SF Hawks, 34.9 KB (0.4 ×), in field hockey's build;
  first-load JS at `standings` + 24 KB on both.

## 80. The clubs' logos (2026-12-28)

The owner asked for the field hockey clubs' logos, shown the best way. A club's page, the lists of clubs and an open row of
`/rankings` now have them: 135 of the clubs at first, and 184 of the 262 the site's two lists name since the second round of the same day. Where they are from, and
why the others have none, is DATA-SOURCES §1.21; how to add one is
[Club logos](../links-and-mascots.md#club-logos).

### 80.1 A square, as a school's

- **A logo is drawn as a school's mascot is** (§12.4): a file of this site's own, square, a corner a quarter of its side, with no
  frame and no filter in either theme. It is made ahead at the sizes it is shown at, by the same code
  (`scripts/season/lib/logo-tiles.ts`), so a page asks no other site for an image and the browser scales none.
- **On white, or on its own ground.** A logo drawn in white is laid on its website's color, since on white it would vanish, and
  one on a solid ground keeps it to the square's edge. The square is the same in both themes: most logos have dark lettering,
  which a dark page would swallow.
- **Two sizes**: 64px in a page's header (48 on a phone) and 32 in a list. At 24, a school's in a game row, a crest with a
  club's name around it is a smudge.
- **Its mark alone, where the whole is a line of words.** Out of a banner three or more times as wide as it is high only the
  badge is taken, where it has one that stands alone (Golden Gate Rippers, Mayhem, Polar Bears). A banner that is only words is
  left out: in a 64px square its letters would be under 21px high, and in a list under 11.

### 80.2 Where one is shown

| Place | What |
|---|---|
| a club's page, at `/clubs` or `/national-clubs` | in the header, beside the name |
| a team's page at a live event | the same, its club's |
| `/clubs`, `/national-clubs` and an event's Clubs tab | at the head of each entry |
| `/rankings` | in the open part of a row, in the column under its rank (under 375px, beside its first line) |

- **A club without one has a letter in a list, and nothing in a header.** In a list the square keeps the names in line, and it
  says at a glance that the logo is missing, not loading. It is one capital, where a school's has two letters (§8): two can spell
  a word ("No" for NorCal Impact) and initials worse. A lone "W" or "L" reads as a result beside a result, so it is only for lists
  that show none.
- **Not in a closed row of `/rankings`.** The name there has 180px on a phone and at the desk alike, and a square would take a
  fifth of it: the list grew by 7% at 390px and 20% at 360px, where 20 names ran to a third line and not 2, and four squares in ten would
  have been letters. Under the rank of an open row there is a column with nothing in it. A closed row's logo is not fetched.
- **Not beside a team in a schedule, a pool table or a result.** A club sends as many as 13 teams to an event, all with one
  logo, so it does not tell them apart there, and half the opponents have none.
- **Not on `/commits`, a player's row or the calendar**: the club is a word of the line there, not what the line is about.
- **Field hockey's alone.** Another sport's build has no such file, and its list of clubs has no square.

### 80.3 Gates

- **Tests**: `tests/data/club-logos-file.test.ts` (every club listed has a page, and every tile is there, at its size, and no
  other), `tests/site/features/tournaments/club-logos.test.ts` (each place above, and those that have none).
- **Builds**: `scripts/checks/assert-vinext-prerender.ts` holds what a Worker serves to the tiles in `public/`.

## 82. Youth clubs with no team at a tournament here (2027-01-01)

Owner ask, 2026-12-31: add Phoenix Hockey Club "even though it's relatively new and probably doesn't send teams to play at our
tracked age groups yet", and "look for other clubs we may have missed because they don't play at the national tournaments in our
age groups yet". The registry (§56) was made from the teams at tournaments, so a club that sends none to them was in no list, and a
family looking for a club near them could not find it. 20 were added. Where they were found, and which were left out and why, is
DATA-SOURCES §1.16q.

- **A club is listed when its own website says four things**: that it is a field hockey club or is run as one, that players join it, that it is running this
  season, and that it takes players of middle or high school age from more than one school or town. An entry in a directory of clubs
  is where a club is found, never what it is listed on: many of those clubs have closed, and some were never clubs.
- **The registry says so, with `listed`** (`src/domain/tournaments/national-clubs-schema.ts`, rule 10). Without the word a club has a
  page only for its teams, so a name added for the rating alone makes no empty page. A listed club must have a state, a website and a
  description, each with its evidence, since they may be all its page has to say.
- **Its page is every other club's** (§74.3), with one line where the tournaments go: "None of this club's tournaments are on this
  page yet." There is no Next, whose "No upcoming event found" would read as a club that has stopped. The line is about the page, not
  the club: DC Dragons' boys have played at two tournaments here, in divisions that tie no team to a club (§59.2).
- **It fills in by itself.** Each has the names its teams would play under, so its first team in a rated or U8 to U12 division is on
  its page with no edit. Phoenix's are there already, at U8 to U12 of the 2026 Cal Cup. The names are long ones ("phoenix hc", never
  "phoenix"), since other clubs have teams called Phoenix, Fury, Force, Blizzard and Monadnock.
- **The calendar's events reach a national club's Next too** (§74.3): an event names one in `national`, as the Grand Canyon tournament does
  Phoenix, which hosts it. Without that its page said "No upcoming event found" two weeks before its own tournament. The calendar's line of
  clubs stays California's.
- **In the list it is a row like the rest**, in its state and found by the box. The row says nothing about tournaments for any club,
  so nothing sets these apart. They are not on `/rankings`, which ranks results.
- **Gates**: `tests/store/tournaments/national-clubs.test.ts` (what a listed club needs), `tests/data/club-rating-file.test.ts` (no other
  club in the registry goes unused) and `tests/site/features/tournaments/national-clubs-pages.test.ts` (the page).
