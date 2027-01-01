/** /about#sources (src/site/features/about/sections/SourcesSection.tsx): where each league's data comes from. */

import type { SectionConfig } from '../../../../catalog/leagues/config/shape';
import { getLeague } from '../../../../catalog/leagues/leagues';
import { hasOfficialDocument, publishesNoSchedule } from '../../../../catalog/leagues/official-documents';
import type { OfficialFixture } from '../../../../model/game';
import type { Snapshot } from '../../../../model/snapshot';
import { getCommitsFile } from '../../../../store/players/commits';
import { getOfficialFixtures } from '../../../../store/season/games';
import type { LeagueSummary } from '../../../../store/season/leagues';
import { getCcsField } from '../../../../store/season/postseason';
import { getCounts } from '../../../../store/season/snapshot';
import { getOfficialStandingsPdfUrl } from '../../../../store/season/source-report';
import type { AboutLeagues, LeagueRulesEntry } from './about-leagues';
import { type AboutArchive, buildArchive } from './archive';

/** A league's source card. */
export interface LeagueSourceCard extends LeagueRulesEntry {
  /**
   * No division of it publishes a schedule document (`official.mode: 'none'`: the EAL, the Southern California
   * leagues): its card names where its rules come from and what stands in for a schedule, never "its own documents".
   */
  noDocument: boolean;
  /** Its league games are read from its own schedule; false where it publishes one this site does not copy. */
  copiesSchedule: boolean;
  /** Its divisions' `official.note`s, once each: where its league games come from instead. */
  officialNotes: string[];
}

export interface AboutSources extends Pick<AboutLeagues, 'leagues' | 'tabled' | 'independentGroups' | 'unbracketed'> {
  counts: Snapshot['counts'];
  perLeague: LeagueSourceCard[];
  officialStandingsPdfUrl: string | null | undefined;
  field: ReturnType<typeof getCcsField>;
  /** The section that holds no field hockey championship (the NCS). */
  ncs: SectionConfig | undefined;
  /** The sections of the unbracketed leagues: each gets a source card and a Postseason paragraph of its own. */
  unbracketedSections: SectionConfig[];
  /** Every Southern California section with a league in it: each gets its own rules card. */
  socalSections: SectionConfig[];
  officialFixtures: OfficialFixture[];
  archive: AboutArchive;
  commitCount: number;
}

function sourceCard(summary: LeagueSummary): LeagueSourceCard {
  const config = getLeague(summary.id);
  return {
    summary,
    config,
    noDocument: config.divisions.every(publishesNoSchedule),
    copiesSchedule: config.divisions.some(hasOfficialDocument),
    officialNotes: [...new Set(config.divisions.flatMap((d) => (d.official.mode === 'none' ? [d.official.note] : [])))],
  };
}

export function buildSources({ leagues, tabled, independentGroups, unbracketed, sections }: AboutLeagues): AboutSources {
  return {
    counts: getCounts(),
    tabled,
    independentGroups,
    leagues,
    perLeague: leagues.map(sourceCard),
    officialStandingsPdfUrl: getOfficialStandingsPdfUrl(),
    field: getCcsField(),
    ncs: sections.find((s) => !s.holdsChampionship),
    unbracketed,
    unbracketedSections: sections.filter((s) => unbracketed.some((l) => l.section.id === s.id)),
    socalSections: sections.filter((s) => s.region === 'socal' && leagues.some((l) => l.section.id === s.id)),
    officialFixtures: getOfficialFixtures(),
    archive: buildArchive(),
    commitCount: getCommitsFile().commitments.length,
  };
}
