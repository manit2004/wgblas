import{shaderSources as O}from"./core.js";var x=`// sdot: result = sum(x[i] * y[i])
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
`;var h=`// sum reduction: collapses 2*WGS partials into one scalar.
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
`;import{uploadBuffer as G,createStorageBuffer as R,createParamsBuffer as V,createResultBuffer as M,stageReadback as N,destroyBuffers as a}from"./core.js";import{createBindGroup as v}from"./core.js";import{runComputePasses as q,submit as z}from"./core.js";import{extractTimestamp as D}from"./core.js";import{extractResult as L}from"./core.js";import{getPipeline as B}from"./core.js";import{GpuVector as k}from"./core.js";import{WGS as S}from"./core.js";import{requireGpuDevice as T,requireSameDevice as j}from"./core.js";async function C(r,e,i,n,t,l){let p=i instanceof k,d=t instanceof k;if(T(r),j(r,"sdot",{x:i,y:t}),!Number.isInteger(e)||!Number.isInteger(n)||!Number.isInteger(l))throw new Error("n, incx, and incy must be integers.");if(n<=0||l<=0)throw new Error("incx and incy must be positive.");if(!p&&!(i instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!d&&!(t instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(p!==d)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(e<=0)return{dot:0};if(i.length<(e-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(e-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");let g=await B(r,"sdot"),y=await B(r,"reduction/sum"),f=null,c=null,o=null,s=null,m=null,u=null;try{f=p?i._buf:G(r,i,"sdot-x",!1),c=d?t._buf:G(r,t,"sdot-y",!1),o=R(r,2*S*4,"sdot-partials"),s=M(r,4,"sdot-result"),m=V(r,[{value:e,type:"u32"},{value:n,type:"u32"},{value:l,type:"u32"}],"sdot-params");let W=v(r,g.getBindGroupLayout(0),[f,c,o,m]),E=v(r,y.getBindGroupLayout(0),[o,s]),{commandEncoder:w,ts:A}=q(r,[{pipeline:g,bindGroup:W,workgroups:2*S},{pipeline:y,bindGroup:E,workgroups:1}]);u=N(r,w,s),z(r,w);let P=L(u,Float32Array);u=null;let[b,_]=await Promise.all([D(A),P]);return b!==void 0?{dot:_[0],gpuTimeMs:b}:{dot:_[0]}}finally{!p&&f&&a(f),!d&&c&&a(c),o&&a(o),s&&a(s),m&&a(m),u&&a(u)}}Object.assign(O,{sdot:x,"reduction/sum":h});export{C as sdot};
