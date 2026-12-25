import ExternalLink from '../../ui/ExternalLink';
import { FRESHMAN } from './freshman';
import type { TeamLevelView } from './level-list-view';
import { LevelFootnote } from './LevelFootnote';
import { LevelTeamLog } from './LevelTeamLog';

/** A team page's freshman games: the list, its footnote and MaxPreps' schedule. A school with none has no section. */
export default function TeamFreshmanGames({ view, slug }: { view: TeamLevelView; slug: string }) {
  return (
    <>
      <LevelTeamLog rows={view.rows} perspective={slug} />
      <LevelFootnote level={FRESHMAN} marks={view} />
      {view.maxprepsUrl ? (
        <ul className="sx-linkrow">
          <li>
            <ExternalLink href={view.maxprepsUrl} className="sx-action">
              MaxPreps freshman schedule
            </ExternalLink>
          </li>
        </ul>
      ) : null}
    </>
  );
}
