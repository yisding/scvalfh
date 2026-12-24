/**
 * Where each league's season leads, in one phrase: the last sentence of /playoffs' description.
 */

import { getLeague, isIndependentLeague, sectionOf } from '../../../catalog/leagues/leagues';
import { listWords } from '../../../core/words';
import { getLeagueSummaries } from '../../../store/season/leagues';

/**
 * Where each league's season leads, from config, in config order: 'the CCS championships (SCVAL, BVAL
 * and PCAL), the MCAL tournament, the EAL’s Super Regional, the Tournament of Champions (the Sunset and the
 * LA independents) and the San Diego Section playoffs (City, North and Metro)'. A group with no table
 * is named in full (its short name, 'LA', alone names a place).
 */
export function postseasonWords(): string {
  const parts: Array<{ key: string; words: (shorts: string[]) => string; shorts: string[] }> = [];
  const add = (key: string, short: string, words: (shorts: string[]) => string) => {
    const part = parts.find((p) => p.key === key);
    if (part) part.shorts.push(short);
    else parts.push({ key, words, shorts: [short] });
  };
  for (const summary of getLeagueSummaries()) {
    const ps = getLeague(summary.id).postseason;
    switch (ps.kind) {
      case 'ccs-ladder':
        add('ccs', summary.shortName, (shorts) => `the CCS championships (${listWords(shorts)})`);
        break;
      case 'league-tournament':
        add(summary.id, summary.shortName, () => `the ${ps.name}`);
        break;
      case 'unbracketed-tournament':
        add(summary.id, summary.shortName, () => `the ${summary.shortName}’s ${ps.name}`);
        break;
      case 'no-postseason': {
        // The section's outside tournament is their postseason (the Tournament of Champions: the Sunset and the
        // LA independents).
        const event = sectionOf(summary.id).outsideTournament;
        add(
          event ? `outside:${event.id}` : 'no-postseason',
          isIndependentLeague(summary.id) ? summary.name : summary.shortName,
          (shorts) =>
            event
              ? `the ${event.name} (${listWords(shorts.map((s) => `the ${s}`))})`
              : `no playoffs for ${listWords(shorts.map((s) => `the ${s}`), 'or')}`,
        );
        break;
      }
      case 'section-playoffs':
        add(ps.name, summary.shortName, (shorts) => `the ${ps.name} (${listWords(shorts)})`);
        break;
    }
  }
  return listWords(parts.map((p) => p.words(p.shorts)));
}
