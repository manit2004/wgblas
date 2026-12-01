import{shaderSources as ee}from"./core.js";var E=`

@group(0) @binding(0) var<storage, read> xHi: array<f32>;

@group(0) @binding(1) var<storage, read> xLo: array<f32>;

@group(0) @binding(2) var<storage, read> yHi: array<f32>;

@group(0) @binding(3) var<storage, read> yLo: array<f32>;

@group(0) @binding(4) var<storage, read_write> partialsHi: array<f32>;

@group(0) @binding(5) var<storage, read_write> partialsLo: array<f32>;

@group(0) @binding(6) var<uniform> params: Params;

struct Params {
  n: u32,
  x_inc: u32,
  y_inc: u32,
}


const WGS: u32 = 64;

var<workgroup> tile: array<DD, 64>;

@compute @workgroup_size(64) fn ddot_main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wgid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  var acc0 = DD(0.0, 0.0);
  var acc1 = DD(0.0, 0.0);
  var acc2 = DD(0.0, 0.0);
  var acc3 = DD(0.0, 0.0);
  let stride = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);

  // Same trip count for every thread, but driven by a counter, not \`id\`
  // itself (the protected ops' barriers need a provably-uniform loop bound).
  let mainIters = n4_floor / (4u * stride);
  for (var iter = 0u; iter < mainIters; iter++) {
    let id = gid.x + iter * 4u * stride;
    let d0 = id;
    let d1 = id + stride;
    let d2 = id + 2u * stride;
    let d3 = id + 3u * stride;
    let p0 = ddMulProtected(DD(xHi[d0 * params.x_inc], xLo[d0 * params.x_inc]), DD(yHi[d0 * params.y_inc], yLo[d0 * params.y_inc]), lid.x);
    let p1 = ddMulProtected(DD(xHi[d1 * params.x_inc], xLo[d1 * params.x_inc]), DD(yHi[d1 * params.y_inc], yLo[d1 * params.y_inc]), lid.x);
    let p2 = ddMulProtected(DD(xHi[d2 * params.x_inc], xLo[d2 * params.x_inc]), DD(yHi[d2 * params.y_inc], yLo[d2 * params.y_inc]), lid.x);
    let p3 = ddMulProtected(DD(xHi[d3 * params.x_inc], xLo[d3 * params.x_inc]), DD(yHi[d3 * params.y_inc], yLo[d3 * params.y_inc]), lid.x);
    acc0 = ddAddProtected(acc0, p0, lid.x);
    acc1 = ddAddProtected(acc1, p1, lid.x);
    acc2 = ddAddProtected(acc2, p2, lid.x);
    acc3 = ddAddProtected(acc3, p3, lid.x);
  }

  // Tail is ragged (0-3 extra per thread) \u2014 pad to this workgroup's worst case.
  // Out-of-range lanes still run the multiply (it carries a barrier, so every
  // thread must reach it) against index 0, then mask the result to zero.
  let wgBaseGid = wgid.x * WGS;
  var tailIters = 0u;
  if (n4_floor + wgBaseGid < params.n) {
    tailIters = (params.n - 1u - n4_floor - wgBaseGid) / stride + 1u;
  }
  for (var iter = 0u; iter < tailIters; iter++) {
    let id = n4_floor + gid.x + iter * stride;
    let valid = id < params.n;
    let ix = select(0u, id * params.x_inc, valid);
    let iy = select(0u, id * params.y_inc, valid);
    let prod = ddMulProtected(DD(xHi[ix], xLo[ix]), DD(yHi[iy], yLo[iy]), lid.x);
    // select() has no DD overload
    let contribution = DD(select(0.0, prod.hi, valid), select(0.0, prod.lo, valid));
    acc0 = ddAddProtected(acc0, contribution, lid.x);
  }
  let combined01 = ddAddProtected(acc0, acc1, lid.x);
  let combined23 = ddAddProtected(acc2, acc3, lid.x);
  tile[lid.x] = ddAddProtected(combined01, combined23, lid.x);
  workgroupBarrier();

  // Inactive threads combine against a throwaway partner and discard it
  // (ddAddProtected must be called unconditionally by every thread).
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    let partner = select(lid.x, lid.x + s, lid.x < s);
    let combined = ddAddProtected(tile[lid.x], tile[partner], lid.x);
    workgroupBarrier(); // all threads must read tile[] above before any write below
    if (lid.x < s) {
      tile[lid.x] = combined;
    }
    workgroupBarrier();
  }
  if (lid.x == 0u) {
    partialsHi[wgid.x] = tile[0].hi;
    partialsLo[wgid.x] = tile[0].lo;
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

var<workgroup> dekkerScratch: array<f32, 257>;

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

// IEEE special values: once a rounded result is \xB1Inf or NaN, the error-free
// transformations' error term is meaningless (Inf - Inf = NaN) \u2014 the value
// alone is the answer, so its error is 0. Without this an Inf turns into NaN
// at the next DD op, where f32 (and real f64) would carry the Inf through.
fn isFiniteF(x: f32) -> bool {
  return (bitcast<u32>(x) & 0x7f800000u) != 0x7f800000u;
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
}

fn fsub(a: f32, b: f32) -> f32 {
  return a + negf(b);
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
}`;var P=`

@group(0) @binding(0) var<storage, read> partialsHi: array<f32>;

@group(0) @binding(1) var<storage, read> partialsLo: array<f32>;

@group(0) @binding(2) var<storage, read_write> resultHi: array<f32, 1>;

@group(0) @binding(3) var<storage, read_write> resultLo: array<f32, 1>;

const WGS: u32 = 64;

var<workgroup> tile: array<DD, 64>;

@compute @workgroup_size(64) fn reduce_f64(@builtin(local_invocation_id) lid: vec3u) {
  let i = lid.x;
  let a = DD(partialsHi[i], partialsLo[i]);
  let b = DD(partialsHi[i + WGS], partialsLo[i + WGS]);
  tile[i] = ddAddProtected(a, b, i);
  workgroupBarrier();

  // ddAddProtected must be called unconditionally by every thread.
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    let partner = select(i, i + s, i < s);
    let combined = ddAddProtected(tile[i], tile[partner], i);
    workgroupBarrier();
    if (i < s) {
      tile[i] = combined;
    }
    workgroupBarrier();
  }
  if (i == 0u) {
    resultHi[0] = tile[0].hi;
    resultLo[0] = tile[0].lo;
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
}`;import{createStorageBuffer as B,createParamsBuffer as Z,createResultBuffer as I,stageReadbackPair as q,destroyBuffers as r,uploadBuffer as D}from"./core.js";import{createBindGroup as L}from"./core.js";import{runComputePasses as C,submit as U}from"./core.js";import{extractTimestamp as X}from"./core.js";import{extractResultPair as j}from"./core.js";import{getPipeline as N}from"./core.js";import{GpuVector as M}from"./core.js";import{splitDoubleDouble as F,mergeDoubleDouble as J}from"./core.js";import{WGS as y}from"./core.js";import{requireGpuDevice as Q,requireSameDevice as Y}from"./core.js";async function $(e,i,t,b,a,g){let o=t instanceof M,s=a instanceof M;if(Q(e),Y(e,"ddot",{x:t,y:a}),!Number.isInteger(i)||!Number.isInteger(b)||!Number.isInteger(g))throw new Error("n, incx, and incy must be integers.");if(b<=0||g<=0)throw new Error("incx and incy must be positive.");if(!o&&!(t instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!s&&!(a instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(o&&t.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(s&&a.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(o!==s)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(i<=0)return{dot:0};if(t.length<(i-1)*b+1)throw new Error("x does not have enough elements for the given n and incx.");if(a.length<(i-1)*g+1)throw new Error("y does not have enough elements for the given n and incy.");let k=await N(e,"ddot"),x=await N(e,"reduction/sumF64"),l=null,d=null,n=null,u=null,h=null,c=null,f=null,p=null,w=null,m=null;try{if(o)l=t._buf,d=t._loBuf,n=a._buf,u=a._loBuf;else{let z=F(t),A=F(a);l=D(e,z.hi,"ddot-xHi",!1),d=D(e,z.lo,"ddot-xLo",!1),n=D(e,A.hi,"ddot-yHi",!1),u=D(e,A.lo,"ddot-yLo",!1)}h=B(e,2*y*4,"ddot-partialsHi"),c=B(e,2*y*4,"ddot-partialsLo"),f=I(e,4,"ddot-result-hi"),p=I(e,4,"ddot-result-lo"),w=Z(e,[{value:i,type:"u32"},{value:b,type:"u32"},{value:g,type:"u32"}],"ddot-params");let G=L(e,k.getBindGroupLayout(0),[l,d,n,u,h,c,w]),T=L(e,x.getBindGroupLayout(0),[h,c,f,p]),{commandEncoder:S,ts:H}=C(e,[{pipeline:k,bindGroup:G,workgroups:2*y},{pipeline:x,bindGroup:T,workgroups:1}]);m=q(e,S,f,p),U(e,S);let R=j(m);m=null;let[v,{hi:O,lo:V}]=await Promise.all([X(H),R]),_=J(O,V)[0];return v!==void 0?{dot:_,gpuTimeMs:v}:{dot:_}}finally{!o&&l&&r(l),!o&&d&&r(d),!s&&n&&r(n),!s&&u&&r(u),h&&r(h),c&&r(c),f&&r(f),p&&r(p),w&&r(w),m&&r(m)}}Object.assign(ee,{ddot:E,"reduction/sumF64":P});export{$ as ddot};
