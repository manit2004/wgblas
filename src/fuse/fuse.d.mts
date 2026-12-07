import { GpuVector } from "../classes/GpuVector.mjs";

/** A vector a plan can use: a host array, or one already on the GPU. */
type Vec = Float32Array | GpuVector;

/**
 * Starts a plan: calls to sscal, saxpy, scopy, sswap, srot and srotm, recorded with
 * the routines' own arguments (less the device) and run together by
 * {@link FusePlan.run}. Consecutive calls over the same `n` become one
 * kernel, which loads each vector once, does every call on it in order, and
 * stores the vectors written once. All kernels go to the GPU in one submit.
 *
 * ```js
 * const plan = fuse(device)
 *   .sscal(n, 2, x, 1)          // x = 2x
 *   .saxpy(n, 3, x, 1, y, 1);   // y = 3x + y, with the new x
 * const { values, kernels } = await plan.run();
 * values.get(y);  // y's result; kernels === 1
 * ```
 *
 * A host array passed again means its value so far: the plan computes what
 * the separate calls would if each result were passed to the next. The
 * arrays themselves are not modified. A {@link GpuVector} is updated in
 * place.
 *
 * Results match the separate calls to rounding, not always bit for bit. In
 * one kernel the GPU's compiler sees across calls and may round differently:
 * after `scopy(x -> y)`, srot's `c*x + s*y` may become `(c + s)*x`.
 *
 * Each call is checked as its routine checks it, when it is recorded. A call
 * the routine would return from without doing anything (`n <= 0`, sscal with
 * `alpha = 1`, saxpy with `alpha = 0`, srotm with flag `-2`) is dropped.
 *
 * @param device - GPUDevice from `init()`
 * @see <a href="https://github.com/manit2004/wgblas/blob/main/src/fuse/fuse.mjs">Source code: fuse.mjs</a>
 * @category Kernel fusion
 */
export declare function fuse(device: GPUDevice): FusePlan;

/**
 * Calls recorded by {@link fuse}, run by {@link FusePlan.run}. Each method
 * takes its routine's arguments without the device and returns the plan, so
 * calls chain.
 * @category Kernel fusion
 */
export declare class FusePlan {
  readonly device: GPUDevice;

  /** Records {@link sscal}: `x := alpha * x`. */
  sscal(n: number, alpha: number, x: Vec, incx: number): this;

  /** Records {@link saxpy}: `y := alpha * x + y`. */
  saxpy(
    n: number,
    alpha: number,
    x: Vec,
    incx: number,
    y: Vec,
    incy: number,
  ): this;

  /** Records {@link scopy}: `y := x`. */
  scopy(n: number, x: Vec, incx: number, y: Vec, incy: number): this;

  /** Records {@link sswap}: `x <-> y`. */
  sswap(n: number, x: Vec, incx: number, y: Vec, incy: number): this;

  /** Records {@link srot}: `x := c x + s y`, `y := -s x + c y`. */
  srot(
    n: number,
    x: Vec,
    incx: number,
    y: Vec,
    incy: number,
    c: number,
    s: number,
  ): this;

  /**
   * Records {@link srotm}: `[x; y] := H [x; y]`, H from
   * `param = [flag, h11, h21, h12, h22]`. param is read when the call is
   * recorded: changing it afterwards doesn't change the call.
   */
  srotm(
    n: number,
    x: Vec,
    incx: number,
    y: Vec,
    incy: number,
    param: Float32Array,
  ): this;

  /**
   * Runs the recorded calls.
   *
   * - `values`: each host array written, mapped to its final value
   * - `kernels`: how many kernels the calls became
   * - `gpuTimeMs`: GPU time of all of them, in benchmark mode
   *
   * A new kernel starts where `n` changes, where a vector already in the
   * kernel comes with another stride, or where the kernel would bind more
   * storage buffers than `device.limits.maxStorageBuffersPerShaderStage`.
   * Each kernel shape compiles once per device.
   */
  run(): Promise<{
    values: Map<Float32Array, Float32Array>;
    kernels: number;
    gpuTimeMs?: number;
  }>;
}
