# NFHCA Winter Escape Showcase, Sanford, Fla. (2026-12-20)

TourneyMachine tournament `h202612141629277157413823fd9174a` as `pnpm fetch-festival --event winterescape --capture`
read it on 2026-12-20, 26 days before play (DATA-SOURCES §1.16i), untrimmed but for their `<script>` elements, cut as
the NITQ's fixtures' were (tests/fixtures/nitq/README.md: CodeQL flags TourneyMachine's own inline jQuery). The parser
reads no script, and every other byte is as received; a fresh `--capture` brings the scripts back, so cut them again
before committing one:

- `tournament.html`: `Public/Results/Tournament.aspx`, the name, dates and seven divisions. Three are showcases the
  site does not show (GK/Shooter Showcase, READY2PLAY, UCS: src/domain/tournaments/live-events.ts `skipDivisions`), so their pages
  are not fetched and are not here.
- `Public/Results/Division.aspx`, pool tables, every game row and the bracket drawing, for the four divisions shown:
  - `division-h202612141640526636d0406ccac1847.html`, U10 7v7 Division: one pool of five, and the two stand-in
    entries "U10 1st Place*" and "U12 5th Place*" with game P11 between them;
  - `division-h2026121416405266363c9478ce29344.html`, U12 7v7 Division: two pools, and B21 and B22 fed by "Bracket
    Winner B1" and "Bracket Loser B1";
  - `division-h20261214164052664b355c9aea5d641.html`, U14 7v7 Division: three pools, B and C paired by place;
  - `division-h20261214174311972668b8d26b70e45.html`, OPEN Division: twelve pools (A to M, no I), 106 teams, pool
    games only. About 1 MB.
  No game is played; every placement side still reads "A 1st Place" or "Bracket Winner B1".
- `last-updated.json`: `TournamentResultsLastUpdated.aspx`, read with them.

They are the input of `tests/ingest/sources/tourneymachine/winterescape.test.ts`. `slots-2027.json` is the frozen copy of the event's time
slots as first published, which `tests/operations/workflows/update-data-tournament.test.ts` holds the workflow's cron lines to.
