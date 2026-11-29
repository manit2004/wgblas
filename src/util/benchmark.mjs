/** @module devdocs/utility-functions/benchmark */
import { isBenchmarkEnabled } from "../init.mjs";

/**
 * Returns the `requestDevice` descriptor to pass to `adapter.requestDevice()`.
 * Includes `requiredFeatures: ["timestamp-query"]` when benchmark is enabled and supported;
 * returns an empty descriptor otherwise so the device is still created without benchmark support.
 * @param {GPUAdapter} adapter
 * @param {boolean} enabled
 * @returns {{ requiredFeatures?: string[] }}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/GPUSupportedFeatures GPUSupportedFeatures.has()} (`timestamp-query`)
 * @see {@link https://developer.chrome.com/blog/new-in-webgpu-121 Chrome 121 — timestamp queries}
 */
export function benchmarkMode(adapter, enabled) {
  if (!enabled) return {};
  if (adapter.features.has("timestamp-query"))
    return { requiredFeatures: ["timestamp-query"] };
  console.warn(
    "timestamp-query not supported on this device — benchmark mode disabled.",
  );
  return {};
}

// Timestamp kits: a two-slot query set, the buffer it resolves into and a
// CPU-readable copy of that, reused per device. Creating them took ~400 µs
// per timed call (GTX 1650 and Iris Xe, mostly the MAP_READ buffer), more
// than a small routine's whole call. A kit leaves its pool in beginTimestamp
// and goes back once extractTimestamp has read it, so no two calls ever
// share one; a call that fails before reading simply drops its kit.
const KIT_POOL_MAX = 8;
const _kitPools = new Map(); // GPUDevice → kit[]
const _kits = new WeakMap(); // GPUQuerySet → its kit

function createKit(device) {
  const kit = {
    device,
    querySet: device.createQuerySet({ type: "timestamp", count: 2 }),
    // QUERY_RESOLVE and MAP_READ cannot be combined — two buffers are required.
    resolveBuffer: device.createBuffer({
      label: "timestamp-resolve",
      size: 16, // 2 × BigInt64 (8 bytes each)
      usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
    }),
    readBuffer: device.createBuffer({
      label: "timestamp-readback",
      size: 16,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    }),
  };
  _kits.set(kit.querySet, kit);
  return kit;
}

function destroyKit(kit) {
  kit.querySet.destroy();
  kit.resolveBuffer.destroy();
  kit.readBuffer.destroy();
}

function releaseKit(kit) {
  const pool = _kitPools.get(kit.device) ?? [];
  if (pool.length >= KIT_POOL_MAX) return destroyKit(kit);
  pool.push(kit);
  _kitPools.set(kit.device, pool);
}

/**
 * Destroys the pooled timestamp kits of `device`, or of every device when it
 * is omitted. `cleanup()` calls it before destroying devices.
 * @param {GPUDevice} [device]
 */
export function clearTimestampPool(device) {
  const devices = device === undefined ? [..._kitPools.keys()] : [device];
  for (const d of devices) {
    (_kitPools.get(d) ?? []).forEach(destroyKit);
    _kitPools.delete(d);
  }
}

/**
 * A two-slot timestamp `GPUQuerySet` (from this device's pool) and a
 * `passDescriptor` to pass to `beginComputePass`. Index 0 = beginning of
 * pass, index 1 = end of pass. Returns nulls if benchmark mode is off.
 * @returns {{ querySet: GPUQuerySet|null, passDescriptor: object|undefined }}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/GPUQuerySet GPUQuerySet}
 * @see {@link https://developer.chrome.com/blog/new-in-webgpu-121 Chrome 121 — timestamp queries (querySet + timestampWrites pattern, quantization caveat)}
 */
export function beginTimestamp(device) {
  if (!isBenchmarkEnabled(device))
    return { querySet: null, passDescriptor: undefined };
  const { querySet } = _kitPools.get(device)?.pop() ?? createKit(device);
  const passDescriptor = {
    timestampWrites: {
      querySet,
      beginningOfPassWriteIndex: 0,
      endOfPassWriteIndex: 1,
    },
  };
  return { querySet, passDescriptor };
}

/**
 * Encodes commands to resolve the two timestamp slots into a CPU-readable buffer.
 * Timestamps are stored as 64-bit unsigned integers (nanoseconds); `extractTimestamp`
 * reads them back. Returns `null` if `querySet` is null (benchmark mode off).
 * @param {GPUDevice} device
 * @param {GPUCommandEncoder} commandEncoder
 * @param {GPUQuerySet|null} querySet - from {@link beginTimestamp}
 * @returns {object|null} the handle to pass to `extractTimestamp`
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/GPUCommandEncoder/resolveQuerySet GPUCommandEncoder.resolveQuerySet()}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/GPUCommandEncoder/copyBufferToBuffer GPUCommandEncoder.copyBufferToBuffer()}
 */
export function resolveTimestamp(device, commandEncoder, querySet) {
  if (!querySet) return null;
  const kit = _kits.get(querySet);
  commandEncoder.resolveQuerySet(querySet, 0, 2, kit.resolveBuffer, 0);
  commandEncoder.copyBufferToBuffer(
    kit.resolveBuffer,
    0,
    kit.readBuffer,
    0,
    16,
  );
  return kit;
}

/**
 * Maps the readback buffer, computes `timestamps[1] - timestamps[0]`
 * (nanoseconds) and converts to milliseconds, then returns the kit to its
 * device's pool. Returns `undefined` if `ts` is null (benchmark mode off).
 * @param {object|null} ts - from {@link resolveTimestamp}
 * @returns {Promise<number|undefined>} elapsed GPU time in ms
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/GPUBuffer/mapAsync GPUBuffer.mapAsync()}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/GPUBuffer/getMappedRange GPUBuffer.getMappedRange()}
 */
export async function extractTimestamp(ts) {
  if (!ts) return undefined;
  let timestamps;
  try {
    await ts.readBuffer.mapAsync(GPUMapMode.READ);
    timestamps = new BigInt64Array(ts.readBuffer.getMappedRange().slice());
    ts.readBuffer.unmap();
  } catch (err) {
    destroyKit(ts);
    throw err;
  }
  releaseKit(ts);
  return Math.max(0, Number(timestamps[1] - timestamps[0])) / 1e6;
}
