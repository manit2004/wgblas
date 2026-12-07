/** @module devdocs/utility-functions/validate */
import { GpuMatrix } from "../classes/GpuMatrix.mjs";

// The argument checks every routine repeats, each with the one message the
// routines (and the validation tests in tests/validation) agree on. A routine
// still lists its checks itself, in its own order — integers, then NaN, then
// finiteness, positivity, operand types, the n = 0 return, sizes — and keeps
// the checks that tie its own arguments together (which operands may be
// GPU-resident together, column-major swaps) written out.

/** `["m", "n", "k"]` → `"m, n, and k"`; `["n", "incx"]` → `"n and incx"`. */
function listNames(names) {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;
}

/**
 * Throws unless `value` is one of `allowed`: a string flag such as `trans`,
 * `uplo` or `layout`.
 * @param {string} name - the argument's name, for the message
 * @param {unknown} value
 * @param {[string, string]} allowed - the two accepted values
 * @throws {Error} `"<name> must be '<a>' or '<b>'."`
 */
export function requireOneOf(name, value, allowed) {
  if (!allowed.includes(value))
    throw new Error(
      `${name} must be ${allowed.map((v) => `'${v}'`).join(" or ")}.`,
    );
}

/**
 * Throws unless `value` is a finite number: a scalar such as `alpha` or
 * `beta`. Three checks, three messages, in this order.
 * @param {string} name
 * @param {unknown} value
 * @throws {Error} `"<name> must be a number."`, `"<name> must not be NaN."`
 *   or `"<name> must be finite."`
 */
export function requireScalar(name, value) {
  if (typeof value !== "number") throw new Error(`${name} must be a number.`);
  if (Number.isNaN(value)) throw new Error(`${name} must not be NaN.`);
  if (!Number.isFinite(value)) throw new Error(`${name} must be finite.`);
}

/**
 * Throws unless every value is an integer: sizes, strides and leading
 * dimensions, checked together under one message.
 * @param {Record<string, unknown>} values - name → value, in message order
 * @throws {Error} e.g. `"m, n, and k must be integers."`
 */
export function requireIntegers(values) {
  if (!Object.values(values).every((v) => Number.isInteger(v)))
    throw new Error(`${listNames(Object.keys(values))} must be integers.`);
}

/**
 * Throws if any value is negative: sizes, where 0 is allowed.
 * @param {Record<string, number>} values - name → value, in message order
 * @throws {Error} e.g. `"m, n, and k must be non-negative."`
 */
export function requireNonNegative(values) {
  if (Object.values(values).some((v) => v < 0))
    throw new Error(`${listNames(Object.keys(values))} must be non-negative.`);
}

/**
 * Throws unless every value is positive: strides and leading dimensions.
 * @param {Record<string, number>} values - name → value, in message order
 * @throws {Error} e.g. `"lda, ldb, and ldc must be positive."`
 */
export function requirePositive(values) {
  if (Object.values(values).some((v) => v <= 0))
    throw new Error(`${listNames(Object.keys(values))} must be positive.`);
}

/**
 * Throws unless `value` is a host array of `HostType` or a GPU-resident
 * `GpuType`.
 * @param {string} name
 * @param {unknown} value
 * @param {Function} HostType - e.g. `Float32Array`
 * @param {Function} GpuType - `GpuVector` or `GpuMatrix`. Its message uses
 *   the class's own `typeName`: `.name` doesn't survive bundling or
 *   minification. (`HostType` is a built-in, whose `.name` does.)
 * @throws {Error} e.g. `"A must be a Float32Array or GpuMatrix."`
 */
export function requireOperand(name, value, HostType, GpuType) {
  if (!(value instanceof HostType) && !(value instanceof GpuType))
    throw new Error(
      `${name} must be a ${HostType.name} or ${GpuType.typeName}.`,
    );
}

/**
 * Throws unless a strided vector holds `n` elements at stride `inc`: at least
 * `(n - 1) * inc + 1` entries. For `n > 0`.
 * @param {string} name - e.g. `"x"`
 * @param {{ length: number }} v - a host array or GpuVector
 * @param {number} n
 * @param {number} inc
 * @param {string} incName - e.g. `"incx"`
 * @throws {Error} e.g. `"x does not have enough elements for the given n and incx."`
 */
export function requireVectorLength(name, v, n, inc, incName) {
  if (v.length < (n - 1) * inc + 1)
    throw new Error(
      `${name} does not have enough elements for the given n and ${incName}.`,
    );
}

/**
 * Throws unless the input matrices and the output matrix are all host arrays
 * or all GPU-resident: a GPU-resident input needs a GpuMatrix output to write
 * to, and a GpuMatrix output needs its inputs on the GPU too.
 * @param {Record<string, unknown>} inputs - name → input operand, e.g. `{ A, B }`
 * @param {string} outName - the output's name, e.g. `"C"`
 * @param {unknown} out - the output operand
 * @returns {boolean} whether they are all GPU-resident
 * @throws {Error} e.g. `"C must be a GpuMatrix when A or B is a GpuMatrix."`
 *   or `"A and B must be GpuMatrix when C is a GpuMatrix."`
 */
export function requireSameResidency(inputs, outName, out) {
  const names = Object.keys(inputs);
  const inOnGpu = Object.values(inputs).map((v) => v instanceof GpuMatrix);
  const outOnGpu = out instanceof GpuMatrix;
  if (inOnGpu.some(Boolean) && !outOnGpu)
    throw new Error(
      `${outName} must be a GpuMatrix when ${names.join(" or ")} is a GpuMatrix.`,
    );
  if (outOnGpu && !inOnGpu.every(Boolean))
    throw new Error(
      names.length === 1
        ? `${names[0]} must be a GpuMatrix when ${outName} is a GpuMatrix.`
        : `${listNames(names)} must be GpuMatrix when ${outName} is a GpuMatrix.`,
    );
  return outOnGpu;
}

/**
 * Throws unless two operands are both GPU-resident or both host arrays: for
 * routines whose output is also an input (strmm's and strsm's B).
 * @param {Record<string, unknown>} operands - exactly two, name → operand
 * @param {Function} HostType - e.g. `Float32Array`, for the message
 * @returns {boolean} whether both are GPU-resident
 * @throws {Error} e.g. `"A and B must both be GpuMatrix or both be Float32Array."`
 */
export function requireMatchingResidency(operands, HostType) {
  const [a, b] = Object.values(operands).map((v) => v instanceof GpuMatrix);
  if (a !== b)
    throw new Error(
      `${listNames(Object.keys(operands))} must both be ${GpuMatrix.typeName} or both be ${HostType.name}.`,
    );
  return a;
}

/**
 * Throws unless a matrix operand holds an `order`×`order` matrix (symmetric,
 * triangular or a square result) with leading dimension `ld`. Layout doesn't
 * matter for a square: either way it is `order` stored rows or columns of
 * `order` each.
 * @param {string} name - the operand's name, e.g. `"C"`
 * @param {Float32Array | Float64Array | GpuMatrix} M
 * @param {number} ld - its leading dimension
 * @param {string} ldName - the leading dimension's name, e.g. `"ldc"`
 * @param {number} order
 * @param {string} orderName - the argument that sets it, e.g. `"n"`
 * @throws {Error} e.g. `"ldc must be >= n."`, if `ld` doesn't match a
 *   GpuMatrix's own, or the operand is too small
 */
export function requireSquareStorage(name, M, ld, ldName, order, orderName) {
  if (ld < order) throw new Error(`${ldName} must be >= ${orderName}.`);
  if (M instanceof GpuMatrix) {
    if (ld !== M.lda)
      throw new Error(
        `${ldName} must match ${name}.lda when ${name} is a GpuMatrix.`,
      );
    if (M.rows < order || M.cols < order)
      throw new Error(
        `${name} is too small: needs at least ${order}×${order} (rows×cols), got ${M.rows}×${M.cols}.`,
      );
  } else if (M.length < (order - 1) * ld + order) {
    throw new Error(
      `${name} does not have enough elements for the given dimensions and ${ldName}.`,
    );
  }
}

/**
 * Throws unless a matrix operand holds a `rows`×`cols` matrix with leading
 * dimension `ld`: `ld` covers a stored row (row-major) or column
 * (column-major); a `GpuMatrix` was made with that `ld` and is at least that
 * big; a host array has enough elements.
 * @param {string} name - the operand's name, e.g. `"A"`
 * @param {Float32Array | Float64Array | GpuMatrix} M
 * @param {number} ld - its leading dimension
 * @param {string} ldName - the leading dimension's name, e.g. `"lda"`
 * @param {{ rows: number, cols: number, layout: string }} shape - the matrix
 *   as the routine reads it (after any transpose flag) and its storage layout
 * @throws {Error} if `ld` is too small, doesn't match a GpuMatrix's own, or
 *   the operand is too small
 */
export function requireMatrixStorage(name, M, ld, ldName, shape) {
  const colMajor = shape.layout === "column-major";
  const outer = colMajor ? shape.cols : shape.rows; // stored rows or columns
  const inner = colMajor ? shape.rows : shape.cols; // the length of each
  if (ld < inner)
    throw new Error(
      `${ldName} must be >= ${colMajor ? "rows" : "cols"} of ${name} as stored.`,
    );
  if (M instanceof GpuMatrix) {
    if (ld !== M.lda)
      throw new Error(
        `${ldName} must match ${name}.lda when ${name} is a GpuMatrix.`,
      );
    if (M.rows < shape.rows || M.cols < shape.cols)
      throw new Error(
        `${name} is too small: needs at least ${shape.rows}×${shape.cols} (rows×cols), got ${M.rows}×${M.cols}.`,
      );
  } else if (M.length < (outer - 1) * ld + inner) {
    throw new Error(
      `${name} does not have enough elements for the given dimensions and ${ldName}.`,
    );
  }
}
