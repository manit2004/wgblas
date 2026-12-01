import{shaderSources as mr}from"./core.js";var N=`// ssymv (pass 1 of 2): y = alpha * A * x + beta * y, A n\xD7n symmetric with only
// its lower (uplo=0) or upper (uplo=1) triangle stored.
//
// Tiled over the stored triangle: one workgroup per TILE\xD7TILE tile, read once
// with coalesced loads into registers, then applied twice \u2014 as tile\xB7x (to the
// tile's rows) and, for off-diagonal tiles, as tile\u1D40\xB7x (to its columns: the
// mirrored half A[j,i] = A[i,j]). So A is read once, half of n\xB2, and never
// through a strided column walk. (The per-row kernel this replaced read all
// n\xB2 elements, the mirrored half lda-strided.)
//
// Several tiles feed the same rows, and WGSL has no f32 atomics, so each
// contribution goes to its own partial slot and reduce_partials.wgsl sums
// them and applies alpha/beta. With p >= q the stored-block pair of a tile:
// the tile adds slot q to block p's rows and slot p to block q's rows (one
// slot only, p, when p == q). Every (block, slot) pair is written exactly
// once, so \`partial\` needs no clearing.
//
// x must be unit-stride (ssymv.mjs packs a strided x first).

@group(0) @binding(0) var<storage, read>       A: array<f32>;
@group(0) @binding(1) var<storage, read>       x: array<f32>;
@group(0) @binding(2) var<storage, read_write> partial: array<f32>;

struct Params {
  n:         u32,
  lda:       u32,
  uplo:      u32,  // 0 = lower, 1 = upper
  numBlocks: u32,
}

@group(0) @binding(3) var<uniform> params: Params;

const TILE: u32 = 32u;
const ROWS_PER_THREAD: u32 = 4u; // TILE / workgroup height (8)

var<workgroup> xr: array<f32, 32>;       // x over the tile's rows
var<workgroup> xc: array<f32, 32>;       // x over the tile's columns
var<workgroup> rowRed: array<f32, 1056>; // TILE x (TILE+1): per-element row products
var<workgroup> rowRed2: array<f32, 256>; // TILE x 8: row partials, 4 columns each
var<workgroup> colRed: array<f32, 256>;  // 8 x TILE: column partials, 4 rows each

@compute @workgroup_size(32, 8)
fn main(
  @builtin(workgroup_id)           wid: vec3u,
  @builtin(num_workgroups)         nwg: vec3u,
  @builtin(local_invocation_index) tid: u32,
  @builtin(local_invocation_id)    lid: vec3u,
) {
  // Only the stored triangle's tiles are dispatched: linear tile index t over
  // T(T+1)/2 tiles (laid out 2D to stay under the per-dimension limit) \u2192 the
  // block pair (p, q), q <= p, row by row: t = p(p+1)/2 + q.
  let t = wid.y * nwg.x + wid.x;
  if (t >= params.numBlocks * (params.numBlocks + 1u) / 2u) { return; } // whole workgroup: uniform
  var p = u32((sqrt(8.0 * f32(t) + 1.0) - 1.0) * 0.5);
  // f32 sqrt can land one off near a row boundary \u2014 correct it exactly.
  if (p * (p + 1u) / 2u > t) { p -= 1u; }
  if ((p + 1u) * (p + 2u) / 2u <= t) { p += 1u; }
  let q = t - p * (p + 1u) / 2u;

  let n = params.n;
  let lower = params.uplo == 0u;
  let diag = p == q;
  // Stored tile at block (p, q) for lower, (q, p) for upper.
  let rb = select(q, p, lower);
  let cb = select(p, q, lower);
  let r0 = rb * TILE;
  let c0 = cb * TILE;
  let tx = lid.x;
  let ty = lid.y;

  if (ty == 0u) { xr[tx] = select(0.0, x[min(r0 + tx, n - 1u)], r0 + tx < n); }
  if (ty == 1u) { xc[tx] = select(0.0, x[min(c0 + tx, n - 1u)], c0 + tx < n); }
  workgroupBarrier();

  // Each thread loads rows ty, ty+8, ty+16, ty+24 of column tx \u2014 32 lanes per
  // row, so each warp reads one contiguous 128-byte row segment \u2014 and keeps
  // them in registers. A diagonal tile has only one triangle stored: a stored
  // element feeds its own row, a strictly-stored one also feeds its mirror
  // (column) \u2014 the same two sums as an off-diagonal tile, just masked.
  var colPart = 0.0f;
  for (var k = 0u; k < ROWS_PER_THREAD; k++) {
    let r = ty + 8u * k;
    let gr = r0 + r;
    let gc = c0 + tx;
    let a = select(0.0, A[min(gr, n - 1u) * params.lda + min(gc, n - 1u)], gr < n && gc < n);
    let stored = !diag || select(tx >= r, tx <= r, lower);
    let strict = !diag || select(tx > r, tx < r, lower);
    rowRed[r * (TILE + 1u) + tx] = select(0.0, a, stored) * xc[tx];
    colPart += select(0.0, a, strict) * xr[r];
  }
  colRed[ty * TILE + tx] = colPart;
  workgroupBarrier();

  // Row sums: 8 lanes per row each add 4 columns, then one lane adds the 8.
  let row = tid / 8u;
  let seg = tid % 8u;
  let base = row * (TILE + 1u) + seg * 4u;
  rowRed2[row * 8u + seg] = (rowRed[base] + rowRed[base + 1u]) + (rowRed[base + 2u] + rowRed[base + 3u]);
  workgroupBarrier();

  if (ty == 0u) {
    var rs = 0.0f;
    var cs = 0.0f;
    for (var k = 0u; k < 8u; k++) {
      rs += rowRed2[tx * 8u + k];
      cs += colRed[k * TILE + tx];
    }
    if (diag) {
      // Both sums land on the same rows (and slot) for a diagonal tile.
      if (r0 + tx < n) { partial[p * n + r0 + tx] = rs + cs; }
    } else {
      // tile \xB7 x \u2192 the tile's rows (block rb), slot cb
      if (r0 + tx < n) { partial[cb * n + r0 + tx] = rs; }
      // tile\u1D40 \xB7 x \u2192 the tile's columns (block cb), slot rb
      if (c0 + tx < n) { partial[rb * n + c0 + tx] = cs; }
    }
  }
}
`;var W=`// reduce_partials: y[i] = alpha * \u03A3_c partial[c*n + i] + beta * y[i]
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
`;var j=`// gather_strided: dst[i] = src[i * inc], i < n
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
`;import{uploadBuffer as B,createParamsBuffer as M,createStorageBuffer as J,stageReadback as Q,destroyBuffers as n}from"./core.js";import{createBindGroup as F}from"./core.js";import{runComputePasses as Z,submit as $}from"./core.js";import{requireWorkgroupCount as rr}from"./core.js";import{gatherStridedPass as er}from"./core.js";import{betaScalePass as tr}from"./core.js";import{WGS as or,SSYMV_TILE as ar}from"./core.js";import{extractResult as sr}from"./core.js";import{extractTimestamp as ir}from"./core.js";import{getPipeline as V}from"./core.js";import{GpuVector as D}from"./core.js";import{GpuMatrix as nr}from"./core.js";import{requireGpuDevice as ur,requireSameDevice as lr}from"./core.js";async function pr(r,b,e,p,t,f,u,d,m,o,w,G="row-major"){let l=u instanceof D,s=o instanceof D,a=t instanceof nr;if(ur(r),lr(r,"ssymv",{A:t,x:u,y:o}),b!=="lower"&&b!=="upper")throw new Error("uplo must be 'lower' or 'upper'.");if(G!=="row-major"&&G!=="column-major")throw new Error("layout must be 'row-major' or 'column-major'.");if(!Number.isInteger(e)||!Number.isInteger(d)||!Number.isInteger(w)||!Number.isInteger(f))throw new Error("n, incx, incy, and lda must be integers.");if(typeof p!="number")throw new Error("alpha must be a number.");if(Number.isNaN(p))throw new Error("alpha must not be NaN.");if(!Number.isFinite(p))throw new Error("alpha must be finite.");if(typeof m!="number")throw new Error("beta must be a number.");if(Number.isNaN(m))throw new Error("beta must not be NaN.");if(!Number.isFinite(m))throw new Error("beta must be finite.");if(d<=0||w<=0)throw new Error("incx and incy must be positive.");if(f<e)throw new Error("lda must be >= n.");if(!a&&!(t instanceof Float32Array))throw new Error("A must be a Float32Array or GpuMatrix.");if(!l&&!(u instanceof Float32Array))throw new Error("x must be a Float32Array or GpuVector.");if(!s&&!(o instanceof Float32Array))throw new Error("y must be a Float32Array or GpuVector.");if(l!==s)throw new Error("x and y must be the same type (both Float32Array or both GpuVector).");if(l&&!a)throw new Error("A must be a GpuMatrix when x and y are GpuVectors.");if(a&&!l)throw new Error("x and y must be GpuVectors when A is a GpuMatrix.");if(l&&u._buf===o._buf)throw new Error("x and y must not reference the same GPU buffer when both are GpuVectors.");if(a&&f!==t.lda)throw new Error("lda must match A.lda when A is a GpuMatrix.");if(a&&(t.rows<e||t.cols<e))throw new Error("A is too small for the given n.");if(e<0)throw new Error("n must be non-negative.");if(e===0)return s?{}:{y:o};if(!a&&t.length<(e-1)*f+e)throw new Error("A does not have enough elements for the given n and lda.");if(u.length<(e-1)*d+1)throw new Error("x does not have enough elements for the given n and incx.");if(o.length<(e-1)*w+1)throw new Error("y does not have enough elements for the given n and incy.");let O=(a?t.layout:G)==="column-major"?b==="upper":b==="lower";if(p===0&&m===1)return s?{}:{y:o};let L=p===0,I=L?null:await V(r,"ssymv"),P=L?null:await V(r,"reduce_partials"),h=Math.ceil(e/ar),x=null,g=null,c=null,v=null,y=null,k=null,i=null,E=null;try{c=s?o._buf:B(r,o,"ssymv-y",!0);let T;if(L)E=await tr(r,c,e,w,m,"ssymv-scale"),T=[E.pass];else{x=a?t._buf:B(r,t,"ssymv-A",!1),g=l?u._buf:B(r,u,"ssymv-x",!1),d>1&&(i=await er(r,g,e,d,"ssymv-x-packed")),y=J(r,h*e*4,"ssymv-partials"),v=M(r,[{value:e,type:"u32"},{value:f,type:"u32"},{value:O?0:1,type:"u32"},{value:h,type:"u32"}],"ssymv-params"),k=M(r,[{value:e,type:"u32"},{value:h,type:"u32"},{value:w,type:"u32"},{value:p,type:"f32"},{value:m,type:"f32"}],"ssymv-reduce-params");let A=h*(h+1)/2,H=r.limits.maxComputeWorkgroupsPerDimension,q=Math.min(A,H),Y=rr(r,Math.ceil(A/q),"ssymv","y");T=[...i?[i.pass]:[],{pipeline:I,bindGroup:F(r,I.getBindGroupLayout(0),[x,i?i.buffer:g,y,v]),workgroups:{x:q,y:Y}},{pipeline:P,bindGroup:F(r,P.getBindGroupLayout(0),[y,c,k]),workgroups:Math.min(Math.ceil(e/or),r.limits.maxComputeWorkgroupsPerDimension)}]}let{commandEncoder:R,ts:C}=Z(r,T),z=s?null:Q(r,R,c);$(r,R);let _=await ir(C);if(s)return _!==void 0?{gpuTimeMs:_}:{};let S=await sr(z,Float32Array);return _!==void 0?{y:S,gpuTimeMs:_}:{y:S}}finally{!a&&x&&n(x),!l&&g&&n(g),!s&&c&&n(c),v&&n(v),y&&n(y),k&&n(k),i&&n(i.buffer,i.params),E&&n(...E.buffers)}}Object.assign(mr,{ssymv:N,reduce_partials:W,gather_strided:j});export{pr as ssymv};
