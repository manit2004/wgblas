import{shaderSources as De}from"./core.js";var B=`// Double-double arithmetic via Dekker's algorithm \u2014 an alternative to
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
`;var j=`// Requires f64/dekker.wgsl concatenated first for the DD struct.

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
`;var R=`// Requires f64/dekker.wgsl concatenated first for the DD struct, and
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
`;var O=`// Requires f64/dekker.wgsl concatenated first for the DD struct.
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
`;var W=`// dsyr2: A := alpha * x * y^T + alpha * y * x^T + A, double-double (Dekker)
// f64 emulation of ssyr2 (symmetric rank-2 update). x, y, A, and alpha are
// each split into an f32 (hi, lo) pair; WGSL has no f64 type. Only the
// triangle specified by uplo is referenced/updated. One workgroup per row
// of A (grid-stride over rows); within a row, ddMulProtected/ddAddProtected
// each carry a workgroupBarrier(), so the column loop uses the same
// uniform-main + ragged-tail split dsyr.wgsl uses over its *stored* range,
// rather than ssyr2.wgsl's 4-way ILP unroll.

@group(0) @binding(0) var<storage, read>       xHi: array<f32>;
@group(0) @binding(1) var<storage, read>       xLo: array<f32>;
@group(0) @binding(2) var<storage, read>       yHi: array<f32>;
@group(0) @binding(3) var<storage, read>       yLo: array<f32>;
@group(0) @binding(4) var<storage, read_write> AHi: array<f32>;
@group(0) @binding(5) var<storage, read_write> ALo: array<f32>;

struct Params {
  n:       u32,
  alphaHi: f32,
  alphaLo: f32,
  incx:    u32,
  incy:    u32,
  lda:     u32,
  uplo:    u32,  // 0 = lower, 1 = upper
}

@group(0) @binding(6) var<uniform> params: Params;

const WGS: u32 = 64u;

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v != 0.0\` can come out false for NaN (seen on NVIDIA/Mesa
// in the double-double kernels) \u2014 and a NaN entry must not skip its row.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(64)
fn dsyr2_main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
  let alpha = DD(params.alphaHi, params.alphaLo);

  for (var row = wgid.x; row < params.n; row += nwg.x) {
    let ix = row * params.incx;
    let iy = row * params.incy;
    let xi = ddMulProtected(alpha, DD(xHi[ix], xLo[ix]), lid.x);
    let yi = ddMulProtected(alpha, DD(yHi[iy], yLo[iy]), lid.x);
    let row_base = row * params.lda;
    // Reference BLAS (and stdlib) skips a row whose x and y entries are both 0 \u2014 leaving A's
    // row as it is, even where the other vector holds \xB1Infinity or NaN that
    // Infinity \xB7 0 would turn into NaN. Row here is the row-major frame's row:
    // for column-major A the routine swaps the vectors (dger) or reads the
    // transpose (dsyr, dsyr2), which is the column BLAS skips there.
    // The arithmetic still runs (its barriers stay uniform); only the
    // writes are skipped.
    let keep = !(isZeroBits(xHi[ix]) && isZeroBits(xLo[ix]) && isZeroBits(yHi[iy]) && isZeroBits(yLo[iy]));

    // Stored-triangle column range for this row: lower [0,row], upper [row,n).
    var colStart: u32;
    var colEnd: u32;
    if params.uplo == 1u {
      colStart = row;
      colEnd = params.n;
    } else {
      colStart = 0u;
      colEnd = row + 1u;
    }

    // Range length varies per row, but every thread in the workgroup runs
    // the SAME row at the same time (the outer loop is shared), so the
    // main/tail split computed from colStart/colEnd is already uniform
    // across threads for this row \u2014 just not the same across different rows.
    let rangeLen = colEnd - colStart;
    let range_floor = colStart + (rangeLen / WGS) * WGS;
    let mainIters = (range_floor - colStart) / WGS;
    let hasTail = select(0u, 1u, range_floor < colEnd);

    // Four column strides per batched op (f64/utils/batch.wgsl): lane l
    // takes iteration 4g + l \u2014 10 barriers per four elements, not one.
    for (var g = 0u; g < mainIters / 4u; g++) {
      let col = colStart + lid.x + g * 4u * WGS;
      let idx = row_base + col;
      let jx = col * params.incx;
      let jy = col * params.incy;
      let sx = WGS * params.incx;
      let sy = WGS * params.incy;
      let yv = dd4Of(
        DD(yHi[jy], yLo[jy]),
        DD(yHi[jy + sy], yLo[jy + sy]),
        DD(yHi[jy + 2u * sy], yLo[jy + 2u * sy]),
        DD(yHi[jy + 3u * sy], yLo[jy + 3u * sy]),
      );
      let xv = dd4Of(
        DD(xHi[jx], xLo[jx]),
        DD(xHi[jx + sx], xLo[jx + sx]),
        DD(xHi[jx + 2u * sx], xLo[jx + 2u * sx]),
        DD(xHi[jx + 3u * sx], xLo[jx + 3u * sx]),
      );
      let av = dd4Of(
        DD(AHi[idx], ALo[idx]),
        DD(AHi[idx + WGS], ALo[idx + WGS]),
        DD(AHi[idx + 2u * WGS], ALo[idx + 2u * WGS]),
        DD(AHi[idx + 3u * WGS], ALo[idx + 3u * WGS]),
      );
      let prod1 = ddMul4Protected(dd4Splat(xi), yv, lid.x);
      let prod2 = ddMul4Protected(dd4Splat(yi), xv, lid.x);
      let result = ddAdd4Protected(ddAdd4Protected(prod1, prod2, lid.x), av, lid.x);
      if (keep) {
        AHi[idx] = result.hi.x;
        ALo[idx] = result.lo.x;
        AHi[idx + WGS] = result.hi.y;
        ALo[idx + WGS] = result.lo.y;
        AHi[idx + 2u * WGS] = result.hi.z;
        ALo[idx + 2u * WGS] = result.lo.z;
        AHi[idx + 3u * WGS] = result.hi.w;
        ALo[idx + 3u * WGS] = result.lo.w;
      }
    }

    // The last mainIters % 4 full iterations, one at a time.
    for (var iter = mainIters / 4u * 4u; iter < mainIters; iter++) {
      let col = colStart + lid.x + iter * WGS;
      let idx = row_base + col;
      let jc_x = col * params.incx;
      let jc_y = col * params.incy;
      let prod1 = ddMulProtected(xi, DD(yHi[jc_y], yLo[jc_y]), lid.x);
      let prod2 = ddMulProtected(yi, DD(xHi[jc_x], xLo[jc_x]), lid.x);
      let sum1 = ddAddProtected(prod1, prod2, lid.x);
      let result = ddAddProtected(sum1, DD(AHi[idx], ALo[idx]), lid.x);
      if (keep) {
        AHi[idx] = result.hi;
        ALo[idx] = result.lo;
      }
    }

    for (var iter = 0u; iter < hasTail; iter++) {
      let col = range_floor + lid.x;
      let valid = col < colEnd;
      let idx = select(0u, row_base + col, valid);
      let jc_x = select(0u, col * params.incx, valid);
      let jc_y = select(0u, col * params.incy, valid);
      let prod1 = ddMulProtected(xi, DD(yHi[jc_y], yLo[jc_y]), lid.x);
      let prod2 = ddMulProtected(yi, DD(xHi[jc_x], xLo[jc_x]), lid.x);
      let sum1 = ddAddProtected(prod1, prod2, lid.x);
      let result = ddAddProtected(sum1, DD(AHi[idx], ALo[idx]), lid.x);
      if (valid && keep) {
        AHi[idx] = result.hi;
        ALo[idx] = result.lo;
      }
    }
  }
}
`;var V=`// gather_strided: dst[i] = src[i * inc], i < n
// Packs a strided vector into a contiguous scratch buffer once, so an O(n\xB2)
// Level 2 kernel that re-reads the vector for every row reads it at unit
// stride instead of re-doing the scattered gather n times (see
// util/strided.mjs).

@group(0) @binding(0) var<storage, read>       src: array<f32>;
@group(0) @binding(1) var<storage, read_write> dst: array<f32>;

struct Params {
  n:   u32,
  inc: u32,
}

@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64u;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups)       nwg: vec3u,
) {
  for (var i = gid.x; i < params.n; i += nwg.x * WGS) {
    dst[i] = src[i * params.inc];
  }
}
`;import{uploadBuffer as g,createParamsBuffer as ie,stageReadbackPair as se,destroyBuffers as l}from"./core.js";import{createBindGroup as le}from"./core.js";import{runComputePasses as ne,submit as de}from"./core.js";import{gatherStridedPass as E,worthPackingDD as Z}from"./core.js";import{extractResultPair as ue}from"./core.js";import{extractTimestamp as fe}from"./core.js";import{getPipeline as he}from"./core.js";import{GpuVector as K}from"./core.js";import{GpuMatrix as ce}from"./core.js";import{splitDoubleDouble as N,mergeDoubleDoubleExact as pe}from"./core.js";import{requireGpuDevice as me,requireSameDevice as be}from"./core.js";async function we(e,A,t,y,a,n,i,d,r,v,F="row-major"){let s=a instanceof K,u=i instanceof K,o=r instanceof ce;if(me(e),be(e,"dsyr2",{A:r,x:a,y:i}),A!=="lower"&&A!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(F!=="row-major"&&F!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(d)||!Number.isInteger(v))throw new Error("n, incx, incy, and lda must be integers.");if(typeof y!="number")throw new Error("alpha must be a number.");if(Number.isNaN(y))throw new Error("alpha must not be NaN.");if(!Number.isFinite(y))throw new Error("alpha must be finite.");if(n<=0||d<=0)throw new Error("incx and incy must be positive.");if(v<t)throw new Error("lda must be >= n.");if(!o&&!(r instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(o&&r.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!s&&!(a instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!u&&!(i instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(s&&a.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(u&&i.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(s!==u)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(s&&!o)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(o&&!s)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(o&&s&&r._buf===a._buf)throw new Error("A and x must not reference the same GPU buffer.");if(o&&u&&r._buf===i._buf)throw new Error("A and y must not reference the same GPU buffer.");if(s&&a._buf===i._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(o&&v!==r.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(o&&(r.rows<t||r.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return o?{}:{A:r};if(!o&&r.length<(t-1)*v+t)throw new Error("A does not have enough elements for the given n and lda.");if(a.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");if(i.length<(t-1)*d+1)throw new Error("y does not have enough elements for the given n and incy.");let q=(o?r.layout:F)==="column-major"?A==="upper":A==="lower";if(y===0)return o?{}:{A:r};let I=await he(e,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dsyr2"],"dsyr2_main"),{hi:C,lo:U}=N(new Float64Array([y])),f=null,h=null,c=null,p=null,m=null,b=null,P=null,w=null,x=null,D=null,S=null,k=null;try{if(s)f=a._buf,h=a._loBuf,c=i._buf,p=i._loBuf,m=r._buf,b=r._loBuf;else{let _=N(a),T=N(i),H=N(r);f=g(e,_.hi,"dsyr2-xHi",!1),h=g(e,_.lo,"dsyr2-xLo",!1),c=g(e,T.hi,"dsyr2-yHi",!1),p=g(e,T.lo,"dsyr2-yLo",!1),m=g(e,H.hi,"dsyr2-AHi",!0),b=g(e,H.lo,"dsyr2-ALo",!0)}Z(n,t)&&(w=await E(e,f,t,n,"dsyr2-xHi-packed"),x=await E(e,h,t,n,"dsyr2-xLo-packed")),Z(d,t)&&(D=await E(e,c,t,d,"dsyr2-yHi-packed"),S=await E(e,p,t,d,"dsyr2-yLo-packed")),P=ie(e,[{value:t,type:"u32"},{value:C[0],type:"f32"},{value:U[0],type:"f32"},{value:w?1:n,type:"u32"},{value:D?1:d,type:"u32"},{value:v,type:"u32"},{value:q?0:1,type:"u32"}],"dsyr2-params");let z=le(e,I.getBindGroupLayout(0),[w?w.buffer:f,x?x.buffer:h,D?D.buffer:c,S?S.buffer:p,m,b,P]),X=Math.min(t,e.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:G,ts:J}=ne(e,[...[w,x,D,S].filter(Boolean).map(_=>_.pass),{pipeline:I,bindGroup:z,workgroups:X}]);k=o?null:se(e,G,m,b),de(e,G);let L=await fe(J);if(o)return L!==void 0?{gpuTimeMs:L}:{};let{hi:Q,lo:Y}=await ue(k);k=null;let M=pe(Q,Y,r);return L!==void 0?{A:M,gpuTimeMs:L}:{A:M}}finally{for(let z of[w,x,D,S])z&&l(z.buffer,z.params);!s&&f&&l(f),!s&&h&&l(h),!u&&c&&l(c),!u&&p&&l(p),!o&&m&&l(m),!o&&b&&l(b),P&&l(P),k&&l(k)}}Object.assign(De,{"f64/dekker":B,"f64/utils/add":j,"f64/utils/multiply":R,"f64/utils/batch":O,dsyr2:W,gather_strided:V});export{we as dsyr2};
