/**
 * ## Structure
 *
 * `shaders/*.wgsl` — the compute shaders: one per routine for the simple cases (sscal, saxpy,
 * sdot, …), several for routines that pick a kernel by shape or orientation (`sgemv_n`/`sgemv_t`,
 * `sgemm_small`/`sgemm_large`, …), plus shared passes (`reduce_partials`, `gather_strided`,
 * `scatter_strided`, `block_transfer`, …). Two subfolders hold code with no routine of its own:
 *
 * - `reduction/` — second-pass reductions over per-workgroup partials (`sum`, `argmax`,
 *   `scaledSum` and their `F64` versions).
 * - `f64/` — the double-double library: `dekker.wgsl` (the DD type and error-free transforms)
 *   and `utils/` (`add`, `multiply`, `divide`, `sqrt`, `abs`, `greater`, `equal`). These have no
 *   `@compute` entry point; f64 routines concatenate the ones they need in front of their own
 *   kernel (see `getPipeline`'s `shaderName: string[]`).
 *
 * `routineShaders` below is the single source of truth: routine name → the WGSL source(s)
 * its `getPipeline()` calls actually reference, verified against every `src/<routine>/<routine>.mjs`
 * rather than inferred from naming convention (see its doc comment for the exceptions). Each
 * shader is imported right above the line that adds it — the import *is* the mapping entry, no
 * separate block to cross-reference. `shaderSources`, the flat name → source registry the
 * browser bundle's runtime lookup needs, is *derived* from `routineShaders` rather than
 * hand-duplicated, so the two can never drift apart. In Node.js neither is read — shaders are
 * `readFileSync` from disk directly; `scripts/build-browser.mjs` inlines this module into the
 * browser's IIFE bundle via esbuild instead.
 *
 * ## Cross-shader patterns
 *
 * **Single bind group.** Every shader with bindings uses `@group(0)` only — the JS side always
 * calls `pipeline.getBindGroupLayout(0)`, no secondary groups to track. Binding order is
 * consistent too: read-only storage buffers first, then read_write ones, then the
 * `uniform Params` struct — with three exceptions, where an operand's binding number predates
 * the convention: `srotm` and `drotm` put the read-only `param` array after the read_write
 * `x`/`y`, and `strsm_small` binds `params` (2) between `B` (1) and its scratch `X` (3).
 * `@binding` indices match the position of each resource in the array passed to
 * `createBindGroup`, which numbers them in order from `startBinding` (default 0).
 *
 * **All counts and strides are `u32`.** `n`, `x_inc`, `y_inc`, and every other index/count field
 * in a `Params` struct is unsigned, avoiding implicit sign-extension in index expressions like
 * `id * params.x_inc`.
 *
 * **Entry points don't have to be named `main`.** Every module has exactly one `@compute`
 * function. When `getPipeline` is called with the default `entryPoint = "main"`, `loadShader`
 * (`util/pipeline.mjs`) leaves `entryPoint` out of the pipeline descriptor entirely and WebGPU
 * picks the module's sole entry point itself — so `dasum_main`, `strsv_invert_block_main`, etc.
 * work without renaming. (Leaving it out is deliberate: passing it explicitly once produced wrong
 * results on one backend — see the comment in `loadShader`.) Some f64 routines still pass their
 * entry point's name explicitly (`dger_main`, `dsymv_main`, …), which also works.
 *
 * @module devdocs/shaders
 */

/**
 * Routine name → the WGSL source(s) its `getPipeline()` calls reference. Keys are the exact
 * shader names `getPipeline(device, name)` is called with — most routines have one, some pick
 * one of several conditionally (e.g. sgemv's `sgemv_n`/`sgemv_t`, by `trans`), and some have no
 * dedicated shader at all:
 *
 * - `sgemmtr`/`ssyrk`/`ssyr2k` all dispatch through `sgemm_small`/`sgemm_large` (`uplo` param),
 *   and `dgemmtr`/`dsyrk`/`dsyr2k` through `dgemm_small` alone (`dgemm_large` measured slower).
 * - `strsm` shares `strsm_small` and `strsv_invert_block` with strsv, plus its own
 *   `block_transfer` and the shared `sgemm_small`/`sgemm_large`; `dtrsm` has its own
 *   `dtrsm_small`, plus `block_transfer` and `dgemm_small` for the trailing update.
 * - Every `d*` routine concatenates the `f64/` double-double shaders it needs in front of its
 *   own — see `getPipeline`'s `shaderName: string[]` behaviour.
 * - `random` has no entry — CPU-only, no `getPipeline()` call.
 *
 * Built up entry by entry so each import sits next to the mapping entry that uses it.
 * @public
 */
export const routineShaders = {};

import sscal from "./sscal.wgsl";
routineShaders.sscal = { sscal };

import cscal from "./cscal.wgsl";
routineShaders.cscal = { cscal };

import sswap from "./sswap.wgsl";
routineShaders.sswap = { sswap };

import dswap from "./dswap.wgsl"; // f64 sibling of sswap — pure data movement, no arithmetic, no reduction/barrier shader needed
routineShaders.dswap = { dswap };

import saxpy from "./saxpy.wgsl";
routineShaders.saxpy = { saxpy };

import scopy from "./scopy.wgsl";
routineShaders.scopy = { scopy };

import dcopy from "./dcopy.wgsl"; // f64 sibling of scopy — pure data movement, no arithmetic, no reduction/barrier shader needed
routineShaders.dcopy = { dcopy };

import sdot from "./sdot.wgsl";
import sum from "./reduction/sum.wgsl";
routineShaders.sdot = { sdot, "reduction/sum": sum };

import sasum from "./sasum.wgsl";
routineShaders.sasum = { sasum, "reduction/sum": sum };

import snrm2 from "./snrm2.wgsl";
import scaledSum from "./reduction/scaledSum.wgsl";
routineShaders.snrm2 = { snrm2, "reduction/scaledSum": scaledSum };

import isamax from "./isamax.wgsl";
import argmax from "./reduction/argmax.wgsl";
routineShaders.isamax = { isamax, "reduction/argmax": argmax };

import dekker from "./f64/dekker.wgsl";
import ddAbs from "./f64/utils/abs.wgsl";
import ddAddUtil from "./f64/utils/add.wgsl";
import dasum from "./dasum.wgsl";
import sumF64 from "./reduction/sumF64.wgsl";
routineShaders.dasum = {
  "f64/dekker": dekker,
  "f64/utils/abs": ddAbs,
  "f64/utils/add": ddAddUtil,
  dasum,
  "reduction/sumF64": sumF64,
};

import ddMulUtil from "./f64/utils/multiply.wgsl";
import ddBatchUtil from "./f64/utils/batch.wgsl"; // four protected ops per barrier
import ddot from "./ddot.wgsl";
// multiply.wgsl needs dekker's DD struct and add.wgsl's fsub/negf and
// fastTwoSumProtected, so those two precede it here.
routineShaders.ddot = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  ddot,
  "reduction/sumF64": sumF64,
};

import dscal from "./dscal.wgsl"; // f64 sibling of sscal — no reduction shader needed, unlike dasum/ddot
routineShaders.dscal = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  dscal,
};

import daxpy from "./daxpy.wgsl"; // f64 sibling of saxpy — one ddMulProtected + one ddAddProtected per element, no reduction shader needed
routineShaders.daxpy = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  daxpy,
};

import ddGreater from "./f64/utils/greater.wgsl";
import ddEqual from "./f64/utils/equal.wgsl";
import idamax from "./idamax.wgsl";
import argmaxF64 from "./reduction/argmaxF64.wgsl";
routineShaders.idamax = {
  "f64/dekker": dekker,
  "f64/utils/abs": ddAbs,
  "f64/utils/greater": ddGreater,
  "f64/utils/equal": ddEqual,
  idamax,
  "reduction/argmaxF64": argmaxF64,
};

import srot from "./srot.wgsl";
routineShaders.srot = { srot };

import drot from "./drot.wgsl"; // f64 sibling of srot — four ddMulProtected + two ddAddProtected per element, no reduction shader needed
routineShaders.drot = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  drot,
};

import srotm from "./srotm.wgsl";
routineShaders.srotm = { srotm };

import drotm from "./drotm.wgsl"; // f64 sibling of srotm — four ddMulProtected + two ddAddProtected per element, no reduction shader needed
routineShaders.drotm = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  drotm,
};

import ddDivUtil from "./f64/utils/divide.wgsl";
import ddSqrtUtil from "./f64/utils/sqrt.wgsl";
import dnrm2 from "./dnrm2.wgsl"; // f64 sibling of snrm2 — fixed-scale Blue's algorithm with double-double accumulators; accumulator chosen per element by select() since ddMulProtected/ddAddProtected's barriers need every thread at the same call site
import scaledSumF64 from "./reduction/scaledSumF64.wgsl";
routineShaders.dnrm2 = {
  "f64/dekker": dekker,
  "f64/utils/abs": ddAbs,
  "f64/utils/greater": ddGreater,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  "f64/utils/divide": ddDivUtil,
  "f64/utils/sqrt": ddSqrtUtil,
  dnrm2,
  "reduction/scaledSumF64": scaledSumF64,
};

import reduce_partials from "./reduce_partials.wgsl"; // second pass for the split-K Level 2 kernels
import sgemv_n from "./sgemv_n.wgsl";
import sgemv_t from "./sgemv_t.wgsl";
routineShaders.sgemv = { sgemv_n, sgemv_t, reduce_partials }; // sgemv_n or sgemv_t by trans; transpose may add reduce_partials

import gather_strided from "./gather_strided.wgsl"; // packs a strided vector once before an O(n²) Level 2 kernel (util/strided.mjs)
import ssymv from "./ssymv.wgsl";
routineShaders.ssymv = { ssymv, reduce_partials, gather_strided };

import strmv from "./strmv.wgsl";
import strmv_t from "./strmv_t.wgsl"; // transpose path: one thread per output column (coalesced), split-K over rows
routineShaders.strmv = { strmv, strmv_t, reduce_partials, gather_strided };

import strsv_invert_block from "./strsv_invert_block.wgsl";
import strsv_step from "./strsv_step.wgsl"; // one fused solve-and-update dispatch per block
import scatter_strided from "./scatter_strided.wgsl"; // copies the contiguous solution back into a strided x
import strsm_small from "./strsm_small.wgsl"; // n <= 64: the whole solve in one substitution dispatch (strsv and strsm)
routineShaders.strsv = {
  strsv_invert_block,
  strsv_step,
  scatter_strided,
  strsm_small,
};

import sger from "./sger.wgsl";
routineShaders.sger = { sger, gather_strided };

import dger from "./dger.wgsl"; // f64 sibling of sger — one ddMulProtected + one ddMulProtected + one ddAddProtected per element, no reduction shader needed
routineShaders.dger = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  dger,
  gather_strided, // packs a strided y once (both DD halves), as sger does
};

import ssyr from "./ssyr.wgsl";
routineShaders.ssyr = { ssyr, gather_strided };

import dsyr from "./dsyr.wgsl"; // f64 sibling of ssyr — two ddMulProtected + one ddAddProtected per element, no reduction shader needed
routineShaders.dsyr = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  dsyr,
  gather_strided, // packs strided vectors once (both DD halves), as ssyr does
};

import ssyr2 from "./ssyr2.wgsl";
routineShaders.ssyr2 = { ssyr2, gather_strided };

import dsyr2 from "./dsyr2.wgsl"; // f64 sibling of ssyr2 — two ddMulProtected + two ddAddProtected per element, no reduction shader needed
routineShaders.dsyr2 = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  "f64/utils/batch": ddBatchUtil,
  dsyr2,
  gather_strided, // packs strided vectors once (both DD halves), as ssyr2 does
};

import dgemv_n from "./dgemv_n.wgsl"; // f64 sibling of sgemv_n — per-row DD dot product via a full within-workgroup tree reduction (ddot's reduction shape), not sgemv_n's 4-way ILP unroll
import dgemv_t from "./dgemv_t.wgsl"; // f64 sibling of sgemv_t — per-thread accumulation tiled over x with sgemv_t's split-K row chunks, out-of-range columns computed against a clamped index (not skipped) to keep protected-op call counts uniform
import reduce_partials_f64 from "./reduce_partials_f64.wgsl"; // DD second pass for the split-K f64 Level 2 kernels
routineShaders.dgemv = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  "f64/utils/batch": ddBatchUtil,
  dgemv_n,
  dgemv_t,
  reduce_partials_f64,
}; // dgemv_n or dgemv_t by trans; transpose may add reduce_partials_f64

import dsymv from "./dsymv.wgsl"; // f64 sibling of ssymv — same per-row DD tree reduction as dgemv_n, with a uplo-mirror address lookup (symIdx) replacing dgemv_n's plain row-major fetch
import dsymv_tile from "./dsymv_tile.wgsl"; // f64 sibling of ssymv's tiled kernel — TILE×TILE tiles of the stored triangle, row and mirrored-column sums to partial slots for reduce_partials_f64
routineShaders.dsymv = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  "f64/utils/batch": ddBatchUtil,
  dsymv,
  dsymv_tile,
  reduce_partials_f64,
};

import dtrmv from "./dtrmv.wgsl"; // f64 sibling of strmv — per-row DD tree reduction (dsymv's shape) over a triangular, per-row-varying column range (dsyr's shape), not a mirrored or full-n one; wgblas's trmv already writes to a separate y rather than aliasing x in place, so there's no read/write-ordering concern to port
import dtrmv_t from "./dtrmv_t.wgsl"; // f64 sibling of strmv_t — column per thread with split-K row chunks, masked (not skipped) lanes outside the stored range
routineShaders.dtrmv = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  dtrmv,
  dtrmv_t,
  reduce_partials_f64,
  gather_strided,
}; // dtrmv or dtrmv_t by trans; transpose may add reduce_partials_f64

import dtrsv_small from "./dtrsv_small.wgsl"; // f64 counterpart of strsm_small as strsv uses it — DD substitution over one block (few-block solve) or, in invert mode, every block's column-major inverse
import dtrsv_step from "./dtrsv_step.wgsl"; // f64 sibling of strsv_step — one fused solve-and-update dispatch per block, four threads per row
routineShaders.dtrsv = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  "f64/utils/divide": ddDivUtil,
  "f64/utils/batch": ddBatchUtil, // dtrsv_step's four-lane dot products
  dtrsv_small,
  dtrsv_step,
  scatter_strided, // copies the contiguous solution back into a strided x, once per DD half
};

import dgemm_small from "./dgemm_small.wgsl"; // f64 sibling of sgemm_small — same tile config; vec4 on Hi halves only (Lo too would exceed 8 storage buffers)
// dgemm_large.wgsl (the f64 sibling of sgemm_large) isn't registered or
// dispatched: ~2x slower than dgemm_small at every size measured (see dgemm.mjs).
routineShaders.dgemm = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  "f64/utils/batch": ddBatchUtil,
  dgemm_small,
}; // dgemm_small at every size, unlike sgemm's small/large split
routineShaders.dgemmtr = routineShaders.dgemm; // dgemm's kernels with their triangle mask (uplo), as sgemmtr rides on sgemm's
routineShaders.dsyrk = routineShaders.dgemm; // no shader of its own — rides on dgemmtr's (dgemm's), as ssyrk does on sgemm's
routineShaders.dsyr2k = routineShaders.dgemm; // two dgemmtr passes, as ssyr2k does on sgemm's

import sgemm_small from "./sgemm_small.wgsl";
import sgemm_large from "./sgemm_large.wgsl";
routineShaders.sgemm = { sgemm_small, sgemm_large }; // one or the other, picked by a tile-size threshold

routineShaders.sgemmtr = { sgemm_small, sgemm_large }; // sgemm's kernels with a triangle mask (uplo)
routineShaders.ssyrk = { sgemm_small, sgemm_large }; // no shader of its own — rides on sgemm's
routineShaders.ssyr2k = { sgemm_small, sgemm_large }; // no shader of its own — rides on sgemm's

import symmetrize from "./symmetrize.wgsl";
routineShaders.ssymm = { sgemm_small, sgemm_large, symmetrize };

import triangularize from "./triangularize.wgsl";
routineShaders.strmm = { sgemm_small, sgemm_large, triangularize };

// The f64 pair: dgemm's kernel, and the same symmetrize/triangularize passes,
// run once per double-double half.
routineShaders.dsymm = { ...routineShaders.dgemm, symmetrize };
routineShaders.dtrmm = { ...routineShaders.dgemm, triangularize };

import blockTransfer from "./block_transfer.wgsl";
routineShaders.strsm = {
  strsv_invert_block,
  strsm_small,
  block_transfer: blockTransfer,
  sgemm_small,
  sgemm_large,
};

import dtrsm_small from "./dtrsm_small.wgsl"; // f64 counterpart of strsm_small — DD substitution over one diagonal block, many right-hand sides, in place on B through views
routineShaders.dtrsm = {
  "f64/dekker": dekker,
  "f64/utils/add": ddAddUtil,
  "f64/utils/multiply": ddMulUtil,
  "f64/utils/divide": ddDivUtil,
  "f64/utils/batch": ddBatchUtil, // dgemm_small's four-lane ops
  dtrsm_small,
  dgemm_small, // the trailing update, on packed copies
  block_transfer: blockTransfer, // gathers those copies and scatters the update back, per DD half
};

/**
 * Flat shader-name → WGSL source-string registry — what `getPipeline()`/`loadShader()` (see
 * `util/pipeline.mjs`) actually look shaders up in, in the browser. Derived from
 * `routineShaders` by merging every routine's shaders together; shared shaders (e.g.
 * `"reduction/sum"`, used by two different routines above) collapse harmlessly here since
 * every routine's copy is the same imported string, never independently authored text.
 * @public
 */
export const shaderSources = Object.assign(
  {},
  ...Object.values(routineShaders),
);
