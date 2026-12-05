/**
 * A sparse matrix in CSR (compressed sparse row) form, stored in GPU memory.
 *
 * Row `i`'s nonzeros are `values[rowPtr[i] .. rowPtr[i+1])`, at columns
 * `colIdx[rowPtr[i] .. rowPtr[i+1])` — the same three arrays, in the same
 * order, as SciPy's `csr_matrix((data, indices, indptr), shape)`.
 *
 * The structure is checked once, on upload: `rowPtr` runs from 0 to `nnz`
 * without decreasing, every column index is in range, and column indices are
 * strictly increasing within each row (sorted, no duplicates — sum duplicate
 * entries before uploading). Indices are stored as `u32` (WGSL has no 64-bit
 * integers).
 *
 * @see <a href="https://github.com/manit2004/wgblas/blob/main/src/classes/GpuSparseMatrix.mjs">Source code: GpuSparseMatrix.mjs</a>
 * @see [MDN: GPUBuffer](https://developer.mozilla.org/en-US/docs/Web/API/GPUBuffer)
 * @category Classes
 */
export declare class GpuSparseMatrix {
  /** @internal The class's name for error messages, which survives bundling and minification (`.name` doesn't). */
  static readonly typeName: "GpuSparseMatrix";

  private constructor();

  /** @internal The nonzero values (the hi halves for Float64Array values). */
  readonly _buf: GPUBuffer;

  /** @internal Low (f32) halves of Float64Array values' double-double pairs; null otherwise. */
  readonly _loBuf: GPUBuffer | null;

  /** @internal Column index of each nonzero, u32. */
  readonly _colIdxBuf: GPUBuffer;

  /** @internal Where each row starts in values/colIdx (rows + 1 entries), u32. */
  readonly _rowPtrBuf: GPUBuffer;

  /** The GPUDevice this matrix's buffers live on; routines refuse operands from another device. */
  readonly device: GPUDevice;

  /** Storage format: compressed sparse row. */
  readonly format: 'csr';

  /** Number of rows. */
  readonly rows: number;

  /** Number of columns. */
  readonly cols: number;

  /** Number of stored nonzeros (`rowPtr[rows]`). */
  readonly nnz: number;

  /** @internal The most nonzeros in any one row, recorded on upload for SpMV kernel choice. */
  readonly _maxRowNnz: number;

  /** Typed array constructor of the values, used when reading them back. */
  readonly dtype: Float32ArrayConstructor | Float64ArrayConstructor;

  /**
   * Uploads a CSR matrix to GPU memory.
   *
   * A Float64Array of values is split into a double-double (hi, lo) f32 pair
   * per element (WGSL has no f64 type), as {@link GpuMatrix} does: ~48 bits of
   * mantissa and f32's exponent range, so values are not always bit-exact
   * after a round trip.
   *
   * Omitting the device falls back to the one from the last {@link init} call.
   * Pass it explicitly when driving more than one GPU: the matrix is bound to
   * the device that created it.
   *
   * @param values - the nonzeros, row by row
   * @param colIdx - the column index of each nonzero (Int32Array or Uint32Array)
   * @param rowPtr - `rows + 1` offsets: row `i` is `values[rowPtr[i] .. rowPtr[i+1])`
   * @param rows   - number of rows
   * @param cols   - number of columns
   */
  static from(values: Float32Array | Float64Array, colIdx: Int32Array | Uint32Array, rowPtr: Int32Array | Uint32Array, rows: number, cols: number): GpuSparseMatrix;
  /**
   * @param device - GPUDevice from `init()` — the matrix is bound to this device for life
   * @param values - the nonzeros, row by row
   * @param colIdx - the column index of each nonzero (Int32Array or Uint32Array)
   * @param rowPtr - `rows + 1` offsets: row `i` is `values[rowPtr[i] .. rowPtr[i+1])`
   * @param rows   - number of rows
   * @param cols   - number of columns
   */
  static from(device: GPUDevice, values: Float32Array | Float64Array, colIdx: Int32Array | Uint32Array, rowPtr: Int32Array | Uint32Array, rows: number, cols: number): GpuSparseMatrix;

  /**
   * Downloads the matrix and returns its CSR arrays: `values` in the type it
   * was created with, `colIdx` and `rowPtr` as Uint32Array.
   */
  read(): Promise<{
    values: Float32Array | Float64Array;
    colIdx: Uint32Array;
    rowPtr: Uint32Array;
    rows: number;
    cols: number;
  }>;

  /** @internal The stored arrays exactly (values as raw hi/lo halves, not merged), trimmed to nnz. */
  _readRaw(): Promise<{
    hi: Float32Array;
    lo: Float32Array | null;
    colIdx: Uint32Array;
    rowPtr: Uint32Array;
  }>;

  /** @internal This matrix's transpose as a cols × rows GpuSparseMatrix, built on first use and cached; destroy() frees it. */
  _transposed(): Promise<GpuSparseMatrix>;

  /** @internal Threads per row for the csrmv kernels: the mean row length rounded up to a power of two, 1 to 64. */
  _threadsPerRow(): number;

  /**
   * Destroys the underlying GPU buffers, and the cached transpose if one was
   * built. Call when the matrix is no longer needed to free GPU memory.
   */
  destroy(): void;
}
