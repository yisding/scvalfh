/**
 * The leagues that publish no schedule or standings, in the sentences /about#contact and /about#not-affiliated both
 * print: what stands in for a league's own files is its section's rules document, which is rules, not a record of
 * results. Leagues only: a group of independents publishes nothing because there is no league to publish it, and its card
 * says so.
 */

import { getLeague, getSection, isIndependentLeague, regionOf } from '../../../../catalog/leagues/leagues';
import { publishesNoSchedule } from '../../../../catalog/leagues/official-documents';
import { listWords } from '../../../../core/words';
import type { RegionId } from '../../../../model/ids';
import type { LeagueSummary } from '../../../../store/season/leagues';
import { type AboutLeagues, leagueRef, rulesDocument } from './about-leagues';

export interface AboutNoDocument {
  norcal: {
    leagues: LeagueSummary[];
    /** 'the EAL' */
    who: string;
    /** 'the Northern Section’s Field Hockey Guidelines' */
    guidelines: string;
  };
  socal: {
    leagues: LeagueSummary[];
    /** 'the Sunset, City, North County and Metro' */
    who: string;
    /** Their sections' rules documents (`rulesDocument`). */
    rulesDocuments: string;
    /** The disclaimer's sentence: this site's tables are its own count, and what decides anything competitive. */
    competitive: string;
  };
}

/** What decides anything competitive in a Southern California section: its playoffs, or none at all. */
function sectionFact(leagues: readonly LeagueSummary[], sectionId: LeagueSummary['section']['id']): string {
  const { postseason } = getLeague(leagues.find((l) => l.section.id === sectionId)!.id);
  const { name } = getSection(sectionId);
  return postseason.kind === 'section-playoffs'
    ? `the ${name} places its playoff teams from its own power rankings`
    : `the ${name} holds no field hockey playoffs`;
}

export function buildNoDocument({ leagues }: AboutLeagues): AboutNoDocument {
  const without = (region: RegionId) =>
    leagues.filter((l) => getLeague(l.id).divisions.every(publishesNoSchedule) && regionOf(l.id) === region && !isIndependentLeague(l.id));
  const norcal = without('norcal');
  const socal = without('socal');
  const socalWho = listWords(socal.map(leagueRef));
  const facts = [...new Set(socal.map((l) => l.section.id))].map((id) => sectionFact(socal, id));
  return {
    norcal: {
      leagues: norcal,
      who: listWords(norcal.map((l) => `the ${l.shortName}`)),
      guidelines: `${listWords([...new Set(norcal.map((l) => `the ${l.section.name}’s`))])} Field Hockey Guidelines`,
    },
    socal: {
      leagues: socal,
      who: socalWho,
      rulesDocuments: listWords([...new Set(socal.map((l) => rulesDocument(getSection(l.section.id))))]),
      competitive: `For ${socalWho}, which publish no standings, this site’s tables are its own count: ${listWords(facts)}.`,
    },
  };
}
