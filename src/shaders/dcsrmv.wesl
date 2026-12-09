// dcsrmv: scsrmv.wesl in double precision. Each double is two f32s (hi + lo),
// combined with ddAddProtected / ddMulProtected.
//
// Those functions barrier inside, so every thread must call them equally
// often, though rows differ in length. So each block first finds its longest
// row, and every thread loops that many times; past its own row's end a
// thread adds 0 * 0.

import package::f64::dekker::DD;
import package::f64::utils::add::ddAddProtected;
import package::f64::utils::multiply::ddMulProtected;

@group(0) @binding(0) var<storage, read>       rowPtr:   array<u32>;
@group(0) @binding(1) var<storage, read>       colIdx:   array<u32>;
@group(0) @binding(2) var<storage, read>       valuesHi: array<f32>;
@group(0) @binding(3) var<storage, read>       valuesLo: array<f32>;
@group(0) @binding(4) var<storage, read>       xHi:      array<f32>;
@group(0) @binding(5) var<storage, read>       xLo:      array<f32>;
@group(0) @binding(6) var<storage, read_write> yHi:      array<f32>;
@group(0) @binding(7) var<storage, read_write> yLo:      array<f32>;

struct Params {
  numRows:       u32,
  threadsPerRow: u32,
  numBlocks:     u32,
  incx:          u32,
  incy:          u32,
  alphaHi:       f32,
  alphaLo:       f32,
  betaHi:        f32,
  betaLo:        f32,
}
@group(0) @binding(8) var<uniform> params: Params;

const WGS: u32 = 64u;
var<workgroup> rowLengths:  array<u32, 64>;
var<workgroup> longestRow:  u32;
var<workgroup> partialSums: array<DD, 64>;

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        workgroupId:   vec3u,
  @builtin(local_invocation_id) threadId:      vec3u,
  @builtin(num_workgroups)      numWorkgroups: vec3u,
) {
  let me = threadId.x;
  let threadsPerRow = params.threadsPerRow;
  let laneInRow = me % threadsPerRow;
  let alpha = DD(params.alphaHi, params.alphaLo);
  let beta  = DD(params.betaHi, params.betaLo);
  let betaIsZero = params.betaHi == 0.0 && params.betaLo == 0.0;

  for (var block = workgroupId.x; block < params.numBlocks; block += numWorkgroups.x) {
    let row = block * (WGS / threadsPerRow) + me / threadsPerRow;
    let rowExists = row < params.numRows;
    let r = min(row, params.numRows - 1u);
    let start = select(0u, rowPtr[r], rowExists); // a missing row is empty
    let end   = select(0u, rowPtr[r + 1u], rowExists);

    // 1. The block's longest row (halving max), shared by every thread.
    rowLengths[me] = end - start;
    workgroupBarrier();
    for (var half = WGS / 2u; half > 0u; half /= 2u) {
      if (me < half) { rowLengths[me] = max(rowLengths[me], rowLengths[me + half]); }
      workgroupBarrier();
    }
    if (me == 0u) { longestRow = rowLengths[0]; }
    let steps = (workgroupUniformLoad(&longestRow) + threadsPerRow - 1u) / threadsPerRow;

    // 2. This thread's share of its row, padded with 0 * 0.
    var sum = DD(0.0, 0.0);
    for (var s = 0u; s < steps; s++) {
      let k = start + laneInRow + s * threadsPerRow;
      let inRow = k < end;
      let kk = select(0u, k, inRow);
      let col = colIdx[kk] * params.incx;
      let a  = DD(select(0.0, valuesHi[kk], inRow), select(0.0, valuesLo[kk], inRow));
      let xk = DD(select(0.0, xHi[col], inRow), select(0.0, xLo[col], inRow));
      sum = ddAddProtected(sum, ddMulProtected(a, xk, me), me);
    }

    // 3. Add the row's partial sums; threads sitting a round out add their
    //    own sum to itself and discard it, so every thread calls ddAdd.
    partialSums[me] = sum;
    workgroupBarrier();
    for (var half = threadsPerRow / 2u; half > 0u; half /= 2u) {
      let keep = laneInRow < half;
      let combined = ddAddProtected(partialSums[me], partialSums[select(me, me + half, keep)], me);
      workgroupBarrier();
      if (keep) { partialSums[me] = combined; }
      workgroupBarrier();
    }

    // 4. Every thread computes alpha * sum + beta * y; the row's first writes
    //    it. beta = 0: y is written, not read.
    let i = select(0u, row * params.incy, rowExists);
    let product  = ddMulProtected(alpha, partialSums[me - laneInRow], me);
    let withBeta = ddAddProtected(product, ddMulProtected(beta, DD(yHi[i], yLo[i]), me), me);
    if (rowExists && laneInRow == 0u) {
      yHi[i] = select(withBeta.hi, product.hi, betaIsZero);
      yLo[i] = select(withBeta.lo, product.lo, betaIsZero);
    }
    workgroupBarrier();
  }
}
