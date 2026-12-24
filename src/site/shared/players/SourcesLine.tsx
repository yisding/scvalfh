import { Fragment } from 'react';

import ExternalLink from '../../ui/ExternalLink';

/**
 * "Sources: A, B": every page a player's row rests on, in one line. Each off-site link's accessible name leads with the
 * player ("<name>: SportsRecruits profile"): ": " rather than "’s", because labels include "Gilroy Dispatch" and
 * "NorCal Impact site".
 */
export function SourcesLine({ name, sources }: { name: string; sources: ReadonlyArray<{ url: string; label: string }> }) {
  return (
    <span className="block text-cell text-ink-2">
      Sources:{' '}
      {sources.map((source, i) => (
        <Fragment key={source.url}>
          {i > 0 ? ', ' : null}
          <ExternalLink href={source.url} arrow={false} className="sx-link">
            <span>
              <span className="sr-only">{name}: </span>
              {source.label}
            </span>
          </ExternalLink>
        </Fragment>
      ))}
    </span>
  );
}
