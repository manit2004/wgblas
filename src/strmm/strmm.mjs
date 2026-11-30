import {
  operandBuffer,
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
  requireMatchingResidency,
  requireMatrixStorage,
  requireSquareStorage,
} from "../util/validate.mjs";
import { layoutOf, flipTrans } from "../util/layout.mjs";

// strmm: B := alpha*op(A)*B (side='left') or alpha*B*op(A) (side='right'), A
// triangular. Triangularize then sgemm, one command encoder. B is both
// input and output, so gemm writes to a fresh buffer (no aliasing race),
// copied back into B (GpuMatrix) or read back directly (Float32Array).
export async function strmm(
  device,
  side,
  uplo,
  transA,
  diag,
  m,
  n,
  alpha,
  A,
  lda,
  B,
  ldb,
  layout = "row-major",
) {
  // Validate arguments
  // Before any GPU work; the steps from here on follow src/README.md.
  requireGpuDevice(device);
  requireSameDevice(device, "strmm", { A, B });
  requireOneOf("side", side, ["left", "right"]);
  requireOneOf("uplo", uplo, ["lower", "upper"]);
  requireOneOf("transA", transA, ["no-transpose", "transpose"]);
  requireOneOf("diag", diag, ["unit", "non-unit"]);
  requireOneOf("layout", layout, ["row-major", "column-major"]);
  requireScalar("alpha", alpha);
  requireIntegers({ m, n, lda, ldb });
  requireOperand("A", A, Float32Array, GpuMatrix);
  requireOperand("B", B, Float32Array, GpuMatrix);
  // A and B both live on the GPU or both on the host.
  const onGpu = requireMatchingResidency({ A, B }, Float32Array);
  requireNonNegative({ m, n });

  // Early return: empty B
  // Nothing to compute, and no shapes to check.
  if (m === 0 || n === 0) return onGpu ? {} : { B };

  // Validate shapes
  // A is triangular, m×m (side = 'left') or n×n ('right'); B is m×n,
  // overwritten in place with the same ldb. (The size checks also cover lda
  // and ldb being positive.)
  const aOrder = side === "left" ? m : n;
  requireSquareStorage("A", A, lda, "lda", aOrder, side === "left" ? "m" : "n");
  requireMatrixStorage("B", B, ldb, "ldb", {
    rows: m,
    cols: n,
    layout: layoutOf(B, layout),
  });

  // Row-major view
  // A is first made dense as op(A), zero outside its triangle (the
  // triangularize pass), row-major; then multiplied by B with sgemm's
  // kernel: X op(Y), X = Adense and Y = B for side = 'left', the other way
  // round for 'right'. A column-major A is read as its transpose, which also
  // swaps the triangle; a column-major B is read as its transpose and the
  // result computed as B^T, which swaps X and Y and m and n.
  const aColMajor = layoutOf(A, layout) === "column-major";
  const uploOfA = aColMajor ? (uplo === "lower" ? "upper" : "lower") : uplo;
  const transOfA = aColMajor ? flipTrans(transA) : transA;
  const bColMajor = layoutOf(B, layout) === "column-major";
  const transB = bColMajor ? "transpose" : "no-transpose";
  const transDense = "no-transpose"; // Adense already embodies op(A)
  let [mg, ng] = [m, n];
  const kg = aOrder;
  let transX = side === "left" ? transDense : transB;
  let transY = side === "left" ? transB : transDense;
  let swapXY = side === "right"; // whether B plays X (and Adense Y)
  if (bColMajor) {
    [transX, transY] = [flipTrans(transY), flipTrans(transX)];
    swapXY = !swapXY;
    [mg, ng] = [ng, mg];
  }

  // alpha = 0
  // B := 0 without reading A — no upload of A, no triangularize pass, no
  // dense copy; the gemm runs with k = 0 (no multiply; the kernel already
  // zeroes the product term) on a small placeholder, writing zeros over the
  // m×n result. B is still seeded into the output, which keeps its stride
  // padding.
  const skipA = alpha === 0;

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
  const triPipeline = await getPipeline(device, "triangularize");

  // Each is null until made: a failed upload leaves the rest uncreated, and
  // the finally below skips them.
  let unread = null;
  let ABuffer = null;
  let BBuffer = null;
  let AdenseBuffer = null;
  let outBuffer = null;
  let triParams = null;
  let gemmParams = null;
  let outBufferAdopted = false; // true once B._buf is repointed at outBuffer

  try {
    // Upload
    // A GpuMatrix is already on the GPU. At alpha = 0 A isn't read, and a
    // 16-byte placeholder stands in for it. B is both input and output, so
    // the gemm writes a fresh buffer (no aliasing race), seeded from B so
    // stride padding the m×n write never touches keeps B's own bytes.
    if (skipA) unread = createStorageBuffer(device, 16, "strmm-unread");
    else ABuffer = operandBuffer(device, A, "strmm-A");
    // COPY_SRC: B also seeds the output buffer.
    BBuffer = operandBuffer(device, B, "strmm-B", true);
    if (!skipA)
      AdenseBuffer = createStorageBuffer(
        device,
        aOrder * ldDense * 4,
        "strmm-Adense",
      );
    // After the row-major view the output is mg rows of ldb. COPY_DST: seeded
    // from B. COPY_SRC: read back, or adopted by B.
    outBuffer = createStorageBuffer(
      device,
      mg * ldb * 4,
      "strmm-out",
      GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    );

    // The triangularize pass's Params struct.
    if (!skipA)
      triParams = createParamsBuffer(
        device,
        [
          u32(aOrder),
          u32(lda),
          u32(ldDense),
          u32(uploOfA === "upper" ? 1 : 0),
          u32(Number(transOfA === "transpose")),
          u32(Number(diag === "unit")),
        ],
        "strmm-tri-params",
      );

    // X and Y and their own ld, as swapXY says.
    const XBuffer = unread ?? (swapXY ? BBuffer : AdenseBuffer);
    const ldX = swapXY ? ldb : ldDense;
    const YBuffer = unread ?? (swapXY ? AdenseBuffer : BBuffer);
    const ldY = swapXY ? ldDense : ldb;
    // Vectorized loads, for the kernel's view: X stored mg×kg (kg×mg
    // transposed), Y stored kg×ng (ng×kg transposed).
    const xNot = transX === "no-transpose";
    const yNot = transY === "no-transpose";
    const [xRows, xCols] = xNot ? [mg, kg] : [kg, mg];
    const [yRows, yCols] = yNot ? [kg, ng] : [ng, kg];
    const useVecA = !skipA && vec4Usable(XBuffer, ldX, xRows, xCols);
    const useVecB = !skipA && vec4Usable(YBuffer, ldY, yRows, yCols);
    // Adense holds op(A), zero outside its triangle; read transposed by the
    // gemm it flips. Tell the kernel which k band each tile actually needs.
    const opLower = (transOfA === "no-transpose") === (uploOfA === "lower");
    const denseIsX = !swapXY;
    const denseLower = opLower !== (denseIsX ? !xNot : !yNot);
    const kTri = denseIsX ? (denseLower ? 1 : 2) : denseLower ? 3 : 4;

    // The gemm's Params struct, field by field.
    gemmParams = createParamsBuffer(
      device,
      [
        u32(mg),
        u32(ng),
        u32(skipA ? 0 : kg), // k = 0: no multiply when A is skipped
        f32(alpha),
        f32(0), // beta: strmm has no accumulation term
        u32(ldX),
        u32(ldY),
        u32(ldb),
        u32(Number(transX === "transpose")),
        u32(Number(transY === "transpose")),
        u32(Number(useVecA)),
        u32(Number(useVecB)),
        u32(0), // uplo: all of the output
        u32(0), // offA, offB, offC: whole buffers
        u32(0),
        u32(0),
        u32(skipA ? 0 : kTri), // the k band of the triangular operand
      ],
      "strmm-gemm-params",
    );

    // Bind
    const triBindGroup =
      !skipA &&
      createBindGroup(device, triPipeline.getBindGroupLayout(0), [
        ABuffer,
        AdenseBuffer,
        triParams,
      ]);
    const gemmBindGroup = createBindGroup(
      device,
      gemmPipeline.getBindGroupLayout(0),
      [
        XBuffer,
        vec4ViewBinding(device, XBuffer),
        YBuffer,
        vec4ViewBinding(device, YBuffer),
        outBuffer,
        gemmParams,
      ],
    );

    // Dispatch
    const gemmWgCount = useLargeTile
      ? {
          x: requireWorkgroupCount(device, largeWgX, "strmm", "x"),
          y: requireWorkgroupCount(device, largeWgY, "strmm", "y"),
        }
      : {
          x: requireWorkgroupCount(
            device,
            Math.ceil(ng / BN_SMALL),
            "strmm",
            "x",
          ),
          y: requireWorkgroupCount(
            device,
            Math.ceil(mg / BM_SMALL),
            "strmm",
            "y",
          ),
        };
    const { commandEncoder, querySet } = beginTimedEncoder(device);
    // Seed the output with B's own bytes first. B's buffer may be larger than
    // the output (e.g. a validation-test baseline over-provisioned for a
    // bigger ldb it might later be substituted with).
    commandEncoder.copyBufferToBuffer(
      BBuffer,
      0,
      outBuffer,
      0,
      Math.min(BBuffer.size, outBuffer.size),
    );
    const triDesc = querySet
      ? { timestampWrites: { querySet, beginningOfPassWriteIndex: 0 } }
      : undefined;
    // The timestamps bracket both passes — or the gemm alone at alpha = 0.
    const gemmDesc = querySet
      ? {
          timestampWrites: {
            querySet,
            endOfPassWriteIndex: 1,
            ...(skipA && { beginningOfPassWriteIndex: 0 }),
          },
        }
      : undefined;
    if (!skipA)
      encodePass(
        commandEncoder,
        triPipeline,
        triBindGroup,
        {
          x: Math.ceil(aOrder / TILE_WG_2D),
          y: Math.ceil(aOrder / TILE_WG_2D),
        },
        triDesc,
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
      : stageReadback(device, commandEncoder, outBuffer);

    submit(device, commandEncoder);

    const gpuTimeMs = await extractTimestamp(ts);

    if (onGpu) {
      // Adopt the output as B's own buffer instead of copying into the old
      // one (B._buf has no COPY_DST usage) — cheaper, and no extra usage
      // flag on every GpuMatrix for this one routine.
      destroyBuffers(B._buf);
      B._buf = outBuffer;
      outBufferAdopted = true;
      if (gpuTimeMs !== undefined) return { gpuTimeMs };
      return {};
    }

    const result = await extractResult(readBuffer, Float32Array);
    if (gpuTimeMs !== undefined) return { B: result, gpuTimeMs };
    return { B: result };
  } finally {
    // Destroy
    // The buffers this call made; GpuMatrix operands keep their own (and B
    // keeps the output it adopted).
    destroyBuffers(unread, AdenseBuffer, triParams, gemmParams);
    if (!onGpu) destroyBuffers(ABuffer, BBuffer);
    if (!outBufferAdopted) destroyBuffers(outBuffer);
  }
}
