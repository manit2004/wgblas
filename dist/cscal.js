import{shaderSources as W}from"./core.js";var d=`// cscal: x := alpha * x, complex. x is one interleaved f32 array
// (re0, im0, re1, im1, ...), matching Complex32Array/GpuVector's storage
// (and cuBLAS's cuComplex / stdlib's Complex64Array) \u2014 no repacking needed
// between JS and GPU.
//   (alphaRe + i*alphaIm)(re + i*im) = (alphaRe*re - alphaIm*im) + i*(alphaRe*im + alphaIm*re)

@group(0) @binding(0) var<storage, read_write> x: array<f32>;

struct Params {
  n:       u32,
  alphaRe: f32,
  alphaIm: f32,
  x_inc:   u32,
}

@group(0) @binding(1) var<uniform> params: Params;

const WGS: u32 = 64;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups) num_wg: vec3u,
) {
  for (var id = gid.x; id < params.n; id += num_wg.x * WGS) {
    let base = 2u * id * params.x_inc;
    // Both new parts need both old parts, so capture them before either write.
    let re = x[base];
    let im = x[base + 1u];
    x[base]      = params.alphaRe * re - params.alphaIm * im;
    x[base + 1u] = params.alphaRe * im + params.alphaIm * re;
  }
}
`;import{uploadBuffer as y,createParamsBuffer as G,stageReadback as N,destroyBuffers as p}from"./core.js";import{createBindGroup as B}from"./core.js";import{runComputePass as C,submit as _}from"./core.js";import{extractResult as E}from"./core.js";import{extractTimestamp as I}from"./core.js";import{getPipeline as v}from"./core.js";import{calcWorkgroups as R}from"./core.js";import{GpuVector as A}from"./core.js";import{Complex32 as k,Complex32Array as l}from"./core.js";import{interleaveComplex32 as P}from"./core.js";import{requireGpuDevice as S,requireSameDevice as V}from"./core.js";async function F(r,o,a,e,n){let t=e instanceof A;if(S(r),V(r,"cscal",{x:e}),!Number.isInteger(o)||!Number.isInteger(n))throw new Error("n and incx must be integers.");if(!(a instanceof k))throw new Error("alpha must be a Complex32.");if(Number.isNaN(a.re)||Number.isNaN(a.im))throw new Error("alpha must not be NaN.");if(!Number.isFinite(a.re)||!Number.isFinite(a.im))throw new Error("alpha must be finite.");if(n<=0)throw new Error("incx must be positive.");if(!(e instanceof l)&&!t)throw new Error("x must be a Complex32Array or GpuVector.");if(t&&e.dtype!==l)throw new Error("x must be a Complex32Array-backed GpuVector.");if(o<=0)return t?{}:{x:e};if(e.length<(o-1)*n+1)throw new Error("x does not have enough elements for the given n and incx.");let f=await v(r,"cscal"),i=null,s=null,m=null;try{i=t?e._buf:y(r,P(e),"cscal-x",!0),s=G(r,[{value:o,type:"u32"},{value:a.re,type:"f32"},{value:a.im,type:"f32"},{value:n,type:"u32"}],"cscal-params");let h=B(r,f.getBindGroupLayout(0),[i,s]),{commandEncoder:c,ts:w}=C(r,f,h,R(r,o));m=t?null:N(r,c,i),_(r,c);let u=await I(w);if(t)return u!==void 0?{gpuTimeMs:u}:{};let g=await E(m,Float32Array);m=null;let b=new l(g);return u!==void 0?{x:b,gpuTimeMs:u}:{x:b}}finally{!t&&i&&p(i),s&&p(s),m&&p(m)}}Object.assign(W,{cscal:d});export{F as cscal};
