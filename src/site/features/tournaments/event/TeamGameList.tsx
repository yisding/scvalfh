import Link from 'next/link';

import ResultChip from '../../../shared/games/ResultChip';
import type { SideModel } from './model/sides';
import { FollowedName } from './ClubTeamRows';
import type { TeamGameModel } from './model/team-games';
import { ageBeside } from './team-row';
import { LiveOnly } from './LiveWords';
import { FEST_LIVE_OFF } from './live-window';

/**
 * One team's games, read from its side (DESIGN §35 §6), on the site's log-row grid (`.sx-logrow`): the venue's
 * day, the W/L/T chip, the score (own goals first) or the start time ET, the opponent, and the field. A
 * placement game is named as one ("Placement B3", with a link to its place in the bracket); one level at the
 * end says "Shoot-out, result not posted" (regs D.4: the feed has no shoot-out result, so neither side is called the
 * winner). A game in progress says "Live" and gives its score so far only while the event's short refreshes are
 * running (src/site/features/tournaments/event/live-window.ts); otherwise its row is a game still to play.
 *
 * `showTeam` (a club's merged schedule): the club's own team leads the opponent cell, with its division. Those rows
 * sit under day and slot headings that already say when (`slotted`), so they drop the day and the start time
 * and give the width to the two team names (`.sx-logrow[data-slotted]`): at 390px the repeated "Thu 10:00 AM"
 * left the names a 180px column, three or four lines a row. A slot with no result yet has no chip or score column
 * either (`data-slotted="plain"`); one result in the slot keeps both on every row, so its names stay aligned.
 */
export function TeamGameList({
  games,
  showTeam = false,
  slotted = false,
}: {
  games: readonly TeamGameModel[];
  showTeam?: boolean;
  slotted?: boolean;
}) {
  const plain = slotted && games.every((g) => g.score === null && !g.chip);
  return (
    <ul className="m-0 list-none p-0">
      {games.map((g) => (
        <li key={g.key} className="sx-logrow" data-slotted={plain ? 'plain' : slotted ? '' : undefined}>
          {/* The spaces between the cells are for the page's plain text (a search snippet): the row is
              a grid, which draws none of them. */}
          {slotted ? null : (
            <span className="leading-5">
              {g.day[0]} <span className="block text-cell">{g.day[1]}</span>
            </span>
          )}{' '}
          {plain ? null : <span>{g.chip ? <ResultChip kind={g.chip} size={20} /> : null}</span>}{' '}
          {plain ? null : g.score !== null && g.status === 'live' ? (
            // In progress: the score so far while the short refreshes run, else what a game still to play shows here.
            <span className="sx-num">
              <LiveOnly>{g.score}</LiveOnly>{' '}
              {slotted ? null : <span {...FEST_LIVE_OFF}>{g.time}</span>}
            </span>
          ) : g.score !== null ? (
            <span className="sx-num">{g.score}</span>
          ) : slotted ? (
            <span />
          ) : (
            <span className="sx-num" data-time="">
              {g.time}
            </span>
          )}{' '}
          <span className="sx-teamcell">
            <span>
              {showTeam ? (
                <>
                  <FollowedName slug={g.team.slug}>
                    <Link href={g.team.href} prefetch={false} className="sx-link">
                      {g.team.name}
                    </Link>
                  </FollowedName>
                  {ageBeside(g.team.name, g.team.divisionShort) ? <span className="text-ink-2"> ({g.team.divisionShort})</span> : null}{' '}
                </>
              ) : null}
              <span className="text-ink-2">v </span>
              <Opponent side={g.opponent} />{' '}
              {g.note || g.status === 'live' ? (
                <span className="block text-cell text-ink-2">
                  {g.status === 'live' ? <LiveOnly>{g.note ? 'Live · ' : 'Live'}</LiveOnly> : null}
                  {g.note}
                  {g.bracketHref ? (
                    <>
                      {' '}
                      <Link href={g.bracketHref} prefetch={false} className="sx-link">
                        {g.placementTitle}
                      </Link>
                    </>
                  ) : null}
                </span>
              ) : null}
            </span>
          </span>{' '}
          <span className="sx-logrow-note">{g.field}</span>
        </li>
      ))}
    </ul>
  );
}

function Opponent({ side }: { side: SideModel }) {
  if (side.state === 'team' || side.state === 'pool-complete') {
    return (
      <span data-fest-team={side.team!.slug}>
        <Link href={side.team!.href} prefetch={false} className="sx-link">
          {side.team!.name}
        </Link>
        <span className="sx-pin-note" hidden>
          {' Following '}
        </span>
      </span>
    );
  }
  return (
    <span className="text-ink-2">
      {side.slot}
      {side.state === 'provisional' ? (
        <>
          {' (now '}
          <Link href={side.team!.href} prefetch={false} className="sx-link">
            {side.team!.name}
          </Link>
          {')'}
        </>
      ) : null}
    </span>
  );
}

export default TeamGameList;
