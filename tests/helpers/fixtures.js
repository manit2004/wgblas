/**
 * Property-based fixture runner using [fast-check](https://fast-check.dev/).
 *
 * Each routine's fixtures test calls `runFixtures` with 100 random inputs,
 * comparing the GPU result against the CPU stdlib reference using a
 * routine-specific error metric and threshold.
 *
 * ## Input Generation
 *
 * `buildArb` constructs a fast-check arbitrary that produces a complete args
 * object for one test run. Scalar and string params (`n`, `m`, `k`, `incx`,
 * `alpha`, `uplo`, `trans`, …) are generated first, then each leading
 * dimension (`lda`/`ldb`/`ldc`) at or above its minimum; arrays are then
 * sized from their spec's `dependsOn` — exactly `(n-1)*inc+1` elements for a
 * vector, enough rows × leading dimension for a matrix — so their length is
 * always consistent with the generated shape and stride. Double-precision
 * specs (`x64`, `alpha64`, …) generate genuine doubles via `float64Arb`, and
 * complex ones `Complex32`/`Complex32Array` values.
 *
 * ## FTZ — Flush to Zero
 *
 * WGSL may flush subnormals to zero: *"To flush to zero is to replace a
 * subnormal value for a floating point type with a zero value of that type."*
 * ([WGSL §15.7.2](https://www.w3.org/TR/WGSL/#floating-point-evaluation))
 *
 * Filtering generated values for subnormals is not enough — the product of two
 * small-but-normal values can itself land in the subnormal range (e.g.
 * `F32_MIN_NORMAL * 5.96e-8 ≈ 7e-46`). `floatArb` uses `1e-3` as the minimum
 * non-zero magnitude, ensuring any pairwise product stays well above
 * `F32_MIN_NORMAL` (`1e-3 × 1e-3 = 1e-6 >> 1.175e-38`).
 *
 * ## Error Metrics and Thresholds
 *
 * `runFixtures` accepts an `errorMetric` function and a `threshold`. Each run
 * passes if `errorMetric(gpuResult, refResult, args) <= threshold`. Despite
 * the name, it isn't always a ULP count — it's `maxUlp`/`ulpDiff` for exact
 * and reduction routines, but `forwardFactor`/`backwardResidualFactor` for
 * everything else (see `tests/index.mjs` for the full per-routine table).
 *
 * @module tests/helpers/fixtures
 */

import fc from "fast-check";
import { ulpDiff, maxUlp } from "./ulp.js";
import { ndArrayLen, matrixShape } from "./validation.js";
import { Complex32, Complex32Array } from "../../src/classes/Complex32.mjs";

export { ulpDiff, maxUlp };

/**
 * Builds a correctly-sized vector for an edge case from n/inc alone, filled
 * with a sentinel (99) at every position. A routine that only ever touches
 * `vec[i*inc]` for i in [0,n) — whether overwriting it or accumulating into
 * it — leaves every other position exactly as it started, so a uniform
 * sentinel fill makes "the right positions changed" and "the gap positions
 * were left alone" both observable, without hand-typing a buffer sized to
 * match n/inc. `dtype` defaults to Float32Array; pass Float64Array for an f64
 * routine's edge cases (e.g. dtrmv).
 * @public
 */
export function makeVec(n, inc, sentinel = 99, dtype = Float32Array) {
  return new dtype((n - 1) * inc + 1).fill(sentinel);
}

// WGSL may flush subnormals to zero (FTZ): "To flush to zero is to replace a subnormal value
// for a floating point type with a zero value of that type."
// https://www.w3.org/TR/WGSL/#floating-point-evaluation §15.7.2
// Filtering inputs for subnormals is not enough — products of two small-but-normal values can
// still land in the subnormal range (e.g. F32_MIN_NORMAL * 5.96e-8 ≈ 7e-46). Using 1e-3 as
// the minimum magnitude ensures any pairwise product stays far above F32_MIN_NORMAL
// (1e-3 * 1e-3 = 1e-6 >> 1.175e-38).
const FLOAT_MIN_MAGNITUDE = 1e-3;
const isUsable = (v) => v === 0.0 || Math.abs(v) >= FLOAT_MIN_MAGNITUDE;

/**
 * A fast-check arbitrary for f32 scalars in `[min, max]`, excluding subnormals.
 * Zero is allowed; any non-zero value has `|v| >= 1e-3`.
 * @returns fast-check arbitrary that generates usable f32 scalars
 * @public
 */
export function floatArb(min, max) {
  return fc
    .float({ min, max, noNaN: true, noDefaultInfinity: true })
    .filter(isUsable);
}

/**
 * A fast-check arbitrary for f64 scalars in `[min, max]`, excluding subnormals.
 * Used for every f64 routine's arrays and scalars (the derived `…64` specs):
 * the double-double kernels split each double into a (hi, lo) f32 pair, so
 * the same FTZ-safety floor as `floatArb` applies to both halves. hi/lo are always genuine f32 values (never raw
 * bits), so no NaN-bit-pattern filter is needed here — see f64.mjs.
 * @returns fast-check arbitrary that generates usable f64 scalars
 * @public
 */
export function float64Arb(min, max) {
  return fc
    .double({ min, max, noNaN: true, noDefaultInfinity: true })
    .filter(isUsable);
}

/**
 * Arbitrary for a single scalar param — integers for `n`/`incx`/`incy`, floats for `alpha`/`c`/`s`.
 * @param spec loaded JSON param spec; `spec.type` selects integer vs float, `spec.range` gives bounds
 * @returns fast-check arbitrary that generates a single scalar matching the param spec
 * @public
 */
export function scalarArb(spec) {
  const { min, max } = spec.range;
  if (spec.type === "integer") return fc.integer({ min, max });
  if (spec.type === "float64") return float64Arb(min, max);
  return floatArb(min, max);
}

// Generates a single param value for any scalar type: integer, float, or string enum.
// Returns null for non-scalar types (float32array, device, etc.) so callers can skip them.
function paramArb(spec) {
  if (spec.type === "integer") return fc.integer(spec.range);
  if (spec.type === "float") return floatArb(spec.range.min, spec.range.max);
  // "float64" (e.g. alpha64, derived from alpha.json — see derive64 in
  // validation.js): a genuine wide double, not floatArb's f32-exact values,
  // so its double-double split gets a nonzero lo component in fixtures.
  if (spec.type === "float64")
    return float64Arb(spec.range.min, spec.range.max);
  if (spec.type === "string") return fc.constantFrom(...spec.values);
  if (spec.type === "complex32")
    return fc
      .tuple(
        floatArb(spec.range.min, spec.range.max),
        floatArb(spec.range.min, spec.range.max),
      )
      .map(([re, im]) => new Complex32(re, im));
  return null;
}

/**
 * Arbitrary for a modified-Givens-rotation `param` array
 * (`[flag, h11, h21, h12, h22]`) — srotm/drotm's shape. `flag` can't be
 * generated as an arbitrary number: srotm.mjs/drotm.mjs reject anything
 * outside `spec.range.flags` (from `param.json`), and which of h11/h21/h12/
 * h22 are even meaningful depends on which flag comes up (see each
 * routine's own `forwardFactor`) — so this picks a flag index first, then
 * chains into the 4 coefficients, rather than treating all 5 slots as
 * independent scalars the way `buildArb`'s generic per-field dispatch does.
 *
 * `spec.type === "float64array"` (drotm's derived `param64` — see
 * `derive64` in validation.js) generates genuine wide doubles via
 * `float64Arb` into a Float64Array; the default (srotm's own plain
 * `"srotm_param"` spec) uses `floatArb` into a Float32Array.
 *
 * @param spec loaded `param`/`param64` spec (see `tests/validation/params/param.json`)
 * @returns fast-check arbitrary producing a valid param array for `runFixtures`'s `extras`
 * @public
 */
export function rotmParamArb(spec) {
  const isF64 = spec.type === "float64array";
  const arb = isF64 ? float64Arb : floatArb;
  const Ctor = isF64 ? Float64Array : Float32Array;
  const { min, max } = spec.range.coeff;
  return fc
    .integer({ min: 0, max: spec.range.flags.length - 1 }) // pick an index into range.flags
    .chain((fi) => {
      const flag = spec.range.flags[fi]; // resolve index -> actual flag value (-1, 0, or 1)
      return fc
        .tuple(arb(min, max), arb(min, max), arb(min, max), arb(min, max))
        .map(([h11, h21, h12, h22]) => new Ctor([flag, h11, h21, h12, h22])); // pack into srotm's/drotm's param shape
    });
}

/**
 * Arbitrary for a typed array of exactly `len` elements — works for both vectors and matrices.
 * Callers compute `len` from dimensions: `(n-1)*inc+1` for vectors, `(m-1)*lda+n` for matrices.
 * `spec.type === "float64array"` (e.g. dasum's x) builds a Float64Array; everything else
 * (including the default) builds a Float32Array.
 * @param spec loaded JSON param spec; `spec.range.elementMin/elementMax` give element bounds
 * @param len exact number of elements to generate
 * @returns fast-check arbitrary that generates a typed array of exactly `len` elements
 * @public
 */
export function ndArrayArb(spec, len) {
  const { elementMin: min, elementMax: max } = spec.range;
  if (spec.type === "complex32array") {
    // len counts complex elements — Complex32Array's flat-numbers overload
    // wants 2*len interleaved [re, im, ...] values.
    return fc
      .array(floatArb(min, max), { minLength: len * 2, maxLength: len * 2 })
      .map((a) => new Complex32Array(a));
  }
  const isF64 = spec.type === "float64array";
  const arb = isF64 ? float64Arb(min, max) : floatArb(min, max);
  const Ctor = isF64 ? Float64Array : Float32Array;
  return fc
    .array(arb, { minLength: len, maxLength: len })
    .map((a) => new Ctor(a));
}

/**
 * Wraps a matrix arbitrary so its n diagonal entries (`A[i*lda+i]`) are
 * overridden to a fixed away-from-zero band instead of whatever the base
 * arbitrary generated there. A plain uniform fill (including near-zero or
 * exactly-zero diagonal entries) is a perfectly legal general matrix, but a
 * routine that divides by the diagonal (e.g. a triangular solve) needs it
 * bounded away from 0 — a near-singular fixture would make even a bug-free
 * GPU/CPU pair disagree wildly, since large relative error there is expected
 * ill-conditioning, not incorrectness.
 * @param arrArb base Float32Array or Float64Array arbitrary (from `ndArrayArb`) — the
 *   output preserves whichever constructor the generated array actually has, so an f64
 *   routine's `triangular: true` spec (e.g. dtrsv) doesn't get silently downcast to f32
 * @param n matrix order — number of diagonal entries
 * @param lda leading dimension — diagonal entries sit at `i*lda+i`
 * @param diagLow lower bound for `|diagonal entry|` (default: 5)
 * @param diagHigh upper bound for `|diagonal entry|` (default: 15)
 * @returns fast-check arbitrary producing the same-shaped array with its diagonal patched
 * @public
 */
export function triangularDiagonalArb(
  arrArb,
  n,
  lda,
  diagLow = 5,
  diagHigh = 15,
) {
  const magArb = fc.array(floatArb(diagLow, diagHigh), {
    minLength: n,
    maxLength: n,
  });
  const signArb = fc.array(fc.constantFrom(-1, 1), {
    minLength: n,
    maxLength: n,
  });
  return fc.tuple(arrArb, magArb, signArb).map(([A, mags, signs]) => {
    const out = A.constructor.from(A);
    for (let i = 0; i < n; i++) out[i * lda + i] = signs[i] * mags[i];
    return out;
  });
}

/**
 * Builds a fast-check arbitrary that produces a complete args object for one test run.
 *
 * Scalar params are generated first from their spec types (integer, float, string).
 * Every `ld*` field referenced by an array spec's own `dependsOn` (`lda`/`ldb`/`ldc`, ...)
 * is then chained in `[floor, floor + pad]`, where `floor` is `matrixShape`'s `inner` —
 * the same formula `ndArrayLen` uses to size the backing array, so e.g. `lda >= n`
 * (row-major) or `lda >= m` (column-major) is always satisfied. This covers both L2
 * (one matrix, `lda`) and Level 3 (multiple independently-shaped matrices, `lda`/`ldb`/`ldc`)
 * routines with a single formula.
 *
 * All `float32array`/`float64array` params are then sized via `ndArrayLen` which reads
 * each spec's `dependsOn` — the same formula used in validation's `resolveNdArray`. A matrix spec
 * with `triangular: true` (e.g. for `strsv`) additionally gets its diagonal patched via
 * `triangularDiagonalArb` — see `diagLow`/`diagHigh` on the spec to override the default band.
 *
 * @param specs record of param specs keyed by param name, from `loadParam`
 * @param extras optional additional arbitraries for routine-specific params (e.g. srotm's `param`)
 * @returns fast-check arbitrary that generates a complete args object
 * @public
 */
export function buildArb(specs, extras = {}) {
  // Every ld* field an array spec actually depends on — sizing formula lives
  // in matrixShape, keyed off that array's own dependsOn (e.g. A~lda,
  // B~ldb, C~ldc for sgemm; just A~lda for any L2 routine).
  const arraySpecs = Object.values(specs).filter(
    (s) =>
      s.type === "float32array" ||
      s.type === "float64array" ||
      s.type === "complex32array",
  );
  const ldFields = [
    ...new Set(
      arraySpecs
        .map((s) => s.dependsOn?.find((d) => d.startsWith("ld")))
        .filter(Boolean),
    ),
  ];

  // Generate all scalar params; skip ld* fields here — they're chained below.
  const scalarEntries = Object.entries(specs).filter(
    ([k, s]) => paramArb(s) !== null && !ldFields.includes(k),
  );
  const scalarRec = fc.record(
    Object.fromEntries(scalarEntries.map(([k, s]) => [k, paramArb(s)])),
  );

  const dimsArb = ldFields.length
    ? scalarRec.chain((s) => {
        const ldArbs = {};
        for (const ldKey of ldFields) {
          const pad = specs[ldKey].range.max - specs[ldKey].range.min;
          const arraySpec = arraySpecs.find((sp) =>
            sp.dependsOn?.includes(ldKey),
          );
          const floor = matrixShape(arraySpec.dependsOn, s).inner;
          ldArbs[ldKey] = fc.integer({ min: floor, max: floor + pad });
        }
        return fc.record(ldArbs).map((generated) => ({ ...s, ...generated }));
      })
    : scalarRec;

  // Chain array generation — each array sized via ndArrayLen reading spec.dependsOn.
  return dimsArb.chain((dims) => {
    const fields = Object.fromEntries(
      Object.keys(dims).map((k) => [k, fc.constant(dims[k])]),
    );
    for (const [name, spec] of Object.entries(specs)) {
      if (
        spec.type !== "float32array" &&
        spec.type !== "float64array" &&
        spec.type !== "complex32array"
      )
        continue;
      const arrArb = ndArrayArb(spec, ndArrayLen(spec.dependsOn, dims));
      fields[name] = spec.triangular
        ? triangularDiagonalArb(
            arrArb,
            matrixShape(spec.dependsOn, dims).inner, // order — side-aware via matrixShape, not just dims.n
            dims[spec.dependsOn.find((d) => d.startsWith("ld"))],
            spec.diagLow,
            spec.diagHigh,
          )
        : arrArb;
    }
    for (const [k, arb] of Object.entries(extras)) fields[k] = arb;
    return fc.record(fields);
  });
}

/**
 * Runs `numRuns` property-based random tests comparing the GPU routine against
 * a CPU reference. Passes if `errorMetric(gpuResult, refResult, args) <= threshold`
 * for every run. Emits a diagnostic with the maximum observed value.
 *
 * @param t - node:test context
 * @param routineName - used in the diagnostic label
 * @param device - WebGPU device instance
 * @param numRuns - number of random inputs to generate (typically 100)
 * @param threshold - maximum allowed value from `errorMetric`
 * @param specsOrArb - param specs from `loadParam`, or a pre-built fc arbitrary
 * @param callGpu - async function that calls the GPU routine
 * @param callRef - function that calls the CPU reference
 * @param errorMetric - `(gpuResult, refResult, args) => number`; e.g. `maxUlp`/
 *   `ulpDiff` for exact/reduction routines, `forwardFactor`/`backwardResidualFactor`
 *   for the rest — not always a ULP count despite routines commonly naming their
 *   own version `...Ulp`/`...Diff`
 * @param extras - optional extra arbitraries for routine-specific params (e.g. srotm's param)
 * @returns promise that resolves when all runs pass, or rejects on the first failing run
 * @public
 */
export async function runFixtures(
  t,
  routineName,
  device,
  numRuns,
  threshold,
  specsOrArb, // either a specs object (L1: uses buildArb) or a pre-built fc arbitrary (L2)
  callGpu,
  callRef,
  errorMetric,
  extras = {},
) {
  // fc arbitraries have both generate and filter; plain spec objects have neither.
  const arb =
    typeof specsOrArb?.generate === "function" &&
    typeof specsOrArb?.filter === "function"
      ? specsOrArb
      : buildArb(specsOrArb, extras);
  let maxObserved = 0;

  await fc.assert(
    fc.asyncProperty(arb, async (args) => {
      const gpuResult = await callGpu(device, args);
      const refResult = callRef(args);
      const metric = errorMetric(gpuResult, refResult, args);
      if (metric > maxObserved) maxObserved = metric;
      // Thrown rather than returned false, so fast-check prints the message
      // with the counterexample: a failure on a CI runner then says by how
      // much and where, not only on which input.
      if (!(metric <= threshold)) {
        const message = `metric ${metric} > threshold ${threshold}; ${furthestApart(gpuResult, refResult)}`;
        const err = new Error(message);
        // fast-check reports the error's stack, which in Firefox and WebKit,
        // unlike V8, doesn't start with the message: put it there.
        if (!String(err.stack).includes(message))
          err.stack = `Error: ${message}\n${err.stack}`;
        throw err;
      }
    }),
    // includeErrorInReport: the message in the report itself, not only as
    // its cause, which the browser runner doesn't print.
    { numRuns, verbose: true, includeErrorInReport: true },
  );

  t.diagnostic(
    `${routineName} max metric: ${maxObserved} / threshold ${threshold} (${numRuns} runs)`,
  );
}

// Where a failing result differs most from the reference: the scalar itself,
// or, for each output array, the element with the largest absolute
// difference (NaN against a number counts as the largest). A description
// for runFixtures' failure message, not a metric.
function furthestApart(gpu, ref) {
  if (typeof gpu === "number" && typeof ref === "number")
    return `GPU ${gpu}, reference ${ref}`;
  const parts = [];
  for (const key of Object.keys(ref ?? {})) {
    const g = gpu?.[key];
    const r = ref[key];
    if (typeof g === "number" && typeof r === "number") {
      if (!Object.is(g, r)) parts.push(`${key}: GPU ${g}, reference ${r}`);
      continue;
    }
    if (!ArrayBuffer.isView(g) || !ArrayBuffer.isView(r)) continue;
    let worst = -1;
    let worstDiff = 0;
    for (let i = 0; i < Math.min(g.length, r.length); i++) {
      const d =
        Number.isNaN(g[i]) !== Number.isNaN(r[i])
          ? Infinity
          : Math.abs(g[i] - r[i]) || 0;
      if (d > worstDiff) [worst, worstDiff] = [i, d];
    }
    if (worst >= 0)
      parts.push(`${key}[${worst}]: GPU ${g[worst]}, reference ${r[worst]}`);
  }
  return parts.length
    ? `furthest apart: ${parts.join("; ")}`
    : "no element differs";
}
