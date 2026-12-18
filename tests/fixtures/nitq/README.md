# National Indoor Tournament Qualifier, Brighton, Mich. (2026-12-18)

TourneyMachine tournament `h20261210104552317114ec94fb4a946` as `pnpm fetch-festival --event nitq --capture` read it
on 2026-12-18, the day before play (DATA-SOURCES §1.16d), untrimmed but for their `<script>` elements, which were cut
out after the PR's CodeQL run flagged TourneyMachine's own inline jQuery (incomplete escaping, a CDN script without an
integrity check, DOM text as HTML: 17 alerts, all in their code). The parser reads no script, and every other byte is
as received; a fresh `--capture` brings the scripts back, so cut them again before committing one:

- `tournament.html`: `Public/Results/Tournament.aspx`, the name, dates and both divisions.
- `division-h20261210104552322bd80185d1d3046.html` (U-16 Girls) and `division-h202612101045523229c7f5a32d33c4b.html`
  (U-19 Girls): `Public/Results/Division.aspx`, pool tables, every game row and the bracket drawing. No game is
  played; every crossover side still reads "Pool X Nth Place".
- `last-updated.json`: `TournamentResultsLastUpdated.aspx`, read with them.

They are the input of `tests/nitq-normalize.test.ts`. `slots-2026.json` is the frozen copy of the event's time slots
as first published, which `tests/workflows.test.ts` holds the workflow's cron lines to.
