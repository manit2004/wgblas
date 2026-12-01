import{shaderSources as I}from"./core.js";var g=`// sscal: x = alpha * x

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
`;import{uploadBuffer as x,createParamsBuffer as y,stageReadback as _,destroyBuffers as f}from"./core.js";import{createBindGroup as G}from"./core.js";import{runComputePass as B,submit as E}from"./core.js";import{extractResult as N}from"./core.js";import{extractTimestamp as v}from"./core.js";import{getPipeline as P}from"./core.js";import{calcWorkgroups as k}from"./core.js";import{GpuVector as b}from"./core.js";import{requireGpuDevice as F,requireSameDevice as S}from"./core.js";async function A(r,o,a,t,u){let e=t instanceof b;if(F(r),S(r,"sscal",{x:t}),!Number.isInteger(o)||!Number.isInteger(u))throw new Error("n and incx must be integers.");if(typeof a!="number")throw new Error("alpha must be a number.");if(Number.isNaN(a))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a))throw new Error("alpha must be finite.");if(u<=0)throw new Error("incx must be positive.");if(!(t instanceof Float32Array)&&!(t instanceof b))throw new Error("x must be a Float32Array or GpuVector.");if(o<=0)return e?{}:{x:t};if(t.length<(o-1)*u+1)throw new Error("x does not have enough elements for the given n and incx.");if(a===1)return e?{}:{x:t};let p=await P(r,"sscal"),n=null,s=null,i=null;try{n=e?t._buf:x(r,t,"sscal-x",!0),s=y(r,[{value:o,type:"u32"},{value:a,type:"f32"},{value:u,type:"u32"}],"sscal-params");let w=G(r,p.getBindGroupLayout(0),[n,s]),{commandEncoder:l,ts:d}=B(r,p,w,k(r,o));i=e?null:_(r,l,n),E(r,l);let m=await v(d);if(e)return m!==void 0?{gpuTimeMs:m}:{};let c=await N(i,Float32Array);return i=null,m!==void 0?{x:c,gpuTimeMs:m}:{x:c}}finally{!e&&n&&f(n),s&&f(s),i&&f(i)}}Object.assign(I,{sscal:g});export{A as sscal};
