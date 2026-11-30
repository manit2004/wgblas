/** @module devdocs/utility-functions/result */

import { releaseReadback, pairSplitOf } from "./buffer.mjs";

/**
 * Maps `readBuffer` for CPU access, copies its contents into a new typed array, then unmaps.
 * The `.slice()` is required — `getMappedRange()` returns a view into the mapped GPU memory
 * which becomes invalid after `unmap()`, so we copy it out before unmapping.
 * The buffer then goes back to its device's readback pool (see `stageReadback`)
 * — only after a clean unmap; if mapping fails it is destroyed instead.
 * @param {GPUBuffer} readBuffer - a `MAP_READ` buffer produced by `stageReadback`
 * @template {Float32ArrayConstructor | Uint32ArrayConstructor} [T=Float32ArrayConstructor]
 * @param {T} [readbackType=Float32Array] - typed array constructor for the result
 * @returns {Promise<InstanceType<T>>}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/GPUBuffer/mapAsync GPUBuffer.mapAsync()}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/GPUBuffer/getMappedRange GPUBuffer.getMappedRange()}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/GPUBuffer/unmap GPUBuffer.unmap()}
 */
export async function extractResult(
  readBuffer,
  readbackType = /** @type {T} */ (Float32Array),
) {
  let unmapped = false;
  try {
    await readBuffer.mapAsync(GPUMapMode.READ);
    const result = new readbackType(readBuffer.getMappedRange().slice());
    readBuffer.unmap();
    unmapped = true;
    return /** @type {InstanceType<T>} */ (result);
  } finally {
    if (unmapped) releaseReadback(readBuffer);
    else readBuffer.destroy();
  }
}

/**
 * {@link extractResult} for a buffer from `stageReadbackPair`: maps it once
 * and returns its two halves as `Float32Array`s (a double-double result's hi
 * and lo), then returns it to the readback pool.
 * @param {GPUBuffer} readBuffer - from `stageReadbackPair`
 * @returns {Promise<{ hi: Float32Array, lo: Float32Array }>}
 */
export async function extractResultPair(readBuffer) {
  const split = pairSplitOf(readBuffer);
  let unmapped = false;
  try {
    await readBuffer.mapAsync(GPUMapMode.READ);
    const range = readBuffer.getMappedRange();
    const hi = new Float32Array(range.slice(0, split));
    const lo = new Float32Array(range.slice(split));
    readBuffer.unmap();
    unmapped = true;
    return { hi, lo };
  } finally {
    if (unmapped) releaseReadback(readBuffer);
    else readBuffer.destroy();
  }
}
