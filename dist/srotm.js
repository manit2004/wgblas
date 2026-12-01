import{shaderSources as z}from"./core.js";var G=`// srotm: applies modified Givens rotation H to vectors x and y.
// param[0] = flag: -1 (full H), 0 (unit diagonal), 1 (unit off-diagonal)
// param = [ flag, h11, h21, h12, h22 ]
// flag == -2 (identity/no-op) is handled in JS before dispatch reaches here.

@group(0) @binding(0) var<storage, read_write> x:     array<f32>;
@group(0) @binding(1) var<storage, read_write> y:     array<f32>;
@group(0) @binding(2) var<storage, read>       param: array<f32>;

struct Params {
  n:     u32,
  x_inc: u32,
  y_inc: u32,
}

@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups) num_wg: vec3u,
) {
  let flag = param[0];

  var h11: f32; var h12: f32;
  var h21: f32; var h22: f32;

  if (flag == -1.0) {
    // full 2x2 matrix
    h11 = param[1]; h21 = param[2];
    h12 = param[3]; h22 = param[4];
  } else if (flag == 0.0) {
    // diagonal fixed at 1
    h11 = 1.0;      h21 = param[2];
    h12 = param[3]; h22 = 1.0;
  } else if (flag == 1.0) {
    // flag == 1.0: off-diagonal fixed at +1 / -1
    h11 = param[1]; h21 = -1.0;
    h12 = 1.0;      h22 = param[4];
  }

  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let xi = x[id * params.x_inc];
    let yi = y[id * params.y_inc];
    x[id * params.x_inc] = h11 * xi + h12 * yi;
    y[id * params.y_inc] = h21 * xi + h22 * yi;
  }
}
`;import{uploadBuffer as w,createParamsBuffer as k,stageReadback as v,destroyBuffers as i}from"./core.js";import{createBindGroup as R}from"./core.js";import{runComputePass as V,submit as N}from"./core.js";import{extractTimestamp as W}from"./core.js";import{extractResult as E}from"./core.js";import{getPipeline as q}from"./core.js";import{calcWorkgroups as D}from"./core.js";import{GpuVector as A}from"./core.js";import{requireGpuDevice as H,requireSameDevice as T}from"./core.js";async function j(r,n,t,p,o,h,a){let e=t instanceof A,u=o instanceof A;if(H(r),T(r,"srotm",{x:t,y:o}),!Number.isInteger(n)||!Number.isInteger(p)||!Number.isInteger(h))throw new Error("n, incx, and incy must be integers.");if(!(a instanceof Float32Array)||a.length!==5)throw new Error("param must be a Float32Array of length 5.");if(a[0]!==-2&&a[0]!==-1&&a[0]!==0&&a[0]!==1)throw new Error("param[0] (flag) must be one of -2, -1, 0, or 1.");if(p<=0||h<=0)throw new Error("incx and incy must be positive.");if(!e&&!(t instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!u&&!(o instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(e!==u)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(n<=0||a[0]===-2)return e?{}:{x:t,y:o};if(t.length<(n-1)*p+1)throw new Error("x does not have enough elements for the given n and incx.");if(o.length<(n-1)*h+1)throw new Error("y does not have enough elements for the given n and incy.");let b=await q(r,"srotm"),f=null,s=null,g=null,d=null,m=null,l=null;try{f=e?t._buf:w(r,t,"srotm-x",!0),s=u?o._buf:w(r,o,"srotm-y",!0),g=w(r,a,"srotm-param",!1),d=k(r,[{value:n,type:"u32"},{value:p,type:"u32"},{value:h,type:"u32"}],"srotm-params");let B=R(r,b.getBindGroupLayout(0),[f,s,g,d]),{commandEncoder:y,ts:F}=V(r,b,B,D(r,n));m=e?null:v(r,y,f),l=u?null:v(r,y,s),N(r,y);let c=await W(F);if(e)return c!==void 0?{gpuTimeMs:c}:{};let P=E(m,Float32Array),I=E(l,Float32Array);m=null,l=null;let[x,_]=await Promise.all([P,I]);return c!==void 0?{x,y:_,gpuTimeMs:c}:{x,y:_}}finally{!e&&f&&i(f),!u&&s&&i(s),g&&i(g),d&&i(d),m&&i(m),l&&i(l)}}Object.assign(z,{srotm:G});export{j as srotm};
