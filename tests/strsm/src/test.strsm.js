import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { init, cleanup } from "wgblas";
import { getPowerPreference } from "../../helpers/device.js";
import { strsm } from "wgblas/strsm";
import { assertIeeeMatch, at } from "../../helpers/specials.js";
import { loadParam, runValidation } from "../../helpers/validation.js";
import { runFixtures } from "../../helpers/fixtures.js";
import { backwardResidualFactor } from "../helpers.js";
import { strsmReference as stdlibReference } from "../../helpers/stdlib.js";
import edgeCases from "../edge-cases.json" with { type: "json" };
import edgeCasesColumnMajor from "../edge-cases-column-major.json" with { type: "json" };
import { BLOCK_SIZE } from "../../../src/util/constants.mjs";
import {
  randomFloat32Array,
  randomTriangularFloat32Array,
} from "../../../src/random/random.mjs";

const NUM_RUNS = 100;
// Higher than strsv's THRESHOLD=3 — strsm's explicit block inverse adds a
// rounding layer strsv's direct substitution doesn't have.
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
  side: loadParam("side"),
  uplo: loadParam("uplo"),
  transA: loadParam("trans"),
  diag: loadParam("diag"),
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
  // triangular: true keeps the diagonal away from 0, like strsv. Range
  // tightened to [-0.5,0.5]: with diag='unit', entries near ±1 can make a
  // block's explicit inverse grow combinatorially (strsm's own technique).
  A: {
    ...loadParam("A"),
    dependsOn: ["m", "n", "lda", "side"],
    triangular: true,
    range: { elementMin: -0.5, elementMax: 0.5 },
  },
  lda: loadParam("ld"),
  B: { ...loadParam("B"), dependsOn: ["m", "n", "ldb"] },
  ldb: loadParam("ld"),
};

test("strsm validation", async (t) => {
  await runValidation(
    t,
    validationSpecs,
    (a) =>
      strsm(
        a.device,
        a.side,
        a.uplo,
        a.transA,
        a.diag,
        a.m,
        a.n,
        a.alpha,
        a.A,
        a.lda,
        a.B,
        a.ldb,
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

test("strsm fixtures", async (t) => {
  await runFixtures(
    t,
    "strsm",
    device,
    NUM_RUNS,
    THRESHOLD,
    fixtureSpecs,
    async (dev, a) =>
      strsm(
        dev,
        a.side,
        a.uplo,
        a.transA,
        a.diag,
        a.m,
        a.n,
        a.alpha,
        a.A,
        a.lda,
        a.B,
        a.ldb,
        a.layout,
      ),
    stdlibReference,
    backwardResidualFactor,
  );
});

// Small hand-picked scenarios loaded from edge-cases.json. Expected output is
// computed live from stdlibReference, not hardcoded.
test("strsm edge cases", async (t) => {
  for (const tc of edgeCases) {
    await t.test(tc.label, async () => {
      const a = {
        side: tc.side,
        uplo: tc.uplo,
        transA: tc.transA,
        diag: tc.diag,
        m: tc.m,
        n: tc.n,
        alpha: tc.alpha,
        A: new Float32Array(tc.A),
        lda: tc.lda,
        B: new Float32Array(tc.B),
        ldb: tc.ldb,
      };
      const got = await strsm(
        device,
        a.side,
        a.uplo,
        a.transA,
        a.diag,
        a.m,
        a.n,
        a.alpha,
        a.A,
        a.lda,
        a.B,
        a.ldb,
      );
      const expected = stdlibReference(a);
      const factor = backwardResidualFactor(got, expected, a);
      assert.ok(
        factor <= THRESHOLD,
        `backward residual factor ${factor} exceeds threshold ${THRESHOLD}`,
      );
    });
  }
});

// NaN/Inf element-level semantics — expected value hardcoded (not
// stdlibReference-computed) since JSON can't hold Infinity/NaN literals.
// BLAS: alpha=0 means A is not referenced and B need not be set before
// entry — the result must be a literal zero, not alpha*B (0*Infinity would
// leak into B otherwise). See strsm.mjs's literal zero-write dispatch.
test("strsm NaN/Inf semantics", async (t) => {
  await t.test("alpha=0 — poisoned B becomes a literal zero", async () => {
    const A = new Float32Array([1, 0, 1, 1]); // finite, valid lower-triangular
    const B = new Float32Array([Infinity, NaN, 3, 4]);
    const got = await strsm(
      device,
      "left",
      "lower",
      "no-transpose",
      "non-unit",
      2,
      2,
      0,
      A,
      2,
      B,
      2,
    );
    assert.deepEqual(got.B, new Float32Array([0, 0, 0, 0]));
  });
});

// m=0 or n=0 ties directly to B's own shape, so B is written in place over a
// vacuous region in both cases — the routine must return B completely
// untouched. runEdgeCases (see tests/helpers/validation.js) only asserts
// that calls don't throw, so an implementation that scribbles on B before or
// instead of returning early would still pass every existing case — this
// test checks B comes back byte-identical.
test("strsm zero-dimension (regression)", async (t) => {
  await t.test("m=0", async () => {
    const a = {
      side: "left",
      uplo: "lower",
      transA: "no-transpose",
      diag: "non-unit",
      m: 0,
      n: 4,
      alpha: 1.5,
      A: new Float32Array(0),
      lda: 1,
      B: randomFloat32Array(16, -5, 5, 300),
      ldb: 4,
    };
    const bBefore = Float32Array.from(a.B);
    const got = await strsm(
      device,
      a.side,
      a.uplo,
      a.transA,
      a.diag,
      a.m,
      a.n,
      a.alpha,
      a.A,
      a.lda,
      a.B,
      a.ldb,
    );
    assert.deepEqual(got.B, bBefore);
  });

  await t.test("n=0", async () => {
    const a = {
      side: "left",
      uplo: "lower",
      transA: "no-transpose",
      diag: "non-unit",
      m: 4,
      n: 0,
      alpha: 1.5,
      A: new Float32Array(0),
      lda: 1,
      B: randomFloat32Array(16, -5, 5, 301),
      ldb: 4,
    };
    const bBefore = Float32Array.from(a.B);
    const got = await strsm(
      device,
      a.side,
      a.uplo,
      a.transA,
      a.diag,
      a.m,
      a.n,
      a.alpha,
      a.A,
      a.lda,
      a.B,
      a.ldb,
    );
    assert.deepEqual(got.B, bBefore);
  });
});

// aOrder <= BLOCK_SIZE runs the single-dispatch substitution kernel
// (strsm_small.wgsl): RHS_PER_WG right-hand sides per workgroup, a reversed
// system for the effectively-upper cases, rows in chunks of 4. Orders 64
// (the cap), 37 (a ragged last chunk) and 1, with otherLen 7 and 70 — not
// multiples of 4, so the last workgroup is partly empty — every side, uplo,
// trans and layout, padded ldb, alpha=1.5 applied on read-in.
test("strsm single-block substitution path (regression)", async (t) => {
  for (const [N, OTHER] of [
    [64, 70],
    [37, 7],
    [1, 7],
  ])
    for (const layout of ["row-major", "column-major"])
      for (const side of ["left", "right"])
        for (const uplo of ["lower", "upper"])
          for (const transA of ["no-transpose", "transpose"]) {
            const diag = uplo === "upper" ? "unit" : "non-unit";
            await t.test(
              `${layout} N=${N} ${side} ${uplo} ${transA} ${diag}`,
              async () => {
                const m = side === "left" ? N : OTHER;
                const n = side === "left" ? OTHER : N;
                const cm = layout === "column-major";
                const pad = 3;
                const LD = (cm ? m : n) + pad;
                const OUTER = cm ? n : m;
                const A = randomFloat32Array(N * N, -1 / N, 1 / N, 121);
                for (let i = 0; i < N; i++) A[i * N + i] = 2;
                const a = {
                  side,
                  uplo,
                  transA,
                  diag,
                  m,
                  n,
                  alpha: 1.5,
                  A,
                  lda: N,
                  B: randomFloat32Array(OUTER * LD, -1, 1, 122),
                  ldb: LD,
                  layout,
                };
                const got = await strsm(
                  device,
                  a.side,
                  a.uplo,
                  a.transA,
                  a.diag,
                  a.m,
                  a.n,
                  a.alpha,
                  a.A,
                  a.lda,
                  a.B,
                  a.ldb,
                  a.layout,
                );
                const factor = backwardResidualFactor(got, null, a);
                assert.ok(
                  factor <= THRESHOLD,
                  `backward residual factor ${factor} exceeds threshold ${THRESHOLD}`,
                );
                for (let o = 0; o < OUTER; o++)
                  for (let p = LD - pad; p < LD; p++)
                    assert.equal(
                      got.B[o * LD + p],
                      a.B[o * LD + p],
                      `padding element ${o * LD + p} changed`,
                    );
              },
            );
          }
});

// The test above runs two blocks, row-major, no-transpose only. strsm's
// gemms read and write B and A in place through element offsets (no
// gather/scatter of the operands), so every addressing combination needs a
// many-block run: aOrder=150 is 3 blocks (the last 22 wide, odd offsets,
// scalar loads); 600 is 10 blocks with otherLen=200, wide enough for the
// update gemms to take the large tile, and 4-aligned strides (vec4 loads at
// block offsets). Off-diagonals of ±1/N keep unit-diagonal systems well
// conditioned; alpha=1.5 also runs the pre-scale. Padding must stay as-is.
test("strsm many-block in-place paths (regression)", async (t) => {
  for (const [N, OTHER, pad] of [
    [150, 70, 1],
    [600, 200, 4],
  ])
    for (const layout of ["row-major", "column-major"])
      for (const side of ["left", "right"])
        for (const uplo of ["lower", "upper"])
          for (const transA of ["no-transpose", "transpose"]) {
            const diag = transA === "transpose" ? "unit" : "non-unit";
            await t.test(
              `${layout} N=${N} ${side} ${uplo} ${transA} ${diag}`,
              async () => {
                const m = side === "left" ? N : OTHER;
                const n = side === "left" ? OTHER : N;
                const cm = layout === "column-major";
                const LD = (cm ? m : n) + pad;
                const OUTER = cm ? n : m;
                const A = randomFloat32Array(N * N, -1 / N, 1 / N, 101);
                for (let i = 0; i < N; i++) A[i * N + i] = 2;
                const a = {
                  side,
                  uplo,
                  transA,
                  diag,
                  m,
                  n,
                  alpha: 1.5,
                  A,
                  lda: N,
                  B: randomFloat32Array(OUTER * LD, -1, 1, 102),
                  ldb: LD,
                  layout,
                };
                const got = await strsm(
                  device,
                  a.side,
                  a.uplo,
                  a.transA,
                  a.diag,
                  a.m,
                  a.n,
                  a.alpha,
                  a.A,
                  a.lda,
                  a.B,
                  a.ldb,
                  a.layout,
                );
                const factor = backwardResidualFactor(got, null, a);
                assert.ok(
                  factor <= THRESHOLD,
                  `backward residual factor ${factor} exceeds threshold ${THRESHOLD}`,
                );
                // Stride padding is never part of the matrix — it must come back as-is.
                for (let o = 0; o < OUTER; o++)
                  for (let p = LD - pad; p < LD; p++)
                    assert.equal(
                      got.B[o * LD + p],
                      a.B[o * LD + p],
                      `padding element ${o * LD + p} changed`,
                    );
              },
            );
          }
});

// From order 2048 and 1024 right-hand sides, the inverse path solves
// recursively over the blocks (strsm.mjs): deep gemms reading each block's
// solution from a packed copy of B, then one copy back into B. Order 2100 is
// 33 blocks, the last 52 wide, so the recursion splits unevenly; 1030
// right-hand sides and a padded ldb keep B's addressing unaligned. The full
// residual (m·n·order) is too slow in JavaScript at this size, so it is
// checked exactly on 12 sampled columns (side='left') or rows ('right'),
// first and last included.
test("strsm recursive path (regression)", async (t) => {
  const N = 2100;
  const OTHER = 1030;
  const pad = 3;
  const A = randomFloat32Array(N * N, -1 / N, 1 / N, 201);
  for (let i = 0; i < N; i++) A[i * N + i] = 2;
  const spread = (len) =>
    Array.from({ length: 12 }, (_, k) => Math.round((k * (len - 1)) / 11));
  for (const layout of ["row-major", "column-major"])
    for (const side of ["left", "right"])
      for (const uplo of ["lower", "upper"])
        for (const transA of ["no-transpose", "transpose"]) {
          const diag = transA === "transpose" ? "unit" : "non-unit";
          await t.test(
            `${layout} ${side} ${uplo} ${transA} ${diag}`,
            async () => {
              const m = side === "left" ? N : OTHER;
              const n = side === "left" ? OTHER : N;
              const cm = layout === "column-major";
              const LD = (cm ? m : n) + pad;
              const OUTER = cm ? n : m;
              const a = {
                side,
                uplo,
                transA,
                diag,
                m,
                n,
                alpha: 1.5,
                A,
                lda: N,
                B: randomFloat32Array(OUTER * LD, -1, 1, 202),
                ldb: LD,
                layout,
              };
              const got = await strsm(
                device,
                a.side,
                a.uplo,
                a.transA,
                a.diag,
                a.m,
                a.n,
                a.alpha,
                a.A,
                a.lda,
                a.B,
                a.ldb,
                a.layout,
              );
              const factor = backwardResidualFactor(
                got,
                null,
                a,
                side === "left" ? { cols: spread(n) } : { rows: spread(m) },
              );
              assert.ok(
                factor <= THRESHOLD,
                `backward residual factor ${factor} exceeds threshold ${THRESHOLD}`,
              );
              for (let o = 0; o < OUTER; o += 97)
                for (let p = LD - pad; p < LD; p++)
                  assert.equal(
                    got.B[o * LD + p],
                    a.B[o * LD + p],
                    `padding element ${o * LD + p} changed`,
                  );
            },
          );
        }
});

// Small hand-picked scenarios loaded from edge-cases-column-major.json.
test("strsm edge cases (column-major)", async (t) => {
  for (const tc of edgeCasesColumnMajor) {
    await t.test(tc.label, async () => {
      const a = {
        layout: tc.layout,
        side: tc.side,
        uplo: tc.uplo,
        transA: tc.transA,
        diag: tc.diag,
        m: tc.m,
        n: tc.n,
        alpha: tc.alpha,
        A: new Float32Array(tc.A),
        lda: tc.lda,
        B: new Float32Array(tc.B),
        ldb: tc.ldb,
      };
      const got = await strsm(
        device,
        a.side,
        a.uplo,
        a.transA,
        a.diag,
        a.m,
        a.n,
        a.alpha,
        a.A,
        a.lda,
        a.B,
        a.ldb,
        a.layout,
      );
      const expected = stdlibReference(a);
      const factor = backwardResidualFactor(got, expected, a);
      assert.ok(
        factor <= THRESHOLD,
        `backward residual factor ${factor} exceeds threshold ${THRESHOLD}`,
      );
    });
  }
});

// The property fixtures above cap m/n at 20 (see fixtureSpecs) to keep them
// fast, so strsm's per-block loop (BLOCK_SIZE=64) never runs more than one
// block anywhere else in this suite — the "trailing update" step (gather A's
// off-diagonal block, subtract its contribution from the remaining B) only
// exists for a second-or-later block. aOrder=BLOCK_SIZE+6 forces exactly two
// blocks; the three (side, uplo) combinations below cover both loop
// directions (`forward` true and false) and both block-transfer orientations
// (side='left' gathers rows, side='right' gathers columns).
test("strsm exercises more than one block (aOrder > BLOCK_SIZE)", async (t) => {
  const aOrder = BLOCK_SIZE + 6;
  const otherLen = 5;
  for (const [side, uplo] of [
    ["left", "lower"],
    ["left", "upper"],
    ["right", "lower"],
  ]) {
    await t.test(`side='${side}', uplo='${uplo}'`, async () => {
      const m = side === "left" ? aOrder : otherLen;
      const n = side === "left" ? otherLen : aOrder;
      const A = randomTriangularFloat32Array(aOrder, aOrder, uplo, -0.5, 0.5);
      const B = randomFloat32Array(m * n, -1, 1);
      const a = {
        side,
        uplo,
        transA: "no-transpose",
        diag: "non-unit",
        m,
        n,
        alpha: 1,
        A,
        lda: aOrder,
        B,
        ldb: n,
      };
      const got = await strsm(
        device,
        a.side,
        a.uplo,
        a.transA,
        a.diag,
        a.m,
        a.n,
        a.alpha,
        a.A,
        a.lda,
        a.B,
        a.ldb,
      );
      const factor = backwardResidualFactor(got, null, a);
      assert.ok(
        factor <= THRESHOLD,
        `backward residual factor ${factor} exceeds threshold ${THRESHOLD}`,
      );
    });
  }
});

// Host-array calls put ±Infinity and NaN exactly where stdlib does, at any
// size: with a non-finite value in B or A's referenced triangle they take the
// substitution path (util/finite.mjs), since applying a block's inverse
// (through sgemm, whose kTri 5/6 keeps structural zeros out of it) can leave
// ±Infinity where substitution's Inf - Inf gives NaN. Covers Infinity early,
// mid and late along the triangular dimension of B, Infinity in A's
// referenced triangle, and NaN in the unreferenced one (never read).
// m = 600 is past the inverse threshold.
test("strsm IEEE special values (regression)", async (t) => {
  const n = 5;
  for (const uplo of ["lower", "upper"])
    for (const transA of ["no-transpose", "transpose"])
      for (const m of [7, 600])
        for (const [label, setup] of [
          ["Infinity early in B", (A, B) => (B[at(n, 1, 2)] = Infinity)],
          [
            "Infinity mid-B",
            (A, B) => (B[at(n, Math.floor(m / 2), 0)] = Infinity),
          ],
          ["Infinity late in B", (A, B) => (B[at(n, m - 2, 4)] = -Infinity)],
          [
            "Infinity in A",
            (A) =>
              (A[uplo === "lower" ? at(m, m - 1, 2) : at(m, 2, m - 1)] =
                Infinity),
          ],
        ])
          await t.test(`${uplo} ${transA} m=${m}: ${label}`, async () => {
            const A = randomFloat32Array(m * m, -1, 1, 1);
            for (let i = 0; i < m; i++) A[at(m, i, i)] += m + 4;
            A[uplo === "lower" ? at(m, 1, 4) : at(m, 4, 1)] = NaN;
            const B = randomFloat32Array(m * n, -1, 1, 2);
            setup(A, B);
            const a = {
              side: "left",
              uplo,
              transA,
              diag: "non-unit",
              m,
              n,
              alpha: 1,
              A,
              lda: m,
              B: B.slice(),
              ldb: n,
            };
            const got = await strsm(
              device,
              a.side,
              a.uplo,
              a.transA,
              a.diag,
              a.m,
              a.n,
              a.alpha,
              a.A,
              a.lda,
              B.slice(),
              a.ldb,
            );
            assertIeeeMatch(got.B, stdlibReference(a).B, "B", 1e-4);
          });
});
