var wgblas=(()=>{var Gi=Object.create;var st=Object.defineProperty;var Ni=Object.getOwnPropertyDescriptor;var Pi=Object.getOwnPropertyNames;var Ii=Object.getPrototypeOf,Mi=Object.prototype.hasOwnProperty;var it=(r=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(r,{get:(o,e)=>(typeof require<"u"?require:o)[e]}):r)(function(r){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+r+'" is not supported')});var lr=(r,o,e)=>()=>{if(e)throw e[0];try{return r&&(o=r(r=0)),o}catch(a){throw e=[a],a}};var Kt=(r,o)=>{for(var e in o)st(r,e,{get:o[e],enumerable:!0})},zt=(r,o,e,a)=>{if(o&&typeof o=="object"||typeof o=="function")for(let t of Pi(o))!Mi.call(r,t)&&t!==e&&st(r,t,{get:()=>o[t],enumerable:!(a=Ni(o,t))||a.enumerable});return r};var nt=(r,o,e)=>(e=r!=null?Gi(Ii(r)):{},zt(o||!r||!r.__esModule?st(e,"default",{value:r,enumerable:!0}):e,r)),Ri=r=>zt(st({},"__esModule",{value:!0}),r);var po,mo=lr(()=>{po=`// sscal: x = alpha * x

@group(0) @binding(0) var<storage, read_write> x: array<f32>;

struct Params {
  n:     u32,
  alpha: f32,
  x_inc: u32,
}

@group(0) @binding(1) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups) num_wg: vec3u,
) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    x[id * params.x_inc] = params.alpha * x[id * params.x_inc];
  }
}
`});var wo,co=lr(()=>{wo=`// cscal: x := alpha * x, complex. x is one interleaved f32 array
// (re0, im0, re1, im1, ...), matching Complex32Array/GpuVector's storage
// (and cuBLAS's cuComplex / stdlib's Complex64Array) \u2014 no repacking needed
// between JS and GPU.
//   (alphaRe + i*alphaIm)(re + i*im) = (alphaRe*re - alphaIm*im) + i*(alphaRe*im + alphaIm*re)

@group(0) @binding(0) var<storage, read_write> x: array<f32>;

struct Params {
  n:       u32,
  alphaRe: f32,
  alphaIm: f32,
  x_inc:   u32,
}

@group(0) @binding(1) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups) num_wg: vec3u,
) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let base = 2u * id * params.x_inc;
    // Both new parts need both old parts, so capture them before either write.
    let re = x[base];
    let im = x[base + 1u];
    x[base]      = params.alphaRe * re - params.alphaIm * im;
    x[base + 1u] = params.alphaRe * im + params.alphaIm * re;
  }
}
`});var go,ho=lr(()=>{go=`// sswap: x <-> y

@group(0) @binding(0) var<storage, read_write> x: array<f32>;
@group(0) @binding(1) var<storage, read_write> y: array<f32>;

struct Params {
  n:     u32,
  x_inc: u32,
  y_inc: u32,
}

@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups) num_wg: vec3u,
) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let temp = x[id * params.x_inc];
    x[id * params.x_inc] = y[id * params.y_inc];
    y[id * params.y_inc] = temp;
  }
}
`});var yo,bo=lr(()=>{yo=`// dswap: x <-> y, double-double (Dekker) f64 emulation of sswap. A swap is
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
  n:     u32,
  x_inc: u32,
  y_inc: u32,
}

@group(0) @binding(4) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups) num_wg: vec3u,
) {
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
}
`});var vo,xo=lr(()=>{vo=`// saxpy: y = alpha * x + y

@group(0) @binding(0) var<storage, read>       x: array<f32>;
@group(0) @binding(1) var<storage, read_write> y: array<f32>;

struct Params {
  n:     u32,
  alpha: f32,
  x_inc: u32,
  y_inc: u32,
}

@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups) num_wg: vec3u,
) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    y[id * params.y_inc] = params.alpha * x[id * params.x_inc] + y[id * params.y_inc];
  }
}
`});var Bo,ko=lr(()=>{Bo=`// scopy: y = x

@group(0) @binding(0) var<storage, read>       x: array<f32>;
@group(0) @binding(1) var<storage, read_write> y: array<f32>;

struct Params {
  n:     u32,
  x_inc: u32,
  y_inc: u32,
}

@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups) num_wg: vec3u,
) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    y[id * params.y_inc] = x[id * params.x_inc];
  }
}
`});var Ao,_o=lr(()=>{Ao=`// dcopy: y = x, double-double (Dekker) f64 emulation of scopy. A copy is
// pure data movement \u2014 hi and lo are transferred verbatim, with no
// arithmetic at all \u2014 so (unlike dscal/daxpy/ddot) this needs no
// ddMulProtected/ddAddProtected renormalizing barrier, and so no
// ragged-tail-with-barrier split; a plain grid-stride loop is safe, same
// shape as scopy.wgsl itself.

@group(0) @binding(0) var<storage, read>       xHi: array<f32>;
@group(0) @binding(1) var<storage, read>       xLo: array<f32>;
@group(0) @binding(2) var<storage, read_write> yHi: array<f32>;
@group(0) @binding(3) var<storage, read_write> yLo: array<f32>;

struct Params {
  n:     u32,
  x_inc: u32,
  y_inc: u32,
}

@group(0) @binding(4) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups) num_wg: vec3u,
) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let ix = id * params.x_inc;
    let iy = id * params.y_inc;
    yHi[iy] = xHi[ix];
    yLo[iy] = xLo[ix];
  }
}
`});var Lo,So=lr(()=>{Lo=`// sdot: result = sum(x[i] * y[i])
// pass 1 dispatches exactly 2 * WGS workgroups; pass 2 uses reduction/sum.wgsl.

@group(0) @binding(0) var<storage, read>       x:        array<f32>;
@group(0) @binding(1) var<storage, read>       y:        array<f32>;
@group(0) @binding(2) var<storage, read_write> partials: array<f32>;
@group(0) @binding(3) var<uniform>             params:   Params;

struct Params {
  n:     u32,
  x_inc: u32,
  y_inc: u32,
}

const WGS: u32 = 64;

var<workgroup> tile: array<f32, 64>;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid:    vec3u,
  @builtin(local_invocation_id)  lid:    vec3u,
  @builtin(workgroup_id)         wgid:   vec3u,
  @builtin(num_workgroups)       num_wg: vec3u,
) {
  var acc0: f32 = 0.0;
  var acc1: f32 = 0.0;
  var acc2: f32 = 0.0;
  var acc3: f32 = 0.0;

  let stride   = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);

  for (var id = gid.x; id < n4_floor; id += 4u * stride) {
    acc0 += x[ id                * params.x_inc] * y[ id                * params.y_inc];
    acc1 += x[(id +      stride) * params.x_inc] * y[(id +      stride) * params.y_inc];
    acc2 += x[(id + 2u * stride) * params.x_inc] * y[(id + 2u * stride) * params.y_inc];
    acc3 += x[(id + 3u * stride) * params.x_inc] * y[(id + 3u * stride) * params.y_inc];
  }
  for (var id = n4_floor + gid.x; id < params.n; id += stride) {
    acc0 += x[id * params.x_inc] * y[id * params.y_inc];
  }

  tile[lid.x] = acc0 + acc1 + acc2 + acc3;
  workgroupBarrier();

  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (lid.x < s) { tile[lid.x] += tile[lid.x + s]; }
    workgroupBarrier();
  }

  if (lid.x == 0u) { partials[wgid.x] = tile[0]; }
}
`});var Dt,Do=lr(()=>{Dt=`// sum reduction: collapses 2*WGS partials into one scalar.
// dispatch: 1 workgroup of WGS threads.
// partials must have exactly 2*WGS entries.

@group(0) @binding(0) var<storage, read>       partials: array<f32>;
@group(0) @binding(1) var<storage, read_write> result:   array<f32>;

const WGS: u32 = 64;

var<workgroup> tile: array<f32, 64>;

@compute @workgroup_size(64)
fn reduce(
  @builtin(local_invocation_id) lid: vec3u,
) {
  let i = lid.x;
  tile[i] = partials[i] + partials[i + WGS];
  workgroupBarrier();

  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (i < s) { tile[i] += tile[i + s]; }
    workgroupBarrier();
  }

  if (i == 0u) { result[0] = tile[0]; }
}
`});var Go,Eo=lr(()=>{Go=`// sasum: result = sum(|x[i]|)
// pass 1 dispatches exactly 2 * WGS workgroups; pass 2 uses reduction/abssum.wgsl.

@group(0) @binding(0) var<storage, read>       x:        array<f32>;
@group(0) @binding(1) var<storage, read_write> partials: array<f32>;
@group(0) @binding(2) var<uniform>             params:   Params;

struct Params {
  n:     u32,
  x_inc: u32,
}

const WGS: u32 = 64;

var<workgroup> tile: array<f32, 64>;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid:    vec3u,
  @builtin(local_invocation_id)  lid:    vec3u,
  @builtin(workgroup_id)         wgid:   vec3u,
  @builtin(num_workgroups)       num_wg: vec3u,
) {
  var acc0: f32 = 0.0;
  var acc1: f32 = 0.0;
  var acc2: f32 = 0.0;
  var acc3: f32 = 0.0;

  let stride   = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);

  for (var id = gid.x; id < n4_floor; id += 4u * stride) {
    acc0 += abs(x[ id                * params.x_inc]);
    acc1 += abs(x[(id +      stride) * params.x_inc]);
    acc2 += abs(x[(id + 2u * stride) * params.x_inc]);
    acc3 += abs(x[(id + 3u * stride) * params.x_inc]);
  }
  for (var id = n4_floor + gid.x; id < params.n; id += stride) {
    acc0 += abs(x[id * params.x_inc]);
  }

  tile[lid.x] = acc0 + acc1 + acc2 + acc3;
  workgroupBarrier();

  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (lid.x < s) { tile[lid.x] += tile[lid.x + s]; }
    workgroupBarrier();
  }

  if (lid.x == 0u) { partials[wgid.x] = tile[0]; }
}
`});var Po,No=lr(()=>{Po=`// snrm2: result = sqrt(sum(x[i] * x[i])), overflow- and underflow-safe via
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

@group(0) @binding(0) var<storage, read>       x:        array<f32>;
@group(0) @binding(1) var<storage, read_write> partials: array<f32>; // 3 per workgroup: big, medium, small
@group(0) @binding(2) var<uniform>             params:   Params;

struct Params {
  n:     u32,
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
  return s + vec3f(
    select(0.0, yb * yb, big),
    select(ax * ax, 0.0, big || sml),
    select(0.0, ys * ys, sml),
  );
}

var<workgroup> tile: array<vec3f, 64>;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid:    vec3u,
  @builtin(local_invocation_id)  lid:    vec3u,
  @builtin(workgroup_id)         wgid:   vec3u,
  @builtin(num_workgroups)       num_wg: vec3u,
) {
  var acc0 = vec3f(0.0);
  var acc1 = vec3f(0.0);
  var acc2 = vec3f(0.0);
  var acc3 = vec3f(0.0);

  let stride   = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);

  for (var id = gid.x; id < n4_floor; id += 4u * stride) {
    acc0 = accum(acc0, x[ id                * params.x_inc]);
    acc1 = accum(acc1, x[(id +      stride) * params.x_inc]);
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
    partials[3u * wgid.x]      = tile[0].x;
    partials[3u * wgid.x + 1u] = tile[0].y;
    partials[3u * wgid.x + 2u] = tile[0].z;
  }
}
`});var Mo,Io=lr(()=>{Mo=`// scaledSum reduction: collapses snrm2.wgsl's 2*WGS (big, medium, small)
// partials into the final norm. The partials merge by plain addition (their
// scales are fixed powers of two \u2014 see snrm2.wgsl), then the three sums are
// combined exactly as LAPACK 3.10's snrm2 does: big dominates if present
// (medium folded in at big's scale); otherwise small and medium meet
// through their square roots, so neither has to be rescaled into the
// other's range; otherwise it's medium alone.
// dispatch: 1 workgroup of WGS threads.
// partials must hold exactly 3 * 2*WGS entries.

@group(0) @binding(0) var<storage, read>       partials: array<f32>;
@group(0) @binding(1) var<storage, read_write> result:   array<f32>;

const WGS: u32 = 64;

const SSML: f32 = 0x1p75f;  // must match snrm2.wgsl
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
  if (ev == 255) { return v; }
  let en = ev + e;
  if (ev == 0 || en <= 0) { return bitcast<f32>(sign); }
  if (en >= 255) { return bitcast<f32>(sign | 0x7f800000u); }
  return bitcast<f32>((bits & 0x807fffffu) | (u32(en) << 23u));
}

fn partial(i: u32) -> vec3f {
  return vec3f(partials[3u * i], partials[3u * i + 1u], partials[3u * i + 2u]);
}

var<workgroup> tile: array<vec3f, 64>;

@compute @workgroup_size(64)
fn reduce_scaled(
  @builtin(local_invocation_id) lid: vec3u,
) {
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
      if (medLive) { abig = abig + ldexpBits(amed, SBIG_SQ_EXP); }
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
}
`});var To,Ro=lr(()=>{To=`// isamax: returns index of element with largest absolute value
// pass 1 dispatches exactly 2 * WGS workgroups; pass 2 uses reduction/argmax.wgsl.

@group(0) @binding(0) var<storage, read>       x:            array<f32>;
@group(0) @binding(1) var<storage, read_write> partials_val: array<f32>;
@group(0) @binding(2) var<storage, read_write> partials_idx: array<u32>;
@group(0) @binding(3) var<uniform>             params:       Params;

struct Params {
  n:     u32,
  x_inc: u32,
}

const WGS: u32 = 64;

var<workgroup> tile_val: array<f32, 64>;
var<workgroup> tile_idx: array<u32, 64>;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid:    vec3u,
  @builtin(local_invocation_id)  lid:    vec3u,
  @builtin(workgroup_id)         wgid:   vec3u,
  @builtin(num_workgroups)       num_wg: vec3u,
) {
  // -1.0 is a safe sentinel: any |x[i]| >= 0 beats it,
  // so workgroups with no elements lose gracefully in the epilogue.
  var best_val0: f32 = -1.0; var best_idx0: u32 = 0u;
  var best_val1: f32 = -1.0; var best_idx1: u32 = 0u;
  var best_val2: f32 = -1.0; var best_idx2: u32 = 0u;
  var best_val3: f32 = -1.0; var best_idx3: u32 = 0u;

  let stride   = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);

  for (var id = gid.x; id < n4_floor; id += 4u * stride) {
    let v0 = abs(x[ id                * params.x_inc]);
    let v1 = abs(x[(id +      stride) * params.x_inc]);
    let v2 = abs(x[(id + 2u * stride) * params.x_inc]);
    let v3 = abs(x[(id + 3u * stride) * params.x_inc]);
    if (v0 > best_val0) { best_val0 = v0; best_idx0 = id; }
    if (v1 > best_val1) { best_val1 = v1; best_idx1 = id +      stride; }
    if (v2 > best_val2) { best_val2 = v2; best_idx2 = id + 2u * stride; }
    if (v3 > best_val3) { best_val3 = v3; best_idx3 = id + 3u * stride; }
  }
  for (var id = n4_floor + gid.x; id < params.n; id += stride) {
    let v = abs(x[id * params.x_inc]);
    if (v > best_val0) { best_val0 = v; best_idx0 = id; }
  }

  // merge 4 independent lanes; prefer lower index on tie (first occurrence wins)
  if (best_val1 > best_val0 || (best_val1 == best_val0 && best_idx1 < best_idx0)) {
    best_val0 = best_val1; best_idx0 = best_idx1;
  }
  if (best_val2 > best_val0 || (best_val2 == best_val0 && best_idx2 < best_idx0)) {
    best_val0 = best_val2; best_idx0 = best_idx2;
  }
  if (best_val3 > best_val0 || (best_val3 == best_val0 && best_idx3 < best_idx0)) {
    best_val0 = best_val3; best_idx0 = best_idx3;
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
}
`});var Ho,jo=lr(()=>{Ho=`// amax reduction: collapses 2*WGS (value, index) pairs into one index.
// dispatch: 1 workgroup of WGS threads.
// partials_val and partials_idx must have exactly 2*WGS entries.

@group(0) @binding(0) var<storage, read>       partials_val: array<f32>;
@group(0) @binding(1) var<storage, read>       partials_idx: array<u32>;
@group(0) @binding(2) var<storage, read_write> result:       array<u32>;

const WGS: u32 = 64;

var<workgroup> tile_val: array<f32, 64>;
var<workgroup> tile_idx: array<u32, 64>;

@compute @workgroup_size(64)
fn reduce(
  @builtin(local_invocation_id) lid: vec3u,
) {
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

  if (i == 0u) { result[0] = tile_idx[0]; }
}
`});var fe,Co=lr(()=>{fe=`// Double-double arithmetic via Dekker's algorithm \u2014 an alternative to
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
`});var pt,Fo=lr(()=>{pt=`// Requires f64/dekker.wgsl concatenated first for the DD struct.

// |a| for a double-double pair. Negation is exact (no rounding), so this is
// just a sign flip on both components \u2014 hi alone determines the pair's sign.
fn ddAbs(a: DD) -> DD {
  if (a.hi < 0.0) {
    return DD(-a.hi, -a.lo);
  }
  return a;
}
`});var pe,Oo=lr(()=>{pe=`// Requires f64/dekker.wgsl concatenated first for the DD struct.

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
`});var qo,Wo=lr(()=>{qo=`// dasum: sum(|x[i]|), double-double (Dekker). Same ILP=4 shape as sasum.wgsl;
// see f64/utils/add.wgsl for ddAddProtected and why plain ddAdd isn't safe.
// GpuVector input isn't pre-abs'd, so ddAbs() (f64/utils/abs.wgsl) applies
// unconditionally below.

@group(0) @binding(0) var<storage, read>       xHi:        array<f32>;
@group(0) @binding(1) var<storage, read>       xLo:        array<f32>;
@group(0) @binding(2) var<storage, read_write> partialsHi: array<f32>;
@group(0) @binding(3) var<storage, read_write> partialsLo: array<f32>;
@group(0) @binding(4) var<uniform>             params:     Params;

struct Params {
  n:     u32,
  x_inc: u32,
}

const WGS: u32 = 64;

var<workgroup> tile: array<DD, 64>;

@compute @workgroup_size(64)
fn dasum_main(
  @builtin(global_invocation_id) gid:    vec3u,
  @builtin(local_invocation_id)  lid:    vec3u,
  @builtin(workgroup_id)         wgid:   vec3u,
  @builtin(num_workgroups)       num_wg: vec3u,
) {
  var acc0 = DD(0.0, 0.0);
  var acc1 = DD(0.0, 0.0);
  var acc2 = DD(0.0, 0.0);
  var acc3 = DD(0.0, 0.0);

  let stride   = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);

  // Same trip count for every thread, but driven by a counter, not \`id\`
  // itself (ddAddProtected's barrier needs a provably-uniform loop bound).
  let mainIters = n4_floor / (4u * stride);
  for (var iter = 0u; iter < mainIters; iter++) {
    let id =  gid.x + iter * 4u * stride;
    let i0 =  id                * params.x_inc;
    let i1 = (id +      stride) * params.x_inc;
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
    let id    = n4_floor + gid.x + iter * stride;
    let valid = id < params.n;
    let i     = select(0u, id * params.x_inc, valid);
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
    if (lid.x < s) { tile[lid.x] = combined; }
    workgroupBarrier();
  }

  if (lid.x == 0u) {
    partialsHi[wgid.x] = tile[0].hi;
    partialsLo[wgid.x] = tile[0].lo;
  }
}
`});var Et,Ko=lr(()=>{Et=`// sum reduction (f64, double-double): collapses 2*WGS partial (hi, lo) pairs
// into one, using ddAddProtected instead of plain f32 \`+\` (see
// reduction/sum.wgsl for the f32 original this mirrors).
// dispatch: 1 workgroup of WGS threads. partialsHi/partialsLo must have
// exactly 2*WGS entries each. Concatenated after f64/dekker.wgsl (DD struct)
// and f64/utils/add.wgsl (ddAddProtected \u2014 see it for why plain ddAdd isn't safe).

@group(0) @binding(0) var<storage, read>       partialsHi: array<f32>;
@group(0) @binding(1) var<storage, read>       partialsLo: array<f32>;
@group(0) @binding(2) var<storage, read_write> resultHi:   array<f32, 1>;
@group(0) @binding(3) var<storage, read_write> resultLo:   array<f32, 1>;

const WGS: u32 = 64;

var<workgroup> tile: array<DD, 64>;

@compute @workgroup_size(64)
fn reduce_f64(
  @builtin(local_invocation_id) lid: vec3u,
) {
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
    if (i < s) { tile[i] = combined; }
    workgroupBarrier();
  }

  if (i == 0u) {
    resultHi[0] = tile[0].hi;
    resultLo[0] = tile[0].lo;
  }
}
`});var we,zo=lr(()=>{we=`// Requires f64/dekker.wgsl concatenated first for the DD struct, and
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
`});var Oe,Vo=lr(()=>{Oe=`// Requires f64/dekker.wgsl concatenated first for the DD struct.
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
`});var Zo,Uo=lr(()=>{Zo=`// ddot: sum(x[i] * y[i]), double-double (Dekker). Same ILP=4 shape as
// dasum.wgsl, which this mirrors closely \u2014 the only structural difference is
// a second input vector and a product where dasum takes an absolute value.
//
// See f64/utils/add.wgsl for ddAddProtected and why plain ddAdd isn't safe,
// and f64/utils/multiply.wgsl for ddMulProtected. The multiply itself
// (twoProdBit) needs no barrier; only its final renormalisation does, which
// is why each element costs two protected ops here against dasum's one.

@group(0) @binding(0) var<storage, read>       xHi:        array<f32>;
@group(0) @binding(1) var<storage, read>       xLo:        array<f32>;
@group(0) @binding(2) var<storage, read>       yHi:        array<f32>;
@group(0) @binding(3) var<storage, read>       yLo:        array<f32>;
@group(0) @binding(4) var<storage, read_write> partialsHi: array<f32>;
@group(0) @binding(5) var<storage, read_write> partialsLo: array<f32>;
@group(0) @binding(6) var<uniform>             params:     Params;

struct Params {
  n:     u32,
  x_inc: u32,
  y_inc: u32,
}

const WGS: u32 = 64;

var<workgroup> tile: array<DD, 64>;

@compute @workgroup_size(64)
fn ddot_main(
  @builtin(global_invocation_id) gid:    vec3u,
  @builtin(local_invocation_id)  lid:    vec3u,
  @builtin(workgroup_id)         wgid:   vec3u,
  @builtin(num_workgroups)       num_wg: vec3u,
) {
  var acc0 = DD(0.0, 0.0);
  var acc1 = DD(0.0, 0.0);
  var acc2 = DD(0.0, 0.0);
  var acc3 = DD(0.0, 0.0);

  let stride   = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);

  // Same trip count for every thread, but driven by a counter, not \`id\`
  // itself (the protected ops' barriers need a provably-uniform loop bound).
  let mainIters = n4_floor / (4u * stride);
  for (var iter = 0u; iter < mainIters; iter++) {
    let id =  gid.x + iter * 4u * stride;
    let d0 =  id;
    let d1 =  id +      stride;
    let d2 =  id + 2u * stride;
    let d3 =  id + 3u * stride;

    let p0 = ddMulProtected(DD(xHi[d0 * params.x_inc], xLo[d0 * params.x_inc]),
                            DD(yHi[d0 * params.y_inc], yLo[d0 * params.y_inc]), lid.x);
    let p1 = ddMulProtected(DD(xHi[d1 * params.x_inc], xLo[d1 * params.x_inc]),
                            DD(yHi[d1 * params.y_inc], yLo[d1 * params.y_inc]), lid.x);
    let p2 = ddMulProtected(DD(xHi[d2 * params.x_inc], xLo[d2 * params.x_inc]),
                            DD(yHi[d2 * params.y_inc], yLo[d2 * params.y_inc]), lid.x);
    let p3 = ddMulProtected(DD(xHi[d3 * params.x_inc], xLo[d3 * params.x_inc]),
                            DD(yHi[d3 * params.y_inc], yLo[d3 * params.y_inc]), lid.x);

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
    let id    = n4_floor + gid.x + iter * stride;
    let valid = id < params.n;
    let ix    = select(0u, id * params.x_inc, valid);
    let iy    = select(0u, id * params.y_inc, valid);
    let prod  = ddMulProtected(DD(xHi[ix], xLo[ix]), DD(yHi[iy], yLo[iy]), lid.x);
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
    if (lid.x < s) { tile[lid.x] = combined; }
    workgroupBarrier();
  }

  if (lid.x == 0u) {
    partialsHi[wgid.x] = tile[0].hi;
    partialsLo[wgid.x] = tile[0].lo;
  }
}
`});var $o,Xo=lr(()=>{$o=`// dscal: x := alpha * x, double-double (Dekker) f64 emulation of sscal.
// alpha and x are each an f32 (hi, lo) pair. See f64/utils/multiply.wgsl for
// ddMulProtected and why plain ddMulRaw isn't safe without a renormalizing
// barrier \u2014 that barrier needs a provably uniform loop trip count across
// every thread in the workgroup, so (like dasum.wgsl's reduction loop) this
// splits into a uniform main pass plus a ragged, select-masked tail rather
// than a plain \`id < params.n\` grid-stride loop.

@group(0) @binding(0) var<storage, read_write> xHi: array<f32>;
@group(0) @binding(1) var<storage, read_write> xLo: array<f32>;
@group(0) @binding(2) var<uniform> params: Params;

struct Params {
  n:       u32,
  alphaHi: f32,
  alphaLo: f32,
  x_inc:   u32,
}

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn dscal_main(
  @builtin(global_invocation_id) gid:    vec3u,
  @builtin(local_invocation_id)  lid:    vec3u,
  @builtin(workgroup_id)         wgid:   vec3u,
  @builtin(num_workgroups)       num_wg: vec3u,
) {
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
`});var Jo,Yo=lr(()=>{Jo=`// daxpy: y := alpha * x + y, double-double (Dekker) f64 emulation of saxpy.
// Each element costs one ddMulProtected (alpha*x[i]) then one ddAddProtected
// (+ y[i]) \u2014 the same two-protected-op shape ddot spends per term, applied
// straight to the output instead of folded into a reduction. See dscal.wgsl
// for why this is a uniform main pass plus a ragged, select-masked tail
// rather than a plain \`id < params.n\` grid-stride loop.

@group(0) @binding(0) var<storage, read>       xHi: array<f32>;
@group(0) @binding(1) var<storage, read>       xLo: array<f32>;
@group(0) @binding(2) var<storage, read_write> yHi: array<f32>;
@group(0) @binding(3) var<storage, read_write> yLo: array<f32>;
@group(0) @binding(4) var<uniform> params: Params;

struct Params {
  n:       u32,
  alphaHi: f32,
  alphaLo: f32,
  x_inc:   u32,
  y_inc:   u32,
}

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn daxpy_main(
  @builtin(global_invocation_id) gid:    vec3u,
  @builtin(local_invocation_id)  lid:    vec3u,
  @builtin(workgroup_id)         wgid:   vec3u,
  @builtin(num_workgroups)       num_wg: vec3u,
) {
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
`});var Gt,Qo=lr(()=>{Gt=`// Requires f64/dekker.wgsl concatenated first for the DD struct.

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
`});var ea,ra=lr(()=>{ea=`// Requires f64/dekker.wgsl concatenated first for the DD struct.

// a == b for double-double pairs \u2014 exact field equality, no rounding
// involved, so (like ddGreater) this needs no protection.
fn ddEqual(a: DD, b: DD) -> bool {
  return a.hi == b.hi && a.lo == b.lo;
}
`});var oa,ta=lr(()=>{oa=`// idamax: returns index of element with largest absolute value (f64, double-double)
// pass 1 dispatches exactly 2 * WGS workgroups; pass 2 uses reduction/argmaxF64.wgsl.
// Concatenated after f64/dekker.wgsl (DD struct), f64/utils/abs.wgsl (ddAbs),
// f64/utils/greater.wgsl (ddGreater), and f64/utils/equal.wgsl (ddEqual).

@group(0) @binding(0) var<storage, read>       xHi:            array<f32>;
@group(0) @binding(1) var<storage, read>       xLo:            array<f32>;
@group(0) @binding(2) var<storage, read_write> partialsValHi:  array<f32>;
@group(0) @binding(3) var<storage, read_write> partialsValLo:  array<f32>;
@group(0) @binding(4) var<storage, read_write> partialsIdx:    array<u32>;
@group(0) @binding(5) var<uniform>             params:         Params;

struct Params {
  n:     u32,
  x_inc: u32,
}

const WGS: u32 = 64;

var<workgroup> tile_val: array<DD, 64>;
var<workgroup> tile_idx: array<u32, 64>;

@compute @workgroup_size(64)
fn idamax_main(
  @builtin(global_invocation_id) gid:    vec3u,
  @builtin(local_invocation_id)  lid:    vec3u,
  @builtin(workgroup_id)         wgid:   vec3u,
  @builtin(num_workgroups)       num_wg: vec3u,
) {
  // DD(-1.0, 0.0) is a safe sentinel: any |x[i]| >= 0 beats it,
  // so workgroups with no elements lose gracefully in the epilogue.
  var best_val0 = DD(-1.0, 0.0); var best_idx0: u32 = 0u;
  var best_val1 = DD(-1.0, 0.0); var best_idx1: u32 = 0u;
  var best_val2 = DD(-1.0, 0.0); var best_idx2: u32 = 0u;
  var best_val3 = DD(-1.0, 0.0); var best_idx3: u32 = 0u;

  let stride   = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);

  for (var id = gid.x; id < n4_floor; id += 4u * stride) {
    let i0 =  id                * params.x_inc;
    let i1 = (id +      stride) * params.x_inc;
    let i2 = (id + 2u * stride) * params.x_inc;
    let i3 = (id + 3u * stride) * params.x_inc;
    let v0 = ddAbs(DD(xHi[i0], xLo[i0]));
    let v1 = ddAbs(DD(xHi[i1], xLo[i1]));
    let v2 = ddAbs(DD(xHi[i2], xLo[i2]));
    let v3 = ddAbs(DD(xHi[i3], xLo[i3]));
    if (ddGreater(v0, best_val0)) { best_val0 = v0; best_idx0 = id; }
    if (ddGreater(v1, best_val1)) { best_val1 = v1; best_idx1 = id +      stride; }
    if (ddGreater(v2, best_val2)) { best_val2 = v2; best_idx2 = id + 2u * stride; }
    if (ddGreater(v3, best_val3)) { best_val3 = v3; best_idx3 = id + 3u * stride; }
  }
  for (var id = n4_floor + gid.x; id < params.n; id += stride) {
    let i = id * params.x_inc;
    let v = ddAbs(DD(xHi[i], xLo[i]));
    if (ddGreater(v, best_val0)) { best_val0 = v; best_idx0 = id; }
  }

  // merge 4 independent lanes; prefer lower index on tie (first occurrence wins)
  if (ddGreater(best_val1, best_val0) ||
      (ddEqual(best_val1, best_val0) && best_idx1 < best_idx0)) {
    best_val0 = best_val1; best_idx0 = best_idx1;
  }
  if (ddGreater(best_val2, best_val0) ||
      (ddEqual(best_val2, best_val0) && best_idx2 < best_idx0)) {
    best_val0 = best_val2; best_idx0 = best_idx2;
  }
  if (ddGreater(best_val3, best_val0) ||
      (ddEqual(best_val3, best_val0) && best_idx3 < best_idx0)) {
    best_val0 = best_val3; best_idx0 = best_idx3;
  }

  tile_val[lid.x] = best_val0;
  tile_idx[lid.x] = best_idx0;
  workgroupBarrier();

  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    if (lid.x < s) {
      let a_val = tile_val[lid.x];
      let b_val = tile_val[lid.x + s];
      if (ddGreater(b_val, a_val) ||
          (ddEqual(b_val, a_val) && tile_idx[lid.x + s] < tile_idx[lid.x])) {
        tile_val[lid.x] = b_val;
        tile_idx[lid.x] = tile_idx[lid.x + s];
      }
    }
    workgroupBarrier();
  }

  if (lid.x == 0u) {
    partialsValHi[wgid.x] = tile_val[0].hi;
    partialsValLo[wgid.x] = tile_val[0].lo;
    partialsIdx[wgid.x]   = tile_idx[0];
  }
}
`});var sa,aa=lr(()=>{sa=`// amax reduction (f64, double-double): collapses 2*WGS (value, index) pairs
// into one index, using ddGreater/ddEqual instead of plain f32 \`>\`/\`==\` (see
// reduction/argmax.wgsl for the f32 original this mirrors).
// dispatch: 1 workgroup of WGS threads. partialsValHi/partialsValLo/
// partialsIdx must have exactly 2*WGS entries each. Concatenated after
// f64/dekker.wgsl (DD struct), f64/utils/greater.wgsl (ddGreater), and
// f64/utils/equal.wgsl (ddEqual).

@group(0) @binding(0) var<storage, read>       partialsValHi: array<f32>;
@group(0) @binding(1) var<storage, read>       partialsValLo: array<f32>;
@group(0) @binding(2) var<storage, read>       partialsIdx:   array<u32>;
@group(0) @binding(3) var<storage, read_write> result:        array<u32>;

const WGS: u32 = 64;

var<workgroup> tile_val: array<DD, 64>;
var<workgroup> tile_idx: array<u32, 64>;

@compute @workgroup_size(64)
fn reduce_f64(
  @builtin(local_invocation_id) lid: vec3u,
) {
  let i = lid.x;
  let a_val = DD(partialsValHi[i], partialsValLo[i]);
  let b_val = DD(partialsValHi[i + WGS], partialsValLo[i + WGS]);
  if (ddGreater(b_val, a_val) ||
      (ddEqual(b_val, a_val) && partialsIdx[i + WGS] < partialsIdx[i])) {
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
      if (ddGreater(d_val, c_val) ||
          (ddEqual(d_val, c_val) && tile_idx[i + s] < tile_idx[i])) {
        tile_val[i] = d_val;
        tile_idx[i] = tile_idx[i + s];
      }
    }
    workgroupBarrier();
  }

  if (i == 0u) { result[0] = tile_idx[0]; }
}
`});var na,ia=lr(()=>{na=`// srot: x = c*x + s*y,  y = -s*x + c*y

@group(0) @binding(0) var<storage, read_write> x: array<f32>;
@group(0) @binding(1) var<storage, read_write> y: array<f32>;

struct Params {
  n:     u32,
  c:     f32,
  s:     f32,
  x_inc: u32,
  y_inc: u32,
}

@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups) num_wg: vec3u,
) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let xi = x[id * params.x_inc];
    let yi = y[id * params.y_inc];
    x[id * params.x_inc] =  params.c * xi + params.s * yi;
    y[id * params.y_inc] = -params.s * xi + params.c * yi;
  }
}
`});var ua,la=lr(()=>{ua=`// drot: x = c*x + s*y, y = -s*x + c*y \u2014 double-double (Dekker) f64 emulation
// of srot. c, s, x, and y are each split into an f32 (hi, lo) pair. Each
// element costs four ddMulProtected (c*x, s*y, -s*x, c*y) then two
// ddAddProtected (the two sums) \u2014 negS is computed once outside the loop
// via bitcast negation (exact, no rounding, so no barrier needed there)
// rather than adding a DD-subtract helper. See dscal.wgsl for why this is a
// uniform main pass plus a ragged, select-masked tail rather than a plain
// \`id < params.n\` grid-stride loop.

@group(0) @binding(0) var<storage, read_write> xHi: array<f32>;
@group(0) @binding(1) var<storage, read_write> xLo: array<f32>;
@group(0) @binding(2) var<storage, read_write> yHi: array<f32>;
@group(0) @binding(3) var<storage, read_write> yLo: array<f32>;
@group(0) @binding(4) var<uniform> params: Params;

struct Params {
  n:     u32,
  cHi:   f32,
  cLo:   f32,
  sHi:   f32,
  sLo:   f32,
  x_inc: u32,
  y_inc: u32,
}

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn drot_main(
  @builtin(global_invocation_id) gid:    vec3u,
  @builtin(local_invocation_id)  lid:    vec3u,
  @builtin(workgroup_id)         wgid:   vec3u,
  @builtin(num_workgroups)       num_wg: vec3u,
) {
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
`});var fa,da=lr(()=>{fa=`// srotm: applies modified Givens rotation H to vectors x and y.
// param[0] = flag: -1 (full H), 0 (unit diagonal), 1 (unit off-diagonal)
// param = [ flag, h11, h21, h12, h22 ]
// flag == -2 (identity/no-op) is handled in JS before dispatch reaches here.

@group(0) @binding(0) var<storage, read_write> x:     array<f32>;
@group(0) @binding(1) var<storage, read_write> y:     array<f32>;
@group(0) @binding(2) var<storage, read>       param: array<f32>;

struct Params {
  n:     u32,
  x_inc: u32,
  y_inc: u32,
}

@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups) num_wg: vec3u,
) {
  let flag = param[0];

  var h11: f32; var h12: f32;
  var h21: f32; var h22: f32;

  if (flag == -1.0) {
    // full 2x2 matrix
    h11 = param[1]; h21 = param[2];
    h12 = param[3]; h22 = param[4];
  } else if (flag == 0.0) {
    // diagonal fixed at 1
    h11 = 1.0;      h21 = param[2];
    h12 = param[3]; h22 = 1.0;
  } else if (flag == 1.0) {
    // flag == 1.0: off-diagonal fixed at +1 / -1
    h11 = param[1]; h21 = -1.0;
    h12 = 1.0;      h22 = param[4];
  }

  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let xi = x[id * params.x_inc];
    let yi = y[id * params.y_inc];
    x[id * params.x_inc] = h11 * xi + h12 * yi;
    y[id * params.y_inc] = h21 * xi + h22 * yi;
  }
}
`});var pa,ma=lr(()=>{pa=`// drotm: applies a modified Givens rotation H to vectors x and y \u2014 double-
// double (Dekker) f64 emulation of srotm. paramHi/paramLo[0] = flag: -1
// (full H), 0 (unit diagonal), 1 (unit off-diagonal). param = [ flag, h11,
// h21, h12, h22 ], each entry an f32 (hi, lo) pair.
// flag == -2 (identity/no-op) is handled in JS before dispatch reaches here.
//
// h11/h12/h21/h22 are resolved once, outside the loop, from the (uniform
// across every thread) flag \u2014 same shape as srot's c/s, so no barrier is
// needed for that selection itself. Each element then costs four
// ddMulProtected + two ddAddProtected, same as drot.

@group(0) @binding(0) var<storage, read_write> xHi: array<f32>;
@group(0) @binding(1) var<storage, read_write> xLo: array<f32>;
@group(0) @binding(2) var<storage, read_write> yHi: array<f32>;
@group(0) @binding(3) var<storage, read_write> yLo: array<f32>;
@group(0) @binding(4) var<storage, read> paramHi: array<f32>;
@group(0) @binding(5) var<storage, read> paramLo: array<f32>;
@group(0) @binding(6) var<uniform> params: Params;

struct Params {
  n:     u32,
  x_inc: u32,
  y_inc: u32,
}

const WGS: u32 = 64;
const ONE: DD = DD(1.0, 0.0);
const NEG_ONE: DD = DD(-1.0, 0.0);

@compute @workgroup_size(64)
fn drotm_main(
  @builtin(global_invocation_id) gid:    vec3u,
  @builtin(local_invocation_id)  lid:    vec3u,
  @builtin(workgroup_id)         wgid:   vec3u,
  @builtin(num_workgroups)       num_wg: vec3u,
) {
  let flag = paramHi[0]; // exact small integer (-1, 0, or 1) \u2014 lo is always 0

  var h11: DD; var h12: DD;
  var h21: DD; var h22: DD;

  if (flag == -1.0) {
    // full 2x2 matrix
    h11 = DD(paramHi[1], paramLo[1]); h21 = DD(paramHi[2], paramLo[2]);
    h12 = DD(paramHi[3], paramLo[3]); h22 = DD(paramHi[4], paramLo[4]);
  } else if (flag == 0.0) {
    // diagonal fixed at 1
    h11 = ONE;                        h21 = DD(paramHi[2], paramLo[2]);
    h12 = DD(paramHi[3], paramLo[3]); h22 = ONE;
  } else {
    // flag == 1.0: off-diagonal fixed at +1 / -1
    h11 = DD(paramHi[1], paramLo[1]); h21 = NEG_ONE;
    h12 = ONE;                        h22 = DD(paramHi[4], paramLo[4]);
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
`});var ct,ca=lr(()=>{ct=`// Requires f64/dekker.wgsl concatenated first for the DD struct, and
// f64/utils/add.wgsl (ddSubProtected/ddAddProtected/negf) and
// f64/utils/multiply.wgsl (ddMulProtected).
//
// Verified empirically on real hardware (NVIDIA GTX 1650 + Intel Mesa
// integrated GPU, ~8000 random trials each plus explicit edge cases): no
// compiler-reassociation-style corruption of the kind that broke twoSum/
// twoProd (see add.wgsl's/multiply.wgsl's own headers) \u2014 every failure
// found was a genuine algorithm gap, not a driver miscompile, and both are
// fixed below (the b.hi==0.0 guard). One real, expected-shape difference
// from every other protected op here: the low-power backend's observed
// forward-error factor for this op specifically runs noticeably higher
// (~7-14000x eps, vs ~3-9x on high-performance) than ddSqrtProtected's
// (~3-4x on both) \u2014 division inherently amplifies input imprecision more
// than a sum/product does, so a real routine built on this needs its own
// backend-calibrated threshold, same as every other f64 arithmetic routine
// in this codebase (see e.g. tests/drot/src/test.drot.js's THRESHOLDS).
//
// One Newton-style long-division refinement (Bailey/QD-style): q1 = a.hi /
// b.hi is a plain f32 quotient, accurate to ~24 bits. Computing the residual
// a - q1*b in DD arithmetic (not f32) recovers the bits q1 lost, and a
// second plain division of that residual resolves them into a correction
// term \u2014 combining q1 + q2 gives roughly double a lone f32 divide's
// precision, matching this scheme's ~48-bit double-double target (already
// short of real f64's 52 bits, so a second refinement step would chase
// precision this representation has no room for).
// b.hi == 0.0 makes q1 = a.hi/0.0 already the IEEE-754-correct answer
// (\xB1Infinity, or NaN for 0/0) via plain float division, but the refinement
// below would corrupt it: p1 = q1*b multiplies that Infinity by a zero
// divisor, and Infinity*0 is NaN by definition, poisoning everything after.
// Substituting a safe non-zero denominator via select() \u2014 rather than
// branching/returning early \u2014 keeps every thread calling ddMulProtected/
// ddSubProtected/ddAddProtected unconditionally, which their internal
// workgroupBarrier() requires; only the final result is selected between
// the refined value and q1's own already-correct answer.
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
`});var ha,wa=lr(()=>{ha=`// Requires f64/dekker.wgsl concatenated first for the DD struct, and
// f64/utils/add.wgsl (ddSubProtected/ddAddProtected) and
// f64/utils/multiply.wgsl (twoProdBit \u2014 squaring a plain f32 needs no
// barrier, per multiply.wgsl's own note that twoProdBit is universally safe
// unprotected).
//
// Verified empirically on real hardware (NVIDIA GTX 1650 + Intel Mesa
// integrated GPU, ~8000 random trials each plus explicit edge cases): no
// compiler-reassociation-style corruption of the kind that broke twoSum/
// twoProd (see add.wgsl's/multiply.wgsl's own headers) \u2014 every failure
// found was a genuine algorithm gap (the a.hi==0.0 case below), not a
// driver miscompile, and is fixed. Observed forward-error factor against a
// true f64 reference stayed ~3-4x eps on both backends across every random
// trial \u2014 noticeably tighter than ddDivProtected's own low-power spread
// (see divide.wgsl's header), since sqrt has no denominator to be unlucky
// about.
//
// One Newton refinement step (the classic extended-precision sqrt trick):
// x0 = sqrt(a.hi) is a plain f32 approximation; the residual a - x0^2,
// computed in DD arithmetic, recovers what x0 lost, and linearizing sqrt
// around x0 (dividing that residual by 2*x0) gives a correction term
// roughly doubling the precision \u2014 same ~48-bit target as ddDivProtected,
// so one step is enough.
//
// Undefined for a.hi < 0.0, same as plain sqrt() \u2014 callers must guard
// themselves; this never checks.
//
// a.hi == 0.0 (a genuinely zero input, not an underflowed one \u2014 zero is
// exactly representable in f32, unlike this scheme's real range limits;
// see splitDoubleDouble's own doc comment) makes x0 = sqrt(0) = 0, and the
// correction step would divide by 2*x0 = 0. Substituting a safe non-zero
// denominator via select() \u2014 rather than branching/returning early \u2014 keeps
// every thread calling ddSubProtected/ddAddProtected unconditionally, which
// their internal workgroupBarrier() requires; only the final result is
// selected between the computed value and the exact DD(0,0) answer.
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
`});var ba,ga=lr(()=>{ba=`// dnrm2: result = sqrt(sum(x[i] * x[i])), double-double (Dekker) f64
// emulation of snrm2 \u2014 the same fixed-scale Blue's algorithm (Anderson
// 2017; LAPACK 3.10's dnrm2), with each accumulator a DD pair. DD widens the
// mantissa, not the exponent range, so the scaling is still needed:
//   big:    |x| > TBIG  \u2192 (|x| \xB7 SBIG)\xB2
//   medium: in between  \u2192 |x|\xB2
//   small:  |x| < TSML  \u2192 (|x| \xB7 SSML)\xB2
// The big side matches snrm2. The small side doesn't: a square's lo half is
// ~2^-48 below it, and the GPU flushes denormals, so every square must stay
// >= 2^-78 to keep its full DD precision (with snrm2's TSML = 2^-63, medium
// inputs near 1e-15 lost ~17 bits). Here medium starts at 2^-38 (squares
// >= 2^-76), and SSML = 2^64 maps small inputs down to 2^-102 into
// [2^-38, 2^26). Below 2^-102 an input's own lo half is already a denormal
// (flushed on load), so no scaling can recover it.
// Scaling by a power of two is exact on both DD halves, so each element
// costs one protected square and one protected add (into whichever
// accumulator its magnitude picks, via select \u2014 protected ops' barriers need
// every thread at the same call site). The running-max (scale, ssq) update
// this replaced cost a protected divide, three multiplies and two adds per
// element.
//
// Inf and NaN would turn into NaN inside the DD error terms (inf - inf), so
// they're kept out of the sums and tracked in a flag instead (0 = none,
// 1 = Inf seen, 2 = NaN seen; merged by max) \u2014 reduction/scaledSumF64.wgsl
// returns NaN, else Inf, if set.
//
// pass 1 dispatches 2*WGS workgroups; pass 2 is reduction/scaledSumF64.wgsl.

@group(0) @binding(0) var<storage, read>       xHi:      array<f32>;
@group(0) @binding(1) var<storage, read>       xLo:      array<f32>;
@group(0) @binding(2) var<storage, read_write> partials: array<f32>; // PARTIAL_LEN per workgroup
@group(0) @binding(3) var<uniform>             params:   Params;

struct Params {
  n:     u32,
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
  big:  DD,
  med:  DD,
  sml:  DD,
  flag: f32,
}

fn ddSelect(a: DD, b: DD, cond: bool) -> DD {
  return DD(select(a.hi, b.hi, cond), select(a.lo, b.lo, cond));
}

// Bit-pattern tests: \`v != v\` style checks can be folded away by a shader
// compiler that assumes no NaNs (it was, for snrm2, on NVIDIA/Vulkan).
fn isNan(v: f32) -> bool { return (bitcast<u32>(v) & 0x7fffffffu) > 0x7f800000u; }
fn isInf(v: f32) -> bool { return (bitcast<u32>(v) & 0x7fffffffu) == 0x7f800000u; }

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
  return Acc3(
    ddSelect(acc.big, sum, big),
    ddSelect(acc.med, sum, med),
    ddSelect(acc.sml, sum, sml),
    max(acc.flag, select(select(0.0, 1.0, inf), 2.0, nan)),
  );
}

// Partials merge by addition \u2014 their scales are fixed powers of two.
fn mergeProtected(a: Acc3, b: Acc3, threadSlot: u32) -> Acc3 {
  return Acc3(
    ddAddProtected(a.big, b.big, threadSlot),
    ddAddProtected(a.med, b.med, threadSlot),
    ddAddProtected(a.sml, b.sml, threadSlot),
    max(a.flag, b.flag),
  );
}

const ZERO3 = Acc3(DD(0.0, 0.0), DD(0.0, 0.0), DD(0.0, 0.0), 0.0);

var<workgroup> tile: array<f32, 448>; // WGS \xD7 PARTIAL_LEN

fn tileLoad(i: u32) -> Acc3 {
  let b = i * PARTIAL_LEN;
  return Acc3(DD(tile[b], tile[b + 1u]), DD(tile[b + 2u], tile[b + 3u]),
              DD(tile[b + 4u], tile[b + 5u]), tile[b + 6u]);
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

@compute @workgroup_size(64)
fn dnrm2_main(
  @builtin(global_invocation_id) gid:    vec3u,
  @builtin(local_invocation_id)  lid:    vec3u,
  @builtin(workgroup_id)         wgid:   vec3u,
  @builtin(num_workgroups)       num_wg: vec3u,
) {
  var acc0 = ZERO3;
  var acc1 = ZERO3;
  var acc2 = ZERO3;
  var acc3 = ZERO3;

  let stride   = num_wg.x * WGS;
  let n4_floor = (params.n / (4u * stride)) * (4u * stride);

  // Same trip count for every thread, driven by a counter (protected ops'
  // barriers need a provably-uniform loop bound) \u2014 see dasum.wgsl.
  let mainIters = n4_floor / (4u * stride);
  for (var iter = 0u; iter < mainIters; iter++) {
    let id =  gid.x + iter * 4u * stride;
    let i0 =  id                * params.x_inc;
    let i1 = (id +      stride) * params.x_inc;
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
    let id    = n4_floor + gid.x + iter * stride;
    let valid = id < params.n;
    let i     = select(0u, id * params.x_inc, valid); // index 0 always in-bounds
    let v = DD(select(0.0, xHi[i], valid), select(0.0, xLo[i], valid));
    acc0 = accumProtected(acc0, v, lid.x);
  }

  let combined = mergeProtected(
    mergeProtected(acc0, acc1, lid.x),
    mergeProtected(acc2, acc3, lid.x),
    lid.x,
  );
  tileStore(lid.x, combined);
  workgroupBarrier();

  // Inactive threads merge against a throwaway partner and discard it
  // (mergeProtected must be called unconditionally by every thread).
  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    let partner = select(lid.x, lid.x + s, lid.x < s);
    let merged = mergeProtected(tileLoad(lid.x), tileLoad(partner), lid.x);
    workgroupBarrier(); // all threads must read tile[] above before any write below
    if (lid.x < s) { tileStore(lid.x, merged); }
    workgroupBarrier();
  }

  if (lid.x < PARTIAL_LEN) {
    partials[wgid.x * PARTIAL_LEN + lid.x] = tile[lid.x];
  }
}
`});var xa,ya=lr(()=>{xa=`// scaledSumF64 reduction: collapses dnrm2.wgsl's 2*WGS (big, medium, small,
// flag) DD partials into the final norm \u2014 the double-double counterpart of
// reduction/scaledSum.wgsl. Partials merge by DD addition (fixed power-of-
// two scales), then the three sums combine as in LAPACK 3.10's dnrm2: big
// dominates if present (medium folded in at big's scale); otherwise small
// and medium meet through their square roots; otherwise medium alone. A
// NaN seen anywhere gives NaN, else an Inf gives Inf (see dnrm2.wgsl).
//
// Protected ops need every thread at the same call site, so every thread
// evaluates all three cases and select() picks \u2014 only thread 0 writes.
// dispatch: 1 workgroup of WGS threads.
// partials must hold exactly PARTIAL_LEN * 2*WGS entries.

@group(0) @binding(0) var<storage, read>       partials: array<f32>;
@group(0) @binding(1) var<storage, read_write> resultHi: array<f32, 1>;
@group(0) @binding(2) var<storage, read_write> resultLo: array<f32, 1>;

const WGS: u32 = 64;
const PARTIAL_LEN: u32 = 7; // must match dnrm2.wgsl

const SSML: f32 = 0x1p64f;  // must match dnrm2.wgsl
const SBIG: f32 = 0x1p-76f; // must match dnrm2.wgsl
const SBIG_SQ_EXP: i32 = -152; // log2(SBIG\xB2)

struct Acc3 {
  big:  DD,
  med:  DD,
  sml:  DD,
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
  if (ev == 255) { return v; }
  let en = ev + e;
  if (ev == 0 || en <= 0) { return bitcast<f32>(sign); }
  if (en >= 255) { return bitcast<f32>(sign | 0x7f800000u); }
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
  return Acc3(
    ddAddProtected(a.big, b.big, threadSlot),
    ddAddProtected(a.med, b.med, threadSlot),
    ddAddProtected(a.sml, b.sml, threadSlot),
    max(a.flag, b.flag),
  );
}

fn partialAt(i: u32) -> Acc3 {
  let b = i * PARTIAL_LEN;
  return Acc3(DD(partials[b], partials[b + 1u]), DD(partials[b + 2u], partials[b + 3u]),
              DD(partials[b + 4u], partials[b + 5u]), partials[b + 6u]);
}

var<workgroup> tile: array<f32, 448>; // WGS \xD7 PARTIAL_LEN

fn tileLoad(i: u32) -> Acc3 {
  let b = i * PARTIAL_LEN;
  return Acc3(DD(tile[b], tile[b + 1u]), DD(tile[b + 2u], tile[b + 3u]),
              DD(tile[b + 4u], tile[b + 5u]), tile[b + 6u]);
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

@compute @workgroup_size(64)
fn reduce_scaled_f64(
  @builtin(local_invocation_id) lid: vec3u,
) {
  let i = lid.x;
  tileStore(i, mergeProtected(partialAt(i), partialAt(i + WGS), i));
  workgroupBarrier();

  for (var s = WGS / 2u; s > 0u; s >>= 1u) {
    let partner = select(i, i + s, i < s);
    let merged = mergeProtected(tileLoad(i), tileLoad(partner), i);
    workgroupBarrier();
    if (i < s) { tileStore(i, merged); }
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
`});var wt,va=lr(()=>{wt=`// reduce_partials: y[i] = alpha * \u03A3_c partial[c*n + i] + beta * y[i]
// Second pass for the split-row (split-K) Level 2 kernels (strmv_t,
// sgemv_t): they spread one output's dot product across \`chunks\`
// workgroups for memory parallelism, each writing its share to its own
// partial slot (WGSL has no f32 atomics). Reads are coalesced across i.

@group(0) @binding(0) var<storage, read>       partial: array<f32>;
@group(0) @binding(1) var<storage, read_write> y: array<f32>;

struct Params {
  n:      u32,
  chunks: u32,
  incy:   u32,
  alpha:  f32,
  beta:   f32,
}

@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64u;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups)       nwg: vec3u,
) {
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
}
`});var Ba,ka=lr(()=>{Ba=`// sgemv_n: y = alpha * A * x + beta * y  (A is m\xD7n row-major, no-transpose)
//
// One workgroup per output row, with a grid-stride outer loop so the shader
// still covers all rows when m exceeds maxComputeWorkgroupsPerDimension.
// Threads stride through A[row, :] and x with coalesced reads (consecutive
// threads \u2192 consecutive addresses). Four independent accumulators let the GPU
// pipeline memory requests across iterations (ILP=4), hiding the
// global-memory latency.

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read>       x: array<f32>;
@group(0) @binding(2) var<storage, read_write> y: array<f32>;

struct Params {
  m:     u32,
  n:     u32,
  alpha: f32,
  beta:  f32,
  incx:  u32,
  incy:  u32,
  lda:   u32,
}

@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;
var<workgroup> scratch: array<f32, 64>;

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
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
      acc0 += A[row_base + j            ] * x[ j             * params.incx];
      acc1 += A[row_base + j +     WGS  ] * x[(j +     WGS)  * params.incx];
      acc2 += A[row_base + j + 2u * WGS ] * x[(j + 2u * WGS) * params.incx];
      acc3 += A[row_base + j + 3u * WGS ] * x[(j + 3u * WGS) * params.incx];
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
}
`});var Aa,_a=lr(()=>{Aa=`// sgemv_t: y = alpha * A^T * x + beta * y  (A is m\xD7n row-major, transposed)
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

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read>       x: array<f32>;
@group(0) @binding(2) var<storage, read_write> out: array<f32>; // y, or partials

struct Params {
  m:         u32,
  n:         u32,
  alpha:     f32,
  beta:      f32,
  incx:      u32,
  incy:      u32,
  lda:       u32,
  chunkRows: u32,
  direct:    u32,  // 1 = single chunk, write y directly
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

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        wid: vec3u,
  @builtin(local_invocation_id) lid: vec3u,
) {
  let col = wid.x * WGS + lid.x;
  if (col >= params.n) { return; } // no barriers below, so an early exit is safe

  let jStart = wid.y * params.chunkRows;
  let jEnd = min(jStart + params.chunkRows, params.m);

  var acc0: f32 = 0.0;
  var acc1: f32 = 0.0;
  var acc2: f32 = 0.0;
  var acc3: f32 = 0.0;
  var j = jStart;
  while (j + 3u < jEnd) {
    acc0 += term(A[ j       * params.lda + col], x[ j       * params.incx]);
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
}
`});var Ie,Sa=lr(()=>{Ie=`// gather_strided: dst[i] = src[i * inc], i < n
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
`});var Da,La=lr(()=>{Da=`// ssymv (pass 1 of 2): y = alpha * A * x + beta * y, A n\xD7n symmetric with only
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

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read>       x: array<f32>;
@group(0) @binding(2) var<storage, read_write> partial: array<f32>;

struct Params {
  n:         u32,
  lda:       u32,
  uplo:      u32,  // 0 = lower, 1 = upper
  numBlocks: u32,
}

@group(0) @binding(3) var<uniform> params: Params;

const TILE: u32 = 32u;
const ROWS_PER_THREAD: u32 = 4u; // TILE / workgroup height (8)

var<workgroup> xr: array<f32, 32>;       // x over the tile's rows
var<workgroup> xc: array<f32, 32>;       // x over the tile's columns
var<workgroup> rowRed: array<f32, 1056>; // TILE x (TILE+1): per-element row products
var<workgroup> rowRed2: array<f32, 256>; // TILE x 8: row partials, 4 columns each
var<workgroup> colRed: array<f32, 256>;  // 8 x TILE: column partials, 4 rows each

@compute @workgroup_size(32, 8)
fn main(
  @builtin(workgroup_id)           wid: vec3u,
  @builtin(num_workgroups)         nwg: vec3u,
  @builtin(local_invocation_index) tid: u32,
  @builtin(local_invocation_id)    lid: vec3u,
) {
  // Only the stored triangle's tiles are dispatched: linear tile index t over
  // T(T+1)/2 tiles (laid out 2D to stay under the per-dimension limit) \u2192 the
  // block pair (p, q), q <= p, row by row: t = p(p+1)/2 + q.
  let t = wid.y * nwg.x + wid.x;
  if (t >= params.numBlocks * (params.numBlocks + 1u) / 2u) { return; } // whole workgroup: uniform
  var p = u32((sqrt(8.0 * f32(t) + 1.0) - 1.0) * 0.5);
  // f32 sqrt can land one off near a row boundary \u2014 correct it exactly.
  if (p * (p + 1u) / 2u > t) { p -= 1u; }
  if ((p + 1u) * (p + 2u) / 2u <= t) { p += 1u; }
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

  if (ty == 0u) { xr[tx] = select(0.0, x[min(r0 + tx, n - 1u)], r0 + tx < n); }
  if (ty == 1u) { xc[tx] = select(0.0, x[min(c0 + tx, n - 1u)], c0 + tx < n); }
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
      if (r0 + tx < n) { partial[p * n + r0 + tx] = rs + cs; }
    } else {
      // tile \xB7 x \u2192 the tile's rows (block rb), slot cb
      if (r0 + tx < n) { partial[cb * n + r0 + tx] = rs; }
      // tile\u1D40 \xB7 x \u2192 the tile's columns (block cb), slot rb
      if (c0 + tx < n) { partial[rb * n + c0 + tx] = cs; }
    }
  }
}
`});var Ga,Ea=lr(()=>{Ga=`// strmv: y = A * x \u2014 strmv's no-transpose path (transpose runs strmv_t.wgsl).
// A is n\xD7n triangular, lower (uplo=0) or upper (uplo=1) triangle stored.
// diag=1 (unit) treats the diagonal as 1 without reading A's diagonal values.
// One workgroup per row, grid-stride outer loop.

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read>       x: array<f32>;
@group(0) @binding(2) var<storage, read_write> y: array<f32>;

struct Params {
  n:     u32,
  incx:  u32,
  incy:  u32,
  lda:   u32,
  trans: u32,  // unused \u2014 always 0 here; kept so the Params layout is unchanged
  uplo:  u32,  // 0 = lower, 1 = upper
  diag:  u32,  // 0 = non-unit, 1 = unit
}

@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;
var<workgroup> scratch: array<f32, 64>;
const ALIGN_MASK: u32 = ~31u;

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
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
      if lid.x < stride { scratch[lid.x] += scratch[lid.x + stride]; }
      workgroupBarrier();
    }

    if lid.x == 0u {
      y[ i * params.incy ] = scratch[0];
    }
  }
}
`});var Pa,Na=lr(()=>{Pa=`// strmv_t: y = A^T * x for triangular A \u2014 strmv's transpose path, in the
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

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read>       x: array<f32>;
@group(0) @binding(2) var<storage, read_write> out: array<f32>; // y, or partials

struct Params {
  n:         u32,
  incx:      u32,
  incy:      u32,
  lda:       u32,
  uplo:      u32,  // 0 = lower, 1 = upper
  diag:      u32,  // 0 = non-unit, 1 = unit
  chunkRows: u32,
  direct:    u32,  // 1 = single chunk, write y directly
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
  if (params.diag == 1u && j == i) { a = 1.0; }
  let xv = x[j * params.incx];
  // Reference BLAS (and stdlib) runs this transposed product column by column
  // and skips a column whose x entry is 0, so 0 \xB7 Infinity or 0 \xB7 NaN in that
  // column of A never happens: A is zeroed where x is, making the term 0 \xB7 0
  // (selecting the product away instead measured ~2x slower).
  a = select(a, 0.0, isZeroBits(xv));
  return select(0.0, a * xv, inRange && iOK);
}

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        wid: vec3u,
  @builtin(local_invocation_id) lid: vec3u,
) {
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
    acc0 += term(j,      i, ic, iOK);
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
}
`});var Nt,Ia=lr(()=>{Nt=`// strsv_invert_block: computes the explicit inverse of every BLOCK_SIZE \xD7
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
`});var Ra,Ma=lr(()=>{Ra=`// strsv_step: one block of the blocked triangular solve, in a single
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

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read>       Ainv: array<f32>;
@group(0) @binding(2) var<storage, read_write> x: array<f32>;
@group(0) @binding(3) var<storage, read_write> sol: array<f32>;

struct Params {
  incx:       u32,
  lda:        u32,
  trans:      u32,  // 0 = no-transpose, 1 = transpose
  blockIndex: u32,
  blockStart: u32,
  blockEnd:   u32,  // exclusive
  rangeStart: u32,  // first remaining row this block updates
  rowCount:   u32,  // number of remaining rows (0 for the last block)
  presolved:  u32,  // 1 = block already solved into sol (strsm_small.wgsl): update only
}

@group(0) @binding(4) var<uniform> params: Params;

const BLOCK_SIZE: u32 = 64u;
const TILE_ROWS: u32 = 64u;  // remaining rows per workgroup
const SPLIT: u32 = 4u;       // threads per row
const SPAN: u32 = BLOCK_SIZE / SPLIT; // columns per thread

var<workgroup> xr: array<f32, 64>;          // this block's unsolved x
var<workgroup> xs: array<f32, 64>;          // this block's solution
var<workgroup> part: array<f32, 256>;       // partial sums, [quarter][row]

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

@compute @workgroup_size(256)
fn main(
  @builtin(workgroup_id)           wid: vec3u,
  @builtin(local_invocation_index) tid: u32,
) {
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
      a0 += Ainv[ainvBase + c * BLOCK_SIZE + r]        * solveTerm(r, c, lowerInv);
      a1 += Ainv[ainvBase + (c + 1u) * BLOCK_SIZE + r] * solveTerm(r, c + 1u, lowerInv);
      a2 += Ainv[ainvBase + (c + 2u) * BLOCK_SIZE + r] * solveTerm(r, c + 2u, lowerInv);
      a3 += Ainv[ainvBase + (c + 3u) * BLOCK_SIZE + r] * solveTerm(r, c + 3u, lowerInv);
    }
    part[q * BLOCK_SIZE + r] = (a0 + a1) + (a2 + a3);
    workgroupBarrier();
    if (tid < BLOCK_SIZE) {
      let v = (part[tid] + part[BLOCK_SIZE + tid])
        + (part[2u * BLOCK_SIZE + tid] + part[3u * BLOCK_SIZE + tid]);
      xs[tid] = v;
      if (wid.x == 0u && tid < blockLen) { sol[params.blockStart + tid] = v; }
    }
    workgroupBarrier();
  }

  // Update this workgroup's tile of remaining rows: x[i] -= op(A)[i, block] \xB7 xs.
  // rowCount is dispatch-uniform, so the barrier below stays uniform.
  if (params.rowCount == 0u) { return; }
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
      let acc = (part[tid] + part[TILE_ROWS + tid])
        + (part[2u * TILE_ROWS + tid] + part[3u * TILE_ROWS + tid]);
      x[(params.rangeStart + local) * params.incx] -= acc;
    }
  }
}
`});var Pt,Ta=lr(()=>{Pt=`// scatter_strided: dst[i * inc] = src[i], i < n \u2014 the inverse of
// gather_strided.wgsl. strsv uses it to copy the contiguous solution
// buffer back into a possibly strided x, leaving the stride gaps untouched.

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
    dst[i * params.inc] = src[i];
  }
}
`});var It,ja=lr(()=>{It=`// strsm_small: the whole triangular solve in one dispatch when the order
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
`});var Ca,Ha=lr(()=>{Ca=`// sger: A := alpha * x * y^T + A  (rank-1 update, A is m\xD7n general/dense)

@group(0) @binding(0) var<storage, read>       x: array<f32>;
@group(0) @binding(1) var<storage, read>       y: array<f32>;
@group(0) @binding(2) var<storage, read_write> A: array<f32>;

struct Params {
  m:     u32,
  n:     u32,
  alpha: f32,
  incx:  u32,
  incy:  u32,
  lda:   u32,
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

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
  for (var row = wgid.x; row < params.m; row += nwg.x) {
    let xi = params.alpha * x[row * params.incx];
    // Reference BLAS (and stdlib) skips a row whose x entry is 0 \u2014 leaving A's
    // row as it is, even where the other vector holds \xB1Infinity or NaN that
    // Infinity \xB7 0 would turn into NaN. Row here is the row-major frame's row:
    // for column-major A the routine swaps the vectors (ger) or reads the
    // transpose (syr, syr2), which is the column BLAS skips there.
    if (isZeroBits(x[row * params.incx])) { continue; }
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
        if (idx >= first) { update(idx, xi, idx - row_base); }
      }
    }
    // Scalar tail: at most 3*WGS elements left after the unrolled block.
    for (var idx = floor4 + lid.x; idx < last; idx += WGS) {
      if (idx >= first) { update(idx, xi, idx - row_base); }
    }
  }
}
`});var Oa,Fa=lr(()=>{Oa=`// dger: A := alpha * x * y^T + A, double-double (Dekker) f64 emulation of
// sger (rank-1 update). x, y, A, and alpha are each split into an f32
// (hi, lo) pair; WGSL has no f64 type. One workgroup per row of A
// (grid-stride over rows); within a row, ddMulProtected/ddAddProtected each
// carry a workgroupBarrier(), so the column loop uses the same
// uniform-main + ragged-tail split dscal.wgsl uses, rather than sger.wgsl's
// 4-way ILP unroll \u2014 unrolling would pay the barrier round-trip four times
// over per iteration for no benefit here.

@group(0) @binding(0) var<storage, read>       xHi: array<f32>;
@group(0) @binding(1) var<storage, read>       xLo: array<f32>;
@group(0) @binding(2) var<storage, read>       yHi: array<f32>;
@group(0) @binding(3) var<storage, read>       yLo: array<f32>;
@group(0) @binding(4) var<storage, read_write> AHi: array<f32>;
@group(0) @binding(5) var<storage, read_write> ALo: array<f32>;

struct Params {
  m:       u32,
  n:       u32,
  alphaHi: f32,
  alphaLo: f32,
  x_inc:   u32,
  y_inc:   u32,
  lda:     u32,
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
fn dger_main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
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
`});var qa,Wa=lr(()=>{qa=`// ssyr: A := alpha * x * x^T + A  (symmetric rank-1 update)
// A is n\xD7n symmetric; only the triangle specified by uplo is referenced/updated,
// the other triangle is implied by symmetry (not touched).

@group(0) @binding(0) var<storage, read>       x: array<f32>;
@group(0) @binding(1) var<storage, read_write> A: array<f32>;

struct Params {
  n:     u32,
  alpha: f32,
  incx:  u32,
  lda:   u32,
  uplo:  u32,  // 0 = lower, 1 = upper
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

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
  for (var row = wgid.x; row < params.n; row += nwg.x) {
    let xi = params.alpha * x[row * params.incx];
    // Reference BLAS (and stdlib) skips a row whose x entry is 0 \u2014 leaving A's
    // row as it is, even where the other vector holds \xB1Infinity or NaN that
    // Infinity \xB7 0 would turn into NaN. Row here is the row-major frame's row:
    // for column-major A the routine swaps the vectors (ger) or reads the
    // transpose (syr, syr2), which is the column BLAS skips there.
    if (isZeroBits(x[row * params.incx])) { continue; }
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
        if (idx >= first) { update(idx, xi, idx - row_base); }
      }
    }
    // Scalar tail: at most 3*WGS elements left after the unrolled block.
    for (var idx = floor4 + lid.x; idx < last; idx += WGS) {
      if (idx >= first) { update(idx, xi, idx - row_base); }
    }
  }
}
`});var za,Ka=lr(()=>{za=`// dsyr: A := alpha * x * x^T + A, double-double (Dekker) f64 emulation of
// ssyr (symmetric rank-1 update). x, A, and alpha are each split into an f32
// (hi, lo) pair; WGSL has no f64 type. Only the triangle specified by uplo
// is referenced/updated. One workgroup per row of A (grid-stride over
// rows); within a row, ddMulProtected/ddAddProtected each carry a
// workgroupBarrier(), so the column loop uses the same uniform-main +
// ragged-tail split dger.wgsl uses over its *stored* range, rather than
// ssyr.wgsl's 4-way ILP unroll.

@group(0) @binding(0) var<storage, read>       xHi: array<f32>;
@group(0) @binding(1) var<storage, read>       xLo: array<f32>;
@group(0) @binding(2) var<storage, read_write> AHi: array<f32>;
@group(0) @binding(3) var<storage, read_write> ALo: array<f32>;

struct Params {
  n:     u32,
  alphaHi: f32,
  alphaLo: f32,
  incx:  u32,
  lda:   u32,
  uplo:  u32,  // 0 = lower, 1 = upper
}

@group(0) @binding(4) var<uniform> params: Params;

const WGS: u32 = 64u;

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v != 0.0\` can come out false for NaN (seen on NVIDIA/Mesa
// in the double-double kernels) \u2014 and a NaN entry must not skip its row.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(64)
fn dsyr_main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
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
`});var Ua,Va=lr(()=>{Ua=`// ssyr2: A := alpha * x * y^T + alpha * y * x^T + A  (symmetric rank-2 update)
// A is n\xD7n symmetric; only the triangle specified by uplo is referenced/updated,
// the other triangle is implied by symmetry (not touched).

@group(0) @binding(0) var<storage, read>       x: array<f32>;
@group(0) @binding(1) var<storage, read>       y: array<f32>;
@group(0) @binding(2) var<storage, read_write> A: array<f32>;

struct Params {
  n:     u32,
  alpha: f32,
  incx:  u32,
  incy:  u32,
  lda:   u32,
  uplo:  u32,  // 0 = lower, 1 = upper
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

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
  for (var row = wgid.x; row < params.n; row += nwg.x) {
    let xi = params.alpha * x[row * params.incx];
    let yi = params.alpha * y[row * params.incy];
    // Reference BLAS (and stdlib) skips a row whose x and y entries are both 0 \u2014 leaving A's
    // row as it is, even where the other vector holds \xB1Infinity or NaN that
    // Infinity \xB7 0 would turn into NaN. Row here is the row-major frame's row:
    // for column-major A the routine swaps the vectors (ger) or reads the
    // transpose (syr, syr2), which is the column BLAS skips there.
    if (isZeroBits(x[row * params.incx]) && isZeroBits(y[row * params.incy])) { continue; }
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
        if (idx >= first) { update(idx, xi, yi, idx - row_base); }
      }
    }
    // Scalar tail: at most 3*WGS elements left after the unrolled block.
    for (var idx = floor4 + lid.x; idx < last; idx += WGS) {
      if (idx >= first) { update(idx, xi, yi, idx - row_base); }
    }
  }
}
`});var Xa,Za=lr(()=>{Xa=`// dsyr2: A := alpha * x * y^T + alpha * y * x^T + A, double-double (Dekker)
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
`});var Ya,$a=lr(()=>{Ya=`// dgemv_n: y := alpha * A * x + beta * y, double-double (Dekker) f64
// emulation of sgemv_n (matrix-vector product, no transpose). A, x, y,
// alpha, and beta are each split into an f32 (hi, lo) pair; WGSL has no f64
// type. Same one-workgroup-per-output-row shape as sgemv_n.wgsl (grid-stride
// over rows), but the per-row dot product is reduced via a full
// within-workgroup DD tree reduction \u2014 the same reduction ddot.wgsl uses to
// combine 64 lanes down to one. The column loop runs four strides per
// batched op (ddMul4Protected/ddAdd4Protected), since the protected ops'
// barriers, not memory, bound it. Since each row is handled by exactly one
// workgroup, no separate cross-workgroup reduction pass (ddot's reduce_f64)
// is needed here \u2014 the tree reduction alone finishes the row.

@group(0) @binding(0) var<storage, read>       AHi: array<f32>;
@group(0) @binding(1) var<storage, read>       ALo: array<f32>;
@group(0) @binding(2) var<storage, read>       xHi: array<f32>;
@group(0) @binding(3) var<storage, read>       xLo: array<f32>;
@group(0) @binding(4) var<storage, read_write> yHi: array<f32>;
@group(0) @binding(5) var<storage, read_write> yLo: array<f32>;

struct Params {
  m:       u32,
  n:       u32,
  alphaHi: f32,
  alphaLo: f32,
  betaHi:  f32,
  betaLo:  f32,
  incx:    u32,
  incy:    u32,
  lda:     u32,
}

@group(0) @binding(6) var<uniform> params: Params;

const WGS: u32 = 64u;
var<workgroup> tile: array<DD, 64>;

@compute @workgroup_size(64)
fn dgemv_n_main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
  let alpha = DD(params.alphaHi, params.alphaLo);
  let beta  = DD(params.betaHi, params.betaLo);
  let isBetaNonzero = params.betaHi != 0.0 || params.betaLo != 0.0;

  // Column loop's trip count depends only on n and WGS, not on row \u2014 same
  // main/tail split applies uniformly to every row (see dger.wgsl).
  let n_floor   = (params.n / WGS) * WGS;
  let mainIters = n_floor / WGS;
  let hasTail   = select(0u, 1u, n_floor < params.n);

  for (var row = wgid.x; row < params.m; row += nwg.x) {
    let row_base = row * params.lda;
    // Four column strides per batched op (f64/utils/batch.wgsl): lane l
    // takes iteration 4g + l, one barrier per four products.
    var acc4 = DD4(vec4<f32>(0.0), vec4<f32>(0.0));
    for (var g = 0u; g < mainIters / 4u; g++) {
      let j = lid.x + g * 4u * WGS;
      let ia = row_base + j;
      let ix = j * params.incx;
      let xs = WGS * params.incx;
      let a = dd4Of(
        DD(AHi[ia], ALo[ia]),
        DD(AHi[ia + WGS], ALo[ia + WGS]),
        DD(AHi[ia + 2u * WGS], ALo[ia + 2u * WGS]),
        DD(AHi[ia + 3u * WGS], ALo[ia + 3u * WGS]),
      );
      let xv = dd4Of(
        DD(xHi[ix], xLo[ix]),
        DD(xHi[ix + xs], xLo[ix + xs]),
        DD(xHi[ix + 2u * xs], xLo[ix + 2u * xs]),
        DD(xHi[ix + 3u * xs], xLo[ix + 3u * xs]),
      );
      acc4 = ddAdd4Protected(acc4, ddMul4Protected(a, xv, lid.x), lid.x);
    }
    var acc = DD(0.0, 0.0);
    // Uniform (params only), so the barriers inside stay legal; skipped
    // when there was no batch, where it would only add barriers.
    if (mainIters >= 4u) { acc = dd4Sum(acc4, lid.x); }

    // The last mainIters % 4 full iterations, one at a time.
    for (var iter = mainIters / 4u * 4u; iter < mainIters; iter++) {
      let j  = lid.x + iter * WGS;
      let ia = row_base + j;
      let ix = j * params.incx;
      let prod = ddMulProtected(DD(AHi[ia], ALo[ia]), DD(xHi[ix], xLo[ix]), lid.x);
      acc = ddAddProtected(acc, prod, lid.x);
    }

    for (var iter = 0u; iter < hasTail; iter++) {
      let j     = n_floor + lid.x;
      let valid = j < params.n;
      let ia    = select(0u, row_base + j, valid);
      let ix    = select(0u, j * params.incx, valid);
      let prod  = ddMulProtected(DD(AHi[ia], ALo[ia]), DD(xHi[ix], xLo[ix]), lid.x);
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
      if (lid.x < s) { tile[lid.x] = combined; }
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
    let result = DD(
      select(scaled.hi, withBeta.hi, isBetaNonzero),
      select(scaled.lo, withBeta.lo, isBetaNonzero),
    );

    if (lid.x == 0u) {
      yHi[iy] = result.hi;
      yLo[iy] = result.lo;
    }
    // All 64 threads must agree before the next row reuses tile[].
    workgroupBarrier();
  }
}
`});var Qa,Ja=lr(()=>{Qa=`// dgemv_t: y := alpha * A^T * x + beta * y, double-double (Dekker) f64
// emulation of sgemv_t (matrix-vector product, transposed). A, x, y, alpha,
// and beta are each split into an f32 (hi, lo) pair; WGSL has no f64 type.
// Same one-thread-per-output-column shape as sgemv_t.wgsl, tiling over x
// (length m) via shared memory, and the same split-K: rows are split into
// chunks along wid.y, each chunk writing its share to
// partialHi/Lo[chunk*n + col] for reduce_partials_f64.wgsl to sum and scale
// by alpha/beta. With one thread per output, n=4096 is only 64 workgroups \u2014
// too few to hide the protected ops' barrier latency. A single chunk
// (\`direct\` = 1) skips the second pass and writes y here instead.
//
// Because ddMulProtected/ddAddProtected each carry a workgroupBarrier(),
// every thread in the workgroup \u2014 including ones whose column is out of
// range (n not a multiple of WGS) \u2014 must call them the same number of
// times: unlike sgemv_t.wgsl's early return for \`col >= n\`, out-of-range
// threads here compute against a clamped dummy column unconditionally and
// simply never write their result (same technique dger.wgsl/ddot.wgsl use
// for their ragged tails). The chunk's row range depends only on wid.y, so
// the loop bounds are workgroup-uniform.

@group(0) @binding(0) var<storage, read>       AHi:   array<f32>;
@group(0) @binding(1) var<storage, read>       ALo:   array<f32>;
@group(0) @binding(2) var<storage, read>       xHi:   array<f32>;
@group(0) @binding(3) var<storage, read>       xLo:   array<f32>;
@group(0) @binding(4) var<storage, read_write> outHi: array<f32>; // y, or partials
@group(0) @binding(5) var<storage, read_write> outLo: array<f32>;

struct Params {
  m:         u32,
  n:         u32,
  alphaHi:   f32,
  alphaLo:   f32,
  betaHi:    f32,
  betaLo:    f32,
  incx:      u32,
  incy:      u32,
  lda:       u32,
  chunkRows: u32,  // a multiple of WGS
  direct:    u32,  // 1 = single chunk, write y directly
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

@compute @workgroup_size(64)
fn dgemv_t_main(
  @builtin(workgroup_id)        wid: vec3u,
  @builtin(local_invocation_id) lid: vec3u,
) {
  let col      = wid.x * WGS + lid.x;
  let colValid = col < params.n;
  // Clamp so out-of-range threads still index safely \u2014 their contribution
  // is computed but never written back.
  let safeCol  = select(0u, col, colValid);

  let jStart = wid.y * params.chunkRows;
  let jEnd   = min(jStart + params.chunkRows, params.m);

  // Four rows per batched op (f64/utils/batch.wgsl): lane l sums rows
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
      let a = dd4Of(
        DD(AHi[ia], ALo[ia]),
        DD(AHi[ia + params.lda], ALo[ia + params.lda]),
        DD(AHi[ia + 2u * params.lda], ALo[ia + 2u * params.lda]),
        DD(AHi[ia + 3u * params.lda], ALo[ia + 3u * params.lda]),
      );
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
    let ia  = row * params.lda + safeCol;
    let ix  = row * params.incx;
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
    let beta  = DD(params.betaHi, params.betaLo);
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
    let result = DD(
      select(scaled.hi, withBeta.hi, isBetaNonzero),
      select(scaled.lo, withBeta.lo, isBetaNonzero),
    );

    if (colValid) {
      outHi[iy] = result.hi;
      outLo[iy] = result.lo;
    }
  } else if (colValid) {
    outHi[wid.y * params.n + col] = acc.hi;
    outLo[wid.y * params.n + col] = acc.lo;
  }
}
`});var ht,rs=lr(()=>{ht=`// reduce_partials_f64: y[i] = alpha * \u03A3_c partial[c*n + i] + beta * y[i],
// double-double (Dekker) f64 emulation of reduce_partials.wgsl \u2014 the second
// pass for the split-K f64 Level 2 kernels (dgemv_t). Partials and y are
// (hi, lo) f32 pairs; reads are coalesced across i.
//
// The protected ops carry a workgroupBarrier(), so the grid-stride and
// chunk loops run a workgroup-uniform trip count, and lanes past n compute
// against a clamped index and skip only the write.

@group(0) @binding(0) var<storage, read>       partialHi: array<f32>;
@group(0) @binding(1) var<storage, read>       partialLo: array<f32>;
@group(0) @binding(2) var<storage, read_write> yHi:       array<f32>;
@group(0) @binding(3) var<storage, read_write> yLo:       array<f32>;

struct Params {
  n:       u32,
  chunks:  u32,
  incy:    u32,
  alphaHi: f32,
  alphaLo: f32,
  betaHi:  f32,
  betaLo:  f32,
}

@group(0) @binding(4) var<uniform> params: Params;

const WGS: u32 = 64u;

@compute @workgroup_size(64)
fn reduce_partials_f64(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(local_invocation_id)  lid: vec3u,
  @builtin(num_workgroups)       nwg: vec3u,
) {
  let alpha = DD(params.alphaHi, params.alphaLo);
  let beta  = DD(params.betaHi, params.betaLo);
  let isBetaNonzero = params.betaHi != 0.0 || params.betaLo != 0.0;

  let stride = nwg.x * WGS;
  let iters  = (params.n + stride - 1u) / stride;
  for (var it = 0u; it < iters; it++) {
    let i     = gid.x + it * stride;
    let valid = i < params.n;
    let si    = select(0u, i, valid);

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
    let result = DD(
      select(scaled.hi, withBeta.hi, isBetaNonzero),
      select(scaled.lo, withBeta.lo, isBetaNonzero),
    );
    if (valid) {
      yHi[yi] = result.hi;
      yLo[yi] = result.lo;
    }
  }
}
`});var ts,es=lr(()=>{ts=`// dsymv: y := alpha * A * x + beta * y, double-double (Dekker) f64 emulation
// of ssymv (symmetric matrix-vector product). A, x, y, alpha, and beta are
// each split into an f32 (hi, lo) pair; WGSL has no f64 type. A is n\xD7n
// symmetric \u2014 only the triangle specified by uplo is physically stored, so
// entries on the unstored side of the diagonal are fetched from their
// mirror position (A[i,j] == A[j,i]), same as ssymv.wgsl. Same
// one-workgroup-per-row + full within-workgroup DD tree reduction shape as
// dgemv_n.wgsl (every row sums over all n columns here, unlike dsyr's
// triangle-restricted range, since the logical matrix is fully dense).

@group(0) @binding(0) var<storage, read>       AHi: array<f32>;
@group(0) @binding(1) var<storage, read>       ALo: array<f32>;
@group(0) @binding(2) var<storage, read>       xHi: array<f32>;
@group(0) @binding(3) var<storage, read>       xLo: array<f32>;
@group(0) @binding(4) var<storage, read_write> yHi: array<f32>;
@group(0) @binding(5) var<storage, read_write> yLo: array<f32>;

struct Params {
  n:       u32,
  alphaHi: f32,
  alphaLo: f32,
  betaHi:  f32,
  betaLo:  f32,
  incx:    u32,
  incy:    u32,
  lda:     u32,
  uplo:    u32,  // 0 = lower, 1 = upper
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
    if j <= i { row = i; col = j; } else { row = j; col = i; }
  } else {
    // Upper: stored at (i,j) for j >= i, mirrored from (j,i) otherwise.
    if j >= i { row = i; col = j; } else { row = j; col = i; }
  }
  return row * params.lda + col;
}

@compute @workgroup_size(64)
fn dsymv_main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
  let alpha = DD(params.alphaHi, params.alphaLo);
  let beta  = DD(params.betaHi, params.betaLo);
  let isBetaNonzero = params.betaHi != 0.0 || params.betaLo != 0.0;

  // Column loop's trip count depends only on n and WGS, not on row \u2014 same
  // main/tail split applies uniformly to every row (see dger.wgsl).
  let n_floor   = (params.n / WGS) * WGS;
  let mainIters = n_floor / WGS;
  let hasTail   = select(0u, 1u, n_floor < params.n);

  for (var i = wgid.x; i < params.n; i += nwg.x) {
    var acc = DD(0.0, 0.0);

    for (var iter = 0u; iter < mainIters; iter++) {
      let j   = lid.x + iter * WGS;
      let idx = symIdx(i, j);
      let ix  = j * params.incx;
      let prod = ddMulProtected(DD(AHi[idx], ALo[idx]), DD(xHi[ix], xLo[ix]), lid.x);
      acc = ddAddProtected(acc, prod, lid.x);
    }

    for (var iter = 0u; iter < hasTail; iter++) {
      let j     = n_floor + lid.x;
      let valid = j < params.n;
      let safeJ = select(0u, j, valid);
      let idx   = symIdx(i, safeJ);
      let ix    = safeJ * params.incx;
      let prod  = ddMulProtected(DD(AHi[idx], ALo[idx]), DD(xHi[ix], xLo[ix]), lid.x);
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
      if (lid.x < s) { tile[lid.x] = combined; }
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
    let result = DD(
      select(scaled.hi, withBeta.hi, isBetaNonzero),
      select(scaled.lo, withBeta.lo, isBetaNonzero),
    );

    if (lid.x == 0u) {
      yHi[iy] = result.hi;
      yLo[iy] = result.lo;
    }
    // All 64 threads must agree before the next row reuses tile[].
    workgroupBarrier();
  }
}
`});var as,os=lr(()=>{as=`// dsymv_tile (pass 1 of 2): y = alpha * A * x + beta * y, double-double
// (Dekker) f64 emulation of ssymv.wgsl \u2014 A n\xD7n symmetric with only its lower
// (uplo=0) or upper (uplo=1) triangle stored; A and x are (hi, lo) f32 pairs.
//
// Same tiling as ssymv.wgsl: one workgroup per TILE\xD7TILE tile of the stored
// triangle, read once with coalesced loads, applied as tile\xB7x (to the tile's
// rows) and, off the diagonal, as tile\u1D40\xB7x (to its columns: the mirrored half
// A[j,i] = A[i,j]). So A is read once, half of n\xB2, and never through a
// strided column walk. Each contribution goes to its own partial slot \u2014
// with p >= q the stored-block pair of a tile, slot q of block p's rows and
// slot p of block q's rows (only slot p when p == q) \u2014 and
// reduce_partials_f64.wgsl sums them and applies alpha/beta. Every
// (block, slot) pair is written exactly once, so the partials need no
// clearing.
//
// The protected ops carry a workgroupBarrier(), so every thread makes the
// same calls (threadSlot = local_invocation_index, 256 threads \u2014 the size
// of dekkerScratch4): out-of-range and off-triangle elements are masked to
// 0, and every reduction step runs on every thread, with only the writes
// conditional. Each thread's four elements go through the batched ops
// (f64/utils/batch.wgsl), one barrier per four results \u2014 ~22 barriers a
// tile against ~46 with the scalar ops.

@group(0) @binding(0) var<storage, read>       AHi:       array<f32>;
@group(0) @binding(1) var<storage, read>       ALo:       array<f32>;
@group(0) @binding(2) var<storage, read>       xHi:       array<f32>;
@group(0) @binding(3) var<storage, read>       xLo:       array<f32>;
@group(0) @binding(4) var<storage, read_write> partialHi: array<f32>;
@group(0) @binding(5) var<storage, read_write> partialLo: array<f32>;

struct Params {
  n:         u32,
  lda:       u32,
  uplo:      u32,  // 0 = lower, 1 = upper
  numBlocks: u32,
  incx:      u32,
}

@group(0) @binding(6) var<uniform> params: Params;

const TILE: u32 = 32u;
const LD: u32 = TILE + 1u;       // rowRed row stride (padded)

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
  return Elem(
    ddMask(a, !diag || select(tx >= r, tx <= r, lower)),
    ddMask(a, !diag || select(tx > r, tx < r, lower)),
  );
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

@compute @workgroup_size(32, 8)
fn dsymv_tile_main(
  @builtin(workgroup_id)           wid: vec3u,
  @builtin(num_workgroups)         nwg: vec3u,
  @builtin(local_invocation_index) tid: u32,
  @builtin(local_invocation_id)    lid: vec3u,
) {
  // Only the stored triangle's tiles are dispatched: linear tile index t over
  // T(T+1)/2 tiles (laid out 2D to stay under the per-dimension limit) \u2192 the
  // block pair (p, q), q <= p, row by row: t = p(p+1)/2 + q.
  let t = wid.y * nwg.x + wid.x;
  if (t >= params.numBlocks * (params.numBlocks + 1u) / 2u) { return; } // whole workgroup: uniform
  var p = u32((sqrt(8.0 * f32(t) + 1.0) - 1.0) * 0.5);
  // f32 sqrt can land one off near a row boundary \u2014 correct it exactly.
  if (p * (p + 1u) / 2u > t) { p -= 1u; }
  if ((p + 1u) * (p + 2u) / 2u <= t) { p += 1u; }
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

  if (ty == 0u) { xr[tx] = xAt(r0 + tx); }
  if (ty == 1u) { xc[tx] = xAt(c0 + tx); }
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
  let colProd = ddMul4Protected(
    dd4Of(e0.strict, e1.strict, e2.strict, e3.strict),
    dd4Of(xr[ty], xr[ty + 8u], xr[ty + 16u], xr[ty + 24u]),
    tid,
  ); // tile\u1D40 \xB7 x
  rowRed[ty * LD + tx] = dd4Lane(rowProd, 0u);
  rowRed[(ty + 8u) * LD + tx] = dd4Lane(rowProd, 1u);
  rowRed[(ty + 16u) * LD + tx] = dd4Lane(rowProd, 2u);
  rowRed[(ty + 24u) * LD + tx] = dd4Lane(rowProd, 3u);
  workgroupBarrier();

  // Row partials (8 lanes per row, 4 columns each) and this thread's column
  // partial (its 4 rows), summed side by side: [r0+r1, r2+r3, c0+c1, c2+c3],
  // then [row, col].
  let base = partialIdx(tid);
  let pairs = ddAdd4Protected(
    dd4Of(rowRed[base], rowRed[base + 2u], dd4Lane(colProd, 0u), dd4Lane(colProd, 2u)),
    dd4Of(rowRed[base + 1u], rowRed[base + 3u], dd4Lane(colProd, 1u), dd4Lane(colProd, 3u)),
    tid,
  );
  let zero = DD(0.0, 0.0);
  let parts = ddAdd4Protected(
    dd4Of(dd4Lane(pairs, 0u), dd4Lane(pairs, 2u), zero, zero),
    dd4Of(dd4Lane(pairs, 1u), dd4Lane(pairs, 3u), zero, zero),
    tid,
  );
  // Every rowRed read above came before the adds' barriers, so the slots
  // can be overwritten now.
  rowRed[base] = dd4Lane(parts, 0u);      // row tid/8, segment tid%8
  rowRed[base + 1u] = dd4Lane(parts, 1u); // column tx, rows ty+8k
  workgroupBarrier();

  // Threads 0..31 sum row tid's 8 partials, 32..63 column (tid-32)'s 8 (one
  // per ty, i.e. from thread ty*32 + column); the rest add a throwaway group.
  let g = min(tid, 63u);
  let l1 = ddAdd4Protected(
    dd4Of(groupPart(g, 0u), groupPart(g, 1u), groupPart(g, 2u), groupPart(g, 3u)),
    dd4Of(groupPart(g, 4u), groupPart(g, 5u), groupPart(g, 6u), groupPart(g, 7u)),
    tid,
  );
  let l2 = ddAdd4Protected(
    dd4Of(dd4Lane(l1, 0u), dd4Lane(l1, 1u), zero, zero),
    dd4Of(dd4Lane(l1, 2u), dd4Lane(l1, 3u), zero, zero),
    tid,
  );
  let l3 = ddAdd4Protected(
    dd4Of(dd4Lane(l2, 0u), zero, zero, zero),
    dd4Of(dd4Lane(l2, 1u), zero, zero, zero),
    tid,
  );
  // xr/xc were last read before the first multiply's barrier.
  if (tid < 32u) { xr[tid] = dd4Lane(l3, 0u); }
  else if (tid < 64u) { xc[tid - 32u] = dd4Lane(l3, 0u); }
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
`});var is,ss=lr(()=>{is=`// dtrmv: y := op(A) * x, double-double (Dekker) f64 emulation of strmv
// (triangular matrix-vector product). dtrmv.mjs runs this for no-transpose,
// and for transpose below COLUMN_KERNEL_MIN_N (above it, dtrmv_t.wgsl). A, x, and y are each split into an f32
// (hi, lo) pair; WGSL has no f64 type. A is n\xD7n triangular \u2014 only the
// triangle specified by uplo is referenced. Like strmv.wgsl, wgblas's trmv
// takes a separate output vector y rather than overwriting x in place (the
// standard BLAS signature is in-place), so there is no aliasing/read-write-
// ordering concern the way real in-place trmv would have \u2014 this is
// structurally just dsymv.wgsl's per-row DD tree reduction with a triangular
// (not full-n, not mirrored) column range per row, same shape as dsyr.wgsl's
// per-row-varying range (main/tail split computed inside the row loop, since
// range length depends on i).

@group(0) @binding(0) var<storage, read>       AHi: array<f32>;
@group(0) @binding(1) var<storage, read>       ALo: array<f32>;
@group(0) @binding(2) var<storage, read>       xHi: array<f32>;
@group(0) @binding(3) var<storage, read>       xLo: array<f32>;
@group(0) @binding(4) var<storage, read_write> yHi: array<f32>;
@group(0) @binding(5) var<storage, read_write> yLo: array<f32>;

struct Params {
  n:     u32,
  incx:  u32,
  incy:  u32,
  lda:   u32,
  trans: u32,  // 0 = no-transpose, 1 = transpose
  uplo:  u32,  // 0 = lower, 1 = upper
  diag:  u32,  // 0 = non-unit, 1 = unit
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

@compute @workgroup_size(64)
fn dtrmv_main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
  // Effective "upper" range for row i: op(A)[i,j] is stored at A[i,j] for
  // no-transpose+upper or transpose+lower (range [i, n)); at A[j,i] for
  // no-transpose+lower or transpose+upper (range [0, i]).
  let isUpperRange = (params.trans == 0u) == (params.uplo == 1u);

  for (var i = wgid.x; i < params.n; i += nwg.x) {
    let rangeStart = select(0u, i, isUpperRange);
    let rangeEnd   = select(i + 1u, params.n, isUpperRange);

    // Range length varies per row, but every thread in the workgroup runs
    // the SAME row at the same time, so the main/tail split computed from
    // rangeStart/rangeEnd is already uniform across threads for this row \u2014
    // just not the same across different rows (see dsyr.wgsl).
    let rangeLen    = rangeEnd - rangeStart;
    let range_floor = rangeStart + (rangeLen / WGS) * WGS;
    let mainIters   = (range_floor - rangeStart) / WGS;
    let hasTail     = select(0u, 1u, range_floor < rangeEnd);

    var acc = DD(0.0, 0.0);

    for (var iter = 0u; iter < mainIters; iter++) {
      let j    = rangeStart + lid.x + iter * WGS;
      let addr = select(j * params.lda + i, i * params.lda + j, params.trans == 0u);
      let isUnitDiag = params.diag == 1u && j == i;
      let aVal = DD(
        select(AHi[addr], 1.0, isUnitDiag),
        select(ALo[addr], 0.0, isUnitDiag),
      );
      let ix = j * params.incx;
      let prod = ddMulProtected(skipZeroColumn(aVal, ix), DD(xHi[ix], xLo[ix]), lid.x);
      acc = ddAddProtected(acc, prod, lid.x);
    }

    for (var iter = 0u; iter < hasTail; iter++) {
      let j     = range_floor + lid.x;
      let valid = j < rangeEnd;
      let safeJ = select(rangeStart, j, valid); // rangeLen is always >= 1, so rangeStart is a safe in-range fallback
      let addr  = select(safeJ * params.lda + i, i * params.lda + safeJ, params.trans == 0u);
      let isUnitDiag = params.diag == 1u && safeJ == i;
      let aVal = DD(
        select(AHi[addr], 1.0, isUnitDiag),
        select(ALo[addr], 0.0, isUnitDiag),
      );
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
      if (lid.x < s) { tile[lid.x] = combined; }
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
`});var ls,ns=lr(()=>{ls=`// dtrmv_t: y = A^T * x for triangular A, double-double (Dekker) f64
// emulation of strmv_t \u2014 dtrmv's transpose path, in the kernel's row-major
// frame (dtrmv.mjs has already folded layout into uplo/trans).
// y[i] = \u03A3_j A[j,i] * x[j] over the stored range: j >= i for lower, j <= i
// for upper.
//
// One thread per output i (a column of A), so at each step j the 64 lanes
// of a workgroup read A[j*lda + i..i+63] \u2014 contiguous, coalesced. dtrmv.wgsl
// used one workgroup per i with lanes walking j, which strided every lane by
// lda.
//
// Rows are split into chunks along wid.y (split-K) so there are enough
// workgroups in flight to hide the protected ops' barrier latency; each
// chunk writes its share to partialHi/Lo[chunk*n + i] and
// reduce_partials_f64.wgsl sums them (alpha = 1, beta = 0). With a single
// chunk (\`direct\` = 1) the result goes straight to y and no second pass runs.
//
// The protected ops carry a workgroupBarrier(), so every lane makes the same
// calls: the row range depends only on the workgroup, and lanes outside a
// column's stored range (or past n) compute against an in-bounds column and
// have their term selected to 0.

@group(0) @binding(0) var<storage, read>       AHi:   array<f32>;
@group(0) @binding(1) var<storage, read>       ALo:   array<f32>;
@group(0) @binding(2) var<storage, read>       xHi:   array<f32>;
@group(0) @binding(3) var<storage, read>       xLo:   array<f32>;
@group(0) @binding(4) var<storage, read_write> outHi: array<f32>; // y, or partials
@group(0) @binding(5) var<storage, read_write> outLo: array<f32>;

struct Params {
  n:         u32,
  incx:      u32,
  incy:      u32,
  lda:       u32,
  uplo:      u32,  // 0 = lower, 1 = upper
  diag:      u32,  // 0 = non-unit, 1 = unit
  chunkRows: u32,
  direct:    u32,  // 1 = single chunk, write y directly
}

@group(0) @binding(6) var<uniform> params: Params;

const WGS: u32 = 64u;

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v == 0.0\` can't be trusted to keep NaN out.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(64)
fn dtrmv_t_main(
  @builtin(workgroup_id)        wid: vec3u,
  @builtin(local_invocation_id) lid: vec3u,
) {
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
`});var ds,us=lr(()=>{ds=`// dtrsv_small: substitution over one 64-row diagonal block, double-double
// (Dekker) f64 \u2014 the f64 counterpart of strsm_small.wgsl as strsv uses it.
// Two modes, picked by the uniform \`invert\` param:
//   solve  (invert = 0): one block of the system, in place on x through a
//          strided view (dtrsv's whole solve when n <= 64, and each diagonal
//          block of the few-block path), optionally leaving a packed copy of
//          the solution in X for the presolved dtrsv_step update.
//   invert (invert = 1): every block's explicit inverse at once (dispatch
//          y = numBlocks), solving op(A_block)\xB7X = I four columns per
//          workgroup, written COLUMN-major (inv[r][c] at c*64 + r) for
//          dtrsv_step.wgsl's coalesced matvec. Rows above a column's
//          diagonal are structural zeros, so a workgroup's steps start at
//          its first column \u2014 and every row is written, zeros included.
// An effectively-upper block is reversed into a lower one first (J\xB7U\xB7J, as
// in strsv_invert_block.wgsl), so the loop always runs forward.
//
// Thread (i, r) owns row i of right-hand side r. Step j: every thread forms
// b_i / L_ii (as b_i times the reciprocal it computed up front), row j's
// owner publishes it as x_j, and every row below folds it in,
// b_i -= L_ij\xB7x_j. The protected ops carry a workgroupBarrier(), so every
// thread makes the same calls and selects \u2014 strsm_small.wgsl's 4\xD74 chunking
// would add protected ops, not save barriers. (The per-column inversion
// this replaced ran a 64-lane tree reduction plus a division per step:
// ~38 barriers per step against ~9 here.)

@group(0) @binding(0) var<storage, read>       AHi: array<f32>;
@group(0) @binding(1) var<storage, read>       ALo: array<f32>;
@group(0) @binding(2) var<storage, read_write> BHi: array<f32>; // x (solve) or Ainv (invert)
@group(0) @binding(3) var<storage, read_write> BLo: array<f32>;
// Packed copy of the solution (row i at i), solve mode with xLd = 1: the
// presolved dtrsv_step reads the block's solution from there, contiguous \u2014
// where the inverse path's step leaves it too. Unused when inverting.
@group(0) @binding(4) var<storage, read_write> XHi: array<f32>;
@group(0) @binding(5) var<storage, read_write> XLo: array<f32>;

struct Params {
  n:        u32, // solve: the block's order (<= BLOCK_SIZE); invert: the full order
  aOff:     u32, // solve: the block's A offset (invert derives it per block)
  aRs:      u32, // op(A) element (i, j) at off + i*aRs + j*aCs
  aCs:      u32,
  bOff:     u32, // solve: x's view
  bInc:     u32,
  backward: u32, // 1 = effectively upper: solve on the reversed system
  unit:     u32, // 1 = unit diagonal (not read)
  invert:   u32,
  xLd:      u32, // solve: 1 = also write the packed copy to X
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

@compute @workgroup_size(256)
fn dtrsv_small_main(
  @builtin(workgroup_id)           wid: vec3u,
  @builtin(local_invocation_index) tid: u32,
) {
  let inv = params.invert == 1u;
  let blockStart = wid.y * BLOCK_SIZE;
  let len = select(params.n, min(BLOCK_SIZE, params.n - blockStart), inv);
  // Invert: this workgroup's columns are [c0, c0+4); past the block it has
  // none. Uniform (workgroup id + params), so the barriers below stay legal.
  let c0 = wid.x * RHS_PER_WG;
  if (inv && c0 >= len) { return; }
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
`});var ms,fs=lr(()=>{ms=`// dtrsv_step: one block of the blocked triangular solve in a single
// dispatch, double-double (Dekker) f64 emulation of strsv_step.wgsl \u2014
// replaces the dtrsv_apply_inverse + dtrsv_update pair, halving the number
// of sequential dispatches the solve is limited by.
//
// Every workgroup solves the block itself (a 64\xD764 matvec against the
// column-major inverse from dtrsv_small.wgsl's invert mode), then subtracts
// its contribution from its own tile of TILE_ROWS remaining rows. The
// solution goes to \`sol\`, not x: other workgroups are still reading this
// block's unsolved values from x in the same dispatch. dtrsv.mjs copies sol
// into x after the last block. Workgroup 0 writes \`sol\`; when no rows remain
// (the last block) a single workgroup runs just the solve. Presolved
// (few-block path): the block is already solved into sol by dtrsv_small.wgsl,
// and only the update runs.
//
// Four threads per row (256 per workgroup): each covers 16 of the block's 64
// columns in both the solve and the update, and the four partial sums meet
// in workgroup memory \u2014 a 16-term serial chain per thread instead of 64
// (dtrsv_apply_inverse) or a 64-lane tree per row (dtrsv_update). The
// protected ops carry a workgroupBarrier(), so every thread runs the same
// calls on clamped indices with masked terms; only writes are conditional.
// A thread's 16 loads are issued before its chain starts.

@group(0) @binding(0) var<storage, read>       AHi:    array<f32>;
@group(0) @binding(1) var<storage, read>       ALo:    array<f32>;
@group(0) @binding(2) var<storage, read>       AinvHi: array<f32>;
@group(0) @binding(3) var<storage, read>       AinvLo: array<f32>;
@group(0) @binding(4) var<storage, read_write> xHi:    array<f32>;
@group(0) @binding(5) var<storage, read_write> xLo:    array<f32>;
@group(0) @binding(6) var<storage, read_write> solHi:  array<f32>;
@group(0) @binding(7) var<storage, read_write> solLo:  array<f32>;

struct Params {
  incx:       u32,
  lda:        u32,
  trans:      u32,  // 0 = no-transpose, 1 = transpose
  blockIndex: u32,
  blockStart: u32,
  blockEnd:   u32,  // exclusive
  rangeStart: u32,  // first remaining row this block updates
  rowCount:   u32,  // number of remaining rows (0 for the last block)
  presolved:  u32,  // 1 = block already solved into sol: update only
}

@group(0) @binding(8) var<uniform> params: Params;

const BLOCK_SIZE: u32 = 64u;
const TILE_ROWS: u32 = 64u;  // remaining rows per workgroup
const SPLIT: u32 = 4u;       // threads per row
const SPAN: u32 = BLOCK_SIZE / SPLIT; // columns per thread

var<workgroup> xr: array<DD, 64>;    // this block's unsolved x
var<workgroup> xs: array<DD, 64>;    // this block's solution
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
  return dd4Sum(
    dd4Of(part[r], part[BLOCK_SIZE + r], part[2u * BLOCK_SIZE + r], part[3u * BLOCK_SIZE + r]),
    tid,
  );
}

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v == 0.0\` can't be trusted to keep NaN out.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(256)
fn dtrsv_step_main(
  @builtin(workgroup_id)           wid: vec3u,
  @builtin(local_invocation_index) tid: u32,
) {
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
  if (params.rowCount == 0u) { return; }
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
`});var Mt,ps=lr(()=>{Mt=`// dgemm_small: C = alpha * op(A) * op(B) + beta * C \u2014 double-double (Dekker)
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
`});var He,cs=lr(()=>{He=`// sgemm_small: C = alpha * op(A) * op(B) + beta * C \u2014 small-tile half of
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
`});var Ce,ws=lr(()=>{Ce=`// sgemm_large: C = alpha * op(A) * op(B) + beta * C \u2014 large-tile half of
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
`});var Rt,hs=lr(()=>{Rt=`// symmetrize: Adense := full dense expansion of a symmetric matrix stored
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
`});var Tt,gs=lr(()=>{Tt=`// triangularize: Adense := dense expansion of op(A) (A or A^T per \`trans\`),
// zero-filling the unstored triangle (exact for a matmul) so strmm can reuse
// sgemm's kernel unchanged. \`diag=1\` substitutes 1.0 on the diagonal; \`diag=2\`
// substitutes 0.0 \u2014 dtrmm's Lo half, where unit diagonal 1.0 = (1.0, 0.0).

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read_write> Adense: array<f32>;

struct Params {
  n:     u32,
  lda:   u32,
  ldd:   u32, // leading dimension of Adense
  uplo:  u32, // 0 = lower, 1 = upper
  trans: u32, // 0 = no-transpose (op(A) = A), 1 = transpose (op(A) = A^T)
  diag:  u32, // 0 = non-unit, 1 = unit (1.0), 2 = unit, Lo half (0.0)
}

@group(0) @binding(2) var<uniform> params: Params;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3u) {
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
    srcRow = row; srcCol = col;
  } else {
    isMeaningful = select(col <= row, col >= row, params.uplo == 0u);
    srcRow = col; srcCol = row;
  }

  Adense[row * params.ldd + col] = select(0.0, A[srcRow * params.lda + srcCol], isMeaningful);
}
`});var jt,bs=lr(()=>{jt=`// block_transfer: gather/scatter/scatter-subtract between a tight (blockLen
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
`});var xs,ys=lr(()=>{xs=`// dtrsm_small: substitution over one diagonal block of the triangular solve,
// many right-hand sides, double-double (Dekker) f64 \u2014 the f64 counterpart of
// strsm_small.wgsl. dtrsm's whole solve when the order fits one block
// (n <= 64), and each diagonal block of its blocked solve, in place on B
// through a strided view; optionally it leaves a packed copy of the block's
// solution in X for the trailing update (dtrsm.mjs), which can't read B
// while it writes it. Plain substitution, no explicit inverse, as in
// strsm_small.wgsl.
//
// An effectively-upper block is reversed into a lower one first (J\xB7U\xB7J, as
// in strsv_invert_block.wgsl), so the loop always runs forward.
//
// Thread (i, r) owns row i of right-hand side r: RHS_PER_WG right-hand sides
// per workgroup, as many workgroups as it takes. Step j, as in
// dtrsv_small.wgsl's solve mode: every thread forms b_i / L_ii (as b_i times
// the reciprocal it computed up front), row j's owner publishes it as x_j,
// and every row below folds it in, b_i -= L_ij\xB7x_j. The protected ops carry
// a workgroupBarrier(), so every thread makes the same calls and selects \u2014
// only the stores are conditional.
//
// A and B are addressed through strided views in the solve frame (element
// (i, j) at off + i*rs + j*cs), so either layout and either side need no
// gather or scatter.

@group(0) @binding(0) var<storage, read>       AHi: array<f32>;
@group(0) @binding(1) var<storage, read>       ALo: array<f32>;
@group(0) @binding(2) var<storage, read_write> BHi: array<f32>;
@group(0) @binding(3) var<storage, read_write> BLo: array<f32>;
// Packed copy of the solution (row i of the block at i * xLd + rhs), for the
// blocked solve's trailing update. Unused when xLd = 0.
@group(0) @binding(4) var<storage, read_write> XHi: array<f32>;
@group(0) @binding(5) var<storage, read_write> XLo: array<f32>;

struct Params {
  n:        u32, // the block's order, <= BLOCK_SIZE
  nrhs:     u32,
  aOff:     u32, // op(A) element (i, j) of the block at aOff + i*aRs + j*aCs
  aRs:      u32,
  aCs:      u32,
  bOff:     u32, // B element (i, rhs) of the block at bOff + i*bRs + rhs*bCs
  bRs:      u32,
  bCs:      u32,
  backward: u32, // 1 = effectively upper: solve on the reversed system
  unit:     u32, // 1 = unit diagonal (not read)
  alphaHi:  f32, // applied as B is read in (alpha = 0 never reaches here)
  alphaLo:  f32,
  xLd:      u32, // 0 = no packed copy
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

@compute @workgroup_size(256)
fn main(
  @builtin(workgroup_id)           wid: vec3u,
  @builtin(local_invocation_index) tid: u32,
) {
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
  if (live) { bRead = DD(BHi[bIdx], BLo[bIdx]); }
  // Every thread multiplies (the protected op's barrier needs them all);
  // threads with no element multiply 0.
  var b = ddMulProtected(DD(params.alphaHi, params.alphaLo), bRead, tid);
  var xi = DD(0.0, 0.0);

  // L_ij for the next step is loaded at the end of this one, after \`a\`'s last
  // use, not a step ahead at the top \u2014 the form D3D12's WARP ran wrongly
  // under DXC (see dtrsv_small.wgsl).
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
`});var vs={};Kt(vs,{routineShaders:()=>gr,shaderSources:()=>nl});var gr,nl,ks=lr(()=>{mo();co();ho();bo();xo();ko();_o();So();Do();Eo();No();Io();Ro();jo();Co();Fo();Oo();Wo();Ko();zo();Vo();Uo();Xo();Yo();Qo();ra();ta();aa();ia();la();da();ma();ca();wa();ga();ya();va();ka();_a();Sa();La();Ea();Na();Ia();Ma();Ta();ja();Ha();Fa();Wa();Ka();Va();Za();$a();Ja();rs();es();os();ss();ns();us();fs();ps();cs();ws();hs();gs();bs();ys();gr={};gr.sscal={sscal:po};gr.cscal={cscal:wo};gr.sswap={sswap:go};gr.dswap={dswap:yo};gr.saxpy={saxpy:vo};gr.scopy={scopy:Bo};gr.dcopy={dcopy:Ao};gr.sdot={sdot:Lo,"reduction/sum":Dt};gr.sasum={sasum:Go,"reduction/sum":Dt};gr.snrm2={snrm2:Po,"reduction/scaledSum":Mo};gr.isamax={isamax:To,"reduction/argmax":Ho};gr.dasum={"f64/dekker":fe,"f64/utils/abs":pt,"f64/utils/add":pe,dasum:qo,"reduction/sumF64":Et};gr.ddot={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,ddot:Zo,"reduction/sumF64":Et};gr.dscal={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,dscal:$o};gr.daxpy={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,daxpy:Jo};gr.idamax={"f64/dekker":fe,"f64/utils/abs":pt,"f64/utils/greater":Gt,"f64/utils/equal":ea,idamax:oa,"reduction/argmaxF64":sa};gr.srot={srot:na};gr.drot={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,drot:ua};gr.srotm={srotm:fa};gr.drotm={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,drotm:pa};gr.dnrm2={"f64/dekker":fe,"f64/utils/abs":pt,"f64/utils/greater":Gt,"f64/utils/add":pe,"f64/utils/multiply":we,"f64/utils/divide":ct,"f64/utils/sqrt":ha,dnrm2:ba,"reduction/scaledSumF64":xa};gr.sgemv={sgemv_n:Ba,sgemv_t:Aa,reduce_partials:wt};gr.ssymv={ssymv:Da,reduce_partials:wt,gather_strided:Ie};gr.strmv={strmv:Ga,strmv_t:Pa,reduce_partials:wt,gather_strided:Ie};gr.strsv={strsv_invert_block:Nt,strsv_step:Ra,scatter_strided:Pt,strsm_small:It};gr.sger={sger:Ca,gather_strided:Ie};gr.dger={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,dger:Oa,gather_strided:Ie};gr.ssyr={ssyr:qa,gather_strided:Ie};gr.dsyr={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,dsyr:za,gather_strided:Ie};gr.ssyr2={ssyr2:Ua,gather_strided:Ie};gr.dsyr2={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,"f64/utils/batch":Oe,dsyr2:Xa,gather_strided:Ie};gr.dgemv={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,"f64/utils/batch":Oe,dgemv_n:Ya,dgemv_t:Qa,reduce_partials_f64:ht};gr.dsymv={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,"f64/utils/batch":Oe,dsymv:ts,dsymv_tile:as,reduce_partials_f64:ht};gr.dtrmv={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,dtrmv:is,dtrmv_t:ls,reduce_partials_f64:ht,gather_strided:Ie};gr.dtrsv={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,"f64/utils/divide":ct,"f64/utils/batch":Oe,dtrsv_small:ds,dtrsv_step:ms,scatter_strided:Pt};gr.dgemm={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,"f64/utils/batch":Oe,dgemm_small:Mt};gr.dgemmtr=gr.dgemm;gr.dsyrk=gr.dgemm;gr.dsyr2k=gr.dgemm;gr.sgemm={sgemm_small:He,sgemm_large:Ce};gr.sgemmtr={sgemm_small:He,sgemm_large:Ce};gr.ssyrk={sgemm_small:He,sgemm_large:Ce};gr.ssyr2k={sgemm_small:He,sgemm_large:Ce};gr.ssymm={sgemm_small:He,sgemm_large:Ce,symmetrize:Rt};gr.strmm={sgemm_small:He,sgemm_large:Ce,triangularize:Tt};gr.dsymm={...gr.dgemm,symmetrize:Rt};gr.dtrmm={...gr.dgemm,triangularize:Tt};gr.strsm={strsv_invert_block:Nt,strsm_small:It,block_transfer:jt,sgemm_small:He,sgemm_large:Ce};gr.dtrsm={"f64/dekker":fe,"f64/utils/add":pe,"f64/utils/multiply":we,"f64/utils/divide":ct,"f64/utils/batch":Oe,dtrsm_small:xs,dgemm_small:Mt,block_transfer:jt};nl=Object.assign({},...Object.values(gr))});var Al={};Kt(Al,{Complex32:()=>Pe,Complex32Array:()=>se,Complex64:()=>Ne,Complex64Array:()=>ce,GpuMatrix:()=>rr,GpuVector:()=>U,cleanup:()=>ao,cscal:()=>_s,dasum:()=>Ms,daxpy:()=>Es,dcopy:()=>Ns,ddot:()=>Rs,dgemm:()=>fi,dgemmtr:()=>mi,dgemv:()=>si,dger:()=>ri,dnrm2:()=>js,drot:()=>Os,drotm:()=>qs,dscal:()=>As,dswap:()=>Ls,dsymm:()=>wi,dsymv:()=>ii,dsyr:()=>ti,dsyr2:()=>ai,dsyr2k:()=>ci,dsyrk:()=>pi,dtrmm:()=>hi,dtrmv:()=>ni,dtrsm:()=>yi,dtrsv:()=>di,gpuName:()=>so,idamax:()=>Cs,init:()=>oo,isamax:()=>Hs,randomFloat32Array:()=>lo,randomFloat64Array:()=>uo,randomTriangularFloat32Array:()=>fo,sasum:()=>Is,saxpy:()=>Ds,scopy:()=>Gs,sdot:()=>Ps,sgemm:()=>vi,sgemmtr:()=>ki,sgemv:()=>zs,sger:()=>Qs,snrm2:()=>Ts,srot:()=>Fs,srotm:()=>Ws,sscal:()=>Bs,sswap:()=>Ss,ssymm:()=>Ai,ssymv:()=>Vs,ssyr:()=>ei,ssyr2:()=>oi,ssyr2k:()=>_i,ssyrk:()=>Bi,strmm:()=>Si,strmv:()=>Us,strsm:()=>Ei,strsv:()=>Js});function m(...r){r.flat().forEach(o=>o?.destroy())}function lt(r,o,e){let a=r.limits.maxStorageBufferBindingSize;if(o>a)throw new Error(`Buffer "${e}" needs ${o} bytes, exceeding this device's maxStorageBufferBindingSize (${a} bytes). The operands are too large for this device.`)}function y(r,o,e="blas-input",a=!1){let t=o.byteLength;lt(r,t,e);let s=a?GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST,i=r.createBuffer({label:e,size:t,usage:s});return r.queue.writeBuffer(i,0,o),i}function ee(r,o,e,a=!1){return ArrayBuffer.isView(o)?y(r,o,e,a):o._buf}function Ke(r,o,e,a){return a===e&&r===o*e}function ut(r,o,e="blas-output"){return lt(r,o,e),r.createBuffer({label:e,size:o,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC})}function dt(r,o,e,a){return ArrayBuffer.isView(o)?a?ut(r,o.byteLength,e):y(r,o,e,!0):o._buf}function V(r,o,e="blas-storage",a=0){return lt(r,o,e),r.createBuffer({label:e,size:o,usage:GPUBufferUsage.STORAGE|a})}function ne(r,o,e="blas-result"){return lt(r,o,e),r.createBuffer({label:e,size:o,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC})}var Ti=4,ji=4*1024*1024,Hi=32*1024*1024,qe=new Map,Ut=new WeakMap;function Ci(r){let o=qe.get(r);return o||(o={bySize:new Map,bytes:0},qe.set(r,o)),o}function Zt(r,o){let e=Ci(r),a=e.bySize.get(o)?.pop();return a?e.bytes-=o:(a=r.createBuffer({label:"blas-readback",size:o,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),Ut.set(a,r)),a}function mr(r,o,e){let a=e.size,t=Zt(r,a);return o.copyBufferToBuffer(e,0,t,0,a),t}var Xt=new WeakMap;function xr(r,o,e,a){let t=Zt(r,e.size+a.size);return o.copyBufferToBuffer(e,0,t,0,e.size),o.copyBufferToBuffer(a,0,t,e.size,a.size),Xt.set(t,e.size),t}function $t(r){return Xt.get(r)}function Bt(r){let o=Ut.get(r),e=o&&qe.get(o),a=r.size,t=e?.bySize.get(a)??[];if(!e||a>ji||t.length>=Ti||e.bytes+a>Hi){r.destroy();return}t.push(r),e.bySize.set(a,t),e.bytes+=a}function _t(r){let o=r===void 0?[...qe.keys()]:[r];for(let e of o){let a=qe.get(e);if(a){for(let t of a.bySize.values())t.forEach(s=>s.destroy());qe.delete(e)}}}var We=16,Vt=new WeakMap;function Fi(r){let o=Vt.get(r);return o||(o=r.createBuffer({label:"blas-vec4-fallback",size:We,usage:GPUBufferUsage.STORAGE}),Vt.set(r,o)),o}function Dr(r,o){let e=o instanceof GPUBuffer?o:o.buffer,a=o instanceof GPUBuffer?0:o.offset??0,t=o instanceof GPUBuffer?o.size:o.size??e.size-a,s=Math.floor(t/We)*We;return s<We?{buffer:Fi(r),offset:0,size:We}:{buffer:e,offset:a,size:s}}function Nr(r,o,e,a,t=0){if(o%4!==0||t%4!==0)return!1;let s=r instanceof GPUBuffer?r:r.buffer,i=r instanceof GPUBuffer?0:r.offset??0,l=r instanceof GPUBuffer?s.size:r.size??s.size-i,n=Math.floor(l/We)*4;if(n<=0)return!1;let d=t+(Math.max(e,1)-1)*o+(Math.max(a,1)-1);return Math.floor(d/4)*4+4<=n}var q=r=>({value:r,type:"u32"}),de=r=>({value:r,type:"f32"});function T(r,o,e="blas-params"){let a=o.length*4,t=Math.ceil(a/16)*16,s=new ArrayBuffer(t),i=new DataView(s);o.forEach(({value:n,type:d},u)=>{let f=u*4;if(d==="u32")i.setUint32(f,n,!0);else if(d==="i32")i.setInt32(f,n,!0);else if(d==="f32")i.setFloat32(f,n,!0);else throw new Error(`Unknown param type "${d}". Use "f32", "u32", or "i32".`)});let l=r.createBuffer({label:e,size:t,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return r.queue.writeBuffer(l,0,s),l}function Yt(r,o){return o?r.features.has("timestamp-query")?{requiredFeatures:["timestamp-query"]}:(console.warn("timestamp-query not supported on this device \u2014 benchmark mode disabled."),{}):{}}var Oi=8,ze=new Map,Jt=new WeakMap;function Wi(r){let o={device:r,querySet:r.createQuerySet({type:"timestamp",count:2}),resolveBuffer:r.createBuffer({label:"timestamp-resolve",size:16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),readBuffer:r.createBuffer({label:"timestamp-readback",size:16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})};return Jt.set(o.querySet,o),o}function At(r){r.querySet.destroy(),r.resolveBuffer.destroy(),r.readBuffer.destroy()}function qi(r){let o=ze.get(r.device)??[];if(o.length>=Oi)return At(r);o.push(r),ze.set(r.device,o)}function St(r){let o=r===void 0?[...ze.keys()]:[r];for(let e of o)(ze.get(e)??[]).forEach(At),ze.delete(e)}function Qt(r){if(!ro(r))return{querySet:null,passDescriptor:void 0};let{querySet:o}=ze.get(r)?.pop()??Wi(r);return{querySet:o,passDescriptor:{timestampWrites:{querySet:o,beginningOfPassWriteIndex:0,endOfPassWriteIndex:1}}}}function zr(r,o,e){if(!e)return null;let a=Jt.get(e);return o.resolveQuerySet(e,0,2,a.resolveBuffer,0),o.copyBufferToBuffer(a.resolveBuffer,0,a.readBuffer,0,16),a}async function Z(r){if(!r)return;let o;try{await r.readBuffer.mapAsync(GPUMapMode.READ),o=new BigInt64Array(r.readBuffer.getMappedRange().slice()),r.readBuffer.unmap()}catch(e){throw At(r),e}return qi(r),Math.max(0,Number(o[1]-o[0]))/1e6}var Ve=null,eo=!1,Lt=!1,Ue=new Map,Je=new WeakMap,Te=null,to=({powerPreference:r,benchmark:o})=>`${r}::${o}`;async function oo({powerPreference:r="high-performance",benchmark:o=!1,dumpShaders:e=!1}={}){let a={powerPreference:r,benchmark:o,dumpShaders:e},t=to(a),s=Ue.get(t);if(s)return s;if(Ve)eo&&e!==Lt&&console.warn(`dumpShaders: ${e} was requested, but the WebGPU instance was already created with dumpShaders: ${Lt}. The first init() call fixes this for the process.`);else if(typeof window>"u"&&!globalThis.navigator?.gpu){let{create:f,globals:w}=await import("webgpu");Object.assign(globalThis,w),Ve=f(e?["enable-dawn-features=dump_shaders,disable_symbol_renaming"]:[]),eo=!0,Lt=e}else e&&console.warn("dumpShaders has no effect in the browser or Deno \u2014 see init()'s docs."),Ve=navigator.gpu;if(!Ve)throw new Error("WebGPU not supported in this environment.");let i=await Ve.requestAdapter({powerPreference:r})??await Ve.requestAdapter();if(!i)throw new Error("No WebGPU adapter found.");let n=[...Yt(i,o).requiredFeatures??[]],d=await i.requestDevice({requiredFeatures:n});d.addEventListener("uncapturederror",f=>{console.error("Uncaptured GPU error:",f.error.message)});let u=n.includes("timestamp-query");return Je.set(d,{adapter:i,benchmark:u,options:a}),Ue.set(t,d),Te||(Te=d),d}function ao(r){if(r===void 0){_t(),St();for(let e of Ue.values())e.destroy();Ue.clear(),Te=null;return}let o=Je.get(r);o&&(Ue.delete(to(o.options)),Je.delete(r),_t(r),St(r),r.destroy(),Te===r&&(Te=Ue.values().next().value??null))}function so(r=Te){let o=r&&Je.get(r);if(!o)throw new Error("WebGPU adapter not initialized \u2014 call init() first.");let{device:e,description:a}=o.adapter.info;return{description:a||"unknown",device:e||"unknown"}}function ro(r=Te){return Je.get(r)?.benchmark??!1}function Ze(){if(!Te)throw new Error("WebGPU device not initialized \u2014 call init() first.");return Te}async function fr(r,o=Float32Array){let e=!1;try{await r.mapAsync(GPUMapMode.READ);let a=new o(r.getMappedRange().slice());return r.unmap(),e=!0,a}finally{e?Bt(r):r.destroy()}}async function vr(r){let o=$t(r),e=!1;try{await r.mapAsync(GPUMapMode.READ);let a=r.getMappedRange(),t=new Float32Array(a.slice(0,o)),s=new Float32Array(a.slice(o));return r.unmap(),e=!0,{hi:t,lo:s}}finally{e?Bt(r):r.destroy()}}var io=(r,o)=>Number.isFinite(o)?Math.fround(r-o):0,Ki=(r,o,e)=>Number.isFinite(r)?Math.abs(o+e-r)<=Math.abs(r)*9094947017729282e-28:Object.is(o,r);function W(r){let o=r.length,e=new Float32Array(o),a=new Float32Array(o);for(let t=0;t<o;t++){let s=Math.fround(r[t]);e[t]=s,a[t]=io(r[t],s)}return{hi:e,lo:a}}function Be(r,o){let e=r.length,a=new Float64Array(e);for(let t=0;t<e;t++)a[t]=r[t]+o[t];return a}function Gr(r,o,e){let a=Be(r,o),t=Math.min(a.length,e.length);for(let s=0;s<t;s++){let i=e[s],l=Math.fround(i),n=io(i,l);Object.is(r[s],l)&&Object.is(o[s],n)&&Ki(i,l,n)&&(a[s]=i)}return a}var Ne=class{constructor(o,e){this.re=o,this.im=e}},ce=class extends Array{constructor(o){if(o===void 0){super();return}if(typeof o=="number"){super(o);for(let a=0;a<o;a++)this[a]=new Ne(0,0);return}let e=Array.from(o);if(super(),e.length!==0){if(e[0]instanceof Ne){for(let a of e){if(!(a instanceof Ne))throw new Error("Complex64Array expects every element to be a Complex64.");this.push(a)}return}if(e.length%2!==0)throw new Error("Complex64Array expects an even number of interleaved [re, im, ...] values.");for(let a=0;a<e.length;a+=2){if(typeof e[a]!="number"||typeof e[a+1]!="number")throw new Error("Complex64Array expects interleaved [re, im, ...] values to be numbers.");this.push(new Ne(e[a],e[a+1]))}}}};function Xe(r,o=r.length){let e=new Float32Array(o*2);for(let a=0;a<o;a++)e[a*2]=r[a].re,e[a*2+1]=r[a].im;return e}function ft(r,o=r.length){let e=new Float64Array(o),a=new Float64Array(o);for(let u=0;u<o;u++)e[u]=r[u].re,a[u]=r[u].im;let{hi:t,lo:s}=W(e),{hi:i,lo:l}=W(a),n=new Float32Array(o*2),d=new Float32Array(o*2);for(let u=0;u<o;u++)n[u*2]=t[u],n[u*2+1]=i[u],d[u*2]=s[u],d[u*2+1]=l[u];return{hi:n,lo:d}}function mt(r,o){let e=r.length/2,a=new Float32Array(e),t=new Float32Array(e),s=new Float32Array(e),i=new Float32Array(e);for(let u=0;u<e;u++)a[u]=r[u*2],s[u]=r[u*2+1],t[u]=o[u*2],i[u]=o[u*2+1];let l=Be(a,t),n=Be(s,i),d=new ce(e);for(let u=0;u<e;u++)d[u]=new Ne(l[u],n[u]);return d}var Pe=class{constructor(o,e){this.re=Math.fround(o),this.im=Math.fround(e)}},se=class extends Array{constructor(o){if(o===void 0){super();return}if(typeof o=="number"){super(o);for(let a=0;a<o;a++)this[a]=new Pe(0,0);return}let e=Array.from(o);if(super(),e.length!==0){if(e[0]instanceof Pe){for(let a of e){if(!(a instanceof Pe))throw new Error("Complex32Array expects every element to be a Complex32.");this.push(a)}return}if(e.length%2!==0)throw new Error("Complex32Array expects an even number of interleaved [re, im, ...] values.");for(let a=0;a<e.length;a+=2){if(typeof e[a]!="number"||typeof e[a+1]!="number")throw new Error("Complex32Array expects interleaved [re, im, ...] values to be numbers.");this.push(new Pe(e[a],e[a+1]))}}}};var U=class r{static typeName="GpuVector";constructor(o,e,a=Float32Array,t=null,s=null){this._buf=o,this._loBuf=t,this.length=e,this.dtype=a,this.device=s??Ze()}static from(o,e){let a=o instanceof GPUDevice,t=a?o:Ze(),s=a?e:o;if(s instanceof Float64Array){let{hi:l,lo:n}=W(s),d=y(t,l,"gpu-vector-f64-hi",!0),u=y(t,n,"gpu-vector-f64-lo",!0);return new r(d,s.length,Float64Array,u,t)}if(s instanceof se){let l=y(t,Xe(s),"gpu-vector-complex32",!0);return new r(l,s.length,se,null,t)}if(s instanceof ce){let{hi:l,lo:n}=ft(s),d=y(t,l,"gpu-vector-complex64-hi",!0),u=y(t,n,"gpu-vector-complex64-lo",!0);return new r(d,s.length,ce,u,t)}if(!(s instanceof Float32Array))throw new Error("GpuVector.from expects a Float32Array, Float64Array, Complex32Array, or Complex64Array.");let i=y(t,s,"gpu-vector",!0);return new r(i,s.length,s.constructor,null,t)}async read(){let o=this.device,e=o.createCommandEncoder(),a=this._loBuf?xr(o,e,this._buf,this._loBuf):mr(o,e,this._buf);if(o.queue.submit([e.finish()]),this.dtype===se)return new se(await fr(a,Float32Array));if(!this._loBuf)return fr(a,this.dtype);let{hi:t,lo:s}=await vr(a);return this.dtype===ce?mt(t,s):Be(t,s)}destroy(){this._buf.destroy(),this._loBuf&&this._loBuf.destroy()}};var rr=class r{static typeName="GpuMatrix";constructor(o,e,a,t,s=null,i="row-major",l=null,n=Float32Array){this._buf=o,this._loBuf=s,this.rows=e,this.cols=a,this.lda=t,this.layout=i,this.dtype=n,this.device=l??Ze()}static from(o,...e){let a=o instanceof GPUDevice,t=a?o:Ze(),s=a?e.shift():o,[i,l,n,d="row-major"]=e;if(d!=="row-major"&&d!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");let u=d==="row-major";if(n===void 0&&(n=u?l:i),!(s instanceof Float32Array)&&!(s instanceof Float64Array)&&!(s instanceof se)&&!(s instanceof ce))throw new Error("GpuMatrix.from expects a Float32Array, Float64Array, Complex32Array, or Complex64Array.");if(!Number.isInteger(i)||i<=0)throw new Error("rows must be a positive integer.");if(!Number.isInteger(l)||l<=0)throw new Error("cols must be a positive integer.");let f=u?l:i;if(!Number.isInteger(n)||n<f)throw new Error(`lda must be an integer >= ${u?"cols":"rows"}.`);let w=u?i:l;if(s.length<w*n)throw new Error("data does not have enough elements for the given rows, cols, and lda.");if(s instanceof Float64Array){let c=w*n,{hi:h,lo:b}=W(s.subarray(0,c)),g=y(t,h,"gpu-matrix-f64-hi",!0),v=y(t,b,"gpu-matrix-f64-lo",!0);return new r(g,i,l,n,v,d,t,Float64Array)}if(s instanceof se){let c=y(t,Xe(s,w*n),"gpu-matrix-complex32",!0);return new r(c,i,l,n,null,d,t,se)}if(s instanceof ce){let{hi:c,lo:h}=ft(s,w*n),b=y(t,c,"gpu-matrix-complex64-hi",!0),g=y(t,h,"gpu-matrix-complex64-lo",!0);return new r(b,i,l,n,g,d,t,ce)}let p=y(t,s.subarray(0,w*n),"gpu-matrix",!0);return new r(p,i,l,n,null,d,t)}async read(){let o=this.device,e=o.createCommandEncoder(),a=this._loBuf?xr(o,e,this._buf,this._loBuf):mr(o,e,this._buf);o.queue.submit([e.finish()]);let t=this.layout!=="column-major",s=t?this.rows:this.cols,i=t?this.cols:this.rows;if(this.dtype===se){let d=new se(await fr(a,Float32Array));if(this.lda===i)return d;let u=new se(s*i);for(let f=0;f<s;f++)for(let w=0;w<i;w++)u[f*i+w]=d[f*this.lda+w];return u}if(this._loBuf){let{hi:d,lo:u}=await vr(a);if(this.dtype===ce){let p=mt(d,u);if(this.lda===i)return p;let c=new ce(s*i);for(let h=0;h<s;h++)for(let b=0;b<i;b++)c[h*i+b]=p[h*this.lda+b];return c}let f=Be(d,u);if(this.lda===i)return f;let w=new Float64Array(s*i);for(let p=0;p<s;p++)w.set(f.subarray(p*this.lda,p*this.lda+i),p*i);return w}let l=await fr(a,Float32Array);if(this.lda===i)return l;let n=new Float32Array(s*i);for(let d=0;d<s;d++)n.set(l.subarray(d*this.lda,d*this.lda+i),d*i);return n}destroy(){this._buf.destroy(),this._loBuf&&this._loBuf.destroy()}};function no(r){let o=r>>>0;return function(){o=o+1831565813|0;let e=Math.imul(o^o>>>15,1|o);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function lo(r,o=-1,e=1,a){let t=new Float32Array(r),s=a===void 0?Math.random:no(a);for(let i=0;i<r;i++)t[i]=o+s()*(e-o);return t}function uo(r,o=-1,e=1,a){let t=new Float64Array(r),s=a===void 0?Math.random:no(a);for(let i=0;i<r;i++)t[i]=o+s()*(e-o);return t}function fo(r,o,e="lower",a=-1,t=1,s=5,i=15,l="row-major"){if(e!=="lower"&&e!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(l!=="row-major"&&l!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(o<r)throw new Error("lda must be >= n.");let n=l==="column-major",d=(f,w)=>n?w*o+f:f*o+w,u=new Float32Array(r*o);for(let f=0;f<r;f++){for(let w=0;w<r;w++){if(f===w)continue;(e==="lower"?w<f:w>f)&&(u[d(f,w)]=a+Math.random()*(t-a))}u[d(f,f)]=s+Math.random()*(i-s)}return u}function E(r,o,e,a=0){let t=e.map((s,i)=>({binding:a+i,resource:s instanceof GPUBuffer?{buffer:s}:s}));return r.createBindGroup({layout:o,entries:t})}function X(r,o){r.queue.submit([o.finish()])}function Ur(r){let{querySet:o,passDescriptor:e}=Qt(r);return{commandEncoder:r.createCommandEncoder(),querySet:o,passDescriptor:e}}function Zr(r,o,e,a,t){let s=r.beginComputePass(t);s.setPipeline(o),s.setBindGroup(0,e),typeof a=="number"?s.dispatchWorkgroups(a):s.dispatchWorkgroups(a.x,a.y,a.z??1),s.end()}function Pr(r,o){if(o.length===1){let[s]=o;return Rr(r,s.pipeline,s.bindGroup,s.workgroups)}let{commandEncoder:e,querySet:a}=Ur(r);o.forEach((s,i)=>{let l;a&&i===0?l={timestampWrites:{querySet:a,beginningOfPassWriteIndex:0}}:a&&i===o.length-1&&(l={timestampWrites:{querySet:a,endOfPassWriteIndex:1}}),Zr(e,s.pipeline,s.bindGroup,s.workgroups,l)});let t=zr(r,e,a);return{commandEncoder:e,ts:t}}function Rr(r,o,e,a){let{commandEncoder:t,querySet:s,passDescriptor:i}=Ur(r);Zr(t,o,e,a,i);let l=zr(r,t,s);return{commandEncoder:t,ts:l}}var dl={},Ht=new WeakMap;async function N(r,o,e="main"){Ht.has(r)||Ht.set(r,new Map);let a=Ht.get(r),t=Array.isArray(o)?o:[o],s=`${t.join("+")}::${e}`;if(!a.has(s)){let i=ul(r,t,e).catch(l=>{throw a.delete(s),l});a.set(s,i)}return a.get(s)}async function ll(r){if(typeof process>"u"||!process.versions?.node){let{shaderSources:o}=await Promise.resolve().then(()=>(ks(),vs)),e=o[r];if(!e)throw new Error(`Shader "${r}" not found in browser bundle.`);return e}else{let{readFileSync:o}=await import("fs"),{fileURLToPath:e}=await import("url"),{dirname:a,join:t}=await import("path"),s=a(e(dl.url));return o(t(s,`../shaders/${r}.wgsl`),"utf8")}}async function ul(r,o,e="main"){let a=o.join("+"),t=await Promise.all(o.map(ll)),s=0,i=t.map((c,h)=>{let b=c.split(`
`).length,g={name:o[h],startLine:s+1,endLine:s+b};return s+=b,g}),l=c=>{let h=c&&i.find(b=>c>=b.startLine&&c<=b.endLine);return h?`${h.name}.wgsl:${c-h.startLine+1}`:`line ${c}`},n=t.join(`
`),d=r.createShaderModule({label:a,code:n}),f=(await d.getCompilationInfo()).messages.filter(c=>c.type==="error");if(f.length>0)throw new Error(`Shader "${a}" compilation failed:
${f.map(c=>`  ${l(c.lineNum)}: ${c.message}`).join(`
`)}`);let w=e==="main"?{module:d}:{module:d,entryPoint:e},p=r.createComputePipeline({label:a,layout:"auto",compute:w});return p._shaderModule=d,p}function Xr(r,o,e){let a=r.limits.maxComputeWorkgroupsPerDimension;return e===void 0?Math.min(Math.ceil(o/64),a):{x:Math.min(Math.ceil(e/8),a),y:Math.min(Math.ceil(o/8),a)}}function tr(r,o,e,a="x"){let t=r.limits.maxComputeWorkgroupsPerDimension;if(o>t)throw new Error(`${e}: this problem needs ${o} workgroups in ${a}, but the device allows ${t} (maxComputeWorkgroupsPerDimension). The operands are too large for this device \u2014 split the operation into smaller blocks.`);return o}function Qe(r,o,e,a){return a===void 0?tr(r,Math.ceil(e/64),o):{x:tr(r,Math.ceil(a/8),o,"x"),y:tr(r,Math.ceil(e/8),o,"y")}}function $(r){if(!(r instanceof GPUDevice))throw new Error("device must be a GPUDevice.")}function Y(r,o,e){for(let[a,t]of Object.entries(e))if(!(!(t instanceof U)&&!(t instanceof rr))&&t.device!==r)throw new Error(`${o}: ${a} belongs to a different GPUDevice than the one passed in. GPU buffers cannot be shared across devices \u2014 recreate the operand on this device, or call the routine with the device that owns it.`)}async function Bs(r,o,e,a,t){let s=a instanceof U;if($(r),Y(r,"sscal",{x:a}),!Number.isInteger(o)||!Number.isInteger(t))throw new Error("n and incx must be integers.");if(typeof e!="number")throw new Error("alpha must be a number.");if(Number.isNaN(e))throw new Error("alpha must not be NaN.");if(!Number.isFinite(e))throw new Error("alpha must be finite.");if(t<=0)throw new Error("incx must be positive.");if(!(a instanceof Float32Array)&&!(a instanceof U))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return s?{}:{x:a};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");if(e===1)return s?{}:{x:a};let i=await N(r,"sscal"),l=null,n=null,d=null;try{l=s?a._buf:y(r,a,"sscal-x",!0),n=T(r,[{value:o,type:"u32"},{value:e,type:"f32"},{value:t,type:"u32"}],"sscal-params");let u=E(r,i.getBindGroupLayout(0),[l,n]),{commandEncoder:f,ts:w}=Rr(r,i,u,Xr(r,o));d=s?null:mr(r,f,l),X(r,f);let p=await Z(w);if(s)return p!==void 0?{gpuTimeMs:p}:{};let c=await fr(d,Float32Array);return d=null,p!==void 0?{x:c,gpuTimeMs:p}:{x:c}}finally{!s&&l&&m(l),n&&m(n),d&&m(d)}}async function _s(r,o,e,a,t){let s=a instanceof U;if($(r),Y(r,"cscal",{x:a}),!Number.isInteger(o)||!Number.isInteger(t))throw new Error("n and incx must be integers.");if(!(e instanceof Pe))throw new Error("alpha must be a Complex32.");if(Number.isNaN(e.re)||Number.isNaN(e.im))throw new Error("alpha must not be NaN.");if(!Number.isFinite(e.re)||!Number.isFinite(e.im))throw new Error("alpha must be finite.");if(t<=0)throw new Error("incx must be positive.");if(!(a instanceof se)&&!s)throw new Error("x must be a Complex32Array or GpuVector.");if(s&&a.dtype!==se)throw new Error("x must be a Complex32Array-backed GpuVector.");if(o<=0)return s?{}:{x:a};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");let i=await N(r,"cscal"),l=null,n=null,d=null;try{l=s?a._buf:y(r,Xe(a),"cscal-x",!0),n=T(r,[{value:o,type:"u32"},{value:e.re,type:"f32"},{value:e.im,type:"f32"},{value:t,type:"u32"}],"cscal-params");let u=E(r,i.getBindGroupLayout(0),[l,n]),{commandEncoder:f,ts:w}=Rr(r,i,u,Xr(r,o));d=s?null:mr(r,f,l),X(r,f);let p=await Z(w);if(s)return p!==void 0?{gpuTimeMs:p}:{};let c=await fr(d,Float32Array);d=null;let h=new se(c);return p!==void 0?{x:h,gpuTimeMs:p}:{x:h}}finally{!s&&l&&m(l),n&&m(n),d&&m(d)}}async function As(r,o,e,a,t){let s=a instanceof U;if($(r),!Number.isInteger(o)||!Number.isInteger(t))throw new Error("n and incx must be integers.");if(typeof e!="number")throw new Error("alpha must be a number.");if(Number.isNaN(e))throw new Error("alpha must not be NaN.");if(!Number.isFinite(e))throw new Error("alpha must be finite.");if(!(a instanceof Float64Array)&&!s)throw new Error("x must be a Float64Array or GpuVector.");if(s&&a.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(t<=0)throw new Error("incx must be positive.");if(Y(r,"dscal",{x:a}),o<=0)return s?{}:{x:a};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");if(e===1)return s?{}:{x:a};let l=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"dscal"]),{hi:n,lo:d}=W(new Float64Array([e])),u=null,f=null,w=null,p=null;try{if(s)u=a._buf,f=a._loBuf;else{let{hi:B,lo:k}=W(a);u=y(r,B,"dscal-xHi",!0),f=y(r,k,"dscal-xLo",!0)}w=T(r,[{value:o,type:"u32"},{value:n[0],type:"f32"},{value:d[0],type:"f32"},{value:t,type:"u32"}],"dscal-params");let c=E(r,l.getBindGroupLayout(0),[u,f,w]),{commandEncoder:h,ts:b}=Rr(r,l,c,Xr(r,o));p=s?null:xr(r,h,u,f),X(r,h);let g=await Z(b);if(s)return g!==void 0?{gpuTimeMs:g}:{};let{hi:v,lo:A}=await vr(p);p=null;let x=Gr(v,A,a);return g!==void 0?{x,gpuTimeMs:g}:{x}}finally{!s&&u&&m(u),!s&&f&&m(f),w&&m(w),p&&m(p)}}async function Ss(r,o,e,a,t,s){let i=e instanceof U,l=t instanceof U;if($(r),Y(r,"sswap",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(a<=0||s<=0)throw new Error("incx and incy must be positive.");if(!(e instanceof Float32Array)&&!(e instanceof U))throw new Error("x must be a Float32Array or GpuVector.");if(!(t instanceof Float32Array)&&!(t instanceof U))throw new Error("y must be a Float32Array or GpuVector.");if(e.constructor!==t.constructor)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return i?{}:{x:e,y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await N(r,"sswap"),d=null,u=null,f=null,w=null,p=null;try{d=i?e._buf:y(r,e,"sswap-x",!0),u=l?t._buf:y(r,t,"sswap-y",!0),f=T(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:s,type:"u32"}],"sswap-params");let c=E(r,n.getBindGroupLayout(0),[d,u,f]),{commandEncoder:h,ts:b}=Rr(r,n,c,Xr(r,o));w=i?null:mr(r,h,d),p=l?null:mr(r,h,u),X(r,h);let g=await Z(b);if(i)return g!==void 0?{gpuTimeMs:g}:{};let v=await fr(w,Float32Array);w=null;let A=await fr(p,Float32Array);return p=null,g!==void 0?{x:v,y:A,gpuTimeMs:g}:{x:v,y:A}}finally{!i&&d&&m(d),!l&&u&&m(u),f&&m(f),w&&m(w),p&&m(p)}}async function Ls(r,o,e,a,t,s){let i=e instanceof U,l=t instanceof U;if($(r),Y(r,"dswap",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(a<=0||s<=0)throw new Error("incx and incy must be positive.");if(!(e instanceof Float64Array)&&!i)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!l)throw new Error("y must be a Float64Array or GpuVector.");if(i&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(l&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(i!==l)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0)return i?{}:{x:e,y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await N(r,"dswap"),d=null,u=null,f=null,w=null,p=null,c=null,h=null;try{if(i)d=e._buf,u=e._loBuf,f=t._buf,w=t._loBuf;else{let G=W(e),H=W(t);d=y(r,G.hi,"dswap-xHi",!0),u=y(r,G.lo,"dswap-xLo",!0),f=y(r,H.hi,"dswap-yHi",!0),w=y(r,H.lo,"dswap-yLo",!0)}p=T(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:s,type:"u32"}],"dswap-params");let b=E(r,n.getBindGroupLayout(0),[d,u,f,w,p]),{commandEncoder:g,ts:v}=Rr(r,n,b,Xr(r,o));c=i?null:xr(r,g,d,u),h=l?null:xr(r,g,f,w),X(r,g);let A=await Z(v);if(i)return A!==void 0?{gpuTimeMs:A}:{};let{hi:x,lo:B}=await vr(c);c=null;let{hi:k,lo:_}=await vr(h);h=null;let I=Float64Array.from(e),S=Float64Array.from(t);for(let G=0;G<o;G++)I[G*a]=t[G*s],S[G*s]=e[G*a];let D=Gr(x,B,I),L=Gr(k,_,S);return A!==void 0?{x:D,y:L,gpuTimeMs:A}:{x:D,y:L}}finally{!i&&d&&m(d),!i&&u&&m(u),!l&&f&&m(f),!l&&w&&m(w),p&&m(p),c&&m(c),h&&m(h)}}async function Ds(r,o,e,a,t,s,i){let l=a instanceof U,n=s instanceof U;if($(r),Y(r,"saxpy",{x:a,y:s}),!Number.isInteger(o)||!Number.isInteger(t)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(typeof e!="number")throw new Error("alpha must be a number.");if(Number.isNaN(e))throw new Error("alpha must not be NaN.");if(!Number.isFinite(e))throw new Error("alpha must be finite.");if(t<=0||i<=0)throw new Error("incx and incy must be positive.");if(!l&&!(a instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!n&&!(s instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(l!==n)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return n?{}:{y:s};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");if(s.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");if(e===0)return n?{}:{y:s};let d=await N(r,"saxpy"),u=null,f=null,w=null,p=null;try{u=l?a._buf:y(r,a,"saxpy-x",!1),f=n?s._buf:y(r,s,"saxpy-y",!0),w=T(r,[{value:o,type:"u32"},{value:e,type:"f32"},{value:t,type:"u32"},{value:i,type:"u32"}],"saxpy-params");let c=E(r,d.getBindGroupLayout(0),[u,f,w]),{commandEncoder:h,ts:b}=Rr(r,d,c,Xr(r,o));p=n?null:mr(r,h,f),X(r,h);let g=await Z(b);if(n)return g!==void 0?{gpuTimeMs:g}:{};let v=await fr(p,Float32Array);return p=null,g!==void 0?{y:v,gpuTimeMs:g}:{y:v}}finally{!l&&u&&m(u),!n&&f&&m(f),w&&m(w),p&&m(p)}}async function Es(r,o,e,a,t,s,i){let l=a instanceof U,n=s instanceof U;if($(r),!Number.isInteger(o)||!Number.isInteger(t)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(typeof e!="number")throw new Error("alpha must be a number.");if(Number.isNaN(e))throw new Error("alpha must not be NaN.");if(!Number.isFinite(e))throw new Error("alpha must be finite.");if(!(a instanceof Float64Array)&&!l)throw new Error("x must be a Float64Array or GpuVector.");if(!(s instanceof Float64Array)&&!n)throw new Error("y must be a Float64Array or GpuVector.");if(l&&a.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(n&&s.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(l!==n)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(t<=0||i<=0)throw new Error("incx and incy must be positive.");if(Y(r,"daxpy",{x:a,y:s}),o<=0)return n?{}:{y:s};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");if(s.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");if(e===0)return n?{}:{y:s};let u=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"daxpy"]),{hi:f,lo:w}=W(new Float64Array([e])),p=null,c=null,h=null,b=null,g=null,v=null;try{if(l)p=a._buf,c=a._loBuf,h=s._buf,b=s._loBuf;else{let D=W(a),L=W(s);p=y(r,D.hi,"daxpy-xHi",!1),c=y(r,D.lo,"daxpy-xLo",!1),h=y(r,L.hi,"daxpy-yHi",!0),b=y(r,L.lo,"daxpy-yLo",!0)}g=T(r,[{value:o,type:"u32"},{value:f[0],type:"f32"},{value:w[0],type:"f32"},{value:t,type:"u32"},{value:i,type:"u32"}],"daxpy-params");let A=E(r,u.getBindGroupLayout(0),[p,c,h,b,g]),{commandEncoder:x,ts:B}=Rr(r,u,A,Xr(r,o));v=n?null:xr(r,x,h,b),X(r,x);let k=await Z(B);if(n)return k!==void 0?{gpuTimeMs:k}:{};let{hi:_,lo:I}=await vr(v);v=null;let S=Gr(_,I,s);return k!==void 0?{y:S,gpuTimeMs:k}:{y:S}}finally{!l&&p&&m(p),!l&&c&&m(c),!n&&h&&m(h),!n&&b&&m(b),g&&m(g),v&&m(v)}}async function Gs(r,o,e,a,t,s){let i=e instanceof U,l=t instanceof U;if($(r),Y(r,"scopy",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(a<=0||s<=0)throw new Error("incx and incy must be positive.");if(!i&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!l&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(i!==l)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return l?{}:{y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await N(r,"scopy"),d=null,u=null,f=null,w=null;try{d=i?e._buf:y(r,e,"scopy-x",!1),u=l?t._buf:y(r,t,"scopy-y",!0),f=T(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:s,type:"u32"}],"scopy-params");let p=E(r,n.getBindGroupLayout(0),[d,u,f]),{commandEncoder:c,ts:h}=Rr(r,n,p,Xr(r,o));w=l?null:mr(r,c,u),X(r,c);let b=await Z(h);if(l)return b!==void 0?{gpuTimeMs:b}:{};let g=await fr(w,Float32Array);return w=null,b!==void 0?{y:g,gpuTimeMs:b}:{y:g}}finally{!i&&d&&m(d),!l&&u&&m(u),f&&m(f),w&&m(w)}}async function Ns(r,o,e,a,t,s){let i=e instanceof U,l=t instanceof U;if($(r),Y(r,"dcopy",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(a<=0||s<=0)throw new Error("incx and incy must be positive.");if(!(e instanceof Float64Array)&&!i)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!l)throw new Error("y must be a Float64Array or GpuVector.");if(i&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(l&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(i!==l)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0)return l?{}:{y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await N(r,"dcopy"),d=null,u=null,f=null,w=null,p=null,c=null;try{if(i)d=e._buf,u=e._loBuf,f=t._buf,w=t._loBuf;else{let _=W(e),I=W(t);d=y(r,_.hi,"dcopy-xHi",!1),u=y(r,_.lo,"dcopy-xLo",!1),f=y(r,I.hi,"dcopy-yHi",!0),w=y(r,I.lo,"dcopy-yLo",!0)}p=T(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:s,type:"u32"}],"dcopy-params");let h=E(r,n.getBindGroupLayout(0),[d,u,f,w,p]),{commandEncoder:b,ts:g}=Rr(r,n,h,Xr(r,o));c=l?null:xr(r,b,f,w),X(r,b);let v=await Z(g);if(l)return v!==void 0?{gpuTimeMs:v}:{};let{hi:A,lo:x}=await vr(c);c=null;let B=Float64Array.from(t);for(let _=0;_<o;_++)B[_*s]=e[_*a];let k=Gr(A,x,B);return v!==void 0?{y:k,gpuTimeMs:v}:{y:k}}finally{!i&&d&&m(d),!i&&u&&m(u),!l&&f&&m(f),!l&&w&&m(w),p&&m(p),c&&m(c)}}async function Ps(r,o,e,a,t,s){let i=e instanceof U,l=t instanceof U;if($(r),Y(r,"sdot",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(a<=0||s<=0)throw new Error("incx and incy must be positive.");if(!i&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!l&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(i!==l)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return{dot:0};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await N(r,"sdot"),d=await N(r,"reduction/sum"),u=null,f=null,w=null,p=null,c=null,h=null;try{u=i?e._buf:y(r,e,"sdot-x",!1),f=l?t._buf:y(r,t,"sdot-y",!1),w=V(r,512,"sdot-partials"),p=ne(r,4,"sdot-result"),c=T(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:s,type:"u32"}],"sdot-params");let b=E(r,n.getBindGroupLayout(0),[u,f,w,c]),g=E(r,d.getBindGroupLayout(0),[w,p]),{commandEncoder:v,ts:A}=Pr(r,[{pipeline:n,bindGroup:b,workgroups:128},{pipeline:d,bindGroup:g,workgroups:1}]);h=mr(r,v,p),X(r,v);let x=fr(h,Float32Array);h=null;let[B,k]=await Promise.all([Z(A),x]);return B!==void 0?{dot:k[0],gpuTimeMs:B}:{dot:k[0]}}finally{!i&&u&&m(u),!l&&f&&m(f),w&&m(w),p&&m(p),c&&m(c),h&&m(h)}}async function Is(r,o,e,a){let t=e instanceof U;if($(r),Y(r,"sasum",{x:e}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return{asum:0};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let s=await N(r,"sasum"),i=await N(r,"reduction/sum"),l=null,n=null,d=null,u=null,f=null;try{l=t?e._buf:y(r,e,"sasum-x",!1),n=V(r,512,"sasum-partials"),d=ne(r,4,"sasum-result"),u=T(r,[{value:o,type:"u32"},{value:a,type:"u32"}],"sasum-params");let w=E(r,s.getBindGroupLayout(0),[l,n,u]),p=E(r,i.getBindGroupLayout(0),[n,d]),{commandEncoder:c,ts:h}=Pr(r,[{pipeline:s,bindGroup:w,workgroups:128},{pipeline:i,bindGroup:p,workgroups:1}]);f=mr(r,c,d),X(r,c);let b=fr(f,Float32Array);f=null;let[g,v]=await Promise.all([Z(h),b]);return g!==void 0?{asum:v[0],gpuTimeMs:g}:{asum:v[0]}}finally{!t&&l&&m(l),n&&m(n),d&&m(d),u&&m(u),f&&m(f)}}async function Ms(r,o,e,a){let t=e instanceof U;if($(r),Y(r,"dasum",{x:e}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(e instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(t&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(o<=0)return{asum:0};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let s=["f64/dekker","f64/utils/abs","f64/utils/add"],i=await N(r,[...s,"dasum"]),l=await N(r,[...s,"reduction/sumF64"]),n=null,d=null,u=null,f=null,w=null,p=null,c=null,h=null;try{if(t)n=e._buf,d=e._loBuf;else{let{hi:S,lo:D}=W(e.map(Math.abs));n=y(r,S,"dasum-xHi",!1),d=y(r,D,"dasum-xLo",!1)}u=V(r,512,"dasum-partialsHi"),f=V(r,512,"dasum-partialsLo"),w=ne(r,4,"dasum-result-hi"),p=ne(r,4,"dasum-result-lo"),c=T(r,[{value:o,type:"u32"},{value:a,type:"u32"}],"dasum-params");let b=E(r,i.getBindGroupLayout(0),[n,d,u,f,c]),g=E(r,l.getBindGroupLayout(0),[u,f,w,p]),{commandEncoder:v,ts:A}=Pr(r,[{pipeline:i,bindGroup:b,workgroups:128},{pipeline:l,bindGroup:g,workgroups:1}]);h=xr(r,v,w,p),X(r,v);let x=vr(h);h=null;let[B,{hi:k,lo:_}]=await Promise.all([Z(A),x]),I=Be(k,_)[0];return B!==void 0?{asum:I,gpuTimeMs:B}:{asum:I}}finally{!t&&n&&m(n),!t&&d&&m(d),u&&m(u),f&&m(f),w&&m(w),p&&m(p),c&&m(c),h&&m(h)}}async function Rs(r,o,e,a,t,s){let i=e instanceof U,l=t instanceof U;if($(r),Y(r,"ddot",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(a<=0||s<=0)throw new Error("incx and incy must be positive.");if(!i&&!(e instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!l&&!(t instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(i&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(l&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(i!==l)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0)return{dot:0};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");let n=["f64/dekker","f64/utils/add"],d=await N(r,[...n,"f64/utils/multiply","ddot"]),u=await N(r,[...n,"reduction/sumF64"]),f=null,w=null,p=null,c=null,h=null,b=null,g=null,v=null,A=null,x=null;try{if(i)f=e._buf,w=e._loBuf,p=t._buf,c=t._loBuf;else{let M=W(e),O=W(t);f=y(r,M.hi,"ddot-xHi",!1),w=y(r,M.lo,"ddot-xLo",!1),p=y(r,O.hi,"ddot-yHi",!1),c=y(r,O.lo,"ddot-yLo",!1)}h=V(r,512,"ddot-partialsHi"),b=V(r,512,"ddot-partialsLo"),g=ne(r,4,"ddot-result-hi"),v=ne(r,4,"ddot-result-lo"),A=T(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:s,type:"u32"}],"ddot-params");let B=E(r,d.getBindGroupLayout(0),[f,w,p,c,h,b,A]),k=E(r,u.getBindGroupLayout(0),[h,b,g,v]),{commandEncoder:_,ts:I}=Pr(r,[{pipeline:d,bindGroup:B,workgroups:128},{pipeline:u,bindGroup:k,workgroups:1}]);x=xr(r,_,g,v),X(r,_);let S=vr(x);x=null;let[D,{hi:L,lo:G}]=await Promise.all([Z(I),S]),H=Be(L,G)[0];return D!==void 0?{dot:H,gpuTimeMs:D}:{dot:H}}finally{!i&&f&&m(f),!i&&w&&m(w),!l&&p&&m(p),!l&&c&&m(c),h&&m(h),b&&m(b),g&&m(g),v&&m(v),A&&m(A),x&&m(x)}}async function Ts(r,o,e,a){let t=e instanceof U;if($(r),Y(r,"snrm2",{x:e}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return{nrm2:0};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let s=await N(r,"snrm2"),i=await N(r,"reduction/scaledSum"),l=null,n=null,d=null,u=null,f=null;try{l=t?e._buf:y(r,e,"snrm2-x",!1),n=V(r,384*4,"snrm2-partials"),d=ne(r,4,"snrm2-result"),u=T(r,[{value:o,type:"u32"},{value:a,type:"u32"}],"snrm2-params");let w=E(r,s.getBindGroupLayout(0),[l,n,u]),p=E(r,i.getBindGroupLayout(0),[n,d]),{commandEncoder:c,ts:h}=Pr(r,[{pipeline:s,bindGroup:w,workgroups:128},{pipeline:i,bindGroup:p,workgroups:1}]);f=mr(r,c,d),X(r,c);let b=fr(f,Float32Array);f=null;let[g,v]=await Promise.all([Z(h),b]),A=v[0];return g!==void 0?{nrm2:A,gpuTimeMs:g}:{nrm2:A}}finally{!t&&l&&m(l),n&&m(n),d&&m(d),u&&m(u),f&&m(f)}}async function js(r,o,e,a){let t=e instanceof U;if($(r),Y(r,"dnrm2",{x:e}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(e instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(t&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(o<=0)return{nrm2:0};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let s=["f64/dekker","f64/utils/abs","f64/utils/greater","f64/utils/add","f64/utils/multiply","f64/utils/divide","f64/utils/sqrt"],i=await N(r,[...s,"dnrm2"]),l=await N(r,[...s,"reduction/scaledSumF64"]),n=null,d=null,u=null,f=null,w=null,p=null,c=null;try{if(t)n=e._buf,d=e._loBuf;else{let{hi:I,lo:S}=W(e);n=y(r,I,"dnrm2-xHi",!1),d=y(r,S,"dnrm2-xLo",!1)}u=V(r,896*4,"dnrm2-partials"),f=ne(r,4,"dnrm2-result-hi"),w=ne(r,4,"dnrm2-result-lo"),p=T(r,[{value:o,type:"u32"},{value:a,type:"u32"}],"dnrm2-params");let h=E(r,i.getBindGroupLayout(0),[n,d,u,p]),b=E(r,l.getBindGroupLayout(0),[u,f,w]),{commandEncoder:g,ts:v}=Pr(r,[{pipeline:i,bindGroup:h,workgroups:128},{pipeline:l,bindGroup:b,workgroups:1}]);c=xr(r,g,f,w),X(r,g);let A=vr(c);c=null;let[x,{hi:B,lo:k}]=await Promise.all([Z(v),A]),_=Be(B,k)[0];return x!==void 0?{nrm2:_,gpuTimeMs:x}:{nrm2:_}}finally{!t&&n&&m(n),!t&&d&&m(d),u&&m(u),f&&m(f),w&&m(w),p&&m(p),c&&m(c)}}async function Hs(r,o,e,a){let t=e instanceof U;if($(r),Y(r,"isamax",{x:e}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return{index:-1};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let s=await N(r,"isamax"),i=await N(r,"reduction/argmax"),l=null,n=null,d=null,u=null,f=null,w=null;try{l=t?e._buf:y(r,e,"isamax-x",!1),n=V(r,512,"isamax-partials-val"),d=V(r,512,"isamax-partials-idx"),u=ne(r,4,"isamax-result"),f=T(r,[{value:o,type:"u32"},{value:a,type:"u32"}],"isamax-params");let p=E(r,s.getBindGroupLayout(0),[l,n,d,f]),c=E(r,i.getBindGroupLayout(0),[n,d,u]),{commandEncoder:h,ts:b}=Pr(r,[{pipeline:s,bindGroup:p,workgroups:128},{pipeline:i,bindGroup:c,workgroups:1}]);w=mr(r,h,u),X(r,h);let g=fr(w,Uint32Array);w=null;let[v,A]=await Promise.all([Z(b),g]),x=A[0];return v!==void 0?{index:x,gpuTimeMs:v}:{index:x}}finally{!t&&l&&m(l),n&&m(n),d&&m(d),u&&m(u),f&&m(f),w&&m(w)}}async function Cs(r,o,e,a){let t=e instanceof U;if($(r),Y(r,"idamax",{x:e}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(e instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(t&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(o<=0)return{index:-1};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let s=["f64/dekker","f64/utils/abs","f64/utils/greater","f64/utils/equal"],i=await N(r,[...s,"idamax"],"idamax_main"),l=await N(r,[...s,"reduction/argmaxF64"],"reduce_f64"),n=null,d=null,u=null,f=null,w=null,p=null,c=null,h=null;try{if(t)n=e._buf,d=e._loBuf;else{let{hi:I,lo:S}=W(e);n=y(r,I,"idamax-xHi",!1),d=y(r,S,"idamax-xLo",!1)}u=V(r,512,"idamax-partials-val-hi"),f=V(r,512,"idamax-partials-val-lo"),w=V(r,512,"idamax-partials-idx"),p=ne(r,4,"idamax-result"),c=T(r,[{value:o,type:"u32"},{value:a,type:"u32"}],"idamax-params");let b=E(r,i.getBindGroupLayout(0),[n,d,u,f,w,c]),g=E(r,l.getBindGroupLayout(0),[u,f,w,p]),{commandEncoder:v,ts:A}=Pr(r,[{pipeline:i,bindGroup:b,workgroups:128},{pipeline:l,bindGroup:g,workgroups:1}]);h=mr(r,v,p),X(r,v);let x=fr(h,Uint32Array);h=null;let[B,k]=await Promise.all([Z(A),x]),_=k[0];return B!==void 0?{index:_,gpuTimeMs:B}:{index:_}}finally{!t&&n&&m(n),!t&&d&&m(d),u&&m(u),f&&m(f),w&&m(w),p&&m(p),c&&m(c),h&&m(h)}}async function Fs(r,o,e,a,t,s,i,l){let n=e instanceof U,d=t instanceof U;if($(r),Y(r,"srot",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(typeof i!="number")throw new Error("c must be a number.");if(typeof l!="number")throw new Error("s must be a number.");if(Number.isNaN(i)||Number.isNaN(l))throw new Error("c and s must not be NaN.");if(!Number.isFinite(i))throw new Error("c must be finite.");if(!Number.isFinite(l))throw new Error("s must be finite.");if(a<=0||s<=0)throw new Error("incx and incy must be positive.");if(!n&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!d&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(n!==d)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return n?{}:{x:e,y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");let u=await N(r,"srot"),f=null,w=null,p=null,c=null,h=null;try{f=n?e._buf:y(r,e,"srot-x",!0),w=d?t._buf:y(r,t,"srot-y",!0),p=T(r,[{value:o,type:"u32"},{value:i,type:"f32"},{value:l,type:"f32"},{value:a,type:"u32"},{value:s,type:"u32"}],"srot-params");let b=E(r,u.getBindGroupLayout(0),[f,w,p]),{commandEncoder:g,ts:v}=Rr(r,u,b,Xr(r,o));c=n?null:mr(r,g,f),h=d?null:mr(r,g,w),X(r,g);let A=await Z(v);if(n)return A!==void 0?{gpuTimeMs:A}:{};let x=fr(c,Float32Array),B=fr(h,Float32Array);c=null,h=null;let[k,_]=await Promise.all([x,B]);return A!==void 0?{x:k,y:_,gpuTimeMs:A}:{x:k,y:_}}finally{!n&&f&&m(f),!d&&w&&m(w),p&&m(p),c&&m(c),h&&m(h)}}async function Os(r,o,e,a,t,s,i,l){let n=e instanceof U,d=t instanceof U;if($(r),Y(r,"drot",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(typeof i!="number")throw new Error("c must be a number.");if(typeof l!="number")throw new Error("s must be a number.");if(Number.isNaN(i)||Number.isNaN(l))throw new Error("c and s must not be NaN.");if(!Number.isFinite(i))throw new Error("c must be finite.");if(!Number.isFinite(l))throw new Error("s must be finite.");if(a<=0||s<=0)throw new Error("incx and incy must be positive.");if(!(e instanceof Float64Array)&&!n)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!d)throw new Error("y must be a Float64Array or GpuVector.");if(n&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(d&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(n!==d)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0)return n?{}:{x:e,y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");let f=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"drot"]),{hi:w,lo:p}=W(new Float64Array([i])),{hi:c,lo:h}=W(new Float64Array([l])),b=null,g=null,v=null,A=null,x=null,B=null,k=null;try{if(n)b=e._buf,g=e._loBuf,v=t._buf,A=t._loBuf;else{let C=W(e),Q=W(t);b=y(r,C.hi,"drot-xHi",!0),g=y(r,C.lo,"drot-xLo",!0),v=y(r,Q.hi,"drot-yHi",!0),A=y(r,Q.lo,"drot-yLo",!0)}x=T(r,[{value:o,type:"u32"},{value:w[0],type:"f32"},{value:p[0],type:"f32"},{value:c[0],type:"f32"},{value:h[0],type:"f32"},{value:a,type:"u32"},{value:s,type:"u32"}],"drot-params");let _=E(r,f.getBindGroupLayout(0),[b,g,v,A,x]),{commandEncoder:I,ts:S}=Rr(r,f,_,Xr(r,o));B=n?null:xr(r,I,b,g),k=d?null:xr(r,I,v,A),X(r,I);let D=await Z(S);if(n)return D!==void 0?{gpuTimeMs:D}:{};let{hi:L,lo:G}=await vr(B);B=null;let{hi:H,lo:M}=await vr(k);k=null;let O=Gr(L,G,e),j=Gr(H,M,t);return D!==void 0?{x:O,y:j,gpuTimeMs:D}:{x:O,y:j}}finally{!n&&b&&m(b),!n&&g&&m(g),!d&&v&&m(v),!d&&A&&m(A),x&&m(x),B&&m(B),k&&m(k)}}async function Ws(r,o,e,a,t,s,i){let l=e instanceof U,n=t instanceof U;if($(r),Y(r,"srotm",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(!(i instanceof Float32Array)||i.length!==5)throw new Error("param must be a Float32Array of length 5.");if(i[0]!==-2&&i[0]!==-1&&i[0]!==0&&i[0]!==1)throw new Error("param[0] (flag) must be one of -2, -1, 0, or 1.");if(a<=0||s<=0)throw new Error("incx and incy must be positive.");if(!l&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!n&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(l!==n)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0||i[0]===-2)return l?{}:{x:e,y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");let d=await N(r,"srotm"),u=null,f=null,w=null,p=null,c=null,h=null;try{u=l?e._buf:y(r,e,"srotm-x",!0),f=n?t._buf:y(r,t,"srotm-y",!0),w=y(r,i,"srotm-param",!1),p=T(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:s,type:"u32"}],"srotm-params");let b=E(r,d.getBindGroupLayout(0),[u,f,w,p]),{commandEncoder:g,ts:v}=Rr(r,d,b,Xr(r,o));c=l?null:mr(r,g,u),h=n?null:mr(r,g,f),X(r,g);let A=await Z(v);if(l)return A!==void 0?{gpuTimeMs:A}:{};let x=fr(c,Float32Array),B=fr(h,Float32Array);c=null,h=null;let[k,_]=await Promise.all([x,B]);return A!==void 0?{x:k,y:_,gpuTimeMs:A}:{x:k,y:_}}finally{!l&&u&&m(u),!n&&f&&m(f),w&&m(w),p&&m(p),c&&m(c),h&&m(h)}}async function qs(r,o,e,a,t,s,i){let l=e instanceof U,n=t instanceof U;if($(r),Y(r,"drotm",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(!(i instanceof Float64Array)||i.length!==5)throw new Error("param must be a Float64Array of length 5.");if(i[0]!==-2&&i[0]!==-1&&i[0]!==0&&i[0]!==1)throw new Error("param[0] (flag) must be one of -2, -1, 0, or 1.");if(a<=0||s<=0)throw new Error("incx and incy must be positive.");if(!(e instanceof Float64Array)&&!l)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!n)throw new Error("y must be a Float64Array or GpuVector.");if(l&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(n&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(l!==n)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0||i[0]===-2)return l?{}:{x:e,y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");let u=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"drotm"]),{hi:f,lo:w}=W(i),p=null,c=null,h=null,b=null,g=null,v=null,A=null,x=null,B=null;try{if(l)p=e._buf,c=e._loBuf,h=t._buf,b=t._loBuf;else{let j=W(e),C=W(t);p=y(r,j.hi,"drotm-xHi",!0),c=y(r,j.lo,"drotm-xLo",!0),h=y(r,C.hi,"drotm-yHi",!0),b=y(r,C.lo,"drotm-yLo",!0)}g=y(r,f,"drotm-paramHi",!1),v=y(r,w,"drotm-paramLo",!1),A=T(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:s,type:"u32"}],"drotm-params");let k=E(r,u.getBindGroupLayout(0),[p,c,h,b,g,v,A]),{commandEncoder:_,ts:I}=Rr(r,u,k,Xr(r,o));x=l?null:xr(r,_,p,c),B=n?null:xr(r,_,h,b),X(r,_);let S=await Z(I);if(l)return S!==void 0?{gpuTimeMs:S}:{};let{hi:D,lo:L}=await vr(x);x=null;let{hi:G,lo:H}=await vr(B);B=null;let M=Gr(D,L,e),O=Gr(G,H,t);return S!==void 0?{x:M,y:O,gpuTimeMs:S}:{x:M,y:O}}finally{!l&&p&&m(p),!l&&c&&m(c),!n&&h&&m(h),!n&&b&&m(b),g&&m(g),v&&m(v),A&&m(A),x&&m(x),B&&m(B)}}var ml=["f64/dekker","f64/utils/add","f64/utils/multiply","reduce_partials_f64"];function Ks(r,o){return Math.min(Math.ceil(o/64),r.limits.maxComputeWorkgroupsPerDimension)}async function gt(r,o,e,a,t,s){let i=await N(r,"reduce_partials"),l=V(r,16,`${s}-unread`),n=T(r,[{value:e,type:"u32"},{value:0,type:"u32"},{value:a,type:"u32"},{value:0,type:"f32"},{value:t,type:"f32"}],`${s}-params`),d=E(r,i.getBindGroupLayout(0),[l,o,n]);return{buffers:[l,n],pass:{pipeline:i,bindGroup:d,workgroups:Ks(r,e)}}}async function bt(r,o,e,a,t,s,i,l){let n=await N(r,ml,"reduce_partials_f64"),d=V(r,16,`${l}-unread`),u=T(r,[{value:a,type:"u32"},{value:0,type:"u32"},{value:t,type:"u32"},{value:0,type:"f32"},{value:0,type:"f32"},{value:s,type:"f32"},{value:i,type:"f32"}],`${l}-params`),f=E(r,n.getBindGroupLayout(0),[d,d,o,e,u]);return{buffers:[d,u],pass:{pipeline:n,bindGroup:f,workgroups:Ks(r,a)}}}async function zs(r,o,e,a,t,s,i,l,n,d,u,f,w="row-major"){let p=s instanceof rr,c=l instanceof U,h=u instanceof U;if($(r),Y(r,"sgemv",{A:s,x:l,y:u}),o!=="no-transpose"&&o!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(w!=="row-major"&&w!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof t!="number")throw new Error("alpha must be a number.");if(Number.isNaN(t))throw new Error("alpha must not be NaN.");if(!Number.isFinite(t))throw new Error("alpha must be finite.");if(typeof d!="number")throw new Error("beta must be a number.");if(Number.isNaN(d))throw new Error("beta must not be NaN.");if(!Number.isFinite(d))throw new Error("beta must be finite.");if(!Number.isInteger(e)||!Number.isInteger(a)||!Number.isInteger(n)||!Number.isInteger(f)||!Number.isInteger(i))throw new Error("m, n, incx, incy, and lda must be integers.");if(n<=0||f<=0)throw new Error("incx and incy must be positive.");if(!p&&!(s instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!c&&!(l instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!h&&!(u instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(c!==h)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(c&&!p)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(p&&!c)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(c&&l._buf===u._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(p&&h&&s._buf===u._buf)throw new Error("A and y must not reference the same GPU buffer.");if(p&&i!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(p&&(s.rows<e||s.cols<a))throw new Error("A is too small for the given m and n.");if(e<0||a<0)throw new Error("m and n must be non-negative.");if(e===0||a===0)return h?{}:{y:u};(p?s.layout:w)==="column-major"&&([e,a]=[a,e],o=o==="no-transpose"?"transpose":"no-transpose");let g=o==="no-transpose",v=g?a:e,A=g?e:a;if(i<a)throw new Error("lda must be >= n.");if(!p&&s.length<(e-1)*i+a)throw new Error("A does not have enough elements for the given m, n, and lda.");if(l.length<(v-1)*n+1)throw new Error("x does not have enough elements for the given dimensions and incx.");if(u.length<(A-1)*f+1)throw new Error("y does not have enough elements for the given dimensions and incy.");if(t===0&&d===1)return h?{}:{y:u};let x=t===0,k=x?null:await N(r,g?"sgemv_n":"sgemv_t"),_=g?1:Math.ceil(e/256),I=!x&&_>1?await N(r,"reduce_partials"):null,S=null,D=null,L=null,G=null,H=null,M=null,O=null;try{L=h?u._buf:y(r,u,"sgemv-y",!0),x||(S=p?s._buf:y(r,s,"sgemv-A",!1),D=c?l._buf:y(r,l,"sgemv-x",!1));let j;x?(O=await gt(r,L,A,f,d,"sgemv-scale"),j=[O.pass]):g?(G=T(r,[{value:e,type:"u32"},{value:a,type:"u32"},{value:t,type:"f32"},{value:d,type:"f32"},{value:n,type:"u32"},{value:f,type:"u32"},{value:i,type:"u32"}],"sgemv-params"),j=[{pipeline:k,bindGroup:E(r,k.getBindGroupLayout(0),[S,D,L,G]),workgroups:Math.min(e,r.limits.maxComputeWorkgroupsPerDimension)}]):(_>1&&(H=V(r,_*a*4,"sgemv-partials"),M=T(r,[{value:a,type:"u32"},{value:_,type:"u32"},{value:f,type:"u32"},{value:t,type:"f32"},{value:d,type:"f32"}],"sgemv-reduce-params")),G=T(r,[{value:e,type:"u32"},{value:a,type:"u32"},{value:t,type:"f32"},{value:d,type:"f32"},{value:n,type:"u32"},{value:f,type:"u32"},{value:i,type:"u32"},{value:256,type:"u32"},{value:_>1?0:1,type:"u32"}],"sgemv-t-params"),j=[{pipeline:k,bindGroup:E(r,k.getBindGroupLayout(0),[S,D,H??L,G]),workgroups:{x:tr(r,Math.ceil(a/64),"sgemv","x"),y:tr(r,_,"sgemv","y")}}],_>1&&j.push({pipeline:I,bindGroup:E(r,I.getBindGroupLayout(0),[H,L,M]),workgroups:Math.min(Math.ceil(a/64),r.limits.maxComputeWorkgroupsPerDimension)}));let{commandEncoder:C,ts:Q}=Pr(r,j),z=h?null:mr(r,C,L);X(r,C);let F=await Z(Q);if(h)return F!==void 0?{gpuTimeMs:F}:{};let R=await fr(z,Float32Array);return F!==void 0?{y:R,gpuTimeMs:F}:{y:R}}finally{!p&&S&&m(S),!c&&D&&m(D),!h&&L&&m(L),G&&m(G),H&&m(H),M&&m(M),O&&m(...O.buffers)}}async function Jr(r,o,e,a,t){let s=await N(r,"gather_strided"),i=V(r,e*4,t),l=T(r,[{value:e,type:"u32"},{value:a,type:"u32"}],`${t}-params`),n=E(r,s.getBindGroupLayout(0),[o,i,l]),d=Math.min(Math.ceil(e/64),r.limits.maxComputeWorkgroupsPerDimension);return{buffer:i,params:l,pass:{pipeline:s,bindGroup:n,workgroups:d}}}function je(r,o){return r>1&&(o>=2048||o>=1024&&r>=8)}async function Vs(r,o,e,a,t,s,i,l,n,d,u,f="row-major"){let w=i instanceof U,p=d instanceof U,c=t instanceof rr;if($(r),Y(r,"ssymv",{A:t,x:i,y:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(f!=="row-major"&&f!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(l)||!Number.isInteger(u)||!Number.isInteger(s))throw new Error("n, incx, incy, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(typeof n!="number")throw new Error("beta must be a number.");if(Number.isNaN(n))throw new Error("beta must not be NaN.");if(!Number.isFinite(n))throw new Error("beta must be finite.");if(l<=0||u<=0)throw new Error("incx and incy must be positive.");if(s<e)throw new Error("lda must be >= n.");if(!c&&!(t instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!w&&!(i instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!p&&!(d instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(w!==p)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(w&&!c)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(c&&!w)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(w&&i._buf===d._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(c&&s!==t.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(c&&(t.rows<e||t.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return p?{}:{y:d};if(!c&&t.length<(e-1)*s+e)throw new Error("A does not have enough elements for the given n and lda.");if(i.length<(e-1)*l+1)throw new Error("x does not have enough elements for the given n and incx.");if(d.length<(e-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");let b=(c?t.layout:f)==="column-major"?o==="upper":o==="lower";if(a===0&&n===1)return p?{}:{y:d};let g=a===0,v=g?null:await N(r,"ssymv"),A=g?null:await N(r,"reduce_partials"),x=Math.ceil(e/32),B=null,k=null,_=null,I=null,S=null,D=null,L=null,G=null;try{_=p?d._buf:y(r,d,"ssymv-y",!0);let H;if(g)G=await gt(r,_,e,u,n,"ssymv-scale"),H=[G.pass];else{B=c?t._buf:y(r,t,"ssymv-A",!1),k=w?i._buf:y(r,i,"ssymv-x",!1),l>1&&(L=await Jr(r,k,e,l,"ssymv-x-packed")),S=V(r,x*e*4,"ssymv-partials"),I=T(r,[{value:e,type:"u32"},{value:s,type:"u32"},{value:b?0:1,type:"u32"},{value:x,type:"u32"}],"ssymv-params"),D=T(r,[{value:e,type:"u32"},{value:x,type:"u32"},{value:u,type:"u32"},{value:a,type:"f32"},{value:n,type:"f32"}],"ssymv-reduce-params");let z=x*(x+1)/2,F=r.limits.maxComputeWorkgroupsPerDimension,R=Math.min(z,F),P=tr(r,Math.ceil(z/R),"ssymv","y");H=[...L?[L.pass]:[],{pipeline:v,bindGroup:E(r,v.getBindGroupLayout(0),[B,L?L.buffer:k,S,I]),workgroups:{x:R,y:P}},{pipeline:A,bindGroup:E(r,A.getBindGroupLayout(0),[S,_,D]),workgroups:Math.min(Math.ceil(e/64),r.limits.maxComputeWorkgroupsPerDimension)}]}let{commandEncoder:M,ts:O}=Pr(r,H),j=p?null:mr(r,M,_);X(r,M);let C=await Z(O);if(p)return C!==void 0?{gpuTimeMs:C}:{};let Q=await fr(j,Float32Array);return C!==void 0?{y:Q,gpuTimeMs:C}:{y:Q}}finally{!c&&B&&m(B),!w&&k&&m(k),!p&&_&&m(_),I&&m(I),S&&m(S),D&&m(D),L&&m(L.buffer,L.params),G&&m(...G.buffers)}}async function Us(r,o,e,a,t,s,i,l,n,d,u,f="row-major"){let w=l instanceof U,p=d instanceof U,c=s instanceof rr,h=a==="unit";if($(r),Y(r,"strmv",{A:s,x:l,y:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!h&&a!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(f!=="row-major"&&f!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(u)||!Number.isInteger(i))throw new Error("n, incx, incy, and lda must be integers.");if(n<=0||u<=0)throw new Error("incx and incy must be positive.");if(i<t)throw new Error("lda must be >= n.");if(!c&&!(s instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!w&&!(l instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!p&&!(d instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(w!==p)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(w&&l._buf===d._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(w&&!c)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(c&&!w)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(c&&p&&s._buf===d._buf)throw new Error("A and y must not reference the same GPU buffer.");if(c&&i!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(c&&(s.rows<t||s.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return p?{}:{y:d};if(!c&&s.length<(t-1)*i+t)throw new Error("A does not have enough elements for the given n and lda.");if(l.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");if(d.length<(t-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");let g=(c?s.layout:f)==="column-major",v=g?o==="upper":o==="lower",x=!(g?e==="transpose":e==="no-transpose"),B=x?Math.ceil(t/256):1,k=await N(r,x?"strmv_t":"strmv"),_=B>1?await N(r,"reduce_partials"):null,I=null,S=null,D=null,L=null,G=null,H=null,M=null;try{I=c?s._buf:y(r,s,"strmv-A",!1),S=w?l._buf:y(r,l,"strmv-x",!1),D=p?d._buf:y(r,d,"strmv-y",!0),n>1&&(M=await Jr(r,S,t,n,"strmv-x-packed"));let O=M?M.buffer:S,j=M?1:n,C;x?(B>1&&(G=V(r,B*t*4,"strmv-partials"),H=T(r,[{value:t,type:"u32"},{value:B,type:"u32"},{value:u,type:"u32"},{value:1,type:"f32"},{value:0,type:"f32"}],"strmv-reduce-params")),L=T(r,[{value:t,type:"u32"},{value:j,type:"u32"},{value:u,type:"u32"},{value:i,type:"u32"},{value:v?0:1,type:"u32"},{value:h?1:0,type:"u32"},{value:256,type:"u32"},{value:B>1?0:1,type:"u32"}],"strmv-t-params"),C=[{pipeline:k,bindGroup:E(r,k.getBindGroupLayout(0),[I,O,G??D,L]),workgroups:{x:tr(r,Math.ceil(t/64),"strmv","x"),y:tr(r,B,"strmv","y")}}],B>1&&C.push({pipeline:_,bindGroup:E(r,_.getBindGroupLayout(0),[G,D,H]),workgroups:Math.min(Math.ceil(t/64),r.limits.maxComputeWorkgroupsPerDimension)})):(L=T(r,[{value:t,type:"u32"},{value:j,type:"u32"},{value:u,type:"u32"},{value:i,type:"u32"},{value:0,type:"u32"},{value:v?0:1,type:"u32"},{value:h?1:0,type:"u32"}],"strmv-params"),C=[{pipeline:k,bindGroup:E(r,k.getBindGroupLayout(0),[I,O,D,L]),workgroups:Math.min(t,r.limits.maxComputeWorkgroupsPerDimension)}]),M&&C.unshift(M.pass);let{commandEncoder:Q,ts:z}=Pr(r,C),F=p?null:mr(r,Q,D);X(r,Q);let R=await Z(z);if(p)return R!==void 0?{gpuTimeMs:R}:{};let P=await fr(F,Float32Array);return R!==void 0?{y:P,gpuTimeMs:R}:{y:P}}finally{!c&&I&&m(I),!w&&S&&m(S),!p&&D&&m(D),L&&m(L),G&&m(G),H&&m(H),M&&m(M.buffer,M.params)}}var Zs=r=>!Number.isFinite(Math.fround(r));function $e(r,o,e=1){for(let a=0;a<o;a++)if(Zs(r[a*e]))return!0;return!1}function Ye(r,o,e,a,t){let s=t?1:0;for(let i=0;i<o;i++){let l=i*e+(a?0:i+s),n=i*e+(a?i+1-s:o);for(let d=l;d<n;d++)if(Zs(r[d]))return!0}return!1}function pl(r,o,e){let a=new ArrayBuffer(r*o),t=new DataView(a);for(let s=0;s<r;s++){let i=e(s),l=s*o;i.forEach((n,d)=>t.setUint32(l+d*4,n,!0))}return a}var Xs=48,$s=2;function Ys(r,o,e){let a=r.createBuffer({label:e,size:o.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return r.queue.writeBuffer(a,0,o),a}async function Js(r,o,e,a,t,s,i,l,n,d="row-major"){let u=l instanceof U,f=s instanceof rr,w=a==="unit";if($(r),Y(r,"strsv",{A:s,x:l}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!w&&a!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(d!=="row-major"&&d!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(i))throw new Error("n, incx, and lda must be integers.");if(n<=0)throw new Error("incx must be positive.");if(i<t)throw new Error("lda must be >= n.");if(!f&&!(s instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!u&&!(l instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(u&&!f)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(f&&!u)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(f&&u&&s._buf===l._buf)throw new Error("A and x must not reference the same GPU buffer.");if(f&&i!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(f&&(s.rows<t||s.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return u?{}:{x:l};if(!f&&s.length<(t-1)*i+t)throw new Error("A does not have enough elements for the given n and lda.");if(l.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");let c=(f?s.layout:d)==="column-major",h=c?o==="upper":o==="lower",b=c?e==="transpose":e==="no-transpose",g=await N(r,"strsv_invert_block"),v=await N(r,"strsv_step"),A=await N(r,"scatter_strided"),x=b===h,B=[];for(let z=0;z<t;z+=64)B.push(z);x||B.reverse();let k=B.length,_=r.limits.minUniformBufferOffsetAlignment,I=k>$s&&!u&&($e(l,t,n)||Ye(s,t,i,h,w)),S=k<=$s||I,D=z=>pl(k,_,F=>{let R=F*64,P=Math.min(R+64,t),J=x?P:0,ar=x?t-P:R;return[n,i,b?0:1,F,R,P,J,ar,z]}),L=null,G=null,H=null,M=null,O=null,j=null,C=null,Q=[];try{L=f?s._buf:y(r,s,"strsv-A",!1),G=u?l._buf:y(r,l,"strsv-x",!0);let{commandEncoder:z,querySet:F,passDescriptor:R}=Ur(r),P=z.beginComputePass(R);if(S){let or=await N(r,"strsm_small");M=V(r,t*4,"strsv-sol"),k>1&&(O=Ys(r,D(1),"strsv-step-params"));let nr=b?i:1,ur=b?1:i;for(let K of B){let dr=K/64,er=Math.min(K+64,t),hr=er-K,Sr=x?t-er:K,cr=T(r,[{value:hr,type:"u32"},{value:1,type:"u32"},{value:K*(nr+ur),type:"u32"},{value:nr,type:"u32"},{value:ur,type:"u32"},{value:K*n,type:"u32"},{value:n,type:"u32"},{value:0,type:"u32"},{value:x?0:1,type:"u32"},{value:w?1:0,type:"u32"},{value:1,type:"f32"},{value:Sr>0?1:0,type:"u32"},{value:b?0:1,type:"u32"}],"strsv-solve-params");Q.push(cr),P.setPipeline(or),P.setBindGroup(0,E(r,or.getBindGroupLayout(0),[L,G,cr,{buffer:M,offset:K*4,size:hr*4}])),P.dispatchWorkgroups(1),Sr!==0&&(P.setPipeline(v),P.setBindGroup(0,E(r,v.getBindGroupLayout(0),[L,L,G,M,{buffer:O,offset:dr*_,size:Xs}])),P.dispatchWorkgroups(tr(r,Math.ceil(Sr/64),"strsv")))}}else{H=V(r,k*64*64*4,"strsv-Ainv"),M=V(r,t*4,"strsv-sol"),O=Ys(r,D(0),"strsv-step-params"),j=T(r,[{value:t,type:"u32"},{value:i,type:"u32"},{value:b?0:1,type:"u32"},{value:h?0:1,type:"u32"},{value:w?1:0,type:"u32"}],"strsv-invert-params"),C=T(r,[{value:t,type:"u32"},{value:n,type:"u32"}],"strsv-scatter-params"),P.setPipeline(g),P.setBindGroup(0,E(r,g.getBindGroupLayout(0),[L,H,j])),P.dispatchWorkgroups(k),P.setPipeline(v);for(let or of B){let nr=or/64,ur=Math.min(or+64,t),K=x?t-ur:or;P.setBindGroup(0,E(r,v.getBindGroupLayout(0),[L,H,G,M,{buffer:O,offset:nr*_,size:Xs}])),P.dispatchWorkgroups(tr(r,Math.max(1,Math.ceil(K/64)),"strsv"))}P.setPipeline(A),P.setBindGroup(0,E(r,A.getBindGroupLayout(0),[M,G,C])),P.dispatchWorkgroups(Math.min(Math.ceil(t/64),r.limits.maxComputeWorkgroupsPerDimension))}P.end();let J=zr(r,z,F),ar=u?null:mr(r,z,G);X(r,z);let ir=await Z(J);if(u)return ir!==void 0?{gpuTimeMs:ir}:{};let sr=await fr(ar,Float32Array);return ir!==void 0?{x:sr,gpuTimeMs:ir}:{x:sr}}finally{!f&&L&&m(L),!u&&G&&m(G),H&&m(H),M&&m(M),O&&m(O),j&&m(j),C&&m(C),m(Q)}}async function Qs(r,o,e,a,t,s,i,l,n,d,u="row-major"){let f=n instanceof rr;if($(r),Y(r,"sger",{A:n,x:t,y:i}),u!=="row-major"&&u!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(!Number.isInteger(o)||!Number.isInteger(e)||!Number.isInteger(s)||!Number.isInteger(l)||!Number.isInteger(d))throw new Error("m, n, incx, incy, and lda must be integers.");if(s<=0||l<=0)throw new Error("incx and incy must be positive.");if(!f&&!(n instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(f&&d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(f&&(n.rows<o||n.cols<e))throw new Error("A is too small for the given m and n.");(f?n.layout:u)==="column-major"&&([o,e]=[e,o],[t,i]=[i,t],[s,l]=[l,s]);let p=t instanceof U,c=i instanceof U;if(d<e)throw new Error("lda must be >= n.");if(!p&&!(t instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!c&&!(i instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(p!==c)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(p&&!f)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(f&&!p)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(f&&p&&n._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(f&&c&&n._buf===i._buf)throw new Error("A and y must not reference the same GPU buffer.");if(o<0||e<0)throw new Error("m and n must be non-negative.");if(o===0||e===0)return f?{}:{A:n};if(!f&&n.length<(o-1)*d+e)throw new Error("A does not have enough elements for the given m, n, and lda.");if(t.length<(o-1)*s+1)throw new Error("x does not have enough elements for the given m and incx.");if(i.length<(e-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");if(a===0)return f?{}:{A:n};let h=await N(r,"sger"),b=null,g=null,v=null,A=null,x=null;try{b=p?t._buf:y(r,t,"sger-x",!1),g=c?i._buf:y(r,i,"sger-y",!1),v=f?n._buf:y(r,n,"sger-A",!0),l>1&&(x=await Jr(r,g,e,l,"sger-y-packed")),A=T(r,[{value:o,type:"u32"},{value:e,type:"u32"},{value:a,type:"f32"},{value:s,type:"u32"},{value:x?1:l,type:"u32"},{value:d,type:"u32"}],"sger-params");let B=E(r,h.getBindGroupLayout(0),[b,x?x.buffer:g,v,A]),k=Math.min(o,r.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:_,ts:I}=Pr(r,[...x?[x.pass]:[],{pipeline:h,bindGroup:B,workgroups:k}]),S=f?null:mr(r,_,v);X(r,_);let D=await Z(I);if(f)return D!==void 0?{gpuTimeMs:D}:{};let L=await fr(S,Float32Array);return D!==void 0?{A:L,gpuTimeMs:D}:{A:L}}finally{!p&&b&&m(b),!c&&g&&m(g),!f&&v&&m(v),A&&m(A),x&&m(x.buffer,x.params)}}async function ri(r,o,e,a,t,s,i,l,n,d,u="row-major"){let f=n instanceof rr;if($(r),Y(r,"dger",{A:n,x:t,y:i}),u!=="row-major"&&u!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(!Number.isInteger(o)||!Number.isInteger(e)||!Number.isInteger(s)||!Number.isInteger(l)||!Number.isInteger(d))throw new Error("m, n, incx, incy, and lda must be integers.");if(s<=0||l<=0)throw new Error("incx and incy must be positive.");if(!f&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(f&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(f&&d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(f&&(n.rows<o||n.cols<e))throw new Error("A is too small for the given m and n.");(f?n.layout:u)==="column-major"&&([o,e]=[e,o],[t,i]=[i,t],[s,l]=[l,s]);let p=t instanceof U,c=i instanceof U;if(d<e)throw new Error("lda must be >= n.");if(!p&&!(t instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!c&&!(i instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(p&&t.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(c&&i.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(p!==c)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(p&&!f)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(f&&!p)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(f&&p&&n._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(f&&c&&n._buf===i._buf)throw new Error("A and y must not reference the same GPU buffer.");if(o<0||e<0)throw new Error("m and n must be non-negative.");if(o===0||e===0)return f?{}:{A:n};if(!f&&n.length<(o-1)*d+e)throw new Error("A does not have enough elements for the given m, n, and lda.");if(t.length<(o-1)*s+1)throw new Error("x does not have enough elements for the given m and incx.");if(i.length<(e-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");if(a===0)return f?{}:{A:n};let b=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"dger"],"dger_main"),{hi:g,lo:v}=W(new Float64Array([a])),A=null,x=null,B=null,k=null,_=null,I=null,S=null,D=null,L=null,G=null;try{if(p)A=t._buf,x=t._loBuf,B=i._buf,k=i._loBuf,_=n._buf,I=n._loBuf;else{let R=W(t),P=W(i),J=W(n);A=y(r,R.hi,"dger-xHi",!1),x=y(r,R.lo,"dger-xLo",!1),B=y(r,P.hi,"dger-yHi",!1),k=y(r,P.lo,"dger-yLo",!1),_=y(r,J.hi,"dger-AHi",!0),I=y(r,J.lo,"dger-ALo",!0)}je(l,o)&&(D=await Jr(r,B,e,l,"dger-yHi-packed"),L=await Jr(r,k,e,l,"dger-yLo-packed")),S=T(r,[{value:o,type:"u32"},{value:e,type:"u32"},{value:g[0],type:"f32"},{value:v[0],type:"f32"},{value:s,type:"u32"},{value:D?1:l,type:"u32"},{value:d,type:"u32"}],"dger-params");let H=E(r,b.getBindGroupLayout(0),[A,x,D?D.buffer:B,L?L.buffer:k,_,I,S]),M=Math.min(o,r.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:O,ts:j}=Pr(r,[...D?[D.pass,L.pass]:[],{pipeline:b,bindGroup:H,workgroups:M}]);G=f?null:xr(r,O,_,I),X(r,O);let C=await Z(j);if(f)return C!==void 0?{gpuTimeMs:C}:{};let{hi:Q,lo:z}=await vr(G);G=null;let F=Gr(Q,z,n);return C!==void 0?{A:F,gpuTimeMs:C}:{A:F}}finally{D&&m(D.buffer,D.params),L&&m(L.buffer,L.params),!p&&A&&m(A),!p&&x&&m(x),!c&&B&&m(B),!c&&k&&m(k),!f&&_&&m(_),!f&&I&&m(I),S&&m(S),G&&m(G)}}async function ei(r,o,e,a,t,s,i,l,n="row-major"){let d=t instanceof U,u=i instanceof rr;if($(r),Y(r,"ssyr",{A:i,x:t}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(n!=="row-major"&&n!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(s)||!Number.isInteger(l))throw new Error("n, incx, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(s<=0)throw new Error("incx must be positive.");if(l<e)throw new Error("lda must be >= n.");if(!u&&!(i instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!d&&!(t instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(d&&!u)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(u&&!d)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(u&&d&&i._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(u&&l!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(u&&(i.rows<e||i.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return u?{}:{A:i};if(!u&&i.length<(e-1)*l+e)throw new Error("A does not have enough elements for the given n and lda.");if(t.length<(e-1)*s+1)throw new Error("x does not have enough elements for the given n and incx.");let w=(u?i.layout:n)==="column-major"?o==="upper":o==="lower";if(a===0)return u?{}:{A:i};let p=await N(r,"ssyr"),c=null,h=null,b=null,g=null;try{c=d?t._buf:y(r,t,"ssyr-x",!1),h=u?i._buf:y(r,i,"ssyr-A",!0),s>1&&(g=await Jr(r,c,e,s,"ssyr-x-packed")),b=T(r,[{value:e,type:"u32"},{value:a,type:"f32"},{value:g?1:s,type:"u32"},{value:l,type:"u32"},{value:w?0:1,type:"u32"}],"ssyr-params");let v=E(r,p.getBindGroupLayout(0),[g?g.buffer:c,h,b]),A=Math.min(e,r.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:x,ts:B}=Pr(r,[...g?[g.pass]:[],{pipeline:p,bindGroup:v,workgroups:A}]),k=u?null:mr(r,x,h);X(r,x);let _=await Z(B);if(u)return _!==void 0?{gpuTimeMs:_}:{};let I=await fr(k,Float32Array);return _!==void 0?{A:I,gpuTimeMs:_}:{A:I}}finally{!d&&c&&m(c),!u&&h&&m(h),b&&m(b),g&&m(g.buffer,g.params)}}async function ti(r,o,e,a,t,s,i,l,n="row-major"){let d=t instanceof U,u=i instanceof rr;if($(r),Y(r,"dsyr",{A:i,x:t}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(n!=="row-major"&&n!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(s)||!Number.isInteger(l))throw new Error("n, incx, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(s<=0)throw new Error("incx must be positive.");if(l<e)throw new Error("lda must be >= n.");if(!u&&!(i instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(u&&i.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!d&&!(t instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(d&&t.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(d&&!u)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(u&&!d)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(u&&d&&i._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(u&&l!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(u&&(i.rows<e||i.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return u?{}:{A:i};if(!u&&i.length<(e-1)*l+e)throw new Error("A does not have enough elements for the given n and lda.");if(t.length<(e-1)*s+1)throw new Error("x does not have enough elements for the given n and incx.");let w=(u?i.layout:n)==="column-major"?o==="upper":o==="lower";if(a===0)return u?{}:{A:i};let c=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"dsyr"],"dsyr_main"),{hi:h,lo:b}=W(new Float64Array([a])),g=null,v=null,A=null,x=null,B=null,k=null,_=null,I=null;try{if(d)g=t._buf,v=t._loBuf,A=i._buf,x=i._loBuf;else{let C=W(t),Q=W(i);g=y(r,C.hi,"dsyr-xHi",!1),v=y(r,C.lo,"dsyr-xLo",!1),A=y(r,Q.hi,"dsyr-AHi",!0),x=y(r,Q.lo,"dsyr-ALo",!0)}je(s,e)&&(k=await Jr(r,g,e,s,"dsyr-xHi-packed"),_=await Jr(r,v,e,s,"dsyr-xLo-packed")),B=T(r,[{value:e,type:"u32"},{value:h[0],type:"f32"},{value:b[0],type:"f32"},{value:k?1:s,type:"u32"},{value:l,type:"u32"},{value:w?0:1,type:"u32"}],"dsyr-params");let S=E(r,c.getBindGroupLayout(0),[k?k.buffer:g,_?_.buffer:v,A,x,B]),D=Math.min(e,r.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:L,ts:G}=Pr(r,[...[k,_].filter(Boolean).map(C=>C.pass),{pipeline:c,bindGroup:S,workgroups:D}]);I=u?null:xr(r,L,A,x),X(r,L);let H=await Z(G);if(u)return H!==void 0?{gpuTimeMs:H}:{};let{hi:M,lo:O}=await vr(I);I=null;let j=Gr(M,O,i);return H!==void 0?{A:j,gpuTimeMs:H}:{A:j}}finally{for(let S of[k,_])S&&m(S.buffer,S.params);!d&&g&&m(g),!d&&v&&m(v),!u&&A&&m(A),!u&&x&&m(x),B&&m(B),I&&m(I)}}async function oi(r,o,e,a,t,s,i,l,n,d,u="row-major"){let f=t instanceof U,w=i instanceof U,p=n instanceof rr;if($(r),Y(r,"ssyr2",{A:n,x:t,y:i}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(u!=="row-major"&&u!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(s)||!Number.isInteger(l)||!Number.isInteger(d))throw new Error("n, incx, incy, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(s<=0||l<=0)throw new Error("incx and incy must be positive.");if(d<e)throw new Error("lda must be >= n.");if(!p&&!(n instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!f&&!(t instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!w&&!(i instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(f!==w)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(f&&!p)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(p&&!f)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(p&&f&&n._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(p&&w&&n._buf===i._buf)throw new Error("A and y must not reference the same GPU buffer.");if(f&&t._buf===i._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(p&&d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(p&&(n.rows<e||n.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return p?{}:{A:n};if(!p&&n.length<(e-1)*d+e)throw new Error("A does not have enough elements for the given n and lda.");if(t.length<(e-1)*s+1)throw new Error("x does not have enough elements for the given n and incx.");if(i.length<(e-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");let h=(p?n.layout:u)==="column-major"?o==="upper":o==="lower";if(a===0)return p?{}:{A:n};let b=await N(r,"ssyr2"),g=null,v=null,A=null,x=null,B=null,k=null;try{g=f?t._buf:y(r,t,"ssyr2-x",!1),v=w?i._buf:y(r,i,"ssyr2-y",!1),A=p?n._buf:y(r,n,"ssyr2-A",!0),s>1&&(B=await Jr(r,g,e,s,"ssyr2-x-packed")),l>1&&(k=await Jr(r,v,e,l,"ssyr2-y-packed")),x=T(r,[{value:e,type:"u32"},{value:a,type:"f32"},{value:B?1:s,type:"u32"},{value:k?1:l,type:"u32"},{value:d,type:"u32"},{value:h?0:1,type:"u32"}],"ssyr2-params");let _=E(r,b.getBindGroupLayout(0),[B?B.buffer:g,k?k.buffer:v,A,x]),I=Math.min(e,r.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:S,ts:D}=Pr(r,[...B?[B.pass]:[],...k?[k.pass]:[],{pipeline:b,bindGroup:_,workgroups:I}]),L=p?null:mr(r,S,A);X(r,S);let G=await Z(D);if(p)return G!==void 0?{gpuTimeMs:G}:{};let H=await fr(L,Float32Array);return G!==void 0?{A:H,gpuTimeMs:G}:{A:H}}finally{!f&&g&&m(g),!w&&v&&m(v),!p&&A&&m(A),x&&m(x),B&&m(B.buffer,B.params),k&&m(k.buffer,k.params)}}async function ai(r,o,e,a,t,s,i,l,n,d,u="row-major"){let f=t instanceof U,w=i instanceof U,p=n instanceof rr;if($(r),Y(r,"dsyr2",{A:n,x:t,y:i}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(u!=="row-major"&&u!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(s)||!Number.isInteger(l)||!Number.isInteger(d))throw new Error("n, incx, incy, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(s<=0||l<=0)throw new Error("incx and incy must be positive.");if(d<e)throw new Error("lda must be >= n.");if(!p&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(p&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!f&&!(t instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!w&&!(i instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(f&&t.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(w&&i.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(f!==w)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(f&&!p)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(p&&!f)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(p&&f&&n._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(p&&w&&n._buf===i._buf)throw new Error("A and y must not reference the same GPU buffer.");if(f&&t._buf===i._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(p&&d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(p&&(n.rows<e||n.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return p?{}:{A:n};if(!p&&n.length<(e-1)*d+e)throw new Error("A does not have enough elements for the given n and lda.");if(t.length<(e-1)*s+1)throw new Error("x does not have enough elements for the given n and incx.");if(i.length<(e-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");let h=(p?n.layout:u)==="column-major"?o==="upper":o==="lower";if(a===0)return p?{}:{A:n};let g=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dsyr2"],"dsyr2_main"),{hi:v,lo:A}=W(new Float64Array([a])),x=null,B=null,k=null,_=null,I=null,S=null,D=null,L=null,G=null,H=null,M=null,O=null;try{if(f)x=t._buf,B=t._loBuf,k=i._buf,_=i._loBuf,I=n._buf,S=n._loBuf;else{let ar=W(t),ir=W(i),sr=W(n);x=y(r,ar.hi,"dsyr2-xHi",!1),B=y(r,ar.lo,"dsyr2-xLo",!1),k=y(r,ir.hi,"dsyr2-yHi",!1),_=y(r,ir.lo,"dsyr2-yLo",!1),I=y(r,sr.hi,"dsyr2-AHi",!0),S=y(r,sr.lo,"dsyr2-ALo",!0)}je(s,e)&&(L=await Jr(r,x,e,s,"dsyr2-xHi-packed"),G=await Jr(r,B,e,s,"dsyr2-xLo-packed")),je(l,e)&&(H=await Jr(r,k,e,l,"dsyr2-yHi-packed"),M=await Jr(r,_,e,l,"dsyr2-yLo-packed")),D=T(r,[{value:e,type:"u32"},{value:v[0],type:"f32"},{value:A[0],type:"f32"},{value:L?1:s,type:"u32"},{value:H?1:l,type:"u32"},{value:d,type:"u32"},{value:h?0:1,type:"u32"}],"dsyr2-params");let j=E(r,g.getBindGroupLayout(0),[L?L.buffer:x,G?G.buffer:B,H?H.buffer:k,M?M.buffer:_,I,S,D]),C=Math.min(e,r.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:Q,ts:z}=Pr(r,[...[L,G,H,M].filter(Boolean).map(ar=>ar.pass),{pipeline:g,bindGroup:j,workgroups:C}]);O=p?null:xr(r,Q,I,S),X(r,Q);let F=await Z(z);if(p)return F!==void 0?{gpuTimeMs:F}:{};let{hi:R,lo:P}=await vr(O);O=null;let J=Gr(R,P,n);return F!==void 0?{A:J,gpuTimeMs:F}:{A:J}}finally{for(let j of[L,G,H,M])j&&m(j.buffer,j.params);!f&&x&&m(x),!f&&B&&m(B),!w&&k&&m(k),!w&&_&&m(_),!p&&I&&m(I),!p&&S&&m(S),D&&m(D),O&&m(O)}}async function si(r,o,e,a,t,s,i,l,n,d,u,f,w="row-major"){let p=s instanceof rr,c=l instanceof U,h=u instanceof U;if($(r),Y(r,"dgemv",{A:s,x:l,y:u}),o!=="no-transpose"&&o!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(w!=="row-major"&&w!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof t!="number")throw new Error("alpha must be a number.");if(Number.isNaN(t))throw new Error("alpha must not be NaN.");if(!Number.isFinite(t))throw new Error("alpha must be finite.");if(typeof d!="number")throw new Error("beta must be a number.");if(Number.isNaN(d))throw new Error("beta must not be NaN.");if(!Number.isFinite(d))throw new Error("beta must be finite.");if(!Number.isInteger(e)||!Number.isInteger(a)||!Number.isInteger(n)||!Number.isInteger(f)||!Number.isInteger(i))throw new Error("m, n, incx, incy, and lda must be integers.");if(n<=0||f<=0)throw new Error("incx and incy must be positive.");if(!p&&!(s instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(p&&s.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!c&&!(l instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!h&&!(u instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(c&&l.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(h&&u.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(c!==h)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(c&&!p)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(p&&!c)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(c&&l._buf===u._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(p&&h&&s._buf===u._buf)throw new Error("A and y must not reference the same GPU buffer.");if(p&&i!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(p&&(s.rows<e||s.cols<a))throw new Error("A is too small for the given m and n.");if(e<0||a<0)throw new Error("m and n must be non-negative.");if(e===0||a===0)return h?{}:{y:u};(p?s.layout:w)==="column-major"&&([e,a]=[a,e],o=o==="no-transpose"?"transpose":"no-transpose");let g=o==="no-transpose",v=g?a:e,A=g?e:a;if(i<a)throw new Error("lda must be >= n.");if(!p&&s.length<(e-1)*i+a)throw new Error("A does not have enough elements for the given m, n, and lda.");if(l.length<(v-1)*n+1)throw new Error("x does not have enough elements for the given dimensions and incx.");if(u.length<(A-1)*f+1)throw new Error("y does not have enough elements for the given dimensions and incy.");if(t===0&&d===1)return h?{}:{y:u};let x=t===0,B=["f64/dekker","f64/utils/add","f64/utils/multiply"],k=["f64/utils/batch"],_=g?"dgemv_n":"dgemv_t",I=g?"dgemv_n_main":"dgemv_t_main",S=x?null:await N(r,[...B,...k,_],I),D=g?1:Math.ceil(e/64),L=!x&&D>1?await N(r,[...B,"reduce_partials_f64"],"reduce_partials_f64"):null,{hi:G,lo:H}=W(new Float64Array([t])),{hi:M,lo:O}=W(new Float64Array([d])),j=null,C=null,Q=null,z=null,F=null,R=null,P=null,J=null,ar=null,ir=null,sr=null,or=null;try{if(!x){if(p)j=s._buf,C=s._loBuf;else{let yr=W(s);j=y(r,yr.hi,"dgemv-AHi",!1),C=y(r,yr.lo,"dgemv-ALo",!1)}if(c)Q=l._buf,z=l._loBuf;else{let yr=W(l);Q=y(r,yr.hi,"dgemv-xHi",!1),z=y(r,yr.lo,"dgemv-xLo",!1)}}if(h)F=u._buf,R=u._loBuf;else{let yr=W(u);F=y(r,yr.hi,"dgemv-yHi",!0),R=y(r,yr.lo,"dgemv-yLo",!0)}let nr=[{value:e,type:"u32"},{value:a,type:"u32"},{value:G[0],type:"f32"},{value:H[0],type:"f32"},{value:M[0],type:"f32"},{value:O[0],type:"f32"},{value:n,type:"u32"},{value:f,type:"u32"},{value:i,type:"u32"}],ur;x?(or=await bt(r,F,R,A,f,M[0],O[0],"dgemv-scale"),ur=[or.pass]):g?(P=T(r,nr,"dgemv-params"),ur=[{pipeline:S,bindGroup:E(r,S.getBindGroupLayout(0),[j,C,Q,z,F,R,P]),workgroups:Math.min(e,r.limits.maxComputeWorkgroupsPerDimension)}]):(D>1&&(J=V(r,D*a*4,"dgemv-partialsHi"),ar=V(r,D*a*4,"dgemv-partialsLo"),ir=T(r,[{value:a,type:"u32"},{value:D,type:"u32"},{value:f,type:"u32"},{value:G[0],type:"f32"},{value:H[0],type:"f32"},{value:M[0],type:"f32"},{value:O[0],type:"f32"}],"dgemv-reduce-params")),P=T(r,[...nr,{value:64,type:"u32"},{value:D>1?0:1,type:"u32"}],"dgemv-t-params"),ur=[{pipeline:S,bindGroup:E(r,S.getBindGroupLayout(0),[j,C,Q,z,J??F,ar??R,P]),workgroups:{x:tr(r,Math.ceil(a/64),"dgemv","x"),y:tr(r,D,"dgemv","y")}}],D>1&&ur.push({pipeline:L,bindGroup:E(r,L.getBindGroupLayout(0),[J,ar,F,R,ir]),workgroups:Math.min(Math.ceil(a/64),r.limits.maxComputeWorkgroupsPerDimension)}));let{commandEncoder:K,ts:dr}=Pr(r,ur);sr=h?null:xr(r,K,F,R),X(r,K);let er=await Z(dr);if(h)return er!==void 0?{gpuTimeMs:er}:{};let{hi:hr,lo:Sr}=await vr(sr);sr=null;let cr=Gr(hr,Sr,u);return er!==void 0?{y:cr,gpuTimeMs:er}:{y:cr}}finally{!p&&j&&m(j),!p&&C&&m(C),!c&&Q&&m(Q),!c&&z&&m(z),!h&&F&&m(F),!h&&R&&m(R),P&&m(P),J&&m(J),ar&&m(ar),ir&&m(ir),sr&&m(sr),or&&m(...or.buffers)}}var cl=256;async function ii(r,o,e,a,t,s,i,l,n,d,u,f="row-major"){let w=i instanceof U,p=d instanceof U,c=t instanceof rr;if($(r),Y(r,"dsymv",{A:t,x:i,y:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(f!=="row-major"&&f!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(l)||!Number.isInteger(u)||!Number.isInteger(s))throw new Error("n, incx, incy, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(typeof n!="number")throw new Error("beta must be a number.");if(Number.isNaN(n))throw new Error("beta must not be NaN.");if(!Number.isFinite(n))throw new Error("beta must be finite.");if(l<=0||u<=0)throw new Error("incx and incy must be positive.");if(s<e)throw new Error("lda must be >= n.");if(!c&&!(t instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(c&&t.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!w&&!(i instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!p&&!(d instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(w&&i.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(p&&d.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(w!==p)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(w&&!c)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(c&&!w)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(w&&i._buf===d._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(c&&p&&t._buf===d._buf)throw new Error("A and y must not reference the same GPU buffer.");if(c&&s!==t.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(c&&(t.rows<e||t.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return p?{}:{y:d};if(!c&&t.length<(e-1)*s+e)throw new Error("A does not have enough elements for the given n and lda.");if(i.length<(e-1)*l+1)throw new Error("x does not have enough elements for the given n and incx.");if(d.length<(e-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");let b=(c?t.layout:f)==="column-major"?o==="upper":o==="lower";if(a===0&&n===1)return p?{}:{y:d};let g=a===0,v=["f64/dekker","f64/utils/add","f64/utils/multiply"],A=e>=cl,x=g?null:A?await N(r,[...v,"f64/utils/batch","dsymv_tile"],"dsymv_tile_main"):await N(r,[...v,"dsymv"],"dsymv_main"),B=!g&&A?await N(r,[...v,"reduce_partials_f64"],"reduce_partials_f64"):null,k=Math.ceil(e/32),{hi:_,lo:I}=W(new Float64Array([a])),{hi:S,lo:D}=W(new Float64Array([n])),L=null,G=null,H=null,M=null,O=null,j=null,C=null,Q=null,z=null,F=null,R=null,P=null;try{if(!g){if(c)L=t._buf,G=t._loBuf;else{let K=W(t);L=y(r,K.hi,"dsymv-AHi",!1),G=y(r,K.lo,"dsymv-ALo",!1)}if(w)H=i._buf,M=i._loBuf;else{let K=W(i);H=y(r,K.hi,"dsymv-xHi",!1),M=y(r,K.lo,"dsymv-xLo",!1)}}if(p)O=d._buf,j=d._loBuf;else{let K=W(d);O=y(r,K.hi,"dsymv-yHi",!0),j=y(r,K.lo,"dsymv-yLo",!0)}let J;if(g)P=await bt(r,O,j,e,u,S[0],D[0],"dsymv-scale"),J=[P.pass];else if(!A)C=T(r,[{value:e,type:"u32"},{value:_[0],type:"f32"},{value:I[0],type:"f32"},{value:S[0],type:"f32"},{value:D[0],type:"f32"},{value:l,type:"u32"},{value:u,type:"u32"},{value:s,type:"u32"},{value:b?0:1,type:"u32"}],"dsymv-params"),J=[{pipeline:x,bindGroup:E(r,x.getBindGroupLayout(0),[L,G,H,M,O,j,C]),workgroups:e}];else{Q=V(r,k*e*4,"dsymv-partialsHi"),z=V(r,k*e*4,"dsymv-partialsLo"),C=T(r,[{value:e,type:"u32"},{value:s,type:"u32"},{value:b?0:1,type:"u32"},{value:k,type:"u32"},{value:l,type:"u32"}],"dsymv-tile-params"),F=T(r,[{value:e,type:"u32"},{value:k,type:"u32"},{value:u,type:"u32"},{value:_[0],type:"f32"},{value:I[0],type:"f32"},{value:S[0],type:"f32"},{value:D[0],type:"f32"}],"dsymv-reduce-params");let K=k*(k+1)/2,dr=r.limits.maxComputeWorkgroupsPerDimension,er=Math.min(K,dr),hr=tr(r,Math.ceil(K/er),"dsymv","y");J=[{pipeline:x,bindGroup:E(r,x.getBindGroupLayout(0),[L,G,H,M,Q,z,C]),workgroups:{x:er,y:hr}},{pipeline:B,bindGroup:E(r,B.getBindGroupLayout(0),[Q,z,O,j,F]),workgroups:Math.min(Math.ceil(e/64),dr)}]}let{commandEncoder:ar,ts:ir}=Pr(r,J);R=p?null:xr(r,ar,O,j),X(r,ar);let sr=await Z(ir);if(p)return sr!==void 0?{gpuTimeMs:sr}:{};let{hi:or,lo:nr}=await vr(R);R=null;let ur=Gr(or,nr,d);return sr!==void 0?{y:ur,gpuTimeMs:sr}:{y:ur}}finally{!c&&L&&m(L),!c&&G&&m(G),!w&&H&&m(H),!w&&M&&m(M),!p&&O&&m(O),!p&&j&&m(j),C&&m(C),Q&&m(Q),z&&m(z),F&&m(F),R&&m(R),P&&m(...P.buffers)}}var wl=512;async function ni(r,o,e,a,t,s,i,l,n,d,u,f="row-major"){let w=l instanceof U,p=d instanceof U,c=s instanceof rr,h=a==="unit";if($(r),Y(r,"dtrmv",{A:s,x:l,y:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!h&&a!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(f!=="row-major"&&f!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(u)||!Number.isInteger(i))throw new Error("n, incx, incy, and lda must be integers.");if(n<=0||u<=0)throw new Error("incx and incy must be positive.");if(i<t)throw new Error("lda must be >= n.");if(!c&&!(s instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(c&&s.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!w&&!(l instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!p&&!(d instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(w&&l.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(p&&d.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(w!==p)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(w&&l._buf===d._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(w&&!c)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(c&&!w)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(c&&p&&s._buf===d._buf)throw new Error("A and y must not reference the same GPU buffer.");if(c&&i!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(c&&(s.rows<t||s.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return p?{}:{y:d};if(!c&&s.length<(t-1)*i+t)throw new Error("A does not have enough elements for the given n and lda.");if(l.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");if(d.length<(t-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");let g=(c?s.layout:f)==="column-major",v=g?o==="upper":o==="lower",A=g?e==="transpose":e==="no-transpose",x=["f64/dekker","f64/utils/add","f64/utils/multiply"],B=!A&&t>=wl,k=B?Math.ceil(t/64):1,_=await N(r,[...x,B?"dtrmv_t":"dtrmv"],B?"dtrmv_t_main":"dtrmv_main"),I=k>1?await N(r,[...x,"reduce_partials_f64"],"reduce_partials_f64"):null,S=null,D=null,L=null,G=null,H=null,M=null,O=null,j=null,C=null,Q=null,z=null,F=null,R=null;try{if(c)S=s._buf,D=s._loBuf;else{let er=W(s);S=y(r,er.hi,"dtrmv-AHi",!1),D=y(r,er.lo,"dtrmv-ALo",!1)}if(w)L=l._buf,G=l._loBuf;else{let er=W(l);L=y(r,er.hi,"dtrmv-xHi",!1),G=y(r,er.lo,"dtrmv-xLo",!1)}if(p)H=d._buf,M=d._loBuf;else{let er=W(d);H=y(r,er.hi,"dtrmv-yHi",!0),M=y(r,er.lo,"dtrmv-yLo",!0)}je(n,t)&&(z=await Jr(r,L,t,n,"dtrmv-xHi-packed"),F=await Jr(r,G,t,n,"dtrmv-xLo-packed"));let P=z?z.buffer:L,J=F?F.buffer:G,ar=z?1:n,ir;B?(k>1&&(j=V(r,k*t*4,"dtrmv-partialsHi"),C=V(r,k*t*4,"dtrmv-partialsLo"),Q=T(r,[{value:t,type:"u32"},{value:k,type:"u32"},{value:u,type:"u32"},{value:1,type:"f32"},{value:0,type:"f32"},{value:0,type:"f32"},{value:0,type:"f32"}],"dtrmv-reduce-params")),O=T(r,[{value:t,type:"u32"},{value:ar,type:"u32"},{value:u,type:"u32"},{value:i,type:"u32"},{value:v?0:1,type:"u32"},{value:h?1:0,type:"u32"},{value:64,type:"u32"},{value:k>1?0:1,type:"u32"}],"dtrmv-t-params"),ir=[{pipeline:_,bindGroup:E(r,_.getBindGroupLayout(0),[S,D,P,J,j??H,C??M,O]),workgroups:{x:tr(r,Math.ceil(t/64),"dtrmv","x"),y:tr(r,k,"dtrmv","y")}}],k>1&&ir.push({pipeline:I,bindGroup:E(r,I.getBindGroupLayout(0),[j,C,H,M,Q]),workgroups:Math.min(Math.ceil(t/64),r.limits.maxComputeWorkgroupsPerDimension)})):(O=T(r,[{value:t,type:"u32"},{value:ar,type:"u32"},{value:u,type:"u32"},{value:i,type:"u32"},{value:A?0:1,type:"u32"},{value:v?0:1,type:"u32"},{value:h?1:0,type:"u32"}],"dtrmv-params"),ir=[{pipeline:_,bindGroup:E(r,_.getBindGroupLayout(0),[S,D,P,J,H,M,O]),workgroups:Math.min(t,r.limits.maxComputeWorkgroupsPerDimension)}]),z&&ir.unshift(z.pass,F.pass);let{commandEncoder:sr,ts:or}=Pr(r,ir);R=p?null:xr(r,sr,H,M),X(r,sr);let nr=await Z(or);if(p)return nr!==void 0?{gpuTimeMs:nr}:{};let{hi:ur,lo:K}=await vr(R);R=null;let dr=Gr(ur,K,d);return nr!==void 0?{y:dr,gpuTimeMs:nr}:{y:dr}}finally{!c&&S&&m(S),!c&&D&&m(D),!w&&L&&m(L),!w&&G&&m(G),!p&&H&&m(H),!p&&M&&m(M),O&&m(O),j&&m(j),C&&m(C),Q&&m(Q);for(let P of[z,F])P&&m(P.buffer,P.params);R&&m(R)}}function hl(r,o,e){let a=new ArrayBuffer(r*o),t=new DataView(a);for(let s=0;s<r;s++){let i=e(s),l=s*o;i.forEach((n,d)=>t.setUint32(l+d*4,n,!0))}return a}var gl=48,li=2;function ui(r,o,e){let a=r.createBuffer({label:e,size:o.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return r.queue.writeBuffer(a,0,o),a}async function di(r,o,e,a,t,s,i,l,n,d="row-major"){let u=l instanceof U,f=s instanceof rr,w=a==="unit";if($(r),Y(r,"dtrsv",{A:s,x:l}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!w&&a!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(d!=="row-major"&&d!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(i))throw new Error("n, incx, and lda must be integers.");if(n<=0)throw new Error("incx must be positive.");if(i<t)throw new Error("lda must be >= n.");if(!f&&!(s instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(f&&s.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!u&&!(l instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(u&&l.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(u&&!f)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(f&&!u)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(f&&u&&s._buf===l._buf)throw new Error("A and x must not reference the same GPU buffer.");if(f&&i!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(f&&(s.rows<t||s.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return u?{}:{x:l};if(!f&&s.length<(t-1)*i+t)throw new Error("A does not have enough elements for the given n and lda.");if(l.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");let c=(f?s.layout:d)==="column-major",h=c?o==="upper":o==="lower",b=c?e==="transpose":e==="no-transpose",g=["f64/dekker","f64/utils/add","f64/utils/multiply","f64/utils/divide"],v=await N(r,[...g,"dtrsv_small"],"dtrsv_small_main"),A=await N(r,[...g,"f64/utils/batch","dtrsv_step"],"dtrsv_step_main"),x=b===h,B=[];for(let or=0;or<t;or+=64)B.push(or);x||B.reverse();let k=B.length,_=r.limits.minUniformBufferOffsetAlignment,I=k>li&&!u&&($e(l,t,n)||Ye(s,t,i,h,w)),S=k<=li||I,D=S?null:await N(r,"scatter_strided"),L=b?i:1,G=b?1:i,H=or=>hl(k,_,nr=>{let ur=nr*64,K=Math.min(ur+64,t),dr=x?K:0,er=x?t-K:ur;return[n,i,b?0:1,nr,ur,K,dr,er,or]}),M=null,O=null,j=null,C=null,Q=null,z=null,F=null,R=null,P=null,J=null,ar=null,ir=[],sr=null;try{if(f)M=s._buf,O=s._loBuf;else{let wr=W(s);M=y(r,wr.hi,"dtrsv-AHi",!1),O=y(r,wr.lo,"dtrsv-ALo",!1)}if(u)j=l._buf,C=l._loBuf;else{let wr=W(l);j=y(r,wr.hi,"dtrsv-xHi",!0),C=y(r,wr.lo,"dtrsv-xLo",!0)}F=V(r,t*4,"dtrsv-solHi"),R=V(r,t*4,"dtrsv-solLo");let{commandEncoder:or,querySet:nr,passDescriptor:ur}=Ur(r),K=or.beginComputePass(ur),dr=(wr,Ir,jr)=>E(r,A.getBindGroupLayout(0),[M,O,wr,Ir,j,C,F,R,{buffer:P,offset:jr*_,size:gl}]);if(S){k>1&&(P=ui(r,H(1),"dtrsv-step-params"));for(let wr of B){let Ir=wr/64,jr=Math.min(wr+64,t),Hr=jr-wr,Kr=x?t-jr:wr,pr=T(r,[{value:Hr,type:"u32"},{value:wr*(L+G),type:"u32"},{value:L,type:"u32"},{value:G,type:"u32"},{value:wr*n,type:"u32"},{value:n,type:"u32"},{value:x?0:1,type:"u32"},{value:w?1:0,type:"u32"},{value:0,type:"u32"},{value:Kr>0?1:0,type:"u32"},{value:b?0:1,type:"u32"}],"dtrsv-solve-params");ir.push(pr);let kr=Lr=>({buffer:Lr,offset:wr*4,size:Hr*4});K.setPipeline(v),K.setBindGroup(0,E(r,v.getBindGroupLayout(0),[M,O,j,C,kr(F),kr(R),pr])),K.dispatchWorkgroups(1),Kr!==0&&(K.setPipeline(A),K.setBindGroup(0,dr(M,O,Ir)),K.dispatchWorkgroups(tr(r,Math.ceil(Kr/64),"dtrsv")))}}else{Q=V(r,k*64*64*4,"dtrsv-AinvHi"),z=V(r,k*64*64*4,"dtrsv-AinvLo"),P=ui(r,H(0),"dtrsv-step-params"),J=T(r,[{value:t,type:"u32"},{value:0,type:"u32"},{value:L,type:"u32"},{value:G,type:"u32"},{value:0,type:"u32"},{value:1,type:"u32"},{value:x?0:1,type:"u32"},{value:w?1:0,type:"u32"},{value:1,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"}],"dtrsv-invert-params"),ar=T(r,[{value:t,type:"u32"},{value:n,type:"u32"}],"dtrsv-scatter-params"),K.setPipeline(v),K.setBindGroup(0,E(r,v.getBindGroupLayout(0),[M,O,Q,z,F,R,J])),K.dispatchWorkgroups(64/4,tr(r,k,"dtrsv","y")),K.setPipeline(A);for(let wr of B){let Ir=wr/64,jr=Math.min(wr+64,t),Hr=x?t-jr:wr;K.setBindGroup(0,dr(Q,z,Ir)),K.dispatchWorkgroups(tr(r,Math.max(1,Math.ceil(Hr/64)),"dtrsv"))}K.setPipeline(D);for(let[wr,Ir]of[[F,j],[R,C]])K.setBindGroup(0,E(r,D.getBindGroupLayout(0),[wr,Ir,ar])),K.dispatchWorkgroups(Math.min(Math.ceil(t/64),r.limits.maxComputeWorkgroupsPerDimension))}K.end();let er=zr(r,or,nr);sr=u?null:xr(r,or,j,C),X(r,or);let hr=await Z(er);if(u)return hr!==void 0?{gpuTimeMs:hr}:{};let{hi:Sr,lo:cr}=await vr(sr);sr=null;let yr=Gr(Sr,cr,l);return hr!==void 0?{x:yr,gpuTimeMs:hr}:{x:yr}}finally{!f&&M&&m(M),!f&&O&&m(O),!u&&j&&m(j),!u&&C&&m(C),Q&&m(Q),z&&m(z),F&&m(F),R&&m(R),P&&m(P),J&&m(J),ar&&m(ar),m(ir),sr&&m(sr)}}async function fi(r,o,e,a,t,s,i,l,n,d,u,f,w,p,c="row-major"){let h=l instanceof rr,b=d instanceof rr,g=w instanceof rr;if($(r),Y(r,"dgemm",{A:l,B:d,C:w}),o!=="no-transpose"&&o!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("transB must be 'no-transpose' or 'transpose'.");if(c!=="row-major"&&c!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof i!="number")throw new Error("alpha must be a number.");if(Number.isNaN(i))throw new Error("alpha must not be NaN.");if(!Number.isFinite(i))throw new Error("alpha must be finite.");if(typeof f!="number")throw new Error("beta must be a number.");if(Number.isNaN(f))throw new Error("beta must not be NaN.");if(!Number.isFinite(f))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(t)||!Number.isInteger(s)||!Number.isInteger(n)||!Number.isInteger(u)||!Number.isInteger(p))throw new Error("m, n, k, lda, ldb, and ldc must be integers.");if(!h&&!(l instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!b&&!(d instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!g&&!(w instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(h&&l.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(b&&d.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(g&&w.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((h||b)&&!g)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(g&&(!h||!b))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(a<0||t<0||s<0)throw new Error("m, n, and k must be non-negative.");if(n<=0||u<=0||p<=0)throw new Error("lda, ldb, and ldc must be positive.");if(a===0||t===0)return g?{}:{C:w};let v=h?l.layout:c,A=b?d.layout:c,x=g?w.layout:c,B=v==="column-major"?s:a,k=v==="column-major"?a:s,_=o==="no-transpose"?B:k,I=o==="no-transpose"?k:B;if(n<I)throw new Error(`lda must be >= ${v==="column-major"?"rows":"cols"} of A as stored.`);if(h){if(n!==l.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[nr,ur]=o==="no-transpose"?[a,s]:[s,a];if(l.rows<nr||l.cols<ur)throw new Error("A is too small for the given m, k, and transA.")}else if(l.length<(_-1)*n+I)throw new Error("A does not have enough elements for the given dimensions and lda.");let S=A==="column-major"?t:s,D=A==="column-major"?s:t,L=e==="no-transpose"?S:D,G=e==="no-transpose"?D:S;if(u<G)throw new Error(`ldb must be >= ${A==="column-major"?"rows":"cols"} of B as stored.`);if(b){if(u!==d.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");let[nr,ur]=e==="no-transpose"?[s,t]:[t,s];if(d.rows<nr||d.cols<ur)throw new Error("B is too small for the given n, k, and transB.")}else if(d.length<(L-1)*u+G)throw new Error("B does not have enough elements for the given dimensions and ldb.");let H=x==="column-major"?t:a,M=x==="column-major"?a:t;if(p<M)throw new Error(`ldc must be >= ${x==="column-major"?"rows":"cols"} of C as stored.`);if(g){if(p!==w.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(w.rows<a||w.cols<t)throw new Error("C is too small for the given m and n.")}else if(w.length<(H-1)*p+M)throw new Error("C does not have enough elements for the given dimensions and ldc.");if(v==="column-major"&&(o=o==="no-transpose"?"transpose":"no-transpose"),A==="column-major"&&(e=e==="no-transpose"?"transpose":"no-transpose"),x==="column-major"&&([l,d]=[d,l],[h,b]=[b,h],[n,u]=[u,n],[o,e]=[e==="no-transpose"?"transpose":"no-transpose",o==="no-transpose"?"transpose":"no-transpose"],[a,t]=[t,a]),(i===0||s===0)&&f===1)return g?{}:{C:w};let O=i===0,j=O?0:s,Q=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),z=null,F=null,R=null,P=null,J=null,ar=null,ir=null,sr=null,or=null;try{if(O&&!h)z=V(r,16,"dgemm-unread"),F=R=P=J=z;else if(h)F=l._buf,R=l._loBuf;else{let Lr=W(l);F=y(r,Lr.hi,"dgemm-AHi",!1),R=y(r,Lr.lo,"dgemm-ALo",!1)}if(!z)if(b)P=d._buf,J=d._loBuf;else{let Lr=W(d);P=y(r,Lr.hi,"dgemm-BHi",!1),J=y(r,Lr.lo,"dgemm-BLo",!1)}if(g)ar=w._buf,ir=w._loBuf;else if(f===0&&Ke(w.length,H,M,p))ar=ut(r,w.length*4,"dgemm-CHi"),ir=ut(r,w.length*4,"dgemm-CLo");else{let Lr=W(w);ar=y(r,Lr.hi,"dgemm-CHi",!0),ir=y(r,Lr.lo,"dgemm-CLo",!0)}let nr=o==="no-transpose",ur=e==="no-transpose",K=!O&&nr&&Nr(F,n,a,s),dr=!O&&Nr(P,u,ur?s:t,ur?t:s),{hi:er,lo:hr}=W(new Float64Array([i])),{hi:Sr,lo:cr}=W(new Float64Array([f]));sr=T(r,[{value:a,type:"u32"},{value:t,type:"u32"},{value:j,type:"u32"},{value:er[0],type:"f32"},{value:hr[0],type:"f32"},{value:Sr[0],type:"f32"},{value:cr[0],type:"f32"},{value:n,type:"u32"},{value:u,type:"u32"},{value:p,type:"u32"},{value:o==="transpose"?1:0,type:"u32"},{value:e==="transpose"?1:0,type:"u32"},{value:K?1:0,type:"u32"},{value:dr?1:0,type:"u32"},{value:0,type:"u32"}],"dgemm-params");let yr=E(r,Q.getBindGroupLayout(0),[F,Dr(r,F),R,P,Dr(r,P),J,ar,ir,sr]),wr={x:tr(r,Math.ceil(t/32),"dgemm","x"),y:tr(r,Math.ceil(a/32),"dgemm","y")},{commandEncoder:Ir,ts:jr}=Rr(r,Q,yr,wr);or=g?null:xr(r,Ir,ar,ir),X(r,Ir);let Hr=await Z(jr);if(g)return Hr!==void 0?{gpuTimeMs:Hr}:{};let{hi:Kr,lo:pr}=await vr(or);or=null;let kr=Gr(Kr,pr,w);return Hr!==void 0?{C:kr,gpuTimeMs:Hr}:{C:kr}}finally{z?m(z):(!h&&F&&m(F),!h&&R&&m(R),!b&&P&&m(P),!b&&J&&m(J)),!g&&ar&&m(ar),!g&&ir&&m(ir),sr&&m(sr),or&&m(or)}}async function mi(r,o,e,a,t,s,i,l,n,d,u,f,w,p,c,h="row-major"){let b=n instanceof rr,g=u instanceof rr,v=p instanceof rr;if($(r),Y(r,"dgemmtr",{A:n,B:u,C:p}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(a!=="no-transpose"&&a!=="transpose")throw new Error("transB must be 'no-transpose' or 'transpose'.");if(h!=="row-major"&&h!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof l!="number")throw new Error("alpha must be a number.");if(Number.isNaN(l))throw new Error("alpha must not be NaN.");if(!Number.isFinite(l))throw new Error("alpha must be finite.");if(typeof w!="number")throw new Error("beta must be a number.");if(Number.isNaN(w))throw new Error("beta must not be NaN.");if(!Number.isFinite(w))throw new Error("beta must be finite.");if(!Number.isInteger(t)||!Number.isInteger(s)||!Number.isInteger(i)||!Number.isInteger(d)||!Number.isInteger(f)||!Number.isInteger(c))throw new Error("m, n, k, lda, ldb, and ldc must be integers.");if(!b&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!g&&!(u instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!v&&!(p instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(b&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(g&&u.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(v&&p.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((b||g)&&!v)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(v&&(!b||!g))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(t<0||s<0||i<0)throw new Error("m, n, and k must be non-negative.");if(d<=0||f<=0||c<=0)throw new Error("lda, ldb, and ldc must be positive.");if(t===0||s===0)return v?{}:{C:p};let A=b?n.layout:h,x=g?u.layout:h,B=v?p.layout:h,k=A==="column-major"?i:t,_=A==="column-major"?t:i,I=e==="no-transpose"?k:_,S=e==="no-transpose"?_:k;if(d<S)throw new Error(`lda must be >= ${A==="column-major"?"rows":"cols"} of A as stored.`);if(b){if(d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[ur,K]=e==="no-transpose"?[t,i]:[i,t];if(n.rows<ur||n.cols<K)throw new Error("A is too small for the given m, k, and transA.")}else if(n.length<(I-1)*d+S)throw new Error("A does not have enough elements for the given dimensions and lda.");let D=x==="column-major"?s:i,L=x==="column-major"?i:s,G=a==="no-transpose"?D:L,H=a==="no-transpose"?L:D;if(f<H)throw new Error(`ldb must be >= ${x==="column-major"?"rows":"cols"} of B as stored.`);if(g){if(f!==u.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");let[ur,K]=a==="no-transpose"?[i,s]:[s,i];if(u.rows<ur||u.cols<K)throw new Error("B is too small for the given n, k, and transB.")}else if(u.length<(G-1)*f+H)throw new Error("B does not have enough elements for the given dimensions and ldb.");let M=B==="column-major"?s:t,O=B==="column-major"?t:s;if(c<O)throw new Error(`ldc must be >= ${B==="column-major"?"rows":"cols"} of C as stored.`);if(v){if(c!==p.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(p.rows<t||p.cols<s)throw new Error("C is too small for the given m and n.")}else if(p.length<(M-1)*c+O)throw new Error("C does not have enough elements for the given dimensions and ldc.");if(A==="column-major"&&(e=e==="no-transpose"?"transpose":"no-transpose"),x==="column-major"&&(a=a==="no-transpose"?"transpose":"no-transpose"),B==="column-major"&&([n,u]=[u,n],[b,g]=[g,b],[d,f]=[f,d],[e,a]=[a==="no-transpose"?"transpose":"no-transpose",e==="no-transpose"?"transpose":"no-transpose"],[t,s]=[s,t],o=o==="lower"?"upper":"lower"),(l===0||i===0)&&w===1)return v?{}:{C:p};let j=l===0,C=j?0:i,z=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),F=null,R=null,P=null,J=null,ar=null,ir=null,sr=null,or=null,nr=null;try{if(j&&!b)F=V(r,16,"dgemmtr-unread"),R=P=J=ar=F;else{if(b)R=n._buf,P=n._loBuf;else{let Br=W(n);R=y(r,Br.hi,"dgemmtr-AHi",!1),P=y(r,Br.lo,"dgemmtr-ALo",!1)}if(g)J=u._buf,ar=u._loBuf;else{let Br=W(u);J=y(r,Br.hi,"dgemmtr-BHi",!1),ar=y(r,Br.lo,"dgemmtr-BLo",!1)}}if(v)ir=p._buf,sr=p._loBuf;else{let Br=W(p);ir=y(r,Br.hi,"dgemmtr-CHi",!0),sr=y(r,Br.lo,"dgemmtr-CLo",!0)}let ur=e==="no-transpose",K=a==="no-transpose",dr=!j&&ur&&Nr(R,d,t,i),er=!j&&Nr(J,f,K?i:s,K?s:i),{hi:hr,lo:Sr}=W(new Float64Array([l])),{hi:cr,lo:yr}=W(new Float64Array([w]));or=T(r,[{value:t,type:"u32"},{value:s,type:"u32"},{value:C,type:"u32"},{value:hr[0],type:"f32"},{value:Sr[0],type:"f32"},{value:cr[0],type:"f32"},{value:yr[0],type:"f32"},{value:d,type:"u32"},{value:f,type:"u32"},{value:c,type:"u32"},{value:e==="transpose"?1:0,type:"u32"},{value:a==="transpose"?1:0,type:"u32"},{value:dr?1:0,type:"u32"},{value:er?1:0,type:"u32"},{value:o==="lower"?1:2,type:"u32"}],"dgemmtr-params");let wr=E(r,z.getBindGroupLayout(0),[R,Dr(r,R),P,J,Dr(r,J),ar,ir,sr,or]),Ir={x:tr(r,Math.ceil(s/32),"dgemmtr","x"),y:tr(r,Math.ceil(t/32),"dgemmtr","y")},{commandEncoder:jr,ts:Hr}=Rr(r,z,wr,Ir);nr=v?null:xr(r,jr,ir,sr),X(r,jr);let Kr=await Z(Hr);if(v)return Kr!==void 0?{gpuTimeMs:Kr}:{};let{hi:pr,lo:kr}=await vr(nr);nr=null;let Lr=Gr(pr,kr,p);return Kr!==void 0?{C:Lr,gpuTimeMs:Kr}:{C:Lr}}finally{F?m(F):(!b&&R&&m(R),!b&&P&&m(P),!g&&J&&m(J),!g&&ar&&m(ar)),!v&&ir&&m(ir),!v&&sr&&m(sr),or&&m(or),nr&&m(nr)}}async function pi(r,o,e,a,t,s,i,l,n,d,u,f="row-major"){let w=i instanceof rr,p=d instanceof rr;if($(r),Y(r,"dsyrk",{A:i,C:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(f!=="row-major"&&f!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof s!="number")throw new Error("alpha must be a number.");if(Number.isNaN(s))throw new Error("alpha must not be NaN.");if(!Number.isFinite(s))throw new Error("alpha must be finite.");if(typeof n!="number")throw new Error("beta must be a number.");if(Number.isNaN(n))throw new Error("beta must not be NaN.");if(!Number.isFinite(n))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(t)||!Number.isInteger(l)||!Number.isInteger(u))throw new Error("n, k, lda, and ldc must be integers.");if(!w&&!(i instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!p&&!(d instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(w&&i.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(p&&d.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if(w&&!p)throw new Error("C must be a GpuMatrix when A is a GpuMatrix.");if(p&&!w)throw new Error("A must be a GpuMatrix when C is a GpuMatrix.");if(a<0||t<0)throw new Error("n and k must be non-negative.");if(l<=0||u<=0)throw new Error("lda and ldc must be positive.");if(a===0)return p?{}:{C:d};let c=w?i.layout:f,h=p?d.layout:f,b=c==="column-major"?t:a,g=c==="column-major"?a:t,v=e==="no-transpose"?b:g,A=e==="no-transpose"?g:b;if(l<A)throw new Error(`lda must be >= ${c==="column-major"?"rows":"cols"} of A as stored.`);if(w){if(l!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[F,R]=e==="no-transpose"?[a,t]:[t,a];if(i.rows<F||i.cols<R)throw new Error("A is too small for the given n, k, and trans.")}else if(i.length<(v-1)*l+A)throw new Error("A does not have enough elements for the given dimensions and lda.");if(u<a)throw new Error("ldc must be >= n.");if(p){if(u!==d.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(d.rows<a||d.cols<a)throw new Error("C is too small for the given n.")}else if(d.length<(a-1)*u+a)throw new Error("C does not have enough elements for the given dimensions and ldc.");let x=e;c==="column-major"&&(x=x==="no-transpose"?"transpose":"no-transpose");let B=x==="no-transpose"?"transpose":"no-transpose",k=o;if(h==="column-major"&&([x,B]=[B==="no-transpose"?"transpose":"no-transpose",x==="no-transpose"?"transpose":"no-transpose"],k=k==="lower"?"upper":"lower"),(s===0||t===0)&&n===1)return p?{}:{C:d};let _=s===0,I=_?0:t,D=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),L=null,G=null,H=null,M=null,O=null,j=null,C=null,Q=null,z=null;try{if(_)L=V(r,16,"dsyrk-unread"),G=H=M=O=L;else if(w)G=i._buf,H=i._loBuf,M=V(r,G.size,"dsyrk-BHi",GPUBufferUsage.COPY_DST),O=V(r,H.size,"dsyrk-BLo",GPUBufferUsage.COPY_DST);else{let Ir=W(i);G=y(r,Ir.hi,"dsyrk-AHi",!1),H=y(r,Ir.lo,"dsyrk-ALo",!1),M=y(r,Ir.hi,"dsyrk-BHi",!1),O=y(r,Ir.lo,"dsyrk-BLo",!1)}if(p)j=d._buf,C=d._loBuf;else{let Ir=W(d);j=y(r,Ir.hi,"dsyrk-CHi",!0),C=y(r,Ir.lo,"dsyrk-CLo",!0)}let F=x==="no-transpose",R=B==="no-transpose",P=!_&&F&&Nr(G,l,a,t),J=!_&&Nr(M,l,R?t:a,R?a:t),{hi:ar,lo:ir}=W(new Float64Array([s])),{hi:sr,lo:or}=W(new Float64Array([n]));Q=T(r,[{value:a,type:"u32"},{value:a,type:"u32"},{value:I,type:"u32"},{value:ar[0],type:"f32"},{value:ir[0],type:"f32"},{value:sr[0],type:"f32"},{value:or[0],type:"f32"},{value:l,type:"u32"},{value:l,type:"u32"},{value:u,type:"u32"},{value:x==="transpose"?1:0,type:"u32"},{value:B==="transpose"?1:0,type:"u32"},{value:P?1:0,type:"u32"},{value:J?1:0,type:"u32"},{value:k==="lower"?1:2,type:"u32"}],"dsyrk-params");let nr=E(r,D.getBindGroupLayout(0),[G,Dr(r,G),H,M,Dr(r,M),O,j,C,Q]),ur={x:tr(r,Math.ceil(a/32),"dsyrk","x"),y:tr(r,Math.ceil(a/32),"dsyrk","y")},{commandEncoder:K,querySet:dr,passDescriptor:er}=Ur(r);w&&!L&&(K.copyBufferToBuffer(G,0,M,0,G.size),K.copyBufferToBuffer(H,0,O,0,H.size)),Zr(K,D,nr,ur,er);let hr=zr(r,K,dr);z=p?null:xr(r,K,j,C),X(r,K);let Sr=await Z(hr);if(p)return Sr!==void 0?{gpuTimeMs:Sr}:{};let{hi:cr,lo:yr}=await vr(z);z=null;let wr=Gr(cr,yr,d);return Sr!==void 0?{C:wr,gpuTimeMs:Sr}:{C:wr}}finally{L?m(L):(!w&&G&&m(G),!w&&H&&m(H),M&&m(M),O&&m(O)),!p&&j&&m(j),!p&&C&&m(C),Q&&m(Q),z&&m(z)}}async function ci(r,o,e,a,t,s,i,l,n,d,u,f,w,p="row-major"){let c=i instanceof rr,h=n instanceof rr,b=f instanceof rr;if($(r),Y(r,"dsyr2k",{A:i,B:n,C:f}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(p!=="row-major"&&p!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof s!="number")throw new Error("alpha must be a number.");if(Number.isNaN(s))throw new Error("alpha must not be NaN.");if(!Number.isFinite(s))throw new Error("alpha must be finite.");if(typeof u!="number")throw new Error("beta must be a number.");if(Number.isNaN(u))throw new Error("beta must not be NaN.");if(!Number.isFinite(u))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(t)||!Number.isInteger(l)||!Number.isInteger(d)||!Number.isInteger(w))throw new Error("n, k, lda, ldb, and ldc must be integers.");if(!c&&!(i instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!h&&!(n instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!b&&!(f instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(c&&i.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(h&&n.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(b&&f.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((c||h)&&!b)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(b&&(!c||!h))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(a<0||t<0)throw new Error("n and k must be non-negative.");if(l<=0||d<=0||w<=0)throw new Error("lda, ldb, and ldc must be positive.");if(a===0)return b?{}:{C:f};let g=c?i.layout:p,v=h?n.layout:p,A=b?f.layout:p,x=g==="column-major"?t:a,B=g==="column-major"?a:t,k=e==="no-transpose"?x:B,_=e==="no-transpose"?B:x;if(l<_)throw new Error(`lda must be >= ${g==="column-major"?"rows":"cols"} of A as stored.`);if(c){if(l!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[er,hr]=e==="no-transpose"?[a,t]:[t,a];if(i.rows<er||i.cols<hr)throw new Error("A is too small for the given n, k, and trans.")}else if(i.length<(k-1)*l+_)throw new Error("A does not have enough elements for the given dimensions and lda.");let I=v==="column-major"?t:a,S=v==="column-major"?a:t,D=e==="no-transpose"?I:S,L=e==="no-transpose"?S:I;if(d<L)throw new Error(`ldb must be >= ${v==="column-major"?"rows":"cols"} of B as stored.`);if(h){if(d!==n.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");let[er,hr]=e==="no-transpose"?[a,t]:[t,a];if(n.rows<er||n.cols<hr)throw new Error("B is too small for the given n, k, and trans.")}else if(n.length<(D-1)*d+L)throw new Error("B does not have enough elements for the given dimensions and ldb.");if(w<a)throw new Error("ldc must be >= n.");if(b){if(w!==f.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(f.rows<a||f.cols<a)throw new Error("C is too small for the given n.")}else if(f.length<(a-1)*w+a)throw new Error("C does not have enough elements for the given dimensions and ldc.");let G=er=>er==="no-transpose"?"transpose":"no-transpose",H=g==="column-major"?G(e):e,M=v==="column-major"?G(e):e,O=A==="column-major"?o==="lower"?"upper":"lower":o;function j(er,hr,Sr,cr){let yr=er,wr=G(Sr);return A!=="column-major"?{transX:yr,X:hr,transY:wr,Y:cr}:{transX:G(wr),X:cr,transY:G(yr),Y:hr}}if((s===0||t===0)&&u===1)return b?{}:{C:f};let C=s===0,Q=C?0:t,F=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),R={x:tr(r,Math.ceil(a/32),"dsyr2k","x"),y:tr(r,Math.ceil(a/32),"dsyr2k","y")},P=null,J=null,ar=null,ir=null,sr=null,or=null,nr=null,ur=null,K=null,dr=null;try{if(C&&!c)nr=V(r,16,"dsyr2k-unread"),P=J=ar=ir=nr;else{if(c)P=i._buf,J=i._loBuf;else{let _r=W(i);P=y(r,_r.hi,"dsyr2k-AHi",!1),J=y(r,_r.lo,"dsyr2k-ALo",!1)}if(h)ar=n._buf,ir=n._loBuf;else{let _r=W(n);ar=y(r,_r.hi,"dsyr2k-BHi",!1),ir=y(r,_r.lo,"dsyr2k-BLo",!1)}}if(b)sr=f._buf,or=f._loBuf;else{let _r=W(f);sr=y(r,_r.hi,"dsyr2k-CHi",!0),or=y(r,_r.lo,"dsyr2k-CLo",!0)}let er={hi:P,lo:J,ld:l},hr={hi:ar,lo:ir,ld:d},Sr=j(H,er,M,hr),cr=j(M,hr,H,er),{hi:yr,lo:wr}=W(new Float64Array([s])),Ir=(_r,ye,xe)=>{let Er=_r.transX==="no-transpose",Vr=_r.transY==="no-transpose",ke=!C&&Er&&Nr(_r.X.hi,_r.X.ld,a,t),re=!C&&Nr(_r.Y.hi,_r.Y.ld,Vr?t:a,Vr?a:t),{hi:ue,lo:oe}=W(new Float64Array([ye]));return T(r,[{value:a,type:"u32"},{value:a,type:"u32"},{value:Q,type:"u32"},{value:yr[0],type:"f32"},{value:wr[0],type:"f32"},{value:ue[0],type:"f32"},{value:oe[0],type:"f32"},{value:_r.X.ld,type:"u32"},{value:_r.Y.ld,type:"u32"},{value:w,type:"u32"},{value:_r.transX==="transpose"?1:0,type:"u32"},{value:_r.transY==="transpose"?1:0,type:"u32"},{value:ke?1:0,type:"u32"},{value:re?1:0,type:"u32"},{value:O==="lower"?1:2,type:"u32"}],xe)};ur=Ir(Sr,u,"dsyr2k-params1"),C||(K=Ir(cr,1,"dsyr2k-params2"));let jr=(_r,ye)=>E(r,F.getBindGroupLayout(0),[_r.X.hi,Dr(r,_r.X.hi),_r.X.lo,_r.Y.hi,Dr(r,_r.Y.hi),_r.Y.lo,sr,or,ye]),Hr=jr(Sr,ur),Kr=C?null:jr(cr,K),{commandEncoder:pr,querySet:kr}=Ur(r),Lr=kr?{timestampWrites:{querySet:kr,beginningOfPassWriteIndex:0,...C&&{endOfPassWriteIndex:1}}}:void 0,Br=kr?{timestampWrites:{querySet:kr,endOfPassWriteIndex:1}}:void 0;Zr(pr,F,Hr,R,Lr),C||Zr(pr,F,Kr,R,Br);let $r=zr(r,pr,kr);dr=b?null:xr(r,pr,sr,or),X(r,pr);let Cr=await Z($r);if(b)return Cr!==void 0?{gpuTimeMs:Cr}:{};let{hi:Yr,lo:te}=await vr(dr);dr=null;let Fr=Gr(Yr,te,f);return Cr!==void 0?{C:Fr,gpuTimeMs:Cr}:{C:Fr}}finally{nr?m(nr):(!c&&P&&m(P),!c&&J&&m(J),!h&&ar&&m(ar),!h&&ir&&m(ir)),!b&&sr&&m(sr),!b&&or&&m(or),ur&&m(ur),K&&m(K),dr&&m(dr)}}async function wi(r,o,e,a,t,s,i,l,n,d,u,f,w,p="row-major"){let c=i instanceof rr,h=n instanceof rr,b=f instanceof rr;if($(r),Y(r,"dsymm",{A:i,B:n,C:f}),o!=="left"&&o!=="right")throw new Error("side must be 'left' or 'right'.");if(e!=="lower"&&e!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(p!=="row-major"&&p!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof s!="number")throw new Error("alpha must be a number.");if(Number.isNaN(s))throw new Error("alpha must not be NaN.");if(!Number.isFinite(s))throw new Error("alpha must be finite.");if(typeof u!="number")throw new Error("beta must be a number.");if(Number.isNaN(u))throw new Error("beta must not be NaN.");if(!Number.isFinite(u))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(t)||!Number.isInteger(l)||!Number.isInteger(d)||!Number.isInteger(w))throw new Error("m, n, lda, ldb, and ldc must be integers.");if(!c&&!(i instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!h&&!(n instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!b&&!(f instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(c&&i.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(h&&n.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(b&&f.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((c||h)&&!b)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(b&&(!c||!h))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(a<0||t<0)throw new Error("m and n must be non-negative.");if(a===0||t===0)return b?{}:{C:f};let g=c?i.layout:p,v=h?n.layout:p,A=b?f.layout:p,x=o==="left"?a:t;if(l<x)throw new Error("lda must be >= "+(o==="left"?"m":"n")+".");if(c){if(l!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(i.rows<x||i.cols<x)throw new Error("A is too small for the given m/n and side.")}else if(i.length<(x-1)*l+x)throw new Error("A does not have enough elements for the given dimensions and lda.");let B=v==="column-major"?t:a,k=v==="column-major"?a:t;if(d<k)throw new Error(`ldb must be >= ${v==="column-major"?"rows":"cols"} of B as stored.`);if(h){if(d!==n.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");if(n.rows<a||n.cols<t)throw new Error("B is too small for the given m and n.")}else if(n.length<(B-1)*d+k)throw new Error("B does not have enough elements for the given dimensions and ldb.");let _=A==="column-major"?t:a,I=A==="column-major"?a:t;if(w<I)throw new Error(`ldc must be >= ${A==="column-major"?"rows":"cols"} of C as stored.`);if(b){if(w!==f.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(f.rows<a||f.cols<t)throw new Error("C is too small for the given m and n.")}else if(f.length<(_-1)*w+I)throw new Error("C does not have enough elements for the given dimensions and ldc.");if(s===0&&u===1)return b?{}:{C:f};let S=s===0,D=g==="column-major"?e==="lower"?"upper":"lower":e,L=v==="column-major"?"transpose":"no-transpose",G="no-transpose",H=a,M=t,O=x,j=o==="left"?G:L,C=o==="left"?L:G,Q=Ir=>Ir==="no-transpose"?"transpose":"no-transpose",z=o==="right";A==="column-major"&&([j,C]=[Q(C),Q(j)],z=!z,[H,M]=[M,H]);let R=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),P=await N(r,"symmetrize"),J={x:tr(r,Math.ceil(M/32),"dsymm","x"),y:tr(r,Math.ceil(H/32),"dsymm","y")},ar={x:Math.ceil(x/8),y:Math.ceil(x/8)},ir=x,sr=null,or=null,nr=null,ur=null,K=null,dr=null,er=null,hr=null,Sr=null,cr=null,yr=null,wr=null;try{if(S)er=V(r,16,"dsymm-unread");else{if(c)sr=i._buf,or=i._loBuf;else{let me=W(i);sr=y(r,me.hi,"dsymm-AHi",!1),or=y(r,me.lo,"dsymm-ALo",!1)}if(h)nr=n._buf,ur=n._loBuf;else{let me=W(n);nr=y(r,me.hi,"dsymm-BHi",!1),ur=y(r,me.lo,"dsymm-BLo",!1)}}if(b)K=f._buf,dr=f._loBuf;else{let me=W(f);K=y(r,me.hi,"dsymm-CHi",!0),dr=y(r,me.lo,"dsymm-CLo",!0)}let Ir=null,jr=null;if(!S){hr=V(r,x*ir*4,"dsymm-AdenseHi"),Sr=V(r,x*ir*4,"dsymm-AdenseLo"),cr=T(r,[{value:x,type:"u32"},{value:l,type:"u32"},{value:ir,type:"u32"},{value:D==="upper"?1:0,type:"u32"}],"dsymm-sym-params");let me=P.getBindGroupLayout(0);Ir=E(r,me,[sr,hr,cr]),jr=E(r,me,[or,Sr,cr])}let Hr={hi:hr,lo:Sr,ld:ir},Kr={hi:nr,lo:ur,ld:d},pr={hi:er,lo:er,ld:4},kr=S?pr:z?Kr:Hr,Lr=S?pr:z?Hr:Kr,Br=j==="no-transpose",$r=C==="no-transpose",Cr=!S&&Br&&Nr(kr.hi,kr.ld,H,O),Yr=!S&&Nr(Lr.hi,Lr.ld,$r?O:M,$r?M:O),{hi:te,lo:Fr}=W(new Float64Array([s])),{hi:_r,lo:ye}=W(new Float64Array([u]));yr=T(r,[{value:H,type:"u32"},{value:M,type:"u32"},{value:S?0:O,type:"u32"},{value:te[0],type:"f32"},{value:Fr[0],type:"f32"},{value:_r[0],type:"f32"},{value:ye[0],type:"f32"},{value:kr.ld,type:"u32"},{value:Lr.ld,type:"u32"},{value:w,type:"u32"},{value:j==="transpose"?1:0,type:"u32"},{value:C==="transpose"?1:0,type:"u32"},{value:Cr?1:0,type:"u32"},{value:Yr?1:0,type:"u32"},{value:0,type:"u32"}],"dsymm-gemm-params");let xe=E(r,R.getBindGroupLayout(0),[kr.hi,Dr(r,kr.hi),kr.lo,Lr.hi,Dr(r,Lr.hi),Lr.lo,K,dr,yr]),{commandEncoder:Er,querySet:Vr}=Ur(r),ke=Vr?{timestampWrites:{querySet:Vr,beginningOfPassWriteIndex:0}}:void 0,re=Vr?{timestampWrites:{querySet:Vr,endOfPassWriteIndex:1,...S&&{beginningOfPassWriteIndex:0}}}:void 0;S||(Zr(Er,P,Ir,ar,ke),Zr(Er,P,jr,ar)),Zr(Er,R,xe,J,re);let ue=zr(r,Er,Vr);wr=b?null:xr(r,Er,K,dr),X(r,Er);let oe=await Z(ue);if(b)return oe!==void 0?{gpuTimeMs:oe}:{};let{hi:Le,lo:De}=await vr(wr);wr=null;let ae=Gr(Le,De,f);return oe!==void 0?{C:ae,gpuTimeMs:oe}:{C:ae}}finally{er&&m(er),!c&&sr&&m(sr),!c&&or&&m(or),!h&&nr&&m(nr),!h&&ur&&m(ur),!b&&K&&m(K),!b&&dr&&m(dr),hr&&m(hr),Sr&&m(Sr),cr&&m(cr),yr&&m(yr),wr&&m(wr)}}async function hi(r,o,e,a,t,s,i,l,n,d,u,f,w="row-major"){let p=n instanceof rr,c=u instanceof rr,h=t==="unit";if($(r),Y(r,"dtrmm",{A:n,B:u}),o!=="left"&&o!=="right")throw new Error("side must be 'left' or 'right'.");if(e!=="lower"&&e!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(a!=="no-transpose"&&a!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(!h&&t!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(w!=="row-major"&&w!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof l!="number")throw new Error("alpha must be a number.");if(Number.isNaN(l))throw new Error("alpha must not be NaN.");if(!Number.isFinite(l))throw new Error("alpha must be finite.");if(!Number.isInteger(s)||!Number.isInteger(i)||!Number.isInteger(d)||!Number.isInteger(f))throw new Error("m, n, lda, and ldb must be integers.");if(!p&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!c&&!(u instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(p&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(c&&u.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(p!==c)throw new Error("A and B must both be GpuMatrix or both be Float64Array.");if(s<0||i<0)throw new Error("m and n must be non-negative.");if(s===0||i===0)return c?{}:{B:u};let b=p?n.layout:w,g=c?u.layout:w,v=o==="left"?s:i;if(d<v)throw new Error("lda must be >= "+(o==="left"?"m":"n")+".");if(p){if(d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(n.rows<v||n.cols<v)throw new Error("A is too small for the given m/n and side.")}else if(n.length<(v-1)*d+v)throw new Error("A does not have enough elements for the given dimensions and lda.");let A=g==="column-major"?i:s,x=g==="column-major"?s:i;if(f<x)throw new Error(`ldb must be >= ${g==="column-major"?"rows":"cols"} of B as stored.`);if(c){if(f!==u.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");if(u.rows<s||u.cols<i)throw new Error("B is too small for the given m and n.")}else if(u.length<(A-1)*f+x)throw new Error("B does not have enough elements for the given dimensions and ldb.");let B=b==="column-major"?e==="lower"?"upper":"lower":e,k=b==="column-major"?a==="no-transpose"?"transpose":"no-transpose":a,_=g==="column-major"?"transpose":"no-transpose",I="no-transpose",S=s,D=i,L=v,G=o==="left"?I:_,H=o==="left"?_:I,M=wr=>wr==="no-transpose"?"transpose":"no-transpose",O=o==="right";g==="column-major"&&([G,H]=[M(H),M(G)],O=!O,[S,D]=[D,S]);let j=l===0,Q=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),z=await N(r,"triangularize"),F={x:tr(r,Math.ceil(D/32),"dtrmm","x"),y:tr(r,Math.ceil(S/32),"dtrmm","y")},R={x:Math.ceil(v/8),y:Math.ceil(v/8)},P=v,J=null,ar=null,ir=null,sr=null,or=null,nr=null,ur=null,K=null,dr=null,er=null,hr=null,Sr=null,cr=null,yr=!1;try{if(j)J=V(r,16,"dtrmm-unread");else if(p)ar=n._buf,ir=n._loBuf;else{let ae=W(n);ar=y(r,ae.hi,"dtrmm-AHi",!1),ir=y(r,ae.lo,"dtrmm-ALo",!1)}if(c)sr=u._buf,or=u._loBuf;else{let ae=W(u);sr=y(r,ae.hi,"dtrmm-BHi",!0),or=y(r,ae.lo,"dtrmm-BLo",!0)}j||(nr=V(r,v*P*4,"dtrmm-AdenseHi"),ur=V(r,v*P*4,"dtrmm-AdenseLo"));let wr=GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST;K=V(r,sr.size,"dtrmm-outHi",wr),dr=V(r,or.size,"dtrmm-outLo",wr);let Ir=ae=>[{value:v,type:"u32"},{value:d,type:"u32"},{value:P,type:"u32"},{value:B==="upper"?1:0,type:"u32"},{value:k==="transpose"?1:0,type:"u32"},{value:ae,type:"u32"}],jr=null,Hr=null;if(!j){er=T(r,Ir(h?1:0),"dtrmm-tri-hi-params"),hr=T(r,Ir(h?2:0),"dtrmm-tri-lo-params");let ae=z.getBindGroupLayout(0);jr=E(r,ae,[ar,nr,er]),Hr=E(r,ae,[ir,ur,hr])}let Kr={hi:nr,lo:ur,ld:P},pr={hi:sr,lo:or,ld:f},kr={hi:J,lo:J,ld:4},Lr=j?kr:O?pr:Kr,Br=j?kr:O?Kr:pr,$r=G==="no-transpose",Cr=H==="no-transpose",Yr=!j&&$r&&Nr(Lr.hi,Lr.ld,S,L),te=!j&&Nr(Br.hi,Br.ld,Cr?L:D,Cr?D:L),{hi:Fr,lo:_r}=W(new Float64Array([l]));Sr=T(r,[{value:S,type:"u32"},{value:D,type:"u32"},{value:j?0:L,type:"u32"},{value:Fr[0],type:"f32"},{value:_r[0],type:"f32"},{value:0,type:"f32"},{value:0,type:"f32"},{value:Lr.ld,type:"u32"},{value:Br.ld,type:"u32"},{value:f,type:"u32"},{value:G==="transpose"?1:0,type:"u32"},{value:H==="transpose"?1:0,type:"u32"},{value:Yr?1:0,type:"u32"},{value:te?1:0,type:"u32"},{value:0,type:"u32"}],"dtrmm-gemm-params");let ye=E(r,Q.getBindGroupLayout(0),[Lr.hi,Dr(r,Lr.hi),Lr.lo,Br.hi,Dr(r,Br.hi),Br.lo,K,dr,Sr]),{commandEncoder:xe,querySet:Er}=Ur(r);xe.copyBufferToBuffer(sr,0,K,0,sr.size),xe.copyBufferToBuffer(or,0,dr,0,or.size);let Vr=Er?{timestampWrites:{querySet:Er,beginningOfPassWriteIndex:0}}:void 0,ke=Er?{timestampWrites:{querySet:Er,endOfPassWriteIndex:1,...j&&{beginningOfPassWriteIndex:0}}}:void 0;j||(Zr(xe,z,jr,R,Vr),Zr(xe,z,Hr,R)),Zr(xe,Q,ye,F,ke);let re=zr(r,xe,Er);cr=c?null:xr(r,xe,K,dr),X(r,xe);let ue=await Z(re);if(c)return m(u._buf,u._loBuf),u._buf=K,u._loBuf=dr,yr=!0,ue!==void 0?{gpuTimeMs:ue}:{};let{hi:oe,lo:Le}=await vr(cr);cr=null;let De=Gr(oe,Le,u);return ue!==void 0?{B:De,gpuTimeMs:ue}:{B:De}}finally{J&&m(J),!p&&ar&&m(ar),!p&&ir&&m(ir),!c&&sr&&m(sr),!c&&or&&m(or),nr&&m(nr),ur&&m(ur),K&&!yr&&m(K),dr&&!yr&&m(dr),er&&m(er),hr&&m(hr),Sr&&m(Sr),cr&&m(cr)}}var yt=(r,o,e,a,t)=>({hi:r,lo:o,off:e,rs:a,cs:t}),gi=r=>({...r,rs:r.cs,cs:r.rs}),bi=(r,o,e)=>({...r,off:r.off+o*r.rs+e*r.cs});async function yi(r,o,e,a,t,s,i,l,n,d,u,f,w="row-major"){let p=n instanceof rr,c=u instanceof rr,h=t==="unit";if($(r),Y(r,"dtrsm",{A:n,B:u}),o!=="left"&&o!=="right")throw new Error("side must be 'left' or 'right'.");if(e!=="lower"&&e!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(a!=="no-transpose"&&a!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(!h&&t!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(w!=="row-major"&&w!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof l!="number")throw new Error("alpha must be a number.");if(Number.isNaN(l))throw new Error("alpha must not be NaN.");if(!Number.isFinite(l))throw new Error("alpha must be finite.");if(!Number.isInteger(s)||!Number.isInteger(i)||!Number.isInteger(d)||!Number.isInteger(f))throw new Error("m, n, lda, and ldb must be integers.");if(!p&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!c&&!(u instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(p&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(c&&u.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(p!==c)throw new Error("A and B must both be GpuMatrix or both be Float64Array.");if(s<0||i<0)throw new Error("m and n must be non-negative.");if(s===0||i===0)return c?{}:{B:u};let b=p?n.layout:w,g=c?u.layout:w,v=o==="left"?s:i;if(d<v)throw new Error("lda must be >= "+(o==="left"?"m":"n")+".");if(p){if(d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(n.rows<v||n.cols<v)throw new Error("A is too small for the given m/n and side.")}else if(n.length<(v-1)*d+v)throw new Error("A does not have enough elements for the given dimensions and lda.");let A=g==="column-major"?i:s,x=g==="column-major"?s:i;if(f<x)throw new Error(`ldb must be >= ${g==="column-major"?"rows":"cols"} of B as stored.`);if(c){if(f!==u.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");if(u.rows<s||u.cols<i)throw new Error("B is too small for the given m and n.")}else if(u.length<(A-1)*f+x)throw new Error("B does not have enough elements for the given dimensions and ldb.");let B=b==="column-major"?e==="lower"?"upper":"lower":e,k=b==="column-major"?a==="no-transpose"?"transpose":"no-transpose":a,_=o==="left"?i:s,I=k==="no-transpose"==(B==="lower"),S=o==="left"?I:!I,D=[];for(let dr=0;dr<v;dr+=64)D.push(dr);S||D.reverse();let L=D.length,G=v-(Math.min(D[0]+64,v)-D[0]),H=["f64/dekker","f64/utils/add","f64/utils/multiply"],M=await N(r,[...H,"f64/utils/divide","dtrsm_small"],"main"),O=await N(r,[...H,"f64/utils/batch","dgemm_small"],"main"),j=L>1?await N(r,"block_transfer"):null,C=tr(r,Math.ceil(_/4),"dtrsm"),Q=null,z=null,F=null,R=null,P=null,J=null,ar=null,ir=null,sr=null,or=null,nr=null,ur=[];function K(dr,er){let hr=T(r,dr,er);return ur.push(hr),hr}try{if(p)Q=n._buf,z=n._loBuf;else{let Er=W(n);Q=y(r,Er.hi,"dtrsm-AHi",!1),z=y(r,Er.lo,"dtrsm-ALo",!1)}if(c)F=u._buf,R=u._loBuf;else{let Er=W(u);F=y(r,Er.hi,"dtrsm-BHi",!0),R=y(r,Er.lo,"dtrsm-BLo",!0)}let dr=Er=>Math.max(Er,4)*4,er=L>1?64*_:0;P=V(r,dr(er),"dtrsm-XHi"),J=V(r,dr(er),"dtrsm-XLo"),L>1&&(ar=V(r,dr(G*64),"dtrsm-LpHi"),ir=V(r,dr(G*64),"dtrsm-LpLo"),sr=V(r,dr(G*_),"dtrsm-CpHi"),or=V(r,dr(G*_),"dtrsm-CpLo"));let hr=g==="column-major"?yt(F,R,0,1,f):yt(F,R,0,f,1),Sr=o==="left"?hr:gi(hr),cr=k==="transpose"?yt(Q,z,0,1,d):yt(Q,z,0,d,1),yr=o==="left"?cr:gi(cr),{hi:wr,lo:Ir}=W(new Float64Array([l])),{commandEncoder:jr,querySet:Hr,passDescriptor:Kr}=Ur(r),pr=jr.beginComputePass(Kr),kr=(Er,Vr,ke,re,ue,oe,Le,De,ae,me,Ge)=>{let vt=K([{value:re,type:"u32"},{value:ue,type:"u32"},{value:oe,type:"u32"},{value:me.hi,type:"f32"},{value:me.lo,type:"f32"},{value:Ge.hi,type:"f32"},{value:Ge.lo,type:"f32"},{value:Le,type:"u32"},{value:De,type:"u32"},{value:ae,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:oe>0&&Nr(Er.hi,Le,re,oe)?1:0,type:"u32"},{value:oe>0&&Nr(Vr.hi,De,oe,ue)?1:0,type:"u32"},{value:0,type:"u32"}],"dtrsm-gemm-params");pr.setPipeline(O),pr.setBindGroup(0,E(r,O.getBindGroupLayout(0),[Er.hi,Dr(r,Er.hi),Er.lo,Vr.hi,Dr(r,Vr.hi),Vr.lo,ke.hi,ke.lo,vt])),pr.dispatchWorkgroups(tr(r,Math.ceil(ue/32),"dtrsm","x"),tr(r,Math.ceil(re/32),"dtrsm","y"))},Lr=(Er,Vr,ke,re,ue)=>{let oe=K([{value:ke,type:"u32"},{value:_,type:"u32"},{value:Er.off,type:"u32"},{value:Er.rs,type:"u32"},{value:Er.cs,type:"u32"},{value:Vr.off,type:"u32"},{value:Vr.rs,type:"u32"},{value:Vr.cs,type:"u32"},{value:S?0:1,type:"u32"},{value:h?1:0,type:"u32"},{value:re.hi,type:"f32"},{value:re.lo,type:"f32"},{value:ue,type:"u32"}],"dtrsm-solve-params");pr.setPipeline(M),pr.setBindGroup(0,E(r,M.getBindGroupLayout(0),[Q,z,F,R,P,J,oe])),pr.dispatchWorkgroups(C)},Br=(Er,Vr,ke,re,ue,oe,Le)=>{let De=Er.rs===1&&Er.cs!==1,ae=De?Er.cs:Er.rs,me=K([{value:ke,type:"u32"},{value:re,type:"u32"},{value:ue,type:"u32"},{value:oe,type:"u32"},{value:ae,type:"u32"},{value:De?1:0,type:"u32"},{value:1,type:"u32"},{value:Le,type:"u32"}],"dtrsm-transfer-params");pr.setPipeline(j);for(let[Ge,vt]of[[Vr.hi,Er.hi],[Vr.lo,Er.lo]]){pr.setBindGroup(0,E(r,j.getBindGroupLayout(0),[Ge,vt,me]));let kt=Qe(r,"dtrsm",re,oe);pr.dispatchWorkgroups(kt.x,kt.y,kt.z??1)}},$r={hi:1,lo:0},Cr={hi:-1,lo:0},Yr={hi:wr[0],lo:Ir[0]};if(l===0){let Er={hi:P,lo:J};kr(Er,Er,{hi:F,lo:R},A,x,0,4,4,f,{hi:0,lo:0},{hi:0,lo:0})}else if(L===1)Lr(yr,Sr,v,Yr,0);else{let Er={hi:ar,lo:ir},Vr={hi:sr,lo:or},ke={hi:P,lo:J};D.forEach((re,ue)=>{let oe=Math.min(re+64,v),Le=oe-re,De=ue===0;Lr(bi(yr,re,re),bi(Sr,re,0),Le,De?Yr:$r,_);let ae=S?oe:0,Ge=(S?v:re)-ae;Ge!==0&&(Br(yr,Er,ae,Ge,re,Le,2),Br(Sr,Vr,ae,Ge,0,_,2),kr(Er,ke,Vr,Ge,_,Le,Le,_,_,Cr,De?Yr:$r),Br(Sr,Vr,ae,Ge,0,_,0))})}pr.end();let te=zr(r,jr,Hr);nr=c?null:xr(r,jr,F,R),X(r,jr);let Fr=await Z(te);if(c)return Fr!==void 0?{gpuTimeMs:Fr}:{};let{hi:_r,lo:ye}=await vr(nr);nr=null;let xe=Gr(_r,ye,u);return Fr!==void 0?{B:xe,gpuTimeMs:Fr}:{B:xe}}finally{p||m(...[Q,z].filter(Boolean)),c||m(...[F,R].filter(Boolean)),m(...[P,J,ar,ir,sr,or,nr].filter(Boolean)),m(ur)}}var Ot=512,yl=3,xl=4,xi=new WeakMap;function Wt(r,o){return Math.ceil(o/64)*Math.ceil(r/64)>=36}async function vl(r){let[o,e]=await Promise.all([N(r,"sgemm_large"),N(r,"sgemm_small")]),a=Ot*Ot*4,t=V(r,a,"tiles-probe-A"),s=V(r,a,"tiles-probe-B"),i=V(r,a,"tiles-probe-C"),l=Ot,n=T(r,[{value:l,type:"u32"},{value:l,type:"u32"},{value:l,type:"u32"},{value:1,type:"f32"},{value:0,type:"f32"},{value:l,type:"u32"},{value:l,type:"u32"},{value:l,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:1,type:"u32"},{value:1,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"}],"tiles-probe-params");try{let d=[t,Dr(r,t),s,Dr(r,s),i,n],u=[[o,Math.ceil(l/64),Math.ceil(l/64)],[e,Math.ceil(l/32),Math.ceil(l/32)]].map(([p,c,h])=>({pipeline:p,x:c,y:h,bindGroup:E(r,p.getBindGroupLayout(0),d)})),f=async({pipeline:p,bindGroup:c,x:h,y:b})=>{let g=r.createCommandEncoder(),v=g.beginComputePass();v.setPipeline(p),v.setBindGroup(0,c);for(let x=0;x<xl;x++)v.dispatchWorkgroups(h,b);v.end();let A=performance.now();return r.queue.submit([g.finish()]),await r.queue.onSubmittedWorkDone(),performance.now()-A};for(let p of u)await f(p);let w=[1/0,1/0];for(let p=0;p<yl;p++)for(let[c,h]of u.entries())w[c]=Math.min(w[c],await f(h));return w[0]<=w[1]}finally{m(t,s,i,n)}}function qt(r){let o=xi.get(r);return o||(o=vl(r).catch(()=>!0),xi.set(r,o)),o}async function Ee(r,o,e){return Wt(o,e)&&await qt(r)}function ot(r){return r.length<=2?r.join(" and "):`${r.slice(0,-1).join(", ")}, and ${r.at(-1)}`}function Tr(r,o,e){if(!e.includes(o))throw new Error(`${r} must be ${e.map(a=>`'${a}'`).join(" or ")}.`)}function le(r,o){if(typeof o!="number")throw new Error(`${r} must be a number.`);if(Number.isNaN(o))throw new Error(`${r} must not be NaN.`);if(!Number.isFinite(o))throw new Error(`${r} must be finite.`)}function _e(r){if(!Object.values(r).every(o=>Number.isInteger(o)))throw new Error(`${ot(Object.keys(r))} must be integers.`)}function Ae(r){if(Object.values(r).some(o=>o<0))throw new Error(`${ot(Object.keys(r))} must be non-negative.`)}function Fe(r){if(Object.values(r).some(o=>o<=0))throw new Error(`${ot(Object.keys(r))} must be positive.`)}function Qr(r,o,e,a){if(!(o instanceof e)&&!(o instanceof a))throw new Error(`${r} must be a ${e.name} or ${a.typeName}.`)}function Me(r,o,e){let a=Object.keys(r),t=Object.values(r).map(i=>i instanceof rr),s=e instanceof rr;if(t.some(Boolean)&&!s)throw new Error(`${o} must be a GpuMatrix when ${a.join(" or ")} is a GpuMatrix.`);if(s&&!t.every(Boolean))throw new Error(a.length===1?`${a[0]} must be a GpuMatrix when ${o} is a GpuMatrix.`:`${ot(a)} must be GpuMatrix when ${o} is a GpuMatrix.`);return s}function xt(r,o){let[e,a]=Object.values(r).map(t=>t instanceof rr);if(e!==a)throw new Error(`${ot(Object.keys(r))} must both be ${rr.typeName} or both be ${o.name}.`);return e}function Re(r,o,e,a,t,s){if(e<t)throw new Error(`${a} must be >= ${s}.`);if(o instanceof rr){if(e!==o.lda)throw new Error(`${a} must match ${r}.lda when ${r} is a GpuMatrix.`);if(o.rows<t||o.cols<t)throw new Error(`${r} is too small: needs at least ${t}\xD7${t} (rows\xD7cols), got ${o.rows}\xD7${o.cols}.`)}else if(o.length<(t-1)*e+t)throw new Error(`${r} does not have enough elements for the given dimensions and ${a}.`)}function ie(r,o,e,a,t){let s=t.layout==="column-major",i=s?t.cols:t.rows,l=s?t.rows:t.cols;if(e<l)throw new Error(`${a} must be >= ${s?"rows":"cols"} of ${r} as stored.`);if(o instanceof rr){if(e!==o.lda)throw new Error(`${a} must match ${r}.lda when ${r} is a GpuMatrix.`);if(o.rows<t.rows||o.cols<t.cols)throw new Error(`${r} is too small: needs at least ${t.rows}\xD7${t.cols} (rows\xD7cols), got ${o.rows}\xD7${o.cols}.`)}else if(o.length<(i-1)*e+l)throw new Error(`${r} does not have enough elements for the given dimensions and ${a}.`)}function Mr(r,o){return r instanceof rr?r.layout:o}function Or(r){return r==="no-transpose"?"transpose":"no-transpose"}async function vi(r,o,e,a,t,s,i,l,n,d,u,f,w,p,c="row-major"){$(r),Y(r,"sgemm",{A:l,B:d,C:w}),Tr("transA",o,["no-transpose","transpose"]),Tr("transB",e,["no-transpose","transpose"]),Tr("layout",c,["row-major","column-major"]),le("alpha",i),le("beta",f),_e({m:a,n:t,k:s,lda:n,ldb:u,ldc:p}),Qr("A",l,Float32Array,rr),Qr("B",d,Float32Array,rr),Qr("C",w,Float32Array,rr);let h=Me({A:l,B:d},"C",w);if(Ae({m:a,n:t,k:s}),Fe({lda:n,ldb:u,ldc:p}),a===0||t===0)return h?{}:{C:w};if(ie("A",l,n,"lda",{rows:o==="no-transpose"?a:s,cols:o==="no-transpose"?s:a,layout:Mr(l,c)}),ie("B",d,u,"ldb",{rows:e==="no-transpose"?s:t,cols:e==="no-transpose"?t:s,layout:Mr(d,c)}),ie("C",w,p,"ldc",{rows:a,cols:t,layout:Mr(w,c)}),(i===0||s===0)&&f===1)return h?{}:{C:w};Mr(l,c)==="column-major"&&(o=Or(o)),Mr(d,c)==="column-major"&&(e=Or(e)),Mr(w,c)==="column-major"&&([l,d,n,u,a,t]=[d,l,u,n,t,a],[o,e]=[Or(e),Or(o)]);let b=i===0,g=Math.ceil(t/64),v=Math.ceil(a/64),A=await Ee(r,a,t),x=await N(r,A?"sgemm_large":"sgemm_small"),B=null,k=null,_=null,I=null,S=null;try{B=b&&!h?V(r,16,"sgemm-unread"):null,k=B??ee(r,l,"sgemm-A"),_=B??ee(r,d,"sgemm-B"),I=dt(r,w,"sgemm-C",f===0&&Ke(w.length,a,t,p));let[D,L]=o==="no-transpose"?[a,s]:[s,a],[G,H]=e==="no-transpose"?[s,t]:[t,s],M=!b&&Nr(k,n,D,L),O=!b&&Nr(_,u,G,H);S=T(r,[q(a),q(t),q(b?0:s),de(i),de(f),q(n),q(u),q(p),q(+(o==="transpose")),q(+(e==="transpose")),q(Number(M)),q(Number(O)),q(0),q(0),q(0),q(0),q(0)],"sgemm-params");let j=E(r,x.getBindGroupLayout(0),[k,Dr(r,k),_,Dr(r,_),I,S]),C=A?{x:tr(r,g,"sgemm","x"),y:tr(r,v,"sgemm","y")}:{x:tr(r,Math.ceil(t/32),"sgemm","x"),y:tr(r,Math.ceil(a/32),"sgemm","y")},{commandEncoder:Q,ts:z}=Rr(r,x,j,C),F=h?null:mr(r,Q,I);X(r,Q);let R=await Z(z);if(h)return R!==void 0?{gpuTimeMs:R}:{};let P=await fr(F,Float32Array);return R!==void 0?{C:P,gpuTimeMs:R}:{C:P}}finally{h||m(B??[k,_],I),m(S)}}async function ki(r,o,e,a,t,s,i,l,n,d,u,f,w,p,c,h="row-major"){$(r),Y(r,"sgemmtr",{A:n,B:u,C:p}),Tr("uplo",o,["lower","upper"]),Tr("transA",e,["no-transpose","transpose"]),Tr("transB",a,["no-transpose","transpose"]),Tr("layout",h,["row-major","column-major"]),le("alpha",l),le("beta",w),_e({m:t,n:s,k:i,lda:d,ldb:f,ldc:c}),Qr("A",n,Float32Array,rr),Qr("B",u,Float32Array,rr),Qr("C",p,Float32Array,rr);let b=Me({A:n,B:u},"C",p);if(Ae({m:t,n:s,k:i}),Fe({lda:d,ldb:f,ldc:c}),t===0||s===0)return b?{}:{C:p};if(ie("A",n,d,"lda",{rows:e==="no-transpose"?t:i,cols:e==="no-transpose"?i:t,layout:Mr(n,h)}),ie("B",u,f,"ldb",{rows:a==="no-transpose"?i:s,cols:a==="no-transpose"?s:i,layout:Mr(u,h)}),ie("C",p,c,"ldc",{rows:t,cols:s,layout:Mr(p,h)}),(l===0||i===0)&&w===1)return b?{}:{C:p};Mr(n,h)==="column-major"&&(e=Or(e)),Mr(u,h)==="column-major"&&(a=Or(a)),Mr(p,h)==="column-major"&&([n,u,d,f,t,s]=[u,n,f,d,s,t],[e,a]=[Or(a),Or(e)],o=o==="lower"?"upper":"lower");let g=l===0,v=Math.ceil(s/64),A=Math.ceil(t/64),x=await Ee(r,t,s),B=await N(r,x?"sgemm_large":"sgemm_small"),k=null,_=null,I=null,S=null,D=null;try{k=g&&!b?V(r,16,"sgemmtr-unread"):null,_=k??ee(r,n,"sgemmtr-A"),I=k??ee(r,u,"sgemmtr-B"),S=ee(r,p,"sgemmtr-C",!0);let[L,G]=e==="no-transpose"?[t,i]:[i,t],[H,M]=a==="no-transpose"?[i,s]:[s,i],O=!g&&Nr(_,d,L,G),j=!g&&Nr(I,f,H,M);D=T(r,[q(t),q(s),q(g?0:i),de(l),de(w),q(d),q(f),q(c),q(+(e==="transpose")),q(+(a==="transpose")),q(Number(O)),q(Number(j)),q(o==="lower"?1:2),q(0),q(0),q(0),q(0)],"sgemmtr-params");let C=E(r,B.getBindGroupLayout(0),[_,Dr(r,_),I,Dr(r,I),S,D]),Q=x?{x:tr(r,v,"sgemmtr","x"),y:tr(r,A,"sgemmtr","y")}:{x:tr(r,Math.ceil(s/32),"sgemmtr","x"),y:tr(r,Math.ceil(t/32),"sgemmtr","y")},{commandEncoder:z,ts:F}=Rr(r,B,C,Q),R=b?null:mr(r,z,S);X(r,z);let P=await Z(F);if(b)return P!==void 0?{gpuTimeMs:P}:{};let J=await fr(R,Float32Array);return P!==void 0?{C:J,gpuTimeMs:P}:{C:J}}finally{b||m(k??[_,I],S),m(D)}}async function Bi(r,o,e,a,t,s,i,l,n,d,u,f="row-major"){$(r),Y(r,"ssyrk",{A:i,C:d}),Tr("uplo",o,["lower","upper"]),Tr("trans",e,["no-transpose","transpose"]),Tr("layout",f,["row-major","column-major"]),le("alpha",s),le("beta",n),_e({n:a,k:t,lda:l,ldc:u}),Qr("A",i,Float32Array,rr),Qr("C",d,Float32Array,rr);let w=Me({A:i},"C",d);if(Ae({n:a,k:t}),Fe({lda:l,ldc:u}),a===0)return w?{}:{C:d};ie("A",i,l,"lda",{rows:e==="no-transpose"?a:t,cols:e==="no-transpose"?t:a,layout:Mr(i,f)}),Re("C",d,u,"ldc",a,"n");let p=e;Mr(i,f)==="column-major"&&(p=Or(p));let c=Or(p);if(Mr(d,f)==="column-major"&&([p,c]=[Or(c),Or(p)],o=o==="lower"?"upper":"lower"),(s===0||t===0)&&n===1)return w?{}:{C:d};let h=s===0,b=Math.ceil(a/64),g=Math.ceil(a/64),v=await Ee(r,a,a),A=await N(r,v?"sgemm_large":"sgemm_small"),x=null,B=null,k=null,_=null,I=null;try{x=h?V(r,16,"ssyrk-unread"):null,B=w?i._buf:x??ee(r,i,"ssyrk-A"),_=ee(r,d,"ssyrk-C",!0),k=x??(w?V(r,B.size,"ssyrk-B",GPUBufferUsage.COPY_DST):y(r,i,"ssyrk-B",!1));let[S,D]=p==="no-transpose"?[a,t]:[t,a],[L,G]=c==="no-transpose"?[t,a]:[a,t],H=!h&&Nr(B,l,S,D),M=!h&&Nr(k,l,L,G);I=T(r,[q(a),q(a),q(h?0:t),de(s),de(n),q(l),q(l),q(u),q(+(p==="transpose")),q(+(c==="transpose")),q(Number(H)),q(Number(M)),q(o==="lower"?1:2),q(0),q(0),q(0),q(0)],"ssyrk-params");let O=E(r,A.getBindGroupLayout(0),[B,Dr(r,B),k,Dr(r,k),_,I]),j=v?{x:tr(r,b,"ssyrk","x"),y:tr(r,g,"ssyrk","y")}:{x:tr(r,Math.ceil(a/32),"ssyrk","x"),y:tr(r,Math.ceil(a/32),"ssyrk","y")},{commandEncoder:C,querySet:Q,passDescriptor:z}=Ur(r);w&&!x&&C.copyBufferToBuffer(B,0,k,0,B.size),Zr(C,A,O,j,z);let F=zr(r,C,Q),R=w?null:mr(r,C,_);X(r,C);let P=await Z(F);if(w)return P!==void 0?{gpuTimeMs:P}:{};let J=await fr(R,Float32Array);return P!==void 0?{C:J,gpuTimeMs:P}:{C:J}}finally{!w&&!x&&m(B),m(k),w||m(_),m(I)}}async function _i(r,o,e,a,t,s,i,l,n,d,u,f,w,p="row-major"){$(r),Y(r,"ssyr2k",{A:i,B:n,C:f}),Tr("uplo",o,["lower","upper"]),Tr("trans",e,["no-transpose","transpose"]),Tr("layout",p,["row-major","column-major"]),le("alpha",s),le("beta",u),_e({n:a,k:t,lda:l,ldb:d,ldc:w}),Qr("A",i,Float32Array,rr),Qr("B",n,Float32Array,rr),Qr("C",f,Float32Array,rr);let c=Me({A:i,B:n},"C",f);if(Ae({n:a,k:t}),Fe({lda:l,ldb:d,ldc:w}),a===0)return c?{}:{C:f};let[h,b]=e==="no-transpose"?[a,t]:[t,a];ie("A",i,l,"lda",{rows:h,cols:b,layout:Mr(i,p)}),ie("B",n,d,"ldb",{rows:h,cols:b,layout:Mr(n,p)}),Re("C",f,w,"ldc",a,"n");let g=Mr(i,p)==="column-major"?Or(e):e,v=Mr(n,p)==="column-major"?Or(e):e,A=Mr(f,p)==="column-major";A&&(o=o==="lower"?"upper":"lower");function x(j,C,Q,z,F,R){let P=j,J=Or(z);return A?{transX:Or(J),X:F,ldX:R,transY:Or(P),Y:C,ldY:Q}:{transX:P,X:C,ldX:Q,transY:J,Y:F,ldY:R}}if((s===0||t===0)&&u===1)return c?{}:{C:f};let B=s===0,k=Math.ceil(a/64),_=Math.ceil(a/64),I=await Ee(r,a,a),S=await N(r,I?"sgemm_large":"sgemm_small"),D=null,L=null,G=null,H=null,M=null,O=null;try{D=B&&!c?V(r,16,"ssyr2k-unread"):null,L=D??ee(r,i,"ssyr2k-A"),G=D??ee(r,n,"ssyr2k-B"),H=ee(r,f,"ssyr2k-C",!0);let j=x(g,L,l,v,G,d),C=x(v,G,d,g,L,l),Q=er=>{let[hr,Sr]=er.transX==="no-transpose"?[a,t]:[t,a],[cr,yr]=er.transY==="no-transpose"?[t,a]:[a,t];return[!B&&Nr(er.X,er.ldX,hr,Sr),!B&&Nr(er.Y,er.ldY,cr,yr)]},z=(er,hr)=>{let[Sr,cr]=Q(er);return T(r,[q(a),q(a),q(B?0:t),de(s),de(hr),q(er.ldX),q(er.ldY),q(w),q(+(er.transX==="transpose")),q(+(er.transY==="transpose")),q(Number(Sr)),q(Number(cr)),q(o==="lower"?1:2),q(0),q(0),q(0),q(0)],"ssyr2k-params")};M=z(j,u),B||(O=z(C,1));let F=(er,hr)=>E(r,S.getBindGroupLayout(0),[er.X,Dr(r,er.X),er.Y,Dr(r,er.Y),H,hr]),R=F(j,M),P=B?null:F(C,O),J=I?{x:tr(r,k,"ssyr2k","x"),y:tr(r,_,"ssyr2k","y")}:{x:tr(r,Math.ceil(a/32),"ssyr2k","x"),y:tr(r,Math.ceil(a/32),"ssyr2k","y")},{commandEncoder:ar,querySet:ir}=Ur(r),sr=ir?{timestampWrites:{querySet:ir,beginningOfPassWriteIndex:0,...B&&{endOfPassWriteIndex:1}}}:void 0,or=ir?{timestampWrites:{querySet:ir,endOfPassWriteIndex:1}}:void 0;Zr(ar,S,R,J,sr),B||Zr(ar,S,P,J,or);let nr=zr(r,ar,ir),ur=c?null:mr(r,ar,H);X(r,ar);let K=await Z(nr);if(c)return K!==void 0?{gpuTimeMs:K}:{};let dr=await fr(ur,Float32Array);return K!==void 0?{C:dr,gpuTimeMs:K}:{C:dr}}finally{c||m(D??[L,G],H),m(M,O)}}async function Ai(r,o,e,a,t,s,i,l,n,d,u,f,w,p="row-major"){$(r),Y(r,"ssymm",{A:i,B:n,C:f}),Tr("side",o,["left","right"]),Tr("uplo",e,["lower","upper"]),Tr("layout",p,["row-major","column-major"]),le("alpha",s),le("beta",u),_e({m:a,n:t,lda:l,ldb:d,ldc:w}),Qr("A",i,Float32Array,rr),Qr("B",n,Float32Array,rr),Qr("C",f,Float32Array,rr);let c=Me({A:i,B:n},"C",f);if(Ae({m:a,n:t}),a===0||t===0)return c?{}:{C:f};let h=o==="left"?a:t;Re("A",i,l,"lda",h,o==="left"?"m":"n"),ie("B",n,d,"ldb",{rows:a,cols:t,layout:Mr(n,p)}),ie("C",f,w,"ldc",{rows:a,cols:t,layout:Mr(f,p)});let b=Mr(i,p)==="column-major"?e==="lower"?"upper":"lower":e,g=Mr(n,p)==="column-major"?"transpose":"no-transpose",v="no-transpose",[A,x]=[a,t],B=h,k=o==="left"?v:g,_=o==="left"?g:v,I=o==="right";if(Mr(f,p)==="column-major"&&([k,_]=[Or(_),Or(k)],I=!I,[A,x]=[x,A]),s===0&&u===1)return c?{}:{C:f};let S=s===0,D=h,L=Math.ceil(x/64),G=Math.ceil(A/64),H=await Ee(r,A,x),M=await N(r,H?"sgemm_large":"sgemm_small"),O=await N(r,"symmetrize"),j=null,C=null,Q=null,z=null,F=null,R=null,P=null;try{j=S?V(r,16,"ssymm-unread"):null,j||(C=ee(r,i,"ssymm-A"),Q=ee(r,n,"ssymm-B"),F=V(r,h*D*4,"ssymm-Adense")),z=dt(r,f,"ssymm-C",u===0&&Ke(f.length,A,x,w)),S||(R=T(r,[q(h),q(l),q(D),q(b==="upper"?1:0)],"ssymm-sym-params"));let J=j??(I?Q:F),ar=I?d:D,ir=j??(I?F:Q),sr=I?D:d,[or,nr]=k==="no-transpose"?[A,B]:[B,A],[ur,K]=_==="no-transpose"?[B,x]:[x,B],dr=!S&&Nr(J,ar,or,nr),er=!S&&Nr(ir,sr,ur,K);P=T(r,[q(A),q(x),q(S?0:B),de(s),de(u),q(ar),q(sr),q(w),q(+(k==="transpose")),q(+(_==="transpose")),q(Number(dr)),q(Number(er)),q(0),q(0),q(0),q(0),q(0)],"ssymm-gemm-params");let hr=!S&&E(r,O.getBindGroupLayout(0),[C,F,R]),Sr=E(r,M.getBindGroupLayout(0),[J,Dr(r,J),ir,Dr(r,ir),z,P]),cr=H?{x:tr(r,L,"ssymm","x"),y:tr(r,G,"ssymm","y")}:{x:tr(r,Math.ceil(x/32),"ssymm","x"),y:tr(r,Math.ceil(A/32),"ssymm","y")},{commandEncoder:yr,querySet:wr}=Ur(r),Ir=wr?{timestampWrites:{querySet:wr,beginningOfPassWriteIndex:0}}:void 0,jr=wr?{timestampWrites:{querySet:wr,endOfPassWriteIndex:1,...S&&{beginningOfPassWriteIndex:0}}}:void 0;S||Zr(yr,O,hr,{x:Math.ceil(h/8),y:Math.ceil(h/8)},Ir),Zr(yr,M,Sr,cr,jr);let Hr=zr(r,yr,wr),Kr=c?null:mr(r,yr,z);X(r,yr);let pr=await Z(Hr);if(c)return pr!==void 0?{gpuTimeMs:pr}:{};let kr=await fr(Kr,Float32Array);return pr!==void 0?{C:kr,gpuTimeMs:pr}:{C:kr}}finally{m(j,F,R,P),c||m(C,Q,z)}}async function Si(r,o,e,a,t,s,i,l,n,d,u,f,w="row-major"){$(r),Y(r,"strmm",{A:n,B:u}),Tr("side",o,["left","right"]),Tr("uplo",e,["lower","upper"]),Tr("transA",a,["no-transpose","transpose"]),Tr("diag",t,["unit","non-unit"]),Tr("layout",w,["row-major","column-major"]),le("alpha",l),_e({m:s,n:i,lda:d,ldb:f}),Qr("A",n,Float32Array,rr),Qr("B",u,Float32Array,rr);let p=xt({A:n,B:u},Float32Array);if(Ae({m:s,n:i}),s===0||i===0)return p?{}:{B:u};let c=o==="left"?s:i;Re("A",n,d,"lda",c,o==="left"?"m":"n"),ie("B",u,f,"ldb",{rows:s,cols:i,layout:Mr(u,w)});let h=Mr(n,w)==="column-major",b=h?e==="lower"?"upper":"lower":e,g=h?Or(a):a,v=Mr(u,w)==="column-major",A=v?"transpose":"no-transpose",x="no-transpose",[B,k]=[s,i],_=c,I=o==="left"?x:A,S=o==="left"?A:x,D=o==="right";v&&([I,S]=[Or(S),Or(I)],D=!D,[B,k]=[k,B]);let L=l===0,G=c,H=Math.ceil(k/64),M=Math.ceil(B/64),O=await Ee(r,B,k),j=await N(r,O?"sgemm_large":"sgemm_small"),C=await N(r,"triangularize"),Q=null,z=null,F=null,R=null,P=null,J=null,ar=null,ir=!1;try{L?Q=V(r,16,"strmm-unread"):z=ee(r,n,"strmm-A"),F=ee(r,u,"strmm-B",!0),L||(R=V(r,c*G*4,"strmm-Adense")),P=V(r,B*f*4,"strmm-out",GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST),L||(J=T(r,[q(c),q(d),q(G),q(b==="upper"?1:0),q(+(g==="transpose")),q(+(t==="unit"))],"strmm-tri-params"));let sr=Q??(D?F:R),or=D?f:G,nr=Q??(D?R:F),ur=D?G:f,K=I==="no-transpose",dr=S==="no-transpose",[er,hr]=K?[B,_]:[_,B],[Sr,cr]=dr?[_,k]:[k,_],yr=!L&&Nr(sr,or,er,hr),wr=!L&&Nr(nr,ur,Sr,cr),Ir=g==="no-transpose"==(b==="lower"),jr=!D,Hr=Ir!==(jr?!K:!dr),Kr=jr?Hr?1:2:Hr?3:4;ar=T(r,[q(B),q(k),q(L?0:_),de(l),de(0),q(or),q(ur),q(f),q(+(I==="transpose")),q(+(S==="transpose")),q(Number(yr)),q(Number(wr)),q(0),q(0),q(0),q(0),q(L?0:Kr)],"strmm-gemm-params");let pr=!L&&E(r,C.getBindGroupLayout(0),[z,R,J]),kr=E(r,j.getBindGroupLayout(0),[sr,Dr(r,sr),nr,Dr(r,nr),P,ar]),Lr=O?{x:tr(r,H,"strmm","x"),y:tr(r,M,"strmm","y")}:{x:tr(r,Math.ceil(k/32),"strmm","x"),y:tr(r,Math.ceil(B/32),"strmm","y")},{commandEncoder:Br,querySet:$r}=Ur(r);Br.copyBufferToBuffer(F,0,P,0,Math.min(F.size,P.size));let Cr=$r?{timestampWrites:{querySet:$r,beginningOfPassWriteIndex:0}}:void 0,Yr=$r?{timestampWrites:{querySet:$r,endOfPassWriteIndex:1,...L&&{beginningOfPassWriteIndex:0}}}:void 0;L||Zr(Br,C,pr,{x:Math.ceil(c/8),y:Math.ceil(c/8)},Cr),Zr(Br,j,kr,Lr,Yr);let te=zr(r,Br,$r),Fr=p?null:mr(r,Br,P);X(r,Br);let _r=await Z(te);if(p)return m(u._buf),u._buf=P,ir=!0,_r!==void 0?{gpuTimeMs:_r}:{};let ye=await fr(Fr,Float32Array);return _r!==void 0?{B:ye,gpuTimeMs:_r}:{B:ye}}finally{m(Q,R,J,ar),p||m(z,F),ir||m(P)}}var Se=(r,o,e,a)=>({buffer:r,off:o,rs:e,cs:a}),at=r=>({...r,rs:r.cs,cs:r.rs}),ve=(r,o,e)=>({...r,off:r.off+o*r.rs+e*r.cs});function Li(r,o){typeof o=="number"?r.dispatchWorkgroups(o):r.dispatchWorkgroups(o.x,o.y,o.z??1)}var Di=8,kl=2048,Bl=1024;function _l(r,o,e,a,t,s,i,l,n,d,u,f,w=0){if(w!==0&&i.cs!==1)throw new Error("strsm: an element-triangular gemm needs a row-major C.");i.cs!==1&&([t,s,i]=[at(s),at(t),at(i)],[l,n]=[n,l]);let p=t.cs===1,c=s.cs===1,h=p?t.rs:t.cs,b=c?s.rs:s.cs,g=Nr(t.buffer,h,p?l:d,p?d:l,t.off),v=Nr(s.buffer,b,c?d:n,c?n:d,s.off),A=Math.ceil(n/64),x=Math.ceil(l/64),B=e.largeWins&&Wt(l,n),k=B?e.large:e.small,_=a([{value:l,type:"u32"},{value:n,type:"u32"},{value:d,type:"u32"},{value:u,type:"f32"},{value:f,type:"f32"},{value:h,type:"u32"},{value:b,type:"u32"},{value:i.rs,type:"u32"},{value:p?0:1,type:"u32"},{value:c?0:1,type:"u32"},{value:g?1:0,type:"u32"},{value:v?1:0,type:"u32"},{value:0,type:"u32"},{value:t.off,type:"u32"},{value:s.off,type:"u32"},{value:i.off,type:"u32"},{value:w,type:"u32"}],"strsm-gemm-params");o.setPipeline(k),o.setBindGroup(0,E(r,k.getBindGroupLayout(0),[t.buffer,Dr(r,t.buffer),s.buffer,Dr(r,s.buffer),i.buffer,_])),o.dispatchWorkgroups(tr(r,B?A:Math.ceil(n/32),"strsm","x"),tr(r,B?x:Math.ceil(l/32),"strsm","y"))}async function Ei(r,o,e,a,t,s,i,l,n,d,u,f,w="row-major"){$(r),Y(r,"strsm",{A:n,B:u}),Tr("side",o,["left","right"]),Tr("uplo",e,["lower","upper"]),Tr("transA",a,["no-transpose","transpose"]),Tr("diag",t,["unit","non-unit"]),Tr("layout",w,["row-major","column-major"]),le("alpha",l),_e({m:s,n:i,lda:d,ldb:f}),Qr("A",n,Float32Array,rr),Qr("B",u,Float32Array,rr);let p=xt({A:n,B:u},Float32Array);Ae({m:s,n:i});let c=t==="unit";if(s===0||i===0)return p?{}:{B:u};let h=o==="left"?s:i;Re("A",n,d,"lda",h,o==="left"?"m":"n"),ie("B",u,f,"ldb",{rows:s,cols:i,layout:Mr(u,w)});let b=Mr(n,w)==="column-major",g=Mr(u,w)==="column-major",v=b?e==="lower"?"upper":"lower":e,A=b?Or(a):a,[x,B]=g?[i,s]:[s,i],k=o==="left"?i:s,_=o==="left",I=A==="no-transpose"==(v==="lower"),S=o==="left"?I:!I,D=[];for(let or=0;or<h;or+=64)D.push(or);S||D.reverse();let L=D.length,G=await N(r,"strsm_small"),H=L>Di&&!p&&($e(u,u.length)||Ye(n,h,d,v==="lower",c)),M=L>Di&&!H,O=M&&h>=kl&&k>=Bl,j=M?await N(r,"strsv_invert_block"):null,C=M?await N(r,"block_transfer"):null,Q=tr(r,Math.ceil(k/4),"strsm"),z={small:await N(r,"sgemm_small"),large:await N(r,"sgemm_large"),largeWins:await qt(r)},F=null,R=null,P=null,J=null,ar=null,ir=[];function sr(or,nr){let ur=T(r,or,nr);return ir.push(ur),ur}try{F=ee(r,n,"strsm-A"),R=ee(r,u,"strsm-B",!0),M&&(P=V(r,L*64*64*4,"strsm-Ainv")),O&&(ar=V(r,h*k*4,"strsm-Xall")),J=V(r,(L>1?64*k:4)*4,"strsm-Xblock");let or=g?Se(R,0,1,f):Se(R,0,f,1),nr=o==="left"?or:at(or),ur=A==="transpose"?Se(F,0,1,d):Se(F,0,d,1),K=o==="left"?ur:at(ur),dr=Se(J,0,k,1),{commandEncoder:er,querySet:hr,passDescriptor:Sr}=Ur(r),cr=er.beginComputePass(Sr),yr=(pr,kr,Lr,Br,$r,Cr,Yr,te,Fr=0)=>_l(r,cr,z,sr,pr,kr,Lr,Br,$r,Cr,Yr,te,Fr),wr=(pr,kr,Lr,Br,$r)=>{let Cr=sr([{value:Lr,type:"u32"},{value:k,type:"u32"},{value:pr.off,type:"u32"},{value:pr.rs,type:"u32"},{value:pr.cs,type:"u32"},{value:kr.off,type:"u32"},{value:kr.rs,type:"u32"},{value:kr.cs,type:"u32"},{value:S?0:1,type:"u32"},{value:c?1:0,type:"u32"},{value:Br,type:"f32"},{value:$r,type:"u32"},{value:0,type:"u32"}],"strsm-solve-params");cr.setPipeline(G),cr.setBindGroup(0,E(r,G.getBindGroupLayout(0),[F,R,Cr,J])),cr.dispatchWorkgroups(Q)};if(l===0){let pr=Se(J,0,1,1);yr(pr,pr,Se(R,0,f,1),x,B,0,0,0)}else if(L===1)wr(K,nr,h,l,0);else{if(l!==1){let pr=Se(J,0,1,1);yr(pr,pr,Se(R,0,f,1),x,B,0,0,l)}if(M){let pr=sr([{value:h,type:"u32"},{value:d,type:"u32"},{value:A==="transpose"?1:0,type:"u32"},{value:v==="upper"?1:0,type:"u32"},{value:c?1:0,type:"u32"}],"strsm-invert-params");if(cr.setPipeline(j),cr.setBindGroup(0,E(r,j.getBindGroupLayout(0),[F,P,pr])),cr.dispatchWorkgroups(L),O){let kr=Se(ar,0,k,1),Lr=Cr=>{let Yr=Cr*64,te=Math.min(64,h-Yr),Fr=Cr*64*64,_r=o==="left"?Se(P,Fr,1,64):Se(P,Fr,64,1);yr(_r,ve(nr,Yr,0),ve(kr,Yr,0),te,k,te,1,0,S?5:6)},Br=(Cr,Yr)=>{if(Yr-Cr===1)return Lr(Cr);let te=Cr+Math.floor((Yr-Cr)/2),Fr=Cr*64,_r=te*64,ye=Math.min(Yr*64,h);S?(Br(Cr,te),yr(ve(K,_r,Fr),ve(kr,Fr,0),ve(nr,_r,0),ye-_r,k,_r-Fr,-1,1),Br(te,Yr)):(Br(te,Yr),yr(ve(K,Fr,_r),ve(kr,_r,0),ve(nr,Fr,0),_r-Fr,k,ye-_r,-1,1),Br(Cr,te))};Br(0,L);let $r=sr([{value:0,type:"u32"},{value:h,type:"u32"},{value:0,type:"u32"},{value:k,type:"u32"},{value:f,type:"u32"},{value:g?1:0,type:"u32"},{value:_?1:0,type:"u32"},{value:0,type:"u32"}],"strsm-copy-params");cr.setPipeline(C),cr.setBindGroup(0,E(r,C.getBindGroupLayout(0),[ar,R,$r])),Li(cr,Qe(r,"strsm",h,k))}else for(let kr of D){let Lr=Math.min(kr+64,h),Br=Lr-kr,Cr=kr/64*64*64,Yr=o==="left"?Se(P,Cr,1,64):Se(P,Cr,64,1);yr(Yr,ve(nr,kr,0),dr,Br,k,Br,1,0,S?5:6);let te=sr([{value:kr,type:"u32"},{value:Br,type:"u32"},{value:0,type:"u32"},{value:k,type:"u32"},{value:f,type:"u32"},{value:g?1:0,type:"u32"},{value:_?1:0,type:"u32"},{value:0,type:"u32"}],"strsm-scatter-params");cr.setPipeline(C),cr.setBindGroup(0,E(r,C.getBindGroupLayout(0),[J,R,te])),Li(cr,Qe(r,"strsm",Br,k));let Fr=S?Lr:0,_r=S?h:kr;Fr>=_r||yr(ve(K,Fr,kr),dr,ve(nr,Fr,0),_r-Fr,k,Br,-1,1)}}else for(let pr of D){let kr=Math.min(pr+64,h),Lr=kr-pr;wr(ve(K,pr,pr),ve(nr,pr,0),Lr,1,k);let Br=S?kr:0,$r=S?h:pr;Br>=$r||yr(ve(K,Br,pr),dr,ve(nr,Br,0),$r-Br,k,Lr,-1,1)}}cr.end();let Ir=zr(r,er,hr),jr=p?null:mr(r,er,R);X(r,er);let Hr=await Z(Ir);if(p)return Hr!==void 0?{gpuTimeMs:Hr}:{};let Kr=await fr(jr,Float32Array);return Hr!==void 0?{B:Kr,gpuTimeMs:Hr}:{B:Kr}}finally{p||m(F,R),m(J,ar,P,ir)}}return Ri(Al);})();
