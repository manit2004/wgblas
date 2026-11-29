import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { init, cleanup, randomFloat32Array } from "wgblas";
import { getPowerPreference } from "../../helpers/device.js";
import { ssymm } from "wgblas/ssymm";
import { assertIeeeMatch, at, withValues } from "../../helpers/specials.js";
import { loadParam, runValidation } from "../../helpers/validation.js";
import { runFixtures } from "../../helpers/fixtures.js";
import { forwardFactor } from "../helpers.js";
import { ssymmReference as stdlibReference } from "../../helpers/stdlib.js";
import edgeCases from "../edge-cases.json" with { type: "json" };
import edgeCasesColumnMajor from "../edge-cases-column-major.json" with { type: "json" };

const NUM_RUNS = 100;
const THRESHOLD = 1;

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
  side: loadParam("side"),
  uplo: loadParam("uplo"),
  layout: loadParam("layout"),
  m: { ...loadParam("m"), baseline: 2 },
  n: {
    ...nSpec,
    baseline: 2,
    edge: nSpec.edge.filter((e) => e.value !== -1),
    invalid: [
      ...nSpec.invalid,
      { value: -1, error: "must be non-negative", label: "negative" },
    ],
  },
  alpha: loadParam("alpha"),
  beta: loadParam("beta"),
  A: { ...loadParam("A"), dependsOn: ["m", "n", "lda", "side"] },
  lda: loadParam("ld"),
  B: { ...loadParam("B"), dependsOn: ["m", "n", "ldb"] },
  ldb: loadParam("ld"),
  C: loadParam("C"),
  ldc: loadParam("ld"),
};

test("ssymm validation", async (t) => {
  await runValidation(
    t,
    validationSpecs,
    (a) =>
      ssymm(
        a.device,
        a.side,
        a.uplo,
        a.m,
        a.n,
        a.alpha,
        a.A,
        a.lda,
        a.B,
        a.ldb,
        a.beta,
        a.C,
        a.ldc,
        a.layout,
      ),
    { device },
  );
});

// Cap m/n for fixtures — validationSpecs allows up to 200x1000 matrices which
// makes property tests prohibitively slow. Keep validation coverage wide, fixtures fast.
const fixtureSpecs = {
  ...validationSpecs,
  m: { ...validationSpecs.m, range: { min: 1, max: 20 } },
  n: { ...validationSpecs.n, range: { min: 1, max: 20 } },
};

test("ssymm fixtures", async (t) => {
  await runFixtures(
    t,
    "ssymm",
    device,
    NUM_RUNS,
    THRESHOLD,
    fixtureSpecs,
    async (dev, a) =>
      ssymm(
        dev,
        a.side,
        a.uplo,
        a.m,
        a.n,
        a.alpha,
        a.A,
        a.lda,
        a.B,
        a.ldb,
        a.beta,
        a.C,
        a.ldc,
        a.layout,
      ),
    stdlibReference,
    forwardFactor,
  );
});

// Small hand-picked scenarios loaded from edge-cases.json. Expected output is
// computed live from stdlibReference, not hardcoded.
test("ssymm edge cases", async (t) => {
  for (const tc of edgeCases) {
    await t.test(tc.label, async () => {
      const a = {
        side: tc.side,
        uplo: tc.uplo,
        m: tc.m,
        n: tc.n,
        alpha: tc.alpha,
        A: new Float32Array(tc.A),
        lda: tc.lda,
        B: new Float32Array(tc.B),
        ldb: tc.ldb,
        beta: tc.beta,
        C: new Float32Array(tc.C),
        ldc: tc.ldc,
      };
      const got = await ssymm(
        device,
        a.side,
        a.uplo,
        a.m,
        a.n,
        a.alpha,
        a.A,
        a.lda,
        a.B,
        a.ldb,
        a.beta,
        a.C,
        a.ldc,
      );
      const expected = stdlibReference(a);
      assert.deepEqual(got.C, expected.C);
    });
  }
});

// m=0 or n=0 ties directly to C's own shape, so the touched region is
// vacuous in both cases — the routine must return C completely untouched,
// not scaled by beta over zero elements (nothing distinguishes those here).
// runEdgeCases (see tests/helpers/validation.js) only asserts that calls
// don't throw, so an implementation that scribbles on C (e.g. via its
// symmetrize/gemm passes) before or instead of returning early would still
// pass every existing case — this test checks C comes back byte-identical.
test("ssymm zero-dimension (regression)", async (t) => {
  await t.test("m=0", async () => {
    const a = {
      side: "left",
      uplo: "lower",
      m: 0,
      n: 4,
      alpha: 1.5,
      A: new Float32Array(0),
      lda: 1,
      B: new Float32Array(0),
      ldb: 1,
      beta: 0.5,
      C: randomFloat32Array(16, -5, 5, 300),
      ldc: 4,
    };
    const cBefore = Float32Array.from(a.C);
    const got = await ssymm(
      device,
      a.side,
      a.uplo,
      a.m,
      a.n,
      a.alpha,
      a.A,
      a.lda,
      a.B,
      a.ldb,
      a.beta,
      a.C,
      a.ldc,
    );
    assert.deepEqual(got.C, cBefore);
  });

  await t.test("n=0", async () => {
    const a = {
      side: "left",
      uplo: "lower",
      m: 4,
      n: 0,
      alpha: 1.5,
      A: new Float32Array(0),
      lda: 1,
      B: new Float32Array(0),
      ldb: 1,
      beta: 0.5,
      C: randomFloat32Array(16, -5, 5, 301),
      ldc: 4,
    };
    const cBefore = Float32Array.from(a.C);
    const got = await ssymm(
      device,
      a.side,
      a.uplo,
      a.m,
      a.n,
      a.alpha,
      a.A,
      a.lda,
      a.B,
      a.ldb,
      a.beta,
      a.C,
      a.ldc,
    );
    assert.deepEqual(got.C, cBefore);
  });
});

// Small hand-picked scenarios loaded from edge-cases-column-major.json.
// Fixtures cap m/n at 20 (one tile), so ssymm's vec4 loads and multi-tile
// grid only run here: aOrder=150 spans several small tiles with ld % 4 != 0
// (scalar loads); 400 runs the large kernel with 4-aligned strides (vec4).
// OTHER is a multiple of 4 so every N=400 side/layout pairing keeps ld aligned.
test("ssymm multi-tile path (regression)", async (t) => {
  const OTHER = 72;
  for (const [N, pad] of [
    [150, 1],
    [400, 4],
  ])
    for (const layout of ["row-major", "column-major"])
      for (const side of ["left", "right"])
        for (const uplo of ["lower", "upper"]) {
          await t.test(`${layout} N=${N} ${side} ${uplo}`, async () => {
            const m = side === "left" ? N : OTHER;
            const n = side === "left" ? OTHER : N;
            const cm = layout === "column-major";
            const LD = (cm ? m : n) + pad;
            const OUTER = cm ? n : m;
            const a = {
              side,
              uplo,
              m,
              n,
              alpha: 1.5,
              A: randomFloat32Array(N * N, -1, 1, 91),
              lda: N,
              B: randomFloat32Array(OUTER * LD, -1, 1, 92),
              ldb: LD,
              beta: 0.5,
              C: randomFloat32Array(OUTER * LD, -1, 1, 93),
              ldc: LD,
              layout,
            };
            const got = await ssymm(
              device,
              a.side,
              a.uplo,
              a.m,
              a.n,
              a.alpha,
              a.A,
              a.lda,
              a.B,
              a.ldb,
              a.beta,
              a.C,
              a.ldc,
              a.layout,
            );
            const factor = forwardFactor(got, stdlibReference(a), a);
            assert.ok(
              factor <= THRESHOLD,
              `forward factor ${factor} > ${THRESHOLD}`,
            );
            // Stride padding is never part of the matrix — it must come back as-is.
            for (let o = 0; o < OUTER; o++)
              for (let p = LD - pad; p < LD; p++)
                assert.equal(
                  got.C[o * LD + p],
                  a.C[o * LD + p],
                  `padding element ${o * LD + p} changed`,
                );
          });
        }
});

test("ssymm edge cases (column-major)", async (t) => {
  for (const tc of edgeCasesColumnMajor) {
    await t.test(tc.label, async () => {
      const a = {
        layout: tc.layout,
        side: tc.side,
        uplo: tc.uplo,
        m: tc.m,
        n: tc.n,
        alpha: tc.alpha,
        A: new Float32Array(tc.A),
        lda: tc.lda,
        B: new Float32Array(tc.B),
        ldb: tc.ldb,
        beta: tc.beta,
        C: new Float32Array(tc.C),
        ldc: tc.ldc,
      };
      const got = await ssymm(
        device,
        a.side,
        a.uplo,
        a.m,
        a.n,
        a.alpha,
        a.A,
        a.lda,
        a.B,
        a.ldb,
        a.beta,
        a.C,
        a.ldc,
        a.layout,
      );
      const expected = stdlibReference(a);
      assert.deepEqual(got.C, expected.C);
    });
  }
});

// alpha = 0: reference BLAS (and stdlib) scales the output by beta without
// reading the other operands, so NaN or ±Infinity there can't reach it — and
// beta = 0 clears it, NaN included.
test("ssymm alpha = 0 reads neither A nor B (regression)", async (t) => {
  for (const side of ["left", "right"])
    for (const n of [7, 300])
      for (const beta of [0, 0.5])
        await t.test(`${side} n=${n} beta=${beta}`, async () => {
          const a = {
            side,
            uplo: "lower",
            m: n,
            n,
            alpha: 0,
            A: withValues(randomFloat32Array(n * n, -1, 1, 1), {
              [at(n, 3, 1)]: NaN,
            }),
            lda: n,
            B: withValues(randomFloat32Array(n * n, -1, 1, 2), {
              [at(n, 2, 3)]: Infinity,
            }),
            ldb: n,
            beta,
            C: withValues(
              randomFloat32Array(n * n, -1, 1, 3),
              beta === 0 ? { [at(n, 4, 4)]: NaN } : {},
            ),
            ldc: n,
          };
          const got = await ssymm(
            device,
            a.side,
            a.uplo,
            a.m,
            a.n,
            a.alpha,
            a.A,
            a.lda,
            a.B,
            a.ldb,
            a.beta,
            a.C,
            a.ldc,
          );
          assertIeeeMatch(got.C, stdlibReference(a).C, "C", 1e-4);
        });
});

// beta = 0 makes C write-only, so ssymm skips uploading it when it holds
// nothing but the m x n result (createOutputBuffer). With stride padding or
// elements past the matrix it still has to upload, or those would come back
// as 0: they must return exactly as they were. A tight C full of NaN takes
// the no-upload path, and NaN must not reach the result.
test("ssymm beta = 0 leaves C's padding and trailing elements alone", async (t) => {
  const m = 3;
  const n = 4;
  // A is symmetric m x m, stored in full so either triangle reads the same;
  // B is m x n; small integers so the products are exact.
  const K = m;
  const A = new Float32Array([2, 1, 0, 1, 3, -1, 0, -1, 4]);
  const B = new Float32Array([1, 0, 2, -1, 0, 1, 3, 2, 1, 1, 0, 2]);
  const Aat = (i, p) => A[i * K + p];
  const Bat = (p, j) => B[p * n + j];
  const expected = (i, j) => {
    let s = 0;
    for (let p = 0; p < K; p++) s += Aat(i, p) * Bat(p, j);
    return s;
  };
  for (const [label, ldc, extra, fill] of [
    ["ldc padding", n + 2, 0, 7],
    ["elements past the matrix", n, 3, 7],
    ["tight, full of NaN", n, 0, NaN],
  ])
    await t.test(label, async () => {
      const C = new Float32Array((m - 1) * ldc + n + extra + (ldc - n)).fill(
        fill,
      );
      const got = await ssymm(
        device,
        "left",
        "lower",
        m,
        n,
        1,
        A,
        K,
        B,
        n,
        0,
        C,
        ldc,
      );
      for (let idx = 0; idx < C.length; idx++) {
        const [i, j] = [Math.floor(idx / ldc), idx % ldc];
        const want = i < m && j < n ? expected(i, j) : fill;
        assert.ok(
          Object.is(got.C[idx], want),
          `C[${idx}]: got ${got.C[idx]}, want ${want}`,
        );
      }
    });
});

// Reference BLAS quick return: alpha = 0 with beta = 1 leaves C as it is, so
// ssymm returns it without touching the GPU — the same array, every element
// as it was (NaN included), and its other operands never read.
test("ssymm alpha = 0 with beta = 1 returns C untouched", async (t) => {
  const n = 5;
  for (const [alpha, k] of [[0, n]])
    await t.test(`alpha=${alpha} k=${k}`, async () => {
      const A = new Float32Array(n * n).fill(NaN);
      const B = new Float32Array(n * n).fill(NaN);
      const C = randomFloat32Array(n * n, -1, 1, 7);
      C[3] = NaN;
      const before = Float32Array.from(C);
      const got = await ssymm(
        device,
        "left",
        "lower",
        n,
        n,
        alpha,
        A,
        n,
        B,
        n,
        1,
        C,
        n,
      );
      assert.equal(got.C, C);
      for (let i = 0; i < C.length; i++)
        assert.ok(Object.is(got.C[i], before[i]), `C[${i}] changed`);
    });
});
