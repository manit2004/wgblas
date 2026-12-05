import { GpuVector } from "../classes/GpuVector.mjs";
import { GpuSparseMatrix } from "../classes/GpuSparseMatrix.mjs";

/**
 * Performs the sparse matrix-vector operation $$y \leftarrow \alpha \mathrm{op}(A) x + \beta y$$
 * where A is a sparse matrix in CSR form (a {@link GpuSparseMatrix} of Float64Array values), in double precision
 * emulated with double-double (hi, lo) f32 pairs, as WGSL has no f64 type:
 * ~48 bits of mantissa and f32's exponent range.
 *
 * - `trans='no-transpose'`: op(A) = A,   x has `A.cols` entries, y has `A.rows`
 * - `trans='transpose'`:    op(A) = Aᵀ,  x has `A.rows` entries, y has `A.cols`
 *
 * Only A's stored entries are used: an Infinity or NaN in x reaches an entry
 * of y only if that row of op(A) stores an entry in its column. The first
 * `'transpose'` call builds A's transpose and caches it on A (A's GPU memory
 * doubles); `A.destroy()` frees it.
 *
 * @param device - GPUDevice from `init()`
 * @param trans  - `'no-transpose'` for A, `'transpose'` for Aᵀ
 * @param alpha  - scalar multiplier for op(A)·x
 * @param A      - the sparse matrix, from `GpuSparseMatrix.from` with Float64Array values
 * @param x      - Float64Array input vector
 * @param incx   - stride for x (a positive integer)
 * @param beta   - scalar multiplier for y; 0 means y is written, not read
 * @param y      - Float64Array input/output vector
 * @param incy   - stride for y (a positive integer)
 * @see <a href="https://github.com/manit2004/wgblas/blob/main/src/dcsrmv/dcsrmv.mjs">Source code: dcsrmv.mjs</a>
 * @category Sparse BLAS
 */
export declare function dcsrmv(
  device: GPUDevice,
  trans: 'no-transpose' | 'transpose',
  alpha: number,
  A: GpuSparseMatrix,
  x: Float64Array,
  incx: number,
  beta: number,
  y: Float64Array,
  incy: number,
): Promise<{ y: Float64Array; gpuTimeMs?: number }>;

/**
 * Performs the sparse matrix-vector operation $$y \leftarrow \alpha \mathrm{op}(A) x + \beta y$$
 *
 * x and y are kept resident on the GPU, as {@link GpuVector}s of Float64Array
 * values; y is updated in place, and nothing is read back.
 *
 * @param device - GPUDevice from `init()`
 * @param trans  - `'no-transpose'` for A, `'transpose'` for Aᵀ
 * @param alpha  - scalar multiplier for op(A)·x
 * @param A      - the sparse matrix, from `GpuSparseMatrix.from` with Float64Array values
 * @param x      - GpuVector input vector
 * @param incx   - stride for x (a positive integer)
 * @param beta   - scalar multiplier for y; 0 means y is written, not read
 * @param y      - GpuVector input/output vector, updated in place
 * @param incy   - stride for y (a positive integer)
 * @category Sparse BLAS
 */
export declare function dcsrmv(
  device: GPUDevice,
  trans: 'no-transpose' | 'transpose',
  alpha: number,
  A: GpuSparseMatrix,
  x: GpuVector,
  incx: number,
  beta: number,
  y: GpuVector,
  incy: number,
): Promise<{ gpuTimeMs?: number }>;
