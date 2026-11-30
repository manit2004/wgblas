import {
  operandBuffer,
  uploadBuffer,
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
import { beginTimedEncoder, encodePass, submit } from "../util/compute.mjs";
import { extractResult } from "../util/result.mjs";
import { resolveTimestamp, extractTimestamp } from "../util/benchmark.mjs";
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
  requireSquareStorage,
} from "../util/validate.mjs";
import { layoutOf, flipTrans } from "../util/layout.mjs";

// ssyrk: C := uplo(alpha*op(A)*op(A)^T + beta*C). No dedicated shader —
// sgemmtr's kernel with A duplicated into a separate B buffer (B := A).
export async function ssyrk(
  device,
  uplo,
  trans,
  n,
  k,
  alpha,
  A,
  lda,
  beta,
  C,
  ldc,
  layout = "row-major",
) {
  // Validate arguments
  // Before any GPU work; the steps from here on follow src/README.md.
  requireGpuDevice(device);
  requireSameDevice(device, "ssyrk", { A, C });
  requireOneOf("uplo", uplo, ["lower", "upper"]);
  requireOneOf("trans", trans, ["no-transpose", "transpose"]);
  requireOneOf("layout", layout, ["row-major", "column-major"]);
  requireScalar("alpha", alpha);
  requireScalar("beta", beta);
  requireIntegers({ n, k, lda, ldc });
  requireOperand("A", A, Float32Array, GpuMatrix);
  requireOperand("C", C, Float32Array, GpuMatrix);
  // A and C both live on the GPU or both on the host.
  const onGpu = requireSameResidency({ A }, "C", C);
  requireNonNegative({ n, k });
  requirePositive({ lda, ldc });

  // Early return: empty C
  // Nothing to compute, and no shapes to check.
  if (n === 0) return onGpu ? {} : { C };

  // Validate shapes
  // As the caller sees them: A is n×k (k×n transposed), C is n×n.
  requireMatrixStorage("A", A, lda, "lda", {
    rows: trans === "no-transpose" ? n : k,
    cols: trans === "no-transpose" ? k : n,
    layout: layoutOf(A, layout),
  });
  requireSquareStorage("C", C, ldc, "ldc", n, "n");

  // Row-major view
  // C = op(A) op(A)^T runs as sgemm's C = op(A) op(B) with B := A, so op(B)
  // is the opposite transpose of op(A). Column-major A is read as its
  // transpose; column-major C is computed as C^T, which swaps the two flags
  // and flips the triangle.
  let transA = trans;
  if (layoutOf(A, layout) === "column-major") transA = flipTrans(transA);
  let transB = flipTrans(transA);
  if (layoutOf(C, layout) === "column-major") {
    [transA, transB] = [flipTrans(transB), flipTrans(transA)];
    uplo = uplo === "lower" ? "upper" : "lower";
  }

  // Early return: C unchanged
  // Reference BLAS quick return: alpha = 0 or k = 0 with beta = 1 leaves C
  // as it is — no GPU work at all.
  if ((alpha === 0 || k === 0) && beta === 1) return onGpu ? {} : { C };

  // alpha = 0
  // C := beta*C on the triangle, and A is never read — the kernel runs with
  // k = 0 (no multiply; it already zeroes the product term), and neither A
  // (a host array) nor its copy for B is made: a small placeholder stands in.
  const skipA = alpha === 0;

  // Tile choice
  // sgemm's own kernels with their triangle mask, like sgemmtr, on the n×n
  // C. Large tiles only where they won this device's one-time measurement —
  // see util/tiles.mjs.
  const largeWgX = Math.ceil(n / BN_LARGE);
  const largeWgY = Math.ceil(n / BM_LARGE);
  const useLargeTile = await prefersLargeTile(device, n, n);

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
    // A GpuMatrix is already on the GPU. At alpha = 0 one 16-byte
    // placeholder stands in for A (a host array) and B. C is always
    // uploaded: the kernel writes only its triangle.
    unread = skipA ? createStorageBuffer(device, 16, "ssyrk-unread") : null;
    ABuffer = onGpu ? A._buf : (unread ?? operandBuffer(device, A, "ssyrk-A"));
    CBuffer = operandBuffer(device, C, "ssyrk-C", true);
    // B := A, as a buffer of its own: uploaded again for a host array, or
    // copied on the GPU (in the encoder below) for a GpuMatrix, whose buffer
    // the caller owns.
    BBuffer =
      unread ??
      (onGpu
        ? createStorageBuffer(
            device,
            ABuffer.size,
            "ssyrk-B",
            GPUBufferUsage.COPY_DST,
          )
        : uploadBuffer(device, A, "ssyrk-B", false));

    // Vectorized loads, for the kernel's view: A stored n×k (k×n transposed),
    // and B, the same buffer, read the other way round.
    const [aRows, aCols] = transA === "no-transpose" ? [n, k] : [k, n];
    const [bRows, bCols] = transB === "no-transpose" ? [k, n] : [n, k];
    const useVecA = !skipA && vec4Usable(ABuffer, lda, aRows, aCols);
    const useVecB = !skipA && vec4Usable(BBuffer, lda, bRows, bCols);

    // The shader's Params struct, field by field: sgemm's m = n = n, and B's
    // ld is A's.
    paramsBuffer = createParamsBuffer(
      device,
      [
        u32(n),
        u32(n),
        u32(skipA ? 0 : k), // k = 0: no multiply when A is skipped
        f32(alpha),
        f32(beta),
        u32(lda),
        u32(lda),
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
      "ssyrk-params",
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
          x: requireWorkgroupCount(device, largeWgX, "ssyrk", "x"),
          y: requireWorkgroupCount(device, largeWgY, "ssyrk", "y"),
        }
      : {
          x: requireWorkgroupCount(
            device,
            Math.ceil(n / BN_SMALL),
            "ssyrk",
            "x",
          ),
          y: requireWorkgroupCount(
            device,
            Math.ceil(n / BM_SMALL),
            "ssyrk",
            "y",
          ),
        };
    // Its own encoder (not runComputePass), so the A -> B copy lands strictly
    // before the pass that reads B.
    const { commandEncoder, querySet, passDescriptor } =
      beginTimedEncoder(device);
    if (onGpu && !unread)
      commandEncoder.copyBufferToBuffer(ABuffer, 0, BBuffer, 0, ABuffer.size);
    encodePass(commandEncoder, pipeline, bindGroup, wgCount, passDescriptor);
    const ts = resolveTimestamp(device, commandEncoder, querySet);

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
    // The buffers this call made. B (or the placeholder) is always ours;
    // a GpuMatrix A and C keep their own.
    if (!onGpu && !unread) destroyBuffers(ABuffer);
    destroyBuffers(BBuffer);
    if (!onGpu) destroyBuffers(CBuffer);
    destroyBuffers(paramsBuffer);
  }
}
