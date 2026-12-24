/**
 * Last season's archive, as /about#history-coverage counts it: which leagues' final standings we have, what they were
 * read from, and what the others published instead.
 */

import { getLeague, getSection, isIndependentLeague } from '../../../../catalog/leagues/leagues';
import type { AvailableLeagueHistory, UnavailableLeagueHistory } from '../../../../domain/history/history-schema';
import type { LeagueId } from '../../../../model/ids';
import {
  getAvailableHistoryLeagues,
  getHistorySeason,
  getUnavailableHistoryLeagues,
  historyGroupsSentence,
} from '../../../../store/history/history';

export interface AboutArchive {
  season: string;
  available: Array<{ id: LeagueId; entry: AvailableLeagueHistory }>;
  /** What each available league's documents are ("SCVAL’s two PDFs", "BVAL’s standings sheet and all-league documents"). */
  sourceDocs: string[];
  /** The leagues we found no official final standings for (not the groups of independents, DESIGN §24.9). */
  unavailableLeagues: Array<{ id: LeagueId; entry: UnavailableLeagueHistory }>;
  /** The groups of independents, said apart (src/store/history/history.ts `historyGroupsSentence`), or null. */
  groupsSentence: string | null;
  /** The unavailable leagues that published something officially (MCAL's all-league team, the San Diego bracket sheet). */
  publishedOnly: Array<{ id: LeagueId; entry: UnavailableLeagueHistory }>;
  /** Those documents by publisher ('MCAL', 'the San Diego Section'), each keyed by URL, once. */
  publishers: Map<string, Map<string, string>>;
  /** The documents' labels, once each. */
  publishedDocs: string[];
}

function sourceDocs({ id, entry }: AboutArchive['available'][number]): string {
  const name = getLeague(id).shortName;
  switch (entry.provenance.source) {
    case 'scval-pdf':
      return `${name}’s two PDFs`;
    case 'scval-documents':
      return `${name}’s standings and all-league PDFs`;
    case 'bval-sheet':
      // Field hockey's entry has the all-league documents too; the other builds' have the sheet alone.
      return Object.values(entry.provenance.allLeagueDocs).some(Boolean)
        ? `${name}’s standings sheet and all-league documents`
        : `${name}’s standings sheet`;
    case 'league-documents':
      return `${name}’s standings and all-league ${entry.provenance.standings.kind === 'pdf' ? 'PDFs' : 'pages'}`;
  }
}

/**
 * What was published officially, by publisher and once per document. A league with no site of its own links its
 * section's document (the San Diego Section's 2025 bracket sheet for City, North County and Metro), so the section is
 * named, as src/site/features/history/UnavailableLeague.tsx names it on each card: the sheet is not the three
 * conferences', and it is one document, not three.
 */
function publishersOf(publishedOnly: AboutArchive['publishedOnly']): AboutArchive['publishers'] {
  const publishers: AboutArchive['publishers'] = new Map();
  for (const l of publishedOnly) {
    const league = getLeague(l.id);
    const section = getSection(league.sectionId);
    const publisher = league.officialUrl !== section.officialUrl ? league.shortName : `the ${section.name}`;
    const docs = publishers.get(publisher) ?? new Map<string, string>();
    for (const doc of l.entry.alsoPublished ?? []) docs.set(doc.url, doc.label);
    publishers.set(publisher, docs);
  }
  return publishers;
}

export function buildArchive(): AboutArchive {
  const available = getAvailableHistoryLeagues();
  const unavailable = getUnavailableHistoryLeagues();
  const publishedOnly = unavailable.filter((l) => (l.entry.alsoPublished?.length ?? 0) > 0);
  const publishers = publishersOf(publishedOnly);
  return {
    season: getHistorySeason(),
    available,
    sourceDocs: available.map(sourceDocs),
    unavailableLeagues: unavailable.filter((l) => !isIndependentLeague(l.id)),
    groupsSentence: historyGroupsSentence(),
    publishedOnly,
    publishers,
    publishedDocs: [...new Map([...publishers.values()].flatMap((docs) => [...docs])).values()],
  };
}
