import { shortDate } from '../../../core/dates';
import { getJvGameForVarsity, jvGameHref } from '../../../store/levels/jv';
import { describeGame } from '../../shared/games/describe-game';
import SectionHeader from '../../ui/SectionHeader';
import { SECOND_LEVEL } from '../../words/level-words';

/**
 * "JV game" on a VARSITY game's page: the one JV game played beside it (src/domain/levels/jv-standings.ts
 * jvVarsityTwins), as a sentence and a link to its page. Nothing when there is none, or when two JV games sit beside
 * it (neither is the one).
 */
export default function VarsityJvGame({ contestId, dateKey, className }: { contestId: string; dateKey: string; className?: string }) {
  const jv = getJvGameForVarsity(contestId);
  const href = jv ? jvGameHref(jv) : undefined;
  if (!jv || !href) return null;
  return (
    <section className={className} aria-labelledby="game-jv-kicker">
      <SectionHeader kicker={`${SECOND_LEVEL.short} game`} as="h2" id="game-jv-kicker" action={{ href, label: `${SECOND_LEVEL.short} game page` }} />
      <p className="m-0 text-body text-ink">
        {jv.dateKey === dateKey ? '' : `${shortDate(jv.dateLocal)}: `}
        {describeGame(jv).sentence}
      </p>
    </section>
  );
}
