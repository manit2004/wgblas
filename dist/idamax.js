import{shaderSources as J}from"./core.js";var D=`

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
}`;var w=`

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
}`;import{uploadBuffer as y,createStorageBuffer as v,createParamsBuffer as W,createResultBuffer as P,stageReadback as F,destroyBuffers as e}from"./core.js";import{createBindGroup as k}from"./core.js";import{runComputePasses as T,submit as N}from"./core.js";import{extractTimestamp as R}from"./core.js";import{extractResult as M}from"./core.js";import{getPipeline as G}from"./core.js";import{GpuVector as j}from"./core.js";import{splitDoubleDouble as z}from"./core.js";import{WGS as _}from"./core.js";import{requireGpuDevice as C,requireSameDevice as O}from"./core.js";async function U(i,b,a,p){let r=a instanceof j;if(C(i),O(i,"idamax",{x:a}),!Number.isInteger(b)||!Number.isInteger(p))throw new Error("n and incx must be integers.");if(p<=0)throw new Error("incx must be positive.");if(!r&&!(a instanceof Float64Array))throw new Error("x must be a Float64Array or GpuVector.");if(r&&a.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(b<=0)return{index:-1};if(a.length<(b-1)*p+1)throw new Error("x does not have enough elements for the given n and incx.");let x=await G(i,"idamax","idamax_main"),m=await G(i,"reduction/argmaxF64","reduce_f64"),t=null,l=null,o=null,s=null,d=null,n=null,f=null,u=null;try{if(r)t=a._buf,l=a._loBuf;else{let{hi:V,lo:H}=z(a);t=y(i,V,"idamax-xHi",!1),l=y(i,H,"idamax-xLo",!1)}o=v(i,2*_*4,"idamax-partials-val-hi"),s=v(i,2*_*4,"idamax-partials-val-lo"),d=v(i,2*_*4,"idamax-partials-idx"),n=P(i,4,"idamax-result"),f=W(i,[{value:b,type:"u32"},{value:p,type:"u32"}],"idamax-params");let E=k(i,x.getBindGroupLayout(0),[t,l,o,s,d,f]),B=k(i,m.getBindGroupLayout(0),[o,s,d,n]),{commandEncoder:g,ts:S}=T(i,[{pipeline:x,bindGroup:E,workgroups:2*_},{pipeline:m,bindGroup:B,workgroups:1}]);u=F(i,g,n),N(i,g);let L=M(u,Uint32Array);u=null;let[c,A]=await Promise.all([R(S),L]),h=A[0];return c!==void 0?{index:h,gpuTimeMs:c}:{index:h}}finally{!r&&t&&e(t),!r&&l&&e(l),o&&e(o),s&&e(s),d&&e(d),n&&e(n),f&&e(f),u&&e(u)}}Object.assign(J,{idamax:D,"reduction/argmaxF64":w});export{U as idamax};
