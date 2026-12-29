import Link from 'next/link';
import { Children, Fragment, isValidElement } from 'react';

import PageHeader from '../../../layout/PageHeader';
import ExternalLink from '../../../ui/ExternalLink';
import type { FestivalKey } from '../../../../domain/tournaments/event-keys';
import { freshnessUrl } from './freshness-poll';
import { buildChrome } from './event-hub-view';
import EventFreshness from './EventFreshness';
import EventLiveWindow from './EventLiveWindow';
import { liveWindowsOf } from './live-windows-of';
import { eventModel } from './model/build-model';

/**
 * The head of every page of a live event (DESIGN §35 §6): the page's title and one meta line, which on every page but
 * the event's own starts with the event, its place and its dates; the event's tab row
 * (Overview · Schedule · one tab per division · Clubs; it scrolls sideways on a phone, `.sx-tabs`), and the
 * freshness line: when the scores were read, in ET and PT, and from where, with the client's "New scores are in"
 * notice beside it. While the file has a game in progress it also carries the clock that lets the page call it "Live"
 * only during the event's 10-minute refreshes (src/site/features/tournaments/event/live-window.ts).
 *
 * `current` lights a tab: `aria-current="page"` on the tab's own page, `"true"` on a page under it (a team page
 * under its division, a club page under Clubs), which stays a link back.
 */
export interface EventChromeProps {
  title: string;
  /** The logo of the club a team page's team plays for, when it has one. */
  lead?: React.ReactNode;
  meta?: React.ReactNode;
  current: string;
  exact?: boolean;
  /** The event the page is of. */
  event: FestivalKey;
}

/** The spans of a meta line, out of the fragment a page writes them in. */
const pieces = (meta: React.ReactNode): React.ReactNode[] =>
  Children.toArray(isValidElement<{ children?: React.ReactNode }>(meta) && meta.type === Fragment ? meta.props.children : meta);

export function EventChrome({ title, lead, meta, current, exact = true, event }: EventChromeProps) {
  const m = eventModel(event);
  const chrome = buildChrome(m);
  const liveWindows = liveWindowsOf(event);
  return (
    <>
      {liveWindows !== null ? <EventLiveWindow windows={liveWindows} /> : null}
      <PageHeader title={title} lead={lead} meta={current === 'overview' ? meta : [...chrome.facts.map((fact) => <span key={fact}>{fact}</span>), ...pieces(meta)]}>
        <nav aria-label={m.event.navLabel} className="sx-print-hide">
          <ul className="sx-tabs">
            {chrome.tabs.map((tab) => (
              <li key={tab.id}>
                <Link
                  href={tab.href}
                  prefetch={false}
                  className="sx-tab"
                  aria-current={tab.id === current ? (exact ? 'page' : 'true') : undefined}
                >
                  {tab.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </PageHeader>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        {/* The stamp EventFreshness polls for (FEST_STAMP_ATTR in freshness-poll.ts): a stamp of the results
            alone, which moves only when a score, a pool order or a placement team does (not with TourneyMachine's
            hourly version bumps, which change fetchedAt). */}
        <p className="m-0 text-cell text-ink-2" data-fest-stamp={chrome.resultsStamp}>
          Scores as of {chrome.stamp}, from{' '}
          <ExternalLink href={chrome.resultsUrl} arrow={false}>
            TourneyMachine
          </ExternalLink>
        </p>{' '}
        <EventFreshness complete={chrome.complete} stamp={chrome.resultsStamp} url={freshnessUrl(m.base)} />
      </div>
    </>
  );
}

export default EventChrome;
