import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { HAS_CLUB_RANKINGS } from '../../../../catalog/sports/features';
import { compareNames } from '../../../../core/name-order';
import { NATIONAL_CLUBS_PATH } from '../../../../domain/club-rating/national-club-teams';
import { RANKINGS_PATH } from '../../../../domain/club-rating/rankings-path';
import type { ClubRankings, RankingView, RankingsClub, WaitingClub } from '../../../../domain/club-rating/rankings-schema';
import { TOURNAMENTS_PATH } from '../../../../domain/tournaments/editions';
import { nationalClubLogo } from '../../../../store/tournaments/club-logos';
import { getClubRankings } from '../../../../store/tournaments/club-rankings';
import { clubPagePath, hasNationalClubPage } from '../../../../store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../../store/tournaments/national-clubs';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import { NAV_LABELS } from '../../../words/nav-labels';
import { nationalClubView } from '../clubs/national-club-view';
import RankingRow from './RankingRow';
import RankingsControls from './RankingsControls';
import RankingsMap from './RankingsMap';
import { EVERYWHERE, LABEL } from './map-words';
import { howToCount, howToRead, listedOnce, metaLine, rankingsDescription } from './rankings-notes';
import { VIEWS, WAITING_HEADING, columns, order, pack, restHeading, type PageClub, type PageRankings } from './rankings-view';
import { MAP_STATES, US_STATES } from './us-states';

/**
 * /rankings (DESIGN §78): the clubs of the national club rating in order, Canada's among them (§79), overall, at high
 * school ages and at each age group, beside a map that fills in as the list is scrolled. The data is one file, written
 * with the rating (src/store/tournaments/club-rankings.ts).
 *
 * The server writes the whole Overall list, every row with its open part, and the map with every club on it: without
 * JavaScript that is the page. RankingsControls.tsx then moves and rewrites those same rows, and adds the switch, the
 * search and the map's numbers; nothing here is rendered twice by React.
 *
 * Field hockey's alone (HAS_CLUB_RANKINGS): another sport's build renders a 404 and links to none, as the Worker does,
 * where the store gives null. Takes the root OG card.
 *
 * Heading outline: h1 → h2 the clubs without a place → h2 those ranked last season alone → h2 How to read it.
 */
const TITLE = NAV_LABELS.rankings;
const VIEW: RankingView = 'overall';
/** This site's own state, whose clubs are first in the select and at /clubs. */
const HOME = 'CA';

export function rankingsMetadata(): Metadata {
  const file = HAS_CLUB_RANKINGS ? getClubRankings() : null;
  if (!file) return { title: 'Page not found' };
  const description = rankingsDescription(file, file.clubs.length);
  return {
    title: TITLE,
    description,
    alternates: { canonical: RANKINGS_PATH },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: TITLE, description, url: RANKINGS_PATH },
  };
}

const clubHref = (slug: string): string | null => (hasNationalClubPage(slug) ? clubPagePath(slug) : null);

/** The page's clubs: this season's, then those ranked last season alone, which have no place in any view but last season's. */
function pageClubs({ clubs, waiting }: ClubRankings): PageClub[] {
  const joint = new Map(getNationalClubs().clubs.flatMap((c) => (c.joint?.together ? [[c.slug, c.joint.members]] : [])));
  return [
    ...clubs.map((c) => ({ ...c, members: joint.get(c.slug) })),
    ...waiting.map((c) => ({ ...c, members: joint.get(c.slug), was: c.last, kinds: [], absent: {}, views: {} })),
  ];
}

/**
 * What a row says that no other view changes, and that is not in the data file: pages, a squad's clubs, a club's squad where
 * the two are ranked apart (`joint.together` false, §52.2) and the page lists it, a next event.
 */
function linksOf(club: RankingsClub | WaitingClub, listed: ReadonlyMap<string, unknown>) {
  const all = getNationalClubs().clubs;
  const nameOf = (slug: string) => all.find((c) => c.slug === slug)!.name;
  const joint = all.find((c) => c.slug === club.slug)!.joint;
  const squad = all.find((c) => c.joint && !c.joint.together && c.joint.members.includes(club.slug) && listed.has(c.slug));
  return {
    href: clubHref(club.slug),
    logo: nationalClubLogo(club.slug),
    jointOf: joint ? { clubs: joint.members.map((slug) => ({ name: nameOf(slug), href: clubHref(slug) })), apart: !joint.together } : null,
    squad: squad ? { slug: squad.slug, name: squad.name, with: squad.joint!.members.filter((m) => m !== club.slug).map(nameOf) } : null,
    next: ('games' in club && nationalClubView(club.slug)?.next.events[0]) || null,
  };
}

/** The states with a club of the page, and how many it lists of each: California, the others A to Z, then the provinces. */
function StateOptions({ clubs }: { clubs: readonly PageClub[] }) {
  const count = new Map<string, number>();
  for (const { state } of clubs) if (state) count.set(state, (count.get(state) ?? 0) + 1);
  const option = (code: string) => (
    <option key={code} value={code}>
      {`${MAP_STATES[code]!.name} (${count.get(code) ?? 0})`}
    </option>
  );
  const others = [...count.keys()].filter((code) => code !== HOME).sort((a, b) => compareNames(MAP_STATES[a]!.name, MAP_STATES[b]!.name));
  const provinces = others.filter((code) => MAP_STATES[code]!.country);
  return (
    <>
      <option value="">{EVERYWHERE}</option>
      {option(HOME)}
      <hr />
      {others.filter((code) => !provinces.includes(code)).map(option)}
      {provinces.length > 0 ? <hr /> : null}
      {provinces.map(option)}
    </>
  );
}

function ListHead({ clubs }: { clubs: readonly PageClub[] }) {
  return (
    <div className="sx-rk-head" data-rk="head">
      <div className="sx-rk-tools sx-js-only" data-rk="tools">
        <label>
          <span className="sr-only">Find a club</span>
          <input
            type="search"
            data-rk="find"
            placeholder="Find a club"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className="sx-field"
          />
        </label>{' '}
        <label>
          <span className="sr-only">State or province</span>
          <select data-rk="state" className="sx-select">
            <StateOptions clubs={clubs} />
          </select>
        </label>
      </div>
      <div className="sx-rk-cols">
        <span className="sx-rk-no" aria-hidden="true">
          Rank
        </span>{' '}
        <span className="sx-rk-club" aria-hidden="true">
          Club
        </span>{' '}
        <button type="button" className="sx-rk-findbtn sx-js-only" data-rk="findbtn" aria-expanded="false">
          Find a club
          <svg width="10" height="7" viewBox="0 0 10 7" aria-hidden="true">
            <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>{' '}
        <span className="sx-rk-co" data-rk="cols" aria-hidden="true">
          {columns(VIEW).flatMap((head, i) => [i > 0 ? ' ' : null, <span key={head}>{head}</span>])}
        </span>
      </div>
    </div>
  );
}

const CaliforniaClubs = () => (
  <Link href="/clubs" prefetch={false}>
    {NAV_LABELS.californiaClubs}
  </Link>
);

export function RankingsPage() {
  const file = HAS_CLUB_RANKINGS ? getClubRankings() : null;
  if (!file) notFound();
  const clubs = pageClubs(file);
  const page: PageRankings = { clubs, counts: file.counts, championships: file.championships, states: MAP_STATES };
  const { ranked, rest, waiting } = order(page, VIEW);
  const listed = [...file.clubs, ...file.waiting];
  const bySlug = new Map(listed.map((c) => [c.slug, c]));
  const row = (i: number) => {
    const club = listed[i]!;
    return <RankingRow key={club.slug} club={club} index={i} page={page} file={file} near={club.near ? bySlug.get(club.near.slug)! : null} {...linksOf(club, bySlug)} />;
  };
  const [counted, until, provisional] = metaLine(file);
  const inPennsylvania = clubs.filter((c) => c.state === 'PA' && c.views[VIEW]).length;
  return (
    // `scroll-behavior: auto` on <html> while this page is mounted: Back puts the page where the reader left it, and a
    // smooth scroll would run through the whole list to get there.
    <div className="sx-rk [html:has(&)]:[scroll-behavior:auto]" data-rk="root" data-view={VIEW}>
      <p className="sr-only" role="status" data-rk="live" />
      <div className="sx-rk-land" data-rk="land">
        <div className="sx-rk-title">
          <h1>{TITLE}</h1>{' '}
          <a href="#how-to-read" className="sx-print-hide">
            How to read it
          </a>
          <p>
            {counted} <span className="whitespace-nowrap">{until}</span> {provisional}
          </p>
        </div>
        <div className="sx-rk-stick">
          <div className="sx-rk-tabs sx-js-only" data-rk="tabs" role="group" aria-label="Rank by">
            {VIEWS.flatMap((view, i) => [
              i > 0 ? ' ' : null,
              <button
                key={view}
                type="button"
                data-v={view}
                aria-pressed={view === VIEW}
                aria-label={view === 'hs' ? 'HS ages: high school ages, U-16 and U-19' : undefined}
              >
                <span className="sx-weight-hold" data-label={LABEL[view]}>
                  {LABEL[view]}
                </span>
              </button>,
            ])}
          </div>
          <RankingsMap page={page} />
        </div>
      </div>
      <section className="sx-rk-list" data-rk="list" aria-label="Rankings">
        <ListHead clubs={clubs} />
        <ol data-rk="rows">{ranked.map(row)}</ol>
        <h2 className="sx-rk-resthead" data-rk="resthead" hidden={rest.length === 0}>
          {restHeading(VIEW, rest.length)}
        </h2>
        <ul data-rk="rest">{rest.map(row)}</ul>
        <h2 className="sx-rk-resthead" data-rk="waithead" hidden={waiting.length === 0}>
          {WAITING_HEADING}
        </h2>
        <ul data-rk="waiting">{waiting.map(row)}</ul>
        <p className="sx-rk-note" data-rk="none" hidden>
          No club here matches “<span data-rk="noneq" />”. {listedOnce(file)} See <CaliforniaClubs />.
        </p>
        <section className="sx-rk-about" aria-labelledby="how-to-read">
          <h2 id="how-to-read">How to read it</h2>
          <div className="sx-prose">
            {howToRead(file, file.waiting.length, clubs).map((p, i, all) => (
              <p key={p}>
                {p}
                {/* The count beside a state is on the map only where the browser's code draws it. */}
                {i === all.length - 1 && inPennsylvania > 0 ? <span className="sx-js-only"> {howToCount(US_STATES.PA!.name, inPennsylvania)}</span> : null}
              </p>
            ))}
            <p>
              <Link href="/about#club-rankings" prefetch={false} className="sx-action">
                How the rankings are worked out
              </Link>
            </p>
          </div>
          <ul className="sx-linkrow sx-print-hide">
            <li>
              <Link href="/clubs" prefetch={false} className="sx-action">
                {NAV_LABELS.californiaClubs}
              </Link>
            </li>
            <li>
              <Link href={NATIONAL_CLUBS_PATH} prefetch={false} className="sx-action">
                {NAV_LABELS.nationalClubs}
              </Link>
            </li>
            <li>
              <Link href={TOURNAMENTS_PATH} prefetch={false} className="sx-action">
                {NAV_LABELS.tournaments}
              </Link>
            </li>
          </ul>
        </section>
      </section>
      <RankingsControls data={pack(page)} />
    </div>
  );
}

export default RankingsPage;
