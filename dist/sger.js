import{shaderSources as Z}from"./core.js";var A=`// sger: A := alpha * x * y^T + A  (rank-1 update, A is m\xD7n general/dense)

@group(0) @binding(0) var<storage, read>       x: array<f32>;
@group(0) @binding(1) var<storage, read>       y: array<f32>;
@group(0) @binding(2) var<storage, read_write> A: array<f32>;

struct Params {
  m:     u32,
  n:     u32,
  alpha: f32,
  incx:  u32,
  incy:  u32,
  lda:   u32,
}

@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;
// Aligned row walk \u2014 see ssyr.wgsl for why. Here it's lda padding that
// knocks row starts off the 128-byte boundary.
const ALIGN_MASK: u32 = ~31u;

fn update(idx: u32, xi: f32, col: u32) {
  A[idx] = xi * y[col * params.incy] + A[idx];
}

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v != 0.0\` can come out false for NaN \u2014 and a NaN entry must not skip its row.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
  for (var row = wgid.x; row < params.m; row += nwg.x) {
    let xi = params.alpha * x[row * params.incx];
    // Reference BLAS (and stdlib) skips a row whose x entry is 0 \u2014 leaving A's
    // row as it is, even where the other vector holds \xB1Infinity or NaN that
    // Infinity \xB7 0 would turn into NaN. Row here is the row-major frame's row:
    // for column-major A the routine swaps the vectors (ger) or reads the
    // transpose (syr, syr2), which is the column BLAS skips there.
    if (isZeroBits(x[row * params.incx])) { continue; }
    let row_base = row * params.lda;

    // 4-unrolled loop: each iteration issues 4 independent A/y accesses,
    // in aligned absolute indices.
    let first = row_base;
    let last = row_base + params.n;
    let aligned = first & ALIGN_MASK;
    let floor4 = aligned + ((last - aligned) / (4u * WGS)) * (4u * WGS);
    for (var base = aligned; base < floor4; base += 4u * WGS) {
      for (var k = 0u; k < 4u; k++) {
        let idx = base + k * WGS + lid.x;
        if (idx >= first) { update(idx, xi, idx - row_base); }
      }
    }
    // Scalar tail: at most 3*WGS elements left after the unrolled block.
    for (var idx = floor4 + lid.x; idx < last; idx += WGS) {
      if (idx >= first) { update(idx, xi, idx - row_base); }
    }
  }
}
`;var N=`// gather_strided: dst[i] = src[i * inc], i < n
// Packs a strided vector into a contiguous scratch buffer once, so an O(n\xB2)
// Level 2 kernel that re-reads the vector for every row reads it at unit
// stride instead of re-doing the scattered gather n times (see
// util/strided.mjs).

@group(0) @binding(0) var<storage, read>       src: array<f32>;
@group(0) @binding(1) var<storage, read_write> dst: array<f32>;

struct Params {
  n:   u32,
  inc: u32,
}

@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64u;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups)       nwg: vec3u,
) {
  for (var i = gid.x; i < params.n; i += nwg.x * WGS) {
    dst[i] = src[i * params.inc];
  }
}
`;import{uploadBuffer as v,createParamsBuffer as F,stageReadback as L,destroyBuffers as c}from"./core.js";import{createBindGroup as M}from"./core.js";import{runComputePasses as V,submit as R}from"./core.js";import{gatherStridedPass as C}from"./core.js";import{extractResult as D}from"./core.js";import{extractTimestamp as T}from"./core.js";import{getPipeline as q}from"./core.js";import{GpuVector as E}from"./core.js";import{GpuMatrix as z}from"./core.js";import{requireGpuDevice as K,requireSameDevice as O}from"./core.js";async function U(t,a,o,m,i,l,s,u,e,d,x="row-major"){let r=e instanceof z;if(K(t),O(t,"sger",{A:e,x:i,y:s}),x!=="row-major"&&x!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof m!="number")throw new Error("alpha must be a number.");if(Number.isNaN(m))throw new Error("alpha must not be NaN.");if(!Number.isFinite(m))throw new Error("alpha must be finite.");if(!Number.isInteger(a)||!Number.isInteger(o)||!Number.isInteger(l)||!Number.isInteger(u)||!Number.isInteger(d))throw new Error("m, n, incx, incy, and lda must be integers.");if(l<=0||u<=0)throw new Error("incx and incy must be positive.");if(!r&&!(e instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(r&&d!==e.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(r&&(e.rows<a||e.cols<o))throw new Error("A is too small for the given m and n.");(r?e.layout:x)==="column-major"&&([a,o]=[o,a],[i,s]=[s,i],[l,u]=[u,l]);let f=i instanceof E,p=s instanceof E;if(d<o)throw new Error("lda must be >= n.");if(!f&&!(i instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!p&&!(s instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(f!==p)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(f&&!r)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(r&&!f)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(r&&f&&e._buf===i._buf)throw new Error("A and x must not reference the same GPU buffer.");if(r&&p&&e._buf===s._buf)throw new Error("A and y must not reference the same GPU buffer.");if(a<0||o<0)throw new Error("m and n must be non-negative.");if(a===0||o===0)return r?{}:{A:e};if(!r&&e.length<(a-1)*d+o)throw new Error("A does not have enough elements for the given m, n, and lda.");if(i.length<(a-1)*l+1)throw new Error("x does not have enough elements for the given m and incx.");if(s.length<(o-1)*u+1)throw new Error("y does not have enough elements for the given n and incy.");if(m===0)return r?{}:{A:e};let G=await q(t,"sger"),h=null,w=null,g=null,b=null,n=null;try{h=f?i._buf:v(t,i,"sger-x",!1),w=p?s._buf:v(t,s,"sger-y",!1),g=r?e._buf:v(t,e,"sger-A",!0),u>1&&(n=await C(t,w,o,u,"sger-y-packed")),b=F(t,[{value:a,type:"u32"},{value:o,type:"u32"},{value:m,type:"f32"},{value:l,type:"u32"},{value:n?1:u,type:"u32"},{value:d,type:"u32"}],"sger-params");let S=M(t,G.getBindGroupLayout(0),[h,n?n.buffer:w,g,b]),B=Math.min(a,t.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:_,ts:P}=V(t,[...n?[n.pass]:[],{pipeline:G,bindGroup:S,workgroups:B}]),I=r?null:L(t,_,g);R(t,_);let y=await T(P);if(r)return y!==void 0?{gpuTimeMs:y}:{};let k=await D(I,Float32Array);return y!==void 0?{A:k,gpuTimeMs:y}:{A:k}}finally{!f&&h&&c(h),!p&&w&&c(w),!r&&g&&c(g),b&&c(b),n&&c(n.buffer,n.params)}}Object.assign(Z,{sger:A,gather_strided:N});export{U as sger};
