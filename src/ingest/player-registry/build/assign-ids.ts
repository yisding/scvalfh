/**
 * Which id each player has. An id stays with the person it named.
 *
 * A new player's id is `p` and the first ten hex digits of the SHA-256 of its first identifier (a career id before a
 * name), so a build from nothing gives the same ids every time. An id once in the previous registry stays with the
 * identifiers it had: a player who gains a career id keeps the id she had under her name, and when two previous players
 * become one, the id that founded the larger claim stays and the other moves to `formerIds`. A row that comes under another
 * career id keeps its player's id. An id never passes to a row that could not be the same person (a retyped roster slot).
 */

import { nameKey } from '../../../domain/names/name-compare';
import { identifierKey, type Observation, type Player } from '../registry-schema';
import { MAX_CLASS_GAP, classGap, classYearsOfRows } from './class-years';
import type { SameAs } from './decisions';
import type { Draft } from './draft-players';
import { byIdentifier, byText, hashId, isRow, statementKey } from './keys';
import { isShortName, namesCompatible, sameWords } from './name-rules';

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
  followRows(drafts, previous, heirOf);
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
 * there stays with her (marked `gone`, remember-gone.ts) and her id is not left to a ghost. It is the same when a coach
 * deleted her row and entered her again on the same team; and where only a list with no careers has her now, `isName` is
 * who she is.
 */
function followSameAs(previous: readonly Player[], sameAs: readonly SameAs[], knownBy: ReadonlyMap<string, Draft>, heirOf: Map<string, Draft>): void {
  for (const e of sameAs) {
    const to = knownBy.get(
      e.careerId !== undefined ? `mp:${e.careerId}` : identifierKey({ kind: 'name', sport: e.isSport ?? e.sport, team: e.isTeam ?? e.team, name: nameKey(e.isName ?? '') }),
    );
    if (!to) continue;
    for (const p of previous) {
      if (heirOf.has(p.id)) continue;
      const named = p.names.some((n) => nameKey(n) === nameKey(e.name));
      if (named && p.stints.some((s) => s.sport === e.sport && s.team === e.team) && couldBe(to, p)) heirOf.set(p.id, to);
    }
  }
}

/**
 * A row can come under a career id its player never had: MaxPreps moves it to another of her careers, or a coach enters her
 * again. A previous player no draft answers for is then, of the drafts with no class year that contradicts hers (a list
 * row with no grade joins whichever namesake is on the team),
 *   - the draft that holds one of her rows, word for word and naming her in full;
 *   - else the one draft the overlay's records about her followed her to (../overlay-join.ts). Those can read as a
 *     teammate's do, so it must have her name, and no other claim on it.
 */
function followRows(drafts: readonly Draft[], previous: readonly Player[], heirOf: Map<string, Draft>): void {
  const holders = new Map<string, Set<Draft>>();
  for (const d of drafts) {
    for (const s of d.stints) for (const o of s.observations) holders.set(statementKey(s, o), (holders.get(statementKey(s, o)) ?? new Set()).add(d));
  }
  const holding = (p: Player, which: (o: Observation) => boolean) => [
    ...new Set(p.stints.flatMap((s) => s.observations.filter(which).flatMap((o) => [...(holders.get(statementKey(s, o)) ?? [])]))),
  ];
  const namesHer = (o: Observation) => isRow(o) && o.name !== undefined && !isShortName(o.name);
  const sameClass = (d: Draft, p: Player) => classGap(classYearsOfRows(d.stints), classYearsOfRows(p.stints)) <= MAX_CLASS_GAP;
  const sameName = (d: Draft, p: Player) => d.spellings.some((a) => p.names.some((b) => nameKey(a) === nameKey(b)));

  const claims = new Map<Draft, Player[]>();
  for (const p of previous) {
    if (heirOf.has(p.id)) continue;
    const [hers] = holding(p, namesHer).filter((d) => sameClass(d, p)).sort(bestClaim(p, []));
    if (hers) {
      heirOf.set(p.id, hers);
      continue;
    }
    const about = holding(p, (o) => !isRow(o)).filter((d) => sameName(d, p) && sameClass(d, p));
    if (about.length === 1) claims.set(about[0], [...(claims.get(about[0]) ?? []), p]);
  }
  const answering = new Set(heirOf.values());
  for (const [d, players] of claims) if (players.length === 1 && !answering.has(d)) heirOf.set(players[0].id, d);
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
