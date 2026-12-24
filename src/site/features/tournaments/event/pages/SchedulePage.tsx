import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import MyTeamsFilter from '../MyTeamsFilter';
import { buildScheduleView } from '../schedule-view';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../../metadata/site';
import SectionHeader from '../../../../ui/SectionHeader';
import { plural } from '../../../../../core/words';
import { placementNouns } from '../../../../../domain/tournaments/live-events';
import { festivalInfo } from '../../../../../store/tournaments/live-event-files';
import { festivalEventOf } from '../../../../../domain/tournaments/event-keys';
import type { FestivalKey } from '../../../../../domain/tournaments/event-keys';
import { HAS_FESTIVAL } from '../../../../../catalog/sports/features';
import EventChrome from '../EventChrome';
import { eventHeading } from '../event-hub-view';
import EventGameList from '../EventGameList';
import { eventModel } from '../model/build-model';

/**
 * /tournaments/<series>/<edition>/schedule: every game of a live event by day and time slot (DESIGN §35, §37), with the
 * day jump links and the client "Only my teams" filter (../MyTeamsFilter.tsx), which hides the rows, slots and days
 * without a followed team. Without JS every game shows.
 *
 * One page for the four live events; what an event lacks (finals, a second site, California teams) its data leaves out.
 * Each day is a `[data-fest-day]` section (h2), each slot a `[data-fest-slot]` group under a strip (h3) with both
 * clocks, each game a `[data-fest-game="<slug> <slug>"]` row. Field hockey's alone; takes the root OG card.
 */
export function scheduleMetadata(event: FestivalKey): Metadata {
  if (!HAS_FESTIVAL) return { title: 'Page not found' };
  const info = festivalInfo(event);
  const PAGE_TITLE = `${eventHeading(eventModel(event))} schedule`;
  const m = eventModel(event);
  const view = buildScheduleView(m);
  // The site only where there is more than one; "Saturday" only for the festival, whose finals are all on its
  // Saturday (DESIGN §35.1): another event's day is not known from the presence of a placement game.
  const where = m.file.tournament.venues ? 'site, field' : 'field';
  const placement = m.file.games.some((g) => g.kind === 'placement');
  const finals = !placement ? '' : event === 'festival' ? ' and Saturday finals' : ` and ${placementNouns(info).many}`;
  const field = `with ${where}${placement ? ', score' : ' and score'}${finals}`;
  const description = `Every game of the ${eventHeading(eventModel(event))} by day and time slot, in Eastern and Pacific time, ${field}: ${view.facts}. Show only the teams you follow. Unofficial.`;
  return {
    title: PAGE_TITLE,
    description,
    alternates: { canonical: `${info.base}/schedule` },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, description, url: `${info.base}/schedule` },
  };
}

export function SchedulePage({ event }: { event: FestivalKey }) {
  if (!HAS_FESTIVAL) notFound();
  const view = buildScheduleView(eventModel(event));
  return (
    <div className="pb-section-lg">
      <EventChrome
        event={event}
        title="Schedule"
        current="schedule"
        meta={
          <>
            <span>{plural(view.games, 'game')}</span>
            <span>{view.finals} final</span>
            <span>Times ET and PT</span>
          </>
        }
      />
      <nav aria-label="Days" className="sx-print-hide">
        <ul className="sx-linkrow">
          {view.days.map((day) => (
            <li key={day.key}>
              <a href={`#${day.id}`} className="sx-action">
                {day.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <MyTeamsFilter event={festivalEventOf(event)} />

      {view.days.map((day) => (
        <section key={day.key} aria-labelledby={day.id} className="sx-section" data-fest-day="">
          <SectionHeader id={day.id} kicker={day.label} meta={plural(day.games, 'game')} />
          {day.slots.map((slot) => (
            <div key={slot.id} id={slot.id} className="mt-3" data-fest-slot="">
              <SectionHeader strip kicker={slot.clocks} meta={plural(slot.rows.length, 'game')} />
              <EventGameList games={slot.rows} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
