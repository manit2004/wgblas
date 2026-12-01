import{shaderSources as cr}from"./core.js";var V=`// strmv: y = A * x \u2014 strmv's no-transpose path (transpose runs strmv_t.wgsl).
// A is n\xD7n triangular, lower (uplo=0) or upper (uplo=1) triangle stored.
// diag=1 (unit) treats the diagonal as 1 without reading A's diagonal values.
// One workgroup per row, grid-stride outer loop.

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read>       x: array<f32>;
@group(0) @binding(2) var<storage, read_write> y: array<f32>;

struct Params {
  n:     u32,
  incx:  u32,
  incy:  u32,
  lda:   u32,
  trans: u32,  // unused \u2014 always 0 here; kept so the Params layout is unchanged
  uplo:  u32,  // 0 = lower, 1 = upper
  diag:  u32,  // 0 = non-unit, 1 = unit
}

@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;
var<workgroup> scratch: array<f32, 64>;
const ALIGN_MASK: u32 = ~31u;

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
  for (var i = wgid.x; i < params.n; i += nwg.x) {
    var acc = 0.0f;

    // y[i] = \u03A3_j A[i,j] * x[j] over the stored range: lower j <= i, upper j >= i.
    // Walked in aligned absolute indices \u2014 see ssyr.wgsl for why.
    let row_base = i * params.lda;
    let first = row_base + select(i, 0u, params.uplo == 0u);
    let last = row_base + select(params.n, i + 1u, params.uplo == 0u);
    for (var idx = (first & ALIGN_MASK) + lid.x; idx < last; idx += WGS) {
      if (idx >= first) {
        let j = idx - row_base;
        // unit diagonal: use 1 instead of A's actual diagonal value
        let aVal = select(A[idx], 1.0, params.diag == 1u && j == i);
        acc += aVal * x[j * params.incx];
      }
    }

    // Parallel reduction: 64 \u2192 1
    scratch[lid.x] = acc;
    workgroupBarrier();
    for (var stride = WGS >> 1u; stride > 0u; stride >>= 1u) {
      if lid.x < stride { scratch[lid.x] += scratch[lid.x + stride]; }
      workgroupBarrier();
    }

    if lid.x == 0u {
      y[ i * params.incy ] = scratch[0];
    }
  }
}
`;var C=`// strmv_t: y = A^T * x for triangular A \u2014 strmv's transpose path, in the
// kernel's row-major frame (strmv.mjs has already folded layout into
// uplo/trans). y[i] = \u03A3_j A[j,i] * x[j] over the stored range: j >= i for
// lower, j <= i for upper.
//
// One thread per output i (a column of A), so at each step j the 64 lanes
// of a workgroup read A[j*lda + i..i+63] \u2014 contiguous, coalesced. strmv.wgsl
// used one workgroup per i with lanes walking j, which strided every lane by
// lda (one memory transaction per element).
//
// Rows are split into chunks along wid.y (split-K) so there are enough
// workgroups in flight to saturate memory; each chunk writes its share to
// partial[chunk*n + i] and reduce_partials.wgsl sums them. With a single
// chunk (\`direct\` = 1) the result goes straight to y and no second pass runs.
//
// Lanes outside a column's stored range (or past n) keep loading \u2014 their
// term is selected to 0 \u2014 so the warp stays converged and coalesced.

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read>       x: array<f32>;
@group(0) @binding(2) var<storage, read_write> out: array<f32>; // y, or partials

struct Params {
  n:         u32,
  incx:      u32,
  incy:      u32,
  lda:       u32,
  uplo:      u32,  // 0 = lower, 1 = upper
  diag:      u32,  // 0 = non-unit, 1 = unit
  chunkRows: u32,
  direct:    u32,  // 1 = single chunk, write y directly
}

@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;

// \xB10 exactly, by its bits: WGSL lets a compiler assume no NaN, so a float
// comparison like \`v == 0.0\` can't be trusted to keep NaN out.
fn isZeroBits(v: f32) -> bool {
  return (bitcast<u32>(v) & 0x7fffffffu) == 0u;
}

fn term(j: u32, i: u32, ic: u32, iOK: bool) -> f32 {
  let inRange = select(j <= i, j >= i, params.uplo == 0u);
  var a = A[j * params.lda + ic];
  if (params.diag == 1u && j == i) { a = 1.0; }
  let xv = x[j * params.incx];
  // Reference BLAS (and stdlib) runs this transposed product column by column
  // and skips a column whose x entry is 0, so 0 \xB7 Infinity or 0 \xB7 NaN in that
  // column of A never happens: A is zeroed where x is, making the term 0 \xB7 0
  // (selecting the product away instead measured ~2x slower).
  a = select(a, 0.0, isZeroBits(xv));
  return select(0.0, a * xv, inRange && iOK);
}

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        wid: vec3u,
  @builtin(local_invocation_id) lid: vec3u,
) {
  let tileStart = wid.x * WGS;
  let i = tileStart + lid.x;
  let iOK = i < params.n;
  let ic = min(i, params.n - 1u); // in-bounds column for masked lanes

  // Rows this chunk covers, narrowed to what any column in the tile can use.
  let chunkStart = wid.y * params.chunkRows;
  var jStart = chunkStart;
  var jEnd = min(chunkStart + params.chunkRows, params.n);
  if (params.uplo == 0u) {
    jStart = max(jStart, tileStart);
  } else {
    jEnd = min(jEnd, tileStart + WGS);
  }

  var acc0 = 0.0f;
  var acc1 = 0.0f;
  var acc2 = 0.0f;
  var acc3 = 0.0f;
  var j = jStart;
  while (j + 3u < jEnd) {
    acc0 += term(j,      i, ic, iOK);
    acc1 += term(j + 1u, i, ic, iOK);
    acc2 += term(j + 2u, i, ic, iOK);
    acc3 += term(j + 3u, i, ic, iOK);
    j += 4u;
  }
  while (j < jEnd) {
    acc0 += term(j, i, ic, iOK);
    j += 1u;
  }

  if (iOK) {
    let acc = (acc0 + acc1) + (acc2 + acc3);
    if (params.direct == 1u) {
      out[i * params.incy] = acc;
    } else {
      out[wid.y * params.n + i] = acc;
    }
  }
}
`;var F=`// reduce_partials: y[i] = alpha * \u03A3_c partial[c*n + i] + beta * y[i]
// Second pass for the split-row (split-K) Level 2 kernels (strmv_t,
// sgemv_t): they spread one output's dot product across \`chunks\`
// workgroups for memory parallelism, each writing its share to its own
// partial slot (WGSL has no f32 atomics). Reads are coalesced across i.

@group(0) @binding(0) var<storage, read>       partial: array<f32>;
@group(0) @binding(1) var<storage, read_write> y: array<f32>;

struct Params {
  n:      u32,
  chunks: u32,
  incy:   u32,
  alpha:  f32,
  beta:   f32,
}

@group(0) @binding(2) var<uniform> params: Params;

const WGS: u32 = 64u;

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3u,
  @builtin(num_workgroups)       nwg: vec3u,
) {
  for (var i = gid.x; i < params.n; i += nwg.x * WGS) {
    var s = 0.0f;
    for (var c = 0u; c < params.chunks; c++) {
      s += partial[c * params.n + i];
    }
    let yi = i * params.incy;
    // BLAS beta==0 semantics: y is written, not accumulated \u2014 must not read y.
    // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
    // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
    let acc = select(params.alpha * s, 0.0, params.alpha == 0.0);
    y[yi] = select(acc, acc + params.beta * y[yi], params.beta != 0.0);
  }
}
`;var T=`// gather_strided: dst[i] = src[i * inc], i < n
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
`;import{uploadBuffer as E,createParamsBuffer as P,createStorageBuffer as rr,stageReadback as ar,destroyBuffers as c}from"./core.js";import{createBindGroup as B}from"./core.js";import{runComputePasses as er,submit as tr}from"./core.js";import{requireWorkgroupCount as z}from"./core.js";import{gatherStridedPass as or}from"./core.js";import{WGS as D,SPLITK_CHUNK_ROWS as U}from"./core.js";import{extractResult as ir}from"./core.js";import{extractTimestamp as sr}from"./core.js";import{getPipeline as q}from"./core.js";import{GpuVector as Z}from"./core.js";import{GpuMatrix as nr}from"./core.js";import{requireGpuDevice as ur,requireSameDevice as lr}from"./core.js";async function pr(r,b,x,W,a,e,m,n,f,o,d,G="row-major"){let u=n instanceof Z,s=o instanceof Z,t=e instanceof nr,S=W==="unit";if(ur(r),lr(r,"strmv",{A:e,x:n,y:o}),b!=="lower"&&b!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(x!=="no-transpose"&&x!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(!S&&W!=="non-unit")throw new Error("diag must be 'unit' or 'non-unit'.");if(G!=="row-major"&&G!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(a)||!Number.isInteger(f)||!Number.isInteger(d)||!Number.isInteger(m))throw new Error("n, incx, incy, and lda must be integers.");if(f<=0||d<=0)throw new Error("incx and incy must be positive.");if(m<a)throw new Error("lda must be >= n.");if(!t&&!(e instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!u&&!(n instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!s&&!(o instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(u!==s)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(u&&n._buf===o._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(u&&!t)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(t&&!u)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(t&&s&&e._buf===o._buf)throw new Error("A and y must not reference the same GPU buffer.");if(t&&m!==e.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(t&&(e.rows<a||e.cols<a))throw new Error("A is too small for the given n.");if(a<0)throw new Error("n must be non-negative.");if(a===0)return s?{}:{y:o};if(!t&&e.length<(a-1)*m+a)throw new Error("A does not have enough elements for the given n and lda.");if(n.length<(a-1)*f+1)throw new Error("x does not have enough elements for the given n and incx.");if(o.length<(a-1)*d+1)throw new Error("y does not have enough elements for the given n and incy.");let L=(t?e.layout:G)==="column-major",N=L?b==="upper":b==="lower",A=!(L?x==="transpose":x==="no-transpose"),l=A?Math.ceil(a/U):1,k=await q(r,A?"strmv_t":"strmv"),K=l>1?await q(r,"reduce_partials"):null,h=null,w=null,p=null,g=null,y=null,j=null,i=null;try{h=t?e._buf:E(r,e,"strmv-A",!1),w=u?n._buf:E(r,n,"strmv-x",!1),p=s?o._buf:E(r,o,"strmv-y",!0),f>1&&(i=await or(r,w,a,f,"strmv-x-packed"));let M=i?i.buffer:w,O=i?1:f,v;A?(l>1&&(y=rr(r,l*a*4,"strmv-partials"),j=P(r,[{value:a,type:"u32"},{value:l,type:"u32"},{value:d,type:"u32"},{value:1,type:"f32"},{value:0,type:"f32"}],"strmv-reduce-params")),g=P(r,[{value:a,type:"u32"},{value:O,type:"u32"},{value:d,type:"u32"},{value:m,type:"u32"},{value:N?0:1,type:"u32"},{value:S?1:0,type:"u32"},{value:U,type:"u32"},{value:l>1?0:1,type:"u32"}],"strmv-t-params"),v=[{pipeline:k,bindGroup:B(r,k.getBindGroupLayout(0),[h,M,y??p,g]),workgroups:{x:z(r,Math.ceil(a/D),"strmv","x"),y:z(r,l,"strmv","y")}}],l>1&&v.push({pipeline:K,bindGroup:B(r,K.getBindGroupLayout(0),[y,p,j]),workgroups:Math.min(Math.ceil(a/D),r.limits.maxComputeWorkgroupsPerDimension)})):(g=P(r,[{value:a,type:"u32"},{value:O,type:"u32"},{value:d,type:"u32"},{value:m,type:"u32"},{value:0,type:"u32"},{value:N?0:1,type:"u32"},{value:S?1:0,type:"u32"}],"strmv-params"),v=[{pipeline:k,bindGroup:B(r,k.getBindGroupLayout(0),[h,M,p,g]),workgroups:Math.min(a,r.limits.maxComputeWorkgroupsPerDimension)}]),i&&v.unshift(i.pass);let{commandEncoder:I,ts:H}=er(r,v),J=s?null:ar(r,I,p);tr(r,I);let _=await sr(H);if(s)return _!==void 0?{gpuTimeMs:_}:{};let R=await ir(J,Float32Array);return _!==void 0?{y:R,gpuTimeMs:_}:{y:R}}finally{!t&&h&&c(h),!u&&w&&c(w),!s&&p&&c(p),g&&c(g),y&&c(y),j&&c(j),i&&c(i.buffer,i.params)}}Object.assign(cr,{strmv:V,strmv_t:C,reduce_partials:F,gather_strided:T});export{pr as strmv};
