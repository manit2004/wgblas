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

// ssyr2k: C := uplo(alpha*op(A)*op(B)^T + alpha*op(B)*op(A)^T + beta*C). No
// dedicated shader — two sgemmtr passes on one encoder, second with beta=1.
export async function ssyr2k(
  device,
  uplo,
  trans,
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
  requireSameDevice(device, "ssyr2k", { A, B, C });
  requireOneOf("uplo", uplo, ["lower", "upper"]);
  requireOneOf("trans", trans, ["no-transpose", "transpose"]);
  requireOneOf("layout", layout, ["row-major", "column-major"]);
  requireScalar("alpha", alpha);
  requireScalar("beta", beta);
  requireIntegers({ n, k, lda, ldb, ldc });
  requireOperand("A", A, Float32Array, GpuMatrix);
  requireOperand("B", B, Float32Array, GpuMatrix);
  requireOperand("C", C, Float32Array, GpuMatrix);
  // A, B and C all live on the GPU or all on the host.
  const onGpu = requireSameResidency({ A, B }, "C", C);
  requireNonNegative({ n, k });
  requirePositive({ lda, ldb, ldc });

  // Early return: empty C
  // Nothing to compute, and no shapes to check.
  if (n === 0) return onGpu ? {} : { C };

  // Validate shapes
  // As the caller sees them: A and B are n×k (k×n transposed), C is n×n.
  const [opRows, opCols] = trans === "no-transpose" ? [n, k] : [k, n];
  requireMatrixStorage("A", A, lda, "lda", {
    rows: opRows,
    cols: opCols,
    layout: layoutOf(A, layout),
  });
  requireMatrixStorage("B", B, ldb, "ldb", {
    rows: opRows,
    cols: opCols,
    layout: layoutOf(B, layout),
  });
  requireSquareStorage("C", C, ldc, "ldc", n, "n");

  // Row-major view
  // C = op(A) op(B)^T + op(B) op(A)^T runs as two of sgemm's passes, each
  // X op(Y)^T. Column-major A or B is read as its transpose; column-major C
  // is computed as C^T, which swaps each pass's operands and flips the
  // triangle.
  const transOfA =
    layoutOf(A, layout) === "column-major" ? flipTrans(trans) : trans;
  const transOfB =
    layoutOf(B, layout) === "column-major" ? flipTrans(trans) : trans;
  const cColMajor = layoutOf(C, layout) === "column-major";
  if (cColMajor) uplo = uplo === "lower" ? "upper" : "lower";
  // One pass: X as it is, Y transposed (C^T: the two swap).
  function passShape(transOwnX, X, ldX, transOwnY, Y, ldY) {
    const transX = transOwnX;
    const transY = flipTrans(transOwnY);
    if (!cColMajor) return { transX, X, ldX, transY, Y, ldY };
    return {
      transX: flipTrans(transY),
      X: Y,
      ldX: ldY,
      transY: flipTrans(transX),
      Y: X,
      ldY: ldX,
    };
  }

  // Early return: C unchanged
  // Reference BLAS quick return: alpha = 0 or k = 0 with beta = 1 leaves C
  // as it is — no GPU work at all.
  if ((alpha === 0 || k === 0) && beta === 1) return onGpu ? {} : { C };

  // alpha = 0
  // C := beta*C on the triangle, and A and B are never read — the first
  // pass runs with k = 0 (no multiply; the kernel already zeroes the product
  // term), the second, which would add exactly 0, doesn't run, and host
  // arrays aren't uploaded: one small placeholder stands in for both.
  const skipAB = alpha === 0;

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
  let paramsBuffer1 = null;
  let paramsBuffer2 = null;

  try {
    // Upload
    // A GpuMatrix is already on the GPU. At alpha = 0 neither A nor B is read,
    // so one 16-byte placeholder stands in for both host arrays. C is always
    // uploaded: the kernel writes only its triangle.
    unread =
      skipAB && !onGpu
        ? createStorageBuffer(device, 16, "ssyr2k-unread")
        : null;
    ABuffer = unread ?? operandBuffer(device, A, "ssyr2k-A");
    BBuffer = unread ?? operandBuffer(device, B, "ssyr2k-B");
    CBuffer = operandBuffer(device, C, "ssyr2k-C", true);

    const pass1 = passShape(transOfA, ABuffer, lda, transOfB, BBuffer, ldb);
    const pass2 = passShape(transOfB, BBuffer, ldb, transOfA, ABuffer, lda);

    // Vectorized loads per pass, for the kernel's view: X stored n×k (k×n
    // transposed), Y the other way round.
    const vecFlags = (p) => {
      const [xRows, xCols] = p.transX === "no-transpose" ? [n, k] : [k, n];
      const [yRows, yCols] = p.transY === "no-transpose" ? [k, n] : [n, k];
      return [
        !skipAB && vec4Usable(p.X, p.ldX, xRows, xCols),
        !skipAB && vec4Usable(p.Y, p.ldY, yRows, yCols),
      ];
    };
    // The shader's Params struct, field by field, for one pass: sgemm's
    // m = n = n.
    const makeParams = (p, betaVal) => {
      const [vecX, vecY] = vecFlags(p);
      return createParamsBuffer(
        device,
        [
          u32(n),
          u32(n),
          u32(skipAB ? 0 : k), // k = 0: no multiply when A and B are skipped
          f32(alpha),
          f32(betaVal),
          u32(p.ldX),
          u32(p.ldY),
          u32(ldc),
          u32(Number(p.transX === "transpose")),
          u32(Number(p.transY === "transpose")),
          u32(Number(vecX)),
          u32(Number(vecY)),
          u32(uplo === "lower" ? 1 : 2), // the triangle mask: 1 = lower, 2 = upper
          u32(0), // offA, offB, offC: whole buffers
          u32(0),
          u32(0),
          u32(0), // kTri: dense operands
        ],
        "ssyr2k-params",
      );
    };
    paramsBuffer1 = makeParams(pass1, beta);
    if (!skipAB) paramsBuffer2 = makeParams(pass2, 1.0);

    // Bind
    const bindPass = (p, params) =>
      createBindGroup(device, pipeline.getBindGroupLayout(0), [
        p.X,
        vec4ViewBinding(device, p.X),
        p.Y,
        vec4ViewBinding(device, p.Y),
        CBuffer,
        params,
      ]);
    const bindGroup1 = bindPass(pass1, paramsBuffer1);
    const bindGroup2 = skipAB ? null : bindPass(pass2, paramsBuffer2);

    // Dispatch
    const wgCount = useLargeTile
      ? {
          x: requireWorkgroupCount(device, largeWgX, "ssyr2k", "x"),
          y: requireWorkgroupCount(device, largeWgY, "ssyr2k", "y"),
        }
      : {
          x: requireWorkgroupCount(
            device,
            Math.ceil(n / BN_SMALL),
            "ssyr2k",
            "x",
          ),
          y: requireWorkgroupCount(
            device,
            Math.ceil(n / BM_SMALL),
            "ssyr2k",
            "y",
          ),
        };
    const { commandEncoder, querySet } = beginTimedEncoder(device);
    // The timestamps bracket both passes — or the first alone at alpha = 0.
    const desc1 = querySet
      ? {
          timestampWrites: {
            querySet,
            beginningOfPassWriteIndex: 0,
            ...(skipAB && { endOfPassWriteIndex: 1 }),
          },
        }
      : undefined;
    const desc2 = querySet
      ? { timestampWrites: { querySet, endOfPassWriteIndex: 1 } }
      : undefined;
    encodePass(commandEncoder, pipeline, bindGroup1, wgCount, desc1);
    if (!skipAB)
      encodePass(commandEncoder, pipeline, bindGroup2, wgCount, desc2);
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
    // The buffers this call made; GpuMatrix operands keep their own.
    if (!onGpu) destroyBuffers(unread ?? [ABuffer, BBuffer], CBuffer);
    destroyBuffers(paramsBuffer1, paramsBuffer2);
  }
}
