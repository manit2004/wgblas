import{shaderSources as D}from"./core.js";var _=`// sswap: x <-> y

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
`;import{uploadBuffer as x,createParamsBuffer as v,stageReadback as G,destroyBuffers as f}from"./core.js";import{createBindGroup as I}from"./core.js";import{runComputePass as P,submit as k}from"./core.js";import{extractResult as B}from"./core.js";import{extractTimestamp as R}from"./core.js";import{getPipeline as S}from"./core.js";import{calcWorkgroups as V}from"./core.js";import{GpuVector as w}from"./core.js";import{requireGpuDevice as N,requireSameDevice as W}from"./core.js";async function q(r,o,t,m,e,p){let a=t instanceof w,g=e instanceof w;if(N(r),W(r,"sswap",{x:t,y:e}),!Number.isInteger(o)||!Number.isInteger(m)||!Number.isInteger(p))throw new Error("n, incx, and incy must be integers.");if(m<=0||p<=0)throw new Error("incx and incy must be positive.");if(!(t instanceof Float32Array)&&!(t instanceof w))throw new Error("x must be a Float32Array or GpuVector.");if(!(e instanceof Float32Array)&&!(e instanceof w))throw new Error("y must be a Float32Array or GpuVector.");if(t.constructor!==e.constructor)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return a?{}:{x:t,y:e};if(t.length<(o-1)*m+1)throw new Error("x does not have enough elements for the given n and incx.");if(e.length<(o-1)*p+1)throw new Error("y does not have enough elements for the given n and incy.");let y=await S(r,"sswap"),n=null,u=null,l=null,s=null,i=null;try{n=a?t._buf:x(r,t,"sswap-x",!0),u=g?e._buf:x(r,e,"sswap-y",!0),l=v(r,[{value:o,type:"u32"},{value:m,type:"u32"},{value:p,type:"u32"}],"sswap-params");let E=I(r,y.getBindGroupLayout(0),[n,u,l]),{commandEncoder:d,ts:A}=P(r,y,E,V(r,o));s=a?null:G(r,d,n),i=g?null:G(r,d,u),k(r,d);let c=await R(A);if(a)return c!==void 0?{gpuTimeMs:c}:{};let b=await B(s,Float32Array);s=null;let h=await B(i,Float32Array);return i=null,c!==void 0?{x:b,y:h,gpuTimeMs:c}:{x:b,y:h}}finally{!a&&n&&f(n),!g&&u&&f(u),l&&f(l),s&&f(s),i&&f(i)}}Object.assign(D,{sswap:_});export{q as sswap};
