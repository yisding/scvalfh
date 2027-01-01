import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import ClubName from '../ClubName';
import NitqQualified from '../NitqQualified';
import PoolWinners from '../PoolWinners';
import { ResultLine } from '../QualifiedTeams';
import TeamCard from '../TeamCard';
import { buildEventFollowCss } from '../event-follow-css';
import { buildHubView } from '../event-hub-view';
import { DATA_CORRECTIONS_URL, OG_BASE, ROOT_OG_IMAGE } from '../../../../metadata/site';
import ExternalLink from '../../../../ui/ExternalLink';
import SectionHeader from '../../../../ui/SectionHeader';
import { plural } from '../../../../../core/words';
import { FESTIVAL_EVENTS, placementNouns } from '../../../../../domain/tournaments/live-events';
import { festivalInfo, festivalTeamSlugs } from '../../../../../store/tournaments/live-event-files';
import type { FestivalKey } from '../../../../../domain/tournaments/event-keys';
import { editionOfFestivalKey, type TournamentEdition } from '../../../../../domain/tournaments/editions';
import { editionHeading, lastArchiveEdition } from '../../../../../store/tournaments/tournaments';
import { HAS_FESTIVAL } from '../../../../../catalog/sports/features';
import { qualifiedByDivision } from '../qualify-view';
import { AboutResults } from '../AboutResults';
import EventChrome from '../EventChrome';
import EventGameList from '../EventGameList';
import { eventModel } from '../model/build-model';

/**
 * A live event's own page (/tournaments/festival/2026; DESIGN §35, §37, §57): "How are our teams doing?" One page for
 * the four live events; what an event lacks its data leaves out, and its own rules are in ../AboutResults.tsx. Static
 * like every page: a new score is a new deploy.
 *
 * Source order is reading order: where the event stands (from the file's statuses, never the clock), then, while there
 * are games to play, the reader's: "Your teams", every team's card shipped hidden and shown by the followed-team
 * stylesheet (the hub's own sheet, `cards`), with an empty state for no follows or no JS; the California teams, Northern
 * then Southern; the latest slot with a result and the next slot; the age groups. Once every game is final, the results
 * by age group come first (DESIGN §74.6). An NITQ site's hub (DESIGN §49.8) starts its tab row with "All sites" and has
 * "Qualified for the NIT" under the status line. Every club is on the Clubs tab.
 *
 * Heading outline: h1 → (an NITQ site's: h2 Qualified for the NIT → h3 per division) → h2 Your teams (→ h3 per card) →
 * h2 California teams (→ h3 Northern / Southern California → h4 per team) → h2 Latest results → h2 Up next → h2 Age
 * groups → h2 About these results. Field hockey's alone: another sport's build renders a 404.
 */
export function hubMetadata(event: FestivalKey): Metadata {
  if (!HAS_FESTIVAL) return { title: 'Page not found' };
  const info = festivalInfo(event);
  const view = buildHubView(eventModel(event));
  const title = view.name;
  const what = view.divisions.some((d) => d.hasBracket) ? `Scores, pool tables and ${placementNouns(info).many}` : 'Scores and pool tables';
  const california = view.california.length > 0 ? 'Follow your teams; California teams first.' : 'Follow your teams.';
  const description = `${what} of the ${view.name}, ${view.place}, ${view.dates}: ${plural(view.teams, 'team')}, ${view.finals} of ${plural(view.games, 'game')} final, from TourneyMachine. ${california} Unofficial.`;
  return {
    title,
    description,
    alternates: { canonical: info.base },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url: info.base },
  };
}

/** What the newest edition before this one is called: an NITQ site may have sat a season out, State College 2025–26. */
export function lastResultsWords(edition: Pick<TournamentEdition, 'edition'>, last: Pick<TournamentEdition, 'edition'>): string {
  return Number(last.edition) === Number(edition.edition) - 1 ? 'Last year’s results' : 'The last results here';
}

export function HubPage({ event }: { event: FestivalKey }) {
  if (!HAS_FESTIVAL) notFound();
  const m = eventModel(event);
  const base = m.base;
  const edition = editionOfFestivalKey(event);
  const last = lastArchiveEdition(edition);
  const view = buildHubView(m);
  const cardsCss = buildEventFollowCss(festivalTeamSlugs(event), { marks: false, cards: true, event: m.event.id, emptyBySlug: m.event.site !== undefined });
  const hasFinals = view.divisions.some((d) => d.hasBracket);
  // An NITQ site's: who has gone on to the NIT from here (DESIGN §49.7), and the season's list (§49.8).
  const qualified = m.event.qualifying ? qualifiedByDivision(m) : [];

  const over = view.complete;

  const yours = (
    <section aria-labelledby="your-teams" className="sx-section">
      <style dangerouslySetInnerHTML={{ __html: cardsCss }} />
      <SectionHeader id="your-teams" kicker="Your teams" />
      <p data-fest-empty="" className="sx-empty max-w-prose">
        Tap Follow on any team to keep its games here. Saved in this browser only.
      </p>
      <ul className="m-0 list-none p-0">
        {view.cards.map((card) => (
          <TeamCard key={card.team.id} card={card} over={over} hiddenUntilFollowed />
        ))}
      </ul>
    </section>
  );

  const california =
    view.california.length > 0 ? (
      <section aria-labelledby="california" className="sx-section">
        <SectionHeader id="california" kicker="California teams" action={{ href: `${base}/clubs`, label: 'All clubs' }} />
        {view.california.map((group) => (
          <div key={group.id} className="mt-4">
            <SectionHeader strip kicker={group.heading} meta={plural(group.clubs.reduce((n, c) => n + c.teams.length, 0), 'team')} />
            {group.clubs.map((club) => (
              <div key={club.slug} className="mt-3">
                <p className="m-0 flex flex-wrap items-center gap-x-4 text-cell text-ink-2">
                  <ClubName club={club} className="sx-action" /> {club.region ? <span>{club.region}</span> : null}
                </p>
                <ul className="m-0 list-none p-0">
                  {club.teams.map((card) => (
                    <TeamCard key={card.team.id} card={card} over={over} as="h4" />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ))}
      </section>
    ) : null;

  const divisions = (
    <section aria-labelledby="divisions" className="sx-section">
      <SectionHeader id="divisions" kicker={over && view.divisions.some((d) => d.finals.length + d.poolWinners.length > 0) && !m.event.qualifying ? 'Results by age group' : 'Age groups'} />
      <ul className="m-0 list-none p-0">
        {view.divisions.map((d) => (
          <li key={d.slug} className="border-t border-hairline py-2 first:border-t-0">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <Link href={d.href} prefetch={false} className="sx-action font-semibold">
                {d.short}
              </Link>{' '}
              <span className="text-cell text-ink-2">
                {d.format} · {d.facts}
              </span>{' '}
              <Link href={`${d.href}#${d.hasBracket ? 'bracket' : 'pools'}`} prefetch={false} className="sx-action ml-auto">
                {d.hasBracket ? placementNouns(m.event).title : 'Pools'}
                <span className="sr-only"> &mdash; {d.short}</span>
              </Link>
            </div>
            {d.finals.length > 0 ? (
              <>
                <p className="m-0 text-cell text-ink-2">{d.finalsLabel}</p>
                <ul className="m-0 list-none p-0">
                  {d.finals.map((g) => (
                    <li key={g.key} className="min-w-0 py-1 text-body">
                      <ResultLine game={g} />
                    </li>
                  ))}
                </ul>
              </>
            ) : over && hasFinals && !d.hasBracket && d.poolWinners.length === 0 ? (
              <p className="m-0 text-cell text-ink-2">Pool play only.</p>
            ) : null}
            {over ? <PoolWinners winners={d.poolWinners} /> : null}
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="pb-section-lg">
      <EventChrome
        event={event}
        title={view.name}
        current="overview"
        meta={
          <>
            <span>{view.place}</span>
            <span>{view.dates}</span>
          </>
        }
      />
      <p className="mt-3 mb-0 text-body font-semibold text-ink">{view.status}</p>

      {m.event.qualifying ? (
        <NitqQualified divisions={qualified} listUrl={m.event.qualifying.listUrl} season={`${FESTIVAL_EVENTS.nitq.base}#qualified`} />
      ) : null}

      {over ? (
        <>
          {m.event.qualifying ? null : divisions}
          {california}
          {yours}
          {m.event.qualifying ? divisions : null}
        </>
      ) : (
        <>
          {yours}
          {california}
          {view.latest ? (
            <section aria-labelledby="latest" className="sx-section">
              <SectionHeader id="latest" kicker="Latest results" meta={view.latest.heading} />
              <EventGameList games={view.latest.rows} />
            </section>
          ) : null}
          {view.next ? (
            <section aria-labelledby="up-next" className="sx-section">
              <SectionHeader id="up-next" kicker="Up next" meta={view.next.heading} action={{ href: `${base}/schedule`, label: 'Full schedule' }} />
              <EventGameList games={view.next.rows} />
            </section>
          ) : null}
          {divisions}
        </>
      )}

      <section aria-labelledby="about" className="sx-section">
        <SectionHeader id="about" kicker="About these results" />
        <div className="flex max-w-prose flex-col gap-3 text-body text-ink-2">
          {last ? (
            <p className="m-0">
              {lastResultsWords(edition, last)}, every division’s pool tables and scores:{' '}
              <Link href={last.path} prefetch={false}>
                {editionHeading(last)}
              </Link>
              .
            </p>
          ) : null}
          <AboutResults m={m} event={event} view={view} hasFinals={hasFinals} />
          <p className="mb-0">
            See a wrong score or a team under the wrong club?{' '}
            <ExternalLink href={DATA_CORRECTIONS_URL}>Report it</ExternalLink>.
          </p>
        </div>
      </section>
    </div>
  );
}
