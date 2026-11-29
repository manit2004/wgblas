import { Complex32Array } from "./Complex32.mjs";
import { Complex64Array } from "./Complex64.mjs";

/**
 * Represents a Float32Array stored in GPU memory.
 *
 * @see <a href="https://github.com/manit2004/wgblas/blob/main/src/classes/GpuVector.mjs#L7">Source code: GpuVector.mjs (L7)</a>
 * @see [MDN: GPUBuffer](https://developer.mozilla.org/en-US/docs/Web/API/GPUBuffer)
 * @category Classes
 */
export declare class GpuVector {
  /** @internal The class's name for error messages, which survives bundling and minification (`.name` doesn't). */
  static readonly typeName: "GpuVector";

  /** @internal */
  readonly _buf: GPUBuffer;

  /** @internal Low (f32) halves of a Float64Array-backed vector's double-double values; null otherwise. */
  readonly _loBuf: GPUBuffer | null;

  /** The GPUDevice this vector's buffers live on; routines refuse operands from another device. */
  readonly device: GPUDevice;

  /** Number of elements in the vector. */
  readonly length: number;

  /** Typed array (or complex array) constructor used when reading data back from the GPU. */
  readonly dtype: Float32ArrayConstructor | Float64ArrayConstructor | typeof Complex32Array | typeof Complex64Array;

  /**
   * Uploads a Float32Array, Float64Array, Complex32Array, or Complex64Array
   * to GPU memory. A Float64Array is split into a double-double (hi, lo) f32
   * pair per element (WGSL has no f64 type) and stored across two GPU
   * buffers internally; `read()` reassembles doubles from these pairs. This
   * gives ~48 bits of mantissa (vs. 24 for a single f32) but less than true
   * f64 precision (52 bits), so round-tripped values are not always
   * bit-exact with the original input.
   * f32's exponent range applies too: a double beyond ±3.4e38 is stored as
   * ±Infinity and one below ~1.2e-38 in magnitude as 0, so `read()` returns
   * those rather than the original value. A Complex32Array is stored
   * interleaved (`[re0, im0, re1, im1, ...]`) in one buffer; a
   * Complex64Array gets the same double-double split applied independently
   * to its real and imaginary components, interleaved per (hi, lo) channel.
   *
   * Omitting the device falls back to the one from the last {@link init} call
   * — the historical form, and fine for a single-GPU program. Pass a device
   * explicitly (matching every routine's own `(device, ...)` convention)
   * when driving more than one GPU at once, since a GpuVector is bound for
   * life to whichever device created it.
   *
   * @param data - input vector data
   * @returns GpuVector backed by a GPU buffer
   *
   * {@includeCode ../../examples/gpuvector-from/gpuvector-from.js}
   *
   * **Explicit device (multi-GPU):**
   * {@includeCode ../../examples/gpuvector-from-device/gpuvector-from-device.js}
   */
  static from(data: Float32Array | Float64Array | Complex32Array | Complex64Array): GpuVector;
  /**
   * @param device - GPUDevice from `init()` — the vector is bound to this device for life
   * @param data - input vector data
   * @returns GpuVector backed by a GPU buffer
   */
  static from(device: GPUDevice, data: Float32Array | Float64Array | Complex32Array | Complex64Array): GpuVector;

  /**
   * Reads the vector data back from GPU memory.
   *
   * @returns vector data in the same shape it was created from — a
   * Float32Array, Float64Array, Complex32Array, or Complex64Array
   *
   * {@includeCode ../../examples/gpuvector-read/gpuvector-read.js}
   */
  read(): Promise<Float32Array | Float64Array | Complex32Array | Complex64Array>;

  /**
   * Destroys the underlying GPU buffer. Call when the vector is no longer needed
   * to free GPU memory — especially important in long-running programs.
   *
   * {@includeCode ../../examples/gpuvector-destroy/gpuvector-destroy.js}
   */
  destroy(): void;
}
