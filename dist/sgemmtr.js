import{shaderSources as Tr}from"./core.js";var H=`// sgemm_small: C = alpha * op(A) * op(B) + beta * C \u2014 small-tile half of
// the two-tier autotuned dispatch (see sgemm.mjs and sgemm_large.wgsl).
// BM=BN=32, BK=8, TM=TN=2 \u2014 wins over the large tile below a 6x6=36
// workgroup grid of 64-tiles, where the large tile doesn't have enough
// workgroups to fill the GPU. Same structure as sgemm_large.wgsl (2D
// register-blocked, shared-memory-tiled), just smaller.
//
// A and B are bound twice \u2014 scalar array<f32> and array<vec4<f32>> views of
// the same GPUBuffer (see vec4ViewBinding) \u2014 so each tile load can issue
// 16-byte vector reads along op(A)/op(B)'s contiguous dimension when the
// stride allows it (stride % 4 == 0 keeps every row base 16-byte aligned).
// NUM_THREADS (256) exceeds some small-tile load shapes, so the vectorized
// paths whose lane count doesn't tile exactly guard their As/Bs stores.
//
// col mapped to gid.x for coalesced B/C access (row-major: col contiguous).

const BM: u32 = 32u;
const BN: u32 = 32u;
const BK: u32 = 8u;
const TM: u32 = 2u;
const TN: u32 = 2u;
const THREADS_X: u32 = BN / TN;
const THREADS_Y: u32 = BM / TM;
const NUM_THREADS: u32 = THREADS_X * THREADS_Y; // 256
const STRIDE_A: u32 = NUM_THREADS / BK;
const STRIDE_B: u32 = NUM_THREADS / BN;

@group(0) @binding(0) var<storage, read>       A:  array<f32>;
@group(0) @binding(1) var<storage, read>       A4: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read>       B:  array<f32>;
@group(0) @binding(3) var<storage, read>       B4: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> C:  array<f32>;

struct Params {
  m:      u32,
  n:      u32,
  k:      u32,
  alpha:  f32,
  beta:   f32,
  lda:    u32,
  ldb:    u32,
  ldc:    u32,
  transA: u32, // 0 = no-transpose, 1 = transpose
  transB: u32,
  useVecA: u32, // 1 = A's vec4 view covers every in-bounds element (see vec4Usable)
  useVecB: u32, // 1 = B's vec4 view covers every in-bounds element
  uplo:    u32, // 0 = full C; gemmtr masks: 1 = lower (col <= row), 2 = upper (col >= row)
  offA:    u32, // element offsets into A/B/C \u2014 strsm addresses sub-blocks in place
  offB:    u32, // (vec4 paths need offset % 4 == 0, checked host-side)
  offC:    u32,
  kTri:    u32, // strmm: 0 = dense; 1/2 = op(A) lower/upper, 3/4 = op(B) lower/upper; strsm: 5/6 = op(A) lower/upper by element (termOf)
}

@group(0) @binding(5) var<uniform> params: Params;

var<workgroup> As: array<f32, BM * BK>;
var<workgroup> Bs: array<f32, BK * BN>;

// kTri 5/6 (strsm's block inverses): op(A) is lower/upper triangular element
// by element, and a product past its diagonal (k > row for lower, k < row
// for upper) adds exactly 0 \u2014 the structural zero there times an Infinity or
// NaN in op(B) would otherwise be NaN, in rows the solve never touches.
// Only the kTri >= 5 copy of the dot loop calls it; every other mode runs
// the plain loop.
fn termOf(p: f32, k: u32, row: u32) -> f32 {
  return select(0.0, p, select(k >= row, k <= row, params.kTri == 5u));
}

@compute @workgroup_size(THREADS_X, THREADS_Y)
fn main(
  @builtin(workgroup_id) wid: vec3u,
  @builtin(local_invocation_id) lid: vec3u,
  @builtin(local_invocation_index) tid: u32,
) {
  let blockRow = wid.y * BM;
  let blockCol = wid.x * BN;
  // gemmtr (sgemmtr/ssyrk/ssyr2k): a tile entirely outside the requested
  // triangle writes nothing, so skip it outright \u2014 about half the grid. The
  // test depends only on the workgroup id and a uniform, so the early exit
  // is uniform and comes before any barrier.
  if (params.uplo == 1u && blockCol > blockRow + BM - 1u) { return; }
  if (params.uplo == 2u && blockCol + BN - 1u < blockRow) { return; }
  let threadCol = lid.x;
  let threadRow = lid.y;

  let innerRowA = tid / BK;
  let innerColA = tid % BK;
  let innerRowB = tid / BN;
  let innerColB = tid % BN;

  var threadResults: array<f32, TM * TN>;
  for (var i = 0u; i < TM * TN; i++) {
    threadResults[i] = 0.0;
  }
  var regM: array<f32, TM>;
  var regN: array<f32, TN>;

  // strmm: one operand is triangular (its other half zero-filled), so only
  // a band of k reaches this tile \u2014 the rest multiplies zeros. Lower op(A)
  // rows stop at k <= row, upper start at k >= row; op(B) likewise by
  // column. Uniform (workgroup id + params), so the barriers stay legal.
  var kLo = 0u;
  var kHi = params.k;
  if (params.kTri == 1u || params.kTri == 5u) { kHi = min(kHi, blockRow + BM); }
  if (params.kTri == 2u || params.kTri == 6u) { kLo = blockRow; }
  if (params.kTri == 3u) { kLo = blockCol; }
  if (params.kTri == 4u) { kHi = min(kHi, blockCol + BN); }
  let tEnd = (kHi + BK - 1u) / BK;
  for (var t = kLo / BK; t < tEnd; t++) {
    // \u2500\u2500 Load the BM\xD7BK A tile into As (vectorized along op(A)'s fast dim
    // when lda allows; every branch here is dispatch-uniform) \u2500\u2500
    if (params.useVecA == 1u && params.transA == 0u) {
      // No-transpose: columns contiguous, one vec4 per thread. NUM_THREADS
      // spans BM/4\xD7(BK/4) several times over \u2014 guard the store.
      let r4 = tid / (BK / 4u);
      let c4 = tid % (BK / 4u);
      if (r4 < BM) {
        let gRow = blockRow + r4;
        let gCol = t * BK + c4 * 4u;
        var v = A4[(params.offA + gRow * params.lda + gCol) / 4u];
        let rowOK = gRow < params.m;
        v.x = select(0.0, v.x, rowOK &&  gCol            < params.k);
        v.y = select(0.0, v.y, rowOK && (gCol + 1u) < params.k);
        v.z = select(0.0, v.z, rowOK && (gCol + 2u) < params.k);
        v.w = select(0.0, v.w, rowOK && (gCol + 3u) < params.k);
        As[r4 * BK + c4 * 4u]      = v.x;
        As[r4 * BK + c4 * 4u + 1u] = v.y;
        As[r4 * BK + c4 * 4u + 2u] = v.z;
        As[r4 * BK + c4 * 4u + 3u] = v.w;
      }
    } else if (params.useVecA == 1u && params.transA != 0u) {
      // Transpose: rows contiguous within a column. NUM_THREADS over-spans
      // the BK-column tile \u2014 guard the store. Stored k-major, so a warp's
      // stores land on consecutive words.
      let r4 = tid % (BM / 4u);
      let c  = tid / (BM / 4u);
      if (c < BK) {
        let gRow = blockRow + r4 * 4u;
        let gCol = t * BK + c;
        var v = A4[(params.offA + gCol * params.lda + gRow) / 4u];
        let colOK = gCol < params.k;
        v.x = select(0.0, v.x, colOK &&  gRow            < params.m);
        v.y = select(0.0, v.y, colOK && (gRow + 1u) < params.m);
        v.z = select(0.0, v.z, colOK && (gRow + 2u) < params.m);
        v.w = select(0.0, v.w, colOK && (gRow + 3u) < params.m);
        As[c * BM + r4 * 4u] = v.x;
        As[c * BM + r4 * 4u + 1u] = v.y;
        As[c * BM + r4 * 4u + 2u] = v.z;
        As[c * BM + r4 * 4u + 3u] = v.w;
      }
    } else if (params.transA == 0u) {
      // Scalar fallback, no-transpose: odd stride.
      for (var loadOffset = 0u; loadOffset < BM; loadOffset += STRIDE_A) {
        let gRowA = blockRow + innerRowA + loadOffset;
        let gColA = t * BK + innerColA;
        As[(innerRowA + loadOffset) * BK + innerColA] = select(0.0, A[params.offA + gRowA * params.lda + gColA], gRowA < params.m && gColA < params.k);
      }
    } else {
      // Scalar fallback, transpose: one m per thread, so a warp reads a
      // contiguous run of a stored row and writes As k-major without conflicts.
      for (var kOff = 0u; kOff < BK; kOff += NUM_THREADS / BM) {
        let mA = tid % BM;
        let kA = tid / BM + kOff;
        let gRowA = blockRow + mA;
        let gColA = t * BK + kA;
        As[kA * BM + mA] = select(0.0, A[params.offA + gColA * params.lda + gRowA], gRowA < params.m && gColA < params.k);
      }
    }

    // \u2500\u2500 Load the BK\xD7BN B tile into Bs \u2500\u2500
    if (params.useVecB == 1u && params.transB == 0u) {
      // No-transpose: columns contiguous, one vec4 per thread. NUM_THREADS
      // over-spans the BK-row tile \u2014 guard the store.
      let r  = tid / (BN / 4u);
      let c4 = tid % (BN / 4u);
      if (r < BK) {
        let gRow = t * BK + r;
        let gCol = blockCol + c4 * 4u;
        var v = B4[(params.offB + gRow * params.ldb + gCol) / 4u];
        let rowOK = gRow < params.k;
        v.x = select(0.0, v.x, rowOK &&  gCol            < params.n);
        v.y = select(0.0, v.y, rowOK && (gCol + 1u) < params.n);
        v.z = select(0.0, v.z, rowOK && (gCol + 2u) < params.n);
        v.w = select(0.0, v.w, rowOK && (gCol + 3u) < params.n);
        Bs[r * BN + c4 * 4u]      = v.x;
        Bs[r * BN + c4 * 4u + 1u] = v.y;
        Bs[r * BN + c4 * 4u + 2u] = v.z;
        Bs[r * BN + c4 * 4u + 3u] = v.w;
      }
    } else if (params.useVecB == 1u && params.transB != 0u) {
      // Transpose: rows contiguous within a column, one vec4 per thread \u2014
      // NUM_THREADS over-spans the 32-column tile, so guard the store.
      let r4 = tid % (BK / 4u);
      let c  = tid / (BK / 4u);
      if (c < BN) {
        let gRow = t * BK + r4 * 4u;
        let gCol = blockCol + c;
        var v = B4[(params.offB + gCol * params.ldb + gRow) / 4u];
        let colOK = gCol < params.n;
        v.x = select(0.0, v.x, colOK &&  gRow            < params.k);
        v.y = select(0.0, v.y, colOK && (gRow + 1u) < params.k);
        v.z = select(0.0, v.z, colOK && (gRow + 2u) < params.k);
        v.w = select(0.0, v.w, colOK && (gRow + 3u) < params.k);
        Bs[(r4 * 4u) * BN + c]     = v.x;
        Bs[(r4 * 4u + 1u) * BN + c] = v.y;
        Bs[(r4 * 4u + 2u) * BN + c] = v.z;
        Bs[(r4 * 4u + 3u) * BN + c] = v.w;
      }
    } else {
      // Scalar fallback.
      for (var loadOffset = 0u; loadOffset < BK; loadOffset += STRIDE_B) {
        let gRowB = t * BK + innerRowB + loadOffset;
        let gColB = blockCol + innerColB;
        let bIdx = select(gRowB * params.ldb + gColB, gColB * params.ldb + gRowB, params.transB != 0u);
        Bs[(innerRowB + loadOffset) * BN + innerColB] = select(0.0, B[params.offB + bIdx], gRowB < params.k && gColB < params.n);
      }
    }

    workgroupBarrier();

    // As is m-major ([BM][BK]) for no-transpose A, k-major ([BK][BM]) for
    // transposed A \u2014 see the tile loads. The uniform branch sits outside the
    // dot loop: inside it, it kept the compiler from unrolling the hot path.
    if (params.transA == 0u) {
      if (params.kTri < 5u) {
        for (var dotIdx = 0u; dotIdx < BK; dotIdx++) {
          for (var i = 0u; i < TM; i++) {
            regM[i] = As[(threadRow * TM + i) * BK + dotIdx];
          }
          for (var i = 0u; i < TN; i++) {
            regN[i] = Bs[dotIdx * BN + threadCol * TN + i];
          }
          for (var resIdxM = 0u; resIdxM < TM; resIdxM++) {
            for (var resIdxN = 0u; resIdxN < TN; resIdxN++) {
              threadResults[resIdxM * TN + resIdxN] += regM[resIdxM] * regN[resIdxN];
            }
          }
        }
      } else {
        // kTri 5/6: the same loop, structural zeros masked (termOf) \u2014
        // kept apart so the plain loop has no per-product test.
        for (var dotIdx = 0u; dotIdx < BK; dotIdx++) {
          for (var i = 0u; i < TM; i++) {
            regM[i] = As[(threadRow * TM + i) * BK + dotIdx];
          }
          for (var i = 0u; i < TN; i++) {
            regN[i] = Bs[dotIdx * BN + threadCol * TN + i];
          }
          for (var resIdxM = 0u; resIdxM < TM; resIdxM++) {
            for (var resIdxN = 0u; resIdxN < TN; resIdxN++) {
              threadResults[resIdxM * TN + resIdxN] += termOf(regM[resIdxM] * regN[resIdxN], t * BK + dotIdx, blockRow + threadRow * TM + resIdxM);
            }
          }
        }
      }
    } else {
      if (params.kTri < 5u) {
        for (var dotIdx = 0u; dotIdx < BK; dotIdx++) {
          for (var i = 0u; i < TM; i++) {
            regM[i] = As[dotIdx * BM + threadRow * TM + i];
          }
          for (var i = 0u; i < TN; i++) {
            regN[i] = Bs[dotIdx * BN + threadCol * TN + i];
          }
          for (var resIdxM = 0u; resIdxM < TM; resIdxM++) {
            for (var resIdxN = 0u; resIdxN < TN; resIdxN++) {
              threadResults[resIdxM * TN + resIdxN] += regM[resIdxM] * regN[resIdxN];
            }
          }
        }
      } else {
        // kTri 5/6: the same loop, structural zeros masked (termOf) \u2014
        // kept apart so the plain loop has no per-product test.
        for (var dotIdx = 0u; dotIdx < BK; dotIdx++) {
          for (var i = 0u; i < TM; i++) {
            regM[i] = As[dotIdx * BM + threadRow * TM + i];
          }
          for (var i = 0u; i < TN; i++) {
            regN[i] = Bs[dotIdx * BN + threadCol * TN + i];
          }
          for (var resIdxM = 0u; resIdxM < TM; resIdxM++) {
            for (var resIdxN = 0u; resIdxN < TN; resIdxN++) {
              threadResults[resIdxM * TN + resIdxN] += termOf(regM[resIdxM] * regN[resIdxN], t * BK + dotIdx, blockRow + threadRow * TM + resIdxM);
            }
          }
        }
      }
    }

    workgroupBarrier();
  }

  for (var resIdxM = 0u; resIdxM < TM; resIdxM++) {
    let row = blockRow + threadRow * TM + resIdxM;
    if (row < params.m) {
      for (var resIdxN = 0u; resIdxN < TN; resIdxN++) {
        let col = blockCol + threadCol * TN + resIdxN;
        // gemmtr: tiles straddling the diagonal write only their triangle.
        let inTriangle = params.uplo == 0u
          || (params.uplo == 1u && col <= row)
          || (params.uplo == 2u && col >= row);
        if (col < params.n && inTriangle) {
          let cIdx = params.offC + row * params.ldc + col;
          // BLAS beta==0 semantics: C is written, not accumulated \u2014 must not
          // read C (stale NaN/Inf bits would survive 0 * C as NaN).
          // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
          // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
          let acc = select(params.alpha * threadResults[resIdxM * TN + resIdxN], 0.0, params.alpha == 0.0);
          C[cIdx] = select(acc, acc + params.beta * C[cIdx], params.beta != 0.0);
        }
      }
    }
  }
}
`;var D=`// sgemm_large: C = alpha * op(A) * op(B) + beta * C \u2014 large-tile half of
// the two-tier autotuned dispatch (see sgemm.mjs and sgemm_small.wgsl).
// BM=BN=64, BK=8, TM=8, TN=4 (128 threads/workgroup) \u2014 the kernel 9
// autotuning winner (temp/autotune_sweep.mjs, temp/gen_sweep_kernel.mjs,
// swept BM/BN/BK/TM/TN and warp-tiled variants), +69% over the old BM=32
// single-tier baseline at n=512, +84% at n=1024. But BM=64 loses to BM=32
// below a 6x6=36 workgroup grid (not enough workgroups to fill the GPU at
// that tile size), hence the two-tier split rather than one global config.
// Its TM\xD7TN = 32 accumulators per thread can overflow a GPU's registers (an
// Intel Iris Xe under Mesa ANV: 296 spills, 1,011 fills, ~13\xD7 slower than
// sgemm_small), so each device times both kernels once and uses this one
// only where it's faster (util/tiles.mjs).
//
// A and B are bound twice \u2014 scalar array<f32> and array<vec4<f32>> views of
// the same GPUBuffer (see vec4ViewBinding) \u2014 so each tile load can issue
// 16-byte vector reads along op(A)/op(B)'s contiguous dimension when the
// stride allows it (stride % 4 == 0 keeps every row base 16-byte aligned).
// Odd-stride operands take the scalar path; both paths zero-fill
// out-of-bounds components identically. Transposed A is staged k-major
// in As ([BK][BM]) so its loads coalesce and its stores don't bank-conflict.

const BM: u32 = 64u;
const BN: u32 = 64u;
const BK: u32 = 8u;
const TM: u32 = 8u;
const TN: u32 = 4u;
const THREADS_X: u32 = BN / TN;
const THREADS_Y: u32 = BM / TM;
const NUM_THREADS: u32 = THREADS_X * THREADS_Y; // 128
const STRIDE_A: u32 = NUM_THREADS / BK; // rows of As covered per load-loop step
const STRIDE_B: u32 = NUM_THREADS / BN; // rows of Bs covered per load-loop step

@group(0) @binding(0) var<storage, read>       A:  array<f32>;
@group(0) @binding(1) var<storage, read>       A4: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read>       B:  array<f32>;
@group(0) @binding(3) var<storage, read>       B4: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> C:  array<f32>;

struct Params {
  m:      u32,
  n:      u32,
  k:      u32,
  alpha:  f32,
  beta:   f32,
  lda:    u32,
  ldb:    u32,
  ldc:    u32,
  transA: u32, // 0 = no-transpose, 1 = transpose
  transB: u32,
  useVecA: u32, // 1 = A's vec4 view covers every in-bounds element (see vec4Usable)
  useVecB: u32, // 1 = B's vec4 view covers every in-bounds element
  uplo:    u32, // 0 = full C; gemmtr masks: 1 = lower (col <= row), 2 = upper (col >= row)
  offA:    u32, // element offsets into A/B/C \u2014 strsm addresses sub-blocks in place
  offB:    u32, // (vec4 paths need offset % 4 == 0, checked host-side)
  offC:    u32,
  kTri:    u32, // strmm: 0 = dense; 1/2 = op(A) lower/upper, 3/4 = op(B) lower/upper; strsm: 5/6 = op(A) lower/upper by element (termOf)
}

@group(0) @binding(5) var<uniform> params: Params;

var<workgroup> As: array<f32, BM * BK>;
var<workgroup> Bs: array<f32, BK * BN>;

// kTri 5/6 (strsm's block inverses): op(A) is lower/upper triangular element
// by element, and a product past its diagonal (k > row for lower, k < row
// for upper) adds exactly 0 \u2014 the structural zero there times an Infinity or
// NaN in op(B) would otherwise be NaN, in rows the solve never touches.
// Only the kTri >= 5 copy of the dot loop calls it; every other mode runs
// the plain loop.
fn termOf(p: f32, k: u32, row: u32) -> f32 {
  return select(0.0, p, select(k >= row, k <= row, params.kTri == 5u));
}

@compute @workgroup_size(THREADS_X, THREADS_Y)
fn main(
  @builtin(workgroup_id) wid: vec3u,
  @builtin(local_invocation_id) lid: vec3u,
  @builtin(local_invocation_index) tid: u32,
) {
  let blockRow = wid.y * BM;
  let blockCol = wid.x * BN;
  // gemmtr (sgemmtr/ssyrk/ssyr2k): a tile entirely outside the requested
  // triangle writes nothing, so skip it outright \u2014 about half the grid. The
  // test depends only on the workgroup id and a uniform, so the early exit
  // is uniform and comes before any barrier.
  if (params.uplo == 1u && blockCol > blockRow + BM - 1u) { return; }
  if (params.uplo == 2u && blockCol + BN - 1u < blockRow) { return; }
  let threadCol = lid.x;
  let threadRow = lid.y;

  // Load indices, independent of the compute thread shape \u2014 a loop since
  // NUM_THREADS doesn't match the tile size 1:1 at this config.
  let innerRowA = tid / BK;
  let innerColA = tid % BK;
  let innerRowB = tid / BN;
  let innerColB = tid % BN;

  var threadResults: array<f32, TM * TN>;
  for (var i = 0u; i < TM * TN; i++) {
    threadResults[i] = 0.0;
  }
  var regM: array<f32, TM>;
  var regN: array<f32, TN>;

  // strmm: one operand is triangular (its other half zero-filled), so only
  // a band of k reaches this tile \u2014 the rest multiplies zeros. Lower op(A)
  // rows stop at k <= row, upper start at k >= row; op(B) likewise by
  // column. Uniform (workgroup id + params), so the barriers stay legal.
  var kLo = 0u;
  var kHi = params.k;
  if (params.kTri == 1u || params.kTri == 5u) { kHi = min(kHi, blockRow + BM); }
  if (params.kTri == 2u || params.kTri == 6u) { kLo = blockRow; }
  if (params.kTri == 3u) { kLo = blockCol; }
  if (params.kTri == 4u) { kHi = min(kHi, blockCol + BN); }
  let tEnd = (kHi + BK - 1u) / BK;
  for (var t = kLo / BK; t < tEnd; t++) {
    // \u2500\u2500 Load the BM\xD7BK A tile into As (vectorized along op(A)'s fast dim
    // when lda allows; every branch here is dispatch-uniform) \u2500\u2500
    if (params.useVecA == 1u && params.transA == 0u) {
      // No-transpose: columns contiguous. Each thread loads one vec4 of 4
      // columns; 64 rows \xD7 2 column-lanes = NUM_THREADS exactly, single pass.
      let r4 = tid / (BK / 4u);
      let c4 = tid % (BK / 4u);
      let gRow = blockRow + r4;
      let gCol = t * BK + c4 * 4u;
      var v = A4[(params.offA + gRow * params.lda + gCol) / 4u];
      let rowOK = gRow < params.m;
      v.x = select(0.0, v.x, rowOK &&  gCol            < params.k);
      v.y = select(0.0, v.y, rowOK && (gCol + 1u) < params.k);
      v.z = select(0.0, v.z, rowOK && (gCol + 2u) < params.k);
      v.w = select(0.0, v.w, rowOK && (gCol + 3u) < params.k);
      As[r4 * BK + c4 * 4u]      = v.x;
      As[r4 * BK + c4 * 4u + 1u] = v.y;
      As[r4 * BK + c4 * 4u + 2u] = v.z;
      As[r4 * BK + c4 * 4u + 3u] = v.w;
    } else if (params.useVecA == 1u && params.transA != 0u) {
      // Transpose: rows contiguous within a column. Each thread loads one
      // vec4 of 4 rows; 16 row-lanes \xD7 8 columns = NUM_THREADS, single pass.
      // Stored k-major, so a warp's stores land on consecutive words.
      let r4 = tid % (BM / 4u);
      let c  = tid / (BM / 4u);
      let gRow = blockRow + r4 * 4u;
      let gCol = t * BK + c;
      var v = A4[(params.offA + gCol * params.lda + gRow) / 4u];
      let colOK = gCol < params.k;
      v.x = select(0.0, v.x, colOK &&  gRow            < params.m);
      v.y = select(0.0, v.y, colOK && (gRow + 1u) < params.m);
      v.z = select(0.0, v.z, colOK && (gRow + 2u) < params.m);
      v.w = select(0.0, v.w, colOK && (gRow + 3u) < params.m);
      As[c * BM + r4 * 4u] = v.x;
      As[c * BM + r4 * 4u + 1u] = v.y;
      As[c * BM + r4 * 4u + 2u] = v.z;
      As[c * BM + r4 * 4u + 3u] = v.w;
    } else if (params.transA == 0u) {
      // Scalar fallback, no-transpose: odd stride.
      for (var loadOffset = 0u; loadOffset < BM; loadOffset += STRIDE_A) {
        let gRowA = blockRow + innerRowA + loadOffset;
        let gColA = t * BK + innerColA;
        As[(innerRowA + loadOffset) * BK + innerColA] = select(0.0, A[params.offA + gRowA * params.lda + gColA], gRowA < params.m && gColA < params.k);
      }
    } else {
      // Scalar fallback, transpose: one m per thread, so a warp reads a
      // contiguous run of a stored row and writes As k-major without conflicts.
      for (var kOff = 0u; kOff < BK; kOff += NUM_THREADS / BM) {
        let mA = tid % BM;
        let kA = tid / BM + kOff;
        let gRowA = blockRow + mA;
        let gColA = t * BK + kA;
        As[kA * BM + mA] = select(0.0, A[params.offA + gColA * params.lda + gRowA], gRowA < params.m && gColA < params.k);
      }
    }

    // \u2500\u2500 Load the BK\xD7BN B tile into Bs \u2500\u2500
    if (params.useVecB == 1u && params.transB == 0u) {
      // No-transpose: columns contiguous. 8 rows \xD7 16 column-lanes cover the
      // tile in one pass (BK = NUM_THREADS / (BN/4)).
      let r  = tid / (BN / 4u);
      let c4 = tid % (BN / 4u);
      let gRow = t * BK + r;
      let gCol = blockCol + c4 * 4u;
      var v = B4[(params.offB + gRow * params.ldb + gCol) / 4u];
      let rowOK = gRow < params.k;
      v.x = select(0.0, v.x, rowOK &&  gCol            < params.n);
      v.y = select(0.0, v.y, rowOK && (gCol + 1u) < params.n);
      v.z = select(0.0, v.z, rowOK && (gCol + 2u) < params.n);
      v.w = select(0.0, v.w, rowOK && (gCol + 3u) < params.n);
      Bs[r * BN + c4 * 4u]      = v.x;
      Bs[r * BN + c4 * 4u + 1u] = v.y;
      Bs[r * BN + c4 * 4u + 2u] = v.z;
      Bs[r * BN + c4 * 4u + 3u] = v.w;
    } else if (params.useVecB == 1u && params.transB != 0u) {
      // Transpose: rows contiguous within a column. 2 row-lanes \xD7 64 columns
      // cover the tile in one pass (BN = NUM_THREADS / (BK/4)).
      let r4 = tid % (BK / 4u);
      let c  = tid / (BK / 4u);
      let gRow = t * BK + r4 * 4u;
      let gCol = blockCol + c;
      var v = B4[(params.offB + gCol * params.ldb + gRow) / 4u];
      let colOK = gCol < params.n;
      v.x = select(0.0, v.x, colOK &&  gRow            < params.k);
      v.y = select(0.0, v.y, colOK && (gRow + 1u) < params.k);
      v.z = select(0.0, v.z, colOK && (gRow + 2u) < params.k);
      v.w = select(0.0, v.w, colOK && (gRow + 3u) < params.k);
      Bs[(r4 * 4u) * BN + c]     = v.x;
      Bs[(r4 * 4u + 1u) * BN + c] = v.y;
      Bs[(r4 * 4u + 2u) * BN + c] = v.z;
      Bs[(r4 * 4u + 3u) * BN + c] = v.w;
    } else {
      // Scalar fallback.
      for (var loadOffset = 0u; loadOffset < BK; loadOffset += STRIDE_B) {
        let gRowB = t * BK + innerRowB + loadOffset;
        let gColB = blockCol + innerColB;
        let bIdx = select(gRowB * params.ldb + gColB, gColB * params.ldb + gRowB, params.transB != 0u);
        Bs[(innerRowB + loadOffset) * BN + innerColB] = select(0.0, B[params.offB + bIdx], gRowB < params.k && gColB < params.n);
      }
    }

    workgroupBarrier();

    // As is m-major ([BM][BK]) for no-transpose A, k-major ([BK][BM]) for
    // transposed A \u2014 see the tile loads. The uniform branch sits outside the
    // dot loop: inside it, it kept the compiler from unrolling the hot path.
    if (params.transA == 0u) {
      if (params.kTri < 5u) {
        for (var dotIdx = 0u; dotIdx < BK; dotIdx++) {
          for (var i = 0u; i < TM; i++) {
            regM[i] = As[(threadRow * TM + i) * BK + dotIdx];
          }
          for (var i = 0u; i < TN; i++) {
            regN[i] = Bs[dotIdx * BN + threadCol * TN + i];
          }
          for (var resIdxM = 0u; resIdxM < TM; resIdxM++) {
            for (var resIdxN = 0u; resIdxN < TN; resIdxN++) {
              threadResults[resIdxM * TN + resIdxN] += regM[resIdxM] * regN[resIdxN];
            }
          }
        }
      } else {
        // kTri 5/6: the same loop, structural zeros masked (termOf) \u2014
        // kept apart so the plain loop has no per-product test.
        for (var dotIdx = 0u; dotIdx < BK; dotIdx++) {
          for (var i = 0u; i < TM; i++) {
            regM[i] = As[(threadRow * TM + i) * BK + dotIdx];
          }
          for (var i = 0u; i < TN; i++) {
            regN[i] = Bs[dotIdx * BN + threadCol * TN + i];
          }
          for (var resIdxM = 0u; resIdxM < TM; resIdxM++) {
            for (var resIdxN = 0u; resIdxN < TN; resIdxN++) {
              threadResults[resIdxM * TN + resIdxN] += termOf(regM[resIdxM] * regN[resIdxN], t * BK + dotIdx, blockRow + threadRow * TM + resIdxM);
            }
          }
        }
      }
    } else {
      if (params.kTri < 5u) {
        for (var dotIdx = 0u; dotIdx < BK; dotIdx++) {
          for (var i = 0u; i < TM; i++) {
            regM[i] = As[dotIdx * BM + threadRow * TM + i];
          }
          for (var i = 0u; i < TN; i++) {
            regN[i] = Bs[dotIdx * BN + threadCol * TN + i];
          }
          for (var resIdxM = 0u; resIdxM < TM; resIdxM++) {
            for (var resIdxN = 0u; resIdxN < TN; resIdxN++) {
              threadResults[resIdxM * TN + resIdxN] += regM[resIdxM] * regN[resIdxN];
            }
          }
        }
      } else {
        // kTri 5/6: the same loop, structural zeros masked (termOf) \u2014
        // kept apart so the plain loop has no per-product test.
        for (var dotIdx = 0u; dotIdx < BK; dotIdx++) {
          for (var i = 0u; i < TM; i++) {
            regM[i] = As[dotIdx * BM + threadRow * TM + i];
          }
          for (var i = 0u; i < TN; i++) {
            regN[i] = Bs[dotIdx * BN + threadCol * TN + i];
          }
          for (var resIdxM = 0u; resIdxM < TM; resIdxM++) {
            for (var resIdxN = 0u; resIdxN < TN; resIdxN++) {
              threadResults[resIdxM * TN + resIdxN] += termOf(regM[resIdxM] * regN[resIdxN], t * BK + dotIdx, blockRow + threadRow * TM + resIdxM);
            }
          }
        }
      }
    }

    workgroupBarrier();
  }

  for (var resIdxM = 0u; resIdxM < TM; resIdxM++) {
    let row = blockRow + threadRow * TM + resIdxM;
    if (row < params.m) {
      for (var resIdxN = 0u; resIdxN < TN; resIdxN++) {
        let col = blockCol + threadCol * TN + resIdxN;
        // gemmtr: tiles straddling the diagonal write only their triangle.
        let inTriangle = params.uplo == 0u
          || (params.uplo == 1u && col <= row)
          || (params.uplo == 2u && col >= row);
        if (col < params.n && inTriangle) {
          let cIdx = params.offC + row * params.ldc + col;
          // BLAS beta==0 semantics: C is written, not accumulated \u2014 must not
          // read C (stale NaN/Inf bits would survive 0 * C as NaN).
          // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
          // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
          let acc = select(params.alpha * threadResults[resIdxM * TN + resIdxN], 0.0, params.alpha == 0.0);
          C[cIdx] = select(acc, acc + params.beta * C[cIdx], params.beta != 0.0);
        }
      }
    }
  }
}
`;import{operandBuffer as K,createStorageBuffer as ar,createParamsBuffer as tr,u32 as e,f32 as L,stageReadback as lr,destroyBuffers as U,vec4ViewBinding as j,vec4Usable as V}from"./core.js";import{createBindGroup as ir}from"./core.js";import{runComputePass as ur,submit as nr}from"./core.js";import{extractResult as dr}from"./core.js";import{extractTimestamp as cr}from"./core.js";import{getPipeline as pr}from"./core.js";import{GpuMatrix as C}from"./core.js";import{requireWorkgroupCount as A}from"./core.js";import{prefersLargeTile as mr}from"./core.js";import{BM_SMALL as fr,BN_SMALL as gr,BM_LARGE as Br,BN_LARGE as wr}from"./core.js";import{requireGpuDevice as vr,requireSameDevice as hr}from"./core.js";import{requireOneOf as T,requireScalar as q,requireIntegers as Nr,requireNonNegative as kr,requirePositive as xr,requireOperand as y,requireSameResidency as Mr,requireMatrixStorage as O}from"./core.js";import{layoutOf as f,flipTrans as I}from"./core.js";async function Ar(r,w,t,l,o,s,a,v,i,d,u,c,R,n,h,p="row-major"){vr(r),hr(r,"sgemmtr",{A:i,B:u,C:n}),T("uplo",w,["lower","upper"]),T("transA",t,["no-transpose","transpose"]),T("transB",l,["no-transpose","transpose"]),T("layout",p,["row-major","column-major"]),q("alpha",v),q("beta",R),Nr({m:o,n:s,k:a,lda:d,ldb:c,ldc:h}),y("A",i,Float32Array,C),y("B",u,Float32Array,C),y("C",n,Float32Array,C);let m=Mr({A:i,B:u},"C",n);if(kr({m:o,n:s,k:a}),xr({lda:d,ldb:c,ldc:h}),o===0||s===0)return m?{}:{C:n};if(O("A",i,d,"lda",{rows:t==="no-transpose"?o:a,cols:t==="no-transpose"?a:o,layout:f(i,p)}),O("B",u,c,"ldb",{rows:l==="no-transpose"?a:s,cols:l==="no-transpose"?s:a,layout:f(u,p)}),O("C",n,h,"ldc",{rows:o,cols:s,layout:f(n,p)}),(v===0||a===0)&&R===1)return m?{}:{C:n};f(i,p)==="column-major"&&(t=I(t)),f(u,p)==="column-major"&&(l=I(l)),f(n,p)==="column-major"&&([i,u,d,c,o,s]=[u,i,c,d,s,o],[t,l]=[I(l),I(t)],w=w==="lower"?"upper":"lower");let N=v===0,G=Math.ceil(s/wr),P=Math.ceil(o/Br),_=await mr(r,o,s),S=await pr(r,_?"sgemm_large":"sgemm_small"),k=null,g=null,B=null,x=null,b=null;try{k=N&&!m?ar(r,16,"sgemmtr-unread"):null,g=k??K(r,i,"sgemmtr-A"),B=k??K(r,u,"sgemmtr-B"),x=K(r,n,"sgemmtr-C",!0);let[X,Y]=t==="no-transpose"?[o,a]:[a,o],[F,W]=l==="no-transpose"?[a,s]:[s,a],J=!N&&V(g,d,X,Y),Q=!N&&V(B,c,F,W);b=tr(r,[e(o),e(s),e(N?0:a),L(v),L(R),e(d),e(c),e(h),e(+(t==="transpose")),e(+(l==="transpose")),e(Number(J)),e(Number(Q)),e(w==="lower"?1:2),e(0),e(0),e(0),e(0)],"sgemmtr-params");let Z=ir(r,S.getBindGroupLayout(0),[g,j(r,g),B,j(r,B),x,b]),$=_?{x:A(r,G,"sgemmtr","x"),y:A(r,P,"sgemmtr","y")}:{x:A(r,Math.ceil(s/gr),"sgemmtr","x"),y:A(r,Math.ceil(o/fr),"sgemmtr","y")},{commandEncoder:E,ts:rr}=ur(r,S,Z,$),er=m?null:lr(r,E,x);nr(r,E);let M=await cr(rr);if(m)return M!==void 0?{gpuTimeMs:M}:{};let z=await dr(er,Float32Array);return M!==void 0?{C:z,gpuTimeMs:M}:{C:z}}finally{m||U(k??[g,B],x),U(b)}}Object.assign(Tr,{sgemm_small:H,sgemm_large:D});export{Ar as sgemmtr};
