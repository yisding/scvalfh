# Data model: the snapshot, the fixture ledger and claims (§4)

## 4. Data model

The normalized TypeScript model (`Team`, `Game`, `Standing`, `Snapshot`, `LeagueHealth`, `SourceId` etc.) lives in
`src/model/`; the snapshot is Zod-validated in `src/domain/snapshot/snapshot-schema.ts`, with the config cross-checks in
`src/domain/snapshot/snapshot-invariants.ts` and the load path in `src/domain/snapshot/snapshot-load.ts` (schema version
2; a version-2 file written before a configured league existed gains that league on load, DESIGN §22.7, and a version-2
file whose games no longer classify under the current rules or registry (a `countsFor`, a `leagueDivision` or a
`postseason` tag that differs from what the config gives today) is reclassified on load, DESIGN §24.11, and a file whose
`playoffs.games` differs from what `src/domain/postseason/ccs-bracket-games.ts` derives is rebuilt on load,
`needsPlayoffGames`, 2026-10-29). Load-bearing rules baked into it:

- `Game.home`/`.away` carry `teamId: null` + a bare `name` for non-member opponents — every
  fixture is renderable without inventing a Team record.
- `Game.countsFor` is the division whose table the game belongs to (or `null`), set once by
  `src/domain/games/classify.ts`; `Game.postseason` tags CCS, SCVAL crossover, BVAL play-in, MCAL tournament,
  EAL Super Regional (`league-postseason`), San Diego Section playoff and Tournament of Champions
  (`outside-tournament`) games, which never count in a league table.
- `Game.bracket` (optional, since 2026-10-29) is MaxPreps' bracket context, set only when the row's
  `contest.tournamentId` is a real GUID: `{ tournamentId, bracketId, tournament, name, published, matchupId,
  url }` from `tournamentId`, `tournamentBracketId`, `tournamentName`, `bracketName` ('Division 1' /
  'Division 2' for the CCS), `bracketIsPublished`, `bracketMatchupID` and `tournamentCanonicalUrl` (§1.4).
  An ordinary row (the all-zero id) has none, so every file written before it stays valid.
- `snapshot.playoffs.games` is derived, never kept by hand: the same `Game` objects as `snapshot.games`
  that are tagged `ccs` and dated from the quarterfinals or marked published by the feed (`ccsBracketGames`).
  `playoffs.bracketPublished` is true when either division of the MaxPreps page is published, and
  `playoffs.divisionsPublished` (optional, since 2026-10-29) holds the per-division answer; both are
  carried from the previous snapshot when the page is not recognised (§1.4).
- The CCS seeds and the San Diego brackets are not in the snapshot: they are the owner files
  `data/field-hockey/ccs-bracket-2026.json` (`src/domain/postseason/ccs-bracket-schema.ts`) and `data/field-hockey/sds-brackets-2026.json`
  (`src/domain/postseason/sds-brackets-schema.ts`), bundled and validated at build time (a slip in either fails the build
  and `pnpm test`), placeholders until the sections publish.
- A level EAL final that MaxPreps flags `W` for one team and `L` for the other is a 1 v 1 win:
  `decider: 'SO'`, `shootout: null` (no tally is stored, §1.1b), and the flags decide the result in
  every W/L/T count. Shootout data exists only when the decider is `SO`. A level San Diego final
  outside a tournament that MaxPreps flags W and L gets `decider: 'SO'` too (the Section's rule,
  `SectionConfig.shootout`), but its inference is 'unverified': no tally is published anywhere, and
  si.com and the Section's power rankings record Mt. Carmel–Poway (Sep 11) as 2-0 where MaxPreps has
  0-0. The flags still decide the result; the pages print MaxPreps' score with no decider tag and say
  only that the team was credited with the win on a level score.
- `contestState === 1` rows are **dropped before** a `Game` is constructed (they are not
  "canceled" — one observed row is a scrimmage with a real 0-4 score; storing it would leak a
  scrimmage into the standings).
- `venue.text` (raw `contest.location`, often a note like `"Scrimmage"` or `"Too be rescheduled"`)
  is kept separate from `venue.name` (only ever populated from a game page's ld+json `Place`,
  fetched lazily, never in the sweep). Where the note names a place that is not the host's campus, the off-campus
  table (`src/domain/off-campus/`) says which, and the game has that school's address or, at any other place, none:
  [§4.3](#43-the-off-campus-table-where-a-game-its-host-plays-elsewhere-is).
- `Game.provenance.scores` is `'maxpreps'` or `'sblive'`; a backfilled game also carries a
  `backfill` record (rule, si.com game id, MaxPreps' value) and, where si.com overrode MaxPreps,
  `scoreConflict`. A si.com-only game has the contest id `sblive:<si.com game id>`; its page, like every
  game's, is at its slug (`Game.slug`: `/game/<date>-<away>-at-<home>`, `src/domain/games/game-slug.ts`), and
  `Game.aliases` lists every other URL segment it was published at, each a redirect to the slug ([Game URLs](../routes.md#game-urls)).
- `Standing.computed` (ours, from game rows) is the display source of truth; `Standing.reported`
  (MaxPreps' own numbers) is kept for cross-check and freshness display — see §2,
  `docs/LEAGUE-RULES.md` and `docs/BYLAWS-2026-27.md` for the ordering rules.
- `leagueHealth` (one row per league: `fresh`, `partial`, `degraded` or `frozen`, with reasons),
  `dropped` (contests removed on purpose, with the reason) and `supersededGames` (a game no feed
  listed, later replaced by MaxPreps' own, which inherits its slug and aliases, so its old page redirects there: `src/domain/games/game-urls.ts`) are part of the snapshot and shown on `/about`.
### 4.1 The fixture ledger: this site's own record of a game

Every source is wrong now and then, so no source is the record of a game. Where a person has had to say what a
game was, it is said once, in the fixture ledger (`src/domain/corrections/`: `shape.ts` the types, one file per sport,
`sport-ledger.ts` this build's, `ledger.ts` the checks and the merge): one `CanonicalFixture` per game, stating its day, host and visitor, and under
`sources` which row of which source is that game. A game with no fixture is published as the sources have it. The
pipeline reads the ledger as one source among the others, the editor's: one claim per fixture, rebuilt from the
ledger every run (§4.2).

| In the fixture | Means | The pipeline then |
|---|---|---|
| `sources.maxpreps` | the MaxPreps contest that is this game | takes from it whatever the fixture does not state: start time, score, links |
| `sources.maxprepsDuplicates` | other MaxPreps rows for the same game, each with why | drops them while MaxPreps lists the contest above (`dropped`, 'excluded-by-config'), and keeps one left without it, with a warning; a box score entered on one comes off the season's player stats ([Player stats](../people/player-stats.md)) |
| `sources.official` | the league fixture that is this game, played on another day or at the other school | looks for si.com's score and lists the game on the ledger's day, at its host |
| `sources.official` with a `listing` | the league fixture the listed game is, on the league's own day or another | gives the game the fixture's stamp, so it counts as the league's own and the fixture is no longer missing |
| `date` (a citation, with a `time` where it gives one) | the fixture's day is not the one MaxPreps gives, or its start time is wrong | publishes the fixture's day at the cited start, or time TBA with none; MaxPreps' date and start are kept in `provenance.dateCorrection`. With `from`, the start MaxPreps had, it holds only while MaxPreps still has that start, so a game MaxPreps moves again follows MaxPreps; an entry for a game still to be played gives one |
| `host` (a citation) | the fixture's host is the school MaxPreps lists as visitor, or either school where MaxPreps has a neutral site | swaps the sides where the host is listed second and puts the game at its school; what MaxPreps has is kept in `provenance.hostCorrection`, and the game no longer carries the note that the league's schedule names another host (`provenance.hostConflict`) |
| `neutral` (a citation) | the game was at neither school (a tournament game at a third school's gym), though MaxPreps lists a host | publishes it at a neutral site, the sides as MaxPreps has them; its citation is kept in `provenance.hostCorrection` |
| `result` (cited) | the goals in play, overtime and tally a better source records, a forfeit (`forfeitBy`, with a nominal score), or the winner alone | publishes it; MaxPreps' result is kept in `provenance.resultCorrection` (or `reportedWinner`) |
| `listing` (cited) | the game is on no feed: the source's own account of it | puts it on the schedule (`official:<date>-<away>-at-<home>`) until a feed lists the pair that day |

An edit reaches the site without a refetch: the snapshot loader applies the ledger's days, hosts, results and listings
to the committed file as it reads it (`recordStoredResults` in `src/domain/snapshot/migrations/recorded-results.ts`; the
days since 2026-12-22). A game moved that way keeps the URL it was published at until the next run names it for its day.
A corrected mascot or city in the school table reaches a stored file the same way
(`src/domain/snapshot/migrations/school-facts.ts`); a finished season's file is written again only the next season.

Besides the teams' own accounts, a result may cite a post on X by a reporter named in `src/domain/clubs/reporter-posts.ts` (John
Devine of the Monterey Herald alone so far; owner decision, 2026-12-22). Santa Catalina's 2026 season has three, all
from Devine's posts: 1-1 at Salinas on Sep 30, where MaxPreps has Salinas 1-0 and si.com 1-1; 2-1 at Greenfield on Oct 6,
a league fixture on no feed; and 1-0 over Salinas, which MaxPreps and the league date Oct 29 and the school's athletics
calendar (`santacatalina.org/athletics-calendar/athletics-schedule`) Oct 22, the evening Devine posted the score.

The ledger's `rejected` list holds MaxPreps rows that are no game at all (a scrimmage, a row for a game never
played); they are dropped and are no fixture's. Its `standIns` list holds rows against MaxPreps' unnamed opponent
("Varsity Opponent", "Non Varsity Opponent") that are no cross-level game: one is dropped only while that opponent is
unnamed, so once MaxPreps names the school the row is the game, and a listing for it gives way. A box score entered on one comes off the season's player stats
([Player stats](../people/player-stats.md)), unless `REJECTED_BUT_PLAYED` in `src/domain/corrections/box-scores.ts` says
the match was played.

`assertLedger` runs at import: a fixture is two registry teams on a day of a season (one of the two may be a school
outside the registry where the fixture cites `host` or `neutral`, named as the game's slug names it); a contest, a league fixture
and a (day, pair) are each in the ledger once; every fact is cited; a result names the fixture's own two teams.
`ledgerProblems` checks the other way, against the games a run (or the committed snapshot,
`tests/domain/corrections/ledger.test.ts`) holds: a fixture whose linked contest is another pair, another day or another host than
it states is reported in the run log and not applied.

Who reads the ledger. The pipeline reads it once, as the editor's claims (`src/ingest/claims/editor.ts`, the one module
under `src/ingest/claims/` that imports `LEDGER`), and hands the slices of those claims (`EditorView`: `ledgerView` of
them) to every rule it calls: the rejected, stand-in and duplicate rows to `matchMaxpreps`, the days and hosts to
`resolveMaxprepsClaim`, the result corrections to `finalizeResult`, the listings and `ledgerProblems` to the results
step, the moves to the official and si.com steps and to assembly. The rule modules' parameters still default to
`LEDGER_VIEW` (and `EXCLUSIONS`), which is what the snapshot loader
(`src/domain/snapshot/migrations/recorded-results.ts`), the site's own reads, the JV and player stats scripts and the tests use; the
pipeline never leaves one to its default. `tests/ingest/claims/empty-editor.test.ts` runs the pipeline over an empty
ledger and fails if any fact of the real one shows in the snapshot, and the frozen list in
`tests/ingest/claims/boundary.test.ts` keeps any other pipeline module from importing `LEDGER_VIEW`, `EXCLUSIONS` or
`LEDGER`.

The lists that are about a team or a league rather than one game stay in `DATA_QUALITY`
(`src/catalog/leagues/config/data-quality.ts`): ghost teams, ignored si.com team ids, ignored MaxPreps leagues and the
schools search reports as not covered. JV and freshman games have their own corrections
(`src/domain/levels/jv-corrections.ts`, and `src/domain/levels/level-host-fixes.ts` for the host).

### 4.2 Claims: what each source says about a game

The pipeline does not edit a list of games. Every source's rows are kept as **claims**, one per row, each on the
**fixture** (our own record of one game) it is about, and the games a run publishes are folded from those claims
stage by stage (`src/ingest/claims/`). `data/field-hockey/snapshot.json` is that fold, the derived and published output, and its schema is
unchanged. The claims are the pipeline's own working state: the site and the snapshot loader never read them, and
nothing under `src/ingest/claims/` loads `src/store/season/snapshot.ts` (`tests/ingest/claims/boundary.test.ts`; no module of `app/`, `src/site/`,
`src/store/season/snapshot.ts`, `snapshot-load.ts` or `snapshot-migrate.ts` reaches `src/ingest/claims/` or names `claims.json`).

**The file.** Each sport has a claims file beside its snapshot: `data/field-hockey/claims.json`, `data/soccer/claims.json`,
`data/basketball/claims.json`, `data/volleyball/claims.json`, `data/val-soccer/claims.json`. A run writes it with the snapshot and its meta file
(`writeOutputs`); for an `--out` that is not named `snapshot.json` it is `<out minus .json>.claims.json`, as the meta
file is `<out minus .json>.meta.json` (`claimsPathOf`, `src/ingest/claims/file.ts`). It is stable JSON, parsed against
`src/ingest/claims/claims-schema.ts` (a claim's game is checked against the snapshot's own `GameSchema`), about 2.4 MB for field
hockey and 4.8 MB for volleyball; a run warns over `CLAIMS_WARN_BYTES` (6,000,000). Abridged, one fixture:

```jsonc
{
  "schemaVersion": 1,
  "sport": "field-hockey",
  "fetchedAt": "2026-11-15T12:28:58.170Z",   // the run that wrote it; equals the fetchedAt of the snapshot beside it
  "fixtures": [                               // sorted by id, code-unit order
    {
      "id": "2026-09-30-santa-catalina-at-salinas",   // our id, minted once, never published
      "claims": {                                     // keyed by source; sblive, cifss and vnn hold a list sorted by ref
        "maxpreps": { "ref": "1b7ee7fb-…", "game": { /* the contest as toGame built it */ } },
        "official": { "ref": "pcal:2026-10-01:santa-catalina@salinas",   // the league fixture's own id
                      "stamp": { /* … */ },
                      "lastMatch": { "contestId": "1b7ee7fb-…", "stamp": { /* … */ } } },
        "sblive":   [ { "ref": "contest:1b7ee7fb-…", "conflict": { /* … */ } } ]
      },
      "published": [ { "contestId": "1b7ee7fb-…" } ]  // every contest id the fixture's game was published under
    }
  ]
}
```

Every claim has a `ref` (the source's own key for the row) and a `seenAt`, the `fetchedAt` of the last run that saw
it. A `seenAt` equal to the file's `fetchedAt` is left out of the file, and so is a MaxPreps game's
`provenance.fetchedAt` (it equals the claim's `seenAt`), so a run over unchanged upstream changes the file's stamp and
nothing else; reading restores both. A fixture's `published` lists the contest ids its game has been published under, in
the order it first was (`PublishedUnder`): each with the `seenAt` of the last run that published it so, left out on
disk when it equals the file's `fetchedAt`, and, for an editor's listing (`official:`), the `builtAt` of the run that
first built it. The sources are `maxpreps`, `teamsideline`, `official`, `sblive`, `cifss`, `sdsSheet`, `vnn`,
`box` and `editor` (`ClaimSource`, `src/ingest/claims/types.ts`). A fixture left with no claim is not written.

**Fixture identity** (`src/ingest/claims/identity.ts`). A fixture's id is `<dateKey>-<away>-at-<home>`, each side by its
registry slug or, for a school outside the registry, by the name key the cross-source joins use (`name:` and the
letters and digits of the name, `sideJoinKey`), with `~2`, `~3` … for two games of one pair on one day, in minting
order. A fixture the ledger links to a MaxPreps contest is named by the ledger's `fixtureKey`, the same form. The id is
minted once, from the claim that creates the fixture, and never changes afterwards, not when a later run corrects the
day; an id (or an alias of a merged fixture) is never minted twice. Identity is by stored ref: a source row always
lands on the fixture that already holds its `(source, ref)`, so the same MaxPreps contest, league fixture or si.com
row is the same fixture run after run. When MaxPreps lists a game that si.com's rule 2, the San Diego sheet or an
editor's listing published first (`sblive:`, `cifsds:` or `official:`), the contest's claim, on a fixture created this
run, joins the fixture of that game (`joinSupersededFixtures`, `ClaimStore.merge`, `src/ingest/claims/supersede.ts`): the new
fixture's id becomes an alias of the old one, whose id the game keeps, and `published` holds both contest ids. A claim
that evidence sources and write-backs keep about an already published game goes to the fixture that game is
(`src/ingest/claims/published.ts`): a MaxPreps contest's, a `cifsds:` game's (found by its sheet claim), an `official:`
listing's (named by its `fixtureKey`) or an `sblive:` game's (found by its fill).

**The claims, source by source.** "Decides" is the cross-game rule (it reads the whole view and decides which game
each row is about; it changes no game), "applies" is the per-game function that writes one decision onto one game.
"Not read" is what a run that did not read the source does with the stored claims.

| Source (claim `ref`) | The claim holds | Collected | Decides | Applies | When the source is not read |
|---|---|---|---|---|---|
| `maxpreps` (the contest GUID) | the contest as `toGame` builds it with no ledger fact applied (`game`); on a seeded claim, `reconstructed` | step 06, `collectMaxprepsClaims` (`src/ingest/claims/sources/maxpreps-claims.ts`) over the rows of step 05 | `matchMaxpreps`: the editor's rejected rows and the ghost teams dropped, phantom pairs deduped, the carry | `resolveMaxprepsClaim`: the editor's day, then its host (`src/ingest/claims/resolve.ts`) | a side's feed failed or was not fetched: the claim is carried while the contest is neither dropped nor reported Deleted, and the game is folded from the fixture's stored claims (caveat 2); a frozen league keeps the claims the run started with (`keepFrozenClaims`, `guards`) |
| `official` (the league fixture's id, `division:date:away@home`) | the document row as read (`fixture`), the stamp, and `lastMatch`: the contest and stamp the last publication showed, with the notes the game showed beside the stamp (`leagueFlagNote`, `hostNote`); a row no game matched sits on a fixture of its own | step 07, `src/ingest/pipeline/steps/official-step.ts` (SCVAL's PDFs live, the bundled BVAL, PCAL and MCAL files) | `decideOfficialMatches` (`src/ingest/official/match.ts`) | `applyOfficialDecision`: the stamp, its league-flag and host notes, or the classification note | a division not read (a grid failed or parsed empty, `--no-official`, a bundled file that failed validation): `carryOfficialFromClaims` gives each game of it the stamp its contest last showed, no notes, and brings the division's unmatched rows back; with the claims file alone, a league the run does not read is carried the same way with the notes (caveat 5) |
| `sblive` (the si.com row's game id; `contest:<id>` for a disagreement mark) | a fill (rule 2: the whole `sblive:` game as published; rules 3 and 4: the value written onto the contest), with the row when the run read it, or a disagreement (`conflict`) with the scores the game showed beside it | step 08, `src/ingest/pipeline/steps/sblive-step.ts` | `decideBackfill` (rules 2 to 4 and the carry, rule 10, `src/ingest/crosscheck/backfill.ts`) and `decideReconcile` (rule 5, `src/ingest/crosscheck/sblive-crosscheck.ts`) | `applyBackfillDecision`, then `applyReconcile`; rule 2's games enter the view after the official stage, each on a fixture created from its row (`createSbliveFixtures`) | rule 10 re-applies the stored fills where still eligible (`storedFillsOf`) and a disagreement is kept while its game shows the scores it was published beside (`carriedConflicts`); the cross-check report is carried from the previous snapshot (caveat 4) |
| `vnn` (`<school>:contest:<id>`) | `applied`: the venue name and address and the confirmed start time the game showed when published, whatever wrote them | step 09, `stepVnn` in `src/ingest/pipeline/steps/school-calendars-step.ts` | `decideVnn` over the events read; `decideVnnCarry` for a school whose calendar did not answer | `applyVnnStageDecision`: the events' decision, then the carry's | per school: the claims fill a hole with what the game last showed (`vnnPublishedFrom`); only with a previous snapshot. A claim never creates a fixture |
| `sdsSheet` (`<division>:<slugA>~<slugB>`, the pair sorted) | the sheet's result or its game to play as last published (the row without its host), the `host`, and, in `published`, the `contestId` and `dateLocal` of the game it was published on and, on a game the sheet scored or only the sheet has, the `fetchedAt` the game showed (the run that wrote the sheet's score, or built the game) | step 09, `src/ingest/pipeline/steps/sds-sheet-step.ts` | `decideSdsSheet` (`src/ingest/crosscheck/sds-sheet-results.ts`) | `applySdsSheetDecision`: the sheet's score (rule 2) or time (rule 4); a game only the sheet has (`cifsds:`, rules 3 and 5) enters the view on a fixture created from its row (`createSheetFixtures`) | per tab: the rows the previous publication showed, read back in its order (`storedSheetRows`) |
| `cifss` (`contest:<id>`) | the cross-check report's conflict row for the game: the cifsshome.org score and its link | step 11b, `src/ingest/pipeline/steps/cifss-step.ts` (the report), recorded by `recordCifssClaims` | none: evidence only, handed to each game by `cifssEvidenceFrom` | `finalizeResult` (`withCifssScore`) at stage `results` | the report itself is carried over this run's games when a Section was not read in full; the claims are replaced every run by the report's rows (with the claims file alone and no report to carry, the stored claims stay) |
| `box` (the contest) | the sides' box-score entry of the player-stats file, by team slug | the run, from `<data dir>/player-stats.json` (none with `--fixtures`), recorded by `recordBoxClaims` | none: evidence only, handed over by `boxEvidenceOf` | `finalizeResult` (`withBoxScore`) at stage `results` | the results step leaves each game's box evidence as the game holds it, and the stored claims stay until the end of the run, when `writeBackBoxClaims` rewrites them from the published games, so a carried contest shows the box score it was last published with |
| `editor` (the ledger's `fixtureKey`) | the ledger's `CanonicalFixture` | `ledgerEditor` when the run's context is built, put on the store by `attachEditorClaims` | `matchMaxpreps` (rejected rows), the results step (listings, `ledgerProblems`), the official and si.com steps (moves) | `resolveMaxprepsClaim` (day and host), `finalizeResult` (result corrections) | never carried: rebuilt from the ledger every run, written to the file for information, discarded on read; a listing's fixture keeps its `published` history, which holds the stamp the listing was built with |

**The stage driver** (`src/ingest/pipeline/run.ts`, `src/ingest/claims/view.ts`, `src/ingest/claims/resolve.ts`). The run keeps a view: the
fixtures it publishes, in order, and the decisions each stage has taken about them. At each game stage, in the order
`primary`, `official`, `sblive`, `vnn`, `sdsSheet`, `classify`, `guards`, `results`, three things happen:

1. COLLECT. The step reads its source. A source not read this run is carried from its stored claims, as the table says.
2. MATCH. The step decides over `state.games`, the view resolved through the stage before: which game each row is
   about (by contest id), which games enter the view (si.com's rule-2 games, the sheet's games, the editor's
   listings), and the re-sort a step applies to its list. The view's order is never derived from the
   ids: several rules decide by list order (the official matcher takes the first game, the backfill keeps a used set,
   the sheet takes the first candidate).
3. RESOLVE. The run records the decisions in the view and assigns `state.games` to the view resolved through this stage:
   each fixture's claims folded with its decisions, stage by stage, by `applyStage`. `publish` in `runPipeline` is the
   one place `state.games` is assigned.

| Stage | Step | What the run records | What resolves it |
|---|---|---|---|
| `primary` | 06 | the view's order; which contests and editor listings are carried | `resolveMaxprepsClaim`, or `resolveCarriedClaims` for a carried one |
| `official` | 07 | each contest's decisions, in the order taken | `applyOfficialDecision` |
| `sblive` | 08 | the rule-2 games entering; fills and disagreements by contest | `applyBackfillDecision`, `applyReconcile` |
| `vnn` | 09 | each contest's events and carry decisions | `applyVnnStageDecision` |
| `sdsSheet` | 09 | the sheet's decisions by contest; its games entering; the sheet's order | `applySdsSheetDecision` |
| `classify` | 10 | the official step's degraded divisions | `classifyGames`, then `settleLevelFinal` |
| `guards` | 11 | a frozen league's games leaving the view and its previous snapshot's games coming back (with the claims file alone, they stay, as carried from the claims) | the game as last published |
| `results` | 11c | the editor's listings entering; the cifss and box evidence by contest | `finalizeResult` with the editor's result corrections |

The cifsshome.org cross-check (11b) runs between `guards` and `results`; standings (12) and assembly (13) follow.
`resolveView` is pure: the claims file as a run wrote it, read back, with the run's decisions and view order, resolves
to the games the snapshot published before assembly gave them their URLs and content dates
(`tests/ingest/claims/resolve.test.ts`). The official and si.com steps are injectable (`PipelineSteps`) and keep a game-list
contract: their decisions come with their result or are read off the games they return
(`decisionsFromOfficialStep`, `decisionsFromSbliveStep`), and a step whose games cannot be read as decisions broke the
contract and is handled as one that threw (logged, the run goes on without its contribution).

**Where the implementation differs from "everything from claims".**

1. **Match and resolve alternate, stage by stage; they do not run once each.** A later stage's rule reads the games
   the stages before it produced: si.com's rule 2 consumes the official step's unmatched fixtures, the sheet's rules
   apply to the games as the earlier stages left them, and classification runs over the games the sheet added. So each
   stage decides over the view as resolved through the stage before, and only then is the next stage's input fixed.
   No rule decides from a game's claims alone.
2. **A MaxPreps contest or editor listing whose feed was not read is carried by identity and built from its
   fixture's stored claims.** When a side's feed failed or was not fetched, the stored claim stays on its fixture and
   the contest is carried: its game is folded by `resolveCarriedClaims` (`src/ingest/claims/resolve.ts`) as the MaxPreps
   claim on the editor's day and host, then what the last publication showed from each other source, read from that
   source's claim on the fixture (the official step's league-flag note, si.com's fill or disagreement, a school
   calendar's venue and confirmed start time, the sheet's score or time, the cifsshome.org and box-score evidence, the
   editor's result corrections), with the classification cleared. It is recorded as the fixture's `carried`
   decision. Those claims are the last publication's, written back at the end of every run, so what the other sources
   added to the game stays for as long as its feed is not read, even where that source was read this run and would now
   decide otherwise; the later stages decide the classification again as they decide a fresh game's. An editor listing
   (`official:`) the last run published that touches an unread feed is carried the same way: it is rebuilt from the
   ledger with the stamp of the run that first built it, which its fixture keeps in `published` (`builtAt`), and then
   folded from the fixture's claims. No carried game is read from the previous snapshot. The carry's guards are in
   §5.1.
3. **The sheet, official, si.com, school-calendar and box claims are rewritten at the end of the run from what was
   published.** After assembly, `writeBackSbliveClaims`, `writeBackSheetClaims`, `writeBackOfficialClaims`,
   `writeBackVnnClaims` and `writeBackBoxClaims` replace those sources' claims with what `snapshot.games` and
   `snapshot.officialFixtures` show, in that order, because an `sblive:` game's fixture is found by its fill and a
   `cifsds:` game's by its sheet claim; `recordPublished` then adds each game's contest id to its fixture's
   `published`. They are the last publication, not a copy of the read: a claim keeps the row as read when the run read
   it, else the row it held, and is stamped `fetchedAt` unless its source (its division, tab, school or si.com row)
   was not read this run and it shows what it showed before, so `seenAt` says when it was last read; a box claim keeps
   its stored `seenAt` while it holds the same. The `maxpreps` claims are replaced when step 06 reads the feeds, and
   the `cifss` claims when the report is recorded.
4. **Run-history reads stay on the previous snapshot.** What is about the last run rather than about a game is not a
   claim: a frozen league's games, unmatched official fixtures and division classification (`guards`, a publication
   rule), and the MaxPreps claims seeded from those games when the stored claims lack one (`keepFrozenClaims`);
   `leagueHealth` and everything that reads it (the league's `lastFreshAt`, the finals regression, the 80% systemic
   check, each division's `previousCountedFinals`); the reported standings rows of a table that failed; the si.com and
   cifsshome.org cross-check reports and the CCS calendar and brackets that are carried; `carriedFrom` stamps; an
   empty feed read as a failure when the previous snapshot holds games for the team; whether a missing feed counts as
   carried; each game's slug and aliases; `contentRemovals` and the content dates (`contentChangedAt`); and the
   `supersededGames` entries carried from earlier runs or made from a league's own schedule. A carried contest is
   not read from the previous snapshot (caveat 2), and the `supersededGames` entries for an si.com, sheet or listing
   game that a MaxPreps contest took over are read from the fixtures' `published` history (`src/ingest/claims/supersede.ts`).
5. **With no claims file, the claims are seeded from the previous snapshot; a claims file with no previous snapshot
   is used on its own.** `prepareRun` hands the context the file beside the previous snapshot only when it was written
   by the same run for the same sport (its `fetchedAt` equals the snapshot's and its `sport` matches); a missing,
   unparsable or mismatched file is logged (a warning when unparsable) and the claims are seeded by
   `claimsFromSnapshot` (`src/ingest/claims/from-snapshot.ts`) from the loaded snapshot. `prepareRun` hands a run with no
   previous snapshot no file, so the store starts empty and nothing is carried, whatever file lies beside `--out`. A
   context given a claims file and no previous snapshot (`claimsAlone`) takes the file as its only record of the last
   publication and resolves the games published with it: every contest is carried and folded from its claims, the
   official step carries the divisions of a league the run does not read from the official claims with the notes
   each stamp came with, the si.com step re-applies the stored fills, the guards keep a league the run does not read
   as the claims give it, with its si.com rule-2 games from the si.com claims (where a run with a previous snapshot
   freezes it to that snapshot's games), and the results step weighs the stored cifsshome.org and box-score claims.
   `tests/ingest/claims/claims-alone.test.ts` compares every field of every game with the snapshot written with the file but
   `aliases` and `provenance.contentChangedAt`, which assembly derives from the previous snapshot. A seeded MaxPreps
   claim is the contest
   `toGame` built, recovered by undoing the later steps in reverse order; where a step's input is lost, the claim holds
   the merged value or a reconstruction and names the field in `reconstructed` (`dateUtc`, `isDateTba`, `isTimeTba`,
   `flags`, `decider`, `forfeit`, `resultConflict`, `status`, `venue`, `site`, `seenAt`, `shootout`). Each is a field
   that resolve writes again while the fact that merged it stands, and the next run that reads the team's feed
   replaces the claim with an exact one. The other sources' claims are seeded by the same write-back functions a run
   ends with, from the games they show.
6. **The ledger's defaults remain for everything that is not the pipeline.** The pipeline reads the ledger as the
   editor's claims and passes its slices to every rule explicitly; `LEDGER_VIEW` and `EXCLUSIONS` stay as the rule
   modules' default parameters for the snapshot loader, the site's reads, the JV script and the tests (§4.1).

**Seeding.** `pnpm claims-seed` (`pnpm tsx scripts/by-hand/claims-seed.ts`) writes the claims file beside the committed
snapshot, seeded from it and stamped with its `fetchedAt`, so that the next scheduled run reads the file and does not
seed again; the editor's claims of the current ledger are included, as a run writes them. `SCVAL_SPORT=basketball pnpm
claims-seed` does it for another sport, and `--snapshot <path>` for the snapshot at that path. It reads no network. A
corpus (or a variant) whose manifest names a `previous` snapshot may name `previousClaims`, the claims file written
beside it; it is copied beside `--out` with the snapshot, and without one the run seeds from `previous`.

**Checking byte identity.** `pnpm claims-diff [--rev <rev>]` (`pnpm tsx scripts/by-hand/claims-diff.ts`; dev only, not in CI)
runs every offline corpus, each variant over `all-2026-10-02`, each base corpus again over its own output and claims
file, and the si.com cases (not read, down, read whole after a run with fills, from that run and from the committed
snapshot and claims file; a rule-2 game MaxPreps lists later), through `scripts/refresh/fetch-data.ts` on a revision (default
`HEAD`, a temporary git worktree) and on the working tree. It prints one line per run and file and exits 1 when any
`snapshot.json` or `snapshot.meta.json` differs; the claims file is not compared.

The tests, in `tests/ingest/claims/`. That the pipeline publishes what it should rests on the corpus tests, which call
the rules through the list forms in `tests/support/list-steps.ts` (used only by tests), and on
`pnpm claims-diff --rev <commit>`. `official.test.ts` still reads one stage's record with `SCVAL_STAGE_TRACE=1`
(`StageTrace`, `ctx.trace`; off in every real run). `resolve.test.ts` holds the pure-resolve property;
`claims-alone.test.ts` that a run given only a claims file publishes the games written with it (caveat 5);
`carry-fold.test.ts` that every MaxPreps game of a snapshot is its fixture's claims folded; `frozen.test.ts` that a
frozen league keeps its MaxPreps claims; `supersede.test.ts` that a contest taking over another source's game joins its
fixture; `empty-editor.test.ts` the ledger boundary of §4.1; `boundary.test.ts` that the site and the snapshot loader do
not reach `src/ingest/claims/`; and `tests/refresh/claims-committed.test.ts`, which every refresh runs, that each
committed claims file parses, is written as the pipeline writes it and is for its sport, and, when its `fetchedAt` is
its snapshot's, gives every MaxPreps game of the snapshot a claim.

**In the workflows.** A refresh commits the sport's claims file with its snapshot, and when only the run's timestamp moved
puts it back with the snapshot (`scripts/refresh/season/commit.ts`).

### 4.3 The off-campus table: where a game its host plays elsewhere is

No source gives a game an address, so a home game has its host's campus (`src/store/season/venue.ts` `gameAddress`),
which is wrong where the host plays at another school, a park or a college. MaxPreps' location note often says so, but it
is free text: event names, "Senior Night", the host's own campus under another name, and now and then the visitor's
school. So no rule reads it. `src/domain/off-campus/` (one file per sport, `shape.ts` the types) says by hand what each
such note means:

- `notes`, by host and note: a registry school, whose address and Directions the game then has; another place, by its
  name, with no address; or null, where the note only says that the game is not at the host's (an event at another
  school) or another source contradicts it. The host's own slug means its own campus, under another name or a typing error.
- `seasons`: a team whose home games of one season are all at another school. In 2026-27 that is Mountain View, at Los
  Altos in volleyball and basketball: work on Mountain View's gyms runs to the summer of 2027 (Mountain View Voice, Aug
  14, 2026), and MaxPreps' notes on eighteen of its home games say Los Altos (read 2026-12-24). A game whose note
  names another place is there, not at Los Altos. An entry ends with its season.
- `games`: single games no note places. Twenty-one are the AAA's (`aaa.ts`): its schedules give each game a site beside its
  home team, and KIPP San Francisco, Marshall, Sterne, Wallenberg, Lycée Français and City Arts and Leadership host at other schools' gyms and at
  halls in the city. Others are tournament games whose host is a guess of MaxPreps': the PCAL's December basketball at
  Salinas, and 62 volleyball matches and two soccer games with nothing to say whose gym or field they were on, which
  print no school's address.
- `mistakenNotes`: ten SCCAL girls soccer games and a PCAL volleyball match whose note names the visitor's school, while
  the league's schedule or the match's own stream has them at their host's. The host's address stands, and the page prints the citation in the note's place.

The header, the list row, the Next card, Details and the event's JSON-LD all read `offCampusPlace` in
`src/store/season/venue.ts`, on the varsity, JV and freshman pages alike, so none names the host's campus for a game
that is elsewhere. The host, the sides and the league are not touched: a game at a neutral site, or hosted by the other
school, belongs to the ledger (§4.1). `SCVAL_SPORT=<sport> pnpm off-campus` prints the entries no game answers to any
more, and the notes that seem to name another place and that nobody has read into the table, which are also warnings on a
refresh's run page. Such a note changes nothing until someone adds it. A tournament's name is not listed, though its
games can be at another school.
