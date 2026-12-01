import{shaderSources as D}from"./core.js";var d=`// saxpy: y = alpha * x + y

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
`;import{uploadBuffer as h,createParamsBuffer as B,stageReadback as N,destroyBuffers as c}from"./core.js";import{createBindGroup as v}from"./core.js";import{runComputePass as F,submit as A}from"./core.js";import{extractResult as I}from"./core.js";import{extractTimestamp as P}from"./core.js";import{getPipeline as k}from"./core.js";import{calcWorkgroups as S}from"./core.js";import{GpuVector as x}from"./core.js";import{requireGpuDevice as V,requireSameDevice as W}from"./core.js";async function q(r,o,n,a,s,e,f){let m=a instanceof x,t=e instanceof x;if(V(r),W(r,"saxpy",{x:a,y:e}),!Number.isInteger(o)||!Number.isInteger(s)||!Number.isInteger(f))throw new Error("n, incx, and incy must be integers.");if(typeof n!="number")throw new Error("alpha must be a number.");if(Number.isNaN(n))throw new Error("alpha must not be NaN.");if(!Number.isFinite(n))throw new Error("alpha must be finite.");if(s<=0||f<=0)throw new Error("incx and incy must be positive.");if(!m&&!(a instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!t&&!(e instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(m!==t)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(o<=0)return t?{}:{y:e};if(a.length<(o-1)*s+1)throw new Error("x does not have enough elements for the given n and incx.");if(e.length<(o-1)*f+1)throw new Error("y does not have enough elements for the given n and incy.");if(n===0)return t?{}:{y:e};let g=await k(r,"saxpy"),p=null,i=null,l=null,u=null;try{p=m?a._buf:h(r,a,"saxpy-x",!1),i=t?e._buf:h(r,e,"saxpy-y",!0),l=B(r,[{value:o,type:"u32"},{value:n,type:"f32"},{value:s,type:"u32"},{value:f,type:"u32"}],"saxpy-params");let _=v(r,g.getBindGroupLayout(0),[p,i,l]),{commandEncoder:b,ts:G}=F(r,g,_,S(r,o));u=t?null:N(r,b,i),A(r,b);let y=await P(G);if(t)return y!==void 0?{gpuTimeMs:y}:{};let w=await I(u,Float32Array);return u=null,y!==void 0?{y:w,gpuTimeMs:y}:{y:w}}finally{!m&&p&&c(p),!t&&i&&c(i),l&&c(l),u&&c(u)}}Object.assign(D,{saxpy:d});export{q as saxpy};
