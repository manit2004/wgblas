import{shaderSources as ur}from"./core.js";var R=`// sgemv_n: y = alpha * A * x + beta * y  (A is m\xD7n row-major, no-transpose)
//
// One workgroup per output row, with a grid-stride outer loop so the shader
// still covers all rows when m exceeds maxComputeWorkgroupsPerDimension.
// Threads stride through A[row, :] and x with coalesced reads (consecutive
// threads \u2192 consecutive addresses). Four independent accumulators let the GPU
// pipeline memory requests across iterations (ILP=4), hiding the
// global-memory latency.

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read>       x: array<f32>;
@group(0) @binding(2) var<storage, read_write> y: array<f32>;

struct Params {
  m:     u32,
  n:     u32,
  alpha: f32,
  beta:  f32,
  incx:  u32,
  incy:  u32,
  lda:   u32,
}

@group(0) @binding(3) var<uniform> params: Params;

const WGS: u32 = 64u;
var<workgroup> scratch: array<f32, 64>;

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        wgid: vec3u,
  @builtin(local_invocation_id) lid:  vec3u,
  @builtin(num_workgroups)      nwg:  vec3u,
) {
  // Grid-stride loop: each workgroup handles ceil(m / nwg.x) rows.
  for (var row = wgid.x; row < params.m; row += nwg.x) {
    let row_base = row * params.lda;
    var acc0: f32 = 0.0;
    var acc1: f32 = 0.0;
    var acc2: f32 = 0.0;
    var acc3: f32 = 0.0;

    // 4-unrolled loop: each iteration issues 4 independent loads for A and x.
    // The accumulators are independent so the GPU can overlap the memory
    // requests rather than serialising them behind a dependency chain.
    let n4_floor = (params.n / (4u * WGS)) * (4u * WGS);
    for (var j: u32 = lid.x; j < n4_floor; j += 4u * WGS) {
      acc0 += A[row_base + j            ] * x[ j             * params.incx];
      acc1 += A[row_base + j +     WGS  ] * x[(j +     WGS)  * params.incx];
      acc2 += A[row_base + j + 2u * WGS ] * x[(j + 2u * WGS) * params.incx];
      acc3 += A[row_base + j + 3u * WGS ] * x[(j + 3u * WGS) * params.incx];
    }
    // Scalar tail: at most 3*WGS elements left after the unrolled block.
    for (var j: u32 = n4_floor + lid.x; j < params.n; j += WGS) {
      acc0 += A[row_base + j] * x[j * params.incx];
    }

    // Parallel reduction: 64 \u2192 32 \u2192 16 \u2192 8 \u2192 4 \u2192 2 \u2192 1
    scratch[lid.x] = acc0 + acc1 + acc2 + acc3;
    workgroupBarrier();
    for (var stride = WGS >> 1u; stride > 0u; stride >>= 1u) {
      if lid.x < stride {
        scratch[lid.x] += scratch[lid.x + stride];
      }
      workgroupBarrier();
    }

    if lid.x == 0u {
      let yi = row * params.incy;
      // BLAS beta==0 semantics: y is written, not accumulated \u2014 must not read y.
      // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
      // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
      let acc = select(params.alpha * scratch[0], 0.0, params.alpha == 0.0);
      y[yi] = select(acc, acc + params.beta * y[yi], params.beta != 0.0);
    }
    // All 64 threads must agree before the next row reuses scratch[].
    workgroupBarrier();
  }
}
`;var C=`// sgemv_t: y = alpha * A^T * x + beta * y  (A is m\xD7n row-major, transposed)
// One thread per column of A (one element of y, length n): at each row j the
// 64 lanes of a workgroup read A[j*lda + col..col+63] \u2014 contiguous, coalesced.
//
// Rows (length m) are split into chunks along wid.y (split-K): with only one
// thread per output, n=4096 is just 4096 threads each walking every row \u2014
// too few memory requests in flight to saturate bandwidth. Each chunk writes
// its share to partial[chunk*n + col] and reduce_partials.wgsl sums them and
// applies alpha/beta. A single chunk (\`direct\` = 1) skips the second pass and
// writes y here instead. Four independent accumulators keep A reads
// pipelined within a thread (ILP=4).

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read>       x: array<f32>;
@group(0) @binding(2) var<storage, read_write> out: array<f32>; // y, or partials

struct Params {
  m:         u32,
  n:         u32,
  alpha:     f32,
  beta:      f32,
  incx:      u32,
  incy:      u32,
  lda:       u32,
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

// Reference BLAS (and stdlib) runs this transposed product column by column
// and skips a column whose x entry is 0, so 0 \xB7 Infinity or 0 \xB7 NaN in that
// column of A never happens: a term with x = \xB10 is exactly 0 here.
// A is zeroed where x is (not the product selected away \u2014 measured 2x slower
// in strmv_t), making the term 0 \xB7 0.
fn term(a: f32, xv: f32) -> f32 {
  return select(a, 0.0, isZeroBits(xv)) * xv;
}

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        wid: vec3u,
  @builtin(local_invocation_id) lid: vec3u,
) {
  let col = wid.x * WGS + lid.x;
  if (col >= params.n) { return; } // no barriers below, so an early exit is safe

  let jStart = wid.y * params.chunkRows;
  let jEnd = min(jStart + params.chunkRows, params.m);

  var acc0: f32 = 0.0;
  var acc1: f32 = 0.0;
  var acc2: f32 = 0.0;
  var acc3: f32 = 0.0;
  var j = jStart;
  while (j + 3u < jEnd) {
    acc0 += term(A[ j       * params.lda + col], x[ j       * params.incx]);
    acc1 += term(A[(j + 1u) * params.lda + col], x[(j + 1u) * params.incx]);
    acc2 += term(A[(j + 2u) * params.lda + col], x[(j + 2u) * params.incx]);
    acc3 += term(A[(j + 3u) * params.lda + col], x[(j + 3u) * params.incx]);
    j += 4u;
  }
  while (j < jEnd) {
    acc0 += term(A[j * params.lda + col], x[j * params.incx]);
    j += 1u;
  }
  let sum = (acc0 + acc1) + (acc2 + acc3);

  if (params.direct == 1u) {
    let yi = col * params.incy;
    // BLAS beta==0 semantics: y is written, not accumulated \u2014 must not read y.
    // alpha = 0: the product term is exactly 0, as reference BLAS never reads the
    // operands then \u2014 so NaN or \xB1Infinity in them can't reach the result.
    let acc = select(params.alpha * sum, 0.0, params.alpha == 0.0);
    out[yi] = select(acc, acc + params.beta * out[yi], params.beta != 0.0);
  } else {
    out[wid.y * params.n + col] = sum;
  }
}
`;var T=`// reduce_partials: y[i] = alpha * \u03A3_c partial[c*n + i] + beta * y[i]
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
`;import{uploadBuffer as B,createParamsBuffer as W,createStorageBuffer as X,stageReadback as Y,destroyBuffers as d}from"./core.js";import{createBindGroup as P}from"./core.js";import{runComputePasses as $,submit as rr}from"./core.js";import{extractResult as er}from"./core.js";import{extractTimestamp as ar}from"./core.js";import{getPipeline as V}from"./core.js";import{requireWorkgroupCount as q}from"./core.js";import{betaScalePass as tr}from"./core.js";import{WGS as D,SPLITK_CHUNK_ROWS as O}from"./core.js";import{GpuVector as U}from"./core.js";import{GpuMatrix as or}from"./core.js";import{requireGpuDevice as sr,requireSameDevice as nr}from"./core.js";async function ir(r,g,a,e,i,t,h,l,y,u,o,m,E="row-major"){let s=t instanceof or,p=l instanceof U,n=o instanceof U;if(sr(r),nr(r,"sgemv",{A:t,x:l,y:o}),g!=="no-transpose"&&g!=="transpose")throw new Error("trans must be 'no-transpose' or 'transpose'.");if(E!=="row-major"&&E!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(typeof i!="number")throw new Error("alpha must be a number.");if(Number.isNaN(i))throw new Error("alpha must not be NaN.");if(!Number.isFinite(i))throw new Error("alpha must be finite.");if(typeof u!="number")throw new Error("beta must be a number.");if(Number.isNaN(u))throw new Error("beta must not be NaN.");if(!Number.isFinite(u))throw new Error("beta must be finite.");if(!Number.isInteger(a)||!Number.isInteger(e)||!Number.isInteger(y)||!Number.isInteger(m)||!Number.isInteger(h))throw new Error("m, n, incx, incy, and lda must be integers.");if(y<=0||m<=0)throw new Error("incx and incy must be positive.");if(!s&&!(t instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!p&&!(l instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!n&&!(o instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(p!==n)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(p&&!s)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(s&&!p)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(p&&l._buf===o._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(s&&n&&t._buf===o._buf)throw new Error("A and y must not reference the same GPU buffer.");if(s&&h!==t.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(s&&(t.rows<a||t.cols<e))throw new Error("A is too small for the given m and n.");if(a<0||e<0)throw new Error("m and n must be non-negative.");if(a===0||e===0)return n?{}:{y:o};(s?t.layout:E)==="column-major"&&([a,e]=[e,a],g=g==="no-transpose"?"transpose":"no-transpose");let b=g==="no-transpose",z=b?e:a,L=b?a:e;if(h<e)throw new Error("lda must be >= n.");if(!s&&t.length<(a-1)*h+e)throw new Error("A does not have enough elements for the given m, n, and lda.");if(l.length<(z-1)*y+1)throw new Error("x does not have enough elements for the given dimensions and incx.");if(o.length<(L-1)*m+1)throw new Error("y does not have enough elements for the given dimensions and incy.");if(i===0&&u===1)return n?{}:{y:o};let _=i===0,k=_?null:await V(r,b?"sgemv_n":"sgemv_t"),f=b?1:Math.ceil(a/O),I=!_&&f>1?await V(r,"reduce_partials"):null,v=null,x=null,c=null,w=null,j=null,A=null,S=null;try{c=n?o._buf:B(r,o,"sgemv-y",!0),_||(v=s?t._buf:B(r,t,"sgemv-A",!1),x=p?l._buf:B(r,l,"sgemv-x",!1));let G;_?(S=await tr(r,c,L,m,u,"sgemv-scale"),G=[S.pass]):b?(w=W(r,[{value:a,type:"u32"},{value:e,type:"u32"},{value:i,type:"f32"},{value:u,type:"f32"},{value:y,type:"u32"},{value:m,type:"u32"},{value:h,type:"u32"}],"sgemv-params"),G=[{pipeline:k,bindGroup:P(r,k.getBindGroupLayout(0),[v,x,c,w]),workgroups:Math.min(a,r.limits.maxComputeWorkgroupsPerDimension)}]):(f>1&&(j=X(r,f*e*4,"sgemv-partials"),A=W(r,[{value:e,type:"u32"},{value:f,type:"u32"},{value:m,type:"u32"},{value:i,type:"f32"},{value:u,type:"f32"}],"sgemv-reduce-params")),w=W(r,[{value:a,type:"u32"},{value:e,type:"u32"},{value:i,type:"f32"},{value:u,type:"f32"},{value:y,type:"u32"},{value:m,type:"u32"},{value:h,type:"u32"},{value:O,type:"u32"},{value:f>1?0:1,type:"u32"}],"sgemv-t-params"),G=[{pipeline:k,bindGroup:P(r,k.getBindGroupLayout(0),[v,x,j??c,w]),workgroups:{x:q(r,Math.ceil(e/D),"sgemv","x"),y:q(r,f,"sgemv","y")}}],f>1&&G.push({pipeline:I,bindGroup:P(r,I.getBindGroupLayout(0),[j,c,A]),workgroups:Math.min(Math.ceil(e/D),r.limits.maxComputeWorkgroupsPerDimension)}));let{commandEncoder:F,ts:K}=$(r,G),Z=n?null:Y(r,F,c);rr(r,F);let N=await ar(K);if(n)return N!==void 0?{gpuTimeMs:N}:{};let M=await er(Z,Float32Array);return N!==void 0?{y:M,gpuTimeMs:N}:{y:M}}finally{!s&&v&&d(v),!p&&x&&d(x),!n&&c&&d(c),w&&d(w),j&&d(j),A&&d(A),S&&d(...S.buffers)}}Object.assign(ur,{sgemv_n:R,sgemv_t:C,reduce_partials:T});export{ir as sgemv};
