import{shaderSources as nt}from"./core.js";var me=`// Double-double arithmetic via Dekker's algorithm \u2014 an alternative to
// f64add.wgsl's bit-exact IEEE-754 emulation. Doesn't touch that path.
//
// A double-double number is a pair (hi, lo) of f32 with hi+lo approximating
// a higher-precision value, hi holding the leading bits and lo the rounding
// error hi lost. ~48 bits of mantissa vs f32's 24, less than real f64's 52.
//
// No bindings, no entry point \u2014 a helper library, concatenated with a
// consumer's own bindings/entry point by getPipeline (WGSL has no #include).
// The DD struct lives here \u2014 abs.wgsl/add.wgsl/greater.wgsl/equal.wgsl all
// use it but don't redefine it (WGSL errors on duplicate struct definitions
// once concatenated), so any consumer using those must concatenate this
// file too, first.

struct DD {
  hi: f32,
  lo: f32,
}
`;var pe=`// Requires f64/dekker.wgsl concatenated first for the DD struct.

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

// Knuth/M\xF8ller's TwoSum: s = fl(a+b), e = exact rounding error, a+b == s+e.
// Works for any a, b. UNPROTECTED \u2014 see header above.
fn twoSum(a: f32, b: f32) -> DD {
  let s = a + b;
  let v = s - a;
  let e = (a - (s - v)) + (b - v);
  return DD(s, e);
}

// Dekker's Fast-Two-Sum: same contract, but only correct when |a| >= |b|.
// UNPROTECTED \u2014 see header above.
fn fastTwoSum(a: f32, b: f32) -> DD {
  let s = a + b;
  let e = b - (s - a);
  return DD(s, e);
}

// Double-double addition (Dekker's Add2). UNPROTECTED \u2014 see header above.
fn ddAdd(a: DD, b: DD) -> DD {
  let s = twoSum(a.hi, b.hi);
  let loSum = a.lo + b.lo;
  return fastTwoSum(s.hi, s.lo + loSum);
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
var<workgroup> dekkerScratch: array<f32, 257>;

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

// Protected double-double addition \u2014 same contract as ddAdd, but exact.
fn ddAddProtected(a: DD, b: DD, threadSlot: u32) -> DD {
  let s = twoSumProtected(a.hi, b.hi, threadSlot);
  let loSum = a.lo + b.lo;
  return fastTwoSumProtected(s.hi, s.lo + loSum, threadSlot);
}

// Double-double subtraction \u2014 a - b, via exact negation (a sign-bit flip,
// no rounding) then ddAddProtected. Same protection contract.
fn ddSubProtected(a: DD, b: DD, threadSlot: u32) -> DD {
  return ddAddProtected(a, DD(negf(b.hi), negf(b.lo)), threadSlot);
}
`;var be=`// Requires f64/dekker.wgsl concatenated first for the DD struct, and
// f64/utils/add.wgsl for fsub/negf (bitcast-based subtraction/negation),
// hide/dekkerZero (Metal's relaxed math) and, for ddMulProtected at the
// bottom, fastTwoSumProtected.
//
// Use twoProdBit \u2014 verified universal (0 corrupting failures across 3000+
// random trials on NVIDIA/Intel-Mesa-ANV/llvmpipe), no barrier protection
// needed. The classic approaches below (twoProd, twoProdFma) each fail on
// one backend in a way barrier materialization doesn't fix; twoProdBit
// sidesteps the bug instead by deriving the split via bitcast+bitmask
// rather than an arithmetic identity, leaving nothing for a reassociating
// compiler to fold. Intel Mesa ANV shows frequent last-bit-only diffs from
// strict ground truth (never data-corrupting) \u2014 consistent with the driver
// legitimately auto-fusing \`x - y*z\` into hardware FMA.
const SPLIT_CONST: f32 = 4097.0;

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

// Every input, product and partial difference goes through hide() (add.wgsl)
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
  // Inf/NaN product: no error term (see isFiniteF in add.wgsl).
  return DD(s, select(0.0, negf(e), isFiniteF(s)));
}

// \u2500\u2500 Unsafe historical reference \u2014 do not use \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
// Both broken on one backend, confirmed via isolated cross-driver testing,
// NOT fixed by barrier materialization (unlike addition's bug):
//   - veltkampSplit/twoProd (Dekker's original): fails on NVIDIA \u2014 compiler
//     folds \`hi = c - (c - a)\` to \`= a\` straight through fsub/negf, even
//     with every intermediate barrier-materialized (11/11 fail, worse than
//     unprotected's 6/11).
//   - twoProdFma (Ogita/Rump/Oishi): fails on llvmpipe \u2014 its software fma()
//     likely isn't genuinely fused, making \`fma(a,b,-(a*b))\` correctly (not
//     buggily) zero. Materializing \`s\` doesn't change this.
fn veltkampSplit(a: f32) -> DD {
  let c = SPLIT_CONST * a;
  let big = fsub(c, a);
  let hi = fsub(c, big);
  let lo = fsub(a, hi);
  return DD(hi, lo);
}

fn twoProd(a: f32, b: f32) -> DD {
  let s = a * b;
  let aSplit = veltkampSplit(a);
  let bSplit = veltkampSplit(b);
  let e = fsub(fsub(fsub(fsub(s, aSplit.hi * bSplit.hi), aSplit.lo * bSplit.hi), aSplit.hi * bSplit.lo), aSplit.lo * bSplit.lo);
  return DD(s, negf(e));
}

fn twoProdFma(a: f32, b: f32) -> DD {
  let s = a * b;
  let e = fma(a, b, negf(s));
  return DD(s, e);
}

// DD \xD7 DD product (Dekker/Bailey): twoProdBit(a.hi, b.hi) already captures
// the dominant term to full DD precision, and the cross terms are below the
// ~48-bit floor anyway, so folding them in with plain f32 loses nothing.
//
// Another real compiler bug, distinct from add.wgsl's twoSum one \u2014 confirmed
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
`;var we=`// Requires f64/dekker.wgsl concatenated first for the DD struct.
//
// Batched protected double-double ops: four independent operations per
// workgroupBarrier() instead of one. Same algorithms and the same compiler-bug
// protections as add.wgsl/multiply.wgsl \u2014 bitcast subtraction (NVIDIA) and
// values materialized through workgroup memory + a barrier (Mesa) \u2014 applied
// lane-wise to vec4s. The barrier only has to separate a thread's store from
// its own load, so one barrier serves all four lanes. ddMulProtected costs 3
// barriers and ddAddProtected 2; ddMul4Protected/ddAdd4Protected cost the
// same for four results. Inf/NaN results carry a 0 error term, as in the
// scalar ops (isFiniteF in add.wgsl).
//
// Same uniformity contract as the scalar ops: \`threadSlot\` unique per thread
// (local_invocation_index), every thread calls each op the same number of
// times, only write-backs conditional. Sized for 256-thread workgroups, plus
// DEKKER4_ZERO_SLOT for hide4() \u2014 add.wgsl's hide() lane-wise, which keeps
// Metal's relaxed math from reassociating the error terms (see add.wgsl).

struct DD4 {
  hi: vec4<f32>,
  lo: vec4<f32>,
}

const DEKKER4_ZERO_SLOT: u32 = 256u;
var<workgroup> dekkerScratch4: array<vec4<f32>, 257>;

// A zero the compiler can't prove: a slot nothing writes (see add.wgsl).
fn dekkerZero4() -> vec4<u32> {
  return bitcast<vec4<u32>>(dekkerScratch4[DEKKER4_ZERO_SLOT]);
}
fn hide4(x: vec4<f32>, zero: vec4<u32>) -> vec4<f32> {
  return bitcast<vec4<f32>>(bitcast<vec4<u32>>(x) ^ zero);
}

fn negf4(x: vec4<f32>) -> vec4<f32> {
  return bitcast<vec4<f32>>(bitcast<vec4<u32>>(x) ^ vec4<u32>(0x80000000u));
}
fn fsub4(a: vec4<f32>, b: vec4<f32>) -> vec4<f32> {
  return a + negf4(b);
}

// Lane-wise isFiniteF: false for \xB1Inf and NaN, whose error terms are 0.
fn isFinite4(x: vec4<f32>) -> vec4<bool> {
  return (bitcast<vec4<u32>>(x) & vec4<u32>(0x7f800000u)) != vec4<u32>(0x7f800000u);
}

// Rounds v to stored f32s the compiler can't re-derive or re-fuse.
fn materialize4(v: vec4<f32>, threadSlot: u32) -> vec4<f32> {
  dekkerScratch4[threadSlot] = v;
  workgroupBarrier();
  return dekkerScratch4[threadSlot];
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

// Four ddAddProtected at once.
fn ddAdd4Protected(a: DD4, b: DD4, threadSlot: u32) -> DD4 {
  let s = twoSum4Protected(a.hi, b.hi, threadSlot);
  let loSum = a.lo + b.lo;
  return fastTwoSum4Protected(s.hi, s.lo + loSum, threadSlot);
}

// multiply.wgsl's bitSplit/twoProdBit, lane-wise.
fn bitSplit4(a: vec4<f32>, zero: vec4<u32>) -> DD4 {
  let hi = bitcast<vec4<f32>>(bitcast<vec4<u32>>(a) & vec4<u32>(0xFFFFF000u));
  return DD4(hi, hide4(fsub4(a, hi), zero));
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

// A DD4 with every lane set to d.
fn dd4Splat(d: DD) -> DD4 {
  return DD4(vec4<f32>(d.hi), vec4<f32>(d.lo));
}

// Lane i of v, for an i known only at runtime: a chain of selects, never
// v[i]. Under D3D (FXC, measured on WARP) a runtime-indexed vector read came
// back NaN in every lane as soon as any lane held Inf or NaN \u2014 the indexing
// mixes all four lanes arithmetically, and Inf * 0 is NaN. Selects only
// copy, so a lane gets exactly its own value.
fn lane4(v: vec4<f32>, i: u32) -> f32 {
  return select(select(select(v.x, v.y, i == 1u), v.z, i == 2u), v.w, i == 3u);
}

// Lane i of a DD4 as a DD.
fn dd4Lane(v: DD4, i: u32) -> DD {
  return DD(lane4(v.hi, i), lane4(v.lo, i));
}

// Four DDs as the lanes of a DD4.
fn dd4Of(a: DD, b: DD, c: DD, d: DD) -> DD4 {
  return DD4(vec4<f32>(a.hi, b.hi, c.hi, d.hi), vec4<f32>(a.lo, b.lo, c.lo, d.lo));
}

// v's four lanes summed, (x+z) + (y+w): two batched adds, four barriers.
fn dd4Sum(v: DD4, threadSlot: u32) -> DD {
  let z = vec4<f32>(0.0);
  let half = ddAdd4Protected(
    DD4(vec4<f32>(v.hi.xy, 0.0, 0.0), vec4<f32>(v.lo.xy, 0.0, 0.0)),
    DD4(vec4<f32>(v.hi.zw, 0.0, 0.0), vec4<f32>(v.lo.zw, 0.0, 0.0)),
    threadSlot,
  );
  let s = ddAdd4Protected(
    DD4(vec4<f32>(half.hi.x, z.yzw), vec4<f32>(half.lo.x, z.yzw)),
    DD4(vec4<f32>(half.hi.y, z.yzw), vec4<f32>(half.lo.y, z.yzw)),
    threadSlot,
  );
  return dd4Lane(s, 0u);
}
`;var ge=`// dgemm_small: C = alpha * op(A) * op(B) + beta * C \u2014 double-double (Dekker)
// f64 emulation of sgemm_small.wgsl, same tile config and structure:
// BM=BN=32, BK=8, TM=TN=2, 256 threads. Used at every size \u2014 unlike sgemm,
// there is no large-tile tier (dgemm_large.wgsl measured ~2x slower; see dgemm.mjs).
//
// Two unavoidable differences from sgemm_small.wgsl:
//   1. Only the Hi halves get vec4 views (AHi4/BHi4). Vectorizing Lo too
//      would need 10 storage buffers; maxStorageBuffersPerShaderStage is 8.
//      Lo loads stay scalar, at the same indices the Hi vec4 covers.
//   2. The multiply-accumulate uses ddMulProtected/ddAddProtected, which
//      barrier internally, so every thread runs the same number of them \u2014
//      the final write computes against a clamped in-bounds index and gates
//      only the store (sgemm skips out-of-range rows/cols with an \`if\`).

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

@group(0) @binding(0) var<storage, read>       AHi:  array<f32>;
@group(0) @binding(1) var<storage, read>       AHi4: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read>       ALo:  array<f32>;
@group(0) @binding(3) var<storage, read>       BHi:  array<f32>;
@group(0) @binding(4) var<storage, read>       BHi4: array<vec4<f32>>;
@group(0) @binding(5) var<storage, read>       BLo:  array<f32>;
@group(0) @binding(6) var<storage, read_write> CHi:  array<f32>;
@group(0) @binding(7) var<storage, read_write> CLo:  array<f32>;

struct Params {
  m:       u32,
  n:       u32,
  k:       u32,
  alphaHi: f32,
  alphaLo: f32,
  betaHi:  f32,
  betaLo:  f32,
  lda:     u32,
  ldb:     u32,
  ldc:     u32,
  transA:  u32, // 0 = no-transpose, 1 = transpose
  transB:  u32,
  useVecA: u32, // 1 = AHi's vec4 view covers every in-bounds element (see vec4Usable)
  useVecB: u32, // 1 = BHi's vec4 view covers every in-bounds element
  uplo:    u32, // 0 = full C; dgemmtr masks: 1 = lower (col <= row), 2 = upper (col >= row)
}

@group(0) @binding(8) var<uniform> params: Params;

var<workgroup> AsHi: array<f32, BM * BK>;
var<workgroup> AsLo: array<f32, BM * BK>;
var<workgroup> BsHi: array<f32, BK * BN>;
var<workgroup> BsLo: array<f32, BK * BN>;

@compute @workgroup_size(THREADS_X, THREADS_Y)
fn main(
  @builtin(workgroup_id) wid: vec3u,
  @builtin(local_invocation_id) lid: vec3u,
  @builtin(local_invocation_index) tid: u32,
) {
  let blockRow = wid.y * BM;
  let blockCol = wid.x * BN;
  // dgemmtr: a tile entirely outside the requested triangle writes nothing,
  // so skip it outright \u2014 about half the grid. The test depends only on the
  // workgroup id and a uniform, so the whole workgroup exits together: no
  // thread is left waiting at the protected ops' barriers.
  if (params.uplo == 1u && blockCol > blockRow + BM - 1u) { return; }
  if (params.uplo == 2u && blockCol + BN - 1u < blockRow) { return; }
  let threadCol = lid.x;
  let threadRow = lid.y;

  let innerRowA = tid / BK;
  let innerColA = tid % BK;
  let innerRowB = tid / BN;
  let innerColB = tid % BN;

  // The thread's TM\xD7TN = 2\xD72 results as one four-lane value, lane
  // resIdxM*TN + resIdxN, so each k-step is one batched multiply-add
  // (f64/utils/batch.wgsl): 5 barriers for the four products, not 20.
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
        let ok0 = rowOK &&  gCol        < params.k;
        let ok1 = rowOK && (gCol + 1u) < params.k;
        let ok2 = rowOK && (gCol + 2u) < params.k;
        let ok3 = rowOK && (gCol + 3u) < params.k;
        let v = AHi4[base / 4u];
        let dst = r4 * BK + c4 * 4u;
        AsHi[dst]      = select(0.0, v.x, ok0);
        AsHi[dst + 1u] = select(0.0, v.y, ok1);
        AsHi[dst + 2u] = select(0.0, v.z, ok2);
        AsHi[dst + 3u] = select(0.0, v.w, ok3);
        AsLo[dst]      = select(0.0, ALo[base],      ok0);
        AsLo[dst + 1u] = select(0.0, ALo[base + 1u], ok1);
        AsLo[dst + 2u] = select(0.0, ALo[base + 2u], ok2);
        AsLo[dst + 3u] = select(0.0, ALo[base + 3u], ok3);
      }
    } else if (params.useVecA == 1u && params.transA != 0u) {
      // Transpose: rows contiguous within a column. NUM_THREADS over-spans
      // the BK-column tile \u2014 guard the store.
      let r4 = tid % (BM / 4u);
      let c  = tid / (BM / 4u);
      if (c < BK) {
        let gRow = blockRow + r4 * 4u;
        let gCol = t * BK + c;
        let base = gCol * params.lda + gRow;
        let colOK = gCol < params.k;
        let ok0 = colOK &&  gRow        < params.m;
        let ok1 = colOK && (gRow + 1u) < params.m;
        let ok2 = colOK && (gRow + 2u) < params.m;
        let ok3 = colOK && (gRow + 3u) < params.m;
        let v = AHi4[base / 4u];
        AsHi[(r4 * 4u) * BK + c]      = select(0.0, v.x, ok0);
        AsHi[(r4 * 4u + 1u) * BK + c] = select(0.0, v.y, ok1);
        AsHi[(r4 * 4u + 2u) * BK + c] = select(0.0, v.z, ok2);
        AsHi[(r4 * 4u + 3u) * BK + c] = select(0.0, v.w, ok3);
        AsLo[(r4 * 4u) * BK + c]      = select(0.0, ALo[base],      ok0);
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
      let r  = tid / (BN / 4u);
      let c4 = tid % (BN / 4u);
      if (r < BK) {
        let gRow = t * BK + r;
        let gCol = blockCol + c4 * 4u;
        let base = gRow * params.ldb + gCol;
        let rowOK = gRow < params.k;
        let ok0 = rowOK &&  gCol        < params.n;
        let ok1 = rowOK && (gCol + 1u) < params.n;
        let ok2 = rowOK && (gCol + 2u) < params.n;
        let ok3 = rowOK && (gCol + 3u) < params.n;
        let v = BHi4[base / 4u];
        let dst = r * BN + c4 * 4u;
        BsHi[dst]      = select(0.0, v.x, ok0);
        BsHi[dst + 1u] = select(0.0, v.y, ok1);
        BsHi[dst + 2u] = select(0.0, v.z, ok2);
        BsHi[dst + 3u] = select(0.0, v.w, ok3);
        BsLo[dst]      = select(0.0, BLo[base],      ok0);
        BsLo[dst + 1u] = select(0.0, BLo[base + 1u], ok1);
        BsLo[dst + 2u] = select(0.0, BLo[base + 2u], ok2);
        BsLo[dst + 3u] = select(0.0, BLo[base + 3u], ok3);
      }
    } else if (params.useVecB == 1u && params.transB != 0u) {
      // Transpose: rows contiguous within a column, one vec4 per thread \u2014
      // NUM_THREADS over-spans the 32-column tile, so guard the store.
      let r4 = tid % (BK / 4u);
      let c  = tid / (BK / 4u);
      if (c < BN) {
        let gRow = t * BK + r4 * 4u;
        let gCol = blockCol + c;
        let base = gCol * params.ldb + gRow;
        let colOK = gCol < params.n;
        let ok0 = colOK &&  gRow        < params.k;
        let ok1 = colOK && (gRow + 1u) < params.k;
        let ok2 = colOK && (gRow + 2u) < params.k;
        let ok3 = colOK && (gRow + 3u) < params.k;
        let v = BHi4[base / 4u];
        BsHi[(r4 * 4u) * BN + c]      = select(0.0, v.x, ok0);
        BsHi[(r4 * 4u + 1u) * BN + c] = select(0.0, v.y, ok1);
        BsHi[(r4 * 4u + 2u) * BN + c] = select(0.0, v.z, ok2);
        BsHi[(r4 * 4u + 3u) * BN + c] = select(0.0, v.w, ok3);
        BsLo[(r4 * 4u) * BN + c]      = select(0.0, BLo[base],      ok0);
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
  let cOld = dd4Of(
    DD(CHi[cIdx[0]], CLo[cIdx[0]]),
    DD(CHi[cIdx[1]], CLo[cIdx[1]]),
    DD(CHi[cIdx[2]], CLo[cIdx[2]]),
    DD(CHi[cIdx[3]], CLo[cIdx[3]]),
  );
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
    let inTriangle = params.uplo == 0u
      || (params.uplo == 1u && col <= row)
      || (params.uplo == 2u && col >= row);
    if (row < params.m && col < params.n && inTriangle) {
      // lane4, not withBeta.hi[l]: see batch.wgsl (an Inf/NaN in one lane
      // would otherwise turn the others NaN under D3D/FXC).
      CHi[cIdx[l]] = select(lane4(withBeta.hi, l), lane4(scaled.hi, l), betaIsZero);
      CLo[cIdx[l]] = select(lane4(withBeta.lo, l), lane4(scaled.lo, l), betaIsZero);
    }
  }
}
`;var De=`// symmetrize: Adense := full dense expansion of a symmetric matrix stored
// with only its \`uplo\` triangle meaningful (the other triangle is implied
// by symmetry: A[i,j] = A[j,i]). A plain element-wise pass, no tiling or
// shared memory needed \u2014 used to materialize a dense operand for routines
// that read a symmetric matrix as a normal dense gemm input (e.g. ssymm),
// rather than teaching the tiled gemm kernel itself to mirror-read.

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read_write> Adense: array<f32>;

struct Params {
  n:    u32,
  lda:  u32,
  ldd:  u32, // leading dimension of Adense
  uplo: u32, // 0 = lower (stored where col <= row), 1 = upper (col >= row)
}

@group(0) @binding(2) var<uniform> params: Params;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let row = gid.y;
  let col = gid.x;
  if (row >= params.n || col >= params.n) {
    return;
  }

  let isStored = select(col >= row, col <= row, params.uplo == 0u);
  let srcIdx = select(col * params.lda + row, row * params.lda + col, isStored);
  Adense[row * params.ldd + col] = A[srcIdx];
}
`;import{uploadBuffer as k,createParamsBuffer as ve,createStorageBuffer as $,stageReadbackPair as Ye,destroyBuffers as i,vec4ViewBinding as ke,vec4Usable as Be}from"./core.js";import{createBindGroup as J}from"./core.js";import{beginTimedEncoder as $e,encodePass as Q,submit as Je}from"./core.js";import{extractResultPair as Qe}from"./core.js";import{resolveTimestamp as et,extractTimestamp as tt}from"./core.js";import{getPipeline as ye}from"./core.js";import{GpuMatrix as ee}from"./core.js";import{requireWorkgroupCount as Se}from"./core.js";import{splitDoubleDouble as K,mergeDoubleDoubleExact as rt}from"./core.js";import{BM_SMALL as ot,BN_SMALL as at,TILE_WG_2D as Ae}from"./core.js";import{requireGpuDevice as st,requireSameDevice as it}from"./core.js";async function lt(e,f,_,l,n,m,o,B,a,y,S,t,A,x="row-major"){let u=o instanceof ee,c=a instanceof ee,r=t instanceof ee;if(st(e),it(e,"dsymm",{A:o,B:a,C:t}),f!=="left"&&f!=="right")throw new Error("side must be 'left' or 'right'.");if(_!=="lower"&&_!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(x!=="row-major"&&x!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof m!="number")throw new Error("alpha must be a number.");if(Number.isNaN(m))throw new Error("alpha must not be NaN.");if(!Number.isFinite(m))throw new Error("alpha must be finite.");if(typeof S!="number")throw new Error("beta must be a number.");if(Number.isNaN(S))throw new Error("beta must not be NaN.");if(!Number.isFinite(S))throw new Error("beta must be finite.");if(!Number.isInteger(l)||!Number.isInteger(n)||!Number.isInteger(B)||!Number.isInteger(y)||!Number.isInteger(A))throw new Error("m, n, lda, ldb, and ldc must be integers.");if(!u&&!(o instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!c&&!(a instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!r&&!(t instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(u&&o.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(c&&a.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(r&&t.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((u||c)&&!r)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(r&&(!u||!c))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(l<0||n<0)throw new Error("m and n must be non-negative.");if(l===0||n===0)return r?{}:{C:t};let xe=u?o.layout:x,O=c?a.layout:x,F=r?t.layout:x,s=f==="left"?l:n;if(B<s)throw new Error("lda must be >= "+(f==="left"?"m":"n")+".");if(u){if(B!==o.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(o.rows<s||o.cols<s)throw new Error("A is too small for the given m/n and side.")}else if(o.length<(s-1)*B+s)throw new Error("A does not have enough elements for the given dimensions and lda.");let Ne=O==="column-major"?n:l,te=O==="column-major"?l:n;if(y<te)throw new Error(`ldb must be >= ${O==="column-major"?"rows":"cols"} of B as stored.`);if(c){if(y!==a.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");if(a.rows<l||a.cols<n)throw new Error("B is too small for the given m and n.")}else if(a.length<(Ne-1)*y+te)throw new Error("B does not have enough elements for the given dimensions and ldb.");let Le=F==="column-major"?n:l,re=F==="column-major"?l:n;if(A<re)throw new Error(`ldc must be >= ${F==="column-major"?"rows":"cols"} of C as stored.`);if(r){if(A!==t.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(t.rows<l||t.cols<n)throw new Error("C is too small for the given m and n.")}else if(t.length<(Le-1)*A+re)throw new Error("C does not have enough elements for the given dimensions and ldc.");if(m===0&&S===1)return r?{}:{C:t};let h=m===0,ze=xe==="column-major"?_==="lower"?"upper":"lower":_,oe=O==="column-major"?"transpose":"no-transpose",ae="no-transpose",N=l,p=n,G=s,V=f==="left"?ae:oe,Z=f==="left"?oe:ae,se=q=>q==="no-transpose"?"transpose":"no-transpose",U=f==="right";F==="column-major"&&([V,Z]=[se(Z),se(V)],U=!U,[N,p]=[p,N]);let ie=await ye(e,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),Y=await ye(e,"symmetrize"),Te={x:Se(e,Math.ceil(p/at),"dsymm","x"),y:Se(e,Math.ceil(N/ot),"dsymm","y")},le={x:Math.ceil(s/Ae),y:Math.ceil(s/Ae)},j=s,L=null,z=null,T=null,R=null,b=null,w=null,I=null,M=null,E=null,H=null,W=null,C=null;try{if(h)I=$(e,16,"dsymm-unread");else{if(u)L=o._buf,z=o._loBuf;else{let d=K(o);L=k(e,d.hi,"dsymm-AHi",!1),z=k(e,d.lo,"dsymm-ALo",!1)}if(c)T=a._buf,R=a._loBuf;else{let d=K(a);T=k(e,d.hi,"dsymm-BHi",!1),R=k(e,d.lo,"dsymm-BLo",!1)}}if(r)b=t._buf,w=t._loBuf;else{let d=K(t);b=k(e,d.hi,"dsymm-CHi",!0),w=k(e,d.lo,"dsymm-CLo",!0)}let q=null,ne=null;if(!h){M=$(e,s*j*4,"dsymm-AdenseHi"),E=$(e,s*j*4,"dsymm-AdenseLo"),H=ve(e,[{value:s,type:"u32"},{value:B,type:"u32"},{value:j,type:"u32"},{value:ze==="upper"?1:0,type:"u32"}],"dsymm-sym-params");let d=Y.getBindGroupLayout(0);q=J(e,d,[L,M,H]),ne=J(e,d,[z,E,H])}let de={hi:M,lo:E,ld:j},ue={hi:T,lo:R,ld:y},ce={hi:I,lo:I,ld:4},g=h?ce:U?ue:de,D=h?ce:U?de:ue,Re=V==="no-transpose",he=Z==="no-transpose",Ie=!h&&Re&&Be(g.hi,g.ld,N,G),Me=!h&&Be(D.hi,D.ld,he?G:p,he?p:G),{hi:Ee,lo:He}=K(new Float64Array([m])),{hi:Ce,lo:Pe}=K(new Float64Array([S]));W=ve(e,[{value:N,type:"u32"},{value:p,type:"u32"},{value:h?0:G,type:"u32"},{value:Ee[0],type:"f32"},{value:He[0],type:"f32"},{value:Ce[0],type:"f32"},{value:Pe[0],type:"f32"},{value:g.ld,type:"u32"},{value:D.ld,type:"u32"},{value:A,type:"u32"},{value:V==="transpose"?1:0,type:"u32"},{value:Z==="transpose"?1:0,type:"u32"},{value:Ie?1:0,type:"u32"},{value:Me?1:0,type:"u32"},{value:0,type:"u32"}],"dsymm-gemm-params");let Ke=J(e,ie.getBindGroupLayout(0),[g.hi,ke(e,g.hi),g.lo,D.hi,ke(e,D.hi),D.lo,b,w,W]),{commandEncoder:v,querySet:P}=$e(e),_e=P?{timestampWrites:{querySet:P,beginningOfPassWriteIndex:0}}:void 0,Oe=P?{timestampWrites:{querySet:P,endOfPassWriteIndex:1,...h&&{beginningOfPassWriteIndex:0}}}:void 0;h||(Q(v,Y,q,le,_e),Q(v,Y,ne,le)),Q(v,ie,Ke,Te,Oe);let Fe=et(e,v,P);C=r?null:Ye(e,v,b,w),Je(e,v);let X=await tt(Fe);if(r)return X!==void 0?{gpuTimeMs:X}:{};let{hi:Ge,lo:Ve}=await Qe(C);C=null;let fe=rt(Ge,Ve,t);return X!==void 0?{C:fe,gpuTimeMs:X}:{C:fe}}finally{I&&i(I),!u&&L&&i(L),!u&&z&&i(z),!c&&T&&i(T),!c&&R&&i(R),!r&&b&&i(b),!r&&w&&i(w),M&&i(M),E&&i(E),H&&i(H),W&&i(W),C&&i(C)}}Object.assign(nt,{"f64/dekker":me,"f64/utils/add":pe,"f64/utils/multiply":be,"f64/utils/batch":we,dgemm_small:ge,symmetrize:De});export{lt as dsymm};
