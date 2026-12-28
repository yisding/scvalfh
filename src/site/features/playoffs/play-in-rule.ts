/**
 * What the play-in place of a division's ladder leads to, as a sentence, from the rung's own legend in config: a league
 * tournament that decides a berth (the SCCAL's, the PSAL's), or a play-in game that is no pairing of this site (the
 * WBAL's, whose date no document gives).
 */

import { statusLegend } from '../../../domain/standings/ladder';
import type { DivisionId } from '../../../model/ids';
import { capitalized } from '../../words/capitalized';

/**
 * A legend is '<place> — <rule>'. The rule is a clause of its own ('the SCCAL tournament … decides …'), printed alone,
 * or what the place's team does ('plays at the Skyline winner …'), which needs the place as its subject: '4th place
 * plays at …', 'The division winner hosts …'.
 */
export function playInRuleSentence(division: DivisionId): string {
  const [place, rule] = statusLegend(division, 'play-in').split(' — ');
  if (rule.startsWith('the ')) return `${capitalized(rule)}.`;
  const subject = /^\d/.test(place) ? place : `The ${place.charAt(0).toLowerCase()}${place.slice(1)}`;
  return `${subject} ${rule}.`;
}
