# Data sources: Instagram and Hudl (§1.10, §1.12)

### 1.10 INSTAGRAM ACCOUNTS — teams' and clubs' official accounts

Kept in `data/field-hockey/instagram.json`.

Links, not a source: no fact on the site is read from an account, and `BANNED_HOSTS` (§1.1j2,
§1.1j3) still refuses social media as a source everywhere. Researched by hand on 2026-11-13 for the
102 field hockey teams and the 28 clubs of `data/field-hockey/clubs.json`. Handles were found where a page that is
not social media names or links them: a club's website (read by script, in Chromium where the links
are rendered by script), a school's athletics or team page, a student paper, a search result, the
site's owner. A handle the owner's own page links (a club's site, a school's or a program's) was taken
from that link. Any other rests on a search result whose profile name and bio are the field hockey
team's, a page naming it, a profile opened in a browser (a few, before Instagram's rate limit on
anonymous views stopped the checks), or the site owner's confirmation, each said in its `note`; never
the school's account for every sport, a booster club's, a club team's, a player's or a same-named
school's elsewhere (`stevenson.fieldhockey` is Adlai Stevenson's, in Illinois). JV teams' own accounts were searched the same way and are kept as
`level: "jv"` records beside the varsity program's. A page of the owner's own linking the account is not required
(owner decision, 2026-11-13). Handles are stored lower case, as Instagram stores usernames. A school or
club with no record had no account we could find and check on the day; it may still have one.

A second round on 2026-11-14 went back over the 64 teams and 9 clubs without a record: their schools'
athletics and team pages, program sites and student papers read by script, then web searches limited to
`instagram.com` (the only searches that return a profile's name and bio; open searches return MaxPreps
and school pages). It added Tamalpais (`tamfockey`: the program's Google Site embeds the feed through a
widget that never names the account, and one embedded post, opened in a browser, is that account's) and
two clubs, Lightning and the Huntington Beach Surfers, whose own sites link only Facebook. The 30
Southern California teams still without a record include 13 whose field hockey page was read and names
no account. Left out: `knights_fhc` (a club, not San Marcos High's team), `nighthawksfieldhockeyclub`
and `pantherfieldhockeyclub` (no school named), `clashcoastal` (a CrossFit event, not Coastal Clash).

The owner then gave four SCVAL accounts the round had missed (Los Altos `lahsfieldhockey`, Homestead
`homesteadvfhock`, Valley Christian `vchs_fieldhockey`, Lynbrook `lynbrookfockey`). Why it missed them:
no page of the school's or its paper's names them, and the web search tool's index does not hold these
profiles at all (a search for the exact handle `lynbrookfockey` returns no Instagram result). Google,
Bing and DuckDuckGo all answer a script or an automated browser with a robot check, and Instagram's own
search needs a login. So a small team account that no web page links can only be found by someone
signed in to Instagram, or by guessing handles. With the owner's leave, 361 likely handles for the 11
BVAL teams without a record (each school's name, initials or name-and-mascot with `fieldhockey`,
`fockey`, `fhockey`, `fh`, `vfhock` and the like) were then requested as public profile pages, and every
profile that exists was opened and read. Seven are the teams': Branham `branhamfh`, Gilroy
`gilroyfieldhockey`, Leigh `leighfieldhockey`, Leland `lelandfieldhockey`, Prospect
`prospectfieldhockey`, Silver Creek `silvercreekfieldhockey`, Sobrato `sobrato_fieldhockey`. Nothing
for Christopher, Willow Glen, Live Oak or Del Mar (`delmarfieldhockey` is Delmar, Delaware's). Initials
only ever hit other schools (`chsfockey` is Columbia's, `ghsfockey` Greenfield, Massachusetts's). The
same could be done for the other leagues and the other builds.

On 2026-11-15 the owner gave four San Diego Section accounts: San Marcos `smhs_fieldhockey` (profile opened:
"San Marcos High School Field Hockey", bio "San Marcos, CA 92078"), Poway `powayfieldhockey`, Bishop's
`tbsfhockey` and Canyon Hills `chhsfhock`. Instagram answered Poway's and Bishop's profiles with its login
page, and Canyon Hills' was not opened, so those three rest on the owner's word, as the note of each says. The owner also gave Archbishop Mitty's account, `amhsfh`, which replaces
`mittyfieldhockey` (found by search on 2026-11-13), on the owner's word.

On 2026-11-27 the owner gave Saratoga's, `togafieldhockey` ("Saratoga Field Hockey"; it names no city). On 2026-12-05
the owner gave Del Mar's, `donsfieldhockey` (the school's teams are the Dons), which the BVAL guessing round had
missed; Instagram refused the request that day, so it rests on the owner's word.

**The other builds** (`data/soccer/`, `data/basketball/`, `data/volleyball/instagram.json`, 2026-11-14):
the same method and rule for that build's program, the girls soccer, boys basketball or girls
volleyball program's own account, or one the school's boys and girls teams share; a boys-only soccer
or volleyball account, or a girls-only basketball one, is not the team's. Found: 7 of 60 soccer, 11 of
41 basketball, 10 of 41 volleyball. Sources that worked: an athletics site's social media page (Los
Gatos, Independence), its sports menu (Gunn), a school's own sports pages (James Lick), the per-sport
Instagram setting embedded in a SIDEARM-style athletics site (St. Ignatius, Riordan, Saint Francis),
Viking Magazine's photo credits (Palo Alto), and searches limited to `instagram.com`. Every profile kept
was opened in a browser the same day; that check dropped James Lick's linked volleyball account
(`comet_volleyball`: "Profile isn't available") and `homestead.vb` (Fort Wayne, Indiana) and
`pioneergirlssoccer` (New York). Left out because the profile does not say which school it is and no
school page links it: `fremont.girls.soccer`, `fremont.vb`, `mvhs.girlssoccer`, `mvhs_girlsvball`,
`lahsboys_basketball`, `homesteadgsoccer`, `homesteadbasketball`, `schs.girlssoccer`,
`santa.teresavolleyball`, `silvercreekvb`, `schsbasketball`, `schsboysbasketball`, `oghoops`,
`oghs_basketball`; `wghs.bball` ("Willow Glen Varsity Boys Basketball") says "Not affiliated with
WGHS"; `wilcoxvarsitysoccer` links the boys' schedule. The site's owner can confirm any of these, as
for field hockey. The search allowance gave most schools one search for all their sports, so a school
with no record was often barely searched.

A second round on 2026-11-27 went over every team then without a record, the registries having grown to
123 soccer, 133 basketball and 60 volleyball teams (PAL, PCAL, PSAL, SCCAL, WBAL and WCAL schools; the VAL's
middle schools were left out at the owner's request): 299 team records' worth of schools, each searched
with searches limited to `instagram.com` (a plain `site:` query returns MaxPreps pages instead) and its
athletics and school pages and student paper read for handles. It added 28: soccer 5 (12 of 123), basketball
15 (26 of 133), volleyball 8 (18 of 60). New sources: the per-sport Instagram setting of the SIDEARM-style
sites again (Riordan, Saint Francis and St. Ignatius basketball and volleyball, Sacred Heart Cathedral), Santa
Clara's athletics sports menu, and The Saratoga Falcon (2023-12-02, on the school's student-run team
accounts). Instagram answered most anonymous profile views that day with its login page (its rate limit,
`is_from_rle`); the profiles that did open are said so in their notes, and the rest (Santa Clara, Saratoga,
Homestead soccer, Cupertino, Mitty, Sacred Heart Cathedral, Valley Christian, The King's Academy, Castilleja,
Capuchino) were kept unopened at the owner's direction, on the page or search result each note names.
Cupertino's `ti.no.buckets` ("Cupertino High School Varsity Basketball") does not say boys; it is taken as the
boys' because the girls keep their own (`cupertinogirlsbasketball`). Left out: same-named schools elsewhere
(`stevensongirlssoccer`, Illinois; `marinagirlssoccer`, Huntington Beach; `serrabasketball`, Gardena;
`sfhs.hoops`, La Cañada Flintridge; `sihsbasketball`, Cleveland; `tka_basketball`'s namesakes in West Palm
Beach), boys-only soccer accounts (`eahs.soccer`, `lelandboyssoccer`), and profiles that do not say which
school or which team they are (`breakerbball`, `eahssoccer`, `thewoodsideway`,
`seqboysbasketball`, `jhs.girlssoccer`, `pvhs_gsoccer`). James Lick's Fall Sports page still lists
`comet_volleyball`, which still would not open. Most of the small charter and private schools of the PCAL
and PSAL showed only their school's account.

A third soccer round the same day began with three accounts from the owner: Cupertino
`cupertinogirlssoccer`, Los Altos `lahs.girls.soccer` (not `losaltosgirlssoccer`, a Southern California
Los Altos's) and Lynbrook `lynbrookgirlsoccer` (the owner also gave `lynbrookhs_girlssoccer`, a smaller
highlights account; a team keeps one varsity record). Then, as for field hockey's BVAL, likely handles
for the 111 teams without a record were requested as public profile pages: each school's name, short name and
initials (with and without `hs`) with `girlssoccer`, `girlsoccer`, `gsoccer`, `wsoccer`, `womenssoccer`,
`soccer`, `girlsvarsitysoccer` and their `.` and `_` forms, about 10,000 handles. Plain `curl` still got
the login wall, but a headless Chromium on instagram.com got every profile page (a known profile requested
every 200 handles always came back), from fetches that read only as far as the page's `<title>`. About 900
existed; each that could be the team's was opened, and 38 were kept, 50 of 123 in all. Each was kept only
when its name, bio, story highlights or link places it at the school: a city
(Gilroy, Christopher, Del Mar, Terra Nova, Hollister), a league or CCS title (Los Altos, Wilcox, Piedmont
Hills, Willow Glen, Mt. Pleasant, Everett Alvarez, Soquel, Menlo, Mitty, Rancho San Juan, Woodside), a
mascot (Aragon, Hillsdale, Palma, San Lorenzo Valley), the school's own site linked (Scotts Valley, Latino
College Prep), its WBAL opponents as highlights (Harker), or a name no other school has (Carlmont, Gunderson,
Leigh, Half Moon Bay, Aptos, Westmoor, King City, Monte Vista Christian, Soledad, Nueva, Summit Shasta,
Evergreen Valley; Andrew Hill and Gunderson share one account with the boys). The rest belong to namesakes:
`mountainviewgirlssoccer` is Oregon's (OSAA), `elcaminogirlssoccer` is Sacramento's El Camino (its GoFan
link), `pcsgirlssoccer` is the "Pacers", `liveoak.girlssoccer` Louisiana's, `lohs.girlssoccer` (a lion, "Back to Back Section Champions") the Live Oak in Live Oak, California (owner), not Morgan Hill's Acorns, `lahsgirlssoccer` Los Amigos's,
`stfrancisgirlssoccer`/`sfhs_girls_soccer` Illinois's, `yhs.girls.soccer` Yucaipa's, and `mvhsgirlssoccer`,
`mvhs_girlssoccer`, `phhs_girlssoccer`, `phhs.girlssoccer` and `lincolnhsgirlssoccer` are other schools'.
Left out because nothing places them: `fremont.girls.soccer`, `liveoakgirlssoccer`,
`vc.girlssoccer`, `nmcgirlssoccer`, `northsalinas_soccer` (no gender named),
`pvhs.girlssoccer` (the owner has since placed `liveoakgirlssoccer` and rejected the other five: below). Also left out: `sanmateogirlssoccer` and `ndbsoccer`, which say they are not affiliated
with the school, although they link San Mateo's MaxPreps page and name Notre Dame Belmont (the owner has since kept both: below).

The owner then placed seven of those left out, kept on the owner's word: Fremont `fremontgirls_soccer`, Silver
Creek `silvercreekgirlssoccer`, Oak Grove `oghs.girlssoccer` and Monterey `montereygirlssoccer` (all CCS), The
King's Academy `tka_girlssoccer`, KIPP San Jose Collegiate `ksjcgirlssoccer` and Leland `lelandwomenssoccer`;
and gave Pioneer's, `pioneergirlsssoccer` (with three s's, which no guess tried): 58 of 123. Later the same day the owner
placed `liveoakgirlssoccer` as Live Oak's, Morgan Hill (CCS): 59 of 123. The owner then gave four SCVAL accounts:
Mountain View `mvgirlsvarsitysoccer`, Palo Alto `palygirls.soccer`, Milpitas `mhsgirlsvarsoc` (its bio says it is
not affiliated with the school; kept on the owner's word) and Monta Vista `mvgirlsoccer` ("official account for
Monta Vista Girl Soccer!"), which the guessing round had found but filed under Mountain View and never opened.
MacDonald's followed, `condors_girlsoccer` ("Run by girls soccer team managers. Go condors!"): 64 of 123,
every SCVAL soccer team. On 2026-11-28 the owner kept San Mateo's `sanmateogirlssoccer` and Notre Dame Belmont's
`ndbsoccer`, as with the other team accounts whose bios say the school does not run them: 66 of 123. On
2026-12-05 the owner gave Aptos's, `aptoshighgirlssoccer`, in place of `aptossoccer` (kept by the guessing
round, now rejected as a different account); on 2026-12-06, Westmont's `westmont_soccer` and Sacred Heart Prep's
`shpwsoc`, neither opened, on the owner's word: 68 of 123.

The owner also gave the six SCVAL volleyball accounts the rounds had not found: Los Altos `losaltosvolleyball`,
Fremont `fremont.girlsvb`, Lynbrook `lynbrook.volleyball`, MacDonald `condorgirlsvb` ("Unofficial … Not affiliated
with KMHS"), Mountain View `mvhs_girlsvball` (left out on 2026-11-14 as unplaced) and Wilcox
`wilcoxgirlsvolleyball` ("SCVAL CHAMPS 22-23", student run): 24 of 60, every SCVAL volleyball team. The owner also
turned down ten: `ecpgirlssoccer` is a Los Angeles school's, `pioneerwsoccer` Michigan's, `seasidegirlssoccer`
probably Washington state's, `vc.girlssoccer` Valley Central's (New York), `fremont.girls.soccer` a Utah
school's, `northsalinas_soccer` the boys', and `vchs_girlssoccer` and `nmcgirlssoccer` are private accounts and
`carmelgirlsoccer` and `pvhs.girlssoccer` (no posts) are inactive.

**Rejected profiles.** From this round on, a profile checked and turned down is kept in the file's `rejected`
list (handle, the team it was checked for, why, the day), so a later round need not check it again. It is
never linked, and a handle cannot be both a record and rejected (invariant 5 of `src/store/links/instagram.ts`).
Soccer's list then held 57: this round's, the earlier soccer rounds' named above, and `aptossoccer` (2026-12-05). The other builds'
files had none before the clubs' round below.

**The clubs' round, 2026-12-23.** Every club without a record, in the four sports' `clubs.json` and in
`national-clubs.json`. Each club's own website was opened in Chromium (home page, then its contact and about pages) and
the Instagram links in its HTML collected; the rest were searched for by name, limited to `instagram.com`, and kept only
where the profile's name or bio places it at the club. Every handle was then opened as a public profile page, anonymously
and three at a time. Instagram answers about half such views with its login page, at random and for good handles too, so
several passes were made over what was left; a login page is not evidence that an account is missing, but "Profile isn't
available" is. A record still unopened says so in its note, and was kept only when the club's own site links it or the
search result was plain. What opening them caught: six clubs' own sites link an account that is deleted or empty (Almaden
FC, Bay Area Surf, Vibe, Oakland Soldiers, Ballerz United, HUSEL); these are in each file's `rejected`, with the namesakes.

On 2026-12-25 the owner gave Dragon Runners' account, and the round for the national clubs' websites (§1.16o) added 18 more to `national`, each
linked from the club's own site or given in its entry in USA Field Hockey's club finder. Dragon Runners' profile was opened; Instagram showed
no profile to a signed-out browser when the 18 were tried, so their notes claim only where the handle was found.

The same day five team accounts were added from the schools' own pages, each found by the page's link and none opened, since
Instagram's `robots.txt` disallows it: San Mateo volleyball (`smhs.volleyballl`) and basketball (`smhsbball`, left out in
November when only the profile was known), Balboa and Pajaro Valley volleyball, and Salinas girls soccer.

**The second round of 2026-12-25.** Every team and club still without a record, but for the VAL's middle schools: 46 field
hockey, 69 soccer, 131 basketball and 133 volleyball teams, 54 clubs and 84 national clubs. First the clubs' and schools' own
websites, read by script and in Chromium, then searches limited to `instagram.com`, one or two for each. No profile was opened and
no handle guessed: Instagram's `robots.txt` disallows it. A profile's name and bio were read only as the search result gave them,
so nobody has seen whether an account that rests on a club's link alone is still live. It added 48:

- **National clubs, 21**: 15 from the clubs' own sites (NJ GRIT's, `njgritfieldhockeyclub`, given by the owner and linked there),
  6 by search.
- **Clubs, 10**: Alum Rock FC, Ravenswood Juniors, Vegas Elite, Santa Cruz Premier, Roadrunners and Stream Valley from their own
  sites; North Bay Basketball Academy, F.I.E.R.C.E, Evolve Performance and Morgan Hill Volleyball Club by search.
- **Teams, 17**: Santa Cruz's three (girls soccer, boys basketball, girls volleyball) from the Cardinal Club, the school's
  boosters, whose site has a page per team with the team's own account; the rest by search, each placed by its school's full
  name, mascot, league or titles. Los Altos and Sequoia basketball had been left out in November, when nothing placed them.

Left out because nothing seen places them, and the owner can confirm any of them: `lowellgirlssoccer`, `shcgirlsoccer`
(Sacred Heart Cathedral's by its initials and shamrock, but it reads as the players' own), `homesteadbasketball`, `wghs.bball`,
`evhsboysbball`, `oghoops`, `oghs_basketball`, `schsboysbasketball`, `hillsdalebball`, `thewoodsideway`, `gwhs.basketball`,
`santa.teresavolleyball`, `silvercreekvb`, `vcsvolleyball_warriors`, `ec.girlsvolleyball`, `prioryvolleyball`,
`schs_girlsvolleyball`, `york.falcons.soccer`; of the clubs, `teamunlimitedbasketball` (SDS Unlimited), `calilegendshoop`,
`f.o.a._basketball`, `_friscobayvbc` (COV Team FB), `ltw_fh` (Lead the Way), `truenorthfhc`, `invasion_fh` (PG Invasion) and
`fsc_field_hockey`. Carolina All-Stars' site refuses Claude's crawler in its `robots.txt`, so no account is taken from it. Omega Blue is a program
of Omega, whose record has the club's account. The namesakes turned down are in each file's `rejected`.

**The club finder's round, 2026-12-28.** The owner gave Focus Field Hockey's account (`focusfieldhockey`) as an example of what was still missing. No search
limited to `instagram.com` returns it, even by its exact handle, and the club's website turns away Claude-User, so neither way used until then could have found
it. What did find more is USA Field Hockey's club finder read whole, not one name at a time (§1.21 has the address): 141 of its 313 clubs give a handle,
which the clubs enter themselves. It gave nine national clubs' accounts (NJ Starz, Philly Hockey Club, RAM, Rise, Shore Sticks, Speedy Beast, Stealth,
Team Golden Triangle, Waypoint), and Billerica's website links its own. Two records were wrong and are replaced: Falcon's account is gone (`falconfhc` is
the club's), and RNY's was the parent soccer club's (`rnyfhc` is field hockey's). The old ones are in `rejected`.

The owner also had profiles opened again: Instagram's `robots.txt` no longer stops a check by hand ([legal.md](../legal.md#what-we-do)). Signed out, it
showed about one in three, then its login page for nearly all, and each note says which. 62 clubs still have no account: most have no website and no entry in
the finder, and Hartford Havoc, Typhoon Elite, Saints and WC Eagles have an entry that gives none. The school teams were not searched again.

**The clubs of §1.16q, 2027-01-01.** 14 of the 20 clubs added that day have an account: Phoenix Hockey Club's (`phoenixfieldhockeyclub`) from the owner, and its
website shows the account's posts; the other 13 from a link on the club's own website. No profile was opened. Of the six with none, Vermont's site says
"Follow Us @VermontFHC" without saying where, and its Instagram link is its website builder's own; Syracuse's links a post and no profile; the sites of Monadnock Moose, NC
TarDevils, Prodigy and Rt. 9 link none.

### 1.12 HUDL TV BROADCASTS — schools' livestreams on Hudl's fan site

Kept in `data/field-hockey/hudl-streams.json`.

Links, not a source: no score, time or venue is read from Hudl. MaxPreps' schedule rows carry a game's NFHS
Network stream and GoFan tickets (§1.1 (b), `nfhsStreamUrl`, `goFanUrl`) but never a Hudl broadcast, and many
schools stream on Hudl TV instead. Researched on 2026-11-14 for every school of the four builds (135 schools):
each school's page on fan.hudl.com was opened in a headless browser, as a fan browses it, and the data the
page loads was kept: the school's team list (sport, gender, level), every past livestream (the "All Past
Livestreams" list, read back past 2026-08-01; for a long list the newest ~225 already reach back past that
date) and its schedule month by month, November 2026 to March 2027, where an event Hudl will stream is marked
`Upcoming`; a scheduled event's broadcast was read by opening the event on that schedule. Hudl's GraphQL
endpoint was not called directly. Two schools are not on the fan site's search (James Lick, Notre Dame San Jose).

A broadcast is matched to a game by the school's varsity team in the game's sport, the Pacific date and the
opponent; the file's `notes` give the rules, and a record whose opponent Hudl names differently says so in its
`note` (`match: "likely"` where the broadcast names no opponent: a venue camera's "Field Recording", a "vs EAL"
title, or Santa Clara v Mitty, dated a day off). One link per game, the home school's broadcast first. `url`
is the broadcast's watch page, `…/watch?b=` + base64 of `Broadcast<id>`: the live stream, then the replay.
`access` is Hudl's `requireLogin` (`no` free, `ppv` paid). A game with no record had no Hudl broadcast on a
covered school's page that day; an outside school's stream, or one scheduled later, is not in the file.

The file is research, written by a script run by hand (its `builtBy`); the data jobs do not rewrite it.
`src/store/season/hudl-streams.ts` validates it at import and lays each link on its game's `urls.hudl` where the site
reads the snapshot (`src/store/season/snapshot.ts`), so a data refresh keeps the links and the stored snapshot stays MaxPreps'.

### 1.12a HUDL TEAM PAGES — each team's page on Hudl's fan site

Kept in `data/<sport>/hudl-teams.json`.

A link, not a source: nothing is read from the page. Researched on 2026-11-29 for every team of the five builds
(429 teams, 220 schools) through Hudl's public GraphQL endpoint (`hudl.com/api/public/graphql/query`, the endpoint
of §1.1j; queries `fanSearch`, `school{teamHeaders}` and `teamHeader`, taken from the fan.hudl.com bundle since
introspection is refused), about two requests a second, no 403 or 429.

- **Schools.** `fanSearch` (type ORGANIZATION; it requires `organizationClassificationIds`, `resultStartIndex` and
  `resultSize`) under the registry name, "<name> High School" and "<name> School", California results only. 164
  schools matched on name and city alone; 15 were chosen by hand where Hudl spells the name or the city differently
  (Lynbrook under Sunnyvale, "Kathleen MacDonald High School", "Convent & Stuart Hall", "Woodside Priory School",
  Harvard-Westlake under Los Angeles, …; each record's `note` says so). 41 schools are not on the fan search under
  their name: the six PSAL charter schools and the other KIPP and Summit schools, James Lick, Westmoor, Notre Dame
  San Jose, Pacific Collegiate, Anzar, Monterey Bay Academy, York, several small basketball schools and every VAL
  middle school.
- **Teams.** A school's `teamHeaders` give each team's sport, gender, level and current season; the team linked is
  the varsity team of the build's sport and gender, not hidden and not a test team, and not a JV, freshman or other
  squad by its name. Hudl labels several girls' field hockey teams COED; those count. Two hand choices: Half Moon
  Bay's "Girls Varsity/JV Soccer" and The King's Academy's "Boys Varsity Basketball", filed at level OTHER. Of two
  varsity teams, the one with a current roster is linked (MacDonald, Notre Dame Belmont, Pacific Grove, Willow
  Glen; Thousand Oaks' two field hockey teams are both empty, and the newer is linked).
- **Unused pages.** A team whose current season is 2024 or earlier is not linked (37 field hockey teams, none in the other sports: Hudl's
  field hockey pages are mostly left over from earlier seasons).
- **The link** is the team's `teamProfileUrl`, `https://fan.hudl.com/usa/<state>/<city>/organization/<id>/<org>/team/<id>/<team>`;
  each was opened in a headless browser on 2026-11-29 and showed the team. One is left unlinked for its title:
  Independence's girls volleyball team on Hudl is titled "Womens Varsity Soccer".

`src/store/links/hudl-teams.ts` validates the file at import; the Elsewhere row (`src/site/features/teams/TeamElsewhere.tsx`)
links it. Hudl's rosters carry over between seasons (a "2026-2027" roster can be last season's, as Lynbrook's girls
soccer one was), which is one more reason the page is only linked.

One exception (owner decision, 2026-12-15): a team's Hudl roster is its varsity list where MaxPreps lists nobody and
every class year on the roster is a current one (2027-2030 in 2026-27), so it cannot be a roster Hudl carried over.
Girls soccer, three teams: Santa Cruz (22 players), King City (19) and Castilleja (16 of 17; Aria Feitelberg, class of
2026, is left out as a graduate carried over). Each was read twice on 2026-12-15 through the page's own roster request
(the two reads agree) and transcribed into `data/soccer/rosters-enrichment.json` as the team's `otherRosters` `listed`,
the same shape as a school's list: name, number, position (Hudl's codes, "GK, D"), height where given, and the class
year read as a 2026-27 grade (a player with none has no grade). The other Hudl rosters of teams MaxPreps lists nobody
for were looked at the same day and are not used: they hold graduates (Palo Alto, Notre Dame Belmont, Sacred Heart
Prep, Harker, St. Ignatius, Sequoia, Christopher, The King's Academy), are empty (Oak Grove, Mt. Pleasant, Jefferson,
Aptos, Marina) or name only part of the team (MacDonald 8, Archbishop Riordan 4).
