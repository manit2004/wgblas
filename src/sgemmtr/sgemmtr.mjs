import {
  operandBuffer,
  createStorageBuffer,
  createParamsBuffer,
  u32,
  f32,
  stageReadback,
  destroyBuffers,
  vec4ViewBinding,
  vec4Usable,
} from "../util/buffer.mjs";
import { createBindGroup } from "../util/bindgroup.mjs";
import { runComputePass, submit } from "../util/compute.mjs";
import { extractResult } from "../util/result.mjs";
import { extractTimestamp } from "../util/benchmark.mjs";
import { getPipeline } from "../util/pipeline.mjs";
import { GpuMatrix } from "../classes/GpuMatrix.mjs";
import { requireWorkgroupCount } from "../util/workgroup.mjs";
import { prefersLargeTile } from "../util/tiles.mjs";
import { BM_SMALL, BN_SMALL, BM_LARGE, BN_LARGE } from "../util/constants.mjs";
import { requireGpuDevice, requireSameDevice } from "../util/device.mjs";
import {
  requireOneOf,
  requireScalar,
  requireIntegers,
  requireNonNegative,
  requirePositive,
  requireOperand,
  requireSameResidency,
  requireMatrixStorage,
} from "../util/validate.mjs";
import { layoutOf, flipTrans } from "../util/layout.mjs";

export async function sgemmtr(
  device,
  uplo,
  transA,
  transB,
  m,
  n,
  k,
  alpha,
  A,
  lda,
  B,
  ldb,
  beta,
  C,
  ldc,
  layout = "row-major",
) {
  // Validate arguments
  // Before any GPU work; the steps from here on follow src/README.md.
  requireGpuDevice(device);
  requireSameDevice(device, "sgemmtr", { A, B, C });
  requireOneOf("uplo", uplo, ["lower", "upper"]);
  requireOneOf("transA", transA, ["no-transpose", "transpose"]);
  requireOneOf("transB", transB, ["no-transpose", "transpose"]);
  requireOneOf("layout", layout, ["row-major", "column-major"]);
  requireScalar("alpha", alpha);
  requireScalar("beta", beta);
  requireIntegers({ m, n, k, lda, ldb, ldc });
  requireOperand("A", A, Float32Array, GpuMatrix);
  requireOperand("B", B, Float32Array, GpuMatrix);
  requireOperand("C", C, Float32Array, GpuMatrix);
  // A, B and C all live on the GPU or all on the host.
  const onGpu = requireSameResidency({ A, B }, "C", C);
  requireNonNegative({ m, n, k });
  requirePositive({ lda, ldb, ldc });

  // Early return: empty C
  // Nothing to compute, and no shapes to check.
  if (m === 0 || n === 0) return onGpu ? {} : { C };

  // Validate shapes
  // As the caller sees them: A is m×k (k×m transposed), B is k×n (n×k
  // transposed), C is m×n.
  requireMatrixStorage("A", A, lda, "lda", {
    rows: transA === "no-transpose" ? m : k,
    cols: transA === "no-transpose" ? k : m,
    layout: layoutOf(A, layout),
  });
  requireMatrixStorage("B", B, ldb, "ldb", {
    rows: transB === "no-transpose" ? k : n,
    cols: transB === "no-transpose" ? n : k,
    layout: layoutOf(B, layout),
  });
  requireMatrixStorage("C", C, ldc, "ldc", {
    rows: m,
    cols: n,
    layout: layoutOf(C, layout),
  });

  // Early return: C unchanged
  // Reference BLAS quick return: alpha = 0 or k = 0 with beta = 1 leaves C
  // as it is — no GPU work at all.
  if ((alpha === 0 || k === 0) && beta === 1) return onGpu ? {} : { C };

  // Row-major view
  // As sgemm: column-major A or B is read as its transpose; column-major C
  // is computed as C^T = op(B)^T op(A)^T. C^T's triangle is the other one,
  // so uplo flips with it.
  if (layoutOf(A, layout) === "column-major") transA = flipTrans(transA);
  if (layoutOf(B, layout) === "column-major") transB = flipTrans(transB);
  if (layoutOf(C, layout) === "column-major") {
    [A, B, lda, ldb, m, n] = [B, A, ldb, lda, n, m];
    [transA, transB] = [flipTrans(transB), flipTrans(transA)];
    uplo = uplo === "lower" ? "upper" : "lower";
  }

  // alpha = 0
  // C := beta*C on the triangle, and A and B are never read — the kernel
  // runs with k = 0 (no multiply; it already zeroes the product term), and
  // host arrays aren't uploaded: one small placeholder stands in for both.
  const skipAB = alpha === 0;

  // Tile choice
  // sgemm's own kernels with their triangle mask (uplo): tiles wholly outside
  // the triangle are skipped. Large tiles only where they won this device's
  // one-time measurement — see util/tiles.mjs.
  const largeWgX = Math.ceil(n / BN_LARGE);
  const largeWgY = Math.ceil(m / BM_LARGE);
  const useLargeTile = await prefersLargeTile(device, m, n);

  // Compile
  const pipeline = await getPipeline(
    device,
    useLargeTile ? "sgemm_large" : "sgemm_small",
  );

  // Each is null until made: a failed upload leaves the rest uncreated, and
  // the finally below skips them.
  let unread = null;
  let ABuffer = null;
  let BBuffer = null;
  let CBuffer = null;
  let paramsBuffer = null;

  try {
    // Upload
    // A GpuMatrix is already on the GPU. At alpha = 0 neither A nor B is read,
    // so one 16-byte placeholder stands in for both host arrays. C is always
    // uploaded: the kernel writes only its triangle, and the rest must come
    // back as it was.
    unread =
      skipAB && !onGpu
        ? createStorageBuffer(device, 16, "sgemmtr-unread")
        : null;
    ABuffer = unread ?? operandBuffer(device, A, "sgemmtr-A");
    BBuffer = unread ?? operandBuffer(device, B, "sgemmtr-B");
    CBuffer = operandBuffer(device, C, "sgemmtr-C", true);

    // Vectorized loads, for the kernel's view: A stored m×k (k×m transposed),
    // B stored k×n (n×k transposed).
    const [aRows, aCols] = transA === "no-transpose" ? [m, k] : [k, m];
    const [bRows, bCols] = transB === "no-transpose" ? [k, n] : [n, k];
    const useVecA = !skipAB && vec4Usable(ABuffer, lda, aRows, aCols);
    const useVecB = !skipAB && vec4Usable(BBuffer, ldb, bRows, bCols);

    // The shader's Params struct, field by field.
    paramsBuffer = createParamsBuffer(
      device,
      [
        u32(m),
        u32(n),
        u32(skipAB ? 0 : k), // k = 0: no multiply when A and B are skipped
        f32(alpha),
        f32(beta),
        u32(lda),
        u32(ldb),
        u32(ldc),
        u32(Number(transA === "transpose")),
        u32(Number(transB === "transpose")),
        u32(Number(useVecA)),
        u32(Number(useVecB)),
        u32(uplo === "lower" ? 1 : 2), // the triangle mask: 1 = lower, 2 = upper
        u32(0), // offA, offB, offC: whole buffers
        u32(0),
        u32(0),
        u32(0), // kTri: dense operands
      ],
      "sgemmtr-params",
    );

    // Bind
    const bindGroup = createBindGroup(device, pipeline.getBindGroupLayout(0), [
      ABuffer,
      vec4ViewBinding(device, ABuffer),
      BBuffer,
      vec4ViewBinding(device, BBuffer),
      CBuffer,
      paramsBuffer,
    ]);

    // Dispatch
    const wgCount = useLargeTile
      ? {
          x: requireWorkgroupCount(device, largeWgX, "sgemmtr", "x"),
          y: requireWorkgroupCount(device, largeWgY, "sgemmtr", "y"),
        }
      : {
          x: requireWorkgroupCount(
            device,
            Math.ceil(n / BN_SMALL),
            "sgemmtr",
            "x",
          ),
          y: requireWorkgroupCount(
            device,
            Math.ceil(m / BM_SMALL),
            "sgemmtr",
            "y",
          ),
        };
    const { commandEncoder, ts } = runComputePass(
      device,
      pipeline,
      bindGroup,
      wgCount,
    );

    // Read back
    const readBuffer = onGpu
      ? null
      : stageReadback(device, commandEncoder, CBuffer);

    submit(device, commandEncoder);

    const gpuTimeMs = await extractTimestamp(ts);

    if (onGpu) {
      if (gpuTimeMs !== undefined) return { gpuTimeMs };
      return {};
    }

    const result = await extractResult(readBuffer, Float32Array);
    if (gpuTimeMs !== undefined) return { C: result, gpuTimeMs };
    return { C: result };
  } finally {
    // Destroy
    // The buffers this call made; GpuMatrix operands keep their own.
    if (!onGpu) destroyBuffers(unread ?? [ABuffer, BBuffer], CBuffer);
    destroyBuffers(paramsBuffer);
  }
}
