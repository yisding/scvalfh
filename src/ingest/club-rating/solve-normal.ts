/**
 * Solves normal equations by conjugate gradients: a season holds thousands of sides, too many for a dense solve two hundred
 * times over.
 */

/**
 * Solves A x = b for a symmetric positive-definite A given as a product (`apply(x, out)` writes A x into out) by
 * conjugate gradients with the diagonal as preconditioner, from `start` (or 0). Stops when the residual is below
 * `tol` times |b|; throws if it has not after `maxIterations`.
 */
export function solveNormal(
  apply: (x: Float64Array, out: Float64Array) => void,
  diagonal: Float64Array,
  b: Float64Array,
  start?: Float64Array,
  tol = 1e-12,
  maxIterations = 10 * b.length + 100,
): Float64Array {
  const n = b.length;
  const x = start ? new Float64Array(start) : new Float64Array(n);
  const bNorm = Math.sqrt(b.reduce((s, v) => s + v * v, 0));
  if (bNorm === 0) return new Float64Array(n);
  const r = new Float64Array(n);
  const ap = new Float64Array(n);
  apply(x, ap);
  for (let i = 0; i < n; i++) r[i] = b[i]! - ap[i]!;
  const z = new Float64Array(n);
  for (let i = 0; i < n; i++) z[i] = r[i]! / diagonal[i]!;
  const d = new Float64Array(z);
  let rz = 0;
  for (let i = 0; i < n; i++) rz += r[i]! * z[i]!;
  for (let it = 0; it <= maxIterations; it++) {
    let rr = 0;
    for (let i = 0; i < n; i++) rr += r[i]! * r[i]!;
    if (Math.sqrt(rr) <= tol * bNorm) return x;
    apply(d, ap);
    let dAd = 0;
    for (let i = 0; i < n; i++) dAd += d[i]! * ap[i]!;
    const alpha = rz / dAd;
    for (let i = 0; i < n; i++) {
      x[i] += alpha * d[i]!;
      r[i] -= alpha * ap[i]!;
      z[i] = r[i]! / diagonal[i]!;
    }
    let rzNext = 0;
    for (let i = 0; i < n; i++) rzNext += r[i]! * z[i]!;
    const beta = rzNext / rz;
    rz = rzNext;
    for (let i = 0; i < n; i++) d[i] = z[i]! + beta * d[i]!;
  }
  throw new Error('club rating: the normal equations did not converge');
}
