import {
  operandBuffer,
  createParamsBuffer,
  createStorageBuffer,
  stageReadback,
  destroyBuffers,
  vec4ViewBinding,
  vec4Usable,
} from "../util/buffer.mjs";
import { hasNonFinite, triangleHasNonFinite } from "../util/finite.mjs";
import { createBindGroup } from "../util/bindgroup.mjs";
import { beginTimedEncoder, submit } from "../util/compute.mjs";
import { extractResult } from "../util/result.mjs";
import { resolveTimestamp, extractTimestamp } from "../util/benchmark.mjs";
import { getPipeline } from "../util/pipeline.mjs";
import {
  requireWorkgroupCount,
  requireWorkgroups,
} from "../util/workgroup.mjs";
import { largeTileGridFits, largeTileWins } from "../util/tiles.mjs";
import { GpuMatrix } from "../classes/GpuMatrix.mjs";
import { BM_SMALL, BN_SMALL, BM_LARGE, BN_LARGE } from "../util/constants.mjs";
import { BLOCK_SIZE, STRSM_SMALL_RHS_PER_WG } from "../util/constants.mjs";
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

// A strided 2-D view of a buffer: element (r, c) lives at off + r*rs + c*cs,
// with rs or cs equal to 1 (row- or column-addressed). strsm's gemms read
// and write B and A in place through these instead of gathering every block
// into packed scratch and scattering it back.
const view = (buffer, off, rs, cs) => ({ buffer, off, rs, cs });
const transposed = (v) => ({ ...v, rs: v.cs, cs: v.rs });
const at = (v, r, c) => ({ ...v, off: v.off + r * v.rs + c * v.cs });

function dispatch(pass, wg) {
  if (typeof wg === "number") pass.dispatchWorkgroups(wg);
  else pass.dispatchWorkgroups(wg.x, wg.y, wg.z ?? 1);
}

// Above this many blocks, inverting every diagonal block up front (one
// parallel dispatch) and applying the inverses beats solving each block by
// substitution on the critical path — measured crossover on a GTX 1650 sits
// between 8 blocks (n=512, substitution ahead) and 16 (n=1024, ~8% behind).
const SUBSTITUTION_MAX_BLOCKS = 8;

// From this order and this many right-hand sides on, the inverse path solves
// recursively (see below) instead of updating the rest of B after every
// block. Recursion moves most of the work into a few deep gemms, which pays
// once B is wide enough for those gemms to fill the GPU: measured on a GTX
// 1650 at 1.12–1.62× (order 2048–4096, 1024–4096 right-hand sides) and even
// on an Intel Iris Xe; narrower B left a deep gemm with too few output tiles
// (2048×64, k = 2048: 128 small tiles) and ran up to 1.4× slower.
const RECURSIVE_MIN_ORDER = 2048;
const RECURSIVE_MIN_RHS = 1024;

// Encodes C := alpha*X*Y + beta*C (X mg×kg, Y kg×ng, C mg×ng views) as one
// sgemm dispatch on `pass`. sgemm writes C row-addressed, so a column-
// addressed C runs as C^T = Y^T * X^T instead — sgemm's own layout trick.
function encodeGemm(
  device,
  pass,
  pipelines,
  params,
  X,
  Y,
  C,
  mg,
  ng,
  kg,
  alpha,
  beta,
  kTri = 0,
) {
  // kTri 5/6 marks op(X) as element-triangular; the swap below would move it
  // to the B side, which those modes don't cover.
  if (kTri !== 0 && C.cs !== 1)
    throw new Error("strsm: an element-triangular gemm needs a row-major C.");
  if (C.cs !== 1) {
    [X, Y, C] = [transposed(Y), transposed(X), transposed(C)];
    [mg, ng] = [ng, mg];
  }
  const xNot = X.cs === 1;
  const yNot = Y.cs === 1;
  const ldX = xNot ? X.rs : X.cs;
  const ldY = yNot ? Y.rs : Y.cs;
  // Same vec4 rules as sgemm.mjs, plus the view's own offset alignment.
  const useVecA = vec4Usable(
    X.buffer,
    ldX,
    xNot ? mg : kg,
    xNot ? kg : mg,
    X.off,
  );
  const useVecB = vec4Usable(
    Y.buffer,
    ldY,
    yNot ? kg : ng,
    yNot ? ng : kg,
    Y.off,
  );
  const largeWgX = Math.ceil(ng / BN_LARGE);
  const largeWgY = Math.ceil(mg / BM_LARGE);
  // Large tiles only where they won this device's one-time measurement —
  // see util/tiles.mjs (strsm measures before encoding: largeWins).
  const useLarge = pipelines.largeWins && largeTileGridFits(mg, ng);
  const pipeline = useLarge ? pipelines.large : pipelines.small;
  const gemmParams = params(
    [
      { value: mg, type: "u32" },
      { value: ng, type: "u32" },
      { value: kg, type: "u32" },
      { value: alpha, type: "f32" },
      { value: beta, type: "f32" },
      { value: ldX, type: "u32" },
      { value: ldY, type: "u32" },
      { value: C.rs, type: "u32" }, // ldc
      { value: xNot ? 0 : 1, type: "u32" },
      { value: yNot ? 0 : 1, type: "u32" },
      { value: useVecA ? 1 : 0, type: "u32" },
      { value: useVecB ? 1 : 0, type: "u32" },
      { value: 0, type: "u32" }, // uplo: full C
      { value: X.off, type: "u32" },
      { value: Y.off, type: "u32" },
      { value: C.off, type: "u32" },
      { value: kTri, type: "u32" }, // 0 dense; 5/6 op(X) lower/upper by element
    ],
    "strsm-gemm-params",
  );
  pass.setPipeline(pipeline);
  pass.setBindGroup(
    0,
    createBindGroup(device, pipeline.getBindGroupLayout(0), [
      X.buffer,
      vec4ViewBinding(device, X.buffer),
      Y.buffer,
      vec4ViewBinding(device, Y.buffer),
      C.buffer,
      gemmParams,
    ]),
  );
  pass.dispatchWorkgroups(
    requireWorkgroupCount(
      device,
      useLarge ? largeWgX : Math.ceil(ng / BN_SMALL),
      "strsm",
      "x",
    ),
    requireWorkgroupCount(
      device,
      useLarge ? largeWgY : Math.ceil(mg / BM_SMALL),
      "strsm",
      "y",
    ),
  );
}

// strsm: B := alpha*op(A)^-1*B (side='left') or alpha*B*op(A)^-1 (side='right'),
// A triangular. Blocked over 64-row diagonal blocks, one compute pass. Up to
// SUBSTITUTION_MAX_BLOCKS blocks: strsm_small solves each block in place on
// B, then a gemm does the trailing update (two dispatches per block). More:
// strsv_invert_block inverts every block up front, then apply gemm, scatter
// (block_transfer.wesl) and update gemm per block — or, for a large order and
// a wide B (RECURSIVE_MIN_ORDER, RECURSIVE_MIN_RHS), a recursive solve over
// the blocks whose updates are a few deep gemms. The gemms address B and A in
// place through element offsets.
export async function strsm(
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
  requireSameDevice(device, "strsm", { A, B });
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
  const isUnit = diag === "unit";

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

  // Solve frame
  // A column-major A is read as its transpose, which also swaps the
  // triangle that looks stored. B stays in its own layout: the solve reads
  // and writes it through strided views (see `view` above).
  const aColMajor = layoutOf(A, layout) === "column-major";
  const bColMajor = layoutOf(B, layout) === "column-major";
  const uploEffA = aColMajor ? (uplo === "lower" ? "upper" : "lower") : uplo;
  const transEffA = aColMajor ? flipTrans(transA) : transA;
  // B's stored rows (columns, column-major) and their length.
  const [bOuter, bInner] = bColMajor ? [n, m] : [m, n];

  const otherLen = side === "left" ? n : m;
  const blockIsRow = side === "left";

  // Forward iff op(A) is lower (side='left') — side='right' flips this,
  // since it solves via columns instead of rows.
  const opIsLower = (transEffA === "no-transpose") === (uploEffA === "lower");
  const forward = side === "left" ? opIsLower : !opIsLower;

  const blockStarts = [];
  for (let s = 0; s < aOrder; s += BLOCK_SIZE) blockStarts.push(s);
  if (!forward) blockStarts.reverse();
  const numBlocks = blockStarts.length;

  // Compile
  const smallPipeline = await getPipeline(device, "strsm_small");
  // Host arrays holding ±Infinity/NaN take substitution at any size, so the
  // special values land where stdlib and the reference BLAS put them (see
  // util/finite.mjs). GPU-resident data can't be checked without a readback,
  // so it keeps the inverse path — the difference its docs describe.
  // Only scanned when the size would otherwise take the inverse path.
  const nonFinite =
    numBlocks > SUBSTITUTION_MAX_BLOCKS &&
    !onGpu &&
    (hasNonFinite(B, B.length) ||
      triangleHasNonFinite(A, aOrder, lda, uploEffA === "lower", isUnit));
  const useInverse = numBlocks > SUBSTITUTION_MAX_BLOCKS && !nonFinite;
  const useRecursion =
    useInverse &&
    aOrder >= RECURSIVE_MIN_ORDER &&
    otherLen >= RECURSIVE_MIN_RHS;
  const invertPipeline = useInverse
    ? await getPipeline(device, "strsv_invert_block")
    : null;
  const transferPipeline = useInverse
    ? await getPipeline(device, "block_transfer")
    : null;
  const smallGroups = requireWorkgroupCount(
    device,
    Math.ceil(otherLen / STRSM_SMALL_RHS_PER_WG),
    "strsm",
  );
  const gemmPipelines = {
    small: await getPipeline(device, "sgemm_small"),
    large: await getPipeline(device, "sgemm_large"),
    largeWins: await largeTileWins(device),
  };

  // Each is null until made: a failed upload leaves the rest uncreated, and
  // the finally below skips them.
  let ABuffer = null;
  let BBuffer = null;
  let AinvBuffer = null;
  let Xblock = null;
  let Xall = null;

  const paramsBuffers = [];
  function params(entries, label) {
    const buf = createParamsBuffer(device, entries, label);
    paramsBuffers.push(buf);
    return buf;
  }

  try {
    // Upload
    // A GpuMatrix is already on the GPU; B is solved in place.
    ABuffer = operandBuffer(device, A, "strsm-A");
    BBuffer = operandBuffer(device, B, "strsm-B", true);
    if (useInverse)
      AinvBuffer = createStorageBuffer(
        device,
        numBlocks * BLOCK_SIZE * BLOCK_SIZE * 4,
        "strsm-Ainv",
      );
    // The recursive solve's packed solution, B's shape (see below).
    if (useRecursion)
      Xall = createStorageBuffer(device, aOrder * otherLen * 4, "strsm-Xall");
    // The block just solved, packed, for the trailing update (which can't
    // bind B read-only while it writes B). Unused for one block.
    Xblock = createStorageBuffer(
      device,
      (numBlocks > 1 ? BLOCK_SIZE * otherLen : 4) * 4,
      "strsm-Xblock",
    );

    // Views in the solve frame: Bt(b, o) is B with the blocked axis first
    // (B itself for side='left', B^T for 'right'), and Lt(i, j) the op(A)
    // entry coupling unknown j into equation i there (op(A)^T for 'right',
    // since X*op(A) = B is op(A)^T * X^T = B^T).
    const Bv = bColMajor ? view(BBuffer, 0, 1, ldb) : view(BBuffer, 0, ldb, 1);
    const Bt = side === "left" ? Bv : transposed(Bv);
    const opA =
      transEffA === "transpose"
        ? view(ABuffer, 0, 1, lda)
        : view(ABuffer, 0, lda, 1);
    const Lt = side === "left" ? opA : transposed(opA);
    const Xt = view(Xblock, 0, otherLen, 1);

    // Bind and dispatch
    // Every dispatch goes in ONE compute pass, as in strsv: each dispatch is
    // still its own synchronization scope (WebGPU orders them and makes each
    // one's storage writes visible to the next), but a pass per dispatch
    // added a fixed cost that dominated the long chain of small steps.
    const { commandEncoder, querySet, passDescriptor } =
      beginTimedEncoder(device);
    const pass = commandEncoder.beginComputePass(passDescriptor);
    const gemm = (X, Y, C, mg, ng, kg, alphaG, betaG, kTri = 0) =>
      encodeGemm(
        device,
        pass,
        gemmPipelines,
        params,
        X,
        Y,
        C,
        mg,
        ng,
        kg,
        alphaG,
        betaG,
        kTri,
      );

    // Substitution solve of one diagonal block, in place on B through views
    // (see strsm_small.wesl); xLd > 0 also leaves a packed copy in Xblock.
    const solve = (Av, Bv2, order, alphaS, xLd) => {
      const solveParams = params(
        [
          { value: order, type: "u32" },
          { value: otherLen, type: "u32" }, // nrhs
          { value: Av.off, type: "u32" },
          { value: Av.rs, type: "u32" },
          { value: Av.cs, type: "u32" },
          { value: Bv2.off, type: "u32" },
          { value: Bv2.rs, type: "u32" },
          { value: Bv2.cs, type: "u32" },
          { value: forward ? 0 : 1, type: "u32" }, // backward
          { value: isUnit ? 1 : 0, type: "u32" },
          { value: alphaS, type: "f32" }, // applied as B is read in
          { value: xLd, type: "u32" },
          { value: 0, type: "u32" }, // skipZero: strsv's only
        ],
        "strsm-solve-params",
      );
      pass.setPipeline(smallPipeline);
      pass.setBindGroup(
        0,
        createBindGroup(device, smallPipeline.getBindGroupLayout(0), [
          ABuffer,
          BBuffer,
          solveParams,
          Xblock,
        ]),
      );
      pass.dispatchWorkgroups(smallGroups);
    };

    if (alpha === 0) {
      // BLAS: alpha=0 means B must become a literal zero, not 0*B (which
      // leaks NaN/Inf). sgemm with k=0 (X/Y never read, so Xblock is a safe
      // dummy for both) and beta=0 writes it without reading B.
      const dummy = view(Xblock, 0, 1, 1);
      gemm(dummy, dummy, view(BBuffer, 0, ldb, 1), bOuter, bInner, 0, 0, 0);
    } else if (numBlocks === 1) {
      // One block: the whole solve is a single dispatch, alpha on read-in.
      solve(Lt, Bt, aOrder, alpha, 0);
    } else {
      // Pre-scale B by alpha once (no per-block alpha handling), as sgemm
      // with k=0 and beta=alpha: C := 0 + alpha*C over just the m×n matrix,
      // leaving stride padding alone (a flat sscal over B scaled it too).
      // alpha=0 never gets here — see the literal zero-write above.
      if (alpha !== 1.0) {
        const dummy = view(Xblock, 0, 1, 1);
        gemm(
          dummy,
          dummy,
          view(BBuffer, 0, ldb, 1),
          bOuter,
          bInner,
          0,
          0,
          alpha,
        );
      }

      if (!useInverse) {
        for (const blockStart of blockStarts) {
          const blockEnd = Math.min(blockStart + BLOCK_SIZE, aOrder);
          const blockLen = blockEnd - blockStart;

          // 1) solve the diagonal block in place (B already holds alpha*B
          // minus every earlier block's contribution), packed copy to Xblock.
          solve(
            at(Lt, blockStart, blockStart),
            at(Bt, blockStart, 0),
            blockLen,
            1,
            otherLen,
          );

          // 2) trailing update, in place: Bt[rest] -= Lt[rest, block] * Xt.
          const rangeStart = forward ? blockEnd : 0;
          const rangeEnd = forward ? aOrder : blockStart;
          if (rangeStart >= rangeEnd) continue;
          gemm(
            at(Lt, rangeStart, blockStart),
            Xt,
            at(Bt, rangeStart, 0),
            rangeEnd - rangeStart,
            otherLen,
            blockLen,
            -1,
            1,
          );
        }
      } else {
        // Every diagonal block's inverse, fully parallel, one workgroup per block.
        const invertParams = params(
          [
            { value: aOrder, type: "u32" },
            { value: lda, type: "u32" },
            { value: transEffA === "transpose" ? 1 : 0, type: "u32" },
            { value: uploEffA === "upper" ? 1 : 0, type: "u32" },
            { value: isUnit ? 1 : 0, type: "u32" },
          ],
          "strsm-invert-params",
        );
        pass.setPipeline(invertPipeline);
        pass.setBindGroup(
          0,
          createBindGroup(device, invertPipeline.getBindGroupLayout(0), [
            ABuffer,
            AinvBuffer,
            invertParams,
          ]),
        );
        pass.dispatchWorkgroups(numBlocks);

        if (useRecursion) {
          // Recursive over the blocks (Charara, Ltaief & Keyes, "Redesigning
          // triangular dense matrix computations on GPUs", Euro-Par 2016):
          // solve the first half, take it out of the second half with ONE
          // gemm of depth k = half the order, solve the second half (backward
          // solves mirror it). Same flops as a trailing update per block, but
          // most of them land in a few deep gemms, and B is read and written
          // O(log n) times instead of once per block.
          //
          // A gemm can't read B while it writes B (one buffer can't be bound
          // read-only and writable in a dispatch), so every block's solution
          // goes to Xall, a packed copy of B's shape, which the gemms read;
          // one copy back into B at the end replaces a scatter per block.
          const Xv = view(Xall, 0, otherLen, 1);
          const leaf = (b) => {
            const blockStart = b * BLOCK_SIZE;
            const blockLen = Math.min(BLOCK_SIZE, aOrder - blockStart);
            const ainvOff = b * BLOCK_SIZE * BLOCK_SIZE;
            const Minv =
              side === "left"
                ? view(AinvBuffer, ainvOff, 1, BLOCK_SIZE)
                : view(AinvBuffer, ainvOff, BLOCK_SIZE, 1);
            // Structural zeros of the triangular inverse add exactly 0
            // (sgemm's kTri 5/6), not 0 · Inf from an Infinity or NaN in B.
            gemm(
              Minv,
              at(Bt, blockStart, 0),
              at(Xv, blockStart, 0),
              blockLen,
              otherLen,
              blockLen,
              1,
              0,
              forward ? 5 : 6,
            );
          };
          // Blocks [b0, b1), natural order.
          const solveRange = (b0, b1) => {
            if (b1 - b0 === 1) return leaf(b0);
            const mid = b0 + Math.floor((b1 - b0) / 2);
            const r0 = b0 * BLOCK_SIZE;
            const rm = mid * BLOCK_SIZE;
            const r1 = Math.min(b1 * BLOCK_SIZE, aOrder);
            if (forward) {
              solveRange(b0, mid);
              // B[rm:r1] -= Lt[rm:r1, r0:rm] · X[r0:rm]
              gemm(
                at(Lt, rm, r0),
                at(Xv, r0, 0),
                at(Bt, rm, 0),
                r1 - rm,
                otherLen,
                rm - r0,
                -1,
                1,
              );
              solveRange(mid, b1);
            } else {
              solveRange(mid, b1);
              // B[r0:rm] -= Lt[r0:rm, rm:r1] · X[rm:r1]
              gemm(
                at(Lt, r0, rm),
                at(Xv, rm, 0),
                at(Bt, r0, 0),
                rm - r0,
                otherLen,
                r1 - rm,
                -1,
                1,
              );
              solveRange(b0, mid);
            }
          };
          solveRange(0, numBlocks);

          // Every block's solution, back into B in one copy.
          const copyParams = params(
            [
              { value: 0, type: "u32" },
              { value: aOrder, type: "u32" },
              { value: 0, type: "u32" },
              { value: otherLen, type: "u32" },
              { value: ldb, type: "u32" },
              { value: bColMajor ? 1 : 0, type: "u32" },
              { value: blockIsRow ? 1 : 0, type: "u32" },
              { value: 0, type: "u32" }, // overwrite
            ],
            "strsm-copy-params",
          );
          pass.setPipeline(transferPipeline);
          pass.setBindGroup(
            0,
            createBindGroup(device, transferPipeline.getBindGroupLayout(0), [
              Xall,
              BBuffer,
              copyParams,
            ]),
          );
          dispatch(pass, requireWorkgroups(device, "strsm", aOrder, otherLen));
        } else {
          // Per block: apply its inverse, scatter it into B, update the rest.
          for (const blockStart of blockStarts) {
            const blockEnd = Math.min(blockStart + BLOCK_SIZE, aOrder);
            const blockLen = blockEnd - blockStart;
            const blockIndex = blockStart / BLOCK_SIZE;

            // 1) apply: Xt := Lt_block^-1 * Bt[block], read straight out of B.
            // Lt's diagonal block inverts to Ainv's block (side='left') or its
            // transpose (side='right'); Ainv blocks are stored column-major.
            const ainvOff = blockIndex * BLOCK_SIZE * BLOCK_SIZE;
            const Minv =
              side === "left"
                ? view(AinvBuffer, ainvOff, 1, BLOCK_SIZE)
                : view(AinvBuffer, ainvOff, BLOCK_SIZE, 1);
            // The inverse is triangular like Lt — lower when solving forward —
            // so its structural zeros must add exactly 0 (sgemm's kTri 5/6),
            // not 0 · Inf = NaN from an Infinity or NaN in B.
            gemm(
              Minv,
              at(Bt, blockStart, 0),
              Xt,
              blockLen,
              otherLen,
              blockLen,
              1,
              0,
              forward ? 5 : 6,
            );

            // 2) scatter the solved block back into B.
            const scatterParams = params(
              [
                { value: blockStart, type: "u32" },
                { value: blockLen, type: "u32" },
                { value: 0, type: "u32" },
                { value: otherLen, type: "u32" },
                { value: ldb, type: "u32" },
                { value: bColMajor ? 1 : 0, type: "u32" },
                { value: blockIsRow ? 1 : 0, type: "u32" },
                { value: 0, type: "u32" }, // overwrite
              ],
              "strsm-scatter-params",
            );
            pass.setPipeline(transferPipeline);
            pass.setBindGroup(
              0,
              createBindGroup(device, transferPipeline.getBindGroupLayout(0), [
                Xblock,
                BBuffer,
                scatterParams,
              ]),
            );
            dispatch(
              pass,
              requireWorkgroups(device, "strsm", blockLen, otherLen),
            );

            // 3) trailing update, in place: Bt[rest] -= Lt[rest, block] * Xt.
            const rangeStart = forward ? blockEnd : 0;
            const rangeEnd = forward ? aOrder : blockStart;
            if (rangeStart >= rangeEnd) continue;
            gemm(
              at(Lt, rangeStart, blockStart),
              Xt,
              at(Bt, rangeStart, 0),
              rangeEnd - rangeStart,
              otherLen,
              blockLen,
              -1,
              1,
            );
          }
        }
      }
    }
    pass.end();
    const ts = resolveTimestamp(device, commandEncoder, querySet);
    // Read back
    const readBuffer = onGpu
      ? null
      : stageReadback(device, commandEncoder, BBuffer);

    submit(device, commandEncoder);

    const gpuTimeMs = await extractTimestamp(ts);

    if (onGpu) {
      if (gpuTimeMs !== undefined) return { gpuTimeMs };
      return {};
    }

    const result = await extractResult(readBuffer, Float32Array);
    if (gpuTimeMs !== undefined) return { B: result, gpuTimeMs };
    return { B: result };
  } finally {
    // Destroy
    // The buffers this call made; GpuMatrix operands keep their own.
    if (!onGpu) destroyBuffers(ABuffer, BBuffer);
    destroyBuffers(Xblock, Xall, AinvBuffer, paramsBuffers);
  }
}
