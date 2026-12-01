import{shaderSources as q}from"./core.js";var b=`// scopy: y = x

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
`;import{uploadBuffer as w,createParamsBuffer as B,stageReadback as E,destroyBuffers as c}from"./core.js";import{createBindGroup as v}from"./core.js";import{runComputePass as A,submit as F}from"./core.js";import{extractResult as I}from"./core.js";import{extractTimestamp as P}from"./core.js";import{getPipeline as k}from"./core.js";import{calcWorkgroups as S}from"./core.js";import{GpuVector as h}from"./core.js";import{requireGpuDevice as V,requireSameDevice as N}from"./core.js";async function W(r,e,n,i,o,s){let f=n instanceof h,t=o instanceof h;if(V(r),N(r,"scopy",{x:n,y:o}),!Number.isInteger(e)||!Number.isInteger(i)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(i<=0||s<=0)throw new Error("incx and incy must be positive.");if(!f&&!(n instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!t&&!(o instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(f!==t)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(e<=0)return t?{}:{y:o};if(n.length<(e-1)*i+1)throw new Error("x does not have enough elements for the given n and incx.");if(o.length<(e-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");let y=await k(r,"scopy"),m=null,a=null,p=null,u=null;try{m=f?n._buf:w(r,n,"scopy-x",!1),a=t?o._buf:w(r,o,"scopy-y",!0),p=B(r,[{value:e,type:"u32"},{value:i,type:"u32"},{value:s,type:"u32"}],"scopy-params");let _=v(r,y.getBindGroupLayout(0),[m,a,p]),{commandEncoder:g,ts:x}=A(r,y,_,S(r,e));u=t?null:E(r,g,a),F(r,g);let l=await P(x);if(t)return l!==void 0?{gpuTimeMs:l}:{};let d=await I(u,Float32Array);return u=null,l!==void 0?{y:d,gpuTimeMs:l}:{y:d}}finally{!f&&m&&c(m),!t&&a&&c(a),p&&c(p),u&&c(u)}}Object.assign(q,{scopy:b});export{W as scopy};
