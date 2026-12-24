/**
 * The bundled national club registry (data/field-hockey/national-clubs.json, DESIGN §56), validated once at module
 * scope against its schema and against data/field-hockey/clubs.json (every `siteClub` a club there): a bad file fails
 * at import, and so `pnpm test` and the build fail. The read rules are src/domain/tournaments/national-club-registry.ts.
 *
 * Field hockey's alone: another sport's build reads an empty registry. The test is the literal
 * `process.env.SCVAL_SPORT`, which the bundler folds (src/store/tournaments/live-event-files.ts says why), so the file is left out of
 * every other sport's Worker.
 */

import bundled from '../../../data/field-hockey/national-clubs.json';
import { getClub } from '../clubs/clubs';
import { loadNationalClubs } from '../../domain/tournaments/national-club-registry';
import type { NationalClubsFile } from '../../domain/tournaments/national-clubs-schema';

const EMPTY: NationalClubsFile = { checkedOn: '1970-01-01', sources: [], clubs: [], teams: [], events: {} };

const REGISTRY: NationalClubsFile =
  (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? loadNationalClubs(bundled, (s) => getClub(s) !== undefined) : EMPTY;

/** The registry, validated (empty outside field hockey). */
export function getNationalClubs(): NationalClubsFile {
  return REGISTRY;
}
