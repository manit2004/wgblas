/**
 * ## Structure
 *
 * `shaders/*.wesl` — the compute shaders: one per routine for the simple cases (sscal, saxpy,
 * sdot, …), several for routines that pick a kernel by shape or orientation (`sgemv_n`/`sgemv_t`,
 * `sgemm_small`/`sgemm_large`, …), plus shared passes (`reduce_partials`, `gather_strided`,
 * `scatter_strided`, `block_transfer`, …). Two subfolders hold code with no routine of its own:
 *
 * - `reduction/` — second-pass reductions over per-workgroup partials (`sum`, `argmax`,
 *   `scaledSum` and their `F64` versions).
 * - `f64/` — the double-double library: `dekker.wesl` (the DD type) and `utils/` (`add`,
 *   `multiply`, `divide`, `sqrt`, `abs`, `greater`, `equal`, `batch`). These have no
 *   `@compute` entry point; the f64 kernels import what they use from them.
 *
 * ## WESL
 *
 * Shaders are [WESL](https://wesl-lang.dev): WGSL plus `import`. A shader that uses another
 * file's code imports it by name (`import package::f64::utils::add::ddAddProtected;`, with
 * `package::` this folder, as `wesl.toml` at the repository root says) and the linker emits
 * one plain WGSL module with only the declarations the kernel reaches. Every source is
 * `.wesl`, imports or not; only the linked output is WGSL.
 *
 * Linking happens before WebGPU sees a shader, in one place: `link.mjs`. In Node.js,
 * `getPipeline()` links a shader on its first use (and maps compile errors back to the WESL
 * file and line). The browser builds link at bundle time — esbuild loads each import below
 * through `scripts/shader-plugin.mjs`, which calls the same `link.mjs` — so the strings here
 * are already linked WGSL and no browser download carries the linker.
 *
 * `routineShaders` below is the single source of truth: routine name → the kernel(s)
 * its `getPipeline()` calls actually reference, verified against every `src/<routine>/<routine>.mjs`
 * rather than inferred from naming convention (see its doc comment for the exceptions). Each
 * shader is imported right above the line that adds it — the import *is* the mapping entry, no
 * separate block to cross-reference. `shaderSources`, the flat name → source registry the
 * browser bundle's runtime lookup needs, is *derived* from `routineShaders` rather than
 * hand-duplicated, so the two can never drift apart. In Node.js neither is read — shaders are
 * linked from disk; `scripts/build-browser.mjs` inlines this module into the browser's IIFE
 * bundle, and gives each routine's ES module only that routine's entries.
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
 * Routine name → the linked WGSL of the kernel(s) its `getPipeline()` calls reference. Keys are the exact
 * shader names `getPipeline(device, name)` is called with — most routines have one, some pick
 * one of several conditionally (e.g. sgemv's `sgemv_n`/`sgemv_t`, by `trans`), and some have no
 * dedicated shader at all:
 *
 * - `sgemmtr`/`ssyrk`/`ssyr2k` all dispatch through `sgemm_small`/`sgemm_large` (`uplo` param),
 *   and `dgemmtr`/`dsyrk`/`dsyr2k` through `dgemm_small` alone (`dgemm_large` measured slower).
 * - `strsm` shares `strsm_small` and `strsv_invert_block` with strsv, plus its own
 *   `block_transfer` and the shared `sgemm_small`/`sgemm_large`; `dtrsm` has its own
 *   `dtrsm_small`, plus `block_transfer` and `dgemm_small` for the trailing update.
 * - The `f64/` library has no entries: a `d*` kernel's imports bring in what it uses.
 * - `random` has no entry — CPU-only, no `getPipeline()` call.
 *
 * Built up entry by entry so each import sits next to the mapping entry that uses it.
 * @public
 */
export const routineShaders = {};

import sscal from "./sscal.wesl";
routineShaders.sscal = { sscal };

import cscal from "./cscal.wesl";
routineShaders.cscal = { cscal };

import sswap from "./sswap.wesl";
routineShaders.sswap = { sswap };

import dswap from "./dswap.wesl"; // f64 sibling of sswap — pure data movement, no arithmetic, no reduction/barrier shader needed
routineShaders.dswap = { dswap };

import saxpy from "./saxpy.wesl";
routineShaders.saxpy = { saxpy };

import scopy from "./scopy.wesl";
routineShaders.scopy = { scopy };

import dcopy from "./dcopy.wesl"; // f64 sibling of scopy — pure data movement, no arithmetic, no reduction/barrier shader needed
routineShaders.dcopy = { dcopy };

import sdot from "./sdot.wesl";
import sum from "./reduction/sum.wesl";
routineShaders.sdot = { sdot, "reduction/sum": sum };

import sasum from "./sasum.wesl";
routineShaders.sasum = { sasum, "reduction/sum": sum };

import snrm2 from "./snrm2.wesl";
import scaledSum from "./reduction/scaledSum.wesl";
routineShaders.snrm2 = { snrm2, "reduction/scaledSum": scaledSum };

import isamax from "./isamax.wesl";
import argmax from "./reduction/argmax.wesl";
routineShaders.isamax = { isamax, "reduction/argmax": argmax };

import dasum from "./dasum.wesl";
import sumF64 from "./reduction/sumF64.wesl";
routineShaders.dasum = {
  dasum,
  "reduction/sumF64": sumF64,
};

import ddot from "./ddot.wesl";
routineShaders.ddot = {
  ddot,
  "reduction/sumF64": sumF64,
};

import dscal from "./dscal.wesl"; // f64 sibling of sscal — no reduction shader needed, unlike dasum/ddot
routineShaders.dscal = {
  dscal,
};

import daxpy from "./daxpy.wesl"; // f64 sibling of saxpy — one ddMulProtected + one ddAddProtected per element, no reduction shader needed
routineShaders.daxpy = {
  daxpy,
};

import idamax from "./idamax.wesl";
import argmaxF64 from "./reduction/argmaxF64.wesl";
routineShaders.idamax = {
  idamax,
  "reduction/argmaxF64": argmaxF64,
};

import srot from "./srot.wesl";
routineShaders.srot = { srot };

import drot from "./drot.wesl"; // f64 sibling of srot — four ddMulProtected + two ddAddProtected per element, no reduction shader needed
routineShaders.drot = {
  drot,
};

import srotm from "./srotm.wesl";
routineShaders.srotm = { srotm };

import drotm from "./drotm.wesl"; // f64 sibling of srotm — four ddMulProtected + two ddAddProtected per element, no reduction shader needed
routineShaders.drotm = {
  drotm,
};

import dnrm2 from "./dnrm2.wesl"; // f64 sibling of snrm2 — fixed-scale Blue's algorithm with double-double accumulators; accumulator chosen per element by select() since ddMulProtected/ddAddProtected's barriers need every thread at the same call site
import scaledSumF64 from "./reduction/scaledSumF64.wesl";
routineShaders.dnrm2 = {
  dnrm2,
  "reduction/scaledSumF64": scaledSumF64,
};

import reduce_partials from "./reduce_partials.wesl"; // second pass for the split-K Level 2 kernels
import sgemv_n from "./sgemv_n.wesl";
import sgemv_t from "./sgemv_t.wesl";
routineShaders.sgemv = { sgemv_n, sgemv_t, reduce_partials }; // sgemv_n or sgemv_t by trans; transpose may add reduce_partials

import gather_strided from "./gather_strided.wesl"; // packs a strided vector once before an O(n²) Level 2 kernel (util/strided.mjs)
import ssymv from "./ssymv.wesl";
routineShaders.ssymv = { ssymv, reduce_partials, gather_strided };

import strmv from "./strmv.wesl";
import strmv_t from "./strmv_t.wesl"; // transpose path: one thread per output column (coalesced), split-K over rows
routineShaders.strmv = { strmv, strmv_t, reduce_partials, gather_strided };

import strsv_invert_block from "./strsv_invert_block.wesl";
import strsv_step from "./strsv_step.wesl"; // one fused solve-and-update dispatch per block
import scatter_strided from "./scatter_strided.wesl"; // copies the contiguous solution back into a strided x
import strsm_small from "./strsm_small.wesl"; // n <= 64: the whole solve in one substitution dispatch (strsv and strsm)
routineShaders.strsv = {
  strsv_invert_block,
  strsv_step,
  scatter_strided,
  strsm_small,
};

import sger from "./sger.wesl";
routineShaders.sger = { sger, gather_strided };

import dger from "./dger.wesl"; // f64 sibling of sger — one ddMulProtected + one ddMulProtected + one ddAddProtected per element, no reduction shader needed
routineShaders.dger = {
  dger,
  gather_strided, // packs a strided y once (both DD halves), as sger does
};

import ssyr from "./ssyr.wesl";
routineShaders.ssyr = { ssyr, gather_strided };

import dsyr from "./dsyr.wesl"; // f64 sibling of ssyr — two ddMulProtected + one ddAddProtected per element, no reduction shader needed
routineShaders.dsyr = {
  dsyr,
  gather_strided, // packs strided vectors once (both DD halves), as ssyr does
};

import ssyr2 from "./ssyr2.wesl";
routineShaders.ssyr2 = { ssyr2, gather_strided };

import dsyr2 from "./dsyr2.wesl"; // f64 sibling of ssyr2 — two ddMulProtected + two ddAddProtected per element, no reduction shader needed
routineShaders.dsyr2 = {
  dsyr2,
  gather_strided, // packs strided vectors once (both DD halves), as ssyr2 does
};

import dgemv_n from "./dgemv_n.wesl"; // f64 sibling of sgemv_n — per-row DD dot product via a full within-workgroup tree reduction (ddot's reduction shape), not sgemv_n's 4-way ILP unroll
import dgemv_t from "./dgemv_t.wesl"; // f64 sibling of sgemv_t — per-thread accumulation tiled over x with sgemv_t's split-K row chunks, out-of-range columns computed against a clamped index (not skipped) to keep protected-op call counts uniform
import reduce_partials_f64 from "./reduce_partials_f64.wesl"; // DD second pass for the split-K f64 Level 2 kernels
routineShaders.dgemv = {
  dgemv_n,
  dgemv_t,
  reduce_partials_f64,
}; // dgemv_n or dgemv_t by trans; transpose may add reduce_partials_f64

import dsymv from "./dsymv.wesl"; // f64 sibling of ssymv — same per-row DD tree reduction as dgemv_n, with a uplo-mirror address lookup (symIdx) replacing dgemv_n's plain row-major fetch
import dsymv_tile from "./dsymv_tile.wesl"; // f64 sibling of ssymv's tiled kernel — TILE×TILE tiles of the stored triangle, row and mirrored-column sums to partial slots for reduce_partials_f64
routineShaders.dsymv = {
  dsymv,
  dsymv_tile,
  reduce_partials_f64,
};

import dtrmv from "./dtrmv.wesl"; // f64 sibling of strmv — per-row DD tree reduction (dsymv's shape) over a triangular, per-row-varying column range (dsyr's shape), not a mirrored or full-n one; wgblas's trmv already writes to a separate y rather than aliasing x in place, so there's no read/write-ordering concern to port
import dtrmv_t from "./dtrmv_t.wesl"; // f64 sibling of strmv_t — column per thread with split-K row chunks, masked (not skipped) lanes outside the stored range
routineShaders.dtrmv = {
  dtrmv,
  dtrmv_t,
  reduce_partials_f64,
  gather_strided,
}; // dtrmv or dtrmv_t by trans; transpose may add reduce_partials_f64

import dtrsv_small from "./dtrsv_small.wesl"; // f64 counterpart of strsm_small as strsv uses it — DD substitution over one block (few-block solve) or, in invert mode, every block's column-major inverse
import dtrsv_step from "./dtrsv_step.wesl"; // f64 sibling of strsv_step — one fused solve-and-update dispatch per block, four threads per row
routineShaders.dtrsv = {
  dtrsv_small,
  dtrsv_step,
  scatter_strided, // copies the contiguous solution back into a strided x, once per DD half
};

import dgemm_small from "./dgemm_small.wesl"; // f64 sibling of sgemm_small — same tile config; vec4 on Hi halves only (Lo too would exceed 8 storage buffers)
// dgemm_large.wesl (the f64 sibling of sgemm_large) isn't registered or
// dispatched: ~2x slower than dgemm_small at every size measured (see dgemm.mjs).
routineShaders.dgemm = {
  dgemm_small,
}; // dgemm_small at every size, unlike sgemm's small/large split
routineShaders.dgemmtr = routineShaders.dgemm; // dgemm's kernels with their triangle mask (uplo), as sgemmtr rides on sgemm's
routineShaders.dsyrk = routineShaders.dgemm; // no shader of its own — rides on dgemmtr's (dgemm's), as ssyrk does on sgemm's
routineShaders.dsyr2k = routineShaders.dgemm; // two dgemmtr passes, as ssyr2k does on sgemm's

import sgemm_small from "./sgemm_small.wesl";
import sgemm_large from "./sgemm_large.wesl";
routineShaders.sgemm = { sgemm_small, sgemm_large }; // one or the other, picked by a tile-size threshold

routineShaders.sgemmtr = { sgemm_small, sgemm_large }; // sgemm's kernels with a triangle mask (uplo)
routineShaders.ssyrk = { sgemm_small, sgemm_large }; // no shader of its own — rides on sgemm's
routineShaders.ssyr2k = { sgemm_small, sgemm_large }; // no shader of its own — rides on sgemm's

import symmetrize from "./symmetrize.wesl";
routineShaders.ssymm = { sgemm_small, sgemm_large, symmetrize };

import triangularize from "./triangularize.wesl";
routineShaders.strmm = { sgemm_small, sgemm_large, triangularize };

// The f64 pair: dgemm's kernel, and the same symmetrize/triangularize passes,
// run once per double-double half.
routineShaders.dsymm = { ...routineShaders.dgemm, symmetrize };
routineShaders.dtrmm = { ...routineShaders.dgemm, triangularize };

import blockTransfer from "./block_transfer.wesl";
routineShaders.strsm = {
  strsv_invert_block,
  strsm_small,
  block_transfer: blockTransfer,
  sgemm_small,
  sgemm_large,
};

import dtrsm_small from "./dtrsm_small.wesl"; // f64 counterpart of strsm_small — DD substitution over one diagonal block, many right-hand sides, in place on B through views
routineShaders.dtrsm = {
  dtrsm_small,
  dgemm_small, // the trailing update, on packed copies
  block_transfer: blockTransfer, // gathers those copies and scatters the update back, per DD half
};

// Sparse Level 2, CSR. Each routine's transposed case runs the same kernel on
// its matrix's cached transpose; alpha = 0 is the scale-only pass.
import scsrmv from "./scsrmv.wesl"; // threadsPerRow threads per row, 64 / threadsPerRow rows per workgroup, partial sums added in workgroup memory
routineShaders.scsrmv = { scsrmv, reduce_partials }; // reduce_partials: the alpha = 0 scale pass
import dcsrmv from "./dcsrmv.wesl"; // f64 sibling of scsrmv — every thread loops as long as the block's longest row, so the protected ops' barriers stay uniform
routineShaders.dcsrmv = { dcsrmv, reduce_partials_f64 }; // reduce_partials_f64: the alpha = 0 scale pass

/**
 * Flat shader-name → linked WGSL registry — what `getPipeline()`/`loadShader()` (see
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
