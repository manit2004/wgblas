import{shaderSources as K}from"./core.js";var A=`// dswap: x <-> y, double-double (Dekker) f64 emulation of sswap. A swap is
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
`;import{uploadBuffer as b,createParamsBuffer as q,stageReadbackPair as E,destroyBuffers as n}from"./core.js";import{createBindGroup as z}from"./core.js";import{runComputePass as M,submit as T}from"./core.js";import{extractResultPair as F}from"./core.js";import{extractTimestamp as j}from"./core.js";import{getPipeline as C}from"./core.js";import{calcWorkgroups as O}from"./core.js";import{GpuVector as k}from"./core.js";import{splitDoubleDouble as P,mergeDoubleDoubleExact as v}from"./core.js";import{requireGpuDevice as X,requireSameDevice as Y}from"./core.js";async function J(r,i,e,u,t,s){let o=e instanceof k,l=t instanceof k;if(X(r),Y(r,"dswap",{x:e,y:t}),!Number.isInteger(i)||!Number.isInteger(u)||!Number.isInteger(s))throw new Error("n, incx, and incy must be integers.");if(u<=0||s<=0)throw new Error("incx and incy must be positive.");if(!(e instanceof Float64Array)&&!o)throw new Error("x must be a Float64Array or GpuVector.");if(!(t instanceof Float64Array)&&!l)throw new Error("y must be a Float64Array or GpuVector.");if(o&&e.dtype!==Float64Array)throw new Error("x must be a Float64Array-backed GpuVector.");if(l&&t.dtype!==Float64Array)throw new Error("y must be a Float64Array-backed GpuVector.");if(o!==l)throw new Error("x and y must be the same type (both Float64Array or both GpuVector).");if(i<=0)return o?{}:{x:e,y:t};if(e.length<(i-1)*u+1)throw new Error("x does not have enough elements for the given n and incx.");if(t.length<(i-1)*s+1)throw new Error("y does not have enough elements for the given n and incy.");let x=await C(r,"dswap"),f=null,p=null,m=null,d=null,g=null,w=null,y=null;try{if(o)f=e._buf,p=e._loBuf,m=t._buf,d=t._loBuf;else{let a=P(e),G=P(t);f=b(r,a.hi,"dswap-xHi",!0),p=b(r,a.lo,"dswap-xLo",!0),m=b(r,G.hi,"dswap-yHi",!0),d=b(r,G.lo,"dswap-yLo",!0)}g=q(r,[{value:i,type:"u32"},{value:u,type:"u32"},{value:s,type:"u32"}],"dswap-params");let D=z(r,x.getBindGroupLayout(0),[f,p,m,d,g]),{commandEncoder:h,ts:S}=M(r,x,D,O(r,i));w=o?null:E(r,h,f,p),y=l?null:E(r,h,m,d),T(r,h);let c=await j(S);if(o)return c!==void 0?{gpuTimeMs:c}:{};let{hi:V,lo:I}=await F(w);w=null;let{hi:R,lo:N}=await F(y);y=null;let _=Float64Array.from(e),B=Float64Array.from(t);for(let a=0;a<i;a++)_[a*u]=t[a*s],B[a*s]=e[a*u];let H=v(V,I,_),L=v(R,N,B);return c!==void 0?{x:H,y:L,gpuTimeMs:c}:{x:H,y:L}}finally{!o&&f&&n(f),!o&&p&&n(p),!l&&m&&n(m),!l&&d&&n(d),g&&n(g),w&&n(w),y&&n(y)}}Object.assign(K,{dswap:A});export{J as dswap};
