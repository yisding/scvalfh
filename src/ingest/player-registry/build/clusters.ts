/**
 * Which rows are one player: a union-find over row indices that keeps each cluster's members. The smaller index stays the
 * root of a join, so what a cluster is called does not depend on the order it was put together in.
 */
export class Clusters {
  private readonly parent: number[];
  /** root → its members, in index order. */
  private readonly members: Map<number, number[]>;

  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
    this.members = new Map(this.parent.map((i) => [i, [i]]));
  }

  find(i: number): number {
    let r = i;
    while (this.parent[r] !== r) r = this.parent[r];
    while (this.parent[i] !== r) [i, this.parent[i]] = [this.parent[i], r];
    return r;
  }

  union(a: number, b: number): void {
    const x = this.find(a);
    const y = this.find(b);
    if (x === y) return;
    const [keep, drop] = x < y ? [x, y] : [y, x];
    this.members.set(keep, [...this.membersOf(keep), ...this.membersOf(drop)].sort((p, q) => p - q));
    this.members.delete(drop);
    this.parent[drop] = keep;
  }

  /** Every row in the same cluster as `i`, itself included, in index order. */
  membersOf(i: number): readonly number[] {
    return this.members.get(this.find(i)) as number[];
  }

  /** Every cluster: its root, and its rows. */
  all(): Array<[root: number, indices: readonly number[]]> {
    return [...this.members];
  }
}
