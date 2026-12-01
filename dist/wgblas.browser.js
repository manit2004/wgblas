var wgblas=(()=>{var Es=Object.create;var at=Object.defineProperty;var Gs=Object.getOwnPropertyDescriptor;var Ns=Object.getOwnPropertyNames;var Ps=Object.getPrototypeOf,Is=Object.prototype.hasOwnProperty;var it=(r=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(r,{get:(o,e)=>(typeof require<"u"?require:o)[e]}):r)(function(r){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+r+'" is not supported')});var nr=(r,o,e)=>()=>{if(e)throw e[0];try{return r&&(o=r(r=0)),o}catch(a){throw e=[a],a}};var Kt=(r,o)=>{for(var e in o)at(r,e,{get:o[e],enumerable:!0})},zt=(r,o,e,a)=>{if(o&&typeof o=="object"||typeof o=="function")for(let t of Ns(o))!Is.call(r,t)&&t!==e&&at(r,t,{get:()=>o[t],enumerable:!(a=Gs(o,t))||a.enumerable});return r};var st=(r,o,e)=>(e=r!=null?Es(Ps(r)):{},zt(o||!r||!r.__esModule?at(e,"default",{value:r,enumerable:!0}):e,r)),Ms=r=>zt(at({},"__esModule",{value:!0}),r);var po,mo=nr(()=>{po=`// sscal: x = alpha * x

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
`});var wo,co=nr(()=>{wo=`// cscal: x := alpha * x, complex. x is one interleaved f32 array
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
`});var go,ho=nr(()=>{go=`// sswap: x <-> y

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
`});var yo,bo=nr(()=>{yo=`// dswap: x <-> y, double-double (Dekker) f64 emulation of sswap. A swap is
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
`});var vo,xo=nr(()=>{vo=`// saxpy: y = alpha * x + y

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
`});var Bo,ko=nr(()=>{Bo=`// scopy: y = x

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
`});var Ao,_o=nr(()=>{Ao=`// dcopy: y = x, double-double (Dekker) f64 emulation of scopy. A copy is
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
`});var Lo,So=nr(()=>{Lo=`// sdot: result = sum(x[i] * y[i])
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
`});var Dt,Do=nr(()=>{Dt=`// sum reduction: collapses 2*WGS partials into one scalar.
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
`});var Go,Eo=nr(()=>{Go=`// sasum: result = sum(|x[i]|)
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
`});var Po,No=nr(()=>{Po=`// snrm2: result = sqrt(sum(x[i] * x[i])), overflow- and underflow-safe via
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
`});var Mo,Io=nr(()=>{Mo=`// scaledSum reduction: collapses snrm2.wgsl's 2*WGS (big, medium, small)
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
`});var To,Ro=nr(()=>{To=`// isamax: returns index of element with largest absolute value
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
`});var Ho,jo=nr(()=>{Ho=`// amax reduction: collapses 2*WGS (value, index) pairs into one index.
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
`});var le,Co=nr(()=>{le=`// Double-double arithmetic via Dekker's algorithm \u2014 an alternative to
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
`});var mt,Fo=nr(()=>{mt=`// Requires f64/dekker.wgsl concatenated first for the DD struct.

// |a| for a double-double pair. Negation is exact (no rounding), so this is
// just a sign flip on both components \u2014 hi alone determines the pair's sign.
fn ddAbs(a: DD) -> DD {
  if (a.hi < 0.0) {
    return DD(-a.hi, -a.lo);
  }
  return a;
}
`});var fe,Oo=nr(()=>{fe=`// Requires f64/dekker.wgsl concatenated first for the DD struct.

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
`});var qo,Wo=nr(()=>{qo=`// dasum: sum(|x[i]|), double-double (Dekker). Same ILP=4 shape as sasum.wgsl;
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
`});var Et,Ko=nr(()=>{Et=`// sum reduction (f64, double-double): collapses 2*WGS partial (hi, lo) pairs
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
`});var pe,zo=nr(()=>{pe=`// Requires f64/dekker.wgsl concatenated first for the DD struct, and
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
`});var Fe,Vo=nr(()=>{Fe=`// Requires f64/dekker.wgsl concatenated first for the DD struct.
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
`});var Zo,Uo=nr(()=>{Zo=`// ddot: sum(x[i] * y[i]), double-double (Dekker). Same ILP=4 shape as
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
`});var $o,Xo=nr(()=>{$o=`// dscal: x := alpha * x, double-double (Dekker) f64 emulation of sscal.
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
`});var Jo,Yo=nr(()=>{Jo=`// daxpy: y := alpha * x + y, double-double (Dekker) f64 emulation of saxpy.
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
`});var Gt,Qo=nr(()=>{Gt=`// Requires f64/dekker.wgsl concatenated first for the DD struct.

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
`});var ea,ra=nr(()=>{ea=`// Requires f64/dekker.wgsl concatenated first for the DD struct.

// a == b for double-double pairs \u2014 exact field equality, no rounding
// involved, so (like ddGreater) this needs no protection.
fn ddEqual(a: DD, b: DD) -> bool {
  return a.hi == b.hi && a.lo == b.lo;
}
`});var oa,ta=nr(()=>{oa=`// idamax: returns index of element with largest absolute value (f64, double-double)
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
`});var ia,aa=nr(()=>{ia=`// amax reduction (f64, double-double): collapses 2*WGS (value, index) pairs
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
`});var na,sa=nr(()=>{na=`// srot: x = c*x + s*y,  y = -s*x + c*y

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
`});var ua,la=nr(()=>{ua=`// drot: x = c*x + s*y, y = -s*x + c*y \u2014 double-double (Dekker) f64 emulation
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
`});var fa,da=nr(()=>{fa=`// srotm: applies modified Givens rotation H to vectors x and y.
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
`});var pa,ma=nr(()=>{pa=`// drotm: applies a modified Givens rotation H to vectors x and y \u2014 double-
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
`});var pt,ca=nr(()=>{pt=`// Requires f64/dekker.wgsl concatenated first for the DD struct, and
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
`});var ha,wa=nr(()=>{ha=`// Requires f64/dekker.wgsl concatenated first for the DD struct, and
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
`});var ba,ga=nr(()=>{ba=`// dnrm2: result = sqrt(sum(x[i] * x[i])), double-double (Dekker) f64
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
`});var xa,ya=nr(()=>{xa=`// scaledSumF64 reduction: collapses dnrm2.wgsl's 2*WGS (big, medium, small,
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
`});var ct,va=nr(()=>{ct=`// reduce_partials: y[i] = alpha * \u03A3_c partial[c*n + i] + beta * y[i]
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
`});var Ba,ka=nr(()=>{Ba=`// sgemv_n: y = alpha * A * x + beta * y  (A is m\xD7n row-major, no-transpose)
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
`});var Aa,_a=nr(()=>{Aa=`// sgemv_t: y = alpha * A^T * x + beta * y  (A is m\xD7n row-major, transposed)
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
`});var Pe,Sa=nr(()=>{Pe=`// gather_strided: dst[i] = src[i * inc], i < n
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
`});var Da,La=nr(()=>{Da=`// ssymv (pass 1 of 2): y = alpha * A * x + beta * y, A n\xD7n symmetric with only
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
`});var Ga,Ea=nr(()=>{Ga=`// strmv: y = A * x \u2014 strmv's no-transpose path (transpose runs strmv_t.wgsl).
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
`});var Pa,Na=nr(()=>{Pa=`// strmv_t: y = A^T * x for triangular A \u2014 strmv's transpose path, in the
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
`});var Nt,Ia=nr(()=>{Nt=`// strsv_invert_block: computes the explicit inverse of every BLOCK_SIZE \xD7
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
`});var Ra,Ma=nr(()=>{Ra=`// strsv_step: one block of the blocked triangular solve, in a single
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
`});var Pt,Ta=nr(()=>{Pt=`// scatter_strided: dst[i * inc] = src[i], i < n \u2014 the inverse of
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
`});var It,ja=nr(()=>{It=`// strsm_small: the whole triangular solve in one dispatch when the order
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
`});var Ca,Ha=nr(()=>{Ca=`// sger: A := alpha * x * y^T + A  (rank-1 update, A is m\xD7n general/dense)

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
`});var Oa,Fa=nr(()=>{Oa=`// dger: A := alpha * x * y^T + A, double-double (Dekker) f64 emulation of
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
`});var qa,Wa=nr(()=>{qa=`// ssyr: A := alpha * x * x^T + A  (symmetric rank-1 update)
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
`});var za,Ka=nr(()=>{za=`// dsyr: A := alpha * x * x^T + A, double-double (Dekker) f64 emulation of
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
`});var Ua,Va=nr(()=>{Ua=`// ssyr2: A := alpha * x * y^T + alpha * y * x^T + A  (symmetric rank-2 update)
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
`});var Xa,Za=nr(()=>{Xa=`// dsyr2: A := alpha * x * y^T + alpha * y * x^T + A, double-double (Dekker)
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
`});var Ya,$a=nr(()=>{Ya=`// dgemv_n: y := alpha * A * x + beta * y, double-double (Dekker) f64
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
`});var Qa,Ja=nr(()=>{Qa=`// dgemv_t: y := alpha * A^T * x + beta * y, double-double (Dekker) f64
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
`});var wt,ri=nr(()=>{wt=`// reduce_partials_f64: y[i] = alpha * \u03A3_c partial[c*n + i] + beta * y[i],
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
`});var ti,ei=nr(()=>{ti=`// dsymv: y := alpha * A * x + beta * y, double-double (Dekker) f64 emulation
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
`});var ai,oi=nr(()=>{ai=`// dsymv_tile (pass 1 of 2): y = alpha * A * x + beta * y, double-double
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
`});var si,ii=nr(()=>{si=`// dtrmv: y := op(A) * x, double-double (Dekker) f64 emulation of strmv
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
`});var li,ni=nr(()=>{li=`// dtrmv_t: y = A^T * x for triangular A, double-double (Dekker) f64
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
`});var di,ui=nr(()=>{di=`// dtrsv_small: substitution over one 64-row diagonal block, double-double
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
`});var mi,fi=nr(()=>{mi=`// dtrsv_step: one block of the blocked triangular solve in a single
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
`});var Mt,pi=nr(()=>{Mt=`// dgemm_small: C = alpha * op(A) * op(B) + beta * C \u2014 double-double (Dekker)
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
`});var je,ci=nr(()=>{je=`// sgemm_small: C = alpha * op(A) * op(B) + beta * C \u2014 small-tile half of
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
`});var He,wi=nr(()=>{He=`// sgemm_large: C = alpha * op(A) * op(B) + beta * C \u2014 large-tile half of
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
`});var Rt,hi=nr(()=>{Rt=`// symmetrize: Adense := full dense expansion of a symmetric matrix stored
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
`});var Tt,gi=nr(()=>{Tt=`// triangularize: Adense := dense expansion of op(A) (A or A^T per \`trans\`),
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
`});var jt,bi=nr(()=>{jt=`// block_transfer: gather/scatter/scatter-subtract between a tight (blockLen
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
`});var xi,yi=nr(()=>{xi=`// dtrsm_small: substitution over one diagonal block of the triangular solve,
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
`});var vi={};Kt(vi,{routineShaders:()=>wr,shaderSources:()=>sl});var wr,sl,ki=nr(()=>{mo();co();ho();bo();xo();ko();_o();So();Do();Eo();No();Io();Ro();jo();Co();Fo();Oo();Wo();Ko();zo();Vo();Uo();Xo();Yo();Qo();ra();ta();aa();sa();la();da();ma();ca();wa();ga();ya();va();ka();_a();Sa();La();Ea();Na();Ia();Ma();Ta();ja();Ha();Fa();Wa();Ka();Va();Za();$a();Ja();ri();ei();oi();ii();ni();ui();fi();pi();ci();wi();hi();gi();bi();yi();wr={};wr.sscal={sscal:po};wr.cscal={cscal:wo};wr.sswap={sswap:go};wr.dswap={dswap:yo};wr.saxpy={saxpy:vo};wr.scopy={scopy:Bo};wr.dcopy={dcopy:Ao};wr.sdot={sdot:Lo,"reduction/sum":Dt};wr.sasum={sasum:Go,"reduction/sum":Dt};wr.snrm2={snrm2:Po,"reduction/scaledSum":Mo};wr.isamax={isamax:To,"reduction/argmax":Ho};wr.dasum={"f64/dekker":le,"f64/utils/abs":mt,"f64/utils/add":fe,dasum:qo,"reduction/sumF64":Et};wr.ddot={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,ddot:Zo,"reduction/sumF64":Et};wr.dscal={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,dscal:$o};wr.daxpy={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,daxpy:Jo};wr.idamax={"f64/dekker":le,"f64/utils/abs":mt,"f64/utils/greater":Gt,"f64/utils/equal":ea,idamax:oa,"reduction/argmaxF64":ia};wr.srot={srot:na};wr.drot={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,drot:ua};wr.srotm={srotm:fa};wr.drotm={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,drotm:pa};wr.dnrm2={"f64/dekker":le,"f64/utils/abs":mt,"f64/utils/greater":Gt,"f64/utils/add":fe,"f64/utils/multiply":pe,"f64/utils/divide":pt,"f64/utils/sqrt":ha,dnrm2:ba,"reduction/scaledSumF64":xa};wr.sgemv={sgemv_n:Ba,sgemv_t:Aa,reduce_partials:ct};wr.ssymv={ssymv:Da,reduce_partials:ct,gather_strided:Pe};wr.strmv={strmv:Ga,strmv_t:Pa,reduce_partials:ct,gather_strided:Pe};wr.strsv={strsv_invert_block:Nt,strsv_step:Ra,scatter_strided:Pt,strsm_small:It};wr.sger={sger:Ca,gather_strided:Pe};wr.dger={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,dger:Oa,gather_strided:Pe};wr.ssyr={ssyr:qa,gather_strided:Pe};wr.dsyr={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,dsyr:za,gather_strided:Pe};wr.ssyr2={ssyr2:Ua,gather_strided:Pe};wr.dsyr2={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,"f64/utils/batch":Fe,dsyr2:Xa,gather_strided:Pe};wr.dgemv={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,"f64/utils/batch":Fe,dgemv_n:Ya,dgemv_t:Qa,reduce_partials_f64:wt};wr.dsymv={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,"f64/utils/batch":Fe,dsymv:ti,dsymv_tile:ai,reduce_partials_f64:wt};wr.dtrmv={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,dtrmv:si,dtrmv_t:li,reduce_partials_f64:wt,gather_strided:Pe};wr.dtrsv={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,"f64/utils/divide":pt,"f64/utils/batch":Fe,dtrsv_small:di,dtrsv_step:mi,scatter_strided:Pt};wr.dgemm={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,"f64/utils/batch":Fe,dgemm_small:Mt};wr.dgemmtr=wr.dgemm;wr.dsyrk=wr.dgemm;wr.dsyr2k=wr.dgemm;wr.sgemm={sgemm_small:je,sgemm_large:He};wr.sgemmtr={sgemm_small:je,sgemm_large:He};wr.ssyrk={sgemm_small:je,sgemm_large:He};wr.ssyr2k={sgemm_small:je,sgemm_large:He};wr.ssymm={sgemm_small:je,sgemm_large:He,symmetrize:Rt};wr.strmm={sgemm_small:je,sgemm_large:He,triangularize:Tt};wr.dsymm={...wr.dgemm,symmetrize:Rt};wr.dtrmm={...wr.dgemm,triangularize:Tt};wr.strsm={strsv_invert_block:Nt,strsm_small:It,block_transfer:jt,sgemm_small:je,sgemm_large:He};wr.dtrsm={"f64/dekker":le,"f64/utils/add":fe,"f64/utils/multiply":pe,"f64/utils/divide":pt,"f64/utils/batch":Fe,dtrsm_small:xi,dgemm_small:Mt,block_transfer:jt};sl=Object.assign({},...Object.values(wr))});var Bl={};Kt(Bl,{Complex32:()=>Ne,Complex32Array:()=>re,Complex64:()=>Ge,Complex64Array:()=>me,GpuMatrix:()=>Q,GpuVector:()=>V,cleanup:()=>ao,cscal:()=>_i,dasum:()=>Mi,daxpy:()=>Ei,dcopy:()=>Ni,ddot:()=>Ri,dgemm:()=>fs,dgemmtr:()=>ms,dgemv:()=>is,dger:()=>rs,dnrm2:()=>ji,drot:()=>Oi,drotm:()=>qi,dscal:()=>Ai,dswap:()=>Li,dsymm:()=>ws,dsymv:()=>ss,dsyr:()=>ts,dsyr2:()=>as,dsyr2k:()=>cs,dsyrk:()=>ps,dtrmm:()=>hs,dtrmv:()=>ns,dtrsm:()=>ys,dtrsv:()=>ds,gpuName:()=>io,idamax:()=>Ci,init:()=>oo,isamax:()=>Hi,randomFloat32Array:()=>lo,randomFloat64Array:()=>uo,randomTriangularFloat32Array:()=>fo,sasum:()=>Ii,saxpy:()=>Di,scopy:()=>Gi,sdot:()=>Pi,sgemm:()=>vs,sgemmtr:()=>ks,sgemv:()=>zi,sger:()=>Qi,snrm2:()=>Ti,srot:()=>Fi,srotm:()=>Wi,sscal:()=>Bi,sswap:()=>Si,ssymm:()=>As,ssymv:()=>Vi,ssyr:()=>es,ssyr2:()=>os,ssyr2k:()=>_s,ssyrk:()=>Bs,strmm:()=>Ss,strmv:()=>Ui,strsm:()=>Ds,strsv:()=>Ji});function f(...r){r.flat().forEach(o=>o?.destroy())}function nt(r,o,e){let a=r.limits.maxStorageBufferBindingSize;if(o>a)throw new Error(`Buffer "${e}" needs ${o} bytes, exceeding this device's maxStorageBufferBindingSize (${a} bytes). The operands are too large for this device.`)}function y(r,o,e="blas-input",a=!1){let t=o.byteLength;nt(r,t,e);let i=a?GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST,s=r.createBuffer({label:e,size:t,usage:i});return r.queue.writeBuffer(s,0,o),s}function Yr(r,o,e,a=!1){return ArrayBuffer.isView(o)?y(r,o,e,a):o._buf}function Ke(r,o,e,a){return a===e&&r===o*e}function lt(r,o,e="blas-output"){return nt(r,o,e),r.createBuffer({label:e,size:o,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC})}function ut(r,o,e,a){return ArrayBuffer.isView(o)?a?lt(r,o.byteLength,e):y(r,o,e,!0):o._buf}function U(r,o,e="blas-storage",a=0){return nt(r,o,e),r.createBuffer({label:e,size:o,usage:GPUBufferUsage.STORAGE|a})}function oe(r,o,e="blas-result"){return nt(r,o,e),r.createBuffer({label:e,size:o,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC})}var Rs=4,Ts=4*1024*1024,js=32*1024*1024,qe=new Map,Ut=new WeakMap;function Hs(r){let o=qe.get(r);return o||(o={bySize:new Map,bytes:0},qe.set(r,o)),o}function Zt(r,o){let e=Hs(r),a=e.bySize.get(o)?.pop();return a?e.bytes-=o:(a=r.createBuffer({label:"blas-readback",size:o,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),Ut.set(a,r)),a}function pr(r,o,e){let a=e.size,t=Zt(r,a);return o.copyBufferToBuffer(e,0,t,0,a),t}var Xt=new WeakMap;function gr(r,o,e,a){let t=Zt(r,e.size+a.size);return o.copyBufferToBuffer(e,0,t,0,e.size),o.copyBufferToBuffer(a,0,t,e.size,a.size),Xt.set(t,e.size),t}function $t(r){return Xt.get(r)}function Bt(r){let o=Ut.get(r),e=o&&qe.get(o),a=r.size,t=e?.bySize.get(a)??[];if(!e||a>Ts||t.length>=Rs||e.bytes+a>js){r.destroy();return}t.push(r),e.bySize.set(a,t),e.bytes+=a}function _t(r){let o=r===void 0?[...qe.keys()]:[r];for(let e of o){let a=qe.get(e);if(a){for(let t of a.bySize.values())t.forEach(i=>i.destroy());qe.delete(e)}}}var We=16,Vt=new WeakMap;function Cs(r){let o=Vt.get(r);return o||(o=r.createBuffer({label:"blas-vec4-fallback",size:We,usage:GPUBufferUsage.STORAGE}),Vt.set(r,o)),o}function Ar(r,o){let e=o instanceof GPUBuffer?o:o.buffer,a=o instanceof GPUBuffer?0:o.offset??0,t=o instanceof GPUBuffer?o.size:o.size??e.size-a,i=Math.floor(t/We)*We;return i<We?{buffer:Cs(r),offset:0,size:We}:{buffer:e,offset:a,size:i}}function Gr(r,o,e,a,t=0){if(o%4!==0||t%4!==0)return!1;let i=r instanceof GPUBuffer?r:r.buffer,s=r instanceof GPUBuffer?0:r.offset??0,l=r instanceof GPUBuffer?i.size:r.size??i.size-s,n=Math.floor(l/We)*4;if(n<=0)return!1;let d=t+(Math.max(e,1)-1)*o+(Math.max(a,1)-1);return Math.floor(d/4)*4+4<=n}var K=r=>({value:r,type:"u32"}),ne=r=>({value:r,type:"f32"});function R(r,o,e="blas-params"){let a=o.length*4,t=Math.ceil(a/16)*16,i=new ArrayBuffer(t),s=new DataView(i);o.forEach(({value:n,type:d},u)=>{let m=u*4;if(d==="u32")s.setUint32(m,n,!0);else if(d==="i32")s.setInt32(m,n,!0);else if(d==="f32")s.setFloat32(m,n,!0);else throw new Error(`Unknown param type "${d}". Use "f32", "u32", or "i32".`)});let l=r.createBuffer({label:e,size:t,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return r.queue.writeBuffer(l,0,i),l}function Yt(r,o){return o?r.features.has("timestamp-query")?{requiredFeatures:["timestamp-query"]}:(console.warn("timestamp-query not supported on this device \u2014 benchmark mode disabled."),{}):{}}var Fs=8,ze=new Map,Jt=new WeakMap;function Os(r){let o={device:r,querySet:r.createQuerySet({type:"timestamp",count:2}),resolveBuffer:r.createBuffer({label:"timestamp-resolve",size:16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),readBuffer:r.createBuffer({label:"timestamp-readback",size:16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})};return Jt.set(o.querySet,o),o}function At(r){r.querySet.destroy(),r.resolveBuffer.destroy(),r.readBuffer.destroy()}function Ws(r){let o=ze.get(r.device)??[];if(o.length>=Fs)return At(r);o.push(r),ze.set(r.device,o)}function St(r){let o=r===void 0?[...ze.keys()]:[r];for(let e of o)(ze.get(e)??[]).forEach(At),ze.delete(e)}function Qt(r){if(!ro(r))return{querySet:null,passDescriptor:void 0};let{querySet:o}=ze.get(r)?.pop()??Os(r);return{querySet:o,passDescriptor:{timestampWrites:{querySet:o,beginningOfPassWriteIndex:0,endOfPassWriteIndex:1}}}}function qr(r,o,e){if(!e)return null;let a=Jt.get(e);return o.resolveQuerySet(e,0,2,a.resolveBuffer,0),o.copyBufferToBuffer(a.resolveBuffer,0,a.readBuffer,0,16),a}async function Z(r){if(!r)return;let o;try{await r.readBuffer.mapAsync(GPUMapMode.READ),o=new BigInt64Array(r.readBuffer.getMappedRange().slice()),r.readBuffer.unmap()}catch(e){throw At(r),e}return Ws(r),Math.max(0,Number(o[1]-o[0]))/1e6}var Ve=null,eo=!1,Lt=!1,Ue=new Map,Je=new WeakMap,Re=null,to=({powerPreference:r,benchmark:o})=>`${r}::${o}`;async function oo({powerPreference:r="high-performance",benchmark:o=!1,dumpShaders:e=!1}={}){let a={powerPreference:r,benchmark:o,dumpShaders:e},t=to(a),i=Ue.get(t);if(i)return i;if(Ve)eo&&e!==Lt&&console.warn(`dumpShaders: ${e} was requested, but the WebGPU instance was already created with dumpShaders: ${Lt}. The first init() call fixes this for the process.`);else if(typeof window>"u"&&!globalThis.navigator?.gpu){let{create:m,globals:w}=await import("webgpu");Object.assign(globalThis,w),Ve=m(e?["enable-dawn-features=dump_shaders,disable_symbol_renaming"]:[]),eo=!0,Lt=e}else e&&console.warn("dumpShaders has no effect in the browser or Deno \u2014 see init()'s docs."),Ve=navigator.gpu;if(!Ve)throw new Error("WebGPU not supported in this environment.");let s=await Ve.requestAdapter({powerPreference:r})??await Ve.requestAdapter();if(!s)throw new Error("No WebGPU adapter found.");let n=[...Yt(s,o).requiredFeatures??[]],d=await s.requestDevice({requiredFeatures:n});d.addEventListener("uncapturederror",m=>{console.error("Uncaptured GPU error:",m.error.message)});let u=n.includes("timestamp-query");return Je.set(d,{adapter:s,benchmark:u,options:a}),Ue.set(t,d),Re||(Re=d),d}function ao(r){if(r===void 0){_t(),St();for(let e of Ue.values())e.destroy();Ue.clear(),Re=null;return}let o=Je.get(r);o&&(Ue.delete(to(o.options)),Je.delete(r),_t(r),St(r),r.destroy(),Re===r&&(Re=Ue.values().next().value??null))}function io(r=Re){let o=r&&Je.get(r);if(!o)throw new Error("WebGPU adapter not initialized \u2014 call init() first.");let{device:e,description:a}=o.adapter.info;return{description:a||"unknown",device:e||"unknown"}}function ro(r=Re){return Je.get(r)?.benchmark??!1}function Ze(){if(!Re)throw new Error("WebGPU device not initialized \u2014 call init() first.");return Re}async function mr(r,o=Float32Array){let e=!1;try{await r.mapAsync(GPUMapMode.READ);let a=new o(r.getMappedRange().slice());return r.unmap(),e=!0,a}finally{e?Bt(r):r.destroy()}}async function br(r){let o=$t(r),e=!1;try{await r.mapAsync(GPUMapMode.READ);let a=r.getMappedRange(),t=new Float32Array(a.slice(0,o)),i=new Float32Array(a.slice(o));return r.unmap(),e=!0,{hi:t,lo:i}}finally{e?Bt(r):r.destroy()}}var so=(r,o)=>Number.isFinite(o)?Math.fround(r-o):0,qs=(r,o,e)=>Number.isFinite(r)?Math.abs(o+e-r)<=Math.abs(r)*9094947017729282e-28:Object.is(o,r);function q(r){let o=r.length,e=new Float32Array(o),a=new Float32Array(o);for(let t=0;t<o;t++){let i=Math.fround(r[t]);e[t]=i,a[t]=so(r[t],i)}return{hi:e,lo:a}}function ye(r,o){let e=r.length,a=new Float64Array(e);for(let t=0;t<e;t++)a[t]=r[t]+o[t];return a}function Lr(r,o,e){let a=ye(r,o),t=Math.min(a.length,e.length);for(let i=0;i<t;i++){let s=e[i],l=Math.fround(s),n=so(s,l);Object.is(r[i],l)&&Object.is(o[i],n)&&qs(s,l,n)&&(a[i]=s)}return a}var Ge=class{constructor(o,e){this.re=o,this.im=e}},me=class extends Array{constructor(o){if(o===void 0){super();return}if(typeof o=="number"){super(o);for(let a=0;a<o;a++)this[a]=new Ge(0,0);return}let e=Array.from(o);if(super(),e.length!==0){if(e[0]instanceof Ge){for(let a of e){if(!(a instanceof Ge))throw new Error("Complex64Array expects every element to be a Complex64.");this.push(a)}return}if(e.length%2!==0)throw new Error("Complex64Array expects an even number of interleaved [re, im, ...] values.");for(let a=0;a<e.length;a+=2){if(typeof e[a]!="number"||typeof e[a+1]!="number")throw new Error("Complex64Array expects interleaved [re, im, ...] values to be numbers.");this.push(new Ge(e[a],e[a+1]))}}}};function Xe(r,o=r.length){let e=new Float32Array(o*2);for(let a=0;a<o;a++)e[a*2]=r[a].re,e[a*2+1]=r[a].im;return e}function dt(r,o=r.length){let e=new Float64Array(o),a=new Float64Array(o);for(let u=0;u<o;u++)e[u]=r[u].re,a[u]=r[u].im;let{hi:t,lo:i}=q(e),{hi:s,lo:l}=q(a),n=new Float32Array(o*2),d=new Float32Array(o*2);for(let u=0;u<o;u++)n[u*2]=t[u],n[u*2+1]=s[u],d[u*2]=i[u],d[u*2+1]=l[u];return{hi:n,lo:d}}function ft(r,o){let e=r.length/2,a=new Float32Array(e),t=new Float32Array(e),i=new Float32Array(e),s=new Float32Array(e);for(let u=0;u<e;u++)a[u]=r[u*2],i[u]=r[u*2+1],t[u]=o[u*2],s[u]=o[u*2+1];let l=ye(a,t),n=ye(i,s),d=new me(e);for(let u=0;u<e;u++)d[u]=new Ge(l[u],n[u]);return d}var Ne=class{constructor(o,e){this.re=Math.fround(o),this.im=Math.fround(e)}},re=class extends Array{constructor(o){if(o===void 0){super();return}if(typeof o=="number"){super(o);for(let a=0;a<o;a++)this[a]=new Ne(0,0);return}let e=Array.from(o);if(super(),e.length!==0){if(e[0]instanceof Ne){for(let a of e){if(!(a instanceof Ne))throw new Error("Complex32Array expects every element to be a Complex32.");this.push(a)}return}if(e.length%2!==0)throw new Error("Complex32Array expects an even number of interleaved [re, im, ...] values.");for(let a=0;a<e.length;a+=2){if(typeof e[a]!="number"||typeof e[a+1]!="number")throw new Error("Complex32Array expects interleaved [re, im, ...] values to be numbers.");this.push(new Ne(e[a],e[a+1]))}}}};var V=class r{static typeName="GpuVector";constructor(o,e,a=Float32Array,t=null,i=null){this._buf=o,this._loBuf=t,this.length=e,this.dtype=a,this.device=i??Ze()}static from(o,e){let a=o instanceof GPUDevice,t=a?o:Ze(),i=a?e:o;if(i instanceof Float64Array){let{hi:l,lo:n}=q(i),d=y(t,l,"gpu-vector-f64-hi",!0),u=y(t,n,"gpu-vector-f64-lo",!0);return new r(d,i.length,Float64Array,u,t)}if(i instanceof re){let l=y(t,Xe(i),"gpu-vector-complex32",!0);return new r(l,i.length,re,null,t)}if(i instanceof me){let{hi:l,lo:n}=dt(i),d=y(t,l,"gpu-vector-complex64-hi",!0),u=y(t,n,"gpu-vector-complex64-lo",!0);return new r(d,i.length,me,u,t)}if(!(i instanceof Float32Array))throw new Error("GpuVector.from expects a Float32Array, Float64Array, Complex32Array, or Complex64Array.");let s=y(t,i,"gpu-vector",!0);return new r(s,i.length,i.constructor,null,t)}async read(){let o=this.device,e=o.createCommandEncoder(),a=this._loBuf?gr(o,e,this._buf,this._loBuf):pr(o,e,this._buf);if(o.queue.submit([e.finish()]),this.dtype===re)return new re(await mr(a,Float32Array));if(!this._loBuf)return mr(a,this.dtype);let{hi:t,lo:i}=await br(a);return this.dtype===me?ft(t,i):ye(t,i)}destroy(){this._buf.destroy(),this._loBuf&&this._loBuf.destroy()}};var Q=class r{static typeName="GpuMatrix";constructor(o,e,a,t,i=null,s="row-major",l=null,n=Float32Array){this._buf=o,this._loBuf=i,this.rows=e,this.cols=a,this.lda=t,this.layout=s,this.dtype=n,this.device=l??Ze()}static from(o,...e){let a=o instanceof GPUDevice,t=a?o:Ze(),i=a?e.shift():o,[s,l,n,d="row-major"]=e;if(d!=="row-major"&&d!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");let u=d==="row-major";if(n===void 0&&(n=u?l:s),!(i instanceof Float32Array)&&!(i instanceof Float64Array)&&!(i instanceof re)&&!(i instanceof me))throw new Error("GpuMatrix.from expects a Float32Array, Float64Array, Complex32Array, or Complex64Array.");if(!Number.isInteger(s)||s<=0)throw new Error("rows must be a positive integer.");if(!Number.isInteger(l)||l<=0)throw new Error("cols must be a positive integer.");let m=u?l:s;if(!Number.isInteger(n)||n<m)throw new Error(`lda must be an integer >= ${u?"cols":"rows"}.`);let w=u?s:l;if(i.length<w*n)throw new Error("data does not have enough elements for the given rows, cols, and lda.");if(i instanceof Float64Array){let c=w*n,{hi:h,lo:b}=q(i.subarray(0,c)),g=y(t,h,"gpu-matrix-f64-hi",!0),v=y(t,b,"gpu-matrix-f64-lo",!0);return new r(g,s,l,n,v,d,t,Float64Array)}if(i instanceof re){let c=y(t,Xe(i,w*n),"gpu-matrix-complex32",!0);return new r(c,s,l,n,null,d,t,re)}if(i instanceof me){let{hi:c,lo:h}=dt(i,w*n),b=y(t,c,"gpu-matrix-complex64-hi",!0),g=y(t,h,"gpu-matrix-complex64-lo",!0);return new r(b,s,l,n,g,d,t,me)}let p=y(t,i.subarray(0,w*n),"gpu-matrix",!0);return new r(p,s,l,n,null,d,t)}async read(){let o=this.device,e=o.createCommandEncoder(),a=this._loBuf?gr(o,e,this._buf,this._loBuf):pr(o,e,this._buf);o.queue.submit([e.finish()]);let t=this.layout!=="column-major",i=t?this.rows:this.cols,s=t?this.cols:this.rows;if(this.dtype===re){let d=new re(await mr(a,Float32Array));if(this.lda===s)return d;let u=new re(i*s);for(let m=0;m<i;m++)for(let w=0;w<s;w++)u[m*s+w]=d[m*this.lda+w];return u}if(this._loBuf){let{hi:d,lo:u}=await br(a);if(this.dtype===me){let p=ft(d,u);if(this.lda===s)return p;let c=new me(i*s);for(let h=0;h<i;h++)for(let b=0;b<s;b++)c[h*s+b]=p[h*this.lda+b];return c}let m=ye(d,u);if(this.lda===s)return m;let w=new Float64Array(i*s);for(let p=0;p<i;p++)w.set(m.subarray(p*this.lda,p*this.lda+s),p*s);return w}let l=await mr(a,Float32Array);if(this.lda===s)return l;let n=new Float32Array(i*s);for(let d=0;d<i;d++)n.set(l.subarray(d*this.lda,d*this.lda+s),d*s);return n}destroy(){this._buf.destroy(),this._loBuf&&this._loBuf.destroy()}};function no(r){let o=r>>>0;return function(){o=o+1831565813|0;let e=Math.imul(o^o>>>15,1|o);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function lo(r,o=-1,e=1,a){let t=new Float32Array(r),i=a===void 0?Math.random:no(a);for(let s=0;s<r;s++)t[s]=o+i()*(e-o);return t}function uo(r,o=-1,e=1,a){let t=new Float64Array(r),i=a===void 0?Math.random:no(a);for(let s=0;s<r;s++)t[s]=o+i()*(e-o);return t}function fo(r,o,e="lower",a=-1,t=1,i=5,s=15,l="row-major"){if(e!=="lower"&&e!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(l!=="row-major"&&l!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(o<r)throw new Error("lda must be >= n.");let n=l==="column-major",d=(m,w)=>n?w*o+m:m*o+w,u=new Float32Array(r*o);for(let m=0;m<r;m++){for(let w=0;w<r;w++){if(m===w)continue;(e==="lower"?w<m:w>m)&&(u[d(m,w)]=a+Math.random()*(t-a))}u[d(m,m)]=i+Math.random()*(s-i)}return u}function E(r,o,e,a=0){let t=e.map((i,s)=>({binding:a+s,resource:i instanceof GPUBuffer?{buffer:i}:i}));return r.createBindGroup({layout:o,entries:t})}function X(r,o){r.queue.submit([o.finish()])}function zr(r){let{querySet:o,passDescriptor:e}=Qt(r);return{commandEncoder:r.createCommandEncoder(),querySet:o,passDescriptor:e}}function Vr(r,o,e,a,t){let i=r.beginComputePass(t);i.setPipeline(o),i.setBindGroup(0,e),typeof a=="number"?i.dispatchWorkgroups(a):i.dispatchWorkgroups(a.x,a.y,a.z??1),i.end()}function Ir(r,o){if(o.length===1){let[i]=o;return jr(r,i.pipeline,i.bindGroup,i.workgroups)}let{commandEncoder:e,querySet:a}=zr(r);o.forEach((i,s)=>{let l;a&&s===0?l={timestampWrites:{querySet:a,beginningOfPassWriteIndex:0}}:a&&s===o.length-1&&(l={timestampWrites:{querySet:a,endOfPassWriteIndex:1}}),Vr(e,i.pipeline,i.bindGroup,i.workgroups,l)});let t=qr(r,e,a);return{commandEncoder:e,ts:t}}function jr(r,o,e,a){let{commandEncoder:t,querySet:i,passDescriptor:s}=zr(r);Vr(t,o,e,a,s);let l=qr(r,t,i);return{commandEncoder:t,ts:l}}var ul={},Ht=new WeakMap;async function N(r,o,e="main"){Ht.has(r)||Ht.set(r,new Map);let a=Ht.get(r),t=Array.isArray(o)?o:[o],i=`${t.join("+")}::${e}`;if(!a.has(i)){let s=ll(r,t,e).catch(l=>{throw a.delete(i),l});a.set(i,s)}return a.get(i)}async function nl(r){if(typeof process>"u"||!process.versions?.node){let{shaderSources:o}=await Promise.resolve().then(()=>(ki(),vi)),e=o[r];if(!e)throw new Error(`Shader "${r}" not found in browser bundle.`);return e}else{let{readFileSync:o}=await import("fs"),{fileURLToPath:e}=await import("url"),{dirname:a,join:t}=await import("path"),i=a(e(ul.url));return o(t(i,`../shaders/${r}.wgsl`),"utf8")}}async function ll(r,o,e="main"){let a=o.join("+"),t=await Promise.all(o.map(nl)),i=0,s=t.map((c,h)=>{let b=c.split(`
`).length,g={name:o[h],startLine:i+1,endLine:i+b};return i+=b,g}),l=c=>{let h=c&&s.find(b=>c>=b.startLine&&c<=b.endLine);return h?`${h.name}.wgsl:${c-h.startLine+1}`:`line ${c}`},n=t.join(`
`),d=r.createShaderModule({label:a,code:n}),m=(await d.getCompilationInfo()).messages.filter(c=>c.type==="error");if(m.length>0)throw new Error(`Shader "${a}" compilation failed:
${m.map(c=>`  ${l(c.lineNum)}: ${c.message}`).join(`
`)}`);let w=e==="main"?{module:d}:{module:d,entryPoint:e},p=r.createComputePipeline({label:a,layout:"auto",compute:w});return p._shaderModule=d,p}function Ur(r,o,e){let a=r.limits.maxComputeWorkgroupsPerDimension;return e===void 0?Math.min(Math.ceil(o/64),a):{x:Math.min(Math.ceil(e/8),a),y:Math.min(Math.ceil(o/8),a)}}function or(r,o,e,a="x"){let t=r.limits.maxComputeWorkgroupsPerDimension;if(o>t)throw new Error(`${e}: this problem needs ${o} workgroups in ${a}, but the device allows ${t} (maxComputeWorkgroupsPerDimension). The operands are too large for this device \u2014 split the operation into smaller blocks.`);return o}function ht(r,o,e,a){return a===void 0?or(r,Math.ceil(e/64),o):{x:or(r,Math.ceil(a/8),o,"x"),y:or(r,Math.ceil(e/8),o,"y")}}function $(r){if(!(r instanceof GPUDevice))throw new Error("device must be a GPUDevice.")}function Y(r,o,e){for(let[a,t]of Object.entries(e))if(!(!(t instanceof V)&&!(t instanceof Q))&&t.device!==r)throw new Error(`${o}: ${a} belongs to a different GPUDevice than the one passed in. GPU buffers cannot be shared across devices \u2014 recreate the operand on this device, or call the routine with the device that owns it.`)}async function Bi(r,o,e,a,t){let i=a instanceof V;if($(r),Y(r,"sscal",{x:a}),!Number.isInteger(o)||!Number.isInteger(t))throw new Error("n and incx must be integers.");if(typeof e!="number")throw new Error("alpha must be a number.");if(Number.isNaN(e))throw new Error("alpha must not be NaN.");if(!Number.isFinite(e))throw new Error("alpha must be finite.");if(t<=0)throw new Error("incx must be positive.");if(!(a instanceof Float32Array)&&!(a instanceof V))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return i?{}:{x:a};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");if(e===1)return i?{}:{x:a};let s=await N(r,"sscal"),l=null,n=null,d=null;try{l=i?a._buf:y(r,a,"sscal-x",!0),n=R(r,[{value:o,type:"u32"},{value:e,type:"f32"},{value:t,type:"u32"}],"sscal-params");let u=E(r,s.getBindGroupLayout(0),[l,n]),{commandEncoder:m,ts:w}=jr(r,s,u,Ur(r,o));d=i?null:pr(r,m,l),X(r,m);let p=await Z(w);if(i)return p!==void 0?{gpuTimeMs:p}:{};let c=await mr(d,Float32Array);return d=null,p!==void 0?{x:c,gpuTimeMs:p}:{x:c}}finally{!i&&l&&f(l),n&&f(n),d&&f(d)}}async function _i(r,o,e,a,t){let i=a instanceof V;if($(r),Y(r,"cscal",{x:a}),!Number.isInteger(o)||!Number.isInteger(t))throw new Error("n and incx must be integers.");if(!(e instanceof Ne))throw new Error("alpha must be a Complex32.");if(Number.isNaN(e.re)||Number.isNaN(e.im))throw new Error("alpha must not be NaN.");if(!Number.isFinite(e.re)||!Number.isFinite(e.im))throw new Error("alpha must be finite.");if(t<=0)throw new Error("incx must be positive.");if(!(a instanceof re)&&!i)throw new Error("x must be a Complex32Array or GpuVector.");if(i&&a.dtype!==re)throw new Error("x must be a Complex32Array-backed GpuVector.");if(o<=0)return i?{}:{x:a};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");let s=await N(r,"cscal"),l=null,n=null,d=null;try{l=i?a._buf:y(r,Xe(a),"cscal-x",!0),n=R(r,[{value:o,type:"u32"},{value:e.re,type:"f32"},{value:e.im,type:"f32"},{value:t,type:"u32"}],"cscal-params");let u=E(r,s.getBindGroupLayout(0),[l,n]),{commandEncoder:m,ts:w}=jr(r,s,u,Ur(r,o));d=i?null:pr(r,m,l),X(r,m);let p=await Z(w);if(i)return p!==void 0?{gpuTimeMs:p}:{};let c=await mr(d,Float32Array);d=null;let h=new re(c);return p!==void 0?{x:h,gpuTimeMs:p}:{x:h}}finally{!i&&l&&f(l),n&&f(n),d&&f(d)}}async function Ai(r,o,e,a,t){let i=a instanceof V;if($(r),!Number.isInteger(o)||!Number.isInteger(t))throw new Error("n and incx must be integers.");if(typeof e!="number")throw new Error("alpha must be a number.");if(Number.isNaN(e))throw new Error("alpha must not be NaN.");if(!Number.isFinite(e))throw new Error("alpha must be finite.");if(!(a instanceof Float64Array)&&!i)throw new Error("x must be a Float64Array or GpuVector.");if(i&&a.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(t<=0)throw new Error("incx must be positive.");if(Y(r,"dscal",{x:a}),o<=0)return i?{}:{x:a};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");if(e===1)return i?{}:{x:a};let l=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"dscal"]),{hi:n,lo:d}=q(new Float64Array([e])),u=null,m=null,w=null,p=null;try{if(i)u=a._buf,m=a._loBuf;else{let{hi:B,lo:k}=q(a);u=y(r,B,"dscal-xHi",!0),m=y(r,k,"dscal-xLo",!0)}w=R(r,[{value:o,type:"u32"},{value:n[0],type:"f32"},{value:d[0],type:"f32"},{value:t,type:"u32"}],"dscal-params");let c=E(r,l.getBindGroupLayout(0),[u,m,w]),{commandEncoder:h,ts:b}=jr(r,l,c,Ur(r,o));p=i?null:gr(r,h,u,m),X(r,h);let g=await Z(b);if(i)return g!==void 0?{gpuTimeMs:g}:{};let{hi:v,lo:_}=await br(p);p=null;let x=Lr(v,_,a);return g!==void 0?{x,gpuTimeMs:g}:{x}}finally{!i&&u&&f(u),!i&&m&&f(m),w&&f(w),p&&f(p)}}async function Si(r,o,e,a,t,i){let s=e instanceof V,l=t instanceof V;if($(r),Y(r,"sswap",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!(e instanceof Float32Array)&&!(e instanceof V))throw new Error("x must be a Float32Array or GpuVector.");if(!(t instanceof Float32Array)&&!(t instanceof V))throw new Error("y must be a Float32Array or GpuVector.");if(e.constructor!==t.constructor)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return s?{}:{x:e,y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await N(r,"sswap"),d=null,u=null,m=null,w=null,p=null;try{d=s?e._buf:y(r,e,"sswap-x",!0),u=l?t._buf:y(r,t,"sswap-y",!0),m=R(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"sswap-params");let c=E(r,n.getBindGroupLayout(0),[d,u,m]),{commandEncoder:h,ts:b}=jr(r,n,c,Ur(r,o));w=s?null:pr(r,h,d),p=l?null:pr(r,h,u),X(r,h);let g=await Z(b);if(s)return g!==void 0?{gpuTimeMs:g}:{};let v=await mr(w,Float32Array);w=null;let _=await mr(p,Float32Array);return p=null,g!==void 0?{x:v,y:_,gpuTimeMs:g}:{x:v,y:_}}finally{!s&&d&&f(d),!l&&u&&f(u),m&&f(m),w&&f(w),p&&f(p)}}async function Li(r,o,e,a,t,i){let s=e instanceof V,l=t instanceof V;if($(r),Y(r,"dswap",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!(e instanceof Float64Array)&&!s)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!l)throw new Error("y must be a Float64Array or GpuVector.");if(s&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(l&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(s!==l)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0)return s?{}:{x:e,y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await N(r,"dswap"),d=null,u=null,m=null,w=null,p=null,c=null,h=null;try{if(s)d=e._buf,u=e._loBuf,m=t._buf,w=t._loBuf;else{let G=q(e),j=q(t);d=y(r,G.hi,"dswap-xHi",!0),u=y(r,G.lo,"dswap-xLo",!0),m=y(r,j.hi,"dswap-yHi",!0),w=y(r,j.lo,"dswap-yLo",!0)}p=R(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"dswap-params");let b=E(r,n.getBindGroupLayout(0),[d,u,m,w,p]),{commandEncoder:g,ts:v}=jr(r,n,b,Ur(r,o));c=s?null:gr(r,g,d,u),h=l?null:gr(r,g,m,w),X(r,g);let _=await Z(v);if(s)return _!==void 0?{gpuTimeMs:_}:{};let{hi:x,lo:B}=await br(c);c=null;let{hi:k,lo:A}=await br(h);h=null;let I=Float64Array.from(e),S=Float64Array.from(t);for(let G=0;G<o;G++)I[G*a]=t[G*i],S[G*i]=e[G*a];let D=Lr(x,B,I),L=Lr(k,A,S);return _!==void 0?{x:D,y:L,gpuTimeMs:_}:{x:D,y:L}}finally{!s&&d&&f(d),!s&&u&&f(u),!l&&m&&f(m),!l&&w&&f(w),p&&f(p),c&&f(c),h&&f(h)}}async function Di(r,o,e,a,t,i,s){let l=a instanceof V,n=i instanceof V;if($(r),Y(r,"saxpy",{x:a,y:i}),!Number.isInteger(o)||!Number.isInteger(t)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(typeof e!="number")throw new Error("alpha must be a number.");if(Number.isNaN(e))throw new Error("alpha must not be NaN.");if(!Number.isFinite(e))throw new Error("alpha must be finite.");if(t<=0||s<=0)throw new Error("incx and incy must be positive.");if(!l&&!(a instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!n&&!(i instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(l!==n)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return n?{}:{y:i};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");if(i.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");if(e===0)return n?{}:{y:i};let d=await N(r,"saxpy"),u=null,m=null,w=null,p=null;try{u=l?a._buf:y(r,a,"saxpy-x",!1),m=n?i._buf:y(r,i,"saxpy-y",!0),w=R(r,[{value:o,type:"u32"},{value:e,type:"f32"},{value:t,type:"u32"},{value:s,type:"u32"}],"saxpy-params");let c=E(r,d.getBindGroupLayout(0),[u,m,w]),{commandEncoder:h,ts:b}=jr(r,d,c,Ur(r,o));p=n?null:pr(r,h,m),X(r,h);let g=await Z(b);if(n)return g!==void 0?{gpuTimeMs:g}:{};let v=await mr(p,Float32Array);return p=null,g!==void 0?{y:v,gpuTimeMs:g}:{y:v}}finally{!l&&u&&f(u),!n&&m&&f(m),w&&f(w),p&&f(p)}}async function Ei(r,o,e,a,t,i,s){let l=a instanceof V,n=i instanceof V;if($(r),!Number.isInteger(o)||!Number.isInteger(t)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(typeof e!="number")throw new Error("alpha must be a number.");if(Number.isNaN(e))throw new Error("alpha must not be NaN.");if(!Number.isFinite(e))throw new Error("alpha must be finite.");if(!(a instanceof Float64Array)&&!l)throw new Error("x must be a Float64Array or GpuVector.");if(!(i instanceof Float64Array)&&!n)throw new Error("y must be a Float64Array or GpuVector.");if(l&&a.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(n&&i.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(l!==n)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(t<=0||s<=0)throw new Error("incx and incy must be positive.");if(Y(r,"daxpy",{x:a,y:i}),o<=0)return n?{}:{y:i};if(a.length<(o-1)*t+1)throw new Error("x does not have enough elements for the given n and incx.");if(i.length<(o-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");if(e===0)return n?{}:{y:i};let u=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"daxpy"]),{hi:m,lo:w}=q(new Float64Array([e])),p=null,c=null,h=null,b=null,g=null,v=null;try{if(l)p=a._buf,c=a._loBuf,h=i._buf,b=i._loBuf;else{let D=q(a),L=q(i);p=y(r,D.hi,"daxpy-xHi",!1),c=y(r,D.lo,"daxpy-xLo",!1),h=y(r,L.hi,"daxpy-yHi",!0),b=y(r,L.lo,"daxpy-yLo",!0)}g=R(r,[{value:o,type:"u32"},{value:m[0],type:"f32"},{value:w[0],type:"f32"},{value:t,type:"u32"},{value:s,type:"u32"}],"daxpy-params");let _=E(r,u.getBindGroupLayout(0),[p,c,h,b,g]),{commandEncoder:x,ts:B}=jr(r,u,_,Ur(r,o));v=n?null:gr(r,x,h,b),X(r,x);let k=await Z(B);if(n)return k!==void 0?{gpuTimeMs:k}:{};let{hi:A,lo:I}=await br(v);v=null;let S=Lr(A,I,i);return k!==void 0?{y:S,gpuTimeMs:k}:{y:S}}finally{!l&&p&&f(p),!l&&c&&f(c),!n&&h&&f(h),!n&&b&&f(b),g&&f(g),v&&f(v)}}async function Gi(r,o,e,a,t,i){let s=e instanceof V,l=t instanceof V;if($(r),Y(r,"scopy",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!s&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!l&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(s!==l)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return l?{}:{y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await N(r,"scopy"),d=null,u=null,m=null,w=null;try{d=s?e._buf:y(r,e,"scopy-x",!1),u=l?t._buf:y(r,t,"scopy-y",!0),m=R(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"scopy-params");let p=E(r,n.getBindGroupLayout(0),[d,u,m]),{commandEncoder:c,ts:h}=jr(r,n,p,Ur(r,o));w=l?null:pr(r,c,u),X(r,c);let b=await Z(h);if(l)return b!==void 0?{gpuTimeMs:b}:{};let g=await mr(w,Float32Array);return w=null,b!==void 0?{y:g,gpuTimeMs:b}:{y:g}}finally{!s&&d&&f(d),!l&&u&&f(u),m&&f(m),w&&f(w)}}async function Ni(r,o,e,a,t,i){let s=e instanceof V,l=t instanceof V;if($(r),Y(r,"dcopy",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!(e instanceof Float64Array)&&!s)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!l)throw new Error("y must be a Float64Array or GpuVector.");if(s&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(l&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(s!==l)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0)return l?{}:{y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await N(r,"dcopy"),d=null,u=null,m=null,w=null,p=null,c=null;try{if(s)d=e._buf,u=e._loBuf,m=t._buf,w=t._loBuf;else{let A=q(e),I=q(t);d=y(r,A.hi,"dcopy-xHi",!1),u=y(r,A.lo,"dcopy-xLo",!1),m=y(r,I.hi,"dcopy-yHi",!0),w=y(r,I.lo,"dcopy-yLo",!0)}p=R(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"dcopy-params");let h=E(r,n.getBindGroupLayout(0),[d,u,m,w,p]),{commandEncoder:b,ts:g}=jr(r,n,h,Ur(r,o));c=l?null:gr(r,b,m,w),X(r,b);let v=await Z(g);if(l)return v!==void 0?{gpuTimeMs:v}:{};let{hi:_,lo:x}=await br(c);c=null;let B=Float64Array.from(t);for(let A=0;A<o;A++)B[A*i]=e[A*a];let k=Lr(_,x,B);return v!==void 0?{y:k,gpuTimeMs:v}:{y:k}}finally{!s&&d&&f(d),!s&&u&&f(u),!l&&m&&f(m),!l&&w&&f(w),p&&f(p),c&&f(c)}}async function Pi(r,o,e,a,t,i){let s=e instanceof V,l=t instanceof V;if($(r),Y(r,"sdot",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!s&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!l&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(s!==l)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return{dot:0};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let n=await N(r,"sdot"),d=await N(r,"reduction/sum"),u=null,m=null,w=null,p=null,c=null,h=null;try{u=s?e._buf:y(r,e,"sdot-x",!1),m=l?t._buf:y(r,t,"sdot-y",!1),w=U(r,512,"sdot-partials"),p=oe(r,4,"sdot-result"),c=R(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"sdot-params");let b=E(r,n.getBindGroupLayout(0),[u,m,w,c]),g=E(r,d.getBindGroupLayout(0),[w,p]),{commandEncoder:v,ts:_}=Ir(r,[{pipeline:n,bindGroup:b,workgroups:128},{pipeline:d,bindGroup:g,workgroups:1}]);h=pr(r,v,p),X(r,v);let x=mr(h,Float32Array);h=null;let[B,k]=await Promise.all([Z(_),x]);return B!==void 0?{dot:k[0],gpuTimeMs:B}:{dot:k[0]}}finally{!s&&u&&f(u),!l&&m&&f(m),w&&f(w),p&&f(p),c&&f(c),h&&f(h)}}async function Ii(r,o,e,a){let t=e instanceof V;if($(r),Y(r,"sasum",{x:e}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return{asum:0};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let i=await N(r,"sasum"),s=await N(r,"reduction/sum"),l=null,n=null,d=null,u=null,m=null;try{l=t?e._buf:y(r,e,"sasum-x",!1),n=U(r,512,"sasum-partials"),d=oe(r,4,"sasum-result"),u=R(r,[{value:o,type:"u32"},{value:a,type:"u32"}],"sasum-params");let w=E(r,i.getBindGroupLayout(0),[l,n,u]),p=E(r,s.getBindGroupLayout(0),[n,d]),{commandEncoder:c,ts:h}=Ir(r,[{pipeline:i,bindGroup:w,workgroups:128},{pipeline:s,bindGroup:p,workgroups:1}]);m=pr(r,c,d),X(r,c);let b=mr(m,Float32Array);m=null;let[g,v]=await Promise.all([Z(h),b]);return g!==void 0?{asum:v[0],gpuTimeMs:g}:{asum:v[0]}}finally{!t&&l&&f(l),n&&f(n),d&&f(d),u&&f(u),m&&f(m)}}async function Mi(r,o,e,a){let t=e instanceof V;if($(r),Y(r,"dasum",{x:e}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(e instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(t&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(o<=0)return{asum:0};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let i=["f64/dekker","f64/utils/abs","f64/utils/add"],s=await N(r,[...i,"dasum"]),l=await N(r,[...i,"reduction/sumF64"]),n=null,d=null,u=null,m=null,w=null,p=null,c=null,h=null;try{if(t)n=e._buf,d=e._loBuf;else{let{hi:S,lo:D}=q(e.map(Math.abs));n=y(r,S,"dasum-xHi",!1),d=y(r,D,"dasum-xLo",!1)}u=U(r,512,"dasum-partialsHi"),m=U(r,512,"dasum-partialsLo"),w=oe(r,4,"dasum-result-hi"),p=oe(r,4,"dasum-result-lo"),c=R(r,[{value:o,type:"u32"},{value:a,type:"u32"}],"dasum-params");let b=E(r,s.getBindGroupLayout(0),[n,d,u,m,c]),g=E(r,l.getBindGroupLayout(0),[u,m,w,p]),{commandEncoder:v,ts:_}=Ir(r,[{pipeline:s,bindGroup:b,workgroups:128},{pipeline:l,bindGroup:g,workgroups:1}]);h=gr(r,v,w,p),X(r,v);let x=br(h);h=null;let[B,{hi:k,lo:A}]=await Promise.all([Z(_),x]),I=ye(k,A)[0];return B!==void 0?{asum:I,gpuTimeMs:B}:{asum:I}}finally{!t&&n&&f(n),!t&&d&&f(d),u&&f(u),m&&f(m),w&&f(w),p&&f(p),c&&f(c),h&&f(h)}}async function Ri(r,o,e,a,t,i){let s=e instanceof V,l=t instanceof V;if($(r),Y(r,"ddot",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!s&&!(e instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!l&&!(t instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(s&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(l&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(s!==l)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0)return{dot:0};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let n=["f64/dekker","f64/utils/add"],d=await N(r,[...n,"f64/utils/multiply","ddot"]),u=await N(r,[...n,"reduction/sumF64"]),m=null,w=null,p=null,c=null,h=null,b=null,g=null,v=null,_=null,x=null;try{if(s)m=e._buf,w=e._loBuf,p=t._buf,c=t._loBuf;else{let M=q(e),O=q(t);m=y(r,M.hi,"ddot-xHi",!1),w=y(r,M.lo,"ddot-xLo",!1),p=y(r,O.hi,"ddot-yHi",!1),c=y(r,O.lo,"ddot-yLo",!1)}h=U(r,512,"ddot-partialsHi"),b=U(r,512,"ddot-partialsLo"),g=oe(r,4,"ddot-result-hi"),v=oe(r,4,"ddot-result-lo"),_=R(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"ddot-params");let B=E(r,d.getBindGroupLayout(0),[m,w,p,c,h,b,_]),k=E(r,u.getBindGroupLayout(0),[h,b,g,v]),{commandEncoder:A,ts:I}=Ir(r,[{pipeline:d,bindGroup:B,workgroups:128},{pipeline:u,bindGroup:k,workgroups:1}]);x=gr(r,A,g,v),X(r,A);let S=br(x);x=null;let[D,{hi:L,lo:G}]=await Promise.all([Z(I),S]),j=ye(L,G)[0];return D!==void 0?{dot:j,gpuTimeMs:D}:{dot:j}}finally{!s&&m&&f(m),!s&&w&&f(w),!l&&p&&f(p),!l&&c&&f(c),h&&f(h),b&&f(b),g&&f(g),v&&f(v),_&&f(_),x&&f(x)}}async function Ti(r,o,e,a){let t=e instanceof V;if($(r),Y(r,"snrm2",{x:e}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return{nrm2:0};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let i=await N(r,"snrm2"),s=await N(r,"reduction/scaledSum"),l=null,n=null,d=null,u=null,m=null;try{l=t?e._buf:y(r,e,"snrm2-x",!1),n=U(r,384*4,"snrm2-partials"),d=oe(r,4,"snrm2-result"),u=R(r,[{value:o,type:"u32"},{value:a,type:"u32"}],"snrm2-params");let w=E(r,i.getBindGroupLayout(0),[l,n,u]),p=E(r,s.getBindGroupLayout(0),[n,d]),{commandEncoder:c,ts:h}=Ir(r,[{pipeline:i,bindGroup:w,workgroups:128},{pipeline:s,bindGroup:p,workgroups:1}]);m=pr(r,c,d),X(r,c);let b=mr(m,Float32Array);m=null;let[g,v]=await Promise.all([Z(h),b]),_=v[0];return g!==void 0?{nrm2:_,gpuTimeMs:g}:{nrm2:_}}finally{!t&&l&&f(l),n&&f(n),d&&f(d),u&&f(u),m&&f(m)}}async function ji(r,o,e,a){let t=e instanceof V;if($(r),Y(r,"dnrm2",{x:e}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(e instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(t&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(o<=0)return{nrm2:0};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let i=["f64/dekker","f64/utils/abs","f64/utils/greater","f64/utils/add","f64/utils/multiply","f64/utils/divide","f64/utils/sqrt"],s=await N(r,[...i,"dnrm2"]),l=await N(r,[...i,"reduction/scaledSumF64"]),n=null,d=null,u=null,m=null,w=null,p=null,c=null;try{if(t)n=e._buf,d=e._loBuf;else{let{hi:I,lo:S}=q(e);n=y(r,I,"dnrm2-xHi",!1),d=y(r,S,"dnrm2-xLo",!1)}u=U(r,896*4,"dnrm2-partials"),m=oe(r,4,"dnrm2-result-hi"),w=oe(r,4,"dnrm2-result-lo"),p=R(r,[{value:o,type:"u32"},{value:a,type:"u32"}],"dnrm2-params");let h=E(r,s.getBindGroupLayout(0),[n,d,u,p]),b=E(r,l.getBindGroupLayout(0),[u,m,w]),{commandEncoder:g,ts:v}=Ir(r,[{pipeline:s,bindGroup:h,workgroups:128},{pipeline:l,bindGroup:b,workgroups:1}]);c=gr(r,g,m,w),X(r,g);let _=br(c);c=null;let[x,{hi:B,lo:k}]=await Promise.all([Z(v),_]),A=ye(B,k)[0];return x!==void 0?{nrm2:A,gpuTimeMs:x}:{nrm2:A}}finally{!t&&n&&f(n),!t&&d&&f(d),u&&f(u),m&&f(m),w&&f(w),p&&f(p),c&&f(c)}}async function Hi(r,o,e,a){let t=e instanceof V;if($(r),Y(r,"isamax",{x:e}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return{index:-1};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let i=await N(r,"isamax"),s=await N(r,"reduction/argmax"),l=null,n=null,d=null,u=null,m=null,w=null;try{l=t?e._buf:y(r,e,"isamax-x",!1),n=U(r,512,"isamax-partials-val"),d=U(r,512,"isamax-partials-idx"),u=oe(r,4,"isamax-result"),m=R(r,[{value:o,type:"u32"},{value:a,type:"u32"}],"isamax-params");let p=E(r,i.getBindGroupLayout(0),[l,n,d,m]),c=E(r,s.getBindGroupLayout(0),[n,d,u]),{commandEncoder:h,ts:b}=Ir(r,[{pipeline:i,bindGroup:p,workgroups:128},{pipeline:s,bindGroup:c,workgroups:1}]);w=pr(r,h,u),X(r,h);let g=mr(w,Uint32Array);w=null;let[v,_]=await Promise.all([Z(b),g]),x=_[0];return v!==void 0?{index:x,gpuTimeMs:v}:{index:x}}finally{!t&&l&&f(l),n&&f(n),d&&f(d),u&&f(u),m&&f(m),w&&f(w)}}async function Ci(r,o,e,a){let t=e instanceof V;if($(r),Y(r,"idamax",{x:e}),!Number.isInteger(o)||!Number.isInteger(a))throw new Error("n and incx must be integers.");if(a<=0)throw new Error("incx must be positive.");if(!t&&!(e instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(t&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(o<=0)return{index:-1};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");let i=["f64/dekker","f64/utils/abs","f64/utils/greater","f64/utils/equal"],s=await N(r,[...i,"idamax"],"idamax_main"),l=await N(r,[...i,"reduction/argmaxF64"],"reduce_f64"),n=null,d=null,u=null,m=null,w=null,p=null,c=null,h=null;try{if(t)n=e._buf,d=e._loBuf;else{let{hi:I,lo:S}=q(e);n=y(r,I,"idamax-xHi",!1),d=y(r,S,"idamax-xLo",!1)}u=U(r,512,"idamax-partials-val-hi"),m=U(r,512,"idamax-partials-val-lo"),w=U(r,512,"idamax-partials-idx"),p=oe(r,4,"idamax-result"),c=R(r,[{value:o,type:"u32"},{value:a,type:"u32"}],"idamax-params");let b=E(r,s.getBindGroupLayout(0),[n,d,u,m,w,c]),g=E(r,l.getBindGroupLayout(0),[u,m,w,p]),{commandEncoder:v,ts:_}=Ir(r,[{pipeline:s,bindGroup:b,workgroups:128},{pipeline:l,bindGroup:g,workgroups:1}]);h=pr(r,v,p),X(r,v);let x=mr(h,Uint32Array);h=null;let[B,k]=await Promise.all([Z(_),x]),A=k[0];return B!==void 0?{index:A,gpuTimeMs:B}:{index:A}}finally{!t&&n&&f(n),!t&&d&&f(d),u&&f(u),m&&f(m),w&&f(w),p&&f(p),c&&f(c),h&&f(h)}}async function Fi(r,o,e,a,t,i,s,l){let n=e instanceof V,d=t instanceof V;if($(r),Y(r,"srot",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(typeof s!="number")throw new Error("c must be a number.");if(typeof l!="number")throw new Error("s must be a number.");if(Number.isNaN(s)||Number.isNaN(l))throw new Error("c and s must not be NaN.");if(!Number.isFinite(s))throw new Error("c must be finite.");if(!Number.isFinite(l))throw new Error("s must be finite.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!n&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!d&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(n!==d)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return n?{}:{x:e,y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let u=await N(r,"srot"),m=null,w=null,p=null,c=null,h=null;try{m=n?e._buf:y(r,e,"srot-x",!0),w=d?t._buf:y(r,t,"srot-y",!0),p=R(r,[{value:o,type:"u32"},{value:s,type:"f32"},{value:l,type:"f32"},{value:a,type:"u32"},{value:i,type:"u32"}],"srot-params");let b=E(r,u.getBindGroupLayout(0),[m,w,p]),{commandEncoder:g,ts:v}=jr(r,u,b,Ur(r,o));c=n?null:pr(r,g,m),h=d?null:pr(r,g,w),X(r,g);let _=await Z(v);if(n)return _!==void 0?{gpuTimeMs:_}:{};let x=mr(c,Float32Array),B=mr(h,Float32Array);c=null,h=null;let[k,A]=await Promise.all([x,B]);return _!==void 0?{x:k,y:A,gpuTimeMs:_}:{x:k,y:A}}finally{!n&&m&&f(m),!d&&w&&f(w),p&&f(p),c&&f(c),h&&f(h)}}async function Oi(r,o,e,a,t,i,s,l){let n=e instanceof V,d=t instanceof V;if($(r),Y(r,"drot",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(typeof s!="number")throw new Error("c must be a number.");if(typeof l!="number")throw new Error("s must be a number.");if(Number.isNaN(s)||Number.isNaN(l))throw new Error("c and s must not be NaN.");if(!Number.isFinite(s))throw new Error("c must be finite.");if(!Number.isFinite(l))throw new Error("s must be finite.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!(e instanceof Float64Array)&&!n)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!d)throw new Error("y must be a Float64Array or GpuVector.");if(n&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(d&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(n!==d)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0)return n?{}:{x:e,y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let m=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"drot"]),{hi:w,lo:p}=q(new Float64Array([s])),{hi:c,lo:h}=q(new Float64Array([l])),b=null,g=null,v=null,_=null,x=null,B=null,k=null;try{if(n)b=e._buf,g=e._loBuf,v=t._buf,_=t._loBuf;else{let F=q(e),J=q(t);b=y(r,F.hi,"drot-xHi",!0),g=y(r,F.lo,"drot-xLo",!0),v=y(r,J.hi,"drot-yHi",!0),_=y(r,J.lo,"drot-yLo",!0)}x=R(r,[{value:o,type:"u32"},{value:w[0],type:"f32"},{value:p[0],type:"f32"},{value:c[0],type:"f32"},{value:h[0],type:"f32"},{value:a,type:"u32"},{value:i,type:"u32"}],"drot-params");let A=E(r,m.getBindGroupLayout(0),[b,g,v,_,x]),{commandEncoder:I,ts:S}=jr(r,m,A,Ur(r,o));B=n?null:gr(r,I,b,g),k=d?null:gr(r,I,v,_),X(r,I);let D=await Z(S);if(n)return D!==void 0?{gpuTimeMs:D}:{};let{hi:L,lo:G}=await br(B);B=null;let{hi:j,lo:M}=await br(k);k=null;let O=Lr(L,G,e),T=Lr(j,M,t);return D!==void 0?{x:O,y:T,gpuTimeMs:D}:{x:O,y:T}}finally{!n&&b&&f(b),!n&&g&&f(g),!d&&v&&f(v),!d&&_&&f(_),x&&f(x),B&&f(B),k&&f(k)}}async function Wi(r,o,e,a,t,i,s){let l=e instanceof V,n=t instanceof V;if($(r),Y(r,"srotm",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(!(s instanceof Float32Array)||s.length!==5)throw new Error("param must be a Float32Array of length 5.");if(s[0]!==-2&&s[0]!==-1&&s[0]!==0&&s[0]!==1)throw new Error("param[0] (flag) must be one of -2, -1, 0, or 1.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!l&&!(e instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!n&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(l!==n)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0||s[0]===-2)return l?{}:{x:e,y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let d=await N(r,"srotm"),u=null,m=null,w=null,p=null,c=null,h=null;try{u=l?e._buf:y(r,e,"srotm-x",!0),m=n?t._buf:y(r,t,"srotm-y",!0),w=y(r,s,"srotm-param",!1),p=R(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"srotm-params");let b=E(r,d.getBindGroupLayout(0),[u,m,w,p]),{commandEncoder:g,ts:v}=jr(r,d,b,Ur(r,o));c=l?null:pr(r,g,u),h=n?null:pr(r,g,m),X(r,g);let _=await Z(v);if(l)return _!==void 0?{gpuTimeMs:_}:{};let x=mr(c,Float32Array),B=mr(h,Float32Array);c=null,h=null;let[k,A]=await Promise.all([x,B]);return _!==void 0?{x:k,y:A,gpuTimeMs:_}:{x:k,y:A}}finally{!l&&u&&f(u),!n&&m&&f(m),w&&f(w),p&&f(p),c&&f(c),h&&f(h)}}async function qi(r,o,e,a,t,i,s){let l=e instanceof V,n=t instanceof V;if($(r),Y(r,"drotm",{x:e,y:t}),!Number.isInteger(o)||!Number.isInteger(a)||!Number.isInteger(i))throw new Error("n, incx, and incy must be integers.");if(!(s instanceof Float64Array)||s.length!==5)throw new Error("param must be a Float64Array of length 5.");if(s[0]!==-2&&s[0]!==-1&&s[0]!==0&&s[0]!==1)throw new Error("param[0] (flag) must be one of -2, -1, 0, or 1.");if(a<=0||i<=0)throw new Error("incx and incy must be positive.");if(!(e instanceof Float64Array)&&!l)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!n)throw new Error("y must be a Float64Array or GpuVector.");if(l&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(n&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(l!==n)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(o<=0||s[0]===-2)return l?{}:{x:e,y:t};if(e.length<(o-1)*a+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(o-1)*i+1)throw new Error("y does not have enough elements for the given n and incy.");let u=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"drotm"]),{hi:m,lo:w}=q(s),p=null,c=null,h=null,b=null,g=null,v=null,_=null,x=null,B=null;try{if(l)p=e._buf,c=e._loBuf,h=t._buf,b=t._loBuf;else{let T=q(e),F=q(t);p=y(r,T.hi,"drotm-xHi",!0),c=y(r,T.lo,"drotm-xLo",!0),h=y(r,F.hi,"drotm-yHi",!0),b=y(r,F.lo,"drotm-yLo",!0)}g=y(r,m,"drotm-paramHi",!1),v=y(r,w,"drotm-paramLo",!1),_=R(r,[{value:o,type:"u32"},{value:a,type:"u32"},{value:i,type:"u32"}],"drotm-params");let k=E(r,u.getBindGroupLayout(0),[p,c,h,b,g,v,_]),{commandEncoder:A,ts:I}=jr(r,u,k,Ur(r,o));x=l?null:gr(r,A,p,c),B=n?null:gr(r,A,h,b),X(r,A);let S=await Z(I);if(l)return S!==void 0?{gpuTimeMs:S}:{};let{hi:D,lo:L}=await br(x);x=null;let{hi:G,lo:j}=await br(B);B=null;let M=Lr(D,L,e),O=Lr(G,j,t);return S!==void 0?{x:M,y:O,gpuTimeMs:S}:{x:M,y:O}}finally{!l&&p&&f(p),!l&&c&&f(c),!n&&h&&f(h),!n&&b&&f(b),g&&f(g),v&&f(v),_&&f(_),x&&f(x),B&&f(B)}}var fl=["f64/dekker","f64/utils/add","f64/utils/multiply","reduce_partials_f64"];function Ki(r,o){return Math.min(Math.ceil(o/64),r.limits.maxComputeWorkgroupsPerDimension)}async function gt(r,o,e,a,t,i){let s=await N(r,"reduce_partials"),l=U(r,16,`${i}-unread`),n=R(r,[{value:e,type:"u32"},{value:0,type:"u32"},{value:a,type:"u32"},{value:0,type:"f32"},{value:t,type:"f32"}],`${i}-params`),d=E(r,s.getBindGroupLayout(0),[l,o,n]);return{buffers:[l,n],pass:{pipeline:s,bindGroup:d,workgroups:Ki(r,e)}}}async function bt(r,o,e,a,t,i,s,l){let n=await N(r,fl,"reduce_partials_f64"),d=U(r,16,`${l}-unread`),u=R(r,[{value:a,type:"u32"},{value:0,type:"u32"},{value:t,type:"u32"},{value:0,type:"f32"},{value:0,type:"f32"},{value:i,type:"f32"},{value:s,type:"f32"}],`${l}-params`),m=E(r,n.getBindGroupLayout(0),[d,d,o,e,u]);return{buffers:[d,u],pass:{pipeline:n,bindGroup:m,workgroups:Ki(r,a)}}}async function zi(r,o,e,a,t,i,s,l,n,d,u,m,w="row-major"){let p=i instanceof Q,c=l instanceof V,h=u instanceof V;if($(r),Y(r,"sgemv",{A:i,x:l,y:u}),o!=="no-transpose"&&o!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(w!=="row-major"&&w!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof t!="number")throw new Error("alpha must be a number.");if(Number.isNaN(t))throw new Error("alpha must not be NaN.");if(!Number.isFinite(t))throw new Error("alpha must be finite.");if(typeof d!="number")throw new Error("beta must be a number.");if(Number.isNaN(d))throw new Error("beta must not be NaN.");if(!Number.isFinite(d))throw new Error("beta must be finite.");if(!Number.isInteger(e)||!Number.isInteger(a)||!Number.isInteger(n)||!Number.isInteger(m)||!Number.isInteger(s))throw new Error("m, n, incx, incy, and lda must be integers.");if(n<=0||m<=0)throw new Error("incx and incy must be positive.");if(!p&&!(i instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!c&&!(l instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!h&&!(u instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(c!==h)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(c&&!p)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(p&&!c)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(c&&l._buf===u._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(p&&h&&i._buf===u._buf)throw new Error("A and y must not reference the same GPU buffer.");if(p&&s!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(p&&(i.rows<e||i.cols<a))throw new Error("A is too small for the given m and n.");if(e<0||a<0)throw new Error("m and n must be non-negative.");if(e===0||a===0)return h?{}:{y:u};(p?i.layout:w)==="column-major"&&([e,a]=[a,e],o=o==="no-transpose"?"transpose":"no-transpose");let g=o==="no-transpose",v=g?a:e,_=g?e:a;if(s<a)throw new Error("lda must be >= n.");if(!p&&i.length<(e-1)*s+a)throw new Error("A does not have enough elements for the given m, n, and lda.");if(l.length<(v-1)*n+1)throw new Error("x does not have enough elements for the given dimensions and incx.");if(u.length<(_-1)*m+1)throw new Error("y does not have enough elements for the given dimensions and incy.");if(t===0&&d===1)return h?{}:{y:u};let x=t===0,k=x?null:await N(r,g?"sgemv_n":"sgemv_t"),A=g?1:Math.ceil(e/256),I=!x&&A>1?await N(r,"reduce_partials"):null,S=null,D=null,L=null,G=null,j=null,M=null,O=null;try{L=h?u._buf:y(r,u,"sgemv-y",!0),x||(S=p?i._buf:y(r,i,"sgemv-A",!1),D=c?l._buf:y(r,l,"sgemv-x",!1));let T;x?(O=await gt(r,L,_,m,d,"sgemv-scale"),T=[O.pass]):g?(G=R(r,[{value:e,type:"u32"},{value:a,type:"u32"},{value:t,type:"f32"},{value:d,type:"f32"},{value:n,type:"u32"},{value:m,type:"u32"},{value:s,type:"u32"}],"sgemv-params"),T=[{pipeline:k,bindGroup:E(r,k.getBindGroupLayout(0),[S,D,L,G]),workgroups:Math.min(e,r.limits.maxComputeWorkgroupsPerDimension)}]):(A>1&&(j=U(r,A*a*4,"sgemv-partials"),M=R(r,[{value:a,type:"u32"},{value:A,type:"u32"},{value:m,type:"u32"},{value:t,type:"f32"},{value:d,type:"f32"}],"sgemv-reduce-params")),G=R(r,[{value:e,type:"u32"},{value:a,type:"u32"},{value:t,type:"f32"},{value:d,type:"f32"},{value:n,type:"u32"},{value:m,type:"u32"},{value:s,type:"u32"},{value:256,type:"u32"},{value:A>1?0:1,type:"u32"}],"sgemv-t-params"),T=[{pipeline:k,bindGroup:E(r,k.getBindGroupLayout(0),[S,D,j??L,G]),workgroups:{x:or(r,Math.ceil(a/64),"sgemv","x"),y:or(r,A,"sgemv","y")}}],A>1&&T.push({pipeline:I,bindGroup:E(r,I.getBindGroupLayout(0),[j,L,M]),workgroups:Math.min(Math.ceil(a/64),r.limits.maxComputeWorkgroupsPerDimension)}));let{commandEncoder:F,ts:J}=Ir(r,T),W=h?null:pr(r,F,L);X(r,F);let C=await Z(J);if(h)return C!==void 0?{gpuTimeMs:C}:{};let H=await mr(W,Float32Array);return C!==void 0?{y:H,gpuTimeMs:C}:{y:H}}finally{!p&&S&&f(S),!c&&D&&f(D),!h&&L&&f(L),G&&f(G),j&&f(j),M&&f(M),O&&f(...O.buffers)}}async function Zr(r,o,e,a,t){let i=await N(r,"gather_strided"),s=U(r,e*4,t),l=R(r,[{value:e,type:"u32"},{value:a,type:"u32"}],`${t}-params`),n=E(r,i.getBindGroupLayout(0),[o,s,l]),d=Math.min(Math.ceil(e/64),r.limits.maxComputeWorkgroupsPerDimension);return{buffer:s,params:l,pass:{pipeline:i,bindGroup:n,workgroups:d}}}function Te(r,o){return r>1&&(o>=2048||o>=1024&&r>=8)}async function Vi(r,o,e,a,t,i,s,l,n,d,u,m="row-major"){let w=s instanceof V,p=d instanceof V,c=t instanceof Q;if($(r),Y(r,"ssymv",{A:t,x:s,y:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(m!=="row-major"&&m!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(l)||!Number.isInteger(u)||!Number.isInteger(i))throw new Error("n, incx, incy, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(typeof n!="number")throw new Error("beta must be a number.");if(Number.isNaN(n))throw new Error("beta must not be NaN.");if(!Number.isFinite(n))throw new Error("beta must be finite.");if(l<=0||u<=0)throw new Error("incx and incy must be positive.");if(i<e)throw new Error("lda must be >= n.");if(!c&&!(t instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!w&&!(s instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!p&&!(d instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(w!==p)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(w&&!c)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(c&&!w)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(w&&s._buf===d._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(c&&i!==t.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(c&&(t.rows<e||t.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return p?{}:{y:d};if(!c&&t.length<(e-1)*i+e)throw new Error("A does not have enough elements for the given n and lda.");if(s.length<(e-1)*l+1)throw new Error("x does not have enough elements for the given n and incx.");if(d.length<(e-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");let b=(c?t.layout:m)==="column-major"?o==="upper":o==="lower";if(a===0&&n===1)return p?{}:{y:d};let g=a===0,v=g?null:await N(r,"ssymv"),_=g?null:await N(r,"reduce_partials"),x=Math.ceil(e/32),B=null,k=null,A=null,I=null,S=null,D=null,L=null,G=null;try{A=p?d._buf:y(r,d,"ssymv-y",!0);let j;if(g)G=await gt(r,A,e,u,n,"ssymv-scale"),j=[G.pass];else{B=c?t._buf:y(r,t,"ssymv-A",!1),k=w?s._buf:y(r,s,"ssymv-x",!1),l>1&&(L=await Zr(r,k,e,l,"ssymv-x-packed")),S=U(r,x*e*4,"ssymv-partials"),I=R(r,[{value:e,type:"u32"},{value:i,type:"u32"},{value:b?0:1,type:"u32"},{value:x,type:"u32"}],"ssymv-params"),D=R(r,[{value:e,type:"u32"},{value:x,type:"u32"},{value:u,type:"u32"},{value:a,type:"f32"},{value:n,type:"f32"}],"ssymv-reduce-params");let W=x*(x+1)/2,C=r.limits.maxComputeWorkgroupsPerDimension,H=Math.min(W,C),P=or(r,Math.ceil(W/H),"ssymv","y");j=[...L?[L.pass]:[],{pipeline:v,bindGroup:E(r,v.getBindGroupLayout(0),[B,L?L.buffer:k,S,I]),workgroups:{x:H,y:P}},{pipeline:_,bindGroup:E(r,_.getBindGroupLayout(0),[S,A,D]),workgroups:Math.min(Math.ceil(e/64),r.limits.maxComputeWorkgroupsPerDimension)}]}let{commandEncoder:M,ts:O}=Ir(r,j),T=p?null:pr(r,M,A);X(r,M);let F=await Z(O);if(p)return F!==void 0?{gpuTimeMs:F}:{};let J=await mr(T,Float32Array);return F!==void 0?{y:J,gpuTimeMs:F}:{y:J}}finally{!c&&B&&f(B),!w&&k&&f(k),!p&&A&&f(A),I&&f(I),S&&f(S),D&&f(D),L&&f(L.buffer,L.params),G&&f(...G.buffers)}}async function Ui(r,o,e,a,t,i,s,l,n,d,u,m="row-major"){let w=l instanceof V,p=d instanceof V,c=i instanceof Q,h=a==="unit";if($(r),Y(r,"strmv",{A:i,x:l,y:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!h&&a!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(m!=="row-major"&&m!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(u)||!Number.isInteger(s))throw new Error("n, incx, incy, and lda must be integers.");if(n<=0||u<=0)throw new Error("incx and incy must be positive.");if(s<t)throw new Error("lda must be >= n.");if(!c&&!(i instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!w&&!(l instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!p&&!(d instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(w!==p)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(w&&l._buf===d._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(w&&!c)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(c&&!w)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(c&&p&&i._buf===d._buf)throw new Error("A and y must not reference the same GPU buffer.");if(c&&s!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(c&&(i.rows<t||i.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return p?{}:{y:d};if(!c&&i.length<(t-1)*s+t)throw new Error("A does not have enough elements for the given n and lda.");if(l.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");if(d.length<(t-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");let g=(c?i.layout:m)==="column-major",v=g?o==="upper":o==="lower",x=!(g?e==="transpose":e==="no-transpose"),B=x?Math.ceil(t/256):1,k=await N(r,x?"strmv_t":"strmv"),A=B>1?await N(r,"reduce_partials"):null,I=null,S=null,D=null,L=null,G=null,j=null,M=null;try{I=c?i._buf:y(r,i,"strmv-A",!1),S=w?l._buf:y(r,l,"strmv-x",!1),D=p?d._buf:y(r,d,"strmv-y",!0),n>1&&(M=await Zr(r,S,t,n,"strmv-x-packed"));let O=M?M.buffer:S,T=M?1:n,F;x?(B>1&&(G=U(r,B*t*4,"strmv-partials"),j=R(r,[{value:t,type:"u32"},{value:B,type:"u32"},{value:u,type:"u32"},{value:1,type:"f32"},{value:0,type:"f32"}],"strmv-reduce-params")),L=R(r,[{value:t,type:"u32"},{value:T,type:"u32"},{value:u,type:"u32"},{value:s,type:"u32"},{value:v?0:1,type:"u32"},{value:h?1:0,type:"u32"},{value:256,type:"u32"},{value:B>1?0:1,type:"u32"}],"strmv-t-params"),F=[{pipeline:k,bindGroup:E(r,k.getBindGroupLayout(0),[I,O,G??D,L]),workgroups:{x:or(r,Math.ceil(t/64),"strmv","x"),y:or(r,B,"strmv","y")}}],B>1&&F.push({pipeline:A,bindGroup:E(r,A.getBindGroupLayout(0),[G,D,j]),workgroups:Math.min(Math.ceil(t/64),r.limits.maxComputeWorkgroupsPerDimension)})):(L=R(r,[{value:t,type:"u32"},{value:T,type:"u32"},{value:u,type:"u32"},{value:s,type:"u32"},{value:0,type:"u32"},{value:v?0:1,type:"u32"},{value:h?1:0,type:"u32"}],"strmv-params"),F=[{pipeline:k,bindGroup:E(r,k.getBindGroupLayout(0),[I,O,D,L]),workgroups:Math.min(t,r.limits.maxComputeWorkgroupsPerDimension)}]),M&&F.unshift(M.pass);let{commandEncoder:J,ts:W}=Ir(r,F),C=p?null:pr(r,J,D);X(r,J);let H=await Z(W);if(p)return H!==void 0?{gpuTimeMs:H}:{};let P=await mr(C,Float32Array);return H!==void 0?{y:P,gpuTimeMs:H}:{y:P}}finally{!c&&I&&f(I),!w&&S&&f(S),!p&&D&&f(D),L&&f(L),G&&f(G),j&&f(j),M&&f(M.buffer,M.params)}}var Zi=r=>!Number.isFinite(Math.fround(r));function $e(r,o,e=1){for(let a=0;a<o;a++)if(Zi(r[a*e]))return!0;return!1}function Ye(r,o,e,a,t){let i=t?1:0;for(let s=0;s<o;s++){let l=s*e+(a?0:s+i),n=s*e+(a?s+1-i:o);for(let d=l;d<n;d++)if(Zi(r[d]))return!0}return!1}function ml(r,o,e){let a=new ArrayBuffer(r*o),t=new DataView(a);for(let i=0;i<r;i++){let s=e(i),l=i*o;s.forEach((n,d)=>t.setUint32(l+d*4,n,!0))}return a}var Xi=48,$i=2;function Yi(r,o,e){let a=r.createBuffer({label:e,size:o.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return r.queue.writeBuffer(a,0,o),a}async function Ji(r,o,e,a,t,i,s,l,n,d="row-major"){let u=l instanceof V,m=i instanceof Q,w=a==="unit";if($(r),Y(r,"strsv",{A:i,x:l}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!w&&a!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(d!=="row-major"&&d!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(s))throw new Error("n, incx, and lda must be integers.");if(n<=0)throw new Error("incx must be positive.");if(s<t)throw new Error("lda must be >= n.");if(!m&&!(i instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!u&&!(l instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(u&&!m)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(m&&!u)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(m&&u&&i._buf===l._buf)throw new Error("A and x must not reference the same GPU buffer.");if(m&&s!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(m&&(i.rows<t||i.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return u?{}:{x:l};if(!m&&i.length<(t-1)*s+t)throw new Error("A does not have enough elements for the given n and lda.");if(l.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");let c=(m?i.layout:d)==="column-major",h=c?o==="upper":o==="lower",b=c?e==="transpose":e==="no-transpose",g=await N(r,"strsv_invert_block"),v=await N(r,"strsv_step"),_=await N(r,"scatter_strided"),x=b===h,B=[];for(let W=0;W<t;W+=64)B.push(W);x||B.reverse();let k=B.length,A=r.limits.minUniformBufferOffsetAlignment,I=k>$i&&!u&&($e(l,t,n)||Ye(i,t,s,h,w)),S=k<=$i||I,D=W=>ml(k,A,C=>{let H=C*64,P=Math.min(H+64,t),rr=x?P:0,ar=x?t-P:H;return[n,s,b?0:1,C,H,P,rr,ar,W]}),L=null,G=null,j=null,M=null,O=null,T=null,F=null,J=[];try{L=m?i._buf:y(r,i,"strsv-A",!1),G=u?l._buf:y(r,l,"strsv-x",!0);let{commandEncoder:W,querySet:C,passDescriptor:H}=zr(r),P=W.beginComputePass(H);if(S){let sr=await N(r,"strsm_small");M=U(r,t*4,"strsv-sol"),k>1&&(O=Yi(r,D(1),"strsv-step-params"));let lr=b?s:1,ur=b?1:s;for(let z of B){let fr=z/64,ir=Math.min(z+64,t),dr=ir-z,yr=x?t-ir:z,_r=R(r,[{value:dr,type:"u32"},{value:1,type:"u32"},{value:z*(lr+ur),type:"u32"},{value:lr,type:"u32"},{value:ur,type:"u32"},{value:z*n,type:"u32"},{value:n,type:"u32"},{value:0,type:"u32"},{value:x?0:1,type:"u32"},{value:w?1:0,type:"u32"},{value:1,type:"f32"},{value:yr>0?1:0,type:"u32"},{value:b?0:1,type:"u32"}],"strsv-solve-params");J.push(_r),P.setPipeline(sr),P.setBindGroup(0,E(r,sr.getBindGroupLayout(0),[L,G,_r,{buffer:M,offset:z*4,size:dr*4}])),P.dispatchWorkgroups(1),yr!==0&&(P.setPipeline(v),P.setBindGroup(0,E(r,v.getBindGroupLayout(0),[L,L,G,M,{buffer:O,offset:fr*A,size:Xi}])),P.dispatchWorkgroups(or(r,Math.ceil(yr/64),"strsv")))}}else{j=U(r,k*64*64*4,"strsv-Ainv"),M=U(r,t*4,"strsv-sol"),O=Yi(r,D(0),"strsv-step-params"),T=R(r,[{value:t,type:"u32"},{value:s,type:"u32"},{value:b?0:1,type:"u32"},{value:h?0:1,type:"u32"},{value:w?1:0,type:"u32"}],"strsv-invert-params"),F=R(r,[{value:t,type:"u32"},{value:n,type:"u32"}],"strsv-scatter-params"),P.setPipeline(g),P.setBindGroup(0,E(r,g.getBindGroupLayout(0),[L,j,T])),P.dispatchWorkgroups(k),P.setPipeline(v);for(let sr of B){let lr=sr/64,ur=Math.min(sr+64,t),z=x?t-ur:sr;P.setBindGroup(0,E(r,v.getBindGroupLayout(0),[L,j,G,M,{buffer:O,offset:lr*A,size:Xi}])),P.dispatchWorkgroups(or(r,Math.max(1,Math.ceil(z/64)),"strsv"))}P.setPipeline(_),P.setBindGroup(0,E(r,_.getBindGroupLayout(0),[M,G,F])),P.dispatchWorkgroups(Math.min(Math.ceil(t/64),r.limits.maxComputeWorkgroupsPerDimension))}P.end();let rr=qr(r,W,C),ar=u?null:pr(r,W,G);X(r,W);let er=await Z(rr);if(u)return er!==void 0?{gpuTimeMs:er}:{};let tr=await mr(ar,Float32Array);return er!==void 0?{x:tr,gpuTimeMs:er}:{x:tr}}finally{!m&&L&&f(L),!u&&G&&f(G),j&&f(j),M&&f(M),O&&f(O),T&&f(T),F&&f(F),f(J)}}async function Qi(r,o,e,a,t,i,s,l,n,d,u="row-major"){let m=n instanceof Q;if($(r),Y(r,"sger",{A:n,x:t,y:s}),u!=="row-major"&&u!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(!Number.isInteger(o)||!Number.isInteger(e)||!Number.isInteger(i)||!Number.isInteger(l)||!Number.isInteger(d))throw new Error("m, n, incx, incy, and lda must be integers.");if(i<=0||l<=0)throw new Error("incx and incy must be positive.");if(!m&&!(n instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(m&&d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(m&&(n.rows<o||n.cols<e))throw new Error("A is too small for the given m and n.");(m?n.layout:u)==="column-major"&&([o,e]=[e,o],[t,s]=[s,t],[i,l]=[l,i]);let p=t instanceof V,c=s instanceof V;if(d<e)throw new Error("lda must be >= n.");if(!p&&!(t instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!c&&!(s instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(p!==c)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(p&&!m)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(m&&!p)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(m&&p&&n._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(m&&c&&n._buf===s._buf)throw new Error("A and y must not reference the same GPU buffer.");if(o<0||e<0)throw new Error("m and n must be non-negative.");if(o===0||e===0)return m?{}:{A:n};if(!m&&n.length<(o-1)*d+e)throw new Error("A does not have enough elements for the given m, n, and lda.");if(t.length<(o-1)*i+1)throw new Error("x does not have enough elements for the given m and incx.");if(s.length<(e-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");if(a===0)return m?{}:{A:n};let h=await N(r,"sger"),b=null,g=null,v=null,_=null,x=null;try{b=p?t._buf:y(r,t,"sger-x",!1),g=c?s._buf:y(r,s,"sger-y",!1),v=m?n._buf:y(r,n,"sger-A",!0),l>1&&(x=await Zr(r,g,e,l,"sger-y-packed")),_=R(r,[{value:o,type:"u32"},{value:e,type:"u32"},{value:a,type:"f32"},{value:i,type:"u32"},{value:x?1:l,type:"u32"},{value:d,type:"u32"}],"sger-params");let B=E(r,h.getBindGroupLayout(0),[b,x?x.buffer:g,v,_]),k=Math.min(o,r.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:A,ts:I}=Ir(r,[...x?[x.pass]:[],{pipeline:h,bindGroup:B,workgroups:k}]),S=m?null:pr(r,A,v);X(r,A);let D=await Z(I);if(m)return D!==void 0?{gpuTimeMs:D}:{};let L=await mr(S,Float32Array);return D!==void 0?{A:L,gpuTimeMs:D}:{A:L}}finally{!p&&b&&f(b),!c&&g&&f(g),!m&&v&&f(v),_&&f(_),x&&f(x.buffer,x.params)}}async function rs(r,o,e,a,t,i,s,l,n,d,u="row-major"){let m=n instanceof Q;if($(r),Y(r,"dger",{A:n,x:t,y:s}),u!=="row-major"&&u!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(!Number.isInteger(o)||!Number.isInteger(e)||!Number.isInteger(i)||!Number.isInteger(l)||!Number.isInteger(d))throw new Error("m, n, incx, incy, and lda must be integers.");if(i<=0||l<=0)throw new Error("incx and incy must be positive.");if(!m&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(m&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(m&&d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(m&&(n.rows<o||n.cols<e))throw new Error("A is too small for the given m and n.");(m?n.layout:u)==="column-major"&&([o,e]=[e,o],[t,s]=[s,t],[i,l]=[l,i]);let p=t instanceof V,c=s instanceof V;if(d<e)throw new Error("lda must be >= n.");if(!p&&!(t instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!c&&!(s instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(p&&t.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(c&&s.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(p!==c)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(p&&!m)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(m&&!p)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(m&&p&&n._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(m&&c&&n._buf===s._buf)throw new Error("A and y must not reference the same GPU buffer.");if(o<0||e<0)throw new Error("m and n must be non-negative.");if(o===0||e===0)return m?{}:{A:n};if(!m&&n.length<(o-1)*d+e)throw new Error("A does not have enough elements for the given m, n, and lda.");if(t.length<(o-1)*i+1)throw new Error("x does not have enough elements for the given m and incx.");if(s.length<(e-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");if(a===0)return m?{}:{A:n};let b=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"dger"],"dger_main"),{hi:g,lo:v}=q(new Float64Array([a])),_=null,x=null,B=null,k=null,A=null,I=null,S=null,D=null,L=null,G=null;try{if(p)_=t._buf,x=t._loBuf,B=s._buf,k=s._loBuf,A=n._buf,I=n._loBuf;else{let H=q(t),P=q(s),rr=q(n);_=y(r,H.hi,"dger-xHi",!1),x=y(r,H.lo,"dger-xLo",!1),B=y(r,P.hi,"dger-yHi",!1),k=y(r,P.lo,"dger-yLo",!1),A=y(r,rr.hi,"dger-AHi",!0),I=y(r,rr.lo,"dger-ALo",!0)}Te(l,o)&&(D=await Zr(r,B,e,l,"dger-yHi-packed"),L=await Zr(r,k,e,l,"dger-yLo-packed")),S=R(r,[{value:o,type:"u32"},{value:e,type:"u32"},{value:g[0],type:"f32"},{value:v[0],type:"f32"},{value:i,type:"u32"},{value:D?1:l,type:"u32"},{value:d,type:"u32"}],"dger-params");let j=E(r,b.getBindGroupLayout(0),[_,x,D?D.buffer:B,L?L.buffer:k,A,I,S]),M=Math.min(o,r.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:O,ts:T}=Ir(r,[...D?[D.pass,L.pass]:[],{pipeline:b,bindGroup:j,workgroups:M}]);G=m?null:gr(r,O,A,I),X(r,O);let F=await Z(T);if(m)return F!==void 0?{gpuTimeMs:F}:{};let{hi:J,lo:W}=await br(G);G=null;let C=Lr(J,W,n);return F!==void 0?{A:C,gpuTimeMs:F}:{A:C}}finally{D&&f(D.buffer,D.params),L&&f(L.buffer,L.params),!p&&_&&f(_),!p&&x&&f(x),!c&&B&&f(B),!c&&k&&f(k),!m&&A&&f(A),!m&&I&&f(I),S&&f(S),G&&f(G)}}async function es(r,o,e,a,t,i,s,l,n="row-major"){let d=t instanceof V,u=s instanceof Q;if($(r),Y(r,"ssyr",{A:s,x:t}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(n!=="row-major"&&n!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(i)||!Number.isInteger(l))throw new Error("n, incx, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(i<=0)throw new Error("incx must be positive.");if(l<e)throw new Error("lda must be >= n.");if(!u&&!(s instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!d&&!(t instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(d&&!u)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(u&&!d)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(u&&d&&s._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(u&&l!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(u&&(s.rows<e||s.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return u?{}:{A:s};if(!u&&s.length<(e-1)*l+e)throw new Error("A does not have enough elements for the given n and lda.");if(t.length<(e-1)*i+1)throw new Error("x does not have enough elements for the given n and incx.");let w=(u?s.layout:n)==="column-major"?o==="upper":o==="lower";if(a===0)return u?{}:{A:s};let p=await N(r,"ssyr"),c=null,h=null,b=null,g=null;try{c=d?t._buf:y(r,t,"ssyr-x",!1),h=u?s._buf:y(r,s,"ssyr-A",!0),i>1&&(g=await Zr(r,c,e,i,"ssyr-x-packed")),b=R(r,[{value:e,type:"u32"},{value:a,type:"f32"},{value:g?1:i,type:"u32"},{value:l,type:"u32"},{value:w?0:1,type:"u32"}],"ssyr-params");let v=E(r,p.getBindGroupLayout(0),[g?g.buffer:c,h,b]),_=Math.min(e,r.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:x,ts:B}=Ir(r,[...g?[g.pass]:[],{pipeline:p,bindGroup:v,workgroups:_}]),k=u?null:pr(r,x,h);X(r,x);let A=await Z(B);if(u)return A!==void 0?{gpuTimeMs:A}:{};let I=await mr(k,Float32Array);return A!==void 0?{A:I,gpuTimeMs:A}:{A:I}}finally{!d&&c&&f(c),!u&&h&&f(h),b&&f(b),g&&f(g.buffer,g.params)}}async function ts(r,o,e,a,t,i,s,l,n="row-major"){let d=t instanceof V,u=s instanceof Q;if($(r),Y(r,"dsyr",{A:s,x:t}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(n!=="row-major"&&n!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(i)||!Number.isInteger(l))throw new Error("n, incx, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(i<=0)throw new Error("incx must be positive.");if(l<e)throw new Error("lda must be >= n.");if(!u&&!(s instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(u&&s.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!d&&!(t instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(d&&t.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(d&&!u)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(u&&!d)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(u&&d&&s._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(u&&l!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(u&&(s.rows<e||s.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return u?{}:{A:s};if(!u&&s.length<(e-1)*l+e)throw new Error("A does not have enough elements for the given n and lda.");if(t.length<(e-1)*i+1)throw new Error("x does not have enough elements for the given n and incx.");let w=(u?s.layout:n)==="column-major"?o==="upper":o==="lower";if(a===0)return u?{}:{A:s};let c=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"dsyr"],"dsyr_main"),{hi:h,lo:b}=q(new Float64Array([a])),g=null,v=null,_=null,x=null,B=null,k=null,A=null,I=null;try{if(d)g=t._buf,v=t._loBuf,_=s._buf,x=s._loBuf;else{let F=q(t),J=q(s);g=y(r,F.hi,"dsyr-xHi",!1),v=y(r,F.lo,"dsyr-xLo",!1),_=y(r,J.hi,"dsyr-AHi",!0),x=y(r,J.lo,"dsyr-ALo",!0)}Te(i,e)&&(k=await Zr(r,g,e,i,"dsyr-xHi-packed"),A=await Zr(r,v,e,i,"dsyr-xLo-packed")),B=R(r,[{value:e,type:"u32"},{value:h[0],type:"f32"},{value:b[0],type:"f32"},{value:k?1:i,type:"u32"},{value:l,type:"u32"},{value:w?0:1,type:"u32"}],"dsyr-params");let S=E(r,c.getBindGroupLayout(0),[k?k.buffer:g,A?A.buffer:v,_,x,B]),D=Math.min(e,r.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:L,ts:G}=Ir(r,[...[k,A].filter(Boolean).map(F=>F.pass),{pipeline:c,bindGroup:S,workgroups:D}]);I=u?null:gr(r,L,_,x),X(r,L);let j=await Z(G);if(u)return j!==void 0?{gpuTimeMs:j}:{};let{hi:M,lo:O}=await br(I);I=null;let T=Lr(M,O,s);return j!==void 0?{A:T,gpuTimeMs:j}:{A:T}}finally{for(let S of[k,A])S&&f(S.buffer,S.params);!d&&g&&f(g),!d&&v&&f(v),!u&&_&&f(_),!u&&x&&f(x),B&&f(B),I&&f(I)}}async function os(r,o,e,a,t,i,s,l,n,d,u="row-major"){let m=t instanceof V,w=s instanceof V,p=n instanceof Q;if($(r),Y(r,"ssyr2",{A:n,x:t,y:s}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(u!=="row-major"&&u!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(i)||!Number.isInteger(l)||!Number.isInteger(d))throw new Error("n, incx, incy, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(i<=0||l<=0)throw new Error("incx and incy must be positive.");if(d<e)throw new Error("lda must be >= n.");if(!p&&!(n instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!m&&!(t instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!w&&!(s instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(m!==w)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(m&&!p)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(p&&!m)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(p&&m&&n._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(p&&w&&n._buf===s._buf)throw new Error("A and y must not reference the same GPU buffer.");if(m&&t._buf===s._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(p&&d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(p&&(n.rows<e||n.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return p?{}:{A:n};if(!p&&n.length<(e-1)*d+e)throw new Error("A does not have enough elements for the given n and lda.");if(t.length<(e-1)*i+1)throw new Error("x does not have enough elements for the given n and incx.");if(s.length<(e-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");let h=(p?n.layout:u)==="column-major"?o==="upper":o==="lower";if(a===0)return p?{}:{A:n};let b=await N(r,"ssyr2"),g=null,v=null,_=null,x=null,B=null,k=null;try{g=m?t._buf:y(r,t,"ssyr2-x",!1),v=w?s._buf:y(r,s,"ssyr2-y",!1),_=p?n._buf:y(r,n,"ssyr2-A",!0),i>1&&(B=await Zr(r,g,e,i,"ssyr2-x-packed")),l>1&&(k=await Zr(r,v,e,l,"ssyr2-y-packed")),x=R(r,[{value:e,type:"u32"},{value:a,type:"f32"},{value:B?1:i,type:"u32"},{value:k?1:l,type:"u32"},{value:d,type:"u32"},{value:h?0:1,type:"u32"}],"ssyr2-params");let A=E(r,b.getBindGroupLayout(0),[B?B.buffer:g,k?k.buffer:v,_,x]),I=Math.min(e,r.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:S,ts:D}=Ir(r,[...B?[B.pass]:[],...k?[k.pass]:[],{pipeline:b,bindGroup:A,workgroups:I}]),L=p?null:pr(r,S,_);X(r,S);let G=await Z(D);if(p)return G!==void 0?{gpuTimeMs:G}:{};let j=await mr(L,Float32Array);return G!==void 0?{A:j,gpuTimeMs:G}:{A:j}}finally{!m&&g&&f(g),!w&&v&&f(v),!p&&_&&f(_),x&&f(x),B&&f(B.buffer,B.params),k&&f(k.buffer,k.params)}}async function as(r,o,e,a,t,i,s,l,n,d,u="row-major"){let m=t instanceof V,w=s instanceof V,p=n instanceof Q;if($(r),Y(r,"dsyr2",{A:n,x:t,y:s}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(u!=="row-major"&&u!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(i)||!Number.isInteger(l)||!Number.isInteger(d))throw new Error("n, incx, incy, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(i<=0||l<=0)throw new Error("incx and incy must be positive.");if(d<e)throw new Error("lda must be >= n.");if(!p&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(p&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!m&&!(t instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!w&&!(s instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(m&&t.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(w&&s.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(m!==w)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(m&&!p)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(p&&!m)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(p&&m&&n._buf===t._buf)throw new Error("A and x must not reference the same GPU buffer.");if(p&&w&&n._buf===s._buf)throw new Error("A and y must not reference the same GPU buffer.");if(m&&t._buf===s._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(p&&d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(p&&(n.rows<e||n.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return p?{}:{A:n};if(!p&&n.length<(e-1)*d+e)throw new Error("A does not have enough elements for the given n and lda.");if(t.length<(e-1)*i+1)throw new Error("x does not have enough elements for the given n and incx.");if(s.length<(e-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");let h=(p?n.layout:u)==="column-major"?o==="upper":o==="lower";if(a===0)return p?{}:{A:n};let g=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dsyr2"],"dsyr2_main"),{hi:v,lo:_}=q(new Float64Array([a])),x=null,B=null,k=null,A=null,I=null,S=null,D=null,L=null,G=null,j=null,M=null,O=null;try{if(m)x=t._buf,B=t._loBuf,k=s._buf,A=s._loBuf,I=n._buf,S=n._loBuf;else{let ar=q(t),er=q(s),tr=q(n);x=y(r,ar.hi,"dsyr2-xHi",!1),B=y(r,ar.lo,"dsyr2-xLo",!1),k=y(r,er.hi,"dsyr2-yHi",!1),A=y(r,er.lo,"dsyr2-yLo",!1),I=y(r,tr.hi,"dsyr2-AHi",!0),S=y(r,tr.lo,"dsyr2-ALo",!0)}Te(i,e)&&(L=await Zr(r,x,e,i,"dsyr2-xHi-packed"),G=await Zr(r,B,e,i,"dsyr2-xLo-packed")),Te(l,e)&&(j=await Zr(r,k,e,l,"dsyr2-yHi-packed"),M=await Zr(r,A,e,l,"dsyr2-yLo-packed")),D=R(r,[{value:e,type:"u32"},{value:v[0],type:"f32"},{value:_[0],type:"f32"},{value:L?1:i,type:"u32"},{value:j?1:l,type:"u32"},{value:d,type:"u32"},{value:h?0:1,type:"u32"}],"dsyr2-params");let T=E(r,g.getBindGroupLayout(0),[L?L.buffer:x,G?G.buffer:B,j?j.buffer:k,M?M.buffer:A,I,S,D]),F=Math.min(e,r.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:J,ts:W}=Ir(r,[...[L,G,j,M].filter(Boolean).map(ar=>ar.pass),{pipeline:g,bindGroup:T,workgroups:F}]);O=p?null:gr(r,J,I,S),X(r,J);let C=await Z(W);if(p)return C!==void 0?{gpuTimeMs:C}:{};let{hi:H,lo:P}=await br(O);O=null;let rr=Lr(H,P,n);return C!==void 0?{A:rr,gpuTimeMs:C}:{A:rr}}finally{for(let T of[L,G,j,M])T&&f(T.buffer,T.params);!m&&x&&f(x),!m&&B&&f(B),!w&&k&&f(k),!w&&A&&f(A),!p&&I&&f(I),!p&&S&&f(S),D&&f(D),O&&f(O)}}async function is(r,o,e,a,t,i,s,l,n,d,u,m,w="row-major"){let p=i instanceof Q,c=l instanceof V,h=u instanceof V;if($(r),Y(r,"dgemv",{A:i,x:l,y:u}),o!=="no-transpose"&&o!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(w!=="row-major"&&w!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof t!="number")throw new Error("alpha must be a number.");if(Number.isNaN(t))throw new Error("alpha must not be NaN.");if(!Number.isFinite(t))throw new Error("alpha must be finite.");if(typeof d!="number")throw new Error("beta must be a number.");if(Number.isNaN(d))throw new Error("beta must not be NaN.");if(!Number.isFinite(d))throw new Error("beta must be finite.");if(!Number.isInteger(e)||!Number.isInteger(a)||!Number.isInteger(n)||!Number.isInteger(m)||!Number.isInteger(s))throw new Error("m, n, incx, incy, and lda must be integers.");if(n<=0||m<=0)throw new Error("incx and incy must be positive.");if(!p&&!(i instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(p&&i.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!c&&!(l instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!h&&!(u instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(c&&l.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(h&&u.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(c!==h)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(c&&!p)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(p&&!c)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(c&&l._buf===u._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(p&&h&&i._buf===u._buf)throw new Error("A and y must not reference the same GPU buffer.");if(p&&s!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(p&&(i.rows<e||i.cols<a))throw new Error("A is too small for the given m and n.");if(e<0||a<0)throw new Error("m and n must be non-negative.");if(e===0||a===0)return h?{}:{y:u};(p?i.layout:w)==="column-major"&&([e,a]=[a,e],o=o==="no-transpose"?"transpose":"no-transpose");let g=o==="no-transpose",v=g?a:e,_=g?e:a;if(s<a)throw new Error("lda must be >= n.");if(!p&&i.length<(e-1)*s+a)throw new Error("A does not have enough elements for the given m, n, and lda.");if(l.length<(v-1)*n+1)throw new Error("x does not have enough elements for the given dimensions and incx.");if(u.length<(_-1)*m+1)throw new Error("y does not have enough elements for the given dimensions and incy.");if(t===0&&d===1)return h?{}:{y:u};let x=t===0,B=["f64/dekker","f64/utils/add","f64/utils/multiply"],k=["f64/utils/batch"],A=g?"dgemv_n":"dgemv_t",I=g?"dgemv_n_main":"dgemv_t_main",S=x?null:await N(r,[...B,...k,A],I),D=g?1:Math.ceil(e/64),L=!x&&D>1?await N(r,[...B,"reduce_partials_f64"],"reduce_partials_f64"):null,{hi:G,lo:j}=q(new Float64Array([t])),{hi:M,lo:O}=q(new Float64Array([d])),T=null,F=null,J=null,W=null,C=null,H=null,P=null,rr=null,ar=null,er=null,tr=null,sr=null;try{if(!x){if(p)T=i._buf,F=i._loBuf;else{let vr=q(i);T=y(r,vr.hi,"dgemv-AHi",!1),F=y(r,vr.lo,"dgemv-ALo",!1)}if(c)J=l._buf,W=l._loBuf;else{let vr=q(l);J=y(r,vr.hi,"dgemv-xHi",!1),W=y(r,vr.lo,"dgemv-xLo",!1)}}if(h)C=u._buf,H=u._loBuf;else{let vr=q(u);C=y(r,vr.hi,"dgemv-yHi",!0),H=y(r,vr.lo,"dgemv-yLo",!0)}let lr=[{value:e,type:"u32"},{value:a,type:"u32"},{value:G[0],type:"f32"},{value:j[0],type:"f32"},{value:M[0],type:"f32"},{value:O[0],type:"f32"},{value:n,type:"u32"},{value:m,type:"u32"},{value:s,type:"u32"}],ur;x?(sr=await bt(r,C,H,_,m,M[0],O[0],"dgemv-scale"),ur=[sr.pass]):g?(P=R(r,lr,"dgemv-params"),ur=[{pipeline:S,bindGroup:E(r,S.getBindGroupLayout(0),[T,F,J,W,C,H,P]),workgroups:Math.min(e,r.limits.maxComputeWorkgroupsPerDimension)}]):(D>1&&(rr=U(r,D*a*4,"dgemv-partialsHi"),ar=U(r,D*a*4,"dgemv-partialsLo"),er=R(r,[{value:a,type:"u32"},{value:D,type:"u32"},{value:m,type:"u32"},{value:G[0],type:"f32"},{value:j[0],type:"f32"},{value:M[0],type:"f32"},{value:O[0],type:"f32"}],"dgemv-reduce-params")),P=R(r,[...lr,{value:64,type:"u32"},{value:D>1?0:1,type:"u32"}],"dgemv-t-params"),ur=[{pipeline:S,bindGroup:E(r,S.getBindGroupLayout(0),[T,F,J,W,rr??C,ar??H,P]),workgroups:{x:or(r,Math.ceil(a/64),"dgemv","x"),y:or(r,D,"dgemv","y")}}],D>1&&ur.push({pipeline:L,bindGroup:E(r,L.getBindGroupLayout(0),[rr,ar,C,H,er]),workgroups:Math.min(Math.ceil(a/64),r.limits.maxComputeWorkgroupsPerDimension)}));let{commandEncoder:z,ts:fr}=Ir(r,ur);tr=h?null:gr(r,z,C,H),X(r,z);let ir=await Z(fr);if(h)return ir!==void 0?{gpuTimeMs:ir}:{};let{hi:dr,lo:yr}=await br(tr);tr=null;let _r=Lr(dr,yr,u);return ir!==void 0?{y:_r,gpuTimeMs:ir}:{y:_r}}finally{!p&&T&&f(T),!p&&F&&f(F),!c&&J&&f(J),!c&&W&&f(W),!h&&C&&f(C),!h&&H&&f(H),P&&f(P),rr&&f(rr),ar&&f(ar),er&&f(er),tr&&f(tr),sr&&f(...sr.buffers)}}var pl=256;async function ss(r,o,e,a,t,i,s,l,n,d,u,m="row-major"){let w=s instanceof V,p=d instanceof V,c=t instanceof Q;if($(r),Y(r,"dsymv",{A:t,x:s,y:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(m!=="row-major"&&m!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(l)||!Number.isInteger(u)||!Number.isInteger(i))throw new Error("n, incx, incy, and lda must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(typeof n!="number")throw new Error("beta must be a number.");if(Number.isNaN(n))throw new Error("beta must not be NaN.");if(!Number.isFinite(n))throw new Error("beta must be finite.");if(l<=0||u<=0)throw new Error("incx and incy must be positive.");if(i<e)throw new Error("lda must be >= n.");if(!c&&!(t instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(c&&t.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!w&&!(s instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!p&&!(d instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(w&&s.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(p&&d.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(w!==p)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(w&&!c)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(c&&!w)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(w&&s._buf===d._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(c&&p&&t._buf===d._buf)throw new Error("A and y must not reference the same GPU buffer.");if(c&&i!==t.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(c&&(t.rows<e||t.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return p?{}:{y:d};if(!c&&t.length<(e-1)*i+e)throw new Error("A does not have enough elements for the given n and lda.");if(s.length<(e-1)*l+1)throw new Error("x does not have enough elements for the given n and incx.");if(d.length<(e-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");let b=(c?t.layout:m)==="column-major"?o==="upper":o==="lower";if(a===0&&n===1)return p?{}:{y:d};let g=a===0,v=["f64/dekker","f64/utils/add","f64/utils/multiply"],_=e>=pl,x=g?null:_?await N(r,[...v,"f64/utils/batch","dsymv_tile"],"dsymv_tile_main"):await N(r,[...v,"dsymv"],"dsymv_main"),B=!g&&_?await N(r,[...v,"reduce_partials_f64"],"reduce_partials_f64"):null,k=Math.ceil(e/32),{hi:A,lo:I}=q(new Float64Array([a])),{hi:S,lo:D}=q(new Float64Array([n])),L=null,G=null,j=null,M=null,O=null,T=null,F=null,J=null,W=null,C=null,H=null,P=null;try{if(!g){if(c)L=t._buf,G=t._loBuf;else{let z=q(t);L=y(r,z.hi,"dsymv-AHi",!1),G=y(r,z.lo,"dsymv-ALo",!1)}if(w)j=s._buf,M=s._loBuf;else{let z=q(s);j=y(r,z.hi,"dsymv-xHi",!1),M=y(r,z.lo,"dsymv-xLo",!1)}}if(p)O=d._buf,T=d._loBuf;else{let z=q(d);O=y(r,z.hi,"dsymv-yHi",!0),T=y(r,z.lo,"dsymv-yLo",!0)}let rr;if(g)P=await bt(r,O,T,e,u,S[0],D[0],"dsymv-scale"),rr=[P.pass];else if(!_)F=R(r,[{value:e,type:"u32"},{value:A[0],type:"f32"},{value:I[0],type:"f32"},{value:S[0],type:"f32"},{value:D[0],type:"f32"},{value:l,type:"u32"},{value:u,type:"u32"},{value:i,type:"u32"},{value:b?0:1,type:"u32"}],"dsymv-params"),rr=[{pipeline:x,bindGroup:E(r,x.getBindGroupLayout(0),[L,G,j,M,O,T,F]),workgroups:e}];else{J=U(r,k*e*4,"dsymv-partialsHi"),W=U(r,k*e*4,"dsymv-partialsLo"),F=R(r,[{value:e,type:"u32"},{value:i,type:"u32"},{value:b?0:1,type:"u32"},{value:k,type:"u32"},{value:l,type:"u32"}],"dsymv-tile-params"),C=R(r,[{value:e,type:"u32"},{value:k,type:"u32"},{value:u,type:"u32"},{value:A[0],type:"f32"},{value:I[0],type:"f32"},{value:S[0],type:"f32"},{value:D[0],type:"f32"}],"dsymv-reduce-params");let z=k*(k+1)/2,fr=r.limits.maxComputeWorkgroupsPerDimension,ir=Math.min(z,fr),dr=or(r,Math.ceil(z/ir),"dsymv","y");rr=[{pipeline:x,bindGroup:E(r,x.getBindGroupLayout(0),[L,G,j,M,J,W,F]),workgroups:{x:ir,y:dr}},{pipeline:B,bindGroup:E(r,B.getBindGroupLayout(0),[J,W,O,T,C]),workgroups:Math.min(Math.ceil(e/64),fr)}]}let{commandEncoder:ar,ts:er}=Ir(r,rr);H=p?null:gr(r,ar,O,T),X(r,ar);let tr=await Z(er);if(p)return tr!==void 0?{gpuTimeMs:tr}:{};let{hi:sr,lo:lr}=await br(H);H=null;let ur=Lr(sr,lr,d);return tr!==void 0?{y:ur,gpuTimeMs:tr}:{y:ur}}finally{!c&&L&&f(L),!c&&G&&f(G),!w&&j&&f(j),!w&&M&&f(M),!p&&O&&f(O),!p&&T&&f(T),F&&f(F),J&&f(J),W&&f(W),C&&f(C),H&&f(H),P&&f(...P.buffers)}}var cl=512;async function ns(r,o,e,a,t,i,s,l,n,d,u,m="row-major"){let w=l instanceof V,p=d instanceof V,c=i instanceof Q,h=a==="unit";if($(r),Y(r,"dtrmv",{A:i,x:l,y:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!h&&a!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(m!=="row-major"&&m!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(u)||!Number.isInteger(s))throw new Error("n, incx, incy, and lda must be integers.");if(n<=0||u<=0)throw new Error("incx and incy must be positive.");if(s<t)throw new Error("lda must be >= n.");if(!c&&!(i instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(c&&i.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!w&&!(l instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(!p&&!(d instanceof Float64Array))throw new Error("y must be a Float64Array or GpuVector.");if(w&&l.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(p&&d.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(w!==p)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(w&&l._buf===d._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(w&&!c)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(c&&!w)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(c&&p&&i._buf===d._buf)throw new Error("A and y must not reference the same GPU buffer.");if(c&&s!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(c&&(i.rows<t||i.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return p?{}:{y:d};if(!c&&i.length<(t-1)*s+t)throw new Error("A does not have enough elements for the given n and lda.");if(l.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");if(d.length<(t-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");let g=(c?i.layout:m)==="column-major",v=g?o==="upper":o==="lower",_=g?e==="transpose":e==="no-transpose",x=["f64/dekker","f64/utils/add","f64/utils/multiply"],B=!_&&t>=cl,k=B?Math.ceil(t/64):1,A=await N(r,[...x,B?"dtrmv_t":"dtrmv"],B?"dtrmv_t_main":"dtrmv_main"),I=k>1?await N(r,[...x,"reduce_partials_f64"],"reduce_partials_f64"):null,S=null,D=null,L=null,G=null,j=null,M=null,O=null,T=null,F=null,J=null,W=null,C=null,H=null;try{if(c)S=i._buf,D=i._loBuf;else{let ir=q(i);S=y(r,ir.hi,"dtrmv-AHi",!1),D=y(r,ir.lo,"dtrmv-ALo",!1)}if(w)L=l._buf,G=l._loBuf;else{let ir=q(l);L=y(r,ir.hi,"dtrmv-xHi",!1),G=y(r,ir.lo,"dtrmv-xLo",!1)}if(p)j=d._buf,M=d._loBuf;else{let ir=q(d);j=y(r,ir.hi,"dtrmv-yHi",!0),M=y(r,ir.lo,"dtrmv-yLo",!0)}Te(n,t)&&(W=await Zr(r,L,t,n,"dtrmv-xHi-packed"),C=await Zr(r,G,t,n,"dtrmv-xLo-packed"));let P=W?W.buffer:L,rr=C?C.buffer:G,ar=W?1:n,er;B?(k>1&&(T=U(r,k*t*4,"dtrmv-partialsHi"),F=U(r,k*t*4,"dtrmv-partialsLo"),J=R(r,[{value:t,type:"u32"},{value:k,type:"u32"},{value:u,type:"u32"},{value:1,type:"f32"},{value:0,type:"f32"},{value:0,type:"f32"},{value:0,type:"f32"}],"dtrmv-reduce-params")),O=R(r,[{value:t,type:"u32"},{value:ar,type:"u32"},{value:u,type:"u32"},{value:s,type:"u32"},{value:v?0:1,type:"u32"},{value:h?1:0,type:"u32"},{value:64,type:"u32"},{value:k>1?0:1,type:"u32"}],"dtrmv-t-params"),er=[{pipeline:A,bindGroup:E(r,A.getBindGroupLayout(0),[S,D,P,rr,T??j,F??M,O]),workgroups:{x:or(r,Math.ceil(t/64),"dtrmv","x"),y:or(r,k,"dtrmv","y")}}],k>1&&er.push({pipeline:I,bindGroup:E(r,I.getBindGroupLayout(0),[T,F,j,M,J]),workgroups:Math.min(Math.ceil(t/64),r.limits.maxComputeWorkgroupsPerDimension)})):(O=R(r,[{value:t,type:"u32"},{value:ar,type:"u32"},{value:u,type:"u32"},{value:s,type:"u32"},{value:_?0:1,type:"u32"},{value:v?0:1,type:"u32"},{value:h?1:0,type:"u32"}],"dtrmv-params"),er=[{pipeline:A,bindGroup:E(r,A.getBindGroupLayout(0),[S,D,P,rr,j,M,O]),workgroups:Math.min(t,r.limits.maxComputeWorkgroupsPerDimension)}]),W&&er.unshift(W.pass,C.pass);let{commandEncoder:tr,ts:sr}=Ir(r,er);H=p?null:gr(r,tr,j,M),X(r,tr);let lr=await Z(sr);if(p)return lr!==void 0?{gpuTimeMs:lr}:{};let{hi:ur,lo:z}=await br(H);H=null;let fr=Lr(ur,z,d);return lr!==void 0?{y:fr,gpuTimeMs:lr}:{y:fr}}finally{!c&&S&&f(S),!c&&D&&f(D),!w&&L&&f(L),!w&&G&&f(G),!p&&j&&f(j),!p&&M&&f(M),O&&f(O),T&&f(T),F&&f(F),J&&f(J);for(let P of[W,C])P&&f(P.buffer,P.params);H&&f(H)}}function wl(r,o,e){let a=new ArrayBuffer(r*o),t=new DataView(a);for(let i=0;i<r;i++){let s=e(i),l=i*o;s.forEach((n,d)=>t.setUint32(l+d*4,n,!0))}return a}var hl=48,ls=2;function us(r,o,e){let a=r.createBuffer({label:e,size:o.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return r.queue.writeBuffer(a,0,o),a}async function ds(r,o,e,a,t,i,s,l,n,d="row-major"){let u=l instanceof V,m=i instanceof Q,w=a==="unit";if($(r),Y(r,"dtrsv",{A:i,x:l}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!w&&a!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(d!=="row-major"&&d!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(n)||!Number.isInteger(s))throw new Error("n, incx, and lda must be integers.");if(n<=0)throw new Error("incx must be positive.");if(s<t)throw new Error("lda must be >= n.");if(!m&&!(i instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(m&&i.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(!u&&!(l instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(u&&l.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(u&&!m)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(m&&!u)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(m&&u&&i._buf===l._buf)throw new Error("A and x must not reference the same GPU buffer.");if(m&&s!==i.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(m&&(i.rows<t||i.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return u?{}:{x:l};if(!m&&i.length<(t-1)*s+t)throw new Error("A does not have enough elements for the given n and lda.");if(l.length<(t-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");let c=(m?i.layout:d)==="column-major",h=c?o==="upper":o==="lower",b=c?e==="transpose":e==="no-transpose",g=["f64/dekker","f64/utils/add","f64/utils/multiply","f64/utils/divide"],v=await N(r,[...g,"dtrsv_small"],"dtrsv_small_main"),_=await N(r,[...g,"f64/utils/batch","dtrsv_step"],"dtrsv_step_main"),x=b===h,B=[];for(let sr=0;sr<t;sr+=64)B.push(sr);x||B.reverse();let k=B.length,A=r.limits.minUniformBufferOffsetAlignment,I=k>ls&&!u&&($e(l,t,n)||Ye(i,t,s,h,w)),S=k<=ls||I,D=S?null:await N(r,"scatter_strided"),L=b?s:1,G=b?1:s,j=sr=>wl(k,A,lr=>{let ur=lr*64,z=Math.min(ur+64,t),fr=x?z:0,ir=x?t-z:ur;return[n,s,b?0:1,lr,ur,z,fr,ir,sr]}),M=null,O=null,T=null,F=null,J=null,W=null,C=null,H=null,P=null,rr=null,ar=null,er=[],tr=null;try{if(m)M=i._buf,O=i._loBuf;else{let cr=q(i);M=y(r,cr.hi,"dtrsv-AHi",!1),O=y(r,cr.lo,"dtrsv-ALo",!1)}if(u)T=l._buf,F=l._loBuf;else{let cr=q(l);T=y(r,cr.hi,"dtrsv-xHi",!0),F=y(r,cr.lo,"dtrsv-xLo",!0)}C=U(r,t*4,"dtrsv-solHi"),H=U(r,t*4,"dtrsv-solLo");let{commandEncoder:sr,querySet:lr,passDescriptor:ur}=zr(r),z=sr.beginComputePass(ur),fr=(cr,Dr,Hr)=>E(r,_.getBindGroupLayout(0),[M,O,cr,Dr,T,F,C,H,{buffer:P,offset:Hr*A,size:hl}]);if(S){k>1&&(P=us(r,j(1),"dtrsv-step-params"));for(let cr of B){let Dr=cr/64,Hr=Math.min(cr+64,t),xr=Hr-cr,Nr=x?t-Hr:cr,kr=R(r,[{value:xr,type:"u32"},{value:cr*(L+G),type:"u32"},{value:L,type:"u32"},{value:G,type:"u32"},{value:cr*n,type:"u32"},{value:n,type:"u32"},{value:x?0:1,type:"u32"},{value:w?1:0,type:"u32"},{value:0,type:"u32"},{value:Nr>0?1:0,type:"u32"},{value:b?0:1,type:"u32"}],"dtrsv-solve-params");er.push(kr);let Br=Er=>({buffer:Er,offset:cr*4,size:xr*4});z.setPipeline(v),z.setBindGroup(0,E(r,v.getBindGroupLayout(0),[M,O,T,F,Br(C),Br(H),kr])),z.dispatchWorkgroups(1),Nr!==0&&(z.setPipeline(_),z.setBindGroup(0,fr(M,O,Dr)),z.dispatchWorkgroups(or(r,Math.ceil(Nr/64),"dtrsv")))}}else{J=U(r,k*64*64*4,"dtrsv-AinvHi"),W=U(r,k*64*64*4,"dtrsv-AinvLo"),P=us(r,j(0),"dtrsv-step-params"),rr=R(r,[{value:t,type:"u32"},{value:0,type:"u32"},{value:L,type:"u32"},{value:G,type:"u32"},{value:0,type:"u32"},{value:1,type:"u32"},{value:x?0:1,type:"u32"},{value:w?1:0,type:"u32"},{value:1,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"}],"dtrsv-invert-params"),ar=R(r,[{value:t,type:"u32"},{value:n,type:"u32"}],"dtrsv-scatter-params"),z.setPipeline(v),z.setBindGroup(0,E(r,v.getBindGroupLayout(0),[M,O,J,W,C,H,rr])),z.dispatchWorkgroups(64/4,or(r,k,"dtrsv","y")),z.setPipeline(_);for(let cr of B){let Dr=cr/64,Hr=Math.min(cr+64,t),xr=x?t-Hr:cr;z.setBindGroup(0,fr(J,W,Dr)),z.dispatchWorkgroups(or(r,Math.max(1,Math.ceil(xr/64)),"dtrsv"))}z.setPipeline(D);for(let[cr,Dr]of[[C,T],[H,F]])z.setBindGroup(0,E(r,D.getBindGroupLayout(0),[cr,Dr,ar])),z.dispatchWorkgroups(Math.min(Math.ceil(t/64),r.limits.maxComputeWorkgroupsPerDimension))}z.end();let ir=qr(r,sr,lr);tr=u?null:gr(r,sr,T,F),X(r,sr);let dr=await Z(ir);if(u)return dr!==void 0?{gpuTimeMs:dr}:{};let{hi:yr,lo:_r}=await br(tr);tr=null;let vr=Lr(yr,_r,l);return dr!==void 0?{x:vr,gpuTimeMs:dr}:{x:vr}}finally{!m&&M&&f(M),!m&&O&&f(O),!u&&T&&f(T),!u&&F&&f(F),J&&f(J),W&&f(W),C&&f(C),H&&f(H),P&&f(P),rr&&f(rr),ar&&f(ar),f(er),tr&&f(tr)}}async function fs(r,o,e,a,t,i,s,l,n,d,u,m,w,p,c="row-major"){let h=l instanceof Q,b=d instanceof Q,g=w instanceof Q;if($(r),Y(r,"dgemm",{A:l,B:d,C:w}),o!=="no-transpose"&&o!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("transB must be 'no-transpose' or 'transpose'.");if(c!=="row-major"&&c!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof s!="number")throw new Error("alpha must be a number.");if(Number.isNaN(s))throw new Error("alpha must not be NaN.");if(!Number.isFinite(s))throw new Error("alpha must be finite.");if(typeof m!="number")throw new Error("beta must be a number.");if(Number.isNaN(m))throw new Error("beta must not be NaN.");if(!Number.isFinite(m))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(t)||!Number.isInteger(i)||!Number.isInteger(n)||!Number.isInteger(u)||!Number.isInteger(p))throw new Error("m, n, k, lda, ldb, and ldc must be integers.");if(!h&&!(l instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!b&&!(d instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!g&&!(w instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(h&&l.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(b&&d.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(g&&w.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((h||b)&&!g)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(g&&(!h||!b))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(a<0||t<0||i<0)throw new Error("m, n, and k must be non-negative.");if(n<=0||u<=0||p<=0)throw new Error("lda, ldb, and ldc must be positive.");if(a===0||t===0)return g?{}:{C:w};let v=h?l.layout:c,_=b?d.layout:c,x=g?w.layout:c,B=v==="column-major"?i:a,k=v==="column-major"?a:i,A=o==="no-transpose"?B:k,I=o==="no-transpose"?k:B;if(n<I)throw new Error(`lda must be >= ${v==="column-major"?"rows":"cols"} of A as stored.`);if(h){if(n!==l.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[lr,ur]=o==="no-transpose"?[a,i]:[i,a];if(l.rows<lr||l.cols<ur)throw new Error("A is too small for the given m, k, and transA.")}else if(l.length<(A-1)*n+I)throw new Error("A does not have enough elements for the given dimensions and lda.");let S=_==="column-major"?t:i,D=_==="column-major"?i:t,L=e==="no-transpose"?S:D,G=e==="no-transpose"?D:S;if(u<G)throw new Error(`ldb must be >= ${_==="column-major"?"rows":"cols"} of B as stored.`);if(b){if(u!==d.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");let[lr,ur]=e==="no-transpose"?[i,t]:[t,i];if(d.rows<lr||d.cols<ur)throw new Error("B is too small for the given n, k, and transB.")}else if(d.length<(L-1)*u+G)throw new Error("B does not have enough elements for the given dimensions and ldb.");let j=x==="column-major"?t:a,M=x==="column-major"?a:t;if(p<M)throw new Error(`ldc must be >= ${x==="column-major"?"rows":"cols"} of C as stored.`);if(g){if(p!==w.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(w.rows<a||w.cols<t)throw new Error("C is too small for the given m and n.")}else if(w.length<(j-1)*p+M)throw new Error("C does not have enough elements for the given dimensions and ldc.");if(v==="column-major"&&(o=o==="no-transpose"?"transpose":"no-transpose"),_==="column-major"&&(e=e==="no-transpose"?"transpose":"no-transpose"),x==="column-major"&&([l,d]=[d,l],[h,b]=[b,h],[n,u]=[u,n],[o,e]=[e==="no-transpose"?"transpose":"no-transpose",o==="no-transpose"?"transpose":"no-transpose"],[a,t]=[t,a]),(s===0||i===0)&&m===1)return g?{}:{C:w};let O=s===0,T=O?0:i,J=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),W=null,C=null,H=null,P=null,rr=null,ar=null,er=null,tr=null,sr=null;try{if(O&&!h)W=U(r,16,"dgemm-unread"),C=H=P=rr=W;else if(h)C=l._buf,H=l._loBuf;else{let Er=q(l);C=y(r,Er.hi,"dgemm-AHi",!1),H=y(r,Er.lo,"dgemm-ALo",!1)}if(!W)if(b)P=d._buf,rr=d._loBuf;else{let Er=q(d);P=y(r,Er.hi,"dgemm-BHi",!1),rr=y(r,Er.lo,"dgemm-BLo",!1)}if(g)ar=w._buf,er=w._loBuf;else if(m===0&&Ke(w.length,j,M,p))ar=lt(r,w.length*4,"dgemm-CHi"),er=lt(r,w.length*4,"dgemm-CLo");else{let Er=q(w);ar=y(r,Er.hi,"dgemm-CHi",!0),er=y(r,Er.lo,"dgemm-CLo",!0)}let lr=o==="no-transpose",ur=e==="no-transpose",z=!O&&lr&&Gr(C,n,a,i),fr=!O&&Gr(P,u,ur?i:t,ur?t:i),{hi:ir,lo:dr}=q(new Float64Array([s])),{hi:yr,lo:_r}=q(new Float64Array([m]));tr=R(r,[{value:a,type:"u32"},{value:t,type:"u32"},{value:T,type:"u32"},{value:ir[0],type:"f32"},{value:dr[0],type:"f32"},{value:yr[0],type:"f32"},{value:_r[0],type:"f32"},{value:n,type:"u32"},{value:u,type:"u32"},{value:p,type:"u32"},{value:o==="transpose"?1:0,type:"u32"},{value:e==="transpose"?1:0,type:"u32"},{value:z?1:0,type:"u32"},{value:fr?1:0,type:"u32"},{value:0,type:"u32"}],"dgemm-params");let vr=E(r,J.getBindGroupLayout(0),[C,Ar(r,C),H,P,Ar(r,P),rr,ar,er,tr]),cr={x:or(r,Math.ceil(t/32),"dgemm","x"),y:or(r,Math.ceil(a/32),"dgemm","y")},{commandEncoder:Dr,ts:Hr}=jr(r,J,vr,cr);sr=g?null:gr(r,Dr,ar,er),X(r,Dr);let xr=await Z(Hr);if(g)return xr!==void 0?{gpuTimeMs:xr}:{};let{hi:Nr,lo:kr}=await br(sr);sr=null;let Br=Lr(Nr,kr,w);return xr!==void 0?{C:Br,gpuTimeMs:xr}:{C:Br}}finally{W?f(W):(!h&&C&&f(C),!h&&H&&f(H),!b&&P&&f(P),!b&&rr&&f(rr)),!g&&ar&&f(ar),!g&&er&&f(er),tr&&f(tr),sr&&f(sr)}}async function ms(r,o,e,a,t,i,s,l,n,d,u,m,w,p,c,h="row-major"){let b=n instanceof Q,g=u instanceof Q,v=p instanceof Q;if($(r),Y(r,"dgemmtr",{A:n,B:u,C:p}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(a!=="no-transpose"&&a!=="transpose")throw new Error("transB must be 'no-transpose' or 'transpose'.");if(h!=="row-major"&&h!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof l!="number")throw new Error("alpha must be a number.");if(Number.isNaN(l))throw new Error("alpha must not be NaN.");if(!Number.isFinite(l))throw new Error("alpha must be finite.");if(typeof w!="number")throw new Error("beta must be a number.");if(Number.isNaN(w))throw new Error("beta must not be NaN.");if(!Number.isFinite(w))throw new Error("beta must be finite.");if(!Number.isInteger(t)||!Number.isInteger(i)||!Number.isInteger(s)||!Number.isInteger(d)||!Number.isInteger(m)||!Number.isInteger(c))throw new Error("m, n, k, lda, ldb, and ldc must be integers.");if(!b&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!g&&!(u instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!v&&!(p instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(b&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(g&&u.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(v&&p.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((b||g)&&!v)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(v&&(!b||!g))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(t<0||i<0||s<0)throw new Error("m, n, and k must be non-negative.");if(d<=0||m<=0||c<=0)throw new Error("lda, ldb, and ldc must be positive.");if(t===0||i===0)return v?{}:{C:p};let _=b?n.layout:h,x=g?u.layout:h,B=v?p.layout:h,k=_==="column-major"?s:t,A=_==="column-major"?t:s,I=e==="no-transpose"?k:A,S=e==="no-transpose"?A:k;if(d<S)throw new Error(`lda must be >= ${_==="column-major"?"rows":"cols"} of A as stored.`);if(b){if(d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[ur,z]=e==="no-transpose"?[t,s]:[s,t];if(n.rows<ur||n.cols<z)throw new Error("A is too small for the given m, k, and transA.")}else if(n.length<(I-1)*d+S)throw new Error("A does not have enough elements for the given dimensions and lda.");let D=x==="column-major"?i:s,L=x==="column-major"?s:i,G=a==="no-transpose"?D:L,j=a==="no-transpose"?L:D;if(m<j)throw new Error(`ldb must be >= ${x==="column-major"?"rows":"cols"} of B as stored.`);if(g){if(m!==u.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");let[ur,z]=a==="no-transpose"?[s,i]:[i,s];if(u.rows<ur||u.cols<z)throw new Error("B is too small for the given n, k, and transB.")}else if(u.length<(G-1)*m+j)throw new Error("B does not have enough elements for the given dimensions and ldb.");let M=B==="column-major"?i:t,O=B==="column-major"?t:i;if(c<O)throw new Error(`ldc must be >= ${B==="column-major"?"rows":"cols"} of C as stored.`);if(v){if(c!==p.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(p.rows<t||p.cols<i)throw new Error("C is too small for the given m and n.")}else if(p.length<(M-1)*c+O)throw new Error("C does not have enough elements for the given dimensions and ldc.");if(_==="column-major"&&(e=e==="no-transpose"?"transpose":"no-transpose"),x==="column-major"&&(a=a==="no-transpose"?"transpose":"no-transpose"),B==="column-major"&&([n,u]=[u,n],[b,g]=[g,b],[d,m]=[m,d],[e,a]=[a==="no-transpose"?"transpose":"no-transpose",e==="no-transpose"?"transpose":"no-transpose"],[t,i]=[i,t],o=o==="lower"?"upper":"lower"),(l===0||s===0)&&w===1)return v?{}:{C:p};let T=l===0,F=T?0:s,W=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),C=null,H=null,P=null,rr=null,ar=null,er=null,tr=null,sr=null,lr=null;try{if(T&&!b)C=U(r,16,"dgemmtr-unread"),H=P=rr=ar=C;else{if(b)H=n._buf,P=n._loBuf;else{let Rr=q(n);H=y(r,Rr.hi,"dgemmtr-AHi",!1),P=y(r,Rr.lo,"dgemmtr-ALo",!1)}if(g)rr=u._buf,ar=u._loBuf;else{let Rr=q(u);rr=y(r,Rr.hi,"dgemmtr-BHi",!1),ar=y(r,Rr.lo,"dgemmtr-BLo",!1)}}if(v)er=p._buf,tr=p._loBuf;else{let Rr=q(p);er=y(r,Rr.hi,"dgemmtr-CHi",!0),tr=y(r,Rr.lo,"dgemmtr-CLo",!0)}let ur=e==="no-transpose",z=a==="no-transpose",fr=!T&&ur&&Gr(H,d,t,s),ir=!T&&Gr(rr,m,z?s:i,z?i:s),{hi:dr,lo:yr}=q(new Float64Array([l])),{hi:_r,lo:vr}=q(new Float64Array([w]));sr=R(r,[{value:t,type:"u32"},{value:i,type:"u32"},{value:F,type:"u32"},{value:dr[0],type:"f32"},{value:yr[0],type:"f32"},{value:_r[0],type:"f32"},{value:vr[0],type:"f32"},{value:d,type:"u32"},{value:m,type:"u32"},{value:c,type:"u32"},{value:e==="transpose"?1:0,type:"u32"},{value:a==="transpose"?1:0,type:"u32"},{value:fr?1:0,type:"u32"},{value:ir?1:0,type:"u32"},{value:o==="lower"?1:2,type:"u32"}],"dgemmtr-params");let cr=E(r,W.getBindGroupLayout(0),[H,Ar(r,H),P,rr,Ar(r,rr),ar,er,tr,sr]),Dr={x:or(r,Math.ceil(i/32),"dgemmtr","x"),y:or(r,Math.ceil(t/32),"dgemmtr","y")},{commandEncoder:Hr,ts:xr}=jr(r,W,cr,Dr);lr=v?null:gr(r,Hr,er,tr),X(r,Hr);let Nr=await Z(xr);if(v)return Nr!==void 0?{gpuTimeMs:Nr}:{};let{hi:kr,lo:Br}=await br(lr);lr=null;let Er=Lr(kr,Br,p);return Nr!==void 0?{C:Er,gpuTimeMs:Nr}:{C:Er}}finally{C?f(C):(!b&&H&&f(H),!b&&P&&f(P),!g&&rr&&f(rr),!g&&ar&&f(ar)),!v&&er&&f(er),!v&&tr&&f(tr),sr&&f(sr),lr&&f(lr)}}async function ps(r,o,e,a,t,i,s,l,n,d,u,m="row-major"){let w=s instanceof Q,p=d instanceof Q;if($(r),Y(r,"dsyrk",{A:s,C:d}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(m!=="row-major"&&m!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof i!="number")throw new Error("alpha must be a number.");if(Number.isNaN(i))throw new Error("alpha must not be NaN.");if(!Number.isFinite(i))throw new Error("alpha must be finite.");if(typeof n!="number")throw new Error("beta must be a number.");if(Number.isNaN(n))throw new Error("beta must not be NaN.");if(!Number.isFinite(n))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(t)||!Number.isInteger(l)||!Number.isInteger(u))throw new Error("n, k, lda, and ldc must be integers.");if(!w&&!(s instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!p&&!(d instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(w&&s.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(p&&d.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if(w&&!p)throw new Error("C must be a GpuMatrix when A is a GpuMatrix.");if(p&&!w)throw new Error("A must be a GpuMatrix when C is a GpuMatrix.");if(a<0||t<0)throw new Error("n and k must be non-negative.");if(l<=0||u<=0)throw new Error("lda and ldc must be positive.");if(a===0)return p?{}:{C:d};let c=w?s.layout:m,h=p?d.layout:m,b=c==="column-major"?t:a,g=c==="column-major"?a:t,v=e==="no-transpose"?b:g,_=e==="no-transpose"?g:b;if(l<_)throw new Error(`lda must be >= ${c==="column-major"?"rows":"cols"} of A as stored.`);if(w){if(l!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[C,H]=e==="no-transpose"?[a,t]:[t,a];if(s.rows<C||s.cols<H)throw new Error("A is too small for the given n, k, and trans.")}else if(s.length<(v-1)*l+_)throw new Error("A does not have enough elements for the given dimensions and lda.");if(u<a)throw new Error("ldc must be >= n.");if(p){if(u!==d.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(d.rows<a||d.cols<a)throw new Error("C is too small for the given n.")}else if(d.length<(a-1)*u+a)throw new Error("C does not have enough elements for the given dimensions and ldc.");let x=e;c==="column-major"&&(x=x==="no-transpose"?"transpose":"no-transpose");let B=x==="no-transpose"?"transpose":"no-transpose",k=o;if(h==="column-major"&&([x,B]=[B==="no-transpose"?"transpose":"no-transpose",x==="no-transpose"?"transpose":"no-transpose"],k=k==="lower"?"upper":"lower"),(i===0||t===0)&&n===1)return p?{}:{C:d};let A=i===0,I=A?0:t,D=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),L=null,G=null,j=null,M=null,O=null,T=null,F=null,J=null,W=null;try{if(A)L=U(r,16,"dsyrk-unread"),G=j=M=O=L;else if(w)G=s._buf,j=s._loBuf,M=U(r,G.size,"dsyrk-BHi",GPUBufferUsage.COPY_DST),O=U(r,j.size,"dsyrk-BLo",GPUBufferUsage.COPY_DST);else{let Dr=q(s);G=y(r,Dr.hi,"dsyrk-AHi",!1),j=y(r,Dr.lo,"dsyrk-ALo",!1),M=y(r,Dr.hi,"dsyrk-BHi",!1),O=y(r,Dr.lo,"dsyrk-BLo",!1)}if(p)T=d._buf,F=d._loBuf;else{let Dr=q(d);T=y(r,Dr.hi,"dsyrk-CHi",!0),F=y(r,Dr.lo,"dsyrk-CLo",!0)}let C=x==="no-transpose",H=B==="no-transpose",P=!A&&C&&Gr(G,l,a,t),rr=!A&&Gr(M,l,H?t:a,H?a:t),{hi:ar,lo:er}=q(new Float64Array([i])),{hi:tr,lo:sr}=q(new Float64Array([n]));J=R(r,[{value:a,type:"u32"},{value:a,type:"u32"},{value:I,type:"u32"},{value:ar[0],type:"f32"},{value:er[0],type:"f32"},{value:tr[0],type:"f32"},{value:sr[0],type:"f32"},{value:l,type:"u32"},{value:l,type:"u32"},{value:u,type:"u32"},{value:x==="transpose"?1:0,type:"u32"},{value:B==="transpose"?1:0,type:"u32"},{value:P?1:0,type:"u32"},{value:rr?1:0,type:"u32"},{value:k==="lower"?1:2,type:"u32"}],"dsyrk-params");let lr=E(r,D.getBindGroupLayout(0),[G,Ar(r,G),j,M,Ar(r,M),O,T,F,J]),ur={x:or(r,Math.ceil(a/32),"dsyrk","x"),y:or(r,Math.ceil(a/32),"dsyrk","y")},{commandEncoder:z,querySet:fr,passDescriptor:ir}=zr(r);w&&!L&&(z.copyBufferToBuffer(G,0,M,0,G.size),z.copyBufferToBuffer(j,0,O,0,j.size)),Vr(z,D,lr,ur,ir);let dr=qr(r,z,fr);W=p?null:gr(r,z,T,F),X(r,z);let yr=await Z(dr);if(p)return yr!==void 0?{gpuTimeMs:yr}:{};let{hi:_r,lo:vr}=await br(W);W=null;let cr=Lr(_r,vr,d);return yr!==void 0?{C:cr,gpuTimeMs:yr}:{C:cr}}finally{L?f(L):(!w&&G&&f(G),!w&&j&&f(j),M&&f(M),O&&f(O)),!p&&T&&f(T),!p&&F&&f(F),J&&f(J),W&&f(W)}}async function cs(r,o,e,a,t,i,s,l,n,d,u,m,w,p="row-major"){let c=s instanceof Q,h=n instanceof Q,b=m instanceof Q;if($(r),Y(r,"dsyr2k",{A:s,B:n,C:m}),o!=="lower"&&o!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(e!=="no-transpose"&&e!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(p!=="row-major"&&p!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof i!="number")throw new Error("alpha must be a number.");if(Number.isNaN(i))throw new Error("alpha must not be NaN.");if(!Number.isFinite(i))throw new Error("alpha must be finite.");if(typeof u!="number")throw new Error("beta must be a number.");if(Number.isNaN(u))throw new Error("beta must not be NaN.");if(!Number.isFinite(u))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(t)||!Number.isInteger(l)||!Number.isInteger(d)||!Number.isInteger(w))throw new Error("n, k, lda, ldb, and ldc must be integers.");if(!c&&!(s instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!h&&!(n instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!b&&!(m instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(c&&s.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(h&&n.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(b&&m.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((c||h)&&!b)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(b&&(!c||!h))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(a<0||t<0)throw new Error("n and k must be non-negative.");if(l<=0||d<=0||w<=0)throw new Error("lda, ldb, and ldc must be positive.");if(a===0)return b?{}:{C:m};let g=c?s.layout:p,v=h?n.layout:p,_=b?m.layout:p,x=g==="column-major"?t:a,B=g==="column-major"?a:t,k=e==="no-transpose"?x:B,A=e==="no-transpose"?B:x;if(l<A)throw new Error(`lda must be >= ${g==="column-major"?"rows":"cols"} of A as stored.`);if(c){if(l!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");let[ir,dr]=e==="no-transpose"?[a,t]:[t,a];if(s.rows<ir||s.cols<dr)throw new Error("A is too small for the given n, k, and trans.")}else if(s.length<(k-1)*l+A)throw new Error("A does not have enough elements for the given dimensions and lda.");let I=v==="column-major"?t:a,S=v==="column-major"?a:t,D=e==="no-transpose"?I:S,L=e==="no-transpose"?S:I;if(d<L)throw new Error(`ldb must be >= ${v==="column-major"?"rows":"cols"} of B as stored.`);if(h){if(d!==n.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");let[ir,dr]=e==="no-transpose"?[a,t]:[t,a];if(n.rows<ir||n.cols<dr)throw new Error("B is too small for the given n, k, and trans.")}else if(n.length<(D-1)*d+L)throw new Error("B does not have enough elements for the given dimensions and ldb.");if(w<a)throw new Error("ldc must be >= n.");if(b){if(w!==m.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(m.rows<a||m.cols<a)throw new Error("C is too small for the given n.")}else if(m.length<(a-1)*w+a)throw new Error("C does not have enough elements for the given dimensions and ldc.");let G=ir=>ir==="no-transpose"?"transpose":"no-transpose",j=g==="column-major"?G(e):e,M=v==="column-major"?G(e):e,O=_==="column-major"?o==="lower"?"upper":"lower":o;function T(ir,dr,yr,_r){let vr=ir,cr=G(yr);return _!=="column-major"?{transX:vr,X:dr,transY:cr,Y:_r}:{transX:G(cr),X:_r,transY:G(vr),Y:dr}}if((i===0||t===0)&&u===1)return b?{}:{C:m};let F=i===0,J=F?0:t,C=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),H={x:or(r,Math.ceil(a/32),"dsyr2k","x"),y:or(r,Math.ceil(a/32),"dsyr2k","y")},P=null,rr=null,ar=null,er=null,tr=null,sr=null,lr=null,ur=null,z=null,fr=null;try{if(F&&!c)lr=U(r,16,"dsyr2k-unread"),P=rr=ar=er=lr;else{if(c)P=s._buf,rr=s._loBuf;else{let Tr=q(s);P=y(r,Tr.hi,"dsyr2k-AHi",!1),rr=y(r,Tr.lo,"dsyr2k-ALo",!1)}if(h)ar=n._buf,er=n._loBuf;else{let Tr=q(n);ar=y(r,Tr.hi,"dsyr2k-BHi",!1),er=y(r,Tr.lo,"dsyr2k-BLo",!1)}}if(b)tr=m._buf,sr=m._loBuf;else{let Tr=q(m);tr=y(r,Tr.hi,"dsyr2k-CHi",!0),sr=y(r,Tr.lo,"dsyr2k-CLo",!0)}let ir={hi:P,lo:rr,ld:l},dr={hi:ar,lo:er,ld:d},yr=T(j,ir,M,dr),_r=T(M,dr,j,ir),{hi:vr,lo:cr}=q(new Float64Array([i])),Dr=(Tr,Se,ge)=>{let Sr=Tr.transX==="no-transpose",Kr=Tr.transY==="no-transpose",be=!F&&Sr&&Gr(Tr.X.hi,Tr.X.ld,a,t),$r=!F&&Gr(Tr.Y.hi,Tr.Y.ld,Kr?t:a,Kr?a:t),{hi:se,lo:Jr}=q(new Float64Array([Se]));return R(r,[{value:a,type:"u32"},{value:a,type:"u32"},{value:J,type:"u32"},{value:vr[0],type:"f32"},{value:cr[0],type:"f32"},{value:se[0],type:"f32"},{value:Jr[0],type:"f32"},{value:Tr.X.ld,type:"u32"},{value:Tr.Y.ld,type:"u32"},{value:w,type:"u32"},{value:Tr.transX==="transpose"?1:0,type:"u32"},{value:Tr.transY==="transpose"?1:0,type:"u32"},{value:be?1:0,type:"u32"},{value:$r?1:0,type:"u32"},{value:O==="lower"?1:2,type:"u32"}],ge)};ur=Dr(yr,u,"dsyr2k-params1"),F||(z=Dr(_r,1,"dsyr2k-params2"));let Hr=(Tr,Se)=>E(r,C.getBindGroupLayout(0),[Tr.X.hi,Ar(r,Tr.X.hi),Tr.X.lo,Tr.Y.hi,Ar(r,Tr.Y.hi),Tr.Y.lo,tr,sr,Se]),xr=Hr(yr,ur),Nr=F?null:Hr(_r,z),{commandEncoder:kr,querySet:Br}=zr(r),Er=Br?{timestampWrites:{querySet:Br,beginningOfPassWriteIndex:0,...F&&{endOfPassWriteIndex:1}}}:void 0,Rr=Br?{timestampWrites:{querySet:Br,endOfPassWriteIndex:1}}:void 0;Vr(kr,C,xr,H,Er),F||Vr(kr,C,Nr,H,Rr);let te=qr(r,kr,Br);fr=b?null:gr(r,kr,tr,sr),X(r,kr);let ue=await Z(te);if(b)return ue!==void 0?{gpuTimeMs:ue}:{};let{hi:ie,lo:Ae}=await br(fr);fr=null;let ke=Lr(ie,Ae,m);return ue!==void 0?{C:ke,gpuTimeMs:ue}:{C:ke}}finally{lr?f(lr):(!c&&P&&f(P),!c&&rr&&f(rr),!h&&ar&&f(ar),!h&&er&&f(er)),!b&&tr&&f(tr),!b&&sr&&f(sr),ur&&f(ur),z&&f(z),fr&&f(fr)}}async function ws(r,o,e,a,t,i,s,l,n,d,u,m,w,p="row-major"){let c=s instanceof Q,h=n instanceof Q,b=m instanceof Q;if($(r),Y(r,"dsymm",{A:s,B:n,C:m}),o!=="left"&&o!=="right")throw new Error("side must be 'left' or 'right'.");if(e!=="lower"&&e!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(p!=="row-major"&&p!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof i!="number")throw new Error("alpha must be a number.");if(Number.isNaN(i))throw new Error("alpha must not be NaN.");if(!Number.isFinite(i))throw new Error("alpha must be finite.");if(typeof u!="number")throw new Error("beta must be a number.");if(Number.isNaN(u))throw new Error("beta must not be NaN.");if(!Number.isFinite(u))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(t)||!Number.isInteger(l)||!Number.isInteger(d)||!Number.isInteger(w))throw new Error("m, n, lda, ldb, and ldc must be integers.");if(!c&&!(s instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!h&&!(n instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(!b&&!(m instanceof Float64Array))throw new Error("C must be a Float64Array or GpuMatrix.");if(c&&s.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(h&&n.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(b&&m.dtype!==Float64Array)throw new Error("C must be a Float64Array-backed GpuMatrix.");if((c||h)&&!b)throw new Error("C must be a GpuMatrix when A or B is a GpuMatrix.");if(b&&(!c||!h))throw new Error("A and B must be GpuMatrix when C is a GpuMatrix.");if(a<0||t<0)throw new Error("m and n must be non-negative.");if(a===0||t===0)return b?{}:{C:m};let g=c?s.layout:p,v=h?n.layout:p,_=b?m.layout:p,x=o==="left"?a:t;if(l<x)throw new Error("lda must be >= "+(o==="left"?"m":"n")+".");if(c){if(l!==s.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(s.rows<x||s.cols<x)throw new Error("A is too small for the given m/n and side.")}else if(s.length<(x-1)*l+x)throw new Error("A does not have enough elements for the given dimensions and lda.");let B=v==="column-major"?t:a,k=v==="column-major"?a:t;if(d<k)throw new Error(`ldb must be >= ${v==="column-major"?"rows":"cols"} of B as stored.`);if(h){if(d!==n.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");if(n.rows<a||n.cols<t)throw new Error("B is too small for the given m and n.")}else if(n.length<(B-1)*d+k)throw new Error("B does not have enough elements for the given dimensions and ldb.");let A=_==="column-major"?t:a,I=_==="column-major"?a:t;if(w<I)throw new Error(`ldc must be >= ${_==="column-major"?"rows":"cols"} of C as stored.`);if(b){if(w!==m.lda)throw new Error("ldc must match C.lda when C is a GpuMatrix.");if(m.rows<a||m.cols<t)throw new Error("C is too small for the given m and n.")}else if(m.length<(A-1)*w+I)throw new Error("C does not have enough elements for the given dimensions and ldc.");if(i===0&&u===1)return b?{}:{C:m};let S=i===0,D=g==="column-major"?e==="lower"?"upper":"lower":e,L=v==="column-major"?"transpose":"no-transpose",G="no-transpose",j=a,M=t,O=x,T=o==="left"?G:L,F=o==="left"?L:G,J=Dr=>Dr==="no-transpose"?"transpose":"no-transpose",W=o==="right";_==="column-major"&&([T,F]=[J(F),J(T)],W=!W,[j,M]=[M,j]);let H=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),P=await N(r,"symmetrize"),rr={x:or(r,Math.ceil(M/32),"dsymm","x"),y:or(r,Math.ceil(j/32),"dsymm","y")},ar={x:Math.ceil(x/8),y:Math.ceil(x/8)},er=x,tr=null,sr=null,lr=null,ur=null,z=null,fr=null,ir=null,dr=null,yr=null,_r=null,vr=null,cr=null;try{if(S)ir=U(r,16,"dsymm-unread");else{if(c)tr=s._buf,sr=s._loBuf;else{let de=q(s);tr=y(r,de.hi,"dsymm-AHi",!1),sr=y(r,de.lo,"dsymm-ALo",!1)}if(h)lr=n._buf,ur=n._loBuf;else{let de=q(n);lr=y(r,de.hi,"dsymm-BHi",!1),ur=y(r,de.lo,"dsymm-BLo",!1)}}if(b)z=m._buf,fr=m._loBuf;else{let de=q(m);z=y(r,de.hi,"dsymm-CHi",!0),fr=y(r,de.lo,"dsymm-CLo",!0)}let Dr=null,Hr=null;if(!S){dr=U(r,x*er*4,"dsymm-AdenseHi"),yr=U(r,x*er*4,"dsymm-AdenseLo"),_r=R(r,[{value:x,type:"u32"},{value:l,type:"u32"},{value:er,type:"u32"},{value:D==="upper"?1:0,type:"u32"}],"dsymm-sym-params");let de=P.getBindGroupLayout(0);Dr=E(r,de,[tr,dr,_r]),Hr=E(r,de,[sr,yr,_r])}let xr={hi:dr,lo:yr,ld:er},Nr={hi:lr,lo:ur,ld:d},kr={hi:ir,lo:ir,ld:4},Br=S?kr:W?Nr:xr,Er=S?kr:W?xr:Nr,Rr=T==="no-transpose",te=F==="no-transpose",ue=!S&&Rr&&Gr(Br.hi,Br.ld,j,O),ie=!S&&Gr(Er.hi,Er.ld,te?O:M,te?M:O),{hi:Ae,lo:ke}=q(new Float64Array([i])),{hi:Tr,lo:Se}=q(new Float64Array([u]));vr=R(r,[{value:j,type:"u32"},{value:M,type:"u32"},{value:S?0:O,type:"u32"},{value:Ae[0],type:"f32"},{value:ke[0],type:"f32"},{value:Tr[0],type:"f32"},{value:Se[0],type:"f32"},{value:Br.ld,type:"u32"},{value:Er.ld,type:"u32"},{value:w,type:"u32"},{value:T==="transpose"?1:0,type:"u32"},{value:F==="transpose"?1:0,type:"u32"},{value:ue?1:0,type:"u32"},{value:ie?1:0,type:"u32"},{value:0,type:"u32"}],"dsymm-gemm-params");let ge=E(r,H.getBindGroupLayout(0),[Br.hi,Ar(r,Br.hi),Br.lo,Er.hi,Ar(r,Er.hi),Er.lo,z,fr,vr]),{commandEncoder:Sr,querySet:Kr}=zr(r),be=Kr?{timestampWrites:{querySet:Kr,beginningOfPassWriteIndex:0}}:void 0,$r=Kr?{timestampWrites:{querySet:Kr,endOfPassWriteIndex:1,...S&&{beginningOfPassWriteIndex:0}}}:void 0;S||(Vr(Sr,P,Dr,ar,be),Vr(Sr,P,Hr,ar)),Vr(Sr,H,ge,rr,$r);let se=qr(r,Sr,Kr);cr=b?null:gr(r,Sr,z,fr),X(r,Sr);let Jr=await Z(se);if(b)return Jr!==void 0?{gpuTimeMs:Jr}:{};let{hi:Be,lo:_e}=await br(cr);cr=null;let Qr=Lr(Be,_e,m);return Jr!==void 0?{C:Qr,gpuTimeMs:Jr}:{C:Qr}}finally{ir&&f(ir),!c&&tr&&f(tr),!c&&sr&&f(sr),!h&&lr&&f(lr),!h&&ur&&f(ur),!b&&z&&f(z),!b&&fr&&f(fr),dr&&f(dr),yr&&f(yr),_r&&f(_r),vr&&f(vr),cr&&f(cr)}}async function hs(r,o,e,a,t,i,s,l,n,d,u,m,w="row-major"){let p=n instanceof Q,c=u instanceof Q,h=t==="unit";if($(r),Y(r,"dtrmm",{A:n,B:u}),o!=="left"&&o!=="right")throw new Error("side must be 'left' or 'right'.");if(e!=="lower"&&e!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(a!=="no-transpose"&&a!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(!h&&t!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(w!=="row-major"&&w!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof l!="number")throw new Error("alpha must be a number.");if(Number.isNaN(l))throw new Error("alpha must not be NaN.");if(!Number.isFinite(l))throw new Error("alpha must be finite.");if(!Number.isInteger(i)||!Number.isInteger(s)||!Number.isInteger(d)||!Number.isInteger(m))throw new Error("m, n, lda, and ldb must be integers.");if(!p&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!c&&!(u instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(p&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(c&&u.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(p!==c)throw new Error("A and B must both be GpuMatrix or both be Float64Array.");if(i<0||s<0)throw new Error("m and n must be non-negative.");if(i===0||s===0)return c?{}:{B:u};let b=p?n.layout:w,g=c?u.layout:w,v=o==="left"?i:s;if(d<v)throw new Error("lda must be >= "+(o==="left"?"m":"n")+".");if(p){if(d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(n.rows<v||n.cols<v)throw new Error("A is too small for the given m/n and side.")}else if(n.length<(v-1)*d+v)throw new Error("A does not have enough elements for the given dimensions and lda.");let _=g==="column-major"?s:i,x=g==="column-major"?i:s;if(m<x)throw new Error(`ldb must be >= ${g==="column-major"?"rows":"cols"} of B as stored.`);if(c){if(m!==u.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");if(u.rows<i||u.cols<s)throw new Error("B is too small for the given m and n.")}else if(u.length<(_-1)*m+x)throw new Error("B does not have enough elements for the given dimensions and ldb.");let B=b==="column-major"?e==="lower"?"upper":"lower":e,k=b==="column-major"?a==="no-transpose"?"transpose":"no-transpose":a,A=g==="column-major"?"transpose":"no-transpose",I="no-transpose",S=i,D=s,L=v,G=o==="left"?I:A,j=o==="left"?A:I,M=cr=>cr==="no-transpose"?"transpose":"no-transpose",O=o==="right";g==="column-major"&&([G,j]=[M(j),M(G)],O=!O,[S,D]=[D,S]);let T=l===0,J=await N(r,[...["f64/dekker","f64/utils/add","f64/utils/multiply"],"f64/utils/batch","dgemm_small"],"main"),W=await N(r,"triangularize"),C={x:or(r,Math.ceil(D/32),"dtrmm","x"),y:or(r,Math.ceil(S/32),"dtrmm","y")},H={x:Math.ceil(v/8),y:Math.ceil(v/8)},P=v,rr=null,ar=null,er=null,tr=null,sr=null,lr=null,ur=null,z=null,fr=null,ir=null,dr=null,yr=null,_r=null,vr=!1;try{if(T)rr=U(r,16,"dtrmm-unread");else if(p)ar=n._buf,er=n._loBuf;else{let Qr=q(n);ar=y(r,Qr.hi,"dtrmm-AHi",!1),er=y(r,Qr.lo,"dtrmm-ALo",!1)}if(c)tr=u._buf,sr=u._loBuf;else{let Qr=q(u);tr=y(r,Qr.hi,"dtrmm-BHi",!0),sr=y(r,Qr.lo,"dtrmm-BLo",!0)}T||(lr=U(r,v*P*4,"dtrmm-AdenseHi"),ur=U(r,v*P*4,"dtrmm-AdenseLo"));let cr=GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST;z=U(r,tr.size,"dtrmm-outHi",cr),fr=U(r,sr.size,"dtrmm-outLo",cr);let Dr=Qr=>[{value:v,type:"u32"},{value:d,type:"u32"},{value:P,type:"u32"},{value:B==="upper"?1:0,type:"u32"},{value:k==="transpose"?1:0,type:"u32"},{value:Qr,type:"u32"}],Hr=null,xr=null;if(!T){ir=R(r,Dr(h?1:0),"dtrmm-tri-hi-params"),dr=R(r,Dr(h?2:0),"dtrmm-tri-lo-params");let Qr=W.getBindGroupLayout(0);Hr=E(r,Qr,[ar,lr,ir]),xr=E(r,Qr,[er,ur,dr])}let Nr={hi:lr,lo:ur,ld:P},kr={hi:tr,lo:sr,ld:m},Br={hi:rr,lo:rr,ld:4},Er=T?Br:O?kr:Nr,Rr=T?Br:O?Nr:kr,te=G==="no-transpose",ue=j==="no-transpose",ie=!T&&te&&Gr(Er.hi,Er.ld,S,L),Ae=!T&&Gr(Rr.hi,Rr.ld,ue?L:D,ue?D:L),{hi:ke,lo:Tr}=q(new Float64Array([l]));yr=R(r,[{value:S,type:"u32"},{value:D,type:"u32"},{value:T?0:L,type:"u32"},{value:ke[0],type:"f32"},{value:Tr[0],type:"f32"},{value:0,type:"f32"},{value:0,type:"f32"},{value:Er.ld,type:"u32"},{value:Rr.ld,type:"u32"},{value:m,type:"u32"},{value:G==="transpose"?1:0,type:"u32"},{value:j==="transpose"?1:0,type:"u32"},{value:ie?1:0,type:"u32"},{value:Ae?1:0,type:"u32"},{value:0,type:"u32"}],"dtrmm-gemm-params");let Se=E(r,J.getBindGroupLayout(0),[Er.hi,Ar(r,Er.hi),Er.lo,Rr.hi,Ar(r,Rr.hi),Rr.lo,z,fr,yr]),{commandEncoder:ge,querySet:Sr}=zr(r);ge.copyBufferToBuffer(tr,0,z,0,tr.size),ge.copyBufferToBuffer(sr,0,fr,0,sr.size);let Kr=Sr?{timestampWrites:{querySet:Sr,beginningOfPassWriteIndex:0}}:void 0,be=Sr?{timestampWrites:{querySet:Sr,endOfPassWriteIndex:1,...T&&{beginningOfPassWriteIndex:0}}}:void 0;T||(Vr(ge,W,Hr,H,Kr),Vr(ge,W,xr,H)),Vr(ge,J,Se,C,be);let $r=qr(r,ge,Sr);_r=c?null:gr(r,ge,z,fr),X(r,ge);let se=await Z($r);if(c)return f(u._buf,u._loBuf),u._buf=z,u._loBuf=fr,vr=!0,se!==void 0?{gpuTimeMs:se}:{};let{hi:Jr,lo:Be}=await br(_r);_r=null;let _e=Lr(Jr,Be,u);return se!==void 0?{B:_e,gpuTimeMs:se}:{B:_e}}finally{rr&&f(rr),!p&&ar&&f(ar),!p&&er&&f(er),!c&&tr&&f(tr),!c&&sr&&f(sr),lr&&f(lr),ur&&f(ur),z&&!vr&&f(z),fr&&!vr&&f(fr),ir&&f(ir),dr&&f(dr),yr&&f(yr),_r&&f(_r)}}var yt=(r,o,e,a,t)=>({hi:r,lo:o,off:e,rs:a,cs:t}),gs=r=>({...r,rs:r.cs,cs:r.rs}),bs=(r,o,e)=>({...r,off:r.off+o*r.rs+e*r.cs});async function ys(r,o,e,a,t,i,s,l,n,d,u,m,w="row-major"){let p=n instanceof Q,c=u instanceof Q,h=t==="unit";if($(r),Y(r,"dtrsm",{A:n,B:u}),o!=="left"&&o!=="right")throw new Error("side must be 'left' or 'right'.");if(e!=="lower"&&e!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(a!=="no-transpose"&&a!=="transpose")throw new Error("transA must be 'no-transpose' or 'transpose'.");if(!h&&t!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(w!=="row-major"&&w!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof l!="number")throw new Error("alpha must be a number.");if(Number.isNaN(l))throw new Error("alpha must not be NaN.");if(!Number.isFinite(l))throw new Error("alpha must be finite.");if(!Number.isInteger(i)||!Number.isInteger(s)||!Number.isInteger(d)||!Number.isInteger(m))throw new Error("m, n, lda, and ldb must be integers.");if(!p&&!(n instanceof Float64Array))throw new Error("A must be a Float64Array or GpuMatrix.");if(!c&&!(u instanceof Float64Array))throw new Error("B must be a Float64Array or GpuMatrix.");if(p&&n.dtype!==Float64Array)throw new Error("A must be a Float64Array-backed GpuMatrix.");if(c&&u.dtype!==Float64Array)throw new Error("B must be a Float64Array-backed GpuMatrix.");if(p!==c)throw new Error("A and B must both be GpuMatrix or both be Float64Array.");if(i<0||s<0)throw new Error("m and n must be non-negative.");if(i===0||s===0)return c?{}:{B:u};let b=p?n.layout:w,g=c?u.layout:w,v=o==="left"?i:s;if(d<v)throw new Error("lda must be >= "+(o==="left"?"m":"n")+".");if(p){if(d!==n.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(n.rows<v||n.cols<v)throw new Error("A is too small for the given m/n and side.")}else if(n.length<(v-1)*d+v)throw new Error("A does not have enough elements for the given dimensions and lda.");let _=g==="column-major"?s:i,x=g==="column-major"?i:s;if(m<x)throw new Error(`ldb must be >= ${g==="column-major"?"rows":"cols"} of B as stored.`);if(c){if(m!==u.lda)throw new Error("ldb must match B.lda when B is a GpuMatrix.");if(u.rows<i||u.cols<s)throw new Error("B is too small for the given m and n.")}else if(u.length<(_-1)*m+x)throw new Error("B does not have enough elements for the given dimensions and ldb.");let B=b==="column-major"?e==="lower"?"upper":"lower":e,k=b==="column-major"?a==="no-transpose"?"transpose":"no-transpose":a,A=o==="left"?s:i,I=k==="no-transpose"==(B==="lower"),S=o==="left"?I:!I,D=[];for(let fr=0;fr<v;fr+=64)D.push(fr);S||D.reverse();let L=D.length,G=v-(Math.min(D[0]+64,v)-D[0]),j=["f64/dekker","f64/utils/add","f64/utils/multiply"],M=await N(r,[...j,"f64/utils/divide","dtrsm_small"],"main"),O=await N(r,[...j,"f64/utils/batch","dgemm_small"],"main"),T=L>1?await N(r,"block_transfer"):null,F=or(r,Math.ceil(A/4),"dtrsm"),J=null,W=null,C=null,H=null,P=null,rr=null,ar=null,er=null,tr=null,sr=null,lr=null,ur=[];function z(fr,ir){let dr=R(r,fr,ir);return ur.push(dr),dr}try{if(p)J=n._buf,W=n._loBuf;else{let Sr=q(n);J=y(r,Sr.hi,"dtrsm-AHi",!1),W=y(r,Sr.lo,"dtrsm-ALo",!1)}if(c)C=u._buf,H=u._loBuf;else{let Sr=q(u);C=y(r,Sr.hi,"dtrsm-BHi",!0),H=y(r,Sr.lo,"dtrsm-BLo",!0)}let fr=Sr=>Math.max(Sr,4)*4,ir=L>1?64*A:0;P=U(r,fr(ir),"dtrsm-XHi"),rr=U(r,fr(ir),"dtrsm-XLo"),L>1&&(ar=U(r,fr(G*64),"dtrsm-LpHi"),er=U(r,fr(G*64),"dtrsm-LpLo"),tr=U(r,fr(G*A),"dtrsm-CpHi"),sr=U(r,fr(G*A),"dtrsm-CpLo"));let dr=g==="column-major"?yt(C,H,0,1,m):yt(C,H,0,m,1),yr=o==="left"?dr:gs(dr),_r=k==="transpose"?yt(J,W,0,1,d):yt(J,W,0,d,1),vr=o==="left"?_r:gs(_r),{hi:cr,lo:Dr}=q(new Float64Array([l])),{commandEncoder:Hr,querySet:xr,passDescriptor:Nr}=zr(r),kr=Hr.beginComputePass(Nr),Br=(Sr,Kr,be,$r,se,Jr,Be,_e,Qr,de,Ee)=>{let vt=z([{value:$r,type:"u32"},{value:se,type:"u32"},{value:Jr,type:"u32"},{value:de.hi,type:"f32"},{value:de.lo,type:"f32"},{value:Ee.hi,type:"f32"},{value:Ee.lo,type:"f32"},{value:Be,type:"u32"},{value:_e,type:"u32"},{value:Qr,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:Jr>0&&Gr(Sr.hi,Be,$r,Jr)?1:0,type:"u32"},{value:Jr>0&&Gr(Kr.hi,_e,Jr,se)?1:0,type:"u32"},{value:0,type:"u32"}],"dtrsm-gemm-params");kr.setPipeline(O),kr.setBindGroup(0,E(r,O.getBindGroupLayout(0),[Sr.hi,Ar(r,Sr.hi),Sr.lo,Kr.hi,Ar(r,Kr.hi),Kr.lo,be.hi,be.lo,vt])),kr.dispatchWorkgroups(or(r,Math.ceil(se/32),"dtrsm","x"),or(r,Math.ceil($r/32),"dtrsm","y"))},Er=(Sr,Kr,be,$r,se)=>{let Jr=z([{value:be,type:"u32"},{value:A,type:"u32"},{value:Sr.off,type:"u32"},{value:Sr.rs,type:"u32"},{value:Sr.cs,type:"u32"},{value:Kr.off,type:"u32"},{value:Kr.rs,type:"u32"},{value:Kr.cs,type:"u32"},{value:S?0:1,type:"u32"},{value:h?1:0,type:"u32"},{value:$r.hi,type:"f32"},{value:$r.lo,type:"f32"},{value:se,type:"u32"}],"dtrsm-solve-params");kr.setPipeline(M),kr.setBindGroup(0,E(r,M.getBindGroupLayout(0),[J,W,C,H,P,rr,Jr])),kr.dispatchWorkgroups(F)},Rr=(Sr,Kr,be,$r,se,Jr,Be)=>{let _e=Sr.rs===1&&Sr.cs!==1,Qr=_e?Sr.cs:Sr.rs,de=z([{value:be,type:"u32"},{value:$r,type:"u32"},{value:se,type:"u32"},{value:Jr,type:"u32"},{value:Qr,type:"u32"},{value:_e?1:0,type:"u32"},{value:1,type:"u32"},{value:Be,type:"u32"}],"dtrsm-transfer-params");kr.setPipeline(T);for(let[Ee,vt]of[[Kr.hi,Sr.hi],[Kr.lo,Sr.lo]]){kr.setBindGroup(0,E(r,T.getBindGroupLayout(0),[Ee,vt,de]));let kt=ht(r,"dtrsm",$r,Jr);kr.dispatchWorkgroups(kt.x,kt.y,kt.z??1)}},te={hi:1,lo:0},ue={hi:-1,lo:0},ie={hi:cr[0],lo:Dr[0]};if(l===0){let Sr={hi:P,lo:rr};Br(Sr,Sr,{hi:C,lo:H},_,x,0,4,4,m,{hi:0,lo:0},{hi:0,lo:0})}else if(L===1)Er(vr,yr,v,ie,0);else{let Sr={hi:ar,lo:er},Kr={hi:tr,lo:sr},be={hi:P,lo:rr};D.forEach(($r,se)=>{let Jr=Math.min($r+64,v),Be=Jr-$r,_e=se===0;Er(bs(vr,$r,$r),bs(yr,$r,0),Be,_e?ie:te,A);let Qr=S?Jr:0,Ee=(S?v:$r)-Qr;Ee!==0&&(Rr(vr,Sr,Qr,Ee,$r,Be,2),Rr(yr,Kr,Qr,Ee,0,A,2),Br(Sr,be,Kr,Ee,A,Be,Be,A,A,ue,_e?ie:te),Rr(yr,Kr,Qr,Ee,0,A,0))})}kr.end();let Ae=qr(r,Hr,xr);lr=c?null:gr(r,Hr,C,H),X(r,Hr);let ke=await Z(Ae);if(c)return ke!==void 0?{gpuTimeMs:ke}:{};let{hi:Tr,lo:Se}=await br(lr);lr=null;let ge=Lr(Tr,Se,u);return ke!==void 0?{B:ge,gpuTimeMs:ke}:{B:ge}}finally{p||f(...[J,W].filter(Boolean)),c||f(...[C,H].filter(Boolean)),f(...[P,rr,ar,er,tr,sr,lr].filter(Boolean)),f(ur)}}var Ot=512,bl=3,yl=4,xs=new WeakMap;function Wt(r,o){return Math.ceil(o/64)*Math.ceil(r/64)>=36}async function xl(r){let[o,e]=await Promise.all([N(r,"sgemm_large"),N(r,"sgemm_small")]),a=Ot*Ot*4,t=U(r,a,"tiles-probe-A"),i=U(r,a,"tiles-probe-B"),s=U(r,a,"tiles-probe-C"),l=Ot,n=R(r,[{value:l,type:"u32"},{value:l,type:"u32"},{value:l,type:"u32"},{value:1,type:"f32"},{value:0,type:"f32"},{value:l,type:"u32"},{value:l,type:"u32"},{value:l,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:1,type:"u32"},{value:1,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"},{value:0,type:"u32"}],"tiles-probe-params");try{let d=[t,Ar(r,t),i,Ar(r,i),s,n],u=[[o,Math.ceil(l/64),Math.ceil(l/64)],[e,Math.ceil(l/32),Math.ceil(l/32)]].map(([p,c,h])=>({pipeline:p,x:c,y:h,bindGroup:E(r,p.getBindGroupLayout(0),d)})),m=async({pipeline:p,bindGroup:c,x:h,y:b})=>{let g=r.createCommandEncoder(),v=g.beginComputePass();v.setPipeline(p),v.setBindGroup(0,c);for(let x=0;x<yl;x++)v.dispatchWorkgroups(h,b);v.end();let _=performance.now();return r.queue.submit([g.finish()]),await r.queue.onSubmittedWorkDone(),performance.now()-_};for(let p of u)await m(p);let w=[1/0,1/0];for(let p=0;p<bl;p++)for(let[c,h]of u.entries())w[c]=Math.min(w[c],await m(h));return w[0]<=w[1]}finally{f(t,i,s,n)}}function qt(r){let o=xs.get(r);return o||(o=xl(r).catch(()=>!0),xs.set(r,o)),o}async function Le(r,o,e){return Wt(o,e)&&await qt(r)}function tt(r){return r.length<=2?r.join(" and "):`${r.slice(0,-1).join(", ")}, and ${r.at(-1)}`}function Cr(r,o,e){if(!e.includes(o))throw new Error(`${r} must be ${e.map(a=>`'${a}'`).join(" or ")}.`)}function ae(r,o){if(typeof o!="number")throw new Error(`${r} must be a number.`);if(Number.isNaN(o))throw new Error(`${r} must not be NaN.`);if(!Number.isFinite(o))throw new Error(`${r} must be finite.`)}function xe(r){if(!Object.values(r).every(o=>Number.isInteger(o)))throw new Error(`${tt(Object.keys(r))} must be integers.`)}function ve(r){if(Object.values(r).some(o=>o<0))throw new Error(`${tt(Object.keys(r))} must be non-negative.`)}function Ce(r){if(Object.values(r).some(o=>o<=0))throw new Error(`${tt(Object.keys(r))} must be positive.`)}function Xr(r,o,e,a){if(!(o instanceof e)&&!(o instanceof a))throw new Error(`${r} must be a ${e.name} or ${a.typeName}.`)}function Ie(r,o,e){let a=Object.keys(r),t=Object.values(r).map(s=>s instanceof Q),i=e instanceof Q;if(t.some(Boolean)&&!i)throw new Error(`${o} must be a GpuMatrix when ${a.join(" or ")} is a GpuMatrix.`);if(i&&!t.every(Boolean))throw new Error(a.length===1?`${a[0]} must be a GpuMatrix when ${o} is a GpuMatrix.`:`${tt(a)} must be GpuMatrix when ${o} is a GpuMatrix.`);return i}function xt(r,o){let[e,a]=Object.values(r).map(t=>t instanceof Q);if(e!==a)throw new Error(`${tt(Object.keys(r))} must both be ${Q.typeName} or both be ${o.name}.`);return e}function Me(r,o,e,a,t,i){if(e<t)throw new Error(`${a} must be >= ${i}.`);if(o instanceof Q){if(e!==o.lda)throw new Error(`${a} must match ${r}.lda when ${r} is a GpuMatrix.`);if(o.rows<t||o.cols<t)throw new Error(`${r} is too small: needs at least ${t}\xD7${t} (rows\xD7cols), got ${o.rows}\xD7${o.cols}.`)}else if(o.length<(t-1)*e+t)throw new Error(`${r} does not have enough elements for the given dimensions and ${a}.`)}function ee(r,o,e,a,t){let i=t.layout==="column-major",s=i?t.cols:t.rows,l=i?t.rows:t.cols;if(e<l)throw new Error(`${a} must be >= ${i?"rows":"cols"} of ${r} as stored.`);if(o instanceof Q){if(e!==o.lda)throw new Error(`${a} must match ${r}.lda when ${r} is a GpuMatrix.`);if(o.rows<t.rows||o.cols<t.cols)throw new Error(`${r} is too small: needs at least ${t.rows}\xD7${t.cols} (rows\xD7cols), got ${o.rows}\xD7${o.cols}.`)}else if(o.length<(s-1)*e+l)throw new Error(`${r} does not have enough elements for the given dimensions and ${a}.`)}function Mr(r,o){return r instanceof Q?r.layout:o}function Fr(r){return r==="no-transpose"?"transpose":"no-transpose"}async function vs(r,o,e,a,t,i,s,l,n,d,u,m,w,p,c="row-major"){$(r),Y(r,"sgemm",{A:l,B:d,C:w}),Cr("transA",o,["no-transpose","transpose"]),Cr("transB",e,["no-transpose","transpose"]),Cr("layout",c,["row-major","column-major"]),ae("alpha",s),ae("beta",m),xe({m:a,n:t,k:i,lda:n,ldb:u,ldc:p}),Xr("A",l,Float32Array,Q),Xr("B",d,Float32Array,Q),Xr("C",w,Float32Array,Q);let h=Ie({A:l,B:d},"C",w);if(ve({m:a,n:t,k:i}),Ce({lda:n,ldb:u,ldc:p}),a===0||t===0)return h?{}:{C:w};if(ee("A",l,n,"lda",{rows:o==="no-transpose"?a:i,cols:o==="no-transpose"?i:a,layout:Mr(l,c)}),ee("B",d,u,"ldb",{rows:e==="no-transpose"?i:t,cols:e==="no-transpose"?t:i,layout:Mr(d,c)}),ee("C",w,p,"ldc",{rows:a,cols:t,layout:Mr(w,c)}),(s===0||i===0)&&m===1)return h?{}:{C:w};Mr(l,c)==="column-major"&&(o=Fr(o)),Mr(d,c)==="column-major"&&(e=Fr(e)),Mr(w,c)==="column-major"&&([l,d,n,u,a,t]=[d,l,u,n,t,a],[o,e]=[Fr(e),Fr(o)]);let b=s===0,g=Math.ceil(t/64),v=Math.ceil(a/64),_=await Le(r,a,t),x=await N(r,_?"sgemm_large":"sgemm_small"),B=null,k=null,A=null,I=null,S=null;try{B=b&&!h?U(r,16,"sgemm-unread"):null,k=B??Yr(r,l,"sgemm-A"),A=B??Yr(r,d,"sgemm-B"),I=ut(r,w,"sgemm-C",m===0&&Ke(w.length,a,t,p));let[D,L]=o==="no-transpose"?[a,i]:[i,a],[G,j]=e==="no-transpose"?[i,t]:[t,i],M=!b&&Gr(k,n,D,L),O=!b&&Gr(A,u,G,j);S=R(r,[K(a),K(t),K(b?0:i),ne(s),ne(m),K(n),K(u),K(p),K(+(o==="transpose")),K(+(e==="transpose")),K(Number(M)),K(Number(O)),K(0),K(0),K(0),K(0),K(0)],"sgemm-params");let T=E(r,x.getBindGroupLayout(0),[k,Ar(r,k),A,Ar(r,A),I,S]),F=_?{x:or(r,g,"sgemm","x"),y:or(r,v,"sgemm","y")}:{x:or(r,Math.ceil(t/32),"sgemm","x"),y:or(r,Math.ceil(a/32),"sgemm","y")},{commandEncoder:J,ts:W}=jr(r,x,T,F),C=h?null:pr(r,J,I);X(r,J);let H=await Z(W);if(h)return H!==void 0?{gpuTimeMs:H}:{};let P=await mr(C,Float32Array);return H!==void 0?{C:P,gpuTimeMs:H}:{C:P}}finally{h||f(B??[k,A],I),f(S)}}async function ks(r,o,e,a,t,i,s,l,n,d,u,m,w,p,c,h="row-major"){$(r),Y(r,"sgemmtr",{A:n,B:u,C:p}),Cr("uplo",o,["lower","upper"]),Cr("transA",e,["no-transpose","transpose"]),Cr("transB",a,["no-transpose","transpose"]),Cr("layout",h,["row-major","column-major"]),ae("alpha",l),ae("beta",w),xe({m:t,n:i,k:s,lda:d,ldb:m,ldc:c}),Xr("A",n,Float32Array,Q),Xr("B",u,Float32Array,Q),Xr("C",p,Float32Array,Q);let b=Ie({A:n,B:u},"C",p);if(ve({m:t,n:i,k:s}),Ce({lda:d,ldb:m,ldc:c}),t===0||i===0)return b?{}:{C:p};if(ee("A",n,d,"lda",{rows:e==="no-transpose"?t:s,cols:e==="no-transpose"?s:t,layout:Mr(n,h)}),ee("B",u,m,"ldb",{rows:a==="no-transpose"?s:i,cols:a==="no-transpose"?i:s,layout:Mr(u,h)}),ee("C",p,c,"ldc",{rows:t,cols:i,layout:Mr(p,h)}),(l===0||s===0)&&w===1)return b?{}:{C:p};Mr(n,h)==="column-major"&&(e=Fr(e)),Mr(u,h)==="column-major"&&(a=Fr(a)),Mr(p,h)==="column-major"&&([n,u,d,m,t,i]=[u,n,m,d,i,t],[e,a]=[Fr(a),Fr(e)],o=o==="lower"?"upper":"lower");let g=l===0,v=Math.ceil(i/64),_=Math.ceil(t/64),x=await Le(r,t,i),B=await N(r,x?"sgemm_large":"sgemm_small"),k=null,A=null,I=null,S=null,D=null;try{k=g&&!b?U(r,16,"sgemmtr-unread"):null,A=k??Yr(r,n,"sgemmtr-A"),I=k??Yr(r,u,"sgemmtr-B"),S=Yr(r,p,"sgemmtr-C",!0);let[L,G]=e==="no-transpose"?[t,s]:[s,t],[j,M]=a==="no-transpose"?[s,i]:[i,s],O=!g&&Gr(A,d,L,G),T=!g&&Gr(I,m,j,M);D=R(r,[K(t),K(i),K(g?0:s),ne(l),ne(w),K(d),K(m),K(c),K(+(e==="transpose")),K(+(a==="transpose")),K(Number(O)),K(Number(T)),K(o==="lower"?1:2),K(0),K(0),K(0),K(0)],"sgemmtr-params");let F=E(r,B.getBindGroupLayout(0),[A,Ar(r,A),I,Ar(r,I),S,D]),J=x?{x:or(r,v,"sgemmtr","x"),y:or(r,_,"sgemmtr","y")}:{x:or(r,Math.ceil(i/32),"sgemmtr","x"),y:or(r,Math.ceil(t/32),"sgemmtr","y")},{commandEncoder:W,ts:C}=jr(r,B,F,J),H=b?null:pr(r,W,S);X(r,W);let P=await Z(C);if(b)return P!==void 0?{gpuTimeMs:P}:{};let rr=await mr(H,Float32Array);return P!==void 0?{C:rr,gpuTimeMs:P}:{C:rr}}finally{b||f(k??[A,I],S),f(D)}}async function Bs(r,o,e,a,t,i,s,l,n,d,u,m="row-major"){$(r),Y(r,"ssyrk",{A:s,C:d}),Cr("uplo",o,["lower","upper"]),Cr("trans",e,["no-transpose","transpose"]),Cr("layout",m,["row-major","column-major"]),ae("alpha",i),ae("beta",n),xe({n:a,k:t,lda:l,ldc:u}),Xr("A",s,Float32Array,Q),Xr("C",d,Float32Array,Q);let w=Ie({A:s},"C",d);if(ve({n:a,k:t}),Ce({lda:l,ldc:u}),a===0)return w?{}:{C:d};ee("A",s,l,"lda",{rows:e==="no-transpose"?a:t,cols:e==="no-transpose"?t:a,layout:Mr(s,m)}),Me("C",d,u,"ldc",a,"n");let p=e;Mr(s,m)==="column-major"&&(p=Fr(p));let c=Fr(p);if(Mr(d,m)==="column-major"&&([p,c]=[Fr(c),Fr(p)],o=o==="lower"?"upper":"lower"),(i===0||t===0)&&n===1)return w?{}:{C:d};let h=i===0,b=Math.ceil(a/64),g=Math.ceil(a/64),v=await Le(r,a,a),_=await N(r,v?"sgemm_large":"sgemm_small"),x=null,B=null,k=null,A=null,I=null;try{x=h?U(r,16,"ssyrk-unread"):null,B=w?s._buf:x??Yr(r,s,"ssyrk-A"),A=Yr(r,d,"ssyrk-C",!0),k=x??(w?U(r,B.size,"ssyrk-B",GPUBufferUsage.COPY_DST):y(r,s,"ssyrk-B",!1));let[S,D]=p==="no-transpose"?[a,t]:[t,a],[L,G]=c==="no-transpose"?[t,a]:[a,t],j=!h&&Gr(B,l,S,D),M=!h&&Gr(k,l,L,G);I=R(r,[K(a),K(a),K(h?0:t),ne(i),ne(n),K(l),K(l),K(u),K(+(p==="transpose")),K(+(c==="transpose")),K(Number(j)),K(Number(M)),K(o==="lower"?1:2),K(0),K(0),K(0),K(0)],"ssyrk-params");let O=E(r,_.getBindGroupLayout(0),[B,Ar(r,B),k,Ar(r,k),A,I]),T=v?{x:or(r,b,"ssyrk","x"),y:or(r,g,"ssyrk","y")}:{x:or(r,Math.ceil(a/32),"ssyrk","x"),y:or(r,Math.ceil(a/32),"ssyrk","y")},{commandEncoder:F,querySet:J,passDescriptor:W}=zr(r);w&&!x&&F.copyBufferToBuffer(B,0,k,0,B.size),Vr(F,_,O,T,W);let C=qr(r,F,J),H=w?null:pr(r,F,A);X(r,F);let P=await Z(C);if(w)return P!==void 0?{gpuTimeMs:P}:{};let rr=await mr(H,Float32Array);return P!==void 0?{C:rr,gpuTimeMs:P}:{C:rr}}finally{!w&&!x&&f(B),f(k),w||f(A),f(I)}}async function _s(r,o,e,a,t,i,s,l,n,d,u,m,w,p="row-major"){$(r),Y(r,"ssyr2k",{A:s,B:n,C:m}),Cr("uplo",o,["lower","upper"]),Cr("trans",e,["no-transpose","transpose"]),Cr("layout",p,["row-major","column-major"]),ae("alpha",i),ae("beta",u),xe({n:a,k:t,lda:l,ldb:d,ldc:w}),Xr("A",s,Float32Array,Q),Xr("B",n,Float32Array,Q),Xr("C",m,Float32Array,Q);let c=Ie({A:s,B:n},"C",m);if(ve({n:a,k:t}),Ce({lda:l,ldb:d,ldc:w}),a===0)return c?{}:{C:m};let[h,b]=e==="no-transpose"?[a,t]:[t,a];ee("A",s,l,"lda",{rows:h,cols:b,layout:Mr(s,p)}),ee("B",n,d,"ldb",{rows:h,cols:b,layout:Mr(n,p)}),Me("C",m,w,"ldc",a,"n");let g=Mr(s,p)==="column-major"?Fr(e):e,v=Mr(n,p)==="column-major"?Fr(e):e,_=Mr(m,p)==="column-major";_&&(o=o==="lower"?"upper":"lower");function x(T,F,J,W,C,H){let P=T,rr=Fr(W);return _?{transX:Fr(rr),X:C,ldX:H,transY:Fr(P),Y:F,ldY:J}:{transX:P,X:F,ldX:J,transY:rr,Y:C,ldY:H}}if((i===0||t===0)&&u===1)return c?{}:{C:m};let B=i===0,k=Math.ceil(a/64),A=Math.ceil(a/64),I=await Le(r,a,a),S=await N(r,I?"sgemm_large":"sgemm_small"),D=null,L=null,G=null,j=null,M=null,O=null;try{D=B&&!c?U(r,16,"ssyr2k-unread"):null,L=D??Yr(r,s,"ssyr2k-A"),G=D??Yr(r,n,"ssyr2k-B"),j=Yr(r,m,"ssyr2k-C",!0);let T=x(g,L,l,v,G,d),F=x(v,G,d,g,L,l),J=ir=>{let[dr,yr]=ir.transX==="no-transpose"?[a,t]:[t,a],[_r,vr]=ir.transY==="no-transpose"?[t,a]:[a,t];return[!B&&Gr(ir.X,ir.ldX,dr,yr),!B&&Gr(ir.Y,ir.ldY,_r,vr)]},W=(ir,dr)=>{let[yr,_r]=J(ir);return R(r,[K(a),K(a),K(B?0:t),ne(i),ne(dr),K(ir.ldX),K(ir.ldY),K(w),K(+(ir.transX==="transpose")),K(+(ir.transY==="transpose")),K(Number(yr)),K(Number(_r)),K(o==="lower"?1:2),K(0),K(0),K(0),K(0)],"ssyr2k-params")};M=W(T,u),B||(O=W(F,1));let C=(ir,dr)=>E(r,S.getBindGroupLayout(0),[ir.X,Ar(r,ir.X),ir.Y,Ar(r,ir.Y),j,dr]),H=C(T,M),P=B?null:C(F,O),rr=I?{x:or(r,k,"ssyr2k","x"),y:or(r,A,"ssyr2k","y")}:{x:or(r,Math.ceil(a/32),"ssyr2k","x"),y:or(r,Math.ceil(a/32),"ssyr2k","y")},{commandEncoder:ar,querySet:er}=zr(r),tr=er?{timestampWrites:{querySet:er,beginningOfPassWriteIndex:0,...B&&{endOfPassWriteIndex:1}}}:void 0,sr=er?{timestampWrites:{querySet:er,endOfPassWriteIndex:1}}:void 0;Vr(ar,S,H,rr,tr),B||Vr(ar,S,P,rr,sr);let lr=qr(r,ar,er),ur=c?null:pr(r,ar,j);X(r,ar);let z=await Z(lr);if(c)return z!==void 0?{gpuTimeMs:z}:{};let fr=await mr(ur,Float32Array);return z!==void 0?{C:fr,gpuTimeMs:z}:{C:fr}}finally{c||f(D??[L,G],j),f(M,O)}}async function As(r,o,e,a,t,i,s,l,n,d,u,m,w,p="row-major"){$(r),Y(r,"ssymm",{A:s,B:n,C:m}),Cr("side",o,["left","right"]),Cr("uplo",e,["lower","upper"]),Cr("layout",p,["row-major","column-major"]),ae("alpha",i),ae("beta",u),xe({m:a,n:t,lda:l,ldb:d,ldc:w}),Xr("A",s,Float32Array,Q),Xr("B",n,Float32Array,Q),Xr("C",m,Float32Array,Q);let c=Ie({A:s,B:n},"C",m);if(ve({m:a,n:t}),a===0||t===0)return c?{}:{C:m};let h=o==="left"?a:t;Me("A",s,l,"lda",h,o==="left"?"m":"n"),ee("B",n,d,"ldb",{rows:a,cols:t,layout:Mr(n,p)}),ee("C",m,w,"ldc",{rows:a,cols:t,layout:Mr(m,p)});let b=Mr(s,p)==="column-major"?e==="lower"?"upper":"lower":e,g=Mr(n,p)==="column-major"?"transpose":"no-transpose",v="no-transpose",[_,x]=[a,t],B=h,k=o==="left"?v:g,A=o==="left"?g:v,I=o==="right";if(Mr(m,p)==="column-major"&&([k,A]=[Fr(A),Fr(k)],I=!I,[_,x]=[x,_]),i===0&&u===1)return c?{}:{C:m};let S=i===0,D=h,L=Math.ceil(x/64),G=Math.ceil(_/64),j=await Le(r,_,x),M=await N(r,j?"sgemm_large":"sgemm_small"),O=await N(r,"symmetrize"),T=null,F=null,J=null,W=null,C=null,H=null,P=null;try{T=S?U(r,16,"ssymm-unread"):null,T||(F=Yr(r,s,"ssymm-A"),J=Yr(r,n,"ssymm-B"),C=U(r,h*D*4,"ssymm-Adense")),W=ut(r,m,"ssymm-C",u===0&&Ke(m.length,_,x,w)),S||(H=R(r,[K(h),K(l),K(D),K(b==="upper"?1:0)],"ssymm-sym-params"));let rr=T??(I?J:C),ar=I?d:D,er=T??(I?C:J),tr=I?D:d,[sr,lr]=k==="no-transpose"?[_,B]:[B,_],[ur,z]=A==="no-transpose"?[B,x]:[x,B],fr=!S&&Gr(rr,ar,sr,lr),ir=!S&&Gr(er,tr,ur,z);P=R(r,[K(_),K(x),K(S?0:B),ne(i),ne(u),K(ar),K(tr),K(w),K(+(k==="transpose")),K(+(A==="transpose")),K(Number(fr)),K(Number(ir)),K(0),K(0),K(0),K(0),K(0)],"ssymm-gemm-params");let dr=!S&&E(r,O.getBindGroupLayout(0),[F,C,H]),yr=E(r,M.getBindGroupLayout(0),[rr,Ar(r,rr),er,Ar(r,er),W,P]),_r=j?{x:or(r,L,"ssymm","x"),y:or(r,G,"ssymm","y")}:{x:or(r,Math.ceil(x/32),"ssymm","x"),y:or(r,Math.ceil(_/32),"ssymm","y")},{commandEncoder:vr,querySet:cr}=zr(r),Dr=cr?{timestampWrites:{querySet:cr,beginningOfPassWriteIndex:0}}:void 0,Hr=cr?{timestampWrites:{querySet:cr,endOfPassWriteIndex:1,...S&&{beginningOfPassWriteIndex:0}}}:void 0;S||Vr(vr,O,dr,{x:Math.ceil(h/8),y:Math.ceil(h/8)},Dr),Vr(vr,M,yr,_r,Hr);let xr=qr(r,vr,cr),Nr=c?null:pr(r,vr,W);X(r,vr);let kr=await Z(xr);if(c)return kr!==void 0?{gpuTimeMs:kr}:{};let Br=await mr(Nr,Float32Array);return kr!==void 0?{C:Br,gpuTimeMs:kr}:{C:Br}}finally{f(T,C,H,P),c||f(F,J,W)}}async function Ss(r,o,e,a,t,i,s,l,n,d,u,m,w="row-major"){$(r),Y(r,"strmm",{A:n,B:u}),Cr("side",o,["left","right"]),Cr("uplo",e,["lower","upper"]),Cr("transA",a,["no-transpose","transpose"]),Cr("diag",t,["unit","non-unit"]),Cr("layout",w,["row-major","column-major"]),ae("alpha",l),xe({m:i,n:s,lda:d,ldb:m}),Xr("A",n,Float32Array,Q),Xr("B",u,Float32Array,Q);let p=xt({A:n,B:u},Float32Array);if(ve({m:i,n:s}),i===0||s===0)return p?{}:{B:u};let c=o==="left"?i:s;Me("A",n,d,"lda",c,o==="left"?"m":"n"),ee("B",u,m,"ldb",{rows:i,cols:s,layout:Mr(u,w)});let h=Mr(n,w)==="column-major",b=h?e==="lower"?"upper":"lower":e,g=h?Fr(a):a,v=Mr(u,w)==="column-major",_=v?"transpose":"no-transpose",x="no-transpose",[B,k]=[i,s],A=c,I=o==="left"?x:_,S=o==="left"?_:x,D=o==="right";v&&([I,S]=[Fr(S),Fr(I)],D=!D,[B,k]=[k,B]);let L=l===0,G=c,j=Math.ceil(k/64),M=Math.ceil(B/64),O=await Le(r,B,k),T=await N(r,O?"sgemm_large":"sgemm_small"),F=await N(r,"triangularize"),J=null,W=null,C=null,H=null,P=null,rr=null,ar=null,er=!1;try{L?J=U(r,16,"strmm-unread"):W=Yr(r,n,"strmm-A"),C=Yr(r,u,"strmm-B",!0),L||(H=U(r,c*G*4,"strmm-Adense")),P=U(r,B*m*4,"strmm-out",GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST),L||(rr=R(r,[K(c),K(d),K(G),K(b==="upper"?1:0),K(+(g==="transpose")),K(+(t==="unit"))],"strmm-tri-params"));let tr=J??(D?C:H),sr=D?m:G,lr=J??(D?H:C),ur=D?G:m,z=I==="no-transpose",fr=S==="no-transpose",[ir,dr]=z?[B,A]:[A,B],[yr,_r]=fr?[A,k]:[k,A],vr=!L&&Gr(tr,sr,ir,dr),cr=!L&&Gr(lr,ur,yr,_r),Dr=g==="no-transpose"==(b==="lower"),Hr=!D,xr=Dr!==(Hr?!z:!fr),Nr=Hr?xr?1:2:xr?3:4;ar=R(r,[K(B),K(k),K(L?0:A),ne(l),ne(0),K(sr),K(ur),K(m),K(+(I==="transpose")),K(+(S==="transpose")),K(Number(vr)),K(Number(cr)),K(0),K(0),K(0),K(0),K(L?0:Nr)],"strmm-gemm-params");let kr=!L&&E(r,F.getBindGroupLayout(0),[W,H,rr]),Br=E(r,T.getBindGroupLayout(0),[tr,Ar(r,tr),lr,Ar(r,lr),P,ar]),Er=O?{x:or(r,j,"strmm","x"),y:or(r,M,"strmm","y")}:{x:or(r,Math.ceil(k/32),"strmm","x"),y:or(r,Math.ceil(B/32),"strmm","y")},{commandEncoder:Rr,querySet:te}=zr(r);Rr.copyBufferToBuffer(C,0,P,0,Math.min(C.size,P.size));let ue=te?{timestampWrites:{querySet:te,beginningOfPassWriteIndex:0}}:void 0,ie=te?{timestampWrites:{querySet:te,endOfPassWriteIndex:1,...L&&{beginningOfPassWriteIndex:0}}}:void 0;L||Vr(Rr,F,kr,{x:Math.ceil(c/8),y:Math.ceil(c/8)},ue),Vr(Rr,T,Br,Er,ie);let Ae=qr(r,Rr,te),ke=p?null:pr(r,Rr,P);X(r,Rr);let Tr=await Z(Ae);if(p)return f(u._buf),u._buf=P,er=!0,Tr!==void 0?{gpuTimeMs:Tr}:{};let Se=await mr(ke,Float32Array);return Tr!==void 0?{B:Se,gpuTimeMs:Tr}:{B:Se}}finally{f(J,H,rr,ar),p||f(W,C),er||f(P)}}var De=(r,o,e,a)=>({buffer:r,off:o,rs:e,cs:a}),ot=r=>({...r,rs:r.cs,cs:r.rs}),Oe=(r,o,e)=>({...r,off:r.off+o*r.rs+e*r.cs});function vl(r,o){typeof o=="number"?r.dispatchWorkgroups(o):r.dispatchWorkgroups(o.x,o.y,o.z??1)}var Ls=8;function kl(r,o,e,a,t,i,s,l,n,d,u,m,w=0){if(w!==0&&s.cs!==1)throw new Error("strsm: an element-triangular gemm needs a row-major C.");s.cs!==1&&([t,i,s]=[ot(i),ot(t),ot(s)],[l,n]=[n,l]);let p=t.cs===1,c=i.cs===1,h=p?t.rs:t.cs,b=c?i.rs:i.cs,g=Gr(t.buffer,h,p?l:d,p?d:l,t.off),v=Gr(i.buffer,b,c?d:n,c?n:d,i.off),_=Math.ceil(n/64),x=Math.ceil(l/64),B=e.largeWins&&Wt(l,n),k=B?e.large:e.small,A=a([{value:l,type:"u32"},{value:n,type:"u32"},{value:d,type:"u32"},{value:u,type:"f32"},{value:m,type:"f32"},{value:h,type:"u32"},{value:b,type:"u32"},{value:s.rs,type:"u32"},{value:p?0:1,type:"u32"},{value:c?0:1,type:"u32"},{value:g?1:0,type:"u32"},{value:v?1:0,type:"u32"},{value:0,type:"u32"},{value:t.off,type:"u32"},{value:i.off,type:"u32"},{value:s.off,type:"u32"},{value:w,type:"u32"}],"strsm-gemm-params");o.setPipeline(k),o.setBindGroup(0,E(r,k.getBindGroupLayout(0),[t.buffer,Ar(r,t.buffer),i.buffer,Ar(r,i.buffer),s.buffer,A])),o.dispatchWorkgroups(or(r,B?_:Math.ceil(n/32),"strsm","x"),or(r,B?x:Math.ceil(l/32),"strsm","y"))}async function Ds(r,o,e,a,t,i,s,l,n,d,u,m,w="row-major"){$(r),Y(r,"strsm",{A:n,B:u}),Cr("side",o,["left","right"]),Cr("uplo",e,["lower","upper"]),Cr("transA",a,["no-transpose","transpose"]),Cr("diag",t,["unit","non-unit"]),Cr("layout",w,["row-major","column-major"]),ae("alpha",l),xe({m:i,n:s,lda:d,ldb:m}),Xr("A",n,Float32Array,Q),Xr("B",u,Float32Array,Q);let p=xt({A:n,B:u},Float32Array);ve({m:i,n:s});let c=t==="unit";if(i===0||s===0)return p?{}:{B:u};let h=o==="left"?i:s;Me("A",n,d,"lda",h,o==="left"?"m":"n"),ee("B",u,m,"ldb",{rows:i,cols:s,layout:Mr(u,w)});let b=Mr(n,w)==="column-major",g=Mr(u,w)==="column-major",v=b?e==="lower"?"upper":"lower":e,_=b?Fr(a):a,[x,B]=g?[s,i]:[i,s],k=o==="left"?s:i,A=o==="left",I=_==="no-transpose"==(v==="lower"),S=o==="left"?I:!I,D=[];for(let er=0;er<h;er+=64)D.push(er);S||D.reverse();let L=D.length,G=await N(r,"strsm_small"),j=L>Ls&&!p&&($e(u,u.length)||Ye(n,h,d,v==="lower",c)),M=L>Ls&&!j,O=M?await N(r,"strsv_invert_block"):null,T=M?await N(r,"block_transfer"):null,F=or(r,Math.ceil(k/4),"strsm"),J={small:await N(r,"sgemm_small"),large:await N(r,"sgemm_large"),largeWins:await qt(r)},W=null,C=null,H=null,P=null,rr=[];function ar(er,tr){let sr=R(r,er,tr);return rr.push(sr),sr}try{W=Yr(r,n,"strsm-A"),C=Yr(r,u,"strsm-B",!0),M&&(H=U(r,L*64*64*4,"strsm-Ainv")),P=U(r,(L>1?64*k:4)*4,"strsm-Xblock");let er=g?De(C,0,1,m):De(C,0,m,1),tr=o==="left"?er:ot(er),sr=_==="transpose"?De(W,0,1,d):De(W,0,d,1),lr=o==="left"?sr:ot(sr),ur=De(P,0,k,1),{commandEncoder:z,querySet:fr,passDescriptor:ir}=zr(r),dr=z.beginComputePass(ir),yr=(xr,Nr,kr,Br,Er,Rr,te,ue,ie=0)=>kl(r,dr,J,ar,xr,Nr,kr,Br,Er,Rr,te,ue,ie),_r=(xr,Nr,kr,Br,Er)=>{let Rr=ar([{value:kr,type:"u32"},{value:k,type:"u32"},{value:xr.off,type:"u32"},{value:xr.rs,type:"u32"},{value:xr.cs,type:"u32"},{value:Nr.off,type:"u32"},{value:Nr.rs,type:"u32"},{value:Nr.cs,type:"u32"},{value:S?0:1,type:"u32"},{value:c?1:0,type:"u32"},{value:Br,type:"f32"},{value:Er,type:"u32"},{value:0,type:"u32"}],"strsm-solve-params");dr.setPipeline(G),dr.setBindGroup(0,E(r,G.getBindGroupLayout(0),[W,C,Rr,P])),dr.dispatchWorkgroups(F)};if(l===0){let xr=De(P,0,1,1);yr(xr,xr,De(C,0,m,1),x,B,0,0,0)}else if(L===1)_r(lr,tr,h,l,0);else{if(l!==1){let xr=De(P,0,1,1);yr(xr,xr,De(C,0,m,1),x,B,0,0,l)}if(M){let xr=ar([{value:h,type:"u32"},{value:d,type:"u32"},{value:_==="transpose"?1:0,type:"u32"},{value:v==="upper"?1:0,type:"u32"},{value:c?1:0,type:"u32"}],"strsm-invert-params");dr.setPipeline(O),dr.setBindGroup(0,E(r,O.getBindGroupLayout(0),[W,H,xr])),dr.dispatchWorkgroups(L);for(let Nr of D){let kr=Math.min(Nr+64,h),Br=kr-Nr,Rr=Nr/64*64*64,te=o==="left"?De(H,Rr,1,64):De(H,Rr,64,1);yr(te,Oe(tr,Nr,0),ur,Br,k,Br,1,0,S?5:6);let ue=ar([{value:Nr,type:"u32"},{value:Br,type:"u32"},{value:0,type:"u32"},{value:k,type:"u32"},{value:m,type:"u32"},{value:g?1:0,type:"u32"},{value:A?1:0,type:"u32"},{value:0,type:"u32"}],"strsm-scatter-params");dr.setPipeline(T),dr.setBindGroup(0,E(r,T.getBindGroupLayout(0),[P,C,ue])),vl(dr,ht(r,"strsm",Br,k));let ie=S?kr:0,Ae=S?h:Nr;ie>=Ae||yr(Oe(lr,ie,Nr),ur,Oe(tr,ie,0),Ae-ie,k,Br,-1,1)}}else for(let xr of D){let Nr=Math.min(xr+64,h),kr=Nr-xr;_r(Oe(lr,xr,xr),Oe(tr,xr,0),kr,1,k);let Br=S?Nr:0,Er=S?h:xr;Br>=Er||yr(Oe(lr,Br,xr),ur,Oe(tr,Br,0),Er-Br,k,kr,-1,1)}}dr.end();let vr=qr(r,z,fr),cr=p?null:pr(r,z,C);X(r,z);let Dr=await Z(vr);if(p)return Dr!==void 0?{gpuTimeMs:Dr}:{};let Hr=await mr(cr,Float32Array);return Dr!==void 0?{B:Hr,gpuTimeMs:Dr}:{B:Hr}}finally{p||f(W,C),f(P,H,rr)}}return Ms(Bl);})();
