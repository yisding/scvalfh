import Link from 'next/link';

import type { Level } from './level';
import type { ScoreMarks } from './level-list-view';

/**
 * The one line under every list of a level, ending with the link to how its games are shown (`/about#jv`,
 * `/freshman#about`), where the method text lives. The link sits inside the line (WCAG 2.5.8's inline exception).
 *
 * The line starts with the legend of the † when the list has one: a mark is never left unexplained (DATA-SOURCES §5.2).
 * The freshman line also says where the games come from and what they count for.
 */
export function LevelFootnote({ level, marks }: { level: Level; marks?: ScoreMarks }) {
  if (level.key === 'freshman') {
    return (
      <p className="sx-note">
        {marks ? daggerLegend(marks) : null}
        From MaxPreps’ freshman schedules; in no varsity or JV record.{' '}
        <HowShown level={level} />
      </p>
    );
  }
  return (
    <p className="sx-note">
      {marks ? daggerLegend(marks) : null}
      <HowShown level={level} />
    </p>
  );
}

/** What the † stands for on this list, or null when the list has none. */
function daggerLegend({ sbliveScores, schoolSiteScores }: ScoreMarks) {
  if (sbliveScores === 0 && schoolSiteScores === 0) return null;
  return (
    <>
      &dagger; A score from{' '}
      {sbliveScores > 0 && schoolSiteScores > 0
        ? 'si.com or a school’s own athletics site'
        : sbliveScores > 0
          ? 'si.com'
          : 'a school’s own athletics site'}
      , where MaxPreps has none.{' '}
    </>
  );
}

function HowShown({ level }: { level: Level }) {
  return (
    <Link href={level.howShown.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
      {level.howShown.label()}
    </Link>
  );
}
