import{shaderSources as J}from"./core.js";var A=`// ssyr2: A := alpha * x * y^T + alpha * y * x^T + A  (symmetric rank-2 update)
// A is n\xD7n symmetric; only the triangle specified by uplo is referenced/updated,
// the other triangle is implied by symmetry (not touched).

@group(0) @binding(0) var<storage, read>       x: array<f32>;
@group(0) @binding(1) var<storage, read>       y: array<f32>;
@group(0) @binding(2) var<storage, read_write> A: array<f32>;

struct Params {
  n:     u32,
  alpha: f32,
  incx:  u32,
  incy:  u32,
  lda:   u32,
  uplo:  u32,  // 0 = lower, 1 = upper
}

@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;
// Aligned row walk \u2014 see ssyr.wgsl for why.
const ALIGN_MASK: u32 = ~31u;

fn update(idx: u32, xi: f32, yi: f32, col: u32) {
  A[idx] = xi * y[col * params.incy] + yi * x[col * params.incx] + A[idx];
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
    let yi = params.alpha * y[row * params.incy];
    // Reference BLAS (and stdlib) skips a row whose x and y entries are both 0 \u2014 leaving A's
    // row as it is, even where the other vector holds \xB1Infinity or NaN that
    // Infinity \xB7 0 would turn into NaN. Row here is the row-major frame's row:
    // for column-major A the routine swaps the vectors (ger) or reads the
    // transpose (syr, syr2), which is the column BLAS skips there.
    if (isZeroBits(x[row * params.incx]) && isZeroBits(y[row * params.incy])) { continue; }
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
        if (idx >= first) { update(idx, xi, yi, idx - row_base); }
      }
    }
    // Scalar tail: at most 3*WGS elements left after the unrolled block.
    for (var idx = floor4 + lid.x; idx < last; idx += WGS) {
      if (idx >= first) { update(idx, xi, yi, idx - row_base); }
    }
  }
}
`;var S=`// gather_strided: dst[i] = src[i * inc], i < n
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
`;import{uploadBuffer as G,createParamsBuffer as V,stageReadback as R,destroyBuffers as m}from"./core.js";import{createBindGroup as T}from"./core.js";import{runComputePasses as C,submit as D}from"./core.js";import{gatherStridedPass as N}from"./core.js";import{extractResult as U}from"./core.js";import{extractTimestamp as Z}from"./core.js";import{getPipeline as q}from"./core.js";import{GpuVector as B}from"./core.js";import{GpuMatrix as z}from"./core.js";import{requireGpuDevice as K,requireSameDevice as O}from"./core.js";async function H(e,g,t,p,s,f,n,l,o,w,v="row-major"){let u=s instanceof B,d=n instanceof B,r=o instanceof z;if(K(e),O(e,"ssyr2",{A:o,x:s,y:n}),g!=="lower"&&g!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(v!=="row-major"&&v!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(t)||!Number.isInteger(f)||!Number.isInteger(l)||!Number.isInteger(w))throw new Error("n, incx, incy, and lda must be integers.");if(typeof p!="number")throw new Error("alpha must be a number.");if(Number.isNaN(p))throw new Error("alpha must not be NaN.");if(!Number.isFinite(p))throw new Error("alpha must be finite.");if(f<=0||l<=0)throw new Error("incx and incy must be positive.");if(w<t)throw new Error("lda must be >= n.");if(!r&&!(o instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!u&&!(s instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!d&&!(n instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(u!==d)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(u&&!r)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(r&&!u)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(r&&u&&o._buf===s._buf)throw new Error("A and x must not reference the same GPU buffer.");if(r&&d&&o._buf===n._buf)throw new Error("A and y must not reference the same GPU buffer.");if(u&&s._buf===n._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(r&&w!==o.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(r&&(o.rows<t||o.cols<t))throw new Error("A is too small for the given n.");if(t<0)throw new Error("n must be non-negative.");if(t===0)return r?{}:{A:o};if(!r&&o.length<(t-1)*w+t)throw new Error("A does not have enough elements for the given n and lda.");if(s.length<(t-1)*f+1)throw new Error("x does not have enough elements for the given n and incx.");if(n.length<(t-1)*l+1)throw new Error("y does not have enough elements for the given n and incy.");let P=(r?o.layout:v)==="column-major"?g==="upper":g==="lower";if(p===0)return r?{}:{A:o};let _=await q(e,"ssyr2"),c=null,h=null,b=null,y=null,a=null,i=null;try{c=u?s._buf:G(e,s,"ssyr2-x",!1),h=d?n._buf:G(e,n,"ssyr2-y",!1),b=r?o._buf:G(e,o,"ssyr2-A",!0),f>1&&(a=await N(e,c,t,f,"ssyr2-x-packed")),l>1&&(i=await N(e,h,t,l,"ssyr2-y-packed")),y=V(e,[{value:t,type:"u32"},{value:p,type:"f32"},{value:a?1:f,type:"u32"},{value:i?1:l,type:"u32"},{value:w,type:"u32"},{value:P?0:1,type:"u32"}],"ssyr2-params");let I=T(e,_.getBindGroupLayout(0),[a?a.buffer:c,i?i.buffer:h,b,y]),W=Math.min(t,e.limits.maxComputeWorkgroupsPerDimension),{commandEncoder:E,ts:j}=C(e,[...a?[a.pass]:[],...i?[i.pass]:[],{pipeline:_,bindGroup:I,workgroups:W}]),L=r?null:R(e,E,b);D(e,E);let x=await Z(j);if(r)return x!==void 0?{gpuTimeMs:x}:{};let k=await U(L,Float32Array);return x!==void 0?{A:k,gpuTimeMs:x}:{A:k}}finally{!u&&c&&m(c),!d&&h&&m(h),!r&&b&&m(b),y&&m(y),a&&m(a.buffer,a.params),i&&m(i.buffer,i.params)}}Object.assign(J,{ssyr2:A,gather_strided:S});export{H as ssyr2};
