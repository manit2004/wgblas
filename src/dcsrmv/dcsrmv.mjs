import {
  uploadBuffer,
  createParamsBuffer,
  stageReadbackPair,
  destroyBuffers,
} from "../util/buffer.mjs";
import { createBindGroup } from "../util/bindgroup.mjs";
import { runComputePasses, submit } from "../util/compute.mjs";
import { extractResultPair } from "../util/result.mjs";
import { extractTimestamp } from "../util/benchmark.mjs";
import { getPipeline } from "../util/pipeline.mjs";
import { betaScalePassF64 } from "../util/scale.mjs";
import { WGS } from "../util/constants.mjs";
import { splitDoubleDouble, mergeDoubleDoubleExact } from "../util/f64.mjs";
import { GpuVector } from "../classes/GpuVector.mjs";
import { GpuSparseMatrix } from "../classes/GpuSparseMatrix.mjs";
import { requireGpuDevice, requireSameDevice } from "../util/device.mjs";
import {
  requireOneOf,
  requireScalar,
  requireIntegers,
  requirePositive,
  requireOperand,
} from "../util/validate.mjs";

// dcsrmv: y := alpha * op(A) * x + beta * y, A a sparse matrix in CSR form
// (a GpuSparseMatrix of Float64Array values), x and y dense: double-double
// (Dekker) f64 emulation of scsrmv. Values, x, y, alpha and beta are each an
// f32 (hi, lo) pair; WGSL has no f64 type. op(A) = Aᵀ runs the same kernel on
// A's transpose, built on first use and cached on A.
export async function dcsrmv(device, trans, alpha, A, x, incx, beta, y, incy) {
  const xIsGpu = x instanceof GpuVector;
  const yIsGpu = y instanceof GpuVector;

  // Validate arguments
  requireGpuDevice(device);
  requireSameDevice(device, "dcsrmv", { A, x, y });
  requireOneOf("trans", trans, ["no-transpose", "transpose"]);
  requireIntegers({ incx, incy });
  requireScalar("alpha", alpha);
  requireScalar("beta", beta);
  requirePositive({ incx, incy });
  if (!(A instanceof GpuSparseMatrix))
    throw new Error(`A must be a ${GpuSparseMatrix.typeName}.`);
  if (A.dtype !== Float64Array)
    throw new Error(
      "A must hold Float64Array values (scsrmv takes Float32Array).",
    );
  requireOperand("x", x, Float64Array, GpuVector);
  requireOperand("y", y, Float64Array, GpuVector);
  for (const [name, v] of [
    ["x", x],
    ["y", y],
  ])
    if (v instanceof GpuVector && v.dtype !== Float64Array)
      throw new Error(`${name} must be a Float64Array-backed GpuVector.`);
  if (xIsGpu !== yIsGpu)
    throw new Error("x and y must both be GpuVector or both be Float64Array.");
  if (xIsGpu && x._buf === y._buf)
    throw new Error("x and y must not reference the same GPU buffer.");

  // Validate shapes: x is op(A)'s columns long, y its rows.
  const noTrans = trans === "no-transpose";
  const xLen = noTrans ? A.cols : A.rows;
  const yLen = noTrans ? A.rows : A.cols;
  if (x.length < (xLen - 1) * incx + 1)
    throw new Error(
      "x does not have enough elements for A's shape, trans and incx.",
    );
  if (y.length < (yLen - 1) * incy + 1)
    throw new Error(
      "y does not have enough elements for A's shape, trans and incy.",
    );

  // Early return: y unchanged
  // Reference BLAS quick return: alpha = 0 with beta = 1 leaves y as it is,
  // with no GPU round trip to re-round full-precision doubles.
  if (alpha === 0 && beta === 1) return yIsGpu ? {} : { y };
  // alpha = 0: y := beta·y, one pass that never reads A or x (see scale).
  const scaleOnly = alpha === 0;

  // The matrix the kernel multiplies by: A, or its cached transpose.
  const M = scaleOnly || noTrans ? A : await A._transposed();
  const pipeline = scaleOnly ? null : await getPipeline(device, "dcsrmv");

  const { hi: alphaHi, lo: alphaLo } = splitDoubleDouble(
    new Float64Array([alpha]),
  );
  const { hi: betaHi, lo: betaLo } = splitDoubleDouble(
    new Float64Array([beta]),
  );

  let xHiBuffer = null;
  let xLoBuffer = null;
  let yHiBuffer = null;
  let yLoBuffer = null;
  let paramsBuffer = null;
  let readBuffer = null;
  let scale = null;

  try {
    if (yIsGpu) {
      yHiBuffer = y._buf;
      yLoBuffer = y._loBuf;
    } else {
      const ySplit = splitDoubleDouble(y);
      yHiBuffer = uploadBuffer(device, ySplit.hi, "dcsrmv-yHi", true);
      yLoBuffer = uploadBuffer(device, ySplit.lo, "dcsrmv-yLo", true);
    }
    let passes;
    if (scaleOnly) {
      scale = await betaScalePassF64(
        device,
        yHiBuffer,
        yLoBuffer,
        yLen,
        incy,
        betaHi[0],
        betaLo[0],
        "dcsrmv-scale",
      );
      passes = [scale.pass];
    } else {
      if (xIsGpu) {
        xHiBuffer = x._buf;
        xLoBuffer = x._loBuf;
      } else {
        const xSplit = splitDoubleDouble(x);
        xHiBuffer = uploadBuffer(device, xSplit.hi, "dcsrmv-xHi", false);
        xLoBuffer = uploadBuffer(device, xSplit.lo, "dcsrmv-xLo", false);
      }
      // threadsPerRow threads per row, WGS / threadsPerRow rows per
      // workgroup (see dcsrmv.wesl).
      const threadsPerRow = M._threadsPerRow();
      const numBlocks = Math.ceil(M.rows / (WGS / threadsPerRow));
      paramsBuffer = createParamsBuffer(
        device,
        [
          { value: M.rows, type: "u32" },
          { value: threadsPerRow, type: "u32" },
          { value: numBlocks, type: "u32" },
          { value: incx, type: "u32" },
          { value: incy, type: "u32" },
          { value: alphaHi[0], type: "f32" },
          { value: alphaLo[0], type: "f32" },
          { value: betaHi[0], type: "f32" },
          { value: betaLo[0], type: "f32" },
        ],
        "dcsrmv-params",
      );
      passes = [
        {
          pipeline,
          bindGroup: createBindGroup(device, pipeline.getBindGroupLayout(0), [
            M._rowPtrBuf,
            M._colIdxBuf,
            M._buf,
            M._loBuf,
            xHiBuffer,
            xLoBuffer,
            yHiBuffer,
            yLoBuffer,
            paramsBuffer,
          ]),
          // The kernel loops over blocks of rows, so clamping the dispatch
          // only costs parallelism.
          workgroups: Math.min(
            numBlocks,
            device.limits.maxComputeWorkgroupsPerDimension,
          ),
        },
      ];
    }

    const { commandEncoder, ts } = runComputePasses(device, passes);
    readBuffer = yIsGpu
      ? null
      : stageReadbackPair(device, commandEncoder, yHiBuffer, yLoBuffer);
    submit(device, commandEncoder);

    const gpuTimeMs = await extractTimestamp(ts);
    if (yIsGpu) return gpuTimeMs !== undefined ? { gpuTimeMs } : {};

    const { hi, lo } = await extractResultPair(readBuffer);
    readBuffer = null;
    // Entries the routine left alone (incy's gaps) come back bit-identical.
    const result = mergeDoubleDoubleExact(hi, lo, y);
    return gpuTimeMs !== undefined ? { y: result, gpuTimeMs } : { y: result };
  } finally {
    if (!xIsGpu && xHiBuffer) destroyBuffers(xHiBuffer);
    if (!xIsGpu && xLoBuffer) destroyBuffers(xLoBuffer);
    if (!yIsGpu && yHiBuffer) destroyBuffers(yHiBuffer);
    if (!yIsGpu && yLoBuffer) destroyBuffers(yLoBuffer);
    if (paramsBuffer) destroyBuffers(paramsBuffer);
    if (readBuffer) destroyBuffers(readBuffer);
    if (scale) destroyBuffers(...scale.buffers);
  }
}
