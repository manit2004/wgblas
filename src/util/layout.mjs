/** @module devdocs/utility-functions/layout */
import { GpuMatrix } from "../classes/GpuMatrix.mjs";

/**
 * The storage layout a matrix operand is read with. A `GpuMatrix` carries
 * its own (set at `GpuMatrix.from` time), which wins over the routine's
 * `layout` argument; that argument describes host arrays only.
 * @param {Float32Array | Float64Array | GpuMatrix} M
 * @param {"row-major" | "column-major"} layout - the routine's `layout` argument
 * @returns {"row-major" | "column-major"}
 */
export function layoutOf(M, layout) {
  return M instanceof GpuMatrix ? M.layout : layout;
}

/**
 * The other transpose flag: a column-major matrix read row-major is its
 * transpose, so routines flip its flag instead of moving the data.
 * @param {"no-transpose" | "transpose"} trans
 * @returns {"no-transpose" | "transpose"}
 */
export function flipTrans(trans) {
  return trans === "no-transpose" ? "transpose" : "no-transpose";
}
