import repl from "node:repl";
import {
  init,
  cleanup,
  GpuVector,
  GpuMatrix,
  GpuSparseMatrix,
  Complex32,
  Complex32Array,
  Complex64,
  Complex64Array,
  sscal,
  cscal,
  dscal,
  sswap,
  dswap,
  saxpy,
  daxpy,
  scopy,
  dcopy,
  sdot,
  ddot,
  sasum,
  dasum,
  snrm2,
  dnrm2,
  isamax,
  idamax,
  srot,
  drot,
  srotm,
  drotm,
  sgemv,
  ssymv,
  strsv,
  sger,
  dger,
  ssyr,
  dsyr,
  ssyr2,
  dsyr2,
  dgemv,
  scsrmv,
  dcsrmv,
  fuse,
  dsymv,
  dtrmv,
  dtrsv,
  dgemm,
  dgemmtr,
  dsyrk,
  dsyr2k,
  dsymm,
  dtrmm,
  dtrsm,
  sgemm,
  sgemmtr,
  ssyrk,
  ssyr2k,
  ssymm,
  strmm,
  strsm,
} from "wgblas";

const device = await init();

console.log("\nwgblas\n");
const r = repl.start("wgblas> ");
Object.assign(r.context, {
  device,
  GpuVector,
  GpuMatrix,
  GpuSparseMatrix,
  Complex32,
  Complex32Array,
  Complex64,
  Complex64Array,
  Float32Array,
  Float64Array,
  sscal,
  cscal,
  dscal,
  sswap,
  dswap,
  saxpy,
  daxpy,
  scopy,
  dcopy,
  sdot,
  ddot,
  sasum,
  dasum,
  snrm2,
  dnrm2,
  isamax,
  idamax,
  srot,
  drot,
  srotm,
  drotm,
  sgemv,
  ssymv,
  strsv,
  sger,
  dger,
  ssyr,
  dsyr,
  ssyr2,
  dsyr2,
  dgemv,
  scsrmv,
  dcsrmv,
  fuse,
  dsymv,
  dtrmv,
  dtrsv,
  dgemm,
  dgemmtr,
  dsyrk,
  dsyr2k,
  dsymm,
  dtrmm,
  dtrsm,
  sgemm,
  sgemmtr,
  ssyrk,
  ssyr2k,
  ssymm,
  strmm,
  strsm,
});

r.defineCommand("help", {
  help: "Show BLAS function signatures",
  action() {
    this.clearBufferedCommand();
    console.log(`
  sscal (device, n, alpha, x, incx)
  cscal (device, n, alpha, x, incx)                        (alpha: Complex32, x: Complex32Array or GpuVector)
  dscal (device, n, alpha, x, incx)                        (x: Float64Array or GpuVector)
  sswap (device, n, x, incx, y, incy)
  dswap (device, n, x, incx, y, incy)                     (x, y: Float64Array or GpuVector)
  saxpy (device, n, alpha, x, incx, y, incy)
  daxpy (device, n, alpha, x, incx, y, incy)              (x, y: Float64Array or GpuVector)
  scopy (device, n, x, incx, y, incy)
  dcopy (device, n, x, incx, y, incy)                     (x, y: Float64Array or GpuVector)
  sdot  (device, n, x, incx, y, incy)
  sasum (device, n, x, incx)
  ddot  (device, n, x, incx, y, incy)
  dasum (device, n, x, incx)
  snrm2 (device, n, x, incx)
  dnrm2 (device, n, x, incx)                              (x: Float64Array or GpuVector)
  isamax(device, n, x, incx)
  idamax(device, n, x, incx)
  srot  (device, n, x, incx, y, incy, c, s)
  drot  (device, n, x, incx, y, incy, c, s)               (x, y: Float64Array or GpuVector)
  srotm (device, n, x, incx, y, incy, param)
  drotm (device, n, x, incx, y, incy, param)              (x, y: Float64Array or GpuVector, param: Float64Array)
  sgemv (device, trans, m, n, alpha, A, lda, x, incx, beta, y, incy)
  ssymv (device, uplo, n, alpha, A, lda, x, incx, beta, y, incy)
  strsv (device, uplo, trans, diag, n, A, lda, x, incx)
  sger  (device, m, n, alpha, x, incx, y, incy, A, lda)
  dger  (device, m, n, alpha, x, incx, y, incy, A, lda)             (x, y, A: Float64Array or GpuVector/GpuMatrix)
  ssyr  (device, uplo, n, alpha, x, incx, A, lda)
  dsyr  (device, uplo, n, alpha, x, incx, A, lda)              (x, A: Float64Array or GpuVector/GpuMatrix)
  ssyr2 (device, uplo, n, alpha, x, incx, y, incy, A, lda)
  dsyr2 (device, uplo, n, alpha, x, incx, y, incy, A, lda)     (x, y, A: Float64Array or GpuVector/GpuMatrix)
  dgemv (device, trans, m, n, alpha, A, lda, x, incx, beta, y, incy)  (A, x, y: Float64Array or GpuMatrix/GpuVector)
  dsymv (device, uplo, n, alpha, A, lda, x, incx, beta, y, incy)      (A, x, y: Float64Array or GpuMatrix/GpuVector)
  dtrmv (device, uplo, trans, diag, n, A, lda, x, incx, y, incy)      (A, x, y: Float64Array or GpuMatrix/GpuVector)
  dtrsv (device, uplo, trans, diag, n, A, lda, x, incx)               (A, x: Float64Array or GpuMatrix/GpuVector)
  scsrmv(device, trans, alpha, A, x, incx, beta, y, incy)            (A: GpuSparseMatrix of Float32Array values)
  dcsrmv(device, trans, alpha, A, x, incx, beta, y, incy)            (A: GpuSparseMatrix of Float64Array values; x, y: Float64Array or GpuVector)
  fuse(device).sscal(…).saxpy(…).run()  (sscal, saxpy, scopy, sswap, srot, srotm in one kernel; resolves to { values: Map(x → result), kernels })
  dgemm (device, transA, transB, m, n, k, alpha, A, lda, B, ldb, beta, C, ldc) (A, B, C: Float64Array or GpuMatrix)
  dgemmtr(device, uplo, transA, transB, m, n, k, alpha, A, lda, B, ldb, beta, C, ldc) (A, B, C: Float64Array or GpuMatrix)
  dsyrk (device, uplo, trans, n, k, alpha, A, lda, beta, C, ldc)              (A, C: Float64Array or GpuMatrix)
  dsyr2k(device, uplo, trans, n, k, alpha, A, lda, B, ldb, beta, C, ldc)      (A, B, C: Float64Array or GpuMatrix)
  dsymm (device, side, uplo, m, n, alpha, A, lda, B, ldb, beta, C, ldc)      (A, B, C: Float64Array or GpuMatrix)
  dtrmm (device, side, uplo, transA, diag, m, n, alpha, A, lda, B, ldb)  (A, B: Float64Array or GpuMatrix)
  dtrsm (device, side, uplo, transA, diag, m, n, alpha, A, lda, B, ldb)  (A, B: Float64Array or GpuMatrix)
  sgemm (device, transA, transB, m, n, k, alpha, A, lda, B, ldb, beta, C, ldc)
  sgemmtr(device, uplo, transA, transB, m, n, k, alpha, A, lda, B, ldb, beta, C, ldc)
  ssyrk (device, uplo, trans, n, k, alpha, A, lda, beta, C, ldc)
  ssyr2k(device, uplo, trans, n, k, alpha, A, lda, B, ldb, beta, C, ldc)
  ssymm (device, side, uplo, m, n, alpha, A, lda, B, ldb, beta, C, ldc)
  strmm (device, side, uplo, transA, diag, m, n, alpha, A, lda, B, ldb)
  strsm (device, side, uplo, transA, diag, m, n, alpha, A, lda, B, ldb)

  GpuVector.from(Float32Array)   v.read()  v.destroy()
  GpuVector.from(Float64Array)   v.read()  v.destroy()  (for ddot, dasum, dscal, daxpy, dcopy, dswap, drot, drotm, dnrm2)
  GpuVector.from(Complex32Array) v.read()  v.destroy()  (for cscal)
  GpuMatrix.from(Float32Array, rows, cols[, lda])  mat.destroy()
  GpuSparseMatrix.from(values, colIdx, rowPtr, rows, cols)  A.read()  A.destroy()  (CSR; values Float32Array or Float64Array)

  new Complex32(re, im)   new Complex32Array([re, im, ...])
  new Complex64(re, im)   new Complex64Array([re, im, ...])

  .exit  .save <file>  .load <file>  .editor
`);
    this.displayPrompt();
  },
});

r.on("exit", () => {
  cleanup();
  process.exit(0);
});
