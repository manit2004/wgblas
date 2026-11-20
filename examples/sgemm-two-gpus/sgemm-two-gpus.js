import { init, cleanup } from "wgblas";
import { sgemm } from "wgblas/sgemm";

const gpu1 = await init({ powerPreference: "high-performance" });
const gpu2 = await init({ powerPreference: "low-power" });

// One C = A*B split by rows: each GPU multiplies its half of A's rows by B,
// both at once, and the two halves of C are stacked back together.
const m = 4,
  n = 2,
  k = 3;
const A = new Float32Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]); // 4x3
const B = new Float32Array([1, 0, 0, 1, 1, 1]); // 3x2

const half = m / 2;
const multiply = (device, rows) =>
  sgemm(
    device,
    "no-transpose",
    "no-transpose",
    half,
    n,
    k,
    1,
    rows,
    k,
    B,
    n,
    0,
    new Float32Array(half * n),
    n,
  );

const [top, bottom] = await Promise.all([
  multiply(gpu1, A.subarray(0, half * k)), // rows 0-1
  multiply(gpu2, A.subarray(half * k)), // rows 2-3
]);

const C = new Float32Array(m * n);
C.set(top.C, 0);
C.set(bottom.C, half * n);
console.log("C = A*B =", C); // [4, 5, 10, 11, 16, 17, 22, 23]

if (typeof process !== "undefined") cleanup(); // releases both
