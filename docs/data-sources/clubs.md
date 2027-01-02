# Data sources: the club calendar, club rosters, club league play, club volleyball's results, the clubs' logos and college results (§1.9, §1.17-§1.18, §1.20-§1.22)

### 1.9 CLUB CALENDAR — organizers' and clubs' own pages

Kept in `data/field-hockey/club-events.json`.

Read by hand on 2026-11-13 for `/club-calendar` (DESIGN §34); nothing fetches it. The volleyball build's
calendar (`data/volleyball/club-events.json`, 2026-12-06) is the NCVA's, from §1.18's sources. Two sweeps ran in
parallel, one over the associations, tournaments and national bodies, one over the 15 Northern
California clubs of `data/field-hockey/clubs.json`; every quote kept in the file was then re-matched against its
live page (60 by script in Chromium, the other 9 by hand where the text sits in a page's meta
description, a calendar feed's markup or a tab the script does not open). What each source gave:

**The Winter Escape, added 2026-12-21 (owner ask: "add the Winter Escape to the NorCal club events list", then "for
the Winter Escape NorCal Impact is fielding a team").** The calendar had left the NFHCA Winter Escape Showcase out as
an out-of-state trip no national body runs and no Northern California club's page lists (notes[4] and notes[5] of
the file, now amended). One does now: NorCal Impact's tournaments page
(https://norcalimpactfh.weebly.com/tournaments.html) has "Jan 15-17: Winter Escape Recruiting Showcase, U19, Sanford,
FL [select travel team only]". On TourneyMachine the team is "NorCal Wolves" in the Open division, which the
`winterescape` event already ties to NorCal Wolves, a NorCal Impact team; the quote is added to that club's evidence.
The entry is `winter-escape-2027`, a `showcase`: Jan 15–17, 2027, Boombah Sports Complex, Sanford, Fla., from the
NFHCA's page (https://nfhca.org/events/winter-escape-showcase/: "JANUARY 15 – 17, 2027", "Five guaranteed games.
11v11 games for 2027-2030 grads. …") and Performance Sport Events' page
(https://performancesportevents.com/tournament/nfhca-winter-escape-showcase-2027/: "Boombah Sports Complex, Sanford,
FL", and its "Tourney Machine Schedule" link, the fixtures URL). Its `clubs` are NorCal Impact and HTC, the two clubs
of `clubs.json` whose own pages say they enter (HTC: https://www.htcfieldhockey.com/events/winter-escape-showcase-2027/,
"We will be taking 2 East Coast Teams and 2 West Coast Teams.", "Our Teams will play in the OPEN Division."). All four
pages were read on 2026-12-21 and each quote matched against the fetched page. The tournament registry's
`winter-escape/2027` edition names the entry (`calendarId`), so the calendar links the event's pages, and last year's
results (`past-results/winter-escape-2026.json` `next`) link from it.

**NorCal Impact's 2027 list, 2026-12-21 (owner: "add NorCal Impact's other tournaments"; "Cal Cup 2027 is on
hold/probably cancelled as a tournament").** The club had no 2026-27 schedule of its own when the calendar was swept
(notes[4]); its tournaments page (https://norcalimpactfh.weebly.com/tournaments.html) now lists Winter and Spring 2027.
Read that day, each line quoted in its entry:

- `uc-davis-11v11-2027`: "Feb 6-7: UC Davis 11v11 Tourney (U19), UC Davis Campus, Davis, CA [select travel team(s) only]".
- `cal-6s-2027`: "March 5-7: Cal 6v6 tournament, Underhill Field, Berkeley, CA"; the summary names it among the pages
  that give Mar 5–7.
- `stanford-6s-2027`: "April 3-4: Stanford Spring 6s, …"; the dates were D-City's alone, and are now both clubs'.
- `uc-davis-7s-2027`: "TBD: UC Davis 6s, UC Davis Field Hockey Aggie Stadium, Davis, CA". The club calls it "6s", as SF
  Hawks' list does; it is UC Davis's spring small-sided tournament, the one entry.
- `infinity-spring-fling-2027`: "May TBD: Infinity Spring Fling 7v7 , Morgan Hill, CA". Infinity's own pages
  (playpass.com/infinitysportsclub and its programs page, "Spring Fling (Infinity Hosted) 7v7"), re-read the same day,
  give no 2027 date or place, so the entry keeps the 2026 venue (Gilroy High School), labelled as 2026's, and the
  summary says where NorCal Impact places the 2027 edition.
- `rcc-region-11-2027`: "May TBD: * USAFH Regional Club Championships , Elite Athlete Training Center, Chula Vista, CA
  [select travel teams only]". The venue is the club's word: USA Field Hockey's future-dates page
  (https://www.usafieldhockey.com/events-beyond-calendar), read the same day, lists the Region 11 Nexus camp and no
  Region 11 championship.
- **New entry, `lions-championship-2027`**: "May TBD: Lions 7v7 Championship Tourney, Irvington High School, Fremont,
  CA". The Lions Hockey Championship had been left out because the host's site (https://lionshockey.club/) shows only
  "LIONS HOCKEY CHAMPIONSHIP 2024" (March 16 – 17, 2024), which it still does; it is an `expected` event hosted by
  `lions`, with the month and venue as the club's page gives them and no last-held date claimed.
- **Cal Cup 2027, not entered.** The page lists it under "Cancelled 2027: * Cal Cup International Tourney 2027 ,
  Moorpark College, Moorpark, CA (Memorial Day weekend; select travel teams only)". calcup.com, re-read the same day,
  still says "With regret FIELD HOCKEY FEDERATION CALIFORNIA CUP is on HOLD!". The entry keeps the organizer's word
  (on hold), adds that NorCal Impact lists it as cancelled, and does not name the club as an entrant.
- Not changed: `nexus-selection-camp-2027` ("May 8-9: USAFH Nexus Regional Selection Camp … [selected players only]"),
  a pathway event players enter one by one, so it names no club.

The 2026 entries quote this page as it read in November (its 2026 list, since replaced); they are past events and
keep the quotes and dates of that read.

**The second Nexus weekend, 2026-12-21 (owner: "the second weekend for Nexus has also been announced").** USA Field
Hockey's Region 11 schedule (https://www.usafieldhockey.com/nexus/region-11-schedule), read that day, now gives the
Northern California site "Weekend 2: March 20 & 21 Location: UC Davis", with "Weekend 3 : TBD Location: Cal
Berkeley" still undated. The weekends are at different venues in different towns, so the second is its own entry,
`nexus-norcal-2027-weekend-2` (Davis), and `nexus-norcal-2027` keeps its id as weekend 1 (Stanford, Feb 27 and 28),
re-read the same day. Both now give the age groups as the page's session times do ("U-14 & U16: 9:00 a.m. - 12:30
p.m. U-18 & U21: 1:00 p.m. - 4:30 p.m.", listed under weekend 1): U-14, U-16, U-18 and U-21, where the entry had
U-14, U-16 and U-18.

**Re-check of 2026-12-31 (owner: "update the Nexus dates now that they're all published", and every other event).**
Every source of the events still to come and of those with no dates posted was read again and its quote matched, with
the six resources. Two sites answered with a Cloudflare challenge, in curl and in Chromium: NorCal Impact's
(`norcalimpactfh.weebly.com`) and Cal's camps (`californiafieldhockeycamp.com`). Their quotes are those of 2026-12-21
and 2026-12-12, and `lions-championship-2027` and `cal-tiny-tourney`, which rest on them, keep their `checkedOn`.

- **Nexus**: the Region 11 schedule now has "Weekend 3 : April 10 & 11 Location: Cal Berkeley", so the third weekend is
  its own entry, `nexus-norcal-2027-weekend-3`. Weekends 1 and 2 and the selection camp (May 8 and 9) have not moved.
- **`stanford-6s-2027` is `confirmed`**: Stanford's TotalCamps shop lists "4/3/27 - 4/4/27", with its divisions and
  registration from Jan 31. It shows "SOLD OUT" only because the page is, in its words, "for information only".
- **`cal-6s-2027` stays `tentative`, Mar 5–7**: Stick Together's December post and NorCal Impact's page give the three
  days; SF Hawks, D-City, Fly FHC and now HTC California ("Friday, March 5 (Arrive in Berkeley)") give Mar 6–7.
- **Clubs**: Fly FHC's programs page has its 2027 spring list (Cal 6s, Stanford 6s, UC Davis, Infinity, the regional
  championship, "Cal Cup or other"), and the Rippers' spring page is headed 2027 (Cal, Stanford, UC Davis, the Spring
  Fling), so each joins the 2027 entries its page lists. The 2026 entries keep the quotes of Fly's 2026 list.
- **Indoor**: USA Field Hockey's qualified list (`/events/2027/february/12/nit/qualified`) has SF Hawks among Brighton's
  U-19 teams and not among its U-16 teams, so the club is off `nit-u16-2027`, which stays for the event itself.
- **Still undated**: the UC Davis 7s, the Spring Fling (three clubs name three towns), the Region 11 championship, the
  Bay Area Hawks Cup, Queens of the Turf, Thunderstruck. Cal Cup is still on hold.
- **Seen, and added the next day**: Roseville FHC's schedule has the Grand Canyon Field Hockey Tournament, below.

**The Grand Canyon tournament, added 2027-01-01 (owner: "let's add it since 3 Moorpark clubs are sending youth teams").** It is an
out-of-state event no national body runs, so it was outside the calendar's scope (`notes[0]`) until the owner asked for it, as the
Winter Escape was. The entry is `grand-canyon-2027`, read 2026-12-31 and 2027-01-01 from Phoenix Hockey Club, which runs it on its
own fields in Glendale, Ariz.:

- **Its tournament page** (https://phoenixhockeyclub.org/tournament-registration/): "2027 GRAND CANYON FIELD HOCKEY TOURNAMENT
  January 15-17, 2027", and the youth divisions, "12 & Under" and "15 & Under", both mixed 7v7. The age group is U15 this year, as
  the owner said, and not U14 or U16. A "10 & Under" division is offered there, and the schedule has no game in it. Further down the
  page says "January 15-17, 2026" once, a slip: the days of the week in the schedule are 2027's.
- **Its youth and Masters schedule** (a PDF, the entry's fixtures link), with a team's age group beside its name. At U15: LA Kings, LA
  Tigers, Bulldogs, Baja Mexico and Phoenix HC. At U12: Bulldogs, Baja Mexico, Sonora Mexico, Phoenix HC and Phoenix United. Semifinals
  and finals are on Sunday.
- **Clubs**: Kings, LA Tigers and Bulldogs, all of Moorpark, are there on the owner's word and that schedule: no page of theirs that
  can be read lists the tournament (Bulldogs' site has no word of it, LA Tigers' `robots.txt` turns readers away). It is the one
  exception to `notes[1]`. Roseville FHC is there by its own schedule, which says "U12 · U15 · Adults"; the organizer's has it in the
  Masters O40 division alone. San Jose Khalsa (O55) and SoCal Strikers (O40) send adult teams, and are in the notes only.
- **No page here for its results**: the tournament has no edition in the registry (§57.1) and no division the club rating reads.

- **Stick Together community calendar** (`sticktogetherfh.com/calendar/`): an embedded Google
  Calendar whose public feed (`calendar.google.com/calendar/ical/c_c464…%40group.calendar.google.com/public/basic.ics`)
  held 74 events for 2026, none after mid-December 2026. The richest source for 2026, and the only
  non-social source for the USA Gold Cup (Tracy), the Bay Area Hawks Cup, Queens of the Turf (Chico)
  and the SSA Games. Its Nov 2026 post has the Cal 6s save-the-date (Mar 5–7, 2027).
- **SF Hawks' tournament list** (`sfyouthfieldhockey.com/tournaments/`) and **winter teams page**:
  the fullest dated list of the 2026-27 season, from local play days to the national indoor finals.
  Its pages disagree with each other on the U14 girls' indoor final (Feb 13–15, 14–15, 14–16); the
  file takes USA Field Hockey's (Feb 12–15).
- **NCFHA** (`ncfha.org/events`): its Squarespace calendar's JSON (`?format=json`) listed no upcoming
  event on 2026-11-13; `?format=ical` returns HTML, not a feed. The 2026 spring league's fixtures and
  scores are a Google Sheet linked from the home page.
- **BAFHA** (`bafha.org/schedule/matches/`): the 2026 men's season (Mar 22–May 9, Stanford) as an
  image; no results or standings since 2021; updates on Facebook only.
- **Cal Cup** (`calcup.com`, Wix, rendered in Chromium): 2026 only (May 22–25, Moorpark: Ventura
  County, though NCFHA calls it Northern California's). Results per division are on Playbook
  (`calcup.playbookapi.com/division/<id>/`), linked from `/standings`. The 2027 dates (May 29–31) are
  SF Hawks', so the event is `tentative`.
- **USA Field Hockey** (`/events-calendar`, `/events-beyond-calendar`, `/nexus/region-11-schedule`,
  the event pages): national dates, the Region 11 Nexus weekends and selection camp. Its sanctioning
  is paused, so there is no list of sanctioned California events. No West indoor qualifier in 2026-27.
- **Clubs**: Roseville FHC's league page (a script-rendered app: fixtures, scores and standings of its
  own league) and its tournament pages; D-City's tournaments page (the Stanford 6s 2027 dates); Fly
  FHC's programs page (tabs; its fall play days, Thunderstruck); Lightning's SportsEngine calendar
  (paged month by month in a browser); Infinity's Playpass pages (Spring Fling 2026 and its U19
  standings); San Jose Khalsa's events page and tournament app (no schedule or results posted for
  the 2026 Khalsa Cup by 2026-11-13); the Rippers' season pages. Pac Heights, Performance FH, Stryker
  (stops in 2022), Hayward Hawks, Lions (stops in 2024) and Chico Hotshots had little or nothing dated.
- **Re-check of 2026-11-29**: the SF Hawks list, the Stick Together calendar, feed and posts (no new
  post since Nov 5; the feed still ends in mid-December 2026), the NCFHA calendar (still nothing
  upcoming), USA Field Hockey's event pages, Cal Cup, Cal's camp pages, UC Davis's and Stanford's
  TotalCamps shops, 4Goals and the clubs' tournament pages, rendered in Chromium where they need a
  script. Added: the 2026 Festival's TourneyMachine schedule and results (its page's "Schedule &
  Results" link); the Nexus registration page (returning players Jan 6, 2027, new players Jan 20);
  the UC Davis 11v11's product page (`/shop/product/677251`; team entries still sold out); the 4Goals
  LeagueApps registration page, titled "2027 4Goals Challenge Tournament", which settles the year;
  Cal Cup's home-page notice that the tournament is on hold while the Federation secures a venue
  (calcup.com's own registration ran through EventConnect in 2026; its 2027 dates stay SF Hawks');
  and Cal's Tiny Tourney (`californiafieldhockeycamp.com/tiny-tourney.html`, no date posted; the
  Rippers' spring page lists it). Stanford's shop had nothing for 2027, Cal's 6v6 page still says
  "March 2027" only, and no page gave a date for the Bay Area Hawks Cup, Queens of the Turf or
  Thunderstruck. Web searches found no other 2027 Northern California tournament.
- **Re-check of 2026-12-12**: every source of the events still to come and of those with no dates posted
  was fetched and its quote matched on the page again (the two UC Davis TotalCamps pages, the 4Goals LeagueApps
  page and Infinity's Playpass page in Chromium; the Stick Together feed's four after unfolding its lines), with
  the six resources. One quote had gone: SF Hawks' list no longer gives "May 29 – 31, 2027" for Cal Cup but
  "End of Season Tournament (Cal Cup or Replacement)" with "TBD" for the dates and place, and calcup.com still
  says the tournament is on hold, so `cal-cup-2027` is now `expected` (usually Memorial Day weekend; last held
  May 22–25, 2026) and sits with the events that have no dates posted. UC Davis's 11v11 team entries were still
  sold out, with house-team places for field players only. The Stick Together feed's last entry was a Dec 12
  clinic; the NCFHA calendar had nothing upcoming. HTC California's tournament pages
  (`htcfieldhockey.com/events/…`) were read for the first time: they list the 4Goals Challenge (Jan 30–31), the UC
  Davis 11v11 (its U19 High Performance group) and the Cal 6v6 (Mar 5–7), so `htc` joins those three events'
  `clubs`, the first Southern California club tagged (the file's notes say the others' pages were not swept).
  Its youth jamboree (Feb 7, La Jolla, kindergarten to grade 8) is left out: Southern California, and no
  Northern California club lists it. `capturedAt` moves to 2026-12-12, so the page's "under way" split is that day's.
- **Last season for clubs with no 2026-27 schedule (2026-11-29)**: every Northern California club with
  no dated event in the 2026-27 season was crawled in Chromium for the tournaments its own pages list.
  NorCal Impact's tournaments page (`norcalimpactfh.weebly.com/tournaments.html`) has a "Spring 2026
  Tournaments" list: the Cal 6v6 (Mar 6-8), the Stanford Spring 6s (Apr 4-5), the UC Davis 7v7 and the
  Infinity Spring Fling (both "TBD", with links to older editions), the Regional Club Championship
  (listed as Chula Vista; it was at Stanford, May 1-3, where USA Field Hockey's Region 11 results page
  has Impact third in U-16 and U-19), Cal Cup (already listed) and, left out as before, the Winter
  Escape showcase and the Lions 7v7 (no date). Chico Hotshots' TeamLinkt schedule (Spring 2026) has
  the Cal Berkeley 6v6 on Mar 7-8. The 2026 editions take their dates from the NCFHA calendar's event
  pages (the quotes are their meta descriptions) and add Fly FHC (its 2026 spring list) and Roseville
  FHC (its UC Davis 7v7 page, Apr 26). Fly's 2026 spring list is tagged in full but for its "USA FH
  Regional Club Championships - late March thru June": the Region 11 tournament's TourneyMachine page
  (`IDTournament=h20260413180622454b337ed1588a948`, U16 and U19 only) has no Fly team, and no U-14
  results were posted. Lightning's SportsEngine calendar, read month by month for January to June
  2026 (`/event/change_month_list/4354431?month=<m>&year=2026`, a script fragment parsed for its
  events), gives the Cal 6v6 (Mar 6-8), a Rippers play day (Mar 8, Redwood HS), the Stanford 6s (Apr
  4-5), the Bay Area Hawks Cup (Apr 18), the UC Davis 7v7 (Apr 25-26) and Cal Cup; each cited by its
  event page (`/event/show/<id>`). Its "Stanford Tournament: U19G" on Wed Jan 21, 2026 (all day, no
  other source) is left out. Infinity has no dated 2026 calendar (its Playpass lists only the Spring
  Fling); its tournaments page (`/programs-1`) lists the Stanford 6v6, Cal 6v6 and UC Davis 7v7, and
  it is tagged on those three 2026 editions as it already was on Cal Cup. It is in USA Field Hockey's
  Region 11 U-19 results, but its own pages do not list the RCC. Pac Heights, Performance FH (an FAQ promising tournament info
  "once posted"), Hayward Hawks (a Playbook registration page), Stryker (stops in 2022) and Lions (2024
  only) list no tournaments of their own, so they still have none.
- **Not found**: a site of their own for the NorCal Sharks (Facebook only) or East Bay Field Hockey;
  dates or a host for Hockey Gobble; any NorCal indoor league.

Gotchas: a club's page is the only source for several 2027 dates, so those events are `tentative`
and their sentence says whose dates they are; a team name on another club's schedule ("Hayward
Black" on Roseville's Gold Cup page) does not put that club on the event; a month-only date ("April
2027") is never turned into a day: the event stays `expected`.

### 1.17 CLUB ROSTERS IN THE OTHER SPORTS — kept copies

Kept in `data/{volleyball,basketball,field-hockey}/club-rosters.json`.

Probed 2026-11-27 (Circuit Stats 2026-11-29), one request at a time about a second apart, no login, no CAPTCHA or checkpoint got round ([Club rosters in the other sports](../people/club-rosters.md#club-rosters-in-the-other-sports)). What was looked for: a league- or event-wide public source of club team rosters,
as ECNL's Athlete One and GotSport Rankings are for girls soccer (§1.15).

- **TM2Sign, the NCVA's event system** (volleyball; `pnpm fetch-club-rosters:volleyball`). ncva.com's results all
  link TM2Sign. Its public JSON API answers a plain request (curl needs `-g` for the brackets):
  `tm2sign.com/api/public/events?filter[company_id]=11&limit=100&page=N` (122 NCVA events; 2136 is the 2026 Girls
  Power League, 2585 the 2027), `api/public/scheduler-teams?filter[event_id]=<event>` (each team: id, name, club name,
  the USAV team code, `G16RROCK2NC`, whose first letters give the age group, region, finish; a team in two divisions
  is listed twice; the fetch reads such a team once within the event: a code in one division only (that of its first
  row with a `club_team_id`, else of its first row), never a row with no `club_team_id` whose code has a row with
  one, and a `club_team_id` once (2026-12-06, the second rule 2026-12-12; `readOnce` in the script; §1.18, "What
  identifies a team", has why neither a code nor a `club_team_id` is a team alone)) and `api/public/scheduler-teams/<team>/roster` (players' first and last
  name and jersey; staff, never kept). robots.txt disallows `/app/event/` and the other app pages, not `/api/public/`.
  The 2026 league: 591 NC-region girls teams 13s-17s read, 579 with players (588 kept since 2026-12-06: the three
  second rows in "18/17 League" that have no `club_team_id`, whose rosters answered empty, are left out); the 2027 league: 594 teams 14s-18s, 42
  with players on 2026-11-27 (it starts Jan 9, 2027). 1,185 roster requests and 2 team lists, no 403 or 429.
  Read again on 2026-12-12: 591 and 600 teams, 579 and 81 listing players, and three 2027 rosters that came back
  empty carried forward with the players they listed on 2026-11-27 ([An emptied roster is carried forward](../people/club-rosters.md#club-rosters-in-the-other-sports));
  the kept copy again leaves out the three "18/17 League" rows, which the fetch's rule no longer reads: 1,188 teams,
  7,872 players. Since 2026-12-13 the copy is also what a club team's season page lists its roster from (DESIGN §43,
  the owner's decision), so the fetch keeps every age group an event file keeps: the 2026 league's 18s were read that
  day under a generic client name (one team list and 53 rosters, 1.2 s apart, no 403 or 429; 52 list players, 618
  players) and added with no class (`classYears: []`, never compared): 1,241 teams, 8,490 players. Later that day
  (owner's decision) those 18s took the classes of 2027 and 2028: their own classes have graduated, and 19 of their
  players were found on this season's or last season's high school rosters in those classes, playing up. The twelve rows of
  the 2026 league with no USAV code are still not read: three probed that day answered an empty roster. The same
  day the copy began to keep each player's jersey number (`uniform_number`, kept as `number`; DESIGN §43.5): the
  712 rosters that list players were read again under a generic client name (1.2 s apart, no 403 or 429) and
  8,456 of the 8,490 kept players took a number by name; the numbers seen run from 1 to 99.
  Since 2026-12-06 the fetch (`scripts/refresh/fetch-club-rosters-ncva.mjs`) goes through `src/ingest/sources/http.ts`: the
  site's descriptive User-Agent (the command runs it as the volleyball build, which the User-Agent names), a 15 s
  timeout, three tries of a 429, a 5xx, a timeout or a dropped connection (any other 4xx, or an answer that is not
  JSON, fails at once), one request at a time with starts a second apart, a retry's too (the module's
  `pacedFetch` spaces every attempt; the client's own gate spaces only each address's first try); until then it sent Node's
  default User-Agent. Its addresses and its reading of a list and of a roster are `src/ingest/sources/tm2sign/`'s
  (§1.18): `normalizeRoster` copies the players' two names and, since 2026-12-13, the jersey number, never the staff. The requests are the
  same (a team list with no `page`, which answers every row: 889 for the 2026 league on 2026-12-06, then each
  roster), and the same answers write the same file: `tests/scripts/fetch-club-rosters-ncva.test.ts` holds it to the bytes
  the earlier script wrote from a made-up set of answers. The event-registration list the app loads gives each club's city, used to tell clubs of one name apart (RAGE VBC is
  Ripon's, NCVC Grass Valley's). A row has no class year: the team's age group admits two classes (USA Volleyball's
  July 1 age definition and California's September 1 cutoff), `classYears` in the file.
- **The weekly check of the TM2Sign copy** (volleyball; built 2026-12-12, its gates corrected the same day; [The weekly volleyball roster check](../operations/runbook.md#the-weekly-volleyball-roster-check)). `update-club-rosters-volleyball.yml` runs the fetch above on Tuesdays at 10:23 UTC from
  Dec 15 2026 to Feb 23 2027 (11 runs; about 1,190 requests, a second apart, so 20 to 25 minutes) and commits the file only
  when its content changed: the fetch dates its read (`fetchedAt`, and each league's note, "588 teams read on 2026-11-27"),
  so the content key (`src/ingest/club-rosters/club-rosters-change.ts`) leaves those two out (the stored list below and each team's
  `carriedForward` are in it: a team newly carried is a change, the same team carried the next week is not), and a week in
  which no roster changed commits nothing, save once: the first run commits even if no roster changed, because the 2026
  league's note in the committed copy was edited by hand (its count of second rows) and the fetch writes the note again.
  The notes' words stay in the key on purpose (a reworded note is a change), so that one commit is expected. A league the source answered short for is not committed: more than a tenth of
  the teams it listed in the committed copy (those not carried there) are not listed now, absent or carried forward as
  `gone`; the team count alone would hide it, since the carry keeps every dropped team that had players. Rosters the source
  lists with nobody on them (carried as `emptied`) are committed however many, as the carry rule intends, and the commit
  line says how many were newly carried. `src/ingest/club-rosters/moved-ties.ts` `checkCitations` is the one rule for whether the copy
  backs a citation in `clubs.json` of one of its rosters (found by the team's row id in the citation's address), by a tie of
  any status, and of a source of any kind whose address is a TM2Sign roster: *not listed* (no row of her name as the tie
  gives it), *name differs* (no such row, but a row that is another form of her name: the report leads with "this may be
  another player: check the school roster before setting rosterName", or, when the row is her own name and the tie has a
  `rosterName`, says to remove the `rosterName`), *roster gone*, *club differs* (the report names the team's club now, and
  whether that name is mapped to no record or to another one), *team differs* (the team's name or age group is not the one
  the tie's quote gives); a citation can have several. A roster the source emptied
  or dropped is carried forward by the fetch (the owner's decision of 2026-12-12), so it still lists her: the tie is no
  finding, and the report names it apart, with the carried roster and since when the source stopped listing it. A citation
  of a club season the copy does not keep (the 2023-24 roster behind one past tie) is not checked. On the copy of
  2026-12-12 the rule checks 509 citations (505 by current ties of players on this season's rosters, 4 by past ties) and
  finds none not backed; two current ties rest on a carried roster (Morgan Hill's `MORGAN HILL 15 BLACK`, emptied since
  2026-12-12, last listed 2026-11-27). The comparison finds 23 matches waiting for a tie (8 varsity, 15 JV), so the first
  run opens the issue with those 23 rows. `pnpm moved-club-ties:volleyball --write` stores every problem in the copy as
  `staleCitations` (player, roster address, kind; sorted; the key is omitted when none, as in the committed copy), which the
  workflow runs right after the fetch and again after a rebase, and `tests/data/club-rosters-file.test.ts` asks the same rule and
  requires each problem stored, kind for kind; what does not depend on the copy (the quote names the player, the tie's other
  fields) is asked of every citation, stored or not. The gate before the commit is the whole suite, `pnpm test`, on the
  tree to be committed, run again after a rebase that moved the base (with `--write` and the comparison against the new
  base's copy, a refusal or no change left holding the copy; a refresh the branch already held, its commit dropped by the
  rebase, counts as pushed): a copy that fails it is held, not committed, and the issue names the failed tests; a `git
  commit` that fails is said like a failed push and never closes the issue, which only a run on the default branch writes. Only the current ties' findings and the comparison's matches go to the issue as rows (a
  past tie's finding is shown in its own short section, nothing to do); the issue is one, edited in place, closed when both
  are empty and reopened by the next run with rows. Nothing in the weekly run writes a tie. `--write` is for after a fetch
  (and for a pull request tested before a weekly commit that merged after it), never after a hand edit: it prints each
  entry it adds, and `ci`'s "Stale citations" step fails a pull request that stores an entry for a tie it adds or edits
  (`scripts/checks/stale-citations-check.ts`). The club map (`clubSlugs`) is kept by hand: the fetch keeps an entry while a team
  of the copy, carried or not, names the club, drops the others, and prints the new club names no record is mapped to; the
  commit line and the issue say "N club names no longer in the league: …; M new club names with no record mapped: …". A
  club renamed at the source is repaired by hand: a person adds the new name to `clubSlugs`, which the suite accepts once
  the copy holds teams of that name, and the next fetch keeps. A refresh refused as short is, for a short answer, nothing
  to act on (the next run reads again); when the league's event is gone or the fetch's `LEAGUES` was rolled to a new
  season, the refusal repeats and a person refreshes by hand once (the issue and [the runbook](../operations/runbook.md#the-weekly-volleyball-roster-check) give the commands: fetch,
  `--write`, `club-rosters-changed`, `pnpm test`, commit); there is no per-league override. A fetch that fails every week
  on a 404 for a league's list means the event is gone: remove it from `LEAGUES`. The first run reads the 2027
  league's rosters as they stand in mid December, which is also the first test of the workflow itself (it cannot run
  before it is on `main`).
- **AES** (Advanced Event Systems, `results.advancedeventsystems.com`), volleyball's national events: an OData event
  list and a roster per team (`api/event/<key>/division/<id>/team/<id>/roster`, "Last, First" and jersey, coaches
  mixed in), NorCal teams told by a team code ending "nc" (30 at the 2026 18s Junior Nationals, 76 at the Girls West
  Coast Qualifier). **No roster is read there.** Its robots.txt names Anthropic's agents under `Disallow: /`; since the
  owner's decision of 2026-12-24 its results are read for the club rating (§1.20, [legal.md](../legal.md)). NCVA league
  play is not on AES.
- **The Passport** (basketball; `pnpm fetch-club-rosters:basketball`). Open Gym Premier's platform for G365, adidas
  3SSB, The Stage, the Breakthrough Circuit, Strictly Hoops and For the Love of the Game; `sportspassports.com`
  redirects there. Its JSON API answers a plain request: `api.the-passport.com/api/events/cards?startDateFrom=…&
  startDateTo=…` (114 events from March to August 2026, 41 from September to November), `events/<n>` (divisions,
  season, Exposure's event id), `events/<n>/teams` (`teamsByDivision`: team number, name, season, gender, program)
  and `events/<n>/teams/<team>/roster` (jersey, name, positions, height, class year, verification status: the full
  roster as the team played the event). A player's own record, `players/by-player-number/<n>`, gives a birth year, a
  hometown and, often, a self-reported school (`academicInfo.school`), and `players/<n>/team-history` the programs and
  teams the player has played for, each program with its city; `teams/<n>` and `teams/<n>/roster` answer 401 (a token).
  A program's public record, `programs/public/<n>`, gives its name, type (`CLUB`), city and website (its director and
  contact fields are not recorded); since 2026-11-27 (owner decision) it is the club record of a program with no site
  of its own (nine in `data/basketball/clubs.json`).
  The pages carry `noindex` and the site has no robots.txt. Read: the 25 boys events with a Northern California venue
  (Oakland, Alameda, Roseville; the adidas 3Stripes Gold West Regional among them) from March to November 2026 and the
  two adidas 3SSB boys sessions (only the programs with a record): 27 events, 667 teams 14U-17U, each once at its
  latest event; the file's `leagues` are the 25 events some team was last read at (19 of the spring and summer of
  2026, the 2025-26 club season in The Passport's numbering, and 6 of the fall, 2026-27). Out of reach: **Exposure Events** (about 292 NorCal events; every event probed has
  `showRosters: false`, its roster call returns `{"Results":null}` and its API needs a signed key; MADE Hoops' NorCal
  events run there), **Nike EYBL** (`nikeeyb.com` draws its teams with a script behind a Vercel Security Checkpoint,
  429; its rosters are read from Circuit Stats instead, below), **MADE Hoops**' player finder (no team), HoopSeen (no
  California events); Puma's Pro16 and UA Next not read.
- **Circuit Stats** (basketball; `pnpm fetch-club-rosters:basketball-circuitstats`; probed and read 2026-11-29).
  `www.circuitstats.com` keeps box-score stats for the EYBL, UAA and 3SSB Platinum circuits' 15U-17U teams of the
  2026 season (2,945 players). Its pages are server-rendered HTML and its robots.txt allows all crawlers:
  `/<eybl|uaa|3ssb>/<u15|u16|u17>/teams` (UAA 15U also `/uaa/u15/session2/teams`) lists a circuit's teams as cards
  (`t-card`: page, name, record, player count), `/<circuit>/<age>/team/<slug>` a team's box table (a `player-link` per
  player: name, games and stat line) and `/player/<slug>` a player's stat line and ranks. No class year, school,
  hometown, jersey or player id anywhere; the leaders, comparisons and exports are behind a paid gate, the team and
  player pages are not. A team lists only the players with a box score, and one row may be a placeholder ("place
  place", Oakland Soldiers' 16U: counted as hidden). 175 team names across the 9 lists; the Northern California ones:
  Oakland Soldiers (EYBL 15U, 16U, 17U: 37 named players), Team Lillard (3SSB 17U, on The Passport already with class
  years), NorCal Prep Academy (3SSB 16U, no record in clubs.json) and a one-player "Sacramento Kings" (3SSB 15U). Read:
  the EYBL and UAA lists and the teams of programs with a record, 10 requests.
- **Field hockey** (`pnpm fetch-club-rosters:field-hockey`). No event-wide source: TourneyMachine's festival feed sets
  `ShowTeamRosters` but every `RosterSettings.*PubliclyVisible` flag is false and `AthleteDictionary` is empty (118
  teams, no athletes), and its 2026 NCC and Junior NXC tournaments now redirect to a 404; Cal Cup's Playbook pages
  (`calcup.playbookapi.com/team/<id>/`) give results only, stats behind a sign-in; SportsRecruits' event rosters reach
  coaches through EventBeacon, a college coach's login; USA Field Hockey's festival pages link a guest player list
  that carries parents' emails (not copied) and the Junior NXC teams page lists 51 California names by hometown, by
  no club; the SoCal Field Hockey Federation's `team_players` call answers 401 to its own page; FH College Path lists
  commitments with no school. The clubs' own pages were kept instead: the SportsRecruits players lists
  (`nfhca.sportsrecruits.com/organization/<org>/embed/?type=players&teamid=all`, each team heading linking the team's
  own page, rows "Name, 2028") of SF Hawks, Myto and HTC (its California team only), SF Hawks' Current Players page,
  NorCal Impact's Player Directory, RUSH's Elite Performance Group directory (each profile's graduation year, 21
  profiles) and Lightning's two SportsEngine rosters (its 2025 Fall Season; names only). About 30 requests. MAX Field
  Hockey's California club pages, which give a high school, were mined on 2026-11-16 (§1.1j2) and not re-copied.

- **SportsRecruits club player lists and athlete pages, for a team page's recruiting lines** (volleyball;
  `pnpm fetch-club-recruiting:volleyball`, `data/volleyball/club-recruiting.json`; DESIGN §43.6; read 2026-12-13).
  robots.txt disallows only `/cms` and `/krumo`. `sportsrecruits.com/sitemaps/index.xml` lists a club map
  (`club_map_1.xml`: 2,512 `sportsrecruits.com/organization/<slug>` pages, every sport). A club page is server-drawn:
  its sport, name, sometimes its town, its "Club Website" link, and a few players a team. The whole list is the page
  a club embeds, `my.sportsrecruits.com/organization/<slug>/embed/?type=players&teamid=all`: each team a heading, each
  player a link to `my.sportsrecruits.com/athlete/<id>` whose text is "Name, 2028" (some rows give no class) and a
  line of positions. An athlete page's body is drawn in the browser; its `<meta name="description">` is served:
  "Watch Ada's recruiting video • 2028 • Setter • Example Volleyball • San Jose, CA", opening "Review Ada's academic
  and athletic recruiting information" for a profile with no video, with a "Committed to <college>" part once she
  has committed. A club's `/committed/<slug>` page loads its list by script and was not read. What was read: the 687
  club pages whose address looked like a volleyball club's (once each, about a second apart, a plain browser's client
  name; no 403 or 429), then the five lists that are an NCVA club's and, twice, the profiles of their players on the
  league rosters (262 a run). Kept: a name, a class, a profile address and a college. Of the 63 clubs with a record,
  five have a list that names their league players (Academy, City Beach, Lakas, Marin, SF Elite's girls list).

### 1.18 NCVA CLUB LEAGUE PLAY — TM2Sign's public schedule, results and standings

The calls, paging and row shapes are `src/ingest/sources/tm2sign/`. Its events list is transcribed by hand into the
volleyball club calendar. The 2026 league was read whole by `pnpm fetch-ncva` on 2026-12-12; the 2027 league is read twice
a day by `update-data-ncva.yml` (item 8).

Probed 2026-12-05, one request at a time about a second apart, no login, no CAPTCHA or checkpoint got round. The
question: once the high school volleyball season is over, is there enough public data to follow Northern California
girls club volleyball through its season, as `/festival` follows a field hockey event (§1.16)? Answer: yes, for the
NCVA's own events; no schedule or result is fetched yet; the 2026-27 calendar below is kept by hand in
`data/volleyball/club-events.json` ([Club calendar](../club-calendar.md#the-club-calendar)). §1.17's roster fetch uses the same API, since
2026-12-06 through the module below. Probed again on 2026-12-06
(about 160 requests in two passes, the same way), which settled the questions marked "2026-12-06" below; the plan
built on this is [Club volleyball on the volleyball build](../design/club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06). A third pass that day (30
requests to check each call's shape, 18 for the captures and 5 more to settle the `Unavailable` label (the
Premier League's match pages 4, 5, 26 and 30 and match 824778 again), under a generic client name) built
`src/ingest/sources/tm2sign/normalize.ts`: the address of every call below, how a list is paged, and a pure `normalize` of their
rows, tested over trimmed captures in `tests/fixtures/tm2sign/` (`tests/ingest/sources/tm2sign/`) and held out of the pages
and of the Worker's entry by `tests/architecture/build-only-boundary.test.ts`. No script read an event with it then, and no event
had been read whole: the rows' types came from the pages the captures were cut from. That pass corrected the
bullets marked "corrected" below. On 2026-12-12 `pnpm fetch-ncva` read event 2136 whole ("The whole read", below),
which settled the bullets marked "2026-12-12".

- **Where.** The NCVA (USA Volleyball's Northern California region) runs its leagues and tournaments on TM2Sign
  (company 11). robots.txt disallows `/app/event/`, `/app/events/`, `/app/admin/`, `/app/company/` and `/app/club/`,
  not `/api/public/`. The calls below were found in the TM2Sign app's own bundle (`/app/js/app.<hash>.js` and its
  chunks: its results views are `results.courtGrid`, `results.poolBracket`, `results.leagueStandings`,
  `results.finalFinishes` and `results.team`) and then requested directly. curl needs `-g` for the brackets.
- **The 2026-27 calendar** (`api/public/events?filter[company_id]=11&limit=100&page=N`, two pages, 2026-12-05). Girls:
  the 2027 Girls Power League (event 2585, Jan 9 – May 23, 2027: Jan 9–10, 23–24, 30–31, Feb 6–7, 20–21, 27–28,
  Mar 6–7, 13–14, 20–21, 27–28, Apr 3–4, May 1–2, 15–16, 22–23, of which the NCVA's own schedule has 22: no age group
  plays on Mar 27–28, Apr 3–4 or May 15–16), the Golden State Challenge (2578, Jan 16–18),
  the Premier League (2587, Jan 23 – May 23), Presidents Day (2589, Feb 13–15), March Madness (2588, Mar 6–7), the
  Bid Tournament (2586, May 8–9) and the Sunset Cup (2579, May 29–31). Boys: the Boys Far Western National Qualifier
  (2583, Dec 12–13, 2026, Capital Sports Center, McClellan). The Power League's listed venues include the San Jose
  and Santa Clara convention centers and San Mateo Event Center; the Premier League's, Sporthouse and LEMO U in
  Redwood City. The Girls Far Western National Qualifier (Reno-Sparks Convention Center, Apr 9–11, 16–18 and 23–25,
  2027; registration deadline Feb 1) is on ncva.com's calendar (`ncva.com/national-qualifiers`, `ncva.com/girls-far-western`) and was
  not found in the TM2Sign list. The NCVA says dates and sites can change. 2026-12-06: last season's qualifiers were
  TM2Sign events (the Girls Far Western's three weeks, 2169, 2170 and 2171, Apr 10 – 26, 2026; the Sierra National
  Qualifier, 2149), as were its one-off tournaments (California Kickstart 2146, California Kickoff 2139, Presidents
  Day 2147, March Madness 2150, Golden State Classic 2148, Sunset Cup 2533) and its Premier League (2164, Jan 11 –
  May 17, 2026), so the 2027 Far Western will probably be listed nearer its date.
  2026-12-31, read again for the calendar file: ncva.com has new addresses. Each event's page is at its name
  (`/golden-state-challenge`, `/presidents-day`, `/sierra-national-qualifier`, `/march-madness`, `/girls-far-western`,
  `/ncva-bid-tournament`, `/sunset-cup`), the leagues' at `/girls-power-league` and `/girls-premier-league`, and the
  lists at `/special-events` and `/national-qualifiers`. The numbered addresses (`/events/1169` and the like) and
  `/events` still answer 200, with a page that has no event on it, so a status check does not catch them. No date had
  moved. The Power League's sites are posted; the Premier League's are not, and its page and TM2Sign still differ on
  its days from late March.
  2026-12-06, read again for the calendar file (the two list pages, events 2580 to 2582 and 2584, and ncva.com's
  calendar and each event's page, one request at a time; `data/volleyball/club-events.json`):
  - The Girls Far Western is on TM2Sign already, as three events the company list leaves out (2580, 2581 and 2582,
    its three weekends, each answering at `api/public/events/<id>`), with registration on OttoEvent, so "will
    probably be listed nearer its date" may not hold: an event can exist and be missing from the list. The Girls 18s
    Sierra National Qualifier (2584, Feb 26–28, 2027, SAFE Credit Union Convention Center, Sacramento) exists the
    same way. It was first left out of the calendar file, not being on the plan's list of events, and was added on
    the owner's decision the same day ([Decided](../design/club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06), events). Its registration is on OttoEvent until
    Dec 14, so TM2Sign held one team for it that day. Last season's (2149, the 2026 No Dinx/NCVA Sierra National
    Qualifier, Feb 28 – Mar 2, 2026, results public), read whole for its teams the same day: 117 teams, 112 18s
    and 5 17s; 62 Northern California codes and 55 of other regions; 43 codes also in the 2026 Power League, all
    under the same name; 30 teams of 20 clubs with a record in the local areas, found through those codes. Its
    rows are thinner than the league's: 61 of the 62 Northern California rows have an empty `club_name`, and 116
    of 117 a null `region` and `state`, so a team's club comes from its code's Power League row, and a team that
    played no league has none.
  - The Premier League's days differ between ncva.com and TM2Sign from late March: the NCVA's page has the third
    league day on Apr 10, 17 or 18 for three of the four age groups and Region Championships on May 15–16 in
    Sacramento; the listing (`event_dates`) has Mar 21, 27 and 28 and May 22–23 instead. The file marks it
    `tentative` and lists no league day.
  - The Power League's listing names nine venues (San Mateo Event Center, Capital Sports Center, SAFE Credit Union
    Convention Center, The Roebbelen Center @ theGrounds, Cal Expo, the San Jose and Santa Clara convention
    centers, UC Davis's University Credit Union Center and RallyHouse); the NCVA's page gives every site as TBA. Its
    28 listed days hold every day of the page's age-group table and six more, Mar 27–28, Apr 3–4 and May 15–16, on
    which no age group plays; the calendar file lists the page's 22 (since 2026-12-24). Region Championships are Mar 20–21 for the 17s, the 18s and the 15s' and 16s' top 36 seeds (the
    page's update of 9/16/26), May 1–2 for the 11s to 14s and May 22–23 for the 15s' and 16s' other seeds.
  - March Madness is one day of play for each team (the 14/13s and 16/15s on Mar 6, the 12/11s and 18/17s on
    Mar 7). "Absolute Facility, Petaluma" is on ncva.com only (Golden State Challenge, March Madness), not in any
    TM2Sign listing.
  - TM2Sign spells Manteca "Mateca" (Courtside Sports, venue 328), and keeps one hall as two venue records more
    than once: the Sacramento convention center as "SAFE Credit Union Convention Center" (184, the Power League)
    and "Sacramento Convention Center" (152, the Bid Tournament), and Capital Sports Center and San Mateo Event
    Center twice each. A table of sites keyed on the venue id would need to fold them.
- **What last season's league holds** (event 2136, the 2026 Girls Power League, Jan 10 – May 10, 2026, finished):
  - `api/public/event-divisions?filter[event_id]=<event>`: 9 age groups ("18 Championship", "17 Championship",
    "16" … "11", "18/17 League"), each with its own dates.
  - `api/public/scheduler-matches?filter[event_id]=<event>`: 8,896 matches, each with its start and end time
    (Unix seconds, `timezone` America/Los_Angeles), court, round, group, pool or bracket, both teams and their seeds,
    the winner and loser, sets won and lost (`position_one_match_set_wins`…) and every set's points
    (`position_one_score_one` … `_five`; 25–10, 25–20 on the first match read), its work team and its officials'
    slots. `&filter[event_division_id]=<id>` narrows it to one age group (alone, without `event_id`, it answers a 302
    to the home page). 2026-12-06: a filter the API does not allow answers 400 with the list of those it does: `id`,
    `event_id`, `event_division_id`, `company_id`, `scheduler_pool_bracket_id`, `pool_bracket_type`, `is_tiebreaker`,
    `team_id`, `not_null` and `date` (so not `scheduler_round_id`). Two were tried with `event_id`:
    `&filter[date]=2026-01-31` gave that day's 412 matches (5 pages), and `&filter[team_id]=<scheduler team id>` one
    team's season, 35 rows over 7 days: the 26 matches it played and the 9 it worked (`work_team_scheduler_team_id`).
    A match also carries `is_locked`, `is_split`, `is_tiebreaker`, `friendly_label` ("16R1G1P1M1": age group, round,
    group, pool, match), `completed_time` and `score_sheet_printed_time`.
  - `api/public/scheduler-pool-brackets?filter[event_id]=<event>`: each pool or bracket, its team count, format,
    scoring method, tiebreak procedure, whether its pool matches are all complete, and where its winner finishes.
  - `api/public/scheduler-groups?filter[event_id]=<event>`: groups within a round ("Seeds 1-18"), with pool and
    bracket team counts (20 to a page: 322 in 17).
  - `api/public/scheduler-rounds?filter[event_division_id]=<id>` (`event_id` alone answers 422): an age group's
    rounds in order ("Qualifier Round A", "Qualifier Round B", "League 1", "League 2", "League 3", "PRL Round 1",
    "PRL Round 2" for the 11s), each with `is_league_standings_round` and `is_result_lookup_public_view_enabled`
    (true on every round read). The 16s (division 10252, 128 teams, 1,522 matches): "Qualifier Round 1" and
    "Qualifier Round 2", "League 1" to "League 3" (the three standings rounds), then "Region Championships Round 1"
    to "Round 3".
  - `api/public/event-divisions/<id>/league-standings`: each team's finish in every round, its league points per
    standings round (300, 450, 600…; not always whole: 441.75 for a sixth place), its total `league_score` and its
    `place`. It names a team by its scheduler team id only.
  - `api/public/scheduler-courts?filter[event_id]=<event>`: 236 courts, each named ("Sporthouse 1") and tied to a
    site (`schedulerCourtLocation`: 24 sites, from San Jose CC South Hall, Santa Clara Convention Center and San Mateo
    Event Center to Sporthouse, LEMO U and Capital Sports Center; `venue_id` was null, so a site's city comes from
    the event's `venues`), with a `livestream_url` field (null on the site read).
  - `api/public/scheduler-teams?filter[event_id]=<event>`: each entry's name, club and USAV code; its age group is
    its `event_division_id`, the row has no field of its own (§1.17).
- **Pagination (corrected 2026-12-06).** With `page=N` (`page=1` included) a list answers a Laravel envelope
  (`current_page`, `data`, `last_page`, `per_page`, `total`, `next_page_url`): matches and the events list 100 to a
  page, `scheduler-teams`, `scheduler-courts`, `scheduler-groups` and `scheduler-pool-brackets` 20 (the 2026 league:
  889 teams in 45 pages, 236 courts in 12, 322 groups in 17, the 16s' 434 pools and brackets in 22, 8,896 matches
  in 89). `limit` had no effect on matches (`limit=1000` still gave 100). With no `page` the answer is a bare array,
  and what it holds differs: `scheduler-matches` stops at its first 100 rows and says nothing, while
  `scheduler-teams` (889 rows, 417 KB) and `scheduler-pool-brackets` (the 16s' 434, the 11s' 100) answer every row;
  "the first 100" as first written here was read on matches only, and §1.17's roster fetch has read each league's
  teams in one such request since 2026-11-27. `event-divisions`, `scheduler-rounds` and `league-standings` are bare
  arrays, never paged. The envelope's `next_page_url`, `first_page_url`, `last_page_url` and `path` drop the filters
  (`…/scheduler-matches?page=2`), so following one would read the unfiltered table. A page past the last answers 200
  with an empty `data`. Pages filtered by event or age group come in id order, `filter[date]`'s in start-time order,
  and the date is the Pacific day. `src/ingest/sources/tm2sign/` builds each page's address from the filters, reads
  `page=1` to `last_page`, and refuses a read whose rows are not the `total` the source counts, whose count moved
  between pages, that meets a row id twice (a list that shifted between two pages), or that runs past 500 pages. A whole season is 89 match pages, and the other lists come 20 to a
  page (45 pages of teams, 12 of courts, 17 of groups, the pools and brackets likewise: 22 for the 16s alone) unless
  a list is read with no `page`, which teams and pools and brackets answer whole; with two calls an age group for
  its rounds and standings that is some hundreds of requests at one a second, not the two minutes first written
  here. 2026-12-12: 252 requests in 252 seconds for the 14s to 18s, 286 in 286 for the 13s to 18s ("The whole read"). One league day is 5 match pages with `filter[date]`, so a refresh on
  a day of play is under ten requests, not the whole season.
- **The 2027 league on 2026-12-05.** 843 teams are registered (10s through 18s, by their USAV codes; §1.17 read the 594 of 14s
  through 18s on 2026-11-27), but its age groups, rounds and matches are not yet public (`event-divisions` and
  `scheduler-matches` answer `[]`). The 2026 league's schedule was in place well before its Jan 10 start (its pools
  were created in September 2025), so the 2027 one should appear before Jan 9; until then a fetcher can only be
  built and tested on event 2136. 2026-12-06: the 16s' first pools were created on 2026-01-26, the Monday before
  their first day (Jan 31), and the courts in September 2025, so a round's pools may appear only days before it is
  played. The 2027 league was still empty, though each `scheduler-teams` row already names an `event_division_id`
  (12192, 12193, …).
- **The switch that says results are public (2026-12-06).** `api/public/events/<id>` gives the event's
  `schedulerEventProfile.is_result_lookup_public_view_enabled`: `true` for the finished 2026 league (2136), `false`
  for the 2027 league (2585) on 2026-12-06. Each round has a flag of the same name. A fetcher should publish an
  event only while its flag is on, and a round only while its own is; when the 2027 flag turns on is when the site
  can go live. The events list does not carry the profile (corrected 2026-12-06: a list row has no
  `schedulerEventProfile` key at all), so it is one request per event. `events/<id>` carries no `venues`, so a
  site's city can come only from the list's `venues`.
- **The registration list (2026-12-06).** `api/public/team-registrations?filter[event_id]=2585` answers every
  registration in one array (844 rows, 1.2 MB; other names tried, `event-registrations`, `clubs` and
  `events/<id>/teams`, are 404). Each row has `team_meta` (the team's name, `age_group`, `usav_identifier`, rank in
  its club) and `club_meta`: the club's name, alias, USAV club code, website where it gave one, and its registered
  address with city, zip and coordinates. It also holds a phone number and user ids, which nothing here keeps. The
  registered address is sometimes a mailing address away from where the club plays (Napa Storm's is in El Cerrito,
  Albany Berkeley Volleyball Club's in Hercules). The 844 rows are 120 clubs; [Girls volleyball: recruiting](../research/volleyball.md#girls-volleyball-recruiting),
  has which of them have a record.
- **`is_published` is not the visibility flag.** All 100 matches on the first page carry `is_published: false`, though
  finished, scored and locked (`is_locked: true`), while the event and the round both say results are public (the
  bullet above) and the API serves them to anyone. So it reads as a scoresheet or printing flag, and the event's and
  round's flags are the ones to honour. Not yet done: one look by a person at the NCVA's public results view for
  event 2136, to see that it shows the same set scores (the app's `/app/event/` pages are disallowed to a crawler).
- **What it does not give.** No player statistics: a club roster is a name and a jersey (§1.17), so a club tracker
  has no kills, digs or aces. Out-of-region national qualifiers and national championships are on AES and
  SportWrench, read for the club rating alone (§1.20). No call gives a pool's table (the next bullets).
- **A bracket can be drawn (2026-12-06).** A bracket match names where each side comes from in
  `position_one_tracking_label` and `position_two_tracking_label`: `16R3G1P1-1st` is the first-place finisher of
  round 3, group 1, pool 1, and `16R3G1B1M1*W` (or `*L`) the winner (or loser) of that bracket's match 1. The
  label's first part is the `friendly_label` of the pool or match it points at. A four-team bracket read whole:
  M1 and M2 take the pools' finishers, M3 the two winners and M4 the two losers. A first-round pool match carries
  no label: `null`, or the string `Unavailable` in both seats (the Premier League 2164: 30 of the 100 matches on
  its page 4, ids from 825063, and 824778; `null` on its pages 5 and 26), which points at nothing and which
  `normalize` reads as `null` like the other; corrected 2026-12-06: a later round's pool match carries both when its seats are filled from an
  earlier round (801294, `11R2G1P1M1`: `11R1G1B1M2*W` and `11R1G1P6-2nd`; 48 of the league's first 100 matches).
  697 of the 16s' 1,522 matches are bracket matches.
- **A pool's record comes from its matches (2026-12-06).** `scheduler-pool-brackets/<id>` answers the one record
  (its format, scoring method, tiebreak procedure, whether its matches are complete); `…/<id>/standings` and
  `scheduler-pool-bracket-teams` are 404. So a pool's wins and losses are counted from its matches, and its
  finishing order is the one the source gives: `league-standings` for a standings round, and the bracket labels
  (`…P1-1st`) once the next matches name their teams. No order is worked out from a tiebreak here.
- **Known fault: crossed place labels (2026-12-12).** In the 2026 league's file 48 later seats state a place in a pool
  their team never played, and the stated places of 11 complete pools do not cover them one each: 10 in the 18/17
  League's third round, whose Odd and Even groups' later labels are crossed at the source (`1817R3G1P15`, `P16` and
  `P18` to `P20`, and the same five of `1817R3G2`), and one in the 17 Championship (`17R1G2P5`). The pages treat such a pool's
  places as unstated and print no finish for it, never a partial column (DESIGN §41.3, `placesCover`);
  `tests/data/ncva-club-season-data.test.ts` holds the rule over every committed file.
- **Shapes of the labels (2026-12-12).** Of the file's 9,934 pool and match labels, most are `<age><round>G<group>`
  then `P<n>`, `B<n>` and `M<n>`, but 688 are not: crossovers (`13R1G3X1M1`), one-match brackets lettered
  `BA`/`BB`/`BC` (`1817R4G1BA`), finals `F<n><letter>`, `FIA` and `FIB`, and `C<n>`. A scan for labels reads them
  all by one shape (`LABEL_SHAPE`, src/domain/club-season/bracket.ts).
- **Sets (2026-12-06; corrected 2026-12-06).** No match read had `is_split` true: 235 of the league's, 100 of a
  tournament's and 100 of the Premier League's. No match holds a fourth set: `filter[not_null]=position_one_score_four`
  counts 0 in the league, Presidents Day and the Premier League. The 3-0 results first read here as longer matches
  are three sets all played (`scheduler_scoring_method_id` 2; 1 is best of three): the Premier League's 824778 and
  824779 and the league's 806062 (25-21, 25-19, 25-20), so the league did not end only 2-0 or 2-1 either. An
  unplayed set is `null` and a 0 is a score (801295: 25-0, 25-4); an unplayed match (the Premier League's 818038)
  has null winner, loser, set counts and points. The number of sets is still read from the match, to
  `_score_five`.
- **The tournaments and the Premier League have the league's shape (2026-12-06).** Presidents Day (2147): 7 age
  groups ("18" … "12 + 11s"), 342 teams, 1,292 matches. The Premier League (2164): 15 divisions (regional ones such
  as "14/13 Eagle" and "16/15 Sierra+San Andreas", then four "Championship" ones), 427 teams, 2,911 matches. Both
  give the same match fields, pools and labelled brackets, and both events' public-results flag is on. The Premier
  League's matches all carry `is_published: false` and the tournament's `true`: once more, not the flag to read.
- **What identifies a team (2026-12-06; `scheduler-teams?filter[event_id]=<event>&page=N` read whole for 2136,
  2147 and 2164).**
  - *The row's `id` is one team in one division of one event.* It is the id in a roster's address (§1.17) and in
    every match. The 2026 league has 889 rows: 739 codes (next) and 15 rows with none. 130 codes are on more
    than one row, each with its own id: 128 are 17s and 18s teams with a row in "17 Championship" or "18
    Championship" and one in "18/17 League" (five have three rows), and two are on two rows in their own
    age group. Those two are not alike (2026-12-06; corrected 2026-12-12, the whole list read again): TuoCo
    Elite 13/14 and TuoCo Elite 14s are one code (`G14TUCVBNC`) on two teams, with their own `club_team_id`s and
    rosters of ten players each with no name in common; and Vibe 12's is one code (`G12VVIBE3NC`) and one
    `club_team_id` on two rows under two names ("HERicanes" and "Orinda/JJ"), whose rosters were not read (the 12s
    are outside what is kept), so whether it is one team or two is not known. The five codes with three rows are
    18s teams entered in "18 Championship" twice, first with no `club_team_id` and months later with one (`G18MANGO1NC`:
    rows 254662 and 265229, and 254790 in "18/17 League"): one team each. A third shape is not among the 130:
    Danville 13 Mikey is one team under two codes (`G13DANVB1NC` and `G13DANVC1NC`, a row each in the 13s), one
    `club_team_id`, the same twelve players on both rosters (first written here as one of the two). So a code is
    not always one team even within one division, one team can carry two codes, and a row with no `club_team_id`
    beside a row of its code that has one is the same team entered again.
  - *`alternate_identifier`, the USAV code (`G16RROCK2NC`), is the team within a season*, but for the cases
    in the bullet above. 874 of the league's 889
    rows have one. Of Presidents Day's 342 teams, 170 carry a code that is also in
    the league, 169 of them under the same name (the other is a renamed 11s team). The code starts with the age
    group, so it changes every season.
  - *`club_team_id` is not a team.* 77 league rows have none, and the next season the same id is the club's team
    of the same age group with other players (496 of the 2027 league's registrations reuse an id from 2026: "Red
    Rock 12 Bertha" then, "Red Rock 12 Jenn" now). Nothing should join on it.
  - *The Premier League's teams are other teams.* One of its 218 codes is also in the Power League (under
    another team's name), and 209 of its 427 rows have no code at all. Following it adds teams; it does not add
    matches to a Power League team's season.
  - *A row with no code has nothing else either*: null `region`, `state`, `club_team_id` and
    `event_registration_id` (the Premier League's 271806).
  - `filter[club_team_id]` answers 400, and `filter[alternate_identifier]` without an event "Request is too
    broad".
- **What `src/ingest/sources/tm2sign/normalize.ts` keeps and drops (2026-12-06).** `normalize` gives plain typed rows: an event's id,
  name, days and public flag; an age group's, round's (with its public flag and `is_league_standings_round`),
  group's, pool's or bracket's and court's (with its site) ids, names and order; a team's row id, age group, name,
  club and USAV code; a match's start and end as instants, court, round, group, pool or bracket, both seats (team,
  seeds, tracking label, the placeholder `Unavailable` as none, sets won), every set's points as the match holds them, winner and loser, `is_split`,
  `is_tiebreaker`, `friendly_label` and its work team's id; a team's place, league score and finish in each round.
  `normalizeRoster` gives a roster's players, two names and a jersey number each (§1.17). **Dropped on purpose** (the plan's list): a
  match's four officials' slots, a roster's staff, `is_published` (not the visibility flag, above) and a team's
  `club_team_id` (above; since 2026-12-12 read apart from `normalize`, by `teamClubSlots`, for the event file's one
  rule on a code with two rows in one age group: "The whole read"); no call the module makes returns a phone number, and the registration list, which holds
  one and user ids, is not read. **Not read yet** (no decision drops these; the pull request that needs one adds
  it): a team's `starting_seed_number` and `final_finish_position_number` (both filled on the finished league: row
  245850 has 40 and 46; a tournament with no league standings may give its finishes nowhere else), its `region`,
  `state`, `event_registration_id` and two free-text notes; a match's `is_locked`, `scheduler_scoring_method_id`,
  `_match_set_losses`, its scoresheet fields and every work-team field but the team's id; a player's
  `uniform_number`. A row of another event, a row listed twice, a set with one side's points and a time zone other
  than Pacific fail the read. The captures in `tests/fixtures/tm2sign/` had the officials' slots removed before they
  were committed and hold no roster.
- **The whole read (2026-12-12).** `pnpm fetch-ncva --event power-league --season archive` read event 2136 with the
  site's User-Agent, one request a second, into `data/volleyball/ncva-power-league-2025-26.json` ([Girls volleyball](../sports/volleyball.md#girls-volleyball)). Read three times that day: twice for the 14s to 18s (252 requests in 252 seconds each; the second
  changed no shown fact), then, once the archive was to keep the 13s too (the plan's review of 2026-12-12; [the plan](../design/club-season-plan.md), item 3), for the
  seven age groups of 13s to 18s ("18 Championship", "17 Championship", "16", "15", "14", "13", "18/17 League"):
  286 requests in 286 seconds. The requests: the event and its age groups (2), each kept age group's rounds and
  standings (14), the event's groups, courts and teams 20 to a page (17, 12 and 45), and each kept age group's pools
  and brackets 20 to a page (115) and matches 100 to a page (81). The file: 3,497,677 B, 348,719 B gzip -9, one
  record a line; 44 rounds, 272 groups, 1,186 pools and 1,053 brackets, 201 courts at 23 sites, 654 teams on 787
  rows, 7,695 matches and 778 standings lines. What it settled:
  - *A forfeit is a score.* No field says a match was forfeited; 20 scored matches hold a set at 0, recorded as
    played (826383: 25-0, 25-0; 833741: 19-25, 0-25). The file keeps them as scored, as the source does.
  - *A withdrawn team is a row with no match.* No field says a team withdrew. 9 kept rows play no match: the five
    re-entered 18s rows below, Danville 13 Mikey's second code (258110, below), Butte Elite 17U (247788), Cloud
    17's team Casey (254950, 18/17 League, no `club_team_id`) and Vibe 15's-5 (256831, no code). They stay in the
    file as teams, or rows of teams, with no matches.
  - *An unplayed match is seated with no result.* 6 matches are not scored, all Region Championship bracket
    matches on May 10, four of the 14s (907100, 907581, 907583, 908186) and two of the 13s (907063, 908189): both
    seats filled, no `completed_time`, not locked. Every other match of the seven age groups is scored. 14 matches
    are one set (`scheduler_scoring_method_id` 4 on 13 of them, 3 on one); 4,926 are two sets and 2,749 three. No
    match is split or a tiebreaker.
  - *An age group's `division_dates` are not its days.* 993 matches of the 13s, 14s, 15s and 16s (99, 314, 300 and
    280) start on a day their age group's list leaves out, so the file checks a match's Pacific day against the
    event's days only.
  - *A work team can be of another age group.* 908167 (14s) is worked by a 13s row (249271). With the 13s kept it
    is a team of the file; the file still keeps a work team's row id where it holds no such team (a current entry,
    14s to 18s).
  - *A row's club name can differ from its code's other rows'* (`G17ALLST1NC`: All Set and All Set Juniors), so
    the file keeps each row's club, the team showing its first row's and taking the record any row's maps to.
  - *One code on two rows of one age group* (the bullet "What identifies a team"): the file's rule is that the two
    rows are two teams only when both carry a `club_team_id` and the two differ (`G14TUCVBNC`'s 257024 and 257026,
    each a team of its own, `power-league-<row id>`); otherwise one team carries both rows. The five 18s
    teams entered twice in "18 Championship" (`G18MANGO1NC`, `G18SFJRS1NC`, `G18ENSPR1NC`, `G18SPARK1NC`,
    `G18SACVC1NC`; an early row with no `club_team_id`, a later one with one, and a third row in "18/17 League")
    are one team each with all three rows; their matches name the early rows (254662, 254664, 254679, 254686,
    254689), the later rows none. Danville 13 Mikey (258001 `G13DANVB1NC` and 258110 `G13DANVC1NC`, one
    `club_team_id`, both in the 13s) is two teams until a person joins them; the matches name 258001 only. Vibe's
    `G12VVIBE3NC` (one `club_team_id` on two names) is a 12s team, outside the file; read with the 12s it is one
    team. The fetch reports each shape.
  - *A known fault of the source: mistyped set points.* 18 sets on 18 matches have a three-digit side (826408:
    26-24, 23-252, 15-13; the others 151, 158, 161, 225 four times, 251, 252 five times, 253, 256 and 262 three
    times), "25" with a stray digit typed at the source; the highest real side is 37. No played match lacks its
    points. The file keeps each as the source states it (nothing guessed, dropped or rewritten, so a later read
    never "restores" one), and its sets won and winner still agree with its points. The rule
    (`setPointsLegible`, `src/domain/club-season/ncva-event-schema.ts`): a set with a side over 99 is not legible, and the pages (item 5a)
    print no points for such a set; the fetch prints their count and match ids, a note, never a refusal. Sets
    with an unusual margin (28-16, 26-21, 34-36, 37-35, 23-28, 28-17, 28-25) are possible or unprovable and are
    left alone.
  - 50 TM2Sign clubs named by kept rows have no `clubSlugs` entry in `club-rosters.json` (counted over every kept
    row, as the fetch prints them: RAGE VBC 24 rows, OMNI 17, Force Performance 14, …); 422 of the 654 teams carry
    a club record. The 503 `league-roster` citations in `clubs.json` of a row in the roster copy's 2026 league (20
    of them 13s rows) all name a row of a team in the file, and every one's club is that team's record.
- **The 2027 league on 2026-12-12 (item 8).** One request, `api/public/events/2585` at 11:24 UTC, through the fetch in
  dry-run (with a generic User-Agent; nothing written but a scratch capture): `is_result_lookup_public_view_enabled`
  still `false`, and the event record otherwise as on 2026-12-06 (28 `event_dates`, Jan 9 to May 23, 2027,
  `America/Los_Angeles`). The captures of 2026-12-06 hold the rest: age groups `[]`, matches `total` 0, 845 team rows.
  So the fetch stops after its first request (`private`) and writes nothing, and no 2026-27 file is committed.
- **The refresh (2026-12-12, item 8; [The NCVA league refresh](../operations/runbook.md#the-ncva-league-refresh); DESIGN §42).** The registry
  (`src/domain/club-season/ncva-events.ts`) holds the 2027 league as `power-league` `current`, event 2585, 14s to 18s; a current entry may
  have no file, and the loader skips it until it has one. `.github/workflows/update-data-ncva.yml` runs `pnpm
  fetch-ncva` at 13:20 and 07:20 UTC, December to May, until the night read of May 23 (a run starts only before
  2027-05-24T12:00:00Z), on `main` only. With no `--event` the fetch reads the current entries only, so event 2136 is
  never re-read. Every run is a whole-event read: under the flag, two requests and done while no age group is listed
  (the 2026 league's 14s to 18s were 252 requests once listed). What the source sends shapes the run in four ways:
  - *The flag.* While the event's flag has never been on, one request, nothing written (`private`). Once on with no
    14s to 18s age group listed yet (the 2026 league's pools appeared days before each round), nothing written and an
    issue (`no-age-groups`): with no file committed, the fetch stops instead of failing. A flag that was on and is now
    off, for the event or a round, writes the file without those results (exit 3; the workflow decides from the status,
    per event file). If the gate fails on that read, only the withdrawal goes out: the committed file with just those
    results and standings taken out (the read's other changes wait for the next run's gate), committed and pushed even
    when the gate fails on it too, since what the NCVA withdraws must leave the site on the next build (narrowed in the
    second review of item 8). It is held (nothing pushed, the next run reads again) only when it could not be made
    whole, or when a rebase brought in a commit that changed the same event file during the run: the withdrawal alone
    was built from the file as checked out and would undo that change. The issue opens naming the event or round by id. The flag is read as a strict boolean,
    so a failed, empty, cut or unparsable answer fails the read and is never a withdrawal. A round that was never public
    opens no issue; the run's summary lists it.
  - *A change.* The file is written only when a fact of the file changed: its content key (everything but `fetchedAt`,
    so a fact no page shows counts too) differs. A read that changes only the read's time leaves the committed bytes as
    they are and commits nothing, so `fetchedAt` is the time of the last change, not of the last read. A changed file
    is committed only once the gate passes on it: the whole suite and the volleyball Worker with ci's four checks (not
    the typecheck, the lint, smoke or axe). Every file of the 2026-27 season, the first included,
    therefore waits until every 2026-27 citation in `clubs.json` finds a team at the tie's club.
  - *A failure.* A failed or timed-out read (20 minutes) writes nothing, whole or none, and the committed file stays.
    A refusal (a scored match dropped; more matches, team rows or standings lines lost than a live season loses)
    writes nothing until a person reruns it with the matching `--allow-…`.
  - *The source's text.* Team, club and site names from TM2Sign reach the run's summary and the issue only fenced
    (`scripts/refresh/fenced-block.sh`), and never a commit message, which carries counts only; the workflow decides from the
    fetch's `--status` file (ids, outcomes and counts), never from its log. The fetch strips control characters and
    line breaks from every name it logs and prints no workflow command, and the run's log prints every log between
    `::stop-commands::<token>` and `::<token>::` (a random token each time), so no name can act as a workflow command
    (corrected after review). The annotation for a flag turned off is a `::warning` printed after that block, from the
    status: event ids and counts, checked as digits (second review). `runCli`'s `FAILED: <message>` line carries the
    source's text unsanitized; it is safe only because the log is printed inside the stop-commands block and fenced in
    the issue.
- **Not looked at.** One look by a person at the NCVA's public results view for event 2136 (above); the Far
  Western weeks' contents and the Sierra qualifier's matches (only its teams were read, above).
- **What it would take.** Built on 2026-12-06: the source module (above); on 2026-12-12 the event file ("The whole
  read"), the league's age-group and team pages (DESIGN §41) and the league's twice-daily refresh ("The refresh",
  above; DESIGN §42). Not built when this bullet was written (some since, DESIGN §41): pages built like
  `/festival`'s (DESIGN §35): one per age group (pools and brackets for each league day, then the season standings),
  one per team (its matches with set scores and its place after each round), the club pages (`/clubs/<slug>`) linking
  their teams through §1.17's `clubSlugs`, and the schedule by day, court site and time. Refreshed twice a day, as the
  high school seasons are, and every 10 to 15 minutes only on a one-off tournament's days, like the festival
  workflows (owner, 2026-12-06). The plan, with its requirements and
  the owner's decisions (all taken on 2026-12-06), is [Club volleyball on the volleyball build](../design/club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06).

### 1.20 CLUB VOLLEYBALL'S RESULTS — for the club rating

Read 2026-12-24 for the volleyball club rating ([DESIGN §77](../design/volleyball-rating.md)): every set score of 191 events, 167,005 finished
girls' matches, December 2022 to December 2026, one file an event in `data/volleyball/ranking-results/`. No login anywhere, one
request a second, and no player, coach or official asked for or kept. No page prints any of it.

`pnpm fetch-volleyball-results` reads the first three sources by hand; nothing is scheduled. It carries the contact address of the
other fetches (`SCVAL_CONTACT`). The files of 2026-12-24 were built by the same readers from answers saved beforehand.

| Source | Events | Matches | What it holds |
|---|---|---|---|
| **TM2Sign** (§1.18's API) | 66 | 84,516 | the NCVA's leagues and tournaments (companies 11 and 35), the JVA West Coast Cup of 2024 and 2025 (54), northern Nevada's (10), Hawaii's (8) |
| **SportWrench** (`eventslegacy.ottoevent.ai/api/esw`) | 24 | 53,279 | the Las Vegas Classic, Red Rock Rave, the Pacific Northwest Qualifier, whole |
| **AES** (`results.advancedeventsystems.com`) | 94 | 27,819 | USA Volleyball's and AAU's nationals, the other qualifiers, and the WCVBA's leagues and jamborees |
| **vbschedule.com** | 7 | 1,391 | Lake Tahoe, Silver State and "In it to Win it"; no team codes; read once by hand, no reader kept |

- **The WCVBA is a second Northern California circuit.** Its leagues, jamborees and finals are on AES and not at the NCVA: 1,186 of the
  region's team codes played at AES in 2025-26, and 437 of the 627 in the NCVA's Power League were among them.
- **TM2Sign.** A company is an organizer, and the NCVA is two: the California Kickoff, Kickstart and Bay View Classic of 2024 and 2025
  are company 35's, so a list of company 11 misses them. An event or a round whose results are switched off is left
  out: the two January 2026 non-league days (2415, 2416), the 2026 Bay View Classic (2156), and all but the last weekend of the northern Nevada
  league's 2024 and 2025 seasons.
- **SportWrench.** `/api/esw/<key>` is the event, then `/divisions`, `/<key>/divisions/<id>/standings` (teams, with codes) and each day's
  matches. A match's `scores` print **the winner's points first** (one match of 2025 does not, and its tally in front, `0-1`, says so). Against the site's own standings, 23 of the 24 events agree for all but a
  few teams; the third week of 2024's Pacific Northwest Qualifier has 17 first-round scores missing at the source.
- **AES.** `/odata/<key>/standings(dId=null,cId=null,tIds=[])` is every team of an event with its code in one answer. A division's
  `/playdays`, `/brackets/<day>`, `/pools/<day>` and `/poolsheet/<id>` give its matches, and
  `/team/<id>/schedule/past` one team's. Traps:
  - The event list (`/odata/events/scheduler`) is answered from a cache that ignores the query: a filter or a page can return
    another query's rows. Ask once for the whole list and check its count.
  - A code there is a place in a club, and its team id follows the code from year to year.
  - A December jamboree's match is two sets and can end level; it is kept as level.
  - A division with three or more of the region's teams is read by its brackets and the pools they played in; one with fewer by those teams'
    schedules (`partial` in the file). 25 local tournaments of 2025-26 were read by their brackets and only the
    pool sheets that decided something.
- **Not captured, and at AES**: the WCVBA's 2023-24 and 2024-25 seasons (some 40 events; the largest are the 2025 Power League, Winter Classic and
  Presidents Day Showdown), the 2024 Junior Nationals, and the smaller shares of out-of-region events with one to five of the region's teams.
- **Looked at and left**: Volleyball Life, Exposure and whichcourt.com, whose robots.txt names Claude's agents; TourneyMachine, which has no girls'
  club volleyball here; and the team rankings of AES, OTTO and USA Volleyball, which were read to compare ours with and are not kept.

**Coming, by its number at the source.** TM2Sign: Redwood Rumble 2634 (Jan 2, 2027), Power League 2585 (Jan 9), Golden State Challenge 2578
(Jan 16), Premier League 2587 (Jan 23), northern Nevada's league 2746 (Jan 30), Presidents Day 2589 (Feb 13), March Madness 2588 (Mar 6),
Capital City Clash 2633 (Apr 3), Bid Tournament 2586 (May 8), Sunset Cup 2579 (May 29). SportWrench: Las Vegas Classic 27232 (Feb 26),
Red Rock Rave 27235 to 27237 (Mar 5, Apr 16, Apr 23), Pacific Northwest Qualifier 270685 to 270687 (Mar 5, Mar 27, Apr 2), West Coast Cup 27514
(May 29). The WCVBA's are on AES.

### 1.21 THE CLUBS' LOGOS — the clubs' websites, directories and Instagram

Kept in `data/field-hockey/club-logos.json`; the tiles drawn from it are in `public/club-logos/` (DESIGN §80).

Read on 2026-12-28, at the owner's request, from the websites that `data/field-hockey/clubs.json` and
`data/field-hockey/national-clubs.json` give for the clubs: 214 of them, each asked for its `robots.txt` first and then for its front page.
Each image a page calls its logo, its icon or its sharing picture was looked at, and one chosen by hand: the club's mark, the sharpest copy, never a
photograph, a sponsor's or a league's. Nothing refreshes them.

**The second round, the same day**, added 49, at the owner's request for more. 135 clubs had one after the first and 184 have one now. Each was looked at
before it was kept:

- **USA Field Hockey's club finder, 30.** Its entries have an `img_url`, a logo the club put there itself. All 313 clubs were read in four requests
  (`usafieldhockey.sport80.com/api/public/widget/data/new/1?p=<0 to 3>&i=100&s=&l=&d=`): 148 have a logo and 141 an Instagram handle (§1.10). They were matched
  by name and state, then by eye. NorCal Impact, Lightning and the Huntington Beach Surfers are the ones in California.
- **Instagram, 12**: the profile's picture, where it is the club's logo (Fly FHC, LA Tigers, H2O, Jersey Intensity). The owner had profiles opened again
  that day ([legal.md](../legal.md#what-we-do)). Four clubs' pictures are photographs of players, and were not used.
- **SportsRecruits, 4 lines for 3 clubs**: Rise, Hartford Havoc, and HTC's, for its Connecticut and its California page.
- **Their own websites, 3**: Viper's and Coastal Clash's, which did not answer or refused in the first round, and Bison's, whose `robots.txt` names only
  crawlers. Coastal Clash's asks some visits for a browser check, so its art is kept as a file.

**What gave none**, by the word the file's `without` list has for it (38):

- `robots` (11): `robots.txt` names Claude-User, the agent for a person's own request, under `Disallow: /`, so the website was not read. All 11 are
  SportsEngine sites, which share one such file. Stryker's is the one in California.
- `refused` (4): the site answered 403 or a check for a browser, and was left alone.
- `unreachable` (2): no answer. Rush's certificate has run out.
- `social-only` (5): the club's one page is on a social network, which asked for a sign-in or was not read.
- `too-wide` (11): the logo is a line of words more than three times as wide as it is high.
- `not-its-own` (1): the only logo there is another organization's.
- `none-found` (4): no logo on the page, or only the one its website builder gives every site.

A club in neither list has no website on record and no logo found elsewhere. Excelsior's was left out: the finder's Excelsior Hockey Club is entered under
Florida, nothing says it is Jamaica's, and its logo is 68px wide.

**The 20 clubs of §1.16q, 2027-01-01**: 18 logos from their own websites, which makes 202. NC TarDevils' site shows none, and Vermont's is a line of words
3.1 times as wide as it is high (`too-wide`).

**Kept as files** in `scripts/season/club-logo-sources/` (27), for want of an address to read them at again: Google Sites gives an image a new address
on each visit, Instagram's addresses expire, and the rest are in the file's notes. MAX Field Hockey's club directory (§1.16o) has no logos.

**Whose they are.** A logo is its club's, and may be a trademark. It is shown small, beside the club's name, to say which club is meant, and is changed or
taken down when the club asks ([legal.md](../legal.md)).

### 1.22 COLLEGE RESULTS — the NCAA's scoreboard, and where each school is

Read 2027-01-02 for `/college-rankings` (DESIGN §83): every NCAA field hockey game of the six falls from 2021 to 2026, in all three divisions. Kept in
`data/field-hockey/college-results/<season>.json`, a line a school and a line a game. Run by hand, one request at a time, a second apart; no job reads it.

- **The scoreboard**: https://www.ncaa.com/scoreboard/fieldhockey fills itself from `https://sdataprod.ncaa.com`, a query registered under a hash
  (`GetContests_web`, `sportCode` `WFH`), one division and one day at a time. `src/ingest/sources/ncaa.ts` has the address and how it answers. ncaa.com's
  `robots.txt` has one rule set, for every agent, and keeps nothing out that is read here ([legal.md](../legal.md#6-legal--robots-posture-and-attribution)).
- **To add a season, or the rest of one**: `pnpm fetch-college-results --season 2027 --boards <folder>`, then `pnpm build-college-rating`. It asks for
  August 22 to December 12 in each division, 339 answers, and keeps each in the folder, so that a run that stopped goes on where it was. The last week's are
  not kept, and are asked for anew each time.
- **What a row has**: the schools' ids, short names and conferences, which is home, the score, how it ended, and for a championship game its round. **What it has not**: a
  neutral site, or a forfeit. Semifinals
  and finals of the championships are taken as neutral, though a host has played in 4 of those 54; any other game has the home side the NCAA lists. Of 217 games
  checked against schools' schedules, 9 stored as home games were at a third school's field and 1 had its sides swapped.
- **A shootout** is stored as a win by one goal, and marked in `currentPeriod` ("FINAL/SO") alone: `finalMessage` says "FINAL". 314 games have the mark here, two of them by hand. On the schedules of schools that say so themselves, all 11 of 2021 to 2023 looked at
  have it. **2024's begin on October 6**: until then a shootout is among the games said to have ended in double overtime, and nothing tells them apart. Other Septembers have 7 to 32.
- **The boards list a school under the division and the conference it is in today**, whatever the season asked for (New Haven, in D-II until 2024, is on the
  D-I board for 2021). So its division is taken from its opponents, most of whom have not moved ([DESIGN §83.4](../design/college-rankings.md#834-what-the-scoreboard-got-wrong-and-how-it-showed)),
  and its conference is right for the latest season alone. A game between two divisions is on both boards and counts once.
- **Put right by hand** (`data/field-hockey/college-corrections.json`, 59 games, each with the page that says so, nearly always a school's schedule): 57 that were played and have no score
  on the boards, one on another day, one with its sides swapped. The reader puts each in place of the board's row, and stops on one that fits no row. Four more were played and are not in: no page of theirs could
  be read by a program (Longwood and Miami of Ohio, Harvard and Yale, and Saint Joseph and Regis on 2022-10-07, Bridgewater State and Anna Maria on 2024-09-25).
- **Left out**, and printed by the reader: games with no score (postponed, cancelled, or not yet put right), and a playoff game's second listing, under another id and with its
  sides swapped. Games against schools outside the three divisions are not on the boards.
- **The NCAA's statistics site** (`stats.ncaa.org`) answers 403 to a program, and is not read.
- **Names and places** (`data/field-hockey/college-schools.json`, 280 schools): the town and the coordinates are the Department of Education's (IPEDS, the
  directory `HD2024`, https://nces.ed.gov/ipeds/datacenter/data/HD2024.zip). Bloomsburg, Lock Haven, Mansfield and Castleton are parts of larger
  universities in it now, and are from `HD2021`. Two teams play away from the address their university gives, Pace's in Pleasantville, N.Y., and Southern
  Maine's in Gorham, and take the town's point from the Census Bureau's Gazetteer (§1.16p). Matched by name, then each one checked by eye. Nothing refreshes it: when a new season has a school
  the file does not, the build stops and names it. `tests/data/college-rankings-file.test.ts` holds the rest.

