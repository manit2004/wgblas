import{shaderSources as Ke}from"./core.js";var Y=`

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
}`;import{uploadBuffer as L,createStorageBuffer as we,createParamsBuffer as be,stageReadbackPair as ge,destroyBuffers as p,vec4ViewBinding as $,vec4Usable as J}from"./core.js";import{createBindGroup as Be}from"./core.js";import{runComputePass as ve,submit as ke}from"./core.js";import{extractResultPair as De}from"./core.js";import{extractTimestamp as Ae}from"./core.js";import{getPipeline as ye}from"./core.js";import{GpuMatrix as z}from"./core.js";import{requireWorkgroupCount as Q}from"./core.js";import{splitDoubleDouble as K,mergeDoubleDoubleExact as Le}from"./core.js";import{BM_SMALL as Ne,BN_SMALL as Re}from"./core.js";import{requireGpuDevice as xe,requireSameDevice as Ce}from"./core.js";async function He(e,N,u,c,t,o,r,g,s,f,l,m,R,a,B,x="row-major"){let n=s instanceof z,d=l instanceof z,i=a instanceof z;if(xe(e),Ce(e,"dgemmtr",{A:s,B:l,C:a}),N!=="lower"&&N!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(u!=="no-transpose"&&u!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(c!=="no-transpose"&&c!=="transpose")throw new Error("transB must be 'no-transpose' or 'transpose'.");if(x!=="row-major"&&x!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof g!="number")throw new Error("alpha must be a number.");if(Number.isNaN(g))throw new Error("alpha must not be NaN.");if(!Number.isFinite(g))throw new Error("alpha must be finite.");if(typeof R!="number")throw new Error("beta must be a number.");if(Number.isNaN(R))throw new Error("beta must not be NaN.");if(!Number.isFinite(R))throw new Error("beta must be finite.");if(!Number.isInteger(t)||!Number.isInteger(o)||!Number.isInteger(r)||!Number.isInteger(f)||!Number.isInteger(m)||!Number.isInteger(B))throw new Error("m, n, k, lda, ldb, and ldc must be integers.");if(!n&&!(s instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!d&&!(l instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!i&&!(a instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(n&&s.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(d&&l.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(i&&a.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((n||d)&&!i)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(i&&(!n||!d))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(t<0||o<0||r<0)throw new Error("m, n, and k must be non-negative.");if(f<=0||m<=0||B<=0)throw new Error("lda, ldb, and ldc must be positive.");if(t===0||o===0)return i?{}:{C:a};let S=n?s.layout:x,E=d?l.layout:x,I=i?a.layout:x,F=S==="column-major"?r:t,P=S==="column-major"?t:r,ee=u==="no-transpose"?F:P,G=u==="no-transpose"?P:F;if(f<G)throw new Error(`lda must be >= ${S==="column-major"?"rows":"cols"} of A as stored.`);if(n){if(f!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[H,y]=u==="no-transpose"?[t,r]:[r,t];if(s.rows<H||s.cols<y)throw new Error("A is too small for the given m, k, and transA.")}else if(s.length<(ee-1)*f+G)throw new Error("A does not have enough elements for the given dimensions and lda.");let j=E==="column-major"?o:r,Z=E==="column-major"?r:o,oe=c==="no-transpose"?j:Z,U=c==="no-transpose"?Z:j;if(m<U)throw new Error(`ldb must be >= ${E==="column-major"?"rows":"cols"} of B as stored.`);if(d){if(m!==l.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");let[H,y]=c==="no-transpose"?[r,o]:[o,r];if(l.rows<H||l.cols<y)throw new Error("B is too small for the given n, k, and transB.")}else if(l.length<(oe-1)*m+U)throw new Error("B does not have enough elements for the given dimensions and ldb.");let te=I==="column-major"?o:t,V=I==="column-major"?t:o;if(B<V)throw new Error(`ldc must be >= ${I==="column-major"?"rows":"cols"} of C as stored.`);if(i){if(B!==a.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(a.rows<t||a.cols<o)throw new Error("C is too small for the given m and n.")}else if(a.length<(te-1)*B+V)throw new Error("C does not have enough elements for the given dimensions and ldc.");if(S==="column-major"&&(u=u==="no-transpose"?"transpose":"no-transpose"),E==="column-major"&&(c=c==="no-transpose"?"transpose":"no-transpose"),I==="column-major"&&([s,l]=[l,s],[n,d]=[d,n],[f,m]=[m,f],[u,c]=[c==="no-transpose"?"transpose":"no-transpose",u==="no-transpose"?"transpose":"no-transpose"],[t,o]=[o,t],N=N==="lower"?"upper":"lower"),(g===0||r===0)&&R===1)return i?{}:{C:a};let T=g===0,re=T?0:r,X=await ye(e,"dgemm_small","main"),M=null,h=null,v=null,w=null,k=null,D=null,A=null,O=null,C=null;try{if(T&&!n)M=we(e,16,"dgemmtr-unread"),h=v=w=k=M;else{if(n)h=s._buf,v=s._loBuf;else{let b=K(s);h=L(e,b.hi,"dgemmtr-AHi",!1),v=L(e,b.lo,"dgemmtr-ALo",!1)}if(d)w=l._buf,k=l._loBuf;else{let b=K(l);w=L(e,b.hi,"dgemmtr-BHi",!1),k=L(e,b.lo,"dgemmtr-BLo",!1)}}if(i)D=a._buf,A=a._loBuf;else{let b=K(a);D=L(e,b.hi,"dgemmtr-CHi",!0),A=L(e,b.lo,"dgemmtr-CLo",!0)}let H=u==="no-transpose",y=c==="no-transpose",ae=!T&&H&&J(h,f,t,r),se=!T&&J(w,m,y?r:o,y?o:r),{hi:le,lo:ie}=K(new Float64Array([g])),{hi:ne,lo:ue}=K(new Float64Array([R]));O=be(e,[{value:t,type:"u32"},{value:o,type:"u32"},{value:re,type:"u32"},{value:le[0],type:"f32"},{value:ie[0],type:"f32"},{value:ne[0],type:"f32"},{value:ue[0],type:"f32"},{value:f,type:"u32"},{value:m,type:"u32"},{value:B,type:"u32"},{value:u==="transpose"?1:0,type:"u32"},{value:c==="transpose"?1:0,type:"u32"},{value:ae?1:0,type:"u32"},{value:se?1:0,type:"u32"},{value:N==="lower"?1:2,type:"u32"}],"dgemmtr-params");let ce=Be(e,X.getBindGroupLayout(0),[h,$(e,h),v,w,$(e,w),k,D,A,O]),de={x:Q(e,Math.ceil(o/Re),"dgemmtr","x"),y:Q(e,Math.ceil(t/Ne),"dgemmtr","y")},{commandEncoder:q,ts:fe}=ve(e,X,ce,de);C=i?null:ge(e,q,D,A),ke(e,q);let _=await Ae(fe);if(i)return _!==void 0?{gpuTimeMs:_}:{};let{hi:me,lo:pe}=await De(C);C=null;let W=Le(me,pe,a);return _!==void 0?{C:W,gpuTimeMs:_}:{C:W}}finally{M?p(M):(!n&&h&&p(h),!n&&v&&p(v),!d&&w&&p(w),!d&&k&&p(k)),!i&&D&&p(D),!i&&A&&p(A),O&&p(O),C&&p(C)}}Object.assign(Ke,{dgemm_small:Y});export{He as dgemmtr};
