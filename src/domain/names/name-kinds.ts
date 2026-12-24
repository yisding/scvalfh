/**
 * What a spelling other than a player's official name is (src/domain/names/official-name.ts):
 *   nickname    a familiar or chosen form of the official name ("Maddie" for Madeleine)
 *   previous    a name the player no longer goes by; only data/player-identity.json says so
 *   short-form  the official name with a part left out (a middle name, one of two last names)
 *   spelling    the same words a letter or two apart
 *   variant     anything else (words in another order, a source's annotations)
 */
export const NAME_KINDS = ['nickname', 'previous', 'short-form', 'spelling', 'variant'] as const;

export type NameKind = (typeof NAME_KINDS)[number];
