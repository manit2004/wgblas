// The shared argument checks: each throws the one message the routines (and
// the per-routine validation tests) rely on, and passes valid values. Only
// requireSameResidency, requireMatchingResidency, requireMatrixStorage and
// requireSquareStorage look at GpuMatrix, so only they need a device.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { init, cleanup, GpuMatrix } from "wgblas";
import { getPowerPreference } from "../helpers/device.js";
import {
  requireOneOf,
  requireScalar,
  requireIntegers,
  requireNonNegative,
  requirePositive,
  requireOperand,
  requireSameResidency,
  requireMatchingResidency,
  requireMatrixStorage,
  requireSquareStorage,
} from "../../src/util/validate.mjs";

before(async () => {
  await init({ powerPreference: getPowerPreference() });
});
after(() => {
  cleanup();
});

const gpu = (rows, cols) =>
  GpuMatrix.from(new Float32Array(rows * cols), rows, cols, cols);

test("requireOneOf names both accepted values", () => {
  requireOneOf("uplo", "lower", ["lower", "upper"]);
  assert.throws(() => requireOneOf("uplo", "both", ["lower", "upper"]), {
    message: "uplo must be 'lower' or 'upper'.",
  });
});

test("requireScalar: a number, then not NaN, then finite — three messages", () => {
  requireScalar("alpha", -2.5);
  for (const [value, message] of [
    ["1", "alpha must be a number."],
    [null, "alpha must be a number."],
    [NaN, "alpha must not be NaN."],
    [Infinity, "alpha must be finite."],
    [-Infinity, "alpha must be finite."],
  ])
    assert.throws(() => requireScalar("alpha", value), { message });
});

test("requireIntegers lists every name, with an Oxford comma past two", () => {
  requireIntegers({ m: 0, n: 3 });
  assert.throws(() => requireIntegers({ n: 1.5, incx: 1 }), {
    message: "n and incx must be integers.",
  });
  assert.throws(() => requireIntegers({ m: 1, n: 2, k: NaN }), {
    message: "m, n, and k must be integers.",
  });
});

test("requireNonNegative allows 0; requirePositive doesn't", () => {
  requireNonNegative({ m: 0, n: 0 });
  assert.throws(() => requireNonNegative({ m: 1, n: -1 }), {
    message: "m and n must be non-negative.",
  });
  assert.throws(() => requirePositive({ lda: 1, ldb: 0, ldc: 1 }), {
    message: "lda, ldb, and ldc must be positive.",
  });
});

test("requireOperand takes the host type or the GPU type, nothing else", () => {
  requireOperand("A", new Float32Array(1), Float32Array, GpuMatrix);
  for (const value of [new Float64Array(1), [1], null])
    assert.throws(() => requireOperand("A", value, Float32Array, GpuMatrix), {
      message: "A must be a Float32Array or GpuMatrix.",
    });
});

test("requireSameResidency: all on the host or all on the GPU, and says which", () => {
  const [A, B, C] = [gpu(2, 2), gpu(2, 2), gpu(2, 2)];
  const host = new Float32Array(4);
  try {
    assert.equal(requireSameResidency({ A, B }, "C", C), true);
    assert.equal(requireSameResidency({ A: host }, "C", host), false);
    assert.throws(() => requireSameResidency({ A, B: host }, "C", host), {
      message: "C must be a GpuMatrix when A or B is a GpuMatrix.",
    });
    assert.throws(() => requireSameResidency({ A, B: host }, "C", C), {
      message: "A and B must be GpuMatrix when C is a GpuMatrix.",
    });
    assert.throws(() => requireSameResidency({ A: host }, "C", C), {
      message: "A must be a GpuMatrix when C is a GpuMatrix.",
    });
  } finally {
    [A, B, C].forEach((x) => x.destroy());
  }
});

test("requireMatchingResidency: both or neither, one message either way", () => {
  const A = gpu(2, 2);
  const host = new Float32Array(4);
  try {
    assert.equal(requireMatchingResidency({ A, B: A }, Float32Array), true);
    for (const [a, b] of [
      [A, host],
      [host, A],
    ])
      assert.throws(
        () => requireMatchingResidency({ A: a, B: b }, Float32Array),
        {
          message: "A and B must both be GpuMatrix or both be Float32Array.",
        },
      );
  } finally {
    A.destroy();
  }
});

test("requireMatrixStorage: ld, a GpuMatrix's own ld and size, a host array's length", () => {
  // A 3×2 matrix: row-major needs ld >= 2 and (3-1)*ld + 2 elements;
  // column-major needs ld >= 3 and (2-1)*ld + 3.
  const shape = { rows: 3, cols: 2, layout: "row-major" };
  requireMatrixStorage("A", new Float32Array(2 * 4 + 2), 4, "lda", shape);
  assert.throws(
    () => requireMatrixStorage("A", new Float32Array(6), 1, "lda", shape),
    {
      message: "lda must be >= cols of A as stored.",
    },
  );
  assert.throws(
    () =>
      requireMatrixStorage("A", new Float32Array(6), 2, "lda", {
        ...shape,
        layout: "column-major",
      }),
    { message: "lda must be >= rows of A as stored." },
  );
  assert.throws(
    () => requireMatrixStorage("A", new Float32Array(9), 4, "lda", shape),
    {
      message:
        "A does not have enough elements for the given dimensions and lda.",
    },
  );
  const G = gpu(2, 2);
  try {
    assert.throws(() => requireMatrixStorage("A", G, 3, "lda", shape), {
      message: "lda must match A.lda when A is a GpuMatrix.",
    });
    assert.throws(() => requireMatrixStorage("A", G, 2, "lda", shape), {
      message: "A is too small: needs at least 3×2 (rows×cols), got 2×2.",
    });
  } finally {
    G.destroy();
  }
});

test("requireSquareStorage: ld >= the order, by the argument that sets it", () => {
  requireSquareStorage("C", new Float32Array(9), 3, "ldc", 3, "n");
  assert.throws(
    () => requireSquareStorage("C", new Float32Array(9), 2, "ldc", 3, "n"),
    {
      message: "ldc must be >= n.",
    },
  );
  assert.throws(
    () => requireSquareStorage("C", new Float32Array(8), 3, "ldc", 3, "n"),
    {
      message:
        "C does not have enough elements for the given dimensions and ldc.",
    },
  );
  const G = gpu(2, 3);
  try {
    assert.throws(() => requireSquareStorage("A", G, 4, "lda", 3, "m"), {
      message: "lda must match A.lda when A is a GpuMatrix.",
    });
    assert.throws(() => requireSquareStorage("A", G, 3, "lda", 3, "m"), {
      message: "A is too small: needs at least 3×3 (rows×cols), got 2×3.",
    });
  } finally {
    G.destroy();
  }
});
