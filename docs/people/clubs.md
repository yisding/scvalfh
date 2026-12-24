# Clubs

`data/field-hockey/clubs.json` holds the youth field hockey clubs around the 43 schools swept on 2026-10-03, plus any other club a
rostered player is tied to, plus three clubs met near the EAL teams' schools on 2026-10-04 (D-City in Davis and
Roseville FHC, in the Sacramento area, and Chico Hotshots, in the North State; neither area was searched for every
club), plus the twelve clubs around the 53 Southern California teams' schools swept on 2026-10-06, and the ties themselves: which players on the tracked varsity rosters
a public page ties to which club (`memberships`, filed by person since 2026-11-26: the player index finds the
person's row this season, and the loader serves the tie as that row's `affiliation`, or its `jvAffiliation` or
`listedAffiliation`). A club record has its name and the shorter name the site shows, city, region,
website, founding year, one factual sentence, the teams and programs it lists (each with the page
it was read from), its own public roster pages and its sources. It names no individual: no
coaches, no directors. An affiliation has the club team when a source gives one, a `status`
(`current`, `past` or `unknown`) with the date or season the source gives (`asOf`), a
`confidence` (`high` or `medium`), and its sources: URL, kind, a verbatim quote of at most 300
characters, and the school, class year and date the page states. `basis` says, for maintainers,
what the match rests on.

The rules:
- **The linking rule is the recruiting-profile rule** (see [Rosters](rosters.md#rosters)): a public page must name the
  player and a field hockey club, and either name the player's high school, or give a class year
  that agrees with the roster grade together with a location in the school's half of the state,
  Northern or Southern California ("CA", or a hometown with no state, is not enough). A name alone
  never makes a match, and a class year that disagrees rules one out. A nickname or given-name
  form of the roster's first name counts when the page otherwise meets the rule and something
  beyond the name backs it (a second page, the player's own page naming the same club, or a club
  she is already tied to); such a match is medium confidence unless a page names the school
  (revised 2026-10-06; before, a nickname counted only on a page naming the school). Lacrosse, soccer and ice
  hockey clubs do not count.
- **Only players already on the tracked varsity rosters are named** (rows the overlay marks JV
  are out), each under the roster's own spelling. A club's own roster lists many more players; the
  club's page links that roster instead of naming them.
- **Quotes and bases are kept, never rendered.** A page shows each source as a link labelled by
  its kind and host ("SportsRecruits profile", "club roster", "Gilroy Dispatch").
  `pnpm assert:copy` fails the build if any built page shows a basis, a quote fragment, or an
  excerpt of one whose text is not just public names (`affiliationLeaks` in `scripts/checks/lib/copy/private-quotes.ts`,
  with `scripts/checks/lib/public-terms.ts`), because both can name people who are not on the rosters.
- **No social media**: no source or website on Instagram, Facebook, TikTok, X (Twitter), Threads,
  YouTube, Snapchat or LinkedIn, or their short links (`BANNED_HOSTS` in `src/domain/clubs/clubs-schema.ts`),
  and every URL is https. One exception (owner decision, 2026-11-28): a club tie may cite a YouTube video, by the
  video's own address only (`isTieSourceVideo`: `/watch?v=`, `/shorts/`, `youtu.be/`; never the home page or a
  channel), such as a school team's own channel posting a player's highlight video that names
  her club; a club's website or record and a commitment still may not. (Rosters and
  game results have one of their own: a named reporter's post, "Partial lists for field hockey" above.) A club's official Instagram account is linked from its page, but it lives in
  `data/field-hockey/instagram.json`, not here, and is never a source (see [Instagram accounts](../links-and-mascots.md#instagram-accounts)).
- **`unknown` is never called current.** A club a source names without saying whether the player
  is still with it reads "Listed by NCSA, 2025" (the date or season the source gives) on the club
  page and "Listed club" on the roster; a `past` one reads "Earlier".

Checked at load, so a bad file fails `pnpm test` and the build (`src/domain/clubs/clubs-schema.ts`, then the
join in `src/store/clubs/clubs.ts`): club slugs are unique, every affiliation names a club, and
(team, athlete, club) is unique; https only, never social media; at least one source per club and
per affiliation; `asOf` is a date, a month, a year, a season (`2025-26`) or a range (`2015-2018`);
the file's `season` is `data/field-hockey/rosters.json`'s; every affiliation joins a row of that team under the
row's own `fullName`, and the row is not JV; every stated class year agrees with the row's grade
(MaxPreps', else the overlay's, or the grade above it on a row marked `rosterBehind`; a row with no grade has
nothing to check).

Coverage: **28 clubs** (2026-10-07). NorCal: 16 clubs (San Francisco 2, South Bay 7, East Bay 2, Marin 1, the
Sacramento area 2, the North State 1, and HTC, now filed under San Diego, where its California program
trains; none on the Peninsula or the Central Coast, both searched; the Sacramento area and the North
State were not searched for every club); the 2026-10-07 sweep of the rows MaxPreps added since (Marin Academy's,
and Westmont's) found one more tie, Kaylee True to Fly FHC. Southern California (2026-10-06): 12 more clubs (San Diego: RUSH, Coastal Clash, Myto
and the San Marcos Knights; Ventura County: the Ventura County Red Devils and Bulldogs; Los Angeles: West
Coast Riptide and the LA Tigers; Orange County: the Royals, the Huntington Beach Surfers, the SoCal
Strikers and the Orange County Field Hockey Club; none found in the Inland Empire, all five areas
searched). One tie (Abigail Karlander, Torrey Pines, to RUSH) rests on the revised nickname rule: both pages say "Abby".
"Rush Devils" is a joint squad of RUSH and VCRD players, so a page that names only "Rush Devils"
ties a player to neither club. The schools of the six EAL teams were swept on 2026-10-04 with the same rule,
which tied players at Davis and Pleasant Valley: Davis players to NorCal Impact (current, the NFHCA's
2026-08-27 watchlist) and to D-City (`unknown` from the 2025 watchlist, which the 2026 one
contradicts, and `past` from a player's own NCSA profile), and Pleasant Valley players to
Chico Hotshots (current, from the club-teams block of their own MaxPreps career pages). The sweep also
added three club records for clubs it met: D-City (Davis), Roseville FHC and Chico Hotshots. On
2026-10-05 every linked recruiting profile was re-read for the clubs it lists (SportsRecruits pages in a
browser, since their club block is rendered by script, and NCSA pages), which added ties for
players whose own profile lists a club the file did not tie them to, all to clubs already in the file.
Two pages are cited under two URLs each: Stick Together's 2025 all-league page with and without its trailing
slash, and Gabrielle Moll's MaxPreps career page under two name slugs. A club with no tied player has a page
with an empty state.

**It is research, not a script.** Like the roster overlay, it was gathered by hand from club
directories, the clubs' own sites, recruiting profiles, MaxPreps career pages, the NFHCA's high
school watchlists, MAX Field Hockey's club pages and local news. Every tie of the 2026-10-03 sweep
was checked twice that day: a checker re-opened each source, then an independent refuter tried to
break the match. The ties the 2026-10-04 EAL sweep added were each confirmed by two
independent checks that re-opened their sources, and so were the ties of the 2026-10-05
recruiting-profile pass (the pass itself, then an independent refuter), the ties of the 2026-10-06
Southern California sweep (a checker, then an independent refuter; only ties both kept) and its twelve
club records (each re-read from the club's own site).
Nothing refreshes it, and re-running it is research. Recall is partial: see `docs/DATA-SOURCES.md`
§1.1j2 for the sources, the gotchas and the count by school.

**When a roster refetch breaks it.** If `pnpm fetch-rosters` drops or respells a tied player's row, or the
overlay marks that row JV, the tie is roster drift (`src/domain/players/roster-drift.ts`): `src/store/clubs/clubs.ts` leaves
it out of what the site shows and reports it as `clubs: <team> / <player> (<club>): <what>`, so one departed
player never holds back a refresh's other roster changes. `pnpm roster-drift` lists the drift of every curated
file; the refreshes turn each line into a warning on the run page, and CI fails a pull request only for drift on
records the pull request itself added or edited. A player index of another season than the rosters' still
throws at import (rebuild the registry). Re-check a drifting membership's sources, then edit or drop it by hand.
Never prune it automatically. A membership names the player by her registry id (see [The player registry](registry.md#the-player-registry)),
which does not change with the season: a rollover needs no re-keying, and a person on no row this season keeps
her ties, shown nowhere.

`src/store/clubs/clubs.ts` is the read API: `getClubs()` and `getClubSlugs()` in display order (region, then
most tied players, then name), `getClub(slug)`, `getClubAffiliations(slug)`,
`getTeamClubAffiliations(team)` and `getPlayerClubs(team, athleteId)` (current, then listed, then
earlier). `src/site/features/clubs/club-view.ts` builds every view and chooses every word the pages say
about a tie. The gates know the pages: `assert:prerender` and `assert-vinext-prerender.ts` expect
`clubs/<slug>` for exactly the file's slugs, `smoke-server.sh` counts them in the sitemap and
expects `/clubs/nope` to be a 404, and `a11y-axe.mjs` checks `/clubs`, the first club page and the
first club page with no tied player.
