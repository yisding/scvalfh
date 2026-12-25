import { US_STATE_NAMES } from '../../../../domain/club-rating/us-states';

/**
 * A state's name for the national club pages' headings (DESIGN §59): 'PA' → 'Pennsylvania'. The registry keeps the code USA
 * Field Hockey's rankings print, or a country ('Canada'), which is its own name.
 */
export function stateName(state: string): string {
  return US_STATE_NAMES[state] ?? state;
}
