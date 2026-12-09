/** @module devdocs/fuse */
// Kernel fusion for the elementwise Level 1 routines. A plan records calls
// written as usual, then runs them as few kernels as it can:
//
//   const plan = fuse(device);
//   plan.sscal(n, alpha, x, 1);        // x = alpha * x
//   plan.saxpy(n, beta, x, 1, y, 1);   // y = beta * x + y, with the scaled x
//   const { values } = await plan.run();
//   values.get(y);                     // y's result (host arrays only)
//
// Consecutive calls over the same n become one kernel (codegen.mjs): each
// vector is loaded once, the calls run on registers in order, the vectors
// written are stored once. A call starts a new kernel when n changes, when a
// vector already in the kernel comes with a different stride, or when the
// kernel would need more storage buffers than the device allows. Every
// kernel goes on one command encoder, in one submit, with one read-back per
// host array written.
//
// Host arrays are variables: passing x again means x's value so far, as the
// separate calls would see it if each result were passed on. They are
// uploaded once and not modified; run() returns their final values. A
// GpuVector is updated in place, as by the routines.
import { GpuVector } from "../classes/GpuVector.mjs";
import {
  uploadBuffer,
  createParamsBuffer,
  stageReadback,
  destroyBuffers,
} from "../util/buffer.mjs";
import { createBindGroup } from "../util/bindgroup.mjs";
import { runComputePasses, submit } from "../util/compute.mjs";
import { extractResult } from "../util/result.mjs";
import { extractTimestamp } from "../util/benchmark.mjs";
import { getPipelineForCode } from "../util/pipeline.mjs";
import { calcWorkgroups } from "../util/workgroup.mjs";
import { requireGpuDevice } from "../util/device.mjs";
import { OPS } from "./ops.mjs";
import { generate } from "./codegen.mjs";

/**
 * Starts a plan of fusable calls on `device`.
 * @param {GPUDevice} device
 * @returns {FusePlan}
 */
export function fuse(device) {
  requireGpuDevice(device);
  return new FusePlan(device);
}

export class FusePlan {
  constructor(device) {
    this.device = device;
    this._ops = [];
  }

  /** Records `x := alpha * x` (sscal's arguments, without the device). */
  sscal(n, alpha, x, incx) {
    return this._record("sscal", n, alpha, x, incx);
  }

  /** Records `y := alpha * x + y` (saxpy's arguments, without the device). */
  saxpy(n, alpha, x, incx, y, incy) {
    return this._record("saxpy", n, alpha, x, incx, y, incy);
  }

  /** Records `y := x` (scopy's arguments, without the device). */
  scopy(n, x, incx, y, incy) {
    return this._record("scopy", n, x, incx, y, incy);
  }

  /** Records `x <-> y` (sswap's arguments, without the device). */
  sswap(n, x, incx, y, incy) {
    return this._record("sswap", n, x, incx, y, incy);
  }

  /** Records the plane rotation of x and y (srot's arguments, without the device). */
  srot(n, x, incx, y, incy, c, s) {
    return this._record("srot", n, x, incx, y, incy, c, s);
  }

  /** Records the modified rotation H of x and y (srotm's arguments, without the device). */
  srotm(n, x, incx, y, incy, param) {
    return this._record("srotm", n, x, incx, y, incy, param);
  }

  // Checks a call as its routine does, then records it, unless it is one
  // the routine would return from without doing anything.
  _record(kind, ...args) {
    const op = OPS[kind].record(this.device, ...args);
    if (op === null) return this;
    const seen = new Map();
    for (const [name, [vec, inc]] of Object.entries(op.vectors)) {
      if (vec instanceof GpuVector && vec.dtype !== Float32Array)
        throw new Error(`${name} must be a Float32Array-backed GpuVector.`);
      if (seen.has(vec) && seen.get(vec) !== inc)
        throw new Error(
          `${kind}: the same vector is passed twice with different strides, which a plan can't fuse.`,
        );
      seen.set(vec, inc);
    }
    this._ops.push({ kind, ...op });
    return this;
  }

  /**
   * Runs the recorded calls. Resolves to `{ values, kernels, gpuTimeMs? }`:
   * `values` maps each host array written to its final value, `kernels` is
   * how many kernels the calls became.
   * @returns {Promise<{ values: Map<Float32Array, Float32Array>, kernels: number, gpuTimeMs?: number }>}
   */
  async run() {
    const device = this.device;
    const groups = this._groups();
    if (groups.length === 0) return { values: new Map(), kernels: 0 };

    // Host arrays: uploaded once each, read back if any kernel writes them.
    const hosts = new Map(); // host array -> { buffer, written }
    for (const g of groups)
      for (const [i, slot] of g.slots.entries())
        if (!(slot.vec instanceof GpuVector)) {
          const entry = hosts.get(slot.vec) ?? { buffer: null, written: false };
          entry.written ||= g.written[i];
          hosts.set(slot.vec, entry);
        }

    const paramsBuffers = [];
    try {
      for (const [vec, entry] of hosts)
        entry.buffer = uploadBuffer(device, vec, "fuse-vector", entry.written);
      const bufferOf = (vec) =>
        vec instanceof GpuVector ? vec._buf : hosts.get(vec).buffer;

      const passes = [];
      for (const g of groups) {
        const pipeline = await getPipelineForCode(device, g.key, g.code);
        const params = createParamsBuffer(
          device,
          [
            { value: g.n, type: "u32" },
            ...g.slots.map((s) => ({ value: s.inc, type: "u32" })),
            ...g.scalars.map((v) => ({ value: v, type: "f32" })),
          ],
          "fuse-params",
        );
        paramsBuffers.push(params);
        passes.push({
          pipeline,
          bindGroup: createBindGroup(device, pipeline.getBindGroupLayout(0), [
            ...g.slots.map((s) => bufferOf(s.vec)),
            params,
          ]),
          // Grid-stride loop: clamping the dispatch only costs parallelism.
          workgroups: calcWorkgroups(device, g.n),
        });
      }

      const { commandEncoder, ts } = runComputePasses(device, passes);
      const reads = [...hosts]
        .filter(([, e]) => e.written)
        .map(([vec, e]) => [
          vec,
          stageReadback(device, commandEncoder, e.buffer),
        ]);
      submit(device, commandEncoder);

      const gpuTimeMs = await extractTimestamp(ts);
      const values = new Map(
        await Promise.all(
          reads.map(async ([vec, rb]) => [
            vec,
            await extractResult(rb, Float32Array),
          ]),
        ),
      );
      const out = { values, kernels: passes.length };
      if (gpuTimeMs !== undefined) out.gpuTimeMs = gpuTimeMs;
      return out;
    } finally {
      for (const entry of hosts.values())
        if (entry.buffer) destroyBuffers(entry.buffer);
      destroyBuffers(...paramsBuffers);
    }
  }

  // Splits the recorded calls into kernels, each with its vectors (slots),
  // generated code and scalars.
  _groups() {
    const maxSlots = this.device.limits.maxStorageBuffersPerShaderStage;
    const groups = [];
    let cur = null;
    const fits = (op) => {
      if (!cur || cur.n !== op.n) return false;
      const fresh = new Set();
      for (const [vec, inc] of Object.values(op.vectors)) {
        const slot = cur.slotIndex.get(vec);
        if (slot === undefined) fresh.add(vec);
        else if (cur.slots[slot].inc !== inc) return false;
      }
      return cur.slots.length + fresh.size <= maxSlots;
    };
    for (const op of this._ops) {
      if (!fits(op)) {
        cur = { n: op.n, slots: [], slotIndex: new Map(), ops: [] };
        groups.push(cur);
      }
      const slotOf = {};
      for (const [name, [vec, inc]] of Object.entries(op.vectors)) {
        if (!cur.slotIndex.has(vec)) {
          cur.slotIndex.set(vec, cur.slots.length);
          cur.slots.push({ vec, inc });
        }
        slotOf[name] = cur.slotIndex.get(vec);
      }
      cur.ops.push({ kind: op.kind, slotOf, scalars: op.scalars });
    }
    return groups.map((g) => ({ ...g, ...generate(g) }));
  }
}
