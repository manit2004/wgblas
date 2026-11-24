import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { init, cleanup, randomFloat32Array } from "wgblas";
import { getPowerPreference } from "../../helpers/device.js";
import { sgemv } from "wgblas/sgemv";
import { assertIeeeMatch, at, withValues } from "../../helpers/specials.js";
import { loadParam, runValidation } from "../../helpers/validation.js";
import { runFixtures } from "../../helpers/fixtures.js";
// GPU may fuse multiply-add (FMA, one rounding) while CPU may compute (alpha·A)·x,
// producing up to 2 extra eps per term from the different multiplication order. Combined
// with FMA fusion in the final alpha*acc+beta*y step this doubles the raw bound, so a
// factor of 4 gives headroom for all known GPU-vs-CPU rounding paths.
import { forwardFactor } from "../helpers.js";
import { sgemvReference as stdlibReference } from "../../helpers/stdlib.js";
import edgeCases from "../edge-cases.json" with { type: "json" };
import edgeCasesColumnMajor from "../edge-cases-column-major.json" with { type: "json" };

const NUM_RUNS = 100;
const THRESHOLD = 4;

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
  alpha: loadParam("alpha"),
  beta: loadParam("beta"),
  lda: loadParam("lda"),
  A: loadParam("A"),
  x: loadParam("x"),
  incx: loadParam("incx"),
  y: loadParam("y"),
  incy: loadParam("incy"),
  layout: loadParam("layout"),
};

test("sgemv validation", async (t) => {
  await runValidation(
    t,
    validationSpecs,
    (a) =>
      sgemv(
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

test("sgemv fixtures", async (t) => {
  await runFixtures(
    t, // node:test context
    "sgemv", // routine name — used in failure labels
    device, // GPUDevice from before()
    NUM_RUNS, // number of fast-check runs
    THRESHOLD, // max allowed forward error factor
    fixtureSpecs, // param specs used to generate random inputs (m, n capped at 50 for speed)
    async (dev, a) =>
      sgemv(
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
test("sgemv edge cases", async (t) => {
  for (const tc of edgeCases) {
    await t.test(tc.label, async () => {
      const a = {
        trans: tc.trans, // whether to use A or Aᵀ
        m: tc.m, // rows of A
        n: tc.n, // columns of A
        alpha: tc.alpha, // scale factor for A·x
        A: new Float32Array(tc.A), // matrix, row-major, size m*lda
        lda: tc.lda, // leading dimension (row stride) of A
        x: new Float32Array(tc.x), // input vector
        incx: tc.incx, // stride through x
        beta: tc.beta, // scale factor applied to existing y before accumulating
        y: new Float32Array(tc.y), // input/output vector
        incy: tc.incy, // stride through y
      };
      const got = await sgemv(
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
test("sgemv zero-dimension (regression)", async (t) => {
  await t.test("no-transpose, n=0 (contraction dim zero, m>0)", async () => {
    const yBefore = randomFloat32Array(4, -1, 1, 9001);
    const y = Float32Array.from(yBefore);
    const got = await sgemv(
      device,
      "no-transpose",
      4, // m>0
      0, // n=0 — contraction dimension for no-transpose
      1.5,
      new Float32Array(0), // A: m*0 has no elements
      1,
      new Float32Array(0), // x: length n=0
      1,
      0.5, // beta != 0, != 1
      y,
      1,
    );
    assert.deepEqual(got.y, yBefore);
  });

  await t.test("transpose, m=0 (contraction dim zero, n>0)", async () => {
    const yBefore = randomFloat32Array(4, -1, 1, 9002);
    const y = Float32Array.from(yBefore);
    const got = await sgemv(
      device,
      "transpose",
      0, // m=0 — contraction dimension for transpose
      4, // n>0
      1.5,
      new Float32Array(0), // A: 0*n has no elements
      1,
      new Float32Array(0), // x: length m=0
      1,
      0.5, // beta != 0, != 1
      y,
      1,
    );
    assert.deepEqual(got.y, yBefore);
  });
});

// Fixtures cap m/n at 50, so the transpose kernel's multi-chunk path
// (sgemv_t + reduce_partials, more than 256 rows) never runs there. 600×300
// gives 3 row chunks and a partly-filled last column tile; column-major
// no-transpose lands on the same kernel. beta=0 and beta≠0 (the reduce pass
// applies alpha/beta), plus non-unit strides.
test("sgemv split-K transpose path (regression)", async (t) => {
  const M = 600,
    N = 300;
  for (const [layout, trans] of [
    ["row-major", "transpose"],
    ["column-major", "no-transpose"],
  ])
    for (const beta of [0, 0.75])
      for (const inc of [1, 3]) {
        await t.test(`${layout} ${trans} beta=${beta} inc=${inc}`, async () => {
          // Kernel frame after the column-major swap is always A^T over 600 rows.
          const [m, n] = layout === "row-major" ? [M, N] : [N, M];
          const isNoTrans = trans === "no-transpose";
          const xLen = isNoTrans ? n : m;
          const yLen = isNoTrans ? m : n;
          const a = {
            trans,
            m,
            n,
            alpha: 1.5,
            A: randomFloat32Array(m * n, -1, 1, 21),
            lda: layout === "row-major" ? n : m,
            x: randomFloat32Array((xLen - 1) * inc + 1, -1, 1, 22),
            incx: inc,
            beta,
            y: randomFloat32Array((yLen - 1) * inc + 1, -1, 1, 23),
            incy: inc,
            layout,
          };
          const got = await sgemv(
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
          const factor = forwardFactor(got, stdlibReference(a), a);
          assert.ok(
            factor <= THRESHOLD,
            `forward factor ${factor} > ${THRESHOLD}`,
          );
        });
      }
});

// Small hand-picked scenarios loaded from edge-cases-column-major.json.
test("sgemv edge cases (column-major)", async (t) => {
  for (const tc of edgeCasesColumnMajor) {
    await t.test(tc.label, async () => {
      const a = {
        trans: tc.trans, // whether to use A or Aᵀ
        m: tc.m, // rows of A
        n: tc.n, // columns of A
        alpha: tc.alpha, // scale factor for A·x
        A: new Float32Array(tc.A), // matrix, column-major, size n*lda
        lda: tc.lda, // leading dimension (column stride) of A
        x: new Float32Array(tc.x), // input vector
        incx: tc.incx, // stride through x
        beta: tc.beta, // scale factor applied to existing y before accumulating
        y: new Float32Array(tc.y), // input/output vector
        incy: tc.incy, // stride through y
        layout: tc.layout, // "column-major"
      };
      const got = await sgemv(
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

// alpha = 0: reference BLAS (and stdlib) scales the output by beta without
// reading the other operands, so NaN or ±Infinity there can't reach it — and
// beta = 0 clears it, NaN included.
test("sgemv alpha = 0 reads neither A nor x (regression)", async (t) => {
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
                A: withValues(randomFloat32Array(n * n, -1, 1, 1), {
                  [at(n, 1, 2)]: NaN,
                  [at(n, 3, 4)]: Infinity,
                }),
                lda: n,
                x: withValues(randomFloat32Array(n, -1, 1, 2), {
                  5: -Infinity,
                }),
                incx: 1,
                beta,
                y: withValues(
                  randomFloat32Array((n - 1) * incy + 1, -1, 1, 3),
                  beta === 0 ? { 0: NaN } : {},
                ),
                incy,
              };
              const got = await sgemv(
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
              assertIeeeMatch(got.y, stdlibReference(a).y, "y", 1e-4);
            },
          );
});

// Reference BLAS (and stdlib) forms a transposed product — A^T x row-major,
// A x column-major — column by column and skips a column whose x entry is 0,
// so 0 · Infinity and 0 · NaN never happen there; the other form takes them.
test("sgemv zero x entries skip their column (regression)", async (t) => {
  for (const layout of ["row-major", "column-major"])
    for (const trans of ["no-transpose", "transpose"])
      for (const n of [7, 300])
        await t.test(`${layout} ${trans} n=${n}`, async () => {
          const A = withValues(randomFloat32Array(n * n, -1, 1, 1), {
            [at(n, 1, 2)]: Infinity,
            [at(n, 2, 1)]: -Infinity,
            [at(n, 4, 0)]: NaN,
            [at(n, 0, 4)]: Infinity,
          });
          const x = withValues(randomFloat32Array(n, -1, 1, 2), { 1: 0, 4: 0 });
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
            y: randomFloat32Array(n, -1, 1, 3),
            incy: 1,
            layout,
          };
          const got = await sgemv(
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
          assertIeeeMatch(got.y, stdlibReference(a).y, "y", 1e-4);
        });
});

// Reference BLAS quick return: alpha = 0 with beta = 1 leaves y as it is, with
// no GPU work — the same array comes back, NaN in A, x and y included.
test("sgemv alpha = 0 with beta = 1 returns y untouched", async (t) => {
  const n = 5;
  for (const trans of ["no-transpose", "transpose"])
    await t.test(trans, async () => {
      const y = withValues(randomFloat32Array(n, -1, 1, 7), { 3: NaN });
      const before = Float32Array.from(y);
      const got = await sgemv(
        device,
        trans,
        n,
        n,
        0,
        new Float32Array(n * n).fill(NaN),
        n,
        new Float32Array(n).fill(NaN),
        1,
        1,
        y,
        1,
      );
      assert.equal(got.y, y);
      assert.deepEqual(got.y, before);
    });
});
