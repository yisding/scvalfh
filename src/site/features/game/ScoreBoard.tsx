import Link from 'next/link';

import { crossLevelOpponentOf, crossLevelSub } from '../../../domain/games/cross-level';
import { longDate, timeOfDayPT } from '../../../core/dates';
import { gameAddress, offCampusPlace } from '../../../store/season/venue';
import { getTeamBySlug } from '../../../catalog/teams/teams';
import type { Game } from '../../../model/game';

import { NON_MEMBER_NOTE, lostAttr, rowState, wonAttr } from '../../shared/games/row-parts';
import GhostMonogram from '../../ui/GhostMonogram';
import StatusLabel from '../../shared/games/StatusLabel';
import TeamMonogram from '../../ui/TeamMonogram';
import { describeGame, statusLabelIsTime, type GameDisplay, type SideView } from '../../shared/games/describe-game';
import { sourceMarkWords } from '../../shared/games/source-mark';

/**
 * The /game/[id] header (DESIGN §33): the status line, then two stacked team rows, away over home,
 * each a 56px logo, the name (a link to the team's page), what the page wants under it (the record
 * and whose table it is from), and the score at the row's end. ONE layout at every width, left-aligned
 * and capped at 34rem by `.sx-scoreboard`; the winner is bold and the losing side grey
 * (`data-won` / `data-lost`), a tie and a game still to play leave both sides alone.
 *
 * The two team rows are the page's `<h1>`: its accessible name is the game's own sentence
 * (`describeGame`), then the two names as links. The scores, seeds and records beside them are
 * `aria-hidden`, since the sentence already says them.
 *
 * A side outside the registry has no page here and no record: its name is plain text beside the
 * ghost square its rows use, with NON_MEMBER_NOTE under it.
 *
 * `GameFacts` is the list under the board: the date (the link back to that score day) and the start
 * time, where it is played, the words for a score that is not MaxPreps' own (the legend of the `†`
 * the status line carries, DATA-SOURCES §5.2), and the short Updated stamp when the page passes one.
 */
export interface ScoreBoardSideMeta {
  sub?: string | null;
  /** The side's seed in a seeded bracket: printed as `#7` after the name. */
  seed?: number | null;
}

export interface ScoreBoardProps {
  game: Game;
  home?: ScoreBoardSideMeta;
  away?: ScoreBoardSideMeta;
}

/**
 * The line under a side outside the registry. MaxPreps' cross-level placeholder (src/domain/games/cross-level.ts) is
 * not a school this site does not follow: it is no school, and gets its own line.
 */
function outsideLine(game: Game, teamId: string | null): string {
  return crossLevelOpponentOf(teamId) ? crossLevelSub(game) : NON_MEMBER_NOTE;
}

function BoardSide({
  side,
  outside,
  which,
  meta,
  decided,
  showScore,
}: {
  side: SideView;
  /** The line under the side's name when it is outside the registry (outsideLine). */
  outside: string;
  which: 'away' | 'home';
  meta: ScoreBoardSideMeta | undefined;
  decided: boolean;
  showScore: boolean;
}) {
  const team = side.slug ? getTeamBySlug(side.slug) : undefined;
  const sub = meta?.sub ?? (team ? null : outside);
  const won = decided ? wonAttr(side) : undefined;
  const lost = decided ? lostAttr(side) : undefined;
  return (
    <>
      <span
        className={showScore ? 'sx-sb-team' : 'sx-sb-team col-span-full'}
        data-side={which}
        data-team-slug={team?.slug}
        data-won={won}
        data-lost={lost}
      >
        {team ? (
          <TeamMonogram team={team} size={56} />
        ) : (
          <GhostMonogram name={side.name} size={56} title={outside} />
        )}{' '}
        <span className="min-w-0">
          {team ? (
            <Link href={`/teams/${team.slug}`} prefetch={false} className="sx-teamlink">
              {team.name}
            </Link>
          ) : (
            side.name
          )}
          {meta?.seed !== null && meta?.seed !== undefined ? (
            <>
              {' '}
              <span className="sx-seed sx-num" aria-hidden="true">
                #{meta.seed}
              </span>
            </>
          ) : null}
          {/* A space before the block line, for the page's plain text ("El Capitan 2-4-0 Metro South Bay");
              the line break swallows it, so none is drawn. Likewise between the board's grid cells. */}
          {sub ? ' ' : null}
          {sub ? <small aria-hidden={team ? 'true' : undefined}>{sub}</small> : null}
        </span>
      </span>{' '}
      {showScore ? (
        <span className="sx-num sx-sb-score" data-side={which} data-won={won} data-lost={lost} aria-hidden="true">
          {side.glyph}
        </span>
      ) : null}
    </>
  );
}

/**
 * The status line's words: `Final, overtime`, `Postponed`; a start time for a game still to play (never "Live":
 * row-parts.tsx rowState).
 */
function BoardStatus({ game, display }: { game: Game; display: GameDisplay }) {
  if (statusLabelIsTime(game, display.statusLabel)) {
    return <span className="sx-num">{game.isTimeTba ? 'Time TBA' : timeOfDayPT(game.dateLocal)}</span>;
  }
  return <StatusLabel display={display} showChips={false} />;
}

export function ScoreBoard({ game, home, away }: ScoreBoardProps) {
  const display = describeGame(game);
  const decided = rowState(display) === 'final';
  const showScore = display.showScores && display.away.hasScore && display.home.hasScore;
  return (
    <div className="sx-scoreboard">
      <span className="sx-sb-status" aria-hidden="true">
        <BoardStatus game={game} display={display} />
      </span>{' '}
      {/* The h1 takes the board's two columns (subgrid), so each score still sits at its row's end. */}
      <h1 className="col-span-full m-0 grid grid-cols-subgrid items-center gap-y-2 font-sans">
        <span className="sr-only">
          {display.sentence}
          {display.sourceMark !== null ? ` ${sourceMarkWords(display.sourceMark)}.` : ''}{' '}
        </span>
        {/* Away before home, the same order as every list on the site. */}
        <BoardSide side={display.away} outside={outsideLine(game, game.away.teamId)} which="away" meta={away} decided={decided} showScore={showScore} />{' '}
        <BoardSide side={display.home} outside={outsideLine(game, game.home.teamId)} which="home" meta={home} decided={decided} showScore={showScore} />
      </h1>
    </div>
  );
}

export interface GameFactsProps {
  game: Game;
  /** `<LastUpdated variant="time" … />` while the game is today's and still to play; omitted otherwise. */
  stamp?: React.ReactNode;
  /**
   * Where the date links: `/scores/<date>` by default; a JV game on a date with no varsity game links its league's JV
   * season.
   */
  dayHref?: string;
  /**
   * Leave out the status note ("We will update when MaxPreps posts it."): for a JV game whose MaxPreps score is
   * withheld (src/domain/levels/jv-copied-scores.ts), MaxPreps has posted one, and the page's own note says why it is
   * not shown.
   */
  omitStatusNote?: boolean;
}

/** The facts under the board, one item each: when (the date links its score day), where, the score's source. */
export function GameFacts({ game, stamp, dayHref, omitStatusNote = false }: GameFactsProps) {
  const display = describeGame(game);
  // A game still to play has its start time as the board's status line; it is not said again here.
  const timeAbove = statusLabelIsTime(game, display.statusLabel);
  // Where: the venue's own name when a source gave one; else the league final's fixed site; else, for a game its host
  // plays off campus, the school or the place it is at, and nothing where nobody says; else the host's school. The
  // street address and Directions are in Details.
  const at = gameAddress(game);
  const elsewhere = offCampusPlace(game);
  const host = elsewhere ? elsewhere.school : game.home.slug ? getTeamBySlug(game.home.slug) : undefined;
  const where = game.venue.name
    ? game.venue.name
    : at?.source === 'final-site' && at.school
      ? `at ${at.school.name}`
      : game.site === 'neutral'
        ? 'Neutral site'
        : crossLevelOpponentOf(game.home.teamId)
          ? // MaxPreps' cross-level placeholder hosts (src/domain/games/cross-level.ts): it is no school, so it has no
            // campus. One that a correction put there is a team of the school MaxPreps names.
            game.provenance.levelCorrection
            ? `at ${game.provenance.levelCorrection.maxprepsName}`
            : 'Away; MaxPreps does not name the host'
        : host
          ? // A school named for its city (Salinas, in Salinas) says the place once.
            host.name.includes(host.city)
            ? `at ${host.name}`
            : `at ${host.name}, ${host.city}`
          : elsewhere
            ? elsewhere.place && `at ${elsewhere.place}`
            : `at ${game.home.name}`;
  return (
    <ul className="sx-metalist">
      <li>
        {/* A game still to play has its time above, so the date is alone on its item: a 24px target (WCAG 2.5.8), as
            the league link above the board is, on the list's own 24px line. */}
        <Link href={dayHref ?? `/scores/${game.dateKey}`} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
          {longDate(game.dateLocal)}
        </Link>
        {timeAbove ? '' : game.isTimeTba ? ', time TBA' : `, ${timeOfDayPT(game.dateLocal)}`}
      </li>
      {where ? <li>{where}</li> : null}
      {display.note && !omitStatusNote ? <li>{display.note}</li> : null}
      {/* The legend for the status line's † (a footnote mark is never left unexplained). */}
      {display.sourceMark !== null ? <li>&dagger; {sourceMarkWords(display.sourceMark)}</li> : null}
      {stamp ? <li>{stamp}</li> : null}
    </ul>
  );
}

export default ScoreBoard;
