import TeamName from './TeamName';
import type { ResultLineModel } from './result-line';

/**
 * Archived games as lines (DESIGN §74.2): the winner first and in bold, the score, the other side; then what the game
 * was, where no heading says it, a shoot-out, a forfeit or that no score was posted, and the day, time and field. Read aloud in the order drawn.
 */
export function ResultLines({ games }: { games: readonly ResultLineModel[] }) {
  return (
    <ul className="m-0 list-none p-0 sm:grid sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-3">
      {games.map((g) => (
        <li key={g.key} className="min-w-0 border-t border-hairline py-1.5 text-body">
          <ResultSentence game={g} />
          {/* The spaces between the lines are for the page's plain text (a search snippet). */}{' '}
          <span className="block text-cell text-ink-2">{[g.label, g.how, g.where].filter(Boolean).join(' · ')}</span>
        </li>
      ))}
    </ul>
  );
}

/** 'WC Eagles 7–0 Texas Pride': only a winner is bold, so a California team that lost is not. */
export function ResultSentence({ game: g }: { game: ResultLineModel }) {
  return (
    <>
      <TeamName team={{ ...g.sides[0], california: false }} strong={g.decided} /> <span className={g.score ? 'sx-num font-semibold' : 'text-ink-2'}>{g.score ?? 'v'}</span>{' '}
      <TeamName team={{ ...g.sides[1], california: false }} />
    </>
  );
}

export default ResultLines;
