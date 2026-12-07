/** @module devdocs/fuse/ops */
// The routines a plan can fuse: the elementwise Level 1 ones, where element
// i of every output depends only on element i of the inputs. Each entry gives
//
//   operands  the vector arguments, in call order
//   reads     the operands it reads (before writing)
//   writes    the operands it writes
//   scalars   the scalar arguments, in call order
//   body      the WGSL for one element: given each operand's register and
//             each scalar's uniform field, the statements that update them
//
// and `record`, which checks a call's arguments exactly as the standalone
// routine does (same order, same messages) and returns the op to record, or
// null when the routine would return without touching anything (n <= 0, and
// BLAS's quick returns), so a dropped op fuses away rather than mattering.
//
// Each body is its routine's shader arithmetic, written out the same way and
// in the same order. A kernel of one call so computes what the routine does,
// bit for bit; a kernel of several may differ by rounding, as the compiler
// can rearrange arithmetic across calls it sees together (test.fuse.js).
import { GpuVector } from "../classes/GpuVector.mjs";
import { requireSameDevice } from "../util/device.mjs";
import {
  requireIntegers,
  requireScalar,
  requirePositive,
  requireOperand,
  requireVectorLength,
} from "../util/validate.mjs";

export const OPS = {
  sscal: {
    operands: ["x"],
    reads: ["x"],
    writes: ["x"],
    scalars: ["alpha"],
    body: (r, s) => `${r.x} = ${s.alpha} * ${r.x};`,
    record(device, n, alpha, x, incx) {
      requireSameDevice(device, "sscal", { x });
      requireIntegers({ n, incx });
      requireScalar("alpha", alpha);
      requirePositive({ incx });
      requireOperand("x", x, Float32Array, GpuVector);
      if (n <= 0) return null;
      requireVectorLength("x", x, n, incx, "incx");
      if (alpha === 1) return null; // BLAS quick return
      return { n, vectors: { x: [x, incx] }, scalars: { alpha } };
    },
  },

  saxpy: {
    operands: ["x", "y"],
    reads: ["x", "y"],
    writes: ["y"],
    scalars: ["alpha"],
    body: (r, s) => `${r.y} = ${s.alpha} * ${r.x} + ${r.y};`,
    record(device, n, alpha, x, incx, y, incy) {
      requireSameDevice(device, "saxpy", { x, y });
      requireIntegers({ n, incx, incy });
      requireScalar("alpha", alpha);
      requirePositive({ incx, incy });
      requireOperand("x", x, Float32Array, GpuVector);
      requireOperand("y", y, Float32Array, GpuVector);
      if (x instanceof GpuVector !== y instanceof GpuVector)
        throw new Error(
          "x and y must be the same type (both Float32Array or both GpuVector).",
        );
      if (n <= 0) return null;
      requireVectorLength("x", x, n, incx, "incx");
      requireVectorLength("y", y, n, incy, "incy");
      if (alpha === 0) return null; // BLAS quick return
      return {
        n,
        vectors: { x: [x, incx], y: [y, incy] },
        scalars: { alpha },
      };
    },
  },

  scopy: {
    operands: ["x", "y"],
    reads: ["x"],
    writes: ["y"],
    scalars: [],
    body: (r) => `${r.y} = ${r.x};`,
    record(device, n, x, incx, y, incy) {
      requireSameDevice(device, "scopy", { x, y });
      requireIntegers({ n, incx, incy });
      requirePositive({ incx, incy });
      requireOperand("x", x, Float32Array, GpuVector);
      requireOperand("y", y, Float32Array, GpuVector);
      if (x instanceof GpuVector !== y instanceof GpuVector)
        throw new Error(
          "x and y must be the same type (both Float32Array or both GpuVector).",
        );
      if (n <= 0) return null;
      requireVectorLength("x", x, n, incx, "incx");
      requireVectorLength("y", y, n, incy, "incy");
      return { n, vectors: { x: [x, incx], y: [y, incy] }, scalars: {} };
    },
  },

  sswap: {
    operands: ["x", "y"],
    reads: ["x", "y"],
    writes: ["x", "y"],
    scalars: [],
    body: (r) => `{ let t = ${r.x}; ${r.x} = ${r.y}; ${r.y} = t; }`,
    record(device, n, x, incx, y, incy) {
      requireSameDevice(device, "sswap", { x, y });
      requireIntegers({ n, incx, incy });
      requirePositive({ incx, incy });
      requireOperand("x", x, Float32Array, GpuVector);
      requireOperand("y", y, Float32Array, GpuVector);
      if (x instanceof GpuVector !== y instanceof GpuVector)
        throw new Error(
          "x and y must be the same type (both Float32Array or both GpuVector).",
        );
      if (n <= 0) return null;
      requireVectorLength("x", x, n, incx, "incx");
      requireVectorLength("y", y, n, incy, "incy");
      return { n, vectors: { x: [x, incx], y: [y, incy] }, scalars: {} };
    },
  },

  srot: {
    operands: ["x", "y"],
    reads: ["x", "y"],
    writes: ["x", "y"],
    scalars: ["c", "s"],
    body: (r, s) =>
      `{ let xi = ${r.x}; let yi = ${r.y}; ` +
      `${r.x} = ${s.c} * xi + ${s.s} * yi; ` +
      `${r.y} = -${s.s} * xi + ${s.c} * yi; }`,
    record(device, n, x, incx, y, incy, c, s) {
      requireSameDevice(device, "srot", { x, y });
      requireIntegers({ n, incx, incy });
      if (typeof c !== "number") throw new Error("c must be a number.");
      if (typeof s !== "number") throw new Error("s must be a number.");
      if (Number.isNaN(c) || Number.isNaN(s))
        throw new Error("c and s must not be NaN.");
      if (!Number.isFinite(c)) throw new Error("c must be finite.");
      if (!Number.isFinite(s)) throw new Error("s must be finite.");
      requirePositive({ incx, incy });
      requireOperand("x", x, Float32Array, GpuVector);
      requireOperand("y", y, Float32Array, GpuVector);
      if (x instanceof GpuVector !== y instanceof GpuVector)
        throw new Error(
          "x and y must be the same type (both Float32Array or both GpuVector).",
        );
      if (n <= 0) return null;
      requireVectorLength("x", x, n, incx, "incx");
      requireVectorLength("y", y, n, incy, "incy");
      return {
        n,
        vectors: { x: [x, incx], y: [y, incy] },
        scalars: { c, s },
      };
    },
  },

  // param = [flag, h11, h21, h12, h22]. srotm.wesl picks H's entries by flag
  // on the GPU; here they are picked when the call is recorded, so every flag
  // is one kernel shape, and H's four entries are its scalars.
  srotm: {
    operands: ["x", "y"],
    reads: ["x", "y"],
    writes: ["x", "y"],
    scalars: ["h11", "h21", "h12", "h22"],
    body: (r, s) =>
      `{ let xi = ${r.x}; let yi = ${r.y}; ` +
      `${r.x} = ${s.h11} * xi + ${s.h12} * yi; ` +
      `${r.y} = ${s.h21} * xi + ${s.h22} * yi; }`,
    record(device, n, x, incx, y, incy, param) {
      requireSameDevice(device, "srotm", { x, y });
      requireIntegers({ n, incx, incy });
      if (!(param instanceof Float32Array) || param.length !== 5)
        throw new Error("param must be a Float32Array of length 5.");
      const [flag, p1, p2, p3, p4] = param; // read now: param may change later
      if (flag !== -2 && flag !== -1 && flag !== 0 && flag !== 1)
        throw new Error("param[0] (flag) must be one of -2, -1, 0, or 1.");
      requirePositive({ incx, incy });
      requireOperand("x", x, Float32Array, GpuVector);
      requireOperand("y", y, Float32Array, GpuVector);
      if (x instanceof GpuVector !== y instanceof GpuVector)
        throw new Error(
          "x and y must be the same type (both Float32Array or both GpuVector).",
        );
      if (n <= 0 || flag === -2) return null; // flag -2: H is the identity
      requireVectorLength("x", x, n, incx, "incx");
      requireVectorLength("y", y, n, incy, "incy");
      let h;
      if (flag === -1)
        h = { h11: p1, h21: p2, h12: p3, h22: p4 }; // full H
      else if (flag === 0)
        h = { h11: 1, h21: p2, h12: p3, h22: 1 }; // unit diagonal
      else h = { h11: p1, h21: -1, h12: 1, h22: p4 }; // flag 1: ±1 off the diagonal
      return {
        n,
        vectors: { x: [x, incx], y: [y, incy] },
        scalars: h,
      };
    },
  },
};
