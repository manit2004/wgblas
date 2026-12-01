import{shaderSources as ne}from"./core.js";var G=`

@group(0) @binding(0) var<storage, read> xHi: array<f32>;

@group(0) @binding(1) var<storage, read> xLo: array<f32>;

@group(0) @binding(2) var<storage, read> yHi: array<f32>;

@group(0) @binding(3) var<storage, read> yLo: array<f32>;

@group(0) @binding(4) var<storage, read_write> AHi: array<f32>;

@group(0) @binding(5) var<storage, read_write> ALo: array<f32>;

struct Params {
  m: u32,
  n: u32,
  alphaHi: f32,
  alphaLo: f32,
  x_inc: u32,
  y_inc: u32,
  lda: u32,
}


@group(0) @binding(6) var<uniform> params: Params;

const WGS: u32 = 64u;

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v != 0.0\` can come out false for NaN (seen on NVIDIA/Mesa
// in the double-double kernels) \u2014 and a NaN entry must not skip its row.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(64) fn dger_main(@builtin(workgroup_id) wgid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  let alpha = DD(params.alphaHi, params.alphaLo);

  // Column loop's trip count depends only on n and WGS, not on row \u2014 the
  // same main/tail split applies uniformly to every row, so every thread
  // reaches each protected call the same number of times overall.
  let n_floor = (params.n / WGS) * WGS;
  let mainIters = n_floor / WGS;
  let hasTail = select(0u, 1u, n_floor < params.n);
  for (var row = wgid.x; row < params.m; row += nwg.x) {
    // Every thread in the workgroup redundantly computes the same alpha*x[row]
    // \u2014 wasteful but harmless, and keeps the per-row protected-call count
    // trivially identical across threads.
    let ix = row * params.x_inc;
    let xi = ddMulProtected(alpha, DD(xHi[ix], xLo[ix]), lid.x);
    let row_base = row * params.lda;
    // Reference BLAS (and stdlib) skips a row whose x entry is 0 \u2014 leaving A's
    // row as it is, even where the other vector holds \xB1Infinity or NaN that
    // Infinity \xB7 0 would turn into NaN. Row here is the row-major frame's row:
    // for column-major A the routine swaps the vectors (dger) or reads the
    // transpose (dsyr, dsyr2), which is the column BLAS skips there.
    // The arithmetic still runs (its barriers stay uniform); only the
    // writes are skipped.
    let keep = !(isZeroBits(xHi[ix]) && isZeroBits(xLo[ix]));
    for (var iter = 0u; iter < mainIters; iter++) {
      let col = lid.x + iter * WGS;
      let idx = row_base + col;
      let iy = col * params.y_inc;
      let prod = ddMulProtected(xi, DD(yHi[iy], yLo[iy]), lid.x);
      let result = ddAddProtected(prod, DD(AHi[idx], ALo[idx]), lid.x);
      if (keep) {
        AHi[idx] = result.hi;
        ALo[idx] = result.lo;
      }
    }
    for (var iter = 0u; iter < hasTail; iter++) {
      let col = n_floor + lid.x;
      let valid = col < params.n;
      let idx = select(0u, row_base + col, valid);
      let iy = select(0u, col * params.y_inc, valid);
      let prod = ddMulProtected(xi, DD(yHi[iy], yLo[iy]), lid.x);
      let result = ddAddProtected(prod, DD(AHi[idx], ALo[idx]), lid.x);
      if (valid && keep) {
        AHi[idx] = result.hi;
        ALo[idx] = result.lo;
      }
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

// Protected double-double addition \u2014 same contract as ddAdd, but exact.
fn ddAddProtected(a: DD, b: DD, threadSlot: u32) -> DD {
  let s = twoSumProtected(a.hi, b.hi, threadSlot);
  let loSum = a.lo + b.lo;
  return fastTwoSumProtected(s.hi, s.lo + loSum, threadSlot);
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
}`;var F=`

// gather_strided: dst[i] = src[i * inc], i < n
// Packs a strided vector into a contiguous scratch buffer once, so an O(n\xB2)
// Level 2 kernel that re-reads the vector for every row reads it at unit
// stride instead of re-doing the scattered gather n times (see
// util/strided.mjs).
@group(0) @binding(0) var<storage, read> src: array<f32>;

@group(0) @binding(1) var<storage, read_write> dst: array<f32>;

struct Params {
  n: u32,
  inc: u32,
}


@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64u;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  for (var i = gid.x; i < params.n; i += nwg.x * WGS) {
    dst[i] = src[i * params.inc];
  }
}`;import{uploadBuffer as g,createParamsBuffer as q,stageReadbackPair as U,destroyBuffers as n}from"./core.js";import{createBindGroup as X}from"./core.js";import{runComputePasses as J,submit as Q}from"./core.js";import{gatherStridedPass as M,worthPackingDD as Y}from"./core.js";import{extractResultPair as $}from"./core.js";import{extractTimestamp as ee}from"./core.js";import{getPipeline as re}from"./core.js";import{GpuVector as H}from"./core.js";import{GpuMatrix as te}from"./core.js";import{splitDoubleDouble as _,mergeDoubleDoubleExact as oe}from"./core.js";import{requireGpuDevice as ae,requireSameDevice as ie}from"./core.js";async function se(e,a,o,y,i,f,s,l,r,k,E="row-major"){let t=r instanceof te;if(ae(e),ie(e,"dger",{A:r,x:i,y:s}),E!=="row-major"&&E!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof y!="number")throw new Error("alpha must be a number.");if(Number.isNaN(y))throw new Error("alpha must not be NaN.");if(!Number.isFinite(y))throw new Error("alpha must be finite.");if(!Number.isInteger(a)||!Number.isInteger(o)||!Number.isInteger(f)||!Number.isInteger(l)||!Number.isInteger(k))throw new Error("m, n, incx, incy, and lda must be integers.");if(f<=0||l<=0)throw new Error("incx and incy must be positive.");if(!t&&!(r instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(t&&r.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(t&&k!==r.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(t&&(r.rows<a||r.cols<o))throw new Error("A is too small for the given m and n.");(t?r.layout:E)==="column-major"&&([a,o]=[o,a],[i,s]=[s,i],[f,l]=[l,f]);let u=i instanceof H,p=s instanceof H;if(k<o)throw new Error("lda must be >= n.");if(!u&&!(i instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!p&&!(s instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(u&&i.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(p&&s.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(u!==p)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(u&&!t)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(t&&!u)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(t&&u&&r._buf===i._buf)throw new Error("A and x must not reference the same GPU buffer.");if(t&&p&&r._buf===s._buf)throw new Error("A and y must not reference the same GPU buffer.");if(a<0||o<0)throw new Error("m and n must be non-negative.");if(a===0||o===0)return t?{}:{A:r};if(!t&&r.length<(a-1)*k+o)throw new Error("A does not have enough elements for the given m, n, and lda.");if(i.length<(a-1)*f+1)throw new Error("x does not have enough elements for the given m and incx.");if(s.length<(o-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");if(y===0)return t?{}:{A:r};let N=await re(e,"dger","dger_main"),{hi:T,lo:V}=_(new Float64Array([y])),D=null,x=null,m=null,c=null,b=null,w=null,v=null,d=null,h=null,S=null;try{if(u)D=i._buf,x=i._loBuf,m=s._buf,c=s._loBuf,b=r._buf,w=r._loBuf;else{let I=_(i),P=_(s),B=_(r);D=g(e,I.hi,"dger-xHi",!1),x=g(e,I.lo,"dger-xLo",!1),m=g(e,P.hi,"dger-yHi",!1),c=g(e,P.lo,"dger-yLo",!1),b=g(e,B.hi,"dger-AHi",!0),w=g(e,B.lo,"dger-ALo",!0)}Y(l,a)&&(d=await M(e,m,o,l,"dger-yHi-packed"),h=await M(e,c,o,l,"dger-yLo-packed")),v=q(e,[{value:a,type:"u32"},{value:o,type:"u32"},{value:T[0],type:"f32"},{value:V[0],type:"f32"},{value:f,type:"u32"},{value:d?1:l,type:"u32"},{value:k,type:"u32"}],"dger-params");let R=X(e,N.getBindGroupLayout(0),[D,x,d?d.buffer:m,h?h.buffer:c,b,w,v]),O=Math.min(a,e.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:z,ts:W}=J(e,[...d?[d.pass,h.pass]:[],{pipeline:N,bindGroup:R,workgroups:O}]);S=t?null:U(e,z,b,w),Q(e,z);let A=await ee(W);if(t)return A!==void 0?{gpuTimeMs:A}:{};let{hi:Z,lo:j}=await $(S);S=null;let L=oe(Z,j,r);return A!==void 0?{A:L,gpuTimeMs:A}:{A:L}}finally{d&&n(d.buffer,d.params),h&&n(h.buffer,h.params),!u&&D&&n(D),!u&&x&&n(x),!p&&m&&n(m),!p&&c&&n(c),!t&&b&&n(b),!t&&w&&n(w),v&&n(v),S&&n(S)}}Object.assign(ne,{dger:G,gather_strided:F});export{se as dger};
