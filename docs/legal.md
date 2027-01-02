# Sources, terms and attribution

What each source allows as far as these documents record it, and what we do. This page is drawn from the
other documents, not from a fresh reading of anyone's terms, and it is not legal advice.

The sites are unofficial. They are not affiliated with any league, section, club, association, MaxPreps, High School on
SI or any other source named here.

## What we do

- **Derived records, not copies.** The sites store normalized scores and tables they compute themselves, not pages.
- **Attribution on every page**, in the footer, and a link from a game, a table and a team to the page it came from.
- **Few requests.** A refresh runs once or twice a day in season, at most three requests at a time to MaxPreps and at
  least half a second apart. On an event's game days the source is asked every two minutes only whether anything changed,
  where it can say so, and is read when something has. A visitor's page view never causes a request to a source.
- **A refusal is respected, with exceptions only the owner makes.** GoFan disallows everything: it is linked, and no
  refresh or script here reads it. The events the site's ticket links open were read once, on 2026-12-24, at the site
  owner's request, by Claude Code outside the repository, to find the dead links (DATA-SOURCES §1.19). Three sources
  whose `robots.txt` names Anthropic's agents are read, on the owner's decision of 2026-12-24: TourneyMachine, USA
  Field Hockey and AES (Advanced Event Systems). The owner's reason: the reader is not ClaudeBot, which is claude.ai's
  crawler. Finished events' public results are read by hand, one request at a time, a second apart. TourneyMachine is
  also read by the scheduled jobs of the events the site follows live, and USA Field Hockey's list of qualified teams
  once a day in the qualifiers' season (docs/operations/refreshes.md). Nothing is read past a sign-in or a block. AES
  was linked and never read until that day. No other source that disallows the pages needed is
  read; the next rule says which files do that.
- **A `robots.txt` that names only crawlers does not stop a person's reader** (the owner, 2026-12-28: "We aren't ClaudeBot"). ClaudeBot,
  anthropic-ai and Claude-Web are crawlers' names, so a file that turns away only those, and lets every other agent in, is read by hand as any
  other. One that turns away Claude-User, the agent for a person's own request, or every agent, is still respected, but for the exceptions the
  owner has named. Instagram is one since the same day: a team's or a club's public profile is opened signed out, by hand, to check the account and
  copy a club's logo. Where Instagram answers with its login page, that is the end of it; no script or refresh reads it.
- **Players.** They are minors, so pages show less than the files hold: no quote or evidence kept about a person, and no
  player who is only on a club's own roster, except on the club team pages DESIGN §43 and §45 decided. The VAL's middle
  school site names no player (DESIGN §17.2, §21.2).
- **Logos.** A school's or a club's logo is its own, and may be a trademark. Each is shown small beside the name, to say who is
  meant, from a copy on this site: a club's from its own website, its entry in USA Field Hockey's club finder or on SportsRecruits, or its Instagram profile (DATA-SOURCES §1.21).
- **Corrections and removals.** The About page says where to write. A request to take something down is honored at once.

## 6. Legal / robots posture and attribution

`robots.txt`, as read:

| Source | What it says | Used for |
|---|---|---|
| `production.api.maxpreps.com` | allows everything | games, tables, statistics |
| `www.maxpreps.com` | disallows `/team/`, `/school/` and `/scores/`, among others, from the root. The pages we read (`/ca/<city>/<school>/<sport>/…`) are not under them. No crawl delay | rosters, tournament pages |
| cifsshome.org | disallows nothing (read 2026-10-07) | the score cross-check |
| valleyal.org (TeamSideline) | allows every path | the VAL's schedule and scores |
| tm2sign.com | disallows its app pages, not `/api/public/`, which is what we read | the NCVA's events and rosters |
| circuitstats.com | allows all crawlers | basketball club rosters |
| the-passport.com | has none; its pages say `noindex` | basketball club rosters |
| sportsrecruits.com | disallows `/cms` and `/krumo` only | club player lists |
| SportWrench (`eventslegacy.ottoevent.ai`) and vbschedule.com | disallow nothing (read 2026-12-24) | club volleyball's results |
| AES (`results.advancedeventsystems.com`) | names ClaudeBot, anthropic-ai, Claude-Web and Claude-User, the agent for a person's own request, under `Disallow: /` | club volleyball's results, since 2026-12-24 (above) |
| tourneymachine.com | names ClaudeBot, anthropic-ai and Claude-Web under `Disallow: /`, and disallows every agent it does not list | field hockey's tournaments (above) |
| usafieldhockey.com | names ClaudeBot and anthropic-ai under `Disallow: /` | field hockey's championships and rankings (above) |
| maxfh.longstreth.com (MAX Field Hockey's club directory) | allows it, with 10 seconds between requests (read 2026-12-25) | the towns of some national clubs; read once |
| usafieldhockey.sport80.com (USA Field Hockey's club finder) | names ClaudeBot, anthropic-ai and Claude-Web under `Disallow: /`, and allows every other agent (read 2026-12-28) | clubs' websites, Instagram handles and logos; read by hand |
| ncaa.com | one rule set, for every agent: site administration, search and sign-in pages (read 2027-01-02). Its scoreboard, and the service at `sdataprod.ncaa.com` that fills it, are not under them | college results, read by hand, one request a second (DATA-SOURCES §1.22) |
| stats.ncaa.org | answers 403 to a program, its `robots.txt` included | not read |
| nces.ed.gov (the Department of Education's IPEDS) | not verified; public data files of the U.S. government | the colleges' towns and coordinates |
| nfhca.sportsrecruits.com | disallows `/cms` and `/krumo` only | three clubs' logos |
| instagram.com | names ClaudeBot, and disallows every agent it does not list (read 2026-12-28) | profiles opened by hand, on the owner's word (above) |
| gofan.co | `Disallow: /` | not read by any refresh or script; the ticket links' events read once, on 2026-12-24, at the site owner's request |
| scval.com, cifccs.org, si.com, the VNN calendars, pcalathletics.org, mcalsports.org, cifns.org, fieldhockeyumpires.org, Google Drive | not verified | schedules, scores, calendars |

**A robots policy is not a licence.** MaxPreps (CBS Interactive / Paramount) and SBLive / si.com both restrict
republishing. The position taken is the list under "What we do". The bundled official fixtures are our own transcription
of public schedules (dates, pairings and times), not copies of the documents.

**The map on /rankings and /college-rankings** is drawn from the U.S. Census Bureau's public files: its state outlines, as the npm package `us-atlas` publishes them under the
ISC licence, and its Gazetteer's coordinates (DATA-SOURCES §1.16p). The About page names the Bureau.
Canada's provinces on it are Natural Earth's, in the public domain. The points of Canadian towns are from Natural Resources Canada's Canadian Geographical
Names, under the Open Government Licence – Canada, which asks for its attribution statement and a link: both are on the About page, and
`tests/site/features/about/club-rankings-section.test.ts` holds them there.

**The Southern California rules and dates** come from the CIF Southern Section (the Blue Book 2026-27 field hockey
excerpt and its sports calendar), the CIF San Diego Section (the Green Book 2026-27, the 2026-27 League Alignment, the
2026 Divisions sheet and its power rankings) and the San Diego Field Hockey Officials Association (the 2026 overtime
procedures and the playoff dates). Each is named where the site uses it.

**The attribution text** is code: the footer is `src/site/shell/Attribution.tsx`, and the long form (every source and
rules link, the scope note and the full "not affiliated" line) is on the About page, from
`src/site/features/about/site-prose.tsx`. `tests/site/shell/attribution.test.ts` pins its wording. The EAL has its own
clause because it has no league document: its rules come from the Northern Section. The Southern California leagues
publish no rules we could find, so each is named under its section's rules.
