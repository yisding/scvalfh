# Instagram accounts, Hudl links, mascots and club logos

## Instagram accounts

`data/field-hockey/instagram.json` holds the official Instagram account of each team's field hockey program and of each
club in `data/field-hockey/clubs.json`, where one was found; the team page's Elsewhere row and the club page's link
row link it ("Instagram"). These are links, not sources: the rule that social media is never a source
(`BANNED_HOSTS`, under Clubs and College commitments) still holds, and no fact on the site is read from
an account. A team's account is the field hockey program's own, never the school's or the athletics
department's account for every sport, a booster club's, a club team's or a player's. A team whose JV
squad keeps its own account has a second record (`level: "jv"`), linked as "JV Instagram". Each record
says where the handle was found (`foundAt`: a club's website, a school's athletics page, a student paper;
null when only a search or the site's owner turned it up) and how (`note`, never rendered): a link
from the school's, the program's or the club's own page, a page naming it, a search result whose
profile name and bio are the team's, or the site owner's confirmation. A page of the owner's own linking
the account is not required (owner decision, 2026-11-13). No record means we found no account we could check, not
that there is none.

The file is research, written by hand on 2026-11-13 (its `builtBy` and `notes` say how); nothing
rewrites it. `src/store/links/instagram.ts` validates it at import (lower-case handles, registry team and
club slugs, a team at most once per level, no handle twice, an https `foundAt` off social media), so a bad file fails `pnpm test` and the
build (`tests/data/instagram-file.test.ts`). A second round on 2026-11-14 went back over the 64 teams and 9
clubs without a record and added Tamalpais's and two clubs' (Lightning, the Huntington Beach Surfers); the
owner then gave Los Altos's, Homestead's, Valley Christian's and Lynbrook's, and trying likely handles
(`<school>fieldhockey`, `<school>fockey`, `<school>fh` and the like) found seven BVAL teams'. On
2026-11-15 the owner gave four San Diego teams' (San Marcos, Poway, Bishop's, Canyon Hills): 57 records for
54 of the 102 teams, and 21 of the 28 clubs. On 2026-11-16 the owner gave Davis's (`davisfieldhockey`), in place
of the account a search had found. On 2026-11-27 the owner gave Saratoga's (`togafieldhockey`): 58 records for 55
of the 102 teams. On 2026-12-05 the owner gave Del Mar's (`donsfieldhockey`): 59 records for 56.

On 2026-12-23 every club then without a record was researched, in all four sports: 22 of the 29 field hockey clubs,
55 of the 61 soccer clubs, 67 of the 77 volleyball clubs and 28 of the 58 basketball clubs have an account now (Bay Area
Tar Heels, the 59th since 2026-12-24, has not been looked up). The
same round covered the national clubs of `national-clubs.json`, whose accounts are the field hockey file's `national`
list (129 records; a national club with a `siteClub` reads that club's record in `clubs`): the
/national-clubs pages and the tournaments' club and team pages link them beside the club's website. How each was
checked, and what was turned down: DATA-SOURCES §1.10.

On 2026-12-25 the owner gave Dragon Runners' (`dragon_runners_fh`), with the club's own page: 23 of the 30 field hockey
clubs. A search for the national clubs' websites that day (DATA-SOURCES §1.16o) brought 18 accounts with it: 147.

Later that day every team and club still without a record was searched for again, in the four sports and the national list
(the VAL's middle schools left out, as before): 48 more accounts. National clubs 21 (168), NJ GRIT's (`njgritfieldhockeyclub`)
given by the owner; soccer clubs 2 (57 of 61), basketball clubs 6 (34 of 59) and volleyball clubs 2 (69 of 77); teams, below. None for
the field hockey teams or the 7 field hockey clubs left. No profile was opened, so each rests on the page or search result its
note names (DATA-SOURCES §1.10).

The soccer, basketball and volleyball builds read their own files (`data/soccer/`, `data/basketball/`,
`data/volleyball/`), researched on 2026-11-14 under the same rule for that build's program: the girls
soccer, boys basketball or girls volleyball program's own account, or one the school's boys and girls
teams share (its note says so), never the other gender's alone. Coverage: **70 of the 138 soccer
teams, 34 of the 158 basketball teams and 36 of the 160 volleyball teams** (2026-12-25, when 17 were added: soccer 1,
basketball 7, volleyball 9). On 2026-12-06 it was 68 of 123, 26 of 133 and 24 of 60 (after a second round on 2026-11-27 over
the teams the registries had gained and every team then without a record; Instagram showed most profiles that day
only behind its login page, so those records were kept unopened, at the owner's direction, on the page or search
result each note names. A third soccer round requested likely handles as profile pages in a headless browser and
kept 38 more whose profile places them at the school, and the owner placed or gave sixteen more, two of them on 2026-11-28; on 2026-12-05 the owner replaced Aptos's guessed account and on 2026-12-06 gave Westmont's and Sacred Heart Prep's; profiles turned down are kept in the file's `rejected` list: DATA-SOURCES §1.10). Most of these schools' sites
link only the school's or the athletics department's account, and a profile that does not say which
school it is ("Fremont Girls Soccer", "MVHS Girls Volleyball") is left out unless a page of the school's
links it, the profile links the school's own page, or the site's owner confirms it (its note says so).

## Hudl TV broadcasts

`data/field-hockey/hudl-streams.json` (and its siblings under `data/soccer/`, `data/basketball/` and `data/volleyball/`)
holds the Hudl TV broadcast of a game where a covered school streams it on Hudl's fan site, keyed by contest
id: the game page shows it as a "Hudl TV" button beside "NFHS stream" (a final's replay among its result
links), a team's Next card and the bracket cells as a pill, and the home page's next-game card as its stream
chip when MaxPreps has no NFHS stream. MaxPreps never carries a Hudl broadcast, so the links were read from
each school's fan.hudl.com page on 2026-11-14 and matched to the games by sport, varsity team, date and
opponent (docs/DATA-SOURCES.md §1.12). The file is research, written by a script run by hand; nothing in the
data jobs rewrites it. `src/store/season/hudl-streams.ts` validates it at import (each contest once, every link a
fan.hudl.com watch page) and adds each link to its game where `src/store/season/snapshot.ts` reads the snapshot, so a refresh
keeps them; a record whose game has left the snapshot is ignored (`tests/data/hudl-streams-file.test.ts`).

## Hudl team pages

`data/field-hockey/hudl-teams.json` (and its siblings under `data/soccer/`, `data/basketball/`, `data/volleyball/` and
`data/val-soccer/`) holds each team's own page on Hudl's fan site, where its school has one: the varsity team of the
build's sport (girls field hockey, girls soccer, boys basketball, girls volleyball). The team page's Elsewhere row links
it as "Hudl", after MaxPreps and SI.com. Found on 2026-11-29 through Hudl's public GraphQL endpoint for every
registry team's school (docs/DATA-SOURCES.md §1.12a), and between 2026-12-07 and 2026-12-15 for the teams the registries had gained:
283 of the 569 teams are linked (field hockey 37 of 102, girls
soccer 78 of 138, boys basketball 88 of 158, girls volleyball 80 of 160, the VAL none of 11). A team whose Hudl page
has not been used since before 2025 is not linked. Each team not linked is in the file's `unmatched` list with the
reason: its school is not on Hudl under its name, it has no such team there, or the page is unused. The page is a
link, not a source: nothing on the site is read from it, and its roster can be last season's carried over. The file is
research, written by a script run by hand; no data job rewrites it. `src/store/links/hudl-teams.ts` validates it at import
(registry teams only, each once; every link a fan.hudl.com team page whose ids are the record's; no Hudl team twice;
`tests/data/hudl-teams-file.test.ts`).

## School mascots

Every team's tile is its MaxPreps mascot, self-hosted in `public/mascots/` (a square WebP per
school for every tile size at 1× and 2×, 20–128px, so none is resampled by the browser; DESIGN §12.4),
so no page loads an image from another site. Where MaxPreps'
mascot is too small or distorted to draw well, `SOURCE_OVERRIDES` in scripts/season/fetch-mascots.ts takes
the same mark from a better source instead: the school's own site for Monta Vista (whose MaxPreps
mascot is a 68px gif), Lassen, Mira Mesa, Redwood and Saratoga, plus Patrick Henry's crest (the
emblem the school uses on its site and social media), and SBLive/SI for Rancho Bernardo, La Costa
Canyon, Marina, Live Oak and Huntington Beach. Three of the five schools only the soccer and basketball
registries hold are overrides too: Mountain View from the school's own site (MaxPreps' helmet is a
screenshot with a frame around it), MacDonald from Santa Clara Unified's site (MaxPreps' is a screenshot
of an image search; the district's is the condor without the wordmark), and Wilcox from the head of the
school's own basketball schedule (MaxPreps' is a small JPEG blown up). That schedule is a Google Doc
with no image address that lasts, so its logo is kept in `scripts/season/mascot-sources/wilcox.png` and the
override names the file. Gunn's and Milpitas' are MaxPreps'. BASIS Independent Silicon Valley's is the owner's
choice: its athletics department's "BISV Athletics · Bobcats" roundel, the profile picture of @bisv.athletics on
Instagram, whose image addresses expire, so it is kept in `scripts/season/mascot-sources/basis-silicon-valley.png`.
Chartwell's and Monterey Bay Academy's, which MaxPreps and si.com have no logo for, are from the schools' own sites:
Chartwell's athletics roundel, and Monterey Bay Academy's seal, an all-white SVG the override draws on the site's
navy (`#003349`, its `background`).
The files are committed, not refreshed by the cron. One Worker serves them for every site, and merging a change uploads
them ([deployment.md](deployment.md#the-logos)). Run `pnpm fetch-mascots` when a team joins a
registry (`tests/catalog/schools/mascots.test.ts` fails until its tiles exist, for every sport's registry) or a school
changes its logo:

```bash
pnpm fetch-mascots                       # all 102 teams
pnpm fetch-mascots --only los-altos      # one team (repeatable)
pnpm fetch-mascots --dry-run             # fetch and process, write nothing
SCVAL_SPORT=soccer pnpm fetch-mascots --only gunn   # a school only the soccer and basketball registries hold
```

## Club logos

Field hockey's clubs have their logos in `public/club-logos/`, a square WebP each at 32, 64 and 128px (DESIGN §80), drawn from
`data/field-hockey/club-logos.json`: one line a club, with the page its logo was found on and the image's address. The
file's `without` list has the clubs with a website and no logo, and why. The files are committed, and nothing refreshes them. They are served and uploaded as [the mascots](#school-mascots) are.

To add a logo, or change one:

1. Find it by hand, in the first of these that has it:
   - the club's own website, after its `robots.txt` ([what stops us](legal.md#what-we-do): not a line that names only ClaudeBot);
   - its entry in USA Field Hockey's club finder, where clubs put their own logo, website and Instagram handle. The whole list is four
     requests, and one read finds what every club has added since the last:
     `https://usafieldhockey.sport80.com/api/public/widget/data/new/1?p=<page, from 0>&i=100&s=&l=&d=` (`img_url`, and `info`). Match by
     name *and* state: Peak is Vermont's or Colorado's;
   - its page on SportsRecruits (`nfhca.sportsrecruits.com/organization/<club>`, the `profile-photo`);
   - its Instagram profile's picture, when that is the logo and not a photograph of the team. It is 150px and its address expires, so it is kept
     as a `file`. Signed out, Instagram shows its login page for most profiles after the first few dozen: stop there.
2. Give the club its line in `logos`, under the slug its page has (its `/clubs` slug where it has one), and take it out of
   `without`. Art with no address that lasts goes in `scripts/season/club-logo-sources/` as `file`, with a `note`. A logo in
   white needs its page's color as `background`; a wide banner needs the club's mark cut out of it with `crop`.
3. Draw it, look at it on a light and a dark page, and commit the file with its tiles:

```bash
pnpm fetch-club-logos                    # every club; removes the tiles of a club no longer listed
pnpm fetch-club-logos --only omega       # one club (repeatable)
pnpm fetch-club-logos --dry-run          # fetch and draw, write nothing
```

A club that wants its logo taken down gets that the same day: move it to `without` as `none-found` with a `note`, and run it whole.
