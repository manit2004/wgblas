import { Complex32Array } from "./Complex32.mjs";
import { Complex64Array } from "./Complex64.mjs";

/**
 * Represents a Float32Array (or Float64Array) matrix stored in GPU memory,
 * row-major or column-major.
 *
 * `rows`/`cols` always describe the logical shape regardless of layout.
 * `lda` (leading dimension) is the stride between consecutive rows
 * (row-major) or columns (column-major) — must be >= `cols` (row-major) or
 * >= `rows` (column-major). When `lda` equals that minimum the matrix is
 * dense with no padding.
 *
 * @see <a href="https://github.com/manit2004/wgblas/blob/main/src/classes/GpuMatrix.mjs#L7">Source code: GpuMatrix.mjs (L7)</a>
 * @see [MDN: GPUBuffer](https://developer.mozilla.org/en-US/docs/Web/API/GPUBuffer)
 * @category Classes
 */
export declare class GpuMatrix {
  /** @internal The class's name for error messages, which survives bundling and minification (`.name` doesn't). */
  static readonly typeName: "GpuMatrix";

  private constructor();

  /** @internal */
  readonly _buf: GPUBuffer;

  /** @internal Low (f32) halves of a Float64Array-backed matrix's double-double values; null otherwise. */
  readonly _loBuf: GPUBuffer | null;

  /** The GPUDevice this matrix's buffers live on; routines refuse operands from another device. */
  readonly device: GPUDevice;

  /** Number of rows (logical shape, independent of layout). */
  readonly rows: number;

  /** Number of columns (logical shape, independent of layout). */
  readonly cols: number;

  /** Leading dimension — stride between row starts (row-major) or column starts (column-major). */
  readonly lda: number;

  /** Storage layout this matrix was created with — every routine that accepts a GpuMatrix reads this automatically. */
  readonly layout: 'row-major' | 'column-major';

  /** Typed array (or complex array) constructor used when reading data back from the GPU. */
  readonly dtype: Float32ArrayConstructor | Float64ArrayConstructor | typeof Complex32Array | typeof Complex64Array;

  /**
   * Uploads a Float32Array, Float64Array, Complex32Array, or Complex64Array
   * matrix to GPU memory, row-major or column-major. A Float64Array is split
   * into a double-double (hi, lo) f32 pair per element (WGSL has no f64
   * type) and stored across two GPU buffers internally; `read()` reassembles
   * doubles from these pairs. This gives ~48 bits of mantissa (vs. 24 for a
   * single f32) but less than true f64 precision (52 bits), so
   * round-tripped values are not always bit-exact with the original input.
   * f32's exponent range applies too: a double beyond ±3.4e38 is stored as
   * ±Infinity and one below ~1.2e-38 in magnitude as 0, so `read()` returns
   * those rather than the original value.
   * A Complex32Array is stored interleaved (`[re0, im0, re1, im1, ...]`) in
   * one buffer; a Complex64Array gets the same double-double split applied
   * independently to its real and imaginary components.
   *
   * `rows`/`cols` always describe the logical shape regardless of layout.
   * `lda` defaults to `cols` (row-major) or `rows` (column-major) — dense, no
   * padding. `data` must have at least `rows * lda` (row-major) or
   * `cols * lda` (column-major) elements.
   *
   * Omitting the device falls back to the one from the last {@link init} call
   * — the historical form, and fine for a single-GPU program. Pass a device
   * explicitly (matching every routine's own `(device, ...)` convention)
   * when driving more than one GPU at once, since a GpuMatrix is bound for
   * life to whichever device created it.
   *
   * {@includeCode ../../examples/gpumatrix-from/gpumatrix-from.js}
   *
   * **Explicit device (multi-GPU):**
   * {@includeCode ../../examples/gpumatrix-from-device/gpumatrix-from-device.js}
   *
   * @param data   - matrix data, in the order matching `layout`
   * @param rows   - number of rows
   * @param cols   - number of columns
   * @param lda    - leading dimension (default: `cols` for row-major, `rows` for column-major)
   * @param layout - storage layout (default: `'row-major'`)
   */
  static from(data: Float32Array | Float64Array | Complex32Array | Complex64Array, rows: number, cols: number, lda?: number, layout?: 'row-major' | 'column-major'): GpuMatrix;
  /**
   * @param device - GPUDevice from `init()` — the matrix is bound to this device for life
   * @param data   - matrix data, in the order matching `layout`
   * @param rows   - number of rows
   * @param cols   - number of columns
   * @param lda    - leading dimension (default: `cols` for row-major, `rows` for column-major)
   * @param layout - storage layout (default: `'row-major'`)
   */
  static from(device: GPUDevice, data: Float32Array | Float64Array | Complex32Array | Complex64Array, rows: number, cols: number, lda?: number, layout?: 'row-major' | 'column-major'): GpuMatrix;

  /**
   * Downloads the matrix from GPU memory and returns a dense array of shape
   * `rows × cols`, in the same layout and type it was created with. If `lda`
   * exceeds the dense minimum, the leading-dimension padding is stripped so
   * the returned array is always tightly packed.
   *
   * {@includeCode ../../examples/gpumatrix-read/gpumatrix-read.js}
   */
  read(): Promise<Float32Array | Float64Array | Complex32Array | Complex64Array>;

  /**
   * Destroys the underlying GPU buffer. Call when the matrix is no longer
   * needed to free GPU memory.
   *
   * {@includeCode ../../examples/gpumatrix-destroy/gpumatrix-destroy.js}
   */
  destroy(): void;
}
