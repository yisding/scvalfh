import type { Metadata } from 'next';
import Link from 'next/link';

import AvailableLeague from '../../../src/site/features/history/AvailableLeague';
import PublishedBracketsBlock from '../../../src/site/features/history/PublishedBracketsBlock';
import SectionBracketBlock from '../../../src/site/features/history/SectionBracketBlock';
import TournamentBracketBlock from '../../../src/site/features/history/TournamentBracketBlock';
import UnavailableLeague from '../../../src/site/features/history/UnavailableLeague';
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
  UNAVAILABLE_SUBJECT,
  leagueShortName,
} from '../../../src/site/features/history/history-page-view';
import PageHeader from '../../../src/site/layout/PageHeader';
import { leagueChips } from '../../../src/site/prefs/league-chips';
import ScopeBar from '../../../src/site/prefs/ScopeBar';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../src/site/metadata/site';
import { listWords } from '../../../src/core/words';
import { ARCHIVE_PATH, ARCHIVE_SEASON } from '../../../src/catalog/sports/current-season';
import { SPORT, SPORT_SEASON } from '../../../src/catalog/sports/current';

/**
 * `/history/[season]`, today `/history/2025-26` (DESIGN §1.1, §3.9; SPEC §10.8; refresh spec §5.6) — last season's final standings: the
 * title, the league row (`ScopeBar`, anchor tabs scoped by region, no Updated stamp: an archive does not
 * change), then one section per league (`#scval #bval #pcal #mcal #eal #sunset #city #north-county #metro
 * #independents`), each carrying its region's `data-region-scope` (DESIGN-socal §2.4).
 *
 * A league whose own end-of-season documents we could read (SCVAL's two PDFs, BVAL's Google Sheet and
 * all-league documents) shows its divisions in pairs: varsity standings (row 1 bold, with the plain label
 * "Champion"), JV standings, all-league awards. A league we found no official 2025-26 final standings for
 * says "No standings available", with the reason, any official document it did publish (MCAL's all-league
 * team) and what was checked (data/field-hockey/history-2025-26.json), and shows no table in its place. Everything is
 * built once by `scripts/season/build-history.ts`. The page opens on the 2025 postseason, before any league: each
 * section's playoff bracket (`#ccs` in NorCal, `#sds` in SoCal: data/field-hockey/history-brackets-2025-26.json,
 * transcribed from the sections' own pages), so SoCal, where no league published standings, still has last
 * season's results, and the unavailable leagues' sections point to it; then the 2025 Tournament of Champions
 * (`#toc`, SoCal), the postseason the Sunset and the LA independents share, which no CIF section runs (DESIGN
 * §24.13): one unseeded bracket assembled from a school newspaper and MaxPreps' schedules, since its organizer
 * publishes none, laid out as /playoffs lays out the 2026 event; their sections point to it. MaxPreps cannot serve a prior
 * season at all — the year segment of its league URL is cosmetic and always returns the CURRENT table (SPEC
 * §1.1h) — so this page is the only place last season's numbers live, and it is not part of the snapshot
 * the scheduled update rebuilds.
 *
 * The soccer, basketball and volleyball builds: their archive (data/<sport>/history-2025-26.json) is SCVAL's two
 * divisions from its standings and all-league PDFs, the other leagues marked unavailable, and it too opens on the
 * postseason: the 2025-26 CCS championship (`#ccs`, every division's champion, then every division's bracket) and
 * every CIF State division's NorCal regional and state final (`#cif`), read whole from MaxPreps' tournament pages
 * (data/<sport>/history-brackets-2025-26.json `published`) and drawn as /playoffs draws the current season's. A
 * one-league archive draws no league row (a row of one tab goes nowhere).
 *
 * The leagues, divisions and notes all come from `data/field-hockey/history-2025-26.json` and src/catalog/leagues/leagues.ts, never from
 * a literal list, so a league cannot be dropped or invented here. The title has no sentence under it: what
 * the page covers is the metadata description's, and provenance sits in each league's source note.
 */

const OWN_DOCUMENTS = HISTORY_LEAGUES.length === 1 ? 'the league’s own documents' : 'each league’s own documents';

/** The page's title, and its og:title too: og:title never carries the site-name suffix (OG_BASE). */
const PAGE_TITLE = `${SEASON} final standings`;

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description:
    `Final ${listWords(AVAILABLE.map((l) => leagueShortName(l.id)))} ${SPORT_SEASON.gender} ${SPORT.noun} standings` +
    ` and all-league awards from the ${SEASON} season, from ${OWN_DOCUMENTS}` +
    (BRACKET_WORDS ? `, and ${BRACKET_WORDS}.` : '.') +
    (UNAVAILABLE_SUBJECT
      ? ` ${UNAVAILABLE_SUBJECT} marked unavailable: we found no official ${SEASON} final standings.`
      : '') +
    (GROUPS_SENTENCE ? ` ${GROUPS_SENTENCE}` : ''),
  alternates: { canonical: ARCHIVE_PATH },
  openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: PAGE_TITLE, url: ARCHIVE_PATH },
};

/**
 * Static: the one archived season (src/catalog/sports/current-season.ts ARCHIVE_SEASON, the season object's `archive`), and a 404 for any
 * other. The page reads no param: the archive it renders is the build's, whose file src/store/history/history.ts holds
 * to that season.
 */
export const dynamicParams = false;

export function generateStaticParams(): { season: string }[] {
  return [{ season: ARCHIVE_SEASON }];
}

export default function HistoryPage() {
  // The league row: every league of the archive, each tab an anchor to its section; the lists are
  // region-scoped (DESIGN-socal §2.4), so a reader sees their region's leagues. No stamp: an archive
  // does not update. A one-league archive draws no row.
  const ids = new Set<string>(HISTORY_LEAGUES.map((l) => l.id));
  const chips = leagueChips().filter((chip) => ids.has(chip.id));
  const hrefs: Record<string, string> = Object.fromEntries(chips.map((chip) => [chip.id, `#${chip.id}`]));

  return (
    <div className="pb-section-lg">
      <PageHeader title={PAGE_TITLE} />
      <ScopeBar league={{ mode: 'anchor', label: 'Leagues', leagues: chips, hrefs }} />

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
