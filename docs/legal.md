# Sources, attribution and legal posture

## Attribution and legal posture

Every page carries the same visible attribution line in the global footer
(`src/site/shell/Attribution.tsx`, rendered once by the root layout), and the deep links back
to the originating MaxPreps/SBLive/league/cifccs.org page live on the rows themselves: every
`Game`/`Standing` row's outbound link, the game page's sources and the team page. This site stores its own **derived** records — normalized
scores and independently computed standings — not verbatim copies of any source page, refreshes
on a self-imposed 1-2-runs-a-day budget well under any observed rate limit, sends an identifying
User-Agent, and serves only its own cached static snapshot (it never proxies a live upstream
request per visitor). See `docs/DATA-SOURCES.md` §6 for the full posture and the exact
attribution text rendered in the footer.

The Southern California rules and dates come from the CIF Southern Section (the Blue Book 2026-27
Field Hockey excerpt and its sports calendar), the CIF San Diego Section (the Green Book 2026-27, the
2026-27 League Alignment, the 2026 Divisions sheet and its power rankings) and the San Diego Field
Hockey Officials Association (the 2026 overtime procedures and the playoff round dates). Each is named
where the site uses it, and the footer credits the Southern Section's and San Diego
Section's rules for the Sunset and the San Diego leagues. None of them is affiliated with this site,
and none publishes standings that the site copies: the Southern California tables are this site's
own computation.

## 6. Legal / robots posture and attribution

`production.api.maxpreps.com/robots.txt` allows everything used here. `www.maxpreps.com/robots.txt`
disallows `/team/`, `/school/`, `/scores/` (with narrow `Allow:` carve-outs), among others — these
are root-anchored prefixes and do **not** match the paths this project uses (e.g.
`/ca/los-altos/los-altos-eagles/field-hockey/schedule/` is not under `/team/`). Field hockey is
not in the Googlebot sport-exclusion list. No `Crawl-delay` is published anywhere; the
≤3-concurrency / 500ms / once-or-twice-daily budget is entirely self-imposed. scval.com,
cifccs.org, si.com, mmboltapi, pcalathletics.org, mcalsports.org, cifns.org, fieldhockeyumpires.org
and the Google Drive download endpoint robots policies were not independently re-verified before
this build — check before a first production run. cifsshome.org's `robots.txt` was read on
2026-10-07: it disallows nothing. (The Section's Guidelines are read by hand, not
by the cron; the umpires' grid was read once, on 2026-10-04, as a cross-check, and nothing fetches
it.)

**Terms — robots is not a licence.** MaxPreps (CBS Interactive/Paramount) and SBLive/si.com both
restrict republishing and publish no reuse licence. Posture adopted: store our own **derived**
records (normalized scores, computed standings), not verbatim page copies; deep-link back to the
source page on every row; attribute visibly on every page that shows the data; keep the cron to
1-2 runs/day; send an identifying User-Agent with a contact address; cache aggressively and serve
the static snapshot, never proxy a live upstream request per visitor; honor a takedown request
immediately. The bundled official fixtures are our own transcription of public schedules (dates,
pairings and times), not copies of the documents.

**Attribution text**, rendered in the site footer (`src/site/shell/Attribution.tsx`) on every
page:

> Data from **MaxPreps** and **High School on SI (si.com)**; scores cross-checked against
> **cifsshome.org**. League alignment and rules from
> SCVAL, BVAL, PCAL and MCAL; EAL rules from the CIF Northern Section; Sunset: we found no published
> league rules; Southern Section rules from the CIF Southern Section; City, North and Metro: we
> found no published league rules; San Diego Section rules from the CIF San Diego Section.
> Unofficial; not affiliated with SCVAL, BVAL, PCAL, MCAL, EAL, Sunset, City, North, Metro,
> CIF-CCS, CIF-NCS, CIF-NS, CIF-SS, CIF-SDS, MaxPreps or SI. Records are computed from published game
> results and may differ from official standings. Last updated {fetchedAt}.

with the site's scope note beneath it (`SITE_SCOPE_NOTE`, src/site/metadata/site.ts): "Covers the CIF
Central Coast Section (SCVAL, BVAL, PCAL), the North Coast Section’s MCAL, the Northern Section’s EAL,
the Southern Section’s Sunset field hockey league and the San Diego Section’s City, North and Metro
conferences, plus the Southern Section’s five independents (Bonita, Chaminade, Glendora, Harvard-Westlake
and Thousand Oaks), schools in no field hockey league. Other teams appear only as opponents." (The EAL is named in its own clause
because it has no league document: its rules come from the Section's Guidelines, and the clause links
the Section's field hockey page. The independents have no league, so the footer's lists of leagues
(the rules clause, "not affiliated with") name the nine leagues only. The SoCal leagues publish no rules we could find, so each is named
under its section's rules source, linked to the document they are in: the Southern Section's Blue Book
Article 200 and the San Diego Section's Green Book Bylaw 2000.1. tests/site/shell/attribution.test.ts pins the
rules clause.)
