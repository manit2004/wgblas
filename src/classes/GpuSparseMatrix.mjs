import { getDevice } from "../init.mjs";
import {
  uploadBuffer,
  stageReadback,
  stageReadbackPair,
} from "../util/buffer.mjs";
import { extractResult, extractResultPair } from "../util/result.mjs";
import { splitDoubleDouble, mergeDoubleDouble } from "../util/f64.mjs";

// A sparse matrix in CSR (compressed sparse row) form, held on the GPU:
// row i's nonzeros are values[rowPtr[i] .. rowPtr[i+1]), at the columns
// colIdx[rowPtr[i] .. rowPtr[i+1]). The same three arrays, in the same order,
// as SciPy's csr_matrix((data, indices, indptr), shape).
//
// Indices are u32 on the GPU (WGSL has no 64-bit integers). The structure is
// checked once, on upload, so kernels can trust it: rowPtr non-decreasing from
// 0 to nnz, every column index in range, and column indices strictly
// increasing within a row — sorted, with no duplicates, the canonical form
// SpMV kernels and cuSPARSE assume.
export class GpuSparseMatrix {
  // The class's name for messages, written out: a bundler or minifier renames
  // classes, and `.name` with them (to `_GpuSparseMatrix`, or a single letter).
  static typeName = "GpuSparseMatrix";

  constructor({
    valuesBuffer,
    valuesLoBuffer = null,
    colIdxBuffer,
    rowPtrBuffer,
    rows,
    cols,
    nnz,
    maxRowNnz,
    dtype = Float32Array,
    device = null,
  }) {
    this._buf = valuesBuffer;
    this._loBuf = valuesLoBuffer; // Non-null only for Float64Array values
    this._colIdxBuf = colIdxBuffer;
    this._rowPtrBuf = rowPtrBuffer;
    this.format = "csr";
    this.rows = rows;
    this.cols = cols;
    this.nnz = nnz;
    // The longest row's nonzero count: with nnz / rows, what an SpMV kernel
    // choice (one thread per row, or a workgroup per row) is made from.
    // Internal, as such statistics are in MKL's and cuSPARSE's analysis
    // steps: an implementation detail of kernel choice, not public API.
    this._maxRowNnz = maxRowNnz;
    this.dtype = dtype;
    // See GpuVector: a GPUBuffer is bound to one device for life.
    this.device = device ?? getDevice();
  }

  /**
   * Uploads a CSR matrix to GPU memory.
   *
   * `from([device,] values, colIdx, rowPtr, rows, cols)`: `values` is a
   * Float32Array or Float64Array of the nonzeros, row by row; `colIdx` their
   * column indices; `rowPtr` (rows + 1 entries) where each row starts in
   * them. Index arrays may be Int32Array or Uint32Array.
   */
  static from(deviceOrValues, ...rest) {
    const explicit = deviceOrValues instanceof GPUDevice;
    const device = explicit ? deviceOrValues : getDevice();
    const values = explicit ? rest.shift() : deviceOrValues;
    const [colIdx, rowPtr, rows, cols] = rest;

    if (!(values instanceof Float32Array) && !(values instanceof Float64Array))
      throw new Error(
        "GpuSparseMatrix.from expects values as a Float32Array or Float64Array.",
      );
    if (!Number.isInteger(rows) || rows <= 0)
      throw new Error("rows must be a positive integer.");
    if (!Number.isInteger(cols) || cols <= 0)
      throw new Error("cols must be a positive integer.");
    for (const [name, a] of [
      ["colIdx", colIdx],
      ["rowPtr", rowPtr],
    ])
      if (!(a instanceof Int32Array) && !(a instanceof Uint32Array))
        throw new Error(`${name} must be an Int32Array or Uint32Array.`);
    if (rowPtr.length !== rows + 1)
      throw new Error("rowPtr must have rows + 1 entries.");
    if (rowPtr[0] !== 0) throw new Error("rowPtr[0] must be 0.");
    const nnz = rowPtr[rows];
    if (values.length !== nnz || colIdx.length !== nnz)
      throw new Error(
        "values and colIdx must each have rowPtr[rows] (nnz) entries.",
      );

    // One pass over the structure: rowPtr non-decreasing, columns in range
    // and strictly increasing within each row; the longest row on the way.
    let maxRowNnz = 0;
    for (let i = 0; i < rows; i++) {
      const start = rowPtr[i];
      const end = rowPtr[i + 1];
      if (end < start)
        throw new Error(
          `rowPtr must be non-decreasing (rowPtr[${i + 1}] < rowPtr[${i}]).`,
        );
      if (end - start > maxRowNnz) maxRowNnz = end - start;
      for (let k = start; k < end; k++) {
        const c = colIdx[k];
        if (c < 0 || c >= cols)
          throw new Error(
            `colIdx[${k}] = ${c} is out of range for ${cols} columns.`,
          );
        if (k > start && c <= colIdx[k - 1])
          throw new Error(
            `column indices must be strictly increasing within each row ` +
              `(row ${i}, colIdx[${k}]): sort each row and sum duplicates first.`,
          );
      }
    }

    // WebGPU can't bind a zero-size buffer, so an empty matrix keeps
    // one-element placeholders; nnz = 0 says there's nothing in them.
    const sized = (Arr, a) => (a.length > 0 ? a : new Arr(1));
    const asU32 = (a) => (a instanceof Uint32Array ? a : new Uint32Array(a));
    const colIdxBuffer = uploadBuffer(
      device,
      sized(Uint32Array, asU32(colIdx)),
      "gpu-sparse-colidx",
      true,
    );
    const rowPtrBuffer = uploadBuffer(
      device,
      asU32(rowPtr),
      "gpu-sparse-rowptr",
      true,
    );

    if (values instanceof Float64Array) {
      const { hi, lo } = splitDoubleDouble(sized(Float64Array, values));
      return new GpuSparseMatrix({
        valuesBuffer: uploadBuffer(device, hi, "gpu-sparse-f64-hi", true),
        valuesLoBuffer: uploadBuffer(device, lo, "gpu-sparse-f64-lo", true),
        colIdxBuffer,
        rowPtrBuffer,
        rows,
        cols,
        nnz,
        maxRowNnz,
        dtype: Float64Array,
        device,
      });
    }

    return new GpuSparseMatrix({
      valuesBuffer: uploadBuffer(
        device,
        sized(Float32Array, values),
        "gpu-sparse-values",
        true,
      ),
      colIdxBuffer,
      rowPtrBuffer,
      rows,
      cols,
      nnz,
      maxRowNnz,
      device,
    });
  }

  /**
   * Downloads the matrix: `{ values, colIdx, rowPtr, rows, cols }`, the CSR
   * arrays as stored (values in the dtype it was created with, indices as
   * Uint32Array). All three come back through one submit.
   */
  async read() {
    const device = this.device;
    const enc = device.createCommandEncoder();
    const valuesRb = this._loBuf
      ? stageReadbackPair(device, enc, this._buf, this._loBuf)
      : stageReadback(device, enc, this._buf);
    const colIdxRb = stageReadback(device, enc, this._colIdxBuf);
    const rowPtrRb = stageReadback(device, enc, this._rowPtrBuf);
    device.queue.submit([enc.finish()]);

    const [valuesRaw, colIdx, rowPtr] = await Promise.all([
      this._loBuf
        ? extractResultPair(valuesRb).then(({ hi, lo }) =>
            mergeDoubleDouble(hi, lo),
          )
        : extractResult(valuesRb, Float32Array),
      extractResult(colIdxRb, Uint32Array),
      extractResult(rowPtrRb, Uint32Array),
    ]);
    // Trim the one-element placeholders of an empty matrix.
    return {
      values: valuesRaw.subarray(0, this.nnz),
      colIdx: colIdx.subarray(0, this.nnz),
      rowPtr,
      rows: this.rows,
      cols: this.cols,
    };
  }

  destroy() {
    this._buf.destroy();
    if (this._loBuf) this._loBuf.destroy();
    this._colIdxBuf.destroy();
    this._rowPtrBuf.destroy();
  }
}
