/** @module devdocs/utility-functions/scale */
import { createParamsBuffer, createStorageBuffer } from "./buffer.mjs";
import { createBindGroup } from "./bindgroup.mjs";
import { getPipeline } from "./pipeline.mjs";
import { WGS } from "./constants.mjs";

// What a Level 2 routine y := alpha·op(A)·x + beta·y leaves at alpha = 0:
// y := beta·y (y := 0 at beta = 0, y not read), with A and x never read, as
// reference BLAS does. It's the reduce pass the split-K kernels already end
// with, run over no partials: their sum is 0 and alpha = 0 drops it exactly.

const F64_REDUCE = [
  "f64/dekker",
  "f64/utils/add",
  "f64/utils/multiply",
  "reduce_partials_f64",
];

function workgroupsFor(device, n) {
  return Math.min(
    Math.ceil(n / WGS),
    device.limits.maxComputeWorkgroupsPerDimension,
  );
}

/**
 * Builds a pass that sets `y[i*incy] := beta * y[i*incy]` for `i < n` (`0` at
 * `beta = 0`, without reading y): an f32 Level 2 routine's whole result at
 * `alpha = 0`.
 *
 * Returns the pass (for `runComputePasses` in `compute`) plus the buffers the
 * caller must destroy.
 * @param {GPUDevice} device
 * @param {GPUBuffer} y
 * @param {number} n - logical length of y
 * @param {number} incy
 * @param {number} beta
 * @param {string} label
 * @returns {Promise<{ buffers: GPUBuffer[], pass: object }>}
 */
export async function betaScalePass(device, y, n, incy, beta, label) {
  const pipeline = await getPipeline(device, "reduce_partials");
  // The kernel binds a partials buffer; with no partials it is never read.
  const unread = createStorageBuffer(device, 16, `${label}-unread`);
  const params = createParamsBuffer(
    device,
    [
      { value: n, type: "u32" },
      { value: 0, type: "u32" }, // no partials
      { value: incy, type: "u32" },
      { value: 0, type: "f32" }, // alpha
      { value: beta, type: "f32" },
    ],
    `${label}-params`,
  );
  const bindGroup = createBindGroup(device, pipeline.getBindGroupLayout(0), [
    unread,
    y,
    params,
  ]);
  return {
    buffers: [unread, params],
    pass: { pipeline, bindGroup, workgroups: workgroupsFor(device, n) },
  };
}

/**
 * {@link betaScalePass} for a double-double y (its hi and lo halves) and beta.
 * @param {GPUDevice} device
 * @param {GPUBuffer} yHi
 * @param {GPUBuffer} yLo
 * @param {number} n - logical length of y
 * @param {number} incy
 * @param {number} betaHi
 * @param {number} betaLo
 * @param {string} label
 * @returns {Promise<{ buffers: GPUBuffer[], pass: object }>}
 */
export async function betaScalePassF64(
  device,
  yHi,
  yLo,
  n,
  incy,
  betaHi,
  betaLo,
  label,
) {
  const pipeline = await getPipeline(device, F64_REDUCE, "reduce_partials_f64");
  const unread = createStorageBuffer(device, 16, `${label}-unread`);
  const params = createParamsBuffer(
    device,
    [
      { value: n, type: "u32" },
      { value: 0, type: "u32" }, // no partials
      { value: incy, type: "u32" },
      { value: 0, type: "f32" }, // alpha, hi
      { value: 0, type: "f32" }, // alpha, lo
      { value: betaHi, type: "f32" },
      { value: betaLo, type: "f32" },
    ],
    `${label}-params`,
  );
  const bindGroup = createBindGroup(device, pipeline.getBindGroupLayout(0), [
    unread,
    unread,
    yHi,
    yLo,
    params,
  ]);
  return {
    buffers: [unread, params],
    pass: { pipeline, bindGroup, workgroups: workgroupsFor(device, n) },
  };
}
