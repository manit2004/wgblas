import{shaderSources as ut}from"./core.js";var Le=`

@group(0) @binding(0) var<storage, read> AHi: array<f32>;

@group(0) @binding(1) var<storage, read> ALo: array<f32>;

@group(0) @binding(2) var<storage, read_write> BHi: array<f32>;

@group(0) @binding(3) var<storage, read_write> BLo: array<f32>;

// Packed copy of the solution (row i of the block at i * xLd + rhs), for the
// blocked solve's trailing update. Unused when xLd = 0.
@group(0) @binding(4) var<storage, read_write> XHi: array<f32>;

@group(0) @binding(5) var<storage, read_write> XLo: array<f32>;

struct Params {
  n: u32, // the block's order, <= BLOCK_SIZE
  nrhs: u32,
  aOff: u32, // op(A) element (i, j) of the block at aOff + i*aRs + j*aCs
  aRs: u32,
  aCs: u32,
  bOff: u32, // B element (i, rhs) of the block at bOff + i*bRs + rhs*bCs
  bRs: u32,
  bCs: u32,
  backward: u32, // 1 = effectively upper: solve on the reversed system
  unit: u32, // 1 = unit diagonal (not read)
  alphaHi: f32, // applied as B is read in (alpha = 0 never reaches here)
  alphaLo: f32,
  xLd: u32, // 0 = no packed copy
}


@group(0) @binding(6) var<uniform> params: Params;

const BLOCK_SIZE: u32 = 64u;

const RHS_PER_WG: u32 = 4u;

var<workgroup> published: array<DD, 4>; // x_j per right-hand side

fn ddSelect(a: DD, b: DD, cond: bool) -> DD {
  return DD(select(a.hi, b.hi, cond), select(a.lo, b.lo, cond));
}

fn loadA(idx: u32) -> DD {
  return DD(AHi[idx], ALo[idx]);
}

@compute @workgroup_size(256) fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_index) tid: u32) {
  let len = params.n;
  let back = params.backward == 1u;
  let i = tid % BLOCK_SIZE;
  let r = tid / BLOCK_SIZE;
  let rhs = wid.x * RHS_PER_WG + r;
  let live = i < len && rhs < params.nrhs;
  let li = min(i, len - 1u);
  let oi = select(li, len - 1u - li, back); // frame row -> block row
  let rowBase = params.aOff + oi * params.aRs;
  let bIdx = params.bOff + oi * params.bRs + min(rhs, params.nrhs - 1u) * params.bCs;
  let one = DD(1.0, 0.0);
  let rinv = ddDivProtected(one, ddSelect(loadA(rowBase + oi * params.aCs), one, params.unit == 1u), tid);
  var bRead = DD(0.0, 0.0);
  if (live) {
    bRead = DD(BHi[bIdx], BLo[bIdx]);
  }
  // Every thread multiplies (the protected op's barrier needs them all);
  // threads with no element multiply 0.
  var b = ddMulProtected(DD(params.alphaHi, params.alphaLo), bRead, tid);
  var xi = DD(0.0, 0.0);

  // L_ij for the next step is loaded at the end of this one, after \`a\`'s last
  // use, not a step ahead at the top \u2014 the form D3D12's WARP ran wrongly
  // under DXC (see dtrsv_small.wesl).
  var aCur = loadA(rowBase + select(0u, len - 1u, back) * params.aCs);
  for (var j = 0u; j < len; j++) {
    let a = aCur;
    let cand = ddMulProtected(b, rinv, tid);
    if (i == j) {
      published[r] = cand;
      xi = cand;
    }
    workgroupBarrier();
    // The next write to published[r] comes after the barriers in the ops
    // below, so every thread has read this one by then.
    let xj = published[r];
    // a is L_ij only below the diagonal (above it, the unstored triangle \u2014
    // possibly anything, even NaN); select() keeps it out of b.
    let nb = ddSubProtected(b, ddMulProtected(a, xj, tid), tid);
    b = ddSelect(b, nb, i > j);
    let jn = min(j + 1u, len - 1u); // the last step reloads its own; unused
    aCur = loadA(rowBase + select(jn, len - 1u - jn, back) * params.aCs);
  }
  if (live) {
    BHi[bIdx] = xi.hi;
    BLo[bIdx] = xi.lo;
    if (params.xLd != 0u) {
      let xIdx = oi * params.xLd + rhs;
      XHi[xIdx] = xi.hi;
      XLo[xIdx] = xi.lo;
    }
  }
}

// Double-double arithmetic via Dekker's algorithm \u2014 an alternative to
// f64add.wgsl's bit-exact IEEE-754 emulation. Doesn't touch that path.
//
// A double-double number is a pair (hi, lo) of f32 with hi+lo approximating
// a higher-precision value, hi holding the leading bits and lo the rounding
// error hi lost. ~48 bits of mantissa vs f32's 24, less than real f64's 52.
//
// No bindings, no entry point \u2014 a library. The DD struct lives here; the
// rest of f64/ and every d* kernel import it (\`import
// package::f64::dekker::DD;\`), and WESL's linker emits it once per module.
struct DD {
  hi: f32,
  lo: f32,
}


fn ddDivProtected(a: DD, b: DD, threadSlot: u32) -> DD {
  let bIsZero = b.hi == 0.0;
  let q1 = a.hi / b.hi;
  let safeB = DD(select(b.hi, 1.0, bIsZero), select(b.lo, 0.0, bIsZero));
  let p1 = ddMulProtected(DD(q1, 0.0), safeB, threadSlot);
  let r1 = ddSubProtected(a, p1, threadSlot);
  let q2 = r1.hi / safeB.hi;
  let refined = ddAddProtected(DD(q1, 0.0), DD(q2, 0.0), threadSlot);
  // q1 alone where the refinement would go through Inf - Inf or 0 * Inf: a
  // zero divisor, an infinite or NaN quotient, or an infinite divisor (whose
  // quotient is exactly 0 or NaN) \u2014 the IEEE f32 result is already exact.
  let direct = bIsZero || !isFiniteF(q1) || !isFiniteF(b.hi);
  return DD(select(refined.hi, q1, direct), select(refined.lo, 0.0, direct));
}

// A third compiler bug (Intel Mesa ANV, via NIR dump): raw.hi never gets
// materialized as one rounded value \u2014 the driver re-fuses a.hi*b.hi with
// ffma at every use site instead, breaking the a+b == s+e identity
// TwoSum-style algorithms depend on. Same fix as ddMulRaw's p.lo: force it
// through workgroup memory + a barrier. (Verified: max forward-error factor
// over 20000 trials dropped from >1e5 to ~3-4, Intel Mesa Iris Xe + NVIDIA GTX 1650.)
fn ddMulProtected(a: DD, b: DD, threadSlot: u32) -> DD {
  let raw = ddMulRaw(a, b, threadSlot);
  dekkerScratch[threadSlot] = raw.hi;
  workgroupBarrier();
  let rawHi = dekkerScratch[threadSlot];
  return fastTwoSumProtected(rawHi, raw.lo, threadSlot);
}

// Double-double subtraction \u2014 a - b, via exact negation (a sign-bit flip,
// no rounding) then ddAddProtected. Same protection contract.
fn ddSubProtected(a: DD, b: DD, threadSlot: u32) -> DD {
  return ddAddProtected(a, DD(negf(b.hi), negf(b.lo)), threadSlot);
}

// Protected double-double addition \u2014 same contract as ddAdd, but exact.
fn ddAddProtected(a: DD, b: DD, threadSlot: u32) -> DD {
  let s = twoSumProtected(a.hi, b.hi, threadSlot);
  let loSum = a.lo + b.lo;
  return fastTwoSumProtected(s.hi, s.lo + loSum, threadSlot);
}

// \u2500\u2500 A real compiler bug \u2014 read before touching anything below \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
//
// twoSum/fastTwoSum's error term \`e\` should be nonzero (that's the point \u2014
// \`s\` is rounded). A front-end-optimizer bug zeros it anyway, on both NVIDIA
// and Mesa (ANV + llvmpipe), via two different mechanisms needing two fixes:
// bitcast-based subtraction (\`fsub\`/\`negf\`, fixes NVIDIA) and materializing
// the sum through workgroup memory + workgroupBarrier() (fixes Mesa). Metal
// needs a third, hide() (see the protected variants below). Use the protected
// ops, which apply all three \u2014 the plain twoSum/fastTwoSum/ddAdd below are
// reference-only, not safe to use.
fn negf(x: f32) -> f32 {
  return bitcast<f32>(bitcast<u32>(x) ^ 0x80000000u);
}

fn twoSumProtected(a: f32, b: f32, threadSlot: u32) -> DD {
  let z = dekkerZero();
  let ha = hide(a, z);
  let hb = hide(b, z);
  dekkerScratch[threadSlot] = ha + hb;
  workgroupBarrier();
  let s = dekkerScratch[threadSlot];
  let v = hide(fsub(s, ha), z);
  let e = hide(fsub(ha, hide(fsub(s, v), z)), z) + hide(fsub(hb, v), z);
  return DD(s, select(0.0, e, isFiniteF(s)));
}

fn fastTwoSumProtected(a: f32, b: f32, threadSlot: u32) -> DD {
  let z = dekkerZero();
  let ha = hide(a, z);
  let hb = hide(b, z);
  dekkerScratch[threadSlot] = ha + hb;
  workgroupBarrier();
  let s = dekkerScratch[threadSlot];
  let e = fsub(hb, hide(fsub(s, ha), z));
  return DD(s, select(0.0, e, isFiniteF(s)));
}

// \u2500\u2500 Metal: relaxed math \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
//
// Dawn compiles every Metal shader under \`#pragma METAL fp math_mode(relaxed)\`
// (strict math is a native-only Dawn option WebGPU doesn't expose), which
// lets the compiler reassociate and simplify float algebra. That folds the
// error terms away by algebra alone, whatever \`s\` is: \`a - (s - (s - a))\`
// is \`a - a\` = 0. Materializing \`s\` can't stop it; the formula itself has to
// be opaque. hide() makes a value opaque: an XOR with a zero the compiler
// can't prove is zero (DEKKER_ZERO_SLOT \u2014 WebGPU zero-initializes workgroup
// memory, and the runtime-indexed stores into the same array keep the
// compiler from knowing that slot's contents). Every input and intermediate
// of an error-free transformation goes through it, so each float op stands
// alone and rounds exactly as written: nothing to reassociate or fuse.
fn dekkerZero() -> u32 {
  return bitcast<u32>(dekkerScratch[DEKKER_ZERO_SLOT]);
}

fn hide(x: f32, zero: u32) -> f32 {
  return bitcast<f32>(bitcast<u32>(x) ^ zero);
}

var<workgroup> dekkerScratch: array<f32, 257>;

fn fsub(a: f32, b: f32) -> f32 {
  return a + negf(b);
}

// IEEE special values: once a rounded result is \xB1Inf or NaN, the error-free
// transformations' error term is meaningless (Inf - Inf = NaN) \u2014 the value
// alone is the answer, so its error is 0. Without this an Inf turns into NaN
// at the next DD op, where f32 (and real f64) would carry the Inf through.
fn isFiniteF(x: f32) -> bool {
  return (bitcast<u32>(x) & 0x7f800000u) != 0x7f800000u;
}

// \u2500\u2500 Protected variants \u2014 use these \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
//
// Bitcast subtraction + workgroup-barrier materialization (verified on
// NVIDIA, Mesa ANV and llvmpipe) + hide() for Metal. Costs a real barrier:
// fine for O(1)-per-thread or O(log n) reduction use, not a long
// per-element loop. A
// workgroupBarrier() requires uniform control flow, so:
//   - \`threadSlot\` must be unique per concurrent caller (e.g. local_invocation_index).
//   - Every thread in the workgroup must call this the same number of times
//     \u2014 including ones whose result gets discarded. Compute unconditionally;
//     only the write-back should be conditional.
// Sized for the largest DD workgroup (dgemm_small, 256 threads), plus
// DEKKER_ZERO_SLOT, which nothing writes (see hide() below).
const DEKKER_ZERO_SLOT: u32 = 256u;

// DD \xD7 DD product (Dekker/Bailey): twoProdBit(a.hi, b.hi) already captures
// the dominant term to full DD precision, and the cross terms are below the
// ~48-bit floor anyway, so folding them in with plain f32 loses nothing.
//
// Another real compiler bug, distinct from add.wesl's twoSum one \u2014 confirmed
// on Intel Mesa ANV: when p.lo feeds straight into \`crossAndLo\` unobserved,
// the compiler folds it away entirely. Materializing p.lo itself through
// workgroup memory + workgroupBarrier() (like twoSumProtected does for its
// sum) is what fixes it, so ddMulRaw now takes threadSlot and always pays
// that barrier \u2014 no longer a plain unprotected batchable helper.
fn ddMulRaw(a: DD, b: DD, threadSlot: u32) -> DD {
  let p = twoProdBit(a.hi, b.hi);
  dekkerScratch[threadSlot] = p.lo;
  workgroupBarrier();
  let pLo = dekkerScratch[threadSlot];
  // Inf/NaN product: the cross terms would add Inf*0 = NaN (see isFiniteF).
  let crossAndLo = select(0.0, pLo + (a.hi * b.lo + a.lo * b.hi), isFiniteF(p.hi));
  return DD(p.hi, crossAndLo);
}

// Every input, product and partial difference goes through hide() (add.wesl)
// so Metal's relaxed math can't reassociate the chain or fuse a product into
// the subtraction after it \u2014 the error term is only exact as written.
fn twoProdBit(a: f32, b: f32) -> DD {
  let z = dekkerZero();
  let ha = hide(a, z);
  let hb = hide(b, z);
  let s = hide(ha * hb, z);
  let aSplit = bitSplit(ha, z);
  let bSplit = bitSplit(hb, z);
  let e1 = hide(fsub(s, hide(aSplit.hi * bSplit.hi, z)), z);
  let e2 = hide(fsub(e1, hide(aSplit.lo * bSplit.hi, z)), z);
  let e3 = hide(fsub(e2, hide(aSplit.hi * bSplit.lo, z)), z);
  let e = fsub(e3, hide(aSplit.lo * bSplit.lo, z));
  // Inf/NaN product: no error term (see isFiniteF in add.wesl).
  return DD(s, select(0.0, negf(e), isFiniteF(s)));
}

fn bitSplit(a: f32, zero: u32) -> DD {
  let bits = bitcast<u32>(a);
  // Top 11 mantissa bits, so hi carries 12 significant bits with the implicit
  // leading 1 \u2014 the halves are multiplied pairwise and f32 holds 24, so a
  // wider split rounds those products and the "exact" error term goes wrong.
  // Matches SPLIT_CONST = 2^12+1 used by the Veltkamp path below.
  let hiBits = bits & 0xFFFFF000u;
  let hi = bitcast<f32>(hiBits);
  let lo = hide(fsub(a, hi), zero); // exact by Sterbenz's lemma (hi, a share an exponent, are close)
  return DD(hi, lo);
}`;var Ne=`

const BM: u32 = 32u;

const BN: u32 = 32u;

const BK: u32 = 8u;

const TM: u32 = 2u;

const TN: u32 = 2u; // TM\xD7TN = 4: one DD4 of results per thread \u2014 the batched loop assumes it

const THREADS_X: u32 = BN / TN;

const THREADS_Y: u32 = BM / TM;

const NUM_THREADS: u32 = THREADS_X * THREADS_Y; // 256

const STRIDE_A: u32 = NUM_THREADS / BK;

const STRIDE_B: u32 = NUM_THREADS / BN;

@group(0) @binding(0) var<storage, read> AHi: array<f32>;

@group(0) @binding(1) var<storage, read> AHi4: array<vec4<f32>>;

@group(0) @binding(2) var<storage, read> ALo: array<f32>;

@group(0) @binding(3) var<storage, read> BHi: array<f32>;

@group(0) @binding(4) var<storage, read> BHi4: array<vec4<f32>>;

@group(0) @binding(5) var<storage, read> BLo: array<f32>;

@group(0) @binding(6) var<storage, read_write> CHi: array<f32>;

@group(0) @binding(7) var<storage, read_write> CLo: array<f32>;

struct Params {
  m: u32,
  n: u32,
  k: u32,
  alphaHi: f32,
  alphaLo: f32,
  betaHi: f32,
  betaLo: f32,
  lda: u32,
  ldb: u32,
  ldc: u32,
  transA: u32, // 0 = no-transpose, 1 = transpose
  transB: u32,
  useVecA: u32, // 1 = AHi's vec4 view covers every in-bounds element (see vec4Usable)
  useVecB: u32, // 1 = BHi's vec4 view covers every in-bounds element
  uplo: u32, // 0 = full C; dgemmtr masks: 1 = lower (col <= row), 2 = upper (col >= row)
}


@group(0) @binding(8) var<uniform> params: Params;

var<workgroup> AsHi: array<f32, BM * BK>;

var<workgroup> AsLo: array<f32, BM * BK>;

var<workgroup> BsHi: array<f32, BK * BN>;

var<workgroup> BsLo: array<f32, BK * BN>;

@compute @workgroup_size(THREADS_X, THREADS_Y) fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(local_invocation_index) tid: u32) {
  let blockRow = wid.y * BM;
  let blockCol = wid.x * BN;
  // dgemmtr: a tile entirely outside the requested triangle writes nothing,
  // so skip it outright \u2014 about half the grid. The test depends only on the
  // workgroup id and a uniform, so the whole workgroup exits together: no
  // thread is left waiting at the protected ops' barriers.
  if (params.uplo == 1u && blockCol > blockRow + BM - 1u) {
    return;
  }
  if (params.uplo == 2u && blockCol + BN - 1u < blockRow) {
    return;
  }
  let threadCol = lid.x;
  let threadRow = lid.y;
  let innerRowA = tid / BK;
  let innerColA = tid % BK;
  let innerRowB = tid / BN;
  let innerColB = tid % BN;

  // The thread's TM\xD7TN = 2\xD72 results as one four-lane value, lane
  // resIdxM*TN + resIdxN, so each k-step is one batched multiply-add
  // (f64/utils/batch.wesl): 5 barriers for the four products, not 20.
  var acc = DD4(vec4<f32>(0.0), vec4<f32>(0.0));
  let numTiles = (params.k + BK - 1u) / BK;
  for (var t = 0u; t < numTiles; t++) {
    // \u2500\u2500 Load the BM\xD7BK A tile into As (every branch here is dispatch-uniform) \u2500\u2500
    if (params.useVecA == 1u && params.transA == 0u) {
      // No-transpose: columns contiguous, one vec4 per thread. NUM_THREADS
      // spans BM/4\xD7(BK/4) several times over \u2014 guard the store.
      let r4 = tid / (BK / 4u);
      let c4 = tid % (BK / 4u);
      if (r4 < BM) {
        let gRow = blockRow + r4;
        let gCol = t * BK + c4 * 4u;
        let base = gRow * params.lda + gCol;
        let rowOK = gRow < params.m;
        let ok0 = rowOK && gCol < params.k;
        let ok1 = rowOK && (gCol + 1u) < params.k;
        let ok2 = rowOK && (gCol + 2u) < params.k;
        let ok3 = rowOK && (gCol + 3u) < params.k;
        let v = AHi4[base / 4u];
        let dst = r4 * BK + c4 * 4u;
        AsHi[dst] = select(0.0, v.x, ok0);
        AsHi[dst + 1u] = select(0.0, v.y, ok1);
        AsHi[dst + 2u] = select(0.0, v.z, ok2);
        AsHi[dst + 3u] = select(0.0, v.w, ok3);
        AsLo[dst] = select(0.0, ALo[base], ok0);
        AsLo[dst + 1u] = select(0.0, ALo[base + 1u], ok1);
        AsLo[dst + 2u] = select(0.0, ALo[base + 2u], ok2);
        AsLo[dst + 3u] = select(0.0, ALo[base + 3u], ok3);
      }
    } else if (params.useVecA == 1u && params.transA != 0u) {
      // Transpose: rows contiguous within a column. NUM_THREADS over-spans
      // the BK-column tile \u2014 guard the store.
      let r4 = tid % (BM / 4u);
      let c = tid / (BM / 4u);
      if (c < BK) {
        let gRow = blockRow + r4 * 4u;
        let gCol = t * BK + c;
        let base = gCol * params.lda + gRow;
        let colOK = gCol < params.k;
        let ok0 = colOK && gRow < params.m;
        let ok1 = colOK && (gRow + 1u) < params.m;
        let ok2 = colOK && (gRow + 2u) < params.m;
        let ok3 = colOK && (gRow + 3u) < params.m;
        let v = AHi4[base / 4u];
        AsHi[(r4 * 4u) * BK + c] = select(0.0, v.x, ok0);
        AsHi[(r4 * 4u + 1u) * BK + c] = select(0.0, v.y, ok1);
        AsHi[(r4 * 4u + 2u) * BK + c] = select(0.0, v.z, ok2);
        AsHi[(r4 * 4u + 3u) * BK + c] = select(0.0, v.w, ok3);
        AsLo[(r4 * 4u) * BK + c] = select(0.0, ALo[base], ok0);
        AsLo[(r4 * 4u + 1u) * BK + c] = select(0.0, ALo[base + 1u], ok1);
        AsLo[(r4 * 4u + 2u) * BK + c] = select(0.0, ALo[base + 2u], ok2);
        AsLo[(r4 * 4u + 3u) * BK + c] = select(0.0, ALo[base + 3u], ok3);
      }
    } else {
      // Scalar fallback: odd stride or unhandled orientation.
      for (var loadOffset = 0u; loadOffset < BM; loadOffset += STRIDE_A) {
        let gRowA = blockRow + innerRowA + loadOffset;
        let gColA = t * BK + innerColA;
        let aIdx = select(gRowA * params.lda + gColA, gColA * params.lda + gRowA, params.transA != 0u);
        let inA = gRowA < params.m && gColA < params.k;
        let dst = (innerRowA + loadOffset) * BK + innerColA;
        AsHi[dst] = select(0.0, AHi[aIdx], inA);
        AsLo[dst] = select(0.0, ALo[aIdx], inA);
      }
    }

    // \u2500\u2500 Load the BK\xD7BN B tile into Bs \u2500\u2500
    if (params.useVecB == 1u && params.transB == 0u) {
      // No-transpose: columns contiguous, one vec4 per thread. NUM_THREADS
      // over-spans the BK-row tile \u2014 guard the store.
      let r = tid / (BN / 4u);
      let c4 = tid % (BN / 4u);
      if (r < BK) {
        let gRow = t * BK + r;
        let gCol = blockCol + c4 * 4u;
        let base = gRow * params.ldb + gCol;
        let rowOK = gRow < params.k;
        let ok0 = rowOK && gCol < params.n;
        let ok1 = rowOK && (gCol + 1u) < params.n;
        let ok2 = rowOK && (gCol + 2u) < params.n;
        let ok3 = rowOK && (gCol + 3u) < params.n;
        let v = BHi4[base / 4u];
        let dst = r * BN + c4 * 4u;
        BsHi[dst] = select(0.0, v.x, ok0);
        BsHi[dst + 1u] = select(0.0, v.y, ok1);
        BsHi[dst + 2u] = select(0.0, v.z, ok2);
        BsHi[dst + 3u] = select(0.0, v.w, ok3);
        BsLo[dst] = select(0.0, BLo[base], ok0);
        BsLo[dst + 1u] = select(0.0, BLo[base + 1u], ok1);
        BsLo[dst + 2u] = select(0.0, BLo[base + 2u], ok2);
        BsLo[dst + 3u] = select(0.0, BLo[base + 3u], ok3);
      }
    } else if (params.useVecB == 1u && params.transB != 0u) {
      // Transpose: rows contiguous within a column, one vec4 per thread \u2014
      // NUM_THREADS over-spans the 32-column tile, so guard the store.
      let r4 = tid % (BK / 4u);
      let c = tid / (BK / 4u);
      if (c < BN) {
        let gRow = t * BK + r4 * 4u;
        let gCol = blockCol + c;
        let base = gCol * params.ldb + gRow;
        let colOK = gCol < params.n;
        let ok0 = colOK && gRow < params.k;
        let ok1 = colOK && (gRow + 1u) < params.k;
        let ok2 = colOK && (gRow + 2u) < params.k;
        let ok3 = colOK && (gRow + 3u) < params.k;
        let v = BHi4[base / 4u];
        BsHi[(r4 * 4u) * BN + c] = select(0.0, v.x, ok0);
        BsHi[(r4 * 4u + 1u) * BN + c] = select(0.0, v.y, ok1);
        BsHi[(r4 * 4u + 2u) * BN + c] = select(0.0, v.z, ok2);
        BsHi[(r4 * 4u + 3u) * BN + c] = select(0.0, v.w, ok3);
        BsLo[(r4 * 4u) * BN + c] = select(0.0, BLo[base], ok0);
        BsLo[(r4 * 4u + 1u) * BN + c] = select(0.0, BLo[base + 1u], ok1);
        BsLo[(r4 * 4u + 2u) * BN + c] = select(0.0, BLo[base + 2u], ok2);
        BsLo[(r4 * 4u + 3u) * BN + c] = select(0.0, BLo[base + 3u], ok3);
      }
    } else {
      // Scalar fallback.
      for (var loadOffset = 0u; loadOffset < BK; loadOffset += STRIDE_B) {
        let gRowB = t * BK + innerRowB + loadOffset;
        let gColB = blockCol + innerColB;
        let bIdx = select(gRowB * params.ldb + gColB, gColB * params.ldb + gRowB, params.transB != 0u);
        let inB = gRowB < params.k && gColB < params.n;
        let dst = (innerRowB + loadOffset) * BN + innerColB;
        BsHi[dst] = select(0.0, BHi[bIdx], inB);
        BsLo[dst] = select(0.0, BLo[bIdx], inB);
      }
    }
    workgroupBarrier();
    for (var dotIdx = 0u; dotIdx < BK; dotIdx++) {
      let ia = threadRow * TM * BK + dotIdx;
      let ib = dotIdx * BN + threadCol * TN;
      let m0 = DD(AsHi[ia], AsLo[ia]);
      let m1 = DD(AsHi[ia + BK], AsLo[ia + BK]);
      let n0 = DD(BsHi[ib], BsLo[ib]);
      let n1 = DD(BsHi[ib + 1u], BsLo[ib + 1u]);
      acc = ddAdd4Protected(acc, ddMul4Protected(dd4Of(m0, m0, m1, m1), dd4Of(n0, n1, n0, n1), tid), tid);
    }
    workgroupBarrier();
  }
  let alpha = DD(params.alphaHi, params.alphaLo);
  let beta = DD(params.betaHi, params.betaLo);
  let betaIsZero = params.betaHi == 0.0 && params.betaLo == 0.0;

  // C's four elements, lane resIdxM*TN + resIdxN (clamped in range).
  var cIdx: array<u32, 4>;
  for (var l = 0u; l < 4u; l++) {
    let row = blockRow + threadRow * TM + l / TN;
    let col = blockCol + threadCol * TN + l % TN;
    cIdx[l] = min(row, params.m - 1u) * params.ldc + min(col, params.n - 1u);
  }
  let cOld = dd4Of(DD(CHi[cIdx[0]], CLo[cIdx[0]]), DD(CHi[cIdx[1]], CLo[cIdx[1]]), DD(CHi[cIdx[2]], CLo[cIdx[2]]), DD(CHi[cIdx[3]], CLo[cIdx[3]]));
  // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
  // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
  let scaledRaw = ddMul4Protected(dd4Splat(alpha), acc, tid);
  let alphaIsZero = params.alphaHi == 0.0 && params.alphaLo == 0.0;
  let scaled = DD4(select(scaledRaw.hi, vec4<f32>(0.0), alphaIsZero), select(scaledRaw.lo, vec4<f32>(0.0), alphaIsZero));
  // BLAS beta==0 semantics: C is written, not accumulated \u2014 select rather
  // than multiply so stale NaN/Inf in C can't survive as 0 * NaN.
  let betaTerm = ddMul4Protected(dd4Splat(beta), cOld, tid);
  let withBeta = ddAdd4Protected(scaled, betaTerm, tid);
  for (var l = 0u; l < 4u; l++) {
    let row = blockRow + threadRow * TM + l / TN;
    let col = blockCol + threadCol * TN + l % TN;
    // dgemmtr: tiles straddling the diagonal write only their triangle.
    // Gates the store only \u2014 the protected ops above ran for every thread,
    // keeping their barrier counts uniform.
    let inTriangle = params.uplo == 0u || (params.uplo == 1u && col <= row) || (params.uplo == 2u && col >= row);
    if (row < params.m && col < params.n && inTriangle) {
      // lane4, not withBeta.hi[l]: see batch.wesl (an Inf/NaN in one lane
      // would otherwise turn the others NaN under D3D/FXC).
      CHi[cIdx[l]] = select(lane4(withBeta.hi, l), lane4(scaled.hi, l), betaIsZero);
      CLo[cIdx[l]] = select(lane4(withBeta.lo, l), lane4(scaled.lo, l), betaIsZero);
    }
  }
}

struct DD4 {
  hi: vec4<f32>,
  lo: vec4<f32>,
}


// A DD4 with every lane set to d.
fn dd4Splat(d: DD) -> DD4 {
  return DD4(vec4<f32>(d.hi), vec4<f32>(d.lo));
}

// Double-double arithmetic via Dekker's algorithm \u2014 an alternative to
// f64add.wgsl's bit-exact IEEE-754 emulation. Doesn't touch that path.
//
// A double-double number is a pair (hi, lo) of f32 with hi+lo approximating
// a higher-precision value, hi holding the leading bits and lo the rounding
// error hi lost. ~48 bits of mantissa vs f32's 24, less than real f64's 52.
//
// No bindings, no entry point \u2014 a library. The DD struct lives here; the
// rest of f64/ and every d* kernel import it (\`import
// package::f64::dekker::DD;\`), and WESL's linker emits it once per module.
struct DD {
  hi: f32,
  lo: f32,
}


// Four ddAddProtected at once.
fn ddAdd4Protected(a: DD4, b: DD4, threadSlot: u32) -> DD4 {
  let s = twoSum4Protected(a.hi, b.hi, threadSlot);
  let loSum = a.lo + b.lo;
  return fastTwoSum4Protected(s.hi, s.lo + loSum, threadSlot);
}

// Four ddMulProtected at once: p.lo materialized before it feeds the cross
// terms, p.hi before the final fastTwoSum \u2014 the two values ddMulRaw and
// ddMulProtected each force through memory.
fn ddMul4Protected(a: DD4, b: DD4, threadSlot: u32) -> DD4 {
  let p = twoProdBit4(a.hi, b.hi);
  let pLo = materialize4(p.lo, threadSlot);
  let crossAndLo = select(vec4<f32>(0.0), pLo + (a.hi * b.lo + a.lo * b.hi), isFinite4(p.hi));
  let rawHi = materialize4(p.hi, threadSlot);
  return fastTwoSum4Protected(rawHi, crossAndLo, threadSlot);
}

// Four DDs as the lanes of a DD4.
fn dd4Of(a: DD, b: DD, c: DD, d: DD) -> DD4 {
  return DD4(vec4<f32>(a.hi, b.hi, c.hi, d.hi), vec4<f32>(a.lo, b.lo, c.lo, d.lo));
}

fn twoSum4Protected(a: vec4<f32>, b: vec4<f32>, threadSlot: u32) -> DD4 {
  let z = dekkerZero4();
  let ha = hide4(a, z);
  let hb = hide4(b, z);
  let s = materialize4(ha + hb, threadSlot);
  let v = hide4(fsub4(s, ha), z);
  let e = hide4(fsub4(ha, hide4(fsub4(s, v), z)), z) + hide4(fsub4(hb, v), z);
  return DD4(s, select(vec4<f32>(0.0), e, isFinite4(s)));
}

fn fastTwoSum4Protected(a: vec4<f32>, b: vec4<f32>, threadSlot: u32) -> DD4 {
  let z = dekkerZero4();
  let ha = hide4(a, z);
  let hb = hide4(b, z);
  let s = materialize4(ha + hb, threadSlot);
  let e = fsub4(hb, hide4(fsub4(s, ha), z));
  return DD4(s, select(vec4<f32>(0.0), e, isFinite4(s)));
}

// A zero the compiler can't prove: a slot nothing writes (see add.wesl).
fn dekkerZero4() -> vec4<u32> {
  return bitcast<vec4<u32>>(dekkerScratch4[DEKKER4_ZERO_SLOT]);
}

fn hide4(x: vec4<f32>, zero: vec4<u32>) -> vec4<f32> {
  return bitcast<vec4<f32>>(bitcast<vec4<u32>>(x) ^ zero);
}

// Rounds v to stored f32s the compiler can't re-derive or re-fuse.
fn materialize4(v: vec4<f32>, threadSlot: u32) -> vec4<f32> {
  dekkerScratch4[threadSlot] = v;
  workgroupBarrier();
  return dekkerScratch4[threadSlot];
}

fn fsub4(a: vec4<f32>, b: vec4<f32>) -> vec4<f32> {
  return a + negf4(b);
}

// Lane-wise isFiniteF: false for \xB1Inf and NaN, whose error terms are 0.
fn isFinite4(x: vec4<f32>) -> vec4<bool> {
  return (bitcast<vec4<u32>>(x) & vec4<u32>(0x7f800000u)) != vec4<u32>(0x7f800000u);
}

var<workgroup> dekkerScratch4: array<vec4<f32>, 257>;

const DEKKER4_ZERO_SLOT: u32 = 256u;

fn negf4(x: vec4<f32>) -> vec4<f32> {
  return bitcast<vec4<f32>>(bitcast<vec4<u32>>(x) ^ vec4<u32>(0x80000000u));
}

fn twoProdBit4(a: vec4<f32>, b: vec4<f32>) -> DD4 {
  let z = dekkerZero4();
  let ha = hide4(a, z);
  let hb = hide4(b, z);
  let s = hide4(ha * hb, z);
  let as_ = bitSplit4(ha, z);
  let bs = bitSplit4(hb, z);
  let e1 = hide4(fsub4(s, hide4(as_.hi * bs.hi, z)), z);
  let e2 = hide4(fsub4(e1, hide4(as_.lo * bs.hi, z)), z);
  let e3 = hide4(fsub4(e2, hide4(as_.hi * bs.lo, z)), z);
  let e = fsub4(e3, hide4(as_.lo * bs.lo, z));
  return DD4(s, select(vec4<f32>(0.0), negf4(e), isFinite4(s)));
}

// multiply.wesl's bitSplit/twoProdBit, lane-wise.
fn bitSplit4(a: vec4<f32>, zero: vec4<u32>) -> DD4 {
  let hi = bitcast<vec4<f32>>(bitcast<vec4<u32>>(a) & vec4<u32>(0xFFFFF000u));
  return DD4(hi, hide4(fsub4(a, hi), zero));
}

// Lane i of v, for an i known only at runtime: a chain of selects, never
// v[i]. Under D3D (FXC, measured on WARP) a runtime-indexed vector read came
// back NaN in every lane as soon as any lane held Inf or NaN \u2014 the indexing
// mixes all four lanes arithmetically, and Inf * 0 is NaN. Selects only
// copy, so a lane gets exactly its own value.
fn lane4(v: vec4<f32>, i: u32) -> f32 {
  return select(select(select(v.x, v.y, i == 1u), v.z, i == 2u), v.w, i == 3u);
}`;var Ie=`

// block_transfer: gather/scatter/scatter-subtract between a tight (blockLen
// x otherLen) block and a sub-range of a strided (any ld, row/col-major)
// buffer \u2014 needed since block offsets aren't 256-byte-aligned and block
// rows/cols aren't always one contiguous range for copyBufferToBuffer.
@group(0) @binding(0) var<storage, read_write> block: array<f32>; // blockLen x otherLen, block[i*otherLen+j]

@group(0) @binding(1) var<storage, read_write> strided: array<f32>; // B's or A's own buffer

struct Params {
  blockStart: u32,
  blockLen: u32,
  otherStart: u32,
  otherLen: u32,
  ld: u32,
  isColMajor: u32, // 0 = row-major addressing, 1 = column-major (row/col swapped)
  blockIsRow: u32, // 1 = blockStart indexes strided's rows, 0 = its columns
  mode: u32, // 0 = scatter (strided := block), 1 = scatter_sub (strided -= block), 2 = gather (block := strided)
}


@group(0) @binding(2) var<uniform> params: Params;

@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) gid: vec3u) {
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
}`;import{uploadBuffer as X,createParamsBuffer as We,createStorageBuffer as E,stageReadbackPair as Xe,destroyBuffers as $,vec4ViewBinding as Re,vec4Usable as Ee}from"./core.js";import{createBindGroup as ue}from"./core.js";import{beginTimedEncoder as $e,submit as Je}from"./core.js";import{extractResultPair as Qe}from"./core.js";import{resolveTimestamp as Ye,extractTimestamp as et}from"./core.js";import{getPipeline as de}from"./core.js";import{requireWorkgroupCount as ce,requireWorkgroups as tt}from"./core.js";import{GpuMatrix as _e}from"./core.js";import{splitDoubleDouble as he,mergeDoubleDoubleExact as rt}from"./core.js";import{BLOCK_SIZE as _,BM_SMALL as ot,BN_SMALL as at,STRSM_SMALL_RHS_PER_WG as st}from"./core.js";import{requireGpuDevice as it,requireSameDevice as lt}from"./core.js";var J=(e,i,b,A,T)=>({hi:e,lo:i,off:b,rs:A,cs:T}),He=e=>({...e,rs:e.cs,cs:e.rs}),Ce=(e,i,b)=>({...e,off:e.off+i*e.rs+b*e.cs});async function nt(e,i,b,A,T,w,g,H,l,L,a,S,P="row-major"){let x=l instanceof _e,c=a instanceof _e,fe=T==="unit";if(it(e),lt(e,"dtrsm",{A:l,B:a}),i!=="left"&&i!=="right")throw new Error("side must be 'left' or 'right'.");if(b!=="lower"&&b!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(A!=="no-transpose"&&A!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(!fe&&T!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(P!=="row-major"&&P!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof H!="number")throw new Error("alpha must be a number.");if(Number.isNaN(H))throw new Error("alpha must not be NaN.");if(!Number.isFinite(H))throw new Error("alpha must be finite.");if(!Number.isInteger(w)||!Number.isInteger(g)||!Number.isInteger(L)||!Number.isInteger(S))throw new Error("m, n, lda, and ldb must be integers.");if(!x&&!(l instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!c&&!(a instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(x&&l.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(c&&a.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(x!==c)throw new Error("A and B must both be GpuMatrix or both be Float64Array.");if(w<0||g<0)throw new Error("m and n must be non-negative.");if(w===0||g===0)return c?{}:{B:a};let pe=x?l.layout:P,O=c?a.layout:P,u=i==="left"?w:g;if(L<u)throw new Error("lda must be >= "+(i==="left"?"m":"n")+".");if(x){if(L!==l.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(l.rows<u||l.cols<u)throw new Error("A is too small for the given m/n and side.")}else if(l.length<(u-1)*L+u)throw new Error("A does not have enough elements for the given dimensions and lda.");let me=O==="column-major"?g:w,Q=O==="column-major"?w:g;if(S<Q)throw new Error(`ldb must be >= ${O==="column-major"?"rows":"cols"} of B as stored.`);if(c){if(S!==a.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");if(a.rows<w||a.cols<g)throw new Error("B is too small for the given m and n.")}else if(a.length<(me-1)*S+Q)throw new Error("B does not have enough elements for the given dimensions and ldb.");let ze=pe==="column-major"?b==="lower"?"upper":"lower":b,be=pe==="column-major"?A==="no-transpose"?"transpose":"no-transpose":A,d=i==="left"?g:w,we=be==="no-transpose"==(ze==="lower"),F=i==="left"?we:!we,N=[];for(let n=0;n<u;n+=_)N.push(n);F||N.reverse();let j=N.length,Z=u-(Math.min(N[0]+_,u)-N[0]),ge=await de(e,"dtrsm_small","main"),De=await de(e,"dgemm_small","main"),ke=j>1?await de(e,"block_transfer"):null,Me=ce(e,Math.ceil(d/st),"dtrsm"),I=null,R=null,D=null,k=null,C=null,z=null,Y=null,ee=null,te=null,re=null,G=null,ve=[];function oe(n,q){let M=We(e,n,q);return ve.push(M),M}try{if(x)I=l._buf,R=l._loBuf;else{let t=he(l);I=X(e,t.hi,"dtrsm-AHi",!1),R=X(e,t.lo,"dtrsm-ALo",!1)}if(c)D=a._buf,k=a._loBuf;else{let t=he(a);D=X(e,t.hi,"dtrsm-BHi",!0),k=X(e,t.lo,"dtrsm-BLo",!0)}let n=t=>Math.max(t,4)*4,q=j>1?_*d:0;C=E(e,n(q),"dtrsm-XHi"),z=E(e,n(q),"dtrsm-XLo"),j>1&&(Y=E(e,n(Z*_),"dtrsm-LpHi"),ee=E(e,n(Z*_),"dtrsm-LpLo"),te=E(e,n(Z*d),"dtrsm-CpHi"),re=E(e,n(Z*d),"dtrsm-CpLo"));let M=O==="column-major"?J(D,k,0,1,S):J(D,k,0,S,1),V=i==="left"?M:He(M),Be=be==="transpose"?J(I,R,0,1,L):J(I,R,0,L,1),ae=i==="left"?Be:He(Be),{hi:Ke,lo:Te}=he(new Float64Array([H])),{commandEncoder:U,querySet:Pe,passDescriptor:Oe}=$e(e),h=U.beginComputePass(Oe),ye=(t,o,v,r,p,s,m,B,y,K,f)=>{let le=oe([{value:r,type:"u32"},{value:p,type:"u32"},{value:s,type:"u32"},{value:K.hi,type:"f32"},{value:K.lo,type:"f32"},{value:f.hi,type:"f32"},{value:f.lo,type:"f32"},{value:m,type:"u32"},{value:B,type:"u32"},{value:y,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:s>0&&Ee(t.hi,m,r,s)?1:0,type:"u32"},{value:s>0&&Ee(o.hi,B,s,p)?1:0,type:"u32"},{value:0,type:"u32"}],"dtrsm-gemm-params");h.setPipeline(De),h.setBindGroup(0,ue(e,De.getBindGroupLayout(0),[t.hi,Re(e,t.hi),t.lo,o.hi,Re(e,o.hi),o.lo,v.hi,v.lo,le])),h.dispatchWorkgroups(ce(e,Math.ceil(p/at),"dtrsm","x"),ce(e,Math.ceil(r/ot),"dtrsm","y"))},Se=(t,o,v,r,p)=>{let s=oe([{value:v,type:"u32"},{value:d,type:"u32"},{value:t.off,type:"u32"},{value:t.rs,type:"u32"},{value:t.cs,type:"u32"},{value:o.off,type:"u32"},{value:o.rs,type:"u32"},{value:o.cs,type:"u32"},{value:F?0:1,type:"u32"},{value:fe?1:0,type:"u32"},{value:r.hi,type:"f32"},{value:r.lo,type:"f32"},{value:p,type:"u32"}],"dtrsm-solve-params");h.setPipeline(ge),h.setBindGroup(0,ue(e,ge.getBindGroupLayout(0),[I,R,D,k,C,z,s])),h.dispatchWorkgroups(Me)},se=(t,o,v,r,p,s,m)=>{let B=t.rs===1&&t.cs!==1,y=B?t.cs:t.rs,K=oe([{value:v,type:"u32"},{value:r,type:"u32"},{value:p,type:"u32"},{value:s,type:"u32"},{value:y,type:"u32"},{value:B?1:0,type:"u32"},{value:1,type:"u32"},{value:m,type:"u32"}],"dtrsm-transfer-params");h.setPipeline(ke);for(let[f,le]of[[o.hi,t.hi],[o.lo,t.lo]]){h.setBindGroup(0,ue(e,ke.getBindGroupLayout(0),[f,le,K]));let ne=tt(e,"dtrsm",r,s);h.dispatchWorkgroups(ne.x,ne.y,ne.z??1)}},xe={hi:1,lo:0},Fe={hi:-1,lo:0},ie={hi:Ke[0],lo:Te[0]};if(H===0){let t={hi:C,lo:z};ye(t,t,{hi:D,lo:k},me,Q,0,4,4,S,{hi:0,lo:0},{hi:0,lo:0})}else if(j===1)Se(ae,V,u,ie,0);else{let t={hi:Y,lo:ee},o={hi:te,lo:re},v={hi:C,lo:z};N.forEach((r,p)=>{let s=Math.min(r+_,u),m=s-r,B=p===0;Se(Ce(ae,r,r),Ce(V,r,0),m,B?ie:xe,d);let y=F?s:0,f=(F?u:r)-y;f!==0&&(se(ae,t,y,f,r,m,2),se(V,o,y,f,0,d,2),ye(t,v,o,f,d,m,m,d,d,Fe,B?ie:xe),se(V,o,y,f,0,d,0))})}h.end();let je=Ye(e,U,Pe);G=c?null:Xe(e,U,D,k),Je(e,U);let W=await et(je);if(c)return W!==void 0?{gpuTimeMs:W}:{};let{hi:Ze,lo:Ge}=await Qe(G);G=null;let Ae=rt(Ze,Ge,a);return W!==void 0?{B:Ae,gpuTimeMs:W}:{B:Ae}}finally{x||$(...[I,R].filter(Boolean)),c||$(...[D,k].filter(Boolean)),$(...[C,z,Y,ee,te,re,G].filter(Boolean)),$(ve)}}Object.assign(ut,{dtrsm_small:Le,dgemm_small:Ne,block_transfer:Ie});export{nt as dtrsm};
