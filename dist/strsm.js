import{shaderSources as hr}from"./core.js";var we=`// strsv_invert_block: computes the explicit inverse of every BLOCK_SIZE \xD7
// BLOCK_SIZE diagonal block of op(A), one workgroup per block (dispatch
// x = numBlocks), writing each to a dense COLUMN-major scratch region of
// Ainv (inv[r][c] at c*64 + r) \u2014 strsv_step.wgsl's matvec then reads each
// column coalesced across its lanes.
// Shared by strsv and strsm.
//
// Blocked inversion inside the workgroup, LAPACK trtri-style. The block is
// staged once into workgroup memory as a LOWER triangle L (an effectively-
// upper block U is reversed into one: J\xB7U\xB7J is lower and inv(U) = J\xB7inv(L)\xB7J),
// then:
//   1. the four 16\xD716 diagonal sub-blocks are inverted by column
//      substitution, one thread per column \u2014 serial chains of \u2264 16 rows;
//   2. the off-diagonal sub-blocks follow by distance d from the diagonal,
//      all blocks at one distance in parallel:
//        inv(L)_ij = -inv(L)_ii \xB7 \u03A3_{k=j}^{i-1} L_ik \xB7 inv(L)_kj.
// (The version this replaced had each thread solve a whole 64-row column
// serially \u2014 ~2000 dependent FMAs per thread, ~85 \xB5s even for one block.)
//
// Workgroup memory holds exactly one 64\xD764 block (16 KB, the WebGPU default
// limit), so inv(L) is built in place: its strict lower part goes into the
// unused upper half of \`blk\`, transposed (inv(L)[r][c] at blk(c, r)), and
// its diagonal overwrites L's once step 1 no longer needs it. Indices are
// XOR-swizzled (see \`at\`) so both row and column walks are conflict-free.
//
// Every row of a column is written, the structural zeros as literal 0 \u2014
// strsv_step.wgsl's and strsm's dense matvecs depend on that.

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read_write> Ainv: array<f32>;

struct Params {
  n:     u32,
  lda:   u32,
  trans: u32,  // 0 = no-transpose, 1 = transpose
  uplo:  u32,  // 0 = lower, 1 = upper
  diag:  u32,  // 0 = non-unit, 1 = unit
}

@group(0) @binding(2) var<uniform> params: Params;

const BLOCK_SIZE: u32 = 64u;
const SUB: u32 = 16u;          // diagonal sub-block size
const NUM_THREADS: u32 = 256u;
var<workgroup> blk: array<f32, 4096>;

// Element (r, c) of the 64\xD764 block. Column c is XOR-swizzled by the row so
// a warp walking down a column hits 32 distinct banks, not one.
fn at(r: u32, c: u32) -> u32 {
  return r * BLOCK_SIZE + (c ^ (r & 31u));
}

// inv(L)[r][c] for r >= c, from where it's built in place.
fn linv(r: u32, c: u32) -> f32 {
  return select(blk[at(c, r)], blk[at(r, r)], r == c);
}

// \u03A3_{k in [k0,k1)} blk(r1, k) \xB7 blk(r2, k) \u2014 two row walks. Four independent
// accumulators so the workgroup-memory loads overlap instead of forming one
// serial latency chain (every dot here sits on a dependency chain).
fn rowRowDot(r1: u32, r2: u32, k0: u32, k1: u32) -> f32 {
  var a0 = 0.0f;
  var a1 = 0.0f;
  var a2 = 0.0f;
  var a3 = 0.0f;
  var k = k0;
  while (k + 3u < k1) {
    a0 += blk[at(r1, k)]      * blk[at(r2, k)];
    a1 += blk[at(r1, k + 1u)] * blk[at(r2, k + 1u)];
    a2 += blk[at(r1, k + 2u)] * blk[at(r2, k + 2u)];
    a3 += blk[at(r1, k + 3u)] * blk[at(r2, k + 3u)];
    k += 4u;
  }
  while (k < k1) {
    a0 += blk[at(r1, k)] * blk[at(r2, k)];
    k += 1u;
  }
  return (a0 + a1) + (a2 + a3);
}

// \u03A3_{k in [k0,k1)} blk(k, c) \xB7 blk(r, k) \u2014 a column walk against a row walk.
fn colRowDot(c: u32, r: u32, k0: u32, k1: u32) -> f32 {
  var a0 = 0.0f;
  var a1 = 0.0f;
  var a2 = 0.0f;
  var a3 = 0.0f;
  var k = k0;
  while (k + 3u < k1) {
    a0 += blk[at(k, c)]      * blk[at(r, k)];
    a1 += blk[at(k + 1u, c)] * blk[at(r, k + 1u)];
    a2 += blk[at(k + 2u, c)] * blk[at(r, k + 2u)];
    a3 += blk[at(k + 3u, c)] * blk[at(r, k + 3u)];
    k += 4u;
  }
  while (k < k1) {
    a0 += blk[at(k, c)] * blk[at(r, k)];
    k += 1u;
  }
  return (a0 + a1) + (a2 + a3);
}

@compute @workgroup_size(256)
fn strsv_invert_block_main(
  @builtin(workgroup_id)          wid: vec3u,
  @builtin(local_invocation_index) tid: u32,
) {
  let blockIndex = wid.x;
  let blockStart = blockIndex * BLOCK_SIZE;
  let blockLen = min(blockStart + BLOCK_SIZE, params.n) - blockStart;
  let forward = (params.trans == 0u) == (params.uplo == 0u);
  let unit = params.diag == 1u;
  // Sub-blocks a partial last block actually touches \u2014 the rest is padding
  // nothing reads. Uniform (workgroup id + params), so barriers stay legal.
  let numSub = (blockLen + SUB - 1u) / SUB;

  // Stage op(A_block) as L. Reads walk stored rows (coalesced); transpose
  // and reversal are applied on the workgroup-memory side. Rows/cols past a
  // partial block stay zero with a unit diagonal, keeping L invertible \u2014
  // they only ever feed padding entries, which are never written out.
  // All 16 of a thread's loads are issued before any store, so they overlap
  // instead of each waiting out a full global-memory round trip.
  const PER_THREAD: u32 = BLOCK_SIZE * BLOCK_SIZE / NUM_THREADS; // 16
  var vals: array<f32, PER_THREAD>;
  for (var u = 0u; u < PER_THREAD; u++) {
    let e = tid + u * NUM_THREADS;
    let sr = min(e / BLOCK_SIZE, blockLen - 1u);
    let sc = min(e % BLOCK_SIZE, blockLen - 1u);
    vals[u] = A[(blockStart + sr) * params.lda + blockStart + sc];
  }
  for (var u = 0u; u < PER_THREAD; u++) {
    let e = tid + u * NUM_THREADS;
    let sr = e / BLOCK_SIZE;
    let sc = e % BLOCK_SIZE;
    if (sr < blockLen && sc < blockLen) {
      let R = select(sr, sc, params.trans != 0u);
      let C = select(sc, sr, params.trans != 0u);
      let r = select(blockLen - 1u - R, R, forward);
      let c = select(blockLen - 1u - C, C, forward);
      // The diagonal is stored as its reciprocal: that is inv(L)'s diagonal
      // outright, and step 1 multiplies by it instead of dividing.
      let v = vals[u];
      blk[at(r, c)] = select(v, select(1.0 / v, 1.0, unit), r == c);
    }
  }
  if (tid >= blockLen && tid < BLOCK_SIZE) { blk[at(tid, tid)] = 1.0; }
  workgroupBarrier();

  // 1) Diagonal sub-blocks, one thread per column (global column gc, its
  // sub-block starting at o). x_r for r > c goes to its in-place slot
  // blk(gc, gr) \u2014 strictly upper, which nothing else reads during this step
  // \u2014 and is read back from there; the diagonal (1/L_cc) is already final.
  if (tid < numSub * SUB) {
    let gc = tid;
    let o = (tid / SUB) * SUB;
    let dinv = blk[at(gc, gc)];
    for (var gr = gc + 1u; gr < o + SUB; gr++) {
      let s = -blk[at(gr, gc)] * dinv - rowRowDot(gr, gc, gc + 1u, gr);
      blk[at(gc, gr)] = s * blk[at(gr, gr)];
    }
  }
  workgroupBarrier();

  // 2) Off-diagonal sub-blocks (i, j = i - d), one distance at a time.
  // Thread e owns element (q, c) of block j: q fastest, so a warp walks
  // L's rows and the in-place slots down columns (conflict-free via \`at\`).
  for (var d = 1u; d < numSub; d++) {
    let total = (numSub - d) * SUB * SUB;

    // T := \u03A3_g L[row][g] \xB7 inv(L)[g][col] over the already-known blocks
    // (g from col, where inv(L)'s column starts, to block i's first row),
    // parked in inv(L)_ij's own slot until the next phase consumes it.
    for (var e = tid; e < total; e += NUM_THREADS) {
      let j = e / (SUB * SUB);
      let i = j + d;
      let row = i * SUB + e % SUB;
      let col = j * SUB + (e / SUB) % SUB;
      // g = col is inv(L)'s diagonal; past it, inv(L)[g][col] is the row
      // walk blk(col, g).
      blk[at(col, row)] = blk[at(row, col)] * blk[at(col, col)]
        + rowRowDot(row, col, col + 1u, i * SUB);
    }
    workgroupBarrier();

    // inv(L)_ij := -inv(L)_ii \xB7 T \u2014 every thread reads all it needs, then a
    // barrier, then the writes (they overwrite T in place).
    var acc: array<f32, 3>; // total <= 3 * NUM_THREADS
    for (var n = 0u; n < 3u; n++) {
      let e = tid + n * NUM_THREADS;
      if (e < total) {
        let i = e / (SUB * SUB) + d;
        let q = e % SUB;
        let col = (e / (SUB * SUB)) * SUB + (e / SUB) % SUB;
        // inv(L)_ii[q][p] for p < q is blk(i\xB716+p, i\xB716+q) \u2014 a column walk;
        // p = q is the diagonal. T[p] is the row walk blk(col, i\xB716+p).
        let iq = i * SUB + q;
        acc[n] = -(blk[at(iq, iq)] * blk[at(col, iq)]
          + colRowDot(iq, col, i * SUB, iq));
      }
    }
    workgroupBarrier();
    for (var n = 0u; n < 3u; n++) {
      let e = tid + n * NUM_THREADS;
      if (e < total) {
        let i = e / (SUB * SUB) + d;
        let col = (e / (SUB * SUB)) * SUB + (e / SUB) % SUB;
        blk[at(col, i * SUB + e % SUB)] = acc[n];
      }
    }
    workgroupBarrier();
  }

  // Write the block's inverse out column-major (coalesced along R), undoing
  // the reversal for an effectively-upper block; structural zeros included.
  let base = blockIndex * BLOCK_SIZE * BLOCK_SIZE;
  for (var e = tid; e < BLOCK_SIZE * BLOCK_SIZE; e += NUM_THREADS) {
    let R = e % BLOCK_SIZE;
    let C = e / BLOCK_SIZE;
    if (R < blockLen && C < blockLen) {
      let r = select(blockLen - 1u - R, R, forward);
      let c = select(blockLen - 1u - C, C, forward);
      Ainv[base + C * BLOCK_SIZE + R] = select(0.0, linv(r, c), r >= c);
    }
  }
}
`;var he=`// strsm_small: the whole triangular solve in one dispatch when the order
// fits one block (n <= 64) \u2014 strsv (one right-hand side) and strsm (many) \u2014
// and each diagonal block of strsm's blocked solve (through offset views).
// No explicit inverse: plain column-oriented substitution, backward stable
// and, at this size, much shorter than the inverse-then-apply chain (which
// is three dependent dispatches plus a 64\xD764 inversion).
//
// Each workgroup solves RHS_PER_WG right-hand sides: thread (i, r) owns row
// i of right-hand side r in a register. Rows go in chunks of CHUNK: the
// chunk's owners publish their (fully updated) values, one barrier, then
// every thread solves the tiny CHUNK\xD7CHUNK diagonal system itself, in
// registers, and folds the whole chunk into its own row \u2014 one barrier per
// chunk instead of per row (each barrier step cost ~0.2 \xB5s, the rows'
// dependency chain dominated).
// An effectively-upper system is reversed into a lower one first (J\xB7U\xB7J,
// as in strsv_invert_block.wgsl), so the loop always runs forward.
//
// op(A) is staged as a column-packed lower triangle, so step j's reads \u2014
// column j, rows below it, one per lane \u2014 are contiguous and conflict-free.
// A and B are addressed through strided views in the solve frame (element
// (i, j) at off + i*rs + j*cs), so strided x, either layout, and either
// side need no gather or scatter.

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read_write> B: array<f32>;
// Optional packed copy of the solution (row i of the block at i * xLd): the
// blocked strsm's trailing update reads it, since that dispatch can't bind
// B read-only while it writes B.
@group(0) @binding(3) var<storage, read_write> X: array<f32>;

struct Params {
  n:        u32, // order, <= BLOCK_SIZE
  nrhs:     u32,
  aOff:     u32,
  aRs:      u32,
  aCs:      u32,
  bOff:     u32,
  bRs:      u32,
  bCs:      u32,
  backward: u32, // 1 = effectively upper: solve on the reversed system
  unit:     u32, // 1 = unit diagonal (not read)
  alpha:    f32, // applied as B is read in (alpha = 0 never reaches here)
  xLd:      u32, // 0 = no packed copy
  skipZero: u32, // 1 = reference BLAS's zero-unknown skip (strsv; see solveDiv)
}

@group(0) @binding(2) var<uniform> params: Params;

const BLOCK_SIZE: u32 = 64u;
const RHS_PER_WG: u32 = 4u;
const NUM_THREADS: u32 = BLOCK_SIZE * RHS_PER_WG; // 256
const CHUNK: u32 = 4u;
const PACKED: u32 = BLOCK_SIZE * (BLOCK_SIZE + 1u) / 2u;

var<workgroup> L: array<f32, PACKED>; // column-packed lower triangle
// Published chunk values per RHS, double-buffered: a chunk's writers can't
// pass the next barrier until every reader of the previous chunk has.
var<workgroup> chunkVals: array<f32, 2u * RHS_PER_WG * CHUNK>;

// Start of column j in the packed triangle: columns 0..j-1 hold 64, 63, ... entries.
fn colStart(j: u32) -> u32 {
  return j * BLOCK_SIZE - j * (j - 1u) / 2u;
}

// Solve-frame index -> original index (identity, or reversed for backward).
fn orig(i: u32) -> u32 {
  return select(i, params.n - 1u - i, params.backward == 1u);
}

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v == 0.0\` can't be trusted to keep NaN out.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

// skipZero (strsv, when the solve is transposed in the row-major frame \u2014
// the column-by-column form of reference BLAS and stdlib): an unknown whose
// value is 0 before the division stays 0 (no division, so a 0 or NaN diagonal
// can't reach it), and its column's updates are skipped, so 0 \xB7 Infinity or
// 0 \xB7 NaN there never happens.
fn solveDiv(v: f32, d: f32) -> f32 {
  return select(v / d, 0.0, isZeroBits(v));
}
fn mulSkip(l: f32, x: f32) -> f32 {
  return select(l, 0.0, isZeroBits(x)) * x; // l zeroed where x is: 0 \xB7 0
}

@compute @workgroup_size(256)
fn main(
  @builtin(workgroup_id)           wid: vec3u,
  @builtin(local_invocation_index) tid: u32,
) {
  let n = params.n;

  // Stage the lower triangle (diagonal included) of the solve-frame matrix.
  for (var e = tid; e < BLOCK_SIZE * BLOCK_SIZE; e += NUM_THREADS) {
    let i = e % BLOCK_SIZE;
    let j = e / BLOCK_SIZE;
    if (j <= i && i < n) {
      var v = A[params.aOff + orig(i) * params.aRs + orig(j) * params.aCs];
      if (i == j && params.unit == 1u) { v = 1.0; }
      L[colStart(j) + i - j] = v;
    }
  }
  // Rows past n get a unit diagonal, so the last chunk's padding solves
  // cleanly (it only ever feeds other padding rows).
  if (tid >= n && tid < BLOCK_SIZE) { L[colStart(tid)] = 1.0; }

  let i = tid % BLOCK_SIZE;
  let r = tid / BLOCK_SIZE;
  let rhs = wid.x * RHS_PER_WG + r;
  let live = i < n && rhs < params.nrhs;
  let bIdx = params.bOff + orig(min(i, n - 1u)) * params.bRs + rhs * params.bCs;
  var b = 0.0f;
  if (live) { b = params.alpha * B[bIdx]; }
  var xi = 0.0f;
  workgroupBarrier();

  for (var j = 0u; j < n; j += CHUNK) {
    let slot = ((j / CHUNK) % 2u) * RHS_PER_WG * CHUNK + r * CHUNK;
    if (i >= j && i < j + CHUNK) { chunkVals[slot + i - j] = b; }
    workgroupBarrier();
    // The chunk's 4\xD74 forward solve, unrolled so x0..x3 stay in registers.
    let c0 = colStart(j);
    let c1 = colStart(j + 1u);
    let c2 = colStart(j + 2u);
    let c3 = colStart(j + 3u);
    // skipZero is uniform, so the checked arithmetic is a separate branch:
    // per-operation selects cost strsv up to 15% at small n (and strsm, which
    // never skips, too).
    var x0: f32;
    var x1: f32;
    var x2: f32;
    var x3: f32;
    if (params.skipZero == 1u) {
      x0 = solveDiv(chunkVals[slot], L[c0]);
      x1 = solveDiv(chunkVals[slot + 1u] - mulSkip(L[c0 + 1u], x0), L[c1]);
      x2 = solveDiv(chunkVals[slot + 2u] - mulSkip(L[c0 + 2u], x0) - mulSkip(L[c1 + 1u], x1), L[c2]);
      x3 = solveDiv(chunkVals[slot + 3u] - mulSkip(L[c0 + 3u], x0) - mulSkip(L[c1 + 2u], x1) - mulSkip(L[c2 + 1u], x2), L[c3]);
    } else {
      x0 = chunkVals[slot] / L[c0];
      x1 = (chunkVals[slot + 1u] - L[c0 + 1u] * x0) / L[c1];
      x2 = (chunkVals[slot + 2u] - L[c0 + 2u] * x0 - L[c1 + 1u] * x1) / L[c2];
      x3 = (chunkVals[slot + 3u] - L[c0 + 3u] * x0 - L[c1 + 2u] * x1 - L[c2 + 1u] * x2) / L[c3];
    }
    if (i >= j && i < j + CHUNK) {
      xi = select(select(x3, x2, i == j + 2u), select(x1, x0, i == j), i < j + 2u);
    } else if (i >= j + CHUNK) {
      let d = i - j;
      if (params.skipZero == 1u) {
        b = b - mulSkip(L[c0 + d], x0) - mulSkip(L[c1 + d - 1u], x1) - mulSkip(L[c2 + d - 2u], x2) - mulSkip(L[c3 + d - 3u], x3);
      } else {
        b = b - L[c0 + d] * x0 - L[c1 + d - 1u] * x1 - L[c2 + d - 2u] * x2 - L[c3 + d - 3u] * x3;
      }
    }
  }

  if (live) {
    B[bIdx] = xi;
    if (params.xLd != 0u) { X[orig(i) * params.xLd + rhs] = xi; }
  }
}
`;var Be=`// block_transfer: gather/scatter/scatter-subtract between a tight (blockLen
// x otherLen) block and a sub-range of a strided (any ld, row/col-major)
// buffer \u2014 needed since block offsets aren't 256-byte-aligned and block
// rows/cols aren't always one contiguous range for copyBufferToBuffer.

@group(0) @binding(0) var<storage, read_write> block:   array<f32>; // blockLen x otherLen, block[i*otherLen+j]
@group(0) @binding(1) var<storage, read_write> strided: array<f32>; // B's or A's own buffer

struct Params {
  blockStart: u32,
  blockLen:   u32,
  otherStart: u32,
  otherLen:   u32,
  ld:         u32,
  isColMajor: u32, // 0 = row-major addressing, 1 = column-major (row/col swapped)
  blockIsRow: u32, // 1 = blockStart indexes strided's rows, 0 = its columns
  mode:       u32, // 0 = scatter (strided := block), 1 = scatter_sub (strided -= block), 2 = gather (block := strided)
}

@group(0) @binding(2) var<uniform> params: Params;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.y; // index along the blocked axis, within the block
  let j = gid.x; // index along the other axis, within the block
  if (i >= params.blockLen || j >= params.otherLen) {
    return;
  }

  let row = select(params.otherStart + j, params.blockStart + i, params.blockIsRow == 1u);
  let col = select(params.blockStart + i, params.otherStart + j, params.blockIsRow == 1u);
  let stridedIdx = select(row * params.ld + col, col * params.ld + row, params.isColMajor == 1u);
  let blockIdx = i * params.otherLen + j;

  if (params.mode == 2u) {
    block[blockIdx] = strided[stridedIdx];
  } else if (params.mode == 1u) {
    strided[stridedIdx] -= block[blockIdx];
  } else {
    strided[stridedIdx] = block[blockIdx];
  }
}
`;var be=`// sgemm_small: C = alpha * op(A) * op(B) + beta * C \u2014 small-tile half of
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
`;var xe=`// sgemm_large: C = alpha * op(A) * op(B) + beta * C \u2014 large-tile half of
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
`;import{operandBuffer as Ne,createParamsBuffer as Ge,createStorageBuffer as ie,stageReadback as qe,destroyBuffers as ye,vec4ViewBinding as Ie,vec4Usable as Ae}from"./core.js";import{hasNonFinite as Ve,triangleHasNonFinite as We}from"./core.js";import{createBindGroup as $}from"./core.js";import{beginTimedEncoder as Xe,submit as Fe}from"./core.js";import{extractResult as Je}from"./core.js";import{resolveTimestamp as Qe,extractTimestamp as $e}from"./core.js";import{getPipeline as J}from"./core.js";import{requireWorkgroupCount as ue,requireWorkgroups as Re}from"./core.js";import{largeTileGridFits as Ye,largeTileWins as er}from"./core.js";import{GpuMatrix as Me}from"./core.js";import{BM_SMALL as rr,BN_SMALL as or,BM_LARGE as ar,BN_LARGE as tr}from"./core.js";import{BLOCK_SIZE as l,STRSM_SMALL_RHS_PER_WG as sr}from"./core.js";import{requireGpuDevice as lr,requireSameDevice as ir}from"./core.js";import{requireOneOf as Q,requireScalar as nr,requireIntegers as ur,requireNonNegative as cr,requireOperand as Te,requireMatchingResidency as dr,requireMatrixStorage as pr,requireSquareStorage as fr}from"./core.js";import{layoutOf as ne,flipTrans as mr}from"./core.js";var g=(e,r,N,L)=>({buffer:e,off:r,rs:N,cs:L}),Y=e=>({...e,rs:e.cs,cs:e.rs}),f=(e,r,N)=>({...e,off:e.off+r*e.rs+N*e.cs});function Se(e,r){typeof r=="number"?e.dispatchWorkgroups(r):e.dispatchWorkgroups(r.x,r.y,r.z??1)}var _e=8,kr=2048,gr=1024;function vr(e,r,N,L,v,i,c,m,d,B,b,I,O=0){if(O!==0&&c.cs!==1)throw new Error("strsm: an element-triangular gemm needs a row-major C.");c.cs!==1&&([v,i,c]=[Y(i),Y(v),Y(c)],[m,d]=[d,m]);let A=v.cs===1,_=i.cs===1,n=A?v.rs:v.cs,Z=_?i.rs:i.cs,H=Ae(v.buffer,n,A?m:B,A?B:m,v.off),G=Ae(i.buffer,Z,_?B:d,_?d:B,i.off),q=Math.ceil(d/tr),ee=Math.ceil(m/ar),D=N.largeWins&&Ye(m,d),o=D?N.large:N.small,re=L([{value:m,type:"u32"},{value:d,type:"u32"},{value:B,type:"u32"},{value:b,type:"f32"},{value:I,type:"f32"},{value:n,type:"u32"},{value:Z,type:"u32"},{value:c.rs,type:"u32"},{value:A?0:1,type:"u32"},{value:_?0:1,type:"u32"},{value:H?1:0,type:"u32"},{value:G?1:0,type:"u32"},{value:0,type:"u32"},{value:v.off,type:"u32"},{value:i.off,type:"u32"},{value:c.off,type:"u32"},{value:O,type:"u32"}],"strsm-gemm-params");r.setPipeline(o),r.setBindGroup(0,$(e,o.getBindGroupLayout(0),[v.buffer,Ie(e,v.buffer),i.buffer,Ie(e,i.buffer),c.buffer,re])),r.dispatchWorkgroups(ue(e,D?q:Math.ceil(d/or),"strsm","x"),ue(e,D?ee:Math.ceil(m/rr),"strsm","y"))}async function wr(e,r,N,L,v,i,c,m,d,B,b,I,O="row-major"){lr(e),ir(e,"strsm",{A:d,B:b}),Q("side",r,["left","right"]),Q("uplo",N,["lower","upper"]),Q("transA",L,["no-transpose","transpose"]),Q("diag",v,["unit","non-unit"]),Q("layout",O,["row-major","column-major"]),nr("alpha",m),ur({m:i,n:c,lda:B,ldb:I}),Te("A",d,Float32Array,Me),Te("B",b,Float32Array,Me);let A=dr({A:d,B:b},Float32Array);cr({m:i,n:c});let _=v==="unit";if(i===0||c===0)return A?{}:{B:b};let n=r==="left"?i:c;fr("A",d,B,"lda",n,r==="left"?"m":"n"),pr("B",b,I,"ldb",{rows:i,cols:c,layout:ne(b,O)});let Z=ne(d,O)==="column-major",H=ne(b,O)==="column-major",G=Z?N==="lower"?"upper":"lower":N,q=Z?mr(L):L,[ee,D]=H?[c,i]:[i,c],o=r==="left"?c:i,re=r==="left",ce=q==="no-transpose"==(G==="lower"),T=r==="left"?ce:!ce,V=[];for(let C=0;C<n;C+=l)V.push(C);T||V.reverse();let E=V.length,de=await J(e,"strsm_small"),Ce=E>_e&&!A&&(Ve(b,b.length)||We(d,n,B,G==="lower",_)),W=E>_e&&!Ce,pe=W&&n>=kr&&o>=gr,fe=W?await J(e,"strsv_invert_block"):null,oe=W?await J(e,"block_transfer"):null,Ke=ue(e,Math.ceil(o/sr),"strsm"),Le={small:await J(e,"sgemm_small"),large:await J(e,"sgemm_large"),largeWins:await er(e)},z=null,R=null,U=null,j=null,ae=null,me=[];function X(C,M){let F=Ge(e,C,M);return me.push(F),F}try{z=Ne(e,d,"strsm-A"),R=Ne(e,b,"strsm-B",!0),W&&(U=ie(e,E*l*l*4,"strsm-Ainv")),pe&&(ae=ie(e,n*o*4,"strsm-Xall")),j=ie(e,(E>1?l*o:4)*4,"strsm-Xblock");let C=H?g(R,0,1,I):g(R,0,I,1),M=r==="left"?C:Y(C),F=q==="transpose"?g(z,0,1,B):g(z,0,B,1),P=r==="left"?F:Y(F),le=g(j,0,o,1),{commandEncoder:te,querySet:Oe,passDescriptor:Ee}=Xe(e),k=te.beginComputePass(Ee),K=(a,t,y,s,S,u,w,x,p=0)=>vr(e,k,Le,X,a,t,y,s,S,u,w,x,p),ke=(a,t,y,s,S)=>{let u=X([{value:y,type:"u32"},{value:o,type:"u32"},{value:a.off,type:"u32"},{value:a.rs,type:"u32"},{value:a.cs,type:"u32"},{value:t.off,type:"u32"},{value:t.rs,type:"u32"},{value:t.cs,type:"u32"},{value:T?0:1,type:"u32"},{value:_?1:0,type:"u32"},{value:s,type:"f32"},{value:S,type:"u32"},{value:0,type:"u32"}],"strsm-solve-params");k.setPipeline(de),k.setBindGroup(0,$(e,de.getBindGroupLayout(0),[z,R,u,j])),k.dispatchWorkgroups(Ke)};if(m===0){let a=g(j,0,1,1);K(a,a,g(R,0,I,1),ee,D,0,0,0)}else if(E===1)ke(P,M,n,m,0);else{if(m!==1){let a=g(j,0,1,1);K(a,a,g(R,0,I,1),ee,D,0,0,m)}if(W){let a=X([{value:n,type:"u32"},{value:B,type:"u32"},{value:q==="transpose"?1:0,type:"u32"},{value:G==="upper"?1:0,type:"u32"},{value:_?1:0,type:"u32"}],"strsm-invert-params");if(k.setPipeline(fe),k.setBindGroup(0,$(e,fe.getBindGroupLayout(0),[z,U,a])),k.dispatchWorkgroups(E),pe){let t=g(ae,0,o,1),y=u=>{let w=u*l,x=Math.min(l,n-w),p=u*l*l,h=r==="left"?g(U,p,1,l):g(U,p,l,1);K(h,f(M,w,0),f(t,w,0),x,o,x,1,0,T?5:6)},s=(u,w)=>{if(w-u===1)return y(u);let x=u+Math.floor((w-u)/2),p=u*l,h=x*l,ve=Math.min(w*l,n);T?(s(u,x),K(f(P,h,p),f(t,p,0),f(M,h,0),ve-h,o,h-p,-1,1),s(x,w)):(s(x,w),K(f(P,p,h),f(t,h,0),f(M,p,0),h-p,o,ve-h,-1,1),s(u,x))};s(0,E);let S=X([{value:0,type:"u32"},{value:n,type:"u32"},{value:0,type:"u32"},{value:o,type:"u32"},{value:I,type:"u32"},{value:H?1:0,type:"u32"},{value:re?1:0,type:"u32"},{value:0,type:"u32"}],"strsm-copy-params");k.setPipeline(oe),k.setBindGroup(0,$(e,oe.getBindGroupLayout(0),[ae,R,S])),Se(k,Re(e,"strsm",n,o))}else for(let t of V){let y=Math.min(t+l,n),s=y-t,u=t/l*l*l,w=r==="left"?g(U,u,1,l):g(U,u,l,1);K(w,f(M,t,0),le,s,o,s,1,0,T?5:6);let x=X([{value:t,type:"u32"},{value:s,type:"u32"},{value:0,type:"u32"},{value:o,type:"u32"},{value:I,type:"u32"},{value:H?1:0,type:"u32"},{value:re?1:0,type:"u32"},{value:0,type:"u32"}],"strsm-scatter-params");k.setPipeline(oe),k.setBindGroup(0,$(e,oe.getBindGroupLayout(0),[j,R,x])),Se(k,Re(e,"strsm",s,o));let p=T?y:0,h=T?n:t;p>=h||K(f(P,p,t),le,f(M,p,0),h-p,o,s,-1,1)}}else for(let a of V){let t=Math.min(a+l,n),y=t-a;ke(f(P,a,a),f(M,a,0),y,1,o);let s=T?t:0,S=T?n:a;s>=S||K(f(P,s,a),le,f(M,s,0),S-s,o,y,-1,1)}}k.end();let Ue=Qe(e,te,Oe),je=A?null:qe(e,te,R);Fe(e,te);let se=await $e(Ue);if(A)return se!==void 0?{gpuTimeMs:se}:{};let ge=await Je(je,Float32Array);return se!==void 0?{B:ge,gpuTimeMs:se}:{B:ge}}finally{A||ye(z,R),ye(j,ae,U,me)}}Object.assign(hr,{strsv_invert_block:we,strsm_small:he,block_transfer:Be,sgemm_small:be,sgemm_large:xe});export{wr as strsm};
