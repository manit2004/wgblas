import {
  uploadBuffer,
  createParamsBuffer,
  stageReadback,
  destroyBuffers,
} from "../util/buffer.mjs";
import { createBindGroup } from "../util/bindgroup.mjs";
import { runComputePasses, submit } from "../util/compute.mjs";
import { extractResult } from "../util/result.mjs";
import { extractTimestamp } from "../util/benchmark.mjs";
import { getPipeline } from "../util/pipeline.mjs";
import { betaScalePass } from "../util/scale.mjs";
import { WGS } from "../util/constants.mjs";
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

// scsrmv: y := alpha * op(A) * x + beta * y, A a sparse matrix in CSR form
// (a GpuSparseMatrix of Float32Array values), x and y dense. op(A) = Aᵀ runs
// the same kernel on A's transpose, built on first use and cached on A.
export async function scsrmv(device, trans, alpha, A, x, incx, beta, y, incy) {
  const xIsGpu = x instanceof GpuVector;
  const yIsGpu = y instanceof GpuVector;

  // Validate arguments
  requireGpuDevice(device);
  requireSameDevice(device, "scsrmv", { A, x, y });
  requireOneOf("trans", trans, ["no-transpose", "transpose"]);
  requireIntegers({ incx, incy });
  requireScalar("alpha", alpha);
  requireScalar("beta", beta);
  requirePositive({ incx, incy });
  if (!(A instanceof GpuSparseMatrix))
    throw new Error(`A must be a ${GpuSparseMatrix.typeName}.`);
  if (A.dtype !== Float32Array)
    throw new Error(
      "A must hold Float32Array values (dcsrmv takes Float64Array).",
    );
  requireOperand("x", x, Float32Array, GpuVector);
  requireOperand("y", y, Float32Array, GpuVector);
  for (const [name, v] of [
    ["x", x],
    ["y", y],
  ])
    if (v instanceof GpuVector && v.dtype !== Float32Array)
      throw new Error(`${name} must be a Float32Array-backed GpuVector.`);
  if (xIsGpu !== yIsGpu)
    throw new Error("x and y must both be GpuVector or both be Float32Array.");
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
  // Reference BLAS quick return: alpha = 0 with beta = 1 leaves y as it is.
  if (alpha === 0 && beta === 1) return yIsGpu ? {} : { y };
  // alpha = 0: y := beta·y, one pass that never reads A or x (see scale).
  const scaleOnly = alpha === 0;

  // The matrix the kernel multiplies by: A, or its cached transpose.
  const M = scaleOnly || noTrans ? A : await A._transposed();
  const pipeline = scaleOnly ? null : await getPipeline(device, "scsrmv");

  let xBuffer = null;
  let yBuffer = null;
  let paramsBuffer = null;
  let scale = null;

  try {
    yBuffer = yIsGpu ? y._buf : uploadBuffer(device, y, "scsrmv-y", true);
    let passes;
    if (scaleOnly) {
      scale = await betaScalePass(
        device,
        yBuffer,
        yLen,
        incy,
        beta,
        "scsrmv-scale",
      );
      passes = [scale.pass];
    } else {
      xBuffer = xIsGpu ? x._buf : uploadBuffer(device, x, "scsrmv-x", false);
      // threadsPerRow threads per row, WGS / threadsPerRow rows per
      // workgroup (see scsrmv.wesl).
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
          { value: alpha, type: "f32" },
          { value: beta, type: "f32" },
        ],
        "scsrmv-params",
      );
      passes = [
        {
          pipeline,
          bindGroup: createBindGroup(device, pipeline.getBindGroupLayout(0), [
            M._rowPtrBuf,
            M._colIdxBuf,
            M._buf,
            xBuffer,
            yBuffer,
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
    const readBuffer = yIsGpu
      ? null
      : stageReadback(device, commandEncoder, yBuffer);
    submit(device, commandEncoder);

    const gpuTimeMs = await extractTimestamp(ts);
    if (yIsGpu) return gpuTimeMs !== undefined ? { gpuTimeMs } : {};

    const result = await extractResult(readBuffer, Float32Array);
    return gpuTimeMs !== undefined ? { y: result, gpuTimeMs } : { y: result };
  } finally {
    if (!xIsGpu && xBuffer) destroyBuffers(xBuffer);
    if (!yIsGpu && yBuffer) destroyBuffers(yBuffer);
    if (paramsBuffer) destroyBuffers(paramsBuffer);
    if (scale) destroyBuffers(...scale.buffers);
  }
}
