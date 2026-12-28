import type { Metadata } from 'next';
import Link from 'next/link';

import { SPORT, SPORT_SEASON } from '../../../../catalog/sports/current';
import { ARCHIVE_PATH } from '../../../../catalog/sports/current-season';
import { listWords } from '../../../../core/words';
import PageHeader from '../../../layout/PageHeader';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import ScopeBar from '../../../prefs/ScopeBar';
import AvailableLeague from '../AvailableLeague';
import {
  AVAILABLE,
  BRACKETS,
  BRACKET_WORDS,
  GROUPS_SENTENCE,
  HISTORY_LEAGUES,
  PUBLISHED_EVENTS,
  PUBLISHED_NORCAL_SCHOOLS,
  PUBLISHED_READ_ON,
  SEASON,
  TOURNAMENTS,
  UNAVAILABLE_NAMES,
  UNAVAILABLE_SUBJECT,
  historyLeagueRow,
  leagueShortName,
} from '../history-page-view';
import PublishedBracketsBlock from '../PublishedBracketsBlock';
import SectionBracketBlock from '../SectionBracketBlock';
import TournamentBracketBlock from '../TournamentBracketBlock';
import UnavailableLeague from '../UnavailableLeague';

/** The page's title, and its og:title too: og:title never carries the site-name suffix (OG_BASE). */
const PAGE_TITLE = `${SEASON} final standings`;

/**
 * What the page has. A season no league published standings for (the VAL's) says so of the sport and season, and claims
 * no standings and no awards.
 */
function historyDescription(): string {
  const groups = GROUPS_SENTENCE ? ` ${GROUPS_SENTENCE}` : '';
  if (AVAILABLE.length === 0) {
    return (
      `${UNAVAILABLE_NAMES} ${SPORT_SEASON.gender} ${SPORT.noun}, ${SEASON} season: we found no official final standings.` +
      (BRACKET_WORDS ? ` The page has ${BRACKET_WORDS}.` : '') +
      groups
    );
  }
  const ownDocuments = HISTORY_LEAGUES.length === 1 ? 'the league’s own documents' : 'each league’s own documents';
  return (
    `Final ${listWords(AVAILABLE.map((l) => leagueShortName(l.id)))} ${SPORT_SEASON.gender} ${SPORT.noun} standings` +
    ` and all-league awards from the ${SEASON} season, from ${ownDocuments}` +
    (BRACKET_WORDS ? `, and ${BRACKET_WORDS}.` : '.') +
    (UNAVAILABLE_SUBJECT ? ` ${UNAVAILABLE_SUBJECT} marked unavailable: we found no official ${SEASON} final standings.` : '') +
    groups
  );
}

export function historyMetadata(): Metadata {
  return {
    title: PAGE_TITLE,
    description: historyDescription(),
    alternates: { canonical: ARCHIVE_PATH },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, url: ARCHIVE_PATH },
  };
}

/**
 * `/history/[season]` (DESIGN §3.9): the archived season's final standings. The title, the league row
 * (no Updated stamp: an archive does not change), the season's postseason, then one section per league (`#scval`,
 * `#bval`, …), each carrying its region's `data-region-scope`.
 *
 * A league whose own end-of-season documents we could read shows its divisions in pairs: varsity standings (row 1 bold,
 * with the plain label "Champion"), JV standings, all-league awards. A league we found no official final standings for
 * says "No standings available", with the reason, any official document it did publish and what was checked, and shows
 * no table in its place. MaxPreps cannot serve a prior season at all: the year segment of its league URL is cosmetic
 * and always returns the current table (DATA-SOURCES §1.1h). So this page is the only place last season's numbers live,
 * and it is not part of the snapshot the scheduled update rebuilds: scripts/season/build-history.ts builds its files
 * once.
 *
 * The postseason comes before any league, so SoCal, where no league published standings, still has last season's
 * results, and the unavailable leagues' sections point to it. Field hockey: each section's playoff bracket (`#ccs` in
 * NorCal, `#sds` in SoCal), transcribed from the sections' own pages, then the Tournament of Champions (`#toc`, SoCal),
 * the postseason the Sunset and the LA independents share, which no CIF section runs (DESIGN §24.13): one unseeded
 * bracket assembled from a school newspaper and MaxPreps' schedules, since its organizer publishes none. The other
 * sports: the CCS championship (`#ccs`, every division's champion, then every division's bracket) and every CIF State
 * division's NorCal regional and state final (`#cif`), read whole from MaxPreps' tournament pages. Each is drawn as
 * /playoffs draws the current season's.
 *
 * The leagues, divisions and notes all come from the season's file (data/<sport>/history-<season>.json) and
 * src/catalog/leagues/leagues.ts, never from a literal list, so a league cannot be dropped or invented here. The title
 * has no sentence under it: what the page covers is the metadata description's, and provenance sits in each league's
 * source note.
 */
export function HistoryPage() {
  return (
    <div className="pb-section-lg">
      <PageHeader title={PAGE_TITLE} />
      <ScopeBar league={historyLeagueRow()} />

      {/* A plain block wrapper, so the first section is a first child and sits close under the league row. The
          postseason comes first, each block in its region (the CCS in NorCal; the San Diego Section and the
          Tournament of Champions in SoCal), then the leagues' final standings. */}
      <div>
        {BRACKETS.map((b) => (
          <SectionBracketBlock key={b.id} id={b.id} bracket={b.bracket} season={SEASON} />
        ))}
        {TOURNAMENTS.map((t) => (
          <TournamentBracketBlock key={t.id} bracket={t.bracket} leagues={t.leagues} season={SEASON} />
        ))}
        {PUBLISHED_EVENTS.map((e) => (
          <PublishedBracketsBlock key={e.event} event={e.event} brackets={e.brackets} roundRobins={e.roundRobins} readOn={PUBLISHED_READ_ON!} norcalSchools={PUBLISHED_NORCAL_SCHOOLS} />
        ))}
        {HISTORY_LEAGUES.map(({ id, entry }) =>
          entry.status === 'available' ? (
            <AvailableLeague key={id} leagueId={id} entry={entry} season={SEASON} />
          ) : (
            <UnavailableLeague key={id} leagueId={id} entry={entry} season={SEASON} />
          ),
        )}
      </div>

      <p className="sx-linkrow mt-8">
        <Link href="/about" prefetch={false} className="sx-action">
          About this data
        </Link>
      </p>
    </div>
  );
}
