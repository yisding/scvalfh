# Volleyball fixtures

## `sitemap-before-club-home.json`

The volleyball build's sitemap before `/` became the club season's home (docs/MULTI-SPORT.md, "The home page and the
high school season", owner, 2026-12-06): the 1,960 pathnames `app/sitemap.ts` listed at commit 660f7a2 (#286), in
sitemap order, no address twice. Written on 2026-12-06, before any other change of that pull request, by

```
SCVAL_SPORT=volleyball pnpm exec tsx -e "import sitemap from './app/sitemap'; console.log(JSON.stringify(sitemap().map((e) => new URL(e.url).pathname), null, 1));" > tests/fixtures/volleyball/sitemap-before-club-home.json
```

`tests/sitemap-club-home.test.ts` holds every address on it but `/` to a prerendered page of the same kind after the
switch.

Within the 2026-27 season it is not regenerated: an address that leaves it before the rollover is a broken link, so
the page is fixed, not the fixture.

It is one season's: its 68 `/scores/<date>`, 1,097 `/game/<slug>` and 644 `/jv/game/<slug>` addresses and
`/history/2025-26` are the 2026-27 build's, and leave it when the build rolls to 2027-28. This file and
`tests/sitemap-club-home.test.ts` are deleted then (README, "Rolling a build to a new season", the home page step).

## `bval-history/`, `scval-history/`

The two leagues' official 2025-26 standings sheets, saved on 2026-11-16, from which tests/history-other-sports.test.ts
rebuilds the build's history offline (scripts/build-history.ts).
