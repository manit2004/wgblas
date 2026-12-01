import{shaderSources as C}from"./core.js";var x=`// snrm2: result = sqrt(sum(x[i] * x[i])), overflow- and underflow-safe via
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
`;var b=`// scaledSum reduction: collapses snrm2.wgsl's 2*WGS (big, medium, small)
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
`;import{uploadBuffer as N,createStorageBuffer as q,createParamsBuffer as k,createResultBuffer as A,stageReadback as P,destroyBuffers as t}from"./core.js";import{createBindGroup as h}from"./core.js";import{runComputePasses as M,submit as T}from"./core.js";import{extractTimestamp as W}from"./core.js";import{extractResult as E}from"./core.js";import{getPipeline as w}from"./core.js";import{GpuVector as D}from"./core.js";import{WGS as v}from"./core.js";import{requireGpuDevice as R,requireSameDevice as V}from"./core.js";async function z(e,n,a,o){let m=a instanceof D;if(R(e),V(e,"snrm2",{x:a}),!Number.isInteger(n)||!Number.isInteger(o))throw new Error("n and incx must be integers.");if(o<=0)throw new Error("incx must be positive.");if(!m&&!(a instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(n<=0)return{nrm2:0};if(a.length<(n-1)*o+1)throw new Error("x does not have enough elements for the given n and incx.");let d=await w(e,"snrm2"),c=await w(e,"reduction/scaledSum"),l=null,r=null,i=null,u=null,s=null;try{l=m?a._buf:N(e,a,"snrm2-x",!1),r=q(e,2*v*3*4,"snrm2-partials"),i=A(e,4,"snrm2-result"),u=k(e,[{value:n,type:"u32"},{value:o,type:"u32"}],"snrm2-params");let S=h(e,d.getBindGroupLayout(0),[l,r,u]),y=h(e,c.getBindGroupLayout(0),[r,i]),{commandEncoder:f,ts:B}=M(e,[{pipeline:d,bindGroup:S,workgroups:2*v},{pipeline:c,bindGroup:y,workgroups:1}]);s=P(e,f,i),T(e,f);let G=E(s,Float32Array);s=null;let[p,_]=await Promise.all([W(B),G]),g=_[0];return p!==void 0?{nrm2:g,gpuTimeMs:p}:{nrm2:g}}finally{!m&&l&&t(l),r&&t(r),i&&t(i),u&&t(u),s&&t(s)}}Object.assign(C,{snrm2:x,"reduction/scaledSum":b});export{z as snrm2};
