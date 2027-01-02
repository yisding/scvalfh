/**
 * The normal equations of the college fit, solved exactly. A team's strength this season is joined to those of the teams it
 * played and to its own of last season, and to nothing earlier, so a row of the matrix is empty until then: only the part from
 * each row's first figure on is held and worked through, which a Cholesky factor leaves as it is.
 */
export class Envelope {
  private readonly rows: Float64Array[];

  /** `first[i]` is the column of row i's first figure, at or before i. Every pair `add` is given must lie within it. */
  constructor(private readonly first: readonly number[]) {
    this.rows = first.map((f, i) => new Float64Array(i - f + 1));
  }

  /** Adds to A[i][j], in whichever half: the matrix is symmetric. */
  add(i: number, j: number, value: number): void {
    const [row, column] = i >= j ? [i, j] : [j, i];
    const at = column - this.first[row]!;
    if (at < 0) throw new Error(`college rating: row ${row} starts at ${this.first[row]!}, after ${column}`);
    this.rows[row]![at]! += value;
  }

  /** Replaces A by its factor L, A = L Lᵀ. Throws unless A is positive definite. */
  factor(): this {
    const { first, rows } = this;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      const f = first[i]!;
      for (let j = f; j <= i; j++) {
        const other = rows[j]!;
        const g = first[j]!;
        let sum = row[j - f]!;
        for (let k = Math.max(f, g); k < j; k++) sum -= row[k - f]! * other[k - g]!;
        if (j < i) row[j - f] = sum / other[j - g]!;
        else if (sum > 0) row[j - f] = Math.sqrt(sum);
        else throw new Error(`college rating: nothing holds unknown ${i}`);
      }
    }
    return this;
  }

  /** x of L x = b, in place; after `factor`. */
  forward(b: Float64Array): Float64Array {
    const { first, rows } = this;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      const f = first[i]!;
      let sum = b[i]!;
      for (let k = f; k < i; k++) sum -= row[k - f]! * b[k]!;
      b[i] = sum / row[i - f]!;
    }
    return b;
  }

  /** x of Lᵀ x = b, in place; after `factor`. */
  back(b: Float64Array): Float64Array {
    const { first, rows } = this;
    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i]!;
      const f = first[i]!;
      const x = b[i]! / row[i - f]!;
      b[i] = x;
      for (let k = f; k < i; k++) b[k]! -= row[k - f]! * x;
    }
    return b;
  }
}
