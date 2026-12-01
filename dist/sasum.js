import{shaderSources as T}from"./core.js";var w=`// sasum: result = sum(|x[i]|)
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
`;var b=`// sum reduction: collapses 2*WGS partials into one scalar.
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
`;import{uploadBuffer as W,createStorageBuffer as P,createParamsBuffer as E,createResultBuffer as R,stageReadback as A,destroyBuffers as t}from"./core.js";import{createBindGroup as x}from"./core.js";import{runComputePasses as F,submit as I}from"./core.js";import{extractTimestamp as M}from"./core.js";import{extractResult as q}from"./core.js";import{getPipeline as _}from"./core.js";import{GpuVector as z}from"./core.js";import{WGS as G}from"./core.js";import{requireGpuDevice as D,requireSameDevice as L}from"./core.js";async function N(r,o,a,u){let p=a instanceof z;if(D(r),L(r,"sasum",{x:a}),!Number.isInteger(o)||!Number.isInteger(u))throw new Error("n and incx must be integers.");if(u<=0)throw new Error("incx must be positive.");if(!p&&!(a instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return{asum:0};if(a.length<(o-1)*u+1)throw new Error("x does not have enough elements for the given n and incx.");let m=await _(r,"sasum"),f=await _(r,"reduction/sum"),n=null,i=null,e=null,l=null,s=null;try{n=p?a._buf:W(r,a,"sasum-x",!1),i=P(r,2*G*4,"sasum-partials"),e=R(r,4,"sasum-result"),l=E(r,[{value:o,type:"u32"},{value:u,type:"u32"}],"sasum-params");let v=x(r,m.getBindGroupLayout(0),[n,i,l]),y=x(r,f.getBindGroupLayout(0),[i,e]),{commandEncoder:c,ts:B}=F(r,[{pipeline:m,bindGroup:v,workgroups:2*G},{pipeline:f,bindGroup:y,workgroups:1}]);s=A(r,c,e),I(r,c);let k=q(s,Float32Array);s=null;let[d,g]=await Promise.all([M(B),k]);return d!==void 0?{asum:g[0],gpuTimeMs:d}:{asum:g[0]}}finally{!p&&n&&t(n),i&&t(i),e&&t(e),l&&t(l),s&&t(s)}}Object.assign(T,{sasum:w,"reduction/sum":b});export{N as sasum};
