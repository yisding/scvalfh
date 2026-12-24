/**
 * Which id each player has. An id stays with the person it named.
 *
 * A new player's id is `p` and the first ten hex digits of the SHA-256 of its first identifier (a career id before a
 * name), so a build from nothing gives the same ids every time. An id once in the previous registry stays with the
 * identifiers it had: a player who gains a career id keeps the id she had under her name, and when two previous players
 * become one, the id that founded the larger claim stays and the other moves to `formerIds`. An id never passes to a row
 * that could not be the same person (a retyped roster slot).
 */

import { createHash } from 'node:crypto';

import { nameKey } from '../../../domain/names/name-compare';
import { identifierKey, type Player } from '../registry-schema';
import type { SameAs } from './decisions';
import type { Draft } from './draft-players';
import { byIdentifier, byText, statementKey } from './keys';
import { namesCompatible, sameWords } from './name-rules';

/** Who each draft is, and what became of each previous player. */
export interface Identities {
  idOf: Map<Draft, string>;
  /** The ids of the previous players a draft took in, for the drafts that are a previous player. */
  formerIdsOf: Map<Draft, Set<string>>;
  /** Each previous player's id → the one draft that is still her. */
  heirOf: Map<string, Draft>;
  /** Each identifier's key → the draft known by it. */
  knownBy: Map<string, Draft>;
}

export function assignIds(drafts: readonly Draft[], previous: readonly Player[], sameAs: readonly SameAs[]): Identities {
  const knownBy = new Map(drafts.flatMap((d) => d.primary.map((k) => [k, d] as const)));
  const heirOf = heirs(drafts, previous, knownBy);
  followSameAs(previous, sameAs, knownBy, heirOf);
  const ids: Identities = { ...inheritedIds(previous, heirOf), heirOf, knownBy };

  const taken = new Set(previous.flatMap((p) => [p.id, ...p.formerIds]));
  const wasPartOf = membershipOf(previous);
  for (const d of drafts) {
    if (ids.idOf.has(d)) continue;
    if (takeBackFoundingId(d, previous, wasPartOf, ids)) continue;
    const id = mintId(d.primary[0], taken);
    taken.add(id);
    ids.idOf.set(d, id);
  }
  return ids;
}

const hashId = (key: string, n: number): string => `p${createHash('sha256').update(n === 0 ? key : `${key}#${n}`).digest('hex').slice(0, 10)}`;

/** The id a player is founded under by her first identifier. */
const foundingId = (d: Draft) => hashId(d.primary[0], 0);

function mintId(key: string, taken: ReadonlySet<string>): string {
  for (let n = 0; ; n += 1) {
    const id = hashId(key, n);
    if (!taken.has(id)) return id;
  }
}

/** Whether the names allow a draft to be a previous player. The same words in another order could be one person too. */
const couldBe = (d: Draft, p: Player) =>
  d.spellings.length === 0 || d.spellings.some((a) => p.names.some((b) => namesCompatible(a, b) || sameWords(a, b)));

/** Each previous player → the draft with the best claim to be her: of those that answer to one of her keys. */
function heirs(drafts: readonly Draft[], previous: readonly Player[], knownBy: ReadonlyMap<string, Draft>): Map<string, Draft> {
  // The drafts by the keys they answer to, so that a player asks only those (asking every draft of every player is
  // millions of comparisons), and in the drafts' order.
  const position = new Map(drafts.map((d, i) => [d, i]));
  const answering = new Map<string, Draft[]>();
  for (const d of drafts) for (const k of [...d.primary, ...d.secondary]) answering.set(k, [...(answering.get(k) ?? []), d]);

  const heirOf = new Map<string, Draft>();
  for (const p of previous) {
    const keys = p.identifiers.map(identifierKey);
    // A name the draft only used to answer to counts while nobody else is known by it; a career id its rows were taken
    // off always does (the id's new holder is somebody else by definition).
    const stillHers = (d: Draft, k: string) => k.startsWith('mp:') || knownBy.get(k) === undefined || knownBy.get(k) === d;
    const claimants = [...new Set(keys.flatMap((k) => answering.get(k) ?? []))]
      .sort((a, b) => position.get(a)! - position.get(b)!)
      .filter((d) => d.primary.some((k) => keys.includes(k)) || d.secondary.some((k) => keys.includes(k) && stillHers(d, k)))
      .filter((d) => couldBe(d, p));
    if (claimants.length > 0) heirOf.set(p.id, claimants.sort(bestClaim(p, keys))[0]);
  }
  return heirOf;
}

/** By name, then by the identifier that founded her, then by any of her identifiers, then by the more seen of them. */
function bestClaim(p: Player, keys: readonly string[]): (a: Draft, b: Draft) => number {
  const founding = identifierKey([...p.identifiers].sort(byIdentifier)[0]);
  const rank = (d: Draft) => [
    d.spellings.some((a) => p.names.some((b) => nameKey(a) === nameKey(b))) ? 0 : 1,
    d.primary.includes(founding) ? 0 : 1,
    d.primary.some((k) => keys.includes(k)) ? 0 : 1,
  ];
  return (a, b) => {
    const [x, y] = [rank(a), rank(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || b.stints.length - a.stints.length || byIdentifier(a.identifiers[0], b.identifiers[0]);
  };
}

/**
 * A person's `sameAs` reaches a player no source lists any more. It ties a name on one school's lists to a career at
 * another (a player who changed schools); when the first school has dropped her row before the join was made, there is no
 * row there to join, only the previous registry's record of her. That record's heir is the career's player, so her stint
 * there stays with her (marked `gone`, remember-gone.ts) and her id is not left to a ghost.
 */
function followSameAs(previous: readonly Player[], sameAs: readonly SameAs[], knownBy: ReadonlyMap<string, Draft>, heirOf: Map<string, Draft>): void {
  for (const e of sameAs) {
    const to = e.careerId === undefined ? undefined : knownBy.get(`mp:${e.careerId}`);
    if (!to) continue;
    for (const p of previous) {
      if (heirOf.has(p.id)) continue;
      const named = p.names.some((n) => nameKey(n) === nameKey(e.name));
      if (named && p.stints.some((s) => s.sport === e.sport && s.team === e.team) && couldBe(to, p)) heirOf.set(p.id, to);
    }
  }
}

/** Of the previous players a draft is, the record with the most behind it keeps its id; the others' become former ids. */
function inheritedIds(previous: readonly Player[], heirOf: ReadonlyMap<string, Draft>): Pick<Identities, 'idOf' | 'formerIdsOf'> {
  const inherited = new Map<Draft, Player[]>();
  for (const p of previous) {
    const d = heirOf.get(p.id);
    if (d) inherited.set(d, [...(inherited.get(d) ?? []), p]);
  }
  const byCareer = (p: Player) => Number(p.identifiers[0].kind === 'maxpreps-career');
  const idOf = new Map<Draft, string>();
  const formerIdsOf = new Map<Draft, Set<string>>();
  for (const [d, players] of inherited) {
    const [keep, ...rest] = [...players].sort((a, b) => b.stints.length - a.stints.length || byCareer(b) - byCareer(a) || byText(a.id, b.id));
    idOf.set(d, keep.id);
    formerIdsOf.set(d, new Set([...keep.formerIds, ...rest.flatMap((p) => [p.id, ...p.formerIds])]));
  }
  return { idOf, formerIdsOf };
}

/**
 * Whether a draft was part of a previous record: it held one of her identifiers, or one of her rows (the same statement
 * in the same stint).
 */
function membershipOf(previous: readonly Player[]): (d: Draft, p: Player) => boolean {
  const heldBy = new Map<string, Set<string>>();
  for (const p of previous) {
    for (const st of p.stints) {
      for (const o of st.observations) heldBy.set(statementKey(st, o), (heldBy.get(statementKey(st, o)) ?? new Set()).add(p.id));
    }
  }
  return (d, p) =>
    p.identifiers.some((i) => d.primary.includes(identifierKey(i))) ||
    d.stints.some((st) => st.observations.some((o) => heldBy.get(statementKey(st, o))?.has(p.id)));
}

/**
 * A player split back out of a merged record takes back the id she was founded under, when she was part of that record; a
 * namesake who merely hashes to the same id was not, and gets a new one. Returns whether she did.
 */
function takeBackFoundingId(d: Draft, previous: readonly Player[], wasPartOf: (d: Draft, p: Player) => boolean, { idOf, formerIdsOf, heirOf }: Identities): boolean {
  const hers = foundingId(d);
  const merged = previous.find((p) => (p.id === hers || p.formerIds.includes(hers)) && wasPartOf(d, p));
  const holder = merged && heirOf.get(merged.id);
  if (!holder || holder === d) return false;
  const former = formerIdsOf.get(holder) as Set<string>;
  if (former.delete(hers)) {
    idOf.set(d, hers);
    return true;
  }
  // The record that stays has been living under her id: it goes back to its own, if it has one.
  const own = foundingId(holder);
  if (idOf.get(holder) !== hers || !former.has(own)) return false;
  former.delete(own);
  idOf.set(holder, own);
  idOf.set(d, hers);
  return true;
}
