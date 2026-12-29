# Standings

Every table is computed from individual games, by one engine, with each league's rules as data.

- The engine is `src/domain/standings/engine.ts`.
- The rules are one file a league in `src/catalog/leagues/config/<sport>/`, each beside the by-law it comes from.
- The sites print them at `/about#rules-<league>`. Field hockey's leagues are written out, with citations and worked cases,
  in [LEAGUE-RULES.md](LEAGUE-RULES.md).

## The order of a table

| Site | Teams are ordered by |
|---|---|
| field hockey, soccer, VAL soccer | points: 3 for a win, 1 for a tie, 0 for a loss |
| basketball, volleyball | winning percentage in league games |

Teams that are level are then separated by their league's own chain of tiebreaks. Three things differ between leagues, and
each changes results:

- **The chain.** Head-to-head comes first where a league has any tiebreak. After that come, by league, the record against
  the teams above or below, goals, points or sets between the tied teams, or a draw number.
- **Three or more teams level.** Most leagues split the group at the first stage that separates anyone, and start each
  part again from the first stage (`partition-restart`). BVAL everywhere, and MCAL, pick one team for the place and start
  again among the rest (`seed-one-restart`).
- **Where the chain ends.** Some rules cannot be computed: a coin flip, a coaches' vote, a section's points. Some leagues
  publish no tiebreak at all (`no-rule`). Then the teams **share the place**, and the page says which rule would decide it.
  The site never guesses an order.

Some leagues publish no points rule and no table. The EAL uses points only to name its champion, and Southern
California's leagues publish nothing we could find. The site still orders their tables, by its own 3-1-0 points, and says so
on the page (`orderScope`). The basketball and volleyball independents are in no league to publish a rule: the site orders
them by the share of games won, and says that instead.

A shared place uses competition ranking: two teams sharing 3rd are both 3rd, and the next is 5th. A team with no results
is listed last, unranked. A tie at the top becomes "co-champions" only when the league's regular season is over.

## Which games count

Only a game between two teams of the same division, played as a league game. A tournament game never counts, in any league
or sport, and a postseason game never does. How a league game is recognized is a setting of the league (`classification`):

| Setting | A game counts when | Used by |
|---|---|---|
| `official-fixtures` | it matches a fixture of the league's official schedule: the same day and home side, or the same pair moved by up to two weeks | BVAL and PCAL field hockey, MCAL; SCVAL and BVAL in the other sports; PCAL soccer |
| `contest-type` | MaxPreps marks it a league game | SCVAL field hockey (the official schedule corroborates it), the EAL |
| `membership` | both teams are in the division and it falls inside league play | every other league, where there is no schedule we can read |

An official league game with no result is listed under the table as missing once the day it is set for has passed (a moved
game's new day, not the schedule's). It is never counted, and never shown as 0-0.

## The result of a game

The score shown is the score in play. How the game was decided is kept apart (`Game.result`: the winner, how the game
ended, how sure the record is and what it rests on), so a shootout's tally is never a score. A level score counts as a win
where the source marks a winner in a competition that cannot end level.

`src/domain/results/result.ts` decides it from every source's score and flags, and from our own cited corrections in
`src/domain/corrections/`. Every source is wrong now and then, so they are weighed: a score that is not MaxPreps' is
published when two others agree on it and nothing supports MaxPreps'. LEAGUE-RULES.md, [How a game's result is read](LEAGUE-RULES.md#how-a-games-result-is-read-overtime-shootouts-and-level-scores), has
every case, in all the sports. When si.com's score may stand in for MaxPreps' is in
[pipeline.md](pipeline.md#maxpreps-and-sicom).

## Computed, not copied

MaxPreps publishes tables too. They are not used, because they do not always agree with MaxPreps' own games. Its row is kept
on every `Standing`, compared with ours, and a difference is flagged on the page. Where the cause is known (a team left out
of its table, games missing, another order), the page says the cause instead of raising a flag.
