import { init, cleanup, gpuName } from "wgblas";
import { dgemm } from "wgblas/dgemm";

const dGpu = await init({ powerPreference: "high-performance" });
const iGpu = await init({ powerPreference: "low-power" });

// Two independent products, C = A*B, one per GPU, both running at once:
// each call takes the device to run on, and Promise.all waits for both.
const n = 2;
const multiply = (device, A, B) =>
  dgemm(
    device,
    "no-transpose",
    "no-transpose",
    n,
    n,
    n,
    1,
    A,
    n,
    B,
    n,
    0,
    new Float64Array(n * n),
    n,
  );

const A1 = new Float64Array([1, 2, 3, 4]);
const B1 = new Float64Array([5, 6, 7, 8]);
const A2 = new Float64Array([2, 0, 0, 2]);
const B2 = new Float64Array([1, 1, 1, 1]);

const [onD, onI] = await Promise.all([
  multiply(dGpu, A1, B1),
  multiply(iGpu, A2, B2),
]);

console.log(gpuName(dGpu).description, "computed", onD.C); // [19, 22, 43, 50]
console.log(gpuName(iGpu).description, "computed", onI.C); // [2, 2, 2, 2]

if (typeof process !== "undefined") cleanup(); // releases both
