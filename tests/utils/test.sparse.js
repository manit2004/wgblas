// GpuSparseMatrix: CSR upload and read-back, the structure checks it makes
// once on upload, and the shape statistics it records (nnz, and the internal _maxRowNnz).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { init, cleanup } from "wgblas";
import { getPowerPreference } from "../helpers/device.js";
import { GpuSparseMatrix } from "../../src/classes/GpuSparseMatrix.mjs";
import { getDevice } from "../../src/init.mjs";

let device;
before(async () => {
  device = await init({ powerPreference: getPowerPreference() });
});
after(() => cleanup());

// The 3×4 matrix
//   [ 1 0 2 0 ]
//   [ 0 0 0 0 ]   (an empty row)
//   [ 0 3 4 5 ]
const values = [1, 2, 3, 4, 5];
const colIdx = [0, 2, 1, 2, 3];
const rowPtr = [0, 2, 2, 5];

test("GpuSparseMatrix round-trips a Float32Array CSR matrix", async () => {
  const A = GpuSparseMatrix.from(
    device,
    new Float32Array(values),
    new Uint32Array(colIdx),
    new Uint32Array(rowPtr),
    3,
    4,
  );
  assert.equal(A.format, "csr");
  assert.equal(A.rows, 3);
  assert.equal(A.cols, 4);
  assert.equal(A.nnz, 5);
  assert.equal(A._maxRowNnz, 3);
  assert.equal(A.dtype, Float32Array);
  assert.equal(A.device, device);
  const out = await A.read();
  assert.deepEqual(out.values, new Float32Array(values));
  assert.deepEqual(out.colIdx, new Uint32Array(colIdx));
  assert.deepEqual(out.rowPtr, new Uint32Array(rowPtr));
  assert.equal(out.rows, 3);
  assert.equal(out.cols, 4);
  A.destroy();
});

test("GpuSparseMatrix accepts Int32Array indices, reading them back as Uint32Array", async () => {
  const A = GpuSparseMatrix.from(
    device,
    new Float32Array(values),
    new Int32Array(colIdx),
    new Int32Array(rowPtr),
    3,
    4,
  );
  const out = await A.read();
  assert.ok(out.colIdx instanceof Uint32Array);
  assert.ok(out.rowPtr instanceof Uint32Array);
  assert.deepEqual(out.colIdx, new Uint32Array(colIdx));
  assert.deepEqual(out.rowPtr, new Uint32Array(rowPtr));
  A.destroy();
});

test("GpuSparseMatrix round-trips Float64Array values through the double-double path", async () => {
  const v = new Float64Array([Math.PI, -1 / 3, 1e-10, 12345.6789, Math.E]);
  const A = GpuSparseMatrix.from(
    device,
    v,
    new Uint32Array(colIdx),
    new Uint32Array(rowPtr),
    3,
    4,
  );
  assert.equal(A.dtype, Float64Array);
  assert.notEqual(A._loBuf, null);
  const out = await A.read();
  assert.ok(out.values instanceof Float64Array);
  // Double-double keeps ~48 bits of mantissa.
  for (let i = 0; i < v.length; i++)
    assert.ok(
      Math.abs(out.values[i] - v[i]) <= Math.abs(v[i]) * 2 ** -47,
      `values[${i}]: ${out.values[i]} vs ${v[i]}`,
    );
  A.destroy();
});

test("GpuSparseMatrix holds an all-zero matrix (nnz = 0)", async () => {
  const A = GpuSparseMatrix.from(
    device,
    new Float32Array(0),
    new Uint32Array(0),
    new Uint32Array([0, 0, 0]),
    2,
    5,
  );
  assert.equal(A.nnz, 0);
  assert.equal(A._maxRowNnz, 0);
  const out = await A.read();
  assert.equal(out.values.length, 0);
  assert.equal(out.colIdx.length, 0);
  assert.deepEqual(out.rowPtr, new Uint32Array([0, 0, 0]));
  A.destroy();
});

test("GpuSparseMatrix.from without an explicit device falls back to getDevice()", () => {
  const A = GpuSparseMatrix.from(
    new Float32Array([7]),
    new Uint32Array([0]),
    new Uint32Array([0, 1]),
    1,
    1,
  );
  assert.equal(A.device, getDevice());
  A.destroy();
});

// ── Structure checks ────────────────────────────────────────────────────────

const make = (over = {}) => {
  const a = {
    values: new Float32Array(values),
    colIdx: new Uint32Array(colIdx),
    rowPtr: new Uint32Array(rowPtr),
    rows: 3,
    cols: 4,
    ...over,
  };
  return () =>
    GpuSparseMatrix.from(device, a.values, a.colIdx, a.rowPtr, a.rows, a.cols);
};

for (const [label, over, message] of [
  [
    "values of an unsupported type",
    { values: [1, 2, 3, 4, 5] },
    /expects values as a Float32Array or Float64Array/,
  ],
  ["rows of 0", { rows: 0 }, /rows must be a positive integer/],
  ["fractional cols", { cols: 2.5 }, /cols must be a positive integer/],
  [
    "a plain-array colIdx",
    { colIdx: colIdx },
    /colIdx must be an Int32Array or Uint32Array/,
  ],
  [
    "a Float32Array rowPtr",
    { rowPtr: new Float32Array(rowPtr) },
    /rowPtr must be an Int32Array or Uint32Array/,
  ],
  [
    "a rowPtr of the wrong length",
    { rowPtr: new Uint32Array([0, 2, 5]) },
    /rowPtr must have rows \+ 1 entries/,
  ],
  [
    "a rowPtr not starting at 0",
    { rowPtr: new Uint32Array([1, 2, 2, 5]) },
    /rowPtr\[0\] must be 0/,
  ],
  [
    "values shorter than nnz",
    { values: new Float32Array(4) },
    /values and colIdx must each have rowPtr\[rows\] \(nnz\) entries/,
  ],
  [
    "a colIdx longer than nnz",
    { colIdx: new Uint32Array([0, 2, 1, 2, 3, 0]) },
    /values and colIdx must each have rowPtr\[rows\] \(nnz\) entries/,
  ],
  [
    "a decreasing rowPtr",
    // Row 0's three columns are sorted, so the first fault is row 1's end.
    {
      rowPtr: new Uint32Array([0, 3, 2, 5]),
      colIdx: new Uint32Array([0, 2, 3, 2, 3]),
    },
    /rowPtr must be non-decreasing \(rowPtr\[2\] < rowPtr\[1\]\)/,
  ],
  [
    "a column index past cols",
    { colIdx: new Uint32Array([0, 4, 1, 2, 3]) },
    /colIdx\[1\] = 4 is out of range for 4 columns/,
  ],
  [
    "a negative Int32Array column index",
    { colIdx: new Int32Array([0, -1, 1, 2, 3]) },
    /colIdx\[1\] = -1 is out of range for 4 columns/,
  ],
  [
    "unsorted columns within a row",
    { colIdx: new Uint32Array([2, 0, 1, 2, 3]) },
    /strictly increasing within each row \(row 0, colIdx\[1\]\)/,
  ],
  [
    "a duplicate column within a row",
    { colIdx: new Uint32Array([0, 2, 1, 1, 3]) },
    /sum duplicates first/,
  ],
]) {
  test(`GpuSparseMatrix.from rejects ${label}`, () => {
    assert.throws(make(over), message);
  });
}

test("GpuSparseMatrix allows the same column in different rows", () => {
  const A = GpuSparseMatrix.from(
    device,
    new Float32Array([1, 2, 3]),
    new Uint32Array([1, 1, 1]),
    new Uint32Array([0, 1, 2, 3]),
    3,
    2,
  );
  assert.equal(A._maxRowNnz, 1);
  A.destroy();
});
