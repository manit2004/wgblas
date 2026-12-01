import { GpuMatrix } from "../classes/GpuMatrix.mjs";

/**
 * Solves the triangular matrix equation
 * $$\mathrm{op}(A) X = \alpha B \quad (\texttt{side='left'})$$
 * $$X \mathrm{op}(A) = \alpha B \quad (\texttt{side='right'})$$
 * overwriting `B` with the
 * solution `X` — `A` is triangular, only its `uplo` triangle stored; `B` is
 * a general m×n matrix.
 *
 * - `side='left'`:  `A` is m×m — solves `op(A)*X = alpha*B`
 * - `side='right'`: `A` is n×n — solves `X*op(A) = alpha*B`
 *
 * Blocked over 64-row diagonal blocks, all in one compute pass: up to 8
 * blocks, each block is solved by substitution in place on `B` and a gemm
 * applies the trailing update; beyond that, every block's inverse is
 * computed up front (one parallel dispatch) and applied by gemm. From order
 * 2048 with at least 1024 right-hand sides, the solve recurses over the
 * blocks instead, so most of its work runs as a few deep gemms (1.1–1.6×
 * faster there, measured on a GTX 1650); it needs a temporary buffer the
 * size of `B`. A single block (order <= 64) is one dispatch. A near-zero
 * diagonal entry amplifies error, same as any triangular solve.
 *
 * **Infinity and NaN** land exactly where substitution-based BLAS (stdlib,
 * the reference BLAS) puts them for Float32Array calls: with a non-finite
 * value in B or A's referenced triangle, the solve uses substitution at any
 * size. GPU-resident data can't be checked without a readback, so it keeps
 * the faster blocked path above 512 along the triangular dimension, where
 * an Infinity in B that reaches a later row (column, for `side='right'`) of
 * its 64-wide block along several paths can give ±Infinity where
 * substitution gives NaN (Inf − Inf).
 *
 * {@includeCode ../../examples/strsm/strsm.js}
 *
 * **Browser (standalone HTML):**
 * {@includeCode ../../examples/strsm/web/strsm.html}
 *
 * @param device - GPUDevice from `init()`
 * @param side   - `'left'` to solve op(A)*X=alpha*B, `'right'` to solve X*op(A)=alpha*B
 * @param uplo   - `'lower'` if only `A`'s lower triangle is stored, `'upper'` for upper
 * @param transA - `'no-transpose'` for A, `'transpose'` for A^T
 * @param diag   - `'unit'` to treat A's diagonal as all-ones (A's diagonal is not read), `'non-unit'` to read it
 * @param m      - rows of B
 * @param n      - columns of B
 * @param alpha  - scalar multiplier for B
 * @param A      - Float32Array, triangular, row-major or column-major (see `layout`)
 * @param lda    - leading dimension of A as stored
 * @param B      - Float32Array input/output matrix, overwritten with the solution, row-major or column-major
 * @param ldb    - leading dimension of B as stored
 * @param layout - storage layout shared by A/B when they're Float32Array
 *   (default: `'row-major'`) — column-major A is a genuine transpose (A isn't
 *   symmetric like ssymm's), so both `transA` and `uplo` are adjusted
 *   internally to compensate
 * @returns the solution X, written into B, as a Float32Array
 * @see <a href="https://github.com/manit2004/wgblas/blob/main/src/strsm/strsm.mjs#L25">Source code: strsm.mjs (L25)</a>
 * @category BLAS Level 3
 */
export declare function strsm(
  device: GPUDevice,
  side: 'left' | 'right',
  uplo: 'lower' | 'upper',
  transA: 'no-transpose' | 'transpose',
  diag: 'unit' | 'non-unit',
  m: number,
  n: number,
  alpha: number,
  A: Float32Array,
  lda: number,
  B: Float32Array,
  ldb: number,
  layout?: 'row-major' | 'column-major',
): Promise<{ B: Float32Array; gpuTimeMs?: number }>;

/**
 * Solves the triangular matrix equation
 * $$\mathrm{op}(A) X = \alpha B \quad (\texttt{side='left'})$$
 * $$X \mathrm{op}(A) = \alpha B \quad (\texttt{side='right'})$$
 * overwriting `B` in place with `X`.
 *
 * A and B are both kept GPU-resident. Each matrix's own `layout` (set at
 * `GpuMatrix.from` time) determines the operation — there is no separate
 * `layout` argument here. A and B must both be GpuMatrix or both be
 * Float32Array — mixing is not supported.
 *
 * **Infinity and NaN** land exactly where substitution-based BLAS (stdlib,
 * the reference BLAS) puts them for Float32Array calls: with a non-finite
 * value in B or A's referenced triangle, the solve uses substitution at any
 * size. GPU-resident data can't be checked without a readback, so it keeps
 * the faster blocked path above 512 along the triangular dimension, where
 * an Infinity in B that reaches a later row (column, for `side='right'`) of
 * its 64-wide block along several paths can give ±Infinity where
 * substitution gives NaN (Inf − Inf).
 *
 * {@includeCode ../../examples/strsm/gpu.strsm.js}
 *
 * @param device - GPUDevice from `init()`
 * @param side   - `'left'` to solve op(A)*X=alpha*B, `'right'` to solve X*op(A)=alpha*B
 * @param uplo   - `'lower'` if only `A`'s lower triangle is stored, `'upper'` for upper
 * @param transA - `'no-transpose'` for A, `'transpose'` for A^T
 * @param diag   - `'unit'` to treat A's diagonal as all-ones (A's diagonal is not read), `'non-unit'` to read it
 * @param m      - rows of B
 * @param n      - columns of B
 * @param alpha  - scalar multiplier for B
 * @param A      - GpuMatrix, triangular
 * @param lda    - leading dimension of A (must equal A.lda)
 * @param B      - GpuMatrix (overwritten in place with the solution)
 * @param ldb    - leading dimension of B (must equal B.lda)
 * @returns no B — it stays GPU-resident; call `B.read()` yourself for a CPU readback (see the example)
 * @see <a href="https://github.com/manit2004/wgblas/blob/main/src/strsm/strsm.mjs#L25">Source code: strsm.mjs (L25)</a>
 * @category BLAS Level 3
 */
export declare function strsm(
  device: GPUDevice,
  side: 'left' | 'right',
  uplo: 'lower' | 'upper',
  transA: 'no-transpose' | 'transpose',
  diag: 'unit' | 'non-unit',
  m: number,
  n: number,
  alpha: number,
  A: GpuMatrix,
  lda: number,
  B: GpuMatrix,
  ldb: number,
): Promise<{ gpuTimeMs?: number }>;
