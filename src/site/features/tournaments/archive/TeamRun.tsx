import ResultChip from '../../../shared/games/ResultChip';
import TeamName from './TeamName';
import type { RunGameModel } from './division-view';

/**
 * One team's games at an archived division, in the order it played them (DESIGN §74.2): what each was, the result, the
 * score with the team's own goals first, and the opponent. How the champion won, its opponents `linked` to their clubs, and
 * what opens under every other team, where they are plain: each is in the list the run is folded in.
 */
export function TeamRun({ games, linked = false }: { games: readonly RunGameModel[]; linked?: boolean }) {
  return (
    <ul className="sx-run">
      {games.map((g) => (
        <li key={g.key}>
          <span>{g.label}</span> <ResultChip kind={g.chip} size={16} /> <span className="sx-num font-semibold">{g.score}</span>{' '}
          <span>
            v {linked ? <TeamName team={{ ...g.opponent, california: false }} /> : g.opponent.name}
            {g.note ? <span className="text-ink-2">, {g.note}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default TeamRun;
