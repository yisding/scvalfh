# The club calendar

Two builds have a club calendar (`HAS_CLUB_CALENDAR`), each from its own file: field hockey's
`data/field-hockey/club-events.json` and, since 2026-12-06, volleyball's `data/volleyball/club-events.json` (below).
The loader (`src/store/clubs/club-events.ts`) folds the build's literal, so each file stays out of every other Worker.
`data/field-hockey/club-events.json` holds the club tournaments, play days, leagues, pickup sessions and national
events that Northern California club teams play in, for `/club-calendar` (DESIGN §34), the "Leagues and play days"
section of each club page, and the tournaments ahead on `/tournaments` and on each club's page (DESIGN
§74.3, §74.6, §75.1). It is research by hand, read on 2026-11-13 from
the organizers' own pages and the 15 Northern California clubs' event and schedule pages, each quote
then re-checked against its page (again on 2026-11-29, 2026-12-12 and 2026-12-31, its `capturedAt`); nothing refreshes it
(`docs/DATA-SOURCES.md` §1.9).

An event has an id (its anchor), its name and organizer, the host club and the clubs whose own pages,
or the event's own schedule, list it (each a slug in `data/field-hockey/clubs.json`; in `national`, by its slug in `national-clubs.json`, one with its page at
`/national-clubs`, for that page's Next), its kind and who plays, its dates and how sure they are
(`confirmed` from the organizer, `tentative` when only a club's page or a save-the-date gives them,
`expected` when it recurs with no dates posted: then no dates at all, when it usually runs and when it
was last held), where, a sentence, the event page, the fixtures and results page and the
registration page, and its sources (a page and what it is, and a verbatim quote kept for maintainers
and never rendered). `resources` are the standing pages where club fixtures are posted.

Checked at load (`src/domain/clubs/club-events-schema.ts`, then `src/store/clubs/club-events.ts`): unique ids;
https only and never social media (the clubs file's banned hosts); at least one source per event; an
end on or after the start, league days in order and inside the dates; an expected event with no dates
and a "usually" line; and every club slug in the build's `clubs.json`. That each `national` slug has a page at
`/national-clubs` is checked by `tests/data/club-events-file.test.ts`. A bad file fails `pnpm test` and the
build.

Coverage on 2026-11-13: **34 events** (1 under way, 16 coming up, 11 with no dates posted, 6 already
over). Re-checked on 2026-11-29 (`capturedAt` moved to that day), which added links and one event: the
2026 National Hockey Festival's schedule and results (TourneyMachine), the Region 11 Nexus registration
page, the UC Davis 11v11's own tournament page, the 2027 4Goals Challenge's registration page (which
gives the year, so its dates are now `confirmed`), Cal Cup's notice that the tournament is on hold while
it looks for a venue, and Cal's Tiny Tourney, a 6v6 play day for U8 to U12 teams at Berkeley with no
2027 date posted. The same day the 2026 editions of the Cal 6s, Stanford 6s, UC Davis 7s and Region 11
Regional Club Championship were added as earlier entries, read from the 2026 schedules of the clubs that
have no 2026-27 schedule of their own (NorCal Impact's tournaments page and Chico Hotshots' TeamLinkt
schedule; Fly FHC's and Roseville FHC's pages list some of them too), so that a club page shows last
season's tournaments when nothing newer is posted. Lightning's and Infinity's spring 2026 lists were
added the same way, with two more earlier entries from Lightning's calendar: the Rippers' spring play
day (Mar 8) and the 2026 Bay Area Hawks Cup (Apr 18). Coverage on 2026-11-29: **41 events** (none
under way, 14 coming up, 12 with no dates posted, 15 already over) and **6 places where fixtures are posted** (the Stick Together community calendar and its feed,
SF Hawks' tournament list, the NCFHA calendar, USA Field Hockey's events calendar and future dates, and
Cal Cup's standings). Coverage on 2026-12-31: **45 events** (2 under way, 14 coming up, 14 with no dates posted, 15 already over) and **6 places where fixtures are posted**.
One was added on 2027-01-01, the Grand Canyon Field Hockey Tournament in Arizona, at the owner's ask: **46 events**, 15 coming up. What is left out, and why, is in the file's `notes`. To refresh it, re-read the
pages its `sources` and `resources` cite (the SF Hawks list and the Stick Together calendar find most
new events), edit the file by hand, move `capturedAt` to the day you read them, and run `pnpm test`.

**Volleyball's file** (2026-12-06) holds the NCVA's girls' events of the 2026-27 club season that the plan lists
([Club volleyball on the volleyball build](design/club-season-plan.md#club-volleyball-on-the-volleyball-build-plan-2026-12-06)): **9 events** (the Girls' Power League with its 22
days, the Premier League, the Golden State Challenge, Presidents Day, the Girls 18s Sierra National Qualifier, March
Madness, the Girls' Far Western National Qualifier with its nine days in Reno, the Bid Tournament and the Sunset Cup) and **5 places** (the NCVA's special events and national
qualifiers pages, its Power League and Premier League pages and its venues page). It was read by hand on 2026-12-06, and again on 2026-12-31, from
TM2Sign's public list of the NCVA's events (`https://tm2sign.com/api/public/events?filter[company_id]=11&limit=100`,
pages 1 and 2, and events 2580 to 2582 and 2584, the Far Western's three weekends and the Sierra qualifier, which
the list leaves out) and from ncva.com's lists and each event's own page, at an address of its name (`ncva.com/sunset-cup`; `docs/DATA-SOURCES.md` §1.18). Its rules, in the file's `notes`: no club is named on an event (`hostClub` null,
`clubs` empty: the NCVA runs them all), so no club page gains a "Tournaments and leagues" section; the NCVA's dates
are `confirmed`, and `tentative` where its page and its TM2Sign listing disagree (the Premier League, whose league
days are then left out); no `tm2sign.com/app/` address is read or linked, and no registration or results page is
linked (each event's NCVA page carries them); the NCVA's boys' events and the beach events are left out. Its rendered words keep to volleyball's copy rule (no
"boys", no tie words, no other sport's name). To refresh it, re-read the NCVA pages it cites, TM2Sign's two list
pages (`...&page=1` and `&page=2`: an event can move between them) and events 2580 to 2582 and 2584, which the list leaves out
(`api/public/events/<id>`), one request at a time, edit it by hand, move `capturedAt`, and run `pnpm test`. An event
reads as coming up until `capturedAt` passes its first day, so re-read it once the Power League starts on Jan 9, 2027.
