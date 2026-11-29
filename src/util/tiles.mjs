/** @module devdocs/utility-functions/tiles */
// Which sgemm kernel a device should run: sgemm_large (64×64 tiles, 8×4
// outputs per thread) or sgemm_small (32×32, 2×2). sgemm and every routine
// built on its kernels (sgemmtr, ssyrk, ssyr2k, ssymm, strmm, strsm) decide
// here.
//
// The large tile wins on most GPUs once the problem is big enough, but its
// per-thread registers can spill where a compiler gives each thread fewer —
// on an Intel Iris Xe under Mesa it ran 13× slower than the small tile. Which
// GPUs and drivers spill can't be told from the adapter's name or its power
// preference, so each device measures both kernels once and keeps the
// faster.
import { getPipeline } from "./pipeline.mjs";
import {
  createParamsBuffer,
  createStorageBuffer,
  destroyBuffers,
  vec4ViewBinding,
} from "./buffer.mjs";
import { createBindGroup } from "./bindgroup.mjs";
import {
  BM_LARGE,
  BN_LARGE,
  BM_SMALL,
  BN_SMALL,
  LARGE_TILE_WORKGROUP_THRESHOLD,
} from "./constants.mjs";

// The measurement: a PROBE_N-square multiply, ROUNDS rounds alternating the
// two kernels (so a GPU still raising its clock doesn't favour either),
// DISPATCHES per timed submission (so submission overhead doesn't swamp a
// fast GPU's sub-millisecond kernel), each kernel's fastest round kept.
const PROBE_N = 512;
const ROUNDS = 3;
const DISPATCHES = 4;

// GPUDevice → Promise<boolean>: whether sgemm_large beat sgemm_small there.
const _largeTileWins = new WeakMap();

/**
 * Whether an m×n output is big enough for large tiles to fill the GPU: a
 * grid of at least `LARGE_TILE_WORKGROUP_THRESHOLD` 64×64 workgroups.
 * @param {number} m - rows of the output
 * @param {number} n - columns of the output
 * @returns {boolean}
 */
export function largeTileGridFits(m, n) {
  return (
    Math.ceil(n / BN_LARGE) * Math.ceil(m / BM_LARGE) >=
    LARGE_TILE_WORKGROUP_THRESHOLD
  );
}

// Times both kernels on `device`; resolves to whether sgemm_large was faster.
async function measure(device) {
  const [large, small] = await Promise.all([
    getPipeline(device, "sgemm_large"),
    getPipeline(device, "sgemm_small"),
  ]);
  const bytes = PROBE_N * PROBE_N * 4;
  const A = createStorageBuffer(device, bytes, "tiles-probe-A");
  const B = createStorageBuffer(device, bytes, "tiles-probe-B");
  const C = createStorageBuffer(device, bytes, "tiles-probe-C");
  const n = PROBE_N;
  const params = createParamsBuffer(
    device,
    [
      { value: n, type: "u32" }, // m
      { value: n, type: "u32" }, // n
      { value: n, type: "u32" }, // k
      { value: 1, type: "f32" }, // alpha
      { value: 0, type: "f32" }, // beta
      { value: n, type: "u32" }, // lda
      { value: n, type: "u32" }, // ldb
      { value: n, type: "u32" }, // ldc
      { value: 0, type: "u32" }, // transA
      { value: 0, type: "u32" }, // transB
      { value: 1, type: "u32" }, // useVecA: n % 4 == 0, as most calls
      { value: 1, type: "u32" }, // useVecB
      { value: 0, type: "u32" }, // uplo: full C
      { value: 0, type: "u32" }, // offA
      { value: 0, type: "u32" }, // offB
      { value: 0, type: "u32" }, // offC
      { value: 0, type: "u32" }, // kTri: dense
    ],
    "tiles-probe-params",
  );
  try {
    const resources = [
      A,
      vec4ViewBinding(device, A),
      B,
      vec4ViewBinding(device, B),
      C,
      params,
    ];
    const kernels = [
      [large, Math.ceil(n / BN_LARGE), Math.ceil(n / BM_LARGE)],
      [small, Math.ceil(n / BN_SMALL), Math.ceil(n / BM_SMALL)],
    ].map(([pipeline, x, y]) => ({
      pipeline,
      x,
      y,
      bindGroup: createBindGroup(
        device,
        pipeline.getBindGroupLayout(0),
        resources,
      ),
    }));
    const time = async ({ pipeline, bindGroup, x, y }) => {
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginComputePass();
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindGroup);
      for (let i = 0; i < DISPATCHES; i++) pass.dispatchWorkgroups(x, y);
      pass.end();
      const start = performance.now();
      device.queue.submit([encoder.finish()]);
      await device.queue.onSubmittedWorkDone();
      return performance.now() - start;
    };
    for (const k of kernels) await time(k); // warm-up
    const best = [Infinity, Infinity];
    for (let r = 0; r < ROUNDS; r++)
      for (const [i, k] of kernels.entries())
        best[i] = Math.min(best[i], await time(k));
    return best[0] <= best[1];
  } finally {
    destroyBuffers(A, B, C, params);
  }
}

/**
 * Whether `sgemm_large` beats `sgemm_small` on `device`, measured the first
 * time it's asked (two short multiplies, a few milliseconds on a GPU where
 * the large tile fits, more where it spills) and remembered for the device
 * from then on. Concurrent first calls share the one measurement. If the
 * measurement fails, the large tile is assumed to win, as before measuring.
 * @param {GPUDevice} device
 * @returns {Promise<boolean>}
 */
export function largeTileWins(device) {
  let result = _largeTileWins.get(device);
  if (!result) {
    result = measure(device).catch(() => true);
    _largeTileWins.set(device, result);
  }
  return result;
}

/**
 * Whether an sgemm-shaped dispatch with an m×n output should use
 * `sgemm_large`: the grid must be big enough ({@link largeTileGridFits}) and
 * the large tile must have won on this device ({@link largeTileWins}).
 * Outputs too small for large tiles never trigger the measurement.
 * @param {GPUDevice} device
 * @param {number} m - rows of the output
 * @param {number} n - columns of the output
 * @returns {Promise<boolean>}
 */
export async function prefersLargeTile(device, m, n) {
  return largeTileGridFits(m, n) && (await largeTileWins(device));
}
