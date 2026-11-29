import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { init, cleanup, randomFloat64Array } from "wgblas";
import { getPowerPreference } from "../../helpers/device.js";
import { dgemv } from "wgblas/dgemv";
import {
  argsInF32Range,
  assertIeeeMatch,
  at,
  saturate,
  values,
  withValues,
} from "../../helpers/specials.js";
import {
  fullPrecisionFrom,
  assertBitIdentical,
  all,
  gaps,
} from "../../helpers/exactness.js";
import { loadParam, runValidation } from "../../helpers/validation.js";
import { runFixtures } from "../../helpers/fixtures.js";
import { forwardFactor } from "../helpers.js";
import { dgemvReference as stdlibReference } from "../../helpers/stdlib.js";
import edgeCases from "../edge-cases.json" with { type: "json" };
import edgeCasesColumnMajor from "../edge-cases-column-major.json" with { type: "json" };

const NUM_RUNS = 100;
// Forward-error cap, pinned to the high-performance/NVIDIA-calibrated bound
// (see tests/dger/src/test.dger.js) — dgemv does a full DD tree reduction
// per row (same shape as ddot, THRESHOLD=1) plus an extra alpha*dot+beta*y
// combine, so like the other arithmetic f64 routines this is not expected
// to clear on the low-power/Intel backend.
const THRESHOLD = 5;

let device;
before(async () => {
  device = await init({ powerPreference: getPowerPreference() });
});
after(() => {
  cleanup();
});

const nSpec = loadParam("n");
const validationSpecs = {
  device: loadParam("device"),
  trans: loadParam("trans"),
  m: loadParam("m"),
  n: {
    ...nSpec,
    edge: nSpec.edge.filter((e) => e.value !== -1),
    invalid: [
      ...nSpec.invalid,
      { value: -1, error: "n must be non-negative", label: "negative" },
    ],
  },
  alpha: loadParam("alpha64"),
  beta: loadParam("beta64"),
  lda: loadParam("lda"),
  A: loadParam("A64"),
  x: loadParam("x64"),
  incx: loadParam("incx"),
  y: loadParam("y64"),
  incy: loadParam("incy"),
  layout: loadParam("layout"),
};

test("dgemv validation", async (t) => {
  await runValidation(
    t,
    validationSpecs,
    (a) =>
      dgemv(
        a.device,
        a.trans,
        a.m,
        a.n,
        a.alpha,
        a.A,
        a.lda,
        a.x,
        a.incx,
        a.beta,
        a.y,
        a.incy,
        a.layout,
      ),
    { device },
  );
});

// Cap m and n for fixtures — validationSpecs allows up to 200×1000 matrices which makes
// property tests prohibitively slow. Keep validation coverage wide, fixtures fast.
const fixtureSpecs = {
  ...validationSpecs,
  m: { ...validationSpecs.m, range: { min: 1, max: 50 } },
  n: { ...validationSpecs.n, range: { min: 1, max: 50 } },
};

test("dgemv fixtures", async (t) => {
  await runFixtures(
    t, // node:test context
    "dgemv", // routine name — used in failure labels
    device, // GPUDevice from before()
    NUM_RUNS, // number of fast-check runs
    THRESHOLD, // max allowed forward error factor
    fixtureSpecs, // param specs used to generate random inputs (m, n capped at 50 for speed)
    async (dev, a) =>
      dgemv(
        dev,
        a.trans,
        a.m,
        a.n,
        a.alpha,
        a.A,
        a.lda,
        a.x,
        a.incx,
        a.beta,
        a.y,
        a.incy,
        a.layout,
      ), // GPU impl
    stdlibReference, // CPU reference
    forwardFactor, // error metric: max |err| / (eps * per-element bound) across output
  );
});

// Small hand-picked scenarios loaded from edge-cases.json. Expected output is
// computed live from stdlib, not hardcoded.
test("dgemv edge cases", async (t) => {
  for (const tc of edgeCases) {
    await t.test(tc.label, async () => {
      const a = {
        trans: tc.trans, // whether to use A or Aᵀ
        m: tc.m, // rows of A
        n: tc.n, // columns of A
        alpha: tc.alpha, // scale factor for A·x
        A: new Float64Array(tc.A), // matrix, row-major, size m*lda
        lda: tc.lda, // leading dimension (row stride) of A
        x: new Float64Array(tc.x), // input vector
        incx: tc.incx, // stride through x
        beta: tc.beta, // scale factor applied to existing y before accumulating
        y: new Float64Array(tc.y), // input/output vector
        incy: tc.incy, // stride through y
      };
      const got = await dgemv(
        device, // GPU device
        a.trans, // whether to use A or Aᵀ
        a.m, // rows of A
        a.n, // columns of A
        a.alpha, // scale factor for A·x
        a.A, // matrix, row-major, size m*lda
        a.lda, // leading dimension (row stride) of A
        a.x, // input vector
        a.incx, // stride through x
        a.beta, // scale factor applied to existing y before accumulating
        a.y, // input/output vector
        a.incy, // stride through y
      );
      const expected = stdlibReference(a);
      assert.deepEqual(got.y, expected.y);
    });
  }
});

// Zero-dimension edge case: the CONTRACTION dimension (n for no-transpose,
// m for transpose) can be 0 while y stays nonempty, so this is
// value-observable, not vacuous. Both reference BLAS and @stdlib's oracle
// leave y untouched with beta never applied — assert exact identity, not
// a beta-scaled value.
test("dgemv zero-dimension (regression)", async (t) => {
  await t.test("no-transpose, n=0 (contraction dim zero, m>0)", async () => {
    const yBefore = randomFloat64Array(4, -1, 1, 9001);
    const y = Float64Array.from(yBefore);
    const got = await dgemv(
      device,
      "no-transpose",
      4, // m>0
      0, // n=0 — contraction dimension for no-transpose
      1.5,
      new Float64Array(0), // A: m*0 has no elements
      1,
      new Float64Array(0), // x: length n=0
      1,
      0.5, // beta != 0, != 1
      y,
      1,
    );
    assert.deepEqual(got.y, yBefore);
  });

  await t.test("transpose, m=0 (contraction dim zero, n>0)", async () => {
    const yBefore = randomFloat64Array(4, -1, 1, 9002);
    const y = Float64Array.from(yBefore);
    const got = await dgemv(
      device,
      "transpose",
      0, // m=0 — contraction dimension for transpose
      4, // n>0
      1.5,
      new Float64Array(0), // A: 0*n has no elements
      1,
      new Float64Array(0), // x: length m=0
      1,
      0.5, // beta != 0, != 1
      y,
      1,
    );
    assert.deepEqual(got.y, yBefore);
  });
});

// Fixtures stay within one SPLITK_CHUNK_ROWS_DD (64) chunk of the
// contraction dimension, so the transpose kernel's split-K path (several row
// chunks plus the reduce_partials_f64 pass) never runs there. 600
// contraction rows give ten chunks, the last only remainder rows (no full
// tile); 256 divides evenly; 257 leaves a one-row last chunk. 70 and 130
// outputs leave the last workgroup ragged. Column-major no-transpose reaches the same
// kernel. beta=0 must ignore y's prior value (here NaN).
test("dgemv split-K transpose (regression)", async (t) => {
  // [trans, layout, rows of op(A)'s contraction, outputs, inc, beta]
  for (const [trans, layout, K, N, inc, beta] of [
    ["transpose", "row-major", 600, 70, 1, 0.75],
    ["transpose", "row-major", 600, 70, 3, 0.75],
    ["transpose", "row-major", 600, 70, 1, 0],
    ["no-transpose", "column-major", 600, 70, 2, 0.75],
    ["transpose", "row-major", 256, 70, 1, 0.75],
    ["transpose", "row-major", 257, 130, 1, 0.75],
  ]) {
    await t.test(
      `${trans} ${layout} K=${K} N=${N} inc=${inc} beta=${beta}`,
      async () => {
        const isNoTrans = trans === "no-transpose";
        // Shapes in BLAS terms: A is m×n in `layout`.
        const m = isNoTrans ? N : K;
        const n = isNoTrans ? K : N;
        const lda = (layout === "row-major" ? n : m) + 3;
        const outer = layout === "row-major" ? m : n;
        const y = randomFloat64Array((N - 1) * inc + 1, -1, 1, 307);
        if (beta === 0) for (let i = 0; i < N; i++) y[i * inc] = NaN;
        const a = {
          trans,
          m,
          n,
          alpha: 1.5,
          A: randomFloat64Array(outer * lda, -1, 1, 301),
          lda,
          x: randomFloat64Array((K - 1) * inc + 1, -1, 1, 303),
          incx: inc,
          beta,
          y,
          incy: inc,
          layout,
        };
        const got = await dgemv(
          device,
          a.trans,
          a.m,
          a.n,
          a.alpha,
          a.A,
          a.lda,
          a.x,
          a.incx,
          a.beta,
          a.y,
          a.incy,
          a.layout,
        );
        // The reference and bound see y = 0 where beta = 0 discards NaN.
        const aRef = beta === 0 ? { ...a, y: new Float64Array(y.length) } : a;
        const factor = forwardFactor(got, stdlibReference(aRef), aRef);
        assert.ok(
          factor <= THRESHOLD,
          `forward factor ${factor} > ${THRESHOLD}`,
        );
        for (let i = 0; i < y.length; i++)
          if (i % inc !== 0)
            assert.equal(got.y[i], y[i], `y gap element ${i} changed`);
      },
    );
  }
});

// Fixtures cap n at 50, so the no-transpose kernel's batched column loop
// (four 64-wide strides per op, from 256 columns) never runs there. 600
// columns give two batches, one leftover stride and a ragged tail; 256 is
// exactly one batch; 319 is one batch plus a tail. Row-major no-transpose
// reaches dgemv_n.
test("dgemv long rows, no-transpose (regression)", async (t) => {
  // [columns, rows, inc, beta]
  for (const [n, m, inc, beta] of [
    [600, 70, 1, 0.75],
    [600, 70, 2, 0.75],
    [600, 70, 1, 0],
    [256, 33, 1, 0.75],
    [319, 33, 3, 0.75],
  ]) {
    await t.test(`n=${n} m=${m} inc=${inc} beta=${beta}`, async () => {
      const lda = n + 3;
      const y = randomFloat64Array((m - 1) * inc + 1, -1, 1, 317);
      if (beta === 0) for (let i = 0; i < m; i++) y[i * inc] = NaN;
      const a = {
        trans: "no-transpose",
        m,
        n,
        alpha: 1.5,
        A: randomFloat64Array(m * lda, -1, 1, 311),
        lda,
        x: randomFloat64Array((n - 1) * inc + 1, -1, 1, 313),
        incx: inc,
        beta,
        y,
        incy: inc,
        layout: "row-major",
      };
      const got = await dgemv(
        device,
        a.trans,
        a.m,
        a.n,
        a.alpha,
        a.A,
        a.lda,
        a.x,
        a.incx,
        a.beta,
        a.y,
        a.incy,
        a.layout,
      );
      // The reference and bound see y = 0 where beta = 0 discards NaN.
      const aRef = beta === 0 ? { ...a, y: new Float64Array(y.length) } : a;
      const factor = forwardFactor(got, stdlibReference(aRef), aRef);
      assert.ok(factor <= THRESHOLD, `forward factor ${factor} > ${THRESHOLD}`);
      for (let i = 0; i < y.length; i++)
        if (i % inc !== 0)
          assert.equal(got.y[i], y[i], `y gap element ${i} changed`);
    });
  }
});

// Small hand-picked scenarios loaded from edge-cases-column-major.json.
test("dgemv edge cases (column-major)", async (t) => {
  for (const tc of edgeCasesColumnMajor) {
    await t.test(tc.label, async () => {
      const a = {
        trans: tc.trans, // whether to use A or Aᵀ
        m: tc.m, // rows of A
        n: tc.n, // columns of A
        alpha: tc.alpha, // scale factor for A·x
        A: new Float64Array(tc.A), // matrix, column-major, size n*lda
        lda: tc.lda, // leading dimension (column stride) of A
        x: new Float64Array(tc.x), // input vector
        incx: tc.incx, // stride through x
        beta: tc.beta, // scale factor applied to existing y before accumulating
        y: new Float64Array(tc.y), // input/output vector
        incy: tc.incy, // stride through y
        layout: tc.layout, // "column-major"
      };
      const got = await dgemv(
        device, // GPU device
        a.trans, // whether to use A or Aᵀ
        a.m, // rows of A
        a.n, // columns of A
        a.alpha, // scale factor for A·x
        a.A, // matrix, column-major, size n*lda
        a.lda, // leading dimension (column stride) of A
        a.x, // input vector
        a.incx, // stride through x
        a.beta, // scale factor applied to existing y before accumulating
        a.y, // input/output vector
        a.incy, // stride through y
        a.layout, // storage layout
      );
      const expected = stdlibReference(a);
      assert.deepEqual(got.y, expected.y);
    });
  }
});

// Values the routine leaves alone come back bit-identical (see
// tests/helpers/exactness.js): full-precision inputs, which the (hi, lo)
// split would round if they went through a GPU round trip.
test("dgemv exactness (regression)", async (t) => {
  const full = fullPrecisionFrom(960);
  const n = 5;
  for (const trans of ["no-transpose", "transpose"])
    await t.test(`alpha=0, beta=1 returns y untouched (${trans})`, async () => {
      const y = full(n);
      const want = Float64Array.from(y);
      const got = await dgemv(
        device,
        trans,
        n,
        n,
        0,
        full(n * n),
        n,
        full(n),
        1,
        1,
        y,
        1,
      );
      assert.equal(got.y, y);
      assertBitIdentical(got.y, want, all(n), "y");
    });
  for (const beta of [0, 0.5])
    await t.test(`stride gaps in y (beta=${beta})`, async () => {
      const y = full(13);
      const got = await dgemv(
        device,
        "no-transpose",
        n,
        n,
        1.5,
        full(n * n),
        n,
        full(13),
        3,
        beta,
        y,
        3,
      );
      assertBitIdentical(got.y, y, gaps(n, 3), "y");
    });
});

// ±Infinity and NaN reach the outputs as in real f64 (stdlib): no Inf turned
// into NaN by a double-double error term (see tests/helpers/specials.js).
test("dgemv IEEE special values (regression)", async (t) => {
  // n = 300 reaches the batched column loop (no-transpose) and the split-K
  // path (transpose); beta = 0 must ignore NaN/Inf already in y.
  for (const trans of ["no-transpose", "transpose"])
    for (const n of [7, 300])
      await t.test(`${trans} n=${n}`, async () => {
        const a = {
          trans,
          m: n,
          n,
          alpha: 1.5,
          A: withValues(values(n * n, 1), {
            [at(n, 1, 2)]: Infinity,
            [at(n, 3, 4)]: NaN,
          }),
          lda: n,
          x: withValues(values(n, 2), { 5: -Infinity }),
          incx: 1,
          beta: 0,
          y: withValues(values(n, 3), { 0: NaN, 6: Infinity }),
          incy: 1,
        };
        const got = await dgemv(
          device,
          a.trans,
          a.m,
          a.n,
          a.alpha,
          a.A,
          a.lda,
          a.x,
          a.incx,
          a.beta,
          a.y,
          a.incy,
        );
        const want = stdlibReference({ ...a, y: new Float64Array(n) });
        assertIeeeMatch(got.y, want.y, "y");
      });
});

// Double-double has f64's precision but f32's exponent range (its leading
// part is an f32): a double beyond ±3.4e38 reads as ±Infinity, one below
// f32's range as 0, and a result past it overflows to ±Infinity — where real
// f64 stays finite. Pinned against stdlib on the inputs as double-double sees
// them (tests/helpers/specials.js), so a change in that behaviour shows.
test("dgemv f32 exponent range (regression)", async (t) => {
  // Out-of-range inputs and an overflowing result are separate cases: an
  // intermediate past f32's range is already Infinity here where f64 still
  // holds it, so mixed with another Infinity it can give NaN where f64 doesn't.
  for (const trans of ["no-transpose", "transpose"])
    for (const n of [7, 300]) {
      await t.test(`${trans} n=${n}: out-of-range inputs`, async () => {
        const a = {
          trans,
          m: n,
          n,
          alpha: 1.5,
          A: withValues(values(n * n, 1), {
            [at(n, 1, 2)]: 1e300,
            [at(n, 3, 4)]: 1e-50,
          }),
          lda: n,
          x: withValues(values(n, 2), { 6: 1e-50 }),
          incx: 1,
          beta: 0.5,
          y: withValues(values(n, 3), { 0: -1e300 }),
          incy: 1,
        };
        const got = await dgemv(
          device,
          a.trans,
          a.m,
          a.n,
          a.alpha,
          a.A,
          a.lda,
          a.x,
          a.incx,
          a.beta,
          a.y,
          a.incy,
        );
        assertIeeeMatch(got.y, stdlibReference(argsInF32Range(a)).y, "y", 1e-9);
      });
      await t.test(`${trans} n=${n}: a result past f32's range`, async () => {
        const a = {
          trans,
          m: n,
          n,
          alpha: 1e10,
          A: values(n * n, 1),
          lda: n,
          x: withValues(values(n, 2), { 5: 1e30 }),
          incx: 1,
          beta: 0.5,
          y: values(n, 3),
          incy: 1,
        };
        const got = await dgemv(
          device,
          a.trans,
          a.m,
          a.n,
          a.alpha,
          a.A,
          a.lda,
          a.x,
          a.incx,
          a.beta,
          a.y,
          a.incy,
        );
        assertIeeeMatch(got.y, saturate(stdlibReference(a).y), "y", 1e-9);
      });
    }
});

// alpha = 0: reference BLAS (and stdlib) scales the output by beta without
// reading the other operands, so NaN or ±Infinity there can't reach it — and
// beta = 0 clears it, NaN included.
test("dgemv alpha = 0 reads neither A nor x (regression)", async (t) => {
  for (const trans of ["no-transpose", "transpose"])
    for (const n of [7, 300])
      for (const beta of [0, 0.5])
        for (const incy of [1, 3])
          await t.test(
            `${trans} n=${n} beta=${beta} incy=${incy}`,
            async () => {
              const a = {
                trans,
                m: n,
                n,
                alpha: 0,
                A: withValues(randomFloat64Array(n * n, -1, 1, 1), {
                  [at(n, 1, 2)]: NaN,
                  [at(n, 3, 4)]: Infinity,
                }),
                lda: n,
                x: withValues(randomFloat64Array(n, -1, 1, 2), {
                  5: -Infinity,
                }),
                incx: 1,
                beta,
                y: withValues(
                  randomFloat64Array((n - 1) * incy + 1, -1, 1, 3),
                  beta === 0 ? { 0: NaN } : {},
                ),
                incy,
              };
              const got = await dgemv(
                device,
                a.trans,
                a.m,
                a.n,
                a.alpha,
                a.A,
                a.lda,
                a.x,
                a.incx,
                a.beta,
                a.y,
                a.incy,
              );
              assertIeeeMatch(got.y, stdlibReference(a).y, "y", 1e-9);
            },
          );
});

// Reference BLAS (and stdlib) forms a transposed product — A^T x row-major,
// A x column-major — column by column and skips a column whose x entry is 0,
// so 0 · Infinity and 0 · NaN never happen there; the other form takes them.
test("dgemv zero x entries skip their column (regression)", async (t) => {
  for (const layout of ["row-major", "column-major"])
    for (const trans of ["no-transpose", "transpose"])
      for (const n of [7, 300])
        await t.test(`${layout} ${trans} n=${n}`, async () => {
          const A = withValues(randomFloat64Array(n * n, -1, 1, 1), {
            [at(n, 1, 2)]: Infinity,
            [at(n, 2, 1)]: -Infinity,
            [at(n, 4, 0)]: NaN,
            [at(n, 0, 4)]: Infinity,
          });
          const x = withValues(randomFloat64Array(n, -1, 1, 2), { 1: 0, 4: 0 });
          const a = {
            trans,
            m: n,
            n,
            alpha: 1.5,
            A,
            lda: n,
            x,
            incx: 1,
            beta: 0.5,
            y: randomFloat64Array(n, -1, 1, 3),
            incy: 1,
            layout,
          };
          const got = await dgemv(
            device,
            a.trans,
            a.m,
            a.n,
            a.alpha,
            a.A,
            a.lda,
            a.x,
            a.incx,
            a.beta,
            a.y,
            a.incy,
            a.layout,
          );
          assertIeeeMatch(got.y, stdlibReference(a).y, "y", 1e-9);
        });
});
