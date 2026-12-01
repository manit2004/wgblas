var wgblas=(()=>{var fs=Object.create;var et=Object.defineProperty;var cs=Object.getOwnPropertyDescriptor;var ms=Object.getOwnPropertyNames;var ps=Object.getPrototypeOf,hs=Object.prototype.hasOwnProperty;var bs=(e=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(e,{get:(o,r)=>(typeof require<"u"?require:o)[r]}):e)(function(e){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+e+'" is not supported')});var fe=(e,o,r)=>()=>{if(r)throw r[0];try{return e&&(o=e(e=0)),o}catch(a){throw r=[a],a}};var pt=(e,o)=>{for(var r in o)et(e,r,{get:o[r],enumerable:!0})},Gt=(e,o,r,a)=>{if(o&&typeof o=="object"||typeof o=="function")for(let t of ms(o))!hs.call(e,t)&&t!==r&&et(e,t,{get:()=>o[t],enumerable:!(a=cs(o,t))||a.enumerable});return e};var ws=(e,o,r)=>(r=e!=null?fs(ps(e)):{},Gt(o||!e||!e.__esModule?et(r,"default",{value:e,enumerable:!0}):r,e)),gs=e=>Gt(et({},"__esModule",{value:!0}),e);var to,ro=fe(()=>{to=`

// sscal: x = alpha * x
@group(0) @binding(0) var<storage, read_write> x: array<f32>;

struct Params {
  n: u32,
  alpha: f32,
  x_inc: u32,
}


@group(0) @binding(1) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    x[id * params.x_inc] = params.alpha * x[id * params.x_inc];
  }
}`});var ao,oo=fe(()=>{ao=`

// cscal: x := alpha * x, complex. x is one interleaved f32 array
// (re0, im0, re1, im1, ...), matching Complex32Array/GpuVector's storage
// (and cuBLAS's cuComplex / stdlib's Complex64Array) \u2014 no repacking needed
// between JS and GPU.
//   (alphaRe + i*alphaIm)(re + i*im) = (alphaRe*re - alphaIm*im) + i*(alphaRe*im + alphaIm*re)
@group(0) @binding(0) var<storage, read_write> x: array<f32>;

struct Params {
  n: u32,
  alphaRe: f32,
  alphaIm: f32,
  x_inc: u32,
}


@group(0) @binding(1) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let base = 2u * id * params.x_inc;
    // Both new parts need both old parts, so capture them before either write.
    let re = x[base];
    let im = x[base + 1u];
    x[base] = params.alphaRe * re - params.alphaIm * im;
    x[base + 1u] = params.alphaRe * im + params.alphaIm * re;
  }
}`});var so,io=fe(()=>{so=`

// sswap: x <-> y
@group(0) @binding(0) var<storage, read_write> x: array<f32>;

@group(0) @binding(1) var<storage, read_write> y: array<f32>;

struct Params {
  n: u32,
  x_inc: u32,
  y_inc: u32,
}


@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let temp = x[id * params.x_inc];
    x[id * params.x_inc] = y[id * params.y_inc];
    y[id * params.y_inc] = temp;
  }
}`});var lo,no=fe(()=>{lo=`

// dswap: x <-> y, double-double (Dekker) f64 emulation of sswap. A swap is
// pure data movement \u2014 hi and lo are exchanged verbatim, with no arithmetic
// at all \u2014 so (unlike dscal/daxpy/ddot) this needs no
// ddMulProtected/ddAddProtected renormalizing barrier, and so no
// ragged-tail-with-barrier split; a plain grid-stride loop is safe, same
// shape as sswap.wgsl itself.
@group(0) @binding(0) var<storage, read_write> xHi: array<f32>;

@group(0) @binding(1) var<storage, read_write> xLo: array<f32>;

@group(0) @binding(2) var<storage, read_write> yHi: array<f32>;

@group(0) @binding(3) var<storage, read_write> yLo: array<f32>;

struct Params {
  n: u32,
  x_inc: u32,
  y_inc: u32,
}


@group(0) @binding(4) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let ix = id * params.x_inc;
    let iy = id * params.y_inc;
    let tempHi = xHi[ix];
    let tempLo = xLo[ix];
    xHi[ix] = yHi[iy];
    xLo[ix] = yLo[iy];
    yHi[iy] = tempHi;
    yLo[iy] = tempLo;
  }
}`});var fo,uo=fe(()=>{fo=`

// saxpy: y = alpha * x + y
@group(0) @binding(0) var<storage, read> x: array<f32>;

@group(0) @binding(1) var<storage, read_write> y: array<f32>;

struct Params {
  n: u32,
  alpha: f32,
  x_inc: u32,
  y_inc: u32,
}


@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    y[id * params.y_inc] = params.alpha * x[id * params.x_inc] + y[id * params.y_inc];
  }
}`});var mo,co=fe(()=>{mo=`

// scopy: y = x
@group(0) @binding(0) var<storage, read> x: array<f32>;

@group(0) @binding(1) var<storage, read_write> y: array<f32>;

struct Params {
  n: u32,
  x_inc: u32,
  y_inc: u32,
}


@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    y[id * params.y_inc] = x[id * params.x_inc];
  }
}`});var ho,po=fe(()=>{ho=`

// dcopy: y = x, double-double (Dekker) f64 emulation of scopy. A copy is
// pure data movement \u2014 hi and lo are transferred verbatim, with no
// arithmetic at all \u2014 so (unlike dscal/daxpy/ddot) this needs no
// ddMulProtected/ddAddProtected renormalizing barrier, and so no
// ragged-tail-with-barrier split; a plain grid-stride loop is safe, same
// shape as scopy.wgsl itself.
@group(0) @binding(0) var<storage, read> xHi: array<f32>;

@group(0) @binding(1) var<storage, read> xLo: array<f32>;

@group(0) @binding(2) var<storage, read_write> yHi: array<f32>;

@group(0) @binding(3) var<storage, read_write> yLo: array<f32>;

struct Params {
  n: u32,
  x_inc: u32,
  y_inc: u32,
}


@group(0) @binding(4) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let ix = id * params.x_inc;
    let iy = id * params.y_inc;
    yHi[iy] = xHi[ix];
    yLo[iy] = xLo[ix];
  }
}`});var wo,bo=fe(()=>{wo=`

// sdot: result = sum(x[i] * y[i])
// pass 1 dispatches exactly 2 * WGS workgroups; pass 2 uses reduction/sum.wgsl.
@group(0) @binding(0) var<storage, read> x: array<f32>;

@group(0) @binding(1) var<storage, read> y: array<f32>;

@group(0) @binding(2) var<storage, read_write> partials: array<f32>;

@group(0) @binding(3) var<uniform> params: Params;

struct Params {
  n: u32,
  x_inc: u32,
  y_inc: u32,
}


const WGS: u32 = 64;

var<workgroup> tile: array<f32, 64>;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wgid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  var acc0: f32 = 0.0;
  var acc1: f32 = 0.0;
  var acc2: f32 = 0.0;
  var acc3: f32 = 0.0;
  let stride = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);
  for (var id = gid.x; id < n4_floor; id += 4u * stride) {
    acc0 += x[id * params.x_inc] * y[id * params.y_inc];
    acc1 += x[(id + stride) * params.x_inc] * y[(id + stride) * params.y_inc];
    acc2 += x[(id + 2u * stride) * params.x_inc] * y[(id + 2u * stride) * params.y_inc];
    acc3 += x[(id + 3u * stride) * params.x_inc] * y[(id + 3u * stride) * params.y_inc];
  }
  for (var id = n4_floor + gid.x; id < params.n; id += stride) {
    acc0 += x[id * params.x_inc] * y[id * params.y_inc];
  }
  tile[lid.x] = acc0 + acc1 + acc2 + acc3;
  workgroupBarrier();
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (lid.x < s) {
      tile[lid.x] += tile[lid.x + s];
    }
    workgroupBarrier();
  }
  if (lid.x == 0u) {
    partials[wgid.x] = tile[0];
  }
}`});var xt,go=fe(()=>{xt=`

// sum reduction: collapses 2*WGS partials into one scalar.
// dispatch: 1 workgroup of WGS threads.
// partials must have exactly 2*WGS entries.
@group(0) @binding(0) var<storage, read> partials: array<f32>;

@group(0) @binding(1) var<storage, read_write> result: array<f32>;

const WGS: u32 = 64;

var<workgroup> tile: array<f32, 64>;

@compute @workgroup_size(64) fn reduce(@builtin(local_invocation_id) lid: vec3u) {
  let i = lid.x;
  tile[i] = partials[i] + partials[i + WGS];
  workgroupBarrier();
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (i < s) {
      tile[i] += tile[i + s];
    }
    workgroupBarrier();
  }
  if (i == 0u) {
    result[0] = tile[0];
  }
}`});var xo,yo=fe(()=>{xo=`

// sasum: result = sum(|x[i]|)
// pass 1 dispatches exactly 2 * WGS workgroups; pass 2 uses reduction/abssum.wgsl.
@group(0) @binding(0) var<storage, read> x: array<f32>;

@group(0) @binding(1) var<storage, read_write> partials: array<f32>;

@group(0) @binding(2) var<uniform> params: Params;

struct Params {
  n: u32,
  x_inc: u32,
}


const WGS: u32 = 64;

var<workgroup> tile: array<f32, 64>;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wgid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  var acc0: f32 = 0.0;
  var acc1: f32 = 0.0;
  var acc2: f32 = 0.0;
  var acc3: f32 = 0.0;
  let stride = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);
  for (var id = gid.x; id < n4_floor; id += 4u * stride) {
    acc0 += abs(x[id * params.x_inc]);
    acc1 += abs(x[(id + stride) * params.x_inc]);
    acc2 += abs(x[(id + 2u * stride) * params.x_inc]);
    acc3 += abs(x[(id + 3u * stride) * params.x_inc]);
  }
  for (var id = n4_floor + gid.x; id < params.n; id += stride) {
    acc0 += abs(x[id * params.x_inc]);
  }
  tile[lid.x] = acc0 + acc1 + acc2 + acc3;
  workgroupBarrier();
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (lid.x < s) {
      tile[lid.x] += tile[lid.x + s];
    }
    workgroupBarrier();
  }
  if (lid.x == 0u) {
    partials[wgid.x] = tile[0];
  }
}`});var ko,vo=fe(()=>{ko=`

// snrm2: result = sqrt(sum(x[i] * x[i])), overflow- and underflow-safe via
// Blue's algorithm with fixed scaling (Anderson 2017, "Algorithm 978: Safe
// Scaling in the Level 1 BLAS" \u2014 what LAPACK 3.10's snrm2 uses). Naive
// \`sum += x_i * x_i\` overflows to inf for |x_i| \u2273 1.8e19 (f32's squaring
// range is only sqrt(f32_max)) and loses precision on tiny magnitudes
// squaring into the denormal range. Instead every |x_i| lands in one of
// three accumulators by magnitude:
//   big:    |x| > TBIG  \u2192 (|x| \xB7 SBIG)\xB2   (scaled down, can't overflow)
//   medium: in between  \u2192 |x|\xB2            (squares safely as-is)
//   small:  |x| < TSML  \u2192 (|x| \xB7 SSML)\xB2   (scaled up, keeps precision)
// The scales are constant powers of two, so there's no per-element division
// or data-dependent rescaling (the running-max SLASSQ update this replaced
// divided on every element and made the kernel compute-bound), and partials
// merge by plain addition \u2014 the same 4-way-ILP + tree-reduction shape as
// sasum. reduction/scaledSum.wgsl adds the partials and combines the three
// sums into the norm.
// pass 1 dispatches exactly 2 * WGS workgroups; pass 2 uses reduction/scaledSum.wgsl.
@group(0) @binding(0) var<storage, read> x: array<f32>;

@group(0) @binding(1) var<storage, read_write> partials: array<f32>; // 3 per workgroup: big, medium, small

@group(0) @binding(2) var<uniform> params: Params;

struct Params {
  n: u32,
  x_inc: u32,
}


const WGS: u32 = 64;

// Thresholds and scales (powers of two, exact to apply). LAPACK's f32
// constants, except TBIG = 2^50 rather than 2^52: medium squares are then
// < 2^100, so the medium sum can't overflow below n = 2^28 elements.
const TSML: f32 = 0x1p-63f;

const TBIG: f32 = 0x1p50f;

const SSML: f32 = 0x1p75f;

const SBIG: f32 = 0x1p-76f;

// Adds |xi|'s contribution to (big, medium, small). NaN fails both
// comparisons and lands in medium, which the final combine propagates.
fn accum(s: vec3f, xi: f32) -> vec3f {
  let ax = abs(xi);
  let big = ax > TBIG;
  let sml = ax < TSML;
  let yb = ax * SBIG;
  let ys = ax * SSML;
  return s + vec3f(select(0.0, yb * yb, big), select(ax * ax, 0.0, big || sml), select(0.0, ys * ys, sml));
}

var<workgroup> tile: array<vec3f, 64>;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wgid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  var acc0 = vec3f(0.0);
  var acc1 = vec3f(0.0);
  var acc2 = vec3f(0.0);
  var acc3 = vec3f(0.0);
  let stride = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);
  for (var id = gid.x; id < n4_floor; id += 4u * stride) {
    acc0 = accum(acc0, x[id * params.x_inc]);
    acc1 = accum(acc1, x[(id + stride) * params.x_inc]);
    acc2 = accum(acc2, x[(id + 2u * stride) * params.x_inc]);
    acc3 = accum(acc3, x[(id + 3u * stride) * params.x_inc]);
  }
  for (var id = n4_floor + gid.x; id < params.n; id += stride) {
    acc0 = accum(acc0, x[id * params.x_inc]);
  }
  tile[lid.x] = (acc0 + acc1) + (acc2 + acc3);
  workgroupBarrier();
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (lid.x < s) {
      tile[lid.x] = tile[lid.x] + tile[lid.x + s];
    }
    workgroupBarrier();
  }
  if (lid.x == 0u) {
    partials[3u * wgid.x] = tile[0].x;
    partials[3u * wgid.x + 1u] = tile[0].y;
    partials[3u * wgid.x + 2u] = tile[0].z;
  }
}`});var So,Do=fe(()=>{So=`

// scaledSum reduction: collapses snrm2.wgsl's 2*WGS (big, medium, small)
// partials into the final norm. The partials merge by plain addition (their
// scales are fixed powers of two \u2014 see snrm2.wgsl), then the three sums are
// combined exactly as LAPACK 3.10's snrm2 does: big dominates if present
// (medium folded in at big's scale); otherwise small and medium meet
// through their square roots, so neither has to be rescaled into the
// other's range; otherwise it's medium alone.
// dispatch: 1 workgroup of WGS threads.
// partials must hold exactly 3 * 2*WGS entries.
@group(0) @binding(0) var<storage, read> partials: array<f32>;

@group(0) @binding(1) var<storage, read_write> result: array<f32>;

const WGS: u32 = 64;

const SSML: f32 = 0x1p75f; // must match snrm2.wgsl

const SBIG: f32 = 0x1p-76f; // must match snrm2.wgsl

const SBIG_SQ_EXP: i32 = -152; // log2(SBIG\xB2)

// NaN test on the bit pattern: \`v != v\` can be folded away by a shader
// compiler that assumes no NaNs (measured: it was, on NVIDIA/Vulkan).
fn isNan(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) > 0x7f800000u;
}

// v \xB7 2^e by editing the exponent bits: exact, and nothing for a compiler to
// fold. Not ldexp(): HLSL has no exact one \u2014 it's defined as v * 2^e, and
// 2^-152 is below f32's range, so the product can come out 0 (snrm2/dnrm2
// dropped their medium sums that way on D3D12 WARP). Zero and results below
// f32's normal range give a signed 0, overflow a signed Inf; Inf and NaN pass
// through.
fn ldexpBits(v: f32, e: i32) -> f32 {
  let bits = bitcast<u32>(v);
  let sign = bits & 0x80000000u;
  let ev = i32((bits >> 23u) & 0xffu);
  if (ev == 255) {
    return v;
  }
  let en = ev + e;
  if (ev == 0 || en <= 0) {
    return bitcast<f32>(sign);
  }
  if (en >= 255) {
    return bitcast<f32>(sign | 0x7f800000u);
  }
  return bitcast<f32>((bits & 0x807fffffu) | (u32(en) << 23u));
}

fn partial(i: u32) -> vec3f {
  return vec3f(partials[3u * i], partials[3u * i + 1u], partials[3u * i + 2u]);
}

var<workgroup> tile: array<vec3f, 64>;

@compute @workgroup_size(64) fn reduce_scaled(@builtin(local_invocation_id) lid: vec3u) {
  let i = lid.x;
  tile[i] = partial(i) + partial(i + WGS);
  workgroupBarrier();
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (i < s) {
      tile[i] = tile[i] + tile[i + s];
    }
    workgroupBarrier();
  }
  if (i == 0u) {
    var abig = tile[0].x;
    var amed = tile[0].y;
    var asml = tile[0].z;
    // A NaN anywhere in x landed in the medium sum: the norm is NaN (min/max
    // below don't propagate NaN reliably, so return it outright).
    if (isNan(amed)) {
      result[0] = amed;
      return;
    }
    let medLive = amed > 0.0;
    var scl = 1.0;
    var sumsq = amed;
    if (abig > 0.0) {
      // Medium in big's units is amed\xB7SBIG\xB2 = amed\xB72^-152 \u2014 one exact
      // exponent shift (ldexpBits). Never as (amed\xB7SBIG)\xB7SBIG: a compiler may
      // fold that into amed\xB7(SBIG\xB7SBIG), and the constant 2^-152 underflows
      // f32 to 0 (it did, on NVIDIA/Vulkan). If the scaled value underflows,
      // medium was below big's rounding anyway (big's smallest square is
      // 2^-52).
      if (medLive) {
        abig = abig + ldexpBits(amed, SBIG_SQ_EXP);
      }
      scl = 1.0 / SBIG;
      sumsq = abig;
    } else if (asml > 0.0) {
      if (medLive) {
        amed = sqrt(amed);
        asml = sqrt(asml) / SSML;
        let ymax = max(asml, amed);
        let ymin = min(asml, amed);
        let q = ymin / ymax;
        sumsq = ymax * ymax * (1.0 + q * q);
      } else {
        scl = 1.0 / SSML;
        sumsq = asml;
      }
    }
    result[0] = scl * sqrt(sumsq);
  }
}`});var _o,Bo=fe(()=>{_o=`

// isamax: returns index of element with largest absolute value
// pass 1 dispatches exactly 2 * WGS workgroups; pass 2 uses reduction/argmax.wgsl.
@group(0) @binding(0) var<storage, read> x: array<f32>;

@group(0) @binding(1) var<storage, read_write> partials_val: array<f32>;

@group(0) @binding(2) var<storage, read_write> partials_idx: array<u32>;

@group(0) @binding(3) var<uniform> params: Params;

struct Params {
  n: u32,
  x_inc: u32,
}


const WGS: u32 = 64;

var<workgroup> tile_val: array<f32, 64>;

var<workgroup> tile_idx: array<u32, 64>;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wgid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  // -1.0 is a safe sentinel: any |x[i]| >= 0 beats it,
  // so workgroups with no elements lose gracefully in the epilogue.
  var best_val0: f32 = -1.0;
  var best_idx0: u32 = 0u;
  var best_val1: f32 = -1.0;
  var best_idx1: u32 = 0u;
  var best_val2: f32 = -1.0;
  var best_idx2: u32 = 0u;
  var best_val3: f32 = -1.0;
  var best_idx3: u32 = 0u;
  let stride = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);
  for (var id = gid.x; id < n4_floor; id += 4u * stride) {
    let v0 = abs(x[id * params.x_inc]);
    let v1 = abs(x[(id + stride) * params.x_inc]);
    let v2 = abs(x[(id + 2u * stride) * params.x_inc]);
    let v3 = abs(x[(id + 3u * stride) * params.x_inc]);
    if (v0 > best_val0) {
      best_val0 = v0;
      best_idx0 = id;
    }
    if (v1 > best_val1) {
      best_val1 = v1;
      best_idx1 = id + stride;
    }
    if (v2 > best_val2) {
      best_val2 = v2;
      best_idx2 = id + 2u * stride;
    }
    if (v3 > best_val3) {
      best_val3 = v3;
      best_idx3 = id + 3u * stride;
    }
  }
  for (var id = n4_floor + gid.x; id < params.n; id += stride) {
    let v = abs(x[id * params.x_inc]);
    if (v > best_val0) {
      best_val0 = v;
      best_idx0 = id;
    }
  }

  // merge 4 independent lanes; prefer lower index on tie (first occurrence wins)
  if (best_val1 > best_val0 || (best_val1 == best_val0 && best_idx1 < best_idx0)) {
    best_val0 = best_val1;
    best_idx0 = best_idx1;
  }
  if (best_val2 > best_val0 || (best_val2 == best_val0 && best_idx2 < best_idx0)) {
    best_val0 = best_val2;
    best_idx0 = best_idx2;
  }
  if (best_val3 > best_val0 || (best_val3 == best_val0 && best_idx3 < best_idx0)) {
    best_val0 = best_val3;
    best_idx0 = best_idx3;
  }
  tile_val[lid.x] = best_val0;
  tile_idx[lid.x] = best_idx0;
  workgroupBarrier();
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (lid.x < s) {
      let a_val = tile_val[lid.x];
      let b_val = tile_val[lid.x + s];
      if (b_val > a_val || (b_val == a_val && tile_idx[lid.x + s] < tile_idx[lid.x])) {
        tile_val[lid.x] = b_val;
        tile_idx[lid.x] = tile_idx[lid.x + s];
      }
    }
    workgroupBarrier();
  }
  if (lid.x == 0u) {
    partials_val[wgid.x] = tile_val[0];
    partials_idx[wgid.x] = tile_idx[0];
  }
}`});var Eo,Ao=fe(()=>{Eo=`

// amax reduction: collapses 2*WGS (value, index) pairs into one index.
// dispatch: 1 workgroup of WGS threads.
// partials_val and partials_idx must have exactly 2*WGS entries.
@group(0) @binding(0) var<storage, read> partials_val: array<f32>;

@group(0) @binding(1) var<storage, read> partials_idx: array<u32>;

@group(0) @binding(2) var<storage, read_write> result: array<u32>;

const WGS: u32 = 64;

var<workgroup> tile_val: array<f32, 64>;

var<workgroup> tile_idx: array<u32, 64>;

@compute @workgroup_size(64) fn reduce(@builtin(local_invocation_id) lid: vec3u) {
  let i = lid.x;
  let a_val = partials_val[i];
  let b_val = partials_val[i + WGS];
  if (b_val > a_val || (b_val == a_val && partials_idx[i + WGS] < partials_idx[i])) {
    tile_val[i] = b_val;
    tile_idx[i] = partials_idx[i + WGS];
  } else {
    tile_val[i] = a_val;
    tile_idx[i] = partials_idx[i];
  }
  workgroupBarrier();
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (i < s) {
      let c_val = tile_val[i];
      let d_val = tile_val[i + s];
      if (d_val > c_val || (d_val == c_val && tile_idx[i + s] < tile_idx[i])) {
        tile_val[i] = d_val;
        tile_idx[i] = tile_idx[i + s];
      }
    }
    workgroupBarrier();
  }
  if (i == 0u) {
    result[0] = tile_idx[0];
  }
}`});var No,Lo=fe(()=>{No=`

@group(0) @binding(0) var<storage, read> xHi: array<f32>;

@group(0) @binding(1) var<storage, read> xLo: array<f32>;

@group(0) @binding(2) var<storage, read_write> partialsHi: array<f32>;

@group(0) @binding(3) var<storage, read_write> partialsLo: array<f32>;

@group(0) @binding(4) var<uniform> params: Params;

struct Params {
  n: u32,
  x_inc: u32,
}


const WGS: u32 = 64;

var<workgroup> tile: array<DD, 64>;

@compute @workgroup_size(64) fn dasum_main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wgid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  var acc0 = DD(0.0, 0.0);
  var acc1 = DD(0.0, 0.0);
  var acc2 = DD(0.0, 0.0);
  var acc3 = DD(0.0, 0.0);
  let stride = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);

  // Same trip count for every thread, but driven by a counter, not \`id\`
  // itself (ddAddProtected's barrier needs a provably-uniform loop bound).
  let mainIters = n4_floor / (4u * stride);
  for (var iter = 0u; iter < mainIters; iter++) {
    let id = gid.x + iter * 4u * stride;
    let i0 = id * params.x_inc;
    let i1 = (id + stride) * params.x_inc;
    let i2 = (id + 2u * stride) * params.x_inc;
    let i3 = (id + 3u * stride) * params.x_inc;
    acc0 = ddAddProtected(acc0, ddAbs(DD(xHi[i0], xLo[i0])), lid.x);
    acc1 = ddAddProtected(acc1, ddAbs(DD(xHi[i1], xLo[i1])), lid.x);
    acc2 = ddAddProtected(acc2, ddAbs(DD(xHi[i2], xLo[i2])), lid.x);
    acc3 = ddAddProtected(acc3, ddAbs(DD(xHi[i3], xLo[i3])), lid.x);
  }

  // Tail is ragged (0-3 extra per thread) \u2014 pad to this workgroup's worst case.
  let wgBaseGid = wgid.x * WGS;
  var tailIters = 0u;
  if (n4_floor + wgBaseGid < params.n) {
    tailIters = (params.n - 1u - n4_floor - wgBaseGid) / stride + 1u;
  }
  for (var iter = 0u; iter < tailIters; iter++) {
    let id = n4_floor + gid.x + iter * stride;
    let valid = id < params.n;
    let i = select(0u, id * params.x_inc, valid);
    let loaded = ddAbs(DD(xHi[i], xLo[i])); // select() has no DD overload
    let contribution = DD(select(0.0, loaded.hi, valid), select(0.0, loaded.lo, valid));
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


// Protected double-double addition \u2014 same contract as ddAdd, but exact.
fn ddAddProtected(a: DD, b: DD, threadSlot: u32) -> DD {
  let s = twoSumProtected(a.hi, b.hi, threadSlot);
  let loSum = a.lo + b.lo;
  return fastTwoSumProtected(s.hi, s.lo + loSum, threadSlot);
}

// |a| for a double-double pair. Negation is exact (no rounding), so this is
// just a sign flip on both components \u2014 hi alone determines the pair's sign.
fn ddAbs(a: DD) -> DD {
  if (a.hi < 0.0) {
    return DD(-a.hi, -a.lo);
  }
  return a;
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
}`});var vt,Io=fe(()=>{vt=`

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
}`});var Mo,Po=fe(()=>{Mo=`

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
}`});var Go,zo=fe(()=>{Go=`

@group(0) @binding(0) var<storage, read_write> xHi: array<f32>;

@group(0) @binding(1) var<storage, read_write> xLo: array<f32>;

@group(0) @binding(2) var<uniform> params: Params;

struct Params {
  n: u32,
  alphaHi: f32,
  alphaLo: f32,
  x_inc: u32,
}


const WGS: u32 = 64;

@compute @workgroup_size(64) fn dscal_main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wgid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  let alpha = DD(params.alphaHi, params.alphaLo);
  let stride = num_wg.x * WGS;
  let n_floor = (params.n / stride) * stride;
  let mainIters = n_floor / stride;
  for (var iter = 0u; iter < mainIters; iter++) {
    let id = gid.x + iter * stride;
    let i = id * params.x_inc;
    let result = ddMulProtected(alpha, DD(xHi[i], xLo[i]), lid.x);
    xHi[i] = result.hi;
    xLo[i] = result.lo;
  }

  // Tail is ragged (0 or 1 extra per thread) \u2014 pad to this workgroup's worst
  // case so every thread in the workgroup still calls ddMulProtected the
  // same number of times (its barrier needs that), masking only the write.
  let wgBaseGid = wgid.x * WGS;
  var tailIters = 0u;
  if (n_floor + wgBaseGid < params.n) {
    tailIters = (params.n - 1u - n_floor - wgBaseGid) / stride + 1u;
  }
  for (var iter = 0u; iter < tailIters; iter++) {
    let id = n_floor + gid.x + iter * stride;
    let valid = id < params.n;
    let i = select(0u, id * params.x_inc, valid); // index 0 always in-bounds
    let result = ddMulProtected(alpha, DD(xHi[i], xLo[i]), lid.x);
    if (valid) {
      xHi[i] = result.hi;
      xLo[i] = result.lo;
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
const DEKKER_ZERO_SLOT: u32 = 256u;`});var To,Ro=fe(()=>{To=`

@group(0) @binding(0) var<storage, read> xHi: array<f32>;

@group(0) @binding(1) var<storage, read> xLo: array<f32>;

@group(0) @binding(2) var<storage, read_write> yHi: array<f32>;

@group(0) @binding(3) var<storage, read_write> yLo: array<f32>;

@group(0) @binding(4) var<uniform> params: Params;

struct Params {
  n: u32,
  alphaHi: f32,
  alphaLo: f32,
  x_inc: u32,
  y_inc: u32,
}


const WGS: u32 = 64;

@compute @workgroup_size(64) fn daxpy_main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wgid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  let alpha = DD(params.alphaHi, params.alphaLo);
  let stride = num_wg.x * WGS;
  let n_floor = (params.n / stride) * stride;
  let mainIters = n_floor / stride;
  for (var iter = 0u; iter < mainIters; iter++) {
    let id = gid.x + iter * stride;
    let ix = id * params.x_inc;
    let iy = id * params.y_inc;
    let prod = ddMulProtected(alpha, DD(xHi[ix], xLo[ix]), lid.x);
    let result = ddAddProtected(prod, DD(yHi[iy], yLo[iy]), lid.x);
    yHi[iy] = result.hi;
    yLo[iy] = result.lo;
  }

  // Tail is ragged (0 or 1 extra per thread) \u2014 pad to this workgroup's worst
  // case so every thread still calls ddMulProtected/ddAddProtected the same
  // number of times (their barriers need that), masking only the write.
  let wgBaseGid = wgid.x * WGS;
  var tailIters = 0u;
  if (n_floor + wgBaseGid < params.n) {
    tailIters = (params.n - 1u - n_floor - wgBaseGid) / stride + 1u;
  }
  for (var iter = 0u; iter < tailIters; iter++) {
    let id = n_floor + gid.x + iter * stride;
    let valid = id < params.n;
    let ix = select(0u, id * params.x_inc, valid); // index 0 always in-bounds
    let iy = select(0u, id * params.y_inc, valid);
    let prod = ddMulProtected(alpha, DD(xHi[ix], xLo[ix]), lid.x);
    let result = ddAddProtected(prod, DD(yHi[iy], yLo[iy]), lid.x);
    if (valid) {
      yHi[iy] = result.hi;
      yLo[iy] = result.lo;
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
}`});var Oo,Fo=fe(()=>{Oo=`

@group(0) @binding(0) var<storage, read> xHi: array<f32>;

@group(0) @binding(1) var<storage, read> xLo: array<f32>;

@group(0) @binding(2) var<storage, read_write> partialsValHi: array<f32>;

@group(0) @binding(3) var<storage, read_write> partialsValLo: array<f32>;

@group(0) @binding(4) var<storage, read_write> partialsIdx: array<u32>;

@group(0) @binding(5) var<uniform> params: Params;

struct Params {
  n: u32,
  x_inc: u32,
}


const WGS: u32 = 64;

var<workgroup> tile_val: array<DD, 64>;

var<workgroup> tile_idx: array<u32, 64>;

@compute @workgroup_size(64) fn idamax_main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wgid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  // DD(-1.0, 0.0) is a safe sentinel: any |x[i]| >= 0 beats it,
  // so workgroups with no elements lose gracefully in the epilogue.
  var best_val0 = DD(-1.0, 0.0);
  var best_idx0: u32 = 0u;
  var best_val1 = DD(-1.0, 0.0);
  var best_idx1: u32 = 0u;
  var best_val2 = DD(-1.0, 0.0);
  var best_idx2: u32 = 0u;
  var best_val3 = DD(-1.0, 0.0);
  var best_idx3: u32 = 0u;
  let stride = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);
  for (var id = gid.x; id < n4_floor; id += 4u * stride) {
    let i0 = id * params.x_inc;
    let i1 = (id + stride) * params.x_inc;
    let i2 = (id + 2u * stride) * params.x_inc;
    let i3 = (id + 3u * stride) * params.x_inc;
    let v0 = ddAbs(DD(xHi[i0], xLo[i0]));
    let v1 = ddAbs(DD(xHi[i1], xLo[i1]));
    let v2 = ddAbs(DD(xHi[i2], xLo[i2]));
    let v3 = ddAbs(DD(xHi[i3], xLo[i3]));
    if (ddGreater(v0, best_val0)) {
      best_val0 = v0;
      best_idx0 = id;
    }
    if (ddGreater(v1, best_val1)) {
      best_val1 = v1;
      best_idx1 = id + stride;
    }
    if (ddGreater(v2, best_val2)) {
      best_val2 = v2;
      best_idx2 = id + 2u * stride;
    }
    if (ddGreater(v3, best_val3)) {
      best_val3 = v3;
      best_idx3 = id + 3u * stride;
    }
  }
  for (var id = n4_floor + gid.x; id < params.n; id += stride) {
    let i = id * params.x_inc;
    let v = ddAbs(DD(xHi[i], xLo[i]));
    if (ddGreater(v, best_val0)) {
      best_val0 = v;
      best_idx0 = id;
    }
  }

  // merge 4 independent lanes; prefer lower index on tie (first occurrence wins)
  if (ddGreater(best_val1, best_val0) || (ddEqual(best_val1, best_val0) && best_idx1 < best_idx0)) {
    best_val0 = best_val1;
    best_idx0 = best_idx1;
  }
  if (ddGreater(best_val2, best_val0) || (ddEqual(best_val2, best_val0) && best_idx2 < best_idx0)) {
    best_val0 = best_val2;
    best_idx0 = best_idx2;
  }
  if (ddGreater(best_val3, best_val0) || (ddEqual(best_val3, best_val0) && best_idx3 < best_idx0)) {
    best_val0 = best_val3;
    best_idx0 = best_idx3;
  }
  tile_val[lid.x] = best_val0;
  tile_idx[lid.x] = best_idx0;
  workgroupBarrier();
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (lid.x < s) {
      let a_val = tile_val[lid.x];
      let b_val = tile_val[lid.x + s];
      if (ddGreater(b_val, a_val) || (ddEqual(b_val, a_val) && tile_idx[lid.x + s] < tile_idx[lid.x])) {
        tile_val[lid.x] = b_val;
        tile_idx[lid.x] = tile_idx[lid.x + s];
      }
    }
    workgroupBarrier();
  }
  if (lid.x == 0u) {
    partialsValHi[wgid.x] = tile_val[0].hi;
    partialsValLo[wgid.x] = tile_val[0].lo;
    partialsIdx[wgid.x] = tile_idx[0];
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


// a == b for double-double pairs \u2014 exact field equality, no rounding
// involved, so (like ddGreater) this needs no protection.
fn ddEqual(a: DD, b: DD) -> bool {
  return a.hi == b.hi && a.lo == b.lo;
}

// |a| for a double-double pair. Negation is exact (no rounding), so this is
// just a sign flip on both components \u2014 hi alone determines the pair's sign.
fn ddAbs(a: DD) -> DD {
  if (a.hi < 0.0) {
    return DD(-a.hi, -a.lo);
  }
  return a;
}

// a > b for double-double pairs. hi dominates (|lo| <= ulp(hi)/2 always), so
// comparing hi alone is correct except on an exact hi tie, when lo breaks it.
// A plain comparison, not a rounding-identity subtraction \u2014 no reassociation
// risk, so unlike twoSum/fastTwoSum this needs no protection.
fn ddGreater(a: DD, b: DD) -> bool {
  if (a.hi != b.hi) {
    return a.hi > b.hi;
  }
  return a.lo > b.lo;
}`});var Co,Ho=fe(()=>{Co=`

@group(0) @binding(0) var<storage, read> partialsValHi: array<f32>;

@group(0) @binding(1) var<storage, read> partialsValLo: array<f32>;

@group(0) @binding(2) var<storage, read> partialsIdx: array<u32>;

@group(0) @binding(3) var<storage, read_write> result: array<u32>;

const WGS: u32 = 64;

var<workgroup> tile_val: array<DD, 64>;

var<workgroup> tile_idx: array<u32, 64>;

@compute @workgroup_size(64) fn reduce_f64(@builtin(local_invocation_id) lid: vec3u) {
  let i = lid.x;
  let a_val = DD(partialsValHi[i], partialsValLo[i]);
  let b_val = DD(partialsValHi[i + WGS], partialsValLo[i + WGS]);
  if (ddGreater(b_val, a_val) || (ddEqual(b_val, a_val) && partialsIdx[i + WGS] < partialsIdx[i])) {
    tile_val[i] = b_val;
    tile_idx[i] = partialsIdx[i + WGS];
  } else {
    tile_val[i] = a_val;
    tile_idx[i] = partialsIdx[i];
  }
  workgroupBarrier();
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (i < s) {
      let c_val = tile_val[i];
      let d_val = tile_val[i + s];
      if (ddGreater(d_val, c_val) || (ddEqual(d_val, c_val) && tile_idx[i + s] < tile_idx[i])) {
        tile_val[i] = d_val;
        tile_idx[i] = tile_idx[i + s];
      }
    }
    workgroupBarrier();
  }
  if (i == 0u) {
    result[0] = tile_idx[0];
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


// a > b for double-double pairs. hi dominates (|lo| <= ulp(hi)/2 always), so
// comparing hi alone is correct except on an exact hi tie, when lo breaks it.
// A plain comparison, not a rounding-identity subtraction \u2014 no reassociation
// risk, so unlike twoSum/fastTwoSum this needs no protection.
fn ddGreater(a: DD, b: DD) -> bool {
  if (a.hi != b.hi) {
    return a.hi > b.hi;
  }
  return a.lo > b.lo;
}

// a == b for double-double pairs \u2014 exact field equality, no rounding
// involved, so (like ddGreater) this needs no protection.
fn ddEqual(a: DD, b: DD) -> bool {
  return a.hi == b.hi && a.lo == b.lo;
}`});var Wo,jo=fe(()=>{Wo=`

// srot: x = c*x + s*y,  y = -s*x + c*y
@group(0) @binding(0) var<storage, read_write> x: array<f32>;

@group(0) @binding(1) var<storage, read_write> y: array<f32>;

struct Params {
  n: u32,
  c: f32,
  s: f32,
  x_inc: u32,
  y_inc: u32,
}


@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let xi = x[id * params.x_inc];
    let yi = y[id * params.y_inc];
    x[id * params.x_inc] = params.c * xi + params.s * yi;
    y[id * params.y_inc] = -params.s * xi + params.c * yi;
  }
}`});var Vo,Ko=fe(()=>{Vo=`

@group(0) @binding(0) var<storage, read_write> xHi: array<f32>;

@group(0) @binding(1) var<storage, read_write> xLo: array<f32>;

@group(0) @binding(2) var<storage, read_write> yHi: array<f32>;

@group(0) @binding(3) var<storage, read_write> yLo: array<f32>;

@group(0) @binding(4) var<uniform> params: Params;

struct Params {
  n: u32,
  cHi: f32,
  cLo: f32,
  sHi: f32,
  sLo: f32,
  x_inc: u32,
  y_inc: u32,
}


const WGS: u32 = 64;

@compute @workgroup_size(64) fn drot_main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wgid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  let c = DD(params.cHi, params.cLo);
  let s = DD(params.sHi, params.sLo);
  let negS = DD(negf(params.sHi), negf(params.sLo));
  let stride = num_wg.x * WGS;
  let n_floor = (params.n / stride) * stride;
  let mainIters = n_floor / stride;
  for (var iter = 0u; iter < mainIters; iter++) {
    let id = gid.x + iter * stride;
    let ix = id * params.x_inc;
    let iy = id * params.y_inc;
    let xi = DD(xHi[ix], xLo[ix]);
    let yi = DD(yHi[iy], yLo[iy]);
    let xNew = ddAddProtected(ddMulProtected(c, xi, lid.x), ddMulProtected(s, yi, lid.x), lid.x);
    let yNew = ddAddProtected(ddMulProtected(negS, xi, lid.x), ddMulProtected(c, yi, lid.x), lid.x);
    xHi[ix] = xNew.hi;
    xLo[ix] = xNew.lo;
    yHi[iy] = yNew.hi;
    yLo[iy] = yNew.lo;
  }

  // Tail is ragged (0 or 1 extra per thread) \u2014 pad to this workgroup's worst
  // case so every thread in the workgroup still calls ddMulProtected/
  // ddAddProtected the same number of times (their barriers need that),
  // masking only the write.
  let wgBaseGid = wgid.x * WGS;
  var tailIters = 0u;
  if (n_floor + wgBaseGid < params.n) {
    tailIters = (params.n - 1u - n_floor - wgBaseGid) / stride + 1u;
  }
  for (var iter = 0u; iter < tailIters; iter++) {
    let id = n_floor + gid.x + iter * stride;
    let valid = id < params.n;
    let ix = select(0u, id * params.x_inc, valid); // index 0 always in-bounds
    let iy = select(0u, id * params.y_inc, valid);
    let xi = DD(xHi[ix], xLo[ix]);
    let yi = DD(yHi[iy], yLo[iy]);
    let xNew = ddAddProtected(ddMulProtected(c, xi, lid.x), ddMulProtected(s, yi, lid.x), lid.x);
    let yNew = ddAddProtected(ddMulProtected(negS, xi, lid.x), ddMulProtected(c, yi, lid.x), lid.x);
    if (valid) {
      xHi[ix] = xNew.hi;
      xLo[ix] = xNew.lo;
      yHi[iy] = yNew.hi;
      yLo[iy] = yNew.lo;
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

// Protected double-double addition \u2014 same contract as ddAdd, but exact.
fn ddAddProtected(a: DD, b: DD, threadSlot: u32) -> DD {
  let s = twoSumProtected(a.hi, b.hi, threadSlot);
  let loSum = a.lo + b.lo;
  return fastTwoSumProtected(s.hi, s.lo + loSum, threadSlot);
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
}`});var Zo,qo=fe(()=>{Zo=`

// srotm: applies modified Givens rotation H to vectors x and y.
// param[0] = flag: -1 (full H), 0 (unit diagonal), 1 (unit off-diagonal)
// param = [ flag, h11, h21, h12, h22 ]
// flag == -2 (identity/no-op) is handled in JS before dispatch reaches here.
@group(0) @binding(0) var<storage, read_write> x: array<f32>;

@group(0) @binding(1) var<storage, read_write> y: array<f32>;

@group(0) @binding(2) var<storage, read> param: array<f32>;

struct Params {
  n: u32,
  x_inc: u32,
  y_inc: u32,
}


@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  let flag = param[0];
  var h11: f32;
  var h12: f32;
  var h21: f32;
  var h22: f32;
  if (flag == -1.0) {
    // full 2x2 matrix
    h11 = param[1];
    h21 = param[2];
    h12 = param[3];
    h22 = param[4];
  } else if (flag == 0.0) {
    // diagonal fixed at 1
    h11 = 1.0;
    h21 = param[2];
    h12 = param[3];
    h22 = 1.0;
  } else if (flag == 1.0) {
    // flag == 1.0: off-diagonal fixed at +1 / -1
    h11 = param[1];
    h21 = -1.0;
    h12 = 1.0;
    h22 = param[4];
  }
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let xi = x[id * params.x_inc];
    let yi = y[id * params.y_inc];
    x[id * params.x_inc] = h11 * xi + h12 * yi;
    y[id * params.y_inc] = h21 * xi + h22 * yi;
  }
}`});var Xo,Uo=fe(()=>{Xo=`

@group(0) @binding(0) var<storage, read_write> xHi: array<f32>;

@group(0) @binding(1) var<storage, read_write> xLo: array<f32>;

@group(0) @binding(2) var<storage, read_write> yHi: array<f32>;

@group(0) @binding(3) var<storage, read_write> yLo: array<f32>;

@group(0) @binding(4) var<storage, read> paramHi: array<f32>;

@group(0) @binding(5) var<storage, read> paramLo: array<f32>;

@group(0) @binding(6) var<uniform> params: Params;

struct Params {
  n: u32,
  x_inc: u32,
  y_inc: u32,
}


const WGS: u32 = 64;

const ONE: DD = DD(1.0, 0.0);

const NEG_ONE: DD = DD(-1.0, 0.0);

@compute @workgroup_size(64) fn drotm_main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wgid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  let flag = paramHi[0]; // exact small integer (-1, 0, or 1) \u2014 lo is always 0
  var h11: DD;
  var h12: DD;
  var h21: DD;
  var h22: DD;
  if (flag == -1.0) {
    // full 2x2 matrix
    h11 = DD(paramHi[1], paramLo[1]);
    h21 = DD(paramHi[2], paramLo[2]);
    h12 = DD(paramHi[3], paramLo[3]);
    h22 = DD(paramHi[4], paramLo[4]);
  } else if (flag == 0.0) {
    // diagonal fixed at 1
    h11 = ONE;
    h21 = DD(paramHi[2], paramLo[2]);
    h12 = DD(paramHi[3], paramLo[3]);
    h22 = ONE;
  } else {
    // flag == 1.0: off-diagonal fixed at +1 / -1
    h11 = DD(paramHi[1], paramLo[1]);
    h21 = NEG_ONE;
    h12 = ONE;
    h22 = DD(paramHi[4], paramLo[4]);
  }
  let stride = num_wg.x * WGS;
  let n_floor = (params.n / stride) * stride;
  let mainIters = n_floor / stride;
  for (var iter = 0u; iter < mainIters; iter++) {
    let id = gid.x + iter * stride;
    let ix = id * params.x_inc;
    let iy = id * params.y_inc;
    let xi = DD(xHi[ix], xLo[ix]);
    let yi = DD(yHi[iy], yLo[iy]);
    let xNew = ddAddProtected(ddMulProtected(h11, xi, lid.x), ddMulProtected(h12, yi, lid.x), lid.x);
    let yNew = ddAddProtected(ddMulProtected(h21, xi, lid.x), ddMulProtected(h22, yi, lid.x), lid.x);
    xHi[ix] = xNew.hi;
    xLo[ix] = xNew.lo;
    yHi[iy] = yNew.hi;
    yLo[iy] = yNew.lo;
  }

  // Tail is ragged (0 or 1 extra per thread) \u2014 pad to this workgroup's worst
  // case so every thread in the workgroup still calls ddMulProtected/
  // ddAddProtected the same number of times (their barriers need that),
  // masking only the write.
  let wgBaseGid = wgid.x * WGS;
  var tailIters = 0u;
  if (n_floor + wgBaseGid < params.n) {
    tailIters = (params.n - 1u - n_floor - wgBaseGid) / stride + 1u;
  }
  for (var iter = 0u; iter < tailIters; iter++) {
    let id = n_floor + gid.x + iter * stride;
    let valid = id < params.n;
    let ix = select(0u, id * params.x_inc, valid); // index 0 always in-bounds
    let iy = select(0u, id * params.y_inc, valid);
    let xi = DD(xHi[ix], xLo[ix]);
    let yi = DD(yHi[iy], yLo[iy]);
    let xNew = ddAddProtected(ddMulProtected(h11, xi, lid.x), ddMulProtected(h12, yi, lid.x), lid.x);
    let yNew = ddAddProtected(ddMulProtected(h21, xi, lid.x), ddMulProtected(h22, yi, lid.x), lid.x);
    if (valid) {
      xHi[ix] = xNew.hi;
      xLo[ix] = xNew.lo;
      yHi[iy] = yNew.hi;
      yLo[iy] = yNew.lo;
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


// Protected double-double addition \u2014 same contract as ddAdd, but exact.
fn ddAddProtected(a: DD, b: DD, threadSlot: u32) -> DD {
  let s = twoSumProtected(a.hi, b.hi, threadSlot);
  let loSum = a.lo + b.lo;
  return fastTwoSumProtected(s.hi, s.lo + loSum, threadSlot);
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
}`});var Yo,$o=fe(()=>{Yo=`

@group(0) @binding(0) var<storage, read> xHi: array<f32>;

@group(0) @binding(1) var<storage, read> xLo: array<f32>;

@group(0) @binding(2) var<storage, read_write> partials: array<f32>; // PARTIAL_LEN per workgroup

@group(0) @binding(3) var<uniform> params: Params;

struct Params {
  n: u32,
  x_inc: u32,
}


const WGS: u32 = 64;

// Per-workgroup partial: big.hi, big.lo, med.hi, med.lo, sml.hi, sml.lo, flag.
const PARTIAL_LEN: u32 = 7;

// Thresholds and scales (powers of two) \u2014 see the header for the DD-specific
// small side; TBIG/SBIG are snrm2.wgsl's.
const TSML: f32 = 0x1p-38f;

const TBIG: f32 = 0x1p50f;

const SSML: f32 = 0x1p64f;

const SBIG: f32 = 0x1p-76f;

struct Acc3 {
  big: DD,
  med: DD,
  sml: DD,
  flag: f32,
}


fn ddSelect(a: DD, b: DD, cond: bool) -> DD {
  return DD(select(a.hi, b.hi, cond), select(a.lo, b.lo, cond));
}

// Bit-pattern tests: \`v != v\` style checks can be folded away by a shader
// compiler that assumes no NaNs (it was, for snrm2, on NVIDIA/Vulkan).
fn isNan(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) > 0x7f800000u;
}

fn isInf(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0x7f800000u;
}

// Adds one element to the accumulators. Every thread makes the same two
// protected calls whatever the element's magnitude.
fn accumProtected(acc: Acc3, xi: DD, threadSlot: u32) -> Acc3 {
  let ax = ddAbs(xi);
  let nan = isNan(ax.hi);
  let inf = isInf(ax.hi);
  let finite = !(nan || inf);
  let big = finite && ax.hi > TBIG;
  let sml = finite && ax.hi < TSML;
  let med = finite && !big && !sml;
  let s = select(select(1.0, SSML, sml), SBIG, big);
  let y = DD(select(0.0, ax.hi * s, finite), select(0.0, ax.lo * s, finite));
  let sq = ddMulProtected(y, y, threadSlot);
  let dest = ddSelect(ddSelect(acc.med, acc.sml, sml), acc.big, big);
  let sum = ddAddProtected(dest, sq, threadSlot);
  return Acc3(ddSelect(acc.big, sum, big), ddSelect(acc.med, sum, med), ddSelect(acc.sml, sum, sml), max(acc.flag, select(select(0.0, 1.0, inf), 2.0, nan)));
}

// Partials merge by addition \u2014 their scales are fixed powers of two.
fn mergeProtected(a: Acc3, b: Acc3, threadSlot: u32) -> Acc3 {
  return Acc3(ddAddProtected(a.big, b.big, threadSlot), ddAddProtected(a.med, b.med, threadSlot), ddAddProtected(a.sml, b.sml, threadSlot), max(a.flag, b.flag));
}

const ZERO3 = Acc3(DD(0.0, 0.0), DD(0.0, 0.0), DD(0.0, 0.0), 0.0);

var<workgroup> tile: array<f32, 448>; // WGS \xD7 PARTIAL_LEN

fn tileLoad(i: u32) -> Acc3 {
  let b = i * PARTIAL_LEN;
  return Acc3(DD(tile[b], tile[b + 1u]), DD(tile[b + 2u], tile[b + 3u]), DD(tile[b + 4u], tile[b + 5u]), tile[b + 6u]);
}

fn tileStore(i: u32, v: Acc3) {
  let b = i * PARTIAL_LEN;
  tile[b] = v.big.hi;
  tile[b + 1u] = v.big.lo;
  tile[b + 2u] = v.med.hi;
  tile[b + 3u] = v.med.lo;
  tile[b + 4u] = v.sml.hi;
  tile[b + 5u] = v.sml.lo;
  tile[b + 6u] = v.flag;
}

@compute @workgroup_size(64) fn dnrm2_main(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(workgroup_id) wgid: vec3u, @builtin(num_workgroups) num_wg: vec3u) {
  var acc0 = ZERO3;
  var acc1 = ZERO3;
  var acc2 = ZERO3;
  var acc3 = ZERO3;
  let stride = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);

  // Same trip count for every thread, driven by a counter (protected ops'
  // barriers need a provably-uniform loop bound) \u2014 see dasum.wesl.
  let mainIters = n4_floor / (4u * stride);
  for (var iter = 0u; iter < mainIters; iter++) {
    let id = gid.x + iter * 4u * stride;
    let i0 = id * params.x_inc;
    let i1 = (id + stride) * params.x_inc;
    let i2 = (id + 2u * stride) * params.x_inc;
    let i3 = (id + 3u * stride) * params.x_inc;
    acc0 = accumProtected(acc0, DD(xHi[i0], xLo[i0]), lid.x);
    acc1 = accumProtected(acc1, DD(xHi[i1], xLo[i1]), lid.x);
    acc2 = accumProtected(acc2, DD(xHi[i2], xLo[i2]), lid.x);
    acc3 = accumProtected(acc3, DD(xHi[i3], xLo[i3]), lid.x);
  }

  // Tail is ragged (0-3 extra per thread) \u2014 pad to this workgroup's worst
  // case, masking an invalid element to exactly 0 (contributes nothing).
  let wgBaseGid = wgid.x * WGS;
  var tailIters = 0u;
  if (n4_floor + wgBaseGid < params.n) {
    tailIters = (params.n - 1u - n4_floor - wgBaseGid) / stride + 1u;
  }
  for (var iter = 0u; iter < tailIters; iter++) {
    let id = n4_floor + gid.x + iter * stride;
    let valid = id < params.n;
    let i = select(0u, id * params.x_inc, valid); // index 0 always in-bounds
    let v = DD(select(0.0, xHi[i], valid), select(0.0, xLo[i], valid));
    acc0 = accumProtected(acc0, v, lid.x);
  }
  let combined = mergeProtected(mergeProtected(acc0, acc1, lid.x), mergeProtected(acc2, acc3, lid.x), lid.x);
  tileStore(lid.x, combined);
  workgroupBarrier();

  // Inactive threads merge against a throwaway partner and discard it
  // (mergeProtected must be called unconditionally by every thread).
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    let partner = select(lid.x, lid.x + s, lid.x < s);
    let merged = mergeProtected(tileLoad(lid.x), tileLoad(partner), lid.x);
    workgroupBarrier(); // all threads must read tile[] above before any write below
    if (lid.x < s) {
      tileStore(lid.x, merged);
    }
    workgroupBarrier();
  }
  if (lid.x < PARTIAL_LEN) {
    partials[wgid.x * PARTIAL_LEN + lid.x] = tile[lid.x];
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


// |a| for a double-double pair. Negation is exact (no rounding), so this is
// just a sign flip on both components \u2014 hi alone determines the pair's sign.
fn ddAbs(a: DD) -> DD {
  if (a.hi < 0.0) {
    return DD(-a.hi, -a.lo);
  }
  return a;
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
}`});var Qo,Jo=fe(()=>{Qo=`

@group(0) @binding(0) var<storage, read> partials: array<f32>;

@group(0) @binding(1) var<storage, read_write> resultHi: array<f32, 1>;

@group(0) @binding(2) var<storage, read_write> resultLo: array<f32, 1>;

const WGS: u32 = 64;

const PARTIAL_LEN: u32 = 7; // must match dnrm2.wesl

const SSML: f32 = 0x1p64f; // must match dnrm2.wesl

const SBIG: f32 = 0x1p-76f; // must match dnrm2.wesl

const SBIG_SQ_EXP: i32 = -152; // log2(SBIG\xB2)

struct Acc3 {
  big: DD,
  med: DD,
  sml: DD,
  flag: f32,
}


// v \xB7 2^e by editing the exponent bits: exact, and nothing for a compiler to
// fold. Not ldexp(): HLSL has no exact one \u2014 it's defined as v * 2^e, and
// 2^-152 is below f32's range, so the product can come out 0 (snrm2/dnrm2
// dropped their medium sums that way on D3D12 WARP). Zero and results below
// f32's normal range give a signed 0, overflow a signed Inf; Inf and NaN pass
// through. Same as reduction/scaledSum.wgsl's.
fn ldexpBits(v: f32, e: i32) -> f32 {
  let bits = bitcast<u32>(v);
  let sign = bits & 0x80000000u;
  let ev = i32((bits >> 23u) & 0xffu);
  if (ev == 255) {
    return v;
  }
  let en = ev + e;
  if (ev == 0 || en <= 0) {
    return bitcast<f32>(sign);
  }
  if (en >= 255) {
    return bitcast<f32>(sign | 0x7f800000u);
  }
  return bitcast<f32>((bits & 0x807fffffu) | (u32(en) << 23u));
}

fn ddSelect(a: DD, b: DD, cond: bool) -> DD {
  return DD(select(a.hi, b.hi, cond), select(a.lo, b.lo, cond));
}

// Exact scaling of a DD value by a power of two.
fn ddScale(a: DD, s: f32) -> DD {
  return DD(a.hi * s, a.lo * s);
}

fn mergeProtected(a: Acc3, b: Acc3, threadSlot: u32) -> Acc3 {
  return Acc3(ddAddProtected(a.big, b.big, threadSlot), ddAddProtected(a.med, b.med, threadSlot), ddAddProtected(a.sml, b.sml, threadSlot), max(a.flag, b.flag));
}

fn partialAt(i: u32) -> Acc3 {
  let b = i * PARTIAL_LEN;
  return Acc3(DD(partials[b], partials[b + 1u]), DD(partials[b + 2u], partials[b + 3u]), DD(partials[b + 4u], partials[b + 5u]), partials[b + 6u]);
}

var<workgroup> tile: array<f32, 448>; // WGS \xD7 PARTIAL_LEN

fn tileLoad(i: u32) -> Acc3 {
  let b = i * PARTIAL_LEN;
  return Acc3(DD(tile[b], tile[b + 1u]), DD(tile[b + 2u], tile[b + 3u]), DD(tile[b + 4u], tile[b + 5u]), tile[b + 6u]);
}

fn tileStore(i: u32, v: Acc3) {
  let b = i * PARTIAL_LEN;
  tile[b] = v.big.hi;
  tile[b + 1u] = v.big.lo;
  tile[b + 2u] = v.med.hi;
  tile[b + 3u] = v.med.lo;
  tile[b + 4u] = v.sml.hi;
  tile[b + 5u] = v.sml.lo;
  tile[b + 6u] = v.flag;
}

@compute @workgroup_size(64) fn reduce_scaled_f64(@builtin(local_invocation_id) lid: vec3u) {
  let i = lid.x;
  tileStore(i, mergeProtected(partialAt(i), partialAt(i + WGS), i));
  workgroupBarrier();
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    let partner = select(i, i + s, i < s);
    let merged = mergeProtected(tileLoad(i), tileLoad(partner), i);
    workgroupBarrier();
    if (i < s) {
      tileStore(i, merged);
    }
    workgroupBarrier();
  }

  // Final combine \u2014 every thread computes it (protected ops), thread 0 writes.
  let t = tileLoad(0u);
  let medLive = t.med.hi > 0.0;
  let one = DD(1.0, 0.0);

  // Medium's norm (0 if empty; ddSqrtProtected handles 0 exactly).
  let rMed = ddSqrtProtected(t.med, i);

  // Case big: medium in big's units is amed\xB7SBIG\xB2 = amed\xB72^-152 \u2014 one exact
  // exponent shift (ldexpBits). Never as (amed\xB7SBIG)\xB7SBIG: a compiler may fold that into
  // amed\xB7(SBIG\xB7SBIG), and the constant 2^-152 underflows f32 to 0 (it did,
  // on NVIDIA/Vulkan). Not via sqrt(amed) squared either: the DD sqrt is
  // markedly less accurate on some backends. If the scaled value underflows,
  // medium was below big's rounding anyway (big's smallest square is 2^-52).
  let medInBig = DD(ldexpBits(t.med.hi, SBIG_SQ_EXP), ldexpBits(t.med.lo, SBIG_SQ_EXP));
  let bigTotal = ddAddProtected(t.big, medInBig, i);
  let resBig = ddScale(ddSqrtProtected(bigTotal, i), 1.0 / SBIG);

  // Case small: with medium present, the two meet through their roots,
  // ymax\xB7sqrt(1 + (ymin/ymax)\xB2); alone, small's root scaled back down.
  let rSml = ddScale(ddSqrtProtected(t.sml, i), 1.0 / SSML);
  let smlBigger = ddGreater(rSml, rMed);
  let ymax = ddSelect(rMed, rSml, smlBigger);
  let ymin = ddSelect(rSml, rMed, smlBigger);
  let q = ddDivProtected(ymin, ddSelect(ymax, one, ymax.hi == 0.0), i);
  let q2 = ddMulProtected(q, q, i);
  let resMix = ddMulProtected(ymax, ddSqrtProtected(ddAddProtected(one, q2, i), i), i);
  let resSml = ddSelect(rSml, resMix, medLive);
  var res = ddSelect(ddSelect(rMed, resSml, t.sml.hi > 0.0), resBig, t.big.hi > 0.0);
  // Built from a runtime value: a const-expression that evaluates to Inf or
  // NaN is a shader-creation error in WGSL.
  let rt = i & 0u;
  let inf = bitcast<f32>(0x7f800000u | rt);
  let nan = bitcast<f32>(0x7fc00000u | rt);
  res = ddSelect(res, DD(inf, 0.0), t.flag >= 1.0);
  res = ddSelect(res, DD(nan, 0.0), t.flag >= 2.0);
  if (i == 0u) {
    resultHi[0] = res.hi;
    resultLo[0] = res.lo;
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
}

fn ddSqrtProtected(a: DD, threadSlot: u32) -> DD {
  let isZero = a.hi == 0.0;
  let x0 = sqrt(a.hi);
  let x0sq = twoProdBit(x0, x0);
  let r = ddSubProtected(a, x0sq, threadSlot);
  let safeDenom = select(2.0 * x0, 1.0, isZero);
  let correction = r.hi / safeDenom;
  let result = ddAddProtected(DD(x0, 0.0), DD(correction, 0.0), threadSlot);
  // sqrt(+Inf) = +Inf and sqrt(NaN or negative) = NaN are exact as x0 \u2014
  // refining them would go through Inf - Inf.
  let direct = isZero || !isFiniteF(x0);
  return DD(select(result.hi, x0, direct), select(result.lo, 0.0, direct));
}

// a > b for double-double pairs. hi dominates (|lo| <= ulp(hi)/2 always), so
// comparing hi alone is correct except on an exact hi tie, when lo breaks it.
// A plain comparison, not a rounding-identity subtraction \u2014 no reassociation
// risk, so unlike twoSum/fastTwoSum this needs no protection.
fn ddGreater(a: DD, b: DD) -> bool {
  if (a.hi != b.hi) {
    return a.hi > b.hi;
  }
  return a.lo > b.lo;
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

// Double-double subtraction \u2014 a - b, via exact negation (a sign-bit flip,
// no rounding) then ddAddProtected. Same protection contract.
fn ddSubProtected(a: DD, b: DD, threadSlot: u32) -> DD {
  return ddAddProtected(a, DD(negf(b.hi), negf(b.lo)), threadSlot);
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
}`});var st,ea=fe(()=>{st=`

// reduce_partials: y[i] = alpha * \u03A3_c partial[c*n + i] + beta * y[i]
// Second pass for the split-row (split-K) Level 2 kernels (strmv_t,
// sgemv_t): they spread one output's dot product across \`chunks\`
// workgroups for memory parallelism, each writing its share to its own
// partial slot (WGSL has no f32 atomics). Reads are coalesced across i.
@group(0) @binding(0) var<storage, read> partial: array<f32>;

@group(0) @binding(1) var<storage, read_write> y: array<f32>;

struct Params {
  n: u32,
  chunks: u32,
  incy: u32,
  alpha: f32,
  beta: f32,
}


@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64u;

@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  for (var i = gid.x; i < params.n; i += nwg.x * WGS) {
    var s = 0.0f;
    for (var c = 0u; c < params.chunks; c++) {
      s += partial[c * params.n + i];
    }
    let yi = i * params.incy;
    // BLAS beta==0 semantics: y is written, not accumulated \u2014 must not read y.
    // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
    // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
    let acc = select(params.alpha * s, 0.0, params.alpha == 0.0);
    y[yi] = select(acc, acc + params.beta * y[yi], params.beta != 0.0);
  }
}`});var ta,ra=fe(()=>{ta=`

// sgemv_n: y = alpha * A * x + beta * y  (A is m\xD7n row-major, no-transpose)
//
// One workgroup per output row, with a grid-stride outer loop so the shader
// still covers all rows when m exceeds maxComputeWorkgroupsPerDimension.
// Threads stride through A[row, :] and x with coalesced reads (consecutive
// threads \u2192 consecutive addresses). Four independent accumulators let the GPU
// pipeline memory requests across iterations (ILP=4), hiding the
// global-memory latency.
@group(0) @binding(0) var<storage, read> A: array<f32>;

@group(0) @binding(1) var<storage, read> x: array<f32>;

@group(0) @binding(2) var<storage, read_write> y: array<f32>;

struct Params {
  m: u32,
  n: u32,
  alpha: f32,
  beta: f32,
  incx: u32,
  incy: u32,
  lda: u32,
}


@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;

var<workgroup> scratch: array<f32, 64>;

@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wgid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  // Grid-stride loop: each workgroup handles ceil(m / nwg.x) rows.
  for (var row = wgid.x; row < params.m; row += nwg.x) {
    let row_base = row * params.lda;
    var acc0: f32 = 0.0;
    var acc1: f32 = 0.0;
    var acc2: f32 = 0.0;
    var acc3: f32 = 0.0;

    // 4-unrolled loop: each iteration issues 4 independent loads for A and x.
    // The accumulators are independent so the GPU can overlap the memory
    // requests rather than serialising them behind a dependency chain.
    let n4_floor = (params.n / (4u * WGS)) * (4u * WGS);
    for (var j: u32 = lid.x; j < n4_floor; j += 4u * WGS) {
      acc0 += A[row_base + j] * x[j * params.incx];
      acc1 += A[row_base + j + WGS] * x[(j + WGS) * params.incx];
      acc2 += A[row_base + j + 2u * WGS] * x[(j + 2u * WGS) * params.incx];
      acc3 += A[row_base + j + 3u * WGS] * x[(j + 3u * WGS) * params.incx];
    }
    // Scalar tail: at most 3*WGS elements left after the unrolled block.
    for (var j: u32 = n4_floor + lid.x; j < params.n; j += WGS) {
      acc0 += A[row_base + j] * x[j * params.incx];
    }

    // Parallel reduction: 64 \u2192 32 \u2192 16 \u2192 8 \u2192 4 \u2192 2 \u2192 1
    scratch[lid.x] = acc0 + acc1 + acc2 + acc3;
    workgroupBarrier();
    for (var stride = WGS >> 1u; stride > 0u; stride >>= 1u) {
      if lid.x < stride {
        scratch[lid.x] += scratch[lid.x + stride];
      }
      workgroupBarrier();
    }
    if lid.x == 0u {
      let yi = row * params.incy;
      // BLAS beta==0 semantics: y is written, not accumulated \u2014 must not read y.
      // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
      // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
      let acc = select(params.alpha * scratch[0], 0.0, params.alpha == 0.0);
      y[yi] = select(acc, acc + params.beta * y[yi], params.beta != 0.0);
    }
    // All 64 threads must agree before the next row reuses scratch[].
    workgroupBarrier();
  }
}`});var aa,oa=fe(()=>{aa=`

// sgemv_t: y = alpha * A^T * x + beta * y  (A is m\xD7n row-major, transposed)
// One thread per column of A (one element of y, length n): at each row j the
// 64 lanes of a workgroup read A[j*lda + col..col+63] \u2014 contiguous, coalesced.
//
// Rows (length m) are split into chunks along wid.y (split-K): with only one
// thread per output, n=4096 is just 4096 threads each walking every row \u2014
// too few memory requests in flight to saturate bandwidth. Each chunk writes
// its share to partial[chunk*n + col] and reduce_partials.wgsl sums them and
// applies alpha/beta. A single chunk (\`direct\` = 1) skips the second pass and
// writes y here instead. Four independent accumulators keep A reads
// pipelined within a thread (ILP=4).
@group(0) @binding(0) var<storage, read> A: array<f32>;

@group(0) @binding(1) var<storage, read> x: array<f32>;

@group(0) @binding(2) var<storage, read_write> out: array<f32>; // y, or partials

struct Params {
  m: u32,
  n: u32,
  alpha: f32,
  beta: f32,
  incx: u32,
  incy: u32,
  lda: u32,
  chunkRows: u32,
  direct: u32, // 1 = single chunk, write y directly
}


@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v == 0.0\` can't be trusted to keep NaN out.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

// Reference BLAS (and stdlib) runs this transposed product column by column
// and skips a column whose x entry is 0, so 0 \xB7 Infinity or 0 \xB7 NaN in that
// column of A never happens: a term with x = \xB10 is exactly 0 here.
// A is zeroed where x is (not the product selected away \u2014 measured 2x slower
// in strmv_t), making the term 0 \xB7 0.
fn term(a: f32, xv: f32) -> f32 {
  return select(a, 0.0, isZeroBits(xv)) * xv;
}

@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u) {
  let col = wid.x * WGS + lid.x;
  if (col >= params.n) {
    return;
  } // no barriers below, so an early exit is safe
  let jStart = wid.y * params.chunkRows;
  let jEnd = min(jStart + params.chunkRows, params.m);
  var acc0: f32 = 0.0;
  var acc1: f32 = 0.0;
  var acc2: f32 = 0.0;
  var acc3: f32 = 0.0;
  var j = jStart;
  while (j + 3u < jEnd) {
    acc0 += term(A[j * params.lda + col], x[j * params.incx]);
    acc1 += term(A[(j + 1u) * params.lda + col], x[(j + 1u) * params.incx]);
    acc2 += term(A[(j + 2u) * params.lda + col], x[(j + 2u) * params.incx]);
    acc3 += term(A[(j + 3u) * params.lda + col], x[(j + 3u) * params.incx]);
    j += 4u;
  }
  while (j < jEnd) {
    acc0 += term(A[j * params.lda + col], x[j * params.incx]);
    j += 1u;
  }
  let sum = (acc0 + acc1) + (acc2 + acc3);
  if (params.direct == 1u) {
    let yi = col * params.incy;
    // BLAS beta==0 semantics: y is written, not accumulated \u2014 must not read y.
    // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
    // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
    let acc = select(params.alpha * sum, 0.0, params.alpha == 0.0);
    out[yi] = select(acc, acc + params.beta * out[yi], params.beta != 0.0);
  } else {
    out[wid.y * params.n + col] = sum;
  }
}`});var Lr,ia=fe(()=>{Lr=`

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
}`});var na,sa=fe(()=>{na=`

// ssymv (pass 1 of 2): y = alpha * A * x + beta * y, A n\xD7n symmetric with only
// its lower (uplo=0) or upper (uplo=1) triangle stored.
//
// Tiled over the stored triangle: one workgroup per TILE\xD7TILE tile, read once
// with coalesced loads into registers, then applied twice \u2014 as tile\xB7x (to the
// tile's rows) and, for off-diagonal tiles, as tile\u1D40\xB7x (to its columns: the
// mirrored half A[j,i] = A[i,j]). So A is read once, half of n\xB2, and never
// through a strided column walk. (The per-row kernel this replaced read all
// n\xB2 elements, the mirrored half lda-strided.)
//
// Several tiles feed the same rows, and WGSL has no f32 atomics, so each
// contribution goes to its own partial slot and reduce_partials.wgsl sums
// them and applies alpha/beta. With p >= q the stored-block pair of a tile:
// the tile adds slot q to block p's rows and slot p to block q's rows (one
// slot only, p, when p == q). Every (block, slot) pair is written exactly
// once, so \`partial\` needs no clearing.
//
// x must be unit-stride (ssymv.mjs packs a strided x first).
@group(0) @binding(0) var<storage, read> A: array<f32>;

@group(0) @binding(1) var<storage, read> x: array<f32>;

@group(0) @binding(2) var<storage, read_write> partial: array<f32>;

struct Params {
  n: u32,
  lda: u32,
  uplo: u32, // 0 = lower, 1 = upper
  numBlocks: u32,
}


@group(0) @binding(3) var<uniform> params: Params;

const TILE: u32 = 32u;

const ROWS_PER_THREAD: u32 = 4u; // TILE / workgroup height (8)

var<workgroup> xr: array<f32, 32>; // x over the tile's rows

var<workgroup> xc: array<f32, 32>; // x over the tile's columns

var<workgroup> rowRed: array<f32, 1056>; // TILE x (TILE+1): per-element row products

var<workgroup> rowRed2: array<f32, 256>; // TILE x 8: row partials, 4 columns each

var<workgroup> colRed: array<f32, 256>; // 8 x TILE: column partials, 4 rows each

@compute @workgroup_size(32, 8) fn main(@builtin(workgroup_id) wid: vec3u, @builtin(num_workgroups) nwg: vec3u, @builtin(local_invocation_index) tid: u32, @builtin(local_invocation_id) lid: vec3u) {
  // Only the stored triangle's tiles are dispatched: linear tile index t over
  // T(T+1)/2 tiles (laid out 2D to stay under the per-dimension limit) \u2192 the
  // block pair (p, q), q <= p, row by row: t = p(p+1)/2 + q.
  let t = wid.y * nwg.x + wid.x;
  if (t >= params.numBlocks * (params.numBlocks + 1u) / 2u) {
    return;
  } // whole workgroup: uniform
  var p = u32((sqrt(8.0 * f32(t) + 1.0) - 1.0) * 0.5);
  // f32 sqrt can land one off near a row boundary \u2014 correct it exactly.
  if (p * (p + 1u) / 2u > t) {
    p -= 1u;
  }
  if ((p + 1u) * (p + 2u) / 2u <= t) {
    p += 1u;
  }
  let q = t - p * (p + 1u) / 2u;
  let n = params.n;
  let lower = params.uplo == 0u;
  let diag = p == q;
  // Stored tile at block (p, q) for lower, (q, p) for upper.
  let rb = select(q, p, lower);
  let cb = select(p, q, lower);
  let r0 = rb * TILE;
  let c0 = cb * TILE;
  let tx = lid.x;
  let ty = lid.y;
  if (ty == 0u) {
    xr[tx] = select(0.0, x[min(r0 + tx, n - 1u)], r0 + tx < n);
  }
  if (ty == 1u) {
    xc[tx] = select(0.0, x[min(c0 + tx, n - 1u)], c0 + tx < n);
  }
  workgroupBarrier();

  // Each thread loads rows ty, ty+8, ty+16, ty+24 of column tx \u2014 32 lanes per
  // row, so each warp reads one contiguous 128-byte row segment \u2014 and keeps
  // them in registers. A diagonal tile has only one triangle stored: a stored
  // element feeds its own row, a strictly-stored one also feeds its mirror
  // (column) \u2014 the same two sums as an off-diagonal tile, just masked.
  var colPart = 0.0f;
  for (var k = 0u; k < ROWS_PER_THREAD; k++) {
    let r = ty + 8u * k;
    let gr = r0 + r;
    let gc = c0 + tx;
    let a = select(0.0, A[min(gr, n - 1u) * params.lda + min(gc, n - 1u)], gr < n && gc < n);
    let stored = !diag || select(tx >= r, tx <= r, lower);
    let strict = !diag || select(tx > r, tx < r, lower);
    rowRed[r * (TILE + 1u) + tx] = select(0.0, a, stored) * xc[tx];
    colPart += select(0.0, a, strict) * xr[r];
  }
  colRed[ty * TILE + tx] = colPart;
  workgroupBarrier();

  // Row sums: 8 lanes per row each add 4 columns, then one lane adds the 8.
  let row = tid / 8u;
  let seg = tid % 8u;
  let base = row * (TILE + 1u) + seg * 4u;
  rowRed2[row * 8u + seg] = (rowRed[base] + rowRed[base + 1u]) + (rowRed[base + 2u] + rowRed[base + 3u]);
  workgroupBarrier();
  if (ty == 0u) {
    var rs = 0.0f;
    var cs = 0.0f;
    for (var k = 0u; k < 8u; k++) {
      rs += rowRed2[tx * 8u + k];
      cs += colRed[k * TILE + tx];
    }
    if (diag) {
      // Both sums land on the same rows (and slot) for a diagonal tile.
      if (r0 + tx < n) {
        partial[p * n + r0 + tx] = rs + cs;
      }
    } else {
      // tile \xB7 x \u2192 the tile's rows (block rb), slot cb
      if (r0 + tx < n) {
        partial[cb * n + r0 + tx] = rs;
      }
      // tile\u1D40 \xB7 x \u2192 the tile's columns (block cb), slot rb
      if (c0 + tx < n) {
        partial[rb * n + c0 + tx] = cs;
      }
    }
  }
}`});var ua,la=fe(()=>{ua=`

// strmv: y = A * x \u2014 strmv's no-transpose path (transpose runs strmv_t.wgsl).
// A is n\xD7n triangular, lower (uplo=0) or upper (uplo=1) triangle stored.
// diag=1 (unit) treats the diagonal as 1 without reading A's diagonal values.
// One workgroup per row, grid-stride outer loop.
@group(0) @binding(0) var<storage, read> A: array<f32>;

@group(0) @binding(1) var<storage, read> x: array<f32>;

@group(0) @binding(2) var<storage, read_write> y: array<f32>;

struct Params {
  n: u32,
  incx: u32,
  incy: u32,
  lda: u32,
  trans: u32, // unused \u2014 always 0 here; kept so the Params layout is unchanged
  uplo: u32, // 0 = lower, 1 = upper
  diag: u32, // 0 = non-unit, 1 = unit
}


@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;

var<workgroup> scratch: array<f32, 64>;

const ALIGN_MASK: u32 = ~31u;

@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wgid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  for (var i = wgid.x; i < params.n; i += nwg.x) {
    var acc = 0.0f;

    // y[i] = \u03A3_j A[i,j] * x[j] over the stored range: lower j <= i, upper j >= i.
    // Walked in aligned absolute indices \u2014 see ssyr.wgsl for why.
    let row_base = i * params.lda;
    let first = row_base + select(i, 0u, params.uplo == 0u);
    let last = row_base + select(params.n, i + 1u, params.uplo == 0u);
    for (var idx = (first & ALIGN_MASK) + lid.x; idx < last; idx += WGS) {
      if (idx >= first) {
        let j = idx - row_base;
        // unit diagonal: use 1 instead of A's actual diagonal value
        let aVal = select(A[idx], 1.0, params.diag == 1u && j == i);
        acc += aVal * x[j * params.incx];
      }
    }

    // Parallel reduction: 64 \u2192 1
    scratch[lid.x] = acc;
    workgroupBarrier();
    for (var stride = WGS >> 1u; stride > 0u; stride >>= 1u) {
      if lid.x < stride {
        scratch[lid.x] += scratch[lid.x + stride];
      }
      workgroupBarrier();
    }
    if lid.x == 0u {
      y[i * params.incy] = scratch[0];
    }
  }
}`});var fa,da=fe(()=>{fa=`

// strmv_t: y = A^T * x for triangular A \u2014 strmv's transpose path, in the
// kernel's row-major frame (strmv.mjs has already folded layout into
// uplo/trans). y[i] = \u03A3_j A[j,i] * x[j] over the stored range: j >= i for
// lower, j <= i for upper.
//
// One thread per output i (a column of A), so at each step j the 64 lanes
// of a workgroup read A[j*lda + i..i+63] \u2014 contiguous, coalesced. strmv.wgsl
// used one workgroup per i with lanes walking j, which strided every lane by
// lda (one memory transaction per element).
//
// Rows are split into chunks along wid.y (split-K) so there are enough
// workgroups in flight to saturate memory; each chunk writes its share to
// partial[chunk*n + i] and reduce_partials.wgsl sums them. With a single
// chunk (\`direct\` = 1) the result goes straight to y and no second pass runs.
//
// Lanes outside a column's stored range (or past n) keep loading \u2014 their
// term is selected to 0 \u2014 so the warp stays converged and coalesced.
@group(0) @binding(0) var<storage, read> A: array<f32>;

@group(0) @binding(1) var<storage, read> x: array<f32>;

@group(0) @binding(2) var<storage, read_write> out: array<f32>; // y, or partials

struct Params {
  n: u32,
  incx: u32,
  incy: u32,
  lda: u32,
  uplo: u32, // 0 = lower, 1 = upper
  diag: u32, // 0 = non-unit, 1 = unit
  chunkRows: u32,
  direct: u32, // 1 = single chunk, write y directly
}


@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v == 0.0\` can't be trusted to keep NaN out.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

fn term(j: u32, i: u32, ic: u32, iOK: bool) -> f32 {
  let inRange = select(j <= i, j >= i, params.uplo == 0u);
  var a = A[j * params.lda + ic];
  if (params.diag == 1u && j == i) {
    a = 1.0;
  }
  let xv = x[j * params.incx];
  // Reference BLAS (and stdlib) runs this transposed product column by column
  // and skips a column whose x entry is 0, so 0 \xB7 Infinity or 0 \xB7 NaN in that
  // column of A never happens: A is zeroed where x is, making the term 0 \xB7 0
  // (selecting the product away instead measured ~2x slower).
  a = select(a, 0.0, isZeroBits(xv));
  return select(0.0, a * xv, inRange && iOK);
}

@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u) {
  let tileStart = wid.x * WGS;
  let i = tileStart + lid.x;
  let iOK = i < params.n;
  let ic = min(i, params.n - 1u); // in-bounds column for masked lanes

  // Rows this chunk covers, narrowed to what any column in the tile can use.
  let chunkStart = wid.y * params.chunkRows;
  var jStart = chunkStart;
  var jEnd = min(chunkStart + params.chunkRows, params.n);
  if (params.uplo == 0u) {
    jStart = max(jStart, tileStart);
  } else {
    jEnd = min(jEnd, tileStart + WGS);
  }
  var acc0 = 0.0f;
  var acc1 = 0.0f;
  var acc2 = 0.0f;
  var acc3 = 0.0f;
  var j = jStart;
  while (j + 3u < jEnd) {
    acc0 += term(j, i, ic, iOK);
    acc1 += term(j + 1u, i, ic, iOK);
    acc2 += term(j + 2u, i, ic, iOK);
    acc3 += term(j + 3u, i, ic, iOK);
    j += 4u;
  }
  while (j < jEnd) {
    acc0 += term(j, i, ic, iOK);
    j += 1u;
  }
  if (iOK) {
    let acc = (acc0 + acc1) + (acc2 + acc3);
    if (params.direct == 1u) {
      out[i * params.incy] = acc;
    } else {
      out[wid.y * params.n + i] = acc;
    }
  }
}`});var kt,ca=fe(()=>{kt=`

// strsv_invert_block: computes the explicit inverse of every BLOCK_SIZE \xD7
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
@group(0) @binding(0) var<storage, read> A: array<f32>;

@group(0) @binding(1) var<storage, read_write> Ainv: array<f32>;

struct Params {
  n: u32,
  lda: u32,
  trans: u32, // 0 = no-transpose, 1 = transpose
  uplo: u32, // 0 = lower, 1 = upper
  diag: u32, // 0 = non-unit, 1 = unit
}


@group(0) @binding(2) var<uniform> params: Params;

const BLOCK_SIZE: u32 = 64u;

const SUB: u32 = 16u; // diagonal sub-block size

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
    a0 += blk[at(r1, k)] * blk[at(r2, k)];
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
    a0 += blk[at(k, c)] * blk[at(r, k)];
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

@compute @workgroup_size(256) fn strsv_invert_block_main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_index) tid: u32) {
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
  if (tid >= blockLen && tid < BLOCK_SIZE) {
    blk[at(tid, tid)] = 1.0;
  }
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
      blk[at(col, row)] = blk[at(row, col)] * blk[at(col, col)] + rowRowDot(row, col, col + 1u, i * SUB);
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
        acc[n] = -(blk[at(iq, iq)] * blk[at(col, iq)] + colRowDot(iq, col, i * SUB, iq));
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
}`});var pa,ma=fe(()=>{pa=`

// strsv_step: one block of the blocked triangular solve, in a single
// dispatch \u2014 replaces the strsv_apply_inverse + strsv_update pair, halving
// the number of sequential dispatches the solve is limited by.
//
// The old apply pass solved the block (Ainv \xB7 x_block) in one workgroup and
// the update pass then read the solution back from x. Here every workgroup
// solves the block itself (a 64\xD764 matvec against the inverse from
// strsv_invert_block.wgsl), then subtracts its contribution from its own
// tile of TILE_ROWS remaining rows. The solution is written to \`sol\`, not x:
// other workgroups are still reading this block's unsolved values from x in
// the same dispatch. strsv.mjs copies sol into x after the last block.
//
// Workgroup 0 writes \`sol\`; when no rows remain (the last block) a single
// workgroup runs just the solve.
//
// Four threads per row (256 per workgroup, TILE_ROWS rows): each covers 16
// of the block's 64 columns in both the solve and the update, and the four
// partial sums meet in workgroup memory. Every phase is one round of
// independent loads plus one barrier \u2014 with one thread per row, a thread
// walked all 64 columns and the no-transpose update needed four staged
// rounds, and the step's dependency chain set the pace of the whole solve.
@group(0) @binding(0) var<storage, read> A: array<f32>;

@group(0) @binding(1) var<storage, read> Ainv: array<f32>;

@group(0) @binding(2) var<storage, read_write> x: array<f32>;

@group(0) @binding(3) var<storage, read_write> sol: array<f32>;

struct Params {
  incx: u32,
  lda: u32,
  trans: u32, // 0 = no-transpose, 1 = transpose
  blockIndex: u32,
  blockStart: u32,
  blockEnd: u32, // exclusive
  rangeStart: u32, // first remaining row this block updates
  rowCount: u32, // number of remaining rows (0 for the last block)
  presolved: u32, // 1 = block already solved into sol (strsm_small.wgsl): update only
}


@group(0) @binding(4) var<uniform> params: Params;

const BLOCK_SIZE: u32 = 64u;

const TILE_ROWS: u32 = 64u; // remaining rows per workgroup

const SPLIT: u32 = 4u; // threads per row

const SPAN: u32 = BLOCK_SIZE / SPLIT; // columns per thread

var<workgroup> xr: array<f32, 64>; // this block's unsolved x

var<workgroup> xs: array<f32, 64>; // this block's solution

var<workgroup> part: array<f32, 256>; // partial sums, [quarter][row]

// xr[c] as row r's term of Ainv \xB7 xr, or 0 at the inverse's structural zeros
// (c > r for a lower-triangular inverse, c < r for upper): those must add
// exactly 0, where 0 \xB7 Inf or 0 \xB7 NaN from an Infinity or NaN in x would
// otherwise reach rows the true solve never touches.
fn solveTerm(r: u32, c: u32, lowerInv: bool) -> f32 {
  return select(0.0, xr[c], select(c >= r, c <= r, lowerInv));
}

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v == 0.0\` can't be trusted to keep NaN out.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(256) fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_index) tid: u32) {
  let blockLen = params.blockEnd - params.blockStart;
  if (params.presolved == 1u) {
    // Few-block strsv solves each block by substitution first (in place on
    // x, packed copy in sol); only the update below is left. Uniform branch.
    if (tid < BLOCK_SIZE) {
      xs[tid] = select(0.0, sol[min(params.blockStart + tid, params.blockEnd - 1u)], tid < blockLen);
    }
    workgroupBarrier();
  } else {
    if (tid < BLOCK_SIZE) {
      xr[tid] = select(0.0, x[min(params.blockStart + tid, params.blockEnd - 1u) * params.incx], tid < blockLen);
    }
    workgroupBarrier();

    // Solve the block: xs = Ainv \xB7 xr. Thread (r, q) sums columns
    // [q\xB716, q\xB716+16) of row r. Ainv is column-major, so at each column the
    // lanes (consecutive r) read consecutive floats. Rows/cols past blockLen
    // are zero in Ainv (never written; buffers start zeroed) and in xr.
    let r = tid % BLOCK_SIZE;
    let q = tid / BLOCK_SIZE;
    let ainvBase = params.blockIndex * BLOCK_SIZE * BLOCK_SIZE;
    var a0 = 0.0f;
    var a1 = 0.0f;
    var a2 = 0.0f;
    var a3 = 0.0f;
    // Forward solves update the rows after the block, so their inverse is
    // lower triangular; backward ones (rangeStart = 0) upper.
    let lowerInv = params.rangeStart == params.blockEnd;
    for (var u = 0u; u < SPAN; u += 4u) {
      let c = q * SPAN + u;
      a0 += Ainv[ainvBase + c * BLOCK_SIZE + r] * solveTerm(r, c, lowerInv);
      a1 += Ainv[ainvBase + (c + 1u) * BLOCK_SIZE + r] * solveTerm(r, c + 1u, lowerInv);
      a2 += Ainv[ainvBase + (c + 2u) * BLOCK_SIZE + r] * solveTerm(r, c + 2u, lowerInv);
      a3 += Ainv[ainvBase + (c + 3u) * BLOCK_SIZE + r] * solveTerm(r, c + 3u, lowerInv);
    }
    part[q * BLOCK_SIZE + r] = (a0 + a1) + (a2 + a3);
    workgroupBarrier();
    if (tid < BLOCK_SIZE) {
      let v = (part[tid] + part[BLOCK_SIZE + tid]) + (part[2u * BLOCK_SIZE + tid] + part[3u * BLOCK_SIZE + tid]);
      xs[tid] = v;
      if (wid.x == 0u && tid < blockLen) {
        sol[params.blockStart + tid] = v;
      }
    }
    workgroupBarrier();
  }

  // Update this workgroup's tile of remaining rows: x[i] -= op(A)[i, block] \xB7 xs.
  // rowCount is dispatch-uniform, so the barrier below stays uniform.
  if (params.rowCount == 0u) {
    return;
  }
  let lastRow = params.rowCount - 1u;
  var a0 = 0.0f;
  var a1 = 0.0f;
  var a2 = 0.0f;
  var a3 = 0.0f;
  // Transposed update: reference BLAS (and stdlib) skips the column of a
  // solved unknown that is 0, so 0 \xB7 Infinity or 0 \xB7 NaN never happens \u2014 A
  // is zeroed where xs is, making the term 0 \xB7 0.
  if (params.trans != 0u) {
    // A[j,i]: rows fastest across lanes, so at each j consecutive lanes read
    // consecutive i \u2014 coalesced.
    let r = tid % TILE_ROWS;
    let q = tid / TILE_ROWS;
    let i = params.rangeStart + min(wid.x * TILE_ROWS + r, lastRow);
    let col = params.blockStart * params.lda + i;
    for (var u = 0u; u < SPAN; u += 4u) {
      let j = q * SPAN + u;
      a0 += select(0.0, A[col + min(j, blockLen - 1u) * params.lda], j < blockLen && !isZeroBits(xs[j])) * xs[j];
      a1 += select(0.0, A[col + min(j + 1u, blockLen - 1u) * params.lda], j + 1u < blockLen && !isZeroBits(xs[j + 1u])) * xs[j + 1u];
      a2 += select(0.0, A[col + min(j + 2u, blockLen - 1u) * params.lda], j + 2u < blockLen && !isZeroBits(xs[j + 2u])) * xs[j + 2u];
      a3 += select(0.0, A[col + min(j + 3u, blockLen - 1u) * params.lda], j + 3u < blockLen && !isZeroBits(xs[j + 3u])) * xs[j + 3u];
    }
    part[q * TILE_ROWS + r] = (a0 + a1) + (a2 + a3);
  } else {
    // A[i,j]: quarters fastest across lanes, interleaved \u2014 lane q takes
    // columns q, q+4, q+8, \u2026 \u2014 so at each step a row's four lanes read 16
    // contiguous bytes.
    let r = tid / SPLIT;
    let q = tid % SPLIT;
    let i = params.rangeStart + min(wid.x * TILE_ROWS + r, lastRow);
    let rowBase = i * params.lda + params.blockStart;
    for (var u = 0u; u < SPAN; u += 4u) {
      let j0 = q + u * SPLIT;
      let j1 = j0 + SPLIT;
      let j2 = j1 + SPLIT;
      let j3 = j2 + SPLIT;
      a0 += select(0.0, A[rowBase + min(j0, blockLen - 1u)], j0 < blockLen) * xs[j0];
      a1 += select(0.0, A[rowBase + min(j1, blockLen - 1u)], j1 < blockLen) * xs[j1];
      a2 += select(0.0, A[rowBase + min(j2, blockLen - 1u)], j2 < blockLen) * xs[j2];
      a3 += select(0.0, A[rowBase + min(j3, blockLen - 1u)], j3 < blockLen) * xs[j3];
    }
    part[q * TILE_ROWS + r] = (a0 + a1) + (a2 + a3);
  }
  workgroupBarrier();
  if (tid < TILE_ROWS) {
    let local = wid.x * TILE_ROWS + tid;
    if (local < params.rowCount) {
      let acc = (part[tid] + part[TILE_ROWS + tid]) + (part[2u * TILE_ROWS + tid] + part[3u * TILE_ROWS + tid]);
      x[(params.rangeStart + local) * params.incx] -= acc;
    }
  }
}`});var Dt,ha=fe(()=>{Dt=`

// scatter_strided: dst[i * inc] = src[i], i < n \u2014 the inverse of
// gather_strided.wgsl. strsv uses it to copy the contiguous solution
// buffer back into a possibly strided x, leaving the stride gaps untouched.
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
    dst[i * params.inc] = src[i];
  }
}`});var St,ba=fe(()=>{St=`

// strsm_small: the whole triangular solve in one dispatch when the order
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
@group(0) @binding(0) var<storage, read> A: array<f32>;

@group(0) @binding(1) var<storage, read_write> B: array<f32>;

// Optional packed copy of the solution (row i of the block at i * xLd): the
// blocked strsm's trailing update reads it, since that dispatch can't bind
// B read-only while it writes B.
@group(0) @binding(3) var<storage, read_write> X: array<f32>;

struct Params {
  n: u32, // order, <= BLOCK_SIZE
  nrhs: u32,
  aOff: u32,
  aRs: u32,
  aCs: u32,
  bOff: u32,
  bRs: u32,
  bCs: u32,
  backward: u32, // 1 = effectively upper: solve on the reversed system
  unit: u32, // 1 = unit diagonal (not read)
  alpha: f32, // applied as B is read in (alpha = 0 never reaches here)
  xLd: u32, // 0 = no packed copy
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

@compute @workgroup_size(256) fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_index) tid: u32) {
  let n = params.n;

  // Stage the lower triangle (diagonal included) of the solve-frame matrix.
  for (var e = tid; e < BLOCK_SIZE * BLOCK_SIZE; e += NUM_THREADS) {
    let i = e % BLOCK_SIZE;
    let j = e / BLOCK_SIZE;
    if (j <= i && i < n) {
      var v = A[params.aOff + orig(i) * params.aRs + orig(j) * params.aCs];
      if (i == j && params.unit == 1u) {
        v = 1.0;
      }
      L[colStart(j) + i - j] = v;
    }
  }
  // Rows past n get a unit diagonal, so the last chunk's padding solves
  // cleanly (it only ever feeds other padding rows).
  if (tid >= n && tid < BLOCK_SIZE) {
    L[colStart(tid)] = 1.0;
  }
  let i = tid % BLOCK_SIZE;
  let r = tid / BLOCK_SIZE;
  let rhs = wid.x * RHS_PER_WG + r;
  let live = i < n && rhs < params.nrhs;
  let bIdx = params.bOff + orig(min(i, n - 1u)) * params.bRs + rhs * params.bCs;
  var b = 0.0f;
  if (live) {
    b = params.alpha * B[bIdx];
  }
  var xi = 0.0f;
  workgroupBarrier();
  for (var j = 0u; j < n; j += CHUNK) {
    let slot = ((j / CHUNK) % 2u) * RHS_PER_WG * CHUNK + r * CHUNK;
    if (i >= j && i < j + CHUNK) {
      chunkVals[slot + i - j] = b;
    }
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
    if (params.xLd != 0u) {
      X[orig(i) * params.xLd + rhs] = xi;
    }
  }
}`});var ga,wa=fe(()=>{ga=`

// sger: A := alpha * x * y^T + A  (rank-1 update, A is m\xD7n general/dense)
@group(0) @binding(0) var<storage, read> x: array<f32>;

@group(0) @binding(1) var<storage, read> y: array<f32>;

@group(0) @binding(2) var<storage, read_write> A: array<f32>;

struct Params {
  m: u32,
  n: u32,
  alpha: f32,
  incx: u32,
  incy: u32,
  lda: u32,
}


@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;

// Aligned row walk \u2014 see ssyr.wgsl for why. Here it's lda padding that
// knocks row starts off the 128-byte boundary.
const ALIGN_MASK: u32 = ~31u;

fn update(idx: u32, xi: f32, col: u32) {
  A[idx] = xi * y[col * params.incy] + A[idx];
}

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v != 0.0\` can come out false for NaN \u2014 and a NaN entry must not skip its row.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wgid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  for (var row = wgid.x; row < params.m; row += nwg.x) {
    let xi = params.alpha * x[row * params.incx];
    // Reference BLAS (and stdlib) skips a row whose x entry is 0 \u2014 leaving A's
    // row as it is, even where the other vector holds \xB1Infinity or NaN that
    // Infinity \xB7 0 would turn into NaN. Row here is the row-major frame's row:
    // for column-major A the routine swaps the vectors (ger) or reads the
    // transpose (syr, syr2), which is the column BLAS skips there.
    if (isZeroBits(x[row * params.incx])) {
      continue;
    }
    let row_base = row * params.lda;

    // 4-unrolled loop: each iteration issues 4 independent A/y accesses,
    // in aligned absolute indices.
    let first = row_base;
    let last = row_base + params.n;
    let aligned = first & ALIGN_MASK;
    let floor4 = aligned + ((last - aligned) / (4u * WGS)) * (4u * WGS);
    for (var base = aligned; base < floor4; base += 4u * WGS) {
      for (var k = 0u; k < 4u; k++) {
        let idx = base + k * WGS + lid.x;
        if (idx >= first) {
          update(idx, xi, idx - row_base);
        }
      }
    }
    // Scalar tail: at most 3*WGS elements left after the unrolled block.
    for (var idx = floor4 + lid.x; idx < last; idx += WGS) {
      if (idx >= first) {
        update(idx, xi, idx - row_base);
      }
    }
  }
}`});var xa,ya=fe(()=>{xa=`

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
}`});var ka,va=fe(()=>{ka=`

// ssyr: A := alpha * x * x^T + A  (symmetric rank-1 update)
// A is n\xD7n symmetric; only the triangle specified by uplo is referenced/updated,
// the other triangle is implied by symmetry (not touched).
@group(0) @binding(0) var<storage, read> x: array<f32>;

@group(0) @binding(1) var<storage, read_write> A: array<f32>;

struct Params {
  n: u32,
  alpha: f32,
  incx: u32,
  lda: u32,
  uplo: u32, // 0 = lower, 1 = upper
}


@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64u;

// Rows are walked in absolute index space starting from the row's first
// stored element rounded down to a 128-byte (32-float) boundary, so each
// warp's 32 lanes land in exactly one cache line whatever the row offset
// (upper starts at column \`row\`) or lda padding. Lanes before the true start
// are masked off. Unaligned starts measured ~1.8x slower than aligned ones.
const ALIGN_MASK: u32 = ~31u;

fn update(idx: u32, xi: f32, col: u32) {
  A[idx] = xi * x[col * params.incx] + A[idx];
}

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v != 0.0\` can come out false for NaN \u2014 and a NaN entry must not skip its row.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wgid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  for (var row = wgid.x; row < params.n; row += nwg.x) {
    let xi = params.alpha * x[row * params.incx];
    // Reference BLAS (and stdlib) skips a row whose x entry is 0 \u2014 leaving A's
    // row as it is, even where the other vector holds \xB1Infinity or NaN that
    // Infinity \xB7 0 would turn into NaN. Row here is the row-major frame's row:
    // for column-major A the routine swaps the vectors (ger) or reads the
    // transpose (syr, syr2), which is the column BLAS skips there.
    if (isZeroBits(x[row * params.incx])) {
      continue;
    }
    let row_base = row * params.lda;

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

    // 4-unrolled loop over the stored range, in aligned absolute indices.
    let first = row_base + colStart;
    let last = row_base + colEnd;
    let aligned = first & ALIGN_MASK;
    let floor4 = aligned + ((last - aligned) / (4u * WGS)) * (4u * WGS);
    for (var base = aligned; base < floor4; base += 4u * WGS) {
      for (var k = 0u; k < 4u; k++) {
        let idx = base + k * WGS + lid.x;
        if (idx >= first) {
          update(idx, xi, idx - row_base);
        }
      }
    }
    // Scalar tail: at most 3*WGS elements left after the unrolled block.
    for (var idx = floor4 + lid.x; idx < last; idx += WGS) {
      if (idx >= first) {
        update(idx, xi, idx - row_base);
      }
    }
  }
}`});var Sa,Da=fe(()=>{Sa=`

@group(0) @binding(0) var<storage, read> xHi: array<f32>;

@group(0) @binding(1) var<storage, read> xLo: array<f32>;

@group(0) @binding(2) var<storage, read_write> AHi: array<f32>;

@group(0) @binding(3) var<storage, read_write> ALo: array<f32>;

struct Params {
  n: u32,
  alphaHi: f32,
  alphaLo: f32,
  incx: u32,
  lda: u32,
  uplo: u32, // 0 = lower, 1 = upper
}


@group(0) @binding(4) var<uniform> params: Params;

const WGS: u32 = 64u;

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v != 0.0\` can come out false for NaN (seen on NVIDIA/Mesa
// in the double-double kernels) \u2014 and a NaN entry must not skip its row.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(64) fn dsyr_main(@builtin(workgroup_id) wgid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  let alpha = DD(params.alphaHi, params.alphaLo);
  for (var row = wgid.x; row < params.n; row += nwg.x) {
    let ix = row * params.incx;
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
    for (var iter = 0u; iter < mainIters; iter++) {
      let col = colStart + lid.x + iter * WGS;
      let idx = row_base + col;
      let ic = col * params.incx;
      let prod = ddMulProtected(xi, DD(xHi[ic], xLo[ic]), lid.x);
      let result = ddAddProtected(prod, DD(AHi[idx], ALo[idx]), lid.x);
      if (keep) {
        AHi[idx] = result.hi;
        ALo[idx] = result.lo;
      }
    }
    for (var iter = 0u; iter < hasTail; iter++) {
      let col = range_floor + lid.x;
      let valid = col < colEnd;
      let idx = select(0u, row_base + col, valid);
      let ic = select(0u, col * params.incx, valid);
      let prod = ddMulProtected(xi, DD(xHi[ic], xLo[ic]), lid.x);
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
}`});var _a,Ba=fe(()=>{_a=`

// ssyr2: A := alpha * x * y^T + alpha * y * x^T + A  (symmetric rank-2 update)
// A is n\xD7n symmetric; only the triangle specified by uplo is referenced/updated,
// the other triangle is implied by symmetry (not touched).
@group(0) @binding(0) var<storage, read> x: array<f32>;

@group(0) @binding(1) var<storage, read> y: array<f32>;

@group(0) @binding(2) var<storage, read_write> A: array<f32>;

struct Params {
  n: u32,
  alpha: f32,
  incx: u32,
  incy: u32,
  lda: u32,
  uplo: u32, // 0 = lower, 1 = upper
}


@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;

// Aligned row walk \u2014 see ssyr.wgsl for why.
const ALIGN_MASK: u32 = ~31u;

fn update(idx: u32, xi: f32, yi: f32, col: u32) {
  A[idx] = xi * y[col * params.incy] + yi * x[col * params.incx] + A[idx];
}

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v != 0.0\` can come out false for NaN \u2014 and a NaN entry must not skip its row.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(64) fn main(@builtin(workgroup_id) wgid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  for (var row = wgid.x; row < params.n; row += nwg.x) {
    let xi = params.alpha * x[row * params.incx];
    let yi = params.alpha * y[row * params.incy];
    // Reference BLAS (and stdlib) skips a row whose x and y entries are both 0 \u2014 leaving A's
    // row as it is, even where the other vector holds \xB1Infinity or NaN that
    // Infinity \xB7 0 would turn into NaN. Row here is the row-major frame's row:
    // for column-major A the routine swaps the vectors (ger) or reads the
    // transpose (syr, syr2), which is the column BLAS skips there.
    if (isZeroBits(x[row * params.incx]) && isZeroBits(y[row * params.incy])) {
      continue;
    }
    let row_base = row * params.lda;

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

    // 4-unrolled loop over the stored range, in aligned absolute indices.
    let first = row_base + colStart;
    let last = row_base + colEnd;
    let aligned = first & ALIGN_MASK;
    let floor4 = aligned + ((last - aligned) / (4u * WGS)) * (4u * WGS);
    for (var base = aligned; base < floor4; base += 4u * WGS) {
      for (var k = 0u; k < 4u; k++) {
        let idx = base + k * WGS + lid.x;
        if (idx >= first) {
          update(idx, xi, yi, idx - row_base);
        }
      }
    }
    // Scalar tail: at most 3*WGS elements left after the unrolled block.
    for (var idx = floor4 + lid.x; idx < last; idx += WGS) {
      if (idx >= first) {
        update(idx, xi, yi, idx - row_base);
      }
    }
  }
}`});var Ea,Aa=fe(()=>{Ea=`

@group(0) @binding(0) var<storage, read> xHi: array<f32>;

@group(0) @binding(1) var<storage, read> xLo: array<f32>;

@group(0) @binding(2) var<storage, read> yHi: array<f32>;

@group(0) @binding(3) var<storage, read> yLo: array<f32>;

@group(0) @binding(4) var<storage, read_write> AHi: array<f32>;

@group(0) @binding(5) var<storage, read_write> ALo: array<f32>;

struct Params {
  n: u32,
  alphaHi: f32,
  alphaLo: f32,
  incx: u32,
  incy: u32,
  lda: u32,
  uplo: u32, // 0 = lower, 1 = upper
}


@group(0) @binding(6) var<uniform> params: Params;

const WGS: u32 = 64u;

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v != 0.0\` can come out false for NaN (seen on NVIDIA/Mesa
// in the double-double kernels) \u2014 and a NaN entry must not skip its row.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(64) fn dsyr2_main(@builtin(workgroup_id) wgid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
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

    // Four column strides per batched op (f64/utils/batch.wesl): lane l
    // takes iteration 4g + l \u2014 10 barriers per four elements, not one.
    for (var g = 0u; g < mainIters / 4u; g++) {
      let col = colStart + lid.x + g * 4u * WGS;
      let idx = row_base + col;
      let jx = col * params.incx;
      let jy = col * params.incy;
      let sx = WGS * params.incx;
      let sy = WGS * params.incy;
      let yv = dd4Of(DD(yHi[jy], yLo[jy]), DD(yHi[jy + sy], yLo[jy + sy]), DD(yHi[jy + 2u * sy], yLo[jy + 2u * sy]), DD(yHi[jy + 3u * sy], yLo[jy + 3u * sy]));
      let xv = dd4Of(DD(xHi[jx], xLo[jx]), DD(xHi[jx + sx], xLo[jx + sx]), DD(xHi[jx + 2u * sx], xLo[jx + 2u * sx]), DD(xHi[jx + 3u * sx], xLo[jx + 3u * sx]));
      let av = dd4Of(DD(AHi[idx], ALo[idx]), DD(AHi[idx + WGS], ALo[idx + WGS]), DD(AHi[idx + 2u * WGS], ALo[idx + 2u * WGS]), DD(AHi[idx + 3u * WGS], ALo[idx + 3u * WGS]));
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

// Four DDs as the lanes of a DD4.
fn dd4Of(a: DD, b: DD, c: DD, d: DD) -> DD4 {
  return DD4(vec4<f32>(a.hi, b.hi, c.hi, d.hi), vec4<f32>(a.lo, b.lo, c.lo, d.lo));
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

// Four ddAddProtected at once.
fn ddAdd4Protected(a: DD4, b: DD4, threadSlot: u32) -> DD4 {
  let s = twoSum4Protected(a.hi, b.hi, threadSlot);
  let loSum = a.lo + b.lo;
  return fastTwoSum4Protected(s.hi, s.lo + loSum, threadSlot);
}

struct DD4 {
  hi: vec4<f32>,
  lo: vec4<f32>,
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

// Rounds v to stored f32s the compiler can't re-derive or re-fuse.
fn materialize4(v: vec4<f32>, threadSlot: u32) -> vec4<f32> {
  dekkerScratch4[threadSlot] = v;
  workgroupBarrier();
  return dekkerScratch4[threadSlot];
}

// Lane-wise isFiniteF: false for \xB1Inf and NaN, whose error terms are 0.
fn isFinite4(x: vec4<f32>) -> vec4<bool> {
  return (bitcast<vec4<u32>>(x) & vec4<u32>(0x7f800000u)) != vec4<u32>(0x7f800000u);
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

// multiply.wesl's bitSplit/twoProdBit, lane-wise.
fn bitSplit4(a: vec4<f32>, zero: vec4<u32>) -> DD4 {
  let hi = bitcast<vec4<f32>>(bitcast<vec4<u32>>(a) & vec4<u32>(0xFFFFF000u));
  return DD4(hi, hide4(fsub4(a, hi), zero));
}

fn fsub4(a: vec4<f32>, b: vec4<f32>) -> vec4<f32> {
  return a + negf4(b);
}

fn negf4(x: vec4<f32>) -> vec4<f32> {
  return bitcast<vec4<f32>>(bitcast<vec4<u32>>(x) ^ vec4<u32>(0x80000000u));
}

var<workgroup> dekkerScratch4: array<vec4<f32>, 257>;

const DEKKER4_ZERO_SLOT: u32 = 256u;

fn twoSum4Protected(a: vec4<f32>, b: vec4<f32>, threadSlot: u32) -> DD4 {
  let z = dekkerZero4();
  let ha = hide4(a, z);
  let hb = hide4(b, z);
  let s = materialize4(ha + hb, threadSlot);
  let v = hide4(fsub4(s, ha), z);
  let e = hide4(fsub4(ha, hide4(fsub4(s, v), z)), z) + hide4(fsub4(hb, v), z);
  return DD4(s, select(vec4<f32>(0.0), e, isFinite4(s)));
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
}`});var Na,La=fe(()=>{Na=`

@group(0) @binding(0) var<storage, read> AHi: array<f32>;

@group(0) @binding(1) var<storage, read> ALo: array<f32>;

@group(0) @binding(2) var<storage, read> xHi: array<f32>;

@group(0) @binding(3) var<storage, read> xLo: array<f32>;

@group(0) @binding(4) var<storage, read_write> yHi: array<f32>;

@group(0) @binding(5) var<storage, read_write> yLo: array<f32>;

struct Params {
  m: u32,
  n: u32,
  alphaHi: f32,
  alphaLo: f32,
  betaHi: f32,
  betaLo: f32,
  incx: u32,
  incy: u32,
  lda: u32,
}


@group(0) @binding(6) var<uniform> params: Params;

const WGS: u32 = 64u;

var<workgroup> tile: array<DD, 64>;

@compute @workgroup_size(64) fn dgemv_n_main(@builtin(workgroup_id) wgid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  let alpha = DD(params.alphaHi, params.alphaLo);
  let beta = DD(params.betaHi, params.betaLo);
  let isBetaNonzero = params.betaHi != 0.0 || params.betaLo != 0.0;

  // Column loop's trip count depends only on n and WGS, not on row \u2014 same
  // main/tail split applies uniformly to every row (see dger.wesl).
  let n_floor = (params.n / WGS) * WGS;
  let mainIters = n_floor / WGS;
  let hasTail = select(0u, 1u, n_floor < params.n);
  for (var row = wgid.x; row < params.m; row += nwg.x) {
    let row_base = row * params.lda;
    // Four column strides per batched op (f64/utils/batch.wesl): lane l
    // takes iteration 4g + l, one barrier per four products.
    var acc4 = DD4(vec4<f32>(0.0), vec4<f32>(0.0));
    for (var g = 0u; g < mainIters / 4u; g++) {
      let j = lid.x + g * 4u * WGS;
      let ia = row_base + j;
      let ix = j * params.incx;
      let xs = WGS * params.incx;
      let a = dd4Of(DD(AHi[ia], ALo[ia]), DD(AHi[ia + WGS], ALo[ia + WGS]), DD(AHi[ia + 2u * WGS], ALo[ia + 2u * WGS]), DD(AHi[ia + 3u * WGS], ALo[ia + 3u * WGS]));
      let xv = dd4Of(DD(xHi[ix], xLo[ix]), DD(xHi[ix + xs], xLo[ix + xs]), DD(xHi[ix + 2u * xs], xLo[ix + 2u * xs]), DD(xHi[ix + 3u * xs], xLo[ix + 3u * xs]));
      acc4 = ddAdd4Protected(acc4, ddMul4Protected(a, xv, lid.x), lid.x);
    }
    var acc = DD(0.0, 0.0);
    // Uniform (params only), so the barriers inside stay legal; skipped
    // when there was no batch, where it would only add barriers.
    if (mainIters >= 4u) {
      acc = dd4Sum(acc4, lid.x);
    }

    // The last mainIters % 4 full iterations, one at a time.
    for (var iter = mainIters / 4u * 4u; iter < mainIters; iter++) {
      let j = lid.x + iter * WGS;
      let ia = row_base + j;
      let ix = j * params.incx;
      let prod = ddMulProtected(DD(AHi[ia], ALo[ia]), DD(xHi[ix], xLo[ix]), lid.x);
      acc = ddAddProtected(acc, prod, lid.x);
    }
    for (var iter = 0u; iter < hasTail; iter++) {
      let j = n_floor + lid.x;
      let valid = j < params.n;
      let ia = select(0u, row_base + j, valid);
      let ix = select(0u, j * params.incx, valid);
      let prod = ddMulProtected(DD(AHi[ia], ALo[ia]), DD(xHi[ix], xLo[ix]), lid.x);
      let contribution = DD(select(0.0, prod.hi, valid), select(0.0, prod.lo, valid));
      acc = ddAddProtected(acc, contribution, lid.x);
    }
    tile[lid.x] = acc;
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

    // tile[0] now holds the full row dot product, visible to every lane \u2014
    // every thread redundantly finishes the O(1) alpha/beta combine so the
    // protected ops below stay uniformly called (only the write is gated).
    let dot = tile[0];
    // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
    // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
    let scaledRaw = ddMulProtected(alpha, dot, lid.x);
    let alphaIsZero = params.alphaHi == 0.0 && params.alphaLo == 0.0;
    let scaled = DD(select(scaledRaw.hi, 0.0, alphaIsZero), select(scaledRaw.lo, 0.0, alphaIsZero));
    let iy = row * params.incy;
    let yVal = DD(yHi[iy], yLo[iy]);
    let betaTimesY = ddMulProtected(beta, yVal, lid.x);
    let withBeta = ddAddProtected(scaled, betaTimesY, lid.x);
    // BLAS beta==0 semantics: y is written, not accumulated \u2014 the result
    // must not depend on y's prior value (though it is still read above).
    let result = DD(select(scaled.hi, withBeta.hi, isBetaNonzero), select(scaled.lo, withBeta.lo, isBetaNonzero));
    if (lid.x == 0u) {
      yHi[iy] = result.hi;
      yLo[iy] = result.lo;
    }
    // All 64 threads must agree before the next row reuses tile[].
    workgroupBarrier();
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


struct DD4 {
  hi: vec4<f32>,
  lo: vec4<f32>,
}


// Four DDs as the lanes of a DD4.
fn dd4Of(a: DD, b: DD, c: DD, d: DD) -> DD4 {
  return DD4(vec4<f32>(a.hi, b.hi, c.hi, d.hi), vec4<f32>(a.lo, b.lo, c.lo, d.lo));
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

// v's four lanes summed, (x+z) + (y+w): two batched adds, four barriers.
fn dd4Sum(v: DD4, threadSlot: u32) -> DD {
  let z = vec4<f32>(0.0);
  let half = ddAdd4Protected(DD4(vec4<f32>(v.hi.xy, 0.0, 0.0), vec4<f32>(v.lo.xy, 0.0, 0.0)), DD4(vec4<f32>(v.hi.zw, 0.0, 0.0), vec4<f32>(v.lo.zw, 0.0, 0.0)), threadSlot);
  let s = ddAdd4Protected(DD4(vec4<f32>(half.hi.x, z.yzw), vec4<f32>(half.lo.x, z.yzw)), DD4(vec4<f32>(half.hi.y, z.yzw), vec4<f32>(half.lo.y, z.yzw)), threadSlot);
  return dd4Lane(s, 0u);
}

// Lane i of a DD4 as a DD.
fn dd4Lane(v: DD4, i: u32) -> DD {
  return DD(lane4(v.hi, i), lane4(v.lo, i));
}

// Lane i of v, for an i known only at runtime: a chain of selects, never
// v[i]. Under D3D (FXC, measured on WARP) a runtime-indexed vector read came
// back NaN in every lane as soon as any lane held Inf or NaN \u2014 the indexing
// mixes all four lanes arithmetically, and Inf * 0 is NaN. Selects only
// copy, so a lane gets exactly its own value.
fn lane4(v: vec4<f32>, i: u32) -> f32 {
  return select(select(select(v.x, v.y, i == 1u), v.z, i == 2u), v.w, i == 3u);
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
}`});var Pa,Ia=fe(()=>{Pa=`

@group(0) @binding(0) var<storage, read> AHi: array<f32>;

@group(0) @binding(1) var<storage, read> ALo: array<f32>;

@group(0) @binding(2) var<storage, read> xHi: array<f32>;

@group(0) @binding(3) var<storage, read> xLo: array<f32>;

@group(0) @binding(4) var<storage, read_write> outHi: array<f32>; // y, or partials

@group(0) @binding(5) var<storage, read_write> outLo: array<f32>;

struct Params {
  m: u32,
  n: u32,
  alphaHi: f32,
  alphaLo: f32,
  betaHi: f32,
  betaLo: f32,
  incx: u32,
  incy: u32,
  lda: u32,
  chunkRows: u32, // a multiple of WGS
  direct: u32, // 1 = single chunk, write y directly
}


@group(0) @binding(6) var<uniform> params: Params;

const WGS: u32 = 64u;

var<workgroup> xTile: array<DD, 64>;

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v == 0.0\` can't be trusted to keep NaN out.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

fn isZero4(v: vec4<f32>) -> vec4<bool> {
  return (bitcast<vec4<u32>>(v) & vec4<u32>(0x7fffffffu)) == vec4<u32>(0u);
}

@compute @workgroup_size(64) fn dgemv_t_main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u) {
  let col = wid.x * WGS + lid.x;
  let colValid = col < params.n;
  // Clamp so out-of-range threads still index safely \u2014 their contribution
  // is computed but never written back.
  let safeCol = select(0u, col, colValid);
  let jStart = wid.y * params.chunkRows;
  let jEnd = min(jStart + params.chunkRows, params.m);

  // Four rows per batched op (f64/utils/batch.wesl): lane l sums rows
  // j \u2261 l (mod 4) of each tile, one barrier per four products.
  var acc4 = DD4(vec4<f32>(0.0), vec4<f32>(0.0));
  let tiles = (jEnd - jStart) / WGS;
  for (var t = 0u; t < tiles; t++) {
    let base = jStart + t * WGS;
    // Cooperative load: all 64 threads fill xTile with x[base..base+WGS),
    // independent of col \u2014 safe regardless of whether this thread's column
    // is in range.
    let ix = (base + lid.x) * params.incx;
    xTile[lid.x] = DD(xHi[ix], xLo[ix]);
    workgroupBarrier();
    for (var j = 0u; j < WGS; j += 4u) {
      let ia = (base + j) * params.lda + safeCol;
      let a = dd4Of(DD(AHi[ia], ALo[ia]), DD(AHi[ia + params.lda], ALo[ia + params.lda]), DD(AHi[ia + 2u * params.lda], ALo[ia + 2u * params.lda]), DD(AHi[ia + 3u * params.lda], ALo[ia + 3u * params.lda]));
      let xv = dd4Of(xTile[j], xTile[j + 1u], xTile[j + 2u], xTile[j + 3u]);
      // Reference BLAS (and stdlib) runs this transposed product column by column
      // and skips a column whose x entry is 0, so 0 \xB7 Infinity or 0 \xB7 NaN in that
      // column of A never happens: a term with x = \xB10 is exactly 0 here.
      // A is zeroed where x is, so the product is 0 \xB7 0.
      let xZero = isZero4(xv.hi) & isZero4(xv.lo);
      let aKept = DD4(select(a.hi, vec4<f32>(0.0), xZero), select(a.lo, vec4<f32>(0.0), xZero));
      acc4 = ddAdd4Protected(acc4, ddMul4Protected(aKept, xv, lid.x), lid.x);
    }
    workgroupBarrier();
  }
  var acc = dd4Sum(acc4, lid.x);

  // Remainder rows (only the last chunk, when m isn't a multiple of WGS):
  // the count is the same for every thread regardless of col, so this loop
  // is already barrier-safe without a second tiling pass.
  for (var row = jStart + tiles * WGS; row < jEnd; row++) {
    let ia = row * params.lda + safeCol;
    let ix = row * params.incx;
    let xZero = isZeroBits(xHi[ix]) && isZeroBits(xLo[ix]); // see the tiled loop
    let a = DD(select(AHi[ia], 0.0, xZero), select(ALo[ia], 0.0, xZero));
    let prod = ddMulProtected(a, DD(xHi[ix], xLo[ix]), lid.x);
    acc = ddAddProtected(acc, prod, lid.x);
  }

  // \`direct\` is uniform, but the protected ops still run on both paths (a
  // barrier under a uniform branch is legal; this keeps the write the only
  // divergent part).
  if (params.direct == 1u) {
    let alpha = DD(params.alphaHi, params.alphaLo);
    let beta = DD(params.betaHi, params.betaLo);
    // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
    // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
    let scaledRaw = ddMulProtected(alpha, acc, lid.x);
    let alphaIsZero = params.alphaHi == 0.0 && params.alphaLo == 0.0;
    let scaled = DD(select(scaledRaw.hi, 0.0, alphaIsZero), select(scaledRaw.lo, 0.0, alphaIsZero));
    let iy = safeCol * params.incy;
    let yVal = DD(outHi[iy], outLo[iy]);
    let betaTimesY = ddMulProtected(beta, yVal, lid.x);
    let withBeta = ddAddProtected(scaled, betaTimesY, lid.x);
    let isBetaNonzero = params.betaHi != 0.0 || params.betaLo != 0.0;
    // BLAS beta==0 semantics: y is written, not accumulated \u2014 the result
    // must not depend on y's prior value (though it is still read above).
    let result = DD(select(scaled.hi, withBeta.hi, isBetaNonzero), select(scaled.lo, withBeta.lo, isBetaNonzero));
    if (colValid) {
      outHi[iy] = result.hi;
      outLo[iy] = result.lo;
    }
  } else if (colValid) {
    outHi[wid.y * params.n + col] = acc.hi;
    outLo[wid.y * params.n + col] = acc.lo;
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


struct DD4 {
  hi: vec4<f32>,
  lo: vec4<f32>,
}


// v's four lanes summed, (x+z) + (y+w): two batched adds, four barriers.
fn dd4Sum(v: DD4, threadSlot: u32) -> DD {
  let z = vec4<f32>(0.0);
  let half = ddAdd4Protected(DD4(vec4<f32>(v.hi.xy, 0.0, 0.0), vec4<f32>(v.lo.xy, 0.0, 0.0)), DD4(vec4<f32>(v.hi.zw, 0.0, 0.0), vec4<f32>(v.lo.zw, 0.0, 0.0)), threadSlot);
  let s = ddAdd4Protected(DD4(vec4<f32>(half.hi.x, z.yzw), vec4<f32>(half.lo.x, z.yzw)), DD4(vec4<f32>(half.hi.y, z.yzw), vec4<f32>(half.lo.y, z.yzw)), threadSlot);
  return dd4Lane(s, 0u);
}

// Four DDs as the lanes of a DD4.
fn dd4Of(a: DD, b: DD, c: DD, d: DD) -> DD4 {
  return DD4(vec4<f32>(a.hi, b.hi, c.hi, d.hi), vec4<f32>(a.lo, b.lo, c.lo, d.lo));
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
}

// Lane i of a DD4 as a DD.
fn dd4Lane(v: DD4, i: u32) -> DD {
  return DD(lane4(v.hi, i), lane4(v.lo, i));
}

// Lane i of v, for an i known only at runtime: a chain of selects, never
// v[i]. Under D3D (FXC, measured on WARP) a runtime-indexed vector read came
// back NaN in every lane as soon as any lane held Inf or NaN \u2014 the indexing
// mixes all four lanes arithmetically, and Inf * 0 is NaN. Selects only
// copy, so a lane gets exactly its own value.
fn lane4(v: vec4<f32>, i: u32) -> f32 {
  return select(select(select(v.x, v.y, i == 1u), v.z, i == 2u), v.w, i == 3u);
}`});var nt,Ma=fe(()=>{nt=`

@group(0) @binding(0) var<storage, read> partialHi: array<f32>;

@group(0) @binding(1) var<storage, read> partialLo: array<f32>;

@group(0) @binding(2) var<storage, read_write> yHi: array<f32>;

@group(0) @binding(3) var<storage, read_write> yLo: array<f32>;

struct Params {
  n: u32,
  chunks: u32,
  incy: u32,
  alphaHi: f32,
  alphaLo: f32,
  betaHi: f32,
  betaLo: f32,
}


@group(0) @binding(4) var<uniform> params: Params;

const WGS: u32 = 64u;

@compute @workgroup_size(64) fn reduce_partials_f64(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  let alpha = DD(params.alphaHi, params.alphaLo);
  let beta = DD(params.betaHi, params.betaLo);
  let isBetaNonzero = params.betaHi != 0.0 || params.betaLo != 0.0;
  let stride = nwg.x * WGS;
  let iters = (params.n + stride - 1u) / stride;
  for (var it = 0u; it < iters; it++) {
    let i = gid.x + it * stride;
    let valid = i < params.n;
    let si = select(0u, i, valid);
    var s = DD(0.0, 0.0);
    for (var c = 0u; c < params.chunks; c++) {
      let pi = c * params.n + si;
      s = ddAddProtected(s, DD(partialHi[pi], partialLo[pi]), lid.x);
    }
    let yi = si * params.incy;
    // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
    // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
    let scaledRaw = ddMulProtected(alpha, s, lid.x);
    let alphaIsZero = params.alphaHi == 0.0 && params.alphaLo == 0.0;
    let scaled = DD(select(scaledRaw.hi, 0.0, alphaIsZero), select(scaledRaw.lo, 0.0, alphaIsZero));
    let betaTimesY = ddMulProtected(beta, DD(yHi[yi], yLo[yi]), lid.x);
    let withBeta = ddAddProtected(scaled, betaTimesY, lid.x);
    // BLAS beta==0 semantics: y is written, not accumulated \u2014 the result
    // must not depend on y's prior value (though it is still read above).
    let result = DD(select(scaled.hi, withBeta.hi, isBetaNonzero), select(scaled.lo, withBeta.lo, isBetaNonzero));
    if (valid) {
      yHi[yi] = result.hi;
      yLo[yi] = result.lo;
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
}`});var Ga,za=fe(()=>{Ga=`

@group(0) @binding(0) var<storage, read> AHi: array<f32>;

@group(0) @binding(1) var<storage, read> ALo: array<f32>;

@group(0) @binding(2) var<storage, read> xHi: array<f32>;

@group(0) @binding(3) var<storage, read> xLo: array<f32>;

@group(0) @binding(4) var<storage, read_write> yHi: array<f32>;

@group(0) @binding(5) var<storage, read_write> yLo: array<f32>;

struct Params {
  n: u32,
  alphaHi: f32,
  alphaLo: f32,
  betaHi: f32,
  betaLo: f32,
  incx: u32,
  incy: u32,
  lda: u32,
  uplo: u32, // 0 = lower, 1 = upper
}


@group(0) @binding(6) var<uniform> params: Params;

const WGS: u32 = 64u;

var<workgroup> tile: array<DD, 64>;

// A[i,j] flat index for the symmetric matrix \u2014 stored position if (i,j) is
// on the uplo side of the diagonal, mirrored from (j,i) otherwise. Pure
// addressing (no protected op inside), so branching here is safe.
fn symIdx(i: u32, j: u32) -> u32 {
  var row: u32;
  var col: u32;
  if params.uplo == 0u {
    // Lower: stored at (i,j) for j <= i, mirrored from (j,i) otherwise.
    if j <= i {
      row = i;
      col = j;
    } else {
      row = j;
      col = i;
    }
  } else {
    // Upper: stored at (i,j) for j >= i, mirrored from (j,i) otherwise.
    if j >= i {
      row = i;
      col = j;
    } else {
      row = j;
      col = i;
    }
  }
  return row * params.lda + col;
}

@compute @workgroup_size(64) fn dsymv_main(@builtin(workgroup_id) wgid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  let alpha = DD(params.alphaHi, params.alphaLo);
  let beta = DD(params.betaHi, params.betaLo);
  let isBetaNonzero = params.betaHi != 0.0 || params.betaLo != 0.0;

  // Column loop's trip count depends only on n and WGS, not on row \u2014 same
  // main/tail split applies uniformly to every row (see dger.wesl).
  let n_floor = (params.n / WGS) * WGS;
  let mainIters = n_floor / WGS;
  let hasTail = select(0u, 1u, n_floor < params.n);
  for (var i = wgid.x; i < params.n; i += nwg.x) {
    var acc = DD(0.0, 0.0);
    for (var iter = 0u; iter < mainIters; iter++) {
      let j = lid.x + iter * WGS;
      let idx = symIdx(i, j);
      let ix = j * params.incx;
      let prod = ddMulProtected(DD(AHi[idx], ALo[idx]), DD(xHi[ix], xLo[ix]), lid.x);
      acc = ddAddProtected(acc, prod, lid.x);
    }
    for (var iter = 0u; iter < hasTail; iter++) {
      let j = n_floor + lid.x;
      let valid = j < params.n;
      let safeJ = select(0u, j, valid);
      let idx = symIdx(i, safeJ);
      let ix = safeJ * params.incx;
      let prod = ddMulProtected(DD(AHi[idx], ALo[idx]), DD(xHi[ix], xLo[ix]), lid.x);
      let contribution = DD(select(0.0, prod.hi, valid), select(0.0, prod.lo, valid));
      acc = ddAddProtected(acc, contribution, lid.x);
    }
    tile[lid.x] = acc;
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

    // tile[0] now holds the full row dot product, visible to every lane \u2014
    // every thread redundantly finishes the O(1) alpha/beta combine so the
    // protected ops below stay uniformly called (only the write is gated).
    let dot = tile[0];
    // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
    // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
    let scaledRaw = ddMulProtected(alpha, dot, lid.x);
    let alphaIsZero = params.alphaHi == 0.0 && params.alphaLo == 0.0;
    let scaled = DD(select(scaledRaw.hi, 0.0, alphaIsZero), select(scaledRaw.lo, 0.0, alphaIsZero));
    let iy = i * params.incy;
    let yVal = DD(yHi[iy], yLo[iy]);
    let betaTimesY = ddMulProtected(beta, yVal, lid.x);
    let withBeta = ddAddProtected(scaled, betaTimesY, lid.x);
    // BLAS beta==0 semantics: y is written, not accumulated \u2014 the result
    // must not depend on y's prior value (though it is still read above).
    let result = DD(select(scaled.hi, withBeta.hi, isBetaNonzero), select(scaled.lo, withBeta.lo, isBetaNonzero));
    if (lid.x == 0u) {
      yHi[iy] = result.hi;
      yLo[iy] = result.lo;
    }
    // All 64 threads must agree before the next row reuses tile[].
    workgroupBarrier();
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
}`});var Ta,Ra=fe(()=>{Ta=`

@group(0) @binding(0) var<storage, read> AHi: array<f32>;

@group(0) @binding(1) var<storage, read> ALo: array<f32>;

@group(0) @binding(2) var<storage, read> xHi: array<f32>;

@group(0) @binding(3) var<storage, read> xLo: array<f32>;

@group(0) @binding(4) var<storage, read_write> partialHi: array<f32>;

@group(0) @binding(5) var<storage, read_write> partialLo: array<f32>;

struct Params {
  n: u32,
  lda: u32,
  uplo: u32, // 0 = lower, 1 = upper
  numBlocks: u32,
  incx: u32,
}


@group(0) @binding(6) var<uniform> params: Params;

const TILE: u32 = 32u;

const LD: u32 = TILE + 1u; // rowRed row stride (padded)

var<workgroup> xr: array<DD, 32>; // x over the tile's rows; reused for row sums

var<workgroup> xc: array<DD, 32>; // x over the tile's columns; reused for column sums

// TILE x (TILE+1): per-element row products, then (in place) the 8-way row
// and column partials \u2014 see partialIdx.
var<workgroup> rowRed: array<DD, 1056>;

fn ddMask(a: DD, keep: bool) -> DD {
  return DD(select(0.0, a.hi, keep), select(0.0, a.lo, keep));
}

fn xAt(i: u32) -> DD {
  let n = params.n;
  let ix = min(i, n - 1u) * params.incx;
  return ddMask(DD(xHi[ix], xLo[ix]), i < n);
}

struct Elem {
  stored: DD, // feeds its own row
  strict: DD, // also feeds its mirror (column)
}


// Tile element (r, tx), masked: out of range \u2192 0; on a diagonal tile only the
// stored triangle is stored, only its strict part strict.
fn loadElem(r0: u32, c0: u32, r: u32, tx: u32, diag: bool, lower: bool) -> Elem {
  let n = params.n;
  let gr = r0 + r;
  let gc = c0 + tx;
  let ia = min(gr, n - 1u) * params.lda + min(gc, n - 1u);
  let a = ddMask(DD(AHi[ia], ALo[ia]), gr < n && gc < n);
  return Elem(ddMask(a, !diag || select(tx >= r, tx <= r, lower)), ddMask(a, !diag || select(tx > r, tx < r, lower)));
}

// Thread t's row partial goes to the first of the four rowRed slots it summed,
// its column partial to the second \u2014 both read only by the tree.
fn partialIdx(t: u32) -> u32 {
  return (t / 8u) * LD + (t % 8u) * 4u;
}

// Partial s of group g: row g's segment s (g < 32), or column g-32's from
// row-group s, i.e. thread s*32 + (g-32).
fn groupPart(g: u32, s: u32) -> DD {
  let colIdx = partialIdx(s * 32u + max(g, 32u) - 32u) + 1u;
  return rowRed[select(colIdx, g * LD + s * 4u, g < 32u)];
}

@compute @workgroup_size(32, 8) fn dsymv_tile_main(@builtin(workgroup_id) wid: vec3u, @builtin(num_workgroups) nwg: vec3u, @builtin(local_invocation_index) tid: u32, @builtin(local_invocation_id) lid: vec3u) {
  // Only the stored triangle's tiles are dispatched: linear tile index t over
  // T(T+1)/2 tiles (laid out 2D to stay under the per-dimension limit) \u2192 the
  // block pair (p, q), q <= p, row by row: t = p(p+1)/2 + q.
  let t = wid.y * nwg.x + wid.x;
  if (t >= params.numBlocks * (params.numBlocks + 1u) / 2u) {
    return;
  } // whole workgroup: uniform
  var p = u32((sqrt(8.0 * f32(t) + 1.0) - 1.0) * 0.5);
  // f32 sqrt can land one off near a row boundary \u2014 correct it exactly.
  if (p * (p + 1u) / 2u > t) {
    p -= 1u;
  }
  if ((p + 1u) * (p + 2u) / 2u <= t) {
    p += 1u;
  }
  let q = t - p * (p + 1u) / 2u;
  let n = params.n;
  let lower = params.uplo == 0u;
  let diag = p == q;
  // Stored tile at block (p, q) for lower, (q, p) for upper.
  let rb = select(q, p, lower);
  let cb = select(p, q, lower);
  let r0 = rb * TILE;
  let c0 = cb * TILE;
  let tx = lid.x;
  let ty = lid.y;
  if (ty == 0u) {
    xr[tx] = xAt(r0 + tx);
  }
  if (ty == 1u) {
    xc[tx] = xAt(c0 + tx);
  }
  workgroupBarrier();

  // Each thread takes rows ty, ty+8, ty+16, ty+24 of column tx \u2014 32 lanes per
  // row, so each warp reads one contiguous 128-byte segment per half. A
  // diagonal tile has only one triangle stored: a stored element feeds its
  // own row, a strictly-stored one also feeds its mirror (column) \u2014 the same
  // two sums as an off-diagonal tile, just masked.
  let e0 = loadElem(r0, c0, ty, tx, diag, lower);
  let e1 = loadElem(r0, c0, ty + 8u, tx, diag, lower);
  let e2 = loadElem(r0, c0, ty + 16u, tx, diag, lower);
  let e3 = loadElem(r0, c0, ty + 24u, tx, diag, lower);
  let rowProd = ddMul4Protected(dd4Of(e0.stored, e1.stored, e2.stored, e3.stored), dd4Splat(xc[tx]), tid); // tile \xB7 x
  let colProd = ddMul4Protected(dd4Of(e0.strict, e1.strict, e2.strict, e3.strict), dd4Of(xr[ty], xr[ty + 8u], xr[ty + 16u], xr[ty + 24u]), tid); // tile\u1D40 \xB7 x
  rowRed[ty * LD + tx] = dd4Lane(rowProd, 0u);
  rowRed[(ty + 8u) * LD + tx] = dd4Lane(rowProd, 1u);
  rowRed[(ty + 16u) * LD + tx] = dd4Lane(rowProd, 2u);
  rowRed[(ty + 24u) * LD + tx] = dd4Lane(rowProd, 3u);
  workgroupBarrier();

  // Row partials (8 lanes per row, 4 columns each) and this thread's column
  // partial (its 4 rows), summed side by side: [r0+r1, r2+r3, c0+c1, c2+c3],
  // then [row, col].
  let base = partialIdx(tid);
  let pairs = ddAdd4Protected(dd4Of(rowRed[base], rowRed[base + 2u], dd4Lane(colProd, 0u), dd4Lane(colProd, 2u)), dd4Of(rowRed[base + 1u], rowRed[base + 3u], dd4Lane(colProd, 1u), dd4Lane(colProd, 3u)), tid);
  let zero = DD(0.0, 0.0);
  let parts = ddAdd4Protected(dd4Of(dd4Lane(pairs, 0u), dd4Lane(pairs, 2u), zero, zero), dd4Of(dd4Lane(pairs, 1u), dd4Lane(pairs, 3u), zero, zero), tid);
  // Every rowRed read above came before the adds' barriers, so the slots
  // can be overwritten now.
  rowRed[base] = dd4Lane(parts, 0u); // row tid/8, segment tid%8
  rowRed[base + 1u] = dd4Lane(parts, 1u); // column tx, rows ty+8k
  workgroupBarrier();

  // Threads 0..31 sum row tid's 8 partials, 32..63 column (tid-32)'s 8 (one
  // per ty, i.e. from thread ty*32 + column); the rest add a throwaway group.
  let g = min(tid, 63u);
  let l1 = ddAdd4Protected(dd4Of(groupPart(g, 0u), groupPart(g, 1u), groupPart(g, 2u), groupPart(g, 3u)), dd4Of(groupPart(g, 4u), groupPart(g, 5u), groupPart(g, 6u), groupPart(g, 7u)), tid);
  let l2 = ddAdd4Protected(dd4Of(dd4Lane(l1, 0u), dd4Lane(l1, 1u), zero, zero), dd4Of(dd4Lane(l1, 2u), dd4Lane(l1, 3u), zero, zero), tid);
  let l3 = ddAdd4Protected(dd4Of(dd4Lane(l2, 0u), zero, zero, zero), dd4Of(dd4Lane(l2, 1u), zero, zero, zero), tid);
  // xr/xc were last read before the first multiply's barrier.
  if (tid < 32u) {
    xr[tid] = dd4Lane(l3, 0u);
  } else if (tid < 64u) {
    xc[tid - 32u] = dd4Lane(l3, 0u);
  }
  workgroupBarrier();

  // Lanes tx of row ty == 0 write row tx's and column tx's sums.
  let rs = xr[tx];
  let cs = xc[tx];
  let both = dd4Lane(ddAdd4Protected(dd4Splat(rs), dd4Splat(cs), tid), 0u);
  if (ty == 0u) {
    if (diag) {
      // Both sums land on the same rows (and slot) for a diagonal tile.
      if (r0 + tx < n) {
        partialHi[p * n + r0 + tx] = both.hi;
        partialLo[p * n + r0 + tx] = both.lo;
      }
    } else {
      // tile \xB7 x \u2192 the tile's rows (block rb), slot cb
      if (r0 + tx < n) {
        partialHi[cb * n + r0 + tx] = rs.hi;
        partialLo[cb * n + r0 + tx] = rs.lo;
      }
      // tile\u1D40 \xB7 x \u2192 the tile's columns (block cb), slot rb
      if (c0 + tx < n) {
        partialHi[rb * n + c0 + tx] = cs.hi;
        partialLo[rb * n + c0 + tx] = cs.lo;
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

// A DD4 with every lane set to d.
fn dd4Splat(d: DD) -> DD4 {
  return DD4(vec4<f32>(d.hi), vec4<f32>(d.lo));
}

// Lane i of a DD4 as a DD.
fn dd4Lane(v: DD4, i: u32) -> DD {
  return DD(lane4(v.hi, i), lane4(v.lo, i));
}

// Four ddAddProtected at once.
fn ddAdd4Protected(a: DD4, b: DD4, threadSlot: u32) -> DD4 {
  let s = twoSum4Protected(a.hi, b.hi, threadSlot);
  let loSum = a.lo + b.lo;
  return fastTwoSum4Protected(s.hi, s.lo + loSum, threadSlot);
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

// Rounds v to stored f32s the compiler can't re-derive or re-fuse.
fn materialize4(v: vec4<f32>, threadSlot: u32) -> vec4<f32> {
  dekkerScratch4[threadSlot] = v;
  workgroupBarrier();
  return dekkerScratch4[threadSlot];
}

// Lane-wise isFiniteF: false for \xB1Inf and NaN, whose error terms are 0.
fn isFinite4(x: vec4<f32>) -> vec4<bool> {
  return (bitcast<vec4<u32>>(x) & vec4<u32>(0x7f800000u)) != vec4<u32>(0x7f800000u);
}

fn fastTwoSum4Protected(a: vec4<f32>, b: vec4<f32>, threadSlot: u32) -> DD4 {
  let z = dekkerZero4();
  let ha = hide4(a, z);
  let hb = hide4(b, z);
  let s = materialize4(ha + hb, threadSlot);
  let e = fsub4(hb, hide4(fsub4(s, ha), z));
  return DD4(s, select(vec4<f32>(0.0), e, isFinite4(s)));
}

struct DD4 {
  hi: vec4<f32>,
  lo: vec4<f32>,
}


// A zero the compiler can't prove: a slot nothing writes (see add.wesl).
fn dekkerZero4() -> vec4<u32> {
  return bitcast<vec4<u32>>(dekkerScratch4[DEKKER4_ZERO_SLOT]);
}

fn hide4(x: vec4<f32>, zero: vec4<u32>) -> vec4<f32> {
  return bitcast<vec4<f32>>(bitcast<vec4<u32>>(x) ^ zero);
}

// multiply.wesl's bitSplit/twoProdBit, lane-wise.
fn bitSplit4(a: vec4<f32>, zero: vec4<u32>) -> DD4 {
  let hi = bitcast<vec4<f32>>(bitcast<vec4<u32>>(a) & vec4<u32>(0xFFFFF000u));
  return DD4(hi, hide4(fsub4(a, hi), zero));
}

fn fsub4(a: vec4<f32>, b: vec4<f32>) -> vec4<f32> {
  return a + negf4(b);
}

fn negf4(x: vec4<f32>) -> vec4<f32> {
  return bitcast<vec4<f32>>(bitcast<vec4<u32>>(x) ^ vec4<u32>(0x80000000u));
}

var<workgroup> dekkerScratch4: array<vec4<f32>, 257>;

const DEKKER4_ZERO_SLOT: u32 = 256u;

// Lane i of v, for an i known only at runtime: a chain of selects, never
// v[i]. Under D3D (FXC, measured on WARP) a runtime-indexed vector read came
// back NaN in every lane as soon as any lane held Inf or NaN \u2014 the indexing
// mixes all four lanes arithmetically, and Inf * 0 is NaN. Selects only
// copy, so a lane gets exactly its own value.
fn lane4(v: vec4<f32>, i: u32) -> f32 {
  return select(select(select(v.x, v.y, i == 1u), v.z, i == 2u), v.w, i == 3u);
}

fn twoSum4Protected(a: vec4<f32>, b: vec4<f32>, threadSlot: u32) -> DD4 {
  let z = dekkerZero4();
  let ha = hide4(a, z);
  let hb = hide4(b, z);
  let s = materialize4(ha + hb, threadSlot);
  let v = hide4(fsub4(s, ha), z);
  let e = hide4(fsub4(ha, hide4(fsub4(s, v), z)), z) + hide4(fsub4(hb, v), z);
  return DD4(s, select(vec4<f32>(0.0), e, isFinite4(s)));
}`});var Oa,Fa=fe(()=>{Oa=`

@group(0) @binding(0) var<storage, read> AHi: array<f32>;

@group(0) @binding(1) var<storage, read> ALo: array<f32>;

@group(0) @binding(2) var<storage, read> xHi: array<f32>;

@group(0) @binding(3) var<storage, read> xLo: array<f32>;

@group(0) @binding(4) var<storage, read_write> yHi: array<f32>;

@group(0) @binding(5) var<storage, read_write> yLo: array<f32>;

struct Params {
  n: u32,
  incx: u32,
  incy: u32,
  lda: u32,
  trans: u32, // 0 = no-transpose, 1 = transpose
  uplo: u32, // 0 = lower, 1 = upper
  diag: u32, // 0 = non-unit, 1 = unit
}


@group(0) @binding(6) var<uniform> params: Params;

const WGS: u32 = 64u;

var<workgroup> tile: array<DD, 64>;

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v == 0.0\` can't be trusted to keep NaN out.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

// Transposed products (params.trans = 1, in this row-major frame) are the ones
// reference BLAS (and stdlib) runs column by column, skipping a column whose x
// entry is 0 \u2014 so 0 \xB7 Infinity or 0 \xB7 NaN there never happens. A is zeroed
// where x is, making the term 0 \xB7 0.
fn skipZeroColumn(a: DD, ix: u32) -> DD {
  let skip = params.trans != 0u && isZeroBits(xHi[ix]) && isZeroBits(xLo[ix]);
  return DD(select(a.hi, 0.0, skip), select(a.lo, 0.0, skip));
}

@compute @workgroup_size(64) fn dtrmv_main(@builtin(workgroup_id) wgid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(num_workgroups) nwg: vec3u) {
  // Effective "upper" range for row i: op(A)[i,j] is stored at A[i,j] for
  // no-transpose+upper or transpose+lower (range [i, n)); at A[j,i] for
  // no-transpose+lower or transpose+upper (range [0, i]).
  let isUpperRange = (params.trans == 0u) == (params.uplo == 1u);
  for (var i = wgid.x; i < params.n; i += nwg.x) {
    let rangeStart = select(0u, i, isUpperRange);
    let rangeEnd = select(i + 1u, params.n, isUpperRange);

    // Range length varies per row, but every thread in the workgroup runs
    // the SAME row at the same time, so the main/tail split computed from
    // rangeStart/rangeEnd is already uniform across threads for this row \u2014
    // just not the same across different rows (see dsyr.wesl).
    let rangeLen = rangeEnd - rangeStart;
    let range_floor = rangeStart + (rangeLen / WGS) * WGS;
    let mainIters = (range_floor - rangeStart) / WGS;
    let hasTail = select(0u, 1u, range_floor < rangeEnd);
    var acc = DD(0.0, 0.0);
    for (var iter = 0u; iter < mainIters; iter++) {
      let j = rangeStart + lid.x + iter * WGS;
      let addr = select(j * params.lda + i, i * params.lda + j, params.trans == 0u);
      let isUnitDiag = params.diag == 1u && j == i;
      let aVal = DD(select(AHi[addr], 1.0, isUnitDiag), select(ALo[addr], 0.0, isUnitDiag));
      let ix = j * params.incx;
      let prod = ddMulProtected(skipZeroColumn(aVal, ix), DD(xHi[ix], xLo[ix]), lid.x);
      acc = ddAddProtected(acc, prod, lid.x);
    }
    for (var iter = 0u; iter < hasTail; iter++) {
      let j = range_floor + lid.x;
      let valid = j < rangeEnd;
      let safeJ = select(rangeStart, j, valid); // rangeLen is always >= 1, so rangeStart is a safe in-range fallback
      let addr = select(safeJ * params.lda + i, i * params.lda + safeJ, params.trans == 0u);
      let isUnitDiag = params.diag == 1u && safeJ == i;
      let aVal = DD(select(AHi[addr], 1.0, isUnitDiag), select(ALo[addr], 0.0, isUnitDiag));
      let ix = safeJ * params.incx;
      let prod = ddMulProtected(skipZeroColumn(aVal, ix), DD(xHi[ix], xLo[ix]), lid.x);
      let contribution = DD(select(0.0, prod.hi, valid), select(0.0, prod.lo, valid));
      acc = ddAddProtected(acc, contribution, lid.x);
    }
    tile[lid.x] = acc;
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
      let iy = i * params.incy;
      yHi[iy] = tile[0].hi;
      yLo[iy] = tile[0].lo;
    }
    // All 64 threads must agree before the next row reuses tile[].
    workgroupBarrier();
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
}`});var Ca,Ha=fe(()=>{Ca=`

@group(0) @binding(0) var<storage, read> AHi: array<f32>;

@group(0) @binding(1) var<storage, read> ALo: array<f32>;

@group(0) @binding(2) var<storage, read> xHi: array<f32>;

@group(0) @binding(3) var<storage, read> xLo: array<f32>;

@group(0) @binding(4) var<storage, read_write> outHi: array<f32>; // y, or partials

@group(0) @binding(5) var<storage, read_write> outLo: array<f32>;

struct Params {
  n: u32,
  incx: u32,
  incy: u32,
  lda: u32,
  uplo: u32, // 0 = lower, 1 = upper
  diag: u32, // 0 = non-unit, 1 = unit
  chunkRows: u32,
  direct: u32, // 1 = single chunk, write y directly
}


@group(0) @binding(6) var<uniform> params: Params;

const WGS: u32 = 64u;

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v == 0.0\` can't be trusted to keep NaN out.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(64) fn dtrmv_t_main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u) {
  let tileStart = wid.x * WGS;
  let i = tileStart + lid.x;
  let iOK = i < params.n;
  let ic = min(i, params.n - 1u); // in-bounds column for masked lanes

  // Rows this chunk covers, narrowed to what any column in the tile can use.
  let chunkStart = wid.y * params.chunkRows;
  var jStart = chunkStart;
  var jEnd = min(chunkStart + params.chunkRows, params.n);
  if (params.uplo == 0u) {
    jStart = max(jStart, tileStart);
  } else {
    jEnd = min(jEnd, tileStart + WGS);
  }
  jEnd = max(jEnd, jStart); // an empty range must not wrap below
  var acc = DD(0.0, 0.0);
  for (var j = jStart; j < jEnd; j++) {
    let inRange = select(j <= i, j >= i, params.uplo == 0u) && iOK;
    let isUnitDiag = params.diag == 1u && j == i;
    let ia = j * params.lda + ic;
    let a = DD(select(AHi[ia], 1.0, isUnitDiag), select(ALo[ia], 0.0, isUnitDiag));
    let ix = j * params.incx; // same for every lane: a broadcast read
    let prod = ddMulProtected(a, DD(xHi[ix], xLo[ix]), lid.x);
    // Reference BLAS (and stdlib) runs this transposed product column by column
    // and skips a column whose x entry is 0, so 0 \xB7 Infinity or 0 \xB7 NaN in that
    // column of A never happens: a term with x = \xB10 is exactly 0 here.
    let keep = inRange && !(isZeroBits(xHi[ix]) && isZeroBits(xLo[ix]));
    let term = DD(select(0.0, prod.hi, keep), select(0.0, prod.lo, keep));
    acc = ddAddProtected(acc, term, lid.x);
  }
  if (iOK) {
    if (params.direct == 1u) {
      outHi[i * params.incy] = acc.hi;
      outLo[i * params.incy] = acc.lo;
    } else {
      outHi[wid.y * params.n + i] = acc.hi;
      outLo[wid.y * params.n + i] = acc.lo;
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
}`});var Wa,ja=fe(()=>{Wa=`

@group(0) @binding(0) var<storage, read> AHi: array<f32>;

@group(0) @binding(1) var<storage, read> ALo: array<f32>;

@group(0) @binding(2) var<storage, read_write> BHi: array<f32>; // x (solve) or Ainv (invert)

@group(0) @binding(3) var<storage, read_write> BLo: array<f32>;

// Packed copy of the solution (row i at i), solve mode with xLd = 1: the
// presolved dtrsv_step reads the block's solution from there, contiguous \u2014
// where the inverse path's step leaves it too. Unused when inverting.
@group(0) @binding(4) var<storage, read_write> XHi: array<f32>;

@group(0) @binding(5) var<storage, read_write> XLo: array<f32>;

struct Params {
  n: u32, // solve: the block's order (<= BLOCK_SIZE); invert: the full order
  aOff: u32, // solve: the block's A offset (invert derives it per block)
  aRs: u32, // op(A) element (i, j) at off + i*aRs + j*aCs
  aCs: u32,
  bOff: u32, // solve: x's view
  bInc: u32,
  backward: u32, // 1 = effectively upper: solve on the reversed system
  unit: u32, // 1 = unit diagonal (not read)
  invert: u32,
  xLd: u32, // solve: 1 = also write the packed copy to X
  skipZero: u32, // solve: 1 = reference BLAS's zero-unknown skip (see below)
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

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v == 0.0\` can't be trusted to keep NaN out.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(256) fn dtrsv_small_main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_index) tid: u32) {
  let inv = params.invert == 1u;
  let blockStart = wid.y * BLOCK_SIZE;
  let len = select(params.n, min(BLOCK_SIZE, params.n - blockStart), inv);
  // Invert: this workgroup's columns are [c0, c0+4); past the block it has
  // none. Uniform (workgroup id + params), so the barriers below stay legal.
  let c0 = wid.x * RHS_PER_WG;
  if (inv && c0 >= len) {
    return;
  }
  let aBase = select(params.aOff, blockStart * (params.aRs + params.aCs), inv);
  let back = params.backward == 1u;
  let i = tid % BLOCK_SIZE;
  let r = tid / BLOCK_SIZE;
  let rhs = c0 + r; // invert: this thread's column of the frame
  let live = i < len && select(r == 0u, rhs < len, inv);
  let li = min(i, len - 1u);
  let oi = select(li, len - 1u - li, back); // frame row -> block row
  let rowBase = aBase + oi * params.aRs;
  let one = DD(1.0, 0.0);
  let rinv = ddDivProtected(one, ddSelect(loadA(rowBase + oi * params.aCs), one, params.unit == 1u), tid);
  var b = DD(0.0, 0.0);
  if (inv) {
    b = ddSelect(b, one, i == rhs);
  } else if (live) {
    let bi = params.bOff + oi * params.bInc;
    b = DD(BHi[bi], BLo[bi]);
  }
  var xi = DD(0.0, 0.0); // rows above jStart are structural zeros

  // L_ij for the next step is loaded at the end of this one, after \`a\`'s last
  // use, so its latency overlaps the step boundary. Not loaded a step ahead at
  // the top (\`let a = aNext; aNext = load(j + 1)\`, both alive at once): D3D12's
  // WARP ran DXC's code for that with \`a\` already holding the next step's
  // value \u2014 every n > 1 solved wrongly in Chrome on Windows, optimizer on or
  // off, while FXC's code was right (tests/browser/diagnostics/dd-loop.diag.js
  // isolates it). Loading in-step instead was ~13% slower for n <= 128.
  let jStart = select(0u, c0, inv);
  var aCur = loadA(rowBase + select(jStart, len - 1u - jStart, back) * params.aCs);
  for (var j = jStart; j < len; j++) {
    let a = aCur;

    // skipZero (dtrsv/strsv, when the solve is transposed in the row-major frame \u2014
    // the column-by-column form of reference BLAS and stdlib): an unknown whose
    // value is 0 before the division stays 0 (no division, so a 0 or NaN diagonal
    // can't reach it), and its column's updates are skipped, so 0 \xB7 Infinity or
    // 0 \xB7 NaN there never happens.
    let skip = params.skipZero == 1u;
    let candRaw = ddMulProtected(b, rinv, tid);
    let cand = ddSelect(candRaw, DD(0.0, 0.0), skip && isZeroBits(b.hi) && isZeroBits(b.lo));
    if (i == j) {
      published[r] = cand;
      xi = cand;
    }
    workgroupBarrier();
    // The next write to published[r] comes after the barriers in the ops below,
    // so every thread has read this one by then.
    let xj = published[r];
    // a is L_ij only below the diagonal (above it, the unstored triangle \u2014
    // possibly anything, even NaN); select() keeps it out of b.
    let aj = ddSelect(a, DD(0.0, 0.0), skip && isZeroBits(xj.hi) && isZeroBits(xj.lo));
    let nb = ddSubProtected(b, ddMulProtected(aj, xj, tid), tid);
    b = ddSelect(b, nb, i > j);
    let jn = min(j + 1u, len - 1u); // the last step reloads its own; unused
    aCur = loadA(rowBase + select(jn, len - 1u - jn, back) * params.aCs);
  }
  if (live) {
    if (inv) {
      let oc = select(rhs, len - 1u - rhs, back);
      let idx = wid.y * BLOCK_SIZE * BLOCK_SIZE + oc * BLOCK_SIZE + oi;
      BHi[idx] = xi.hi;
      BLo[idx] = xi.lo;
    } else {
      let bi = params.bOff + oi * params.bInc;
      BHi[bi] = xi.hi;
      BLo[bi] = xi.lo;
      if (params.xLd != 0u) {
        XHi[oi] = xi.hi;
        XLo[oi] = xi.lo;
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
}`});var Va,Ka=fe(()=>{Va=`

@group(0) @binding(0) var<storage, read> AHi: array<f32>;

@group(0) @binding(1) var<storage, read> ALo: array<f32>;

@group(0) @binding(2) var<storage, read> AinvHi: array<f32>;

@group(0) @binding(3) var<storage, read> AinvLo: array<f32>;

@group(0) @binding(4) var<storage, read_write> xHi: array<f32>;

@group(0) @binding(5) var<storage, read_write> xLo: array<f32>;

@group(0) @binding(6) var<storage, read_write> solHi: array<f32>;

@group(0) @binding(7) var<storage, read_write> solLo: array<f32>;

struct Params {
  incx: u32,
  lda: u32,
  trans: u32, // 0 = no-transpose, 1 = transpose
  blockIndex: u32,
  blockStart: u32,
  blockEnd: u32, // exclusive
  rangeStart: u32, // first remaining row this block updates
  rowCount: u32, // number of remaining rows (0 for the last block)
  presolved: u32, // 1 = block already solved into sol: update only
}


@group(0) @binding(8) var<uniform> params: Params;

const BLOCK_SIZE: u32 = 64u;

const TILE_ROWS: u32 = 64u; // remaining rows per workgroup

const SPLIT: u32 = 4u; // threads per row

const SPAN: u32 = BLOCK_SIZE / SPLIT; // columns per thread

var<workgroup> xr: array<DD, 64>; // this block's unsolved x

var<workgroup> xs: array<DD, 64>; // this block's solution

var<workgroup> part: array<DD, 256>; // partial sums, [quarter][row]

fn ddMask(a: DD, keep: bool) -> DD {
  return DD(select(0.0, a.hi, keep), select(0.0, a.lo, keep));
}

// xr[c] as row r's term of Ainv \xB7 xr, or 0 at the inverse's structural zeros
// (c > r for a lower-triangular inverse, c < r for upper): those must add
// exactly 0, where 0 \xB7 Inf or 0 \xB7 NaN from an Infinity or NaN in x would
// otherwise reach rows the true solve never touches.
fn solveTerm(r: u32, c: u32, lowerInv: bool) -> DD {
  return ddMask(xr[c], select(c >= r, c <= r, lowerInv));
}

// Row r's four quarter sums, every thread (the protected adds need it).
fn sumParts(r: u32, tid: u32) -> DD {
  return dd4Sum(dd4Of(part[r], part[BLOCK_SIZE + r], part[2u * BLOCK_SIZE + r], part[3u * BLOCK_SIZE + r]), tid);
}

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v == 0.0\` can't be trusted to keep NaN out.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(256) fn dtrsv_step_main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_index) tid: u32) {
  let blockLen = params.blockEnd - params.blockStart;
  let lane = tid % BLOCK_SIZE;
  let laneOK = lane < blockLen;
  let laneIdx = params.blockStart + min(lane, blockLen - 1u);
  if (params.presolved == 1u) {
    // Uniform branch.
    if (tid < BLOCK_SIZE) {
      xs[tid] = ddMask(DD(solHi[laneIdx], solLo[laneIdx]), laneOK);
    }
    workgroupBarrier();
  } else {
    if (tid < BLOCK_SIZE) {
      let ix = laneIdx * params.incx;
      xr[tid] = ddMask(DD(xHi[ix], xLo[ix]), laneOK);
    }
    workgroupBarrier();

    // Solve the block: xs = Ainv \xB7 xr. Thread (r, q) sums columns
    // [q\xB716, q\xB716+16) of row r. Ainv is column-major, so at each column the
    // lanes (consecutive r) read consecutive floats. Rows/cols past blockLen
    // are zero in Ainv (never written; buffers start zeroed) and in xr.
    let r = lane;
    let q = tid / BLOCK_SIZE;
    let ainvBase = params.blockIndex * BLOCK_SIZE * BLOCK_SIZE + r;
    var av: array<DD, SPAN>;
    for (var u = 0u; u < SPAN; u++) {
      let ia = ainvBase + (q * SPAN + u) * BLOCK_SIZE;
      av[u] = DD(AinvHi[ia], AinvLo[ia]);
    }
    let xb = q * SPAN;
    // Forward solves update the rows after the block, so their inverse is
    // lower triangular; backward ones (rangeStart = 0) upper.
    let lowerInv = params.rangeStart == params.blockEnd;
    var acc = ddMul4Protected(dd4Of(av[0], av[1], av[2], av[3]), dd4Of(solveTerm(r, xb, lowerInv), solveTerm(r, xb + 1u, lowerInv), solveTerm(r, xb + 2u, lowerInv), solveTerm(r, xb + 3u, lowerInv)), tid);
    acc = ddAdd4Protected(acc, ddMul4Protected(dd4Of(av[4], av[5], av[6], av[7]), dd4Of(solveTerm(r, xb + 4u, lowerInv), solveTerm(r, xb + 5u, lowerInv), solveTerm(r, xb + 6u, lowerInv), solveTerm(r, xb + 7u, lowerInv)), tid), tid);
    acc = ddAdd4Protected(acc, ddMul4Protected(dd4Of(av[8], av[9], av[10], av[11]), dd4Of(solveTerm(r, xb + 8u, lowerInv), solveTerm(r, xb + 9u, lowerInv), solveTerm(r, xb + 10u, lowerInv), solveTerm(r, xb + 11u, lowerInv)), tid), tid);
    acc = ddAdd4Protected(acc, ddMul4Protected(dd4Of(av[12], av[13], av[14], av[15]), dd4Of(solveTerm(r, xb + 12u, lowerInv), solveTerm(r, xb + 13u, lowerInv), solveTerm(r, xb + 14u, lowerInv), solveTerm(r, xb + 15u, lowerInv)), tid), tid);
    part[q * BLOCK_SIZE + r] = dd4Sum(acc, tid);
    workgroupBarrier();
    let v = sumParts(lane, tid);
    if (tid < BLOCK_SIZE) {
      xs[tid] = v;
      if (wid.x == 0u && laneOK) {
        solHi[params.blockStart + tid] = v.hi;
        solLo[params.blockStart + tid] = v.lo;
      }
    }
    workgroupBarrier();
  }

  // Update this workgroup's tile of remaining rows: x[i] -= op(A)[i, block] \xB7 xs.
  // rowCount is dispatch-uniform, so the barriers below stay uniform.
  if (params.rowCount == 0u) {
    return;
  }
  let lastRow = params.rowCount - 1u;
  var av: array<DD, SPAN>;
  var q: u32;
  var r: u32;
  if (params.trans != 0u) {
    // A[j,i]: rows fastest across lanes, so at each j consecutive lanes read
    // consecutive i \u2014 coalesced.
    r = tid % TILE_ROWS;
    q = tid / TILE_ROWS;
    let i = params.rangeStart + min(wid.x * TILE_ROWS + r, lastRow);
    let col = params.blockStart * params.lda + i;
    for (var u = 0u; u < SPAN; u++) {
      let j = q * SPAN + u;
      let ia = col + min(j, blockLen - 1u) * params.lda;
      // Reference BLAS (and stdlib) skips the column of a solved unknown that
      // is 0 in this transposed form, so 0 \xB7 Infinity or 0 \xB7 NaN never
      // happens: A is zeroed where xs is, making the term 0 \xB7 0.
      let xj = xs[min(j, BLOCK_SIZE - 1u)];
      av[u] = ddMask(DD(AHi[ia], ALo[ia]), j < blockLen && !(isZeroBits(xj.hi) && isZeroBits(xj.lo)));
    }
  } else {
    // A[i,j]: quarters fastest across lanes, interleaved \u2014 lane q takes
    // columns q, q+4, q+8, \u2026 \u2014 so at each step a row's four lanes read 16
    // contiguous bytes per half.
    r = tid / SPLIT;
    q = tid % SPLIT;
    let i = params.rangeStart + min(wid.x * TILE_ROWS + r, lastRow);
    let rowBase = i * params.lda + params.blockStart;
    for (var u = 0u; u < SPAN; u++) {
      let j = q + u * SPLIT;
      let ia = rowBase + min(j, blockLen - 1u);
      av[u] = ddMask(DD(AHi[ia], ALo[ia]), j < blockLen);
    }
  }
  // xs index of term u: q + 4u (interleaved) or q\xB716 + u (blocked).
  let tr = params.trans != 0u;
  let x0 = select(q, q * SPAN, tr);
  let xd = select(SPLIT, 1u, tr);
  var acc = ddMul4Protected(dd4Of(av[0], av[1], av[2], av[3]), dd4Of(xs[x0], xs[x0 + xd], xs[x0 + 2u * xd], xs[x0 + 3u * xd]), tid);
  acc = ddAdd4Protected(acc, ddMul4Protected(dd4Of(av[4], av[5], av[6], av[7]), dd4Of(xs[x0 + 4u * xd], xs[x0 + 5u * xd], xs[x0 + 6u * xd], xs[x0 + 7u * xd]), tid), tid);
  acc = ddAdd4Protected(acc, ddMul4Protected(dd4Of(av[8], av[9], av[10], av[11]), dd4Of(xs[x0 + 8u * xd], xs[x0 + 9u * xd], xs[x0 + 10u * xd], xs[x0 + 11u * xd]), tid), tid);
  acc = ddAdd4Protected(acc, ddMul4Protected(dd4Of(av[12], av[13], av[14], av[15]), dd4Of(xs[x0 + 12u * xd], xs[x0 + 13u * xd], xs[x0 + 14u * xd], xs[x0 + 15u * xd]), tid), tid);
  part[q * TILE_ROWS + r] = dd4Sum(acc, tid);
  workgroupBarrier();
  let local = wid.x * TILE_ROWS + lane;
  let ix = (params.rangeStart + min(local, lastRow)) * params.incx;
  let updated = ddSubProtected(DD(xHi[ix], xLo[ix]), sumParts(lane, tid), tid);
  if (tid < TILE_ROWS && local < params.rowCount) {
    xHi[ix] = updated.hi;
    xLo[ix] = updated.lo;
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


// v's four lanes summed, (x+z) + (y+w): two batched adds, four barriers.
fn dd4Sum(v: DD4, threadSlot: u32) -> DD {
  let z = vec4<f32>(0.0);
  let half = ddAdd4Protected(DD4(vec4<f32>(v.hi.xy, 0.0, 0.0), vec4<f32>(v.lo.xy, 0.0, 0.0)), DD4(vec4<f32>(v.hi.zw, 0.0, 0.0), vec4<f32>(v.lo.zw, 0.0, 0.0)), threadSlot);
  let s = ddAdd4Protected(DD4(vec4<f32>(half.hi.x, z.yzw), vec4<f32>(half.lo.x, z.yzw)), DD4(vec4<f32>(half.hi.y, z.yzw), vec4<f32>(half.lo.y, z.yzw)), threadSlot);
  return dd4Lane(s, 0u);
}

// Four DDs as the lanes of a DD4.
fn dd4Of(a: DD, b: DD, c: DD, d: DD) -> DD4 {
  return DD4(vec4<f32>(a.hi, b.hi, c.hi, d.hi), vec4<f32>(a.lo, b.lo, c.lo, d.lo));
}

// Four ddAddProtected at once.
fn ddAdd4Protected(a: DD4, b: DD4, threadSlot: u32) -> DD4 {
  let s = twoSum4Protected(a.hi, b.hi, threadSlot);
  let loSum = a.lo + b.lo;
  return fastTwoSum4Protected(s.hi, s.lo + loSum, threadSlot);
}

// Lane i of a DD4 as a DD.
fn dd4Lane(v: DD4, i: u32) -> DD {
  return DD(lane4(v.hi, i), lane4(v.lo, i));
}

struct DD4 {
  hi: vec4<f32>,
  lo: vec4<f32>,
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

// Lane i of v, for an i known only at runtime: a chain of selects, never
// v[i]. Under D3D (FXC, measured on WARP) a runtime-indexed vector read came
// back NaN in every lane as soon as any lane held Inf or NaN \u2014 the indexing
// mixes all four lanes arithmetically, and Inf * 0 is NaN. Selects only
// copy, so a lane gets exactly its own value.
fn lane4(v: vec4<f32>, i: u32) -> f32 {
  return select(select(select(v.x, v.y, i == 1u), v.z, i == 2u), v.w, i == 3u);
}

// Double-double subtraction \u2014 a - b, via exact negation (a sign-bit flip,
// no rounding) then ddAddProtected. Same protection contract.
fn ddSubProtected(a: DD, b: DD, threadSlot: u32) -> DD {
  return ddAddProtected(a, DD(negf(b.hi), negf(b.lo)), threadSlot);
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
const DEKKER_ZERO_SLOT: u32 = 256u;`});var Bt,qa=fe(()=>{Bt=`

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
}`});var zr,Za=fe(()=>{zr=`

// sgemm_small: C = alpha * op(A) * op(B) + beta * C \u2014 small-tile half of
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

@group(0) @binding(0) var<storage, read> A: array<f32>;

@group(0) @binding(1) var<storage, read> A4: array<vec4<f32>>;

@group(0) @binding(2) var<storage, read> B: array<f32>;

@group(0) @binding(3) var<storage, read> B4: array<vec4<f32>>;

@group(0) @binding(4) var<storage, read_write> C: array<f32>;

struct Params {
  m: u32,
  n: u32,
  k: u32,
  alpha: f32,
  beta: f32,
  lda: u32,
  ldb: u32,
  ldc: u32,
  transA: u32, // 0 = no-transpose, 1 = transpose
  transB: u32,
  useVecA: u32, // 1 = A's vec4 view covers every in-bounds element (see vec4Usable)
  useVecB: u32, // 1 = B's vec4 view covers every in-bounds element
  uplo: u32, // 0 = full C; gemmtr masks: 1 = lower (col <= row), 2 = upper (col >= row)
  offA: u32, // element offsets into A/B/C \u2014 strsm addresses sub-blocks in place
  offB: u32, // (vec4 paths need offset % 4 == 0, checked host-side)
  offC: u32,
  kTri: u32, // strmm: 0 = dense; 1/2 = op(A) lower/upper, 3/4 = op(B) lower/upper; strsm: 5/6 = op(A) lower/upper by element (termOf)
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

@compute @workgroup_size(THREADS_X, THREADS_Y) fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(local_invocation_index) tid: u32) {
  let blockRow = wid.y * BM;
  let blockCol = wid.x * BN;
  // gemmtr (sgemmtr/ssyrk/ssyr2k): a tile entirely outside the requested
  // triangle writes nothing, so skip it outright \u2014 about half the grid. The
  // test depends only on the workgroup id and a uniform, so the early exit
  // is uniform and comes before any barrier.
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
  if (params.kTri == 1u || params.kTri == 5u) {
    kHi = min(kHi, blockRow + BM);
  }
  if (params.kTri == 2u || params.kTri == 6u) {
    kLo = blockRow;
  }
  if (params.kTri == 3u) {
    kLo = blockCol;
  }
  if (params.kTri == 4u) {
    kHi = min(kHi, blockCol + BN);
  }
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
        v.x = select(0.0, v.x, rowOK && gCol < params.k);
        v.y = select(0.0, v.y, rowOK && (gCol + 1u) < params.k);
        v.z = select(0.0, v.z, rowOK && (gCol + 2u) < params.k);
        v.w = select(0.0, v.w, rowOK && (gCol + 3u) < params.k);
        As[r4 * BK + c4 * 4u] = v.x;
        As[r4 * BK + c4 * 4u + 1u] = v.y;
        As[r4 * BK + c4 * 4u + 2u] = v.z;
        As[r4 * BK + c4 * 4u + 3u] = v.w;
      }
    } else if (params.useVecA == 1u && params.transA != 0u) {
      // Transpose: rows contiguous within a column. NUM_THREADS over-spans
      // the BK-column tile \u2014 guard the store. Stored k-major, so a warp's
      // stores land on consecutive words.
      let r4 = tid % (BM / 4u);
      let c = tid / (BM / 4u);
      if (c < BK) {
        let gRow = blockRow + r4 * 4u;
        let gCol = t * BK + c;
        var v = A4[(params.offA + gCol * params.lda + gRow) / 4u];
        let colOK = gCol < params.k;
        v.x = select(0.0, v.x, colOK && gRow < params.m);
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
      let r = tid / (BN / 4u);
      let c4 = tid % (BN / 4u);
      if (r < BK) {
        let gRow = t * BK + r;
        let gCol = blockCol + c4 * 4u;
        var v = B4[(params.offB + gRow * params.ldb + gCol) / 4u];
        let rowOK = gRow < params.k;
        v.x = select(0.0, v.x, rowOK && gCol < params.n);
        v.y = select(0.0, v.y, rowOK && (gCol + 1u) < params.n);
        v.z = select(0.0, v.z, rowOK && (gCol + 2u) < params.n);
        v.w = select(0.0, v.w, rowOK && (gCol + 3u) < params.n);
        Bs[r * BN + c4 * 4u] = v.x;
        Bs[r * BN + c4 * 4u + 1u] = v.y;
        Bs[r * BN + c4 * 4u + 2u] = v.z;
        Bs[r * BN + c4 * 4u + 3u] = v.w;
      }
    } else if (params.useVecB == 1u && params.transB != 0u) {
      // Transpose: rows contiguous within a column, one vec4 per thread \u2014
      // NUM_THREADS over-spans the 32-column tile, so guard the store.
      let r4 = tid % (BK / 4u);
      let c = tid / (BK / 4u);
      if (c < BN) {
        let gRow = t * BK + r4 * 4u;
        let gCol = blockCol + c;
        var v = B4[(params.offB + gCol * params.ldb + gRow) / 4u];
        let colOK = gCol < params.n;
        v.x = select(0.0, v.x, colOK && gRow < params.k);
        v.y = select(0.0, v.y, colOK && (gRow + 1u) < params.k);
        v.z = select(0.0, v.z, colOK && (gRow + 2u) < params.k);
        v.w = select(0.0, v.w, colOK && (gRow + 3u) < params.k);
        Bs[(r4 * 4u) * BN + c] = v.x;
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
        let inTriangle = params.uplo == 0u || (params.uplo == 1u && col <= row) || (params.uplo == 2u && col >= row);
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
}`});var Gr,Ua=fe(()=>{Gr=`

// sgemm_large: C = alpha * op(A) * op(B) + beta * C \u2014 large-tile half of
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

@group(0) @binding(0) var<storage, read> A: array<f32>;

@group(0) @binding(1) var<storage, read> A4: array<vec4<f32>>;

@group(0) @binding(2) var<storage, read> B: array<f32>;

@group(0) @binding(3) var<storage, read> B4: array<vec4<f32>>;

@group(0) @binding(4) var<storage, read_write> C: array<f32>;

struct Params {
  m: u32,
  n: u32,
  k: u32,
  alpha: f32,
  beta: f32,
  lda: u32,
  ldb: u32,
  ldc: u32,
  transA: u32, // 0 = no-transpose, 1 = transpose
  transB: u32,
  useVecA: u32, // 1 = A's vec4 view covers every in-bounds element (see vec4Usable)
  useVecB: u32, // 1 = B's vec4 view covers every in-bounds element
  uplo: u32, // 0 = full C; gemmtr masks: 1 = lower (col <= row), 2 = upper (col >= row)
  offA: u32, // element offsets into A/B/C \u2014 strsm addresses sub-blocks in place
  offB: u32, // (vec4 paths need offset % 4 == 0, checked host-side)
  offC: u32,
  kTri: u32, // strmm: 0 = dense; 1/2 = op(A) lower/upper, 3/4 = op(B) lower/upper; strsm: 5/6 = op(A) lower/upper by element (termOf)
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

@compute @workgroup_size(THREADS_X, THREADS_Y) fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(local_invocation_index) tid: u32) {
  let blockRow = wid.y * BM;
  let blockCol = wid.x * BN;
  // gemmtr (sgemmtr/ssyrk/ssyr2k): a tile entirely outside the requested
  // triangle writes nothing, so skip it outright \u2014 about half the grid. The
  // test depends only on the workgroup id and a uniform, so the early exit
  // is uniform and comes before any barrier.
  if (params.uplo == 1u && blockCol > blockRow + BM - 1u) {
    return;
  }
  if (params.uplo == 2u && blockCol + BN - 1u < blockRow) {
    return;
  }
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
  if (params.kTri == 1u || params.kTri == 5u) {
    kHi = min(kHi, blockRow + BM);
  }
  if (params.kTri == 2u || params.kTri == 6u) {
    kLo = blockRow;
  }
  if (params.kTri == 3u) {
    kLo = blockCol;
  }
  if (params.kTri == 4u) {
    kHi = min(kHi, blockCol + BN);
  }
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
      v.x = select(0.0, v.x, rowOK && gCol < params.k);
      v.y = select(0.0, v.y, rowOK && (gCol + 1u) < params.k);
      v.z = select(0.0, v.z, rowOK && (gCol + 2u) < params.k);
      v.w = select(0.0, v.w, rowOK && (gCol + 3u) < params.k);
      As[r4 * BK + c4 * 4u] = v.x;
      As[r4 * BK + c4 * 4u + 1u] = v.y;
      As[r4 * BK + c4 * 4u + 2u] = v.z;
      As[r4 * BK + c4 * 4u + 3u] = v.w;
    } else if (params.useVecA == 1u && params.transA != 0u) {
      // Transpose: rows contiguous within a column. Each thread loads one
      // vec4 of 4 rows; 16 row-lanes \xD7 8 columns = NUM_THREADS, single pass.
      // Stored k-major, so a warp's stores land on consecutive words.
      let r4 = tid % (BM / 4u);
      let c = tid / (BM / 4u);
      let gRow = blockRow + r4 * 4u;
      let gCol = t * BK + c;
      var v = A4[(params.offA + gCol * params.lda + gRow) / 4u];
      let colOK = gCol < params.k;
      v.x = select(0.0, v.x, colOK && gRow < params.m);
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
      let r = tid / (BN / 4u);
      let c4 = tid % (BN / 4u);
      let gRow = t * BK + r;
      let gCol = blockCol + c4 * 4u;
      var v = B4[(params.offB + gRow * params.ldb + gCol) / 4u];
      let rowOK = gRow < params.k;
      v.x = select(0.0, v.x, rowOK && gCol < params.n);
      v.y = select(0.0, v.y, rowOK && (gCol + 1u) < params.n);
      v.z = select(0.0, v.z, rowOK && (gCol + 2u) < params.n);
      v.w = select(0.0, v.w, rowOK && (gCol + 3u) < params.n);
      Bs[r * BN + c4 * 4u] = v.x;
      Bs[r * BN + c4 * 4u + 1u] = v.y;
      Bs[r * BN + c4 * 4u + 2u] = v.z;
      Bs[r * BN + c4 * 4u + 3u] = v.w;
    } else if (params.useVecB == 1u && params.transB != 0u) {
      // Transpose: rows contiguous within a column. 2 row-lanes \xD7 64 columns
      // cover the tile in one pass (BN = NUM_THREADS / (BK/4)).
      let r4 = tid % (BK / 4u);
      let c = tid / (BK / 4u);
      let gRow = t * BK + r4 * 4u;
      let gCol = blockCol + c;
      var v = B4[(params.offB + gCol * params.ldb + gRow) / 4u];
      let colOK = gCol < params.n;
      v.x = select(0.0, v.x, colOK && gRow < params.k);
      v.y = select(0.0, v.y, colOK && (gRow + 1u) < params.k);
      v.z = select(0.0, v.z, colOK && (gRow + 2u) < params.k);
      v.w = select(0.0, v.w, colOK && (gRow + 3u) < params.k);
      Bs[(r4 * 4u) * BN + c] = v.x;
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
        let inTriangle = params.uplo == 0u || (params.uplo == 1u && col <= row) || (params.uplo == 2u && col >= row);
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
}`});var _t,Xa=fe(()=>{_t=`

// symmetrize: Adense := full dense expansion of a symmetric matrix stored
// with only its \`uplo\` triangle meaningful (the other triangle is implied
// by symmetry: A[i,j] = A[j,i]). A plain element-wise pass, no tiling or
// shared memory needed \u2014 used to materialize a dense operand for routines
// that read a symmetric matrix as a normal dense gemm input (e.g. ssymm),
// rather than teaching the tiled gemm kernel itself to mirror-read.
@group(0) @binding(0) var<storage, read> A: array<f32>;

@group(0) @binding(1) var<storage, read_write> Adense: array<f32>;

struct Params {
  n: u32,
  lda: u32,
  ldd: u32, // leading dimension of Adense
  uplo: u32, // 0 = lower (stored where col <= row), 1 = upper (col >= row)
}


@group(0) @binding(2) var<uniform> params: Params;

@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) gid: vec3u) {
  let row = gid.y;
  let col = gid.x;
  if (row >= params.n || col >= params.n) {
    return;
  }
  let isStored = select(col >= row, col <= row, params.uplo == 0u);
  let srcIdx = select(col * params.lda + row, row * params.lda + col, isStored);
  Adense[row * params.ldd + col] = A[srcIdx];
}`});var At,$a=fe(()=>{At=`

// triangularize: Adense := dense expansion of op(A) (A or A^T per \`trans\`),
// zero-filling the unstored triangle (exact for a matmul) so strmm can reuse
// sgemm's kernel unchanged. \`diag=1\` substitutes 1.0 on the diagonal; \`diag=2\`
// substitutes 0.0 \u2014 dtrmm's Lo half, where unit diagonal 1.0 = (1.0, 0.0).
@group(0) @binding(0) var<storage, read> A: array<f32>;

@group(0) @binding(1) var<storage, read_write> Adense: array<f32>;

struct Params {
  n: u32,
  lda: u32,
  ldd: u32, // leading dimension of Adense
  uplo: u32, // 0 = lower, 1 = upper
  trans: u32, // 0 = no-transpose (op(A) = A), 1 = transpose (op(A) = A^T)
  diag: u32, // 0 = non-unit, 1 = unit (1.0), 2 = unit, Lo half (0.0)
}


@group(0) @binding(2) var<uniform> params: Params;

@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) gid: vec3u) {
  let row = gid.y;
  let col = gid.x;
  if (row >= params.n || col >= params.n) {
    return;
  }
  if (row == col) {
    Adense[row * params.ldd + col] = select(A[row * params.lda + row], select(0.0, 1.0, params.diag == 1u), params.diag != 0u);
    return;
  }
  var isMeaningful: bool;
  var srcRow: u32;
  var srcCol: u32;
  if (params.trans == 0u) {
    isMeaningful = select(col >= row, col <= row, params.uplo == 0u);
    srcRow = row;
    srcCol = col;
  } else {
    isMeaningful = select(col <= row, col >= row, params.uplo == 0u);
    srcRow = col;
    srcCol = row;
  }
  Adense[row * params.ldd + col] = select(0.0, A[srcRow * params.lda + srcCol], isMeaningful);
}`});var Et,Ya=fe(()=>{Et=`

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
}`});var Qa,Ja=fe(()=>{Qa=`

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
}`});var ei={};pt(ei,{routineShaders:()=>he,shaderSources:()=>Gn});var he,Gn,ri=fe(()=>{ro();oo();io();no();uo();co();po();bo();go();yo();vo();Do();Bo();Ao();Lo();Io();Po();zo();Ro();Fo();Ho();jo();Ko();qo();Uo();$o();Jo();ea();ra();oa();ia();sa();la();da();ca();ma();ha();ba();wa();ya();va();Da();Ba();Aa();La();Ia();Ma();za();Ra();Fa();Ha();ja();Ka();qa();Za();Ua();Xa();$a();Ya();Ja();he={};he.sscal={sscal:to};he.cscal={cscal:ao};he.sswap={sswap:so};he.dswap={dswap:lo};he.saxpy={saxpy:fo};he.scopy={scopy:mo};he.dcopy={dcopy:ho};he.sdot={sdot:wo,"reduction/sum":xt};he.sasum={sasum:xo,"reduction/sum":xt};he.snrm2={snrm2:ko,"reduction/scaledSum":So};he.isamax={isamax:_o,"reduction/argmax":Eo};he.dasum={dasum:No,"reduction/sumF64":vt};he.ddot={ddot:Mo,"reduction/sumF64":vt};he.dscal={dscal:Go};he.daxpy={daxpy:To};he.idamax={idamax:Oo,"reduction/argmaxF64":Co};he.srot={srot:Wo};he.drot={drot:Vo};he.srotm={srotm:Zo};he.drotm={drotm:Xo};he.dnrm2={dnrm2:Yo,"reduction/scaledSumF64":Qo};he.sgemv={sgemv_n:ta,sgemv_t:aa,reduce_partials:st};he.ssymv={ssymv:na,reduce_partials:st,gather_strided:Lr};he.strmv={strmv:ua,strmv_t:fa,reduce_partials:st,gather_strided:Lr};he.strsv={strsv_invert_block:kt,strsv_step:pa,scatter_strided:Dt,strsm_small:St};he.sger={sger:ga,gather_strided:Lr};he.dger={dger:xa,gather_strided:Lr};he.ssyr={ssyr:ka,gather_strided:Lr};he.dsyr={dsyr:Sa,gather_strided:Lr};he.ssyr2={ssyr2:_a,gather_strided:Lr};he.dsyr2={dsyr2:Ea,gather_strided:Lr};he.dgemv={dgemv_n:Na,dgemv_t:Pa,reduce_partials_f64:nt};he.dsymv={dsymv:Ga,dsymv_tile:Ta,reduce_partials_f64:nt};he.dtrmv={dtrmv:Oa,dtrmv_t:Ca,reduce_partials_f64:nt,gather_strided:Lr};he.dtrsv={dtrsv_small:Wa,dtrsv_step:Va,scatter_strided:Dt};he.dgemm={dgemm_small:Bt};he.dgemmtr=he.dgemm;he.dsyrk=he.dgemm;he.dsyr2k=he.dgemm;he.sgemm={sgemm_small:zr,sgemm_large:Gr};he.sgemmtr={sgemm_small:zr,sgemm_large:Gr};he.ssyrk={sgemm_small:zr,sgemm_large:Gr};he.ssyr2k={sgemm_small:zr,sgemm_large:Gr};he.ssymm={sgemm_small:zr,sgemm_large:Gr,symmetrize:_t};he.strmm={sgemm_small:zr,sgemm_large:Gr,triangularize:At};he.dsymm={...he.dgemm,symmetrize:_t};he.dtrmm={...he.dgemm,triangularize:At};he.strsm={strsv_invert_block:kt,strsm_small:St,block_transfer:Et,sgemm_small:zr,sgemm_large:Gr};he.dtrsm={dtrsm_small:Qa,dgemm_small:Bt,block_transfer:Et};Gn=Object.assign({},...Object.values(he))});var ti={};pt(ti,{linkShader:()=>Rn});function Rn(){throw new Error("wgblas: shaders are linked when the browser bundle is built, not at runtime.")}var oi=fe(()=>{});var Jn={};pt(Jn,{Complex32:()=>Er,Complex32Array:()=>sr,Complex64:()=>Ar,Complex64Array:()=>mr,GpuMatrix:()=>Q,GpuVector:()=>q,cleanup:()=>Ut,cscal:()=>ii,dasum:()=>hi,daxpy:()=>di,dcopy:()=>ci,ddot:()=>bi,dgemm:()=>qi,dgemmtr:()=>Zi,dgemv:()=>Hi,dger:()=>Gi,dnrm2:()=>gi,drot:()=>ki,drotm:()=>Si,dscal:()=>si,dswap:()=>li,dsymm:()=>$i,dsymv:()=>Ci,dsyr:()=>Ti,dsyr2:()=>Oi,dsyr2k:()=>Xi,dsyrk:()=>Ui,dtrmm:()=>Yi,dtrmv:()=>ji,dtrsm:()=>es,dtrsv:()=>Vi,gpuName:()=>Xt,idamax:()=>xi,init:()=>Zt,isamax:()=>yi,randomFloat32Array:()=>Jt,randomFloat64Array:()=>Qt,randomTriangularFloat32Array:()=>eo,sasum:()=>pi,saxpy:()=>ui,scopy:()=>fi,sdot:()=>mi,sgemm:()=>ts,sgemmtr:()=>os,sgemv:()=>_i,sger:()=>zi,snrm2:()=>wi,srot:()=>vi,srotm:()=>Di,sscal:()=>ai,sswap:()=>ni,ssymm:()=>ss,ssymv:()=>Ai,ssyr:()=>Ri,ssyr2:()=>Fi,ssyr2k:()=>is,ssyrk:()=>as,strmm:()=>ns,strmv:()=>Ei,strsm:()=>ds,strsv:()=>Mi});function c(...e){e.flat().forEach(o=>o?.destroy())}function rt(e,o,r){let a=e.limits.maxStorageBufferBindingSize;if(o>a)throw new Error(`Buffer "${r}" needs ${o} bytes, exceeding this device's maxStorageBufferBindingSize (${a} bytes). The operands are too large for this device.`)}function y(e,o,r="blas-input",a=!1){let t=o.byteLength;rt(e,t,r);let i=a?GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST,s=e.createBuffer({label:r,size:t,usage:i});return e.queue.writeBuffer(s,0,o),s}function tr(e,o,r,a=!1){return ArrayBuffer.isView(o)?y(e,o,r,a):o._buf}function Or(e,o,r,a){return a===r&&e===o*r}function tt(e,o,r="blas-output"){return rt(e,o,r),e.createBuffer({label:r,size:o,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC})}function ot(e,o,r,a){return ArrayBuffer.isView(o)?a?tt(e,o.byteLength,r):y(e,o,r,!0):o._buf}function V(e,o,r="blas-storage",a=0){return rt(e,o,r),e.createBuffer({label:r,size:o,usage:GPUBufferUsage.STORAGE|a})}function lr(e,o,r="blas-result"){return rt(e,o,r),e.createBuffer({label:r,size:o,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC})}var ys=4,xs=4*1024*1024,vs=32*1024*1024,Fr=new Map,Tt=new WeakMap;function ks(e){let o=Fr.get(e);return o||(o={bySize:new Map,bytes:0},Fr.set(e,o)),o}function Ft(e,o){let r=ks(e),a=r.bySize.get(o)?.pop();return a?r.bytes-=o:(a=e.createBuffer({label:"blas-readback",size:o,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),Tt.set(a,e)),a}function me(e,o,r){let a=r.size,t=Ft(e,a);return o.copyBufferToBuffer(r,0,t,0,a),t}var Ot=new WeakMap;function ge(e,o,r,a){let t=Ft(e,r.size+a.size);return o.copyBufferToBuffer(r,0,t,0,r.size),o.copyBufferToBuffer(a,0,t,r.size,a.size),Ot.set(t,r.size),t}function Ht(e){return Ot.get(e)}function ht(e){let o=Tt.get(e),r=o&&Fr.get(o),a=e.size,t=r?.bySize.get(a)??[];if(!r||a>xs||t.length>=ys||r.bytes+a>vs){e.destroy();return}t.push(e),r.bySize.set(a,t),r.bytes+=a}function bt(e){let o=e===void 0?[...Fr.keys()]:[e];for(let r of o){let a=Fr.get(r);if(a){for(let t of a.bySize.values())t.forEach(i=>i.destroy());Fr.delete(r)}}}var Tr=16,Rt=new WeakMap;function Ds(e){let o=Rt.get(e);return o||(o=e.createBuffer({label:"blas-vec4-fallback",size:Tr,usage:GPUBufferUsage.STORAGE}),Rt.set(e,o)),o}function Be(e,o){let r=o instanceof GPUBuffer?o:o.buffer,a=o instanceof GPUBuffer?0:o.offset??0,t=o instanceof GPUBuffer?o.size:o.size??r.size-a,i=Math.floor(t/Tr)*Tr;return i<Tr?{buffer:Ds(e),offset:0,size:Tr}:{buffer:r,offset:a,size:i}}function Le(e,o,r,a,t=0){if(o%4!==0||t%4!==0)return!1;let i=e instanceof GPUBuffer?e:e.buffer,s=e instanceof GPUBuffer?0:e.offset??0,l=e instanceof GPUBuffer?i.size:e.size??i.size-s,n=Math.floor(l/Tr)*4;if(n<=0)return!1;let d=t+(Math.max(r,1)-1)*o+(Math.max(a,1)-1);return Math.floor(d/4)*4+4<=n}var K=e=>({value:e,type:"u32"}),fr=e=>({value:e,type:"f32"});function G(e,o,r="blas-params"){let a=o.length*4,t=Math.ceil(a/16)*16,i=new ArrayBuffer(t),s=new DataView(i);o.forEach(({value:n,type:d},u)=>{let f=u*4;if(d==="u32")s.setUint32(f,n,!0);else if(d==="i32")s.setInt32(f,n,!0);else if(d==="f32")s.setFloat32(f,n,!0);else throw new Error(`Unknown param type "${d}". Use "f32", "u32", or "i32".`)});let l=e.createBuffer({label:r,size:t,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return e.queue.writeBuffer(l,0,i),l}function Ct(e,o){return o?e.features.has("timestamp-query")?{requiredFeatures:["timestamp-query"]}:(console.warn("timestamp-query not supported on this device \u2014 benchmark mode disabled."),{}):{}}var Ss=8,Hr=new Map,jt=new WeakMap;function Bs(e){let o={device:e,querySet:e.createQuerySet({type:"timestamp",count:2}),resolveBuffer:e.createBuffer({label:"timestamp-resolve",size:16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),readBuffer:e.createBuffer({label:"timestamp-readback",size:16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})};return jt.set(o.querySet,o),o}function wt(e){e.querySet.destroy(),e.resolveBuffer.destroy(),e.readBuffer.destroy()}function _s(e){let o=Hr.get(e.device)??[];if(o.length>=Ss)return wt(e);o.push(e),Hr.set(e.device,o)}function gt(e){let o=e===void 0?[...Hr.keys()]:[e];for(let r of o)(Hr.get(r)??[]).forEach(wt),Hr.delete(r)}function Wt(e){if(!Kt(e))return{querySet:null,passDescriptor:void 0};let{querySet:o}=Hr.get(e)?.pop()??Bs(e);return{querySet:o,passDescriptor:{timestampWrites:{querySet:o,beginningOfPassWriteIndex:0,endOfPassWriteIndex:1}}}}function qe(e,o,r){if(!r)return null;let a=jt.get(r);return o.resolveQuerySet(r,0,2,a.resolveBuffer,0),o.copyBufferToBuffer(a.resolveBuffer,0,a.readBuffer,0,16),a}async function U(e){if(!e)return;let o;try{await e.readBuffer.mapAsync(GPUMapMode.READ),o=new BigInt64Array(e.readBuffer.getMappedRange().slice()),e.readBuffer.unmap()}catch(r){throw wt(e),r}return _s(e),Math.max(0,Number(o[1]-o[0]))/1e6}var Cr=null,Vt=!1,yt=!1,jr=new Map,Zr=new WeakMap,Pr=null,qt=({powerPreference:e,benchmark:o})=>`${e}::${o}`;async function Zt({powerPreference:e="high-performance",benchmark:o=!1,dumpShaders:r=!1}={}){let a={powerPreference:e,benchmark:o,dumpShaders:r},t=qt(a),i=jr.get(t);if(i)return i;if(Cr)Vt&&r!==yt&&console.warn(`dumpShaders: ${r} was requested, but the WebGPU instance was already created with dumpShaders: ${yt}. The first init() call fixes this for the process.`);else if(typeof window>"u"&&!globalThis.navigator?.gpu){let{create:f,globals:p}=await import("webgpu");Object.assign(globalThis,p),Cr=f(r?["enable-dawn-features=dump_shaders,disable_symbol_renaming"]:[]),Vt=!0,yt=r}else r&&console.warn("dumpShaders has no effect in the browser or Deno \u2014 see init()'s docs."),Cr=navigator.gpu;if(!Cr)throw new Error("WebGPU not supported in this environment.");let s=await Cr.requestAdapter({powerPreference:e})??await Cr.requestAdapter();if(!s)throw new Error("No WebGPU adapter found.");let n=[...Ct(s,o).requiredFeatures??[]],d=await s.requestDevice({requiredFeatures:n});d.addEventListener("uncapturederror",f=>{console.error("Uncaptured GPU error:",f.error.message)});let u=n.includes("timestamp-query");return Zr.set(d,{adapter:s,benchmark:u,options:a}),jr.set(t,d),Pr||(Pr=d),d}function Ut(e){if(e===void 0){bt(),gt();for(let r of jr.values())r.destroy();jr.clear(),Pr=null;return}let o=Zr.get(e);o&&(jr.delete(qt(o.options)),Zr.delete(e),bt(e),gt(e),e.destroy(),Pr===e&&(Pr=jr.values().next().value??null))}function Xt(e=Pr){let o=e&&Zr.get(e);if(!o)throw new Error("WebGPU adapter not initialized \u2014 call init() first.");let{device:r,description:a}=o.adapter.info;return{description:a||"unknown",device:r||"unknown"}}function Kt(e=Pr){return Zr.get(e)?.benchmark??!1}function Wr(){if(!Pr)throw new Error("WebGPU device not initialized \u2014 call init() first.");return Pr}async function ce(e,o=Float32Array){let r=!1;try{await e.mapAsync(GPUMapMode.READ);let a=new o(e.getMappedRange().slice());return e.unmap(),r=!0,a}finally{r?ht(e):e.destroy()}}async function ye(e){let o=Ht(e),r=!1;try{await e.mapAsync(GPUMapMode.READ);let a=e.getMappedRange(),t=new Float32Array(a.slice(0,o)),i=new Float32Array(a.slice(o));return e.unmap(),r=!0,{hi:t,lo:i}}finally{r?ht(e):e.destroy()}}var $t=(e,o)=>Number.isFinite(o)?Math.fround(e-o):0,As=(e,o,r)=>Number.isFinite(e)?Math.abs(o+r-e)<=Math.abs(e)*9094947017729282e-28:Object.is(o,e);function W(e){let o=e.length,r=new Float32Array(o),a=new Float32Array(o);for(let t=0;t<o;t++){let i=Math.fround(e[t]);r[t]=i,a[t]=$t(e[t],i)}return{hi:r,lo:a}}function yr(e,o){let r=e.length,a=new Float64Array(r);for(let t=0;t<r;t++)a[t]=e[t]+o[t];return a}function Ee(e,o,r){let a=yr(e,o),t=Math.min(a.length,r.length);for(let i=0;i<t;i++){let s=r[i],l=Math.fround(s),n=$t(s,l);Object.is(e[i],l)&&Object.is(o[i],n)&&As(s,l,n)&&(a[i]=s)}return a}var Ar=class{constructor(o,r){this.re=o,this.im=r}},mr=class extends Array{constructor(o){if(o===void 0){super();return}if(typeof o=="number"){super(o);for(let a=0;a<o;a++)this[a]=new Ar(0,0);return}let r=Array.from(o);if(super(),r.length!==0){if(r[0]instanceof Ar){for(let a of r){if(!(a instanceof Ar))throw new Error("Complex64Array expects every element to be a Complex64.");this.push(a)}return}if(r.length%2!==0)throw new Error("Complex64Array expects an even number of interleaved [re, im, ...] values.");for(let a=0;a<r.length;a+=2){if(typeof r[a]!="number"||typeof r[a+1]!="number")throw new Error("Complex64Array expects interleaved [re, im, ...] values to be numbers.");this.push(new Ar(r[a],r[a+1]))}}}};function Kr(e,o=e.length){let r=new Float32Array(o*2);for(let a=0;a<o;a++)r[a*2]=e[a].re,r[a*2+1]=e[a].im;return r}function at(e,o=e.length){let r=new Float64Array(o),a=new Float64Array(o);for(let u=0;u<o;u++)r[u]=e[u].re,a[u]=e[u].im;let{hi:t,lo:i}=W(r),{hi:s,lo:l}=W(a),n=new Float32Array(o*2),d=new Float32Array(o*2);for(let u=0;u<o;u++)n[u*2]=t[u],n[u*2+1]=s[u],d[u*2]=i[u],d[u*2+1]=l[u];return{hi:n,lo:d}}function it(e,o){let r=e.length/2,a=new Float32Array(r),t=new Float32Array(r),i=new Float32Array(r),s=new Float32Array(r);for(let u=0;u<r;u++)a[u]=e[u*2],i[u]=e[u*2+1],t[u]=o[u*2],s[u]=o[u*2+1];let l=yr(a,t),n=yr(i,s),d=new mr(r);for(let u=0;u<r;u++)d[u]=new Ar(l[u],n[u]);return d}var Er=class{constructor(o,r){this.re=Math.fround(o),this.im=Math.fround(r)}},sr=class extends Array{constructor(o){if(o===void 0){super();return}if(typeof o=="number"){super(o);for(let a=0;a<o;a++)this[a]=new Er(0,0);return}let r=Array.from(o);if(super(),r.length!==0){if(r[0]instanceof Er){for(let a of r){if(!(a instanceof Er))throw new Error("Complex32Array expects every element to be a Complex32.");this.push(a)}return}if(r.length%2!==0)throw new Error("Complex32Array expects an even number of interleaved [re, im, ...] values.");for(let a=0;a<r.length;a+=2){if(typeof r[a]!="number"||typeof r[a+1]!="number")throw new Error("Complex32Array expects interleaved [re, im, ...] values to be numbers.");this.push(new Er(r[a],r[a+1]))}}}};var q=class e{static typeName="GpuVector";constructor(o,r,a=Float32Array,t=null,i=null){this._buf=o,this._loBuf=t,this.length=r,this.dtype=a,this.device=i??Wr()}static from(o,r){let a=o instanceof GPUDevice,t=a?o:Wr(),i=a?r:o;if(i instanceof Float64Array){let{hi:l,lo:n}=W(i),d=y(t,l,"gpu-vector-f64-hi",!0),u=y(t,n,"gpu-vector-f64-lo",!0);return new e(d,i.length,Float64Array,u,t)}if(i instanceof sr){let l=y(t,Kr(i),"gpu-vector-complex32",!0);return new e(l,i.length,sr,null,t)}if(i instanceof mr){let{hi:l,lo:n}=at(i),d=y(t,l,"gpu-vector-complex64-hi",!0),u=y(t,n,"gpu-vector-complex64-lo",!0);return new e(d,i.length,mr,u,t)}if(!(i instanceof Float32Array))throw new Error("GpuVector.from expects a Float32Array, Float64Array, Complex32Array, or Complex64Array.");let s=y(t,i,"gpu-vector",!0);return new e(s,i.length,i.constructor,null,t)}async read(){let o=this.device,r=o.createCommandEncoder(),a=this._loBuf?ge(o,r,this._buf,this._loBuf):me(o,r,this._buf);if(o.queue.submit([r.finish()]),this.dtype===sr)return new sr(await ce(a,Float32Array));if(!this._loBuf)return ce(a,this.dtype);let{hi:t,lo:i}=await ye(a);return this.dtype===mr?it(t,i):yr(t,i)}destroy(){this._buf.destroy(),this._loBuf&&this._loBuf.destroy()}};var Q=class e{static typeName="GpuMatrix";constructor(o,r,a,t,i=null,s="row-major",l=null,n=Float32Array){this._buf=o,this._loBuf=i,this.rows=r,this.cols=a,this.lda=t,this.layout=s,this.dtype=n,this.device=l??Wr()}static from(o,...r){let a=o instanceof GPUDevice,t=a?o:Wr(),i=a?r.shift():o,[s,l,n,d="row-major"]=r;if(d!=="row-major"&&d!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");let u=d==="row-major";if(n===void 0&&(n=u?l:s),!(i instanceof Float32Array)&&!(i instanceof Float64Array)&&!(i instanceof sr)&&!(i instanceof mr))throw new Error("GpuMatrix.from expects a Float32Array, Float64Array, Complex32Array, or Complex64Array.");if(!Number.isInteger(s)||s<=0)throw new Error("rows must be a positive integer.");if(!Number.isInteger(l)||l<=0)throw new Error("cols must be a positive integer.");let f=u?l:s;if(!Number.isInteger(n)||n<f)throw new Error(`lda must be an integer >= ${u?"cols":"rows"}.`);let p=u?s:l;if(i.length<p*n)throw new Error("data does not have enough elements for the given rows, cols, and lda.");if(i instanceof Float64Array){let h=p*n,{hi:b,lo:g}=W(i.subarray(0,h)),w=y(t,b,"gpu-matrix-f64-hi",!0),x=y(t,g,"gpu-matrix-f64-lo",!0);return new e(w,s,l,n,x,d,t,Float64Array)}if(i instanceof sr){let h=y(t,Kr(i,p*n),"gpu-matrix-complex32",!0);return new e(h,s,l,n,null,d,t,sr)}if(i instanceof mr){let{hi:h,lo:b}=at(i,p*n),g=y(t,h,"gpu-matrix-complex64-hi",!0),w=y(t,b,"gpu-matrix-complex64-lo",!0);return new e(g,s,l,n,w,d,t,mr)}let m=y(t,i.subarray(0,p*n),"gpu-matrix",!0);return new e(m,s,l,n,null,d,t)}async read(){let o=this.device,r=o.createCommandEncoder(),a=this._loBuf?ge(o,r,this._buf,this._loBuf):me(o,r,this._buf);o.queue.submit([r.finish()]);let t=this.layout!=="column-major",i=t?this.rows:this.cols,s=t?this.cols:this.rows;if(this.dtype===sr){let d=new sr(await ce(a,Float32Array));if(this.lda===s)return d;let u=new sr(i*s);for(let f=0;f<i;f++)for(let p=0;p<s;p++)u[f*s+p]=d[f*this.lda+p];return u}if(this._loBuf){let{hi:d,lo:u}=await ye(a);if(this.dtype===mr){let m=it(d,u);if(this.lda===s)return m;let h=new mr(i*s);for(let b=0;b<i;b++)for(let g=0;g<s;g++)h[b*s+g]=m[b*this.lda+g];return h}let f=yr(d,u);if(this.lda===s)return f;let p=new Float64Array(i*s);for(let m=0;m<i;m++)p.set(f.subarray(m*this.lda,m*this.lda+s),m*s);return p}let l=await ce(a,Float32Array);if(this.lda===s)return l;let n=new Float32Array(i*s);for(let d=0;d<i;d++)n.set(l.subarray(d*this.lda,d*this.lda+s),d*s);return n}destroy(){this._buf.destroy(),this._loBuf&&this._loBuf.destroy()}};function Yt(e){let o=e>>>0;return function(){o=o+1831565813|0;let r=Math.imul(o^o>>>15,1|o);return r=r+Math.imul(r^r>>>7,61|r)^r,((r^r>>>14)>>>0)/4294967296}}function Jt(e,o=-1,r=1,a){let t=new Float32Array(e),i=a===void 0?Math.random:Yt(a);for(let s=0;s<e;s++)t[s]=o+i()*(r-o);return t}function Qt(e,o=-1,r=1,a){let t=new Float64Array(e),i=a===void 0?Math.random:Yt(a);for(let s=0;s<e;s++)t[s]=o+i()*(r-o);return t}function eo(e,o,r="lower",a=-1,t=1,i=5,s=15,l="row-major"){if(r!=="lower"&&r!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(l!=="row-major"&&l!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(o<e)throw new Error("lda must be >= n.");let n=l==="column-major",d=(f,p)=>n?p*o+f:f*o+p,u=new Float32Array(e*o);for(let f=0;f<e;f++){for(let p=0;p<e;p++){if(f===p)continue;(r==="lower"?p<f:p>f)&&(u[d(f,p)]=a+Math.random()*(t-a))}u[d(f,f)]=i+Math.random()*(s-i)}return u}function E(e,o,r,a=0){let t=r.map((i,s)=>({binding:a+s,resource:i instanceof GPUBuffer?{buffer:i}:i}));return e.createBindGroup({layout:o,entries:t})}function X(e,o){e.queue.submit([o.finish()])}function Xe(e){let{querySet:o,passDescriptor:r}=Wt(e);return{commandEncoder:e.createCommandEncoder(),querySet:o,passDescriptor:r}}function $e(e,o,r,a,t){let i=e.beginComputePass(t);i.setPipeline(o),i.setBindGroup(0,r),typeof a=="number"?i.dispatchWorkgroups(a):i.dispatchWorkgroups(a.x,a.y,a.z??1),i.end()}function Ne(e,o){if(o.length===1){let[i]=o;return Ge(e,i.pipeline,i.bindGroup,i.workgroups)}let{commandEncoder:r,querySet:a}=Xe(e);o.forEach((i,s)=>{let l;a&&s===0?l={timestampWrites:{querySet:a,beginningOfPassWriteIndex:0}}:a&&s===o.length-1&&(l={timestampWrites:{querySet:a,endOfPassWriteIndex:1}}),$e(r,i.pipeline,i.bindGroup,i.workgroups,l)});let t=qe(e,r,a);return{commandEncoder:r,ts:t}}function Ge(e,o,r,a){let{commandEncoder:t,querySet:i,passDescriptor:s}=Xe(e);$e(t,o,r,a,s);let l=qe(e,t,i);return{commandEncoder:t,ts:l}}var Lt=new WeakMap;async function P(e,o,r="main"){Lt.has(e)||Lt.set(e,new Map);let a=Lt.get(e),t=`${o}::${r}`;if(!a.has(t)){let i=Fn(e,o,r).catch(s=>{throw a.delete(t),s});a.set(t,i)}return a.get(t)}async function Tn(e){if(typeof process>"u"||!process.versions?.node){let{shaderSources:r}=await Promise.resolve().then(()=>(ri(),ei)),a=r[e];if(!a)throw new Error(`Shader "${e}" not found in browser bundle.`);return{code:a}}let{linkShader:o}=await Promise.resolve().then(()=>(oi(),ti));return o(e)}async function Fn(e,o,r="main"){let{code:a,locate:t}=await Tn(o),i=e.createShaderModule({label:o,code:a}),s=await i.getCompilationInfo(),n=(t?t(s):s.messages.map(f=>({type:f.type,message:f.message,where:`line ${f.lineNum} of the linked ${o}`}))).filter(f=>f.type==="error");if(n.length>0)throw new Error(`Shader "${o}" compilation failed:
${n.map(f=>`  ${f.where}: ${f.message}`).join(`
`)}`);let d=r==="main"?{module:i}:{module:i,entryPoint:r},u=e.createComputePipeline({label:o,layout:"auto",compute:d});return u._shaderModule=i,u}function Ye(e,o,r){let a=e.limits.maxComputeWorkgroupsPerDimension;return r===void 0?Math.min(Math.ceil(o/64),a):{x:Math.min(Math.ceil(r/8),a),y:Math.min(Math.ceil(o/8),a)}}function oe(e,o,r,a="x"){let t=e.limits.maxComputeWorkgroupsPerDimension;if(o>t)throw new Error(`${r}: this problem needs ${o} workgroups in ${a}, but the device allows ${t} (maxComputeWorkgroupsPerDimension). The operands are too large for this device \u2014 split the operation into smaller blocks.`);return o}function Ur(e,o,r,a){return a===void 0?oe(e,Math.ceil(r/64),o):{x:oe(e,Math.ceil(a/8),o,"x"),y:oe(e,Math.ceil(r/8),o,"y")}}function $(e){if(!(e instanceof GPUDevice))throw new Error("device must be a GPUDevice.")}function Y(e,o,r){for(let[a,t]of Object.entries(r))if(!(!(t instanceof q)&&!(t instanceof Q))&&t.device!==e)throw new Error(`${o}: ${a} belongs to a different GPUDevice than the one passed in. GPU buffers cannot be shared across devices \u2014 recreate the operand on this device, or call the routine with the device that owns it.`)}async function ai(e,o,r,a,t){let i=a instanceof q;if($(e),Y(e,"sscal",{x:a}),!Number.isInteger(o)||!Number.isInteger(t))throw new Error("n and incx must be integers.");if(typeof r!="number")throw new Error("alpha must be a number.");if(Number.isNaN(r))throw new Error("alpha must not be NaN.");if(!Number.isFinite(r))throw new Error("alpha must be finite.");if(t<=0)throw new Error("incx must be positive.");if(!(a instanceof Float32Array)&&!(a instanceof q))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return i?{}:{x:a};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");if(r===1)return i?{}:{x:a};let s=await P(e,"sscal"),l=null,n=null,d=null;try{l=i?a._buf:y(e,a,"sscal-x",!0),n=G(e,[{value:o,type:"u32"},{value:r,type:"f32"},{value:t,type:"u32"}],"sscal-params");let u=E(e,s.getBindGroupLayout(0),[l,n]),{commandEncoder:f,ts:p}=Ge(e,s,u,Ye(e,o));d=i?null:me(e,f,l),X(e,f);let m=await U(p);if(i)return m!==void 0?{gpuTimeMs:m}:{};let h=await ce(d,Float32Array);return d=null,m!==void 0?{x:h,gpuTimeMs:m}:{x:h}}finally{!i&&l&&c(l),n&&c(n),d&&c(d)}}async function ii(e,o,r,a,t){let i=a instanceof q;if($(e),Y(e,"cscal",{x:a}),!Number.isInteger(o)||!Number.isInteger(t))throw new Error("n and incx must be integers.");if(!(r instanceof Er))throw new Error("alpha must be a Complex32.");if(Number.isNaN(r.re)||Number.isNaN(r.im))throw new Error("alpha must not be NaN.");if(!Number.isFinite(r.re)||!Number.isFinite(r.im))throw new Error("alpha must be finite.");if(t<=0)throw new Error("incx must be positive.");if(!(a instanceof sr)&&!i)throw new Error("x must be a Complex32Array or GpuVector.");if(i&&a.dtype!==sr)throw new Error("x must be a Complex32Array-backed GpuVector.");if(o<=0)return i?{}:{x:a};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");let s=await P(e,"cscal"),l=null,n=null,d=null;try{l=i?a._buf:y(e,Kr(a),"cscal-x",!0),n=G(e,[{value:o,type:"u32"},{value:r.re,type:"f32"},{value:r.im,type:"f32"},{value:t,type:"u32"}],"cscal-params");let u=E(e,s.getBindGroupLayout(0),[l,n]),{commandEncoder:f,ts:p}=Ge(e,s,u,Ye(e,o));d=i?null:me(e,f,l),X(e,f);let m=await U(p);if(i)return m!==void 0?{gpuTimeMs:m}:{};let h=await ce(d,Float32Array);d=null;let b=new sr(h);return m!==void 0?{x:b,gpuTimeMs:m}:{x:b}}finally{!i&&l&&c(l),n&&c(n),d&&c(d)}}async function si(e,o,r,a,t){let i=a instanceof q;if($(e),!Number.isInteger(o)||!Number.isInteger(t))throw new Error("n and incx must be integers.");if(typeof r!="number")throw new Error("alpha must be a number.");if(Number.isNaN(r))throw new Error("alpha must not be NaN.");if(!Number.isFinite(r))throw new Error("alpha must be finite.");if(!(a instanceof Float64Array)&&!i)throw new Error("x must be a Float64Array or GpuVector.");if(i&&a.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(t<=0)throw new Error("incx must be positive.");if(Y(e,"dscal",{x:a}),o<=0)return i?{}:{x:a};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");if(r===1)return i?{}:{x:a};let s=await P(e,"dscal"),{hi:l,lo:n}=W(new Float64Array([r])),d=null,u=null,f=null,p=null;try{if(i)d=a._buf,u=a._loBuf;else{let{hi:v,lo:k}=W(a);d=y(e,v,"dscal-xHi",!0),u=y(e,k,"dscal-xLo",!0)}f=G(e,[{value:o,type:"u32"},{value:l[0],type:"f32"},{value:n[0],type:"f32"},{value:t,type:"u32"}],"dscal-params");let m=E(e,s.getBindGroupLayout(0),[d,u,f]),{commandEncoder:h,ts:b}=Ge(e,s,m,Ye(e,o));p=i?null:ge(e,h,d,u),X(e,h);let g=await U(b);if(i)return g!==void 0?{gpuTimeMs:g}:{};let{hi:w,lo:x}=await ye(p);p=null;let S=Ee(w,x,a);return g!==void 0?{x:S,gpuTimeMs:g}:{x:S}}finally{!i&&d&&c(d),!i&&u&&c(u),f&&c(f),p&&c(p)}}async function ni(e,o,r,a,t,i){let s=r instanceof q,l=t instanceof q;if($(e),Y(e,"sswap",{x:r,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!(r instanceof Float32Array)&&!(r instanceof q))throw new Error("x must be a Float32Array or GpuVector.");if(!(t instanceof Float32Array)&&!(t instanceof q))throw new Error("y must be a Float32Array or GpuVector.");if(r.constructor!==t.constructor)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return s?{}:{x:r,y:t};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await P(e,"sswap"),d=null,u=null,f=null,p=null,m=null;try{d=s?r._buf:y(e,r,"sswap-x",!0),u=l?t._buf:y(e,t,"sswap-y",!0),f=G(e,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"sswap-params");let h=E(e,n.getBindGroupLayout(0),[d,u,f]),{commandEncoder:b,ts:g}=Ge(e,n,h,Ye(e,o));p=s?null:me(e,b,d),m=l?null:me(e,b,u),X(e,b);let w=await U(g);if(s)return w!==void 0?{gpuTimeMs:w}:{};let x=await ce(p,Float32Array);p=null;let S=await ce(m,Float32Array);return m=null,w!==void 0?{x,y:S,gpuTimeMs:w}:{x,y:S}}finally{!s&&d&&c(d),!l&&u&&c(u),f&&c(f),p&&c(p),m&&c(m)}}async function li(e,o,r,a,t,i){let s=r instanceof q,l=t instanceof q;if($(e),Y(e,"dswap",{x:r,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!(r instanceof Float64Array)&&!s)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!l)throw new Error("y must be a Float64Array or GpuVector.");if(s&&r.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(l&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(s!==l)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0)return s?{}:{x:r,y:t};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await P(e,"dswap"),d=null,u=null,f=null,p=null,m=null,h=null,b=null;try{if(s)d=r._buf,u=r._loBuf,f=t._buf,p=t._loBuf;else{let N=W(r),R=W(t);d=y(e,N.hi,"dswap-xHi",!0),u=y(e,N.lo,"dswap-xLo",!0),f=y(e,R.hi,"dswap-yHi",!0),p=y(e,R.lo,"dswap-yLo",!0)}m=G(e,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"dswap-params");let g=E(e,n.getBindGroupLayout(0),[d,u,f,p,m]),{commandEncoder:w,ts:x}=Ge(e,n,g,Ye(e,o));h=s?null:ge(e,w,d,u),b=l?null:ge(e,w,f,p),X(e,w);let S=await U(x);if(s)return S!==void 0?{gpuTimeMs:S}:{};let{hi:v,lo:k}=await ye(h);h=null;let{hi:D,lo:B}=await ye(b);b=null;let I=Float64Array.from(r),_=Float64Array.from(t);for(let N=0;N<o;N++)I[N*a]=t[N*i],_[N*i]=r[N*a];let L=Ee(v,k,I),A=Ee(D,B,_);return S!==void 0?{x:L,y:A,gpuTimeMs:S}:{x:L,y:A}}finally{!s&&d&&c(d),!s&&u&&c(u),!l&&f&&c(f),!l&&p&&c(p),m&&c(m),h&&c(h),b&&c(b)}}async function ui(e,o,r,a,t,i,s){let l=a instanceof q,n=i instanceof q;if($(e),Y(e,"saxpy",{x:a,y:i}),!Number.isInteger(o)||!Number.isInteger(t)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(typeof r!="number")throw new Error("alpha must be a number.");if(Number.isNaN(r))throw new Error("alpha must not be NaN.");if(!Number.isFinite(r))throw new Error("alpha must be finite.");if(t<=0||s<=0)throw new Error("incx and incy must be positive.");if(!l&&!(a instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!n&&!(i instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(l!==n)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return n?{}:{y:i};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");if(i.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");if(r===0)return n?{}:{y:i};let d=await P(e,"saxpy"),u=null,f=null,p=null,m=null;try{u=l?a._buf:y(e,a,"saxpy-x",!1),f=n?i._buf:y(e,i,"saxpy-y",!0),p=G(e,[{value:o,type:"u32"},{value:r,type:"f32"},{value:t,type:"u32"},{value:s,type:"u32"}],"saxpy-params");let h=E(e,d.getBindGroupLayout(0),[u,f,p]),{commandEncoder:b,ts:g}=Ge(e,d,h,Ye(e,o));m=n?null:me(e,b,f),X(e,b);let w=await U(g);if(n)return w!==void 0?{gpuTimeMs:w}:{};let x=await ce(m,Float32Array);return m=null,w!==void 0?{y:x,gpuTimeMs:w}:{y:x}}finally{!l&&u&&c(u),!n&&f&&c(f),p&&c(p),m&&c(m)}}async function di(e,o,r,a,t,i,s){let l=a instanceof q,n=i instanceof q;if($(e),!Number.isInteger(o)||!Number.isInteger(t)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(typeof r!="number")throw new Error("alpha must be a number.");if(Number.isNaN(r))throw new Error("alpha must not be NaN.");if(!Number.isFinite(r))throw new Error("alpha must be finite.");if(!(a instanceof Float64Array)&&!l)throw new Error("x must be a Float64Array or GpuVector.");if(!(i instanceof Float64Array)&&!n)throw new Error("y must be a Float64Array or GpuVector.");if(l&&a.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(n&&i.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(l!==n)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(t<=0||s<=0)throw new Error("incx and incy must be positive.");if(Y(e,"daxpy",{x:a,y:i}),o<=0)return n?{}:{y:i};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");if(i.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");if(r===0)return n?{}:{y:i};let d=await P(e,"daxpy"),{hi:u,lo:f}=W(new Float64Array([r])),p=null,m=null,h=null,b=null,g=null,w=null;try{if(l)p=a._buf,m=a._loBuf,h=i._buf,b=i._loBuf;else{let _=W(a),L=W(i);p=y(e,_.hi,"daxpy-xHi",!1),m=y(e,_.lo,"daxpy-xLo",!1),h=y(e,L.hi,"daxpy-yHi",!0),b=y(e,L.lo,"daxpy-yLo",!0)}g=G(e,[{value:o,type:"u32"},{value:u[0],type:"f32"},{value:f[0],type:"f32"},{value:t,type:"u32"},{value:s,type:"u32"}],"daxpy-params");let x=E(e,d.getBindGroupLayout(0),[p,m,h,b,g]),{commandEncoder:S,ts:v}=Ge(e,d,x,Ye(e,o));w=n?null:ge(e,S,h,b),X(e,S);let k=await U(v);if(n)return k!==void 0?{gpuTimeMs:k}:{};let{hi:D,lo:B}=await ye(w);w=null;let I=Ee(D,B,i);return k!==void 0?{y:I,gpuTimeMs:k}:{y:I}}finally{!l&&p&&c(p),!l&&m&&c(m),!n&&h&&c(h),!n&&b&&c(b),g&&c(g),w&&c(w)}}async function fi(e,o,r,a,t,i){let s=r instanceof q,l=t instanceof q;if($(e),Y(e,"scopy",{x:r,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!s&&!(r instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!l&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(s!==l)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return l?{}:{y:t};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await P(e,"scopy"),d=null,u=null,f=null,p=null;try{d=s?r._buf:y(e,r,"scopy-x",!1),u=l?t._buf:y(e,t,"scopy-y",!0),f=G(e,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"scopy-params");let m=E(e,n.getBindGroupLayout(0),[d,u,f]),{commandEncoder:h,ts:b}=Ge(e,n,m,Ye(e,o));p=l?null:me(e,h,u),X(e,h);let g=await U(b);if(l)return g!==void 0?{gpuTimeMs:g}:{};let w=await ce(p,Float32Array);return p=null,g!==void 0?{y:w,gpuTimeMs:g}:{y:w}}finally{!s&&d&&c(d),!l&&u&&c(u),f&&c(f),p&&c(p)}}async function ci(e,o,r,a,t,i){let s=r instanceof q,l=t instanceof q;if($(e),Y(e,"dcopy",{x:r,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!(r instanceof Float64Array)&&!s)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!l)throw new Error("y must be a Float64Array or GpuVector.");if(s&&r.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(l&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(s!==l)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0)return l?{}:{y:t};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await P(e,"dcopy"),d=null,u=null,f=null,p=null,m=null,h=null;try{if(s)d=r._buf,u=r._loBuf,f=t._buf,p=t._loBuf;else{let B=W(r),I=W(t);d=y(e,B.hi,"dcopy-xHi",!1),u=y(e,B.lo,"dcopy-xLo",!1),f=y(e,I.hi,"dcopy-yHi",!0),p=y(e,I.lo,"dcopy-yLo",!0)}m=G(e,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"dcopy-params");let b=E(e,n.getBindGroupLayout(0),[d,u,f,p,m]),{commandEncoder:g,ts:w}=Ge(e,n,b,Ye(e,o));h=l?null:ge(e,g,f,p),X(e,g);let x=await U(w);if(l)return x!==void 0?{gpuTimeMs:x}:{};let{hi:S,lo:v}=await ye(h);h=null;let k=Float64Array.from(t);for(let B=0;B<o;B++)k[B*i]=r[B*a];let D=Ee(S,v,k);return x!==void 0?{y:D,gpuTimeMs:x}:{y:D}}finally{!s&&d&&c(d),!s&&u&&c(u),!l&&f&&c(f),!l&&p&&c(p),m&&c(m),h&&c(h)}}async function mi(e,o,r,a,t,i){let s=r instanceof q,l=t instanceof q;if($(e),Y(e,"sdot",{x:r,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!s&&!(r instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!l&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(s!==l)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return{dot:0};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await P(e,"sdot"),d=await P(e,"reduction/sum"),u=null,f=null,p=null,m=null,h=null,b=null;try{u=s?r._buf:y(e,r,"sdot-x",!1),f=l?t._buf:y(e,t,"sdot-y",!1),p=V(e,512,"sdot-partials"),m=lr(e,4,"sdot-result"),h=G(e,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"sdot-params");let g=E(e,n.getBindGroupLayout(0),[u,f,p,h]),w=E(e,d.getBindGroupLayout(0),[p,m]),{commandEncoder:x,ts:S}=Ne(e,[{pipeline:n,bindGroup:g,workgroups:128},{pipeline:d,bindGroup:w,workgroups:1}]);b=me(e,x,m),X(e,x);let v=ce(b,Float32Array);b=null;let[k,D]=await Promise.all([U(S),v]);return k!==void 0?{dot:D[0],gpuTimeMs:k}:{dot:D[0]}}finally{!s&&u&&c(u),!l&&f&&c(f),p&&c(p),m&&c(m),h&&c(h),b&&c(b)}}async function pi(e,o,r,a){let t=r instanceof q;if($(e),Y(e,"sasum",{x:r}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(r instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return{asum:0};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let i=await P(e,"sasum"),s=await P(e,"reduction/sum"),l=null,n=null,d=null,u=null,f=null;try{l=t?r._buf:y(e,r,"sasum-x",!1),n=V(e,512,"sasum-partials"),d=lr(e,4,"sasum-result"),u=G(e,[{value:o,type:"u32"},{value:a,type:"u32"}],"sasum-params");let p=E(e,i.getBindGroupLayout(0),[l,n,u]),m=E(e,s.getBindGroupLayout(0),[n,d]),{commandEncoder:h,ts:b}=Ne(e,[{pipeline:i,bindGroup:p,workgroups:128},{pipeline:s,bindGroup:m,workgroups:1}]);f=me(e,h,d),X(e,h);let g=ce(f,Float32Array);f=null;let[w,x]=await Promise.all([U(b),g]);return w!==void 0?{asum:x[0],gpuTimeMs:w}:{asum:x[0]}}finally{!t&&l&&c(l),n&&c(n),d&&c(d),u&&c(u),f&&c(f)}}async function hi(e,o,r,a){let t=r instanceof q;if($(e),Y(e,"dasum",{x:r}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(r instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(t&&r.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(o<=0)return{asum:0};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let i=await P(e,"dasum"),s=await P(e,"reduction/sumF64"),l=null,n=null,d=null,u=null,f=null,p=null,m=null,h=null;try{if(t)l=r._buf,n=r._loBuf;else{let{hi:I,lo:_}=W(r.map(Math.abs));l=y(e,I,"dasum-xHi",!1),n=y(e,_,"dasum-xLo",!1)}d=V(e,512,"dasum-partialsHi"),u=V(e,512,"dasum-partialsLo"),f=lr(e,4,"dasum-result-hi"),p=lr(e,4,"dasum-result-lo"),m=G(e,[{value:o,type:"u32"},{value:a,type:"u32"}],"dasum-params");let b=E(e,i.getBindGroupLayout(0),[l,n,d,u,m]),g=E(e,s.getBindGroupLayout(0),[d,u,f,p]),{commandEncoder:w,ts:x}=Ne(e,[{pipeline:i,bindGroup:b,workgroups:128},{pipeline:s,bindGroup:g,workgroups:1}]);h=ge(e,w,f,p),X(e,w);let S=ye(h);h=null;let[v,{hi:k,lo:D}]=await Promise.all([U(x),S]),B=yr(k,D)[0];return v!==void 0?{asum:B,gpuTimeMs:v}:{asum:B}}finally{!t&&l&&c(l),!t&&n&&c(n),d&&c(d),u&&c(u),f&&c(f),p&&c(p),m&&c(m),h&&c(h)}}async function bi(e,o,r,a,t,i){let s=r instanceof q,l=t instanceof q;if($(e),Y(e,"ddot",{x:r,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!s&&!(r instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!l&&!(t instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(s&&r.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(l&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(s!==l)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0)return{dot:0};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await P(e,"ddot"),d=await P(e,"reduction/sumF64"),u=null,f=null,p=null,m=null,h=null,b=null,g=null,w=null,x=null,S=null;try{if(s)u=r._buf,f=r._loBuf,p=t._buf,m=t._loBuf;else{let R=W(r),M=W(t);u=y(e,R.hi,"ddot-xHi",!1),f=y(e,R.lo,"ddot-xLo",!1),p=y(e,M.hi,"ddot-yHi",!1),m=y(e,M.lo,"ddot-yLo",!1)}h=V(e,512,"ddot-partialsHi"),b=V(e,512,"ddot-partialsLo"),g=lr(e,4,"ddot-result-hi"),w=lr(e,4,"ddot-result-lo"),x=G(e,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"ddot-params");let v=E(e,n.getBindGroupLayout(0),[u,f,p,m,h,b,x]),k=E(e,d.getBindGroupLayout(0),[h,b,g,w]),{commandEncoder:D,ts:B}=Ne(e,[{pipeline:n,bindGroup:v,workgroups:128},{pipeline:d,bindGroup:k,workgroups:1}]);S=ge(e,D,g,w),X(e,D);let I=ye(S);S=null;let[_,{hi:L,lo:A}]=await Promise.all([U(B),I]),N=yr(L,A)[0];return _!==void 0?{dot:N,gpuTimeMs:_}:{dot:N}}finally{!s&&u&&c(u),!s&&f&&c(f),!l&&p&&c(p),!l&&m&&c(m),h&&c(h),b&&c(b),g&&c(g),w&&c(w),x&&c(x),S&&c(S)}}async function wi(e,o,r,a){let t=r instanceof q;if($(e),Y(e,"snrm2",{x:r}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(r instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return{nrm2:0};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let i=await P(e,"snrm2"),s=await P(e,"reduction/scaledSum"),l=null,n=null,d=null,u=null,f=null;try{l=t?r._buf:y(e,r,"snrm2-x",!1),n=V(e,384*4,"snrm2-partials"),d=lr(e,4,"snrm2-result"),u=G(e,[{value:o,type:"u32"},{value:a,type:"u32"}],"snrm2-params");let p=E(e,i.getBindGroupLayout(0),[l,n,u]),m=E(e,s.getBindGroupLayout(0),[n,d]),{commandEncoder:h,ts:b}=Ne(e,[{pipeline:i,bindGroup:p,workgroups:128},{pipeline:s,bindGroup:m,workgroups:1}]);f=me(e,h,d),X(e,h);let g=ce(f,Float32Array);f=null;let[w,x]=await Promise.all([U(b),g]),S=x[0];return w!==void 0?{nrm2:S,gpuTimeMs:w}:{nrm2:S}}finally{!t&&l&&c(l),n&&c(n),d&&c(d),u&&c(u),f&&c(f)}}async function gi(e,o,r,a){let t=r instanceof q;if($(e),Y(e,"dnrm2",{x:r}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(r instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(t&&r.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(o<=0)return{nrm2:0};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let i=await P(e,"dnrm2"),s=await P(e,"reduction/scaledSumF64"),l=null,n=null,d=null,u=null,f=null,p=null,m=null;try{if(t)l=r._buf,n=r._loBuf;else{let{hi:B,lo:I}=W(r);l=y(e,B,"dnrm2-xHi",!1),n=y(e,I,"dnrm2-xLo",!1)}d=V(e,896*4,"dnrm2-partials"),u=lr(e,4,"dnrm2-result-hi"),f=lr(e,4,"dnrm2-result-lo"),p=G(e,[{value:o,type:"u32"},{value:a,type:"u32"}],"dnrm2-params");let h=E(e,i.getBindGroupLayout(0),[l,n,d,p]),b=E(e,s.getBindGroupLayout(0),[d,u,f]),{commandEncoder:g,ts:w}=Ne(e,[{pipeline:i,bindGroup:h,workgroups:128},{pipeline:s,bindGroup:b,workgroups:1}]);m=ge(e,g,u,f),X(e,g);let x=ye(m);m=null;let[S,{hi:v,lo:k}]=await Promise.all([U(w),x]),D=yr(v,k)[0];return S!==void 0?{nrm2:D,gpuTimeMs:S}:{nrm2:D}}finally{!t&&l&&c(l),!t&&n&&c(n),d&&c(d),u&&c(u),f&&c(f),p&&c(p),m&&c(m)}}async function yi(e,o,r,a){let t=r instanceof q;if($(e),Y(e,"isamax",{x:r}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(r instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return{index:-1};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let i=await P(e,"isamax"),s=await P(e,"reduction/argmax"),l=null,n=null,d=null,u=null,f=null,p=null;try{l=t?r._buf:y(e,r,"isamax-x",!1),n=V(e,512,"isamax-partials-val"),d=V(e,512,"isamax-partials-idx"),u=lr(e,4,"isamax-result"),f=G(e,[{value:o,type:"u32"},{value:a,type:"u32"}],"isamax-params");let m=E(e,i.getBindGroupLayout(0),[l,n,d,f]),h=E(e,s.getBindGroupLayout(0),[n,d,u]),{commandEncoder:b,ts:g}=Ne(e,[{pipeline:i,bindGroup:m,workgroups:128},{pipeline:s,bindGroup:h,workgroups:1}]);p=me(e,b,u),X(e,b);let w=ce(p,Uint32Array);p=null;let[x,S]=await Promise.all([U(g),w]),v=S[0];return x!==void 0?{index:v,gpuTimeMs:x}:{index:v}}finally{!t&&l&&c(l),n&&c(n),d&&c(d),u&&c(u),f&&c(f),p&&c(p)}}async function xi(e,o,r,a){let t=r instanceof q;if($(e),Y(e,"idamax",{x:r}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(r instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(t&&r.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(o<=0)return{index:-1};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let i=await P(e,"idamax","idamax_main"),s=await P(e,"reduction/argmaxF64","reduce_f64"),l=null,n=null,d=null,u=null,f=null,p=null,m=null,h=null;try{if(t)l=r._buf,n=r._loBuf;else{let{hi:B,lo:I}=W(r);l=y(e,B,"idamax-xHi",!1),n=y(e,I,"idamax-xLo",!1)}d=V(e,512,"idamax-partials-val-hi"),u=V(e,512,"idamax-partials-val-lo"),f=V(e,512,"idamax-partials-idx"),p=lr(e,4,"idamax-result"),m=G(e,[{value:o,type:"u32"},{value:a,type:"u32"}],"idamax-params");let b=E(e,i.getBindGroupLayout(0),[l,n,d,u,f,m]),g=E(e,s.getBindGroupLayout(0),[d,u,f,p]),{commandEncoder:w,ts:x}=Ne(e,[{pipeline:i,bindGroup:b,workgroups:128},{pipeline:s,bindGroup:g,workgroups:1}]);h=me(e,w,p),X(e,w);let S=ce(h,Uint32Array);h=null;let[v,k]=await Promise.all([U(x),S]),D=k[0];return v!==void 0?{index:D,gpuTimeMs:v}:{index:D}}finally{!t&&l&&c(l),!t&&n&&c(n),d&&c(d),u&&c(u),f&&c(f),p&&c(p),m&&c(m),h&&c(h)}}async function vi(e,o,r,a,t,i,s,l){let n=r instanceof q,d=t instanceof q;if($(e),Y(e,"srot",{x:r,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(typeof s!="number")throw new Error("c must be a number.");if(typeof l!="number")throw new Error("s must be a number.");if(Number.isNaN(s)||Number.isNaN(l))throw new Error("c and s must not be NaN.");if(!Number.isFinite(s))throw new Error("c must be finite.");if(!Number.isFinite(l))throw new Error("s must be finite.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!n&&!(r instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!d&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(n!==d)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return n?{}:{x:r,y:t};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let u=await P(e,"srot"),f=null,p=null,m=null,h=null,b=null;try{f=n?r._buf:y(e,r,"srot-x",!0),p=d?t._buf:y(e,t,"srot-y",!0),m=G(e,[{value:o,type:"u32"},{value:s,type:"f32"},{value:l,type:"f32"},{value:a,type:"u32"},{value:i,type:"u32"}],"srot-params");let g=E(e,u.getBindGroupLayout(0),[f,p,m]),{commandEncoder:w,ts:x}=Ge(e,u,g,Ye(e,o));h=n?null:me(e,w,f),b=d?null:me(e,w,p),X(e,w);let S=await U(x);if(n)return S!==void 0?{gpuTimeMs:S}:{};let v=ce(h,Float32Array),k=ce(b,Float32Array);h=null,b=null;let[D,B]=await Promise.all([v,k]);return S!==void 0?{x:D,y:B,gpuTimeMs:S}:{x:D,y:B}}finally{!n&&f&&c(f),!d&&p&&c(p),m&&c(m),h&&c(h),b&&c(b)}}async function ki(e,o,r,a,t,i,s,l){let n=r instanceof q,d=t instanceof q;if($(e),Y(e,"drot",{x:r,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(typeof s!="number")throw new Error("c must be a number.");if(typeof l!="number")throw new Error("s must be a number.");if(Number.isNaN(s)||Number.isNaN(l))throw new Error("c and s must not be NaN.");if(!Number.isFinite(s))throw new Error("c must be finite.");if(!Number.isFinite(l))throw new Error("s must be finite.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!(r instanceof Float64Array)&&!n)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!d)throw new Error("y must be a Float64Array or GpuVector.");if(n&&r.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(d&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(n!==d)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0)return n?{}:{x:r,y:t};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let u=await P(e,"drot"),{hi:f,lo:p}=W(new Float64Array([s])),{hi:m,lo:h}=W(new Float64Array([l])),b=null,g=null,w=null,x=null,S=null,v=null,k=null;try{if(n)b=r._buf,g=r._loBuf,w=t._buf,x=t._loBuf;else{let T=W(r),H=W(t);b=y(e,T.hi,"drot-xHi",!0),g=y(e,T.lo,"drot-xLo",!0),w=y(e,H.hi,"drot-yHi",!0),x=y(e,H.lo,"drot-yLo",!0)}S=G(e,[{value:o,type:"u32"},{value:f[0],type:"f32"},{value:p[0],type:"f32"},{value:m[0],type:"f32"},{value:h[0],type:"f32"},{value:a,type:"u32"},{value:i,type:"u32"}],"drot-params");let D=E(e,u.getBindGroupLayout(0),[b,g,w,x,S]),{commandEncoder:B,ts:I}=Ge(e,u,D,Ye(e,o));v=n?null:ge(e,B,b,g),k=d?null:ge(e,B,w,x),X(e,B);let _=await U(I);if(n)return _!==void 0?{gpuTimeMs:_}:{};let{hi:L,lo:A}=await ye(v);v=null;let{hi:N,lo:R}=await ye(k);k=null;let M=Ee(L,A,r),j=Ee(N,R,t);return _!==void 0?{x:M,y:j,gpuTimeMs:_}:{x:M,y:j}}finally{!n&&b&&c(b),!n&&g&&c(g),!d&&w&&c(w),!d&&x&&c(x),S&&c(S),v&&c(v),k&&c(k)}}async function Di(e,o,r,a,t,i,s){let l=r instanceof q,n=t instanceof q;if($(e),Y(e,"srotm",{x:r,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(!(s instanceof Float32Array)||s.length!==5)throw new Error("param must be a Float32Array of length 5.");if(s[0]!==-2&&s[0]!==-1&&s[0]!==0&&s[0]!==1)throw new Error("param[0] (flag) must be one of -2, -1, 0, or 1.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!l&&!(r instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!n&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(l!==n)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0||s[0]===-2)return l?{}:{x:r,y:t};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let d=await P(e,"srotm"),u=null,f=null,p=null,m=null,h=null,b=null;try{u=l?r._buf:y(e,r,"srotm-x",!0),f=n?t._buf:y(e,t,"srotm-y",!0),p=y(e,s,"srotm-param",!1),m=G(e,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"srotm-params");let g=E(e,d.getBindGroupLayout(0),[u,f,p,m]),{commandEncoder:w,ts:x}=Ge(e,d,g,Ye(e,o));h=l?null:me(e,w,u),b=n?null:me(e,w,f),X(e,w);let S=await U(x);if(l)return S!==void 0?{gpuTimeMs:S}:{};let v=ce(h,Float32Array),k=ce(b,Float32Array);h=null,b=null;let[D,B]=await Promise.all([v,k]);return S!==void 0?{x:D,y:B,gpuTimeMs:S}:{x:D,y:B}}finally{!l&&u&&c(u),!n&&f&&c(f),p&&c(p),m&&c(m),h&&c(h),b&&c(b)}}async function Si(e,o,r,a,t,i,s){let l=r instanceof q,n=t instanceof q;if($(e),Y(e,"drotm",{x:r,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(!(s instanceof Float64Array)||s.length!==5)throw new Error("param must be a Float64Array of length 5.");if(s[0]!==-2&&s[0]!==-1&&s[0]!==0&&s[0]!==1)throw new Error("param[0] (flag) must be one of -2, -1, 0, or 1.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!(r instanceof Float64Array)&&!l)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!n)throw new Error("y must be a Float64Array or GpuVector.");if(l&&r.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(n&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(l!==n)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0||s[0]===-2)return l?{}:{x:r,y:t};if(r.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let d=await P(e,"drotm"),{hi:u,lo:f}=W(s),p=null,m=null,h=null,b=null,g=null,w=null,x=null,S=null,v=null;try{if(l)p=r._buf,m=r._loBuf,h=t._buf,b=t._loBuf;else{let j=W(r),T=W(t);p=y(e,j.hi,"drotm-xHi",!0),m=y(e,j.lo,"drotm-xLo",!0),h=y(e,T.hi,"drotm-yHi",!0),b=y(e,T.lo,"drotm-yLo",!0)}g=y(e,u,"drotm-paramHi",!1),w=y(e,f,"drotm-paramLo",!1),x=G(e,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"drotm-params");let k=E(e,d.getBindGroupLayout(0),[p,m,h,b,g,w,x]),{commandEncoder:D,ts:B}=Ge(e,d,k,Ye(e,o));S=l?null:ge(e,D,p,m),v=n?null:ge(e,D,h,b),X(e,D);let I=await U(B);if(l)return I!==void 0?{gpuTimeMs:I}:{};let{hi:_,lo:L}=await ye(S);S=null;let{hi:A,lo:N}=await ye(v);v=null;let R=Ee(_,L,r),M=Ee(A,N,t);return I!==void 0?{x:R,y:M,gpuTimeMs:I}:{x:R,y:M}}finally{!l&&p&&c(p),!l&&m&&c(m),!n&&h&&c(h),!n&&b&&c(b),g&&c(g),w&&c(w),x&&c(x),S&&c(S),v&&c(v)}}function Bi(e,o){return Math.min(Math.ceil(o/64),e.limits.maxComputeWorkgroupsPerDimension)}async function lt(e,o,r,a,t,i){let s=await P(e,"reduce_partials"),l=V(e,16,`${i}-unread`),n=G(e,[{value:r,type:"u32"},{value:0,type:"u32"},{value:a,type:"u32"},{value:0,type:"f32"},{value:t,type:"f32"}],`${i}-params`),d=E(e,s.getBindGroupLayout(0),[l,o,n]);return{buffers:[l,n],pass:{pipeline:s,bindGroup:d,workgroups:Bi(e,r)}}}async function ut(e,o,r,a,t,i,s,l){let n=await P(e,"reduce_partials_f64","reduce_partials_f64"),d=V(e,16,`${l}-unread`),u=G(e,[{value:a,type:"u32"},{value:0,type:"u32"},{value:t,type:"u32"},{value:0,type:"f32"},{value:0,type:"f32"},{value:i,type:"f32"},{value:s,type:"f32"}],`${l}-params`),f=E(e,n.getBindGroupLayout(0),[d,d,o,r,u]);return{buffers:[d,u],pass:{pipeline:n,bindGroup:f,workgroups:Bi(e,a)}}}async function _i(e,o,r,a,t,i,s,l,n,d,u,f,p="row-major"){let m=i instanceof Q,h=l instanceof q,b=u instanceof q;if($(e),Y(e,"sgemv",{A:i,x:l,y:u}),o!=="no-transpose"&&o!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(p!=="row-major"&&p!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof t!="number")throw new Error("alpha must be a number.");if(Number.isNaN(t))throw new Error("alpha must not be NaN.");if(!Number.isFinite(t))throw new Error("alpha must be finite.");if(typeof d!="number")throw new Error("beta must be a number.");if(Number.isNaN(d))throw new Error("beta must not be NaN.");if(!Number.isFinite(d))throw new Error("beta must be finite.");if(!Number.isInteger(r)||!Number.isInteger(a)||!Number.isInteger(n)||!Number.isInteger(f)||!Number.isInteger(s))throw new Error("m, n, incx, incy, and lda must be integers.");if(n<=0||f<=0)throw new Error("incx and incy must be positive.");if(!m&&!(i instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!h&&!(l instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!b&&!(u instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(h!==b)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(h&&!m)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(m&&!h)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(h&&l._buf===u._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(m&&b&&i._buf===u._buf)throw new Error("A and y must not reference the same GPU buffer.");if(m&&s!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(m&&(i.rows<r||i.cols<a))throw new Error("A is too small for the given m and n.");if(r<0||a<0)throw new Error("m and n must be non-negative.");if(r===0||a===0)return b?{}:{y:u};(m?i.layout:p)==="column-major"&&([r,a]=[a,r],o=o==="no-transpose"?"transpose":"no-transpose");let w=o==="no-transpose",x=w?a:r,S=w?r:a;if(s<a)throw new Error("lda must be >= n.");if(!m&&i.length<(r-1)*s+a)throw new Error("A does not have enough elements for the given m, n, and lda.");if(l.length<(x-1)*n+1)throw new Error("x does not have enough elements for the given dimensions and incx.");if(u.length<(S-1)*f+1)throw new Error("y does not have enough elements for the given dimensions and incy.");if(t===0&&d===1)return b?{}:{y:u};let v=t===0,D=v?null:await P(e,w?"sgemv_n":"sgemv_t"),B=w?1:Math.ceil(r/256),I=!v&&B>1?await P(e,"reduce_partials"):null,_=null,L=null,A=null,N=null,R=null,M=null,j=null;try{A=b?u._buf:y(e,u,"sgemv-y",!0),v||(_=m?i._buf:y(e,i,"sgemv-A",!1),L=h?l._buf:y(e,l,"sgemv-x",!1));let T;v?(j=await lt(e,A,S,f,d,"sgemv-scale"),T=[j.pass]):w?(N=G(e,[{value:r,type:"u32"},{value:a,type:"u32"},{value:t,type:"f32"},{value:d,type:"f32"},{value:n,type:"u32"},{value:f,type:"u32"},{value:s,type:"u32"}],"sgemv-params"),T=[{pipeline:D,bindGroup:E(e,D.getBindGroupLayout(0),[_,L,A,N]),workgroups:Math.min(r,e.limits.maxComputeWorkgroupsPerDimension)}]):(B>1&&(R=V(e,B*a*4,"sgemv-partials"),M=G(e,[{value:a,type:"u32"},{value:B,type:"u32"},{value:f,type:"u32"},{value:t,type:"f32"},{value:d,type:"f32"}],"sgemv-reduce-params")),N=G(e,[{value:r,type:"u32"},{value:a,type:"u32"},{value:t,type:"f32"},{value:d,type:"f32"},{value:n,type:"u32"},{value:f,type:"u32"},{value:s,type:"u32"},{value:256,type:"u32"},{value:B>1?0:1,type:"u32"}],"sgemv-t-params"),T=[{pipeline:D,bindGroup:E(e,D.getBindGroupLayout(0),[_,L,R??A,N]),workgroups:{x:oe(e,Math.ceil(a/64),"sgemv","x"),y:oe(e,B,"sgemv","y")}}],B>1&&T.push({pipeline:I,bindGroup:E(e,I.getBindGroupLayout(0),[R,A,M]),workgroups:Math.min(Math.ceil(a/64),e.limits.maxComputeWorkgroupsPerDimension)}));let{commandEncoder:H,ts:Z}=Ne(e,T),C=b?null:me(e,H,A);X(e,H);let O=await U(Z);if(b)return O!==void 0?{gpuTimeMs:O}:{};let F=await ce(C,Float32Array);return O!==void 0?{y:F,gpuTimeMs:O}:{y:F}}finally{!m&&_&&c(_),!h&&L&&c(L),!b&&A&&c(A),N&&c(N),R&&c(R),M&&c(M),j&&c(...j.buffers)}}async function Je(e,o,r,a,t){let i=await P(e,"gather_strided"),s=V(e,r*4,t),l=G(e,[{value:r,type:"u32"},{value:a,type:"u32"}],`${t}-params`),n=E(e,i.getBindGroupLayout(0),[o,s,l]),d=Math.min(Math.ceil(r/64),e.limits.maxComputeWorkgroupsPerDimension);return{buffer:s,params:l,pass:{pipeline:i,bindGroup:n,workgroups:d}}}function Mr(e,o){return e>1&&(o>=2048||o>=1024&&e>=8)}async function Ai(e,o,r,a,t,i,s,l,n,d,u,f="row-major"){let p=s instanceof q,m=d instanceof q,h=t instanceof Q;if($(e),Y(e,"ssymv",{A:t,x:s,y:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(f!=="row-major"&&f!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(r)||!Number.isInteger(l)||!Number.isInteger(u)||!Number.isInteger(i))throw new Error("n, incx, incy, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(typeof n!="number")throw new Error("beta must be a number.");if(Number.isNaN(n))throw new Error("beta must not be NaN.");if(!Number.isFinite(n))throw new Error("beta must be finite.");if(l<=0||u<=0)throw new Error("incx and incy must be positive.");if(i<r)throw new Error("lda must be >= n.");if(!h&&!(t instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!p&&!(s instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!m&&!(d instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(p!==m)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(p&&!h)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(h&&!p)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(p&&s._buf===d._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(h&&i!==t.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(h&&(t.rows<r||t.cols<r))throw new Error("A is too small for the given n.");if(r<0)throw new Error("n must be non-negative.");if(r===0)return m?{}:{y:d};if(!h&&t.length<(r-1)*i+r)throw new Error("A does not have enough elements for the given n and lda.");if(s.length<(r-1)*l+1)throw new Error("x does not have enough elements for the given n and incx.");if(d.length<(r-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");let g=(h?t.layout:f)==="column-major"?o==="upper":o==="lower";if(a===0&&n===1)return m?{}:{y:d};let w=a===0,x=w?null:await P(e,"ssymv"),S=w?null:await P(e,"reduce_partials"),v=Math.ceil(r/32),k=null,D=null,B=null,I=null,_=null,L=null,A=null,N=null;try{B=m?d._buf:y(e,d,"ssymv-y",!0);let R;if(w)N=await lt(e,B,r,u,n,"ssymv-scale"),R=[N.pass];else{k=h?t._buf:y(e,t,"ssymv-A",!1),D=p?s._buf:y(e,s,"ssymv-x",!1),l>1&&(A=await Je(e,D,r,l,"ssymv-x-packed")),_=V(e,v*r*4,"ssymv-partials"),I=G(e,[{value:r,type:"u32"},{value:i,type:"u32"},{value:g?0:1,type:"u32"},{value:v,type:"u32"}],"ssymv-params"),L=G(e,[{value:r,type:"u32"},{value:v,type:"u32"},{value:u,type:"u32"},{value:a,type:"f32"},{value:n,type:"f32"}],"ssymv-reduce-params");let C=v*(v+1)/2,O=e.limits.maxComputeWorkgroupsPerDimension,F=Math.min(C,O),z=oe(e,Math.ceil(C/F),"ssymv","y");R=[...A?[A.pass]:[],{pipeline:x,bindGroup:E(e,x.getBindGroupLayout(0),[k,A?A.buffer:D,_,I]),workgroups:{x:F,y:z}},{pipeline:S,bindGroup:E(e,S.getBindGroupLayout(0),[_,B,L]),workgroups:Math.min(Math.ceil(r/64),e.limits.maxComputeWorkgroupsPerDimension)}]}let{commandEncoder:M,ts:j}=Ne(e,R),T=m?null:me(e,M,B);X(e,M);let H=await U(j);if(m)return H!==void 0?{gpuTimeMs:H}:{};let Z=await ce(T,Float32Array);return H!==void 0?{y:Z,gpuTimeMs:H}:{y:Z}}finally{!h&&k&&c(k),!p&&D&&c(D),!m&&B&&c(B),I&&c(I),_&&c(_),L&&c(L),A&&c(A.buffer,A.params),N&&c(...N.buffers)}}async function Ei(e,o,r,a,t,i,s,l,n,d,u,f="row-major"){let p=l instanceof q,m=d instanceof q,h=i instanceof Q,b=a==="unit";if($(e),Y(e,"strmv",{A:i,x:l,y:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(r!=="no-transpose"&&r!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!b&&a!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(f!=="row-major"&&f!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(u)||!Number.isInteger(s))throw new Error("n, incx, incy, and lda must be integers.");if(n<=0||u<=0)throw new Error("incx and incy must be positive.");if(s<t)throw new Error("lda must be >= n.");if(!h&&!(i instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!p&&!(l instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!m&&!(d instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(p!==m)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(p&&l._buf===d._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(p&&!h)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(h&&!p)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(h&&m&&i._buf===d._buf)throw new Error("A and y must not reference the same GPU buffer.");if(h&&s!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(h&&(i.rows<t||i.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return m?{}:{y:d};if(!h&&i.length<(t-1)*s+t)throw new Error("A does not have enough elements for the given n and lda.");if(l.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");if(d.length<(t-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");let w=(h?i.layout:f)==="column-major",x=w?o==="upper":o==="lower",v=!(w?r==="transpose":r==="no-transpose"),k=v?Math.ceil(t/256):1,D=await P(e,v?"strmv_t":"strmv"),B=k>1?await P(e,"reduce_partials"):null,I=null,_=null,L=null,A=null,N=null,R=null,M=null;try{I=h?i._buf:y(e,i,"strmv-A",!1),_=p?l._buf:y(e,l,"strmv-x",!1),L=m?d._buf:y(e,d,"strmv-y",!0),n>1&&(M=await Je(e,_,t,n,"strmv-x-packed"));let j=M?M.buffer:_,T=M?1:n,H;v?(k>1&&(N=V(e,k*t*4,"strmv-partials"),R=G(e,[{value:t,type:"u32"},{value:k,type:"u32"},{value:u,type:"u32"},{value:1,type:"f32"},{value:0,type:"f32"}],"strmv-reduce-params")),A=G(e,[{value:t,type:"u32"},{value:T,type:"u32"},{value:u,type:"u32"},{value:s,type:"u32"},{value:x?0:1,type:"u32"},{value:b?1:0,type:"u32"},{value:256,type:"u32"},{value:k>1?0:1,type:"u32"}],"strmv-t-params"),H=[{pipeline:D,bindGroup:E(e,D.getBindGroupLayout(0),[I,j,N??L,A]),workgroups:{x:oe(e,Math.ceil(t/64),"strmv","x"),y:oe(e,k,"strmv","y")}}],k>1&&H.push({pipeline:B,bindGroup:E(e,B.getBindGroupLayout(0),[N,L,R]),workgroups:Math.min(Math.ceil(t/64),e.limits.maxComputeWorkgroupsPerDimension)})):(A=G(e,[{value:t,type:"u32"},{value:T,type:"u32"},{value:u,type:"u32"},{value:s,type:"u32"},{value:0,type:"u32"},{value:x?0:1,type:"u32"},{value:b?1:0,type:"u32"}],"strmv-params"),H=[{pipeline:D,bindGroup:E(e,D.getBindGroupLayout(0),[I,j,L,A]),workgroups:Math.min(t,e.limits.maxComputeWorkgroupsPerDimension)}]),M&&H.unshift(M.pass);let{commandEncoder:Z,ts:C}=Ne(e,H),O=m?null:me(e,Z,L);X(e,Z);let F=await U(C);if(m)return F!==void 0?{gpuTimeMs:F}:{};let z=await ce(O,Float32Array);return F!==void 0?{y:z,gpuTimeMs:F}:{y:z}}finally{!h&&I&&c(I),!p&&_&&c(_),!m&&L&&c(L),A&&c(A),N&&c(N),R&&c(R),M&&c(M.buffer,M.params)}}var Li=e=>!Number.isFinite(Math.fround(e));function Vr(e,o,r=1){for(let a=0;a<o;a++)if(Li(e[a*r]))return!0;return!1}function qr(e,o,r,a,t){let i=t?1:0;for(let s=0;s<o;s++){let l=s*r+(a?0:s+i),n=s*r+(a?s+1-i:o);for(let d=l;d<n;d++)if(Li(e[d]))return!0}return!1}function Hn(e,o,r){let a=new ArrayBuffer(e*o),t=new DataView(a);for(let i=0;i<e;i++){let s=r(i),l=i*o;s.forEach((n,d)=>t.setUint32(l+d*4,n,!0))}return a}var Ni=48,Ii=2;function Pi(e,o,r){let a=e.createBuffer({label:r,size:o.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return e.queue.writeBuffer(a,0,o),a}async function Mi(e,o,r,a,t,i,s,l,n,d="row-major"){let u=l instanceof q,f=i instanceof Q,p=a==="unit";if($(e),Y(e,"strsv",{A:i,x:l}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(r!=="no-transpose"&&r!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!p&&a!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(d!=="row-major"&&d!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(s))throw new Error("n, incx, and lda must be integers.");if(n<=0)throw new Error("incx must be positive.");if(s<t)throw new Error("lda must be >= n.");if(!f&&!(i instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!u&&!(l instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(u&&!f)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(f&&!u)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(f&&u&&i._buf===l._buf)throw new Error("A and x must not reference the same GPU buffer.");if(f&&s!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(f&&(i.rows<t||i.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return u?{}:{x:l};if(!f&&i.length<(t-1)*s+t)throw new Error("A does not have enough elements for the given n and lda.");if(l.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");let h=(f?i.layout:d)==="column-major",b=h?o==="upper":o==="lower",g=h?r==="transpose":r==="no-transpose",w=await P(e,"strsv_invert_block"),x=await P(e,"strsv_step"),S=await P(e,"scatter_strided"),v=g===b,k=[];for(let C=0;C<t;C+=64)k.push(C);v||k.reverse();let D=k.length,B=e.limits.minUniformBufferOffsetAlignment,I=D>Ii&&!u&&(Vr(l,t,n)||qr(i,t,s,b,p)),_=D<=Ii||I,L=C=>Hn(D,B,O=>{let F=O*64,z=Math.min(F+64,t),ee=v?z:0,ae=v?t-z:F;return[n,s,g?0:1,O,F,z,ee,ae,C]}),A=null,N=null,R=null,M=null,j=null,T=null,H=null,Z=[];try{A=f?i._buf:y(e,i,"strsv-A",!1),N=u?l._buf:y(e,l,"strsv-x",!0);let{commandEncoder:C,querySet:O,passDescriptor:F}=Xe(e),z=C.beginComputePass(F);if(_){let ie=await P(e,"strsm_small");M=V(e,t*4,"strsv-sol"),D>1&&(j=Pi(e,L(1),"strsv-step-params"));let ne=g?s:1,J=g?1:s;for(let te of k){let de=te/64,le=Math.min(te+64,t),Se=le-te,ve=v?t-le:te,xe=G(e,[{value:Se,type:"u32"},{value:1,type:"u32"},{value:te*(ne+J),type:"u32"},{value:ne,type:"u32"},{value:J,type:"u32"},{value:te*n,type:"u32"},{value:n,type:"u32"},{value:0,type:"u32"},{value:v?0:1,type:"u32"},{value:p?1:0,type:"u32"},{value:1,type:"f32"},{value:ve>0?1:0,type:"u32"},{value:g?0:1,type:"u32"}],"strsv-solve-params");Z.push(xe),z.setPipeline(ie),z.setBindGroup(0,E(e,ie.getBindGroupLayout(0),[A,N,xe,{buffer:M,offset:te*4,size:Se*4}])),z.dispatchWorkgroups(1),ve!==0&&(z.setPipeline(x),z.setBindGroup(0,E(e,x.getBindGroupLayout(0),[A,A,N,M,{buffer:j,offset:de*B,size:Ni}])),z.dispatchWorkgroups(oe(e,Math.ceil(ve/64),"strsv")))}}else{R=V(e,D*64*64*4,"strsv-Ainv"),M=V(e,t*4,"strsv-sol"),j=Pi(e,L(0),"strsv-step-params"),T=G(e,[{value:t,type:"u32"},{value:s,type:"u32"},{value:g?0:1,type:"u32"},{value:b?0:1,type:"u32"},{value:p?1:0,type:"u32"}],"strsv-invert-params"),H=G(e,[{value:t,type:"u32"},{value:n,type:"u32"}],"strsv-scatter-params"),z.setPipeline(w),z.setBindGroup(0,E(e,w.getBindGroupLayout(0),[A,R,T])),z.dispatchWorkgroups(D),z.setPipeline(x);for(let ie of k){let ne=ie/64,J=Math.min(ie+64,t),te=v?t-J:ie;z.setBindGroup(0,E(e,x.getBindGroupLayout(0),[A,R,N,M,{buffer:j,offset:ne*B,size:Ni}])),z.dispatchWorkgroups(oe(e,Math.max(1,Math.ceil(te/64)),"strsv"))}z.setPipeline(S),z.setBindGroup(0,E(e,S.getBindGroupLayout(0),[M,N,H])),z.dispatchWorkgroups(Math.min(Math.ceil(t/64),e.limits.maxComputeWorkgroupsPerDimension))}z.end();let ee=qe(e,C,O),ae=u?null:me(e,C,N);X(e,C);let re=await U(ee);if(u)return re!==void 0?{gpuTimeMs:re}:{};let se=await ce(ae,Float32Array);return re!==void 0?{x:se,gpuTimeMs:re}:{x:se}}finally{!f&&A&&c(A),!u&&N&&c(N),R&&c(R),M&&c(M),j&&c(j),T&&c(T),H&&c(H),c(Z)}}async function zi(e,o,r,a,t,i,s,l,n,d,u="row-major"){let f=n instanceof Q;if($(e),Y(e,"sger",{A:n,x:t,y:s}),u!=="row-major"&&u!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(!Number.isInteger(o)||!Number.isInteger(r)||!Number.isInteger(i)||!Number.isInteger(l)||!Number.isInteger(d))throw new Error("m, n, incx, incy, and lda must be integers.");if(i<=0||l<=0)throw new Error("incx and incy must be positive.");if(!f&&!(n instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(f&&d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(f&&(n.rows<o||n.cols<r))throw new Error("A is too small for the given m and n.");(f?n.layout:u)==="column-major"&&([o,r]=[r,o],[t,s]=[s,t],[i,l]=[l,i]);let m=t instanceof q,h=s instanceof q;if(d<r)throw new Error("lda must be >= n.");if(!m&&!(t instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!h&&!(s instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(m!==h)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(m&&!f)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(f&&!m)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(f&&m&&n._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(f&&h&&n._buf===s._buf)throw new Error("A and y must not reference the same GPU buffer.");if(o<0||r<0)throw new Error("m and n must be non-negative.");if(o===0||r===0)return f?{}:{A:n};if(!f&&n.length<(o-1)*d+r)throw new Error("A does not have enough elements for the given m, n, and lda.");if(t.length<(o-1)*i+1)throw new Error("x does not have enough elements for the given m and incx.");if(s.length<(r-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");if(a===0)return f?{}:{A:n};let b=await P(e,"sger"),g=null,w=null,x=null,S=null,v=null;try{g=m?t._buf:y(e,t,"sger-x",!1),w=h?s._buf:y(e,s,"sger-y",!1),x=f?n._buf:y(e,n,"sger-A",!0),l>1&&(v=await Je(e,w,r,l,"sger-y-packed")),S=G(e,[{value:o,type:"u32"},{value:r,type:"u32"},{value:a,type:"f32"},{value:i,type:"u32"},{value:v?1:l,type:"u32"},{value:d,type:"u32"}],"sger-params");let k=E(e,b.getBindGroupLayout(0),[g,v?v.buffer:w,x,S]),D=Math.min(o,e.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:B,ts:I}=Ne(e,[...v?[v.pass]:[],{pipeline:b,bindGroup:k,workgroups:D}]),_=f?null:me(e,B,x);X(e,B);let L=await U(I);if(f)return L!==void 0?{gpuTimeMs:L}:{};let A=await ce(_,Float32Array);return L!==void 0?{A,gpuTimeMs:L}:{A}}finally{!m&&g&&c(g),!h&&w&&c(w),!f&&x&&c(x),S&&c(S),v&&c(v.buffer,v.params)}}async function Gi(e,o,r,a,t,i,s,l,n,d,u="row-major"){let f=n instanceof Q;if($(e),Y(e,"dger",{A:n,x:t,y:s}),u!=="row-major"&&u!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(!Number.isInteger(o)||!Number.isInteger(r)||!Number.isInteger(i)||!Number.isInteger(l)||!Number.isInteger(d))throw new Error("m, n, incx, incy, and lda must be integers.");if(i<=0||l<=0)throw new Error("incx and incy must be positive.");if(!f&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(f&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(f&&d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(f&&(n.rows<o||n.cols<r))throw new Error("A is too small for the given m and n.");(f?n.layout:u)==="column-major"&&([o,r]=[r,o],[t,s]=[s,t],[i,l]=[l,i]);let m=t instanceof q,h=s instanceof q;if(d<r)throw new Error("lda must be >= n.");if(!m&&!(t instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!h&&!(s instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(m&&t.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(h&&s.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(m!==h)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(m&&!f)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(f&&!m)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(f&&m&&n._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(f&&h&&n._buf===s._buf)throw new Error("A and y must not reference the same GPU buffer.");if(o<0||r<0)throw new Error("m and n must be non-negative.");if(o===0||r===0)return f?{}:{A:n};if(!f&&n.length<(o-1)*d+r)throw new Error("A does not have enough elements for the given m, n, and lda.");if(t.length<(o-1)*i+1)throw new Error("x does not have enough elements for the given m and incx.");if(s.length<(r-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");if(a===0)return f?{}:{A:n};let b=await P(e,"dger","dger_main"),{hi:g,lo:w}=W(new Float64Array([a])),x=null,S=null,v=null,k=null,D=null,B=null,I=null,_=null,L=null,A=null;try{if(m)x=t._buf,S=t._loBuf,v=s._buf,k=s._loBuf,D=n._buf,B=n._loBuf;else{let O=W(t),F=W(s),z=W(n);x=y(e,O.hi,"dger-xHi",!1),S=y(e,O.lo,"dger-xLo",!1),v=y(e,F.hi,"dger-yHi",!1),k=y(e,F.lo,"dger-yLo",!1),D=y(e,z.hi,"dger-AHi",!0),B=y(e,z.lo,"dger-ALo",!0)}Mr(l,o)&&(_=await Je(e,v,r,l,"dger-yHi-packed"),L=await Je(e,k,r,l,"dger-yLo-packed")),I=G(e,[{value:o,type:"u32"},{value:r,type:"u32"},{value:g[0],type:"f32"},{value:w[0],type:"f32"},{value:i,type:"u32"},{value:_?1:l,type:"u32"},{value:d,type:"u32"}],"dger-params");let N=E(e,b.getBindGroupLayout(0),[x,S,_?_.buffer:v,L?L.buffer:k,D,B,I]),R=Math.min(o,e.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:M,ts:j}=Ne(e,[..._?[_.pass,L.pass]:[],{pipeline:b,bindGroup:N,workgroups:R}]);A=f?null:ge(e,M,D,B),X(e,M);let T=await U(j);if(f)return T!==void 0?{gpuTimeMs:T}:{};let{hi:H,lo:Z}=await ye(A);A=null;let C=Ee(H,Z,n);return T!==void 0?{A:C,gpuTimeMs:T}:{A:C}}finally{_&&c(_.buffer,_.params),L&&c(L.buffer,L.params),!m&&x&&c(x),!m&&S&&c(S),!h&&v&&c(v),!h&&k&&c(k),!f&&D&&c(D),!f&&B&&c(B),I&&c(I),A&&c(A)}}async function Ri(e,o,r,a,t,i,s,l,n="row-major"){let d=t instanceof q,u=s instanceof Q;if($(e),Y(e,"ssyr",{A:s,x:t}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(n!=="row-major"&&n!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(r)||!Number.isInteger(i)||!Number.isInteger(l))throw new Error("n, incx, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(i<=0)throw new Error("incx must be positive.");if(l<r)throw new Error("lda must be >= n.");if(!u&&!(s instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!d&&!(t instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(d&&!u)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(u&&!d)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(u&&d&&s._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(u&&l!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(u&&(s.rows<r||s.cols<r))throw new Error("A is too small for the given n.");if(r<0)throw new Error("n must be non-negative.");if(r===0)return u?{}:{A:s};if(!u&&s.length<(r-1)*l+r)throw new Error("A does not have enough elements for the given n and lda.");if(t.length<(r-1)*i+1)throw new Error("x does not have enough elements for the given n and incx.");let p=(u?s.layout:n)==="column-major"?o==="upper":o==="lower";if(a===0)return u?{}:{A:s};let m=await P(e,"ssyr"),h=null,b=null,g=null,w=null;try{h=d?t._buf:y(e,t,"ssyr-x",!1),b=u?s._buf:y(e,s,"ssyr-A",!0),i>1&&(w=await Je(e,h,r,i,"ssyr-x-packed")),g=G(e,[{value:r,type:"u32"},{value:a,type:"f32"},{value:w?1:i,type:"u32"},{value:l,type:"u32"},{value:p?0:1,type:"u32"}],"ssyr-params");let x=E(e,m.getBindGroupLayout(0),[w?w.buffer:h,b,g]),S=Math.min(r,e.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:v,ts:k}=Ne(e,[...w?[w.pass]:[],{pipeline:m,bindGroup:x,workgroups:S}]),D=u?null:me(e,v,b);X(e,v);let B=await U(k);if(u)return B!==void 0?{gpuTimeMs:B}:{};let I=await ce(D,Float32Array);return B!==void 0?{A:I,gpuTimeMs:B}:{A:I}}finally{!d&&h&&c(h),!u&&b&&c(b),g&&c(g),w&&c(w.buffer,w.params)}}async function Ti(e,o,r,a,t,i,s,l,n="row-major"){let d=t instanceof q,u=s instanceof Q;if($(e),Y(e,"dsyr",{A:s,x:t}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(n!=="row-major"&&n!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(r)||!Number.isInteger(i)||!Number.isInteger(l))throw new Error("n, incx, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(i<=0)throw new Error("incx must be positive.");if(l<r)throw new Error("lda must be >= n.");if(!u&&!(s instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(u&&s.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!d&&!(t instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(d&&t.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(d&&!u)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(u&&!d)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(u&&d&&s._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(u&&l!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(u&&(s.rows<r||s.cols<r))throw new Error("A is too small for the given n.");if(r<0)throw new Error("n must be non-negative.");if(r===0)return u?{}:{A:s};if(!u&&s.length<(r-1)*l+r)throw new Error("A does not have enough elements for the given n and lda.");if(t.length<(r-1)*i+1)throw new Error("x does not have enough elements for the given n and incx.");let p=(u?s.layout:n)==="column-major"?o==="upper":o==="lower";if(a===0)return u?{}:{A:s};let m=await P(e,"dsyr","dsyr_main"),{hi:h,lo:b}=W(new Float64Array([a])),g=null,w=null,x=null,S=null,v=null,k=null,D=null,B=null;try{if(d)g=t._buf,w=t._loBuf,x=s._buf,S=s._loBuf;else{let T=W(t),H=W(s);g=y(e,T.hi,"dsyr-xHi",!1),w=y(e,T.lo,"dsyr-xLo",!1),x=y(e,H.hi,"dsyr-AHi",!0),S=y(e,H.lo,"dsyr-ALo",!0)}Mr(i,r)&&(k=await Je(e,g,r,i,"dsyr-xHi-packed"),D=await Je(e,w,r,i,"dsyr-xLo-packed")),v=G(e,[{value:r,type:"u32"},{value:h[0],type:"f32"},{value:b[0],type:"f32"},{value:k?1:i,type:"u32"},{value:l,type:"u32"},{value:p?0:1,type:"u32"}],"dsyr-params");let I=E(e,m.getBindGroupLayout(0),[k?k.buffer:g,D?D.buffer:w,x,S,v]),_=Math.min(r,e.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:L,ts:A}=Ne(e,[...[k,D].filter(Boolean).map(T=>T.pass),{pipeline:m,bindGroup:I,workgroups:_}]);B=u?null:ge(e,L,x,S),X(e,L);let N=await U(A);if(u)return N!==void 0?{gpuTimeMs:N}:{};let{hi:R,lo:M}=await ye(B);B=null;let j=Ee(R,M,s);return N!==void 0?{A:j,gpuTimeMs:N}:{A:j}}finally{for(let I of[k,D])I&&c(I.buffer,I.params);!d&&g&&c(g),!d&&w&&c(w),!u&&x&&c(x),!u&&S&&c(S),v&&c(v),B&&c(B)}}async function Fi(e,o,r,a,t,i,s,l,n,d,u="row-major"){let f=t instanceof q,p=s instanceof q,m=n instanceof Q;if($(e),Y(e,"ssyr2",{A:n,x:t,y:s}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(u!=="row-major"&&u!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(r)||!Number.isInteger(i)||!Number.isInteger(l)||!Number.isInteger(d))throw new Error("n, incx, incy, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(i<=0||l<=0)throw new Error("incx and incy must be positive.");if(d<r)throw new Error("lda must be >= n.");if(!m&&!(n instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!f&&!(t instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!p&&!(s instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(f!==p)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(f&&!m)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(m&&!f)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(m&&f&&n._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(m&&p&&n._buf===s._buf)throw new Error("A and y must not reference the same GPU buffer.");if(f&&t._buf===s._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(m&&d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(m&&(n.rows<r||n.cols<r))throw new Error("A is too small for the given n.");if(r<0)throw new Error("n must be non-negative.");if(r===0)return m?{}:{A:n};if(!m&&n.length<(r-1)*d+r)throw new Error("A does not have enough elements for the given n and lda.");if(t.length<(r-1)*i+1)throw new Error("x does not have enough elements for the given n and incx.");if(s.length<(r-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");let b=(m?n.layout:u)==="column-major"?o==="upper":o==="lower";if(a===0)return m?{}:{A:n};let g=await P(e,"ssyr2"),w=null,x=null,S=null,v=null,k=null,D=null;try{w=f?t._buf:y(e,t,"ssyr2-x",!1),x=p?s._buf:y(e,s,"ssyr2-y",!1),S=m?n._buf:y(e,n,"ssyr2-A",!0),i>1&&(k=await Je(e,w,r,i,"ssyr2-x-packed")),l>1&&(D=await Je(e,x,r,l,"ssyr2-y-packed")),v=G(e,[{value:r,type:"u32"},{value:a,type:"f32"},{value:k?1:i,type:"u32"},{value:D?1:l,type:"u32"},{value:d,type:"u32"},{value:b?0:1,type:"u32"}],"ssyr2-params");let B=E(e,g.getBindGroupLayout(0),[k?k.buffer:w,D?D.buffer:x,S,v]),I=Math.min(r,e.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:_,ts:L}=Ne(e,[...k?[k.pass]:[],...D?[D.pass]:[],{pipeline:g,bindGroup:B,workgroups:I}]),A=m?null:me(e,_,S);X(e,_);let N=await U(L);if(m)return N!==void 0?{gpuTimeMs:N}:{};let R=await ce(A,Float32Array);return N!==void 0?{A:R,gpuTimeMs:N}:{A:R}}finally{!f&&w&&c(w),!p&&x&&c(x),!m&&S&&c(S),v&&c(v),k&&c(k.buffer,k.params),D&&c(D.buffer,D.params)}}async function Oi(e,o,r,a,t,i,s,l,n,d,u="row-major"){let f=t instanceof q,p=s instanceof q,m=n instanceof Q;if($(e),Y(e,"dsyr2",{A:n,x:t,y:s}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(u!=="row-major"&&u!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(r)||!Number.isInteger(i)||!Number.isInteger(l)||!Number.isInteger(d))throw new Error("n, incx, incy, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(i<=0||l<=0)throw new Error("incx and incy must be positive.");if(d<r)throw new Error("lda must be >= n.");if(!m&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(m&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!f&&!(t instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!p&&!(s instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(f&&t.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(p&&s.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(f!==p)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(f&&!m)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(m&&!f)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(m&&f&&n._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(m&&p&&n._buf===s._buf)throw new Error("A and y must not reference the same GPU buffer.");if(f&&t._buf===s._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(m&&d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(m&&(n.rows<r||n.cols<r))throw new Error("A is too small for the given n.");if(r<0)throw new Error("n must be non-negative.");if(r===0)return m?{}:{A:n};if(!m&&n.length<(r-1)*d+r)throw new Error("A does not have enough elements for the given n and lda.");if(t.length<(r-1)*i+1)throw new Error("x does not have enough elements for the given n and incx.");if(s.length<(r-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");let b=(m?n.layout:u)==="column-major"?o==="upper":o==="lower";if(a===0)return m?{}:{A:n};let g=await P(e,"dsyr2","dsyr2_main"),{hi:w,lo:x}=W(new Float64Array([a])),S=null,v=null,k=null,D=null,B=null,I=null,_=null,L=null,A=null,N=null,R=null,M=null;try{if(f)S=t._buf,v=t._loBuf,k=s._buf,D=s._loBuf,B=n._buf,I=n._loBuf;else{let ee=W(t),ae=W(s),re=W(n);S=y(e,ee.hi,"dsyr2-xHi",!1),v=y(e,ee.lo,"dsyr2-xLo",!1),k=y(e,ae.hi,"dsyr2-yHi",!1),D=y(e,ae.lo,"dsyr2-yLo",!1),B=y(e,re.hi,"dsyr2-AHi",!0),I=y(e,re.lo,"dsyr2-ALo",!0)}Mr(i,r)&&(L=await Je(e,S,r,i,"dsyr2-xHi-packed"),A=await Je(e,v,r,i,"dsyr2-xLo-packed")),Mr(l,r)&&(N=await Je(e,k,r,l,"dsyr2-yHi-packed"),R=await Je(e,D,r,l,"dsyr2-yLo-packed")),_=G(e,[{value:r,type:"u32"},{value:w[0],type:"f32"},{value:x[0],type:"f32"},{value:L?1:i,type:"u32"},{value:N?1:l,type:"u32"},{value:d,type:"u32"},{value:b?0:1,type:"u32"}],"dsyr2-params");let j=E(e,g.getBindGroupLayout(0),[L?L.buffer:S,A?A.buffer:v,N?N.buffer:k,R?R.buffer:D,B,I,_]),T=Math.min(r,e.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:H,ts:Z}=Ne(e,[...[L,A,N,R].filter(Boolean).map(ee=>ee.pass),{pipeline:g,bindGroup:j,workgroups:T}]);M=m?null:ge(e,H,B,I),X(e,H);let C=await U(Z);if(m)return C!==void 0?{gpuTimeMs:C}:{};let{hi:O,lo:F}=await ye(M);M=null;let z=Ee(O,F,n);return C!==void 0?{A:z,gpuTimeMs:C}:{A:z}}finally{for(let j of[L,A,N,R])j&&c(j.buffer,j.params);!f&&S&&c(S),!f&&v&&c(v),!p&&k&&c(k),!p&&D&&c(D),!m&&B&&c(B),!m&&I&&c(I),_&&c(_),M&&c(M)}}async function Hi(e,o,r,a,t,i,s,l,n,d,u,f,p="row-major"){let m=i instanceof Q,h=l instanceof q,b=u instanceof q;if($(e),Y(e,"dgemv",{A:i,x:l,y:u}),o!=="no-transpose"&&o!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(p!=="row-major"&&p!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof t!="number")throw new Error("alpha must be a number.");if(Number.isNaN(t))throw new Error("alpha must not be NaN.");if(!Number.isFinite(t))throw new Error("alpha must be finite.");if(typeof d!="number")throw new Error("beta must be a number.");if(Number.isNaN(d))throw new Error("beta must not be NaN.");if(!Number.isFinite(d))throw new Error("beta must be finite.");if(!Number.isInteger(r)||!Number.isInteger(a)||!Number.isInteger(n)||!Number.isInteger(f)||!Number.isInteger(s))throw new Error("m, n, incx, incy, and lda must be integers.");if(n<=0||f<=0)throw new Error("incx and incy must be positive.");if(!m&&!(i instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(m&&i.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!h&&!(l instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!b&&!(u instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(h&&l.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(b&&u.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(h!==b)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(h&&!m)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(m&&!h)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(h&&l._buf===u._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(m&&b&&i._buf===u._buf)throw new Error("A and y must not reference the same GPU buffer.");if(m&&s!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(m&&(i.rows<r||i.cols<a))throw new Error("A is too small for the given m and n.");if(r<0||a<0)throw new Error("m and n must be non-negative.");if(r===0||a===0)return b?{}:{y:u};(m?i.layout:p)==="column-major"&&([r,a]=[a,r],o=o==="no-transpose"?"transpose":"no-transpose");let w=o==="no-transpose",x=w?a:r,S=w?r:a;if(s<a)throw new Error("lda must be >= n.");if(!m&&i.length<(r-1)*s+a)throw new Error("A does not have enough elements for the given m, n, and lda.");if(l.length<(x-1)*n+1)throw new Error("x does not have enough elements for the given dimensions and incx.");if(u.length<(S-1)*f+1)throw new Error("y does not have enough elements for the given dimensions and incy.");if(t===0&&d===1)return b?{}:{y:u};let v=t===0,B=v?null:await P(e,w?"dgemv_n":"dgemv_t",w?"dgemv_n_main":"dgemv_t_main"),I=w?1:Math.ceil(r/64),_=!v&&I>1?await P(e,"reduce_partials_f64","reduce_partials_f64"):null,{hi:L,lo:A}=W(new Float64Array([t])),{hi:N,lo:R}=W(new Float64Array([d])),M=null,j=null,T=null,H=null,Z=null,C=null,O=null,F=null,z=null,ee=null,ae=null,re=null;try{if(!v){if(m)M=i._buf,j=i._loBuf;else{let ve=W(i);M=y(e,ve.hi,"dgemv-AHi",!1),j=y(e,ve.lo,"dgemv-ALo",!1)}if(h)T=l._buf,H=l._loBuf;else{let ve=W(l);T=y(e,ve.hi,"dgemv-xHi",!1),H=y(e,ve.lo,"dgemv-xLo",!1)}}if(b)Z=u._buf,C=u._loBuf;else{let ve=W(u);Z=y(e,ve.hi,"dgemv-yHi",!0),C=y(e,ve.lo,"dgemv-yLo",!0)}let se=[{value:r,type:"u32"},{value:a,type:"u32"},{value:L[0],type:"f32"},{value:A[0],type:"f32"},{value:N[0],type:"f32"},{value:R[0],type:"f32"},{value:n,type:"u32"},{value:f,type:"u32"},{value:s,type:"u32"}],ie;v?(re=await ut(e,Z,C,S,f,N[0],R[0],"dgemv-scale"),ie=[re.pass]):w?(O=G(e,se,"dgemv-params"),ie=[{pipeline:B,bindGroup:E(e,B.getBindGroupLayout(0),[M,j,T,H,Z,C,O]),workgroups:Math.min(r,e.limits.maxComputeWorkgroupsPerDimension)}]):(I>1&&(F=V(e,I*a*4,"dgemv-partialsHi"),z=V(e,I*a*4,"dgemv-partialsLo"),ee=G(e,[{value:a,type:"u32"},{value:I,type:"u32"},{value:f,type:"u32"},{value:L[0],type:"f32"},{value:A[0],type:"f32"},{value:N[0],type:"f32"},{value:R[0],type:"f32"}],"dgemv-reduce-params")),O=G(e,[...se,{value:64,type:"u32"},{value:I>1?0:1,type:"u32"}],"dgemv-t-params"),ie=[{pipeline:B,bindGroup:E(e,B.getBindGroupLayout(0),[M,j,T,H,F??Z,z??C,O]),workgroups:{x:oe(e,Math.ceil(a/64),"dgemv","x"),y:oe(e,I,"dgemv","y")}}],I>1&&ie.push({pipeline:_,bindGroup:E(e,_.getBindGroupLayout(0),[F,z,Z,C,ee]),workgroups:Math.min(Math.ceil(a/64),e.limits.maxComputeWorkgroupsPerDimension)}));let{commandEncoder:ne,ts:J}=Ne(e,ie);ae=b?null:ge(e,ne,Z,C),X(e,ne);let te=await U(J);if(b)return te!==void 0?{gpuTimeMs:te}:{};let{hi:de,lo:le}=await ye(ae);ae=null;let Se=Ee(de,le,u);return te!==void 0?{y:Se,gpuTimeMs:te}:{y:Se}}finally{!m&&M&&c(M),!m&&j&&c(j),!h&&T&&c(T),!h&&H&&c(H),!b&&Z&&c(Z),!b&&C&&c(C),O&&c(O),F&&c(F),z&&c(z),ee&&c(ee),ae&&c(ae),re&&c(...re.buffers)}}var Cn=256;async function Ci(e,o,r,a,t,i,s,l,n,d,u,f="row-major"){let p=s instanceof q,m=d instanceof q,h=t instanceof Q;if($(e),Y(e,"dsymv",{A:t,x:s,y:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(f!=="row-major"&&f!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(r)||!Number.isInteger(l)||!Number.isInteger(u)||!Number.isInteger(i))throw new Error("n, incx, incy, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(typeof n!="number")throw new Error("beta must be a number.");if(Number.isNaN(n))throw new Error("beta must not be NaN.");if(!Number.isFinite(n))throw new Error("beta must be finite.");if(l<=0||u<=0)throw new Error("incx and incy must be positive.");if(i<r)throw new Error("lda must be >= n.");if(!h&&!(t instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(h&&t.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!p&&!(s instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!m&&!(d instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(p&&s.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(m&&d.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(p!==m)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(p&&!h)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(h&&!p)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(p&&s._buf===d._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(h&&m&&t._buf===d._buf)throw new Error("A and y must not reference the same GPU buffer.");if(h&&i!==t.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(h&&(t.rows<r||t.cols<r))throw new Error("A is too small for the given n.");if(r<0)throw new Error("n must be non-negative.");if(r===0)return m?{}:{y:d};if(!h&&t.length<(r-1)*i+r)throw new Error("A does not have enough elements for the given n and lda.");if(s.length<(r-1)*l+1)throw new Error("x does not have enough elements for the given n and incx.");if(d.length<(r-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");let g=(h?t.layout:f)==="column-major"?o==="upper":o==="lower";if(a===0&&n===1)return m?{}:{y:d};let w=a===0,x=r>=Cn,S=w?null:x?await P(e,"dsymv_tile","dsymv_tile_main"):await P(e,"dsymv","dsymv_main"),v=!w&&x?await P(e,"reduce_partials_f64","reduce_partials_f64"):null,k=Math.ceil(r/32),{hi:D,lo:B}=W(new Float64Array([a])),{hi:I,lo:_}=W(new Float64Array([n])),L=null,A=null,N=null,R=null,M=null,j=null,T=null,H=null,Z=null,C=null,O=null,F=null;try{if(!w){if(h)L=t._buf,A=t._loBuf;else{let J=W(t);L=y(e,J.hi,"dsymv-AHi",!1),A=y(e,J.lo,"dsymv-ALo",!1)}if(p)N=s._buf,R=s._loBuf;else{let J=W(s);N=y(e,J.hi,"dsymv-xHi",!1),R=y(e,J.lo,"dsymv-xLo",!1)}}if(m)M=d._buf,j=d._loBuf;else{let J=W(d);M=y(e,J.hi,"dsymv-yHi",!0),j=y(e,J.lo,"dsymv-yLo",!0)}let z;if(w)F=await ut(e,M,j,r,u,I[0],_[0],"dsymv-scale"),z=[F.pass];else if(!x)T=G(e,[{value:r,type:"u32"},{value:D[0],type:"f32"},{value:B[0],type:"f32"},{value:I[0],type:"f32"},{value:_[0],type:"f32"},{value:l,type:"u32"},{value:u,type:"u32"},{value:i,type:"u32"},{value:g?0:1,type:"u32"}],"dsymv-params"),z=[{pipeline:S,bindGroup:E(e,S.getBindGroupLayout(0),[L,A,N,R,M,j,T]),workgroups:r}];else{H=V(e,k*r*4,"dsymv-partialsHi"),Z=V(e,k*r*4,"dsymv-partialsLo"),T=G(e,[{value:r,type:"u32"},{value:i,type:"u32"},{value:g?0:1,type:"u32"},{value:k,type:"u32"},{value:l,type:"u32"}],"dsymv-tile-params"),C=G(e,[{value:r,type:"u32"},{value:k,type:"u32"},{value:u,type:"u32"},{value:D[0],type:"f32"},{value:B[0],type:"f32"},{value:I[0],type:"f32"},{value:_[0],type:"f32"}],"dsymv-reduce-params");let J=k*(k+1)/2,te=e.limits.maxComputeWorkgroupsPerDimension,de=Math.min(J,te),le=oe(e,Math.ceil(J/de),"dsymv","y");z=[{pipeline:S,bindGroup:E(e,S.getBindGroupLayout(0),[L,A,N,R,H,Z,T]),workgroups:{x:de,y:le}},{pipeline:v,bindGroup:E(e,v.getBindGroupLayout(0),[H,Z,M,j,C]),workgroups:Math.min(Math.ceil(r/64),te)}]}let{commandEncoder:ee,ts:ae}=Ne(e,z);O=m?null:ge(e,ee,M,j),X(e,ee);let re=await U(ae);if(m)return re!==void 0?{gpuTimeMs:re}:{};let{hi:se,lo:ie}=await ye(O);O=null;let ne=Ee(se,ie,d);return re!==void 0?{y:ne,gpuTimeMs:re}:{y:ne}}finally{!h&&L&&c(L),!h&&A&&c(A),!p&&N&&c(N),!p&&R&&c(R),!m&&M&&c(M),!m&&j&&c(j),T&&c(T),H&&c(H),Z&&c(Z),C&&c(C),O&&c(O),F&&c(...F.buffers)}}var jn=512;async function ji(e,o,r,a,t,i,s,l,n,d,u,f="row-major"){let p=l instanceof q,m=d instanceof q,h=i instanceof Q,b=a==="unit";if($(e),Y(e,"dtrmv",{A:i,x:l,y:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(r!=="no-transpose"&&r!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!b&&a!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(f!=="row-major"&&f!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(u)||!Number.isInteger(s))throw new Error("n, incx, incy, and lda must be integers.");if(n<=0||u<=0)throw new Error("incx and incy must be positive.");if(s<t)throw new Error("lda must be >= n.");if(!h&&!(i instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(h&&i.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!p&&!(l instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!m&&!(d instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(p&&l.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(m&&d.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(p!==m)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(p&&l._buf===d._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(p&&!h)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(h&&!p)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(h&&m&&i._buf===d._buf)throw new Error("A and y must not reference the same GPU buffer.");if(h&&s!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(h&&(i.rows<t||i.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return m?{}:{y:d};if(!h&&i.length<(t-1)*s+t)throw new Error("A does not have enough elements for the given n and lda.");if(l.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");if(d.length<(t-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");let w=(h?i.layout:f)==="column-major",x=w?o==="upper":o==="lower",S=w?r==="transpose":r==="no-transpose",v=!S&&t>=jn,k=v?Math.ceil(t/64):1,D=await P(e,v?"dtrmv_t":"dtrmv",v?"dtrmv_t_main":"dtrmv_main"),B=k>1?await P(e,"reduce_partials_f64","reduce_partials_f64"):null,I=null,_=null,L=null,A=null,N=null,R=null,M=null,j=null,T=null,H=null,Z=null,C=null,O=null;try{if(h)I=i._buf,_=i._loBuf;else{let de=W(i);I=y(e,de.hi,"dtrmv-AHi",!1),_=y(e,de.lo,"dtrmv-ALo",!1)}if(p)L=l._buf,A=l._loBuf;else{let de=W(l);L=y(e,de.hi,"dtrmv-xHi",!1),A=y(e,de.lo,"dtrmv-xLo",!1)}if(m)N=d._buf,R=d._loBuf;else{let de=W(d);N=y(e,de.hi,"dtrmv-yHi",!0),R=y(e,de.lo,"dtrmv-yLo",!0)}Mr(n,t)&&(Z=await Je(e,L,t,n,"dtrmv-xHi-packed"),C=await Je(e,A,t,n,"dtrmv-xLo-packed"));let F=Z?Z.buffer:L,z=C?C.buffer:A,ee=Z?1:n,ae;v?(k>1&&(j=V(e,k*t*4,"dtrmv-partialsHi"),T=V(e,k*t*4,"dtrmv-partialsLo"),H=G(e,[{value:t,type:"u32"},{value:k,type:"u32"},{value:u,type:"u32"},{value:1,type:"f32"},{value:0,type:"f32"},{value:0,type:"f32"},{value:0,type:"f32"}],"dtrmv-reduce-params")),M=G(e,[{value:t,type:"u32"},{value:ee,type:"u32"},{value:u,type:"u32"},{value:s,type:"u32"},{value:x?0:1,type:"u32"},{value:b?1:0,type:"u32"},{value:64,type:"u32"},{value:k>1?0:1,type:"u32"}],"dtrmv-t-params"),ae=[{pipeline:D,bindGroup:E(e,D.getBindGroupLayout(0),[I,_,F,z,j??N,T??R,M]),workgroups:{x:oe(e,Math.ceil(t/64),"dtrmv","x"),y:oe(e,k,"dtrmv","y")}}],k>1&&ae.push({pipeline:B,bindGroup:E(e,B.getBindGroupLayout(0),[j,T,N,R,H]),workgroups:Math.min(Math.ceil(t/64),e.limits.maxComputeWorkgroupsPerDimension)})):(M=G(e,[{value:t,type:"u32"},{value:ee,type:"u32"},{value:u,type:"u32"},{value:s,type:"u32"},{value:S?0:1,type:"u32"},{value:x?0:1,type:"u32"},{value:b?1:0,type:"u32"}],"dtrmv-params"),ae=[{pipeline:D,bindGroup:E(e,D.getBindGroupLayout(0),[I,_,F,z,N,R,M]),workgroups:Math.min(t,e.limits.maxComputeWorkgroupsPerDimension)}]),Z&&ae.unshift(Z.pass,C.pass);let{commandEncoder:re,ts:se}=Ne(e,ae);O=m?null:ge(e,re,N,R),X(e,re);let ie=await U(se);if(m)return ie!==void 0?{gpuTimeMs:ie}:{};let{hi:ne,lo:J}=await ye(O);O=null;let te=Ee(ne,J,d);return ie!==void 0?{y:te,gpuTimeMs:ie}:{y:te}}finally{!h&&I&&c(I),!h&&_&&c(_),!p&&L&&c(L),!p&&A&&c(A),!m&&N&&c(N),!m&&R&&c(R),M&&c(M),j&&c(j),T&&c(T),H&&c(H);for(let F of[Z,C])F&&c(F.buffer,F.params);O&&c(O)}}function Wn(e,o,r){let a=new ArrayBuffer(e*o),t=new DataView(a);for(let i=0;i<e;i++){let s=r(i),l=i*o;s.forEach((n,d)=>t.setUint32(l+d*4,n,!0))}return a}var Kn=48,Wi=2;function Ki(e,o,r){let a=e.createBuffer({label:r,size:o.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return e.queue.writeBuffer(a,0,o),a}async function Vi(e,o,r,a,t,i,s,l,n,d="row-major"){let u=l instanceof q,f=i instanceof Q,p=a==="unit";if($(e),Y(e,"dtrsv",{A:i,x:l}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(r!=="no-transpose"&&r!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!p&&a!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(d!=="row-major"&&d!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(s))throw new Error("n, incx, and lda must be integers.");if(n<=0)throw new Error("incx must be positive.");if(s<t)throw new Error("lda must be >= n.");if(!f&&!(i instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(f&&i.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!u&&!(l instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(u&&l.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(u&&!f)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(f&&!u)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(f&&u&&i._buf===l._buf)throw new Error("A and x must not reference the same GPU buffer.");if(f&&s!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(f&&(i.rows<t||i.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return u?{}:{x:l};if(!f&&i.length<(t-1)*s+t)throw new Error("A does not have enough elements for the given n and lda.");if(l.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");let h=(f?i.layout:d)==="column-major",b=h?o==="upper":o==="lower",g=h?r==="transpose":r==="no-transpose",w=await P(e,"dtrsv_small","dtrsv_small_main"),x=await P(e,"dtrsv_step","dtrsv_step_main"),S=g===b,v=[];for(let se=0;se<t;se+=64)v.push(se);S||v.reverse();let k=v.length,D=e.limits.minUniformBufferOffsetAlignment,B=k>Wi&&!u&&(Vr(l,t,n)||qr(i,t,s,b,p)),I=k<=Wi||B,_=I?null:await P(e,"scatter_strided"),L=g?s:1,A=g?1:s,N=se=>Wn(k,D,ie=>{let ne=ie*64,J=Math.min(ne+64,t),te=S?J:0,de=S?t-J:ne;return[n,s,g?0:1,ie,ne,J,te,de,se]}),R=null,M=null,j=null,T=null,H=null,Z=null,C=null,O=null,F=null,z=null,ee=null,ae=[],re=null;try{if(f)R=i._buf,M=i._loBuf;else{let ue=W(i);R=y(e,ue.hi,"dtrsv-AHi",!1),M=y(e,ue.lo,"dtrsv-ALo",!1)}if(u)j=l._buf,T=l._loBuf;else{let ue=W(l);j=y(e,ue.hi,"dtrsv-xHi",!0),T=y(e,ue.lo,"dtrsv-xLo",!0)}C=V(e,t*4,"dtrsv-solHi"),O=V(e,t*4,"dtrsv-solLo");let{commandEncoder:se,querySet:ie,passDescriptor:ne}=Xe(e),J=se.beginComputePass(ne),te=(ue,_e,Te)=>E(e,x.getBindGroupLayout(0),[R,M,ue,_e,j,T,C,O,{buffer:F,offset:Te*D,size:Kn}]);if(I){k>1&&(F=Ki(e,N(1),"dtrsv-step-params"));for(let ue of v){let _e=ue/64,Te=Math.min(ue+64,t),We=Te-ue,Fe=S?t-Te:ue,ze=G(e,[{value:We,type:"u32"},{value:ue*(L+A),type:"u32"},{value:L,type:"u32"},{value:A,type:"u32"},{value:ue*n,type:"u32"},{value:n,type:"u32"},{value:S?0:1,type:"u32"},{value:p?1:0,type:"u32"},{value:0,type:"u32"},{value:Fe>0?1:0,type:"u32"},{value:g?0:1,type:"u32"}],"dtrsv-solve-params");ae.push(ze);let be=pe=>({buffer:pe,offset:ue*4,size:We*4});J.setPipeline(w),J.setBindGroup(0,E(e,w.getBindGroupLayout(0),[R,M,j,T,be(C),be(O),ze])),J.dispatchWorkgroups(1),Fe!==0&&(J.setPipeline(x),J.setBindGroup(0,te(R,M,_e)),J.dispatchWorkgroups(oe(e,Math.ceil(Fe/64),"dtrsv")))}}else{H=V(e,k*64*64*4,"dtrsv-AinvHi"),Z=V(e,k*64*64*4,"dtrsv-AinvLo"),F=Ki(e,N(0),"dtrsv-step-params"),z=G(e,[{value:t,type:"u32"},{value:0,type:"u32"},{value:L,type:"u32"},{value:A,type:"u32"},{value:0,type:"u32"},{value:1,type:"u32"},{value:S?0:1,type:"u32"},{value:p?1:0,type:"u32"},{value:1,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"}],"dtrsv-invert-params"),ee=G(e,[{value:t,type:"u32"},{value:n,type:"u32"}],"dtrsv-scatter-params"),J.setPipeline(w),J.setBindGroup(0,E(e,w.getBindGroupLayout(0),[R,M,H,Z,C,O,z])),J.dispatchWorkgroups(64/4,oe(e,k,"dtrsv","y")),J.setPipeline(x);for(let ue of v){let _e=ue/64,Te=Math.min(ue+64,t),We=S?t-Te:ue;J.setBindGroup(0,te(H,Z,_e)),J.dispatchWorkgroups(oe(e,Math.max(1,Math.ceil(We/64)),"dtrsv"))}J.setPipeline(_);for(let[ue,_e]of[[C,j],[O,T]])J.setBindGroup(0,E(e,_.getBindGroupLayout(0),[ue,_e,ee])),J.dispatchWorkgroups(Math.min(Math.ceil(t/64),e.limits.maxComputeWorkgroupsPerDimension))}J.end();let de=qe(e,se,ie);re=u?null:ge(e,se,j,T),X(e,se);let le=await U(de);if(u)return le!==void 0?{gpuTimeMs:le}:{};let{hi:Se,lo:ve}=await ye(re);re=null;let xe=Ee(Se,ve,l);return le!==void 0?{x:xe,gpuTimeMs:le}:{x:xe}}finally{!f&&R&&c(R),!f&&M&&c(M),!u&&j&&c(j),!u&&T&&c(T),H&&c(H),Z&&c(Z),C&&c(C),O&&c(O),F&&c(F),z&&c(z),ee&&c(ee),c(ae),re&&c(re)}}async function qi(e,o,r,a,t,i,s,l,n,d,u,f,p,m,h="row-major"){let b=l instanceof Q,g=d instanceof Q,w=p instanceof Q;if($(e),Y(e,"dgemm",{A:l,B:d,C:p}),o!=="no-transpose"&&o!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(r!=="no-transpose"&&r!=="transpose")throw new Error("transB must be 'no-transpose' or 'transpose'.");if(h!=="row-major"&&h!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof s!="number")throw new Error("alpha must be a number.");if(Number.isNaN(s))throw new Error("alpha must not be NaN.");if(!Number.isFinite(s))throw new Error("alpha must be finite.");if(typeof f!="number")throw new Error("beta must be a number.");if(Number.isNaN(f))throw new Error("beta must not be NaN.");if(!Number.isFinite(f))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(t)||!Number.isInteger(i)||!Number.isInteger(n)||!Number.isInteger(u)||!Number.isInteger(m))throw new Error("m, n, k, lda, ldb, and ldc must be integers.");if(!b&&!(l instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!g&&!(d instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!w&&!(p instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(b&&l.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(g&&d.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(w&&p.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((b||g)&&!w)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(w&&(!b||!g))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(a<0||t<0||i<0)throw new Error("m, n, and k must be non-negative.");if(n<=0||u<=0||m<=0)throw new Error("lda, ldb, and ldc must be positive.");if(a===0||t===0)return w?{}:{C:p};let x=b?l.layout:h,S=g?d.layout:h,v=w?p.layout:h,k=x==="column-major"?i:a,D=x==="column-major"?a:i,B=o==="no-transpose"?k:D,I=o==="no-transpose"?D:k;if(n<I)throw new Error(`lda must be >= ${x==="column-major"?"rows":"cols"} of A as stored.`);if(b){if(n!==l.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[ie,ne]=o==="no-transpose"?[a,i]:[i,a];if(l.rows<ie||l.cols<ne)throw new Error("A is too small for the given m, k, and transA.")}else if(l.length<(B-1)*n+I)throw new Error("A does not have enough elements for the given dimensions and lda.");let _=S==="column-major"?t:i,L=S==="column-major"?i:t,A=r==="no-transpose"?_:L,N=r==="no-transpose"?L:_;if(u<N)throw new Error(`ldb must be >= ${S==="column-major"?"rows":"cols"} of B as stored.`);if(g){if(u!==d.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");let[ie,ne]=r==="no-transpose"?[i,t]:[t,i];if(d.rows<ie||d.cols<ne)throw new Error("B is too small for the given n, k, and transB.")}else if(d.length<(A-1)*u+N)throw new Error("B does not have enough elements for the given dimensions and ldb.");let R=v==="column-major"?t:a,M=v==="column-major"?a:t;if(m<M)throw new Error(`ldc must be >= ${v==="column-major"?"rows":"cols"} of C as stored.`);if(w){if(m!==p.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(p.rows<a||p.cols<t)throw new Error("C is too small for the given m and n.")}else if(p.length<(R-1)*m+M)throw new Error("C does not have enough elements for the given dimensions and ldc.");if(x==="column-major"&&(o=o==="no-transpose"?"transpose":"no-transpose"),S==="column-major"&&(r=r==="no-transpose"?"transpose":"no-transpose"),v==="column-major"&&([l,d]=[d,l],[b,g]=[g,b],[n,u]=[u,n],[o,r]=[r==="no-transpose"?"transpose":"no-transpose",o==="no-transpose"?"transpose":"no-transpose"],[a,t]=[t,a]),(s===0||i===0)&&f===1)return w?{}:{C:p};let j=s===0,T=j?0:i,H=await P(e,"dgemm_small","main"),Z=null,C=null,O=null,F=null,z=null,ee=null,ae=null,re=null,se=null;try{if(j&&!b)Z=V(e,16,"dgemm-unread"),C=O=F=z=Z;else if(b)C=l._buf,O=l._loBuf;else{let pe=W(l);C=y(e,pe.hi,"dgemm-AHi",!1),O=y(e,pe.lo,"dgemm-ALo",!1)}if(!Z)if(g)F=d._buf,z=d._loBuf;else{let pe=W(d);F=y(e,pe.hi,"dgemm-BHi",!1),z=y(e,pe.lo,"dgemm-BLo",!1)}if(w)ee=p._buf,ae=p._loBuf;else if(f===0&&Or(p.length,R,M,m))ee=tt(e,p.length*4,"dgemm-CHi"),ae=tt(e,p.length*4,"dgemm-CLo");else{let pe=W(p);ee=y(e,pe.hi,"dgemm-CHi",!0),ae=y(e,pe.lo,"dgemm-CLo",!0)}let ie=o==="no-transpose",ne=r==="no-transpose",J=!j&&ie&&Le(C,n,a,i),te=!j&&Le(F,u,ne?i:t,ne?t:i),{hi:de,lo:le}=W(new Float64Array([s])),{hi:Se,lo:ve}=W(new Float64Array([f]));re=G(e,[{value:a,type:"u32"},{value:t,type:"u32"},{value:T,type:"u32"},{value:de[0],type:"f32"},{value:le[0],type:"f32"},{value:Se[0],type:"f32"},{value:ve[0],type:"f32"},{value:n,type:"u32"},{value:u,type:"u32"},{value:m,type:"u32"},{value:o==="transpose"?1:0,type:"u32"},{value:r==="transpose"?1:0,type:"u32"},{value:J?1:0,type:"u32"},{value:te?1:0,type:"u32"},{value:0,type:"u32"}],"dgemm-params");let xe=E(e,H.getBindGroupLayout(0),[C,Be(e,C),O,F,Be(e,F),z,ee,ae,re]),ue={x:oe(e,Math.ceil(t/32),"dgemm","x"),y:oe(e,Math.ceil(a/32),"dgemm","y")},{commandEncoder:_e,ts:Te}=Ge(e,H,xe,ue);se=w?null:ge(e,_e,ee,ae),X(e,_e);let We=await U(Te);if(w)return We!==void 0?{gpuTimeMs:We}:{};let{hi:Fe,lo:ze}=await ye(se);se=null;let be=Ee(Fe,ze,p);return We!==void 0?{C:be,gpuTimeMs:We}:{C:be}}finally{Z?c(Z):(!b&&C&&c(C),!b&&O&&c(O),!g&&F&&c(F),!g&&z&&c(z)),!w&&ee&&c(ee),!w&&ae&&c(ae),re&&c(re),se&&c(se)}}async function Zi(e,o,r,a,t,i,s,l,n,d,u,f,p,m,h,b="row-major"){let g=n instanceof Q,w=u instanceof Q,x=m instanceof Q;if($(e),Y(e,"dgemmtr",{A:n,B:u,C:m}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(r!=="no-transpose"&&r!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(a!=="no-transpose"&&a!=="transpose")throw new Error("transB must be 'no-transpose' or 'transpose'.");if(b!=="row-major"&&b!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof l!="number")throw new Error("alpha must be a number.");if(Number.isNaN(l))throw new Error("alpha must not be NaN.");if(!Number.isFinite(l))throw new Error("alpha must be finite.");if(typeof p!="number")throw new Error("beta must be a number.");if(Number.isNaN(p))throw new Error("beta must not be NaN.");if(!Number.isFinite(p))throw new Error("beta must be finite.");if(!Number.isInteger(t)||!Number.isInteger(i)||!Number.isInteger(s)||!Number.isInteger(d)||!Number.isInteger(f)||!Number.isInteger(h))throw new Error("m, n, k, lda, ldb, and ldc must be integers.");if(!g&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!w&&!(u instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!x&&!(m instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(g&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(w&&u.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(x&&m.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((g||w)&&!x)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(x&&(!g||!w))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(t<0||i<0||s<0)throw new Error("m, n, and k must be non-negative.");if(d<=0||f<=0||h<=0)throw new Error("lda, ldb, and ldc must be positive.");if(t===0||i===0)return x?{}:{C:m};let S=g?n.layout:b,v=w?u.layout:b,k=x?m.layout:b,D=S==="column-major"?s:t,B=S==="column-major"?t:s,I=r==="no-transpose"?D:B,_=r==="no-transpose"?B:D;if(d<_)throw new Error(`lda must be >= ${S==="column-major"?"rows":"cols"} of A as stored.`);if(g){if(d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[ne,J]=r==="no-transpose"?[t,s]:[s,t];if(n.rows<ne||n.cols<J)throw new Error("A is too small for the given m, k, and transA.")}else if(n.length<(I-1)*d+_)throw new Error("A does not have enough elements for the given dimensions and lda.");let L=v==="column-major"?i:s,A=v==="column-major"?s:i,N=a==="no-transpose"?L:A,R=a==="no-transpose"?A:L;if(f<R)throw new Error(`ldb must be >= ${v==="column-major"?"rows":"cols"} of B as stored.`);if(w){if(f!==u.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");let[ne,J]=a==="no-transpose"?[s,i]:[i,s];if(u.rows<ne||u.cols<J)throw new Error("B is too small for the given n, k, and transB.")}else if(u.length<(N-1)*f+R)throw new Error("B does not have enough elements for the given dimensions and ldb.");let M=k==="column-major"?i:t,j=k==="column-major"?t:i;if(h<j)throw new Error(`ldc must be >= ${k==="column-major"?"rows":"cols"} of C as stored.`);if(x){if(h!==m.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(m.rows<t||m.cols<i)throw new Error("C is too small for the given m and n.")}else if(m.length<(M-1)*h+j)throw new Error("C does not have enough elements for the given dimensions and ldc.");if(S==="column-major"&&(r=r==="no-transpose"?"transpose":"no-transpose"),v==="column-major"&&(a=a==="no-transpose"?"transpose":"no-transpose"),k==="column-major"&&([n,u]=[u,n],[g,w]=[w,g],[d,f]=[f,d],[r,a]=[a==="no-transpose"?"transpose":"no-transpose",r==="no-transpose"?"transpose":"no-transpose"],[t,i]=[i,t],o=o==="lower"?"upper":"lower"),(l===0||s===0)&&p===1)return x?{}:{C:m};let T=l===0,H=T?0:s,Z=await P(e,"dgemm_small","main"),C=null,O=null,F=null,z=null,ee=null,ae=null,re=null,se=null,ie=null;try{if(T&&!g)C=V(e,16,"dgemmtr-unread"),O=F=z=ee=C;else{if(g)O=n._buf,F=n._loBuf;else{let Pe=W(n);O=y(e,Pe.hi,"dgemmtr-AHi",!1),F=y(e,Pe.lo,"dgemmtr-ALo",!1)}if(w)z=u._buf,ee=u._loBuf;else{let Pe=W(u);z=y(e,Pe.hi,"dgemmtr-BHi",!1),ee=y(e,Pe.lo,"dgemmtr-BLo",!1)}}if(x)ae=m._buf,re=m._loBuf;else{let Pe=W(m);ae=y(e,Pe.hi,"dgemmtr-CHi",!0),re=y(e,Pe.lo,"dgemmtr-CLo",!0)}let ne=r==="no-transpose",J=a==="no-transpose",te=!T&&ne&&Le(O,d,t,s),de=!T&&Le(z,f,J?s:i,J?i:s),{hi:le,lo:Se}=W(new Float64Array([l])),{hi:ve,lo:xe}=W(new Float64Array([p]));se=G(e,[{value:t,type:"u32"},{value:i,type:"u32"},{value:H,type:"u32"},{value:le[0],type:"f32"},{value:Se[0],type:"f32"},{value:ve[0],type:"f32"},{value:xe[0],type:"f32"},{value:d,type:"u32"},{value:f,type:"u32"},{value:h,type:"u32"},{value:r==="transpose"?1:0,type:"u32"},{value:a==="transpose"?1:0,type:"u32"},{value:te?1:0,type:"u32"},{value:de?1:0,type:"u32"},{value:o==="lower"?1:2,type:"u32"}],"dgemmtr-params");let ue=E(e,Z.getBindGroupLayout(0),[O,Be(e,O),F,z,Be(e,z),ee,ae,re,se]),_e={x:oe(e,Math.ceil(i/32),"dgemmtr","x"),y:oe(e,Math.ceil(t/32),"dgemmtr","y")},{commandEncoder:Te,ts:We}=Ge(e,Z,ue,_e);ie=x?null:ge(e,Te,ae,re),X(e,Te);let Fe=await U(We);if(x)return Fe!==void 0?{gpuTimeMs:Fe}:{};let{hi:ze,lo:be}=await ye(ie);ie=null;let pe=Ee(ze,be,m);return Fe!==void 0?{C:pe,gpuTimeMs:Fe}:{C:pe}}finally{C?c(C):(!g&&O&&c(O),!g&&F&&c(F),!w&&z&&c(z),!w&&ee&&c(ee)),!x&&ae&&c(ae),!x&&re&&c(re),se&&c(se),ie&&c(ie)}}async function Ui(e,o,r,a,t,i,s,l,n,d,u,f="row-major"){let p=s instanceof Q,m=d instanceof Q;if($(e),Y(e,"dsyrk",{A:s,C:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(r!=="no-transpose"&&r!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(f!=="row-major"&&f!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof i!="number")throw new Error("alpha must be a number.");if(Number.isNaN(i))throw new Error("alpha must not be NaN.");if(!Number.isFinite(i))throw new Error("alpha must be finite.");if(typeof n!="number")throw new Error("beta must be a number.");if(Number.isNaN(n))throw new Error("beta must not be NaN.");if(!Number.isFinite(n))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(t)||!Number.isInteger(l)||!Number.isInteger(u))throw new Error("n, k, lda, and ldc must be integers.");if(!p&&!(s instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!m&&!(d instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(p&&s.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(m&&d.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if(p&&!m)throw new Error("C must be a GpuMatrix when A is a GpuMatrix.");if(m&&!p)throw new Error("A must be a GpuMatrix when C is a GpuMatrix.");if(a<0||t<0)throw new Error("n and k must be non-negative.");if(l<=0||u<=0)throw new Error("lda and ldc must be positive.");if(a===0)return m?{}:{C:d};let h=p?s.layout:f,b=m?d.layout:f,g=h==="column-major"?t:a,w=h==="column-major"?a:t,x=r==="no-transpose"?g:w,S=r==="no-transpose"?w:g;if(l<S)throw new Error(`lda must be >= ${h==="column-major"?"rows":"cols"} of A as stored.`);if(p){if(l!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[C,O]=r==="no-transpose"?[a,t]:[t,a];if(s.rows<C||s.cols<O)throw new Error("A is too small for the given n, k, and trans.")}else if(s.length<(x-1)*l+S)throw new Error("A does not have enough elements for the given dimensions and lda.");if(u<a)throw new Error("ldc must be >= n.");if(m){if(u!==d.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(d.rows<a||d.cols<a)throw new Error("C is too small for the given n.")}else if(d.length<(a-1)*u+a)throw new Error("C does not have enough elements for the given dimensions and ldc.");let v=r;h==="column-major"&&(v=v==="no-transpose"?"transpose":"no-transpose");let k=v==="no-transpose"?"transpose":"no-transpose",D=o;if(b==="column-major"&&([v,k]=[k==="no-transpose"?"transpose":"no-transpose",v==="no-transpose"?"transpose":"no-transpose"],D=D==="lower"?"upper":"lower"),(i===0||t===0)&&n===1)return m?{}:{C:d};let B=i===0,I=B?0:t,_=await P(e,"dgemm_small","main"),L=null,A=null,N=null,R=null,M=null,j=null,T=null,H=null,Z=null;try{if(B)L=V(e,16,"dsyrk-unread"),A=N=R=M=L;else if(p)A=s._buf,N=s._loBuf,R=V(e,A.size,"dsyrk-BHi",GPUBufferUsage.COPY_DST),M=V(e,N.size,"dsyrk-BLo",GPUBufferUsage.COPY_DST);else{let _e=W(s);A=y(e,_e.hi,"dsyrk-AHi",!1),N=y(e,_e.lo,"dsyrk-ALo",!1),R=y(e,_e.hi,"dsyrk-BHi",!1),M=y(e,_e.lo,"dsyrk-BLo",!1)}if(m)j=d._buf,T=d._loBuf;else{let _e=W(d);j=y(e,_e.hi,"dsyrk-CHi",!0),T=y(e,_e.lo,"dsyrk-CLo",!0)}let C=v==="no-transpose",O=k==="no-transpose",F=!B&&C&&Le(A,l,a,t),z=!B&&Le(R,l,O?t:a,O?a:t),{hi:ee,lo:ae}=W(new Float64Array([i])),{hi:re,lo:se}=W(new Float64Array([n]));H=G(e,[{value:a,type:"u32"},{value:a,type:"u32"},{value:I,type:"u32"},{value:ee[0],type:"f32"},{value:ae[0],type:"f32"},{value:re[0],type:"f32"},{value:se[0],type:"f32"},{value:l,type:"u32"},{value:l,type:"u32"},{value:u,type:"u32"},{value:v==="transpose"?1:0,type:"u32"},{value:k==="transpose"?1:0,type:"u32"},{value:F?1:0,type:"u32"},{value:z?1:0,type:"u32"},{value:D==="lower"?1:2,type:"u32"}],"dsyrk-params");let ie=E(e,_.getBindGroupLayout(0),[A,Be(e,A),N,R,Be(e,R),M,j,T,H]),ne={x:oe(e,Math.ceil(a/32),"dsyrk","x"),y:oe(e,Math.ceil(a/32),"dsyrk","y")},{commandEncoder:J,querySet:te,passDescriptor:de}=Xe(e);p&&!L&&(J.copyBufferToBuffer(A,0,R,0,A.size),J.copyBufferToBuffer(N,0,M,0,N.size)),$e(J,_,ie,ne,de);let le=qe(e,J,te);Z=m?null:ge(e,J,j,T),X(e,J);let Se=await U(le);if(m)return Se!==void 0?{gpuTimeMs:Se}:{};let{hi:ve,lo:xe}=await ye(Z);Z=null;let ue=Ee(ve,xe,d);return Se!==void 0?{C:ue,gpuTimeMs:Se}:{C:ue}}finally{L?c(L):(!p&&A&&c(A),!p&&N&&c(N),R&&c(R),M&&c(M)),!m&&j&&c(j),!m&&T&&c(T),H&&c(H),Z&&c(Z)}}async function Xi(e,o,r,a,t,i,s,l,n,d,u,f,p,m="row-major"){let h=s instanceof Q,b=n instanceof Q,g=f instanceof Q;if($(e),Y(e,"dsyr2k",{A:s,B:n,C:f}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(r!=="no-transpose"&&r!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(m!=="row-major"&&m!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof i!="number")throw new Error("alpha must be a number.");if(Number.isNaN(i))throw new Error("alpha must not be NaN.");if(!Number.isFinite(i))throw new Error("alpha must be finite.");if(typeof u!="number")throw new Error("beta must be a number.");if(Number.isNaN(u))throw new Error("beta must not be NaN.");if(!Number.isFinite(u))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(t)||!Number.isInteger(l)||!Number.isInteger(d)||!Number.isInteger(p))throw new Error("n, k, lda, ldb, and ldc must be integers.");if(!h&&!(s instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!b&&!(n instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!g&&!(f instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(h&&s.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(b&&n.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(g&&f.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((h||b)&&!g)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(g&&(!h||!b))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(a<0||t<0)throw new Error("n and k must be non-negative.");if(l<=0||d<=0||p<=0)throw new Error("lda, ldb, and ldc must be positive.");if(a===0)return g?{}:{C:f};let w=h?s.layout:m,x=b?n.layout:m,S=g?f.layout:m,v=w==="column-major"?t:a,k=w==="column-major"?a:t,D=r==="no-transpose"?v:k,B=r==="no-transpose"?k:v;if(l<B)throw new Error(`lda must be >= ${w==="column-major"?"rows":"cols"} of A as stored.`);if(h){if(l!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[de,le]=r==="no-transpose"?[a,t]:[t,a];if(s.rows<de||s.cols<le)throw new Error("A is too small for the given n, k, and trans.")}else if(s.length<(D-1)*l+B)throw new Error("A does not have enough elements for the given dimensions and lda.");let I=x==="column-major"?t:a,_=x==="column-major"?a:t,L=r==="no-transpose"?I:_,A=r==="no-transpose"?_:I;if(d<A)throw new Error(`ldb must be >= ${x==="column-major"?"rows":"cols"} of B as stored.`);if(b){if(d!==n.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");let[de,le]=r==="no-transpose"?[a,t]:[t,a];if(n.rows<de||n.cols<le)throw new Error("B is too small for the given n, k, and trans.")}else if(n.length<(L-1)*d+A)throw new Error("B does not have enough elements for the given dimensions and ldb.");if(p<a)throw new Error("ldc must be >= n.");if(g){if(p!==f.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(f.rows<a||f.cols<a)throw new Error("C is too small for the given n.")}else if(f.length<(a-1)*p+a)throw new Error("C does not have enough elements for the given dimensions and ldc.");let N=de=>de==="no-transpose"?"transpose":"no-transpose",R=w==="column-major"?N(r):r,M=x==="column-major"?N(r):r,j=S==="column-major"?o==="lower"?"upper":"lower":o;function T(de,le,Se,ve){let xe=de,ue=N(Se);return S!=="column-major"?{transX:xe,X:le,transY:ue,Y:ve}:{transX:N(ue),X:ve,transY:N(xe),Y:le}}if((i===0||t===0)&&u===1)return g?{}:{C:f};let H=i===0,Z=H?0:t,C=await P(e,"dgemm_small","main"),O={x:oe(e,Math.ceil(a/32),"dsyr2k","x"),y:oe(e,Math.ceil(a/32),"dsyr2k","y")},F=null,z=null,ee=null,ae=null,re=null,se=null,ie=null,ne=null,J=null,te=null;try{if(H&&!h)ie=V(e,16,"dsyr2k-unread"),F=z=ee=ae=ie;else{if(h)F=s._buf,z=s._loBuf;else{let ke=W(s);F=y(e,ke.hi,"dsyr2k-AHi",!1),z=y(e,ke.lo,"dsyr2k-ALo",!1)}if(b)ee=n._buf,ae=n._loBuf;else{let ke=W(n);ee=y(e,ke.hi,"dsyr2k-BHi",!1),ae=y(e,ke.lo,"dsyr2k-BLo",!1)}}if(g)re=f._buf,se=f._loBuf;else{let ke=W(f);re=y(e,ke.hi,"dsyr2k-CHi",!0),se=y(e,ke.lo,"dsyr2k-CLo",!0)}let de={hi:F,lo:z,ld:l},le={hi:ee,lo:ae,ld:d},Se=T(R,de,M,le),ve=T(M,le,R,de),{hi:xe,lo:ue}=W(new Float64Array([i])),_e=(ke,Ke,ir)=>{let Ae=ke.transX==="no-transpose",Ue=ke.transY==="no-transpose",gr=!H&&Ae&&Le(ke.X.hi,ke.X.ld,a,t),rr=!H&&Le(ke.Y.hi,ke.Y.ld,Ue?t:a,Ue?a:t),{hi:dr,lo:or}=W(new Float64Array([Ke]));return G(e,[{value:a,type:"u32"},{value:a,type:"u32"},{value:Z,type:"u32"},{value:xe[0],type:"f32"},{value:ue[0],type:"f32"},{value:dr[0],type:"f32"},{value:or[0],type:"f32"},{value:ke.X.ld,type:"u32"},{value:ke.Y.ld,type:"u32"},{value:p,type:"u32"},{value:ke.transX==="transpose"?1:0,type:"u32"},{value:ke.transY==="transpose"?1:0,type:"u32"},{value:gr?1:0,type:"u32"},{value:rr?1:0,type:"u32"},{value:j==="lower"?1:2,type:"u32"}],ir)};ne=_e(Se,u,"dsyr2k-params1"),H||(J=_e(ve,1,"dsyr2k-params2"));let Te=(ke,Ke)=>E(e,C.getBindGroupLayout(0),[ke.X.hi,Be(e,ke.X.hi),ke.X.lo,ke.Y.hi,Be(e,ke.Y.hi),ke.Y.lo,re,se,Ke]),We=Te(Se,ne),Fe=H?null:Te(ve,J),{commandEncoder:ze,querySet:be}=Xe(e),pe=be?{timestampWrites:{querySet:be,beginningOfPassWriteIndex:0,...H&&{endOfPassWriteIndex:1}}}:void 0,Pe=be?{timestampWrites:{querySet:be,endOfPassWriteIndex:1}}:void 0;$e(ze,C,We,O,pe),H||$e(ze,C,Fe,O,Pe);let Me=qe(e,ze,be);te=g?null:ge(e,ze,re,se),X(e,ze);let Ve=await U(Me);if(g)return Ve!==void 0?{gpuTimeMs:Ve}:{};let{hi:He,lo:er}=await ye(te);te=null;let Ze=Ee(He,er,f);return Ve!==void 0?{C:Ze,gpuTimeMs:Ve}:{C:Ze}}finally{ie?c(ie):(!h&&F&&c(F),!h&&z&&c(z),!b&&ee&&c(ee),!b&&ae&&c(ae)),!g&&re&&c(re),!g&&se&&c(se),ne&&c(ne),J&&c(J),te&&c(te)}}async function $i(e,o,r,a,t,i,s,l,n,d,u,f,p,m="row-major"){let h=s instanceof Q,b=n instanceof Q,g=f instanceof Q;if($(e),Y(e,"dsymm",{A:s,B:n,C:f}),o!=="left"&&o!=="right")throw new Error("side must be 'left' or 'right'.");if(r!=="lower"&&r!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(m!=="row-major"&&m!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof i!="number")throw new Error("alpha must be a number.");if(Number.isNaN(i))throw new Error("alpha must not be NaN.");if(!Number.isFinite(i))throw new Error("alpha must be finite.");if(typeof u!="number")throw new Error("beta must be a number.");if(Number.isNaN(u))throw new Error("beta must not be NaN.");if(!Number.isFinite(u))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(t)||!Number.isInteger(l)||!Number.isInteger(d)||!Number.isInteger(p))throw new Error("m, n, lda, ldb, and ldc must be integers.");if(!h&&!(s instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!b&&!(n instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!g&&!(f instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(h&&s.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(b&&n.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(g&&f.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((h||b)&&!g)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(g&&(!h||!b))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(a<0||t<0)throw new Error("m and n must be non-negative.");if(a===0||t===0)return g?{}:{C:f};let w=h?s.layout:m,x=b?n.layout:m,S=g?f.layout:m,v=o==="left"?a:t;if(l<v)throw new Error("lda must be >= "+(o==="left"?"m":"n")+".");if(h){if(l!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(s.rows<v||s.cols<v)throw new Error("A is too small for the given m/n and side.")}else if(s.length<(v-1)*l+v)throw new Error("A does not have enough elements for the given dimensions and lda.");let k=x==="column-major"?t:a,D=x==="column-major"?a:t;if(d<D)throw new Error(`ldb must be >= ${x==="column-major"?"rows":"cols"} of B as stored.`);if(b){if(d!==n.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");if(n.rows<a||n.cols<t)throw new Error("B is too small for the given m and n.")}else if(n.length<(k-1)*d+D)throw new Error("B does not have enough elements for the given dimensions and ldb.");let B=S==="column-major"?t:a,I=S==="column-major"?a:t;if(p<I)throw new Error(`ldc must be >= ${S==="column-major"?"rows":"cols"} of C as stored.`);if(g){if(p!==f.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(f.rows<a||f.cols<t)throw new Error("C is too small for the given m and n.")}else if(f.length<(B-1)*p+I)throw new Error("C does not have enough elements for the given dimensions and ldc.");if(i===0&&u===1)return g?{}:{C:f};let _=i===0,L=w==="column-major"?r==="lower"?"upper":"lower":r,A=x==="column-major"?"transpose":"no-transpose",N="no-transpose",R=a,M=t,j=v,T=o==="left"?N:A,H=o==="left"?A:N,Z=_e=>_e==="no-transpose"?"transpose":"no-transpose",C=o==="right";S==="column-major"&&([T,H]=[Z(H),Z(T)],C=!C,[R,M]=[M,R]);let O=await P(e,"dgemm_small","main"),F=await P(e,"symmetrize"),z={x:oe(e,Math.ceil(M/32),"dsymm","x"),y:oe(e,Math.ceil(R/32),"dsymm","y")},ee={x:Math.ceil(v/8),y:Math.ceil(v/8)},ae=v,re=null,se=null,ie=null,ne=null,J=null,te=null,de=null,le=null,Se=null,ve=null,xe=null,ue=null;try{if(_)de=V(e,16,"dsymm-unread");else{if(h)re=s._buf,se=s._loBuf;else{let cr=W(s);re=y(e,cr.hi,"dsymm-AHi",!1),se=y(e,cr.lo,"dsymm-ALo",!1)}if(b)ie=n._buf,ne=n._loBuf;else{let cr=W(n);ie=y(e,cr.hi,"dsymm-BHi",!1),ne=y(e,cr.lo,"dsymm-BLo",!1)}}if(g)J=f._buf,te=f._loBuf;else{let cr=W(f);J=y(e,cr.hi,"dsymm-CHi",!0),te=y(e,cr.lo,"dsymm-CLo",!0)}let _e=null,Te=null;if(!_){le=V(e,v*ae*4,"dsymm-AdenseHi"),Se=V(e,v*ae*4,"dsymm-AdenseLo"),ve=G(e,[{value:v,type:"u32"},{value:l,type:"u32"},{value:ae,type:"u32"},{value:L==="upper"?1:0,type:"u32"}],"dsymm-sym-params");let cr=F.getBindGroupLayout(0);_e=E(e,cr,[re,le,ve]),Te=E(e,cr,[se,Se,ve])}let We={hi:le,lo:Se,ld:ae},Fe={hi:ie,lo:ne,ld:d},ze={hi:de,lo:de,ld:4},be=_?ze:C?Fe:We,pe=_?ze:C?We:Fe,Pe=T==="no-transpose",Me=H==="no-transpose",Ve=!_&&Pe&&Le(be.hi,be.ld,R,j),He=!_&&Le(pe.hi,pe.ld,Me?j:M,Me?M:j),{hi:er,lo:Ze}=W(new Float64Array([i])),{hi:ke,lo:Ke}=W(new Float64Array([u]));xe=G(e,[{value:R,type:"u32"},{value:M,type:"u32"},{value:_?0:j,type:"u32"},{value:er[0],type:"f32"},{value:Ze[0],type:"f32"},{value:ke[0],type:"f32"},{value:Ke[0],type:"f32"},{value:be.ld,type:"u32"},{value:pe.ld,type:"u32"},{value:p,type:"u32"},{value:T==="transpose"?1:0,type:"u32"},{value:H==="transpose"?1:0,type:"u32"},{value:Ve?1:0,type:"u32"},{value:He?1:0,type:"u32"},{value:0,type:"u32"}],"dsymm-gemm-params");let ir=E(e,O.getBindGroupLayout(0),[be.hi,Be(e,be.hi),be.lo,pe.hi,Be(e,pe.hi),pe.lo,J,te,xe]),{commandEncoder:Ae,querySet:Ue}=Xe(e),gr=Ue?{timestampWrites:{querySet:Ue,beginningOfPassWriteIndex:0}}:void 0,rr=Ue?{timestampWrites:{querySet:Ue,endOfPassWriteIndex:1,..._&&{beginningOfPassWriteIndex:0}}}:void 0;_||($e(Ae,F,_e,ee,gr),$e(Ae,F,Te,ee)),$e(Ae,O,ir,z,rr);let dr=qe(e,Ae,Ue);ue=g?null:ge(e,Ae,J,te),X(e,Ae);let or=await U(dr);if(g)return or!==void 0?{gpuTimeMs:or}:{};let{hi:Dr,lo:Sr}=await ye(ue);ue=null;let ar=Ee(Dr,Sr,f);return or!==void 0?{C:ar,gpuTimeMs:or}:{C:ar}}finally{de&&c(de),!h&&re&&c(re),!h&&se&&c(se),!b&&ie&&c(ie),!b&&ne&&c(ne),!g&&J&&c(J),!g&&te&&c(te),le&&c(le),Se&&c(Se),ve&&c(ve),xe&&c(xe),ue&&c(ue)}}async function Yi(e,o,r,a,t,i,s,l,n,d,u,f,p="row-major"){let m=n instanceof Q,h=u instanceof Q,b=t==="unit";if($(e),Y(e,"dtrmm",{A:n,B:u}),o!=="left"&&o!=="right")throw new Error("side must be 'left' or 'right'.");if(r!=="lower"&&r!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(a!=="no-transpose"&&a!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(!b&&t!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(p!=="row-major"&&p!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof l!="number")throw new Error("alpha must be a number.");if(Number.isNaN(l))throw new Error("alpha must not be NaN.");if(!Number.isFinite(l))throw new Error("alpha must be finite.");if(!Number.isInteger(i)||!Number.isInteger(s)||!Number.isInteger(d)||!Number.isInteger(f))throw new Error("m, n, lda, and ldb must be integers.");if(!m&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!h&&!(u instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(m&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(h&&u.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(m!==h)throw new Error("A and B must both be GpuMatrix or both be Float64Array.");if(i<0||s<0)throw new Error("m and n must be non-negative.");if(i===0||s===0)return h?{}:{B:u};let g=m?n.layout:p,w=h?u.layout:p,x=o==="left"?i:s;if(d<x)throw new Error("lda must be >= "+(o==="left"?"m":"n")+".");if(m){if(d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(n.rows<x||n.cols<x)throw new Error("A is too small for the given m/n and side.")}else if(n.length<(x-1)*d+x)throw new Error("A does not have enough elements for the given dimensions and lda.");let S=w==="column-major"?s:i,v=w==="column-major"?i:s;if(f<v)throw new Error(`ldb must be >= ${w==="column-major"?"rows":"cols"} of B as stored.`);if(h){if(f!==u.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");if(u.rows<i||u.cols<s)throw new Error("B is too small for the given m and n.")}else if(u.length<(S-1)*f+v)throw new Error("B does not have enough elements for the given dimensions and ldb.");let k=g==="column-major"?r==="lower"?"upper":"lower":r,D=g==="column-major"?a==="no-transpose"?"transpose":"no-transpose":a,B=w==="column-major"?"transpose":"no-transpose",I="no-transpose",_=i,L=s,A=x,N=o==="left"?I:B,R=o==="left"?B:I,M=ue=>ue==="no-transpose"?"transpose":"no-transpose",j=o==="right";w==="column-major"&&([N,R]=[M(R),M(N)],j=!j,[_,L]=[L,_]);let T=l===0,H=await P(e,"dgemm_small","main"),Z=await P(e,"triangularize"),C={x:oe(e,Math.ceil(L/32),"dtrmm","x"),y:oe(e,Math.ceil(_/32),"dtrmm","y")},O={x:Math.ceil(x/8),y:Math.ceil(x/8)},F=x,z=null,ee=null,ae=null,re=null,se=null,ie=null,ne=null,J=null,te=null,de=null,le=null,Se=null,ve=null,xe=!1;try{if(T)z=V(e,16,"dtrmm-unread");else if(m)ee=n._buf,ae=n._loBuf;else{let ar=W(n);ee=y(e,ar.hi,"dtrmm-AHi",!1),ae=y(e,ar.lo,"dtrmm-ALo",!1)}if(h)re=u._buf,se=u._loBuf;else{let ar=W(u);re=y(e,ar.hi,"dtrmm-BHi",!0),se=y(e,ar.lo,"dtrmm-BLo",!0)}T||(ie=V(e,x*F*4,"dtrmm-AdenseHi"),ne=V(e,x*F*4,"dtrmm-AdenseLo"));let ue=GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST;J=V(e,re.size,"dtrmm-outHi",ue),te=V(e,se.size,"dtrmm-outLo",ue);let _e=ar=>[{value:x,type:"u32"},{value:d,type:"u32"},{value:F,type:"u32"},{value:k==="upper"?1:0,type:"u32"},{value:D==="transpose"?1:0,type:"u32"},{value:ar,type:"u32"}],Te=null,We=null;if(!T){de=G(e,_e(b?1:0),"dtrmm-tri-hi-params"),le=G(e,_e(b?2:0),"dtrmm-tri-lo-params");let ar=Z.getBindGroupLayout(0);Te=E(e,ar,[ee,ie,de]),We=E(e,ar,[ae,ne,le])}let Fe={hi:ie,lo:ne,ld:F},ze={hi:re,lo:se,ld:f},be={hi:z,lo:z,ld:4},pe=T?be:j?ze:Fe,Pe=T?be:j?Fe:ze,Me=N==="no-transpose",Ve=R==="no-transpose",He=!T&&Me&&Le(pe.hi,pe.ld,_,A),er=!T&&Le(Pe.hi,Pe.ld,Ve?A:L,Ve?L:A),{hi:Ze,lo:ke}=W(new Float64Array([l]));Se=G(e,[{value:_,type:"u32"},{value:L,type:"u32"},{value:T?0:A,type:"u32"},{value:Ze[0],type:"f32"},{value:ke[0],type:"f32"},{value:0,type:"f32"},{value:0,type:"f32"},{value:pe.ld,type:"u32"},{value:Pe.ld,type:"u32"},{value:f,type:"u32"},{value:N==="transpose"?1:0,type:"u32"},{value:R==="transpose"?1:0,type:"u32"},{value:He?1:0,type:"u32"},{value:er?1:0,type:"u32"},{value:0,type:"u32"}],"dtrmm-gemm-params");let Ke=E(e,H.getBindGroupLayout(0),[pe.hi,Be(e,pe.hi),pe.lo,Pe.hi,Be(e,Pe.hi),Pe.lo,J,te,Se]),{commandEncoder:ir,querySet:Ae}=Xe(e);ir.copyBufferToBuffer(re,0,J,0,re.size),ir.copyBufferToBuffer(se,0,te,0,se.size);let Ue=Ae?{timestampWrites:{querySet:Ae,beginningOfPassWriteIndex:0}}:void 0,gr=Ae?{timestampWrites:{querySet:Ae,endOfPassWriteIndex:1,...T&&{beginningOfPassWriteIndex:0}}}:void 0;T||($e(ir,Z,Te,O,Ue),$e(ir,Z,We,O)),$e(ir,H,Ke,C,gr);let rr=qe(e,ir,Ae);ve=h?null:ge(e,ir,J,te),X(e,ir);let dr=await U(rr);if(h)return c(u._buf,u._loBuf),u._buf=J,u._loBuf=te,xe=!0,dr!==void 0?{gpuTimeMs:dr}:{};let{hi:or,lo:Dr}=await ye(ve);ve=null;let Sr=Ee(or,Dr,u);return dr!==void 0?{B:Sr,gpuTimeMs:dr}:{B:Sr}}finally{z&&c(z),!m&&ee&&c(ee),!m&&ae&&c(ae),!h&&re&&c(re),!h&&se&&c(se),ie&&c(ie),ne&&c(ne),J&&!xe&&c(J),te&&!xe&&c(te),de&&c(de),le&&c(le),Se&&c(Se),ve&&c(ve)}}var dt=(e,o,r,a,t)=>({hi:e,lo:o,off:r,rs:a,cs:t}),Ji=e=>({...e,rs:e.cs,cs:e.rs}),Qi=(e,o,r)=>({...e,off:e.off+o*e.rs+r*e.cs});async function es(e,o,r,a,t,i,s,l,n,d,u,f,p="row-major"){let m=n instanceof Q,h=u instanceof Q,b=t==="unit";if($(e),Y(e,"dtrsm",{A:n,B:u}),o!=="left"&&o!=="right")throw new Error("side must be 'left' or 'right'.");if(r!=="lower"&&r!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(a!=="no-transpose"&&a!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(!b&&t!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(p!=="row-major"&&p!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof l!="number")throw new Error("alpha must be a number.");if(Number.isNaN(l))throw new Error("alpha must not be NaN.");if(!Number.isFinite(l))throw new Error("alpha must be finite.");if(!Number.isInteger(i)||!Number.isInteger(s)||!Number.isInteger(d)||!Number.isInteger(f))throw new Error("m, n, lda, and ldb must be integers.");if(!m&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!h&&!(u instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(m&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(h&&u.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(m!==h)throw new Error("A and B must both be GpuMatrix or both be Float64Array.");if(i<0||s<0)throw new Error("m and n must be non-negative.");if(i===0||s===0)return h?{}:{B:u};let g=m?n.layout:p,w=h?u.layout:p,x=o==="left"?i:s;if(d<x)throw new Error("lda must be >= "+(o==="left"?"m":"n")+".");if(m){if(d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(n.rows<x||n.cols<x)throw new Error("A is too small for the given m/n and side.")}else if(n.length<(x-1)*d+x)throw new Error("A does not have enough elements for the given dimensions and lda.");let S=w==="column-major"?s:i,v=w==="column-major"?i:s;if(f<v)throw new Error(`ldb must be >= ${w==="column-major"?"rows":"cols"} of B as stored.`);if(h){if(f!==u.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");if(u.rows<i||u.cols<s)throw new Error("B is too small for the given m and n.")}else if(u.length<(S-1)*f+v)throw new Error("B does not have enough elements for the given dimensions and ldb.");let k=g==="column-major"?r==="lower"?"upper":"lower":r,D=g==="column-major"?a==="no-transpose"?"transpose":"no-transpose":a,B=o==="left"?s:i,I=D==="no-transpose"==(k==="lower"),_=o==="left"?I:!I,L=[];for(let te=0;te<x;te+=64)L.push(te);_||L.reverse();let A=L.length,N=x-(Math.min(L[0]+64,x)-L[0]),R=await P(e,"dtrsm_small","main"),M=await P(e,"dgemm_small","main"),j=A>1?await P(e,"block_transfer"):null,T=oe(e,Math.ceil(B/4),"dtrsm"),H=null,Z=null,C=null,O=null,F=null,z=null,ee=null,ae=null,re=null,se=null,ie=null,ne=[];function J(te,de){let le=G(e,te,de);return ne.push(le),le}try{if(m)H=n._buf,Z=n._loBuf;else{let Ae=W(n);H=y(e,Ae.hi,"dtrsm-AHi",!1),Z=y(e,Ae.lo,"dtrsm-ALo",!1)}if(h)C=u._buf,O=u._loBuf;else{let Ae=W(u);C=y(e,Ae.hi,"dtrsm-BHi",!0),O=y(e,Ae.lo,"dtrsm-BLo",!0)}let te=Ae=>Math.max(Ae,4)*4,de=A>1?64*B:0;F=V(e,te(de),"dtrsm-XHi"),z=V(e,te(de),"dtrsm-XLo"),A>1&&(ee=V(e,te(N*64),"dtrsm-LpHi"),ae=V(e,te(N*64),"dtrsm-LpLo"),re=V(e,te(N*B),"dtrsm-CpHi"),se=V(e,te(N*B),"dtrsm-CpLo"));let le=w==="column-major"?dt(C,O,0,1,f):dt(C,O,0,f,1),Se=o==="left"?le:Ji(le),ve=D==="transpose"?dt(H,Z,0,1,d):dt(H,Z,0,d,1),xe=o==="left"?ve:Ji(ve),{hi:ue,lo:_e}=W(new Float64Array([l])),{commandEncoder:Te,querySet:We,passDescriptor:Fe}=Xe(e),ze=Te.beginComputePass(Fe),be=(Ae,Ue,gr,rr,dr,or,Dr,Sr,ar,cr,_r)=>{let ct=J([{value:rr,type:"u32"},{value:dr,type:"u32"},{value:or,type:"u32"},{value:cr.hi,type:"f32"},{value:cr.lo,type:"f32"},{value:_r.hi,type:"f32"},{value:_r.lo,type:"f32"},{value:Dr,type:"u32"},{value:Sr,type:"u32"},{value:ar,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:or>0&&Le(Ae.hi,Dr,rr,or)?1:0,type:"u32"},{value:or>0&&Le(Ue.hi,Sr,or,dr)?1:0,type:"u32"},{value:0,type:"u32"}],"dtrsm-gemm-params");ze.setPipeline(M),ze.setBindGroup(0,E(e,M.getBindGroupLayout(0),[Ae.hi,Be(e,Ae.hi),Ae.lo,Ue.hi,Be(e,Ue.hi),Ue.lo,gr.hi,gr.lo,ct])),ze.dispatchWorkgroups(oe(e,Math.ceil(dr/32),"dtrsm","x"),oe(e,Math.ceil(rr/32),"dtrsm","y"))},pe=(Ae,Ue,gr,rr,dr)=>{let or=J([{value:gr,type:"u32"},{value:B,type:"u32"},{value:Ae.off,type:"u32"},{value:Ae.rs,type:"u32"},{value:Ae.cs,type:"u32"},{value:Ue.off,type:"u32"},{value:Ue.rs,type:"u32"},{value:Ue.cs,type:"u32"},{value:_?0:1,type:"u32"},{value:b?1:0,type:"u32"},{value:rr.hi,type:"f32"},{value:rr.lo,type:"f32"},{value:dr,type:"u32"}],"dtrsm-solve-params");ze.setPipeline(R),ze.setBindGroup(0,E(e,R.getBindGroupLayout(0),[H,Z,C,O,F,z,or])),ze.dispatchWorkgroups(T)},Pe=(Ae,Ue,gr,rr,dr,or,Dr)=>{let Sr=Ae.rs===1&&Ae.cs!==1,ar=Sr?Ae.cs:Ae.rs,cr=J([{value:gr,type:"u32"},{value:rr,type:"u32"},{value:dr,type:"u32"},{value:or,type:"u32"},{value:ar,type:"u32"},{value:Sr?1:0,type:"u32"},{value:1,type:"u32"},{value:Dr,type:"u32"}],"dtrsm-transfer-params");ze.setPipeline(j);for(let[_r,ct]of[[Ue.hi,Ae.hi],[Ue.lo,Ae.lo]]){ze.setBindGroup(0,E(e,j.getBindGroupLayout(0),[_r,ct,cr]));let mt=Ur(e,"dtrsm",rr,or);ze.dispatchWorkgroups(mt.x,mt.y,mt.z??1)}},Me={hi:1,lo:0},Ve={hi:-1,lo:0},He={hi:ue[0],lo:_e[0]};if(l===0){let Ae={hi:F,lo:z};be(Ae,Ae,{hi:C,lo:O},S,v,0,4,4,f,{hi:0,lo:0},{hi:0,lo:0})}else if(A===1)pe(xe,Se,x,He,0);else{let Ae={hi:ee,lo:ae},Ue={hi:re,lo:se},gr={hi:F,lo:z};L.forEach((rr,dr)=>{let or=Math.min(rr+64,x),Dr=or-rr,Sr=dr===0;pe(Qi(xe,rr,rr),Qi(Se,rr,0),Dr,Sr?He:Me,B);let ar=_?or:0,_r=(_?x:rr)-ar;_r!==0&&(Pe(xe,Ae,ar,_r,rr,Dr,2),Pe(Se,Ue,ar,_r,0,B,2),be(Ae,gr,Ue,_r,B,Dr,Dr,B,B,Ve,Sr?He:Me),Pe(Se,Ue,ar,_r,0,B,0))})}ze.end();let er=qe(e,Te,We);ie=h?null:ge(e,Te,C,O),X(e,Te);let Ze=await U(er);if(h)return Ze!==void 0?{gpuTimeMs:Ze}:{};let{hi:ke,lo:Ke}=await ye(ie);ie=null;let ir=Ee(ke,Ke,u);return Ze!==void 0?{B:ir,gpuTimeMs:Ze}:{B:ir}}finally{m||c(...[H,Z].filter(Boolean)),h||c(...[C,O].filter(Boolean)),c(...[F,z,ee,ae,re,se,ie].filter(Boolean)),c(ne)}}var Pt=512,qn=3,Zn=4,rs=new WeakMap;function Mt(e,o){return Math.ceil(o/64)*Math.ceil(e/64)>=36}async function Un(e){let[o,r]=await Promise.all([P(e,"sgemm_large"),P(e,"sgemm_small")]),a=Pt*Pt*4,t=V(e,a,"tiles-probe-A"),i=V(e,a,"tiles-probe-B"),s=V(e,a,"tiles-probe-C"),l=Pt,n=G(e,[{value:l,type:"u32"},{value:l,type:"u32"},{value:l,type:"u32"},{value:1,type:"f32"},{value:0,type:"f32"},{value:l,type:"u32"},{value:l,type:"u32"},{value:l,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:1,type:"u32"},{value:1,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"}],"tiles-probe-params");try{let d=[t,Be(e,t),i,Be(e,i),s,n],u=[[o,Math.ceil(l/64),Math.ceil(l/64)],[r,Math.ceil(l/32),Math.ceil(l/32)]].map(([m,h,b])=>({pipeline:m,x:h,y:b,bindGroup:E(e,m.getBindGroupLayout(0),d)})),f=async({pipeline:m,bindGroup:h,x:b,y:g})=>{let w=e.createCommandEncoder(),x=w.beginComputePass();x.setPipeline(m),x.setBindGroup(0,h);for(let v=0;v<Zn;v++)x.dispatchWorkgroups(b,g);x.end();let S=performance.now();return e.queue.submit([w.finish()]),await e.queue.onSubmittedWorkDone(),performance.now()-S};for(let m of u)await f(m);let p=[1/0,1/0];for(let m=0;m<qn;m++)for(let[h,b]of u.entries())p[h]=Math.min(p[h],await f(b));return p[0]<=p[1]}finally{c(t,i,s,n)}}function zt(e){let o=rs.get(e);return o||(o=Un(e).catch(()=>!0),rs.set(e,o)),o}async function Br(e,o,r){return Mt(o,r)&&await zt(e)}function Jr(e){return e.length<=2?e.join(" and "):`${e.slice(0,-1).join(", ")}, and ${e.at(-1)}`}function Re(e,o,r){if(!r.includes(o))throw new Error(`${e} must be ${r.map(a=>`'${a}'`).join(" or ")}.`)}function ur(e,o){if(typeof o!="number")throw new Error(`${e} must be a number.`);if(Number.isNaN(o))throw new Error(`${e} must not be NaN.`);if(!Number.isFinite(o))throw new Error(`${e} must be finite.`)}function xr(e){if(!Object.values(e).every(o=>Number.isInteger(o)))throw new Error(`${Jr(Object.keys(e))} must be integers.`)}function vr(e){if(Object.values(e).some(o=>o<0))throw new Error(`${Jr(Object.keys(e))} must be non-negative.`)}function Rr(e){if(Object.values(e).some(o=>o<=0))throw new Error(`${Jr(Object.keys(e))} must be positive.`)}function Qe(e,o,r,a){if(!(o instanceof r)&&!(o instanceof a))throw new Error(`${e} must be a ${r.name} or ${a.typeName}.`)}function Nr(e,o,r){let a=Object.keys(e),t=Object.values(e).map(s=>s instanceof Q),i=r instanceof Q;if(t.some(Boolean)&&!i)throw new Error(`${o} must be a GpuMatrix when ${a.join(" or ")} is a GpuMatrix.`);if(i&&!t.every(Boolean))throw new Error(a.length===1?`${a[0]} must be a GpuMatrix when ${o} is a GpuMatrix.`:`${Jr(a)} must be GpuMatrix when ${o} is a GpuMatrix.`);return i}function ft(e,o){let[r,a]=Object.values(e).map(t=>t instanceof Q);if(r!==a)throw new Error(`${Jr(Object.keys(e))} must both be ${Q.typeName} or both be ${o.name}.`);return r}function Ir(e,o,r,a,t,i){if(r<t)throw new Error(`${a} must be >= ${i}.`);if(o instanceof Q){if(r!==o.lda)throw new Error(`${a} must match ${e}.lda when ${e} is a GpuMatrix.`);if(o.rows<t||o.cols<t)throw new Error(`${e} is too small: needs at least ${t}\xD7${t} (rows\xD7cols), got ${o.rows}\xD7${o.cols}.`)}else if(o.length<(t-1)*r+t)throw new Error(`${e} does not have enough elements for the given dimensions and ${a}.`)}function nr(e,o,r,a,t){let i=t.layout==="column-major",s=i?t.cols:t.rows,l=i?t.rows:t.cols;if(r<l)throw new Error(`${a} must be >= ${i?"rows":"cols"} of ${e} as stored.`);if(o instanceof Q){if(r!==o.lda)throw new Error(`${a} must match ${e}.lda when ${e} is a GpuMatrix.`);if(o.rows<t.rows||o.cols<t.cols)throw new Error(`${e} is too small: needs at least ${t.rows}\xD7${t.cols} (rows\xD7cols), got ${o.rows}\xD7${o.cols}.`)}else if(o.length<(s-1)*r+l)throw new Error(`${e} does not have enough elements for the given dimensions and ${a}.`)}function Ie(e,o){return e instanceof Q?e.layout:o}function Oe(e){return e==="no-transpose"?"transpose":"no-transpose"}async function ts(e,o,r,a,t,i,s,l,n,d,u,f,p,m,h="row-major"){$(e),Y(e,"sgemm",{A:l,B:d,C:p}),Re("transA",o,["no-transpose","transpose"]),Re("transB",r,["no-transpose","transpose"]),Re("layout",h,["row-major","column-major"]),ur("alpha",s),ur("beta",f),xr({m:a,n:t,k:i,lda:n,ldb:u,ldc:m}),Qe("A",l,Float32Array,Q),Qe("B",d,Float32Array,Q),Qe("C",p,Float32Array,Q);let b=Nr({A:l,B:d},"C",p);if(vr({m:a,n:t,k:i}),Rr({lda:n,ldb:u,ldc:m}),a===0||t===0)return b?{}:{C:p};if(nr("A",l,n,"lda",{rows:o==="no-transpose"?a:i,cols:o==="no-transpose"?i:a,layout:Ie(l,h)}),nr("B",d,u,"ldb",{rows:r==="no-transpose"?i:t,cols:r==="no-transpose"?t:i,layout:Ie(d,h)}),nr("C",p,m,"ldc",{rows:a,cols:t,layout:Ie(p,h)}),(s===0||i===0)&&f===1)return b?{}:{C:p};Ie(l,h)==="column-major"&&(o=Oe(o)),Ie(d,h)==="column-major"&&(r=Oe(r)),Ie(p,h)==="column-major"&&([l,d,n,u,a,t]=[d,l,u,n,t,a],[o,r]=[Oe(r),Oe(o)]);let g=s===0,w=Math.ceil(t/64),x=Math.ceil(a/64),S=await Br(e,a,t),v=await P(e,S?"sgemm_large":"sgemm_small"),k=null,D=null,B=null,I=null,_=null;try{k=g&&!b?V(e,16,"sgemm-unread"):null,D=k??tr(e,l,"sgemm-A"),B=k??tr(e,d,"sgemm-B"),I=ot(e,p,"sgemm-C",f===0&&Or(p.length,a,t,m));let[L,A]=o==="no-transpose"?[a,i]:[i,a],[N,R]=r==="no-transpose"?[i,t]:[t,i],M=!g&&Le(D,n,L,A),j=!g&&Le(B,u,N,R);_=G(e,[K(a),K(t),K(g?0:i),fr(s),fr(f),K(n),K(u),K(m),K(+(o==="transpose")),K(+(r==="transpose")),K(Number(M)),K(Number(j)),K(0),K(0),K(0),K(0),K(0)],"sgemm-params");let T=E(e,v.getBindGroupLayout(0),[D,Be(e,D),B,Be(e,B),I,_]),H=S?{x:oe(e,w,"sgemm","x"),y:oe(e,x,"sgemm","y")}:{x:oe(e,Math.ceil(t/32),"sgemm","x"),y:oe(e,Math.ceil(a/32),"sgemm","y")},{commandEncoder:Z,ts:C}=Ge(e,v,T,H),O=b?null:me(e,Z,I);X(e,Z);let F=await U(C);if(b)return F!==void 0?{gpuTimeMs:F}:{};let z=await ce(O,Float32Array);return F!==void 0?{C:z,gpuTimeMs:F}:{C:z}}finally{b||c(k??[D,B],I),c(_)}}async function os(e,o,r,a,t,i,s,l,n,d,u,f,p,m,h,b="row-major"){$(e),Y(e,"sgemmtr",{A:n,B:u,C:m}),Re("uplo",o,["lower","upper"]),Re("transA",r,["no-transpose","transpose"]),Re("transB",a,["no-transpose","transpose"]),Re("layout",b,["row-major","column-major"]),ur("alpha",l),ur("beta",p),xr({m:t,n:i,k:s,lda:d,ldb:f,ldc:h}),Qe("A",n,Float32Array,Q),Qe("B",u,Float32Array,Q),Qe("C",m,Float32Array,Q);let g=Nr({A:n,B:u},"C",m);if(vr({m:t,n:i,k:s}),Rr({lda:d,ldb:f,ldc:h}),t===0||i===0)return g?{}:{C:m};if(nr("A",n,d,"lda",{rows:r==="no-transpose"?t:s,cols:r==="no-transpose"?s:t,layout:Ie(n,b)}),nr("B",u,f,"ldb",{rows:a==="no-transpose"?s:i,cols:a==="no-transpose"?i:s,layout:Ie(u,b)}),nr("C",m,h,"ldc",{rows:t,cols:i,layout:Ie(m,b)}),(l===0||s===0)&&p===1)return g?{}:{C:m};Ie(n,b)==="column-major"&&(r=Oe(r)),Ie(u,b)==="column-major"&&(a=Oe(a)),Ie(m,b)==="column-major"&&([n,u,d,f,t,i]=[u,n,f,d,i,t],[r,a]=[Oe(a),Oe(r)],o=o==="lower"?"upper":"lower");let w=l===0,x=Math.ceil(i/64),S=Math.ceil(t/64),v=await Br(e,t,i),k=await P(e,v?"sgemm_large":"sgemm_small"),D=null,B=null,I=null,_=null,L=null;try{D=w&&!g?V(e,16,"sgemmtr-unread"):null,B=D??tr(e,n,"sgemmtr-A"),I=D??tr(e,u,"sgemmtr-B"),_=tr(e,m,"sgemmtr-C",!0);let[A,N]=r==="no-transpose"?[t,s]:[s,t],[R,M]=a==="no-transpose"?[s,i]:[i,s],j=!w&&Le(B,d,A,N),T=!w&&Le(I,f,R,M);L=G(e,[K(t),K(i),K(w?0:s),fr(l),fr(p),K(d),K(f),K(h),K(+(r==="transpose")),K(+(a==="transpose")),K(Number(j)),K(Number(T)),K(o==="lower"?1:2),K(0),K(0),K(0),K(0)],"sgemmtr-params");let H=E(e,k.getBindGroupLayout(0),[B,Be(e,B),I,Be(e,I),_,L]),Z=v?{x:oe(e,x,"sgemmtr","x"),y:oe(e,S,"sgemmtr","y")}:{x:oe(e,Math.ceil(i/32),"sgemmtr","x"),y:oe(e,Math.ceil(t/32),"sgemmtr","y")},{commandEncoder:C,ts:O}=Ge(e,k,H,Z),F=g?null:me(e,C,_);X(e,C);let z=await U(O);if(g)return z!==void 0?{gpuTimeMs:z}:{};let ee=await ce(F,Float32Array);return z!==void 0?{C:ee,gpuTimeMs:z}:{C:ee}}finally{g||c(D??[B,I],_),c(L)}}async function as(e,o,r,a,t,i,s,l,n,d,u,f="row-major"){$(e),Y(e,"ssyrk",{A:s,C:d}),Re("uplo",o,["lower","upper"]),Re("trans",r,["no-transpose","transpose"]),Re("layout",f,["row-major","column-major"]),ur("alpha",i),ur("beta",n),xr({n:a,k:t,lda:l,ldc:u}),Qe("A",s,Float32Array,Q),Qe("C",d,Float32Array,Q);let p=Nr({A:s},"C",d);if(vr({n:a,k:t}),Rr({lda:l,ldc:u}),a===0)return p?{}:{C:d};nr("A",s,l,"lda",{rows:r==="no-transpose"?a:t,cols:r==="no-transpose"?t:a,layout:Ie(s,f)}),Ir("C",d,u,"ldc",a,"n");let m=r;Ie(s,f)==="column-major"&&(m=Oe(m));let h=Oe(m);if(Ie(d,f)==="column-major"&&([m,h]=[Oe(h),Oe(m)],o=o==="lower"?"upper":"lower"),(i===0||t===0)&&n===1)return p?{}:{C:d};let b=i===0,g=Math.ceil(a/64),w=Math.ceil(a/64),x=await Br(e,a,a),S=await P(e,x?"sgemm_large":"sgemm_small"),v=null,k=null,D=null,B=null,I=null;try{v=b?V(e,16,"ssyrk-unread"):null,k=p?s._buf:v??tr(e,s,"ssyrk-A"),B=tr(e,d,"ssyrk-C",!0),D=v??(p?V(e,k.size,"ssyrk-B",GPUBufferUsage.COPY_DST):y(e,s,"ssyrk-B",!1));let[_,L]=m==="no-transpose"?[a,t]:[t,a],[A,N]=h==="no-transpose"?[t,a]:[a,t],R=!b&&Le(k,l,_,L),M=!b&&Le(D,l,A,N);I=G(e,[K(a),K(a),K(b?0:t),fr(i),fr(n),K(l),K(l),K(u),K(+(m==="transpose")),K(+(h==="transpose")),K(Number(R)),K(Number(M)),K(o==="lower"?1:2),K(0),K(0),K(0),K(0)],"ssyrk-params");let j=E(e,S.getBindGroupLayout(0),[k,Be(e,k),D,Be(e,D),B,I]),T=x?{x:oe(e,g,"ssyrk","x"),y:oe(e,w,"ssyrk","y")}:{x:oe(e,Math.ceil(a/32),"ssyrk","x"),y:oe(e,Math.ceil(a/32),"ssyrk","y")},{commandEncoder:H,querySet:Z,passDescriptor:C}=Xe(e);p&&!v&&H.copyBufferToBuffer(k,0,D,0,k.size),$e(H,S,j,T,C);let O=qe(e,H,Z),F=p?null:me(e,H,B);X(e,H);let z=await U(O);if(p)return z!==void 0?{gpuTimeMs:z}:{};let ee=await ce(F,Float32Array);return z!==void 0?{C:ee,gpuTimeMs:z}:{C:ee}}finally{!p&&!v&&c(k),c(D),p||c(B),c(I)}}async function is(e,o,r,a,t,i,s,l,n,d,u,f,p,m="row-major"){$(e),Y(e,"ssyr2k",{A:s,B:n,C:f}),Re("uplo",o,["lower","upper"]),Re("trans",r,["no-transpose","transpose"]),Re("layout",m,["row-major","column-major"]),ur("alpha",i),ur("beta",u),xr({n:a,k:t,lda:l,ldb:d,ldc:p}),Qe("A",s,Float32Array,Q),Qe("B",n,Float32Array,Q),Qe("C",f,Float32Array,Q);let h=Nr({A:s,B:n},"C",f);if(vr({n:a,k:t}),Rr({lda:l,ldb:d,ldc:p}),a===0)return h?{}:{C:f};let[b,g]=r==="no-transpose"?[a,t]:[t,a];nr("A",s,l,"lda",{rows:b,cols:g,layout:Ie(s,m)}),nr("B",n,d,"ldb",{rows:b,cols:g,layout:Ie(n,m)}),Ir("C",f,p,"ldc",a,"n");let w=Ie(s,m)==="column-major"?Oe(r):r,x=Ie(n,m)==="column-major"?Oe(r):r,S=Ie(f,m)==="column-major";S&&(o=o==="lower"?"upper":"lower");function v(T,H,Z,C,O,F){let z=T,ee=Oe(C);return S?{transX:Oe(ee),X:O,ldX:F,transY:Oe(z),Y:H,ldY:Z}:{transX:z,X:H,ldX:Z,transY:ee,Y:O,ldY:F}}if((i===0||t===0)&&u===1)return h?{}:{C:f};let k=i===0,D=Math.ceil(a/64),B=Math.ceil(a/64),I=await Br(e,a,a),_=await P(e,I?"sgemm_large":"sgemm_small"),L=null,A=null,N=null,R=null,M=null,j=null;try{L=k&&!h?V(e,16,"ssyr2k-unread"):null,A=L??tr(e,s,"ssyr2k-A"),N=L??tr(e,n,"ssyr2k-B"),R=tr(e,f,"ssyr2k-C",!0);let T=v(w,A,l,x,N,d),H=v(x,N,d,w,A,l),Z=le=>{let[Se,ve]=le.transX==="no-transpose"?[a,t]:[t,a],[xe,ue]=le.transY==="no-transpose"?[t,a]:[a,t];return[!k&&Le(le.X,le.ldX,Se,ve),!k&&Le(le.Y,le.ldY,xe,ue)]},C=(le,Se)=>{let[ve,xe]=Z(le);return G(e,[K(a),K(a),K(k?0:t),fr(i),fr(Se),K(le.ldX),K(le.ldY),K(p),K(+(le.transX==="transpose")),K(+(le.transY==="transpose")),K(Number(ve)),K(Number(xe)),K(o==="lower"?1:2),K(0),K(0),K(0),K(0)],"ssyr2k-params")};M=C(T,u),k||(j=C(H,1));let O=(le,Se)=>E(e,_.getBindGroupLayout(0),[le.X,Be(e,le.X),le.Y,Be(e,le.Y),R,Se]),F=O(T,M),z=k?null:O(H,j),ee=I?{x:oe(e,D,"ssyr2k","x"),y:oe(e,B,"ssyr2k","y")}:{x:oe(e,Math.ceil(a/32),"ssyr2k","x"),y:oe(e,Math.ceil(a/32),"ssyr2k","y")},{commandEncoder:ae,querySet:re}=Xe(e),se=re?{timestampWrites:{querySet:re,beginningOfPassWriteIndex:0,...k&&{endOfPassWriteIndex:1}}}:void 0,ie=re?{timestampWrites:{querySet:re,endOfPassWriteIndex:1}}:void 0;$e(ae,_,F,ee,se),k||$e(ae,_,z,ee,ie);let ne=qe(e,ae,re),J=h?null:me(e,ae,R);X(e,ae);let te=await U(ne);if(h)return te!==void 0?{gpuTimeMs:te}:{};let de=await ce(J,Float32Array);return te!==void 0?{C:de,gpuTimeMs:te}:{C:de}}finally{h||c(L??[A,N],R),c(M,j)}}async function ss(e,o,r,a,t,i,s,l,n,d,u,f,p,m="row-major"){$(e),Y(e,"ssymm",{A:s,B:n,C:f}),Re("side",o,["left","right"]),Re("uplo",r,["lower","upper"]),Re("layout",m,["row-major","column-major"]),ur("alpha",i),ur("beta",u),xr({m:a,n:t,lda:l,ldb:d,ldc:p}),Qe("A",s,Float32Array,Q),Qe("B",n,Float32Array,Q),Qe("C",f,Float32Array,Q);let h=Nr({A:s,B:n},"C",f);if(vr({m:a,n:t}),a===0||t===0)return h?{}:{C:f};let b=o==="left"?a:t;Ir("A",s,l,"lda",b,o==="left"?"m":"n"),nr("B",n,d,"ldb",{rows:a,cols:t,layout:Ie(n,m)}),nr("C",f,p,"ldc",{rows:a,cols:t,layout:Ie(f,m)});let g=Ie(s,m)==="column-major"?r==="lower"?"upper":"lower":r,w=Ie(n,m)==="column-major"?"transpose":"no-transpose",x="no-transpose",[S,v]=[a,t],k=b,D=o==="left"?x:w,B=o==="left"?w:x,I=o==="right";if(Ie(f,m)==="column-major"&&([D,B]=[Oe(B),Oe(D)],I=!I,[S,v]=[v,S]),i===0&&u===1)return h?{}:{C:f};let _=i===0,L=b,A=Math.ceil(v/64),N=Math.ceil(S/64),R=await Br(e,S,v),M=await P(e,R?"sgemm_large":"sgemm_small"),j=await P(e,"symmetrize"),T=null,H=null,Z=null,C=null,O=null,F=null,z=null;try{T=_?V(e,16,"ssymm-unread"):null,T||(H=tr(e,s,"ssymm-A"),Z=tr(e,n,"ssymm-B"),O=V(e,b*L*4,"ssymm-Adense")),C=ot(e,f,"ssymm-C",u===0&&Or(f.length,S,v,p)),_||(F=G(e,[K(b),K(l),K(L),K(g==="upper"?1:0)],"ssymm-sym-params"));let ee=T??(I?Z:O),ae=I?d:L,re=T??(I?O:Z),se=I?L:d,[ie,ne]=D==="no-transpose"?[S,k]:[k,S],[J,te]=B==="no-transpose"?[k,v]:[v,k],de=!_&&Le(ee,ae,ie,ne),le=!_&&Le(re,se,J,te);z=G(e,[K(S),K(v),K(_?0:k),fr(i),fr(u),K(ae),K(se),K(p),K(+(D==="transpose")),K(+(B==="transpose")),K(Number(de)),K(Number(le)),K(0),K(0),K(0),K(0),K(0)],"ssymm-gemm-params");let Se=!_&&E(e,j.getBindGroupLayout(0),[H,O,F]),ve=E(e,M.getBindGroupLayout(0),[ee,Be(e,ee),re,Be(e,re),C,z]),xe=R?{x:oe(e,A,"ssymm","x"),y:oe(e,N,"ssymm","y")}:{x:oe(e,Math.ceil(v/32),"ssymm","x"),y:oe(e,Math.ceil(S/32),"ssymm","y")},{commandEncoder:ue,querySet:_e}=Xe(e),Te=_e?{timestampWrites:{querySet:_e,beginningOfPassWriteIndex:0}}:void 0,We=_e?{timestampWrites:{querySet:_e,endOfPassWriteIndex:1,..._&&{beginningOfPassWriteIndex:0}}}:void 0;_||$e(ue,j,Se,{x:Math.ceil(b/8),y:Math.ceil(b/8)},Te),$e(ue,M,ve,xe,We);let Fe=qe(e,ue,_e),ze=h?null:me(e,ue,C);X(e,ue);let be=await U(Fe);if(h)return be!==void 0?{gpuTimeMs:be}:{};let pe=await ce(ze,Float32Array);return be!==void 0?{C:pe,gpuTimeMs:be}:{C:pe}}finally{c(T,O,F,z),h||c(H,Z,C)}}async function ns(e,o,r,a,t,i,s,l,n,d,u,f,p="row-major"){$(e),Y(e,"strmm",{A:n,B:u}),Re("side",o,["left","right"]),Re("uplo",r,["lower","upper"]),Re("transA",a,["no-transpose","transpose"]),Re("diag",t,["unit","non-unit"]),Re("layout",p,["row-major","column-major"]),ur("alpha",l),xr({m:i,n:s,lda:d,ldb:f}),Qe("A",n,Float32Array,Q),Qe("B",u,Float32Array,Q);let m=ft({A:n,B:u},Float32Array);if(vr({m:i,n:s}),i===0||s===0)return m?{}:{B:u};let h=o==="left"?i:s;Ir("A",n,d,"lda",h,o==="left"?"m":"n"),nr("B",u,f,"ldb",{rows:i,cols:s,layout:Ie(u,p)});let b=Ie(n,p)==="column-major",g=b?r==="lower"?"upper":"lower":r,w=b?Oe(a):a,x=Ie(u,p)==="column-major",S=x?"transpose":"no-transpose",v="no-transpose",[k,D]=[i,s],B=h,I=o==="left"?v:S,_=o==="left"?S:v,L=o==="right";x&&([I,_]=[Oe(_),Oe(I)],L=!L,[k,D]=[D,k]);let A=l===0,N=h,R=Math.ceil(D/64),M=Math.ceil(k/64),j=await Br(e,k,D),T=await P(e,j?"sgemm_large":"sgemm_small"),H=await P(e,"triangularize"),Z=null,C=null,O=null,F=null,z=null,ee=null,ae=null,re=!1;try{A?Z=V(e,16,"strmm-unread"):C=tr(e,n,"strmm-A"),O=tr(e,u,"strmm-B",!0),A||(F=V(e,h*N*4,"strmm-Adense")),z=V(e,k*f*4,"strmm-out",GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST),A||(ee=G(e,[K(h),K(d),K(N),K(g==="upper"?1:0),K(+(w==="transpose")),K(+(t==="unit"))],"strmm-tri-params"));let se=Z??(L?O:F),ie=L?f:N,ne=Z??(L?F:O),J=L?N:f,te=I==="no-transpose",de=_==="no-transpose",[le,Se]=te?[k,B]:[B,k],[ve,xe]=de?[B,D]:[D,B],ue=!A&&Le(se,ie,le,Se),_e=!A&&Le(ne,J,ve,xe),Te=w==="no-transpose"==(g==="lower"),We=!L,Fe=Te!==(We?!te:!de),ze=We?Fe?1:2:Fe?3:4;ae=G(e,[K(k),K(D),K(A?0:B),fr(l),fr(0),K(ie),K(J),K(f),K(+(I==="transpose")),K(+(_==="transpose")),K(Number(ue)),K(Number(_e)),K(0),K(0),K(0),K(0),K(A?0:ze)],"strmm-gemm-params");let be=!A&&E(e,H.getBindGroupLayout(0),[C,F,ee]),pe=E(e,T.getBindGroupLayout(0),[se,Be(e,se),ne,Be(e,ne),z,ae]),Pe=j?{x:oe(e,R,"strmm","x"),y:oe(e,M,"strmm","y")}:{x:oe(e,Math.ceil(D/32),"strmm","x"),y:oe(e,Math.ceil(k/32),"strmm","y")},{commandEncoder:Me,querySet:Ve}=Xe(e);Me.copyBufferToBuffer(O,0,z,0,Math.min(O.size,z.size));let He=Ve?{timestampWrites:{querySet:Ve,beginningOfPassWriteIndex:0}}:void 0,er=Ve?{timestampWrites:{querySet:Ve,endOfPassWriteIndex:1,...A&&{beginningOfPassWriteIndex:0}}}:void 0;A||$e(Me,H,be,{x:Math.ceil(h/8),y:Math.ceil(h/8)},He),$e(Me,T,pe,Pe,er);let Ze=qe(e,Me,Ve),ke=m?null:me(e,Me,z);X(e,Me);let Ke=await U(Ze);if(m)return c(u._buf),u._buf=z,re=!0,Ke!==void 0?{gpuTimeMs:Ke}:{};let ir=await ce(ke,Float32Array);return Ke!==void 0?{B:ir,gpuTimeMs:Ke}:{B:ir}}finally{c(Z,F,ee,ae),m||c(C,O),re||c(z)}}var kr=(e,o,r,a)=>({buffer:e,off:o,rs:r,cs:a}),Qr=e=>({...e,rs:e.cs,cs:e.rs}),wr=(e,o,r)=>({...e,off:e.off+o*e.rs+r*e.cs});function ls(e,o){typeof o=="number"?e.dispatchWorkgroups(o):e.dispatchWorkgroups(o.x,o.y,o.z??1)}var us=8,Xn=2048,$n=1024;function Yn(e,o,r,a,t,i,s,l,n,d,u,f,p=0){if(p!==0&&s.cs!==1)throw new Error("strsm: an element-triangular gemm needs a row-major C.");s.cs!==1&&([t,i,s]=[Qr(i),Qr(t),Qr(s)],[l,n]=[n,l]);let m=t.cs===1,h=i.cs===1,b=m?t.rs:t.cs,g=h?i.rs:i.cs,w=Le(t.buffer,b,m?l:d,m?d:l,t.off),x=Le(i.buffer,g,h?d:n,h?n:d,i.off),S=Math.ceil(n/64),v=Math.ceil(l/64),k=r.largeWins&&Mt(l,n),D=k?r.large:r.small,B=a([{value:l,type:"u32"},{value:n,type:"u32"},{value:d,type:"u32"},{value:u,type:"f32"},{value:f,type:"f32"},{value:b,type:"u32"},{value:g,type:"u32"},{value:s.rs,type:"u32"},{value:m?0:1,type:"u32"},{value:h?0:1,type:"u32"},{value:w?1:0,type:"u32"},{value:x?1:0,type:"u32"},{value:0,type:"u32"},{value:t.off,type:"u32"},{value:i.off,type:"u32"},{value:s.off,type:"u32"},{value:p,type:"u32"}],"strsm-gemm-params");o.setPipeline(D),o.setBindGroup(0,E(e,D.getBindGroupLayout(0),[t.buffer,Be(e,t.buffer),i.buffer,Be(e,i.buffer),s.buffer,B])),o.dispatchWorkgroups(oe(e,k?S:Math.ceil(n/32),"strsm","x"),oe(e,k?v:Math.ceil(l/32),"strsm","y"))}async function ds(e,o,r,a,t,i,s,l,n,d,u,f,p="row-major"){$(e),Y(e,"strsm",{A:n,B:u}),Re("side",o,["left","right"]),Re("uplo",r,["lower","upper"]),Re("transA",a,["no-transpose","transpose"]),Re("diag",t,["unit","non-unit"]),Re("layout",p,["row-major","column-major"]),ur("alpha",l),xr({m:i,n:s,lda:d,ldb:f}),Qe("A",n,Float32Array,Q),Qe("B",u,Float32Array,Q);let m=ft({A:n,B:u},Float32Array);vr({m:i,n:s});let h=t==="unit";if(i===0||s===0)return m?{}:{B:u};let b=o==="left"?i:s;Ir("A",n,d,"lda",b,o==="left"?"m":"n"),nr("B",u,f,"ldb",{rows:i,cols:s,layout:Ie(u,p)});let g=Ie(n,p)==="column-major",w=Ie(u,p)==="column-major",x=g?r==="lower"?"upper":"lower":r,S=g?Oe(a):a,[v,k]=w?[s,i]:[i,s],D=o==="left"?s:i,B=o==="left",I=S==="no-transpose"==(x==="lower"),_=o==="left"?I:!I,L=[];for(let ie=0;ie<b;ie+=64)L.push(ie);_||L.reverse();let A=L.length,N=await P(e,"strsm_small"),R=A>us&&!m&&(Vr(u,u.length)||qr(n,b,d,x==="lower",h)),M=A>us&&!R,j=M&&b>=Xn&&D>=$n,T=M?await P(e,"strsv_invert_block"):null,H=M?await P(e,"block_transfer"):null,Z=oe(e,Math.ceil(D/4),"strsm"),C={small:await P(e,"sgemm_small"),large:await P(e,"sgemm_large"),largeWins:await zt(e)},O=null,F=null,z=null,ee=null,ae=null,re=[];function se(ie,ne){let J=G(e,ie,ne);return re.push(J),J}try{O=tr(e,n,"strsm-A"),F=tr(e,u,"strsm-B",!0),M&&(z=V(e,A*64*64*4,"strsm-Ainv")),j&&(ae=V(e,b*D*4,"strsm-Xall")),ee=V(e,(A>1?64*D:4)*4,"strsm-Xblock");let ie=w?kr(F,0,1,f):kr(F,0,f,1),ne=o==="left"?ie:Qr(ie),J=S==="transpose"?kr(O,0,1,d):kr(O,0,d,1),te=o==="left"?J:Qr(J),de=kr(ee,0,D,1),{commandEncoder:le,querySet:Se,passDescriptor:ve}=Xe(e),xe=le.beginComputePass(ve),ue=(be,pe,Pe,Me,Ve,He,er,Ze,ke=0)=>Yn(e,xe,C,se,be,pe,Pe,Me,Ve,He,er,Ze,ke),_e=(be,pe,Pe,Me,Ve)=>{let He=se([{value:Pe,type:"u32"},{value:D,type:"u32"},{value:be.off,type:"u32"},{value:be.rs,type:"u32"},{value:be.cs,type:"u32"},{value:pe.off,type:"u32"},{value:pe.rs,type:"u32"},{value:pe.cs,type:"u32"},{value:_?0:1,type:"u32"},{value:h?1:0,type:"u32"},{value:Me,type:"f32"},{value:Ve,type:"u32"},{value:0,type:"u32"}],"strsm-solve-params");xe.setPipeline(N),xe.setBindGroup(0,E(e,N.getBindGroupLayout(0),[O,F,He,ee])),xe.dispatchWorkgroups(Z)};if(l===0){let be=kr(ee,0,1,1);ue(be,be,kr(F,0,f,1),v,k,0,0,0)}else if(A===1)_e(te,ne,b,l,0);else{if(l!==1){let be=kr(ee,0,1,1);ue(be,be,kr(F,0,f,1),v,k,0,0,l)}if(M){let be=se([{value:b,type:"u32"},{value:d,type:"u32"},{value:S==="transpose"?1:0,type:"u32"},{value:x==="upper"?1:0,type:"u32"},{value:h?1:0,type:"u32"}],"strsm-invert-params");if(xe.setPipeline(T),xe.setBindGroup(0,E(e,T.getBindGroupLayout(0),[O,z,be])),xe.dispatchWorkgroups(A),j){let pe=kr(ae,0,D,1),Pe=He=>{let er=He*64,Ze=Math.min(64,b-er),ke=He*64*64,Ke=o==="left"?kr(z,ke,1,64):kr(z,ke,64,1);ue(Ke,wr(ne,er,0),wr(pe,er,0),Ze,D,Ze,1,0,_?5:6)},Me=(He,er)=>{if(er-He===1)return Pe(He);let Ze=He+Math.floor((er-He)/2),ke=He*64,Ke=Ze*64,ir=Math.min(er*64,b);_?(Me(He,Ze),ue(wr(te,Ke,ke),wr(pe,ke,0),wr(ne,Ke,0),ir-Ke,D,Ke-ke,-1,1),Me(Ze,er)):(Me(Ze,er),ue(wr(te,ke,Ke),wr(pe,Ke,0),wr(ne,ke,0),Ke-ke,D,ir-Ke,-1,1),Me(He,Ze))};Me(0,A);let Ve=se([{value:0,type:"u32"},{value:b,type:"u32"},{value:0,type:"u32"},{value:D,type:"u32"},{value:f,type:"u32"},{value:w?1:0,type:"u32"},{value:B?1:0,type:"u32"},{value:0,type:"u32"}],"strsm-copy-params");xe.setPipeline(H),xe.setBindGroup(0,E(e,H.getBindGroupLayout(0),[ae,F,Ve])),ls(xe,Ur(e,"strsm",b,D))}else for(let pe of L){let Pe=Math.min(pe+64,b),Me=Pe-pe,He=pe/64*64*64,er=o==="left"?kr(z,He,1,64):kr(z,He,64,1);ue(er,wr(ne,pe,0),de,Me,D,Me,1,0,_?5:6);let Ze=se([{value:pe,type:"u32"},{value:Me,type:"u32"},{value:0,type:"u32"},{value:D,type:"u32"},{value:f,type:"u32"},{value:w?1:0,type:"u32"},{value:B?1:0,type:"u32"},{value:0,type:"u32"}],"strsm-scatter-params");xe.setPipeline(H),xe.setBindGroup(0,E(e,H.getBindGroupLayout(0),[ee,F,Ze])),ls(xe,Ur(e,"strsm",Me,D));let ke=_?Pe:0,Ke=_?b:pe;ke>=Ke||ue(wr(te,ke,pe),de,wr(ne,ke,0),Ke-ke,D,Me,-1,1)}}else for(let be of L){let pe=Math.min(be+64,b),Pe=pe-be;_e(wr(te,be,be),wr(ne,be,0),Pe,1,D);let Me=_?pe:0,Ve=_?b:be;Me>=Ve||ue(wr(te,Me,be),de,wr(ne,Me,0),Ve-Me,D,Pe,-1,1)}}xe.end();let Te=qe(e,le,Se),We=m?null:me(e,le,F);X(e,le);let Fe=await U(Te);if(m)return Fe!==void 0?{gpuTimeMs:Fe}:{};let ze=await ce(We,Float32Array);return Fe!==void 0?{B:ze,gpuTimeMs:Fe}:{B:ze}}finally{m||c(O,F),c(ee,ae,z,re)}}return gs(Jn);})();
