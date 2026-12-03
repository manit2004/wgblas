import {
  operandBuffer,
  outputBuffer,
  holdsOnlyMatrix,
  createParamsBuffer,
  u32,
  f32,
  createStorageBuffer,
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
import { TILE_WG_2D } from "../util/constants.mjs";
import { requireGpuDevice, requireSameDevice } from "../util/device.mjs";
import {
  requireOneOf,
  requireScalar,
  requireIntegers,
  requireNonNegative,
  requireOperand,
  requireSameResidency,
  requireMatrixStorage,
  requireSquareStorage,
} from "../util/validate.mjs";
import { layoutOf, flipTrans } from "../util/layout.mjs";

// ssymm: C := alpha*A*B + beta*C (side='left') or alpha*B*A + beta*C
// (side='right'), A symmetric. No fused kernel — symmetrize then sgemm,
// both on one command encoder. See symmetrize.wesl.
export async function ssymm(
  device,
  side,
  uplo,
  m,
  n,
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
  requireSameDevice(device, "ssymm", { A, B, C });
  requireOneOf("side", side, ["left", "right"]);
  requireOneOf("uplo", uplo, ["lower", "upper"]);
  requireOneOf("layout", layout, ["row-major", "column-major"]);
  requireScalar("alpha", alpha);
  requireScalar("beta", beta);
  requireIntegers({ m, n, lda, ldb, ldc });
  requireOperand("A", A, Float32Array, GpuMatrix);
  requireOperand("B", B, Float32Array, GpuMatrix);
  requireOperand("C", C, Float32Array, GpuMatrix);
  // A, B and C all live on the GPU or all on the host.
  const onGpu = requireSameResidency({ A, B }, "C", C);
  requireNonNegative({ m, n });

  // Early return: empty C
  // Nothing to compute, and no shapes to check.
  if (m === 0 || n === 0) return onGpu ? {} : { C };

  // Validate shapes
  // A is symmetric, m×m (side = 'left') or n×n ('right'); B and C are m×n.
  // (The size checks also cover lda, ldb and ldc being positive.)
  const aOrder = side === "left" ? m : n;
  requireSquareStorage("A", A, lda, "lda", aOrder, side === "left" ? "m" : "n");
  requireMatrixStorage("B", B, ldb, "ldb", {
    rows: m,
    cols: n,
    layout: layoutOf(B, layout),
  });
  requireMatrixStorage("C", C, ldc, "ldc", {
    rows: m,
    cols: n,
    layout: layoutOf(C, layout),
  });

  // Row-major view
  // A is first made dense (the symmetrize pass), row-major, then multiplied
  // by B with sgemm's kernel: X op(Y), X = Adense and Y = B for side =
  // 'left', the other way round for 'right'. A column-major A holds its
  // other triangle, so uplo flips for the symmetrize; a column-major B is
  // read as its transpose; a column-major C is computed as C^T, which swaps
  // X and Y and m and n.
  const uploOfA =
    layoutOf(A, layout) === "column-major"
      ? uplo === "lower"
        ? "upper"
        : "lower"
      : uplo;
  const transB =
    layoutOf(B, layout) === "column-major" ? "transpose" : "no-transpose";
  const transDense = "no-transpose"; // Adense is always row-major
  let [mg, ng] = [m, n];
  const kg = aOrder;
  let transX = side === "left" ? transDense : transB;
  let transY = side === "left" ? transB : transDense;
  let swapXY = side === "right"; // whether B plays X (and Adense Y)
  if (layoutOf(C, layout) === "column-major") {
    [transX, transY] = [flipTrans(transY), flipTrans(transX)];
    swapXY = !swapXY;
    [mg, ng] = [ng, mg];
  }

  // Early return: C unchanged
  // Reference BLAS quick return: alpha = 0 with beta = 1 leaves C as it is —
  // no GPU work at all.
  if (alpha === 0 && beta === 1) return onGpu ? {} : { C };

  // alpha = 0
  // C := beta*C, and A and B are never read — no symmetrize pass, no dense
  // copy of A, no uploads; the gemm runs with k = 0 (no multiply; it already
  // zeroes the product term) on a small placeholder for both.
  const skipAB = alpha === 0;

  // Tile choice
  // Large tiles only where they won this device's one-time measurement —
  // see util/tiles.mjs.
  const ldDense = aOrder; // Adense is tightly packed, row-major
  const largeWgX = Math.ceil(ng / BN_LARGE);
  const largeWgY = Math.ceil(mg / BM_LARGE);
  const useLargeTile = await prefersLargeTile(device, mg, ng);

  // Compile
  const gemmPipeline = await getPipeline(
    device,
    useLargeTile ? "sgemm_large" : "sgemm_small",
  );
  const symPipeline = await getPipeline(device, "symmetrize");

  // Each is null until made: a failed upload leaves the rest uncreated, and
  // the finally below skips them.
  let unread = null;
  let ABuffer = null;
  let BBuffer = null;
  let CBuffer = null;
  let AdenseBuffer = null;
  let symParams = null;
  let gemmParams = null;

  try {
    // Upload
    // A GpuMatrix is already on the GPU. At alpha = 0 A and B aren't read
    // or uploaded, and a 16-byte placeholder stands in for both.
    unread = skipAB ? createStorageBuffer(device, 16, "ssymm-unread") : null;
    if (!unread) {
      ABuffer = operandBuffer(device, A, "ssymm-A");
      BBuffer = operandBuffer(device, B, "ssymm-B");
      AdenseBuffer = createStorageBuffer(
        device,
        aOrder * ldDense * 4,
        "ssymm-Adense",
      );
    }
    // beta = 0 makes C write-only: if it holds nothing but the m×n result, the
    // kernel overwrites all of it, so it isn't uploaded. (After the row-major
    // view the kernel sees C as mg×ng with row stride ldc.)
    CBuffer = outputBuffer(
      device,
      C,
      "ssymm-C",
      beta === 0 && holdsOnlyMatrix(C.length, mg, ng, ldc),
    );

    // The symmetrize pass's Params struct.
    if (!skipAB)
      symParams = createParamsBuffer(
        device,
        [u32(aOrder), u32(lda), u32(ldDense), u32(uploOfA === "upper" ? 1 : 0)],
        "ssymm-sym-params",
      );

    // X and Y and their own ld, as swapXY says.
    const XBuffer = unread ?? (swapXY ? BBuffer : AdenseBuffer);
    const ldX = swapXY ? ldb : ldDense;
    const YBuffer = unread ?? (swapXY ? AdenseBuffer : BBuffer);
    const ldY = swapXY ? ldDense : ldb;
    // Vectorized loads, for the kernel's view: X stored mg×kg (kg×mg
    // transposed), Y stored kg×ng (ng×kg transposed).
    const [xRows, xCols] = transX === "no-transpose" ? [mg, kg] : [kg, mg];
    const [yRows, yCols] = transY === "no-transpose" ? [kg, ng] : [ng, kg];
    const useVecA = !skipAB && vec4Usable(XBuffer, ldX, xRows, xCols);
    const useVecB = !skipAB && vec4Usable(YBuffer, ldY, yRows, yCols);

    // The gemm's Params struct, field by field.
    gemmParams = createParamsBuffer(
      device,
      [
        u32(mg),
        u32(ng),
        u32(skipAB ? 0 : kg), // k = 0: no multiply when A and B are skipped
        f32(alpha),
        f32(beta),
        u32(ldX),
        u32(ldY),
        u32(ldc),
        u32(Number(transX === "transpose")),
        u32(Number(transY === "transpose")),
        u32(Number(useVecA)),
        u32(Number(useVecB)),
        u32(0), // uplo: all of C
        u32(0), // offA, offB, offC: whole buffers
        u32(0),
        u32(0),
        u32(0), // kTri: Adense is fully dense
      ],
      "ssymm-gemm-params",
    );

    // Bind
    const symBindGroup =
      !skipAB &&
      createBindGroup(device, symPipeline.getBindGroupLayout(0), [
        ABuffer,
        AdenseBuffer,
        symParams,
      ]);
    const gemmBindGroup = createBindGroup(
      device,
      gemmPipeline.getBindGroupLayout(0),
      [
        XBuffer,
        vec4ViewBinding(device, XBuffer),
        YBuffer,
        vec4ViewBinding(device, YBuffer),
        CBuffer,
        gemmParams,
      ],
    );

    // Dispatch
    const gemmWgCount = useLargeTile
      ? {
          x: requireWorkgroupCount(device, largeWgX, "ssymm", "x"),
          y: requireWorkgroupCount(device, largeWgY, "ssymm", "y"),
        }
      : {
          x: requireWorkgroupCount(
            device,
            Math.ceil(ng / BN_SMALL),
            "ssymm",
            "x",
          ),
          y: requireWorkgroupCount(
            device,
            Math.ceil(mg / BM_SMALL),
            "ssymm",
            "y",
          ),
        };
    const { commandEncoder, querySet } = beginTimedEncoder(device);
    const symDesc = querySet
      ? { timestampWrites: { querySet, beginningOfPassWriteIndex: 0 } }
      : undefined;
    // The timestamps bracket both passes — or the gemm alone at alpha = 0.
    const gemmDesc = querySet
      ? {
          timestampWrites: {
            querySet,
            endOfPassWriteIndex: 1,
            ...(skipAB && { beginningOfPassWriteIndex: 0 }),
          },
        }
      : undefined;
    if (!skipAB)
      encodePass(
        commandEncoder,
        symPipeline,
        symBindGroup,
        {
          x: Math.ceil(aOrder / TILE_WG_2D),
          y: Math.ceil(aOrder / TILE_WG_2D),
        },
        symDesc,
      );
    encodePass(
      commandEncoder,
      gemmPipeline,
      gemmBindGroup,
      gemmWgCount,
      gemmDesc,
    );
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
    destroyBuffers(unread, AdenseBuffer, symParams, gemmParams);
    if (!onGpu) destroyBuffers(ABuffer, BBuffer, CBuffer);
  }
}
