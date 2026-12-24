import { getJvGameStatsEntry } from '../../../store/levels/jv';
import GameStats from '../game/GameStats';
import SectionHeader from '../../ui/SectionHeader';
import type { JvGameModel } from './jv-game-view';
import { MAIN_LEVEL } from '../../words/level-words';
import { JV } from './jv';
import { teamSectionHref } from './level';

/**
 * The sections only a JV game's page has (pages/JvGamePage.tsx): the varsity game played beside it, and the game's
 * stats where a coach entered them on MaxPreps.
 */

/**
 * "Varsity game": the varsity game of the same two schools (src/domain/levels/jv-standings.ts jvVarsityTwins), linked.
 */
export function JvVarsityGame({ model, className }: { model: JvGameModel; className?: string }) {
  const { varsity } = model;
  if (!varsity) return null;
  return (
    <section className={className} aria-labelledby="jv-game-varsity-kicker">
      <SectionHeader kicker={`${MAIN_LEVEL.short} game`} as="h2" id="jv-game-varsity-kicker" action={{ href: varsity.href, label: 'Game page' }} />
      <p className="m-0 text-body text-ink">
        {varsity.sameDay ? '' : `${varsity.dateLabel}: `}
        {varsity.sentence}
      </p>
    </section>
  );
}

/** A side's strip link in a JV game's stats: the school's JV games. */
const jvSideAction = (slug: string) => ({ href: teamSectionHref(JV, slug), label: `${JV.word} games` });

/**
 * "Game stats": each JV side's box score, as its coach entered it on MaxPreps (JvTeam.boxScores in the JV file), drawn
 * by the varsity page's own section (src/site/features/game/GameStats.tsx) over the JV lookup. Nothing when neither
 * side has a table, and nothing on a game whose MaxPreps score was its varsity game's and is withheld
 * (src/domain/levels/jv-copied-scores.ts): its entries may be the varsity game's too (`statsWithheld`).
 */
export function JvGameStats({ model, className }: { model: JvGameModel; className?: string }) {
  if (model.statsWithheld) return null;
  return <GameStats model={model} className={className} lookup={getJvGameStatsEntry} sideAction={jvSideAction} />;
}
