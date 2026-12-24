import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import FestivalChrome from '../FestivalChrome';
import FestivalGameList from '../FestivalGameList';
import FestivalPoolTable from '../FestivalPoolTable';
import NitqQualified from '../NitqQualified';
import PlacementBracket from '../PlacementBracket';
import { buildDivisionView } from '../division-view';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../../metadata/site';
import ExternalLink from '../../../../ui/ExternalLink';
import SectionHeader from '../../../../ui/SectionHeader';
import { plural } from '../../../../../core/words';
import { placementNouns } from '../../../../../domain/tournaments/live-events';
import {
  festivalInfo,
  festivalDivisionSlugs,
  getFestival,
} from '../../../../../store/tournaments/live-event-files';
import { type FestivalKey } from '../../../../../domain/tournaments/event-keys';
import { HAS_FESTIVAL } from '../../../../../catalog/sports/features';
import { festivalModel } from '../event-model';
import { qualifiedByDivision } from '../qualify-view';

/**
 * Shared by every event (DESIGN §37): app/festival/[division]/page.tsx and its /shootingstar twin render this with their
 * event; what follows describes the festival's, and Shooting Star's differs only where its data does (no finals,
 * two sites, no California teams) or its rules do (its club packet's tiebreak order and 8-goal difference cap).
 *
 * /festival/[division] — one division of the National Hockey Festival (DESIGN §35): its pools in TourneyMachine's
 * order, its Saturday placement games laid out as TourneyMachine draws them, and every game by day and time slot.
 *
 * One static page per division of data/field-hockey/festival.json; the static siblings (schedule, clubs, teams)
 * take precedence, and the schema refuses those words as division slugs. Another sport's build has no params and
 * `dynamicParams = false` makes every segment a 404.
 *
 * Heading outline: h1 (the division's feed name) → h2 Pools (→ h3 per pool strip) → h2 Finals (→ h3 per
 * column) → h2 Schedule (→ h3 per day → slot strips). Takes the root OG card.
 */

export function divisionStaticParams(event: FestivalKey): { division: string }[] {
  return HAS_FESTIVAL ? festivalDivisionSlugs(event).map((division) => ({ division })) : [];
}

export function divisionMetadata(event: FestivalKey, division: string): Metadata {
  const view = HAS_FESTIVAL ? buildDivisionView(division, festivalModel(event)) : null;
  // No notFound() here: the page itself 404s (the club page's pattern).
  if (!view) return { title: 'Division not found' };
  const info = festivalInfo(event);
  const title = `${view.name} at the ${info.short}`;
  const description = `${view.name} at the ${getFestival(event).tournament.name}: ${plural(view.teams, 'team')} in ${plural(view.pools.length, 'pool')}, pool tables, ${view.bracket ? `${placementNouns(info).many}, ` : ''}and every game by time slot, ${view.finals} of ${plural(view.games, 'game')} final. Unofficial.`;
  return {
    title,
    description,
    alternates: { canonical: `${info.base}/${division}` },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url: `${info.base}/${division}` },
  };
}

export function DivisionPage({ event, division }: { event: FestivalKey; division: string }) {
  const m = festivalModel(event);
  const view = HAS_FESTIVAL ? buildDivisionView(division, m) : null;
  if (!view) notFound();
  // The NITQ's: this age group's teams gone on to the NIT (DESIGN §49.7).
  const qualified = m.event.qualifying ? (qualifiedByDivision(m).find((d) => d.slug === view.slug) ?? null) : null;

  return (
    <div className="pb-section-lg">
      <FestivalChrome
        event={event}
        title={view.name}
        current={view.slug}
        meta={view.facts.map((fact) => (
          <span key={fact}>{fact}</span>
        ))}
      />
      <nav aria-label="On this page" className="sx-print-hide">
        <ul className="sx-linkrow">
          <li>
            <a href="#pools" className="sx-action">
              Pools
            </a>
          </li>
          {view.bracket ? (
            <li>
              <a href="#bracket" className="sx-action">
                {placementNouns(m.event).title}
              </a>
            </li>
          ) : null}
          {qualified ? (
            <li>
              <a href="#qualified" className="sx-action">
                Qualified
              </a>
            </li>
          ) : null}
          <li>
            <a href="#schedule" className="sx-action">
              Schedule
            </a>
          </li>
        </ul>
      </nav>

      <section aria-labelledby="pools" className="sx-section">
        <SectionHeader id="pools" kicker="Pools" meta={plural(view.pools.length, 'pool')} />
        {view.poolsOnlyNote ? <p className="mt-0 mb-4 max-w-prose text-body text-ink-2">{view.poolsOnlyNote}</p> : null}
        {view.pools.map((pool) => (
          <div key={pool.id} className="mt-4">
            <SectionHeader strip id={pool.anchor} kicker={pool.name} meta={pool.status} />
            <FestivalPoolTable pool={pool} />
          </div>
        ))}
        {m.event.tiebreak === 'usafh' ? (
          <p className="sx-note">
            In TourneyMachine’s order: points (3 for a win, 1 for a tie), then wins, goal difference, goals for and the
            head-to-head result. Teams level on the first four share a rank (“=1”):{' '}
            {/* The festival's level teams were seen listed A–Z (DESIGN §35.5); the NITQ's pages list level teams in
                their own order (Pool A at 0-0: Texas Pride Red first), so no order is claimed there (§49.3). */}
            {m.event.id === 'festival' ? 'TourneyMachine lists them alphabetically.' : 'TourneyMachine’s order among them settles nothing.'}{' '}
            <Link href={`${m.base}#about`} prefetch={false} className="sx-link">
              How ties are broken
            </Link>
          </p>
        ) : m.event.tiebreak === 'points' ? (
          <p className="sx-note">
            In TourneyMachine’s order. The event’s club packet gives no points or tiebreak order, so teams level on
            points share a rank (“=1”) here.{' '}
            <Link href={`${m.base}#about`} prefetch={false} className="sx-link">
              About these tables
            </Link>
          </p>
        ) : (
          <p className="sx-note">
            In TourneyMachine’s order: points (3 for a win, 1 for a tie), then the head-to-head result, goal difference
            and goals allowed. Goal difference counts at most 8 goals a game, the event’s rule, so it can differ from
            GF less GA. Teams level on all four share a rank (“=1”).{' '}
            <Link href={`${m.base}#about`} prefetch={false} className="sx-link">
              How ties are broken
            </Link>
          </p>
        )}
      </section>

      {view.bracket ? (
        <section aria-labelledby="bracket" className="sx-section">
          <SectionHeader id="bracket" kicker={placementNouns(m.event).title} meta={plural(view.bracket.reduce((n, c) => n + c.games.length, 0), 'game')} />
          {view.finalsSummary ? <p className="mt-0 mb-4 max-w-prose text-body text-ink-2">{view.finalsSummary}</p> : null}
          <PlacementBracket columns={view.bracket} label={`${view.short} ${placementNouns(m.event).many}`} />
          {view.bracketUrl ? (
            <p className="sx-note">
              The same games on{' '}
              <ExternalLink href={view.bracketUrl} arrow={false}>
                TourneyMachine’s bracket page
              </ExternalLink>
              .
            </p>
          ) : null}
        </section>
      ) : null}

      {qualified ? <NitqQualified divisions={[qualified]} listUrl={m.event.qualifying!.listUrl} /> : null}

      <section aria-labelledby="schedule" className="sx-section">
        <SectionHeader id="schedule" kicker="Schedule" meta={`${plural(view.games, 'game')} · times ET`} />
        {view.days.map((day) => (
          <div key={day.key} id={day.id} className="mt-4">
            <h3 className="m-0 mb-2 text-lead text-ink">{day.label}</h3>
            {day.slots.map((slot) => (
              <div key={slot.id} className="mt-3">
                <SectionHeader strip as="h4" kicker={slot.clocks} meta={plural(slot.rows.length, 'game')} />
                <FestivalGameList games={slot.rows} />
              </div>
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}
