/**
 * What a person should look at (`review` in data/players.json): what the rules decided or left open while joining rows, the
 * pairs of players that look alike, and the earlier builds' questions about seasons this one did not read.
 */

import type { Player, PlayerIdentity, ReviewItem } from '../registry-schema';
import type { Identities } from './assign-ids';
import type { Clusters } from './clusters';
import { SettledPairs } from './decisions';
import type { Draft } from './draft-players';
import { byText } from './keys';
import { lookAlikes } from './look-alikes';
import type { Row } from './rows';
import type { BuildScope } from './scope';
import type { PendingReview } from './split-careers';

/** Every row's player, by the id her draft was given. */
export function playerOfRow(drafts: readonly Draft[], { idOf }: Identities, clusters: Clusters): (row: number) => string {
  const idOfRoot = new Map(drafts.map((d) => [d.root, idOf.get(d) as string]));
  return (row) => idOfRoot.get(clusters.find(row)) as string;
}

/** The items the joining of rows left behind, about the players those rows became. */
export function settledReviews(pending: readonly PendingReview[], rows: readonly Row[], clusters: Clusters, playerOf: (row: number) => string): ReviewItem[] {
  return pending.map(({ rows: about, ...item }) => ({
    ...item,
    seasons: [...new Set(about.flatMap((i) => clusters.membersOf(i).map((j) => rows[j].season)))].sort(),
    players: [...new Set(about.map(playerOf))],
  }));
}

export function reviewList(found: readonly ReviewItem[], players: readonly Player[], before: readonly ReviewItem[], identity: PlayerIdentity, scope: BuildScope): ReviewItem[] {
  const settled = new SettledPairs(identity);
  const now = [...found, ...lookAlikes(players, settled)];
  const items = [...now, ...stillOpen(before, now, players, settled, scope)].sort(
    (a, b) =>
      byText(a.kind, b.kind) ||
      byText(a.sport, b.sport) ||
      byText(a.team, b.team) ||
      byText(a.names.join('|'), b.names.join('|')) ||
      byText(a.players.join('|'), b.players.join('|')) ||
      byText(a.note, b.note),
  );
  return items.filter((r, i) => i === 0 || JSON.stringify(r) !== JSON.stringify(items[i - 1]));
}

/** An item about seasons this build did not read cannot be found again: it is kept, for the players still here. */
function stillOpen(before: readonly ReviewItem[], now: readonly ReviewItem[], players: readonly Player[], settled: SettledPairs, scope: BuildScope): ReviewItem[] {
  const identityOf = (r: ReviewItem) => JSON.stringify([r.kind, r.sport, r.team, [...r.names].sort().join('|')]);
  const known = new Set(now.map(identityOf));
  const nowId = new Map(players.flatMap((p) => [p.id, ...p.formerIds].map((id) => [id, p.id] as const)));
  return before.flatMap((old) => {
    if (old.seasons.every((season) => scope.inFull(old.sport, season))) return [];
    // Found afresh every build over every player, carried seasons included: an old one is stale.
    if (old.kind === 'possible-transfer') return [];
    if (known.has(identityOf(old)) || pairSettled(old, settled)) return [];
    const ids = [...new Set(old.players.flatMap((id) => nowId.get(id) ?? []))];
    // Two players found to be one, or gone: nothing left to decide.
    if (ids.length !== new Set(old.players).size) return [];
    known.add(identityOf(old));
    return [{ ...old, players: ids }];
  });
}

/** Whether a person has since said the item's two names are two people, whichever season it was found in. */
function pairSettled({ kind, sport, team, names }: ReviewItem, settled: SettledPairs): boolean {
  if (kind !== 'possible-match' && kind !== 'same-name-other-sport') return false;
  const [first, second = first] = names;
  return settled.hasNames(kind === 'possible-match' ? sport : null, team, first, second);
}
