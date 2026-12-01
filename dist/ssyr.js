import{shaderSources as K}from"./core.js";var y=`// ssyr: A := alpha * x * x^T + A  (symmetric rank-1 update)
// A is n\xD7n symmetric; only the triangle specified by uplo is referenced/updated,
// the other triangle is implied by symmetry (not touched).

@group(0) @binding(0) var<storage, read>       x: array<f32>;
@group(0) @binding(1) var<storage, read_write> A: array<f32>;

struct Params {
  n:     u32,
  alpha: f32,
  incx:  u32,
  lda:   u32,
  uplo:  u32,  // 0 = lower, 1 = upper
}

@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64u;
// Rows are walked in absolute index space starting from the row's first
// stored element rounded down to a 128-byte (32-float) boundary, so each
// warp's 32 lanes land in exactly one cache line whatever the row offset
// (upper starts at column \`row\`) or lda padding. Lanes before the true start
// are masked off. Unaligned starts measured ~1.8x slower than aligned ones.
const ALIGN_MASK: u32 = ~31u;

fn update(idx: u32, xi: f32, col: u32) {
  A[idx] = xi * x[col * params.incx] + A[idx];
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
  for (var row = wgid.x; row < params.n; row += nwg.x) {
    let xi = params.alpha * x[row * params.incx];
    // Reference BLAS (and stdlib) skips a row whose x entry is 0 \u2014 leaving A's
    // row as it is, even where the other vector holds \xB1Infinity or NaN that
    // Infinity \xB7 0 would turn into NaN. Row here is the row-major frame's row:
    // for column-major A the routine swaps the vectors (ger) or reads the
    // transpose (syr, syr2), which is the column BLAS skips there.
    if (isZeroBits(x[row * params.incx])) { continue; }
    let row_base = row * params.lda;

    // Stored-triangle column range for this row: lower [0,row], upper [row,n).
    var colStart: u32;
    var colEnd: u32;
    if params.uplo == 1u {
      colStart = row;
      colEnd = params.n;
    } else {
      colStart = 0u;
      colEnd = row + 1u;
    }

    // 4-unrolled loop over the stored range, in aligned absolute indices.
    let first = row_base + colStart;
    let last = row_base + colEnd;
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
`;var v=`// gather_strided: dst[i] = src[i * inc], i < n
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
`;import{uploadBuffer as G,createParamsBuffer as P,stageReadback as L,destroyBuffers as c}from"./core.js";import{createBindGroup as W}from"./core.js";import{runComputePasses as j,submit as I}from"./core.js";import{gatherStridedPass as M}from"./core.js";import{extractResult as F}from"./core.js";import{extractTimestamp as R}from"./core.js";import{getPipeline as V}from"./core.js";import{GpuVector as C}from"./core.js";import{GpuMatrix as D}from"./core.js";import{requireGpuDevice as T,requireSameDevice as q}from"./core.js";async function z(t,d,o,u,i,s,e,f,h="row-major"){let n=i instanceof C,r=e instanceof D;if(T(t),q(t,"ssyr",{A:e,x:i}),d!=="lower"&&d!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(h!=="row-major"&&h!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(o)||!Number.isInteger(s)||!Number.isInteger(f))throw new Error("n, incx, and lda must be integers.");if(typeof u!="number")throw new Error("alpha must be a number.");if(Number.isNaN(u))throw new Error("alpha must not be NaN.");if(!Number.isFinite(u))throw new Error("alpha must be finite.");if(s<=0)throw new Error("incx must be positive.");if(f<o)throw new Error("lda must be >= n.");if(!r&&!(e instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!n&&!(i instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(n&&!r)throw new Error("A must be a GpuMatrix when x is a GpuVector.");if(r&&!n)throw new Error("x must be a GpuVector when A is a GpuMatrix.");if(r&&n&&e._buf===i._buf)throw new Error("A and x must not reference the same GPU buffer.");if(r&&f!==e.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(r&&(e.rows<o||e.cols<o))throw new Error("A is too small for the given n.");if(o<0)throw new Error("n must be non-negative.");if(o===0)return r?{}:{A:e};if(!r&&e.length<(o-1)*f+o)throw new Error("A does not have enough elements for the given n and lda.");if(i.length<(o-1)*s+1)throw new Error("x does not have enough elements for the given n and incx.");let k=(r?e.layout:h)==="column-major"?d==="upper":d==="lower";if(u===0)return r?{}:{A:e};let g=await V(t,"ssyr"),l=null,m=null,p=null,a=null;try{l=n?i._buf:G(t,i,"ssyr-x",!1),m=r?e._buf:G(t,e,"ssyr-A",!0),s>1&&(a=await M(t,l,o,s,"ssyr-x-packed")),p=P(t,[{value:o,type:"u32"},{value:u,type:"f32"},{value:a?1:s,type:"u32"},{value:f,type:"u32"},{value:k?0:1,type:"u32"}],"ssyr-params");let _=W(t,g.getBindGroupLayout(0),[a?a.buffer:l,m,p]),E=Math.min(o,t.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:b,ts:S}=j(t,[...a?[a.pass]:[],{pipeline:g,bindGroup:_,workgroups:E}]),N=r?null:L(t,b,m);I(t,b);let w=await R(S);if(r)return w!==void 0?{gpuTimeMs:w}:{};let x=await F(N,Float32Array);return w!==void 0?{A:x,gpuTimeMs:w}:{A:x}}finally{!n&&l&&c(l),!r&&m&&c(m),p&&c(p),a&&c(a.buffer,a.params)}}Object.assign(K,{ssyr:y,gather_strided:v});export{z as ssyr};
