import{shaderSources as C}from"./core.js";var _=`// srot: x = c*x + s*y,  y = -s*x + c*y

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
`;import{uploadBuffer as E,createParamsBuffer as k,stageReadback as N,destroyBuffers as f}from"./core.js";import{createBindGroup as R}from"./core.js";import{runComputePass as S,submit as V}from"./core.js";import{extractTimestamp as W}from"./core.js";import{extractResult as G}from"./core.js";import{getPipeline as q}from"./core.js";import{calcWorkgroups as D}from"./core.js";import{GpuVector as F}from"./core.js";import{requireGpuDevice as T,requireSameDevice as j}from"./core.js";async function z(r,n,t,p,e,l,c,y){let o=t instanceof F,a=e instanceof F;if(T(r),j(r,"srot",{x:t,y:e}),!Number.isInteger(n)||!Number.isInteger(p)||!Number.isInteger(l))throw new Error("n, incx, and incy must be integers.");if(typeof c!="number")throw new Error("c must be a number.");if(typeof y!="number")throw new Error("s must be a number.");if(Number.isNaN(c)||Number.isNaN(y))throw new Error("c and s must not be NaN.");if(!Number.isFinite(c))throw new Error("c must be finite.");if(!Number.isFinite(y))throw new Error("s must be finite.");if(p<=0||l<=0)throw new Error("incx and incy must be positive.");if(!o&&!(t instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!a&&!(e instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(o!==a)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(n<=0)return o?{}:{x:t,y:e};if(t.length<(n-1)*p+1)throw new Error("x does not have enough elements for the given n and incx.");if(e.length<(n-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");let d=await q(r,"srot"),i=null,u=null,b=null,s=null,m=null;try{i=o?t._buf:E(r,t,"srot-x",!0),u=a?e._buf:E(r,e,"srot-y",!0),b=k(r,[{value:n,type:"u32"},{value:c,type:"f32"},{value:y,type:"f32"},{value:p,type:"u32"},{value:l,type:"u32"}],"srot-params");let v=R(r,d.getBindGroupLayout(0),[i,u,b]),{commandEncoder:g,ts:B}=S(r,d,v,D(r,n));s=o?null:N(r,g,i),m=a?null:N(r,g,u),V(r,g);let w=await W(B);if(o)return w!==void 0?{gpuTimeMs:w}:{};let P=G(s,Float32Array),A=G(m,Float32Array);s=null,m=null;let[h,x]=await Promise.all([P,A]);return w!==void 0?{x:h,y:x,gpuTimeMs:w}:{x:h,y:x}}finally{!o&&i&&f(i),!a&&u&&f(u),b&&f(b),s&&f(s),m&&f(m)}}Object.assign(C,{srot:_});export{z as srot};
