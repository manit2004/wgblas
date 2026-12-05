// scsrmv: y = alpha * A * x + beta * y, A sparse in CSR form.
//
//   A = [1 0 2 0]   values = [1, 2, 3, 4, 5]   nonzeros, row by row
//       [0 0 0 0]   colIdx = [0, 2, 1, 2, 3]   column of each
//       [0 3 4 5]   rowPtr = [0, 2, 2, 5]      row i = entries rowPtr[i] .. rowPtr[i+1]
//
// Each row gets threadsPerRow threads (1 to 64); thread t of a row takes its
// entries t, t + threadsPerRow, ... So a workgroup of 64 threads works on
// 64 / threadsPerRow rows at a time (a "block"). For Aᵀ, scsrmv.mjs passes
// A's transpose.

@group(0) @binding(0) var<storage, read>       rowPtr: array<u32>;
@group(0) @binding(1) var<storage, read>       colIdx: array<u32>;
@group(0) @binding(2) var<storage, read>       values: array<f32>;
@group(0) @binding(3) var<storage, read>       x:      array<f32>;
@group(0) @binding(4) var<storage, read_write> y:      array<f32>;

struct Params {
  numRows:       u32,
  threadsPerRow: u32,
  numBlocks:     u32,
  incx:          u32,
  incy:          u32,
  alpha:         f32,
  beta:          f32,
}
@group(0) @binding(5) var<uniform> params: Params;

const WGS: u32 = 64u;
var<workgroup> partialSums: array<f32, 64>;

@compute @workgroup_size(64)
fn main(
  @builtin(workgroup_id)        workgroupId:   vec3u,
  @builtin(local_invocation_id) threadId:      vec3u,
  @builtin(num_workgroups)      numWorkgroups: vec3u,
) {
  let me = threadId.x;
  let threadsPerRow = params.threadsPerRow;
  let laneInRow = me % threadsPerRow;

  for (var block = workgroupId.x; block < params.numBlocks; block += numWorkgroups.x) {
    let row = block * (WGS / threadsPerRow) + me / threadsPerRow;
    let rowExists = row < params.numRows;

    // 1. This thread's share of its row.
    var sum = 0.0;
    if (rowExists) {
      for (var k = rowPtr[row] + laneInRow; k < rowPtr[row + 1u]; k += threadsPerRow) {
        sum += values[k] * x[colIdx[k] * params.incx];
      }
    }

    // 2. Add the row's partial sums: each round halves them.
    partialSums[me] = sum;
    workgroupBarrier();
    for (var half = threadsPerRow / 2u; half > 0u; half /= 2u) {
      if (laneInRow < half) { partialSums[me] += partialSums[me + half]; }
      workgroupBarrier();
    }

    // 3. The row's first thread writes y. beta = 0: y is written, not read.
    if (rowExists && laneInRow == 0u) {
      let i = row * params.incy;
      let product = params.alpha * partialSums[me];
      y[i] = select(product + params.beta * y[i], product, params.beta == 0.0);
    }
    workgroupBarrier();
  }
}
