/** data/players.json as a build writes it: the players and the review list, counted, sorted and held to the schema. */

import { PlayersFileSchema, countPlayers, type Player, type PlayersFile, type ReviewItem } from '../registry-schema';
import { byText } from './keys';
import type { BuildInput } from './sightings';

export function playersFile({ builtBy, built }: BuildInput, players: readonly Player[], review: ReviewItem[]): PlayersFile {
  const file: PlayersFile = {
    builtBy,
    notes: NOTES,
    built: built
      .map((b) => ({ sport: b.sport, season: b.season, ...(b.sources ? { sources: [...b.sources].sort() } : {}) }))
      .sort((a, b) => byText(a.sport, b.sport) || byText(a.season, b.season)),
    counts: countPlayers(players, review.length),
    review,
    players: [...players].sort((a, b) => byText(a.id, b.id)),
  };
  const checked = PlayersFileSchema.safeParse(file);
  if (!checked.success) {
    throw new Error(
      `registry: the built file does not validate:\n${checked.error.issues.slice(0, 12).map((i) => `  ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n')}`,
    );
  }
  return checked.data;
}

/** Written into the file, word for word: a path in it is a name the committed data already carries, not a link. */
const NOTES = [
  'One record per person across every sport and season this repository holds. Internal: no page reads this file.',
  'A player is identified by a MaxPreps career id where one is known, otherwise by a name on one team\'s lists. Rows are joined on a career id (unless it is listed under names that could not be one person\'s), or on an identical name inside one team and sport when their class years do not contradict; never on a nickname or a near spelling (those are listed under review as possible-match), and never on a name at another school (listed as possible-transfer).',
  'A stint is one player on one team in one season of one sport at one level; its fields are the first of its observations to state them, in the order MaxPreps roster page, overlay, school JV list, stat sheet, all-league list, recruiting profile. Every other statement that differs is listed under conflicts. A stint marked gone is one no source lists any more, kept as an earlier build left it.',
  'name is the player\'s official name: the fullest of her spellings (never a nickname or a part of another), then the clean one, the one more sources give, the one with its accents, and the one from the more official source (lib/players/official-name.ts). aliases lists every other spelling as a nickname, previous name, short form, spelling or variant.',
  'classOf is the graduation year most of the player\'s sources imply (a tie goes to the latest season\'s best source); classOfConflicts lists every statement implying another year.',
  'Stints of a (sport, season) not named under built are carried forward from the previous build as they were. What a person has decided about who is who, and what a player is called, lives in data/player-identity.json; this file is never edited by hand.',
];
