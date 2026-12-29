/**
 * A season being rebuilt does not forget who was in it.
 *
 * A stint a previous build held for a pair this build reads in full, and that no source lists any more, is kept as it was
 * and marked `gone`. A player with nothing else left is kept whole.
 */

import { isPlaceholderName } from '../../../domain/names/placeholder-name';
import { nameKey } from '../../../domain/names/name-compare';
import { identifierKey, type Observation, type Player, type PlayerIdentifier, type Stint } from '../registry-schema';
import type { Identities } from './assign-ids';
import type { Draft } from './draft-players';
import { byIdentifier, byLevel, byText, isRow, statementKey, stintKey } from './keys';
import { isShortFor, isShortName } from './name-rules';
import type { BuildScope } from './scope';

/** Adds the lost stints to `drafts`: each to its player's heir, or to a draft of her own with the id she had. */
export function rememberGone(drafts: Draft[], ids: Identities, previous: readonly Player[], scope: BuildScope): void {
  // A stint whose rows are still in the sources, on whichever record, is not lost: when a join is undone the stint goes
  // back to the other player, it does not vanish.
  const rowsOf = (s: Stint) => s.observations.filter(isRow).map((o) => statementKey(s, o));
  const stillListed = new Set(drafts.flatMap((d) => d.stints.flatMap((s) => rowsOf({ ...s, observations: s.observations.filter((o) => !isAnothers(o, d)) }))));
  for (const p of previous) {
    if (neverAPerson(p)) continue;
    const lost = p.stints
      .filter((s) => scope.inFull(s.sport, s.season) && !rowsOf(s).some((k) => stillListed.has(k)))
      // A recruiting page is no row's: it is added afresh (recruiting-pages.ts), never kept on a stint no source lists.
      .map((s): Stint => ({ ...s, observations: s.observations.filter((o) => o.src !== 'profile'), gone: true }))
      .filter((s) => s.observations.some((o) => o.name !== undefined));
    if (lost.length === 0) continue;
    const heir = ids.heirOf.get(p.id);
    if (heir) {
      addLost(heir, lost);
      keepCareers(p, heir, ids);
    } else keepWhole(p, lost, drafts, ids);
  }
}

/**
 * Whether a stat line is on a record it is not about: MaxPreps files two players of a team under one career id, and the
 * line's initial and last name are the other one's. It says nothing about who is still listed.
 */
const isAnothers = (o: Observation, d: Draft): boolean =>
  o.name !== undefined && isShortName(o.name) && d.spellings.length > 0 && !d.spellings.some((full) => isShortFor(o.name as string, full));

/** MaxPreps' "Player #4", which an older roster read spelled "null Player #4": there is nobody to remember. */
const neverAPerson = (p: Player) => p.names.every((n) => isPlaceholderName(n.replace(/^null\s+/, '')));

function addLost(heir: Draft, lost: readonly Stint[]): void {
  const has = new Set(heir.stints.map(stintKey));
  heir.stints.push(...lost.filter((s) => !has.has(stintKey(s))));
  heir.stints.sort((a, b) => byText(a.season, b.season) || byText(a.sport, b.sport) || byText(a.team, b.team) || byLevel(a.level, b.level));
}

/**
 * A player whom only names still list keeps the career ids she had, those nobody else holds now: the next school that
 * lists her does so under one, and by it that row is hers.
 */
function keepCareers(p: Player, heir: Draft, { knownBy }: Identities): void {
  if (heir.identifiers.some((i) => i.kind === 'maxpreps-career')) return;
  const free = p.identifiers.filter((i) => i.kind === 'maxpreps-career' && !knownBy.has(identifierKey(i)));
  if (free.length === 0) return;
  heir.identifiers = free;
  heir.primary = free.map(identifierKey);
  for (const k of heir.primary) knownBy.set(k, heir);
}

/**
 * Nobody is her any more. She keeps her identifiers if they are free; if somebody else now holds one (a coach retyped
 * another player over her row, and she is in no file to be told apart by), she is known from here on by her name on the
 * teams she was on.
 */
function keepWhole(p: Player, lost: Stint[], drafts: Draft[], { idOf, formerIdsOf, knownBy }: Identities): void {
  const taken = p.identifiers.some((i) => knownBy.has(identifierKey(i)));
  const identifiers = taken ? namesOn(p, lost).filter((i) => !knownBy.has(identifierKey(i))) : p.identifiers;
  if (identifiers.length === 0) return;
  const ghost: Draft = { root: null, identifiers, primary: identifiers.map(identifierKey), secondary: [], spellings: p.names, stints: lost };
  for (const k of ghost.primary) knownBy.set(k, ghost);
  drafts.push(ghost);
  idOf.set(ghost, p.id);
  formerIdsOf.set(ghost, new Set(p.formerIds));
}

/** Each of her full names on each team of the stints given, as identifiers. */
function namesOn(p: Player, stints: readonly Stint[]): PlayerIdentifier[] {
  const names = p.names.filter((n) => !isShortName(n) && nameKey(n) !== '').map(nameKey);
  const all = stints.flatMap(({ sport, team }) => names.map((name): PlayerIdentifier => ({ kind: 'name', sport, team, name })));
  return [...new Map(all.map((i) => [identifierKey(i), i])).values()].sort(byIdentifier);
}
