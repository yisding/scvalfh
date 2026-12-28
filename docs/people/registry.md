# The player registry

`data/players.json` holds one record per person across all four sports and every season the repository
has seen (4,992 on 2026-11-14, once girls volleyball was added, and 5,044 with its schools' own JV lists): an id that never changes, every spelling of the name, a graduation year, and one *stint* per
team, season, sport and level (varsity, JV or a freshman team), each with what every source said about it
and where the sources disagree. It is internal. No page reads it, and a test fails if anything under
`app/` or `src/site/` imports it. It does name about 770 players of 2025-26 who appear nowhere else in
the repository.
`docs/DATA-SOURCES.md` §1.1 (m) has the rules; `src/ingest/player-registry/registry-schema.ts` is the contract.

```bash
pnpm build-players             # rebuild data/players.json from every sport's files (reads the repo, fetches nothing)
pnpm build-players --review    # also list what is left for a person to decide
pnpm build-players --check     # exit 1 if a build would change a file
pnpm build-players --dry-run   # build and report, write nothing
```

Run it after `pnpm fetch-rosters`, after editing an overlay or a file filed by person, and **before a season
rollover**: a season the registry has seen stays in it once `rosters.json` is overwritten; one it has not seen is
gone with the files. It also writes each player's `playerId` into `data/<sport>/rosters-enrichment.json`, beside the
MaxPreps `athleteId` the record was written against.

**Each player's name is the site's own, part by part (since 2026-12-14).** Every record has `nameParts` — `first`,
`middle`, `last` and `nickname` — and its `name` is the parts without the nickname. No source's spelling is the
name: the parts are read off the fullest spelling the most sources agree on, with the last name a source gives
apart (MaxPreps' rosters, a school's list and a club league's roster give names in parts, kept on each observation
as `lastName`) and the nickname the most sources use, and every spelling a source used stays in `names`
(misspellings included, as kind `spelling`). Where the rule reads a name wrong, give the parts in
`data/player-identity.json` `names` (`"parts": { "first", "middle", "last", "nickname" }`, each but `first`
optional) and run `pnpm build-players`; the first are Pacific Grove's Audrey and Eden Pin Gamecho, last name
`Pin Gamecho` for both (MaxPreps writes "Audrey Pin (Gamecho)"). Every page shows the name as 'First Middle "Nickname" Last', in straight quotes:
the roster lines carry it (`data/<sport>/team-rosters.json` `shownName`), and every page that names a player
reads it from there (`src/store/players/rosters.ts` `shownNameOf`). Joins still go by `name`. The rules are
`src/domain/names/name-parts.ts` and `docs/DESIGN.md` §48.

**An overlay record is about a person, not a MaxPreps row (since 2026-12-05).** A record of
`data/<sport>/rosters-enrichment.json` joins the row its `athleteId` names while MaxPreps still has that row under
the record's `fullName`. When it does not (the coach re-entered the roster under new ids, MaxPreps corrected a
spelling), the record follows its `playerId` to the row the registry reads that person from
(`src/ingest/player-registry/overlay-join.ts`), and is read as before. A refresh therefore loses a record only when its person is
on no row of the team any more, or the row is now another player's: that is roster drift (`pnpm roster-drift`), as
before. `pnpm build-players` rewrites a followed record's `athleteId` and `fullName` to the row it is on now (a
refresh, which runs `--no-stamp`, leaves the file alone and the record keeps following). A record that joins no
row keeps its `playerId`: who it is about is still true. A new record needs only the `athleteId` and `fullName` of
its row; the build fills in the `playerId`. A record that named a "Player #12" stand-in follows its person only
onto a stand-in or a row MaxPreps now names the same way.

**A MaxPreps career page shows on the row of its career (since 2026-12-12).** A person's MaxPreps career page shows only
on a varsity row one of whose MaxPreps rows is of that career; a page of a career no row lists any more is roster drift
(`src/domain/players/row-profiles.ts` `pagesForRow`). MaxPreps sometimes keeps one player under two careers, one a sport
(Gilroy's Hailey Moncada: field hockey under one, soccer under the other). Her field hockey career page is hers, but no
page of her soccer row, and neither a roster that dropped her nor a link that was never hers, so `pnpm build-players`
leaves it out of the soccer index (`careerOfAnotherSport` in `src/ingest/player-registry/player-index-build.ts`: a
career on one of her rows in another sport and on none in this one) and it is no drift.

**Filed by person (since 2026-11-26).** What is known about a person beyond one roster row is filed under her
registry id, so it follows her from season to season, school to school, squad to squad and sport to sport:

| File | What | Shown on |
|---|---|---|
| `data/player-accounts.json` | her own recruiting pages, every sport's, each with the sports it shows her in and the research rounds that linked it (`linkedBy`) | her home row, in every build she is on |
| `data/<sport>/clubs.json` `memberships` | her ties to that sport's clubs (current, earlier, or not known to be current) | her home row |
| `data/commitments.json` | her college commitment, in any sport (each build's research round in `rounds`) | her home row when it is a varsity one, in every build she is on |
| `data/volleyball/club-people.json` | a volleyball club person's high school and commitment as her own pages give them, and rows of another club that are hers (`alsoOn`) | her rows on the club team pages, through `data/volleyball/club-player-index.json` |

Her *home row* in a build is her row on her team's varsity squad, else her row on its JV squad
(`data/<sport>/team-rosters.json`, [The rosters the pages read](rosters.md#rosters)): a player a list names twice is one row, and a
player on a varsity roster shows nothing on the JV list. A person only a list that is not her squad's list of record
names has no row, so what is filed under her is kept and shown nowhere until a list of record names her.

Each build finds people on its rows through that file, which names every row by its person, and through
`data/<sport>/player-index.json`, which holds what the pages show of those people's recruiting pages and the people
something is filed under whom no roster lists any more; `pnpm build-players` writes both
with the registry. Run it after adding a record for someone new, as the tests say. Nothing filed by
person is ever re-keyed by hand: a roster refresh or a new season rewrites the index, and when a build retires an
id (two records found to be one person) it rewrites the person-filed files to the id that stayed. A person on no
row of a build this season (graduated, moved away, plays another sport) keeps her records, shown nowhere there:
that is not roster drift. One whose row this season a coach has since dropped (a stint the registry marks `gone`,
or that only the stat sheet still names) is: her club ties and commitment are reported by `pnpm roster-drift`, for a
person to re-check. When a roster
refresh's rebuild re-keys a file filed by person (an id retired, or a name now spelled as the roster spells it), the
refresh commits it with the rosters and warns which moved (since 2026-12-01; it used to hold every roster of the
sport back instead). Previous schools are not shown on any page (owner's decision, 2026-11-26); previous
clubs are, as before.

**A refresh never holds data back silently.** Each refresh (`update-data.yml`, `update-data-<sport>.yml`) puts back
the committed copy of a file group its tests refuse (`scripts/refresh/restore-refused-files.sh`) or its registry rebuild refuses
(`scripts/refresh/refresh-player-registry.sh`), and commits the rest. That committed copy is the known-good one the site
keeps serving (git history holds every older one), and the run stays green so the rest still deploys. What tells a
person is an issue: `scripts/refresh/held-back-issues.sh` opens "Data refresh held back: <sport> <group>" with the failing
tests and the run, edits it while the group stays held back, and closes it with a comment once a run commits the group
again (since 2026-12-01; before, a green run with a warning annotation held the soccer rosters back for a week).

**The committed registry is the one the committed rosters and player stats build.** The soccer, basketball and
volleyball refreshes (`update-data-sport.yml`) rebuild `data/players.json` and the files written with it
(`scripts/refresh/refresh-player-registry.sh`) whenever a fetch changed a roster file or `data/<sport>/player-stats.json`: a
stat line can name a player no roster lists, and the build makes that player a record. Until 2026-12-20 only a roster
change rebuilt it (the Monday roster read), so a stats refresh that added a player left `main`'s registry behind its
stats, and every check that builds the registry and compares was red until the next roster change (basketball,
2026-12-20: three players, `tests/ingest/player-registry/club-people.test.ts`). When the registry is refused, the one group it is refused
over waits (the rosters, or the stats; both only when neither alone is the reason), and the registry committed is the
one built over what is left. The same holds when the refresh gate puts a group back (`scripts/refresh/restore-refused-files.sh` makes
the registry the one the files left build, `--sync`) and when `main`'s curation changed under the run (the Push
step). Field hockey's refresh (`update-data.yml`) has its own steps and does not rebuild the registry; its stats are
out of season until August 2027, and its rosters are read by hand (`pnpm fetch-rosters`, then `pnpm build-players`).

**Every high school player is a person.** Since 2026-11-26 a school's own varsity list (otherRosters `listed`:
Marina, Newport Harbor) is read into the registry too, so a listed player has an id like any other. Players on
club rosters alone (`data/soccer/club-rosters.json`) are not people here, except volleyball's: since 2026-12-14 every
player of an NCVA league roster whose row no club tie cites is a *club person* (level `club`, identifiers of kind
`club-roster`, `counts.clubOnly`; DESIGN §47), built after the school players and appended to them, so the school
resolver never reads a club row. The rows of one club under one name are one person across the club seasons unless a
season lists the name twice or two age groups admit no class in common; two clubs' rows are joined only by hand
(`alsoOn`). A club person whose rows a new club tie cites hands her id to that school player as a former id. The
weekly club roster check commits the kept copy alone: the club people follow it at the next `pnpm build-players`.

**Changing schools.** A name is never joined across schools by rule. `review` lists a `possible-transfer` (one
name at two schools, never in the same season, with class years each school's seasons can hold); a person answers
in `data/player-identity.json` with `sameAs` (the earlier school's name to the later one's career, or with `isTeam`
to a name on the other school's lists) or `notSame` with `otherTeam`. Three were answered on 2026-11-26 (Kiley
McGibben, Sacred Heart Prep to Menlo; Thais Ross, Los Altos to Mountain View; Ella Claveran, Presentation to
Mitty), and later Derrick Jones and an Aptos volleyball player who is at Stevenson now (2026-12-24, on the player's own
Hudl profile); six are open on 2026-12-24. Since 2026-12-06 a `sameAs` to a
career also reaches a player whose old school has dropped her row (nothing lists her there any more, so there is no
row to join): the previous registry's record of her goes to the career's player, her stint at the old school kept
and marked `gone`, one id kept and the other a former id (Brandon Medrano, Soledad to Salinas, the owner's decision).

Players are matched on MaxPreps' career id, or on an identical name inside one team, and never on a
nickname or a near spelling: those, and anything else the rules would not decide alone, are listed under
`review` in the file. The 87 look-alike pairs of the first build were answered on 2026-11-14 (85 joined, 2
kept apart); the 28 items left were joins and splits a rule already made, listed to be checked. Adding girls volleyball the same day brought the list to 65, and its schools' own JV lists to 76: those were answered on 2026-11-16, and the questions left by later builds on 2026-11-22, with the cross-sport nickname pairs no rule lists (Kat / Katarina Smith). The questions of the 2026-12-15 build were answered that day by judgment, at the owner's request, each answer saying so; left open were five possible transfers between schools, which no source settled then. Camila / Camilla Ulloa of Cristo Rey San Jose, one player by every sign but with two claimed MaxPreps career pages, waited for the owner's later decision that a person may have several ("Several pages on one site"). The answers go in `data/player-identity.json` (each with its reason), never into
`data/players.json` by hand: `sameAs` for a pair that is one player, `notSame` for a pair that is two, and
`distinct` for two careers under one name that are two players.
Deleting a `sameAs` entry undoes the join on the next build that still reads that season's files. After a
rollover it does not (a carried-forward season is kept as it was): `docs/DATA-SOURCES.md` §1.1 (m) gives
the way back, from the registry file as it was before the join. Deleting a `notSame` entry puts the pair
back on the review list.

A row can come under another career id: MaxPreps moves it, or a coach enters the player again. She keeps her registry id
when the row is otherwise as it was, or when the overlay's record about her followed her to the new row under her name
(`src/ingest/player-registry/build/assign-ids.ts`). Otherwise, with no earlier season to join the two by name, the row is
a new player and she is kept, marked `gone`.

A player whose roster row is dropped while a list still has her name (last season's all-league list) keeps the career
ids she had, those nobody else holds, so the next school that lists her finds her by one
(`src/ingest/player-registry/build/remember-gone.ts`).

A player the roster page has dropped can still have a line on the stat sheet, which gives only an initial and a last
name. She keeps the name the registry had for her career, and the rows that have only her name stay hers, when the line
could be short for that name and no teammate has it too (`withNamesBefore` in
`src/ingest/player-registry/build/previous-registry.ts`).

Last season's players come from MaxPreps' stat sheets, which are not rosters (a sheet lists only the
players a coach entered a line for):

```bash
pnpm fetch-prior-players                    # data/field-hockey/prior-players.json: one stat-sheet read per registry team
SCVAL_SPORT=soccer pnpm fetch-prior-players # data/soccer/prior-players.json; likewise basketball
pnpm fetch-prior-players --fixtures <dir>   # offline, from stats-<slug>.json captures
```

Run it once a season, after `pnpm fetch-prior-season` (the season id comes from its file). MaxPreps'
edge refuses some of these reads with an empty 403; the script keeps what it read, exits 1 while any team
is unread, and a later run asks only for those. 18 teams were still unread on 2026-11-14
(`docs/DATA-SOURCES.md` §1.1 (l2) lists them).
