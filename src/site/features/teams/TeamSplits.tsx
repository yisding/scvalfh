import { recordString } from '../../../domain/games/record-words';
import { streakString } from '../../words/form-words';
import { plural } from '../../../core/words';
import type { Record3 } from '../../../model/game';
import FormStrip from '../../shared/games/FormStrip';
import { MissingValue } from '../../ui/MissingValue';
import type { TeamPageView } from './team-view';

/**
 * The rail's "Last 5 league games" block (DESIGN §33): the form strip, oldest to newest, then three plain
 * rows: the league streak, and the home and away league records. A neutral-site row is added only for a
 * team that has played a league game at one. Each row says "league", because the schedule beside it also lists
 * the team's other games.
 *
 * A split with no games shows an em dash, spoken as "no home league games", never `0-0-0`: a record
 * of nothing played is not a record. A team with no league result has no strip and three dashes.
 */
const NO_GAMES = {
  'Home league record': 'no home league games',
  'Away league record': 'no away league games',
  'Neutral-site league record': 'no neutral-site league games',
} as const;

function splitValue(record: Record3 | null): string | null {
  if (!record || record.w + record.l + record.t === 0) return null;
  return recordString(record);
}

/** One row of a rail fact list: the label at the left, the figure at the right, a hairline under it. */
export const FACT_ROW = 'flex min-h-10 items-baseline justify-between gap-4 border-b border-hairline py-2';

export interface TeamSplitsProps {
  view: TeamPageView;
}

export function TeamSplits({ view }: TeamSplitsProps) {
  const league = view.hasResults && view.standing ? view.standing.computed : null;
  const neutral = splitValue(league?.neutralRecord ?? null);
  const cells: Array<{ label: keyof typeof NO_GAMES; value: string | null }> = [
    { label: 'Home league record', value: splitValue(league?.homeRecord ?? null) },
    { label: 'Away league record', value: splitValue(league?.awayRecord ?? null) },
    ...(neutral ? [{ label: 'Neutral-site league record' as const, value: neutral }] : []),
  ];
  return (
    <>
      {view.formEntries.length > 0 ? (
        <p className="m-0 flex min-h-11 items-center">
          <FormStrip
            entries={view.formEntries}
            size={24}
            label={`${view.team.name} last ${plural(view.formEntries.length, 'league game')}`}
          />
        </p>
      ) : null}
      <dl className="m-0 text-body text-ink">
        <div className={FACT_ROW}>
          <dt className="text-ink-2">League streak</dt>
          <dd className="sx-num m-0">
            {league?.streak ? streakString(league.streak) : <MissingValue words="no league results" />}
          </dd>
        </div>
        {cells.map((cell) => (
          <div key={cell.label} className={FACT_ROW}>
            <dt className="text-ink-2">{cell.label}</dt>
            <dd className="sx-num m-0">
              {cell.value ?? <MissingValue words={league ? NO_GAMES[cell.label] : 'no league results'} />}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export default TeamSplits;
