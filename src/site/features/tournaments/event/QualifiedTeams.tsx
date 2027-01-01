import Link from 'next/link';

import { plural } from '../../../../core/words';
import { FollowedName } from './ClubTeamRows';
import type { CrossoverResultModel } from './model/crossover-results';
import type { TeamRef } from './model/event-model';
import { sidePlays, type SideModel } from './model/sides';
import type { QualifiedDivisionModel } from './qualify-view';

/**
 * One age group's qualified teams at one NITQ site (DESIGN §49.7, §74.4), the same on the season's page and the site's:
 * the pool winners as the games they played each other, the winner first and in bold ("**Pinnacle Sky** 5–3 Texas
 * Pride Red"), then the winners of the 2nd v 3rd crossovers. A site with no 1st v 1st game lists its teams alone. Where no
 * source says how many go on (`places` null), the same games, and no word of who has qualified.
 *
 * `scores` prints each 2nd v 3rd winner as its game too; the season's page, a list of every site, has the names alone,
 * and folds them (`fold`) for a site before the latest one. The games between pool winners are never folded.
 */
export function QualifiedTeams({
  division,
  scores,
  fold = false,
}: {
  division: Pick<QualifiedDivisionModel, 'teams' | 'winners' | 'others' | 'places'>;
  scores: boolean;
  fold?: boolean;
}) {
  const { teams, winners, others, places } = division;
  if (winners.length === 0 && places !== null) return <TeamNames teams={teams.map((t) => t.team)} />;
  const through = new Set(teams.map((t) => t.team.id));
  const both = winners.every((g) => g.sides.every((s) => !sidePlays(s) || through.has(s.team!.id)));
  return (
    <>
      {winners.length > 0 ? (
        <>
          <p className="mt-2 mb-0 text-cell font-semibold text-ink">1st v 1st{both ? ', both already qualified' : ''}</p>
          <ul className="m-0 list-none p-0">
            {winners.map((g) => (
              <li key={g.key} className={ROW}>
                <ResultLine game={g} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <Others heading="Won a 2nd v 3rd crossover" teams={others.filter((t) => t.game)} scores={scores} fold={fold} />
      <Others heading="Also on USA Field Hockey’s list" teams={others.filter((t) => !t.game)} scores={false} fold={fold} />
    </>
  );
}

function Others({ heading, teams, scores, fold }: { heading: string; teams: QualifiedDivisionModel['others']; scores: boolean; fold: boolean }) {
  if (teams.length === 0) return null;
  const names = <TeamNames teams={teams.map((t) => t.team)} />;
  if (fold) {
    return (
      <details className="sx-disclosure">
        <summary>
          {heading} · {plural(teams.length, 'team')}
        </summary>
        {names}
      </details>
    );
  }
  return (
    <>
      <p className="mt-3 mb-0 text-cell font-semibold text-ink">{heading}</p>
      {scores ? (
        <ul className="m-0 list-none p-0">
          {teams.map((t) => (
            <li key={t.team.id} className={ROW}>
              <ResultLine game={t.game!} />
            </li>
          ))}
        </ul>
      ) : (
        names
      )}
    </>
  );
}

export const ROW = 'min-w-0 border-t border-hairline py-1.5 text-body';

/** A list of teams by name, in two columns where there is room. */
export const NAMES = 'm-0 grid list-none grid-cols-1 gap-x-4 p-0 sm:grid-cols-2';

/** A game as its result, the winner first and in bold: '**Pinnacle Sky** 5–3 Texas Pride Red'. */
export function ResultLine({ game }: { game: CrossoverResultModel }) {
  const [a, b] = game.sides;
  return (
    <>
      <Side side={a} />{' '}
      <span className={game.score ? 'sx-num font-semibold text-ink' : 'text-ink-2'}>{game.score ?? 'v'}</span> <Side side={b} />{' '}
      {game.note || game.when ? <span className="block text-cell text-ink-2">{game.note ?? game.when}</span> : null}
    </>
  );
}

function Side({ side }: { side: SideModel }) {
  if (!sidePlays(side)) return <span className="text-ink-2">{side.slot}</span>;
  return side.result === 'won' ? (
    <strong className="font-bold">
      <TeamLink team={side.team!} />
    </strong>
  ) : (
    <TeamLink team={side.team!} />
  );
}

/** A live event's team, linked to its page, with the star a follower sees. */
export function TeamLink({ team }: { team: TeamRef }) {
  return (
    <FollowedName slug={team.slug}>
      <Link href={team.href} prefetch={false} className="sx-link">
        {team.name}
      </Link>
    </FollowedName>
  );
}

function TeamNames({ teams }: { teams: readonly TeamRef[] }) {
  return (
    <ul className={NAMES}>
      {teams.map((t) => (
        <li key={t.id} className={ROW}>
          <TeamLink team={t} />
        </li>
      ))}
    </ul>
  );
}

export default QualifiedTeams;
