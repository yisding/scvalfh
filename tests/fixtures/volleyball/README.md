# Volleyball fixtures

## `sitemap-before-club-home.json`

The volleyball build's sitemap before `/` became the club season's home (docs/MULTI-SPORT.md, "The home page and the
high school season", owner, 2026-12-06): the 1,960 pathnames `app/sitemap.ts` listed at commit 660f7a2 (#286), in
sitemap order, no address twice. Written on 2026-12-06, before any other change of that pull request, by

```
SCVAL_SPORT=volleyball pnpm exec tsx -e "import sitemap from './app/sitemap'; sitemap().then((entries) => console.log(JSON.stringify(entries.map((e) => new URL(e.url).pathname), null, 1)));" > tests/fixtures/volleyball/sitemap-before-club-home.json
```

`tests/site/shell/sitemap-club-home.test.ts` holds every address on it but `/` to a prerendered page of the same kind after the
switch.

Within the 2026-27 season it is not regenerated: an address that leaves it before the rollover is a broken link, so
the page is fixed, not the fixture. When the PAL, the SCCAL, the PCAL, the PSAL, the AAA and the CCS independents joined
the registry (2026-12-13), 71 `/game/` and 45 `/jv/game/` pages on it were renamed, a side that had been an outside
school now named as the registry names it. Each old address is a permanent redirect to the same contest's page: the
varsity ones are the games' `aliases` (src/domain/games/game-urls.ts), the JV ones are listed in src/store/redirects/jv-games.ts. The test
follows those redirects. Three `/game/` addresses have no page to keep: their rows are no match of the two schools they
name (a scrimmage, a match of the other Oak Grove, a match with another opponent), and the corrections ledger rejects
them (src/domain/corrections/volleyball.ts, `rejected`). The test names the three and holds that nothing else is lost.

It is one season's: its 68 `/scores/<date>`, 1,097 `/game/<slug>` and 644 `/jv/game/<slug>` addresses and
`/history/2025-26` are the 2026-27 build's, and leave it when the build rolls to 2027-28. This file and
`tests/site/shell/sitemap-club-home.test.ts` are deleted then (docs/season-rollover.md, "Rolling a build to a new season", the home page step).

Four `/jv/game/` addresses on it belonged to rows the site no longer lists (2026-12-24: a match played on an earlier day,
and three rows left over from a schedule since redrawn). They redirect, in the same list, to a JV match of the same two
schools.

## `bval-history/`, `scval-history/`

The two leagues' official 2025-26 standings sheets, saved on 2026-11-16, from which tests/ingest/history/history-other-sports.test.ts
rebuilds the build's history offline (scripts/season/build-history.ts).
