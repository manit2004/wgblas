// Shared by test.fuse.js (host arrays) and gpustorage.fuse.js (GpuVectors).
//
// A plan is checked against wgblas itself: the same calls made one by one,
// each result passed on to the next call, the way a plan treats a host array
// passed again.
//
// Not bit for bit: in one kernel the GPU's compiler sees across calls and may
// round differently. After scopy(x -> y), srot's c*x + s*y has x == y, and
// the compiler is free to make it (c + s)*x: one rounding fewer, one ulp off.
// A single call's kernel is the routine's arithmetic, so it does match bits.
//
// A call, in the tests and in edge-cases.json, names its vectors by index
// into a pool of POOL vectors:
//
//   { kind: "saxpy", x: 0, incx: 1, y: 1, incy: 2, alpha: 3 }
//
// plus `small: 1` to use half the plan's n, `c`/`s` for srot, `param` for
// srotm.
import fc from "fast-check";
import { sscal } from "wgblas/sscal";
import { saxpy } from "wgblas/saxpy";
import { scopy } from "wgblas/scopy";
import { sswap } from "wgblas/sswap";
import { srot } from "wgblas/srot";
import { srotm } from "wgblas/srotm";
import { floatArb } from "../helpers/fixtures.js";

export const POOL = 4;

const ROUTINES = { sscal, saxpy, scopy, sswap, srot, srotm };

/**
 * POOL vectors long enough for stride 2 at n, with values in [-3, 3].
 * @param {number} n
 * @param {number} seed
 * @returns {Float32Array[]}
 */
export function pool(n, seed) {
  return Array.from({ length: POOL }, (_, k) =>
    Float32Array.from({ length: 2 * n }, (_, i) =>
      Math.fround(Math.sin(seed + 7.3 * k + 0.91 * i) * 3),
    ),
  );
}

/**
 * A call's arguments, without the device: the routine's, and the plan
 * method's.
 * @param {object} c - the call
 * @param {number} n - the plan's n
 * @param {unknown[]} v - the pool: host arrays or GpuVectors
 */
export function args(c, n, v) {
  const m = c.small ? Math.max(1, n >> 1) : n;
  const x = v[c.x];
  const y = v[c.y];
  switch (c.kind) {
    case "sscal":
      return [m, c.alpha, x, c.incx];
    case "saxpy":
      return [m, c.alpha, x, c.incx, y, c.incy];
    case "scopy":
      return [m, x, c.incx, y, c.incy];
    case "sswap":
      return [m, x, c.incx, y, c.incy];
    case "srot":
      return [m, x, c.incx, y, c.incy, c.c, c.s];
    case "srotm":
      return [m, x, c.incx, y, c.incy, Float32Array.from(c.param)];
  }
}

/**
 * The calls one by one, on host arrays, each array replaced by the routine's
 * result; also the largest magnitude any of them held along the way.
 * @returns {Promise<{ values: Float32Array[], largest: number }>}
 */
export async function separately(device, n, calls, inputs) {
  const v = [...inputs];
  let largest = Math.max(...inputs.flatMap((a) => [...a].map(Math.abs)));
  for (const c of calls) {
    const out = await ROUTINES[c.kind](device, ...args(c, n, v));
    for (const name of ["x", "y"])
      if (out[name]) {
        v[c[name]] = out[name];
        for (const e of out[name]) largest = Math.max(largest, Math.abs(e));
      }
  }
  return { values: v, largest };
}

/**
 * How far a fused result may be from the separate calls': each call may
 * round differently once fused, by an ulp or so of the values it sees, and
 * later calls carry that on. So a few f32 ulps of the largest value, per call.
 */
export function tolerance(calls, largest) {
  return calls.length * 4 * 2 ** -23 * largest;
}

/**
 * The first element further than `tol` from the separate calls' value, as a
 * message; null if there is none.
 */
export function farthest(got, want, tol) {
  for (let i = 0; i < want.length; i++)
    if (!(Math.abs(got[i] - want[i]) <= tol))
      return `element ${i}: fused ${got[i]}, separate ${want[i]}, off by ${Math.abs(got[i] - want[i])} > ${tol}`;
  return null;
}

/** Whether two arrays hold the same bits (so -0 !== 0, NaN === NaN). */
export function sameBits(a, b) {
  return a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
}

// --- Random plans ---------------------------------------------------------

// One call's routine and scalars.
const opArb = fc.oneof(
  fc.record({ kind: fc.constant("sscal"), alpha: floatArb(-4, 4) }),
  fc.record({ kind: fc.constant("saxpy"), alpha: floatArb(-4, 4) }),
  fc.record({ kind: fc.constant("scopy") }),
  fc.record({ kind: fc.constant("sswap") }),
  fc.record({
    kind: fc.constant("srot"),
    c: floatArb(-1, 1),
    s: floatArb(-1, 1),
  }),
  fc.record({
    kind: fc.constant("srotm"),
    // flag, h11, h21, h12, h22; flag -2 (identity) records nothing
    param: fc.tuple(
      fc.constantFrom(-2, -1, 0, 1),
      floatArb(-2, 2),
      floatArb(-2, 2),
      floatArb(-2, 2),
      floatArb(-2, 2),
    ),
  }),
);

// One call: its vectors from the pool, strides 1 or 2, and now and then the
// smaller n, so most consecutive calls fuse and some split.
const callArb = fc
  .tuple(
    opArb,
    fc.integer({ min: 0, max: POOL - 1 }),
    fc.integer({ min: 1, max: POOL - 1 }),
    fc.constantFrom(1, 2), // x's stride
    fc.constantFrom(1, 2), // y's stride
    fc.constantFrom(0, 0, 0, 1), // 1: this call uses the smaller n
  )
  .map(([op, x, dy, incx, incy, small]) => ({
    ...op,
    x,
    y: (x + dy) % POOL, // never x: x and y differ, as BLAS assumes
    incx,
    incy,
    small,
  }));

/** A random plan: its n and 1 to 10 calls. */
export const planArb = fc.record({
  n: fc.integer({ min: 1, max: 3000 }),
  calls: fc.array(callArb, { minLength: 1, maxLength: 10 }),
});
