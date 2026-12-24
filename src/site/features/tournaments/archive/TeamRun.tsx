import ResultChip from '../../../shared/games/ResultChip';
import type { RunGameModel } from './division-view';

/**
 * One team's games at an archived division, in the order it played them (DESIGN §71.2): what each was, the result, the
 * score with the team's own goals first, and the opponent. How the champion won, and what opens under every other team.
 */
export function TeamRun({ games }: { games: readonly RunGameModel[] }) {
  return (
    <ul className="sx-run">
      {games.map((g) => (
        <li key={g.key}>
          <span>{g.label}</span> <ResultChip kind={g.chip} size={16} /> <span className="sx-num font-semibold">{g.score}</span>{' '}
          <span>
            v {g.opponent}
            {g.note ? <span className="text-ink-2">, {g.note}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default TeamRun;
