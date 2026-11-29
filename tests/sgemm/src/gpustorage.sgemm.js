// GPU-resident (GpuMatrix) coverage for sgemm — same inputs and stdlib
// oracle as test.sgemm.js, run through the overload where A/B/C stay on
// the GPU across the call.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { init, cleanup, GpuMatrix } from "wgblas";
import { getPowerPreference } from "../../helpers/device.js";
import { sgemm } from "wgblas/sgemm";
import { loadParam } from "../../helpers/validation.js";
import { runFixtures } from "../../helpers/fixtures.js";
import {
  padMatrix,
  unpadMatrix,
  withGpuResources,
} from "../../helpers/gpustorage.js";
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
  transA: loadParam("trans"),
  transB: loadParam("trans"),
  layout: loadParam("layout"),
  m: { ...loadParam("m"), baseline: 2 },
  n: { ...nSpec, baseline: 2, edge: nSpec.edge.filter((e) => e.value !== -1) },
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

// Cap m/n/k — validationSpecs' full range is too slow for property tests.
const fixtureSpecs = {
  ...validationSpecs,
  m: { ...validationSpecs.m, range: { min: 1, max: 20 } },
  n: { ...validationSpecs.n, range: { min: 1, max: 20 } },
  k: { ...validationSpecs.k, range: { min: 1, max: 20 } },
};

// GpuMatrix.rows/cols is the trans-swapped logical shape, same regardless of
// layout — only the outerCount fed to padMatrix depends on it.
async function callGpuResident(dev, a) {
  const layout = a.layout ?? "row-major";
  const isCM = layout === "column-major";

  const aRows = a.transA === "no-transpose" ? a.m : a.k;
  const aCols = a.transA === "no-transpose" ? a.k : a.m;
  const aOuterCount = isCM ? aCols : aRows;

  const bRows = a.transB === "no-transpose" ? a.k : a.n;
  const bCols = a.transB === "no-transpose" ? a.n : a.k;
  const bOuterCount = isCM ? bCols : bRows;

  const cOuterCount = isCM ? a.n : a.m;

  return withGpuResources(
    {
      A: () =>
        GpuMatrix.from(
          padMatrix(a.A, aOuterCount, a.lda),
          aRows,
          aCols,
          a.lda,
          layout,
        ),
      B: () =>
        GpuMatrix.from(
          padMatrix(a.B, bOuterCount, a.ldb),
          bRows,
          bCols,
          a.ldb,
          layout,
        ),
      C: () =>
        GpuMatrix.from(
          padMatrix(a.C, cOuterCount, a.ldc),
          a.m,
          a.n,
          a.ldc,
          layout,
        ),
    },
    async ({ A, B, C }) => {
      await sgemm(
        dev,
        a.transA,
        a.transB,
        a.m,
        a.n,
        a.k,
        a.alpha,
        A,
        a.lda,
        B,
        a.ldb,
        a.beta,
        C,
        a.ldc,
      );
      const dense = await C.read();
      return { C: unpadMatrix(dense, a.C, a.m, a.n, a.ldc, layout) };
    },
  );
}

test("sgemm fixtures (GPU-resident)", async (t) => {
  await runFixtures(
    t,
    "sgemm (GPU-resident)",
    device,
    NUM_RUNS,
    THRESHOLD,
    fixtureSpecs,
    callGpuResident,
    stdlibReference,
    forwardFactor,
  );
});

test("sgemm edge cases (GPU-resident)", async (t) => {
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
      const got = await callGpuResident(device, a);
      const expected = stdlibReference(a);
      assert.deepEqual(got.C, expected.C);
    });
  }
});

test("sgemm edge cases (GPU-resident, column-major)", async (t) => {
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
      const got = await callGpuResident(device, a);
      const expected = stdlibReference(a);
      assert.deepEqual(got.C, expected.C);
    });
  }
});

// A, B and C are all host arrays or all GpuMatrix: a GPU-resident input needs
// a GpuMatrix C to write to, and a GpuMatrix C needs A and B on the GPU too.
test("sgemm refuses mixed host and GPU operands", async (t) => {
  const host = () => new Float32Array(4);
  const gpu = () => GpuMatrix.from(new Float32Array(4), 2, 2, 2);
  const call = (A, B, C) =>
    sgemm(
      device,
      "no-transpose",
      "no-transpose",
      2,
      2,
      2,
      1,
      A,
      2,
      B,
      2,
      0,
      C,
      2,
    );
  const outHost = "C must be a GpuMatrix when A or B is a GpuMatrix.";
  const inHost = "A and B must be GpuMatrix when C is a GpuMatrix.";
  for (const [label, make, message] of [
    ["A on the GPU, C on the host", () => [gpu(), host(), host()], outHost],
    ["B on the GPU, C on the host", () => [host(), gpu(), host()], outHost],
    ["C on the GPU, A on the host", () => [host(), gpu(), gpu()], inHost],
    ["C on the GPU, B on the host", () => [gpu(), host(), gpu()], inHost],
  ])
    await t.test(label, async () => {
      const operands = make();
      try {
        await assert.rejects(call(...operands), { message });
      } finally {
        for (const op of operands) if (op instanceof GpuMatrix) op.destroy();
      }
    });
});

// A GpuMatrix smaller than the call reads is refused, naming the size it needs
// (as the routine reads it: op(B) = Bᵀ is k×n, so B itself must be n×k).
test("sgemm refuses a GpuMatrix that's too small", async (t) => {
  const gpu = (rows, cols) =>
    GpuMatrix.from(new Float32Array(rows * cols), rows, cols, cols);
  for (const [label, transB, make, message] of [
    [
      "A has 2 rows, m = 3",
      "no-transpose",
      () => [gpu(2, 2), gpu(2, 2), gpu(3, 2)],
      "A is too small: needs at least 3×2 (rows×cols), got 2×2.",
    ],
    [
      "B transposed, 2×2 where n×k = 3×2 is read",
      "transpose",
      () => [gpu(2, 2), gpu(2, 2), gpu(2, 3)],
      "B is too small: needs at least 3×2 (rows×cols), got 2×2.",
    ],
  ])
    await t.test(label, async () => {
      const [A, B, C] = make();
      try {
        await assert.rejects(
          sgemm(
            device,
            "no-transpose",
            transB,
            C.rows,
            C.cols,
            2,
            1,
            A,
            2,
            B,
            2,
            0,
            C,
            C.cols,
          ),
          { message },
        );
      } finally {
        for (const op of [A, B, C]) op.destroy();
      }
    });
});
