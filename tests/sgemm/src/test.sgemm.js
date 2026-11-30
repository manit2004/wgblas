import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { init, cleanup, randomFloat32Array } from "wgblas";
import { getPowerPreference } from "../../helpers/device.js";
import { sgemm } from "wgblas/sgemm";
import { assertIeeeMatch, at, withValues } from "../../helpers/specials.js";
import { loadParam, runValidation } from "../../helpers/validation.js";
import { runFixtures } from "../../helpers/fixtures.js";
import { forwardFactor } from "../helpers.js";
import { sgemmReference as stdlibReference } from "../../helpers/stdlib.js";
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
const aSpec = loadParam("A");
const ldSpec = loadParam("ld");
const validationSpecs = {
  device: loadParam("device"),
  transA: loadParam("trans"),
  transB: loadParam("trans"),
  layout: loadParam("layout"),
  m: { ...loadParam("m"), baseline: 2 },
  n: {
    ...nSpec,
    baseline: 2,
    edge: nSpec.edge.filter((e) => e.value !== -1),
    invalid: [
      ...nSpec.invalid,
      {
        value: -1,
        error: "m, n, and k must be non-negative",
        label: "negative",
      },
    ],
  },
  k: loadParam("k"),
  alpha: loadParam("alpha"),
  beta: loadParam("beta"),
  A: { ...aSpec, ...aSpec["level-3"] },
  lda: ldSpec,
  B: loadParam("B"),
  ldb: ldSpec,
  C: loadParam("C"),
  ldc: ldSpec,
};

test("sgemm validation", async (t) => {
  await runValidation(
    t,
    validationSpecs,
    (a) =>
      sgemm(
        a.device,
        a.transA,
        a.transB,
        a.m,
        a.n,
        a.k,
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

// Cap m/n/k for fixtures — validationSpecs allows up to 200×1000 matrices which
// makes property tests prohibitively slow. Keep validation coverage wide, fixtures fast.
const fixtureSpecs = {
  ...validationSpecs,
  m: { ...validationSpecs.m, range: { min: 1, max: 20 } },
  n: { ...validationSpecs.n, range: { min: 1, max: 20 } },
  k: { ...validationSpecs.k, range: { min: 1, max: 20 } },
};

test("sgemm fixtures", async (t) => {
  await runFixtures(
    t,
    "sgemm",
    device,
    NUM_RUNS,
    THRESHOLD,
    fixtureSpecs,
    async (dev, a) =>
      sgemm(
        dev,
        a.transA,
        a.transB,
        a.m,
        a.n,
        a.k,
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
// computed live from stdlib, not hardcoded.
test("sgemm edge cases", async (t) => {
  for (const tc of edgeCases) {
    await t.test(tc.label, async () => {
      const a = {
        transA: tc.transA,
        transB: tc.transB,
        m: tc.m,
        n: tc.n,
        k: tc.k,
        alpha: tc.alpha,
        A: new Float32Array(tc.A),
        lda: tc.lda,
        B: new Float32Array(tc.B),
        ldb: tc.ldb,
        beta: tc.beta,
        C: new Float32Array(tc.C),
        ldc: tc.ldc,
      };
      const got = await sgemm(
        device,
        a.transA,
        a.transB,
        a.m,
        a.n,
        a.k,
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

// The large-tile kernel (sgemm_large.wgsl) only gets selected when
// ceil(n/64)*ceil(m/64) >= LARGE_TILE_WORKGROUP_THRESHOLD (36, see
// constants.mjs) — every fixture above caps m/n/k at 20 and every
// edge-cases.json entry is <=3x3, so that path has never actually run in
// CI. 400x400 (7*7=49 workgroups) clears the threshold with margin and,
// being 400 rather than an exact multiple of 64, also exercises the large
// kernel's own edge-tile OOB masking, not just full tiles. One case per
// transA/transB combo, since each takes a genuinely different load path
// (transposed A is staged k-major in workgroup memory, for instance).
test("sgemm large-tile path (regression)", async (t) => {
  const M = 400,
    N = 400,
    K = 8;

  for (const transA of ["no-transpose", "transpose"]) {
    for (const transB of ["no-transpose", "transpose"]) {
      await t.test(`transA=${transA}, transB=${transB}`, async () => {
        // op(A) is M×K (no-transpose) or K×M (transpose); dense lda = its own column count.
        const [aRows, aCols] = transA === "no-transpose" ? [M, K] : [K, M];
        const lda = aCols;
        // op(B) is K×N (no-transpose) or N×K (transpose); dense ldb = its own column count.
        const [bRows, bCols] = transB === "no-transpose" ? [K, N] : [N, K];
        const ldb = bCols;

        const a = {
          transA,
          transB,
          m: M,
          n: N,
          k: K,
          alpha: 1.5,
          A: randomFloat32Array(aRows * aCols, -1, 1, 0),
          lda,
          B: randomFloat32Array(bRows * bCols, -1, 1, 100),
          ldb,
          beta: 0.5,
          C: randomFloat32Array(M * N, -1, 1, 200),
          ldc: N,
        };
        const got = await sgemm(
          device,
          a.transA,
          a.transB,
          a.m,
          a.n,
          a.k,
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
        const factor = forwardFactor(got, expected, a);
        assert.ok(
          factor <= THRESHOLD,
          `transA=${transA}, transB=${transB}: forward factor ${factor} > ${THRESHOLD}`,
        );
      });
    }
  }
});

// Transposed A (and column-major no-transpose A, which runs as transposed
// in the row-major kernel frame) reads op(A) along m with vec4 loads and
// stages it k-major. Masking those vec4s along m only matters when m isn't a
// multiple of 4 — 400 above is. m=150 (small kernel, several tiles) and
// m=398 (large kernel) with lda rounded up to a multiple of 4 keep the vec4
// path on while the last vec4 of every column straddles the m edge; k=13
// also leaves a partial k tile.
test("sgemm vec4 transposed-A path, ragged m (regression)", async (t) => {
  const K = 13;
  const up4 = (v) => Math.ceil(v / 4) * 4;
  for (const [M, N] of [
    [150, 70],
    [398, 390],
  ])
    for (const layout of ["row-major", "column-major"])
      for (const transA of ["no-transpose", "transpose"])
        for (const transB of ["no-transpose", "transpose"]) {
          await t.test(`${layout} m=${M} ${transA} ${transB}`, async () => {
            const cm = layout === "column-major";
            const [aR, aC] = transA === "no-transpose" ? [M, K] : [K, M];
            const [bR, bC] = transB === "no-transpose" ? [K, N] : [N, K];
            const lda = up4(cm ? aR : aC);
            const ldb = up4(cm ? bR : bC);
            const ldc = cm ? M : N;
            const a = {
              transA,
              transB,
              m: M,
              n: N,
              k: K,
              alpha: 1.5,
              A: randomFloat32Array((cm ? aC : aR) * lda, -1, 1, 111),
              lda,
              B: randomFloat32Array((cm ? bC : bR) * ldb, -1, 1, 112),
              ldb,
              beta: 0.5,
              C: randomFloat32Array(M * N, -1, 1, 113),
              ldc,
              layout,
            };
            const got = await sgemm(
              device,
              a.transA,
              a.transB,
              a.m,
              a.n,
              a.k,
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
          });
        }
});

// k=0 (with m,n>0) makes the matrix product term vanish entirely, so the
// whole operation should collapse to C := beta*C. runEdgeCases (see
// tests/helpers/validation.js) only asserts that calls don't throw, so an
// implementation that skips applying beta to C when k=0 (or scribbles on C
// before an early return) would still pass every existing case — this test
// checks the actual output values against a bit-exact CPU computation.
test("sgemm zero-dimension (k=0) (regression)", async (t) => {
  await t.test("k=0 collapses to C := beta*C", async () => {
    const M = 4,
      N = 4,
      K = 0;
    const beta = 0.5;
    // transA='no-transpose' stores A as M x K (each of its M rows has 0
    // elements) and transB='transpose' stores B as N x K (each of its N rows
    // has 0 elements) — both non-empty buffers (WebGPU rejects a zero-byte
    // storage binding), per sgemm.mjs's own length validation, with lda/ldb
    // at their K=0 minimum of 1.
    const a = {
      transA: "no-transpose",
      transB: "transpose",
      m: M,
      n: N,
      k: K,
      alpha: 1.5,
      A: new Float32Array(3),
      lda: 1,
      B: new Float32Array(3),
      ldb: 1,
      beta,
      C: randomFloat32Array(M * N, -5, 5, 300),
      ldc: N,
    };
    const cBefore = Float32Array.from(a.C);
    const got = await sgemm(
      device,
      a.transA,
      a.transB,
      a.m,
      a.n,
      a.k,
      a.alpha,
      a.A,
      a.lda,
      a.B,
      a.ldb,
      a.beta,
      a.C,
      a.ldc,
    );
    for (let i = 0; i < cBefore.length; i++) {
      assert.equal(got.C[i], Math.fround(beta * cBefore[i]), `element ${i}`);
    }
  });
});

// Small hand-picked scenarios loaded from edge-cases-column-major.json.
test("sgemm edge cases (column-major)", async (t) => {
  for (const tc of edgeCasesColumnMajor) {
    await t.test(tc.label, async () => {
      const a = {
        layout: tc.layout,
        transA: tc.transA,
        transB: tc.transB,
        m: tc.m,
        n: tc.n,
        k: tc.k,
        alpha: tc.alpha,
        A: new Float32Array(tc.A),
        lda: tc.lda,
        B: new Float32Array(tc.B),
        ldb: tc.ldb,
        beta: tc.beta,
        C: new Float32Array(tc.C),
        ldc: tc.ldc,
      };
      const got = await sgemm(
        device,
        a.transA,
        a.transB,
        a.m,
        a.n,
        a.k,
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
// beta = 0 clears it, NaN included. n = 400 spans several tiles (the large-tile kernel).
test("sgemm alpha = 0 reads neither A nor B (regression)", async (t) => {
  for (const n of [7, 400])
    for (const beta of [0, 0.5])
      await t.test(`n=${n} beta=${beta}`, async () => {
        const a = {
          transA: "no-transpose",
          transB: "no-transpose",
          m: n,
          n,
          k: n,
          alpha: 0,
          A: withValues(randomFloat32Array(n * n, -1, 1, 1), {
            [at(n, 1, 2)]: NaN,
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
        const got = await sgemm(
          device,
          a.transA,
          a.transB,
          a.m,
          a.n,
          a.k,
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

// beta = 0 makes C write-only, so sgemm skips uploading it when it holds
// nothing but the m x n result (createOutputBuffer). With stride padding or
// elements past the matrix it still has to upload, or those would come back
// as 0: they must return exactly as they were. A tight C full of NaN takes
// the no-upload path, and NaN must not reach the result.
test("sgemm beta = 0 leaves C's padding and trailing elements alone", async (t) => {
  const m = 3;
  const n = 4;
  // A is m x K, B is K x n, small integers so the products are exact.
  const K = 2;
  const A = new Float32Array([1, 2, 3, 4, 5, 6]);
  const B = new Float32Array([1, 0, 2, -1, 0, 1, 3, 2]);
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
      const got = await sgemm(
        device,
        "no-transpose",
        "no-transpose",
        m,
        n,
        K,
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

// Reference BLAS quick return: alpha = 0 or k = 0 with beta = 1 leaves C as
// it is, so sgemm returns it without touching the GPU — the same array,
// every element as it was (NaN included), and A and B never read.
test("sgemm alpha = 0 or k = 0 with beta = 1 returns C untouched", async (t) => {
  const n = 5;
  for (const [alpha, k] of [
    [0, n],
    [1.5, 0],
  ])
    await t.test(`alpha=${alpha} k=${k}`, async () => {
      const A = new Float32Array(n * n).fill(NaN);
      const B = new Float32Array(n * n).fill(NaN);
      const C = randomFloat32Array(n * n, -1, 1, 7);
      C[3] = NaN;
      const before = Float32Array.from(C);
      const got = await sgemm(
        device,
        "no-transpose",
        "no-transpose",
        n,
        n,
        k,
        alpha,
        A,
        Math.max(k, 1),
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

// A failed upload mustn't leak what was already uploaded: every buffer the
// call created is destroyed. B's upload is made to fail by refusing its
// createBuffer, after A's has gone through.
test("sgemm frees its buffers when an upload fails (regression)", async () => {
  const n = 4;
  const args = () => [
    device,
    "no-transpose",
    "no-transpose",
    n,
    n,
    n,
    1,
    new Float32Array(n * n).fill(1),
    n,
    new Float32Array(n * n).fill(1),
    n,
    0,
    new Float32Array(n * n),
    n,
  ];
  await sgemm(...args()); // warm up: the tile measurement makes buffers of its own

  const made = [];
  const createBuffer = device.createBuffer;
  device.createBuffer = function (descriptor) {
    if (descriptor.label === "sgemm-B") throw new Error("simulated failure");
    const buffer = createBuffer.call(this, descriptor);
    const record = { label: descriptor.label, destroyed: false };
    const destroy = buffer.destroy.bind(buffer);
    buffer.destroy = () => {
      record.destroyed = true;
      destroy();
    };
    made.push(record);
    return buffer;
  };
  try {
    await assert.rejects(sgemm(...args()), { message: "simulated failure" });
  } finally {
    device.createBuffer = createBuffer;
  }
  assert.ok(made.length > 0, "A's upload should have made a buffer");
  assert.deepEqual(
    made.filter((b) => !b.destroyed).map((b) => b.label),
    [],
  );
});
