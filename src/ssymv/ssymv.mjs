import {
  uploadBuffer,
  createParamsBuffer,
  createStorageBuffer,
  stageReadback,
  destroyBuffers,
} from "../util/buffer.mjs";
import { createBindGroup } from "../util/bindgroup.mjs";
import { runComputePasses, submit } from "../util/compute.mjs";
import { requireWorkgroupCount } from "../util/workgroup.mjs";
import { gatherStridedPass } from "../util/strided.mjs";
import { betaScalePass } from "../util/scale.mjs";
import { WGS, SSYMV_TILE } from "../util/constants.mjs";
import { extractResult } from "../util/result.mjs";
import { extractTimestamp } from "../util/benchmark.mjs";
import { getPipeline } from "../util/pipeline.mjs";
import { GpuVector } from "../classes/GpuVector.mjs";
import { GpuMatrix } from "../classes/GpuMatrix.mjs";
import { requireGpuDevice, requireSameDevice } from "../util/device.mjs";

export async function ssymv(
  device,
  uplo,
  n,
  alpha,
  A,
  lda,
  x,
  incx,
  beta,
  y,
  incy,
  layout = "row-major",
) {
  const xIsGpu = x instanceof GpuVector;
  const yIsGpu = y instanceof GpuVector;
  const AIsGpu = A instanceof GpuMatrix;

  requireGpuDevice(device);
  requireSameDevice(device, "ssymv", { A, x, y });
  if (uplo !== "lower" && uplo !== "upper")
    throw new Error("uplo must be 'lower' or 'upper'.");
  if (layout !== "row-major" && layout !== "column-major")
    throw new Error("layout must be 'row-major' or 'column-major'.");
  if (
    !Number.isInteger(n) ||
    !Number.isInteger(incx) ||
    !Number.isInteger(incy) ||
    !Number.isInteger(lda)
  )
    throw new Error("n, incx, incy, and lda must be integers.");
  if (typeof alpha !== "number") throw new Error("alpha must be a number.");
  if (Number.isNaN(alpha)) throw new Error("alpha must not be NaN.");
  if (!Number.isFinite(alpha)) throw new Error("alpha must be finite.");
  if (typeof beta !== "number") throw new Error("beta must be a number.");
  if (Number.isNaN(beta)) throw new Error("beta must not be NaN.");
  if (!Number.isFinite(beta)) throw new Error("beta must be finite.");
  if (incx <= 0 || incy <= 0)
    throw new Error("incx and incy must be positive.");
  if (lda < n) throw new Error("lda must be >= n.");
  if (!AIsGpu && !(A instanceof Float32Array))
    throw new Error("A must be a Float32Array or GpuMatrix.");
  if (!xIsGpu && !(x instanceof Float32Array))
    throw new Error("x must be a Float32Array or GpuVector.");
  if (!yIsGpu && !(y instanceof Float32Array))
    throw new Error("y must be a Float32Array or GpuVector.");
  if (xIsGpu !== yIsGpu)
    throw new Error(
      "x and y must be the same type (both Float32Array or both GpuVector).",
    );
  if (xIsGpu && !AIsGpu)
    throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");
  if (AIsGpu && !xIsGpu)
    throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");
  if (xIsGpu && x._buf === y._buf)
    throw new Error(
      "x and y must not reference the same GPU buffer when both are GpuVectors.",
    );
  if (AIsGpu && lda !== A.lda)
    throw new Error("lda must match A.lda when A is a GpuMatrix.");
  if (AIsGpu && (A.rows < n || A.cols < n))
    throw new Error("A is too small for the given n.");
  if (n < 0) throw new Error("n must be non-negative.");
  if (n === 0) return yIsGpu ? {} : { y };

  if (!AIsGpu && A.length < (n - 1) * lda + n)
    throw new Error("A does not have enough elements for the given n and lda.");
  if (x.length < (n - 1) * incx + 1)
    throw new Error(
      "x does not have enough elements for the given n and incx.",
    );
  if (y.length < (n - 1) * incy + 1)
    throw new Error(
      "y does not have enough elements for the given n and incy.",
    );

  // GpuMatrix's own layout wins over the argument; A is symmetric, so column-major A reinterpreted row-major just flips which triangle is stored — flip uplo to match.
  const effLayout = AIsGpu ? A.layout : layout;
  const isLower =
    effLayout === "column-major" ? uplo === "upper" : uplo === "lower";

  // Reference BLAS quick return (alpha = 0, beta = 1 leaves y as it is).
  if (alpha === 0 && beta === 1) return yIsGpu ? {} : { y };
  // alpha = 0: y := beta·y, one pass that never reads A or x (see scale).
  const scaleOnly = alpha === 0;

  // Two passes: tiled partial sums over the stored triangle, then a reduce
  // that applies alpha/beta — see ssymv.wesl.
  const pipeline = scaleOnly ? null : await getPipeline(device, "ssymv");
  const reducePipeline = scaleOnly
    ? null
    : await getPipeline(device, "reduce_partials");
  const numBlocks = Math.ceil(n / SSYMV_TILE);

  let ABuffer = null;
  let xBuffer = null;
  let yBuffer = null;
  let paramsBuffer = null;
  let partialBuffer = null;
  let reduceParams = null;
  let xPacked = null;
  let scale = null;

  try {
    yBuffer = yIsGpu ? y._buf : uploadBuffer(device, y, "ssymv-y", true);
    let passes;
    if (scaleOnly) {
      scale = await betaScalePass(
        device,
        yBuffer,
        n,
        incy,
        beta,
        "ssymv-scale",
      );
      passes = [scale.pass];
    } else {
      ABuffer = AIsGpu ? A._buf : uploadBuffer(device, A, "ssymv-A", false);
      xBuffer = xIsGpu ? x._buf : uploadBuffer(device, x, "ssymv-x", false);
      // The tile kernel reads x at unit stride — pack a strided x first.
      if (incx > 1)
        xPacked = await gatherStridedPass(
          device,
          xBuffer,
          n,
          incx,
          "ssymv-x-packed",
        );
      partialBuffer = createStorageBuffer(
        device,
        numBlocks * n * 4,
        "ssymv-partials",
      );
      paramsBuffer = createParamsBuffer(
        device,
        [
          { value: n, type: "u32" },
          { value: lda, type: "u32" },
          { value: isLower ? 0 : 1, type: "u32" },
          { value: numBlocks, type: "u32" },
        ],
        "ssymv-params",
      );
      reduceParams = createParamsBuffer(
        device,
        [
          { value: n, type: "u32" },
          { value: numBlocks, type: "u32" },
          { value: incy, type: "u32" },
          { value: alpha, type: "f32" },
          { value: beta, type: "f32" },
        ],
        "ssymv-reduce-params",
      );

      // One workgroup per stored-triangle tile, linear index spread over 2D.
      const numTiles = (numBlocks * (numBlocks + 1)) / 2;
      const maxWg = device.limits.maxComputeWorkgroupsPerDimension;
      const tilesX = Math.min(numTiles, maxWg);
      const tilesY = requireWorkgroupCount(
        device,
        Math.ceil(numTiles / tilesX),
        "ssymv",
        "y",
      );
      passes = [
        ...(xPacked ? [xPacked.pass] : []),
        {
          pipeline,
          bindGroup: createBindGroup(device, pipeline.getBindGroupLayout(0), [
            ABuffer,
            xPacked ? xPacked.buffer : xBuffer,
            partialBuffer,
            paramsBuffer,
          ]),
          workgroups: { x: tilesX, y: tilesY },
        },
        {
          pipeline: reducePipeline,
          bindGroup: createBindGroup(
            device,
            reducePipeline.getBindGroupLayout(0),
            [partialBuffer, yBuffer, reduceParams],
          ),
          workgroups: Math.min(
            Math.ceil(n / WGS),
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

    if (yIsGpu) {
      if (gpuTimeMs !== undefined) return { gpuTimeMs };
      return {};
    }

    const result = await extractResult(readBuffer, Float32Array);
    if (gpuTimeMs !== undefined) return { y: result, gpuTimeMs };
    return { y: result };
  } finally {
    if (!AIsGpu && ABuffer) destroyBuffers(ABuffer);
    if (!xIsGpu && xBuffer) destroyBuffers(xBuffer);
    if (!yIsGpu && yBuffer) destroyBuffers(yBuffer);
    if (paramsBuffer) destroyBuffers(paramsBuffer);
    if (partialBuffer) destroyBuffers(partialBuffer);
    if (reduceParams) destroyBuffers(reduceParams);
    if (xPacked) destroyBuffers(xPacked.buffer, xPacked.params);
    if (scale) destroyBuffers(...scale.buffers);
  }
}
