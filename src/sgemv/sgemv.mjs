import {
  uploadBuffer,
  createParamsBuffer,
  createStorageBuffer,
  stageReadback,
  destroyBuffers,
} from "../util/buffer.mjs";
import { createBindGroup } from "../util/bindgroup.mjs";
import { runComputePasses, submit } from "../util/compute.mjs";
import { extractResult } from "../util/result.mjs";
import { extractTimestamp } from "../util/benchmark.mjs";
import { getPipeline } from "../util/pipeline.mjs";
import { requireWorkgroupCount } from "../util/workgroup.mjs";
import { betaScalePass } from "../util/scale.mjs";
import { WGS, SPLITK_CHUNK_ROWS } from "../util/constants.mjs";
import { GpuVector } from "../classes/GpuVector.mjs";
import { GpuMatrix } from "../classes/GpuMatrix.mjs";
import { requireGpuDevice, requireSameDevice } from "../util/device.mjs";

export async function sgemv(
  device,
  trans,
  m,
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
  const AIsGpu = A instanceof GpuMatrix;
  const xIsGpu = x instanceof GpuVector;
  const yIsGpu = y instanceof GpuVector;

  requireGpuDevice(device);
  requireSameDevice(device, "sgemv", { A, x, y });
  if (trans !== "no-transpose" && trans !== "transpose")
    throw new Error("trans must be 'no-transpose' or 'transpose'.");
  if (layout !== "row-major" && layout !== "column-major")
    throw new Error("layout must be 'row-major' or 'column-major'.");
  if (typeof alpha !== "number") throw new Error("alpha must be a number.");
  if (Number.isNaN(alpha)) throw new Error("alpha must not be NaN.");
  if (!Number.isFinite(alpha)) throw new Error("alpha must be finite.");
  if (typeof beta !== "number") throw new Error("beta must be a number.");
  if (Number.isNaN(beta)) throw new Error("beta must not be NaN.");
  if (!Number.isFinite(beta)) throw new Error("beta must be finite.");
  if (
    !Number.isInteger(m) ||
    !Number.isInteger(n) ||
    !Number.isInteger(incx) ||
    !Number.isInteger(incy) ||
    !Number.isInteger(lda)
  )
    throw new Error("m, n, incx, incy, and lda must be integers.");
  if (incx <= 0 || incy <= 0)
    throw new Error("incx and incy must be positive.");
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
  if (AIsGpu && yIsGpu && A._buf === y._buf)
    throw new Error("A and y must not reference the same GPU buffer.");
  if (AIsGpu && lda !== A.lda)
    throw new Error("lda must match A.lda when A is a GpuMatrix.");
  if (AIsGpu && (A.rows < m || A.cols < n))
    throw new Error("A is too small for the given m and n.");
  if (m < 0 || n < 0) throw new Error("m and n must be non-negative.");
  if (m === 0 || n === 0) return yIsGpu ? {} : { y };

  // Column-major A reinterpreted row-major is A^T — swap to the kernel's
  // view of m/n/trans now that the shape checks above are done.
  const effLayout = AIsGpu ? A.layout : layout;
  if (effLayout === "column-major") {
    [m, n] = [n, m];
    trans = trans === "no-transpose" ? "transpose" : "no-transpose";
  }
  const isNoTrans = trans === "no-transpose";

  // NoTrans: x has n elements, y has m elements; Trans: x has m elements, y has n elements.
  const xLen = isNoTrans ? n : m;
  const yLen = isNoTrans ? m : n;

  if (lda < n) throw new Error("lda must be >= n.");
  if (!AIsGpu && A.length < (m - 1) * lda + n)
    throw new Error(
      "A does not have enough elements for the given m, n, and lda.",
    );
  if (x.length < (xLen - 1) * incx + 1)
    throw new Error(
      "x does not have enough elements for the given dimensions and incx.",
    );
  if (y.length < (yLen - 1) * incy + 1)
    throw new Error(
      "y does not have enough elements for the given dimensions and incy.",
    );

  // Reference BLAS quick return (alpha = 0, beta = 1 leaves y as it is).
  if (alpha === 0 && beta === 1) return yIsGpu ? {} : { y };
  // alpha = 0: y := beta·y, one pass that never reads A or x (see scale).
  const scaleOnly = alpha === 0;

  const shaderName = isNoTrans ? "sgemv_n" : "sgemv_t";
  const pipeline = scaleOnly ? null : await getPipeline(device, shaderName);
  // Transpose: rows split into chunks for memory parallelism (sgemv_t.wesl).
  const numChunks = isNoTrans ? 1 : Math.ceil(m / SPLITK_CHUNK_ROWS);
  const reducePipeline =
    !scaleOnly && numChunks > 1
      ? await getPipeline(device, "reduce_partials")
      : null;

  let ABuffer = null;
  let xBuffer = null;
  let yBuffer = null;
  let paramsBuffer = null;
  let partialBuffer = null;
  let reduceParams = null;
  let scale = null;

  try {
    yBuffer = yIsGpu ? y._buf : uploadBuffer(device, y, "sgemv-y", true);
    if (!scaleOnly) {
      ABuffer = AIsGpu ? A._buf : uploadBuffer(device, A, "sgemv-A", false);
      xBuffer = xIsGpu ? x._buf : uploadBuffer(device, x, "sgemv-x", false);
    }
    let passes;
    if (scaleOnly) {
      scale = await betaScalePass(
        device,
        yBuffer,
        yLen,
        incy,
        beta,
        "sgemv-scale",
      );
      passes = [scale.pass];
    } else if (isNoTrans) {
      paramsBuffer = createParamsBuffer(
        device,
        [
          { value: m, type: "u32" },
          { value: n, type: "u32" },
          { value: alpha, type: "f32" },
          { value: beta, type: "f32" },
          { value: incx, type: "u32" },
          { value: incy, type: "u32" },
          { value: lda, type: "u32" },
        ],
        "sgemv-params",
      );
      // One workgroup per row — sgemv_n.wesl is a grid-stride loop, so
      // clamping here only costs parallelism.
      passes = [
        {
          pipeline,
          bindGroup: createBindGroup(device, pipeline.getBindGroupLayout(0), [
            ABuffer,
            xBuffer,
            yBuffer,
            paramsBuffer,
          ]),
          workgroups: Math.min(
            m,
            device.limits.maxComputeWorkgroupsPerDimension,
          ),
        },
      ];
    } else {
      if (numChunks > 1) {
        partialBuffer = createStorageBuffer(
          device,
          numChunks * n * 4,
          "sgemv-partials",
        );
        reduceParams = createParamsBuffer(
          device,
          [
            { value: n, type: "u32" },
            { value: numChunks, type: "u32" },
            { value: incy, type: "u32" },
            { value: alpha, type: "f32" },
            { value: beta, type: "f32" },
          ],
          "sgemv-reduce-params",
        );
      }
      paramsBuffer = createParamsBuffer(
        device,
        [
          { value: m, type: "u32" },
          { value: n, type: "u32" },
          { value: alpha, type: "f32" },
          { value: beta, type: "f32" },
          { value: incx, type: "u32" },
          { value: incy, type: "u32" },
          { value: lda, type: "u32" },
          { value: SPLITK_CHUNK_ROWS, type: "u32" },
          { value: numChunks > 1 ? 0 : 1, type: "u32" },
        ],
        "sgemv-t-params",
      );
      // One thread per output column, no grid-stride fallback — an
      // over-limit dispatch must be refused, not truncated.
      passes = [
        {
          pipeline,
          bindGroup: createBindGroup(device, pipeline.getBindGroupLayout(0), [
            ABuffer,
            xBuffer,
            partialBuffer ?? yBuffer,
            paramsBuffer,
          ]),
          workgroups: {
            x: requireWorkgroupCount(device, Math.ceil(n / WGS), "sgemv", "x"),
            y: requireWorkgroupCount(device, numChunks, "sgemv", "y"),
          },
        },
      ];
      if (numChunks > 1)
        passes.push({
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
        });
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
    if (scale) destroyBuffers(...scale.buffers);
  }
}
