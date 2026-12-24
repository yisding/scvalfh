import EmptyState from '../../ui/EmptyState';
import ExternalLink from '../../ui/ExternalLink';
import { JV } from './jv';
import type { TeamJvView } from './jv-view';
import { LevelFootnote } from './LevelFootnote';
import { LevelTeamLog } from './LevelTeamLog';

/**
 * A team page's JV games: the list, its footnote and the two sources' own pages, or why the list is empty.
 *
 * On Santa Catalina's page the list is York's (the view's `slot`): one line above it says why, and each row reads from
 * York's side (`perspective` is York's MaxPreps id).
 */
export default function TeamJvGames({ view }: { view: TeamJvView }) {
  if (view.rows.length === 0) {
    return (
      <EmptyState
        heading={view.emptyHeading}
        action={view.maxprepsUrl ? { href: view.maxprepsUrl, label: 'MaxPreps JV schedule', external: true } : undefined}
      >
        {view.emptyBody}
      </EmptyState>
    );
  }
  return (
    <>
      {view.slot ? <p className="sx-note mt-0 mb-2">{view.slot.note}</p> : null}
      <LevelTeamLog rows={view.rows} perspective={view.perspective} />
      <LevelFootnote level={JV} marks={view} />
      {view.maxprepsUrl || view.sbliveUrl ? (
        <ul className="sx-linkrow">
          {view.maxprepsUrl ? (
            <li>
              <ExternalLink href={view.maxprepsUrl} className="sx-action">
                {view.slot ? `${view.slot.name}’s MaxPreps JV schedule` : 'MaxPreps JV schedule'}
              </ExternalLink>
            </li>
          ) : null}
          {view.sbliveUrl ? (
            <li>
              <ExternalLink href={view.sbliveUrl} className="sx-action">
                {view.slot ? `${view.slot.name}’s si.com JV page` : 'si.com JV page'}
              </ExternalLink>
            </li>
          ) : null}
        </ul>
      ) : null}
    </>
  );
}
