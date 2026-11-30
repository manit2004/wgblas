# Changelog

Every commit in the repository, version by version, newest version first. Within a version, commits are listed newest first, so the file ends with the initial commit. Each shows its kind, why the change was made (worked out from its message, description and diff), its own description, and the files it changed. Merge commits are listed as the pull requests they merged — their changes appear under the commits themselves.

Versions follow the git tags (and `package.json`). A commit's kind comes from its conventional prefix (`feat` → Added, `fix` → Fixed, `perf` → Performance, `refactor` → Changed, `docs`, `test`, `ci`/`build`/`chore` → Build & CI) or, for commits without one, from words in the subject; Dependabot's version bumps are listed under Dependencies.

## [Unreleased]

74 commits, 2026-11-04 to 2026-11-29 (32 Added, 5 Changed, 5 Performance, 18 Fixed, 2 Documentation, 3 Tests, 9 Build & CI).

Commits on `develop` since v2.4.0.

#### test(utils): check the empty bind group's descriptor, not the browser's error

Tests · [`b95e20d2`](https://github.com/manit2004/wgblas/commit/b95e20d2b0fafed6526e7619a47e92eacb47f0f2) · 2026-11-29

**Why:** The bind-group test relied on Chrome's and Firefox's validation timing; WebKit reports the error later, so check the descriptor createBindGroup builds instead.

The test expected WebGPU to report a validation error when an empty bind
group is created for sscal's two-binding layout. Chrome and Firefox do;
WebKit doesn't at creation, so the test failed in the new WebKit job. It
now checks what createBindGroup controls: the layout and an empty entries
list handed to device.createBindGroup.

Areas: `tests/utils`

<details>
<summary>1 file changed, +19 −7</summary>

- `tests/utils/test.bindgroup.js` — modified (+19 −7)

</details>

#### test(ddot): allow for double-double's fixed rounding in the error bound

Tests · [`82219f5a`](https://github.com/manit2004/wgblas/commit/82219f5a985c835adb3c3ba0d0f625402de7c2f7) · 2026-11-29

**Why:** ddot's error bound left no room at n = 1 for rounding the inputs and the multiply, so single-element cases failed at random; allow four extra units of rounding.

The fixtures allowed n * 2^-48 * sum|x_i y_i| of error, which at n = 1
leaves no room for what every term pays even alone: rounding x and y to
double-double (up to ~1 eps) and the double-double multiply (up to ~3 eps
measured). n = 1 cases failed at random at 1.4-1.9x the bound, on
lavapipe, Metal and WARP. The bound is now (n + 4) * 2^-48 * sum|x_i y_i|,
as strict as before at large n.

The five inputs that failed in CI are now fixed edge cases.

Areas: `tests/ddot` (2)

<details>
<summary>2 files changed, +12 −3</summary>

- `tests/ddot/edge-cases.json` — modified (+6 −1)
- `tests/ddot/helpers.js` — modified (+6 −2)

</details>

#### ci: run WebKit on macos-26, and skip rather than fail without WebGPU

Build & CI · [`ee236963`](https://github.com/manit2004/wgblas/commit/ee236963ff60a4f2b5d387670d21166366ad7513) · 2026-11-29

**Why:** WebKit on macos-15 has no WebGPU, so the job failed before any test ran; run it on macos-26 and skip rather than fail when no adapter exists.

On macos-15, Playwright's WebKit 27.2 offered no WebGPU (navigator.gpu
undefined), so the job failed before any test ran. It now runs on
macos-26, the release whose Safari turns WebGPU on by default.

tests/browser/run.mjs gains WGBLAS_BROWSER_OPTIONAL_WEBGPU: set to 1, a
browser with no WebGPU adapter exits 0 with a notice in the run summary
instead of failing. Only the WebKit job sets it; failing tests still fail
the job, and Chrome and Firefox still fail without an adapter.

Areas: `.github`, `tests/browser`

<details>
<summary>2 files changed, +19 −6</summary>

- `.github/workflows/test-browser.yml` — modified (+8 −3)
- `tests/browser/run.mjs` — modified (+11 −3)

</details>

#### fix(utils): name the GPU classes in messages with a static typeName

Fixed · [`6915c8d0`](https://github.com/manit2004/wgblas/commit/6915c8d0b2c2d7dc4ecb25010c240ab2ff0d043a) · 2026-11-29

**Why:** Bundlers rename classes, so error messages built from GpuMatrix.name read "_GpuMatrix" or a single letter, failing the browser tests; use a static typeName.

requireOperand built "A must be a Float32Array or GpuMatrix." from the
class's .name, which bundlers rename: esbuild's code splitting made it
_GpuMatrix, failing sgemm's validation tests in every browser job, and the
minified browser bundle made it a single letter, as an app's own minifier
would. GpuMatrix and GpuVector now carry static typeName, which survives
both; the messages use it. Built-in host types keep using .name, which
bundlers never rename.

Areas: `src/classes` (4), `src/util`

<details>
<summary>5 files changed, +21 −3</summary>

- `src/classes/GpuMatrix.d.mts` — modified (+3 −0)
- `src/classes/GpuMatrix.mjs` — modified (+4 −0)
- `src/classes/GpuVector.d.mts` — modified (+3 −0)
- `src/classes/GpuVector.mjs` — modified (+4 −0)
- `src/util/validate.mjs` — modified (+7 −3)

</details>

#### docs: update the routine flow in src/README.md

Documentation · [`36d210db`](https://github.com/manit2004/wgblas/commit/36d210db35363398569b2f9a97d5d23c44804771) · 2026-11-29

**Why:** src/README.md's routine flow no longer matched the refactored routines; update it.

The general flow now follows the refactored routines: argument checks
through validate, the two early returns around the shape checks, the
row-major view, uploads inside the try with operandBuffer, the one-map
double-precision readback, and destroyBuffers in the finally. Notes that
sgemm and the other single-precision Level 3 routines label each step.

Areas: `src`

<details>
<summary>1 file changed, +11 −7</summary>

- `src/README.md` — modified (+11 −7)

</details>

#### refactor: shared argument checks and structure in the L3 single-precision routines

Changed · [`e3d4cbb3`](https://github.com/manit2004/wgblas/commit/e3d4cbb3ef6dced0bff5b91c541a8d57bef54b11) · 2026-11-29

**Why:** Give the other single-precision Level 3 routines sgemm's form: shared checks, commented steps, shared helpers.

sgemmtr, ssymm, ssyrk, ssyr2k, strmm and strsm move to sgemm's form: the
guards become calls to src/util/validate.mjs, in the same order and with
the same messages (except a GpuMatrix that's too small, which now names the
size needed and the size given); one residency flag instead of one per
operand; the body in commented sections following src/README.md; layoutOf
and flipTrans for the row-major view; u32/f32 Params fields; operandBuffer
and outputBuffer for uploads. strsm's solver is unchanged.

validate.mjs gains requireSquareStorage (a square C, or a symmetric or
triangular A: "ldc must be >= n.") and requireMatchingResidency (strmm's
and strsm's in-place B: "A and B must both be GpuMatrix or both be
Float32Array."), and its own tests in tests/utils/test.validate.js.

Fix: sgemmtr, ssymm, ssyrk and ssyr2k uploaded before their try, so a
failed upload leaked what was already made; the uploads now run inside it.

Checked against the previous code, call by call: bad values for every
argument, both layouts, every flag combination, alpha 0/1/1.5, beta
0/1/0.5, padded and unpadded leading dimensions, GPU-resident and mixed
operands, and strsm's blocked and block-inverse paths at orders 130 and
600 — the same results bit for bit and the same messages.

Areas: `src/sgemmtr`, `src/ssymm`, `src/ssyr2k`, `src/ssyrk`, `src/strmm`, `src/strsm`, `src/util`, `tests/utils`

<details>
<summary>8 files changed, +1081 −1048</summary>

- `src/sgemmtr/sgemmtr.mjs` — modified (+138 −192)
- `src/ssymm/ssymm.mjs` — modified (+168 −205)
- `src/ssyr2k/ssyr2k.mjs` — modified (+167 −213)
- `src/ssyrk/ssyrk.mjs` — modified (+140 −151)
- `src/strmm/strmm.mjs` — modified (+166 −188)
- `src/strsm/strsm.mjs` — modified (+69 −99)
- `src/util/validate.mjs` — modified (+49 −0)
- `tests/utils/test.validate.js` — added (+184 −0)

</details>

#### perf(utils): pool timestamp kits; read double-double results with one map

Performance · [`dc6a68a0`](https://github.com/manit2004/wgblas/commit/dc6a68a09d78f310b351b189ee3dc5135d21ed8d) · 2026-11-29

**Why:** Benchmark mode built and destroyed timestamp resources on every call (~400 µs, more than a small routine); pool them per device, and read both halves of double results with one map.

Benchmark mode built a timestamp query set, its resolve buffer and a
MAP_READ copy for every timed call and destroyed them after: ~400 µs a
call on a GTX 1650, more than a small routine's whole call. They now come
from a per-device pool (beginTimestamp takes one, extractTimestamp returns
it once read; cleanup() clears the pool). sscal and dscal at n = 1024 in
benchmark mode: 530 -> 161 and 587 -> 198 µs.

Double-double results came back through two readbacks, hi then lo, each
mapped separately. stageReadbackPair copies both halves into one pooled
readback buffer and extractResultPair maps it once; the 22 f64 routines
that return host arrays use them, as do GpuVector.read and GpuMatrix.read
(which also submitted twice). On the GTX 1650: GpuVector read 78 -> 55 µs,
ddot 284 -> 245, dscal 201 -> 184 at n = 1024.

On an Iris Xe neither changes much: its cost is the map latency itself
(~300 µs each), not creating buffers.

Areas: `src/util` (3), `src/classes` (2), `src/dasum`, `src/daxpy`, `src/dcopy`, `src/ddot`, `src/dgemm`, `src/dgemmtr`, and 18 more

<details>
<summary>29 files changed, +309 −352</summary>

- `src/classes/GpuMatrix.mjs` — modified (+11 −11)
- `src/classes/GpuVector.mjs` — modified (+11 −11)
- `src/dasum/dasum.mjs` — modified (+11 −12)
- `src/daxpy/daxpy.mjs` — modified (+5 −12)
- `src/dcopy/dcopy.mjs` — modified (+5 −12)
- `src/ddot/ddot.mjs` — modified (+11 −12)
- `src/dgemm/dgemm.mjs` — modified (+4 −11)
- `src/dgemmtr/dgemmtr.mjs` — modified (+4 −11)
- `src/dgemv/dgemv.mjs` — modified (+4 −11)
- `src/dger/dger.mjs` — modified (+4 −11)
- `src/dnrm2/dnrm2.mjs` — modified (+11 −12)
- `src/drot/drot.mjs` — modified (+7 −21)
- `src/drotm/drotm.mjs` — modified (+7 −21)
- `src/dscal/dscal.mjs` — modified (+5 −12)
- `src/dswap/dswap.mjs` — modified (+7 −21)
- `src/dsymm/dsymm.mjs` — modified (+4 −11)
- `src/dsymv/dsymv.mjs` — modified (+4 −11)
- `src/dsyr/dsyr.mjs` — modified (+4 −11)
- `src/dsyr2/dsyr2.mjs` — modified (+4 −11)
- `src/dsyr2k/dsyr2k.mjs` — modified (+4 −11)
- `src/dsyrk/dsyrk.mjs` — modified (+4 −11)
- `src/dtrmm/dtrmm.mjs` — modified (+4 −11)
- `src/dtrmv/dtrmv.mjs` — modified (+4 −11)
- `src/dtrsm/dtrsm.mjs` — modified (+7 −9)
- `src/dtrsv/dtrsv.mjs` — modified (+4 −11)
- `src/init.mjs` — modified (+3 −1)
- `src/util/benchmark.mjs` — modified (+85 −39)
- `src/util/buffer.mjs` — modified (+46 −2)
- `src/util/result.mjs` — modified (+25 −1)

</details>

#### refactor(sgemm): shared argument checks and helpers; fix a leak on failed upload

Changed · [`d4ea0396`](https://github.com/manit2004/wgblas/commit/d4ea03967eaa857de2186fc4b98e1ae539b2335b) · 2026-11-29

**Why:** sgemm's hand-written argument checks were long and repeated across routines; move them into shared validation helpers, group the body into the steps of src/README.md, and fix a leak when an upload failed.

sgemm's guards become calls to a new src/util/validate.mjs: requireOneOf,
requireScalar, requireIntegers, requireNonNegative, requirePositive,
requireOperand, requireSameResidency (which also returns whether the
operands are GPU-resident) and requireMatrixStorage. Each keeps the
message the routines already use, in the same order, except a GpuMatrix
that's too small, which now names the size needed and the size given.

Also new: src/util/layout.mjs (layoutOf, flipTrans), and in buffer.mjs
operandBuffer, outputBuffer and the u32/f32/i32 Params field makers.

sgemm's body is grouped into commented sections that follow src/README.md
(validate, early returns, row-major view, compile, upload, bind, dispatch,
read back, destroy), with one residency flag instead of three.

Fix: the uploads ran before the try, so a failed upload (B's or C's, or
the params buffer) leaked the buffers already made. They now run inside
it, and destroyBuffers skips null for buffers never created.

Tests: GPU-resident sgemm refuses mixed host and GPU operands and a
GpuMatrix that's too small; a failed upload frees every buffer the call
made (fails on the old code, which leaked A's).

Areas: `src/util` (4), `tests/sgemm` (2), `src/sgemm`

<details>
<summary>7 files changed, +520 −189</summary>

- `src/sgemm/sgemm.mjs` — modified (+137 −186)
- `src/util/buffer.mjs` — modified (+66 −3)
- `src/util/index.mjs` — modified (+2 −0)
- `src/util/layout.mjs` — added (+24 −0)
- `src/util/validate.mjs` — added (+155 −0)
- `tests/sgemm/src/gpustorage.sgemm.js` — modified (+87 −0)
- `tests/sgemm/src/test.sgemm.js` — modified (+49 −0)

</details>

#### ci: run the browser tests in WebKit on macOS

Build & CI · [`7555fbe5`](https://github.com/manit2004/wgblas/commit/7555fbe508f07a7aeb88b9e3882079cecb7349fe) · 2026-11-29

**Why:** Run the browser tests in WebKit, Safari's engine with its own WebGPU, on macOS.

tests/browser/run.mjs gains WGBLAS_BROWSER=webkit, Playwright's WebKit:
Safari's engine and its own WebGPU implementation. test-browser.yml runs
the suite in it on macos-15, where WebGPU is on by default and runs on
Metal (the runner's paravirtual GPU). Not on Linux, whose WebKit ports
(WebKitGTK, WPE) don't offer WebGPU, nor Windows, which Playwright's WebKit
doesn't support.

Like the Firefox jobs, the job is non-blocking until a run shows the suite
passes there, and runs headed.

Areas: `.github`, `tests/browser`, `tests`

<details>
<summary>3 files changed, +56 −10</summary>

- `.github/workflows/test-browser.yml` — modified (+39 −1)
- `tests/browser/run.mjs` — modified (+14 −7)
- `tests/tests.mk` — modified (+3 −2)

</details>

#### fix(types): declare device and _loBuf on GpuVector and GpuMatrix

Fixed · [`bcad4ed9`](https://github.com/manit2004/wgblas/commit/bcad4ed9abba288987f5c11b0795e7dc4c09d45b) · 2026-11-29

**Why:** GpuVector and GpuMatrix set device and _loBuf, but their type declarations didn't declare them.

Both classes set a public `device` (the GPUDevice their buffers live on,
which routines check operands against) and an internal `_loBuf` (the low
f32 halves of Float64Array-backed data), but their .d.mts files declared
neither.

Also tighten the JSDoc in src/util: extractResult returns the typed array
type it is given rather than Float32Array | Uint32Array, and the params and
passes arrays get shared ParamSpec and ComputePass typedefs. Comments only;
no runtime change.

Areas: `src/util` (3), `src/classes` (2)

<details>
<summary>5 files changed, +32 −6</summary>

- `src/classes/GpuMatrix.d.mts` — modified (+6 −0)
- `src/classes/GpuVector.d.mts` — modified (+6 −0)
- `src/util/buffer.mjs` — modified (+6 −1)
- `src/util/compute.mjs` — modified (+6 −1)
- `src/util/result.mjs` — modified (+8 −4)

</details>

#### perf(sgemv): skip A and x at alpha = 0 in gemv and symv

Performance · [`99f6b0a0`](https://github.com/manit2004/wgblas/commit/99f6b0a048f24702f974478128aa87a2e5bbda40) · 2026-11-24

**Why:** At alpha = 0, sgemv and ssymv still read A and x; run a single β·y pass instead, and add BLAS's quick return for alpha = 0 with beta = 1.

At alpha = 0, BLAS reduces y := alpha*op(A)*x + beta*y to beta*y (y := 0
at beta = 0, y not read) without reading A or x. sgemv and ssymv still ran
the whole product; dgemv and dsymv did too unless beta = 1. Each now runs a
single pass over y instead and doesn't upload A or x: the reduce kernel the
split-K paths already end with, run over no partials (src/util/scale.mjs).

sgemv and ssymv also gain the reference BLAS quick return (alpha = 0 with
beta = 1 leaves y untouched, no GPU work), which dgemv and dsymv already
had.

GTX 1650, GPU time at n = 4096, alpha = 0: sgemv 0.370 -> 0.0064 ms,
ssymv 0.309 -> 0.0066 ms, dgemv 0.877 -> 0.0076 ms, dsymv 1.376 ->
0.0078 ms. Other alpha values are unchanged.

Tests: ssymv gains the alpha = 0 test the others have (NaN and Infinity in
A and x, beta = 0 clearing a NaN in y); every alpha = 0 test now also runs
with a strided y; sgemv and ssymv test the quick return.

Areas: `src/util` (2), `src/dgemv`, `src/dsymv`, `src/sgemv`, `src/ssymv`, `tests/dgemv`, `tests/dsymv`, `tests/sgemv`, and 1 more

<details>
<summary>10 files changed, +545 −233</summary>

- `src/dgemv/dgemv.mjs` — modified (+43 −22)
- `src/dsymv/dsymv.mjs` — modified (+52 −30)
- `src/sgemv/sgemv.mjs` — modified (+27 −5)
- `src/ssymv/ssymv.mjs` — modified (+94 −71)
- `src/util/index.mjs` — modified (+1 −0)
- `src/util/scale.mjs` — added (+115 −0)
- `tests/dgemv/src/test.dgemv.js` — modified (+41 −35)
- `tests/dsymv/src/test.dsymv.js` — modified (+36 −35)
- `tests/sgemv/src/test.sgemv.js` — modified (+68 −35)
- `tests/ssymv/src/test.ssymv.js` — modified (+68 −0)

</details>

#### refactor(docs): rewrite runner.js and drop its dead code

Changed · [`ece1a9e9`](https://github.com/manit2004/wgblas/commit/ece1a9e906a12dcc8b1ff8bb8e9346239403c3e6) · 2026-11-24

**Why:** runner.js had grown dead code (image zoom, timed init retries); rewrite it in clear sections and run examples as an async function instead of eval.

- remove the image-zoom block, the timed init retries and the docs-root
  fallback; the script is loaded deferred, so one pass at start is enough
- split it into sections: styles, loading, theme, editors, JS examples,
  HTML examples and panels
- run examples as an async function body instead of eval
- update the runner.js notes in assets/index.mjs to match

Areas: `assets` (2)

<details>
<summary>2 files changed, +329 −625</summary>

- `assets/docs/runner.js` — modified (+317 −617)
- `assets/index.mjs` — modified (+12 −8)

</details>

#### perf(sgemm): skip the multiply at alpha = 0 in every gemm-based routine

Performance · [`d5ce224c`](https://github.com/manit2004/wgblas/commit/d5ce224c471ed2360050ef718ce5271d1204bed5) · 2026-11-21

**Why:** At alpha = 0 the gemm-based routines still ran the whole k loop and uploaded A and B; dispatch with k = 0 and skip A, B and the passes that only prepare them.

At alpha = 0, BLAS reduces C := alpha*op(A)*op(B) + beta*C to beta*C (and
trmm's B := alpha*op(A)*B to zeros) without reading A or B. The kernels
already zeroed the product term but still ran the whole k loop; now each
routine dispatches with k = 0, doesn't upload (or, for doubles, split) A
and B, and skips the passes that only prepare them: ssymm/dsymm's
symmetrize, strmm/dtrmm's triangularize, ssyrk/dsyrk's copy of A, and
ssyr2k/dsyr2k's second pass. Applies to sgemm, sgemmtr, ssyrk, ssyr2k,
ssymm, strmm and their double-precision counterparts.

sgemm, sgemmtr, ssyrk, ssyr2k and ssymm also gain the reference BLAS
quick return (alpha = 0 or k = 0 with beta = 1 leaves C untouched, no GPU
work), which the double-precision routines already had.

GTX 1650, GPU time: sgemm n=2048 at alpha = 0 went from 9.5 ms to 0.24 ms;
the others are 19-75x faster at alpha = 0 in single precision and
390-760x in double.

Areas: `src/dgemm`, `src/dgemmtr`, `src/dsymm`, `src/dsyr2k`, `src/dsyrk`, `src/dtrmm`, `src/sgemm`, `src/sgemmtr`, and 10 more

<details>
<summary>18 files changed, +808 −300</summary>

- `src/dgemm/dgemm.mjs` — modified (+33 −15)
- `src/dgemmtr/dgemmtr.mjs` — modified (+39 −21)
- `src/dsymm/dsymm.mjs` — modified (+87 −60)
- `src/dsyr2k/dsyr2k.mjs` — modified (+53 −25)
- `src/dsyrk/dsyrk.mjs` — modified (+25 −10)
- `src/dtrmm/dtrmm.mjs` — modified (+75 −46)
- `src/sgemm/sgemm.mjs` — modified (+29 −7)
- `src/sgemmtr/sgemmtr.mjs` — modified (+31 −7)
- `src/ssymm/ssymm.mjs` — modified (+75 −38)
- `src/ssyr2k/ssyr2k.mjs` — modified (+49 −18)
- `src/ssyrk/ssyrk.mjs` — modified (+33 −15)
- `src/strmm/strmm.mjs` — modified (+65 −38)
- `tests/dgemm/src/test.dgemm.js` — modified (+37 −0)
- `tests/sgemm/src/test.sgemm.js` — modified (+37 −0)
- `tests/sgemmtr/src/test.sgemmtr.js` — modified (+38 −0)
- `tests/ssymm/src/test.ssymm.js` — modified (+33 −0)
- `tests/ssyr2k/src/test.ssyr2k.js` — modified (+36 −0)
- `tests/ssyrk/src/test.ssyrk.js` — modified (+33 −0)

</details>

#### feat(dgemm): example running two dgemm products on two GPUs at once

Added · [`8dd6038f`](https://github.com/manit2004/wgblas/commit/8dd6038f9375684ce40f260f3bb0cb54c44793a6) · 2026-11-21

**Why:** Add an example running two dgemm products on two GPUs at once.

Areas: `examples/two-gpus-parallel`

<details>
<summary>1 file changed, +41 −0</summary>

- `examples/two-gpus-parallel/two-gpus-parallel.js` — added (+41 −0)

</details>

#### perf(sgemm): measure the kernel choice per device; skip C's upload at beta = 0

Performance · [`6d8f15c6`](https://github.com/manit2004/wgblas/commit/6d8f15c60dac2c233e2d41b85c64e26683a920b5) · 2026-11-21

**Why:** The large sgemm tile spilled registers on an Intel Iris Xe under Mesa and ran 13× slower; time both kernels once per device and use the faster. Also skip uploading C at beta = 0 when the kernel overwrites all of it.

Each device now times sgemm_large against sgemm_small once, on first use
(src/util/tiles.mjs), and keeps the faster one. The large tile spills its
registers on an Intel Iris Xe under Mesa (296 spills, 1,011 fills), where
it ran 13x slower than the small tile; measuring picks correctly there
without naming vendors. sgemm and every routine on its kernels (sgemmtr,
ssyrk, ssyr2k, ssymm, strmm, strsm) use the measured choice.

sgemm, ssymm and dgemm no longer upload C when beta = 0 and C holds only
the m x n result (no ldc padding, nothing past the matrix): the kernel
overwrites all of it. Host-array calls: sgemm n=2048 17% faster, dgemm
n=1024 21%.

Areas: `src/util` (3), `src/sgemm` (2), `src/dgemm`, `src/sgemmtr`, `src/shaders`, `src/ssymm`, `src/ssyr2k`, `src/ssyrk`, and 6 more

<details>
<summary>17 files changed, +509 −60</summary>

- `src/dgemm/dgemm.mjs` — modified (+8 −0)
- `src/sgemm/sgemm.d.mts` — modified (+3 −1)
- `src/sgemm/sgemm.mjs` — modified (+14 −9)
- `src/sgemmtr/sgemmtr.mjs` — modified (+5 −8)
- `src/shaders/sgemm_large.wgsl` — modified (+4 −0)
- `src/ssymm/ssymm.mjs` — modified (+14 −9)
- `src/ssyr2k/ssyr2k.mjs` — modified (+5 −8)
- `src/ssyrk/ssyrk.mjs` — modified (+5 −8)
- `src/strmm/strmm.mjs` — modified (+5 −8)
- `src/strsm/strsm.mjs` — modified (+6 −8)
- `src/util/buffer.mjs` — modified (+42 −0)
- `src/util/constants.mjs` — modified (+3 −1)
- `src/util/tiles.mjs` — added (+163 −0)
- `tests/dgemm/src/test.dgemm.js` — modified (+55 −0)
- `tests/sgemm/src/test.sgemm.js` — modified (+55 −0)
- `tests/ssymm/src/test.ssymm.js` — modified (+55 −0)
- `tests/utils/test.tiles.js` — added (+67 −0)

</details>

#### feat(sgemm): example splitting one sgemm across two GPUs

Added · [`39137e43`](https://github.com/manit2004/wgblas/commit/39137e43b0a468aafec94ff68e41eb7ae1193f4c) · 2026-11-21

**Why:** Add an example splitting one sgemm across two GPUs, to show the multi-device API.

Areas: `examples/sgemm-two-gpus`

<details>
<summary>1 file changed, +44 −0</summary>

- `examples/sgemm-two-gpus/sgemm-two-gpus.js` — added (+44 −0)

</details>

#### feat(dtrsm): core, tests, bench and examples added

Added · [`6e960dfa`](https://github.com/manit2004/wgblas/commit/6e960dfa2c56eb9f67783f0fc08debf209e3bd4e) · 2026-11-20

**Why:** Add dtrsm (double-precision triangular solve with many right-hand sides), with tests, examples and benchmarks.

Areas: `tests/dtrsm` (5), `benchmarks/dtrsm` (3), `examples/dtrsm` (3), `src/dtrsm` (2), `src/shaders` (2), `examples`, `index.d.mts`, `index.mjs`, and 5 more

<details>
<summary>23 files changed, +2258 −9</summary>

- `benchmarks/dtrsm/cuda/Makefile` — added (+14 −0)
- `benchmarks/dtrsm/cuda/dtrsm.c` — added (+82 −0)
- `benchmarks/dtrsm/wgblas/dtrsm.js` — added (+136 −0)
- `examples/dtrsm/dtrsm.js` — added (+34 −0)
- `examples/dtrsm/gpu.dtrsm.js` — added (+40 −0)
- `examples/dtrsm/web/dtrsm.html` — added (+46 −0)
- `examples/index.mjs` — modified (+1 −1)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dtrsm/dtrsm.d.mts` — added (+111 −0)
- `src/dtrsm/dtrsm.mjs` — added (+516 −0)
- `src/shaders/dtrsm_small.wgsl` — added (+124 −0)
- `src/shaders/index.mjs` — modified (+14 −1)
- `tests/dtrsm/edge-cases-column-major.json` — added (+92 −0)
- `tests/dtrsm/edge-cases.json` — added (+128 −0)
- `tests/dtrsm/helpers.js` — added (+82 −0)
- `tests/dtrsm/src/gpustorage.dtrsm.js` — added (+239 −0)
- `tests/dtrsm/src/test.dtrsm.js` — added (+577 −0)
- `tests/helpers/stdlib.js` — modified (+7 −3)
- `tests/index.mjs` — modified (+5 −4)
- `tsconfig.json` — modified (+1 −0)

</details>

#### docs: docs now moved to ci

Documentation · [`0fcbad03`](https://github.com/manit2004/wgblas/commit/0fcbad0323d2790939206eea031f0a656ba2bbb8) · 2026-11-18

**Why:** Build and deploy the docs from CI instead of committing the generated site to the repo.

Areas: `docs` (440), `.github` (2), `.gitignore`, `Makefile`, `scripts`

<details>
<summary>445 files changed, +70 −225035</summary>

- `.github/workflows/ci.yml` — modified (+8 −0)
- `.github/workflows/docs.yml` — added (+53 −0)
- `.gitignore` — modified (+3 −0)
- `Makefile` — modified (+1 −9)
- `scripts/index.mjs` — modified (+5 −0)
- `docs/` — 440 generated files: 440 deleted (+0 −225026)

</details>

#### feat: broswer tests added

Added · [`2e863f1b`](https://github.com/manit2004/wgblas/commit/2e863f1b332273f264c1f9d19397db0afd2132ba) · 2026-11-18

**Why:** Publish the browser test suite as a docs page, so anyone can run the tests on their own GPU and browser.

Areas: `docs` (394), `tests/browser` (12), `scripts` (2), `assets`, `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>411 files changed, +91983 −6891</summary>

- `assets/docs/runner.js` — modified (+46 −0)
- `scripts/copy-docs-assets.mjs` — modified (+19 −1)
- `scripts/index.mjs` — modified (+1 −1)
- `tests/browser/build-page.mjs` — added (+68 −0)
- `tests/browser/bundle.mjs` — modified (+84 −36)
- `tests/browser/index.mjs` — added (+20 −0)
- `tests/browser/page/environment.js` — added (+132 −0)
- `tests/browser/page/frame.html` — added (+5 −0)
- `tests/browser/page/frame.js` — added (+53 −0)
- `tests/browser/page/index.html` — added (+294 −0)
- `tests/browser/page/runner.js` — added (+418 −0)
- `tests/browser/page/transcript.js` — added (+145 −0)
- `tests/browser/report.mjs` — modified (+42 −53)
- `tests/browser/run.mjs` — modified (+74 −164)
- `tests/browser/server.mjs` — modified (+54 −19)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+1 −0)
- `docs/` — 394 generated files: 199 added, 195 modified (+90526 −6616)

</details>

#### feat: firefox windows tests removed

Added · [`4ee789be`](https://github.com/manit2004/wgblas/commit/4ee789be7e2de6785c20c06c49a5fc47f61fcea2) · 2026-11-18

**Why:** Drop Firefox on Windows, which offered no adapter on the runner.

Areas: `.github`

<details>
<summary>1 file changed, +9 −8</summary>

- `.github/workflows/test-browser.yml` — modified (+9 −8)

</details>

#### feat: firefox tests added

Added · [`030ff952`](https://github.com/manit2004/wgblas/commit/030ff9524f4f7f48ddf156da6274d0660b860890) · 2026-11-18

**Why:** Headless Firefox offers no WebGPU adapter; run it in a visible window (a virtual display on Linux), and report clearly when no adapter is found.

Areas: `.github`, `tests/browser`

<details>
<summary>2 files changed, +36 −13</summary>

- `.github/workflows/test-browser.yml` — modified (+8 −4)
- `tests/browser/run.mjs` — modified (+28 −9)

</details>

#### feat: firefox tests added

Added · [`95bf0157`](https://github.com/manit2004/wgblas/commit/95bf0157a8b6dbb7ea34d334b998ff5cabaaaee3) · 2026-11-18

**Why:** Add Firefox to the browser tests: its WebGPU is wgpu, a different implementation from Chrome's Dawn.

Areas: `.github`, `tests/browser`, `tests`

<details>
<summary>3 files changed, +103 −28</summary>

- `.github/workflows/test-browser.yml` — modified (+44 −3)
- `tests/browser/run.mjs` — modified (+55 −23)
- `tests/tests.mk` — modified (+4 −2)

</details>

#### ci: windows tests removed

Build & CI · [`cd537b42`](https://github.com/manit2004/wgblas/commit/cd537b428d5cc097286c31d7f77b04383e56e5c4) · 2026-11-18

**Why:** Drop the wgpu-on-Windows job: the crash is inside wgpu's native code on WARP, not in wgblas, and Dawn's D3D12 is already covered.

Areas: `.github`, `tests/wgpu`

<details>
<summary>2 files changed, +17 −275</summary>

- `.github/workflows/test-wgpu.yml` — modified (+17 −73)
- `tests/wgpu/diagnostics/crash.diag.mjs` — deleted (+0 −202)

</details>

#### ci(wgpu): capture the Windows crash and time each kernel

Build & CI · [`250a8404`](https://github.com/manit2004/wgblas/commit/250a8404ce286b5c06b1720ea7ee35a813034d40) · 2026-11-18

**Why:** The wgpu Windows job hit its 45-minute limit; raise it to 60, capture a crash dump of the failing kernel, and time compile against run per kernel.

The wgpu-on-WARP job ran 47 minutes against a 45-minute limit and was
cancelled. Raise the limit to 60.

Every crashing kernel compiles and then crashes when run, but Windows
Error Reporting wrote no dump on the hosted runner. Launch the simplest
one (ssymv) under Sysinternals ProcDump instead, and print its stack
with cdb.

The crash diagnostic now prints the seconds each kernel spends
compiling and running, to tell slow shader compiles from slow runs.

Areas: `.github`, `tests/wgpu`

<details>
<summary>2 files changed, +28 −21</summary>

- `.github/workflows/test-wgpu.yml` — modified (+21 −20)
- `tests/wgpu/diagnostics/crash.diag.mjs` — modified (+7 −1)

</details>

#### ci: fix ci

Build & CI · [`0778c685`](https://github.com/manit2004/wgblas/commit/0778c685d73c54628d48ca4733b444f1083e7e01) · 2026-11-18

**Why:** Have CI's audit fail only on high findings in the runtime dependencies users install, not on dev tooling.

Areas: `.github`

<details>
<summary>1 file changed, +13 −1</summary>

- `.github/workflows/ci.yml` — modified (+13 −1)

</details>

#### ci: fix ci

Build & CI · [`35aa5e1c`](https://github.com/manit2004/wgblas/commit/35aa5e1cc52ee8f7a755cddd705a584818212053) · 2026-11-18

**Why:** The audit fix had downgraded c8 and lint-staged, breaking CI; restore the versions.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +606 −1450</summary>

- `package-lock.json` — modified (+602 −1446)
- `package.json` — modified (+4 −4)

</details>

#### ci(shaders): trigger ci

Build & CI · [`605b0382`](https://github.com/manit2004/wgblas/commit/605b0382eb3d0f24f60855dc797f3a4e1da0ccd2) · 2026-11-18

**Why:** An empty commit to trigger CI.

#### ci(shaders): trigger ci

Build & CI · [`c606efce`](https://github.com/manit2004/wgblas/commit/c606efce34a49c356ed926e4d9188d5abd925806) · 2026-11-18

**Why:** An empty commit to trigger CI.

#### ci: trigger ci

Build & CI · [`37675ed4`](https://github.com/manit2004/wgblas/commit/37675ed4d416f4efeb1dc21c2a80f57a6fb91858) · 2026-11-18

**Why:** An empty commit to trigger CI.

#### fix: npm audit fixed

Fixed · [`df97cd57`](https://github.com/manit2004/wgblas/commit/df97cd57a1e5d513155c140776303d3ed7c0291f) · 2026-11-18

**Why:** Fix npm audit findings by changing dev dependency versions.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +1604 −534</summary>

- `package-lock.json` — modified (+1600 −530)
- `package.json` — modified (+4 −4)

</details>

#### feat: benchmark svg removed with real time rendering

Added · [`d68b568d`](https://github.com/manit2004/wgblas/commit/d68b568d9d8911dbc2261199342c2b1620ca1e21) · 2026-11-18

**Why:** Thousands of pre-rendered benchmark SVGs bloated the repo and docs; render the charts in the browser from the result JSON instead.

Areas: `docs` (2294), `assets` (1994), `benchmarks/bench-result` (96), `scripts` (6), `benchmarks/results` (3), `benchmarks/roofline` (3), `mcp` (3), `benchmarks` (2), and 6 more

<details>
<summary>4407 files changed, +47963 −345529</summary>

- `.github/workflows/bench.yml` — modified (+1 −4)
- `.gitignore` — modified (+1 −0)
- `Makefile` — modified (+4 −6)
- `assets/docs/bench.js` — added (+1122 −0)
- `assets/docs/runner.js` — modified (+214 −79)
- `assets/index.mjs` — modified (+6 −26)
- `assets/routines/routine_params.json` — modified (+23 −1)
- `benchmarks/index.mjs` — modified (+26 −20)
- `benchmarks/results-reader.mjs` — added (+584 −0)
- `benchmarks/roofline/index.mjs` — added (+21 −0)
- `benchmarks/roofline/wgblas/bandwidth.js` — modified (+1 −1)
- `benchmarks/roofline/wgblas/fma.js` — modified (+1 −1)
- `mcp/README.md` — modified (+1 −1)
- `mcp/docs-mcp.mjs` — modified (+170 −85)
- `mcp/package.json` — modified (+2 −1)
- `package.json` — modified (+1 −1)
- `scripts/copy-docs-assets.mjs` — added (+62 −0)
- `scripts/docs-mcp.mjs` — modified (+6 −2)
- `scripts/gen-bench-tables.py` — deleted (+0 −1572)
- `scripts/index.mjs` — modified (+38 −72)
- `scripts/roofline.mjs` — added (+113 −0)
- `scripts/roofline.py` — deleted (+0 −680)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+2 −1)
- `assets/benchmarks/` — 1990 generated files: 1990 deleted (+0 −87709)
- `benchmarks/bench-result/` — 96 generated files: 96 deleted (+0 −22041)
- `benchmarks/results/` — 3 generated files: 2 deleted, 1 added (+19 −594)
- `docs/` — 2294 generated files: 2081 deleted, 199 modified, 9 added, 5 renamed (+45544 −232631)

</details>

#### fix: windows test diagnostics

Fixed · [`040db41c`](https://github.com/manit2004/wgblas/commit/040db41c80a2ed7a30c9e83c7680bf8b5598d13b) · 2026-11-17

**Why:** Eight test files crashed wgpu on Windows with an access violation; add diagnostics to find which kernels.

Areas: `.github`, `tests/wgpu`

<details>
<summary>2 files changed, +237 −0</summary>

- `.github/workflows/test-wgpu.yml` — modified (+41 −0)
- `tests/wgpu/diagnostics/crash.diag.mjs` — added (+196 −0)

</details>

#### fix: windows test fixed

Fixed · [`1111d488`](https://github.com/manit2004/wgblas/commit/1111d4882692c842bcd177dfddeea12ebb9140d7) · 2026-11-17

**Why:** Make the Windows and macOS browser jobs blocking now that they pass, and remove the temporary diagnostics.

Areas: `.github`, `tests/browser`

<details>
<summary>2 files changed, +13 −30</summary>

- `.github/workflows/test-browser.yml` — modified (+0 −21)
- `tests/browser/diagnostics/dd-loop.diag.js` — modified (+13 −9)

</details>

#### fix: windows test fixed

Fixed · [`f34543f9`](https://github.com/manit2004/wgblas/commit/f34543f944f40575050a751ae38f06f3f87c29a6) · 2026-11-17

**Why:** Load each next matrix value at the end of the step, after the current one's last use, which avoids DXC's miscompile.

Areas: `src/shaders`, `tests/browser`

<details>
<summary>2 files changed, +39 −24</summary>

- `src/shaders/dtrsv_small.wgsl` — modified (+23 −24)
- `tests/browser/diagnostics/dd-loop.diag.js` — modified (+16 −0)

</details>

#### fix: windows test fixed

Fixed · [`693bfc77`](https://github.com/manit2004/wgblas/commit/693bfc77ae345a146a89b9fe3ba79f99955ffead) · 2026-11-17

**Why:** Add a diagnostic that isolates the miscompiled double-double loop pattern, to confirm the fix.

Areas: `.github`, `tests/browser`

<details>
<summary>2 files changed, +250 −18</summary>

- `.github/workflows/test-browser.yml` — modified (+10 −18)
- `tests/browser/diagnostics/dd-loop.diag.js` — added (+240 −0)

</details>

#### fix: windows test fixed

Fixed · [`82cc2dbb`](https://github.com/manit2004/wgblas/commit/82cc2dbba3cf0802dbec12f2c62e6873d13781f8) · 2026-11-17

**Why:** dtrsv's block solve was miscompiled by DXC; restructure the loop so fewer double-double values are alive across iterations.

Areas: `.github`, `src/shaders`

<details>
<summary>2 files changed, +27 −13</summary>

- `.github/workflows/test-browser.yml` — modified (+9 −2)
- `src/shaders/dtrsv_small.wgsl` — modified (+18 −11)

</details>

#### fix: dxc enabled in ci for windows

Fixed · [`5ab4d085`](https://github.com/manit2004/wgblas/commit/5ab4d0854ad8517690c1b62cf268e923cff23527) · 2026-11-17

**Why:** Narrow the diagnostics to tell a DXC optimiser bug from a code-generation one.

Areas: `.github`

<details>
<summary>1 file changed, +6 −7</summary>

- `.github/workflows/test-browser.yml` — modified (+6 −7)

</details>

#### fix: dxc enabled in ci for windows

Fixed · [`3865773e`](https://github.com/manit2004/wgblas/commit/3865773e7054553974cc837fdd96ee6c6c54a9c3) · 2026-11-17

**Why:** dtrsv gave wrong answers in Chrome on Windows; add temporary diagnostics comparing DXC with FXC.

Areas: `.github`

<details>
<summary>1 file changed, +20 −0</summary>

- `.github/workflows/test-browser.yml` — modified (+20 −0)

</details>

#### feat: browser tests added

Added · [`e59a10a1`](https://github.com/manit2004/wgblas/commit/e59a10a1a2d9ceff27186fd6e5bb63fb7c938878) · 2026-11-17

**Why:** Run the test suite in a real browser (Chrome via Playwright), which on Windows uses DXC; and split the backend workflow into Dawn, wgpu, shaders and browser workflows with shared setup actions.

Areas: `tests/browser` (10), `.github` (9), `tests/init` (2), `docs`, `package-lock.json`, `package.json`, `tests/helpers`, `tests`, and 1 more

<details>
<summary>27 files changed, +7090 −4672</summary>

- `.github/actions/dawn-adapter/action.yml` — added (+18 −0)
- `.github/actions/lavapipe/action.yml` — added (+23 −0)
- `.github/actions/setup-deno/action.yml` — added (+12 −0)
- `.github/actions/setup/action.yml` — added (+16 −0)
- `.github/workflows/test-backends.yml` — deleted (+0 −265)
- `.github/workflows/test-browser.yml` — added (+43 −0)
- `.github/workflows/test-dawn.yml` — added (+80 −0)
- `.github/workflows/test-shaders.yml` — added (+53 −0)
- `.github/workflows/test-wgpu.yml` — added (+84 −0)
- `package-lock.json` — modified (+387 −0)
- `package.json` — modified (+2 −0)
- `tests/browser/bundle.mjs` — added (+136 −0)
- `tests/browser/report.mjs` — added (+59 −0)
- `tests/browser/run.mjs` — added (+183 −0)
- `tests/browser/server.mjs` — added (+52 −0)
- `tests/browser/stand-ins/assert.mjs` — added (+7 −0)
- `tests/browser/stand-ins/fs.mjs` — added (+11 −0)
- `tests/browser/stand-ins/node-test.mjs` — added (+169 −0)
- `tests/browser/stand-ins/path.mjs` — added (+12 −0)
- `tests/browser/stand-ins/url.mjs` — added (+7 −0)
- `tests/browser/stand-ins/webgpu.mjs` — added (+10 −0)
- `tests/helpers/device.js` — modified (+26 −5)
- `tests/init/src/test.init.browser.js` — modified (+58 −53)
- `tests/init/src/test.init.unsupported.js` — modified (+33 −28)
- `tests/tests.mk` — modified (+10 −1)
- `tests/utils/test.pipeline.js` — modified (+27 −15)
- `docs/` — 1 generated file: 1 modified (+5572 −4305)

</details>

#### feat(dxc): dxc tests removed

Added · [`06843236`](https://github.com/manit2004/wgblas/commit/068432361df2f107896e94a6044d9c8b4ae5f49f) · 2026-11-17

**Why:** The webgpu npm package's Dawn can't load DXC, so the check never tested it; remove it and cover DXC through real Chrome instead.

Areas: `tests/dxc` (2), `.github`

<details>
<summary>3 files changed, +1 −148</summary>

- `.github/workflows/test-backends.yml` — modified (+1 −63)
- `tests/dxc/check.mjs` — deleted (+0 −66)
- `tests/dxc/preload.mjs` — deleted (+0 −19)

</details>

#### feat(dxc): dxc tests fixed

Added · [`7718629c`](https://github.com/manit2004/wgblas/commit/7718629cda4b3f1956b58ef4d30c6d0cd1a5425a) · 2026-11-17

**Why:** Fix a quoting error in the DXC workflow step.

Areas: `.github`

<details>
<summary>1 file changed, +1 −1</summary>

- `.github/workflows/test-backends.yml` — modified (+1 −1)

</details>

#### feat(dxc): dxc tests fixed

Added · [`a87d4e0c`](https://github.com/manit2004/wgblas/commit/a87d4e0c306c8d142e6caa1ef718656471250f12) · 2026-11-17

**Why:** The DXC check still fell back to FXC; install DXC where Dawn loads it, and report why it fell back.

Areas: `.github`, `tests/dxc`

<details>
<summary>2 files changed, +21 −9</summary>

- `.github/workflows/test-backends.yml` — modified (+10 −8)
- `tests/dxc/check.mjs` — modified (+11 −1)

</details>

#### feat(dxc): dxc tests fixed

Added · [`4019c27e`](https://github.com/manit2004/wgblas/commit/4019c27e7995c2c52920ceb179dd06e5a3df718b) · 2026-11-17

**Why:** Fix the DXC check's Windows path handling.

Areas: `.github`, `tests/dxc`, `tests/wgpu`

<details>
<summary>3 files changed, +19 −6</summary>

- `.github/workflows/test-backends.yml` — modified (+3 −3)
- `tests/dxc/check.mjs` — modified (+3 −1)
- `tests/wgpu/run.mjs` — modified (+13 −2)

</details>

#### feat(dxc): dxc tests added

Added · [`c5db0fc8`](https://github.com/manit2004/wgblas/commit/c5db0fc87254f368d30e9fa5d60168cb64c7e6cd) · 2026-11-17

**Why:** Chrome on Windows compiles shaders with DXC rather than FXC; try to test with DXC in CI too.

Areas: `tests/dxc` (2), `.github`

<details>
<summary>3 files changed, +189 −3</summary>

- `.github/workflows/test-backends.yml` — modified (+116 −3)
- `tests/dxc/check.mjs` — added (+54 −0)
- `tests/dxc/preload.mjs` — added (+19 −0)

</details>

#### feat: ci workflow fixed

Added · [`933e9f4a`](https://github.com/manit2004/wgblas/commit/933e9f4a5a41dea34c8ea5f8946c5a532eee17a6) · 2026-11-16

**Why:** Make the D3D12 job blocking, and widen the double-precision Level 3 test bounds slightly for the cost of splitting C into halves.

Areas: `.github`, `tests/dgemm`, `tests/dgemmtr`, `tests/dsymm`, `tests/dsyrk`

<details>
<summary>5 files changed, +12 −12</summary>

- `.github/workflows/test-backends.yml` — modified (+0 −2)
- `tests/dgemm/helpers.js` — modified (+5 −3)
- `tests/dgemmtr/helpers.js` — modified (+2 −2)
- `tests/dsymm/helpers.js` — modified (+3 −3)
- `tests/dsyrk/helpers.js` — modified (+2 −2)

</details>

#### feat: ci workflow fixed for windows

Added · [`91f9bd2d`](https://github.com/manit2004/wgblas/commit/91f9bd2d4328741725bfd70d04579015f7b1b107) · 2026-11-16

**Why:** Under D3D12's FXC compiler, reading a vector lane at a runtime index returned NaN in every lane once any lane held Inf or NaN; select the lane explicitly.

Areas: `src/shaders` (2), `tests/shaders`

<details>
<summary>3 files changed, +32 −17</summary>

- `src/shaders/dgemm_small.wgsl` — modified (+4 −2)
- `src/shaders/f64/utils/batch.wgsl` — modified (+10 −1)
- `tests/shaders/src/test.dekker.js` — modified (+18 −14)

</details>

#### feat: ci workflow fixed for windows

Added · [`000a6bff`](https://github.com/manit2004/wgblas/commit/000a6bff340ee0d0f2c5a285093251311a06a8bc) · 2026-11-16

**Why:** On D3D12, ldexp is defined as v · 2^e, which underflows to 0 for very small scales and broke snrm2 and dnrm2; scale by editing the exponent bits instead.

Areas: `src/shaders` (2), `tests/shaders`

<details>
<summary>3 files changed, +254 −8</summary>

- `src/shaders/reduction/scaledSum.wgsl` — modified (+24 −6)
- `src/shaders/reduction/scaledSumF64.wgsl` — modified (+19 −2)
- `tests/shaders/src/test.dekker.js` — added (+211 −0)

</details>

#### feat: ci workflow added for windows

Added · [`90cddc5b`](https://github.com/manit2004/wgblas/commit/90cddc5bd65be16acb0942777d5cd037c8d006b3) · 2026-11-16

**Why:** Add a Windows job running the suite on D3D12 (WARP, a CPU driver).

Areas: `.github`

<details>
<summary>1 file changed, +45 −1</summary>

- `.github/workflows/test-backends.yml` — modified (+45 −1)

</details>

#### feat: ci workflow adde for windows

Added · [`1120d57e`](https://github.com/manit2004/wgblas/commit/1120d57e2a8d340576e8f734d6d3c4dbdc9be5bf) · 2026-11-16

**Why:** Make the Metal job blocking now that it passes.

Areas: `.github`

<details>
<summary>1 file changed, +2 −4</summary>

- `.github/workflows/test-backends.yml` — modified (+2 −4)

</details>

#### feat: ci workflow fixed for apple

Added · [`d38d825e`](https://github.com/manit2004/wgblas/commit/d38d825eae021028919aef849a82069aa281451c) · 2026-11-16

**Why:** On Apple's Metal, the double-double routines were only f32-accurate because the compiler folded away the error terms; hide the intermediate values from the optimiser so they survive.

Areas: `src/shaders` (3)

<details>
<summary>3 files changed, +97 −34</summary>

- `src/shaders/f64/utils/add.wgsl` — modified (+43 −13)
- `src/shaders/f64/utils/batch.wgsl` — modified (+36 −13)
- `src/shaders/f64/utils/multiply.wgsl` — modified (+18 −8)

</details>

#### feat: ci workflow fixed

Added · [`eb96c8dc`](https://github.com/manit2004/wgblas/commit/eb96c8dc43ab787703557afce91ce2936f030149) · 2026-11-16

**Why:** Fix the new backend workflow's setup, and let the cscal tests pass on runners without timestamp queries.

Areas: `tests/cscal` (2), `.github`

<details>
<summary>3 files changed, +41 −19</summary>

- `.github/workflows/test-backends.yml` — modified (+25 −15)
- `tests/cscal/src/gpustorage.cscal.js` — modified (+8 −2)
- `tests/cscal/src/test.cscal.js` — modified (+8 −2)

</details>

#### feat: ci workflow added for different backends

Added · [`46c1d588`](https://github.com/manit2004/wgblas/commit/46c1d588ada3b95a7d4666c6a9b4ee2d710d4844) · 2026-11-16

**Why:** CI only ran on NVIDIA through Dawn; add a GPU-free workflow covering other backends: lavapipe (Vulkan on the CPU), Metal on macOS and wgpu.

Areas: `.github`

<details>
<summary>1 file changed, +162 −0</summary>

- `.github/workflows/test-backends.yml` — added (+162 −0)

</details>

#### feat(shaders): shader compile tests added in different backends

Added · [`0f17c458`](https://github.com/manit2004/wgblas/commit/0f17c45895e2197d1f93eb8afd22a65537228b4f) · 2026-11-16

**Why:** Check every shader's output on each backend language (SPIR-V, MSL, HLSL) via naga, with make targets to install the tools.

Areas: `tests/shaders` (3), `tests/cscal` (2), `tests/utils` (2), `tests/wgpu` (2), `.cargo`, `Makefile`, `index.d.mts`, `src`, and 3 more

<details>
<summary>16 files changed, +712 −248</summary>

- `.cargo/config.toml` — added (+11 −0)
- `Makefile` — modified (+31 −3)
- `index.d.mts` — modified (+2 −1)
- `src/init.mjs` — modified (+9 −6)
- `tests/cscal/src/gpustorage.cscal.js` — modified (+19 −15)
- `tests/cscal/src/test.cscal.js` — modified (+20 −16)
- `tests/helpers/device.js` — modified (+15 −0)
- `tests/init/src/test.init.js` — modified (+152 −118)
- `tests/shaders/helpers.js` — modified (+20 −0)
- `tests/shaders/src/test.backends.js` — added (+152 −0)
- `tests/shaders/src/test.naga.js` — modified (+7 −18)
- `tests/tests.mk` — modified (+10 −1)
- `tests/utils/test.benchmark.js` — modified (+101 −69)
- `tests/utils/test.result.js` — modified (+3 −1)
- `tests/wgpu/probe.mjs` — added (+32 −0)
- `tests/wgpu/run.mjs` — added (+128 −0)

</details>

#### test(shaders): compile every shader under Dawn and naga

Tests · [`0c73d603`](https://github.com/manit2004/wgblas/commit/0c73d60353034c7c8924c19bf3339378eee29f2b) · 2026-11-15

**Why:** Shaders were only compiled when a routine's test ran them on one backend; compile every shader under both Dawn and naga (wgpu's compiler) so a shader one rejects is caught.

Areas: `tests/shaders` (3)

<details>
<summary>3 files changed, +190 −0</summary>

- `tests/shaders/helpers.js` — added (+97 −0)
- `tests/shaders/src/test.dawn.js` — added (+32 −0)
- `tests/shaders/src/test.naga.js` — added (+61 −0)

</details>

#### fix: refresh B per call in dtrmm benchmark, catch init errors in example

Fixed · [`1c8e1154`](https://github.com/manit2004/wgblas/commit/1c8e1154f6fdf3a03795525627aa34ac713757e4) · 2026-11-15

**Why:** dtrmm updates B in place, so each benchmark call compounded the last; refresh B before every call. And show init errors in the browser example rather than failing silently.

Areas: `benchmarks/dtrmm`, `examples/dtrmm`

<details>
<summary>2 files changed, +27 −11</summary>

- `benchmarks/dtrmm/wgblas/dtrmm.js` — modified (+24 −10)
- `examples/dtrmm/web/dtrmm.html` — modified (+3 −1)

</details>

#### fix: size dtrmm output buffers to B's own storage

Fixed · [`baf14c9d`](https://github.com/manit2004/wgblas/commit/baf14c9d5db87a7bad6be09ad84784ad332ac2ba) · 2026-11-15

**Why:** dtrmm sized its output by m × n, so a GpuMatrix B holding more rows than m lost them when its buffer was replaced; size the output to B's own storage.

Areas: `tests/dtrmm` (2), `src/dtrmm`

<details>
<summary>3 files changed, +65 −10</summary>

- `src/dtrmm/dtrmm.mjs` — modified (+7 −10)
- `tests/dtrmm/src/gpustorage.dtrmm.js` — modified (+27 −0)
- `tests/dtrmm/src/test.dtrmm.js` — modified (+31 −0)

</details>

#### feat(dtrmm): core, tests, examples, docs and benchmarks added

Added · [`352b39b9`](https://github.com/manit2004/wgblas/commit/352b39b946af82a4a8a55b8e21fb458d76bca3bf) · 2026-11-15

**Why:** Add dtrmm (double-precision triangular matrix product), with tests, examples, docs and benchmarks.

Areas: `tests/dtrmm` (5), `benchmarks/dtrmm` (3), `examples/dtrmm` (3), `benchmarks/results` (2), `src/dtrmm` (2), `index.d.mts`, `index.mjs`, `package.json`, and 4 more

<details>
<summary>22 files changed, +1827 −7</summary>

- `benchmarks/dtrmm/cuda/Makefile` — added (+14 −0)
- `benchmarks/dtrmm/cuda/dtrmm.c` — added (+83 −0)
- `benchmarks/dtrmm/wgblas/dtrmm.js` — added (+100 −0)
- `examples/dtrmm/dtrmm.js` — added (+33 −0)
- `examples/dtrmm/gpu.dtrmm.js` — added (+40 −0)
- `examples/dtrmm/web/dtrmm.html` — added (+43 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dtrmm/dtrmm.d.mts` — added (+120 −0)
- `src/dtrmm/dtrmm.mjs` — added (+403 −0)
- `src/shaders/triangularize.wgsl` — modified (+4 −3)
- `tests/dtrmm/edge-cases-column-major.json` — added (+107 −0)
- `tests/dtrmm/edge-cases.json` — added (+156 −0)
- `tests/dtrmm/helpers.js` — added (+61 −0)
- `tests/dtrmm/src/gpustorage.dtrmm.js` — added (+172 −0)
- `tests/dtrmm/src/test.dtrmm.js` — added (+421 −0)
- `tests/helpers/stdlib.js` — modified (+8 −4)
- `tsconfig.json` — modified (+1 −0)
- `benchmarks/results/` — 2 generated files: 2 added (+52 −0)

</details>

#### refactor: c benchmarks in L3

Changed · [`b1587fc5`](https://github.com/manit2004/wgblas/commit/b1587fc595f4dc6e377b03827c4c9d832f9f7b98) · 2026-11-13

**Why:** Move the Level 3 cuBLAS benchmarks onto the shared C harness.

Areas: `benchmarks/ssymm` (9), `benchmarks/ssyr2k` (9), `benchmarks/strmm` (9), `benchmarks/strsm` (9), `benchmarks/dsyrk` (8), `benchmarks/ssyrk` (8), `benchmarks/dgemm` (7), `benchmarks/sgemm` (7), and 1 more

<details>
<summary>67 files changed, +545 −7469</summary>

- `benchmarks/dgemm/cuda/Makefile` — modified (+3 −17)
- `benchmarks/dgemm/cuda/alpha.dgemm.c` — deleted (+0 −128)
- `benchmarks/dgemm/cuda/beta.dgemm.c` — deleted (+0 −128)
- `benchmarks/dgemm/cuda/dgemm.c` — modified (+55 −105)
- `benchmarks/dgemm/cuda/ldb.dgemm.c` — deleted (+0 −143)
- `benchmarks/dgemm/cuda/ldc.dgemm.c` — deleted (+0 −131)
- `benchmarks/dgemm/cuda/trans.dgemm.c` — deleted (+0 −143)
- `benchmarks/dsyrk/cuda/Makefile` — modified (+3 −20)
- `benchmarks/dsyrk/cuda/alpha.dsyrk.c` — deleted (+0 −134)
- `benchmarks/dsyrk/cuda/beta.dsyrk.c` — deleted (+0 −133)
- `benchmarks/dsyrk/cuda/dsyrk.c` — modified (+53 −93)
- `benchmarks/dsyrk/cuda/lda.dsyrk.c` — deleted (+0 −124)
- `benchmarks/dsyrk/cuda/ldc.dsyrk.c` — deleted (+0 −133)
- `benchmarks/dsyrk/cuda/trans.dsyrk.c` — deleted (+0 −111)
- `benchmarks/dsyrk/cuda/uplo.dsyrk.c` — deleted (+0 −133)
- `benchmarks/sgemm/cuda/Makefile` — modified (+3 −17)
- `benchmarks/sgemm/cuda/alpha.sgemm.c` — deleted (+0 −135)
- `benchmarks/sgemm/cuda/beta.sgemm.c` — deleted (+0 −134)
- `benchmarks/sgemm/cuda/ldb.sgemm.c` — deleted (+0 −135)
- `benchmarks/sgemm/cuda/ldc.sgemm.c` — deleted (+0 −134)
- `benchmarks/sgemm/cuda/sgemm.c` — modified (+56 −97)
- `benchmarks/sgemm/cuda/trans.sgemm.c` — deleted (+0 −136)
- `benchmarks/ssymm/cuda/Makefile` — modified (+3 −23)
- `benchmarks/ssymm/cuda/alpha.ssymm.c` — deleted (+0 −135)
- `benchmarks/ssymm/cuda/beta.ssymm.c` — deleted (+0 −134)
- `benchmarks/ssymm/cuda/lda.ssymm.c` — deleted (+0 −133)
- `benchmarks/ssymm/cuda/ldb.ssymm.c` — deleted (+0 −133)
- `benchmarks/ssymm/cuda/ldc.ssymm.c` — deleted (+0 −134)
- `benchmarks/ssymm/cuda/side.ssymm.c` — deleted (+0 −134)
- `benchmarks/ssymm/cuda/ssymm.c` — modified (+72 −101)
- `benchmarks/ssymm/cuda/uplo.ssymm.c` — deleted (+0 −134)
- `benchmarks/ssyr2k/cuda/Makefile` — modified (+3 −23)
- `benchmarks/ssyr2k/cuda/alpha.ssyr2k.c` — deleted (+0 −135)
- `benchmarks/ssyr2k/cuda/beta.ssyr2k.c` — deleted (+0 −134)
- `benchmarks/ssyr2k/cuda/lda.ssyr2k.c` — deleted (+0 −124)
- `benchmarks/ssyr2k/cuda/ldb.ssyr2k.c` — deleted (+0 −133)
- `benchmarks/ssyr2k/cuda/ldc.ssyr2k.c` — deleted (+0 −134)
- `benchmarks/ssyr2k/cuda/ssyr2k.c` — modified (+58 −91)
- `benchmarks/ssyr2k/cuda/trans.ssyr2k.c` — deleted (+0 −110)
- `benchmarks/ssyr2k/cuda/uplo.ssyr2k.c` — deleted (+0 −134)
- `benchmarks/ssyrk/cuda/Makefile` — modified (+3 −20)
- `benchmarks/ssyrk/cuda/alpha.ssyrk.c` — deleted (+0 −128)
- `benchmarks/ssyrk/cuda/beta.ssyrk.c` — deleted (+0 −127)
- `benchmarks/ssyrk/cuda/lda.ssyrk.c` — deleted (+0 −119)
- `benchmarks/ssyrk/cuda/ldc.ssyrk.c` — deleted (+0 −127)
- `benchmarks/ssyrk/cuda/ssyrk.c` — modified (+53 −87)
- `benchmarks/ssyrk/cuda/trans.ssyrk.c` — deleted (+0 −105)
- `benchmarks/ssyrk/cuda/uplo.ssyrk.c` — deleted (+0 −127)
- `benchmarks/strmm/cuda/Makefile` — modified (+3 −23)
- `benchmarks/strmm/cuda/alpha.strmm.c` — deleted (+0 −135)
- `benchmarks/strmm/cuda/diag.strmm.c` — deleted (+0 −135)
- `benchmarks/strmm/cuda/lda.strmm.c` — deleted (+0 −133)
- `benchmarks/strmm/cuda/ldb.strmm.c` — deleted (+0 −133)
- `benchmarks/strmm/cuda/side.strmm.c` — deleted (+0 −134)
- `benchmarks/strmm/cuda/strmm.c` — modified (+82 −99)
- `benchmarks/strmm/cuda/transA.strmm.c` — deleted (+0 −134)
- `benchmarks/strmm/cuda/uplo.strmm.c` — deleted (+0 −134)
- `benchmarks/strsm/cuda/Makefile` — modified (+3 −23)
- `benchmarks/strsm/cuda/alpha.strsm.c` — deleted (+0 −130)
- `benchmarks/strsm/cuda/diag.strsm.c` — deleted (+0 −130)
- `benchmarks/strsm/cuda/lda.strsm.c` — deleted (+0 −128)
- `benchmarks/strsm/cuda/ldb.strsm.c` — deleted (+0 −128)
- `benchmarks/strsm/cuda/side.strsm.c` — deleted (+0 −129)
- `benchmarks/strsm/cuda/strsm.c` — modified (+82 −96)
- `benchmarks/strsm/cuda/transA.strsm.c` — deleted (+0 −129)
- `benchmarks/strsm/cuda/uplo.strsm.c` — deleted (+0 −129)
- `benchmarks/utils/harness.h` — modified (+10 −4)

</details>

#### refactor: js benchmark suite written for L3

Changed · [`173ff416`](https://github.com/manit2004/wgblas/commit/173ff416caefa05a255bfcd283ecd1b86936cf42) · 2026-11-13

**Why:** Move the Level 3 JS benchmarks onto the shared data-driven suite.

Areas: `benchmarks/dgemmtr` (10), `benchmarks/sgemmtr` (10), `benchmarks/ssymm` (9), `benchmarks/ssyr2k` (9), `benchmarks/strmm` (9), `benchmarks/strsm` (9), `benchmarks/dsyrk` (8), `benchmarks/ssyrk` (8), and 3 more

<details>
<summary>87 files changed, +1062 −11512</summary>

- `benchmarks/dgemm/wgblas/alpha.dgemm.js` — deleted (+0 −145)
- `benchmarks/dgemm/wgblas/beta.dgemm.js` — deleted (+0 −145)
- `benchmarks/dgemm/wgblas/dgemm.js` — modified (+115 −130)
- `benchmarks/dgemm/wgblas/layout.dgemm.js` — deleted (+0 −127)
- `benchmarks/dgemm/wgblas/ldb.dgemm.js` — deleted (+0 −158)
- `benchmarks/dgemm/wgblas/ldc.dgemm.js` — deleted (+0 −144)
- `benchmarks/dgemm/wgblas/trans.dgemm.js` — deleted (+0 −155)
- `benchmarks/dgemmtr/wgblas/alpha.dgemmtr.js` — deleted (+0 −147)
- `benchmarks/dgemmtr/wgblas/beta.dgemmtr.js` — deleted (+0 −147)
- `benchmarks/dgemmtr/wgblas/dgemmtr.js` — modified (+99 −131)
- `benchmarks/dgemmtr/wgblas/layout.dgemmtr.js` — deleted (+0 −129)
- `benchmarks/dgemmtr/wgblas/lda.dgemmtr.js` — deleted (+0 −146)
- `benchmarks/dgemmtr/wgblas/ldb.dgemmtr.js` — deleted (+0 −146)
- `benchmarks/dgemmtr/wgblas/ldc.dgemmtr.js` — deleted (+0 −146)
- `benchmarks/dgemmtr/wgblas/transA.dgemmtr.js` — deleted (+0 −146)
- `benchmarks/dgemmtr/wgblas/transB.dgemmtr.js` — deleted (+0 −146)
- `benchmarks/dgemmtr/wgblas/uplo.dgemmtr.js` — deleted (+0 −146)
- `benchmarks/dsyrk/wgblas/alpha.dsyrk.js` — deleted (+0 −130)
- `benchmarks/dsyrk/wgblas/beta.dsyrk.js` — deleted (+0 −130)
- `benchmarks/dsyrk/wgblas/dsyrk.js` — modified (+98 −112)
- `benchmarks/dsyrk/wgblas/layout.dsyrk.js` — deleted (+0 −118)
- `benchmarks/dsyrk/wgblas/lda.dsyrk.js` — deleted (+0 −99)
- `benchmarks/dsyrk/wgblas/ldc.dsyrk.js` — deleted (+0 −129)
- `benchmarks/dsyrk/wgblas/trans.dsyrk.js` — deleted (+0 −81)
- `benchmarks/dsyrk/wgblas/uplo.dsyrk.js` — deleted (+0 −129)
- `benchmarks/index.mjs` — modified (+10 −7)
- `benchmarks/sgemm/wgblas/alpha.sgemm.js` — deleted (+0 −145)
- `benchmarks/sgemm/wgblas/beta.sgemm.js` — deleted (+0 −145)
- `benchmarks/sgemm/wgblas/layout.sgemm.js` — deleted (+0 −127)
- `benchmarks/sgemm/wgblas/ldb.sgemm.js` — deleted (+0 −158)
- `benchmarks/sgemm/wgblas/ldc.sgemm.js` — deleted (+0 −144)
- `benchmarks/sgemm/wgblas/sgemm.js` — modified (+116 −131)
- `benchmarks/sgemm/wgblas/trans.sgemm.js` — deleted (+0 −155)
- `benchmarks/sgemmtr/wgblas/alpha.sgemmtr.js` — deleted (+0 −147)
- `benchmarks/sgemmtr/wgblas/beta.sgemmtr.js` — deleted (+0 −147)
- `benchmarks/sgemmtr/wgblas/layout.sgemmtr.js` — deleted (+0 −129)
- `benchmarks/sgemmtr/wgblas/lda.sgemmtr.js` — deleted (+0 −146)
- `benchmarks/sgemmtr/wgblas/ldb.sgemmtr.js` — deleted (+0 −146)
- `benchmarks/sgemmtr/wgblas/ldc.sgemmtr.js` — deleted (+0 −146)
- `benchmarks/sgemmtr/wgblas/sgemmtr.js` — modified (+100 −131)
- `benchmarks/sgemmtr/wgblas/transA.sgemmtr.js` — deleted (+0 −146)
- `benchmarks/sgemmtr/wgblas/transB.sgemmtr.js` — deleted (+0 −146)
- `benchmarks/sgemmtr/wgblas/uplo.sgemmtr.js` — deleted (+0 −146)
- `benchmarks/ssymm/wgblas/alpha.ssymm.js` — deleted (+0 −143)
- `benchmarks/ssymm/wgblas/beta.ssymm.js` — deleted (+0 −143)
- `benchmarks/ssymm/wgblas/layout.ssymm.js` — deleted (+0 −125)
- `benchmarks/ssymm/wgblas/lda.ssymm.js` — deleted (+0 −142)
- `benchmarks/ssymm/wgblas/ldb.ssymm.js` — deleted (+0 −142)
- `benchmarks/ssymm/wgblas/ldc.ssymm.js` — deleted (+0 −142)
- `benchmarks/ssymm/wgblas/side.ssymm.js` — deleted (+0 −142)
- `benchmarks/ssymm/wgblas/ssymm.js` — modified (+93 −122)
- `benchmarks/ssymm/wgblas/uplo.ssymm.js` — deleted (+0 −142)
- `benchmarks/ssyr2k/wgblas/alpha.ssyr2k.js` — deleted (+0 −143)
- `benchmarks/ssyr2k/wgblas/beta.ssyr2k.js` — deleted (+0 −143)
- `benchmarks/ssyr2k/wgblas/layout.ssyr2k.js` — deleted (+0 −125)
- `benchmarks/ssyr2k/wgblas/lda.ssyr2k.js` — deleted (+0 −126)
- `benchmarks/ssyr2k/wgblas/ldb.ssyr2k.js` — deleted (+0 −142)
- `benchmarks/ssyr2k/wgblas/ldc.ssyr2k.js` — deleted (+0 −142)
- `benchmarks/ssyr2k/wgblas/ssyr2k.js` — modified (+107 −125)
- `benchmarks/ssyr2k/wgblas/trans.ssyr2k.js` — deleted (+0 −85)
- `benchmarks/ssyr2k/wgblas/uplo.ssyr2k.js` — deleted (+0 −142)
- `benchmarks/ssyrk/wgblas/alpha.ssyrk.js` — deleted (+0 −130)
- `benchmarks/ssyrk/wgblas/beta.ssyrk.js` — deleted (+0 −130)
- `benchmarks/ssyrk/wgblas/layout.ssyrk.js` — deleted (+0 −118)
- `benchmarks/ssyrk/wgblas/lda.ssyrk.js` — deleted (+0 −100)
- `benchmarks/ssyrk/wgblas/ldc.ssyrk.js` — deleted (+0 −129)
- `benchmarks/ssyrk/wgblas/ssyrk.js` — modified (+100 −112)
- `benchmarks/ssyrk/wgblas/trans.ssyrk.js` — deleted (+0 −80)
- `benchmarks/ssyrk/wgblas/uplo.ssyrk.js` — deleted (+0 −129)
- `benchmarks/strmm/wgblas/alpha.strmm.js` — deleted (+0 −133)
- `benchmarks/strmm/wgblas/diag.strmm.js` — deleted (+0 −132)
- `benchmarks/strmm/wgblas/layout.strmm.js` — deleted (+0 −127)
- `benchmarks/strmm/wgblas/lda.strmm.js` — deleted (+0 −132)
- `benchmarks/strmm/wgblas/ldb.strmm.js` — deleted (+0 −132)
- `benchmarks/strmm/wgblas/side.strmm.js` — deleted (+0 −132)
- `benchmarks/strmm/wgblas/strmm.js` — modified (+90 −114)
- `benchmarks/strmm/wgblas/transA.strmm.js` — deleted (+0 −132)
- `benchmarks/strmm/wgblas/uplo.strmm.js` — deleted (+0 −132)
- `benchmarks/strsm/wgblas/alpha.strsm.js` — deleted (+0 −139)
- `benchmarks/strsm/wgblas/diag.strsm.js` — deleted (+0 −132)
- `benchmarks/strsm/wgblas/layout.strsm.js` — deleted (+0 −127)
- `benchmarks/strsm/wgblas/lda.strsm.js` — deleted (+0 −132)
- `benchmarks/strsm/wgblas/ldb.strsm.js` — deleted (+0 −132)
- `benchmarks/strsm/wgblas/side.strsm.js` — deleted (+0 −132)
- `benchmarks/strsm/wgblas/strsm.js` — modified (+134 −140)
- `benchmarks/strsm/wgblas/transA.strsm.js` — deleted (+0 −132)
- `benchmarks/strsm/wgblas/uplo.strsm.js` — deleted (+0 −132)

</details>

#### feat: dsymm core, tests, benchmarks, examples and docs added

Added · [`168aabf9`](https://github.com/manit2004/wgblas/commit/168aabf9634f50ab1485d529bc9643d7056a1b9c) · 2026-11-13

**Why:** Add dsymm (double-precision symmetric matrix product), with tests, examples, docs and benchmarks.

Areas: `tests/dsymm` (5), `benchmarks/dsymm` (3), `examples/dsymm` (3), `benchmarks/results` (2), `benchmarks/utils` (2), `src/dsymm` (2), `index.d.mts`, `index.mjs`, and 4 more

<details>
<summary>23 files changed, +1813 −5</summary>

- `benchmarks/dsymm/cuda/Makefile` — added (+14 −0)
- `benchmarks/dsymm/cuda/dsymm.c` — added (+71 −0)
- `benchmarks/dsymm/wgblas/dsymm.js` — added (+106 −0)
- `benchmarks/utils/harness.h` — modified (+3 −1)
- `benchmarks/utils/params.h` — modified (+1 −0)
- `examples/dsymm/dsymm.js` — added (+36 −0)
- `examples/dsymm/gpu.dsymm.js` — added (+43 −0)
- `examples/dsymm/web/dsymm.html` — added (+55 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dsymm/dsymm.d.mts` — added (+123 −0)
- `src/dsymm/dsymm.mjs` — added (+381 −0)
- `tests/dsymm/edge-cases-column-major.json` — added (+98 −0)
- `tests/dsymm/edge-cases.json` — added (+137 −0)
- `tests/dsymm/helpers.js` — added (+52 −0)
- `tests/dsymm/src/gpustorage.dsymm.js` — added (+185 −0)
- `tests/dsymm/src/test.dsymm.js` — added (+438 −0)
- `tests/helpers/stdlib.js` — modified (+8 −4)
- `tsconfig.json` — modified (+1 −0)
- `benchmarks/results/` — 2 generated files: 2 added (+52 −0)

</details>

#### fix: match reference BLAS quick returns and zero skips

Fixed · [`63716853`](https://github.com/manit2004/wgblas/commit/63716853ec0622d62cbcc9bf6dde3152f53028d9) · 2026-11-13

**Why:** Several routines read operands BLAS says aren't referenced (at alpha = 0) or didn't take its quick returns; match reference BLAS's quick returns and zero skips, and return −1 from isamax and idamax for n < 1.

- alpha = 0 no longer reads operands: gemv, symv, gemm, gemmtr, syrk,
  syr2k, symm and trmm kernels use an exact 0 product term, and saxpy,
  sger, ssyr and ssyr2 return early
- zero x entries skip their column in the transposed gemv/trmv kernels,
  and trsv keeps zero unknowns at 0 and skips their column
- idamax/isamax return -1 for n &lt; 1
- dscal/sscal return early for alpha = 1
- regression tests for each case

Areas: `src/shaders` (17), `src/idamax` (2), `src/isamax` (2), `src/dscal`, `src/dtrsv`, `src/saxpy`, `src/sger`, `src/sscal`, and 31 more

<details>
<summary>57 files changed, +1377 −48</summary>

- `src/dscal/dscal.mjs` — modified (+5 −0)
- `src/dtrsv/dtrsv.mjs` — modified (+2 −0)
- `src/idamax/idamax.d.mts` — modified (+2 −2)
- `src/idamax/idamax.mjs` — modified (+3 −1)
- `src/isamax/isamax.d.mts` — modified (+2 −2)
- `src/isamax/isamax.mjs` — modified (+3 −1)
- `src/saxpy/saxpy.mjs` — modified (+4 −0)
- `src/sger/sger.mjs` — modified (+4 −0)
- `src/shaders/dgemm_small.wgsl` — modified (+5 −1)
- `src/shaders/dgemv_n.wgsl` — modified (+5 −1)
- `src/shaders/dgemv_t.wgsl` — modified (+25 −3)
- `src/shaders/dsymv.wgsl` — modified (+5 −1)
- `src/shaders/dtrmv.wgsl` — modified (+17 −2)
- `src/shaders/dtrmv_t.wgsl` — modified (+11 −1)
- `src/shaders/dtrsv_small.wgsl` — modified (+17 −2)
- `src/shaders/dtrsv_step.wgsl` — modified (+11 −1)
- `src/shaders/reduce_partials.wgsl` — modified (+3 −1)
- `src/shaders/reduce_partials_f64.wgsl` — modified (+5 −1)
- `src/shaders/sgemm_large.wgsl` — modified (+3 −1)
- `src/shaders/sgemm_small.wgsl` — modified (+3 −1)
- `src/shaders/sgemv_n.wgsl` — modified (+3 −1)
- `src/shaders/sgemv_t.wgsl` — modified (+23 −6)
- `src/shaders/strmv_t.wgsl` — modified (+13 −1)
- `src/shaders/strsm_small.wgsl` — modified (+42 −5)
- `src/shaders/strsv_step.wgsl` — modified (+13 −4)
- `src/sscal/sscal.mjs` — modified (+4 −0)
- `src/ssyr/ssyr.mjs` — modified (+4 −0)
- `src/ssyr2/ssyr2.mjs` — modified (+4 −0)
- `src/strsm/strsm.mjs` — modified (+1 −0)
- `src/strsv/strsv.mjs` — modified (+1 −0)
- `tests/dgemm/src/test.dgemm.js` — modified (+49 −0)
- `tests/dgemmtr/src/test.dgemmtr.js` — modified (+53 −0)
- `tests/dgemv/src/test.dgemv.js` — modified (+93 −0)
- `tests/dscal/src/test.dscal.js` — modified (+15 −0)
- `tests/dsymv/src/test.dsymv.js` — modified (+44 −0)
- `tests/dsyr2k/src/test.dsyr2k.js` — modified (+49 −0)
- `tests/dsyrk/src/test.dsyrk.js` — modified (+44 −0)
- `tests/dtrmv/src/test.dtrmv.js` — modified (+54 −0)
- `tests/dtrsv/src/test.dtrsv.js` — modified (+54 −0)
- `tests/helpers/specials.js` — modified (+1 −1)
- `tests/idamax/src/test.idamax.js` — modified (+8 −2)
- `tests/isamax/src/test.isamax.js` — modified (+8 −2)
- `tests/saxpy/src/test.saxpy.js` — modified (+14 −0)
- `tests/sgemm/src/test.sgemm.js` — modified (+50 −0)
- `tests/sgemmtr/src/test.sgemmtr.js` — modified (+54 −0)
- `tests/sgemv/src/test.sgemv.js` — modified (+94 −0)
- `tests/sger/src/test.sger.js` — modified (+36 −1)
- `tests/sscal/src/test.sscal.js` — modified (+12 −0)
- `tests/ssymm/src/test.ssymm.js` — modified (+49 −0)
- `tests/ssymv/src/test.ssymv.js` — modified (+45 −0)
- `tests/ssyr/src/test.ssyr.js` — modified (+24 −1)
- `tests/ssyr2/src/test.ssyr2.js` — modified (+36 −1)
- `tests/ssyr2k/src/test.ssyr2k.js` — modified (+50 −0)
- `tests/ssyrk/src/test.ssyrk.js` — modified (+45 −0)
- `tests/strmm/src/test.strmm.js` — modified (+43 −0)
- `tests/strmv/src/test.strmv.js` — modified (+55 −0)
- `tests/strsv/src/test.strsv.js` — modified (+55 −1)

</details>

#### fix: zero vector skipped

Fixed · [`5bb5298a`](https://github.com/manit2004/wgblas/commit/5bb5298afd285109973f1ef211b22bbd2f445729) · 2026-11-13

**Why:** Skip the update for zero entries of x and y in the rank-update kernels, as reference BLAS does, testing zero by its bits so a compiler assuming no NaN can't make a NaN entry skip its row.

Areas: `src/shaders` (6), `tests/dger`, `tests/dsyr`, `tests/dsyr2`, `tests/sger`, `tests/ssyr`, `tests/ssyr2`

<details>
<summary>12 files changed, +417 −17</summary>

- `src/shaders/dger.wgsl` — modified (+20 −3)
- `src/shaders/dsyr.wgsl` — modified (+20 −3)
- `src/shaders/dsyr2.wgsl` — modified (+30 −11)
- `src/shaders/sger.wgsl` — modified (+12 −0)
- `src/shaders/ssyr.wgsl` — modified (+12 −0)
- `src/shaders/ssyr2.wgsl` — modified (+12 −0)
- `tests/dger/src/test.dger.js` — modified (+52 −0)
- `tests/dsyr/src/test.dsyr.js` — modified (+49 −0)
- `tests/dsyr2/src/test.dsyr2.js` — modified (+53 −0)
- `tests/sger/src/test.sger.js` — modified (+53 −0)
- `tests/ssyr/src/test.ssyr.js` — modified (+50 −0)
- `tests/ssyr2/src/test.ssyr2.js` — modified (+54 −0)

</details>

#### fix: upper and lower bound checks added

Fixed · [`bcc5a1a3`](https://github.com/manit2004/wgblas/commit/bcc5a1a3d584a648252e47ef596fdc476228df09) · 2026-11-13

**Why:** Document that double-double values carry f32's exponent range: doubles beyond about ±3.4e38 become Infinity and those below about 1.2e-38 become 0.

Areas: `src/classes` (2), `src/dasum`, `src/daxpy`, `src/dcopy`, `src/ddot`, `src/dgemm`, `src/dgemmtr`, `src/dgemv`, and 38 more

<details>
<summary>47 files changed, +1533 −32</summary>

- `src/classes/GpuMatrix.d.mts` — modified (+3 −0)
- `src/classes/GpuVector.d.mts` — modified (+4 −1)
- `src/dasum/dasum.d.mts` — modified (+14 −0)
- `src/daxpy/daxpy.d.mts` — modified (+16 −0)
- `src/dcopy/dcopy.d.mts` — modified (+16 −0)
- `src/ddot/ddot.d.mts` — modified (+14 −0)
- `src/dgemm/dgemm.d.mts` — modified (+16 −0)
- `src/dgemmtr/dgemmtr.d.mts` — modified (+16 −0)
- `src/dgemv/dgemv.d.mts` — modified (+16 −0)
- `src/dger/dger.d.mts` — modified (+16 −0)
- `src/dnrm2/dnrm2.d.mts` — modified (+14 −0)
- `src/drot/drot.d.mts` — modified (+16 −0)
- `src/drotm/drotm.d.mts` — modified (+16 −0)
- `src/dscal/dscal.d.mts` — modified (+16 −0)
- `src/dswap/dswap.d.mts` — modified (+16 −0)
- `src/dsymv/dsymv.d.mts` — modified (+16 −0)
- `src/dsyr/dsyr.d.mts` — modified (+16 −0)
- `src/dsyr2/dsyr2.d.mts` — modified (+16 −0)
- `src/dsyr2k/dsyr2k.d.mts` — modified (+16 −0)
- `src/dsyrk/dsyrk.d.mts` — modified (+16 −0)
- `src/dtrmv/dtrmv.d.mts` — modified (+16 −0)
- `src/dtrsv/dtrsv.d.mts` — modified (+16 −0)
- `src/idamax/idamax.d.mts` — modified (+14 −0)
- `src/util/finite.mjs` — modified (+11 −4)
- `tests/dasum/src/test.dasum.js` — modified (+29 −1)
- `tests/daxpy/src/test.daxpy.js` — modified (+46 −1)
- `tests/dcopy/src/test.dcopy.js` — modified (+23 −0)
- `tests/ddot/src/test.ddot.js` — modified (+35 −1)
- `tests/dgemm/src/test.dgemm.js` — modified (+89 −2)
- `tests/dgemmtr/src/test.dgemmtr.js` — modified (+99 −2)
- `tests/dgemv/src/test.dgemv.js` — modified (+81 −2)
- `tests/dger/src/test.dger.js` — modified (+77 −2)
- `tests/dnrm2/src/test.dnrm2.js` — modified (+33 −1)
- `tests/drot/src/test.drot.js` — modified (+28 −1)
- `tests/drotm/src/test.drotm.js` — modified (+27 −1)
- `tests/dscal/src/test.dscal.js` — modified (+23 −1)
- `tests/dswap/src/test.dswap.js` — modified (+25 −0)
- `tests/dsymv/src/test.dsymv.js` — modified (+52 −2)
- `tests/dsyr/src/test.dsyr.js` — modified (+77 −1)
- `tests/dsyr2/src/test.dsyr2.js` — modified (+85 −1)
- `tests/dsyr2k/src/test.dsyr2k.js` — modified (+91 −2)
- `tests/dsyrk/src/test.dsyrk.js` — modified (+85 −2)
- `tests/dtrmv/src/test.dtrmv.js` — modified (+52 −2)
- `tests/dtrsv/src/test.dtrsv.js` — modified (+53 −1)
- `tests/helpers/specials.js` — modified (+47 −0)
- `tests/idamax/src/test.idamax.js` — modified (+18 −1)
- `tests/utils/test.finite.js` — modified (+12 −0)

</details>

#### fix: round trip with no loss tests added with Nan/inf handling

Fixed · [`630f5809`](https://github.com/manit2004/wgblas/commit/630f58096511f411aa2117cc2c0ff1cfc5bb0367) · 2026-11-13

**Why:** Doubles came back from the GPU with small losses, and NaN and Inf weren't preserved; recombine the halves exactly and test that values round-trip without loss.

Areas: `src/shaders` (9), `src/util` (3), `src/dtrsv` (2), `src/strsm` (2), `src/strsv` (2), `tests/helpers` (2), `tests/utils` (2), `src/daxpy`, and 38 more

<details>
<summary>61 files changed, +2147 −162</summary>

- `src/daxpy/daxpy.mjs` — modified (+6 −2)
- `src/dcopy/dcopy.mjs` — modified (+5 −2)
- `src/dgemm/dgemm.mjs` — modified (+6 −2)
- `src/dgemmtr/dgemmtr.mjs` — modified (+6 −2)
- `src/dgemv/dgemv.mjs` — modified (+6 −2)
- `src/dger/dger.mjs` — modified (+6 −2)
- `src/drot/drot.mjs` — modified (+3 −3)
- `src/drotm/drotm.mjs` — modified (+3 −3)
- `src/dscal/dscal.mjs` — modified (+2 −2)
- `src/dswap/dswap.mjs` — modified (+10 −3)
- `src/dsymv/dsymv.mjs` — modified (+6 −2)
- `src/dsyr/dsyr.mjs` — modified (+6 −2)
- `src/dsyr2/dsyr2.mjs` — modified (+6 −2)
- `src/dsyr2k/dsyr2k.mjs` — modified (+6 −2)
- `src/dsyrk/dsyrk.mjs` — modified (+6 −2)
- `src/dtrmv/dtrmv.mjs` — modified (+2 −2)
- `src/dtrsv/dtrsv.d.mts` — modified (+16 −0)
- `src/dtrsv/dtrsv.mjs` — modified (+14 −3)
- `src/shaders/dtrsv_step.wgsl` — modified (+15 −4)
- `src/shaders/f64/utils/add.wgsl` — modified (+10 −2)
- `src/shaders/f64/utils/batch.wgsl` — modified (+11 −5)
- `src/shaders/f64/utils/divide.wgsl` — modified (+5 −1)
- `src/shaders/f64/utils/multiply.wgsl` — modified (+4 −2)
- `src/shaders/f64/utils/sqrt.wgsl` — modified (+4 −1)
- `src/shaders/sgemm_large.wgsl` — modified (+67 −21)
- `src/shaders/sgemm_small.wgsl` — modified (+67 −21)
- `src/shaders/strsv_step.wgsl` — modified (+15 −4)
- `src/strsm/strsm.d.mts` — modified (+18 −0)
- `src/strsm/strsm.mjs` — modified (+24 −3)
- `src/strsv/strsv.d.mts` — modified (+16 −0)
- `src/strsv/strsv.mjs` — modified (+12 −1)
- `src/util/f64.mjs` — modified (+47 −1)
- `src/util/finite.mjs` — added (+46 −0)
- `src/util/index.mjs` — modified (+1 −0)
- `tests/dasum/src/test.dasum.js` — modified (+16 −0)
- `tests/daxpy/src/test.daxpy.js` — modified (+44 −0)
- `tests/dcopy/src/test.dcopy.js` — modified (+20 −0)
- `tests/ddot/src/test.ddot.js` — modified (+25 −0)
- `tests/dgemm/src/test.dgemm.js` — modified (+111 −0)
- `tests/dgemmtr/src/test.dgemmtr.js` — modified (+134 −20)
- `tests/dgemv/src/test.dgemv.js` — modified (+103 −0)
- `tests/dger/src/test.dger.js` — modified (+64 −0)
- `tests/dnrm2/src/test.dnrm2.js` — modified (+16 −0)
- `tests/drot/src/test.drot.js` — modified (+38 −0)
- `tests/drotm/src/test.drotm.js` — modified (+38 −0)
- `tests/dscal/src/test.dscal.js` — modified (+31 −0)
- `tests/dswap/src/test.dswap.js` — modified (+22 −0)
- `tests/dsymv/src/test.dsymv.js` — modified (+99 −0)
- `tests/dsyr/src/test.dsyr.js` — modified (+56 −0)
- `tests/dsyr2/src/test.dsyr2.js` — modified (+82 −0)
- `tests/dsyr2k/src/test.dsyr2k.js` — modified (+124 −18)
- `tests/dsyrk/src/test.dsyrk.js` — modified (+117 −19)
- `tests/dtrmv/src/test.dtrmv.js` — modified (+73 −0)
- `tests/dtrsv/src/test.dtrsv.js` — modified (+88 −0)
- `tests/helpers/exactness.js` — added (+84 −0)
- `tests/helpers/specials.js` — added (+58 −0)
- `tests/idamax/src/test.idamax.js` — modified (+16 −0)
- `tests/strsm/src/test.strsm.js` — modified (+65 −0)
- `tests/strsv/src/test.strsv.js` — modified (+58 −0)
- `tests/utils/test.f64.js` — modified (+54 −1)
- `tests/utils/test.finite.js` — added (+34 −0)

</details>

#### perf: speedups in L2 and L3 double precision routines

Performance · [`77119b96`](https://github.com/manit2004/wgblas/commit/77119b96020e8ba59d13c24575c8f98066060d40) · 2026-11-12

**Why:** Speed up double-precision Level 2 and 3: batch the double-double arithmetic in dgemm's kernel and improve the dgemv kernels.

Areas: `benchmarks/results` (37), `src/shaders` (8), `benchmarks/dgemm`, `src/dgemm`, `src/dgemmtr`, `src/dgemv`, `src/dsymv`, `src/dsyr2`, and 4 more

<details>
<summary>55 files changed, +3319 −2854</summary>

- `benchmarks/dgemm/wgblas/dgemm.js` — modified (+4 −5)
- `src/dgemm/dgemm.mjs` — modified (+1 −1)
- `src/dgemmtr/dgemmtr.mjs` — modified (+1 −1)
- `src/dgemv/dgemv.mjs` — modified (+2 −1)
- `src/dsymv/dsymv.mjs` — modified (+5 −1)
- `src/dsyr2/dsyr2.mjs` — modified (+1 −1)
- `src/dsyr2k/dsyr2k.mjs` — modified (+1 −1)
- `src/dsyrk/dsyrk.mjs` — modified (+1 −1)
- `src/dtrsv/dtrsv.mjs` — modified (+1 −1)
- `src/shaders/dgemm_small.wgsl` — modified (+42 −43)
- `src/shaders/dgemv_n.wgsl` — modified (+30 −5)
- `src/shaders/dgemv_t.wgsl` — modified (+13 −4)
- `src/shaders/dsymv_tile.wgsl` — modified (+99 −46)
- `src/shaders/dsyr2.wgsl` — modified (+42 −1)
- `src/shaders/dtrsv_step.wgsl` — modified (+17 −14)
- `src/shaders/f64/utils/batch.wgsl` — added (+111 −0)
- `src/shaders/index.mjs` — modified (+6 −0)
- `tests/dgemv/src/test.dgemv.js` — modified (+58 −0)
- `benchmarks/results/` — 37 generated files: 37 modified (+2884 −2728)

</details>

#### feat(dsyr2k): added core, docs, examples, benchmarks and tests

Added · [`c70369fa`](https://github.com/manit2004/wgblas/commit/c70369fac2dd0b207f90e0660405611de2ee9ef4) · 2026-11-12

**Why:** Add dsyr2k (double-precision symmetric rank-2k update), with tests, examples, docs and benchmarks.

Areas: `benchmarks/results` (5), `tests/dsyr2k` (5), `benchmarks/dsyr2k` (3), `benchmarks/utils` (3), `examples/dsyr2k` (3), `src/shaders` (3), `src/dgemm` (2), `src/dgemmtr` (2), and 14 more

<details>
<summary>42 files changed, +1780 −186</summary>

- `benchmarks/dgemm/wgblas/dgemm.js` — modified (+2 −2)
- `benchmarks/dgemmtr/wgblas/dgemmtr.js` — modified (+1 −1)
- `benchmarks/dsyr2k/cuda/Makefile` — added (+14 −0)
- `benchmarks/dsyr2k/cuda/dsyr2k.c` — added (+71 −0)
- `benchmarks/dsyr2k/wgblas/dsyr2k.js` — added (+112 −0)
- `benchmarks/dsyrk/wgblas/dsyrk.js` — modified (+1 −1)
- `benchmarks/utils/harness.h` — modified (+11 −5)
- `benchmarks/utils/params.h` — modified (+14 −1)
- `benchmarks/utils/params.mjs` — modified (+14 −1)
- `examples/dsyr2k/dsyr2k.js` — added (+35 −0)
- `examples/dsyr2k/gpu.dsyr2k.js` — added (+43 −0)
- `examples/dsyr2k/web/dsyr2k.html` — added (+44 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dgemm/dgemm.d.mts` — modified (+4 −4)
- `src/dgemm/dgemm.mjs` — modified (+9 −31)
- `src/dgemmtr/dgemmtr.d.mts` — modified (+1 −1)
- `src/dgemmtr/dgemmtr.mjs` — modified (+9 −31)
- `src/dsyr2k/dsyr2k.d.mts` — added (+103 −0)
- `src/dsyr2k/dsyr2k.mjs` — added (+327 −0)
- `src/dsyrk/dsyrk.d.mts` — modified (+1 −1)
- `src/dsyrk/dsyrk.mjs` — modified (+10 −32)
- `src/shaders/dgemm_large.wgsl` — modified (+5 −2)
- `src/shaders/dgemm_small.wgsl` — modified (+2 −2)
- `src/shaders/index.mjs` — modified (+5 −4)
- `tests/dgemm/src/test.dgemm.js` — modified (+4 −6)
- `tests/dgemmtr/src/test.dgemmtr.js` — modified (+6 −8)
- `tests/dsyr2k/edge-cases-column-major.json` — added (+68 −0)
- `tests/dsyr2k/edge-cases.json` — added (+92 −0)
- `tests/dsyr2k/helpers.js` — added (+59 −0)
- `tests/dsyr2k/src/gpustorage.dsyr2k.js` — added (+201 −0)
- `tests/dsyr2k/src/test.dsyr2k.js` — added (+359 −0)
- `tests/dsyrk/src/test.dsyrk.js` — modified (+2 −2)
- `tests/helpers/stdlib.js` — modified (+38 −0)
- `tsconfig.json` — modified (+1 −0)
- `benchmarks/results/` — 5 generated files: 3 modified, 2 added (+103 −51)

</details>

#### feat: c benchmark suite written for L2

Added · [`e0f10d29`](https://github.com/manit2004/wgblas/commit/e0f10d2907a37a3eed9b423edf44642486d20dd8) · 2026-11-12

**Why:** Move the Level 2 cuBLAS benchmarks onto the shared C harness.

Areas: `benchmarks/dgemv` (7), `benchmarks/dsymv` (7), `benchmarks/dtrmv` (7), `benchmarks/dtrsv` (7), `benchmarks/sgemv` (7), `benchmarks/ssymv` (7), `benchmarks/strmv` (7), `benchmarks/strsv` (7), and 7 more

<details>
<summary>92 files changed, +774 −9325</summary>

- `benchmarks/dgemv/cuda/Makefile` — modified (+3 −17)
- `benchmarks/dgemv/cuda/alpha.dgemv.c` — deleted (+0 −143)
- `benchmarks/dgemv/cuda/beta.dgemv.c` — deleted (+0 −140)
- `benchmarks/dgemv/cuda/dgemv.c` — modified (+50 −100)
- `benchmarks/dgemv/cuda/lda.dgemv.c` — deleted (+0 −138)
- `benchmarks/dgemv/cuda/stride.dgemv.c` — deleted (+0 −134)
- `benchmarks/dgemv/cuda/trans.dgemv.c` — deleted (+0 −143)
- `benchmarks/dger/cuda/Makefile` — modified (+3 −11)
- `benchmarks/dger/cuda/alpha.dger.c` — deleted (+0 −139)
- `benchmarks/dger/cuda/dger.c` — modified (+43 −100)
- `benchmarks/dger/cuda/lda.dger.c` — deleted (+0 −144)
- `benchmarks/dger/cuda/stride.dger.c` — deleted (+0 −139)
- `benchmarks/dsymv/cuda/Makefile` — modified (+3 −17)
- `benchmarks/dsymv/cuda/alpha.dsymv.c` — deleted (+0 −147)
- `benchmarks/dsymv/cuda/beta.dsymv.c` — deleted (+0 −140)
- `benchmarks/dsymv/cuda/dsymv.c` — modified (+42 −87)
- `benchmarks/dsymv/cuda/lda.dsymv.c` — deleted (+0 −121)
- `benchmarks/dsymv/cuda/stride.dsymv.c` — deleted (+0 −140)
- `benchmarks/dsymv/cuda/uplo.dsymv.c` — deleted (+0 −138)
- `benchmarks/dsyr/cuda/Makefile` — modified (+3 −14)
- `benchmarks/dsyr/cuda/alpha.dsyr.c` — deleted (+0 −129)
- `benchmarks/dsyr/cuda/dsyr.c` — modified (+42 −84)
- `benchmarks/dsyr/cuda/lda.dsyr.c` — deleted (+0 −111)
- `benchmarks/dsyr/cuda/stride.dsyr.c` — deleted (+0 −129)
- `benchmarks/dsyr/cuda/uplo.dsyr.c` — deleted (+0 −112)
- `benchmarks/dsyr2/cuda/Makefile` — modified (+3 −14)
- `benchmarks/dsyr2/cuda/alpha.dsyr2.c` — deleted (+0 −141)
- `benchmarks/dsyr2/cuda/dsyr2.c` — modified (+43 −92)
- `benchmarks/dsyr2/cuda/lda.dsyr2.c` — deleted (+0 −118)
- `benchmarks/dsyr2/cuda/stride.dsyr2.c` — deleted (+0 −139)
- `benchmarks/dsyr2/cuda/uplo.dsyr2.c` — deleted (+0 −117)
- `benchmarks/dtrmv/cuda/Makefile` — modified (+3 −17)
- `benchmarks/dtrmv/cuda/diag.dtrmv.c` — deleted (+0 −132)
- `benchmarks/dtrmv/cuda/dtrmv.c` — modified (+43 −77)
- `benchmarks/dtrmv/cuda/lda.dtrmv.c` — deleted (+0 −127)
- `benchmarks/dtrmv/cuda/stride.dtrmv.c` — deleted (+0 −130)
- `benchmarks/dtrmv/cuda/trans.dtrmv.c` — deleted (+0 −113)
- `benchmarks/dtrmv/cuda/uplo.dtrmv.c` — deleted (+0 −126)
- `benchmarks/dtrsv/cuda/Makefile` — modified (+3 −17)
- `benchmarks/dtrsv/cuda/diag.dtrsv.c` — deleted (+0 −135)
- `benchmarks/dtrsv/cuda/dtrsv.c` — modified (+44 −83)
- `benchmarks/dtrsv/cuda/lda.dtrsv.c` — deleted (+0 −133)
- `benchmarks/dtrsv/cuda/stride.dtrsv.c` — deleted (+0 −136)
- `benchmarks/dtrsv/cuda/trans.dtrsv.c` — deleted (+0 −133)
- `benchmarks/dtrsv/cuda/uplo.dtrsv.c` — deleted (+0 −134)
- `benchmarks/sgemv/cuda/Makefile` — modified (+3 −17)
- `benchmarks/sgemv/cuda/alpha.sgemv.c` — deleted (+0 −129)
- `benchmarks/sgemv/cuda/beta.sgemv.c` — deleted (+0 −127)
- `benchmarks/sgemv/cuda/lda.sgemv.c` — deleted (+0 −127)
- `benchmarks/sgemv/cuda/sgemv.c` — modified (+51 −91)
- `benchmarks/sgemv/cuda/stride.sgemv.c` — deleted (+0 −125)
- `benchmarks/sgemv/cuda/trans.sgemv.c` — deleted (+0 −129)
- `benchmarks/sger/cuda/Makefile` — modified (+3 −11)
- `benchmarks/sger/cuda/alpha.sger.c` — deleted (+0 −128)
- `benchmarks/sger/cuda/lda.sger.c` — deleted (+0 −135)
- `benchmarks/sger/cuda/sger.c` — modified (+44 −91)
- `benchmarks/sger/cuda/stride.sger.c` — deleted (+0 −128)
- `benchmarks/ssymv/cuda/Makefile` — modified (+3 −17)
- `benchmarks/ssymv/cuda/alpha.ssymv.c` — deleted (+0 −129)
- `benchmarks/ssymv/cuda/beta.ssymv.c` — deleted (+0 −127)
- `benchmarks/ssymv/cuda/lda.ssymv.c` — deleted (+0 −110)
- `benchmarks/ssymv/cuda/ssymv.c` — modified (+43 −78)
- `benchmarks/ssymv/cuda/stride.ssymv.c` — deleted (+0 −129)
- `benchmarks/ssymv/cuda/uplo.ssymv.c` — deleted (+0 −128)
- `benchmarks/ssyr/cuda/Makefile` — modified (+3 −14)
- `benchmarks/ssyr/cuda/alpha.ssyr.c` — deleted (+0 −122)
- `benchmarks/ssyr/cuda/lda.ssyr.c` — deleted (+0 −102)
- `benchmarks/ssyr/cuda/ssyr.c` — modified (+43 −78)
- `benchmarks/ssyr/cuda/stride.ssyr.c` — deleted (+0 −122)
- `benchmarks/ssyr/cuda/uplo.ssyr.c` — deleted (+0 −103)
- `benchmarks/ssyr2/cuda/Makefile` — modified (+3 −14)
- `benchmarks/ssyr2/cuda/alpha.ssyr2.c` — deleted (+0 −128)
- `benchmarks/ssyr2/cuda/lda.ssyr2.c` — deleted (+0 −106)
- `benchmarks/ssyr2/cuda/ssyr2.c` — modified (+44 −83)
- `benchmarks/ssyr2/cuda/stride.ssyr2.c` — deleted (+0 −128)
- `benchmarks/ssyr2/cuda/uplo.ssyr2.c` — deleted (+0 −108)
- `benchmarks/strmv/cuda/Makefile` — modified (+3 −17)
- `benchmarks/strmv/cuda/diag.strmv.c` — deleted (+0 −124)
- `benchmarks/strmv/cuda/lda.strmv.c` — deleted (+0 −118)
- `benchmarks/strmv/cuda/stride.strmv.c` — deleted (+0 −125)
- `benchmarks/strmv/cuda/strmv.c` — modified (+43 −71)
- `benchmarks/strmv/cuda/trans.strmv.c` — deleted (+0 −104)
- `benchmarks/strmv/cuda/uplo.strmv.c` — deleted (+0 −124)
- `benchmarks/strsv/cuda/Makefile` — modified (+3 −17)
- `benchmarks/strsv/cuda/diag.strsv.c` — deleted (+0 −124)
- `benchmarks/strsv/cuda/lda.strsv.c` — deleted (+0 −123)
- `benchmarks/strsv/cuda/stride.strsv.c` — deleted (+0 −125)
- `benchmarks/strsv/cuda/strsv.c` — modified (+44 −77)
- `benchmarks/strsv/cuda/trans.strsv.c` — deleted (+0 −124)
- `benchmarks/strsv/cuda/uplo.strsv.c` — deleted (+0 −124)
- `benchmarks/utils/harness.h` — modified (+99 −33)
- `benchmarks/utils/params.h` — modified (+14 −0)

</details>

#### feat: js benchmark suite written for L2

Added · [`70e8cdd5`](https://github.com/manit2004/wgblas/commit/70e8cdd5cf74feb68debfa32c43428c0e1531a81) · 2026-11-12

**Why:** Move the Level 2 JS benchmarks onto the shared data-driven suite, replacing a script per sweep.

Areas: `benchmarks/dgemv` (7), `benchmarks/dsymv` (7), `benchmarks/dtrmv` (7), `benchmarks/dtrsv` (7), `benchmarks/sgemv` (7), `benchmarks/ssymv` (7), `benchmarks/strmv` (7), `benchmarks/strsv` (7), and 7 more

<details>
<summary>92 files changed, +909 −10069</summary>

- `benchmarks/dgemv/wgblas/alpha.dgemv.js` — deleted (+0 −129)
- `benchmarks/dgemv/wgblas/beta.dgemv.js` — deleted (+0 −127)
- `benchmarks/dgemv/wgblas/dgemv.js` — modified (+86 −96)
- `benchmarks/dgemv/wgblas/layout.dgemv.js` — deleted (+0 −121)
- `benchmarks/dgemv/wgblas/lda.dgemv.js` — deleted (+0 −124)
- `benchmarks/dgemv/wgblas/stride.dgemv.js` — deleted (+0 −131)
- `benchmarks/dgemv/wgblas/trans.dgemv.js` — deleted (+0 −133)
- `benchmarks/dger/wgblas/alpha.dger.js` — deleted (+0 −107)
- `benchmarks/dger/wgblas/dger.js` — modified (+45 −87)
- `benchmarks/dger/wgblas/layout.dger.js` — deleted (+0 −100)
- `benchmarks/dger/wgblas/lda.dger.js` — deleted (+0 −105)
- `benchmarks/dger/wgblas/stride.dger.js` — deleted (+0 −120)
- `benchmarks/dsymv/wgblas/alpha.dsymv.js` — deleted (+0 −126)
- `benchmarks/dsymv/wgblas/beta.dsymv.js` — deleted (+0 −122)
- `benchmarks/dsymv/wgblas/dsymv.js` — modified (+71 −80)
- `benchmarks/dsymv/wgblas/layout.dsymv.js` — deleted (+0 −114)
- `benchmarks/dsymv/wgblas/lda.dsymv.js` — deleted (+0 −112)
- `benchmarks/dsymv/wgblas/stride.dsymv.js` — deleted (+0 −122)
- `benchmarks/dsymv/wgblas/uplo.dsymv.js` — deleted (+0 −120)
- `benchmarks/dsyr/wgblas/alpha.dsyr.js` — deleted (+0 −103)
- `benchmarks/dsyr/wgblas/dsyr.js` — modified (+40 −83)
- `benchmarks/dsyr/wgblas/layout.dsyr.js` — deleted (+0 −96)
- `benchmarks/dsyr/wgblas/lda.dsyr.js` — deleted (+0 −102)
- `benchmarks/dsyr/wgblas/stride.dsyr.js` — deleted (+0 −104)
- `benchmarks/dsyr/wgblas/uplo.dsyr.js` — deleted (+0 −94)
- `benchmarks/dsyr2/wgblas/alpha.dsyr2.js` — deleted (+0 −119)
- `benchmarks/dsyr2/wgblas/dsyr2.js` — modified (+41 −86)
- `benchmarks/dsyr2/wgblas/layout.dsyr2.js` — deleted (+0 −100)
- `benchmarks/dsyr2/wgblas/lda.dsyr2.js` — deleted (+0 −108)
- `benchmarks/dsyr2/wgblas/stride.dsyr2.js` — deleted (+0 −120)
- `benchmarks/dsyr2/wgblas/uplo.dsyr2.js` — deleted (+0 −97)
- `benchmarks/dtrmv/wgblas/diag.dtrmv.js` — deleted (+0 −126)
- `benchmarks/dtrmv/wgblas/dtrmv.js` — modified (+57 −91)
- `benchmarks/dtrmv/wgblas/layout.dtrmv.js` — deleted (+0 −124)
- `benchmarks/dtrmv/wgblas/lda.dtrmv.js` — deleted (+0 −125)
- `benchmarks/dtrmv/wgblas/stride.dtrmv.js` — deleted (+0 −123)
- `benchmarks/dtrmv/wgblas/trans.dtrmv.js` — deleted (+0 −120)
- `benchmarks/dtrmv/wgblas/uplo.dtrmv.js` — deleted (+0 −117)
- `benchmarks/dtrsv/wgblas/diag.dtrsv.js` — deleted (+0 −120)
- `benchmarks/dtrsv/wgblas/dtrsv.js` — modified (+66 −147)
- `benchmarks/dtrsv/wgblas/layout.dtrsv.js` — deleted (+0 −118)
- `benchmarks/dtrsv/wgblas/lda.dtrsv.js` — deleted (+0 −118)
- `benchmarks/dtrsv/wgblas/stride.dtrsv.js` — deleted (+0 −122)
- `benchmarks/dtrsv/wgblas/trans.dtrsv.js` — deleted (+0 −119)
- `benchmarks/dtrsv/wgblas/uplo.dtrsv.js` — deleted (+0 −118)
- `benchmarks/sgemv/wgblas/alpha.sgemv.js` — deleted (+0 −122)
- `benchmarks/sgemv/wgblas/beta.sgemv.js` — deleted (+0 −121)
- `benchmarks/sgemv/wgblas/layout.sgemv.js` — deleted (+0 −115)
- `benchmarks/sgemv/wgblas/lda.sgemv.js` — deleted (+0 −121)
- `benchmarks/sgemv/wgblas/sgemv.js` — modified (+86 −97)
- `benchmarks/sgemv/wgblas/stride.sgemv.js` — deleted (+0 −132)
- `benchmarks/sgemv/wgblas/trans.sgemv.js` — deleted (+0 −132)
- `benchmarks/sger/wgblas/alpha.sger.js` — deleted (+0 −106)
- `benchmarks/sger/wgblas/layout.sger.js` — deleted (+0 −99)
- `benchmarks/sger/wgblas/lda.sger.js` — deleted (+0 −105)
- `benchmarks/sger/wgblas/sger.js` — modified (+45 −87)
- `benchmarks/sger/wgblas/stride.sger.js` — deleted (+0 −119)
- `benchmarks/ssymv/wgblas/alpha.ssymv.js` — deleted (+0 −120)
- `benchmarks/ssymv/wgblas/beta.ssymv.js` — deleted (+0 −119)
- `benchmarks/ssymv/wgblas/layout.ssymv.js` — deleted (+0 −113)
- `benchmarks/ssymv/wgblas/lda.ssymv.js` — deleted (+0 −109)
- `benchmarks/ssymv/wgblas/ssymv.js` — modified (+71 −81)
- `benchmarks/ssymv/wgblas/stride.ssymv.js` — deleted (+0 −121)
- `benchmarks/ssymv/wgblas/uplo.ssymv.js` — deleted (+0 −119)
- `benchmarks/ssyr/wgblas/alpha.ssyr.js` — deleted (+0 −102)
- `benchmarks/ssyr/wgblas/layout.ssyr.js` — deleted (+0 −95)
- `benchmarks/ssyr/wgblas/lda.ssyr.js` — deleted (+0 −102)
- `benchmarks/ssyr/wgblas/ssyr.js` — modified (+40 −83)
- `benchmarks/ssyr/wgblas/stride.ssyr.js` — deleted (+0 −103)
- `benchmarks/ssyr/wgblas/uplo.ssyr.js` — deleted (+0 −93)
- `benchmarks/ssyr2/wgblas/alpha.ssyr2.js` — deleted (+0 −118)
- `benchmarks/ssyr2/wgblas/layout.ssyr2.js` — deleted (+0 −99)
- `benchmarks/ssyr2/wgblas/lda.ssyr2.js` — deleted (+0 −103)
- `benchmarks/ssyr2/wgblas/ssyr2.js` — modified (+41 −87)
- `benchmarks/ssyr2/wgblas/stride.ssyr2.js` — deleted (+0 −119)
- `benchmarks/ssyr2/wgblas/uplo.ssyr2.js` — deleted (+0 −97)
- `benchmarks/strmv/wgblas/diag.strmv.js` — deleted (+0 −119)
- `benchmarks/strmv/wgblas/layout.strmv.js` — deleted (+0 −120)
- `benchmarks/strmv/wgblas/lda.strmv.js` — deleted (+0 −125)
- `benchmarks/strmv/wgblas/stride.strmv.js` — deleted (+0 −122)
- `benchmarks/strmv/wgblas/strmv.js` — modified (+57 −93)
- `benchmarks/strmv/wgblas/trans.strmv.js` — deleted (+0 −112)
- `benchmarks/strmv/wgblas/uplo.strmv.js` — deleted (+0 −120)
- `benchmarks/strsv/wgblas/diag.strsv.js` — deleted (+0 −113)
- `benchmarks/strsv/wgblas/layout.strsv.js` — deleted (+0 −114)
- `benchmarks/strsv/wgblas/lda.strsv.js` — deleted (+0 −114)
- `benchmarks/strsv/wgblas/stride.strsv.js` — deleted (+0 −116)
- `benchmarks/strsv/wgblas/strsv.js` — modified (+58 −127)
- `benchmarks/strsv/wgblas/trans.strsv.js` — deleted (+0 −113)
- `benchmarks/strsv/wgblas/uplo.strsv.js` — deleted (+0 −114)
- `benchmarks/utils/harness.mjs` — modified (+96 −32)
- `benchmarks/utils/params.mjs` — modified (+9 −0)

</details>

#### feat: c benchmark suite written for L1

Added · [`0f1ab5f5`](https://github.com/manit2004/wgblas/commit/0f1ab5f5263e646cdb1d51893e5f1a6f4e4b617a) · 2026-11-12

**Why:** Replace the per-routine cuBLAS Level 1 benchmarks with one shared C harness, mirroring the JS suite so both sides run the same sizes and sweeps.

Areas: `benchmarks/drot` (5), `benchmarks/srot` (5), `benchmarks/cscal` (4), `benchmarks/daxpy` (4), `benchmarks/dscal` (4), `benchmarks/saxpy` (4), `benchmarks/sscal` (4), `benchmarks/dasum` (3), and 14 more

<details>
<summary>75 files changed, +1391 −5626</summary>

- `benchmarks/cscal/cuda/Makefile` — modified (+3 −8)
- `benchmarks/cscal/cuda/alpha.cscal.c` — deleted (+0 −130)
- `benchmarks/cscal/cuda/cscal.c` — modified (+48 −76)
- `benchmarks/cscal/cuda/stride.cscal.c` — deleted (+0 −114)
- `benchmarks/dasum/cuda/Makefile` — modified (+3 −5)
- `benchmarks/dasum/cuda/dasum.c` — modified (+37 −84)
- `benchmarks/dasum/cuda/stride.dasum.c` — deleted (+0 −133)
- `benchmarks/daxpy/cuda/Makefile` — modified (+3 −8)
- `benchmarks/daxpy/cuda/alpha.daxpy.c` — deleted (+0 −126)
- `benchmarks/daxpy/cuda/daxpy.c` — modified (+40 −83)
- `benchmarks/daxpy/cuda/stride.daxpy.c` — deleted (+0 −125)
- `benchmarks/dcopy/cuda/Makefile` — modified (+3 −5)
- `benchmarks/dcopy/cuda/dcopy.c` — modified (+37 −81)
- `benchmarks/dcopy/cuda/stride.dcopy.c` — deleted (+0 −123)
- `benchmarks/ddot/cuda/Makefile` — modified (+3 −5)
- `benchmarks/ddot/cuda/ddot.c` — modified (+39 −93)
- `benchmarks/ddot/cuda/stride.ddot.c` — deleted (+0 −144)
- `benchmarks/dnrm2/cuda/Makefile` — modified (+3 −5)
- `benchmarks/dnrm2/cuda/dnrm2.c` — modified (+37 −83)
- `benchmarks/dnrm2/cuda/stride.dnrm2.c` — deleted (+0 −125)
- `benchmarks/drot/cuda/Makefile` — modified (+3 −11)
- `benchmarks/drot/cuda/cosine.drot.c` — deleted (+0 −125)
- `benchmarks/drot/cuda/drot.c` — modified (+43 −86)
- `benchmarks/drot/cuda/sine.drot.c` — deleted (+0 −125)
- `benchmarks/drot/cuda/stride.drot.c` — deleted (+0 −128)
- `benchmarks/drotm/cuda/Makefile` — modified (+3 −5)
- `benchmarks/drotm/cuda/drotm.c` — modified (+39 −84)
- `benchmarks/drotm/cuda/stride.drotm.c` — deleted (+0 −127)
- `benchmarks/dscal/cuda/Makefile` — modified (+3 −8)
- `benchmarks/dscal/cuda/alpha.dscal.c` — deleted (+0 −101)
- `benchmarks/dscal/cuda/dscal.c` — modified (+39 −76)
- `benchmarks/dscal/cuda/stride.dscal.c` — deleted (+0 −111)
- `benchmarks/dswap/cuda/Makefile` — modified (+3 −5)
- `benchmarks/dswap/cuda/dswap.c` — modified (+37 −81)
- `benchmarks/dswap/cuda/stride.dswap.c` — deleted (+0 −123)
- `benchmarks/idamax/cuda/Makefile` — modified (+3 −5)
- `benchmarks/idamax/cuda/idamax.c` — modified (+37 −84)
- `benchmarks/idamax/cuda/stride.idamax.c` — deleted (+0 −133)
- `benchmarks/isamax/cuda/Makefile` — modified (+3 −5)
- `benchmarks/isamax/cuda/isamax.c` — modified (+37 −80)
- `benchmarks/isamax/cuda/stride.isamax.c` — deleted (+0 −132)
- `benchmarks/sasum/cuda/Makefile` — modified (+3 −5)
- `benchmarks/sasum/cuda/sasum.c` — modified (+37 −80)
- `benchmarks/sasum/cuda/stride.sasum.c` — deleted (+0 −132)
- `benchmarks/saxpy/cuda/Makefile` — modified (+3 −8)
- `benchmarks/saxpy/cuda/alpha.saxpy.c` — deleted (+0 −122)
- `benchmarks/saxpy/cuda/saxpy.c` — modified (+41 −77)
- `benchmarks/saxpy/cuda/stride.saxpy.c` — deleted (+0 −130)
- `benchmarks/scopy/cuda/Makefile` — modified (+3 −5)
- `benchmarks/scopy/cuda/scopy.c` — modified (+37 −77)
- `benchmarks/scopy/cuda/stride.scopy.c` — deleted (+0 −129)
- `benchmarks/sdot/cuda/Makefile` — modified (+3 −5)
- `benchmarks/sdot/cuda/sdot.c` — modified (+39 −87)
- `benchmarks/sdot/cuda/stride.sdot.c` — deleted (+0 −138)
- `benchmarks/snrm2/cuda/Makefile` — modified (+3 −5)
- `benchmarks/snrm2/cuda/snrm2.c` — modified (+37 −80)
- `benchmarks/snrm2/cuda/stride.snrm2.c` — deleted (+0 −132)
- `benchmarks/srot/cuda/Makefile` — modified (+3 −11)
- `benchmarks/srot/cuda/cosine.srot.c` — deleted (+0 −121)
- `benchmarks/srot/cuda/sine.srot.c` — deleted (+0 −121)
- `benchmarks/srot/cuda/srot.c` — modified (+44 −82)
- `benchmarks/srot/cuda/stride.srot.c` — deleted (+0 −134)
- `benchmarks/srotm/cuda/Makefile` — modified (+3 −5)
- `benchmarks/srotm/cuda/srotm.c` — modified (+39 −80)
- `benchmarks/srotm/cuda/stride.srotm.c` — deleted (+0 −133)
- `benchmarks/sscal/cuda/Makefile` — modified (+3 −8)
- `benchmarks/sscal/cuda/alpha.sscal.c` — deleted (+0 −116)
- `benchmarks/sscal/cuda/sscal.c` — modified (+40 −73)
- `benchmarks/sscal/cuda/stride.sscal.c` — deleted (+0 −125)
- `benchmarks/sswap/cuda/Makefile` — modified (+3 −5)
- `benchmarks/sswap/cuda/sswap.c` — modified (+37 −77)
- `benchmarks/sswap/cuda/stride.sswap.c` — deleted (+0 −129)
- `benchmarks/utils/harness.h` — added (+474 −0)
- `benchmarks/utils/helpers.h` — modified (+7 −3)
- `benchmarks/utils/params.h` — added (+26 −0)

</details>

#### feat: js benchmark suite written for L1

Added · [`163b2629`](https://github.com/manit2004/wgblas/commit/163b26298c3b0cd5205fca12f6f5f09b06e6d242) · 2026-11-12

**Why:** Each Level 1 benchmark was a separate script duplicating the same loop; replace them with one data-driven suite.

Areas: `benchmarks/drot` (4), `benchmarks/srot` (4), `benchmarks/cscal` (3), `benchmarks/daxpy` (3), `benchmarks/dscal` (3), `benchmarks/saxpy` (3), `benchmarks/sscal` (3), `benchmarks/utils` (3), and 14 more

<details>
<summary>54 files changed, +1003 −4067</summary>

- `benchmarks/cscal/wgblas/alpha.cscal.js` — deleted (+0 −89)
- `benchmarks/cscal/wgblas/cscal.js` — modified (+44 −61)
- `benchmarks/cscal/wgblas/stride.cscal.js` — deleted (+0 −89)
- `benchmarks/dasum/wgblas/dasum.js` — modified (+25 −60)
- `benchmarks/dasum/wgblas/stride.dasum.js` — deleted (+0 −94)
- `benchmarks/daxpy/wgblas/alpha.daxpy.js` — deleted (+0 −72)
- `benchmarks/daxpy/wgblas/daxpy.js` — modified (+35 −72)
- `benchmarks/daxpy/wgblas/stride.daxpy.js` — deleted (+0 −93)
- `benchmarks/dcopy/wgblas/dcopy.js` — modified (+28 −63)
- `benchmarks/dcopy/wgblas/stride.dcopy.js` — deleted (+0 −83)
- `benchmarks/ddot/wgblas/ddot.js` — modified (+28 −64)
- `benchmarks/ddot/wgblas/stride.ddot.js` — deleted (+0 −96)
- `benchmarks/dnrm2/wgblas/dnrm2.js` — modified (+25 −60)
- `benchmarks/dnrm2/wgblas/stride.dnrm2.js` — deleted (+0 −81)
- `benchmarks/drot/wgblas/cosine.drot.js` — deleted (+0 −89)
- `benchmarks/drot/wgblas/drot.js` — modified (+44 −77)
- `benchmarks/drot/wgblas/sine.drot.js` — deleted (+0 −86)
- `benchmarks/drot/wgblas/stride.drot.js` — deleted (+0 −96)
- `benchmarks/drotm/wgblas/drotm.js` — modified (+28 −74)
- `benchmarks/drotm/wgblas/stride.drotm.js` — deleted (+0 −94)
- `benchmarks/dscal/wgblas/alpha.dscal.js` — deleted (+0 −73)
- `benchmarks/dscal/wgblas/dscal.js` — modified (+32 −62)
- `benchmarks/dscal/wgblas/stride.dscal.js` — deleted (+0 −83)
- `benchmarks/dswap/wgblas/dswap.js` — modified (+28 −64)
- `benchmarks/dswap/wgblas/stride.dswap.js` — deleted (+0 −83)
- `benchmarks/idamax/wgblas/idamax.js` — modified (+25 −60)
- `benchmarks/idamax/wgblas/stride.idamax.js` — deleted (+0 −94)
- `benchmarks/isamax/wgblas/isamax.js` — modified (+25 −59)
- `benchmarks/isamax/wgblas/stride.isamax.js` — deleted (+0 −94)
- `benchmarks/sasum/wgblas/sasum.js` — modified (+25 −59)
- `benchmarks/sasum/wgblas/stride.sasum.js` — deleted (+0 −94)
- `benchmarks/saxpy/wgblas/alpha.saxpy.js` — deleted (+0 −77)
- `benchmarks/saxpy/wgblas/saxpy.js` — modified (+35 −69)
- `benchmarks/saxpy/wgblas/stride.saxpy.js` — deleted (+0 −105)
- `benchmarks/scopy/wgblas/scopy.js` — modified (+28 −61)
- `benchmarks/scopy/wgblas/stride.scopy.js` — deleted (+0 −96)
- `benchmarks/sdot/wgblas/sdot.js` — modified (+28 −61)
- `benchmarks/sdot/wgblas/stride.sdot.js` — deleted (+0 −96)
- `benchmarks/snrm2/wgblas/snrm2.js` — modified (+25 −59)
- `benchmarks/snrm2/wgblas/stride.snrm2.js` — deleted (+0 −94)
- `benchmarks/srot/wgblas/cosine.srot.js` — deleted (+0 −90)
- `benchmarks/srot/wgblas/sine.srot.js` — deleted (+0 −86)
- `benchmarks/srot/wgblas/srot.js` — modified (+44 −74)
- `benchmarks/srot/wgblas/stride.srot.js` — deleted (+0 −109)
- `benchmarks/srotm/wgblas/srotm.js` — modified (+28 −72)
- `benchmarks/srotm/wgblas/stride.srotm.js` — deleted (+0 −107)
- `benchmarks/sscal/wgblas/alpha.sscal.js` — deleted (+0 −76)
- `benchmarks/sscal/wgblas/sscal.js` — modified (+32 −60)
- `benchmarks/sscal/wgblas/stride.sscal.js` — deleted (+0 −96)
- `benchmarks/sswap/wgblas/sswap.js` — modified (+28 −61)
- `benchmarks/sswap/wgblas/stride.sswap.js` — deleted (+0 −96)
- `benchmarks/utils/harness.mjs` — added (+330 −0)
- `benchmarks/utils/helpers.mjs` — modified (+6 −4)
- `benchmarks/utils/params.mjs` — added (+27 −0)

</details>

#### fix(benchmarks): time cuBLAS reductions in device pointer mode

Fixed · [`3d228376`](https://github.com/manit2004/wgblas/commit/3d228376f60f3c01081204f8f6a7cc4d924429fc) · 2026-11-11

**Why:** cuBLAS reductions ran in host-pointer mode, so their timings included copying the result back and a sync, which wgblas's timings don't; time them in device-pointer mode.

cublas{S,D}{dot,asum,nrm2} and cublasI{s,d}amax ran in host pointer
mode, so the result's D2H copy and implicit sync landed inside the
cudaEvent window while wgblas timestamps exclude readback. All 16
base + stride benchmarks now write to a device scalar (switching
after warm_clocks, which passes a host scalar). Re-run on GTX 1650:
~12 us/call less at small n, removing the >100% efficiency artifact.
Methodology page updated.

Areas: `benchmarks/results` (16), `benchmarks/dasum` (2), `benchmarks/ddot` (2), `benchmarks/dnrm2` (2), `benchmarks/idamax` (2), `benchmarks/isamax` (2), `benchmarks/sasum` (2), `benchmarks/sdot` (2), and 2 more

<details>
<summary>33 files changed, +736 −621</summary>

- `benchmarks/dasum/cuda/dasum.c` — modified (+11 −3)
- `benchmarks/dasum/cuda/stride.dasum.c` — modified (+11 −3)
- `benchmarks/ddot/cuda/ddot.c` — modified (+11 −3)
- `benchmarks/ddot/cuda/stride.ddot.c` — modified (+11 −3)
- `benchmarks/dnrm2/cuda/dnrm2.c` — modified (+11 −3)
- `benchmarks/dnrm2/cuda/stride.dnrm2.c` — modified (+11 −3)
- `benchmarks/idamax/cuda/idamax.c` — modified (+11 −3)
- `benchmarks/idamax/cuda/stride.idamax.c` — modified (+11 −3)
- `benchmarks/index.mjs` — modified (+6 −1)
- `benchmarks/isamax/cuda/isamax.c` — modified (+11 −3)
- `benchmarks/isamax/cuda/stride.isamax.c` — modified (+11 −3)
- `benchmarks/sasum/cuda/sasum.c` — modified (+11 −3)
- `benchmarks/sasum/cuda/stride.sasum.c` — modified (+11 −3)
- `benchmarks/sdot/cuda/sdot.c` — modified (+11 −3)
- `benchmarks/sdot/cuda/stride.sdot.c` — modified (+11 −3)
- `benchmarks/snrm2/cuda/snrm2.c` — modified (+11 −3)
- `benchmarks/snrm2/cuda/stride.snrm2.c` — modified (+11 −3)
- `benchmarks/results/` — 16 generated files: 16 modified (+554 −572)

</details>

#### fix(benchmarks): dtrsv base layout and L1 sweep size mismatches

Fixed · [`adb5dbb1`](https://github.com/manit2004/wgblas/commit/adb5dbb114de24b97a14304d779862ed287ae9bd) · 2026-11-11

**Why:** Comparisons weren't like for like: dtrsv benchmarked row-major against cuBLAS's column-major, and several cuBLAS sweeps ran more sizes than their wgblas counterparts.

- dtrsv.js now benchmarks column-major A, matching dtrsv.c and every
  other base benchmark; re-run on GTX 1650 (gap to cuBLAS ~6x -> ~3.3x)
- alpha.{saxpy,daxpy,sscal,dscal} and {cosine,sine}.{srot,drot} cuda
  sweeps trimmed to the 4 sizes their wgblas counterparts run; re-run

Areas: `benchmarks/results` (10), `benchmarks/drot` (2), `benchmarks/srot` (2), `benchmarks/daxpy`, `benchmarks/dscal`, `benchmarks/dtrsv`, `benchmarks/saxpy`, `benchmarks/sscal`

<details>
<summary>19 files changed, +200 −510</summary>

- `benchmarks/daxpy/cuda/alpha.daxpy.c` — modified (+1 −1)
- `benchmarks/drot/cuda/cosine.drot.c` — modified (+1 −1)
- `benchmarks/drot/cuda/sine.drot.c` — modified (+1 −1)
- `benchmarks/dscal/cuda/alpha.dscal.c` — modified (+1 −1)
- `benchmarks/dtrsv/wgblas/dtrsv.js` — modified (+11 −1)
- `benchmarks/saxpy/cuda/alpha.saxpy.c` — modified (+1 −1)
- `benchmarks/srot/cuda/cosine.srot.c` — modified (+1 −1)
- `benchmarks/srot/cuda/sine.srot.c` — modified (+1 −1)
- `benchmarks/sscal/cuda/alpha.sscal.c` — modified (+1 −1)
- `benchmarks/results/` — 10 generated files: 10 modified (+181 −501)

</details>

#### feat(dsyrk): core, tests, examples and benchmarks added

Added · [`e8a8932b`](https://github.com/manit2004/wgblas/commit/e8a8932bef8057a87bbabbc3cee79df1192d9d05) · 2026-11-04

**Why:** Add dsyrk (double-precision symmetric rank-k update), with tests, examples and benchmarks.

Areas: `docs` (188), `benchmarks/dsyrk` (16), `tests/dsyrk` (5), `examples/dsyrk` (3), `benchmarks/results` (2), `src/dsyrk` (2), `index.d.mts`, `index.mjs`, and 5 more

<details>
<summary>223 files changed, +15622 −10667</summary>

- `benchmarks/dsyrk/cuda/Makefile` — added (+31 −0)
- `benchmarks/dsyrk/cuda/alpha.dsyrk.c` — added (+134 −0)
- `benchmarks/dsyrk/cuda/beta.dsyrk.c` — added (+133 −0)
- `benchmarks/dsyrk/cuda/dsyrk.c` — added (+106 −0)
- `benchmarks/dsyrk/cuda/lda.dsyrk.c` — added (+124 −0)
- `benchmarks/dsyrk/cuda/ldc.dsyrk.c` — added (+133 −0)
- `benchmarks/dsyrk/cuda/trans.dsyrk.c` — added (+111 −0)
- `benchmarks/dsyrk/cuda/uplo.dsyrk.c` — added (+133 −0)
- `benchmarks/dsyrk/wgblas/alpha.dsyrk.js` — added (+130 −0)
- `benchmarks/dsyrk/wgblas/beta.dsyrk.js` — added (+130 −0)
- `benchmarks/dsyrk/wgblas/dsyrk.js` — added (+122 −0)
- `benchmarks/dsyrk/wgblas/layout.dsyrk.js` — added (+118 −0)
- `benchmarks/dsyrk/wgblas/lda.dsyrk.js` — added (+99 −0)
- `benchmarks/dsyrk/wgblas/ldc.dsyrk.js` — added (+129 −0)
- `benchmarks/dsyrk/wgblas/trans.dsyrk.js` — added (+81 −0)
- `benchmarks/dsyrk/wgblas/uplo.dsyrk.js` — added (+129 −0)
- `examples/dsyrk/dsyrk.js` — added (+33 −0)
- `examples/dsyrk/gpu.dsyrk.js` — added (+39 −0)
- `examples/dsyrk/web/dsyrk.html` — added (+41 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dsyrk/dsyrk.d.mts` — added (+93 −0)
- `src/dsyrk/dsyrk.mjs` — added (+323 −0)
- `src/shaders/index.mjs` — modified (+2 −1)
- `tests/dsyrk/edge-cases-column-major.json` — added (+62 −0)
- `tests/dsyrk/edge-cases.json` — added (+74 −0)
- `tests/dsyrk/helpers.js` — added (+47 −0)
- `tests/dsyrk/src/gpustorage.dsyrk.js` — added (+181 −0)
- `tests/dsyrk/src/test.dsyrk.js` — added (+337 −0)
- `tests/helpers/stdlib.js` — modified (+22 −0)
- `tsconfig.json` — modified (+1 −0)
- `benchmarks/results/` — 2 generated files: 2 added (+52 −0)
- `docs/` — 188 generated files: 186 modified, 2 added (+12463 −10666)

</details>

#### feat: dgemmtr core, tests, examples, benchmarks added

Added · [`bc5e99f7`](https://github.com/manit2004/wgblas/commit/bc5e99f7132aadacae8d4dfa4b64a31ac423124f) · 2026-11-04

**Why:** Add dgemmtr (double-precision triangle-only matrix product), with tests, examples and benchmarks.

Areas: `docs` (186), `benchmarks/dgemmtr` (10), `tests/dgemmtr` (5), `examples/dgemmtr` (3), `src/shaders` (3), `src/dgemmtr` (2), `benchmarks/results`, `index.d.mts`, and 6 more

<details>
<summary>217 files changed, +14691 −9503</summary>

- `benchmarks/dgemmtr/wgblas/alpha.dgemmtr.js` — added (+147 −0)
- `benchmarks/dgemmtr/wgblas/beta.dgemmtr.js` — added (+147 −0)
- `benchmarks/dgemmtr/wgblas/dgemmtr.js` — added (+143 −0)
- `benchmarks/dgemmtr/wgblas/layout.dgemmtr.js` — added (+129 −0)
- `benchmarks/dgemmtr/wgblas/lda.dgemmtr.js` — added (+146 −0)
- `benchmarks/dgemmtr/wgblas/ldb.dgemmtr.js` — added (+146 −0)
- `benchmarks/dgemmtr/wgblas/ldc.dgemmtr.js` — added (+146 −0)
- `benchmarks/dgemmtr/wgblas/transA.dgemmtr.js` — added (+146 −0)
- `benchmarks/dgemmtr/wgblas/transB.dgemmtr.js` — added (+146 −0)
- `benchmarks/dgemmtr/wgblas/uplo.dgemmtr.js` — added (+146 −0)
- `examples/dgemmtr/dgemmtr.js` — added (+37 −0)
- `examples/dgemmtr/gpu.dgemmtr.js` — added (+44 −0)
- `examples/dgemmtr/web/dgemmtr.html` — added (+41 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dgemm/dgemm.mjs` — modified (+1 −0)
- `src/dgemmtr/dgemmtr.d.mts` — added (+109 −0)
- `src/dgemmtr/dgemmtr.mjs` — added (+346 −0)
- `src/shaders/dgemm_large.wgsl` — modified (+14 −1)
- `src/shaders/dgemm_small.wgsl` — modified (+14 −1)
- `src/shaders/index.mjs` — modified (+3 −1)
- `tests/dgemmtr/edge-cases-column-major.json` — added (+79 −0)
- `tests/dgemmtr/edge-cases.json` — added (+102 −0)
- `tests/dgemmtr/helpers.js` — added (+65 −0)
- `tests/dgemmtr/src/gpustorage.dgemmtr.js` — added (+211 −0)
- `tests/dgemmtr/src/test.dgemmtr.js` — added (+457 −0)
- `tests/helpers/stdlib.js` — modified (+4 −0)
- `tsconfig.json` — modified (+1 −0)
- `benchmarks/results/` — 1 generated file: 1 added (+50 −0)
- `docs/` — 186 generated files: 184 modified, 2 added (+11662 −9500)

</details>

## [2.4.0] — 2026-11-03

23 commits, 2026-10-11 to 2026-11-03 (2 Added, 9 Performance, 5 Fixed, 6 Documentation, 1 Build & CI).

#### 2.4.0

Build & CI · [`345728be`](https://github.com/manit2004/wgblas/commit/345728bec203553e7cbeaa0b57cf53d5ad43bf85) · 2026-11-03

**Why:** Release 2.4.0: Level 2 and 3 speed-ups, dgemm, and the docs MCP server.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### docs: regenerate docs

Documentation · [`e2150df0`](https://github.com/manit2004/wgblas/commit/e2150df037746a0d655c7b7af3f0fa583e1b1b12) · 2026-11-01

**Why:** Rebuild the docs.

Areas: `docs` (180)

<details>
<summary>180 files changed, +1348 −1354</summary>

- `docs/` — 180 generated files: 180 modified (+1348 −1354)

</details>

#### docs: roofline chart added

Documentation · [`d236c2ae`](https://github.com/manit2004/wgblas/commit/d236c2aed5a3a9631dc352c9b5e1a166e545377d) · 2026-11-01

**Why:** The FLOP and byte counts for sgemmtr, ssyrk and ssyr2k didn't match the work actually done, misplacing them on the roofline; correct them.

Areas: `benchmarks/results` (10), `assets` (2), `benchmarks/ssyr2k` (2), `benchmarks/ssyrk` (2), `benchmarks/sgemmtr`, `benchmarks/strsm`, `scripts`

<details>
<summary>19 files changed, +267 −249</summary>

- `benchmarks/sgemmtr/wgblas/sgemmtr.js` — modified (+7 −6)
- `benchmarks/ssyr2k/cuda/ssyr2k.c` — modified (+4 −3)
- `benchmarks/ssyr2k/wgblas/ssyr2k.js` — modified (+6 −4)
- `benchmarks/ssyrk/cuda/ssyrk.c` — modified (+4 −3)
- `benchmarks/ssyrk/wgblas/ssyrk.js` — modified (+6 −3)
- `benchmarks/strsm/wgblas/alpha.strsm.js` — modified (+8 −2)
- `scripts/roofline.py` — modified (+15 −5)
- `assets/benchmarks/` — 2 generated files: 2 modified (+46 −52)
- `benchmarks/results/` — 10 generated files: 10 modified (+171 −171)

</details>

#### fix: readme fixed for mcp

Fixed · [`de4e74b8`](https://github.com/manit2004/wgblas/commit/de4e74b836149811103c3f2a86016c41d0dba13f) · 2026-11-01

**Why:** The MCP README used the wrong package name; correct it and bump the package to 1.0.1.

Areas: `mcp` (2)

<details>
<summary>2 files changed, +4 −4</summary>

- `mcp/README.md` — modified (+3 −3)
- `mcp/package.json` — modified (+1 −1)

</details>

#### docs: regenearate docs

Documentation · [`683bad5e`](https://github.com/manit2004/wgblas/commit/683bad5eb8a76052a97cd2c5188ff0bc890070c5) · 2026-11-01

**Why:** Rebuild the docs.

Areas: `docs` (178)

<details>
<summary>178 files changed, +1302 −1302</summary>

- `docs/` — 178 generated files: 178 modified (+1302 −1302)

</details>

#### docs: mcp server published with chnages to docs

Documentation · [`6e7302f7`](https://github.com/manit2004/wgblas/commit/6e7302f742b20d70fb2fc9b88a44346e7933a805) · 2026-11-01

**Why:** Publish the docs MCP server as its own npm package, and update the docs pages that describe it.

Areas: `docs` (195), `src/util` (8), `mcp` (3), `src/classes` (3), `tests/helpers` (3), `scripts` (2), `src` (2), `.gitignore`, and 9 more

<details>
<summary>226 files changed, +13672 −8416</summary>

- `.gitignore` — modified (+5 −1)
- `assets/index.mjs` — modified (+79 −31)
- `benchmarks/index.mjs` — modified (+118 −41)
- `benchmarks/utils/helpers.mjs` — modified (+46 −26)
- `examples/index.mjs` — modified (+59 −18)
- `index.d.mts` — modified (+16 −14)
- `mcp/README.md` — added (+42 −0)
- `mcp/docs-mcp.mjs` — added (+474 −0)
- `mcp/package.json` — added (+41 −0)
- `scripts/docs-mcp.mjs` — modified (+8 −254)
- `scripts/index.mjs` — modified (+120 −48)
- `src/README.md` — modified (+14 −11)
- `src/classes/Complex32.d.mts` — modified (+6 −4)
- `src/classes/Complex64.d.mts` — modified (+6 −4)
- `src/classes/GpuMatrix.d.mts` — modified (+5 −5)
- `src/devdocs.mjs` — modified (+14 −7)
- `src/random/random.d.mts` — modified (+23 −20)
- `src/shaders/index.mjs` — modified (+26 −9)
- `src/util/buffer.mjs` — modified (+4 −3)
- `src/util/compute.mjs` — modified (+20 −11)
- `src/util/constants.mjs` — modified (+3 −3)
- `src/util/f64.mjs` — modified (+3 −2)
- `src/util/index.mjs` — modified (+20 −3)
- `src/util/pipeline.mjs` — modified (+6 −4)
- `src/util/strided.mjs` — modified (+1 −1)
- `src/util/workgroup.mjs` — modified (+3 −0)
- `tests/helpers/fixtures.js` — modified (+11 −7)
- `tests/helpers/ulp.js` — modified (+7 −10)
- `tests/helpers/validation.js` — modified (+9 −3)
- `tests/index.mjs` — modified (+61 −10)
- `tests/validation/index.mjs` — modified (+68 −32)
- `docs/` — 195 generated files: 195 modified (+12354 −7834)

</details>

#### docs: mcp server added for docs

Documentation · [`3b9a6234`](https://github.com/manit2004/wgblas/commit/3b9a6234a07a2cec7ef2d2c98d6ddb265a51ca53) · 2026-10-29

**Why:** Add an MCP server over the docs' TypeDoc JSON, so AI coding tools can search the API as structured data instead of scraping pages.

Areas: `docs` (178), `package-lock.json`, `package.json`, `scripts`, `typedoc.json`

<details>
<summary>182 files changed, +118112 −315</summary>

- `package-lock.json` — modified (+1192 −26)
- `package.json` — modified (+3 −1)
- `scripts/docs-mcp.mjs` — added (+258 −0)
- `typedoc.json` — modified (+1 −0)
- `docs/` — 178 generated files: 177 modified, 1 added (+116658 −288)

</details>

#### docs: regenerate docs

Documentation · [`1969e2ff`](https://github.com/manit2004/wgblas/commit/1969e2ff01d68ef5aefe6937da2914ed4ad73a8a) · 2026-10-28

**Why:** Rebuild the docs.

Areas: `docs` (2031)

<details>
<summary>2031 files changed, +83239 −65254</summary>

- `docs/` — 2031 generated files: 1831 modified, 200 added (+83239 −65254)

</details>

#### perf: speed comparision assets updated

Performance · [`33cfd2e6`](https://github.com/manit2004/wgblas/commit/33cfd2e6dd9f398bcd7816b510c662c5bd42d825) · 2026-10-28

**Why:** Regenerate the speed comparison charts.

Areas: `assets` (1758), `benchmarks/bench-result` (45)

<details>
<summary>1803 files changed, +41334 −34159</summary>

- `assets/benchmarks/` — 1758 generated files: 1646 modified, 112 added (+34078 −28042)
- `benchmarks/bench-result/` — 45 generated files: 45 modified (+7256 −6117)

</details>

#### perf: all cuda benchmarks updated

Performance · [`0b81e645`](https://github.com/manit2004/wgblas/commit/0b81e6453bc906e847011abff8926541035b1264) · 2026-10-28

**Why:** Re-run every cuBLAS benchmark for comparison.

Areas: `benchmarks/results` (178)

<details>
<summary>178 files changed, +6368 −5784</summary>

- `benchmarks/results/` — 178 generated files: 178 modified (+6368 −5784)

</details>

#### perf: all wgblas benchmarks committed

Performance · [`69edbfc9`](https://github.com/manit2004/wgblas/commit/69edbfc97f9aad1fbdcf4cceb8aa8c93e983c52d) · 2026-10-23

**Why:** Re-run every wgblas benchmark after the speed-ups.

Areas: `benchmarks/results` (211)

<details>
<summary>211 files changed, +16363 −13486</summary>

- `benchmarks/results/` — 211 generated files: 211 modified (+16363 −13486)

</details>

#### fix: kernel.py fixed

Fixed · [`d090da25`](https://github.com/manit2004/wgblas/commit/d090da258d0c95571ea0f4932ed71638e5947848) · 2026-10-23

**Why:** The Kaggle kernel also needed libEGL for the Vulkan driver to load.

Areas: `tests/kaggle`

<details>
<summary>1 file changed, +20 −5</summary>

- `tests/kaggle/kernel.py` — modified (+20 −5)

</details>

#### fix: gpu tests fixed and npm audit fix

Fixed · [`f95fd599`](https://github.com/manit2004/wgblas/commit/f95fd599fe9c6ad007478d2bed702357a0904cac) · 2026-10-23

**Why:** The Kaggle GPU tests failed to find the GPU; install the Vulkan pieces they need, and run npm audit fix.

Areas: `package-lock.json`, `tests/kaggle`

<details>
<summary>2 files changed, +264 −239</summary>

- `package-lock.json` — modified (+151 −225)
- `tests/kaggle/kernel.py` — modified (+113 −14)

</details>

#### feat: level 2 routine speedup in f64

Added · [`603635b8`](https://github.com/manit2004/wgblas/commit/603635b8126fd0c0bb74b9795a640ef7ee922cc4) · 2026-10-23

**Why:** Speed up double-precision Level 2 the same way as single: strided gather and split-row reductions.

Areas: `src/shaders` (11), `benchmarks/dtrsv` (7), `src/util` (2), `src/dgemv`, `src/dger`, `src/dsymv`, `src/dsyr`, `src/dsyr2`, and 9 more

<details>
<summary>34 files changed, +2006 −683</summary>

- `benchmarks/dtrsv/wgblas/diag.dtrsv.js` — modified (+1 −1)
- `benchmarks/dtrsv/wgblas/dtrsv.js` — modified (+15 −16)
- `benchmarks/dtrsv/wgblas/layout.dtrsv.js` — modified (+1 −1)
- `benchmarks/dtrsv/wgblas/lda.dtrsv.js` — modified (+1 −1)
- `benchmarks/dtrsv/wgblas/stride.dtrsv.js` — modified (+1 −1)
- `benchmarks/dtrsv/wgblas/trans.dtrsv.js` — modified (+1 −1)
- `benchmarks/dtrsv/wgblas/uplo.dtrsv.js` — modified (+1 −1)
- `src/dgemv/dgemv.mjs` — modified (+131 −42)
- `src/dger/dger.mjs` — modified (+31 −10)
- `src/dsymv/dsymv.mjs` — modified (+141 −40)
- `src/dsyr/dsyr.mjs` — modified (+31 −10)
- `src/dsyr2/dsyr2.mjs` — modified (+55 −13)
- `src/dtrmv/dtrmv.mjs` — modified (+171 −35)
- `src/dtrsv/dtrsv.mjs` — modified (+255 −129)
- `src/shaders/dgemv_t.wgsl` — modified (+70 −53)
- `src/shaders/dsymv_tile.wgsl` — added (+161 −0)
- `src/shaders/dtrmv.wgsl` — modified (+2 −1)
- `src/shaders/dtrmv_t.wgsl` — added (+87 −0)
- `src/shaders/dtrsv_apply_inverse.wgsl` — deleted (+0 −60)
- `src/shaders/dtrsv_invert_block.wgsl` — deleted (+0 −148)
- `src/shaders/dtrsv_small.wgsl` — added (+138 −0)
- `src/shaders/dtrsv_step.wgsl` — added (+169 −0)
- `src/shaders/dtrsv_update.wgsl` — deleted (+0 −111)
- `src/shaders/index.mjs` — modified (+20 −9)
- `src/shaders/reduce_partials_f64.wgsl` — added (+67 −0)
- `src/util/constants.mjs` — modified (+9 −0)
- `src/util/strided.mjs` — modified (+16 −0)
- `tests/dgemv/src/test.dgemv.js` — modified (+72 −0)
- `tests/dger/src/test.dger.js` — modified (+61 −0)
- `tests/dsymv/src/test.dsymv.js` — modified (+63 −0)
- `tests/dsyr/src/test.dsyr.js` — modified (+55 −0)
- `tests/dsyr2/src/test.dsyr2.js` — modified (+59 −0)
- `tests/dtrmv/src/test.dtrmv.js` — modified (+61 −0)
- `tests/dtrsv/src/test.dtrsv.js` — modified (+60 −0)

</details>

#### perf: buffer creation api changed and readback pool created

Performance · [`6550305a`](https://github.com/manit2004/wgblas/commit/6550305a24b3d57ca59c8c05f0a288eb650503b6) · 2026-10-20

**Why:** Creating and destroying a MAP_READ buffer on every call was costly; pool read-back buffers per device, and simplify the buffer-creation API.

Areas: `src/util` (2), `src`, `tests/utils`

<details>
<summary>4 files changed, +205 −50</summary>

- `src/init.mjs` — modified (+3 −0)
- `src/util/buffer.mjs` — modified (+105 −33)
- `src/util/result.mjs` — modified (+8 −1)
- `tests/utils/test.result.js` — modified (+89 −16)

</details>

#### perf: all reductions speed up

Performance · [`eece14f8`](https://github.com/manit2004/wgblas/commit/eece14f8a3e0584684a688470379f65067f75aea) · 2026-10-19

**Why:** The reductions submitted their two passes as separate command buffers; record both in one, cutting the per-call overhead.

Areas: `src/dasum`, `src/ddot`, `src/dnrm2`, `src/idamax`, `src/isamax`, `src/sasum`, `src/sdot`, `src/snrm2`

<details>
<summary>8 files changed, +115 −195</summary>

- `src/dasum/dasum.mjs` — modified (+15 −25)
- `src/ddot/ddot.mjs` — modified (+15 −25)
- `src/dnrm2/dnrm2.mjs` — modified (+15 −25)
- `src/idamax/idamax.mjs` — modified (+14 −24)
- `src/isamax/isamax.mjs` — modified (+14 −24)
- `src/sasum/sasum.mjs` — modified (+14 −24)
- `src/sdot/sdot.mjs` — modified (+14 −24)
- `src/snrm2/snrm2.mjs` — modified (+14 −24)

</details>

#### perf: speed up dasum and sasum

Performance · [`a00dfa9a`](https://github.com/manit2004/wgblas/commit/a00dfa9adf44d6f975a938a22941b1d0f481e2eb) · 2026-10-19

**Why:** Speed up snrm2 and dnrm2 (the message says sasum and dasum): fewer partials and a simpler scaled reduction, with more tests at extreme magnitudes.

Areas: `src/shaders` (5), `tests/dnrm2` (2), `src/dnrm2`, `src/snrm2`, `src/util`, `tests/snrm2`, `tests/utils`

<details>
<summary>12 files changed, +546 −344</summary>

- `src/dnrm2/dnrm2.mjs` — modified (+19 −49)
- `src/shaders/dnrm2.wgsl` — modified (+118 −99)
- `src/shaders/index.mjs` — modified (+1 −1)
- `src/shaders/reduction/scaledSum.wgsl` — modified (+58 −39)
- `src/shaders/reduction/scaledSumF64.wgsl` — modified (+103 −63)
- `src/shaders/snrm2.wgsl` — modified (+54 −64)
- `src/snrm2/snrm2.mjs` — modified (+10 −18)
- `src/util/constants.mjs` — modified (+2 −0)
- `tests/dnrm2/helpers.js` — modified (+3 −7)
- `tests/dnrm2/src/test.dnrm2.js` — modified (+98 −4)
- `tests/snrm2/src/test.snrm2.js` — modified (+69 −0)
- `tests/utils/test.constants.js` — modified (+11 −0)

</details>

#### perf: warmclocks added

Performance · [`6a326b09`](https://github.com/manit2004/wgblas/commit/6a326b0917ba3a592a3d582b56264d747be9d1d3) · 2026-10-19

**Why:** GPUs start benchmarks at idle clocks, skewing the first sizes; warm both the wgblas and cuBLAS sides up to full clocks before timing.

Areas: `benchmarks/ssymm` (17), `benchmarks/ssyr2k` (17), `benchmarks/strmm` (17), `benchmarks/strsm` (17), `benchmarks/ssyrk` (15), `benchmarks/dgemm` (13), `benchmarks/dgemv` (13), `benchmarks/dsymv` (13), and 37 more

<details>
<summary>391 files changed, +1043 −1</summary>

- `benchmarks/cscal/cuda/alpha.cscal.c` — modified (+2 −0)
- `benchmarks/cscal/cuda/cscal.c` — modified (+1 −0)
- `benchmarks/cscal/cuda/stride.cscal.c` — modified (+1 −0)
- `benchmarks/cscal/wgblas/alpha.cscal.js` — modified (+3 −0)
- `benchmarks/cscal/wgblas/cscal.js` — modified (+2 −0)
- `benchmarks/cscal/wgblas/stride.cscal.js` — modified (+3 −0)
- `benchmarks/dasum/cuda/dasum.c` — modified (+1 −0)
- `benchmarks/dasum/cuda/stride.dasum.c` — modified (+1 −0)
- `benchmarks/dasum/wgblas/dasum.js` — modified (+2 −0)
- `benchmarks/dasum/wgblas/stride.dasum.js` — modified (+3 −0)
- `benchmarks/daxpy/cuda/alpha.daxpy.c` — modified (+2 −0)
- `benchmarks/daxpy/cuda/daxpy.c` — modified (+1 −0)
- `benchmarks/daxpy/cuda/stride.daxpy.c` — modified (+1 −0)
- `benchmarks/daxpy/wgblas/alpha.daxpy.js` — modified (+3 −0)
- `benchmarks/daxpy/wgblas/daxpy.js` — modified (+2 −0)
- `benchmarks/daxpy/wgblas/stride.daxpy.js` — modified (+3 −0)
- `benchmarks/dcopy/cuda/dcopy.c` — modified (+1 −0)
- `benchmarks/dcopy/cuda/stride.dcopy.c` — modified (+1 −0)
- `benchmarks/dcopy/wgblas/dcopy.js` — modified (+2 −0)
- `benchmarks/dcopy/wgblas/stride.dcopy.js` — modified (+3 −0)
- `benchmarks/ddot/cuda/ddot.c` — modified (+1 −0)
- `benchmarks/ddot/cuda/stride.ddot.c` — modified (+1 −0)
- `benchmarks/ddot/wgblas/ddot.js` — modified (+2 −0)
- `benchmarks/ddot/wgblas/stride.ddot.js` — modified (+3 −0)
- `benchmarks/dgemm/cuda/alpha.dgemm.c` — modified (+2 −0)
- `benchmarks/dgemm/cuda/beta.dgemm.c` — modified (+2 −0)
- `benchmarks/dgemm/cuda/dgemm.c` — modified (+1 −0)
- `benchmarks/dgemm/cuda/ldb.dgemm.c` — modified (+2 −0)
- `benchmarks/dgemm/cuda/ldc.dgemm.c` — modified (+2 −0)
- `benchmarks/dgemm/cuda/trans.dgemm.c` — modified (+2 −0)
- `benchmarks/dgemm/wgblas/alpha.dgemm.js` — modified (+3 −0)
- `benchmarks/dgemm/wgblas/beta.dgemm.js` — modified (+3 −0)
- `benchmarks/dgemm/wgblas/dgemm.js` — modified (+2 −0)
- `benchmarks/dgemm/wgblas/layout.dgemm.js` — modified (+3 −0)
- `benchmarks/dgemm/wgblas/ldb.dgemm.js` — modified (+3 −0)
- `benchmarks/dgemm/wgblas/ldc.dgemm.js` — modified (+3 −0)
- `benchmarks/dgemm/wgblas/trans.dgemm.js` — modified (+3 −0)
- `benchmarks/dgemv/cuda/alpha.dgemv.c` — modified (+2 −0)
- `benchmarks/dgemv/cuda/beta.dgemv.c` — modified (+2 −0)
- `benchmarks/dgemv/cuda/dgemv.c` — modified (+1 −0)
- `benchmarks/dgemv/cuda/lda.dgemv.c` — modified (+2 −0)
- `benchmarks/dgemv/cuda/stride.dgemv.c` — modified (+2 −0)
- `benchmarks/dgemv/cuda/trans.dgemv.c` — modified (+2 −0)
- `benchmarks/dgemv/wgblas/alpha.dgemv.js` — modified (+3 −0)
- `benchmarks/dgemv/wgblas/beta.dgemv.js` — modified (+3 −0)
- `benchmarks/dgemv/wgblas/dgemv.js` — modified (+2 −0)
- `benchmarks/dgemv/wgblas/layout.dgemv.js` — modified (+3 −0)
- `benchmarks/dgemv/wgblas/lda.dgemv.js` — modified (+3 −0)
- `benchmarks/dgemv/wgblas/stride.dgemv.js` — modified (+3 −0)
- `benchmarks/dgemv/wgblas/trans.dgemv.js` — modified (+3 −0)
- `benchmarks/dger/cuda/alpha.dger.c` — modified (+2 −0)
- `benchmarks/dger/cuda/dger.c` — modified (+1 −0)
- `benchmarks/dger/cuda/lda.dger.c` — modified (+2 −0)
- `benchmarks/dger/cuda/stride.dger.c` — modified (+2 −0)
- `benchmarks/dger/wgblas/alpha.dger.js` — modified (+3 −0)
- `benchmarks/dger/wgblas/dger.js` — modified (+2 −0)
- `benchmarks/dger/wgblas/layout.dger.js` — modified (+3 −0)
- `benchmarks/dger/wgblas/lda.dger.js` — modified (+3 −0)
- `benchmarks/dger/wgblas/stride.dger.js` — modified (+3 −0)
- `benchmarks/dnrm2/cuda/dnrm2.c` — modified (+1 −0)
- `benchmarks/dnrm2/cuda/stride.dnrm2.c` — modified (+1 −0)
- `benchmarks/dnrm2/wgblas/dnrm2.js` — modified (+2 −0)
- `benchmarks/dnrm2/wgblas/stride.dnrm2.js` — modified (+3 −0)
- `benchmarks/drot/cuda/cosine.drot.c` — modified (+2 −0)
- `benchmarks/drot/cuda/drot.c` — modified (+1 −0)
- `benchmarks/drot/cuda/sine.drot.c` — modified (+2 −0)
- `benchmarks/drot/cuda/stride.drot.c` — modified (+1 −0)
- `benchmarks/drot/wgblas/cosine.drot.js` — modified (+3 −0)
- `benchmarks/drot/wgblas/drot.js` — modified (+2 −0)
- `benchmarks/drot/wgblas/sine.drot.js` — modified (+3 −0)
- `benchmarks/drot/wgblas/stride.drot.js` — modified (+3 −0)
- `benchmarks/drotm/cuda/drotm.c` — modified (+1 −0)
- `benchmarks/drotm/cuda/stride.drotm.c` — modified (+1 −0)
- `benchmarks/drotm/wgblas/drotm.js` — modified (+2 −0)
- `benchmarks/drotm/wgblas/stride.drotm.js` — modified (+3 −0)
- `benchmarks/dscal/cuda/alpha.dscal.c` — modified (+2 −0)
- `benchmarks/dscal/cuda/dscal.c` — modified (+1 −0)
- `benchmarks/dscal/cuda/stride.dscal.c` — modified (+2 −0)
- `benchmarks/dscal/wgblas/alpha.dscal.js` — modified (+3 −0)
- `benchmarks/dscal/wgblas/dscal.js` — modified (+2 −0)
- `benchmarks/dscal/wgblas/stride.dscal.js` — modified (+3 −0)
- `benchmarks/dswap/cuda/dswap.c` — modified (+1 −0)
- `benchmarks/dswap/cuda/stride.dswap.c` — modified (+1 −0)
- `benchmarks/dswap/wgblas/dswap.js` — modified (+2 −0)
- `benchmarks/dswap/wgblas/stride.dswap.js` — modified (+3 −0)
- `benchmarks/dsymv/cuda/alpha.dsymv.c` — modified (+2 −0)
- `benchmarks/dsymv/cuda/beta.dsymv.c` — modified (+2 −0)
- `benchmarks/dsymv/cuda/dsymv.c` — modified (+1 −0)
- `benchmarks/dsymv/cuda/lda.dsymv.c` — modified (+2 −0)
- `benchmarks/dsymv/cuda/stride.dsymv.c` — modified (+2 −0)
- `benchmarks/dsymv/cuda/uplo.dsymv.c` — modified (+2 −0)
- `benchmarks/dsymv/wgblas/alpha.dsymv.js` — modified (+3 −0)
- `benchmarks/dsymv/wgblas/beta.dsymv.js` — modified (+3 −0)
- `benchmarks/dsymv/wgblas/dsymv.js` — modified (+2 −0)
- `benchmarks/dsymv/wgblas/layout.dsymv.js` — modified (+3 −0)
- `benchmarks/dsymv/wgblas/lda.dsymv.js` — modified (+3 −0)
- `benchmarks/dsymv/wgblas/stride.dsymv.js` — modified (+3 −0)
- `benchmarks/dsymv/wgblas/uplo.dsymv.js` — modified (+3 −0)
- `benchmarks/dsyr/cuda/alpha.dsyr.c` — modified (+2 −0)
- `benchmarks/dsyr/cuda/dsyr.c` — modified (+1 −0)
- `benchmarks/dsyr/cuda/lda.dsyr.c` — modified (+2 −0)
- `benchmarks/dsyr/cuda/stride.dsyr.c` — modified (+2 −0)
- `benchmarks/dsyr/cuda/uplo.dsyr.c` — modified (+2 −0)
- `benchmarks/dsyr/wgblas/alpha.dsyr.js` — modified (+3 −0)
- `benchmarks/dsyr/wgblas/dsyr.js` — modified (+2 −0)
- `benchmarks/dsyr/wgblas/layout.dsyr.js` — modified (+3 −0)
- `benchmarks/dsyr/wgblas/lda.dsyr.js` — modified (+3 −0)
- `benchmarks/dsyr/wgblas/stride.dsyr.js` — modified (+3 −0)
- `benchmarks/dsyr/wgblas/uplo.dsyr.js` — modified (+3 −0)
- `benchmarks/dsyr2/cuda/alpha.dsyr2.c` — modified (+2 −0)
- `benchmarks/dsyr2/cuda/dsyr2.c` — modified (+1 −0)
- `benchmarks/dsyr2/cuda/lda.dsyr2.c` — modified (+2 −0)
- `benchmarks/dsyr2/cuda/stride.dsyr2.c` — modified (+2 −0)
- `benchmarks/dsyr2/cuda/uplo.dsyr2.c` — modified (+2 −0)
- `benchmarks/dsyr2/wgblas/alpha.dsyr2.js` — modified (+3 −0)
- `benchmarks/dsyr2/wgblas/dsyr2.js` — modified (+2 −0)
- `benchmarks/dsyr2/wgblas/layout.dsyr2.js` — modified (+3 −0)
- `benchmarks/dsyr2/wgblas/lda.dsyr2.js` — modified (+3 −0)
- `benchmarks/dsyr2/wgblas/stride.dsyr2.js` — modified (+3 −0)
- `benchmarks/dsyr2/wgblas/uplo.dsyr2.js` — modified (+3 −0)
- `benchmarks/dtrmv/cuda/diag.dtrmv.c` — modified (+2 −0)
- `benchmarks/dtrmv/cuda/dtrmv.c` — modified (+1 −0)
- `benchmarks/dtrmv/cuda/lda.dtrmv.c` — modified (+2 −0)
- `benchmarks/dtrmv/cuda/stride.dtrmv.c` — modified (+2 −0)
- `benchmarks/dtrmv/cuda/trans.dtrmv.c` — modified (+1 −0)
- `benchmarks/dtrmv/cuda/uplo.dtrmv.c` — modified (+2 −0)
- `benchmarks/dtrmv/wgblas/diag.dtrmv.js` — modified (+3 −0)
- `benchmarks/dtrmv/wgblas/dtrmv.js` — modified (+2 −0)
- `benchmarks/dtrmv/wgblas/layout.dtrmv.js` — modified (+3 −0)
- `benchmarks/dtrmv/wgblas/lda.dtrmv.js` — modified (+3 −0)
- `benchmarks/dtrmv/wgblas/stride.dtrmv.js` — modified (+3 −0)
- `benchmarks/dtrmv/wgblas/trans.dtrmv.js` — modified (+3 −0)
- `benchmarks/dtrmv/wgblas/uplo.dtrmv.js` — modified (+3 −0)
- `benchmarks/dtrsv/cuda/diag.dtrsv.c` — modified (+2 −0)
- `benchmarks/dtrsv/cuda/dtrsv.c` — modified (+1 −0)
- `benchmarks/dtrsv/cuda/lda.dtrsv.c` — modified (+2 −0)
- `benchmarks/dtrsv/cuda/stride.dtrsv.c` — modified (+2 −0)
- `benchmarks/dtrsv/cuda/trans.dtrsv.c` — modified (+2 −0)
- `benchmarks/dtrsv/cuda/uplo.dtrsv.c` — modified (+2 −0)
- `benchmarks/dtrsv/wgblas/diag.dtrsv.js` — modified (+3 −0)
- `benchmarks/dtrsv/wgblas/dtrsv.js` — modified (+2 −0)
- `benchmarks/dtrsv/wgblas/layout.dtrsv.js` — modified (+3 −0)
- `benchmarks/dtrsv/wgblas/lda.dtrsv.js` — modified (+3 −0)
- `benchmarks/dtrsv/wgblas/stride.dtrsv.js` — modified (+3 −0)
- `benchmarks/dtrsv/wgblas/trans.dtrsv.js` — modified (+3 −0)
- `benchmarks/dtrsv/wgblas/uplo.dtrsv.js` — modified (+3 −0)
- `benchmarks/idamax/cuda/idamax.c` — modified (+1 −0)
- `benchmarks/idamax/cuda/stride.idamax.c` — modified (+1 −0)
- `benchmarks/idamax/wgblas/idamax.js` — modified (+2 −0)
- `benchmarks/idamax/wgblas/stride.idamax.js` — modified (+3 −0)
- `benchmarks/isamax/cuda/isamax.c` — modified (+1 −0)
- `benchmarks/isamax/cuda/stride.isamax.c` — modified (+1 −0)
- `benchmarks/isamax/wgblas/isamax.js` — modified (+2 −0)
- `benchmarks/isamax/wgblas/stride.isamax.js` — modified (+3 −0)
- `benchmarks/roofline/wgblas/bandwidth.js` — modified (+2 −0)
- `benchmarks/roofline/wgblas/fma.js` — modified (+3 −0)
- `benchmarks/sasum/cuda/sasum.c` — modified (+1 −0)
- `benchmarks/sasum/cuda/stride.sasum.c` — modified (+1 −0)
- `benchmarks/sasum/wgblas/sasum.js` — modified (+2 −0)
- `benchmarks/sasum/wgblas/stride.sasum.js` — modified (+3 −0)
- `benchmarks/saxpy/cuda/alpha.saxpy.c` — modified (+2 −0)
- `benchmarks/saxpy/cuda/saxpy.c` — modified (+1 −0)
- `benchmarks/saxpy/cuda/stride.saxpy.c` — modified (+1 −0)
- `benchmarks/saxpy/wgblas/alpha.saxpy.js` — modified (+3 −0)
- `benchmarks/saxpy/wgblas/saxpy.js` — modified (+2 −0)
- `benchmarks/saxpy/wgblas/stride.saxpy.js` — modified (+3 −0)
- `benchmarks/scopy/cuda/scopy.c` — modified (+1 −0)
- `benchmarks/scopy/cuda/stride.scopy.c` — modified (+1 −0)
- `benchmarks/scopy/wgblas/scopy.js` — modified (+2 −0)
- `benchmarks/scopy/wgblas/stride.scopy.js` — modified (+3 −0)
- `benchmarks/sdot/cuda/sdot.c` — modified (+1 −0)
- `benchmarks/sdot/cuda/stride.sdot.c` — modified (+1 −0)
- `benchmarks/sdot/wgblas/sdot.js` — modified (+2 −0)
- `benchmarks/sdot/wgblas/stride.sdot.js` — modified (+3 −0)
- `benchmarks/sgemm/cuda/alpha.sgemm.c` — modified (+2 −0)
- `benchmarks/sgemm/cuda/beta.sgemm.c` — modified (+2 −0)
- `benchmarks/sgemm/cuda/ldb.sgemm.c` — modified (+2 −0)
- `benchmarks/sgemm/cuda/ldc.sgemm.c` — modified (+2 −0)
- `benchmarks/sgemm/cuda/sgemm.c` — modified (+1 −0)
- `benchmarks/sgemm/cuda/trans.sgemm.c` — modified (+2 −0)
- `benchmarks/sgemm/wgblas/alpha.sgemm.js` — modified (+3 −0)
- `benchmarks/sgemm/wgblas/beta.sgemm.js` — modified (+3 −0)
- `benchmarks/sgemm/wgblas/layout.sgemm.js` — modified (+3 −0)
- `benchmarks/sgemm/wgblas/ldb.sgemm.js` — modified (+3 −0)
- `benchmarks/sgemm/wgblas/ldc.sgemm.js` — modified (+3 −0)
- `benchmarks/sgemm/wgblas/sgemm.js` — modified (+2 −0)
- `benchmarks/sgemm/wgblas/trans.sgemm.js` — modified (+3 −0)
- `benchmarks/sgemmtr/wgblas/alpha.sgemmtr.js` — modified (+3 −0)
- `benchmarks/sgemmtr/wgblas/beta.sgemmtr.js` — modified (+3 −0)
- `benchmarks/sgemmtr/wgblas/layout.sgemmtr.js` — modified (+3 −0)
- `benchmarks/sgemmtr/wgblas/lda.sgemmtr.js` — modified (+3 −0)
- `benchmarks/sgemmtr/wgblas/ldb.sgemmtr.js` — modified (+3 −0)
- `benchmarks/sgemmtr/wgblas/ldc.sgemmtr.js` — modified (+3 −0)
- `benchmarks/sgemmtr/wgblas/sgemmtr.js` — modified (+2 −0)
- `benchmarks/sgemmtr/wgblas/transA.sgemmtr.js` — modified (+3 −0)
- `benchmarks/sgemmtr/wgblas/transB.sgemmtr.js` — modified (+3 −0)
- `benchmarks/sgemmtr/wgblas/uplo.sgemmtr.js` — modified (+3 −0)
- `benchmarks/sgemv/cuda/alpha.sgemv.c` — modified (+2 −0)
- `benchmarks/sgemv/cuda/beta.sgemv.c` — modified (+2 −0)
- `benchmarks/sgemv/cuda/lda.sgemv.c` — modified (+2 −0)
- `benchmarks/sgemv/cuda/sgemv.c` — modified (+1 −0)
- `benchmarks/sgemv/cuda/stride.sgemv.c` — modified (+2 −0)
- `benchmarks/sgemv/cuda/trans.sgemv.c` — modified (+2 −0)
- `benchmarks/sgemv/wgblas/alpha.sgemv.js` — modified (+3 −0)
- `benchmarks/sgemv/wgblas/beta.sgemv.js` — modified (+3 −0)
- `benchmarks/sgemv/wgblas/layout.sgemv.js` — modified (+3 −0)
- `benchmarks/sgemv/wgblas/lda.sgemv.js` — modified (+3 −0)
- `benchmarks/sgemv/wgblas/sgemv.js` — modified (+2 −0)
- `benchmarks/sgemv/wgblas/stride.sgemv.js` — modified (+3 −0)
- `benchmarks/sgemv/wgblas/trans.sgemv.js` — modified (+3 −0)
- `benchmarks/sger/cuda/alpha.sger.c` — modified (+2 −0)
- `benchmarks/sger/cuda/lda.sger.c` — modified (+2 −0)
- `benchmarks/sger/cuda/sger.c` — modified (+1 −0)
- `benchmarks/sger/cuda/stride.sger.c` — modified (+2 −0)
- `benchmarks/sger/wgblas/alpha.sger.js` — modified (+3 −0)
- `benchmarks/sger/wgblas/layout.sger.js` — modified (+3 −0)
- `benchmarks/sger/wgblas/lda.sger.js` — modified (+3 −0)
- `benchmarks/sger/wgblas/sger.js` — modified (+2 −0)
- `benchmarks/sger/wgblas/stride.sger.js` — modified (+3 −0)
- `benchmarks/snrm2/cuda/snrm2.c` — modified (+1 −0)
- `benchmarks/snrm2/cuda/stride.snrm2.c` — modified (+1 −0)
- `benchmarks/snrm2/wgblas/snrm2.js` — modified (+2 −0)
- `benchmarks/snrm2/wgblas/stride.snrm2.js` — modified (+3 −0)
- `benchmarks/srot/cuda/cosine.srot.c` — modified (+2 −0)
- `benchmarks/srot/cuda/sine.srot.c` — modified (+2 −0)
- `benchmarks/srot/cuda/srot.c` — modified (+1 −0)
- `benchmarks/srot/cuda/stride.srot.c` — modified (+1 −0)
- `benchmarks/srot/wgblas/cosine.srot.js` — modified (+3 −0)
- `benchmarks/srot/wgblas/sine.srot.js` — modified (+3 −0)
- `benchmarks/srot/wgblas/srot.js` — modified (+2 −0)
- `benchmarks/srot/wgblas/stride.srot.js` — modified (+3 −0)
- `benchmarks/srotm/cuda/srotm.c` — modified (+1 −0)
- `benchmarks/srotm/cuda/stride.srotm.c` — modified (+1 −0)
- `benchmarks/srotm/wgblas/srotm.js` — modified (+2 −0)
- `benchmarks/srotm/wgblas/stride.srotm.js` — modified (+3 −0)
- `benchmarks/sscal/cuda/alpha.sscal.c` — modified (+2 −0)
- `benchmarks/sscal/cuda/sscal.c` — modified (+1 −0)
- `benchmarks/sscal/cuda/stride.sscal.c` — modified (+1 −0)
- `benchmarks/sscal/wgblas/alpha.sscal.js` — modified (+3 −0)
- `benchmarks/sscal/wgblas/sscal.js` — modified (+2 −0)
- `benchmarks/sscal/wgblas/stride.sscal.js` — modified (+3 −0)
- `benchmarks/sswap/cuda/sswap.c` — modified (+1 −0)
- `benchmarks/sswap/cuda/stride.sswap.c` — modified (+1 −0)
- `benchmarks/sswap/wgblas/sswap.js` — modified (+2 −0)
- `benchmarks/sswap/wgblas/stride.sswap.js` — modified (+3 −0)
- `benchmarks/ssymm/cuda/alpha.ssymm.c` — modified (+2 −0)
- `benchmarks/ssymm/cuda/beta.ssymm.c` — modified (+2 −0)
- `benchmarks/ssymm/cuda/lda.ssymm.c` — modified (+2 −0)
- `benchmarks/ssymm/cuda/ldb.ssymm.c` — modified (+2 −0)
- `benchmarks/ssymm/cuda/ldc.ssymm.c` — modified (+2 −0)
- `benchmarks/ssymm/cuda/side.ssymm.c` — modified (+2 −0)
- `benchmarks/ssymm/cuda/ssymm.c` — modified (+2 −0)
- `benchmarks/ssymm/cuda/uplo.ssymm.c` — modified (+2 −0)
- `benchmarks/ssymm/wgblas/alpha.ssymm.js` — modified (+3 −0)
- `benchmarks/ssymm/wgblas/beta.ssymm.js` — modified (+3 −0)
- `benchmarks/ssymm/wgblas/layout.ssymm.js` — modified (+3 −0)
- `benchmarks/ssymm/wgblas/lda.ssymm.js` — modified (+3 −0)
- `benchmarks/ssymm/wgblas/ldb.ssymm.js` — modified (+3 −0)
- `benchmarks/ssymm/wgblas/ldc.ssymm.js` — modified (+3 −0)
- `benchmarks/ssymm/wgblas/side.ssymm.js` — modified (+3 −0)
- `benchmarks/ssymm/wgblas/ssymm.js` — modified (+3 −0)
- `benchmarks/ssymm/wgblas/uplo.ssymm.js` — modified (+3 −0)
- `benchmarks/ssymv/cuda/alpha.ssymv.c` — modified (+2 −0)
- `benchmarks/ssymv/cuda/beta.ssymv.c` — modified (+2 −0)
- `benchmarks/ssymv/cuda/lda.ssymv.c` — modified (+2 −0)
- `benchmarks/ssymv/cuda/ssymv.c` — modified (+1 −0)
- `benchmarks/ssymv/cuda/stride.ssymv.c` — modified (+2 −0)
- `benchmarks/ssymv/cuda/uplo.ssymv.c` — modified (+2 −0)
- `benchmarks/ssymv/wgblas/alpha.ssymv.js` — modified (+3 −0)
- `benchmarks/ssymv/wgblas/beta.ssymv.js` — modified (+3 −0)
- `benchmarks/ssymv/wgblas/layout.ssymv.js` — modified (+3 −0)
- `benchmarks/ssymv/wgblas/lda.ssymv.js` — modified (+3 −0)
- `benchmarks/ssymv/wgblas/ssymv.js` — modified (+2 −0)
- `benchmarks/ssymv/wgblas/stride.ssymv.js` — modified (+3 −0)
- `benchmarks/ssymv/wgblas/uplo.ssymv.js` — modified (+3 −0)
- `benchmarks/ssyr/cuda/alpha.ssyr.c` — modified (+2 −0)
- `benchmarks/ssyr/cuda/lda.ssyr.c` — modified (+2 −0)
- `benchmarks/ssyr/cuda/ssyr.c` — modified (+1 −0)
- `benchmarks/ssyr/cuda/stride.ssyr.c` — modified (+2 −0)
- `benchmarks/ssyr/cuda/uplo.ssyr.c` — modified (+2 −0)
- `benchmarks/ssyr/wgblas/alpha.ssyr.js` — modified (+3 −0)
- `benchmarks/ssyr/wgblas/layout.ssyr.js` — modified (+3 −0)
- `benchmarks/ssyr/wgblas/lda.ssyr.js` — modified (+3 −0)
- `benchmarks/ssyr/wgblas/ssyr.js` — modified (+2 −0)
- `benchmarks/ssyr/wgblas/stride.ssyr.js` — modified (+3 −0)
- `benchmarks/ssyr/wgblas/uplo.ssyr.js` — modified (+3 −0)
- `benchmarks/ssyr2/cuda/alpha.ssyr2.c` — modified (+2 −0)
- `benchmarks/ssyr2/cuda/lda.ssyr2.c` — modified (+2 −0)
- `benchmarks/ssyr2/cuda/ssyr2.c` — modified (+1 −0)
- `benchmarks/ssyr2/cuda/stride.ssyr2.c` — modified (+2 −0)
- `benchmarks/ssyr2/cuda/uplo.ssyr2.c` — modified (+2 −0)
- `benchmarks/ssyr2/wgblas/alpha.ssyr2.js` — modified (+3 −0)
- `benchmarks/ssyr2/wgblas/layout.ssyr2.js` — modified (+3 −0)
- `benchmarks/ssyr2/wgblas/lda.ssyr2.js` — modified (+3 −0)
- `benchmarks/ssyr2/wgblas/ssyr2.js` — modified (+2 −0)
- `benchmarks/ssyr2/wgblas/stride.ssyr2.js` — modified (+3 −0)
- `benchmarks/ssyr2/wgblas/uplo.ssyr2.js` — modified (+3 −0)
- `benchmarks/ssyr2k/cuda/alpha.ssyr2k.c` — modified (+2 −0)
- `benchmarks/ssyr2k/cuda/beta.ssyr2k.c` — modified (+2 −0)
- `benchmarks/ssyr2k/cuda/lda.ssyr2k.c` — modified (+2 −0)
- `benchmarks/ssyr2k/cuda/ldb.ssyr2k.c` — modified (+2 −0)
- `benchmarks/ssyr2k/cuda/ldc.ssyr2k.c` — modified (+2 −0)
- `benchmarks/ssyr2k/cuda/ssyr2k.c` — modified (+2 −0)
- `benchmarks/ssyr2k/cuda/trans.ssyr2k.c` — modified (+2 −0)
- `benchmarks/ssyr2k/cuda/uplo.ssyr2k.c` — modified (+2 −0)
- `benchmarks/ssyr2k/wgblas/alpha.ssyr2k.js` — modified (+3 −0)
- `benchmarks/ssyr2k/wgblas/beta.ssyr2k.js` — modified (+3 −0)
- `benchmarks/ssyr2k/wgblas/layout.ssyr2k.js` — modified (+3 −0)
- `benchmarks/ssyr2k/wgblas/lda.ssyr2k.js` — modified (+3 −0)
- `benchmarks/ssyr2k/wgblas/ldb.ssyr2k.js` — modified (+3 −0)
- `benchmarks/ssyr2k/wgblas/ldc.ssyr2k.js` — modified (+3 −0)
- `benchmarks/ssyr2k/wgblas/ssyr2k.js` — modified (+3 −0)
- `benchmarks/ssyr2k/wgblas/trans.ssyr2k.js` — modified (+3 −0)
- `benchmarks/ssyr2k/wgblas/uplo.ssyr2k.js` — modified (+3 −0)
- `benchmarks/ssyrk/cuda/alpha.ssyrk.c` — modified (+2 −0)
- `benchmarks/ssyrk/cuda/beta.ssyrk.c` — modified (+2 −0)
- `benchmarks/ssyrk/cuda/lda.ssyrk.c` — modified (+2 −0)
- `benchmarks/ssyrk/cuda/ldc.ssyrk.c` — modified (+2 −0)
- `benchmarks/ssyrk/cuda/ssyrk.c` — modified (+2 −0)
- `benchmarks/ssyrk/cuda/trans.ssyrk.c` — modified (+2 −0)
- `benchmarks/ssyrk/cuda/uplo.ssyrk.c` — modified (+2 −0)
- `benchmarks/ssyrk/wgblas/alpha.ssyrk.js` — modified (+3 −0)
- `benchmarks/ssyrk/wgblas/beta.ssyrk.js` — modified (+3 −0)
- `benchmarks/ssyrk/wgblas/layout.ssyrk.js` — modified (+3 −0)
- `benchmarks/ssyrk/wgblas/lda.ssyrk.js` — modified (+3 −0)
- `benchmarks/ssyrk/wgblas/ldc.ssyrk.js` — modified (+3 −0)
- `benchmarks/ssyrk/wgblas/ssyrk.js` — modified (+3 −0)
- `benchmarks/ssyrk/wgblas/trans.ssyrk.js` — modified (+3 −0)
- `benchmarks/ssyrk/wgblas/uplo.ssyrk.js` — modified (+3 −0)
- `benchmarks/strmm/cuda/alpha.strmm.c` — modified (+2 −0)
- `benchmarks/strmm/cuda/diag.strmm.c` — modified (+2 −0)
- `benchmarks/strmm/cuda/lda.strmm.c` — modified (+2 −0)
- `benchmarks/strmm/cuda/ldb.strmm.c` — modified (+2 −0)
- `benchmarks/strmm/cuda/side.strmm.c` — modified (+2 −0)
- `benchmarks/strmm/cuda/strmm.c` — modified (+2 −0)
- `benchmarks/strmm/cuda/transA.strmm.c` — modified (+2 −0)
- `benchmarks/strmm/cuda/uplo.strmm.c` — modified (+2 −0)
- `benchmarks/strmm/wgblas/alpha.strmm.js` — modified (+3 −0)
- `benchmarks/strmm/wgblas/diag.strmm.js` — modified (+3 −0)
- `benchmarks/strmm/wgblas/layout.strmm.js` — modified (+3 −0)
- `benchmarks/strmm/wgblas/lda.strmm.js` — modified (+3 −0)
- `benchmarks/strmm/wgblas/ldb.strmm.js` — modified (+3 −0)
- `benchmarks/strmm/wgblas/side.strmm.js` — modified (+3 −0)
- `benchmarks/strmm/wgblas/strmm.js` — modified (+3 −0)
- `benchmarks/strmm/wgblas/transA.strmm.js` — modified (+3 −0)
- `benchmarks/strmm/wgblas/uplo.strmm.js` — modified (+3 −0)
- `benchmarks/strmv/cuda/diag.strmv.c` — modified (+2 −0)
- `benchmarks/strmv/cuda/lda.strmv.c` — modified (+2 −0)
- `benchmarks/strmv/cuda/stride.strmv.c` — modified (+2 −0)
- `benchmarks/strmv/cuda/strmv.c` — modified (+1 −0)
- `benchmarks/strmv/cuda/trans.strmv.c` — modified (+1 −0)
- `benchmarks/strmv/cuda/uplo.strmv.c` — modified (+2 −0)
- `benchmarks/strmv/wgblas/diag.strmv.js` — modified (+3 −0)
- `benchmarks/strmv/wgblas/layout.strmv.js` — modified (+3 −0)
- `benchmarks/strmv/wgblas/lda.strmv.js` — modified (+3 −0)
- `benchmarks/strmv/wgblas/stride.strmv.js` — modified (+3 −0)
- `benchmarks/strmv/wgblas/strmv.js` — modified (+2 −0)
- `benchmarks/strmv/wgblas/trans.strmv.js` — modified (+3 −0)
- `benchmarks/strmv/wgblas/uplo.strmv.js` — modified (+3 −0)
- `benchmarks/strsm/cuda/alpha.strsm.c` — modified (+2 −0)
- `benchmarks/strsm/cuda/diag.strsm.c` — modified (+2 −0)
- `benchmarks/strsm/cuda/lda.strsm.c` — modified (+2 −0)
- `benchmarks/strsm/cuda/ldb.strsm.c` — modified (+2 −0)
- `benchmarks/strsm/cuda/side.strsm.c` — modified (+2 −0)
- `benchmarks/strsm/cuda/strsm.c` — modified (+1 −0)
- `benchmarks/strsm/cuda/transA.strsm.c` — modified (+2 −0)
- `benchmarks/strsm/cuda/uplo.strsm.c` — modified (+2 −0)
- `benchmarks/strsm/wgblas/alpha.strsm.js` — modified (+3 −0)
- `benchmarks/strsm/wgblas/diag.strsm.js` — modified (+3 −0)
- `benchmarks/strsm/wgblas/layout.strsm.js` — modified (+3 −0)
- `benchmarks/strsm/wgblas/lda.strsm.js` — modified (+3 −0)
- `benchmarks/strsm/wgblas/ldb.strsm.js` — modified (+3 −0)
- `benchmarks/strsm/wgblas/side.strsm.js` — modified (+3 −0)
- `benchmarks/strsm/wgblas/strsm.js` — modified (+3 −0)
- `benchmarks/strsm/wgblas/transA.strsm.js` — modified (+3 −0)
- `benchmarks/strsm/wgblas/uplo.strsm.js` — modified (+3 −0)
- `benchmarks/strsv/cuda/diag.strsv.c` — modified (+2 −0)
- `benchmarks/strsv/cuda/lda.strsv.c` — modified (+2 −0)
- `benchmarks/strsv/cuda/stride.strsv.c` — modified (+2 −0)
- `benchmarks/strsv/cuda/strsv.c` — modified (+1 −0)
- `benchmarks/strsv/cuda/trans.strsv.c` — modified (+2 −0)
- `benchmarks/strsv/cuda/uplo.strsv.c` — modified (+2 −0)
- `benchmarks/strsv/wgblas/diag.strsv.js` — modified (+3 −0)
- `benchmarks/strsv/wgblas/layout.strsv.js` — modified (+3 −0)
- `benchmarks/strsv/wgblas/lda.strsv.js` — modified (+3 −0)
- `benchmarks/strsv/wgblas/stride.strsv.js` — modified (+3 −0)
- `benchmarks/strsv/wgblas/strsv.js` — modified (+2 −0)
- `benchmarks/strsv/wgblas/trans.strsv.js` — modified (+3 −0)
- `benchmarks/strsv/wgblas/uplo.strsv.js` — modified (+3 −0)
- `benchmarks/utils/helpers.h` — modified (+60 −0)
- `benchmarks/utils/helpers.mjs` — modified (+93 −1)

</details>

#### fix: coderabbit nitpick comments

Fixed · [`c95c8b5e`](https://github.com/manit2004/wgblas/commit/c95c8b5e4feb38fde71401b133a0c6002842d446) · 2026-10-19

**Why:** CodeRabbit: test sizes of 70 left leading dimensions unaligned, so the vectorised paths weren't tested; use 72.

Areas: `tests/ssymm`, `tests/strmm`, `tests/strsv`

<details>
<summary>3 files changed, +14 −10</summary>

- `tests/ssymm/src/test.ssymm.js` — modified (+2 −1)
- `tests/strmm/src/test.strmm.js` — modified (+2 −1)
- `tests/strsv/src/test.strsv.js` — modified (+10 −8)

</details>

#### perf: level 3 speedup

Performance · [`80383f6f`](https://github.com/manit2004/wgblas/commit/80383f6f55bf3f7220f4939fcc13ee5469a38a3e) · 2026-10-18

**Why:** Speed up Level 3: vectorised loads for transposed A too, sgemmtr folded into the sgemm kernels with a triangle mask, and faster triangular-block kernels for strsm and strsv.

Areas: `src/shaders` (8), `src/sgemmtr` (2), `src/ssymm` (2), `src/ssyr2k` (2), `src/ssyrk` (2), `src/strmm` (2), `src/strsm` (2), `src/util` (2), and 13 more

<details>
<summary>35 files changed, +6614 −4274</summary>

- `assets/routines/routine_params.json` — modified (+3 −3)
- `src/sgemm/sgemm.mjs` — modified (+6 −1)
- `src/sgemmtr/sgemmtr.d.mts` — modified (+3 −2)
- `src/sgemmtr/sgemmtr.mjs` — modified (+20 −3)
- `src/shaders/index.mjs` — modified (+10 −11)
- `src/shaders/sgemm_large.wgsl` — modified (+83 −28)
- `src/shaders/sgemm_small.wgsl` — modified (+81 −27)
- `src/shaders/sgemmtr_large.wgsl` — deleted (+0 −120)
- `src/shaders/sgemmtr_small.wgsl` — deleted (+0 −113)
- `src/shaders/strsm_small.wgsl` — added (+125 −0)
- `src/shaders/strsv_invert_block.wgsl` — modified (+174 −63)
- `src/shaders/strsv_step.wgsl` — modified (+95 −70)
- `src/ssymm/ssymm.d.mts` — modified (+1 −1)
- `src/ssymm/ssymm.mjs` — modified (+13 −0)
- `src/ssyr2k/ssyr2k.d.mts` — modified (+2 −2)
- `src/ssyr2k/ssyr2k.mjs` — modified (+25 −3)
- `src/ssyrk/ssyrk.d.mts` — modified (+1 −1)
- `src/ssyrk/ssyrk.mjs` — modified (+19 −3)
- `src/strmm/strmm.d.mts` — modified (+4 −3)
- `src/strmm/strmm.mjs` — modified (+19 −0)
- `src/strsm/strsm.d.mts` — modified (+6 −3)
- `src/strsm/strsm.mjs` — modified (+345 −390)
- `src/strsv/strsv.mjs` — modified (+191 −92)
- `src/util/buffer.mjs` — modified (+12 −3)
- `src/util/constants.mjs` — modified (+6 −4)
- `tests/sgemm/src/test.sgemm.js` — modified (+67 −1)
- `tests/sgemmtr/src/test.sgemmtr.js` — modified (+79 −0)
- `tests/ssymm/src/test.ssymm.js` — modified (+66 −0)
- `tests/ssyr2k/src/test.ssyr2k.js` — modified (+69 −0)
- `tests/ssyrk/src/test.ssyrk.js` — modified (+65 −0)
- `tests/strmm/src/test.strmm.js` — modified (+72 −0)
- `tests/strsm/src/test.strsm.js` — modified (+149 −0)
- `tests/strsv/src/test.strsv.js` — modified (+55 −0)
- `tests/utils/test.constants.js` — modified (+16 −2)
- `docs/` — 1 generated file: 1 modified (+4732 −3325)

</details>

#### perf(level 2): speed up in level 2 routines

Performance · [`acfd3c29`](https://github.com/manit2004/wgblas/commit/acfd3c2982bf682cefa6612d90846dfa517e84a0) · 2026-10-15

**Why:** Speed up Level 2: strided vectors are gathered into contiguous buffers first, and transposed sgemv splits each row across a workgroup and reduces the partial sums, instead of reading with poor coalescing.

Areas: `src/shaders` (15), `src/util` (3), `src/sgemv`, `src/sger`, `src/ssymv`, `src/ssyr`, `src/ssyr2`, `src/strmv`, and 7 more

<details>
<summary>31 files changed, +1407 −590</summary>

- `src/sgemv/sgemv.mjs` — modified (+110 −36)
- `src/sger/sger.mjs` — modified (+19 −9)
- `src/shaders/gather_strided.wgsl` — added (+27 −0)
- `src/shaders/index.mjs` — modified (+13 −10)
- `src/shaders/reduce_partials.wgsl` — added (+37 −0)
- `src/shaders/scatter_strided.wgsl` — added (+25 −0)
- `src/shaders/sgemv_t.wgsl` — modified (+45 −42)
- `src/shaders/sger.wgsl` — modified (+20 −14)
- `src/shaders/ssymv.wgsl` — modified (+100 −53)
- `src/shaders/ssyr.wgsl` — modified (+22 −15)
- `src/shaders/ssyr2.wgsl` — modified (+18 −15)
- `src/shaders/strmv.wgsl` — modified (+14 −56)
- `src/shaders/strmv_t.wgsl` — added (+90 −0)
- `src/shaders/strsv_apply_inverse.wgsl` — deleted (+0 −47)
- `src/shaders/strsv_invert_block.wgsl` — modified (+77 −73)
- `src/shaders/strsv_step.wgsl` — added (+127 −0)
- `src/shaders/strsv_update.wgsl` — deleted (+0 −75)
- `src/ssymv/ssymv.mjs` — modified (+75 −17)
- `src/ssyr/ssyr.mjs` — modified (+19 −9)
- `src/ssyr2/ssyr2.mjs` — modified (+32 −11)
- `src/strmv/strmv.mjs` — modified (+126 −29)
- `src/strsm/strsm.mjs` — modified (+1 −1)
- `src/strsv/strsv.mjs` — modified (+90 −78)
- `src/util/compute.mjs` — modified (+26 −0)
- `src/util/constants.mjs` — modified (+14 −0)
- `src/util/strided.mjs` — added (+43 −0)
- `tests/sgemv/src/test.sgemv.js` — modified (+58 −0)
- `tests/ssymv/src/test.ssymv.js` — modified (+50 −0)
- `tests/strmv/src/test.strmv.js` — modified (+52 −0)
- `tests/strsv/src/test.strsv.js` — modified (+54 −0)
- `tests/utils/test.constants.js` — modified (+23 −0)

</details>

#### fix: npm audit done

Fixed · [`85064d9a`](https://github.com/manit2004/wgblas/commit/85064d9a31ef31647be3ef1c234c841eee001c01) · 2026-10-11

**Why:** Run npm audit fix on the lockfile.

Areas: `package-lock.json`

<details>
<summary>1 file changed, +3 −3</summary>

- `package-lock.json` — modified (+3 −3)

</details>

#### feat(dgemm): core, tests, benchmarks, examples added

Added · [`29269629`](https://github.com/manit2004/wgblas/commit/2926962903c8db9f5c3c98daeebfd3b85ab17e39) · 2026-10-11

**Why:** Add dgemm (double-precision matrix product), with tests, examples and benchmarks.

Areas: `assets` (72), `benchmarks/dgemm` (14), `benchmarks/results` (13), `tests/dgemm` (5), `src/shaders` (4), `examples/dgemm` (3), `src/dgemm` (2), `benchmarks/bench-result`, and 8 more

<details>
<summary>122 files changed, +9269 −3</summary>

- `benchmarks/dgemm/cuda/Makefile` — added (+28 −0)
- `benchmarks/dgemm/cuda/alpha.dgemm.c` — added (+126 −0)
- `benchmarks/dgemm/cuda/beta.dgemm.c` — added (+126 −0)
- `benchmarks/dgemm/cuda/dgemm.c` — added (+116 −0)
- `benchmarks/dgemm/cuda/ldb.dgemm.c` — added (+141 −0)
- `benchmarks/dgemm/cuda/ldc.dgemm.c` — added (+129 −0)
- `benchmarks/dgemm/cuda/trans.dgemm.c` — added (+141 −0)
- `benchmarks/dgemm/wgblas/alpha.dgemm.js` — added (+142 −0)
- `benchmarks/dgemm/wgblas/beta.dgemm.js` — added (+142 −0)
- `benchmarks/dgemm/wgblas/dgemm.js` — added (+140 −0)
- `benchmarks/dgemm/wgblas/layout.dgemm.js` — added (+124 −0)
- `benchmarks/dgemm/wgblas/ldb.dgemm.js` — added (+155 −0)
- `benchmarks/dgemm/wgblas/ldc.dgemm.js` — added (+141 −0)
- `benchmarks/dgemm/wgblas/trans.dgemm.js` — added (+152 −0)
- `examples/dgemm/dgemm.js` — added (+39 −0)
- `examples/dgemm/gpu.dgemm.js` — added (+45 −0)
- `examples/dgemm/web/dgemm.html` — added (+44 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+42 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dgemm/dgemm.d.mts` — added (+105 −0)
- `src/dgemm/dgemm.mjs` — added (+335 −0)
- `src/shaders/dgemm_large.wgsl` — added (+245 −0)
- `src/shaders/dgemm_small.wgsl` — added (+255 −0)
- `src/shaders/f64/utils/add.wgsl` — modified (+2 −1)
- `src/shaders/index.mjs` — modified (+10 −0)
- `tests/dgemm/edge-cases-column-major.json` — added (+72 −0)
- `tests/dgemm/edge-cases.json` — added (+92 −0)
- `tests/dgemm/helpers.js` — added (+61 −0)
- `tests/dgemm/src/gpustorage.dgemm.js` — added (+207 −0)
- `tests/dgemm/src/test.dgemm.js` — added (+336 −0)
- `tests/helpers/stdlib.js` — modified (+9 −0)
- `tests/utils/test.constants.js` — modified (+2 −2)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 72 generated files: 72 added (+2980 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+730 −0)
- `benchmarks/results/` — 13 generated files: 13 added (+1844 −0)

</details>

## [2.3.0] — 2026-10-04

21 commits, 2026-09-20 to 2026-10-04 (13 Added, 1 Changed, 2 Fixed, 2 Documentation, 3 Build & CI).

#### 2.3.0

Build & CI · [`bce1c4ef`](https://github.com/manit2004/wgblas/commit/bce1c4ef0ce831eebe2fa61d8b0a87772665b38a) · 2026-10-04

**Why:** Release 2.3.0: double-precision Level 2.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### docs: regenerate docs

Documentation · [`5dba01be`](https://github.com/manit2004/wgblas/commit/5dba01be215f13da90340e62f83e20c1419f4a94) · 2026-10-04

**Why:** Rebuild the docs.

Areas: `docs` (163)

<details>
<summary>163 files changed, +272 −272</summary>

- `docs/` — 163 generated files: 163 modified (+272 −272)

</details>

#### docs: regenerate docs

Documentation · [`3414238e`](https://github.com/manit2004/wgblas/commit/3414238e2e40fad7f1224653d0935619d9345f97) · 2026-10-03

**Why:** Rebuild the docs.

Areas: `docs` (1212)

<details>
<summary>1212 files changed, +44697 −28116</summary>

- `docs/` — 1212 generated files: 1043 modified, 169 added (+44697 −28116)

</details>

#### feat(dtrsv): benchmark svg added

Added · [`29ff2574`](https://github.com/manit2004/wgblas/commit/29ff2574dbb9644bda05dddcb62951fcd1661c2f) · 2026-10-03

**Why:** Add dtrsv's benchmark charts.

Areas: `assets` (46), `benchmarks/bench-result`

<details>
<summary>47 files changed, +2759 −0</summary>

- `assets/benchmarks/` — 46 generated files: 46 added (+2222 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+537 −0)

</details>

#### feat(dtrsv): benchmarks results added

Added · [`a037e694`](https://github.com/manit2004/wgblas/commit/a037e69475722f6a1bc0ec5b0c6709fb681bca5b) · 2026-10-03

**Why:** Add dtrsv's benchmark results.

Areas: `benchmarks/results` (7)

<details>
<summary>7 files changed, +362 −362</summary>

- `benchmarks/results/` — 7 generated files: 7 modified (+362 −362)

</details>

#### feat(dtrsv): core, examples, test and benchmarks added

Added · [`c31da0fe`](https://github.com/manit2004/wgblas/commit/c31da0fe041c12f7e3f8b629872e72aba078139e) · 2026-10-03

**Why:** Add dtrsv (double-precision triangular solve), with tests, examples and benchmarks.

Areas: `benchmarks/dtrsv` (14), `benchmarks/results` (13), `tests/dtrsv` (5), `src/shaders` (4), `examples/dtrsv` (3), `src/dtrsv` (2), `tests/helpers` (2), `index.d.mts`, and 5 more

<details>
<summary>49 files changed, +4451 −2</summary>

- `benchmarks/dtrsv/cuda/Makefile` — added (+28 −0)
- `benchmarks/dtrsv/cuda/diag.dtrsv.c` — added (+133 −0)
- `benchmarks/dtrsv/cuda/dtrsv.c` — added (+95 −0)
- `benchmarks/dtrsv/cuda/lda.dtrsv.c` — added (+131 −0)
- `benchmarks/dtrsv/cuda/stride.dtrsv.c` — added (+134 −0)
- `benchmarks/dtrsv/cuda/trans.dtrsv.c` — added (+131 −0)
- `benchmarks/dtrsv/cuda/uplo.dtrsv.c` — added (+132 −0)
- `benchmarks/dtrsv/wgblas/diag.dtrsv.js` — added (+117 −0)
- `benchmarks/dtrsv/wgblas/dtrsv.js` — added (+137 −0)
- `benchmarks/dtrsv/wgblas/layout.dtrsv.js` — added (+115 −0)
- `benchmarks/dtrsv/wgblas/lda.dtrsv.js` — added (+115 −0)
- `benchmarks/dtrsv/wgblas/stride.dtrsv.js` — added (+119 −0)
- `benchmarks/dtrsv/wgblas/trans.dtrsv.js` — added (+116 −0)
- `benchmarks/dtrsv/wgblas/uplo.dtrsv.js` — added (+115 −0)
- `examples/dtrsv/dtrsv.js` — added (+30 −0)
- `examples/dtrsv/gpu.dtrsv.js` — added (+35 −0)
- `examples/dtrsv/web/dtrsv.html` — added (+38 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+42 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dtrsv/dtrsv.d.mts` — added (+79 −0)
- `src/dtrsv/dtrsv.mjs` — added (+331 −0)
- `src/shaders/dtrsv_apply_inverse.wgsl` — added (+60 −0)
- `src/shaders/dtrsv_invert_block.wgsl` — added (+148 −0)
- `src/shaders/dtrsv_update.wgsl` — added (+111 −0)
- `src/shaders/index.mjs` — modified (+13 −0)
- `tests/dtrsv/edge-cases-column-major.json` — added (+58 −0)
- `tests/dtrsv/edge-cases.json` — added (+50 −0)
- `tests/dtrsv/helpers.js` — added (+50 −0)
- `tests/dtrsv/src/gpustorage.dtrsv.js` — added (+139 −0)
- `tests/dtrsv/src/test.dtrsv.js` — added (+210 −0)
- `tests/helpers/fixtures.js` — modified (+4 −2)
- `tests/helpers/stdlib.js` — modified (+8 −0)
- `tsconfig.json` — modified (+1 −0)
- `benchmarks/results/` — 13 generated files: 13 added (+1416 −0)

</details>

#### feat(dtrmv): core, tests, examples and benchmarks added

Added · [`69f8378a`](https://github.com/manit2004/wgblas/commit/69f8378aaa45fc538ed50ce7a09d0f0d3d2d2bf8) · 2026-10-03

**Why:** Add dtrmv (double-precision triangular matrix-vector product), with tests, examples and benchmarks.

Areas: `assets` (62), `benchmarks/dtrmv` (14), `benchmarks/results` (13), `tests/dtrmv` (5), `examples/dtrmv` (3), `src/dtrmv` (2), `src/shaders` (2), `tests/helpers` (2), and 7 more

<details>
<summary>110 files changed, +8377 −3</summary>

- `benchmarks/dtrmv/cuda/Makefile` — added (+28 −0)
- `benchmarks/dtrmv/cuda/diag.dtrmv.c` — added (+130 −0)
- `benchmarks/dtrmv/cuda/dtrmv.c` — added (+88 −0)
- `benchmarks/dtrmv/cuda/lda.dtrmv.c` — added (+125 −0)
- `benchmarks/dtrmv/cuda/stride.dtrmv.c` — added (+128 −0)
- `benchmarks/dtrmv/cuda/trans.dtrmv.c` — added (+112 −0)
- `benchmarks/dtrmv/cuda/uplo.dtrmv.c` — added (+124 −0)
- `benchmarks/dtrmv/wgblas/diag.dtrmv.js` — added (+123 −0)
- `benchmarks/dtrmv/wgblas/dtrmv.js` — added (+98 −0)
- `benchmarks/dtrmv/wgblas/layout.dtrmv.js` — added (+121 −0)
- `benchmarks/dtrmv/wgblas/lda.dtrmv.js` — added (+122 −0)
- `benchmarks/dtrmv/wgblas/stride.dtrmv.js` — added (+120 −0)
- `benchmarks/dtrmv/wgblas/trans.dtrmv.js` — added (+117 −0)
- `benchmarks/dtrmv/wgblas/uplo.dtrmv.js` — added (+114 −0)
- `examples/dtrmv/dtrmv.js` — added (+32 −0)
- `examples/dtrmv/gpu.dtrmv.js` — added (+39 −0)
- `examples/dtrmv/web/dtrmv.html` — added (+39 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+42 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dtrmv/dtrmv.d.mts` — added (+84 −0)
- `src/dtrmv/dtrmv.mjs` — added (+219 −0)
- `src/shaders/dtrmv.wgsl` — added (+111 −0)
- `src/shaders/index.mjs` — modified (+8 −0)
- `tests/dtrmv/edge-cases-column-major.json` — added (+74 −0)
- `tests/dtrmv/edge-cases.json` — added (+65 −0)
- `tests/dtrmv/helpers.js` — added (+52 −0)
- `tests/dtrmv/src/gpustorage.dtrmv.js` — added (+145 −0)
- `tests/dtrmv/src/test.dtrmv.js` — added (+204 −0)
- `tests/helpers/fixtures.js` — modified (+4 −3)
- `tests/helpers/stdlib.js` — modified (+21 −0)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 62 generated files: 62 added (+2970 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+709 −0)
- `benchmarks/results/` — 13 generated files: 13 added (+1998 −0)

</details>

#### feat(dsymv): core, tests, examples, benchmakrs added

Added · [`3a2bbecd`](https://github.com/manit2004/wgblas/commit/3a2bbecdb20dc468f6d0aba38208bcdaa4bf06b3) · 2026-10-03

**Why:** Add dsymv (double-precision symmetric matrix-vector product), with tests, examples and benchmarks.

Areas: `assets` (52), `benchmarks/dsymv` (14), `benchmarks/results` (13), `tests/dsymv` (5), `examples/dsymv` (3), `src/dsymv` (2), `src/shaders` (2), `benchmarks/bench-result`, and 7 more

<details>
<summary>99 files changed, +7428 −0</summary>

- `benchmarks/dsymv/cuda/Makefile` — added (+28 −0)
- `benchmarks/dsymv/cuda/alpha.dsymv.c` — added (+145 −0)
- `benchmarks/dsymv/cuda/beta.dsymv.c` — added (+138 −0)
- `benchmarks/dsymv/cuda/dsymv.c` — added (+99 −0)
- `benchmarks/dsymv/cuda/lda.dsymv.c` — added (+119 −0)
- `benchmarks/dsymv/cuda/stride.dsymv.c` — added (+138 −0)
- `benchmarks/dsymv/cuda/uplo.dsymv.c` — added (+136 −0)
- `benchmarks/dsymv/wgblas/alpha.dsymv.js` — added (+123 −0)
- `benchmarks/dsymv/wgblas/beta.dsymv.js` — added (+119 −0)
- `benchmarks/dsymv/wgblas/dsymv.js` — added (+87 −0)
- `benchmarks/dsymv/wgblas/layout.dsymv.js` — added (+111 −0)
- `benchmarks/dsymv/wgblas/lda.dsymv.js` — added (+109 −0)
- `benchmarks/dsymv/wgblas/stride.dsymv.js` — added (+119 −0)
- `benchmarks/dsymv/wgblas/uplo.dsymv.js` — added (+117 −0)
- `examples/dsymv/dsymv.js` — added (+22 −0)
- `examples/dsymv/gpu.dsymv.js` — added (+28 −0)
- `examples/dsymv/web/dsymv.html` — added (+39 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+39 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dsymv/dsymv.d.mts` — added (+84 −0)
- `src/dsymv/dsymv.mjs` — added (+227 −0)
- `src/shaders/dsymv.wgsl` — added (+125 −0)
- `src/shaders/index.mjs` — modified (+8 −0)
- `tests/dsymv/edge-cases-column-major.json` — added (+66 −0)
- `tests/dsymv/edge-cases.json` — added (+58 −0)
- `tests/dsymv/helpers.js` — added (+38 −0)
- `tests/dsymv/src/gpustorage.dsymv.js` — added (+145 −0)
- `tests/dsymv/src/test.dsymv.js` — added (+207 −0)
- `tests/helpers/stdlib.js` — modified (+5 −0)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 52 generated files: 52 added (+2528 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+603 −0)
- `benchmarks/results/` — 13 generated files: 13 added (+1607 −0)

</details>

#### feat(README.md): docs added to README.md

Added · [`e9febbf0`](https://github.com/manit2004/wgblas/commit/e9febbf0217d852344ea94feb60f0e87c10a4921) · 2026-10-01

**Why:** Add a docs badge to the README.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

#### feat(docs): made the site google rankable

Added · [`e28a661f`](https://github.com/manit2004/wgblas/commit/e28a661f3ba1b6e1414e42aa30938bcf4b38e8d2) · 2026-10-01

**Why:** The docs site wasn't indexed by Google; add a sitemap, robots.txt and Search Console verification.

Areas: `docs` (1197), `assets`, `package.json`, `scripts`

<details>
<summary>1200 files changed, +48409 −24880</summary>

- `assets/docs/google53e32ad8e8c1b544.html` — added (+1 −0)
- `package.json` — modified (+1 −1)
- `scripts/gen-sitemap.mjs` — added (+55 −0)
- `docs/` — 1197 generated files: 954 modified, 243 added (+48352 −24879)

</details>

#### feat(dgemv): npm audit fix and benchmark comparision added

Added · [`5f76b250`](https://github.com/manit2004/wgblas/commit/5f76b250416df56e566bfd482926f0aebaa0b6c6) · 2026-09-30

**Why:** Add dgemv's cuBLAS comparison and run npm audit fix.

Areas: `assets` (88), `benchmarks/bench-result`, `package-lock.json`

<details>
<summary>90 files changed, +5308 −9</summary>

- `package-lock.json` — modified (+9 −9)
- `assets/benchmarks/` — 88 generated files: 88 added (+4310 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+989 −0)

</details>

#### feat(dgemv): core, tests, examples, benchmarks added

Added · [`1edffbf4`](https://github.com/manit2004/wgblas/commit/1edffbf49c74a87af9110df6d1fe65bc61f83609) · 2026-09-30

**Why:** Add dgemv (double-precision matrix-vector product), with tests, examples and benchmarks.

Areas: `benchmarks/dgemv` (14), `benchmarks/results` (13), `tests/dgemv` (5), `examples/dgemv` (3), `src/shaders` (3), `src/dgemv` (2), `index.d.mts`, `index.mjs`, and 5 more

<details>
<summary>47 files changed, +5969 −0</summary>

- `benchmarks/dgemv/cuda/Makefile` — added (+28 −0)
- `benchmarks/dgemv/cuda/alpha.dgemv.c` — added (+141 −0)
- `benchmarks/dgemv/cuda/beta.dgemv.c` — added (+138 −0)
- `benchmarks/dgemv/cuda/dgemv.c` — added (+111 −0)
- `benchmarks/dgemv/cuda/lda.dgemv.c` — added (+136 −0)
- `benchmarks/dgemv/cuda/stride.dgemv.c` — added (+132 −0)
- `benchmarks/dgemv/cuda/trans.dgemv.c` — added (+141 −0)
- `benchmarks/dgemv/wgblas/alpha.dgemv.js` — added (+126 −0)
- `benchmarks/dgemv/wgblas/beta.dgemv.js` — added (+124 −0)
- `benchmarks/dgemv/wgblas/dgemv.js` — added (+103 −0)
- `benchmarks/dgemv/wgblas/layout.dgemv.js` — added (+118 −0)
- `benchmarks/dgemv/wgblas/lda.dgemv.js` — added (+121 −0)
- `benchmarks/dgemv/wgblas/stride.dgemv.js` — added (+128 −0)
- `benchmarks/dgemv/wgblas/trans.dgemv.js` — added (+130 −0)
- `examples/dgemv/dgemv.js` — added (+34 −0)
- `examples/dgemv/gpu.dgemv.js` — added (+57 −0)
- `examples/dgemv/web/dgemv.html` — added (+37 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+91 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dgemv/dgemv.d.mts` — added (+92 −0)
- `src/dgemv/dgemv.mjs` — added (+247 −0)
- `src/shaders/dgemv_n.wgsl` — added (+112 −0)
- `src/shaders/dgemv_t.wgsl` — added (+102 −0)
- `src/shaders/index.mjs` — modified (+10 −0)
- `tests/dgemv/edge-cases-column-major.json` — added (+58 −0)
- `tests/dgemv/edge-cases.json` — added (+51 −0)
- `tests/dgemv/helpers.js` — added (+45 −0)
- `tests/dgemv/src/gpustorage.dgemv.js` — added (+149 −0)
- `tests/dgemv/src/test.dgemv.js` — added (+236 −0)
- `tests/helpers/stdlib.js` — modified (+6 −0)
- `tsconfig.json` — modified (+1 −0)
- `benchmarks/results/` — 13 generated files: 13 added (+2954 −0)

</details>

#### refactor(ci.yml): ci yml refactored and tests ran on pull request

Changed · [`ecda2650`](https://github.com/manit2004/wgblas/commit/ecda2650a92c7e44052e4ae82f65bd86efbf14d2) · 2026-09-29

**Why:** Restructure CI into separate type-check, lint and test jobs, and run the GPU tests on pull requests instead of on every push.

Areas: `.github` (2)

<details>
<summary>2 files changed, +44 −2</summary>

- `.github/workflows/ci.yml` — modified (+43 −1)
- `.github/workflows/test-gpu.yml` — modified (+1 −1)

</details>

#### fix: exclude npmjs.com

Fixed · [`8a0e3220`](https://github.com/manit2004/wgblas/commit/8a0e3220428dbfd28bb35398c441873b2db46ff9) · 2026-09-29

**Why:** npmjs.com blocks automated requests, so CI's link checker failed on it; exclude it.

Areas: `.github`

<details>
<summary>1 file changed, +1 −1</summary>

- `.github/workflows/ci.yml` — modified (+1 −1)

</details>

#### fix: lychee link error fixed for npmjs

Fixed · [`6d5fede5`](https://github.com/manit2004/wgblas/commit/6d5fede51306270987a92ed4dcd6d0246bad1577) · 2026-09-29

**Why:** npmjs.org links redirect and failed CI's link check; point the badges at npmjs.com.

Areas: `README.md`, `docs`

<details>
<summary>2 files changed, +5 −5</summary>

- `README.md` — modified (+3 −3)
- `docs/` — 1 generated file: 1 modified (+2 −2)

</details>

#### feat(dsyr2): core, tests, examples, benchmarks added

Added · [`39bf0f72`](https://github.com/manit2004/wgblas/commit/39bf0f721d8596f69396b6b8e1fa9bb11cd44721) · 2026-09-29

**Why:** Add dsyr2 (double-precision symmetric rank-2 update), with tests, examples and benchmarks.

Areas: `assets` (48), `benchmarks/dsyr2` (12), `benchmarks/results` (11), `tests/dsyr2` (5), `examples/dsyr2` (3), `src/dsyr2` (2), `src/shaders` (2), `benchmarks/bench-result`, and 7 more

<details>
<summary>91 files changed, +6639 −0</summary>

- `benchmarks/dsyr2/cuda/Makefile` — added (+25 −0)
- `benchmarks/dsyr2/cuda/alpha.dsyr2.c` — added (+139 −0)
- `benchmarks/dsyr2/cuda/dsyr2.c` — added (+95 −0)
- `benchmarks/dsyr2/cuda/lda.dsyr2.c` — added (+116 −0)
- `benchmarks/dsyr2/cuda/stride.dsyr2.c` — added (+137 −0)
- `benchmarks/dsyr2/cuda/uplo.dsyr2.c` — added (+115 −0)
- `benchmarks/dsyr2/wgblas/alpha.dsyr2.js` — added (+116 −0)
- `benchmarks/dsyr2/wgblas/dsyr2.js` — added (+85 −0)
- `benchmarks/dsyr2/wgblas/layout.dsyr2.js` — added (+97 −0)
- `benchmarks/dsyr2/wgblas/lda.dsyr2.js` — added (+105 −0)
- `benchmarks/dsyr2/wgblas/stride.dsyr2.js` — added (+117 −0)
- `benchmarks/dsyr2/wgblas/uplo.dsyr2.js` — added (+94 −0)
- `examples/dsyr2/dsyr2.js` — added (+21 −0)
- `examples/dsyr2/gpu.dsyr2.js` — added (+28 −0)
- `examples/dsyr2/web/dsyr2.html` — added (+37 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+50 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dsyr2/dsyr2.d.mts` — added (+81 −0)
- `src/dsyr2/dsyr2.mjs` — added (+214 −0)
- `src/shaders/dsyr2.wgsl` — added (+95 −0)
- `src/shaders/index.mjs` — modified (+8 −0)
- `tests/dsyr2/edge-cases-column-major.json` — added (+50 −0)
- `tests/dsyr2/edge-cases.json` — added (+44 −0)
- `tests/dsyr2/helpers.js` — added (+31 −0)
- `tests/dsyr2/src/gpustorage.dsyr2.js` — added (+135 −0)
- `tests/dsyr2/src/test.dsyr2.js` — added (+198 −0)
- `tests/helpers/stdlib.js` — modified (+6 −0)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 48 generated files: 48 added (+2374 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+550 −0)
- `benchmarks/results/` — 11 generated files: 11 added (+1465 −0)

</details>

#### feat(dsyr): dsyr core, tests, examples, benchmarks added

Added · [`ede8785b`](https://github.com/manit2004/wgblas/commit/ede8785b26e247f983e30d6d8df61806650135a0) · 2026-09-29

**Why:** Add dsyr (double-precision symmetric rank-1 update), with tests, examples and benchmarks.

Areas: `assets` (48), `benchmarks/dsyr` (12), `benchmarks/results` (11), `tests/dsyr` (5), `examples/dsyr` (3), `src/dsyr` (2), `src/shaders` (2), `benchmarks/bench-result`, and 7 more

<details>
<summary>91 files changed, +6367 −0</summary>

- `benchmarks/dsyr/cuda/Makefile` — added (+25 −0)
- `benchmarks/dsyr/cuda/alpha.dsyr.c` — added (+127 −0)
- `benchmarks/dsyr/cuda/dsyr.c` — added (+87 −0)
- `benchmarks/dsyr/cuda/lda.dsyr.c` — added (+109 −0)
- `benchmarks/dsyr/cuda/stride.dsyr.c` — added (+127 −0)
- `benchmarks/dsyr/cuda/uplo.dsyr.c` — added (+110 −0)
- `benchmarks/dsyr/wgblas/alpha.dsyr.js` — added (+100 −0)
- `benchmarks/dsyr/wgblas/dsyr.js` — added (+82 −0)
- `benchmarks/dsyr/wgblas/layout.dsyr.js` — added (+93 −0)
- `benchmarks/dsyr/wgblas/lda.dsyr.js` — added (+99 −0)
- `benchmarks/dsyr/wgblas/stride.dsyr.js` — added (+101 −0)
- `benchmarks/dsyr/wgblas/uplo.dsyr.js` — added (+91 −0)
- `examples/dsyr/dsyr.js` — added (+19 −0)
- `examples/dsyr/gpu.dsyr.js` — added (+24 −0)
- `examples/dsyr/web/dsyr.html` — added (+35 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+50 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dsyr/dsyr.d.mts` — added (+73 −0)
- `src/dsyr/dsyr.mjs` — added (+171 −0)
- `src/shaders/dsyr.wgsl` — added (+84 −0)
- `src/shaders/index.mjs` — modified (+8 −0)
- `tests/dsyr/edge-cases-column-major.json` — added (+44 −0)
- `tests/dsyr/edge-cases.json` — added (+38 −0)
- `tests/dsyr/helpers.js` — added (+25 −0)
- `tests/dsyr/src/gpustorage.dsyr.js` — added (+128 −0)
- `tests/dsyr/src/test.dsyr.js` — added (+161 −0)
- `tests/helpers/stdlib.js` — modified (+6 −0)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 48 generated files: 48 added (+2324 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+550 −0)
- `benchmarks/results/` — 11 generated files: 11 added (+1465 −0)

</details>

#### feat(dger): dger core, tests, docs, examples, benchmarks added

Added · [`0b79b095`](https://github.com/manit2004/wgblas/commit/0b79b095dc64144e62ab1869a5d4af014fc19493) · 2026-09-28

**Why:** Add dger (double-precision rank-1 update), with tests, examples, docs and benchmarks.

Areas: `assets` (44), `benchmarks/dger` (10), `benchmarks/results` (9), `tests/dger` (5), `examples/dger` (3), `tests/helpers` (3), `benchmarks/bench-result` (2), `src/dger` (2), and 8 more

<details>
<summary>87 files changed, +6120 −15</summary>

- `benchmarks/dger/cuda/Makefile` — added (+22 −0)
- `benchmarks/dger/cuda/alpha.dger.c` — added (+137 −0)
- `benchmarks/dger/cuda/dger.c` — added (+103 −0)
- `benchmarks/dger/cuda/lda.dger.c` — added (+142 −0)
- `benchmarks/dger/cuda/stride.dger.c` — added (+137 −0)
- `benchmarks/dger/wgblas/alpha.dger.js` — added (+104 −0)
- `benchmarks/dger/wgblas/dger.js` — added (+86 −0)
- `benchmarks/dger/wgblas/layout.dger.js` — added (+97 −0)
- `benchmarks/dger/wgblas/lda.dger.js` — added (+102 −0)
- `benchmarks/dger/wgblas/stride.dger.js` — added (+117 −0)
- `benchmarks/utils/helpers.mjs` — modified (+1 −1)
- `examples/dger/dger.js` — added (+22 −0)
- `examples/dger/gpu.dger.js` — added (+29 −0)
- `examples/dger/web/dger.html` — added (+36 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+81 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+3 −0)
- `src/dger/dger.d.mts` — added (+80 −0)
- `src/dger/dger.mjs` — added (+213 −0)
- `src/shaders/dger.wgsl` — added (+77 −0)
- `src/shaders/index.mjs` — modified (+8 −0)
- `tests/dger/edge-cases-column-major.json` — added (+50 −0)
- `tests/dger/edge-cases.json` — added (+44 −0)
- `tests/dger/helpers.js` — added (+17 −0)
- `tests/dger/src/gpustorage.dger.js` — added (+144 −0)
- `tests/dger/src/test.dger.js` — added (+215 −0)
- `tests/helpers/gpustorage.js` — modified (+2 −2)
- `tests/helpers/stdlib.js` — modified (+3 −0)
- `tests/helpers/validation.js` — modified (+47 −11)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 44 generated files: 44 added (+2084 −0)
- `benchmarks/bench-result/` — 2 generated files: 1 added, 1 modified (+500 −1)
- `benchmarks/results/` — 9 generated files: 9 added (+1409 −0)

</details>

#### feat(readme.md): codecov, typescript batch added

Added · [`da1bea9f`](https://github.com/manit2004/wgblas/commit/da1bea9fda5b0ff8a2aff40b3348353ad6f17fb1) · 2026-09-22

**Why:** Upload coverage to Codecov from the GPU test run, and add coverage and TypeScript badges to the README.

Areas: `.github`, `README.md`, `package.json`, `tests/kaggle`

<details>
<summary>4 files changed, +42 −10</summary>

- `.github/workflows/test-gpu.yml` — modified (+10 −0)
- `README.md` — modified (+2 −0)
- `package.json` — modified (+1 −1)
- `tests/kaggle/kernel.py` — modified (+29 −9)

</details>

#### chore: jscpd added

Build & CI · [`96ef5c7c`](https://github.com/manit2004/wgblas/commit/96ef5c7c42f75a61771801e19d8aded320c805cc) · 2026-09-20

**Why:** Re-add jscpd with an HTML report, to keep an eye on duplicated code.

Areas: `.gitignore`, `package-lock.json`, `package.json`

<details>
<summary>3 files changed, +145 −2</summary>

- `.gitignore` — modified (+4 −1)
- `package-lock.json` — modified (+139 −0)
- `package.json` — modified (+2 −1)

</details>

#### chore: esm build regenerated

Build & CI · [`e972164f`](https://github.com/manit2004/wgblas/commit/e972164f120b0cefbd19f359fc71bcac0371a717) · 2026-09-20

**Why:** Rebuild the ESM bundle.

Areas: `docs`

<details>
<summary>1 file changed, +203 −194</summary>

- `docs/` — 1 generated file: 1 modified (+203 −194)

</details>

## [2.2.1] — 2026-09-20

3 commits, 2026-09-17 to 2026-09-20 (1 Fixed, 1 Documentation, 1 Build & CI).

#### 2.2.1

Build & CI · [`d6f5d0a9`](https://github.com/manit2004/wgblas/commit/d6f5d0a9b37a77ad7c2dda84ae8855632bf5ff66) · 2026-09-20

**Why:** Release 2.2.1 with the Intel double-double fix.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### fix(ddmultiply.wgsl): same threshold for low power as high power with fixes in multiply.wgsl

Fixed · [`2120cfdc`](https://github.com/manit2004/wgblas/commit/2120cfdc32b142b64f28fa910208e19ca5e4cda2) · 2026-09-20

**Why:** Intel's Mesa driver re-fused the double-double multiply's error term into an FMA at every use, losing precision on the low-power GPU; work around it so both adapters meet the same tolerance.

Areas: `tests/daxpy` (2), `tests/dcopy` (2), `tests/ddot` (2), `tests/dnrm2` (2), `tests/drot` (2), `tests/drotm` (2), `tests/dscal` (2), `tests/dswap` (2), and 1 more

<details>
<summary>17 files changed, +69 −122</summary>

- `src/shaders/f64/utils/multiply.wgsl` — modified (+10 −1)
- `tests/daxpy/src/gpustorage.daxpy.js` — modified (+2 −6)
- `tests/daxpy/src/test.daxpy.js` — modified (+6 −7)
- `tests/dcopy/src/gpustorage.dcopy.js` — modified (+2 −6)
- `tests/dcopy/src/test.dcopy.js` — modified (+4 −10)
- `tests/ddot/src/gpustorage.ddot.js` — modified (+2 −10)
- `tests/ddot/src/test.ddot.js` — modified (+7 −10)
- `tests/dnrm2/src/gpustorage.dnrm2.js` — modified (+2 −6)
- `tests/dnrm2/src/test.dnrm2.js` — modified (+7 −10)
- `tests/drot/src/gpustorage.drot.js` — modified (+2 −6)
- `tests/drot/src/test.drot.js` — modified (+6 −9)
- `tests/drotm/src/gpustorage.drotm.js` — modified (+2 −6)
- `tests/drotm/src/test.drotm.js` — modified (+6 −9)
- `tests/dscal/src/gpustorage.dscal.js` — modified (+2 −6)
- `tests/dscal/src/test.dscal.js` — modified (+5 −8)
- `tests/dswap/src/gpustorage.dswap.js` — modified (+2 −6)
- `tests/dswap/src/test.dswap.js` — modified (+2 −6)

</details>

#### docs: regenerate docs

Documentation · [`2058e3ec`](https://github.com/manit2004/wgblas/commit/2058e3ec6fbcc679553267721362111d33c5b6f7) · 2026-09-17

**Why:** Rebuild the docs.

Areas: `docs` (522)

<details>
<summary>522 files changed, +19965 −10021</summary>

- `docs/` — 522 generated files: 416 modified, 106 added (+19965 −10021)

</details>

## [2.2.0] — 2026-09-17

54 commits, 2026-08-28 to 2026-09-17 (20 Added, 8 Performance, 23 Fixed, 2 Documentation, 1 Build & CI).

#### 2.2.0

Build & CI · [`3feafbb9`](https://github.com/manit2004/wgblas/commit/3feafbb9ebfa1fbf7bc0b82694e3af8c0bcfcb5e) · 2026-09-17

**Why:** Release 2.2.0: complex cscal and the double-precision Level 1 routines.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### fix: qlty issues fixed

Fixed · [`8ed9047a`](https://github.com/manit2004/wgblas/commit/8ed9047a18c7b5b339ef9643324d9815f6c9eb84) · 2026-09-16

**Why:** Fix issues reported by Qlty: restrict CI token permissions and credentials, and simplify the benchmark and test scripts.

Areas: `.github` (3), `.qlty` (2), `scripts` (2), `README.md`, `benchmarks/kaggle`, `tests/kaggle`, `tests/sgemv`, `tests/sger`, and 5 more

<details>
<summary>17 files changed, +302 −171</summary>

- `.github/workflows/bench.yml` — modified (+5 −0)
- `.github/workflows/ci.yml` — modified (+11 −4)
- `.github/workflows/test-gpu.yml` — modified (+7 −2)
- `.qlty/.gitignore` — added (+7 −0)
- `.qlty/qlty.toml` — added (+99 −0)
- `README.md` — modified (+2 −0)
- `benchmarks/kaggle/kernel.py` — modified (+22 −9)
- `scripts/gen-bench-tables.py` — modified (+96 −89)
- `scripts/roofline.py` — modified (+1 −1)
- `tests/kaggle/kernel.py` — modified (+29 −12)
- `tests/sgemv/src/test.sgemv.js` — modified (+5 −13)
- `tests/sger/src/test.sger.js` — modified (+4 −8)
- `tests/ssymv/src/test.ssymv.js` — modified (+3 −7)
- `tests/ssyr/src/test.ssyr.js` — modified (+2 −6)
- `tests/ssyr2/src/test.ssyr2.js` — modified (+3 −6)
- `tests/strmv/src/test.strmv.js` — modified (+3 −7)
- `tests/strsv/src/test.strsv.js` — modified (+3 −7)

</details>

#### feat(dnrm2): core, examples, tests and benchmarks implemented

Added · [`18d5467f`](https://github.com/manit2004/wgblas/commit/18d5467f3005248b9b8ef615a62d5b6eeadbb004) · 2026-09-15

**Why:** Add dnrm2 (double-precision Euclidean norm), with tests, examples and benchmarks.

Areas: `assets` (14), `src/shaders` (6), `benchmarks/dnrm2` (5), `benchmarks/results` (4), `tests/dnrm2` (4), `examples/dnrm2` (3), `src/dnrm2` (2), `benchmarks/bench-result`, and 7 more

<details>
<summary>46 files changed, +2672 −1</summary>

- `benchmarks/dnrm2/cuda/Makefile` — added (+16 −0)
- `benchmarks/dnrm2/cuda/dnrm2.c` — added (+77 −0)
- `benchmarks/dnrm2/cuda/stride.dnrm2.c` — added (+116 −0)
- `benchmarks/dnrm2/wgblas/dnrm2.js` — added (+59 −0)
- `benchmarks/dnrm2/wgblas/stride.dnrm2.js` — added (+78 −0)
- `examples/dnrm2/dnrm2.js` — added (+13 −0)
- `examples/dnrm2/gpu.dnrm2.js` — added (+23 −0)
- `examples/dnrm2/web/dnrm2.html` — added (+30 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+101 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+4 −1)
- `src/dnrm2/dnrm2.d.mts` — added (+50 −0)
- `src/dnrm2/dnrm2.mjs` — added (+189 −0)
- `src/shaders/dnrm2.wgsl` — added (+167 −0)
- `src/shaders/f64/utils/add.wgsl` — modified (+6 −0)
- `src/shaders/f64/utils/divide.wgsl` — added (+45 −0)
- `src/shaders/f64/utils/sqrt.wgsl` — added (+45 −0)
- `src/shaders/index.mjs` — modified (+16 −0)
- `src/shaders/reduction/scaledSumF64.wgsl` — added (+93 −0)
- `tests/dnrm2/edge-cases.json` — added (+52 −0)
- `tests/dnrm2/helpers.js` — added (+18 −0)
- `tests/dnrm2/src/gpustorage.dnrm2.js` — added (+83 −0)
- `tests/dnrm2/src/test.dnrm2.js` — added (+109 −0)
- `tests/helpers/stdlib.js` — modified (+3 −0)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 14 generated files: 14 added (+684 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+162 −0)
- `benchmarks/results/` — 4 generated files: 4 added (+425 −0)

</details>

#### feat(drotm): core, tests, examples and benchmarks added

Added · [`ed4565e5`](https://github.com/manit2004/wgblas/commit/ed4565e57a3f9adb8f8d6cafaee501478c836d06) · 2026-09-15

**Why:** Add drotm (double-precision modified rotation), with tests, examples and benchmarks.

Areas: `assets` (14), `benchmarks/drotm` (5), `benchmarks/results` (4), `tests/drotm` (4), `examples/drotm` (3), `tests/helpers` (3), `src/drotm` (2), `src/shaders` (2), and 8 more

<details>
<summary>46 files changed, +2549 −52</summary>

- `benchmarks/drotm/cuda/Makefile` — added (+16 −0)
- `benchmarks/drotm/cuda/drotm.c` — added (+87 −0)
- `benchmarks/drotm/cuda/stride.drotm.c` — added (+126 −0)
- `benchmarks/drotm/wgblas/drotm.js` — added (+76 −0)
- `benchmarks/drotm/wgblas/stride.drotm.js` — added (+91 −0)
- `examples/drotm/drotm.js` — added (+23 −0)
- `examples/drotm/gpu.drotm.js` — added (+32 −0)
- `examples/drotm/web/drotm.html` — added (+40 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+41 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+4 −1)
- `src/drotm/drotm.d.mts` — added (+67 −0)
- `src/drotm/drotm.mjs` — added (+171 −0)
- `src/shaders/drotm.wgsl` — added (+99 −0)
- `src/shaders/index.mjs` — modified (+8 −0)
- `tests/drotm/edge-cases.json` — added (+56 −0)
- `tests/drotm/helpers.js` — added (+48 −0)
- `tests/drotm/src/gpustorage.drotm.js` — added (+92 −0)
- `tests/drotm/src/test.drotm.js` — added (+130 −0)
- `tests/helpers/fixtures.js` — modified (+34 −0)
- `tests/helpers/stdlib.js` — modified (+3 −0)
- `tests/helpers/validation.js` — modified (+26 −13)
- `tests/srotm/src/gpustorage.srotm.js` — modified (+2 −19)
- `tests/srotm/src/test.srotm.js` — modified (+2 −19)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 14 generated files: 14 added (+686 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+162 −0)
- `benchmarks/results/` — 4 generated files: 4 added (+419 −0)

</details>

#### feat(drot): core, benchmarks, tests and examples added

Added · [`08750e30`](https://github.com/manit2004/wgblas/commit/08750e30f516214c996b34c9e82e1f192247f959) · 2026-09-14

**Why:** Add drot (double-precision plane rotation), with tests, examples and benchmarks.

Areas: `assets` (34), `benchmarks/drot` (9), `benchmarks/results` (8), `tests/drot` (4), `examples/drot` (3), `src/drot` (2), `src/shaders` (2), `benchmarks/bench-result`, and 7 more

<details>
<summary>70 files changed, +4099 −1</summary>

- `benchmarks/drot/cuda/Makefile` — added (+22 −0)
- `benchmarks/drot/cuda/cosine.drot.c` — added (+123 −0)
- `benchmarks/drot/cuda/drot.c` — added (+88 −0)
- `benchmarks/drot/cuda/sine.drot.c` — added (+123 −0)
- `benchmarks/drot/cuda/stride.drot.c` — added (+127 −0)
- `benchmarks/drot/wgblas/cosine.drot.js` — added (+86 −0)
- `benchmarks/drot/wgblas/drot.js` — added (+76 −0)
- `benchmarks/drot/wgblas/sine.drot.js` — added (+83 −0)
- `benchmarks/drot/wgblas/stride.drot.js` — added (+93 −0)
- `examples/drot/drot.js` — added (+22 −0)
- `examples/drot/gpu.drot.js` — added (+32 −0)
- `examples/drot/web/drot.html` — added (+39 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+41 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+4 −1)
- `src/drot/drot.d.mts` — added (+67 −0)
- `src/drot/drot.mjs` — added (+170 −0)
- `src/shaders/drot.wgsl` — added (+81 −0)
- `src/shaders/index.mjs` — modified (+8 −0)
- `tests/drot/edge-cases.json` — added (+52 −0)
- `tests/drot/helpers.js` — added (+23 −0)
- `tests/drot/src/gpustorage.drot.js` — added (+106 −0)
- `tests/drot/src/test.drot.js` — added (+125 −0)
- `tests/helpers/stdlib.js` — modified (+3 −0)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 34 generated files: 34 added (+1330 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+340 −0)
- `benchmarks/results/` — 8 generated files: 8 added (+827 −0)

</details>

#### feat(dswap): core, tests, examples, benchmarks added

Added · [`ebc2cf9d`](https://github.com/manit2004/wgblas/commit/ebc2cf9ddc5cf52bf420552db2712823bebcc76f) · 2026-09-14

**Why:** Add dswap (double-precision swap), with tests, examples and benchmarks.

Areas: `assets` (14), `benchmarks/dswap` (5), `benchmarks/results` (4), `tests/dswap` (4), `examples/dswap` (3), `src/dswap` (2), `src/shaders` (2), `benchmarks/bench-result`, and 7 more

<details>
<summary>42 files changed, +2318 −1</summary>

- `benchmarks/dswap/cuda/Makefile` — added (+16 −0)
- `benchmarks/dswap/cuda/dswap.c` — added (+83 −0)
- `benchmarks/dswap/cuda/stride.dswap.c` — added (+122 −0)
- `benchmarks/dswap/wgblas/dswap.js` — added (+63 −0)
- `benchmarks/dswap/wgblas/stride.dswap.js` — added (+80 −0)
- `examples/dswap/dswap.js` — added (+15 −0)
- `examples/dswap/gpu.dswap.js` — added (+30 −0)
- `examples/dswap/web/dswap.html` — added (+35 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+40 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+4 −1)
- `src/dswap/dswap.d.mts` — added (+57 −0)
- `src/dswap/dswap.mjs` — added (+155 −0)
- `src/shaders/dswap.wgsl` — added (+38 −0)
- `src/shaders/index.mjs` — modified (+3 −0)
- `tests/dswap/edge-cases.json` — added (+50 −0)
- `tests/dswap/helpers.js` — added (+28 −0)
- `tests/dswap/src/gpustorage.dswap.js` — added (+104 −0)
- `tests/dswap/src/test.dswap.js` — added (+121 −0)
- `tests/helpers/stdlib.js` — modified (+3 −0)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 14 generated files: 14 added (+682 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+162 −0)
- `benchmarks/results/` — 4 generated files: 4 added (+419 −0)

</details>

#### feat(dcopy): core, tests, benchmarks, examples added

Added · [`26569d10`](https://github.com/manit2004/wgblas/commit/26569d104859eadceeda30213282c6557dda31f8) · 2026-09-14

**Why:** Add dcopy (double-precision copy), with tests, examples and benchmarks.

Areas: `assets` (14), `benchmarks/dcopy` (5), `benchmarks/results` (4), `tests/dcopy` (4), `examples/dcopy` (3), `src/dcopy` (2), `src/shaders` (2), `benchmarks/bench-result`, and 7 more

<details>
<summary>42 files changed, +2241 −2</summary>

- `benchmarks/dcopy/cuda/Makefile` — added (+16 −0)
- `benchmarks/dcopy/cuda/dcopy.c` — added (+83 −0)
- `benchmarks/dcopy/cuda/stride.dcopy.c` — added (+122 −0)
- `benchmarks/dcopy/wgblas/dcopy.js` — added (+62 −0)
- `benchmarks/dcopy/wgblas/stride.dcopy.js` — added (+80 −0)
- `examples/dcopy/dcopy.js` — added (+14 −0)
- `examples/dcopy/gpu.dcopy.js` — added (+28 −0)
- `examples/dcopy/web/dcopy.html` — added (+34 −0)
- `index.d.mts` — modified (+5 −1)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+1 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+4 −1)
- `src/dcopy/dcopy.d.mts` — added (+52 −0)
- `src/dcopy/dcopy.mjs` — added (+140 −0)
- `src/shaders/dcopy.wgsl` — added (+34 −0)
- `src/shaders/index.mjs` — modified (+3 −0)
- `tests/dcopy/edge-cases.json` — added (+50 −0)
- `tests/dcopy/helpers.js` — added (+20 −0)
- `tests/dcopy/src/gpustorage.dcopy.js` — added (+101 −0)
- `tests/dcopy/src/test.dcopy.js` — added (+121 −0)
- `tests/helpers/stdlib.js` — modified (+3 −0)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 14 generated files: 14 added (+680 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+162 −0)
- `benchmarks/results/` — 4 generated files: 4 added (+419 −0)

</details>

#### fix: save results c variants merged

Fixed · [`26982f76`](https://github.com/manit2004/wgblas/commit/26982f76ff0e755ba762a53724e8bc79b2b650f4) · 2026-09-13

**Why:** Each CUDA benchmark had its own copy of the JSON-writing code; use the shared helper.

Areas: `benchmarks/sgemm` (3), `benchmarks/sgemv` (3), `benchmarks/ssyr2k` (2), `benchmarks/ssyrk` (2), `benchmarks/strmv` (2), `benchmarks/sger`, `benchmarks/ssymm`, `benchmarks/ssymv`, and 3 more

<details>
<summary>18 files changed, +210 −725</summary>

- `benchmarks/sgemm/cuda/ldb.sgemm.c` — modified (+7 −27)
- `benchmarks/sgemm/cuda/sgemm.c` — modified (+8 −26)
- `benchmarks/sgemm/cuda/trans.sgemm.c` — modified (+7 −27)
- `benchmarks/sgemv/cuda/sgemv.c` — modified (+5 −25)
- `benchmarks/sgemv/cuda/stride.sgemv.c` — modified (+6 −24)
- `benchmarks/sgemv/cuda/trans.sgemv.c` — modified (+6 −24)
- `benchmarks/sger/cuda/sger.c` — modified (+5 −24)
- `benchmarks/ssymm/cuda/ssymm.c` — modified (+5 −25)
- `benchmarks/ssymv/cuda/ssymv.c` — modified (+2 −24)
- `benchmarks/ssyr2k/cuda/lda.ssyr2k.c` — modified (+7 −26)
- `benchmarks/ssyr2k/cuda/ssyr2k.c` — modified (+6 −26)
- `benchmarks/ssyrk/cuda/lda.ssyrk.c` — modified (+7 −26)
- `benchmarks/ssyrk/cuda/ssyrk.c` — modified (+6 −26)
- `benchmarks/strmm/cuda/strmm.c` — modified (+5 −25)
- `benchmarks/strmv/cuda/lda.strmv.c` — modified (+7 −26)
- `benchmarks/strmv/cuda/trans.strmv.c` — modified (+2 −26)
- `benchmarks/strsm/cuda/strsm.c` — modified (+2 −24)
- `benchmarks/utils/helpers.h` — modified (+117 −294)

</details>

#### fix: allocation leak fixed

Fixed · [`771df436`](https://github.com/manit2004/wgblas/commit/771df436fde7bb2724d4ead00e0da8d1bb69a139) · 2026-09-12

**Why:** GPU test resources were created before withGpuResources took ownership, so a failure partway leaked them; pass factories and create them inside.

Areas: `tests/cscal`, `tests/dasum`, `tests/daxpy`, `tests/ddot`, `tests/dscal`, `tests/helpers`, `tests/idamax`, `tests/isamax`, and 23 more

<details>
<summary>31 files changed, +223 −189</summary>

- `tests/cscal/src/gpustorage.cscal.js` — modified (+3 −3)
- `tests/dasum/src/gpustorage.dasum.js` — modified (+1 −1)
- `tests/daxpy/src/gpustorage.daxpy.js` — modified (+3 −3)
- `tests/ddot/src/gpustorage.ddot.js` — modified (+1 −1)
- `tests/dscal/src/gpustorage.dscal.js` — modified (+2 −2)
- `tests/helpers/gpustorage.js` — modified (+11 −2)
- `tests/idamax/src/gpustorage.idamax.js` — modified (+1 −1)
- `tests/isamax/src/gpustorage.isamax.js` — modified (+1 −1)
- `tests/sasum/src/gpustorage.sasum.js` — modified (+1 −1)
- `tests/saxpy/src/gpustorage.saxpy.js` — modified (+3 −3)
- `tests/scopy/src/gpustorage.scopy.js` — modified (+3 −3)
- `tests/sdot/src/gpustorage.sdot.js` — modified (+1 −1)
- `tests/sgemm/src/gpustorage.sgemm.js` — modified (+24 −21)
- `tests/sgemmtr/src/gpustorage.sgemmtr.js` — modified (+24 −21)
- `tests/sgemv/src/gpustorage.sgemv.js` — modified (+10 −9)
- `tests/sger/src/gpustorage.sger.js` — modified (+10 −9)
- `tests/snrm2/src/gpustorage.snrm2.js` — modified (+1 −1)
- `tests/srot/src/gpustorage.srot.js` — modified (+3 −3)
- `tests/srotm/src/gpustorage.srotm.js` — modified (+1 −1)
- `tests/sscal/src/gpustorage.sscal.js` — modified (+2 −2)
- `tests/sswap/src/gpustorage.sswap.js` — modified (+3 −3)
- `tests/ssymm/src/gpustorage.ssymm.js` — modified (+24 −21)
- `tests/ssymv/src/gpustorage.ssymv.js` — modified (+4 −3)
- `tests/ssyr/src/gpustorage.ssyr.js` — modified (+3 −2)
- `tests/ssyr2/src/gpustorage.ssyr2.js` — modified (+4 −3)
- `tests/ssyr2k/src/gpustorage.ssyr2k.js` — modified (+24 −21)
- `tests/ssyrk/src/gpustorage.ssyrk.js` — modified (+16 −14)
- `tests/strmm/src/gpustorage.strmm.js` — modified (+16 −14)
- `tests/strmv/src/gpustorage.strmv.js` — modified (+4 −3)
- `tests/strsm/src/gpustorage.strsm.js` — modified (+16 −14)
- `tests/strsv/src/gpustorage.strsv.js` — modified (+3 −2)

</details>

#### fix: zero dimension behaviour added to tests

Fixed · [`3866054e`](https://github.com/manit2004/wgblas/commit/3866054e18b67171caf319a54dcc0a18ac91ac86) · 2026-09-12

**Why:** Test the n = 0 behaviour of every routine: it should return its inputs untouched without any GPU work.

Areas: `package-lock.json`, `package.json`, `tests/cscal`, `tests/dasum`, `tests/daxpy`, `tests/ddot`, `tests/dscal`, `tests/idamax`, and 24 more

<details>
<summary>32 files changed, +964 −165</summary>

- `package-lock.json` — modified (+0 −139)
- `package.json` — modified (+0 −1)
- `tests/cscal/src/test.cscal.js` — modified (+21 −1)
- `tests/dasum/src/test.dasum.js` — modified (+13 −1)
- `tests/daxpy/src/test.daxpy.js` — modified (+16 −1)
- `tests/ddot/src/test.ddot.js` — modified (+14 −1)
- `tests/dscal/src/test.dscal.js` — modified (+15 −1)
- `tests/idamax/src/test.idamax.js` — modified (+15 −0)
- `tests/isamax/src/test.isamax.js` — modified (+15 −0)
- `tests/sasum/src/test.sasum.js` — modified (+13 −1)
- `tests/saxpy/src/test.saxpy.js` — modified (+16 −1)
- `tests/scopy/src/test.scopy.js` — modified (+16 −1)
- `tests/sdot/src/test.sdot.js` — modified (+14 −1)
- `tests/sgemm/src/test.sgemm.js` — modified (+55 −0)
- `tests/sgemmtr/src/test.sgemmtr.js` — modified (+68 −0)
- `tests/sgemv/src/test.sgemv.js` — modified (+56 −1)
- `tests/sger/src/test.sger.js` — modified (+47 −1)
- `tests/snrm2/src/test.snrm2.js` — modified (+13 −1)
- `tests/srot/src/test.srot.js` — modified (+19 −1)
- `tests/srotm/src/test.srotm.js` — modified (+21 −1)
- `tests/sscal/src/test.sscal.js` — modified (+15 −1)
- `tests/sswap/src/test.sswap.js` — modified (+18 −1)
- `tests/ssymm/src/test.ssymm.js` — modified (+78 −1)
- `tests/ssymv/src/test.ssymv.js` — modified (+29 −1)
- `tests/ssyr/src/test.ssyr.js` — modified (+25 −1)
- `tests/ssyr2/src/test.ssyr2.js` — modified (+27 −1)
- `tests/ssyr2k/src/test.ssyr2k.js` — modified (+64 −1)
- `tests/ssyrk/src/test.ssyrk.js` — modified (+59 −1)
- `tests/strmm/src/test.strmm.js` — modified (+74 −1)
- `tests/strmv/src/test.strmv.js` — modified (+29 −1)
- `tests/strsm/src/test.strsm.js` — modified (+72 −0)
- `tests/strsv/src/test.strsv.js` — modified (+27 −1)

</details>

#### fix: large tile shader path tested in tests

Fixed · [`0c036ba1`](https://github.com/manit2004/wgblas/commit/0c036ba1c740a302f1e19c1dd9be895e120f80b8) · 2026-09-12

**Why:** The large-tile kernels were never exercised by tests; force them with sizes that select them, using a seeded random generator for reproducible inputs.

Areas: `docs` (139), `src/random` (2), `examples/randomfloat32array-seeded`, `examples/randomfloat64array-seeded`, `tests/sgemm`, `tests/sgemmtr`, `tests/utils`

<details>
<summary>146 files changed, +779 −928</summary>

- `examples/randomfloat32array-seeded/randomfloat32array-seeded.js` — added (+12 −0)
- `examples/randomfloat64array-seeded/randomfloat64array-seeded.js` — added (+12 −0)
- `src/random/random.d.mts` — modified (+16 −0)
- `src/random/random.mjs` — modified (+19 −4)
- `tests/sgemm/src/test.sgemm.js` — modified (+67 −1)
- `tests/sgemmtr/src/test.sgemmtr.js` — modified (+69 −1)
- `tests/utils/test.random.js` — modified (+25 −0)
- `docs/` — 139 generated files: 139 modified (+559 −922)

</details>

#### fix: tsc clean

Fixed · [`64b94b53`](https://github.com/manit2004/wgblas/commit/64b94b53ddeb070801b94107809ef7b7b04db6e1) · 2026-09-12

**Why:** Make tsc run clean by setting the target and libraries explicitly.

Areas: `tsconfig.json`

<details>
<summary>1 file changed, +11 −0</summary>

- `tsconfig.json` — modified (+11 −0)

</details>

#### fix: test coverage increased

Fixed · [`61638f9b`](https://github.com/manit2004/wgblas/commit/61638f9b2f317a95184c9d33976f070ad3982e81) · 2026-09-11

**Why:** Raise coverage further: count GPU-resident tests in the coverage run, and test benchmark mode's gpuTimeMs for each routine.

Areas: `tests/cscal` (2), `package.json`, `tests/daxpy`, `tests/dscal`, `tests/helpers`, `tests/saxpy`, `tests/scopy`, `tests/srot`, and 3 more

<details>
<summary>12 files changed, +209 −10</summary>

- `package.json` — modified (+1 −1)
- `tests/cscal/src/gpustorage.cscal.js` — modified (+29 −0)
- `tests/cscal/src/test.cscal.js` — modified (+16 −0)
- `tests/daxpy/src/gpustorage.daxpy.js` — modified (+17 −0)
- `tests/dscal/src/gpustorage.dscal.js` — modified (+14 −0)
- `tests/helpers/validation.js` — modified (+48 −8)
- `tests/saxpy/src/gpustorage.saxpy.js` — modified (+17 −0)
- `tests/scopy/src/gpustorage.scopy.js` — modified (+17 −0)
- `tests/srot/src/gpustorage.srot.js` — modified (+17 −0)
- `tests/sscal/src/gpustorage.sscal.js` — modified (+14 −0)
- `tests/sswap/src/gpustorage.sswap.js` — modified (+17 −0)
- `tests/validation/params/xComplex.json` — modified (+2 −1)

</details>

#### feat: add multi gpu overload examples added

Added · [`8b09d599`](https://github.com/manit2004/wgblas/commit/8b09d599cd10951fe08fd425392e67d9e365eb8e) · 2026-09-11

**Why:** Add examples showing GpuVector.from and GpuMatrix.from on an explicit device, for multi-GPU use.

Areas: `docs` (138), `src/classes` (2), `examples/gpumatrix-from-device`, `examples/gpuvector-from-device`

<details>
<summary>142 files changed, +357 −223</summary>

- `examples/gpumatrix-from-device/gpumatrix-from-device.js` — added (+19 −0)
- `examples/gpuvector-from-device/gpuvector-from-device.js` — added (+21 −0)
- `src/classes/GpuMatrix.d.mts` — modified (+18 −0)
- `src/classes/GpuVector.d.mts` — modified (+15 −0)
- `docs/` — 138 generated files: 138 modified (+284 −223)

</details>

#### docs: regenerate docs

Documentation · [`19b85719`](https://github.com/manit2004/wgblas/commit/19b85719e6d05d9843a7eba659f2c8a54140b1e4) · 2026-09-11

**Why:** TypeDoc rendered @example tags badly next to includeCode blocks; use bold labels instead, and rebuild the docs.

Areas: `docs` (138), `src/classes` (4), `index.d.mts`, `src/random`

<details>
<summary>144 files changed, +300 −358</summary>

- `index.d.mts` — modified (+4 −6)
- `src/classes/Complex32.d.mts` — modified (+0 −2)
- `src/classes/Complex64.d.mts` — modified (+0 −2)
- `src/classes/GpuMatrix.d.mts` — modified (+0 −3)
- `src/classes/GpuVector.d.mts` — modified (+0 −3)
- `src/random/random.d.mts` — modified (+5 −6)
- `docs/` — 138 generated files: 138 modified (+291 −336)

</details>

#### fix: regenerate docs with inline examples movved to examples/

Fixed · [`e5db3dad`](https://github.com/manit2004/wgblas/commit/e5db3dad4545b327e00f99da6e88bc3fadfc9a85) · 2026-09-11

**Why:** Move the API docs' inline examples into runnable files under examples/, so they're tested and can be run from the docs.

Areas: `docs` (795), `src/classes` (4), `examples/cleanup`, `examples/complex32`, `examples/complex32array`, `examples/complex64`, `examples/complex64array`, `examples/gpumatrix-destroy`, and 17 more

<details>
<summary>822 files changed, +20536 −14747</summary>

- `examples/cleanup/cleanup.js` — added (+5 −0)
- `examples/complex32/complex32.js` — added (+4 −0)
- `examples/complex32array/complex32array.js` — added (+8 −0)
- `examples/complex64/complex64.js` — added (+4 −0)
- `examples/complex64array/complex64array.js` — added (+8 −0)
- `examples/gpumatrix-destroy/gpumatrix-destroy.js` — added (+7 −0)
- `examples/gpumatrix-from/gpumatrix-from.js` — added (+19 −0)
- `examples/gpumatrix-read/gpumatrix-read.js` — added (+9 −0)
- `examples/gpuvector-destroy/gpuvector-destroy.js` — added (+7 −0)
- `examples/gpuvector-from/gpuvector-from.js` — added (+12 −0)
- `examples/gpuvector-read/gpuvector-read.js` — added (+9 −0)
- `examples/init-benchmark/init-benchmark.js` — added (+10 −0)
- `examples/init-low-power/init-low-power.js` — added (+6 −0)
- `examples/init-two-gpus/init-two-gpus.js` — added (+12 −0)
- `examples/init/init.js` — added (+6 −0)
- `examples/randomfloat32array-custom/randomfloat32array-custom.js` — added (+4 −0)
- `examples/randomfloat32array/randomfloat32array.js` — added (+4 −0)
- `examples/randomfloat64array-custom/randomfloat64array-custom.js` — added (+4 −0)
- `examples/randomfloat64array/randomfloat64array.js` — added (+4 −0)
- `examples/randomtriangularfloat32array-columnmajor/randomtriangularfloat32array-columnmajor.js` — added (+15 −0)
- `examples/randomtriangularfloat32array/randomtriangularfloat32array.js` — added (+6 −0)
- `index.d.mts` — modified (+7 −46)
- `src/classes/Complex32.d.mts` — modified (+2 −15)
- `src/classes/Complex64.d.mts` — modified (+2 −15)
- `src/classes/GpuMatrix.d.mts` — modified (+3 −26)
- `src/classes/GpuVector.d.mts` — modified (+3 −26)
- `src/random/random.d.mts` — modified (+6 −38)
- `docs/` — 795 generated files: 699 modified, 88 added, 8 deleted (+20350 −14581)

</details>

#### fix: package size limit increased

Fixed · [`0cfefcad`](https://github.com/manit2004/wgblas/commit/0cfefcadcfad85729a14d31dc40611bc9da558c3) · 2026-09-10

**Why:** Raise the bundle size limit to 50 KB to fit the new routines.

Areas: `package.json`

<details>
<summary>1 file changed, +1 −1</summary>

- `package.json` — modified (+1 −1)

</details>

#### fix: size limit added

Fixed · [`cf8b23fa`](https://github.com/manit2004/wgblas/commit/cf8b23faac986ee7bb3c7301eec172cf8e0e135d) · 2026-09-10

**Why:** Add size-limit to CI so the published bundle's size can't grow unnoticed.

Areas: `docs`, `package-lock.json`, `package.json`

<details>
<summary>3 files changed, +4483 −58</summary>

- `package-lock.json` — modified (+66 −0)
- `package.json` — modified (+12 −2)
- `docs/` — 1 generated file: 1 modified (+4405 −56)

</details>

#### fix: publint ran

Fixed · [`93ab39ea`](https://github.com/manit2004/wgblas/commit/93ab39ea6b244d97e32c97601e6e6c5d1f49e803) · 2026-09-10

**Why:** publint flagged the export conditions' order: "types" must come before "import" for TypeScript to resolve them.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +145 −75</summary>

- `package-lock.json` — modified (+72 −3)
- `package.json` — modified (+73 −72)

</details>

#### fix: init and classes tests coverage pushed till 100

Fixed · [`1281d329`](https://github.com/manit2004/wgblas/commit/1281d329361abf6e7bb1e892079d1545e0b5327a) · 2026-09-10

**Why:** Bring init and the GPU classes to 100% coverage, simulating the browser and unsupported-environment branches that Node never reaches.

Areas: `tests/init` (3), `tests`, `tests/utils`

<details>
<summary>5 files changed, +405 −7</summary>

- `tests/init/src/test.init.browser.js` — added (+74 −0)
- `tests/init/src/test.init.js` — modified (+59 −6)
- `tests/init/src/test.init.unsupported.js` — added (+42 −0)
- `tests/tests.mk` — modified (+1 −1)
- `tests/utils/test.classes.js` — modified (+229 −0)

</details>

#### fix: refactored src/ gpudevice portion

Fixed · [`dcdaac90`](https://github.com/manit2004/wgblas/commit/dcdaac900ab735735833e05e9d508b027399fa21) · 2026-09-10

**Why:** Every routine repeated the same GPUDevice check inline; use the shared requireGpuDevice, and add npm scripts for coverage and duplicate-code detection.

Areas: `package.json`, `src/cscal`, `src/dasum`, `src/daxpy`, `src/ddot`, `src/dscal`, `src/idamax`, `src/isamax`, and 24 more

<details>
<summary>32 files changed, +77 −91</summary>

- `package.json` — modified (+3 −1)
- `src/cscal/cscal.mjs` — modified (+2 −3)
- `src/dasum/dasum.mjs` — modified (+2 −3)
- `src/daxpy/daxpy.mjs` — modified (+2 −3)
- `src/ddot/ddot.mjs` — modified (+2 −3)
- `src/dscal/dscal.mjs` — modified (+2 −3)
- `src/idamax/idamax.mjs` — modified (+2 −3)
- `src/isamax/isamax.mjs` — modified (+2 −3)
- `src/sasum/sasum.mjs` — modified (+2 −3)
- `src/saxpy/saxpy.mjs` — modified (+2 −3)
- `src/scopy/scopy.mjs` — modified (+2 −3)
- `src/sdot/sdot.mjs` — modified (+2 −3)
- `src/sgemm/sgemm.mjs` — modified (+2 −3)
- `src/sgemmtr/sgemmtr.mjs` — modified (+2 −3)
- `src/sgemv/sgemv.mjs` — modified (+2 −3)
- `src/sger/sger.mjs` — modified (+2 −3)
- `src/snrm2/snrm2.mjs` — modified (+2 −3)
- `src/srot/srot.mjs` — modified (+2 −3)
- `src/srotm/srotm.mjs` — modified (+2 −3)
- `src/sscal/sscal.mjs` — modified (+2 −3)
- `src/sswap/sswap.mjs` — modified (+2 −3)
- `src/ssymm/ssymm.mjs` — modified (+2 −3)
- `src/ssymv/ssymv.mjs` — modified (+2 −3)
- `src/ssyr/ssyr.mjs` — modified (+2 −3)
- `src/ssyr2/ssyr2.mjs` — modified (+2 −3)
- `src/ssyr2k/ssyr2k.mjs` — modified (+2 −3)
- `src/ssyrk/ssyrk.mjs` — modified (+2 −3)
- `src/strmm/strmm.mjs` — modified (+2 −3)
- `src/strmv/strmv.mjs` — modified (+2 −3)
- `src/strsm/strsm.mjs` — modified (+2 −3)
- `src/strsv/strsv.mjs` — modified (+2 −3)
- `src/util/device.mjs` — modified (+14 −0)

</details>

#### fix: test coverage increased

Fixed · [`a99faeef`](https://github.com/manit2004/wgblas/commit/a99faeefb2faa95cd93d2946be4467bd584e422a) · 2026-09-10

**Why:** Measure coverage with c8 and add tests for the untested parts: init, the GPU classes, complex types, random generators, pipeline errors and strsm edge cases.

Areas: `tests/utils` (4), `src/shaders` (2), `.gitignore`, `package-lock.json`, `package.json`, `tests/init`, `tests/strsm`

<details>
<summary>11 files changed, +986 −1</summary>

- `.gitignore` — modified (+4 −1)
- `package-lock.json` — modified (+446 −0)
- `package.json` — modified (+2 −0)
- `src/shaders/__test_pipeline_a.wgsl` — added (+3 −0)
- `src/shaders/__test_pipeline_b.wgsl` — added (+2 −0)
- `tests/init/src/test.init.js` — modified (+44 −0)
- `tests/strsm/src/test.strsm.js` — modified (+62 −0)
- `tests/utils/test.classes.js` — added (+178 −0)
- `tests/utils/test.complex.js` — added (+77 −0)
- `tests/utils/test.pipeline.js` — modified (+16 −0)
- `tests/utils/test.random.js` — added (+152 −0)

</details>

#### fix: ran prettier to fix formatting

Fixed · [`05f70e84`](https://github.com/manit2004/wgblas/commit/05f70e84c276deb0b2b8fbb57b8de77b8207d89a) · 2026-09-09

**Why:** Formatting had drifted across the repo; run Prettier everywhere, check it in CI, and format staged files in the pre-commit hook.

Areas: `benchmarks/sgemmtr` (10), `tests/utils` (10), `benchmarks/ssymm` (9), `benchmarks/ssyr2k` (9), `benchmarks/strmm` (9), `benchmarks/strsm` (9), `benchmarks/ssyrk` (8), `benchmarks/sgemm` (7), and 108 more

<details>
<summary>300 files changed, +12078 −3810</summary>

- `.github/workflows/ci.yml` — modified (+3 −0)
- `.husky/pre-commit` — added (+1 −0)
- `benchmarks/cscal/wgblas/alpha.cscal.js` — modified (+4 −1)
- `benchmarks/cscal/wgblas/stride.cscal.js` — modified (+10 −3)
- `benchmarks/dasum/wgblas/stride.dasum.js` — modified (+7 −2)
- `benchmarks/daxpy/wgblas/alpha.daxpy.js` — modified (+4 −1)
- `benchmarks/daxpy/wgblas/daxpy.js` — modified (+9 −1)
- `benchmarks/daxpy/wgblas/stride.daxpy.js` — modified (+16 −3)
- `benchmarks/ddot/wgblas/stride.ddot.js` — modified (+7 −2)
- `benchmarks/dscal/wgblas/alpha.dscal.js` — modified (+4 −1)
- `benchmarks/dscal/wgblas/stride.dscal.js` — modified (+7 −2)
- `benchmarks/idamax/wgblas/stride.idamax.js` — modified (+7 −2)
- `benchmarks/isamax/wgblas/stride.isamax.js` — modified (+7 −2)
- `benchmarks/roofline/wgblas/bandwidth.js` — modified (+8 −5)
- `benchmarks/sasum/wgblas/stride.sasum.js` — modified (+7 −2)
- `benchmarks/saxpy/wgblas/alpha.saxpy.js` — modified (+4 −1)
- `benchmarks/saxpy/wgblas/saxpy.js` — modified (+9 −1)
- `benchmarks/saxpy/wgblas/stride.saxpy.js` — modified (+16 −3)
- `benchmarks/scopy/wgblas/stride.scopy.js` — modified (+7 −2)
- `benchmarks/sdot/wgblas/stride.sdot.js` — modified (+7 −2)
- `benchmarks/sgemm/wgblas/alpha.sgemm.js` — modified (+73 −9)
- `benchmarks/sgemm/wgblas/beta.sgemm.js` — modified (+73 −9)
- `benchmarks/sgemm/wgblas/layout.sgemm.js` — modified (+52 −6)
- `benchmarks/sgemm/wgblas/ldb.sgemm.js` — modified (+79 −10)
- `benchmarks/sgemm/wgblas/ldc.sgemm.js` — modified (+73 −9)
- `benchmarks/sgemm/wgblas/sgemm.js` — modified (+65 −8)
- `benchmarks/sgemm/wgblas/trans.sgemm.js` — modified (+79 −10)
- `benchmarks/sgemmtr/wgblas/alpha.sgemmtr.js` — modified (+75 −9)
- `benchmarks/sgemmtr/wgblas/beta.sgemmtr.js` — modified (+75 −9)
- `benchmarks/sgemmtr/wgblas/layout.sgemmtr.js` — modified (+54 −6)
- `benchmarks/sgemmtr/wgblas/lda.sgemmtr.js` — modified (+75 −9)
- `benchmarks/sgemmtr/wgblas/ldb.sgemmtr.js` — modified (+75 −9)
- `benchmarks/sgemmtr/wgblas/ldc.sgemmtr.js` — modified (+75 −9)
- `benchmarks/sgemmtr/wgblas/sgemmtr.js` — modified (+67 −8)
- `benchmarks/sgemmtr/wgblas/transA.sgemmtr.js` — modified (+75 −9)
- `benchmarks/sgemmtr/wgblas/transB.sgemmtr.js` — modified (+75 −9)
- `benchmarks/sgemmtr/wgblas/uplo.sgemmtr.js` — modified (+75 −9)
- `benchmarks/sgemv/wgblas/alpha.sgemv.js` — modified (+47 −6)
- `benchmarks/sgemv/wgblas/beta.sgemv.js` — modified (+47 −6)
- `benchmarks/sgemv/wgblas/layout.sgemv.js` — modified (+40 −5)
- `benchmarks/sgemv/wgblas/lda.sgemv.js` — modified (+47 −6)
- `benchmarks/sgemv/wgblas/sgemv.js` — modified (+33 −3)
- `benchmarks/sgemv/wgblas/stride.sgemv.js` — modified (+40 −5)
- `benchmarks/sgemv/wgblas/trans.sgemv.js` — modified (+42 −5)
- `benchmarks/sger/wgblas/alpha.sger.js` — modified (+30 −5)
- `benchmarks/sger/wgblas/layout.sger.js` — modified (+23 −4)
- `benchmarks/sger/wgblas/lda.sger.js` — modified (+26 −4)
- `benchmarks/sger/wgblas/sger.js` — modified (+17 −2)
- `benchmarks/sger/wgblas/stride.sger.js` — modified (+43 −6)
- `benchmarks/snrm2/wgblas/stride.snrm2.js` — modified (+7 −2)
- `benchmarks/srot/wgblas/cosine.srot.js` — modified (+14 −2)
- `benchmarks/srot/wgblas/sine.srot.js` — modified (+14 −2)
- `benchmarks/srot/wgblas/srot.js` — modified (+10 −1)
- `benchmarks/srot/wgblas/stride.srot.js` — modified (+17 −3)
- `benchmarks/srotm/wgblas/srotm.js` — modified (+9 −1)
- `benchmarks/srotm/wgblas/stride.srotm.js` — modified (+16 −3)
- `benchmarks/sscal/wgblas/alpha.sscal.js` — modified (+4 −1)
- `benchmarks/sscal/wgblas/stride.sscal.js` — modified (+7 −2)
- `benchmarks/sswap/wgblas/stride.sswap.js` — modified (+7 −2)
- `benchmarks/ssymm/wgblas/alpha.ssymm.js` — modified (+71 −9)
- `benchmarks/ssymm/wgblas/beta.ssymm.js` — modified (+71 −9)
- `benchmarks/ssymm/wgblas/layout.ssymm.js` — modified (+50 −6)
- `benchmarks/ssymm/wgblas/lda.ssymm.js` — modified (+71 −9)
- `benchmarks/ssymm/wgblas/ldb.ssymm.js` — modified (+71 −9)
- `benchmarks/ssymm/wgblas/ldc.ssymm.js` — modified (+71 −9)
- `benchmarks/ssymm/wgblas/side.ssymm.js` — modified (+71 −9)
- `benchmarks/ssymm/wgblas/ssymm.js` — modified (+61 −8)
- `benchmarks/ssymm/wgblas/uplo.ssymm.js` — modified (+71 −9)
- `benchmarks/ssymv/wgblas/alpha.ssymv.js` — modified (+46 −7)
- `benchmarks/ssymv/wgblas/beta.ssymv.js` — modified (+46 −7)
- `benchmarks/ssymv/wgblas/layout.ssymv.js` — modified (+39 −6)
- `benchmarks/ssymv/wgblas/lda.ssymv.js` — modified (+21 −4)
- `benchmarks/ssymv/wgblas/ssymv.js` — modified (+19 −3)
- `benchmarks/ssymv/wgblas/stride.ssymv.js` — modified (+46 −7)
- `benchmarks/ssymv/wgblas/uplo.ssymv.js` — modified (+46 −7)
- `benchmarks/ssyr/wgblas/alpha.ssyr.js` — modified (+28 −5)
- `benchmarks/ssyr/wgblas/layout.ssyr.js` — modified (+21 −4)
- `benchmarks/ssyr/wgblas/lda.ssyr.js` — modified (+24 −4)
- `benchmarks/ssyr/wgblas/ssyr.js` — modified (+15 −2)
- `benchmarks/ssyr/wgblas/stride.ssyr.js` — modified (+28 −5)
- `benchmarks/ssyr/wgblas/uplo.ssyr.js` — modified (+21 −3)
- `benchmarks/ssyr2/wgblas/alpha.ssyr2.js` — modified (+43 −6)
- `benchmarks/ssyr2/wgblas/layout.ssyr2.js` — modified (+23 −4)
- `benchmarks/ssyr2/wgblas/lda.ssyr2.js` — modified (+26 −4)
- `benchmarks/ssyr2/wgblas/ssyr2.js` — modified (+17 −2)
- `benchmarks/ssyr2/wgblas/stride.ssyr2.js` — modified (+43 −6)
- `benchmarks/ssyr2/wgblas/uplo.ssyr2.js` — modified (+23 −3)
- `benchmarks/ssyr2k/wgblas/alpha.ssyr2k.js` — modified (+71 −9)
- `benchmarks/ssyr2k/wgblas/beta.ssyr2k.js` — modified (+71 −9)
- `benchmarks/ssyr2k/wgblas/layout.ssyr2k.js` — modified (+50 −6)
- `benchmarks/ssyr2k/wgblas/lda.ssyr2k.js` — modified (+53 −7)
- `benchmarks/ssyr2k/wgblas/ldb.ssyr2k.js` — modified (+71 −9)
- `benchmarks/ssyr2k/wgblas/ldc.ssyr2k.js` — modified (+71 −9)
- `benchmarks/ssyr2k/wgblas/ssyr2k.js` — modified (+61 −8)
- `benchmarks/ssyr2k/wgblas/trans.ssyr2k.js` — modified (+19 −2)
- `benchmarks/ssyr2k/wgblas/uplo.ssyr2k.js` — modified (+71 −9)
- `benchmarks/ssyrk/wgblas/alpha.ssyrk.js` — modified (+60 −8)
- `benchmarks/ssyrk/wgblas/beta.ssyrk.js` — modified (+60 −8)
- `benchmarks/ssyrk/wgblas/layout.ssyrk.js` — modified (+46 −6)
- `benchmarks/ssyrk/wgblas/lda.ssyrk.js` — modified (+27 −4)
- `benchmarks/ssyrk/wgblas/ldc.ssyrk.js` — modified (+60 −8)
- `benchmarks/ssyrk/wgblas/ssyrk.js` — modified (+49 −7)
- `benchmarks/ssyrk/wgblas/trans.ssyrk.js` — modified (+17 −2)
- `benchmarks/ssyrk/wgblas/uplo.ssyrk.js` — modified (+60 −8)
- `benchmarks/strmm/wgblas/alpha.strmm.js` — modified (+55 −7)
- `benchmarks/strmm/wgblas/diag.strmm.js` — modified (+55 −7)
- `benchmarks/strmm/wgblas/layout.strmm.js` — modified (+48 −6)
- `benchmarks/strmm/wgblas/lda.strmm.js` — modified (+55 −7)
- `benchmarks/strmm/wgblas/ldb.strmm.js` — modified (+55 −7)
- `benchmarks/strmm/wgblas/side.strmm.js` — modified (+55 −7)
- `benchmarks/strmm/wgblas/strmm.js` — modified (+51 −7)
- `benchmarks/strmm/wgblas/transA.strmm.js` — modified (+55 −7)
- `benchmarks/strmm/wgblas/uplo.strmm.js` — modified (+55 −7)
- `benchmarks/strmv/wgblas/diag.strmv.js` — modified (+39 −6)
- `benchmarks/strmv/wgblas/layout.strmv.js` — modified (+39 −6)
- `benchmarks/strmv/wgblas/lda.strmv.js` — modified (+41 −6)
- `benchmarks/strmv/wgblas/stride.strmv.js` — modified (+39 −6)
- `benchmarks/strmv/wgblas/strmv.js` — modified (+32 −4)
- `benchmarks/strmv/wgblas/trans.strmv.js` — modified (+38 −5)
- `benchmarks/strmv/wgblas/uplo.strmv.js` — modified (+39 −6)
- `benchmarks/strsm/wgblas/alpha.strsm.js` — modified (+55 −7)
- `benchmarks/strsm/wgblas/diag.strsm.js` — modified (+55 −7)
- `benchmarks/strsm/wgblas/layout.strsm.js` — modified (+48 −6)
- `benchmarks/strsm/wgblas/lda.strsm.js` — modified (+55 −7)
- `benchmarks/strsm/wgblas/ldb.strsm.js` — modified (+55 −7)
- `benchmarks/strsm/wgblas/side.strsm.js` — modified (+55 −7)
- `benchmarks/strsm/wgblas/strsm.js` — modified (+65 −10)
- `benchmarks/strsm/wgblas/transA.strsm.js` — modified (+55 −7)
- `benchmarks/strsm/wgblas/uplo.strsm.js` — modified (+55 −7)
- `benchmarks/strsv/wgblas/diag.strsv.js` — modified (+35 −6)
- `benchmarks/strsv/wgblas/layout.strsv.js` — modified (+35 −6)
- `benchmarks/strsv/wgblas/lda.strsv.js` — modified (+35 −6)
- `benchmarks/strsv/wgblas/stride.strsv.js` — modified (+35 −6)
- `benchmarks/strsv/wgblas/strsv.js` — modified (+37 −6)
- `benchmarks/strsv/wgblas/trans.strsv.js` — modified (+35 −6)
- `benchmarks/strsv/wgblas/uplo.strsv.js` — modified (+35 −6)
- `benchmarks/utils/helpers.mjs` — modified (+1 −2)
- `examples/sgemm/gpu.sgemm.js` — modified (+23 −11)
- `examples/sgemm/sgemm.js` — modified (+24 −14)
- `examples/sgemmtr/gpu.sgemmtr.js` — modified (+20 −10)
- `examples/sgemmtr/sgemmtr.js` — modified (+22 −11)
- `examples/sgemv/gpu.sgemv.js` — modified (+31 −8)
- `examples/sgemv/sgemv.js` — modified (+20 −7)
- `examples/sger/gpu.sger.js` — modified (+3 −3)
- `examples/sger/sger.js` — modified (+5 −4)
- `examples/ssymm/gpu.ssymm.js` — modified (+19 −13)
- `examples/ssymm/ssymm.js` — modified (+21 −14)
- `examples/ssymv/gpu.ssymv.js` — modified (+3 −7)
- `examples/ssymv/ssymv.js` — modified (+4 −7)
- `examples/ssyr/gpu.ssyr.js` — modified (+1 −3)
- `examples/ssyr/ssyr.js` — modified (+4 −5)
- `examples/ssyr2/gpu.ssyr2.js` — modified (+1 −3)
- `examples/ssyr2/ssyr2.js` — modified (+4 −5)
- `examples/ssyr2k/gpu.ssyr2k.js` — modified (+20 −11)
- `examples/ssyr2k/ssyr2k.js` — modified (+21 −14)
- `examples/ssyrk/gpu.ssyrk.js` — modified (+18 −11)
- `examples/ssyrk/ssyrk.js` — modified (+18 −11)
- `examples/strmm/gpu.strmm.js` — modified (+18 −13)
- `examples/strmm/strmm.js` — modified (+20 −14)
- `examples/strmv/gpu.strmv.js` — modified (+16 −8)
- `examples/strmv/strmv.js` — modified (+18 −9)
- `examples/strsm/gpu.strsm.js` — modified (+17 −10)
- `examples/strsm/strsm.js` — modified (+20 −14)
- `examples/strsv/gpu.strsv.js` — modified (+14 −8)
- `examples/strsv/strsv.js` — modified (+17 −10)
- `repl.mjs` — modified (+74 −8)
- `src/classes/Complex32.mjs` — modified (+9 −3)
- `src/classes/Complex64.mjs` — modified (+9 −3)
- `src/classes/GpuMatrix.mjs` — modified (+73 −13)
- `src/classes/GpuVector.mjs` — modified (+21 −4)
- `src/cscal/cscal.mjs` — modified (+9 −5)
- `src/dasum/dasum.mjs` — modified (+29 −12)
- `src/daxpy/daxpy.mjs` — modified (+19 −11)
- `src/ddot/ddot.mjs` — modified (+36 −16)
- `src/dscal/dscal.mjs` — modified (+16 −9)
- `src/idamax/idamax.mjs` — modified (+47 −16)
- `src/init.mjs` — modified (+6 −3)
- `src/isamax/isamax.mjs` — modified (+15 −11)
- `src/random/random.mjs` — modified (+8 −1)
- `src/sasum/sasum.mjs` — modified (+11 −8)
- `src/saxpy/saxpy.mjs` — modified (+7 −5)
- `src/scopy/scopy.mjs` — modified (+6 −3)
- `src/sdot/sdot.mjs` — modified (+11 −8)
- `src/sgemm/sgemm.mjs` — modified (+87 −32)
- `src/sgemmtr/sgemmtr.mjs` — modified (+88 −32)
- `src/sgemv/sgemv.mjs` — modified (+39 −22)
- `src/sger/sger.mjs` — modified (+36 −13)
- `src/snrm2/snrm2.mjs` — modified (+18 −11)
- `src/srot/srot.mjs` — modified (+8 −4)
- `src/srotm/srotm.mjs` — modified (+7 −9)
- `src/sscal/sscal.mjs` — modified (+5 −4)
- `src/sswap/sswap.mjs` — modified (+12 −5)
- `src/ssymm/ssymm.mjs` — modified (+140 −52)
- `src/ssymv/ssymv.mjs` — modified (+40 −20)
- `src/ssyr/ssyr.mjs` — modified (+32 −12)
- `src/ssyr2/ssyr2.mjs` — modified (+41 −15)
- `src/ssyr2k/ssyr2k.mjs` — modified (+128 −52)
- `src/ssyrk/ssyrk.mjs` — modified (+82 −32)
- `src/strmm/strmm.mjs` — modified (+151 −51)
- `src/strmv/strmv.mjs` — modified (+35 −14)
- `src/strsm/strsm.mjs` — modified (+392 −179)
- `src/strsv/strsv.mjs` — modified (+80 −28)
- `src/util/benchmark.mjs` — modified (+5 −3)
- `src/util/buffer.mjs` — modified (+33 −12)
- `src/util/complex.mjs` — modified (+12 −6)
- `src/util/compute.mjs` — modified (+14 −3)
- `src/util/device.mjs` — modified (+4 −3)
- `src/util/pipeline.mjs` — modified (+17 −5)
- `src/util/workgroup.mjs` — modified (+23 −6)
- `tests/cscal/helpers.js` — modified (+14 −6)
- `tests/cscal/src/gpustorage.cscal.js` — modified (+4 −4)
- `tests/cscal/src/test.cscal.js` — modified (+7 −5)
- `tests/dasum/src/gpustorage.dasum.js` — modified (+18 −15)
- `tests/dasum/src/test.dasum.js` — modified (+25 −20)
- `tests/daxpy/src/gpustorage.daxpy.js` — modified (+10 −7)
- `tests/daxpy/src/test.daxpy.js` — modified (+34 −29)
- `tests/ddot/src/gpustorage.ddot.js` — modified (+22 −19)
- `tests/ddot/src/test.ddot.js` — modified (+31 −26)
- `tests/dscal/src/gpustorage.dscal.js` — modified (+8 −5)
- `tests/dscal/src/test.dscal.js` — modified (+28 −23)
- `tests/helpers/device.js` — modified (+3 −1)
- `tests/helpers/fixtures.js` — modified (+73 −26)
- `tests/helpers/gpustorage.js` — modified (+8 −1)
- `tests/helpers/stdlib.js` — modified (+269 −50)
- `tests/helpers/validation.js` — modified (+108 −33)
- `tests/idamax/src/gpustorage.idamax.js` — modified (+13 −13)
- `tests/idamax/src/test.idamax.js` — modified (+33 −26)
- `tests/init/src/test.init.js` — modified (+39 −8)
- `tests/isamax/src/gpustorage.isamax.js` — modified (+13 −13)
- `tests/isamax/src/test.isamax.js` — modified (+49 −30)
- `tests/sasum/src/gpustorage.sasum.js` — modified (+13 −13)
- `tests/sasum/src/test.sasum.js` — modified (+22 −20)
- `tests/saxpy/src/gpustorage.saxpy.js` — modified (+20 −20)
- `tests/saxpy/src/test.saxpy.js` — modified (+31 −29)
- `tests/scopy/src/gpustorage.scopy.js` — modified (+17 −17)
- `tests/scopy/src/test.scopy.js` — modified (+28 −26)
- `tests/sdot/src/gpustorage.sdot.js` — modified (+18 −18)
- `tests/sdot/src/test.sdot.js` — modified (+28 −26)
- `tests/sgemm/helpers.js` — modified (+24 −5)
- `tests/sgemm/src/gpustorage.sgemm.js` — modified (+77 −26)
- `tests/sgemm/src/test.sgemm.js` — modified (+112 −27)
- `tests/sgemmtr/helpers.js` — modified (+25 −5)
- `tests/sgemmtr/src/gpustorage.sgemmtr.js` — modified (+79 −27)
- `tests/sgemmtr/src/test.sgemmtr.js` — modified (+117 −27)
- `tests/sgemv/helpers.js` — modified (+12 −7)
- `tests/sgemv/src/gpustorage.sgemv.js` — modified (+63 −44)
- `tests/sgemv/src/test.sgemv.js` — modified (+103 −71)
- `tests/sger/src/gpustorage.sger.js` — modified (+52 −39)
- `tests/sger/src/test.sger.js` — modified (+89 −60)
- `tests/snrm2/src/gpustorage.snrm2.js` — modified (+13 −13)
- `tests/snrm2/src/test.snrm2.js` — modified (+22 −20)
- `tests/srot/src/gpustorage.srot.js` — modified (+22 −22)
- `tests/srot/src/test.srot.js` — modified (+34 −32)
- `tests/srotm/helpers.js` — modified (+16 −4)
- `tests/srotm/src/gpustorage.srotm.js` — modified (+34 −25)
- `tests/srotm/src/test.srotm.js` — modified (+45 −34)
- `tests/sscal/src/gpustorage.sscal.js` — modified (+15 −15)
- `tests/sscal/src/test.sscal.js` — modified (+25 −23)
- `tests/sswap/src/gpustorage.sswap.js` — modified (+17 −17)
- `tests/sswap/src/test.sswap.js` — modified (+28 −26)
- `tests/ssymm/helpers.js` — modified (+12 −6)
- `tests/ssymm/src/gpustorage.ssymm.js` — modified (+79 −28)
- `tests/ssymm/src/test.ssymm.js` — modified (+103 −27)
- `tests/ssymv/helpers.js` — modified (+16 −9)
- `tests/ssymv/src/gpustorage.ssymv.js` — modified (+60 −42)
- `tests/ssymv/src/test.ssymv.js` — modified (+100 −66)
- `tests/ssyr/helpers.js` — modified (+4 −3)
- `tests/ssyr/src/gpustorage.ssyr.js` — modified (+43 −33)
- `tests/ssyr/src/test.ssyr.js` — modified (+59 −51)
- `tests/ssyr2/helpers.js` — modified (+9 −8)
- `tests/ssyr2/src/gpustorage.ssyr2.js` — modified (+49 −39)
- `tests/ssyr2/src/test.ssyr2.js` — modified (+93 −61)
- `tests/ssyr2k/helpers.js` — modified (+14 −9)
- `tests/ssyr2k/src/gpustorage.ssyr2k.js` — modified (+75 −27)
- `tests/ssyr2k/src/test.ssyr2k.js` — modified (+103 −27)
- `tests/ssyrk/helpers.js` — modified (+8 −4)
- `tests/ssyrk/src/gpustorage.ssyrk.js` — modified (+60 −22)
- `tests/ssyrk/src/test.ssyrk.js` — modified (+89 −23)
- `tests/strmm/helpers.js` — modified (+22 −10)
- `tests/strmm/src/gpustorage.strmm.js` — modified (+68 −22)
- `tests/strmm/src/test.strmm.js` — modified (+96 −22)
- `tests/strmv/helpers.js` — modified (+7 −5)
- `tests/strmv/src/gpustorage.strmv.js` — modified (+60 −42)
- `tests/strmv/src/test.strmv.js` — modified (+100 −66)
- `tests/strsm/helpers.js` — modified (+30 −8)
- `tests/strsm/src/gpustorage.strsm.js` — modified (+81 −24)
- `tests/strsm/src/test.strsm.js` — modified (+123 −25)
- `tests/strsv/helpers.js` — modified (+7 −5)
- `tests/strsv/src/gpustorage.strsv.js` — modified (+47 −36)
- `tests/strsv/src/test.strsv.js` — modified (+91 −56)
- `tests/utils/test.benchmark.js` — modified (+61 −16)
- `tests/utils/test.bindgroup.js` — modified (+79 −28)
- `tests/utils/test.buffer.js` — modified (+26 −6)
- `tests/utils/test.compute.js` — modified (+67 −18)
- `tests/utils/test.constants.js` — modified (+51 −12)
- `tests/utils/test.device.js` — modified (+48 −8)
- `tests/utils/test.f64.js` — modified (+28 −6)
- `tests/utils/test.pipeline.js` — modified (+48 −12)
- `tests/utils/test.result.js` — modified (+35 −7)
- `tests/utils/test.workgroup.js` — modified (+64 −17)

</details>

#### feat(daxpy): core, tests, examples, benchmarks added

Added · [`a172080d`](https://github.com/manit2004/wgblas/commit/a172080dc87888421d732ecdd956a212ade1a91a) · 2026-09-09

**Why:** Add daxpy (double-precision y := αx + y), with tests, examples and benchmarks.

Areas: `assets` (48), `benchmarks/results` (9), `benchmarks/daxpy` (7), `tests/daxpy` (4), `examples/daxpy` (3), `benchmarks/bench-result` (2), `src/daxpy` (2), `src/shaders` (2), and 7 more

<details>
<summary>84 files changed, +4599 −6</summary>

- `benchmarks/daxpy/cuda/Makefile` — added (+19 −0)
- `benchmarks/daxpy/cuda/alpha.daxpy.c` — added (+124 −0)
- `benchmarks/daxpy/cuda/daxpy.c` — added (+85 −0)
- `benchmarks/daxpy/cuda/stride.daxpy.c` — added (+124 −0)
- `benchmarks/daxpy/wgblas/alpha.daxpy.js` — added (+66 −0)
- `benchmarks/daxpy/wgblas/daxpy.js` — added (+64 −0)
- `benchmarks/daxpy/wgblas/stride.daxpy.js` — added (+77 −0)
- `examples/daxpy/daxpy.js` — added (+15 −0)
- `examples/daxpy/gpu.daxpy.js` — added (+31 −0)
- `examples/daxpy/web/daxpy.html` — added (+35 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+44 −3)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+4 −3)
- `src/daxpy/daxpy.d.mts` — added (+56 −0)
- `src/daxpy/daxpy.mjs` — added (+143 −0)
- `src/shaders/daxpy.wgsl` — added (+66 −0)
- `src/shaders/index.mjs` — modified (+8 −0)
- `tests/daxpy/edge-cases.json` — added (+11 −0)
- `tests/daxpy/helpers.js` — added (+21 −0)
- `tests/daxpy/src/gpustorage.daxpy.js` — added (+88 −0)
- `tests/daxpy/src/test.daxpy.js` — added (+103 −0)
- `tests/helpers/stdlib.js` — modified (+3 −0)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 48 generated files: 48 added (+1830 −0)
- `benchmarks/bench-result/` — 2 generated files: 2 added (+497 −0)
- `benchmarks/results/` — 9 generated files: 9 added (+1077 −0)

</details>

#### feat(dscal): core, examples, benchmarks, tests added for dscal

Added · [`e4725058`](https://github.com/manit2004/wgblas/commit/e4725058a23ebfdb85f22f152ee2cc994ddcdc87) · 2026-09-08

**Why:** Add dscal (double-precision scale), with tests, examples and benchmarks.

Areas: `assets` (24), `benchmarks/dscal` (7), `benchmarks/results` (6), `tests/dscal` (4), `examples/dscal` (3), `src/shaders` (3), `tests/helpers` (3), `src/dscal` (2), and 7 more

<details>
<summary>59 files changed, +2983 −18</summary>

- `benchmarks/dscal/cuda/Makefile` — added (+19 −0)
- `benchmarks/dscal/cuda/alpha.dscal.c` — added (+99 −0)
- `benchmarks/dscal/cuda/dscal.c` — added (+78 −0)
- `benchmarks/dscal/cuda/stride.dscal.c` — added (+109 −0)
- `benchmarks/dscal/wgblas/alpha.dscal.js` — added (+67 −0)
- `benchmarks/dscal/wgblas/dscal.js` — added (+62 −0)
- `benchmarks/dscal/wgblas/stride.dscal.js` — added (+75 −0)
- `examples/dscal/dscal.js` — added (+13 −0)
- `examples/dscal/gpu.dscal.js` — added (+21 −0)
- `examples/dscal/web/dscal.html` — added (+32 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+41 −0)
- `package.json` — modified (+5 −0)
- `repl.mjs` — modified (+3 −2)
- `src/dscal/dscal.d.mts` — added (+52 −0)
- `src/dscal/dscal.mjs` — added (+113 −0)
- `src/shaders/dscal.wgsl` — added (+60 −0)
- `src/shaders/f64/utils/multiply.wgsl` — modified (+14 −9)
- `src/shaders/index.mjs` — modified (+8 −0)
- `tests/dscal/edge-cases.json` — added (+8 −0)
- `tests/dscal/helpers.js` — added (+20 −0)
- `tests/dscal/src/gpustorage.dscal.js` — added (+81 −0)
- `tests/dscal/src/test.dscal.js` — added (+98 −0)
- `tests/helpers/fixtures.js` — modified (+5 −0)
- `tests/helpers/stdlib.js` — modified (+5 −0)
- `tests/helpers/validation.js` — modified (+12 −7)
- `tsconfig.json` — modified (+1 −0)
- `assets/benchmarks/` — 24 generated files: 24 added (+1020 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+251 −0)
- `benchmarks/results/` — 6 generated files: 6 added (+609 −0)

</details>

#### feat(cscal): docs added

Added · [`ef3cac4c`](https://github.com/manit2004/wgblas/commit/ef3cac4caf612e81f07855b240b021bf2b7bc4da) · 2026-09-07

**Why:** Publish cscal's results: format complex alpha labels the same way as the C side so the tables line up, and order complex sweeps sensibly.

Areas: `docs` (413), `assets` (24), `benchmarks/bench-result`, `benchmarks/cscal`, `benchmarks/results`, `scripts`

<details>
<summary>441 files changed, +13187 −6546</summary>

- `benchmarks/cscal/wgblas/alpha.cscal.js` — modified (+7 −1)
- `scripts/gen-bench-tables.py` — modified (+15 −4)
- `assets/benchmarks/` — 24 generated files: 24 added (+1020 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+251 −0)
- `benchmarks/results/` — 1 generated file: 1 modified (+30 −30)
- `docs/` — 413 generated files: 378 modified, 35 added (+11864 −6511)

</details>

#### feat(cscal): benchmarks added

Added · [`6597bb83`](https://github.com/manit2004/wgblas/commit/6597bb83e5633f7678aeac6ba2533177e0a4b71b) · 2026-09-07

**Why:** Benchmark cscal against cuBLAS, with alpha and stride sweeps.

Areas: `benchmarks/cscal` (7), `benchmarks/results` (6)

<details>
<summary>13 files changed, +1126 −0</summary>

- `benchmarks/cscal/cuda/Makefile` — added (+19 −0)
- `benchmarks/cscal/cuda/alpha.cscal.c` — added (+128 −0)
- `benchmarks/cscal/cuda/cscal.c` — added (+80 −0)
- `benchmarks/cscal/cuda/stride.cscal.c` — added (+113 −0)
- `benchmarks/cscal/wgblas/alpha.cscal.js` — added (+77 −0)
- `benchmarks/cscal/wgblas/cscal.js` — added (+61 −0)
- `benchmarks/cscal/wgblas/stride.cscal.js` — added (+79 −0)
- `benchmarks/results/` — 6 generated files: 6 added (+569 −0)

</details>

#### feat(cscal): tests added

Added · [`388e159f`](https://github.com/manit2004/wgblas/commit/388e159f8b813c5119caf3c25329cdf2b65dce97) · 2026-09-07

**Why:** Test cscal against @stdlib, teaching the fixtures and validation specs about complex scalars and vectors.

Areas: `tests/cscal` (4), `tests/helpers` (3), `tests/validation` (2), `package-lock.json`, `package.json`

<details>
<summary>11 files changed, +479 −8</summary>

- `package-lock.json` — modified (+179 −0)
- `package.json` — modified (+3 −0)
- `tests/cscal/edge-cases.json` — added (+9 −0)
- `tests/cscal/helpers.js` — added (+33 −0)
- `tests/cscal/src/gpustorage.cscal.js` — added (+70 −0)
- `tests/cscal/src/test.cscal.js` — added (+71 −0)
- `tests/helpers/fixtures.js` — modified (+12 −2)
- `tests/helpers/stdlib.js` — modified (+29 −4)
- `tests/helpers/validation.js` — modified (+34 −2)
- `tests/validation/params/alphaComplex.json` — added (+22 −0)
- `tests/validation/params/xComplex.json` — added (+17 −0)

</details>

#### feat(cscal): examples added

Added · [`a9579ef5`](https://github.com/manit2004/wgblas/commit/a9579ef5cfcf474e26b728d5eab37c6d78ac1f3a) · 2026-09-06

**Why:** Add cscal's examples.

Areas: `examples/cscal` (3), `src/cscal`

<details>
<summary>4 files changed, +76 −0</summary>

- `examples/cscal/cscal.js` — added (+14 −0)
- `examples/cscal/gpu.cscal.js` — added (+22 −0)
- `examples/cscal/web/cscal.html` — added (+33 −0)
- `src/cscal/cscal.d.mts` — modified (+7 −0)

</details>

#### fix(npm): npm audit fix done

Fixed · [`0631c86e`](https://github.com/manit2004/wgblas/commit/0631c86eba67aeae2c2e4410c8263f6b0956e3c3) · 2026-09-04

**Why:** Run npm audit fix on the lockfile.

Areas: `package-lock.json`

<details>
<summary>1 file changed, +3 −3</summary>

- `package-lock.json` — modified (+3 −3)

</details>

#### feat(cscal): core added

Added · [`1b5ab267`](https://github.com/manit2004/wgblas/commit/1b5ab267172ca370821d7b1dbfd9837e81e21a9b) · 2026-09-04

**Why:** Start complex support with cscal, adding Complex32 and Complex64 classes and teaching GpuVector and GpuMatrix to hold complex data.

Areas: `src/classes` (8), `src/cscal` (2), `src/shaders` (2), `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `src/util`, and 1 more

<details>
<summary>18 files changed, +652 −32</summary>

- `index.d.mts` — modified (+3 −0)
- `index.mjs` — modified (+3 −0)
- `package.json` — modified (+12 −0)
- `repl.mjs` — modified (+9 −2)
- `src/classes/Complex32.d.mts` — added (+58 −0)
- `src/classes/Complex32.mjs` — added (+76 −0)
- `src/classes/Complex64.d.mts` — added (+59 −0)
- `src/classes/Complex64.mjs` — added (+70 −0)
- `src/classes/GpuMatrix.d.mts` — modified (+21 −13)
- `src/classes/GpuMatrix.mjs` — modified (+46 −4)
- `src/classes/GpuVector.d.mts` — modified (+19 −12)
- `src/classes/GpuVector.mjs` — modified (+21 −1)
- `src/cscal/cscal.d.mts` — added (+40 −0)
- `src/cscal/cscal.mjs` — added (+95 −0)
- `src/shaders/cscal.wgsl` — added (+33 −0)
- `src/shaders/index.mjs` — modified (+3 −0)
- `src/util/complex.mjs` — added (+81 −0)
- `tsconfig.json` — modified (+3 −0)

</details>

#### feat(random): column major output added for triangular arrays

Added · [`f935acb0`](https://github.com/manit2004/wgblas/commit/f935acb06c07e7779c6f6ab47f1786d3fb76db34) · 2026-09-04

**Why:** Let the random triangular matrix generator produce column-major output, for the column-major examples and tests.

Areas: `src/random` (2)

<details>
<summary>2 files changed, +34 −10</summary>

- `src/random/random.d.mts` — modified (+21 −7)
- `src/random/random.mjs` — modified (+13 −3)

</details>

#### fix: lda, ldb and ldc positive check

Fixed · [`130e69a9`](https://github.com/manit2004/wgblas/commit/130e69a9de21b6bd07e6ecdf1a616d0d4337b26c) · 2026-09-04

**Why:** The Level 3 routines accepted zero or negative lda, ldb and ldc; reject them.

Areas: `src/sgemm`, `src/sgemmtr`, `src/ssyr2k`, `src/ssyrk`

<details>
<summary>4 files changed, +8 −0</summary>

- `src/sgemm/sgemm.mjs` — modified (+2 −0)
- `src/sgemmtr/sgemmtr.mjs` — modified (+2 −0)
- `src/ssyr2k/ssyr2k.mjs` — modified (+2 −0)
- `src/ssyrk/ssyrk.mjs` — modified (+2 −0)

</details>

#### fix: redundant checks removed

Fixed · [`cb1956a7`](https://github.com/manit2004/wgblas/commit/cb1956a76f5f97f574f8e457075a9c1ccc787e4e) · 2026-09-04

**Why:** Drop a redundant check: x and y are already required to be both GPU-resident or both host.

Areas: `src/saxpy`, `src/scopy`, `src/srot`, `src/srotm`, `src/sswap`

<details>
<summary>5 files changed, +5 −5</summary>

- `src/saxpy/saxpy.mjs` — modified (+1 −1)
- `src/scopy/scopy.mjs` — modified (+1 −1)
- `src/srot/srot.mjs` — modified (+1 −1)
- `src/srotm/srotm.mjs` — modified (+1 −1)
- `src/sswap/sswap.mjs` — modified (+1 −1)

</details>

#### fix(utils): error line no reporting fixed

Fixed · [`f8688585`](https://github.com/manit2004/wgblas/commit/f8688585d594abf2967cc0d1e7f292e113730661) · 2026-09-04

**Why:** Shader compile errors reported lines in the concatenated module; map them back to the file and line they came from.

Areas: `src/util`

<details>
<summary>1 file changed, +18 −2</summary>

- `src/util/pipeline.mjs` — modified (+18 −2)

</details>

#### fix(utils): pipeline.mjs caching fixed

Fixed · [`afb87d7c`](https://github.com/manit2004/wgblas/commit/afb87d7ce7fccc2286dc2c864dd65b799824e454) · 2026-09-04

**Why:** Two concurrent calls for the same uncached shader compiled it twice; cache the in-flight promise so they share one compile.

Areas: `src/util`

<details>
<summary>1 file changed, +8 −1</summary>

- `src/util/pipeline.mjs` — modified (+8 −1)

</details>

#### fix(utils): dead weakmap removed in compute.mjs

Fixed · [`ac4038e8`](https://github.com/manit2004/wgblas/commit/ac4038e85e48e1f3a1d5df82be18d15469d09b77) · 2026-09-04

**Why:** Remove an unused WeakMap from compute.mjs.

Areas: `src/util`

<details>
<summary>1 file changed, +0 −5</summary>

- `src/util/compute.mjs` — modified (+0 −5)

</details>

#### fix(strsm): alpha==0 case handled

Fixed · [`aefb4b10`](https://github.com/manit2004/wgblas/commit/aefb4b106d2a882d1183b6dadcfb9827801fa72a) · 2026-09-04

**Why:** At alpha = 0, strsm scaled B by zero, so NaN or Inf already in B leaked through as NaN; BLAS says the result is then exactly zero and B is not read.

Areas: `tests/strsm` (2), `src/strsm`, `tests/helpers`

<details>
<summary>4 files changed, +61 −4</summary>

- `src/strsm/strsm.mjs` — modified (+37 −3)
- `tests/helpers/stdlib.js` — modified (+5 −0)
- `tests/strsm/helpers.js` — modified (+5 −1)
- `tests/strsm/src/test.strsm.js` — modified (+14 −0)

</details>

#### docs: regenerate docs

Documentation · [`5d4054f0`](https://github.com/manit2004/wgblas/commit/5d4054f0bfd8ff3ec37d30cff939456d670ca1c9) · 2026-09-02

**Why:** Rebuild the docs.

Areas: `docs` (704), `assets` (142), `benchmarks/bench-result` (11)

<details>
<summary>857 files changed, +26752 −12695</summary>

- `assets/benchmarks/` — 142 generated files: 126 added, 16 modified (+4693 −201)
- `benchmarks/bench-result/` — 11 generated files: 10 modified, 1 added (+1410 −74)
- `docs/` — 704 generated files: 577 modified, 127 added (+20649 −12420)

</details>

#### feat(ddot): benchmarks added

Added · [`a054c647`](https://github.com/manit2004/wgblas/commit/a054c647aeda851e5f565e54855087c4b3a952ed) · 2026-09-02

**Why:** Benchmark ddot against cuBLAS, with a stride sweep.

Areas: `benchmarks/ddot` (5), `benchmarks/results` (4)

<details>
<summary>9 files changed, +817 −0</summary>

- `benchmarks/ddot/cuda/Makefile` — added (+16 −0)
- `benchmarks/ddot/cuda/ddot.c` — added (+86 −0)
- `benchmarks/ddot/cuda/stride.ddot.c` — added (+135 −0)
- `benchmarks/ddot/wgblas/ddot.js` — added (+63 −0)
- `benchmarks/ddot/wgblas/stride.ddot.js` — added (+88 −0)
- `benchmarks/results/` — 4 generated files: 4 added (+429 −0)

</details>

#### feat(ddot): ddot examples added and docs regenerated

Added · [`84cf92d0`](https://github.com/manit2004/wgblas/commit/84cf92d02ebafcbdc439fa57567acc5f4bf905e1) · 2026-09-02

**Why:** Add ddot's examples and rebuild the docs.

Areas: `docs` (130), `examples/ddot` (3)

<details>
<summary>133 files changed, +689 −251</summary>

- `examples/ddot/ddot.js` — added (+16 −0)
- `examples/ddot/gpu.ddot.js` — added (+23 −0)
- `examples/ddot/web/ddot.html` — added (+33 −0)
- `docs/` — 130 generated files: 128 modified, 2 added (+617 −251)

</details>

#### feat(ddot): added tests

Added · [`bfd4b82b`](https://github.com/manit2004/wgblas/commit/bfd4b82bbd77028a7fd7b136b547569e546b3c5a) · 2026-09-02

**Why:** Test ddot against @stdlib, which exposed that the double-double multiply split kept one mantissa bit too many, so partial products weren't exact in f32.

Areas: `tests/ddot` (4), `package-lock.json`, `package.json`, `src/shaders`, `tests/helpers`

<details>
<summary>8 files changed, +271 −1</summary>

- `package-lock.json` — modified (+41 −0)
- `package.json` — modified (+1 −0)
- `src/shaders/f64/utils/multiply.wgsl` — modified (+5 −1)
- `tests/ddot/edge-cases.json` — added (+13 −0)
- `tests/ddot/helpers.js` — added (+17 −0)
- `tests/ddot/src/gpustorage.ddot.js` — added (+91 −0)
- `tests/ddot/src/test.ddot.js` — added (+101 −0)
- `tests/helpers/stdlib.js` — modified (+2 −0)

</details>

#### feat(ddot): core added for ddot with ts declarations

Added · [`358a0e70`](https://github.com/manit2004/wgblas/commit/358a0e7012e0f2481af66b415c57f14df701dec7) · 2026-09-01

**Why:** Add ddot (double-precision dot product) using double-double arithmetic.

Areas: `src/ddot` (2), `src/shaders` (2), `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>9 files changed, +356 −3</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+4 −3)
- `src/ddot/ddot.d.mts` — added (+62 −0)
- `src/ddot/ddot.mjs` — added (+165 −0)
- `src/shaders/ddot.wgsl` — added (+106 −0)
- `src/shaders/index.mjs` — modified (+12 −0)
- `tsconfig.json` — modified (+1 −0)

</details>

#### fix(f64add): dead code removed

Fixed · [`ac04d539`](https://github.com/manit2004/wgblas/commit/ac04d5399311850e2049efb1668e4d1585472a45) · 2026-09-01

**Why:** Remove the old bit-exact f64 adder, unused since the switch to double-double.

Areas: `src/shaders`

<details>
<summary>1 file changed, +0 −281</summary>

- `src/shaders/f64add.wgsl` — deleted (+0 −281)

</details>

#### perf(all level): roofline chart added

Performance · [`d695b3b2`](https://github.com/manit2004/wgblas/commit/d695b3b2891bbe079fc5ed5e471f21cf549c9322) · 2026-08-31

**Why:** Add a roofline chart from measured peak bandwidth and FMA throughput, showing how close each routine gets to the hardware limit, with zoomable charts in the docs.

Areas: `docs` (143), `benchmarks/results` (23), `assets` (17), `benchmarks/bench-result` (4), `benchmarks/roofline` (2), `scripts` (2)

<details>
<summary>191 files changed, +6968 −666</summary>

- `assets/docs/runner.js` — modified (+180 −0)
- `benchmarks/roofline/wgblas/bandwidth.js` — added (+223 −0)
- `benchmarks/roofline/wgblas/fma.js` — added (+137 −0)
- `scripts/gen-bench-tables.py` — modified (+79 −2)
- `scripts/roofline.py` — added (+670 −0)
- `assets/benchmarks/` — 16 generated files: 12 modified, 4 added (+351 −136)
- `benchmarks/bench-result/` — 4 generated files: 4 modified (+155 −51)
- `benchmarks/results/` — 23 generated files: 23 added (+3704 −0)
- `docs/` — 143 generated files: 139 modified, 4 added (+1469 −477)

</details>

#### perf(all level): odd strides added

Performance · [`9aa0eca6`](https://github.com/manit2004/wgblas/commit/9aa0eca6d09d6e67e87116d62b4fddcb6dd33e8c) · 2026-08-29

**Why:** Power-of-two strides hit cache-alignment effects that odd ones don't; add odd strides to the sweeps.

Areas: `benchmarks/dasum` (2), `benchmarks/idamax` (2), `benchmarks/isamax` (2), `benchmarks/sasum` (2), `benchmarks/saxpy` (2), `benchmarks/scopy` (2), `benchmarks/sdot` (2), `benchmarks/sgemv` (2), and 12 more

<details>
<summary>39 files changed, +469 −176</summary>

- `assets/routines/params.json` — modified (+174 −27)
- `benchmarks/dasum/cuda/stride.dasum.c` — modified (+9 −4)
- `benchmarks/dasum/wgblas/stride.dasum.js` — modified (+9 −4)
- `benchmarks/idamax/cuda/stride.idamax.c` — modified (+9 −4)
- `benchmarks/idamax/wgblas/stride.idamax.js` — modified (+9 −4)
- `benchmarks/isamax/cuda/stride.isamax.c` — modified (+9 −4)
- `benchmarks/isamax/wgblas/stride.isamax.js` — modified (+9 −4)
- `benchmarks/sasum/cuda/stride.sasum.c` — modified (+9 −4)
- `benchmarks/sasum/wgblas/stride.sasum.js` — modified (+9 −4)
- `benchmarks/saxpy/cuda/stride.saxpy.c` — modified (+9 −4)
- `benchmarks/saxpy/wgblas/stride.saxpy.js` — modified (+9 −4)
- `benchmarks/scopy/cuda/stride.scopy.c` — modified (+9 −4)
- `benchmarks/scopy/wgblas/stride.scopy.js` — modified (+9 −4)
- `benchmarks/sdot/cuda/stride.sdot.c` — modified (+9 −4)
- `benchmarks/sdot/wgblas/stride.sdot.js` — modified (+9 −4)
- `benchmarks/sgemv/cuda/stride.sgemv.c` — modified (+9 −8)
- `benchmarks/sgemv/wgblas/stride.sgemv.js` — modified (+10 −9)
- `benchmarks/sger/cuda/stride.sger.c` — modified (+5 −3)
- `benchmarks/sger/wgblas/stride.sger.js` — modified (+5 −3)
- `benchmarks/snrm2/cuda/stride.snrm2.c` — modified (+9 −4)
- `benchmarks/snrm2/wgblas/stride.snrm2.js` — modified (+9 −4)
- `benchmarks/srot/cuda/stride.srot.c` — modified (+9 −4)
- `benchmarks/srot/wgblas/stride.srot.js` — modified (+9 −4)
- `benchmarks/srotm/cuda/stride.srotm.c` — modified (+9 −4)
- `benchmarks/srotm/wgblas/stride.srotm.js` — modified (+9 −4)
- `benchmarks/sscal/cuda/stride.sscal.c` — modified (+9 −4)
- `benchmarks/sscal/wgblas/stride.sscal.js` — modified (+9 −4)
- `benchmarks/sswap/cuda/stride.sswap.c` — modified (+9 −4)
- `benchmarks/sswap/wgblas/stride.sswap.js` — modified (+9 −4)
- `benchmarks/ssymv/cuda/stride.ssymv.c` — modified (+5 −3)
- `benchmarks/ssymv/wgblas/stride.ssymv.js` — modified (+5 −3)
- `benchmarks/ssyr/cuda/stride.ssyr.c` — modified (+5 −3)
- `benchmarks/ssyr/wgblas/stride.ssyr.js` — modified (+5 −3)
- `benchmarks/ssyr2/cuda/stride.ssyr2.c` — modified (+5 −3)
- `benchmarks/ssyr2/wgblas/stride.ssyr2.js` — modified (+5 −3)
- `benchmarks/strmv/cuda/stride.strmv.c` — modified (+5 −3)
- `benchmarks/strmv/wgblas/stride.strmv.js` — modified (+5 −3)
- `benchmarks/strsv/cuda/stride.strsv.c` — modified (+5 −3)
- `benchmarks/strsv/wgblas/stride.strsv.js` — modified (+5 −3)

</details>

#### perf(all level): all mjs files svg generated with docs

Performance · [`94b3c8b8`](https://github.com/manit2004/wgblas/commit/94b3c8b817f43cb4ef1c93fb41a9e3148ba31383) · 2026-08-29

**Why:** Generate charts for every sweep and rebuild the docs.

Areas: `docs` (1157), `assets` (1006), `benchmarks/bench-result` (26), `scripts`

<details>
<summary>2190 files changed, +100880 −24204</summary>

- `scripts/gen-bench-tables.py` — modified (+39 −9)
- `assets/benchmarks/` — 1006 generated files: 568 added, 438 modified (+30664 −7086)
- `benchmarks/bench-result/` — 26 generated files: 26 modified (+7640 −1647)
- `docs/` — 1157 generated files: 608 added, 549 modified (+62537 −15462)

</details>

#### perf(all level): json files added for cuda benchmarks

Performance · [`a4bd1c88`](https://github.com/manit2004/wgblas/commit/a4bd1c8875e718aa78a72d00dfe4307463e2a44a) · 2026-08-29

**Why:** Add the cuBLAS sweep results, skipping sizes whose host staging arrays wouldn't fit in RAM.

Areas: `benchmarks/results` (58), `benchmarks/ssymm` (7), `benchmarks/strmm` (7), `benchmarks/strsm` (7), `benchmarks/ssyr2k` (5), `benchmarks/strsv` (5), `benchmarks/ssymv` (4), `benchmarks/ssyrk` (4), and 19 more

<details>
<summary>129 files changed, +2776 −380</summary>

- `benchmarks/dasum/cuda/stride.dasum.c` — modified (+9 −0)
- `benchmarks/idamax/cuda/stride.idamax.c` — modified (+9 −0)
- `benchmarks/isamax/cuda/stride.isamax.c` — modified (+11 −0)
- `benchmarks/sasum/cuda/stride.sasum.c` — modified (+11 −0)
- `benchmarks/saxpy/cuda/alpha.saxpy.c` — modified (+11 −0)
- `benchmarks/saxpy/cuda/stride.saxpy.c` — modified (+11 −0)
- `benchmarks/scopy/cuda/stride.scopy.c` — modified (+11 −0)
- `benchmarks/sdot/cuda/stride.sdot.c` — modified (+11 −0)
- `benchmarks/sgemm/cuda/alpha.sgemm.c` — modified (+11 −0)
- `benchmarks/sgemm/cuda/beta.sgemm.c` — modified (+11 −0)
- `benchmarks/sgemm/cuda/ldc.sgemm.c` — modified (+11 −0)
- `benchmarks/sgemv/cuda/alpha.sgemv.c` — modified (+11 −0)
- `benchmarks/sgemv/cuda/beta.sgemv.c` — modified (+11 −0)
- `benchmarks/sgemv/cuda/lda.sgemv.c` — modified (+11 −0)
- `benchmarks/sger/cuda/alpha.sger.c` — modified (+11 −0)
- `benchmarks/sger/cuda/stride.sger.c` — modified (+11 −0)
- `benchmarks/snrm2/cuda/stride.snrm2.c` — modified (+11 −0)
- `benchmarks/srot/cuda/cosine.srot.c` — modified (+11 −0)
- `benchmarks/srot/cuda/sine.srot.c` — modified (+11 −0)
- `benchmarks/srot/cuda/stride.srot.c` — modified (+11 −0)
- `benchmarks/srotm/cuda/stride.srotm.c` — modified (+11 −0)
- `benchmarks/sscal/cuda/alpha.sscal.c` — modified (+11 −0)
- `benchmarks/sscal/cuda/stride.sscal.c` — modified (+11 −0)
- `benchmarks/sswap/cuda/stride.sswap.c` — modified (+11 −0)
- `benchmarks/ssymm/cuda/alpha.ssymm.c` — modified (+11 −0)
- `benchmarks/ssymm/cuda/beta.ssymm.c` — modified (+11 −0)
- `benchmarks/ssymm/cuda/lda.ssymm.c` — modified (+11 −0)
- `benchmarks/ssymm/cuda/ldb.ssymm.c` — modified (+11 −0)
- `benchmarks/ssymm/cuda/ldc.ssymm.c` — modified (+11 −0)
- `benchmarks/ssymm/cuda/side.ssymm.c` — modified (+11 −0)
- `benchmarks/ssymm/cuda/uplo.ssymm.c` — modified (+11 −0)
- `benchmarks/ssymv/cuda/alpha.ssymv.c` — modified (+11 −0)
- `benchmarks/ssymv/cuda/beta.ssymv.c` — modified (+11 −0)
- `benchmarks/ssymv/cuda/stride.ssymv.c` — modified (+11 −0)
- `benchmarks/ssymv/cuda/uplo.ssymv.c` — modified (+11 −0)
- `benchmarks/ssyr/cuda/alpha.ssyr.c` — modified (+11 −0)
- `benchmarks/ssyr/cuda/stride.ssyr.c` — modified (+11 −0)
- `benchmarks/ssyr2/cuda/alpha.ssyr2.c` — modified (+11 −0)
- `benchmarks/ssyr2/cuda/stride.ssyr2.c` — modified (+11 −0)
- `benchmarks/ssyr2k/cuda/alpha.ssyr2k.c` — modified (+11 −0)
- `benchmarks/ssyr2k/cuda/beta.ssyr2k.c` — modified (+11 −0)
- `benchmarks/ssyr2k/cuda/ldb.ssyr2k.c` — modified (+11 −0)
- `benchmarks/ssyr2k/cuda/ldc.ssyr2k.c` — modified (+11 −0)
- `benchmarks/ssyr2k/cuda/uplo.ssyr2k.c` — modified (+11 −0)
- `benchmarks/ssyrk/cuda/alpha.ssyrk.c` — modified (+11 −0)
- `benchmarks/ssyrk/cuda/beta.ssyrk.c` — modified (+11 −0)
- `benchmarks/ssyrk/cuda/ldc.ssyrk.c` — modified (+11 −0)
- `benchmarks/ssyrk/cuda/uplo.ssyrk.c` — modified (+11 −0)
- `benchmarks/strmm/cuda/alpha.strmm.c` — modified (+11 −0)
- `benchmarks/strmm/cuda/diag.strmm.c` — modified (+11 −0)
- `benchmarks/strmm/cuda/lda.strmm.c` — modified (+11 −0)
- `benchmarks/strmm/cuda/ldb.strmm.c` — modified (+11 −0)
- `benchmarks/strmm/cuda/side.strmm.c` — modified (+11 −0)
- `benchmarks/strmm/cuda/transA.strmm.c` — modified (+11 −0)
- `benchmarks/strmm/cuda/uplo.strmm.c` — modified (+11 −0)
- `benchmarks/strmv/cuda/diag.strmv.c` — modified (+11 −0)
- `benchmarks/strmv/cuda/stride.strmv.c` — modified (+11 −0)
- `benchmarks/strmv/cuda/uplo.strmv.c` — modified (+11 −0)
- `benchmarks/strsm/cuda/alpha.strsm.c` — modified (+11 −0)
- `benchmarks/strsm/cuda/diag.strsm.c` — modified (+11 −0)
- `benchmarks/strsm/cuda/lda.strsm.c` — modified (+11 −0)
- `benchmarks/strsm/cuda/ldb.strsm.c` — modified (+11 −0)
- `benchmarks/strsm/cuda/side.strsm.c` — modified (+11 −0)
- `benchmarks/strsm/cuda/transA.strsm.c` — modified (+11 −0)
- `benchmarks/strsm/cuda/uplo.strsm.c` — modified (+11 −0)
- `benchmarks/strsv/cuda/diag.strsv.c` — modified (+11 −0)
- `benchmarks/strsv/cuda/lda.strsv.c` — modified (+11 −0)
- `benchmarks/strsv/cuda/stride.strsv.c` — modified (+11 −0)
- `benchmarks/strsv/cuda/trans.strsv.c` — modified (+11 −0)
- `benchmarks/strsv/cuda/uplo.strsv.c` — modified (+11 −0)
- `benchmarks/utils/helpers.h` — modified (+26 −0)
- `benchmarks/results/` — 58 generated files: 46 added, 12 modified (+1984 −380)

</details>

#### perf(all level): json files added for benchmarks

Performance · [`eb5fc6a3`](https://github.com/manit2004/wgblas/commit/eb5fc6a3c86a3281357a8aebfd3c479ae357db28) · 2026-08-29

**Why:** Add the sweep results.

Areas: `benchmarks/results` (80)

<details>
<summary>80 files changed, +13232 −626</summary>

- `benchmarks/results/` — 80 generated files: 66 added, 14 modified (+13232 −626)

</details>

#### perf(level 3): sweep companions added for level 3

Performance · [`efd3a6ba`](https://github.com/manit2004/wgblas/commit/efd3a6baaf1f5b354792280d485f56d4209a2841) · 2026-08-29

**Why:** Add the same sweeps for Level 3.

Areas: `assets` (48), `benchmarks/results` (17), `benchmarks/ssymm` (16), `benchmarks/strmm` (16), `benchmarks/strsm` (16), `benchmarks/ssyr2k` (12), `benchmarks/ssyrk` (10), `benchmarks/sgemmtr` (9), and 14 more

<details>
<summary>176 files changed, +11501 −238</summary>

- `benchmarks/saxpy/cuda/alpha.saxpy.c` — modified (+1 −1)
- `benchmarks/sgemm/cuda/Makefile` — modified (+13 −4)
- `benchmarks/sgemm/cuda/alpha.sgemm.c` — added (+122 −0)
- `benchmarks/sgemm/cuda/beta.sgemm.c` — added (+121 −0)
- `benchmarks/sgemm/cuda/ldc.sgemm.c` — added (+121 −0)
- `benchmarks/sgemm/wgblas/alpha.sgemm.js` — added (+78 −0)
- `benchmarks/sgemm/wgblas/beta.sgemm.js` — added (+78 −0)
- `benchmarks/sgemm/wgblas/layout.sgemm.js` — added (+78 −0)
- `benchmarks/sgemm/wgblas/ldc.sgemm.js` — added (+77 −0)
- `benchmarks/sgemmtr/wgblas/alpha.sgemmtr.js` — added (+78 −0)
- `benchmarks/sgemmtr/wgblas/beta.sgemmtr.js` — added (+78 −0)
- `benchmarks/sgemmtr/wgblas/layout.sgemmtr.js` — added (+78 −0)
- `benchmarks/sgemmtr/wgblas/lda.sgemmtr.js` — added (+77 −0)
- `benchmarks/sgemmtr/wgblas/ldb.sgemmtr.js` — added (+77 −0)
- `benchmarks/sgemmtr/wgblas/ldc.sgemmtr.js` — added (+77 −0)
- `benchmarks/sgemmtr/wgblas/transA.sgemmtr.js` — added (+77 −0)
- `benchmarks/sgemmtr/wgblas/transB.sgemmtr.js` — added (+77 −0)
- `benchmarks/sgemmtr/wgblas/uplo.sgemmtr.js` — added (+77 −0)
- `benchmarks/sgemv/cuda/alpha.sgemv.c` — modified (+1 −1)
- `benchmarks/sgemv/cuda/beta.sgemv.c` — modified (+1 −1)
- `benchmarks/sger/cuda/alpha.sger.c` — modified (+1 −1)
- `benchmarks/srot/cuda/cosine.srot.c` — modified (+1 −1)
- `benchmarks/srot/cuda/sine.srot.c` — modified (+1 −1)
- `benchmarks/sscal/cuda/alpha.sscal.c` — modified (+1 −1)
- `benchmarks/ssymm/cuda/Makefile` — modified (+22 −1)
- `benchmarks/ssymm/cuda/alpha.ssymm.c` — added (+122 −0)
- `benchmarks/ssymm/cuda/beta.ssymm.c` — added (+121 −0)
- `benchmarks/ssymm/cuda/lda.ssymm.c` — added (+120 −0)
- `benchmarks/ssymm/cuda/ldb.ssymm.c` — added (+120 −0)
- `benchmarks/ssymm/cuda/ldc.ssymm.c` — added (+121 −0)
- `benchmarks/ssymm/cuda/side.ssymm.c` — added (+121 −0)
- `benchmarks/ssymm/cuda/uplo.ssymm.c` — added (+121 −0)
- `benchmarks/ssymm/wgblas/alpha.ssymm.js` — added (+78 −0)
- `benchmarks/ssymm/wgblas/beta.ssymm.js` — added (+78 −0)
- `benchmarks/ssymm/wgblas/layout.ssymm.js` — added (+78 −0)
- `benchmarks/ssymm/wgblas/lda.ssymm.js` — added (+77 −0)
- `benchmarks/ssymm/wgblas/ldb.ssymm.js` — added (+77 −0)
- `benchmarks/ssymm/wgblas/ldc.ssymm.js` — added (+77 −0)
- `benchmarks/ssymm/wgblas/side.ssymm.js` — added (+77 −0)
- `benchmarks/ssymm/wgblas/uplo.ssymm.js` — added (+77 −0)
- `benchmarks/ssymv/cuda/alpha.ssymv.c` — modified (+1 −1)
- `benchmarks/ssymv/cuda/beta.ssymv.c` — modified (+1 −1)
- `benchmarks/ssymv/cuda/uplo.ssymv.c` — modified (+1 −1)
- `benchmarks/ssyr/cuda/alpha.ssyr.c` — modified (+1 −1)
- `benchmarks/ssyr2/cuda/alpha.ssyr2.c` — modified (+1 −1)
- `benchmarks/ssyr2k/cuda/Makefile` — modified (+18 −3)
- `benchmarks/ssyr2k/cuda/alpha.ssyr2k.c` — added (+122 −0)
- `benchmarks/ssyr2k/cuda/beta.ssyr2k.c` — added (+121 −0)
- `benchmarks/ssyr2k/cuda/ldb.ssyr2k.c` — added (+120 −0)
- `benchmarks/ssyr2k/cuda/ldc.ssyr2k.c` — added (+121 −0)
- `benchmarks/ssyr2k/cuda/uplo.ssyr2k.c` — added (+121 −0)
- `benchmarks/ssyr2k/wgblas/alpha.ssyr2k.js` — added (+78 −0)
- `benchmarks/ssyr2k/wgblas/beta.ssyr2k.js` — added (+78 −0)
- `benchmarks/ssyr2k/wgblas/layout.ssyr2k.js` — added (+78 −0)
- `benchmarks/ssyr2k/wgblas/ldb.ssyr2k.js` — added (+77 −0)
- `benchmarks/ssyr2k/wgblas/ldc.ssyr2k.js` — added (+77 −0)
- `benchmarks/ssyr2k/wgblas/uplo.ssyr2k.js` — added (+77 −0)
- `benchmarks/ssyrk/cuda/Makefile` — modified (+15 −3)
- `benchmarks/ssyrk/cuda/alpha.ssyrk.c` — added (+115 −0)
- `benchmarks/ssyrk/cuda/beta.ssyrk.c` — added (+114 −0)
- `benchmarks/ssyrk/cuda/ldc.ssyrk.c` — added (+114 −0)
- `benchmarks/ssyrk/cuda/uplo.ssyrk.c` — added (+114 −0)
- `benchmarks/ssyrk/wgblas/alpha.ssyrk.js` — added (+75 −0)
- `benchmarks/ssyrk/wgblas/beta.ssyrk.js` — added (+75 −0)
- `benchmarks/ssyrk/wgblas/layout.ssyrk.js` — added (+75 −0)
- `benchmarks/ssyrk/wgblas/ldc.ssyrk.js` — added (+74 −0)
- `benchmarks/ssyrk/wgblas/uplo.ssyrk.js` — added (+74 −0)
- `benchmarks/strmm/cuda/Makefile` — modified (+22 −1)
- `benchmarks/strmm/cuda/alpha.strmm.c` — added (+122 −0)
- `benchmarks/strmm/cuda/diag.strmm.c` — added (+122 −0)
- `benchmarks/strmm/cuda/lda.strmm.c` — added (+120 −0)
- `benchmarks/strmm/cuda/ldb.strmm.c` — added (+120 −0)
- `benchmarks/strmm/cuda/side.strmm.c` — added (+121 −0)
- `benchmarks/strmm/cuda/transA.strmm.c` — added (+121 −0)
- `benchmarks/strmm/cuda/uplo.strmm.c` — added (+121 −0)
- `benchmarks/strmm/wgblas/alpha.strmm.js` — added (+82 −0)
- `benchmarks/strmm/wgblas/diag.strmm.js` — added (+81 −0)
- `benchmarks/strmm/wgblas/layout.strmm.js` — added (+82 −0)
- `benchmarks/strmm/wgblas/lda.strmm.js` — added (+81 −0)
- `benchmarks/strmm/wgblas/ldb.strmm.js` — added (+81 −0)
- `benchmarks/strmm/wgblas/side.strmm.js` — added (+81 −0)
- `benchmarks/strmm/wgblas/transA.strmm.js` — added (+81 −0)
- `benchmarks/strmm/wgblas/uplo.strmm.js` — added (+81 −0)
- `benchmarks/strmv/cuda/diag.strmv.c` — modified (+1 −1)
- `benchmarks/strmv/cuda/uplo.strmv.c` — modified (+1 −1)
- `benchmarks/strsm/cuda/Makefile` — modified (+22 −1)
- `benchmarks/strsm/cuda/alpha.strsm.c` — added (+117 −0)
- `benchmarks/strsm/cuda/diag.strsm.c` — added (+117 −0)
- `benchmarks/strsm/cuda/lda.strsm.c` — added (+115 −0)
- `benchmarks/strsm/cuda/ldb.strsm.c` — added (+115 −0)
- `benchmarks/strsm/cuda/side.strsm.c` — added (+116 −0)
- `benchmarks/strsm/cuda/transA.strsm.c` — added (+116 −0)
- `benchmarks/strsm/cuda/uplo.strsm.c` — added (+116 −0)
- `benchmarks/strsm/wgblas/alpha.strsm.js` — added (+82 −0)
- `benchmarks/strsm/wgblas/diag.strsm.js` — added (+81 −0)
- `benchmarks/strsm/wgblas/layout.strsm.js` — added (+82 −0)
- `benchmarks/strsm/wgblas/lda.strsm.js` — added (+81 −0)
- `benchmarks/strsm/wgblas/ldb.strsm.js` — added (+81 −0)
- `benchmarks/strsm/wgblas/side.strsm.js` — added (+81 −0)
- `benchmarks/strsm/wgblas/transA.strsm.js` — added (+81 −0)
- `benchmarks/strsm/wgblas/uplo.strsm.js` — added (+81 −0)
- `benchmarks/strsv/cuda/diag.strsv.c` — modified (+1 −1)
- `benchmarks/strsv/cuda/trans.strsv.c` — modified (+1 −1)
- `benchmarks/strsv/cuda/uplo.strsv.c` — modified (+1 −1)
- `benchmarks/utils/helpers.h` — modified (+37 −6)
- `scripts/gen-bench-tables.py` — modified (+168 −0)
- `assets/benchmarks/` — 48 generated files: 40 added, 8 modified (+1769 −123)
- `benchmarks/bench-result/` — 5 generated files: 5 modified (+449 −25)
- `benchmarks/results/` — 17 generated files: 15 added, 2 modified (+1254 −54)

</details>

#### perf(level 1 &2): bench sweep c and js file added

Performance · [`77034ed1`](https://github.com/manit2004/wgblas/commit/77034ed11c245db850f48784d515d9dd21487021) · 2026-08-29

**Why:** Add alpha, beta, lda and layout sweeps for Level 1 and 2, with cuBLAS equivalents.

Areas: `benchmarks/strsv` (12), `benchmarks/ssymv` (10), `benchmarks/sgemv` (8), `benchmarks/strmv` (8), `benchmarks/results` (7), `benchmarks/sger` (6), `benchmarks/ssyr` (6), `benchmarks/ssyr2` (6), and 4 more

<details>
<summary>71 files changed, +5814 −25</summary>

- `benchmarks/saxpy/cuda/Makefile` — modified (+4 −1)
- `benchmarks/saxpy/cuda/alpha.saxpy.c` — added (+109 −0)
- `benchmarks/sgemv/cuda/Makefile` — modified (+13 −4)
- `benchmarks/sgemv/cuda/alpha.sgemv.c` — added (+116 −0)
- `benchmarks/sgemv/cuda/beta.sgemv.c` — added (+114 −0)
- `benchmarks/sgemv/cuda/lda.sgemv.c` — added (+114 −0)
- `benchmarks/sgemv/wgblas/alpha.sgemv.js` — added (+78 −0)
- `benchmarks/sgemv/wgblas/beta.sgemv.js` — added (+77 −0)
- `benchmarks/sgemv/wgblas/layout.sgemv.js` — added (+77 −0)
- `benchmarks/sgemv/wgblas/lda.sgemv.js` — added (+77 −0)
- `benchmarks/sger/cuda/Makefile` — modified (+9 −3)
- `benchmarks/sger/cuda/alpha.sger.c` — added (+115 −0)
- `benchmarks/sger/cuda/stride.sger.c` — added (+113 −0)
- `benchmarks/sger/wgblas/alpha.sger.js` — added (+78 −0)
- `benchmarks/sger/wgblas/layout.sger.js` — added (+77 −0)
- `benchmarks/sger/wgblas/stride.sger.js` — added (+77 −0)
- `benchmarks/srot/cuda/Makefile` — modified (+7 −1)
- `benchmarks/srot/cuda/cosine.srot.c` — added (+108 −0)
- `benchmarks/srot/cuda/sine.srot.c` — added (+108 −0)
- `benchmarks/sscal/cuda/Makefile` — modified (+4 −1)
- `benchmarks/sscal/cuda/alpha.sscal.c` — added (+103 −0)
- `benchmarks/ssymv/cuda/Makefile` — modified (+15 −3)
- `benchmarks/ssymv/cuda/alpha.ssymv.c` — added (+116 −0)
- `benchmarks/ssymv/cuda/beta.ssymv.c` — added (+114 −0)
- `benchmarks/ssymv/cuda/stride.ssymv.c` — added (+114 −0)
- `benchmarks/ssymv/cuda/uplo.ssymv.c` — added (+115 −0)
- `benchmarks/ssymv/wgblas/alpha.ssymv.js` — added (+78 −0)
- `benchmarks/ssymv/wgblas/beta.ssymv.js` — added (+77 −0)
- `benchmarks/ssymv/wgblas/layout.ssymv.js` — added (+77 −0)
- `benchmarks/ssymv/wgblas/stride.ssymv.js` — added (+77 −0)
- `benchmarks/ssymv/wgblas/uplo.ssymv.js` — added (+77 −0)
- `benchmarks/ssyr/cuda/Makefile` — modified (+10 −4)
- `benchmarks/ssyr/cuda/alpha.ssyr.c` — added (+109 −0)
- `benchmarks/ssyr/cuda/stride.ssyr.c` — added (+107 −0)
- `benchmarks/ssyr/wgblas/alpha.ssyr.js` — added (+76 −0)
- `benchmarks/ssyr/wgblas/layout.ssyr.js` — added (+75 −0)
- `benchmarks/ssyr/wgblas/stride.ssyr.js` — added (+75 −0)
- `benchmarks/ssyr2/cuda/Makefile` — modified (+10 −4)
- `benchmarks/ssyr2/cuda/alpha.ssyr2.c` — added (+115 −0)
- `benchmarks/ssyr2/cuda/stride.ssyr2.c` — added (+113 −0)
- `benchmarks/ssyr2/wgblas/alpha.ssyr2.js` — added (+78 −0)
- `benchmarks/ssyr2/wgblas/layout.ssyr2.js` — added (+77 −0)
- `benchmarks/ssyr2/wgblas/stride.ssyr2.js` — added (+77 −0)
- `benchmarks/strmv/cuda/Makefile` — modified (+12 −3)
- `benchmarks/strmv/cuda/diag.strmv.c` — added (+111 −0)
- `benchmarks/strmv/cuda/stride.strmv.c` — added (+110 −0)
- `benchmarks/strmv/cuda/uplo.strmv.c` — added (+111 −0)
- `benchmarks/strmv/wgblas/diag.strmv.js` — added (+83 −0)
- `benchmarks/strmv/wgblas/layout.strmv.js` — added (+84 −0)
- `benchmarks/strmv/wgblas/stride.strmv.js` — added (+84 −0)
- `benchmarks/strmv/wgblas/uplo.strmv.js` — added (+84 −0)
- `benchmarks/strsv/cuda/Makefile` — modified (+16 −1)
- `benchmarks/strsv/cuda/diag.strsv.c` — added (+111 −0)
- `benchmarks/strsv/cuda/lda.strsv.c` — added (+110 −0)
- `benchmarks/strsv/cuda/stride.strsv.c` — added (+110 −0)
- `benchmarks/strsv/cuda/trans.strsv.c` — added (+111 −0)
- `benchmarks/strsv/cuda/uplo.strsv.c` — added (+111 −0)
- `benchmarks/strsv/wgblas/diag.strsv.js` — added (+81 −0)
- `benchmarks/strsv/wgblas/layout.strsv.js` — added (+82 −0)
- `benchmarks/strsv/wgblas/lda.strsv.js` — added (+82 −0)
- `benchmarks/strsv/wgblas/stride.strsv.js` — added (+82 −0)
- `benchmarks/strsv/wgblas/trans.strsv.js` — added (+81 −0)
- `benchmarks/strsv/wgblas/uplo.strsv.js` — added (+82 −0)
- `benchmarks/utils/helpers.h` — modified (+75 −0)
- `benchmarks/results/` — 7 generated files: 7 added (+641 −0)

</details>

#### perf(level 1): sweep companions added for level 1

Performance · [`e396e9f5`](https://github.com/manit2004/wgblas/commit/e396e9f5945804793b8080d7c83670f2db79706f) · 2026-08-29

**Why:** Sweep each routine's scalar arguments too (alpha, c, s), from a table of every routine's parameters, to show where special values change speed.

Areas: `docs` (189), `assets` (66), `benchmarks/results` (4), `benchmarks/bench-result` (3), `benchmarks/srot` (2), `benchmarks`, `benchmarks/saxpy`, `benchmarks/sscal`, and 1 more

<details>
<summary>268 files changed, +6563 −2018</summary>

- `assets/routines/params.json` — added (+73 −0)
- `assets/routines/routine_params.json` — added (+354 −0)
- `benchmarks/bench.mk` — modified (+22 −38)
- `benchmarks/saxpy/wgblas/alpha.saxpy.js` — added (+71 −0)
- `benchmarks/srot/wgblas/cosine.srot.js` — added (+75 −0)
- `benchmarks/srot/wgblas/sine.srot.js` — added (+71 −0)
- `benchmarks/sscal/wgblas/alpha.sscal.js` — added (+70 −0)
- `scripts/gen-bench-tables.py` — modified (+107 −0)
- `assets/benchmarks/` — 64 generated files: 40 added, 24 modified (+1627 −569)
- `benchmarks/bench-result/` — 3 generated files: 3 modified (+466 −114)
- `benchmarks/results/` — 4 generated files: 4 added (+528 −0)
- `docs/` — 189 generated files: 149 modified, 40 added (+3099 −1297)

</details>

#### feat(level 3): eyeballable examples added with math eqns

Added · [`f7b12c4e`](https://github.com/manit2004/wgblas/commit/f7b12c4e81c74417102ada9e25102cf24d0fe88c) · 2026-08-28

**Why:** Do the same for the Level 3 examples.

Areas: `docs` (122), `examples/sgemm` (3), `examples/sgemmtr` (3), `examples/ssymm` (3), `examples/ssyr2k` (3), `examples/ssyrk` (3), `examples/strmm` (3), `examples/strsm` (3), and 7 more

<details>
<summary>150 files changed, +679 −638</summary>

- `examples/sgemm/gpu.sgemm.js` — modified (+18 −17)
- `examples/sgemm/sgemm.js` — modified (+22 −13)
- `examples/sgemm/web/sgemm.html` — modified (+22 −12)
- `examples/sgemmtr/gpu.sgemmtr.js` — modified (+16 −21)
- `examples/sgemmtr/sgemmtr.js` — modified (+19 −24)
- `examples/sgemmtr/web/sgemmtr.html` — modified (+19 −12)
- `examples/ssymm/gpu.ssymm.js` — modified (+21 −24)
- `examples/ssymm/ssymm.js` — modified (+22 −24)
- `examples/ssymm/web/ssymm.html` — modified (+22 −12)
- `examples/ssyr2k/gpu.ssyr2k.js` — modified (+18 −23)
- `examples/ssyr2k/ssyr2k.js` — modified (+21 −25)
- `examples/ssyr2k/web/ssyr2k.html` — modified (+22 −12)
- `examples/ssyrk/gpu.ssyrk.js` — modified (+17 −20)
- `examples/ssyrk/ssyrk.js` — modified (+19 −22)
- `examples/ssyrk/web/ssyrk.html` — modified (+19 −10)
- `examples/strmm/gpu.strmm.js` — modified (+20 −23)
- `examples/strmm/strmm.js` — modified (+20 −24)
- `examples/strmm/web/strmm.html` — modified (+21 −11)
- `examples/strsm/gpu.strsm.js` — modified (+17 −23)
- `examples/strsm/strsm.js` — modified (+20 −23)
- `examples/strsm/web/strsm.html` — modified (+21 −11)
- `src/sgemm/sgemm.d.mts` — modified (+2 −2)
- `src/sgemmtr/sgemmtr.d.mts` — modified (+3 −2)
- `src/ssymm/ssymm.d.mts` — modified (+5 −4)
- `src/ssyr2k/ssyr2k.d.mts` — modified (+3 −2)
- `src/ssyrk/ssyrk.d.mts` — modified (+3 −2)
- `src/strmm/strmm.d.mts` — modified (+5 −4)
- `src/strsm/strsm.d.mts` — modified (+6 −4)
- `docs/` — 122 generated files: 122 modified (+236 −232)

</details>

#### feat(level 2): all eyeballable examples added with math expressions

Added · [`758d096c`](https://github.com/manit2004/wgblas/commit/758d096c3cc9dfa9c88273d120c952ceb74962a9) · 2026-08-28

**Why:** Give the Level 2 examples small hardcoded inputs and the formula they compute, so results can be checked by eye.

Areas: `docs` (122), `examples/sgemv` (3), `examples/sger` (3), `examples/ssymv` (3), `examples/ssyr` (3), `examples/ssyr2` (3), `examples/strmv` (3), `examples/strsv` (3), and 7 more

<details>
<summary>150 files changed, +575 −588</summary>

- `examples/sgemv/gpu.sgemv.js` — modified (+16 −15)
- `examples/sgemv/sgemv.js` — modified (+14 −11)
- `examples/sgemv/web/sgemv.html` — modified (+15 −11)
- `examples/sger/gpu.sger.js` — modified (+11 −26)
- `examples/sger/sger.js` — modified (+14 −22)
- `examples/sger/web/sger.html` — modified (+14 −23)
- `examples/ssymv/gpu.ssymv.js` — modified (+15 −16)
- `examples/ssymv/ssymv.js` — modified (+18 −11)
- `examples/ssymv/web/ssymv.html` — modified (+17 −11)
- `examples/ssyr/gpu.ssyr.js` — modified (+10 −24)
- `examples/ssyr/ssyr.js` — modified (+13 −20)
- `examples/ssyr/web/ssyr.html` — modified (+13 −21)
- `examples/ssyr2/gpu.ssyr2.js` — modified (+12 −26)
- `examples/ssyr2/ssyr2.js` — modified (+15 −22)
- `examples/ssyr2/web/ssyr2.html` — modified (+15 −23)
- `examples/strmv/gpu.strmv.js` — modified (+14 −16)
- `examples/strmv/strmv.js` — modified (+16 −10)
- `examples/strmv/web/strmv.html` — modified (+17 −10)
- `examples/strsv/gpu.strsv.js` — modified (+13 −13)
- `examples/strsv/strsv.js` — modified (+16 −9)
- `examples/strsv/web/strsv.html` — modified (+16 −9)
- `src/sgemv/sgemv.d.mts` — modified (+2 −2)
- `src/sger/sger.d.mts` — modified (+2 −2)
- `src/ssymv/ssymv.d.mts` — modified (+2 −2)
- `src/ssyr/ssyr.d.mts` — modified (+2 −2)
- `src/ssyr2/ssyr2.d.mts` — modified (+2 −2)
- `src/strmv/strmv.d.mts` — modified (+2 −2)
- `src/strsv/strsv.d.mts` — modified (+5 −3)
- `docs/` — 122 generated files: 122 modified (+254 −224)

</details>

## [2.1.0] — 2026-08-28

33 commits, 2026-08-19 to 2026-08-28 (13 Added, 1 Performance, 13 Fixed, 3 Documentation, 3 Build & CI).

#### 2.1.0

Build & CI · [`35b3d9d6`](https://github.com/manit2004/wgblas/commit/35b3d9d6dfe96f2d3972e3c7ae489b50190b76d8) · 2026-08-28

**Why:** Release 2.1.0: multiple devices, vectorised sgemm, Blue's snrm2, and the beta = 0 fixes.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### fix(isamax, idamax): nan handling done

Fixed · [`8b227ba2`](https://github.com/manit2004/wgblas/commit/8b227ba25bafe6457fc58ed335aac5b2cfe8bd97) · 2026-08-27

**Why:** Document and test how isamax and idamax treat NaN (skipped, with a known difference from CBLAS when x[0] is NaN).

Areas: `src/idamax`, `src/isamax`, `tests/idamax`, `tests/isamax`

<details>
<summary>4 files changed, +88 −0</summary>

- `src/idamax/idamax.d.mts` — modified (+16 −0)
- `src/isamax/isamax.d.mts` — modified (+16 −0)
- `tests/idamax/src/test.idamax.js` — modified (+26 −0)
- `tests/isamax/src/test.isamax.js` — modified (+30 −0)

</details>

#### docs: regenerate docs

Documentation · [`e0f0f0ca`](https://github.com/manit2004/wgblas/commit/e0f0f0cac025e0fed6e700f0e5f4ace65a1675eb) · 2026-08-27

**Why:** Rebuild the docs.

Areas: `docs` (166)

<details>
<summary>166 files changed, +2408 −1484</summary>

- `docs/` — 166 generated files: 151 modified, 15 added (+2408 −1484)

</details>

#### feat(utils): utils tests added

Added · [`682f7ffc`](https://github.com/manit2004/wgblas/commit/682f7ffcca571e3e4acc50856cfe1e122e11d934) · 2026-08-27

**Why:** Add tests for every utility module (buffers, bind groups, compute, pipelines, results, f64), which surfaced a missing check on the maximum storage-buffer size.

Areas: `tests/utils` (10), `src/util` (2), `tests`

<details>
<summary>13 files changed, +856 −13</summary>

- `src/util/buffer.mjs` — modified (+30 −8)
- `src/util/constants.mjs` — modified (+1 −1)
- `tests/tests.mk` — modified (+9 −1)
- `tests/utils/test.benchmark.js` — added (+106 −0)
- `tests/utils/test.bindgroup.js` — added (+123 −0)
- `tests/utils/test.buffer.js` — added (+80 −0)
- `tests/utils/test.compute.js` — added (+124 −0)
- `tests/utils/test.constants.js` — renamed from `tests/constants/src/test.constants.js` (+2 −2)
- `tests/utils/test.device.js` — renamed from `tests/multidevice/src/test.multidevice.js` (+1 −1)
- `tests/utils/test.f64.js` — added (+83 −0)
- `tests/utils/test.pipeline.js` — added (+114 −0)
- `tests/utils/test.result.js` — added (+91 −0)
- `tests/utils/test.workgroup.js` — added (+92 −0)

</details>

#### feat(multidevice): multidevice initialisation allowed

Added · [`dcd89cb2`](https://github.com/manit2004/wgblas/commit/dcd89cb237d1fa3ea636f8eaaa0bb250e885a3e6) · 2026-08-27

**Why:** A single global device prevented using two GPUs at once; pass the device to every routine and bind each GpuVector or GpuMatrix to the device it was created on.

Areas: `src/util` (7), `src/classes` (2), `index.d.mts`, `src/dasum`, `src/idamax`, `src`, `src/isamax`, `src/sasum`, and 24 more

<details>
<summary>39 files changed, +837 −501</summary>

- `index.d.mts` — modified (+30 −16)
- `src/classes/GpuMatrix.mjs` — modified (+17 −10)
- `src/classes/GpuVector.mjs` — modified (+28 −10)
- `src/dasum/dasum.mjs` — modified (+18 −16)
- `src/idamax/idamax.mjs` — modified (+17 −15)
- `src/init.mjs` — modified (+114 −75)
- `src/isamax/isamax.mjs` — modified (+15 −13)
- `src/sasum/sasum.mjs` — modified (+14 −12)
- `src/saxpy/saxpy.mjs` — modified (+10 −8)
- `src/scopy/scopy.mjs` — modified (+10 −8)
- `src/sdot/sdot.mjs` — modified (+15 −13)
- `src/sgemm/sgemm.mjs` — modified (+16 −14)
- `src/sgemmtr/sgemmtr.mjs` — modified (+14 −12)
- `src/sgemv/sgemv.mjs` — modified (+11 −9)
- `src/sger/sger.mjs` — modified (+10 −8)
- `src/snrm2/snrm2.mjs` — modified (+15 −13)
- `src/srot/srot.mjs` — modified (+11 −9)
- `src/srotm/srotm.mjs` — modified (+12 −10)
- `src/sscal/sscal.mjs` — modified (+10 −8)
- `src/sswap/sswap.mjs` — modified (+11 −9)
- `src/ssymm/ssymm.mjs` — modified (+20 −18)
- `src/ssymv/ssymv.mjs` — modified (+10 −8)
- `src/ssyr/ssyr.mjs` — modified (+9 −7)
- `src/ssyr2/ssyr2.mjs` — modified (+10 −8)
- `src/ssyr2k/ssyr2k.mjs` — modified (+16 −14)
- `src/ssyrk/ssyrk.mjs` — modified (+16 −14)
- `src/strmm/strmm.mjs` — modified (+20 −18)
- `src/strmv/strmv.mjs` — modified (+10 −8)
- `src/strsm/strsm.mjs` — modified (+33 −31)
- `src/strsv/strsv.mjs` — modified (+13 −11)
- `src/util/benchmark.mjs` — modified (+4 −6)
- `src/util/bindgroup.mjs` — modified (+1 −3)
- `src/util/buffer.mjs` — modified (+12 −13)
- `src/util/compute.mjs` — modified (+6 −9)
- `src/util/device.mjs` — added (+34 −0)
- `src/util/pipeline.mjs` — modified (+3 −4)
- `src/util/workgroup.mjs` — modified (+8 −9)
- `tests/init/src/test.init.js` — modified (+65 −32)
- `tests/multidevice/src/test.multidevice.js` — added (+149 −0)

</details>

#### feat(init): init is idempotent and throws error if called with different config

Added · [`ed05c6cd`](https://github.com/manit2004/wgblas/commit/ed05c6cdc2c8b09fb9dfc73cd4f44f05625d1d05) · 2026-08-27

**Why:** Calling init() twice could silently ignore new options; make a repeated call with the same options return the cached device, and throw if the options differ.

Areas: `index.d.mts`, `src`, `tests/init`

<details>
<summary>3 files changed, +89 −0</summary>

- `index.d.mts` — modified (+16 −0)
- `src/init.mjs` — modified (+19 −0)
- `tests/init/src/test.init.js` — added (+54 −0)

</details>

#### feat(constants): constants module added

Added · [`ac8dfaf6`](https://github.com/manit2004/wgblas/commit/ac8dfaf6f8ecbe56463fcd7b478de301ba9b669f) · 2026-08-27

**Why:** The workgroup size and tile sizes were copied into each routine; move them to one constants module so they can't drift from the shaders.

Areas: `src/util` (2), `src/dasum`, `src/idamax`, `src/isamax`, `src/sasum`, `src/sdot`, `src/sgemm`, `src/sgemmtr`, and 8 more

<details>
<summary>17 files changed, +154 −37</summary>

- `src/dasum/dasum.mjs` — modified (+1 −1)
- `src/idamax/idamax.mjs` — modified (+1 −1)
- `src/isamax/isamax.mjs` — modified (+1 −1)
- `src/sasum/sasum.mjs` — modified (+1 −1)
- `src/sdot/sdot.mjs` — modified (+1 −1)
- `src/sgemm/sgemm.mjs` — modified (+1 −3)
- `src/sgemmtr/sgemmtr.mjs` — modified (+1 −3)
- `src/snrm2/snrm2.mjs` — modified (+1 −1)
- `src/ssymm/ssymm.mjs` — modified (+3 −5)
- `src/ssyr2k/ssyr2k.mjs` — modified (+1 −3)
- `src/ssyrk/ssyrk.mjs` — modified (+1 −3)
- `src/strmm/strmm.mjs` — modified (+3 −5)
- `src/strsm/strsm.mjs` — modified (+2 −4)
- `src/strsv/strsv.mjs` — modified (+1 −1)
- `src/util/constants.mjs` — added (+57 −0)
- `src/util/workgroup.mjs` — modified (+4 −4)
- `tests/constants/src/test.constants.js` — added (+74 −0)

</details>

#### fix: workgroup clamping fixed

Fixed · [`1c33f567`](https://github.com/manit2004/wgblas/commit/1c33f56797e7f28434b1b767b2f5a61aa7e461cb) · 2026-08-27

**Why:** The Level 3 routines silently clamped workgroup counts to the device limit, computing only part of the output for very large matrices; throw a clear error instead, via a shared requireWorkgroupCount.

Areas: `src/sgemm`, `src/sgemmtr`, `src/sgemv`, `src/ssymm`, `src/ssyr2k`, `src/ssyrk`, `src/strmm`, `src/strsm`, and 1 more

<details>
<summary>9 files changed, +94 −36</summary>

- `src/sgemm/sgemm.mjs` — modified (+5 −4)
- `src/sgemmtr/sgemmtr.mjs` — modified (+5 −4)
- `src/sgemv/sgemv.mjs` — modified (+6 −3)
- `src/ssymm/ssymm.mjs` — modified (+5 −4)
- `src/ssyr2k/ssyr2k.mjs` — modified (+5 −4)
- `src/ssyrk/ssyrk.mjs` — modified (+5 −4)
- `src/strmm/strmm.mjs` — modified (+5 −4)
- `src/strsm/strsm.mjs` — modified (+9 −9)
- `src/util/workgroup.mjs` — modified (+49 −0)

</details>

#### fix(sgemv, strmm, strsm): no buffer allocation before the try finally block

Fixed · [`14c0fc3f`](https://github.com/manit2004/wgblas/commit/14c0fc3f3ca79e5c1109cfe4b05a7c9040cf6af8) · 2026-08-27

**Why:** sgemv, strmm and strsm uploaded buffers before entering try, so a failed upload leaked the ones already made; create them inside it.

Areas: `src/sgemv`, `src/strmm`, `src/strsm`

<details>
<summary>3 files changed, +57 −39</summary>

- `src/sgemv/sgemv.mjs` — modified (+24 −19)
- `src/strmm/strmm.mjs` — modified (+20 −14)
- `src/strsm/strsm.mjs` — modified (+13 −6)

</details>

#### perf(sgemm): speed ups documented in mjs files

Performance · [`fe522403`](https://github.com/manit2004/wgblas/commit/fe522403525f6e13f32f4e5b7464ce84187052e6) · 2026-08-26

**Why:** Rebuild the docs with the vectorised-load speed-ups documented.

Areas: `assets` (34), `benchmarks/bench-result`

<details>
<summary>35 files changed, +758 −794</summary>

- `assets/benchmarks/` — 34 generated files: 34 modified (+656 −692)
- `benchmarks/bench-result/` — 1 generated file: 1 modified (+102 −102)

</details>

#### feat(sgemm): speed up using vectorised loads

Added · [`bb7070b2`](https://github.com/manit2004/wgblas/commit/bb7070b220104af384b80d8a15a9728f83ca94b5) · 2026-08-26

**Why:** Load A and B as vec4 when alignment allows, four floats per load, speeding up sgemm and the Level 3 routines built on it.

Areas: `src/shaders` (2), `src/sgemm`, `src/ssymm`, `src/strmm`, `src/strsm`, `src/util`

<details>
<summary>7 files changed, +330 −35</summary>

- `src/sgemm/sgemm.mjs` — modified (+12 −0)
- `src/shaders/sgemm_large.wgsl` — modified (+103 −17)
- `src/shaders/sgemm_small.wgsl` — modified (+111 −14)
- `src/ssymm/ssymm.mjs` — modified (+9 −1)
- `src/strmm/strmm.mjs` — modified (+9 −1)
- `src/strsm/strsm.mjs` — modified (+13 −2)
- `src/util/buffer.mjs` — modified (+73 −0)

</details>

#### fix(sgemv,strsv): guards added in these routines against referencing same buffer

Fixed · [`48d8f8f1`](https://github.com/manit2004/wgblas/commit/48d8f8f16b5943208b80a43db13c6a1bd31d348e) · 2026-08-26

**Why:** sgemv and strsv let the matrix share a GPU buffer with the vector they write, a read/write race; reject it.

Areas: `docs`, `src/sgemv`, `src/strsv`

<details>
<summary>3 files changed, +12 −8</summary>

- `src/sgemv/sgemv.mjs` — modified (+2 −0)
- `src/strsv/strsv.mjs` — modified (+2 −0)
- `docs/` — 1 generated file: 1 modified (+8 −8)

</details>

#### fix(sscal): return parameter fixed

Fixed · [`91e23d2a`](https://github.com/manit2004/wgblas/commit/91e23d2aa65ec07ae79403be686f0dfc23df965e) · 2026-08-26

**Why:** sscal returned a bare array while every other routine returns an object keyed by its output; return { x } for consistency (a breaking change to its signature).

Areas: `examples/sscal` (2), `src/sscal` (2), `tests/sscal` (2), `README.md`, `docs`, `tests/helpers`

<details>
<summary>9 files changed, +24 −20</summary>

- `README.md` — modified (+2 −2)
- `examples/sscal/sscal.js` — modified (+1 −1)
- `examples/sscal/web/sscal.html` — modified (+1 −1)
- `src/sscal/sscal.d.mts` — modified (+1 −1)
- `src/sscal/sscal.mjs` — modified (+2 −2)
- `tests/helpers/stdlib.js` — modified (+11 −7)
- `tests/sscal/src/gpustorage.sscal.js` — modified (+3 −3)
- `tests/sscal/src/test.sscal.js` — modified (+2 −2)
- `docs/` — 1 generated file: 1 modified (+1 −1)

</details>

#### fix: srotm param check done

Fixed · [`ae34230c`](https://github.com/manit2004/wgblas/commit/ae34230c2dffd4a47b4dd5d46194502497dc5bd0) · 2026-08-26

**Why:** srotm accepted any flag in param[0]; reject values other than the four BLAS defines (−2, −1, 0, 1).

Areas: `src/srotm`

<details>
<summary>1 file changed, +7 −0</summary>

- `src/srotm/srotm.mjs` — modified (+7 −0)

</details>

#### feat(snrnm2): blue's algorithm implemented

Added · [`c6acc9cf`](https://github.com/manit2004/wgblas/commit/c6acc9cfc61306d497e314a06d6f10de1ca6ac4c) · 2026-08-26

**Why:** snrm2 overflowed or underflowed for very large or tiny values; switch to Blue's scaled algorithm, which keeps a scale and sum of squares per partial.

Areas: `src/shaders` (3), `docs`, `src/snrm2`, `tests/snrm2`

<details>
<summary>6 files changed, +414 −112</summary>

- `src/shaders/index.mjs` — modified (+12 −4)
- `src/shaders/reduction/scaledSum.wgsl` — added (+65 −0)
- `src/shaders/snrm2.wgsl` — modified (+72 −23)
- `src/snrm2/snrm2.mjs` — modified (+19 −9)
- `tests/snrm2/edge-cases.json` — modified (+42 −4)
- `docs/` — 1 generated file: 1 modified (+204 −72)

</details>

#### fix: y is written not accumaulated

Fixed · [`8a4b24f5`](https://github.com/manit2004/wgblas/commit/8a4b24f5223645fdd7e111638713985007d296a3) · 2026-08-26

**Why:** At beta = 0, the sgemm, sgemmtr, sgemv and ssymv kernels still read the output, so NaN or Inf already there survived as NaN; BLAS says the output is then written, not accumulated.

Areas: `src/shaders` (7)

<details>
<summary>7 files changed, +25 −7</summary>

- `src/shaders/sgemm_large.wgsl` — modified (+4 −1)
- `src/shaders/sgemm_small.wgsl` — modified (+4 −1)
- `src/shaders/sgemmtr_large.wgsl` — modified (+4 −1)
- `src/shaders/sgemmtr_small.wgsl` — modified (+4 −1)
- `src/shaders/sgemv_n.wgsl` — modified (+3 −1)
- `src/shaders/sgemv_t.wgsl` — modified (+3 −1)
- `src/shaders/ssymv.wgsl` — modified (+3 −1)

</details>

#### fix: cross shader patterns added in index.mjs

Fixed · [`cdd8fe90`](https://github.com/manit2004/wgblas/commit/cdd8fe90c1758168de9f3a0da7fb642113b89551) · 2026-08-23

**Why:** Correct the shader conventions described in shaders/index.mjs.

Areas: `docs` (110), `src/shaders`

<details>
<summary>111 files changed, +197 −252</summary>

- `src/shaders/index.mjs` — modified (+11 −11)
- `docs/` — 110 generated files: 110 modified (+186 −241)

</details>

#### feat(src/shaders/index.mjs): browser shaders removed and concatenated with index

Added · [`1770a60f`](https://github.com/manit2004/wgblas/commit/1770a60ff06c84e4eb11dbca17530ddff8c47d65) · 2026-08-23

**Why:** Fold browser-shaders.mjs into shaders/index.mjs so each routine's shaders are declared in one place for both Node and browser.

Areas: `docs` (114), `src/shaders` (2), `src/util`

<details>
<summary>117 files changed, +3873 −218</summary>

- `src/shaders/browser-shaders.mjs` — deleted (+0 −81)
- `src/shaders/index.mjs` — modified (+145 −3)
- `src/util/pipeline.mjs` — modified (+2 −2)
- `docs/` — 114 generated files: 84 modified, 30 added (+3726 −132)

</details>

#### feat(strsm): benchmark tables and svg added

Added · [`c5004d3b`](https://github.com/manit2004/wgblas/commit/c5004d3bbebda366c645d1aebd3ed3e25e55e184) · 2026-08-22

**Why:** strsm's benchmarks sweep matrix order, not n, and the table generator dropped them; key each routine's rows by its own size column.

Areas: `docs` (127), `assets` (2), `benchmarks/bench-result`, `scripts`

<details>
<summary>131 files changed, +1368 −3567</summary>

- `scripts/gen-bench-tables.py` — modified (+53 −38)
- `assets/benchmarks/` — 2 generated files: 2 added (+86 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 modified (+10 −1)
- `docs/` — 127 generated files: 124 modified, 2 added, 1 deleted (+1219 −3528)

</details>

#### docs: test routines/ folder removed

Documentation · [`08f18dd6`](https://github.com/manit2004/wgblas/commit/08f18dd6325448a3941131021434b19ae2aa05a8) · 2026-08-21

**Why:** Remove the stale tests/routines docs folder, superseded by the tests page.

Areas: `docs` (88), `tests/routines` (2), `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>92 files changed, +144 −399</summary>

- `tests/routines/helpers.mjs` — deleted (+0 −58)
- `tests/routines/index.mjs` — deleted (+0 −47)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+0 −2)
- `docs/` — 88 generated files: 86 modified, 2 deleted (+143 −291)

</details>

#### fix: cosmetic chnanges in fixtures.js

Fixed · [`a868d521`](https://github.com/manit2004/wgblas/commit/a868d5215fd250a5d8483b60cd56bea2a787ad24) · 2026-08-21

**Why:** Simplify a fixture helper.

Areas: `tests/helpers`

<details>
<summary>1 file changed, +1 −3</summary>

- `tests/helpers/fixtures.js` — modified (+1 −3)

</details>

#### fix: some minor changes test files and params json

Fixed · [`1479fb81`](https://github.com/manit2004/wgblas/commit/1479fb81b168104b4c892554301da4274a84bc5d) · 2026-08-21

**Why:** Small test fixes: srotm's reference didn't handle flag 1 and −2 separately, and a few column-major edge cases had wrong values.

Areas: `tests/helpers`, `tests/srotm`, `tests/ssyr2k`, `tests/ssyrk`, `tests/strmm`, `tests/strsm`, `tests/validation`

<details>
<summary>7 files changed, +30 −17</summary>

- `tests/helpers/fixtures.js` — modified (+16 −11)
- `tests/srotm/helpers.js` — modified (+5 −1)
- `tests/ssyr2k/edge-cases-column-major.json` — modified (+1 −1)
- `tests/ssyrk/edge-cases-column-major.json` — modified (+1 −1)
- `tests/strmm/edge-cases-column-major.json` — modified (+1 −1)
- `tests/strsm/src/test.strsm.js` — modified (+1 −1)
- `tests/validation/index.mjs` — modified (+5 −1)

</details>

#### chore: validation refactored

Build & CI · [`042c68f2`](https://github.com/manit2004/wgblas/commit/042c68f29c9f0db6cbe55934a858c47696b6419e) · 2026-08-20

**Why:** Refactor the validation helpers to handle Float64Array operands and document all 23 parameter files.

Areas: `docs` (82), `tests/helpers`, `tests/validation`

<details>
<summary>84 files changed, +277 −157</summary>

- `tests/helpers/validation.js` — modified (+40 −18)
- `tests/validation/index.mjs` — modified (+46 −8)
- `docs/` — 82 generated files: 82 modified (+191 −131)

</details>

#### fix: test threshold lifted up to 3 from 2 for strsv

Fixed · [`d54fd586`](https://github.com/manit2004/wgblas/commit/d54fd586b2bfeae1ad362ccf991d7013fdf03f7d) · 2026-08-20

**Why:** strsv's residual occasionally exceeded twice its bound on ill-conditioned inputs; allow three, and simplify ssyr2k's bound.

Areas: `docs` (82), `tests/strsv` (2), `tests`, `tests/ssyr2k`

<details>
<summary>86 files changed, +130 −139</summary>

- `tests/index.mjs` — modified (+1 −1)
- `tests/ssyr2k/helpers.js` — modified (+5 −14)
- `tests/strsv/src/gpustorage.strsv.js` — modified (+1 −1)
- `tests/strsv/src/test.strsv.js` — modified (+1 −1)
- `docs/` — 82 generated files: 82 modified (+122 −122)

</details>

#### docs: regenerate docs

Documentation · [`b2e896bf`](https://github.com/manit2004/wgblas/commit/b2e896bff5cebee2cb15eede6c9ef83c2a885ef3) · 2026-08-20

**Why:** Rebuild the docs, and give ssyr2k a tighter, correct error bound that weights the two products separately.

Areas: `docs` (82), `tests`, `tests/ssyr2k`

<details>
<summary>84 files changed, +153 −132</summary>

- `tests/index.mjs` — modified (+1 −1)
- `tests/ssyr2k/helpers.js` — modified (+30 −9)
- `docs/` — 82 generated files: 82 modified (+122 −122)

</details>

#### chore: regenerate esm bundle

Build & CI · [`f00091c9`](https://github.com/manit2004/wgblas/commit/f00091c976688bed4e86bea17d973cd4cc2ede4a) · 2026-08-20

**Why:** Rebuild the ESM bundle.

Areas: `docs` (82)

<details>
<summary>82 files changed, +2576 −121</summary>

- `docs/` — 82 generated files: 81 modified, 1 added (+2576 −121)

</details>

#### feat(docs): test docs changed

Added · [`b309f2e4`](https://github.com/manit2004/wgblas/commit/b309f2e4e6d15b27d9713019448831c97d5896a5) · 2026-08-20

**Why:** The tests page still described 10 Level 1 routines; document all 26 routines and the four kinds of test.

Areas: `docs` (83), `tests`

<details>
<summary>84 files changed, +422 −2620</summary>

- `tests/index.mjs` — modified (+94 −22)
- `docs/` — 83 generated files: 82 modified, 1 deleted (+328 −2598)

</details>

#### feat(docs): docs updated

Added · [`b55bb1c9`](https://github.com/manit2004/wgblas/commit/b55bb1c9ac74e81fc440c6010dbab16377e1a98e) · 2026-08-20

**Why:** Reorganise the developer docs: the benchmark and scripts pages describe all three levels, and build tooling gets its own page.

Areas: `docs` (88), `assets`, `benchmarks`, `examples/scripts`, `scripts`, `src`, `src/random`, `tsconfig.typedoc.json`, and 1 more

<details>
<summary>96 files changed, +500 −253</summary>

- `assets/index.mjs` — renamed from `examples/assets/index.mjs` (+29 −7)
- `benchmarks/index.mjs` — modified (+72 −40)
- `examples/scripts/index.mjs` — deleted (+0 −29)
- `scripts/index.mjs` — added (+69 −0)
- `src/devdocs.mjs` — modified (+13 −0)
- `src/random/random.d.mts` — modified (+1 −0)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+2 −2)
- `docs/` — 88 generated files: 86 modified, 2 renamed (+313 −174)

</details>

#### feat(docs): example docs updated

Added · [`f8fff842`](https://github.com/manit2004/wgblas/commit/f8fff842092992c8c1ad11d7ce0512b1db8c261b) · 2026-08-20

**Why:** Move the docs' Run-button explanation to the examples page and drop the outdated common-conventions section.

Areas: `docs` (83), `examples/assets`, `examples`, `index.d.mts`

<details>
<summary>86 files changed, +201 −196</summary>

- `examples/assets/index.mjs` — modified (+33 −14)
- `examples/index.mjs` — modified (+0 −11)
- `index.d.mts` — modified (+4 −2)
- `docs/` — 83 generated files: 83 modified (+164 −169)

</details>

#### fix(readme.md): examples updated

Fixed · [`654a36fa`](https://github.com/manit2004/wgblas/commit/654a36fa52797e0d2feba1dc7bd96bd6ea9265f9) · 2026-08-19

**Why:** Update the README examples to the hardcoded-input style.

Areas: `docs` (83), `README.md`

<details>
<summary>84 files changed, +223 −223</summary>

- `README.md` — modified (+16 −16)
- `docs/` — 83 generated files: 83 modified (+207 −207)

</details>

#### fix(assets/docs/runner.js): linting error fixed

Fixed · [`6a74ffcd`](https://github.com/manit2004/wgblas/commit/6a74ffcdcb522f473315e7fc84347d388bedfe94) · 2026-08-19

**Why:** ESLint flagged CodeMirror as undefined in runner.js; declare it as a global, since it's loaded from a CDN script tag.

Areas: `eslint.config.js`

<details>
<summary>1 file changed, +7 −0</summary>

- `eslint.config.js` — modified (+7 −0)

</details>

#### feat(blas level 1): editable examples added with user friendly hardcoded inputs

Added · [`177879e9`](https://github.com/manit2004/wgblas/commit/177879e980248dc27caafd70e43323513c4775a6) · 2026-08-19

**Why:** Give every Level 1 example small hardcoded inputs instead of random ones, so readers can check the output by eye.

Areas: `docs` (645), `examples/dasum` (3), `examples/idamax` (3), `examples/isamax` (3), `examples/sasum` (3), `examples/scopy` (3), `examples/sdot` (3), `examples/snrm2` (3), and 4 more

<details>
<summary>678 files changed, +56349 −139</summary>

- `examples/dasum/dasum.js` — modified (+2 −3)
- `examples/dasum/gpu.dasum.js` — modified (+2 −3)
- `examples/dasum/web/dasum.html` — modified (+4 −4)
- `examples/idamax/gpu.idamax.js` — modified (+2 −3)
- `examples/idamax/idamax.js` — modified (+2 −3)
- `examples/idamax/web/idamax.html` — modified (+3 −3)
- `examples/isamax/gpu.isamax.js` — modified (+2 −3)
- `examples/isamax/isamax.js` — modified (+2 −3)
- `examples/isamax/web/isamax.html` — modified (+3 −3)
- `examples/sasum/gpu.sasum.js` — modified (+2 −3)
- `examples/sasum/sasum.js` — modified (+2 −3)
- `examples/sasum/web/sasum.html` — modified (+3 −3)
- `examples/scopy/gpu.scopy.js` — modified (+2 −3)
- `examples/scopy/scopy.js` — modified (+3 −4)
- `examples/scopy/web/scopy.html` — modified (+4 −4)
- `examples/sdot/gpu.sdot.js` — modified (+3 −4)
- `examples/sdot/sdot.js` — modified (+3 −4)
- `examples/sdot/web/sdot.html` — modified (+4 −4)
- `examples/snrm2/gpu.snrm2.js` — modified (+3 −3)
- `examples/snrm2/snrm2.js` — modified (+3 −3)
- `examples/snrm2/web/snrm2.html` — modified (+4 −3)
- `examples/srot/gpu.srot.js` — modified (+6 −7)
- `examples/srot/srot.js` — modified (+6 −8)
- `examples/srot/web/srot.html` — modified (+7 −8)
- `examples/srotm/gpu.srotm.js` — modified (+6 −7)
- `examples/srotm/srotm.js` — modified (+6 −7)
- `examples/srotm/web/srotm.html` — modified (+7 −7)
- `examples/sscal/gpu.sscal.js` — modified (+5 −6)
- `examples/sscal/sscal.js` — modified (+3 −4)
- `examples/sscal/web/sscal.html` — modified (+4 −4)
- `examples/sswap/gpu.sswap.js` — modified (+3 −4)
- `examples/sswap/sswap.js` — modified (+3 −4)
- `examples/sswap/web/sswap.html` — modified (+4 −4)
- `docs/` — 645 generated files: 645 added (+56231 −0)

</details>

#### feat(saxpy): editable code snippets, latex eqns and eyeballable examples added

Added · [`ce3933db`](https://github.com/manit2004/wgblas/commit/ce3933dbf44be24e37e5452bae846d4a9f5f3853) · 2026-08-19

**Why:** Make the docs examples editable in place with CodeMirror, render equations with LaTeX, and give saxpy small hardcoded inputs whose results can be checked by eye.

Areas: `docs` (646), `examples/saxpy` (3), `assets`, `package-lock.json`, `package.json`, `src/dasum`, `src/idamax`, `src/isamax`, and 10 more

<details>
<summary>665 files changed, +365 −55733</summary>

- `assets/docs/runner.js` — modified (+153 −1)
- `examples/saxpy/gpu.saxpy.js` — modified (+3 −4)
- `examples/saxpy/saxpy.js` — modified (+3 −4)
- `examples/saxpy/web/saxpy.html` — modified (+4 −4)
- `package-lock.json` — modified (+8 −18)
- `package.json` — modified (+1 −0)
- `src/dasum/dasum.d.mts` — modified (+4 −4)
- `src/idamax/idamax.d.mts` — modified (+4 −2)
- `src/isamax/isamax.d.mts` — modified (+4 −2)
- `src/sasum/sasum.d.mts` — modified (+2 −2)
- `src/saxpy/saxpy.d.mts` — modified (+2 −2)
- `src/scopy/scopy.d.mts` — modified (+2 −2)
- `src/sdot/sdot.d.mts` — modified (+2 −2)
- `src/snrm2/snrm2.d.mts` — modified (+2 −2)
- `src/srot/srot.d.mts` — modified (+2 −4)
- `src/srotm/srotm.d.mts` — modified (+2 −4)
- `src/sscal/sscal.d.mts` — modified (+2 −2)
- `src/sswap/sswap.d.mts` — modified (+2 −2)
- `typedoc.json` — modified (+10 −1)
- `docs/` — 646 generated files: 645 deleted, 1 modified (+153 −55671)

</details>

## [2.0.0] — 2026-08-19

89 commits, 2026-07-12 to 2026-08-19 (61 Added, 1 Changed, 4 Performance, 4 Fixed, 3 Documentation, 4 Build & CI, 12 Dependencies).

Merged pull requests: [#31](https://github.com/manit2004/wgblas/pull/31), [#33](https://github.com/manit2004/wgblas/pull/33), [#35](https://github.com/manit2004/wgblas/pull/35), [#36](https://github.com/manit2004/wgblas/pull/36), [#37](https://github.com/manit2004/wgblas/pull/37), [#51](https://github.com/manit2004/wgblas/pull/51), [#54](https://github.com/manit2004/wgblas/pull/54), [#56](https://github.com/manit2004/wgblas/pull/56), [#57](https://github.com/manit2004/wgblas/pull/57), [#58](https://github.com/manit2004/wgblas/pull/58), [#59](https://github.com/manit2004/wgblas/pull/59), [#60](https://github.com/manit2004/wgblas/pull/60), [#61](https://github.com/manit2004/wgblas/pull/61), [#62](https://github.com/manit2004/wgblas/pull/62), [#63](https://github.com/manit2004/wgblas/pull/63), [#64](https://github.com/manit2004/wgblas/pull/64), [#65](https://github.com/manit2004/wgblas/pull/65), [#66](https://github.com/manit2004/wgblas/pull/66), [#67](https://github.com/manit2004/wgblas/pull/67), [#68](https://github.com/manit2004/wgblas/pull/68), [#69](https://github.com/manit2004/wgblas/pull/69), [#70](https://github.com/manit2004/wgblas/pull/70), [#71](https://github.com/manit2004/wgblas/pull/71), [#72](https://github.com/manit2004/wgblas/pull/72), [#73](https://github.com/manit2004/wgblas/pull/73), [#74](https://github.com/manit2004/wgblas/pull/74), [#75](https://github.com/manit2004/wgblas/pull/75), [#76](https://github.com/manit2004/wgblas/pull/76), [#77](https://github.com/manit2004/wgblas/pull/77), [#78](https://github.com/manit2004/wgblas/pull/78), [#79](https://github.com/manit2004/wgblas/pull/79).

Other merges: chore: sync develop with main (dependabot bumps + readme fixes).

#### 2.0.0

Build & CI · [`3293686e`](https://github.com/manit2004/wgblas/commit/3293686e7d6c9100d77e345e8a7ed703deb339f4) · 2026-08-19

**Why:** Release 2.0.0: Level 3 (sgemm, sgemmtr, ssyrk, ssyr2k, ssymm, strmm, strsm) and a reworked README.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### Revert "chore: version bumped to 2.0.0"

Changed · [`2ee59d87`](https://github.com/manit2004/wgblas/commit/2ee59d87578b24b75ac7819fb7e4c52b9284e594) · 2026-08-19

**Why:** Revert the version bump, so it can be made with npm version (which also tags).

This reverts commit e215a723eb3e51ffff5848729f2e04d28323d82b.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### chore: version bumped to 2.0.0

Build & CI · [`e215a723`](https://github.com/manit2004/wgblas/commit/e215a723eb3e51ffff5848729f2e04d28323d82b) · 2026-08-19

**Why:** Bump the version to 2.0.0.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### chore(README.md): readme.md updated

Build & CI · [`44c62ec3`](https://github.com/manit2004/wgblas/commit/44c62ec3d7fc8172762d736af828896999de893d) · 2026-08-19

**Why:** Rewrite the README for a library that now spans all three BLAS levels, with a shorter introduction and grouped routine list.

Areas: `docs` (83), `README.md`

<details>
<summary>84 files changed, +227 −285</summary>

- `README.md` — modified (+35 −64)
- `docs/` — 83 generated files: 83 modified (+192 −221)

</details>

#### feat(strsm): readme updated

Added · [`e9ce6434`](https://github.com/manit2004/wgblas/commit/e9ce6434c8cdc1580f366901d6af62583138e169) · 2026-08-18

**Why:** Link strsm's docs from the README.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

#### feat(strsm): suggestions applied

Added · [`317420bb`](https://github.com/manit2004/wgblas/commit/317420bb24210cb40dce14a4fc3bb40e842283f6) · 2026-08-18

**Why:** Review: strsm allocated scratch buffers per block; allocate them once at the worst-case size and reuse them.

Areas: `src/strsm`

<details>
<summary>1 file changed, +18 −10</summary>

- `src/strsm/strsm.mjs` — modified (+18 −10)

</details>

#### feat(strsm): suggestions applied

Added · [`f93ebee5`](https://github.com/manit2004/wgblas/commit/f93ebee5c7f86ead070af24820398da3aa4ec3b5) · 2026-08-18

**Why:** Rebuild the docs after review suggestions on strsm.

Areas: `docs` (87)

<details>
<summary>87 files changed, +436 −167</summary>

- `docs/` — 87 generated files: 85 modified, 2 added (+436 −167)

</details>

#### feat(strsm): benchmark results added

Added · [`9ea79705`](https://github.com/manit2004/wgblas/commit/9ea797059ea807c5540ed3cb54e36dbe19ee7097) · 2026-08-18

**Why:** Publish strsm's benchmark results, which needed the table generator to cope with rows keyed by something other than n; and size B's copy by its real length, since lda × rows can exceed a host array.

Areas: `benchmarks/results` (2), `benchmarks/bench-result`, `scripts`, `src/strsm`

<details>
<summary>5 files changed, +58 −32</summary>

- `scripts/gen-bench-tables.py` — modified (+5 −3)
- `src/strsm/strsm.mjs` — modified (+6 −1)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+19 −0)
- `benchmarks/results/` — 2 generated files: 2 modified (+28 −28)

</details>

#### feat(strsm): benchmarks added

Added · [`3dcbc6c7`](https://github.com/manit2004/wgblas/commit/3dcbc6c74a40fbef47bceeb2675532d4277840d9) · 2026-08-18

**Why:** Benchmark strsm against cuBLAS.

Areas: `benchmarks/strsm` (3), `benchmarks/results` (2)

<details>
<summary>5 files changed, +275 −0</summary>

- `benchmarks/strsm/cuda/Makefile` — added (+13 −0)
- `benchmarks/strsm/cuda/strsm.c` — added (+118 −0)
- `benchmarks/strsm/wgblas/strsm.js` — added (+84 −0)
- `benchmarks/results/` — 2 generated files: 2 added (+60 −0)

</details>

#### feat(strsm): examples added

Added · [`e9c4279d`](https://github.com/manit2004/wgblas/commit/e9c4279d41f340dc183aaa0fd8f851611b389cb5) · 2026-08-18

**Why:** Add strsm's examples.

Areas: `examples/strsm` (3)

<details>
<summary>3 files changed, +101 −0</summary>

- `examples/strsm/gpu.strsm.js` — added (+38 −0)
- `examples/strsm/strsm.js` — added (+30 −0)
- `examples/strsm/web/strsm.html` — added (+33 −0)

</details>

#### feat(strsm): tests added

Added · [`0e5ae3a4`](https://github.com/manit2004/wgblas/commit/0e5ae3a473a1511ab73126cce4082ec2f14d51e5) · 2026-08-18

**Why:** Test strsm against forward and backward substitution on the dense matrix.

Areas: `tests/strsm` (5), `tests/helpers` (2)

<details>
<summary>7 files changed, +461 −1</summary>

- `tests/helpers/fixtures.js` — modified (+7 −1)
- `tests/helpers/stdlib.js` — modified (+45 −0)
- `tests/strsm/edge-cases-column-major.json` — added (+50 −0)
- `tests/strsm/edge-cases.json` — added (+58 −0)
- `tests/strsm/helpers.js` — added (+53 −0)
- `tests/strsm/src/gpustorage.strsm.js` — added (+130 −0)
- `tests/strsm/src/test.strsm.js` — added (+118 −0)

</details>

#### feat(strsm): core implementatin added

Added · [`31186bbd`](https://github.com/manit2004/wgblas/commit/31186bbd2f067ee285fea8df73de2c71e2a7f29b) · 2026-08-18

**Why:** Add strsm (triangular solve with many right-hand sides) as a blocked solve: invert the diagonal blocks, then update the rest with sgemm, moving blocks with a block_transfer kernel.

Areas: `src/shaders` (2), `src/strsm` (2), `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>9 files changed, +483 −3</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `src/shaders/block_transfer.wgsl` — added (+42 −0)
- `src/shaders/browser-shaders.mjs` — modified (+2 −0)
- `src/strsm/strsm.d.mts` — added (+99 −0)
- `src/strsm/strsm.mjs` — added (+329 −0)
- `tsconfig.json` — modified (+2 −1)

</details>

#### feat(strmm): bench and docs added

Added · [`6a5e10cc`](https://github.com/manit2004/wgblas/commit/6a5e10cc59468327a79547fee50cf60ff8d83994) · 2026-08-17

**Why:** Benchmark strmm against cuBLAS, link it from the README and rebuild the docs.

Areas: `docs` (209), `assets` (4), `benchmarks/results` (3), `benchmarks/strmm` (3), `benchmarks/bench-result` (2), `README.md`

<details>
<summary>222 files changed, +3745 −2686</summary>

- `README.md` — modified (+2 −1)
- `benchmarks/strmm/cuda/Makefile` — added (+13 −0)
- `benchmarks/strmm/cuda/strmm.c` — added (+118 −0)
- `benchmarks/strmm/wgblas/strmm.js` — added (+77 −0)
- `assets/benchmarks/` — 4 generated files: 4 added (+146 −0)
- `benchmarks/bench-result/` — 2 generated files: 2 added (+51 −0)
- `benchmarks/results/` — 3 generated files: 3 added (+96 −0)
- `docs/` — 209 generated files: 202 modified, 7 added (+3242 −2685)

</details>

#### feat(strmm): examples added

Added · [`0d7c42bf`](https://github.com/manit2004/wgblas/commit/0d7c42bf317c732c6963d3fd3463fc1eb3089c2b) · 2026-08-17

**Why:** Add strmm's examples.

Areas: `examples/strmm` (3)

<details>
<summary>3 files changed, +102 −0</summary>

- `examples/strmm/gpu.strmm.js` — added (+38 −0)
- `examples/strmm/strmm.js` — added (+31 −0)
- `examples/strmm/web/strmm.html` — added (+33 −0)

</details>

#### feat(strmm): added tests for strmm

Added · [`2118aee9`](https://github.com/manit2004/wgblas/commit/2118aee9e07c93087734f4ffbe7a5bf9bbb7e7e7) · 2026-08-17

**Why:** Test strmm against a dense reference, which showed B must be uploaded copyable because it also seeds the output buffer.

Areas: `tests/strmm` (5), `src/strmm`, `tests/helpers`

<details>
<summary>7 files changed, +445 −3</summary>

- `src/strmm/strmm.mjs` — modified (+13 −3)
- `tests/helpers/stdlib.js` — modified (+42 −0)
- `tests/strmm/edge-cases-column-major.json` — added (+50 −0)
- `tests/strmm/edge-cases.json` — added (+58 −0)
- `tests/strmm/helpers.js` — added (+47 −0)
- `tests/strmm/src/gpustorage.strmm.js` — added (+124 −0)
- `tests/strmm/src/test.strmm.js` — added (+111 −0)

</details>

#### feat(strmm): coore implementation added

Added · [`cd97508e`](https://github.com/manit2004/wgblas/commit/cd97508e221bad9733b7a9f7a3491d63c19c66c3) · 2026-08-17

**Why:** Add strmm (triangular matrix product): zero the unstored triangle with a small triangularize kernel, then reuse sgemm.

Areas: `src/shaders` (2), `src/strmm` (2), `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>9 files changed, +358 −3</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `src/shaders/browser-shaders.mjs` — modified (+2 −0)
- `src/shaders/triangularize.wgsl` — added (+44 −0)
- `src/strmm/strmm.d.mts` — added (+100 −0)
- `src/strmm/strmm.mjs` — added (+201 −0)
- `tsconfig.json` — modified (+2 −1)

</details>

#### feat(README.md): tests status added in readme

Added · [`47021ae3`](https://github.com/manit2004/wgblas/commit/47021ae3f90372c03343f2f197f75f042a332e1d) · 2026-08-17

**Why:** Show the GPU test workflow's status badge in the README.

Areas: `README.md`

<details>
<summary>1 file changed, +2 −0</summary>

- `README.md` — modified (+2 −0)

</details>

#### feat(ssymm): readme link added

Added · [`3cebca4f`](https://github.com/manit2004/wgblas/commit/3cebca4f225016caee038afc4259ccd6144ec25b) · 2026-08-17

**Why:** Link ssymm's docs from the README.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

#### feat(ssymm): benchmarks and docs added

Added · [`a5195d0e`](https://github.com/manit2004/wgblas/commit/a5195d0e7b78d897b23d51d36109b9757f3d9aa0) · 2026-08-17

**Why:** Benchmark ssymm against cuBLAS and rebuild the docs.

Areas: `docs` (147), `benchmarks/ssymm` (3), `assets` (2), `benchmarks/results` (2), `benchmarks/bench-result`

<details>
<summary>155 files changed, +2221 −1449</summary>

- `benchmarks/ssymm/cuda/Makefile` — added (+13 −0)
- `benchmarks/ssymm/cuda/ssymm.c` — added (+120 −0)
- `benchmarks/ssymm/wgblas/ssymm.js` — added (+77 −0)
- `assets/benchmarks/` — 2 generated files: 2 added (+82 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+27 −0)
- `benchmarks/results/` — 2 generated files: 2 added (+52 −0)
- `docs/` — 147 generated files: 143 modified, 4 added (+1850 −1449)

</details>

#### feat(ssymm): examples added for ssymm

Added · [`41dcc18d`](https://github.com/manit2004/wgblas/commit/41dcc18d494db2983c5d4ad4c8369303a45b1ed3) · 2026-08-17

**Why:** Add ssymm's examples.

Areas: `examples/ssymm` (3)

<details>
<summary>3 files changed, +105 −0</summary>

- `examples/ssymm/gpu.ssymm.js` — added (+40 −0)
- `examples/ssymm/ssymm.js` — added (+31 −0)
- `examples/ssymm/web/ssymm.html` — added (+34 −0)

</details>

#### feat(ssymm): tests added

Added · [`c316b5e0`](https://github.com/manit2004/wgblas/commit/c316b5e0cf619e31ac18185b4b7046f5c3d41716) · 2026-08-17

**Why:** Test ssymm against @stdlib's sgemm on the mirror-expanded matrix, teaching the validation helpers that A's order follows the side flag.

Areas: `tests/ssymm` (5), `tests/helpers` (2), `tests/validation`

<details>
<summary>8 files changed, +504 −0</summary>

- `tests/helpers/stdlib.js` — modified (+38 −0)
- `tests/helpers/validation.js` — modified (+7 −0)
- `tests/ssymm/edge-cases-column-major.json` — added (+68 −0)
- `tests/ssymm/edge-cases.json` — added (+82 −0)
- `tests/ssymm/helpers.js` — added (+45 −0)
- `tests/ssymm/src/gpustorage.ssymm.js` — added (+131 −0)
- `tests/ssymm/src/test.ssymm.js` — added (+116 −0)
- `tests/validation/params/side.json` — added (+17 −0)

</details>

#### feat(ssymm): core implementation added

Added · [`1620f32d`](https://github.com/manit2004/wgblas/commit/1620f32d6c711f235bfef1f9a94ba374a2a8b1e3) · 2026-08-17

**Why:** Add ssymm (symmetric matrix product): expand the stored triangle into a full matrix with a small symmetrize kernel, then reuse sgemm.

Areas: `src/shaders` (2), `src/ssymm` (2), `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>9 files changed, +356 −3</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `src/shaders/browser-shaders.mjs` — modified (+2 −0)
- `src/shaders/symmetrize.wgsl` — added (+31 −0)
- `src/ssymm/ssymm.d.mts` — added (+103 −0)
- `src/ssymm/ssymm.mjs` — added (+209 −0)
- `tsconfig.json` — modified (+2 −1)

</details>

#### feat(ssyr2k): docs added

Added · [`eab6411c`](https://github.com/manit2004/wgblas/commit/eab6411c83297fe292daf2ea6eeb5b295ad77a2e) · 2026-08-16

**Why:** Rebuild the docs with ssyr2k and link it from the README.

Areas: `docs` (285), `assets` (32), `benchmarks/bench-result` (2), `README.md`, `benchmarks/results`

<details>
<summary>321 files changed, +7594 −4173</summary>

- `README.md` — modified (+1 −0)
- `assets/benchmarks/` — 32 generated files: 32 added (+1038 −0)
- `benchmarks/bench-result/` — 2 generated files: 2 added (+291 −0)
- `benchmarks/results/` — 1 generated file: 1 added (+44 −0)
- `docs/` — 285 generated files: 250 modified, 35 added (+6220 −4173)

</details>

#### feat(ssyr2k): benchmarks added

Added · [`6409264f`](https://github.com/manit2004/wgblas/commit/6409264ff2ca823d1a177d0d4c08976198b804b9) · 2026-08-16

**Why:** Benchmark ssyr2k against cuBLAS, with lda and transpose sweeps.

Areas: `benchmarks/ssyr2k` (7), `benchmarks/results` (6)

<details>
<summary>13 files changed, +1015 −0</summary>

- `benchmarks/ssyr2k/cuda/Makefile` — added (+19 −0)
- `benchmarks/ssyr2k/cuda/lda.ssyr2k.c` — added (+141 −0)
- `benchmarks/ssyr2k/cuda/ssyr2k.c` — added (+122 −0)
- `benchmarks/ssyr2k/cuda/trans.ssyr2k.c` — added (+108 −0)
- `benchmarks/ssyr2k/wgblas/lda.ssyr2k.js` — added (+77 −0)
- `benchmarks/ssyr2k/wgblas/ssyr2k.js` — added (+79 −0)
- `benchmarks/ssyr2k/wgblas/trans.ssyr2k.js` — added (+65 −0)
- `benchmarks/results/` — 6 generated files: 6 added (+404 −0)

</details>

#### feat(ssyr2k): examples added and package.json keywords updated

Added · [`ea90308e`](https://github.com/manit2004/wgblas/commit/ea90308ef5c2763696debf0f10fbc37e8d1a7520) · 2026-08-16

**Why:** Add ssyr2k's examples, and more npm keywords so the package is easier to find.

Areas: `examples/ssyr2k` (3), `package.json`

<details>
<summary>4 files changed, +125 −1</summary>

- `examples/ssyr2k/gpu.ssyr2k.js` — added (+39 −0)
- `examples/ssyr2k/ssyr2k.js` — added (+32 −0)
- `examples/ssyr2k/web/ssyr2k.html` — added (+34 −0)
- `package.json` — modified (+20 −1)

</details>

#### feat(ssyr2k): tests added

Added · [`20146f26`](https://github.com/manit2004/wgblas/commit/20146f26e22cae9171f75a0edf5507b629cafc4c) · 2026-08-16

**Why:** Test ssyr2k against a reference built from two @stdlib sgemm calls.

Areas: `tests/ssyr2k` (5), `tests/helpers` (2)

<details>
<summary>7 files changed, +487 −10</summary>

- `tests/helpers/stdlib.js` — modified (+18 −0)
- `tests/helpers/validation.js` — modified (+12 −10)
- `tests/ssyr2k/edge-cases-column-major.json` — added (+68 −0)
- `tests/ssyr2k/edge-cases.json` — added (+92 −0)
- `tests/ssyr2k/helpers.js` — added (+46 −0)
- `tests/ssyr2k/src/gpustorage.ssyr2k.js` — added (+133 −0)
- `tests/ssyr2k/src/test.ssyr2k.js` — added (+118 −0)

</details>

#### feat(ssyr2k): core implementation added

Added · [`61eca5d4`](https://github.com/manit2004/wgblas/commit/61eca5d480ff3bdf3754df6acedd67ac977a3c68) · 2026-08-16

**Why:** Add ssyr2k (symmetric rank-2k update), computed as two triangle-masked products.

Areas: `src/ssyr2k` (2), `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>7 files changed, +312 −3</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `src/ssyr2k/ssyr2k.d.mts` — added (+100 −0)
- `src/ssyr2k/ssyr2k.mjs` — added (+201 −0)
- `tsconfig.json` — modified (+2 −1)

</details>

#### feat(ssyrk): readme updated

Added · [`356fa4a5`](https://github.com/manit2004/wgblas/commit/356fa4a5d07796c0512db4bda14ba267f431aee5) · 2026-08-15

**Why:** Kaggle's kernel output wasn't always ready when CI fetched it; retry the download instead of failing (despite the message, this changes CI).

Areas: `.github` (2)

<details>
<summary>2 files changed, +20 −3</summary>

- `.github/workflows/bench.yml` — modified (+10 −2)
- `.github/workflows/test-gpu.yml` — modified (+10 −1)

</details>

#### feat(ssyrk): readme updated

Added · [`c0643656`](https://github.com/manit2004/wgblas/commit/c0643656b97ec3ec69ec92b349b3134fe529cce7) · 2026-08-15

**Why:** Link ssyrk's docs from the README.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

#### feat(ssyrk): benchmarks and docs added

Added · [`04129a67`](https://github.com/manit2004/wgblas/commit/04129a6738f5aa32b1847431e8919109669d9a8d) · 2026-08-15

**Why:** Benchmark ssyrk against cuBLAS, with lda and transpose sweeps, and publish the results.

Areas: `docs` (271), `assets` (30), `benchmarks/ssyrk` (7), `benchmarks/results` (6), `benchmarks/bench-result`, `benchmarks/utils`

<details>
<summary>316 files changed, +15366 −3077</summary>

- `benchmarks/ssyrk/cuda/Makefile` — added (+19 −0)
- `benchmarks/ssyrk/cuda/lda.ssyrk.c` — added (+136 −0)
- `benchmarks/ssyrk/cuda/ssyrk.c` — added (+117 −0)
- `benchmarks/ssyrk/cuda/trans.ssyrk.c` — added (+103 −0)
- `benchmarks/ssyrk/wgblas/lda.ssyrk.js` — added (+74 −0)
- `benchmarks/ssyrk/wgblas/ssyrk.js` — added (+74 −0)
- `benchmarks/ssyrk/wgblas/trans.ssyrk.js` — added (+62 −0)
- `benchmarks/utils/helpers.h` — modified (+39 −0)
- `assets/benchmarks/` — 30 generated files: 30 added (+970 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 added (+267 −0)
- `benchmarks/results/` — 6 generated files: 6 added (+404 −0)
- `docs/` — 271 generated files: 239 modified, 32 added (+13101 −3077)

</details>

#### feat(ssyrk): tests added

Added · [`3283efb8`](https://github.com/manit2004/wgblas/commit/3283efb8c993cb37e9197801b3684079f66b87b0) · 2026-08-15

**Why:** Test ssyrk against @stdlib, teaching the helpers that a square C has no separate m.

Areas: `tests/ssyrk` (5), `tests/helpers` (2)

<details>
<summary>7 files changed, +441 −4</summary>

- `tests/helpers/stdlib.js` — modified (+14 −1)
- `tests/helpers/validation.js` — modified (+10 −3)
- `tests/ssyrk/edge-cases-column-major.json` — added (+62 −0)
- `tests/ssyrk/edge-cases.json` — added (+74 −0)
- `tests/ssyrk/helpers.js` — added (+43 −0)
- `tests/ssyrk/src/gpustorage.ssyrk.js` — added (+124 −0)
- `tests/ssyrk/src/test.ssyrk.js` — added (+114 −0)

</details>

#### feat(ssyrk): examples added

Added · [`7484d3dd`](https://github.com/manit2004/wgblas/commit/7484d3dd332045d1d0478b4527e5eeefcdd31740) · 2026-08-15

**Why:** Add ssyrk's examples, and record its passes in one timed command encoder.

Areas: `examples/ssyrk` (3), `src/ssyrk`, `src/util`

<details>
<summary>5 files changed, +117 −9</summary>

- `examples/ssyrk/gpu.ssyrk.js` — added (+35 −0)
- `examples/ssyrk/ssyrk.js` — added (+29 −0)
- `examples/ssyrk/web/ssyrk.html` — added (+32 −0)
- `src/ssyrk/ssyrk.mjs` — modified (+17 −7)
- `src/util/buffer.mjs` — modified (+4 −2)

</details>

#### feat(ssyrk): core implementation added for ssyrk

Added · [`6d335ef1`](https://github.com/manit2004/wgblas/commit/6d335ef1a3d3f1845b5ed2d7182ff0825bd4f5f2) · 2026-08-15

**Why:** Add ssyrk (symmetric rank-k update C := αAAᵀ + βC), built on the sgemmtr kernels.

Areas: `src/ssyrk` (2), `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>7 files changed, +267 −3</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `src/ssyrk/ssyrk.d.mts` — added (+90 −0)
- `src/ssyrk/ssyrk.mjs` — added (+166 −0)
- `tsconfig.json` — modified (+2 −1)

</details>

#### feat(sgemmtr): readme link updated

Added · [`b0329b49`](https://github.com/manit2004/wgblas/commit/b0329b490ff5717d2eeaf3dfc8a2eed871539bf9) · 2026-08-15

**Why:** Link sgemmtr's docs from the README.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

#### feat(init): dumpshaders toggle added

Added · [`90ed21f5`](https://github.com/manit2004/wgblas/commit/90ed21f59768b776b01a4e33004150a0cbc1137c) · 2026-08-14

**Why:** Add a dumpShaders option to init that forwards Dawn's dump_shaders toggle, to inspect the backend code a kernel compiles to when tuning.

Areas: `index.d.mts`, `src`

<details>
<summary>2 files changed, +14 −1</summary>

- `index.d.mts` — modified (+5 −0)
- `src/init.mjs` — modified (+9 −1)

</details>

#### feat(sgemmtr): docs added

Added · [`c5781e77`](https://github.com/manit2004/wgblas/commit/c5781e77dcf651b02da6366bcedd5a77e7d3ff12) · 2026-08-14

**Why:** Rebuild the docs with sgemmtr.

Areas: `docs` (222), `assets` (4), `benchmarks/bench-result` (2)

<details>
<summary>228 files changed, +3687 −3004</summary>

- `assets/benchmarks/` — 4 generated files: 4 added (+124 −0)
- `benchmarks/bench-result/` — 2 generated files: 2 added (+48 −0)
- `docs/` — 222 generated files: 215 modified, 7 added (+3515 −3004)

</details>

#### feat(sgemmtr): benchmarks added for sgemmtr

Added · [`065ac45a`](https://github.com/manit2004/wgblas/commit/065ac45a2d151eded18439a0ec53932d45941ee8) · 2026-08-14

**Why:** Benchmark sgemmtr (there's no cuBLAS equivalent to compare against).

Areas: `benchmarks/results` (2), `benchmarks/sgemmtr`

<details>
<summary>3 files changed, +181 −0</summary>

- `benchmarks/sgemmtr/wgblas/sgemmtr.js` — added (+81 −0)
- `benchmarks/results/` — 2 generated files: 2 added (+100 −0)

</details>

#### feat(sgemmtr): tests added for sgemmtr

Added · [`24fda33e`](https://github.com/manit2004/wgblas/commit/24fda33ebfb1f14b2895ae4bfd55509fa217e847) · 2026-08-14

**Why:** Test sgemmtr against @stdlib's sgemm restricted to the chosen triangle, since there's no reference package for sgemmtr itself.

Areas: `tests/sgemmtr` (5), `tests/helpers`, `tests/validation`

<details>
<summary>7 files changed, +511 −1</summary>

- `tests/helpers/stdlib.js` — modified (+23 −0)
- `tests/sgemmtr/edge-cases-column-major.json` — added (+79 −0)
- `tests/sgemmtr/edge-cases.json` — added (+102 −0)
- `tests/sgemmtr/helpers.js` — added (+45 −0)
- `tests/sgemmtr/src/gpustorage.sgemmtr.js` — added (+138 −0)
- `tests/sgemmtr/src/test.sgemmtr.js` — added (+123 −0)
- `tests/validation/params/uplo.json` — modified (+1 −1)

</details>

#### feat(sgemmtr): examples added for sgemmtr

Added · [`29cd1122`](https://github.com/manit2004/wgblas/commit/29cd112294ce7aba4cc1ab97f3e552eaeb1097d2) · 2026-08-14

**Why:** Add sgemmtr's examples.

Areas: `examples/sgemmtr` (3)

<details>
<summary>3 files changed, +104 −0</summary>

- `examples/sgemmtr/gpu.sgemmtr.js` — added (+39 −0)
- `examples/sgemmtr/sgemmtr.js` — added (+31 −0)
- `examples/sgemmtr/web/sgemmtr.html` — added (+34 −0)

</details>

#### feat(sgemmtr): config files added for sgemmtr

Added · [`6437ffdd`](https://github.com/manit2004/wgblas/commit/6437ffddad88d13e10a8014e51914f8db6b738aa) · 2026-08-14

**Why:** Export sgemmtr from the package, its types and the REPL.

Areas: `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>5 files changed, +11 −3</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `tsconfig.json` — modified (+2 −1)

</details>

#### feat(sgemmtr): sgemmtr core added

Added · [`65977c59`](https://github.com/manit2004/wgblas/commit/65977c59b382b3cbdb0a7b738511d03107d59537) · 2026-08-14

**Why:** Add sgemmtr (a matrix product that updates only one triangle of C), reusing sgemm's small and large kernels with a triangle mask.

Areas: `src/shaders` (3), `src/sgemmtr` (2)

<details>
<summary>5 files changed, +538 −0</summary>

- `src/sgemmtr/sgemmtr.d.mts` — added (+104 −0)
- `src/sgemmtr/sgemmtr.mjs` — added (+203 −0)
- `src/shaders/browser-shaders.mjs` — modified (+4 −0)
- `src/shaders/sgemmtr_large.wgsl` — added (+117 −0)
- `src/shaders/sgemmtr_small.wgsl` — added (+110 −0)

</details>

#### chore: bench.mk updated to run all benchmarks at once

Build & CI · [`4c2ae486`](https://github.com/manit2004/wgblas/commit/4c2ae486bbdfefa3042283375c9a4942d4668a20) · 2026-08-14

**Why:** Make `make bench` run every benchmark, including the new sweeps, in one go.

Areas: `benchmarks`

<details>
<summary>1 file changed, +5 −2</summary>

- `benchmarks/bench.mk` — modified (+5 −2)

</details>

#### docs(benchmarks): moved svg to assets/benchmarks instead of inlining it inside mjs files

Documentation · [`985a0d4c`](https://github.com/manit2004/wgblas/commit/985a0d4cf775dc5ea9ae290d55f22547c9cb3683) · 2026-08-14

**Why:** Inlining every chart's SVG made the generated docs modules huge; write SVGs to assets/benchmarks and reference them.

Areas: `docs` (524), `assets` (380), `benchmarks/bench-result` (65), `scripts`

<details>
<summary>970 files changed, +38167 −37908</summary>

- `scripts/gen-bench-tables.py` — modified (+55 −13)
- `assets/benchmarks/` — 380 generated files: 380 added (+18556 −0)
- `benchmarks/bench-result/` — 65 generated files: 65 modified (+472 −19028)
- `docs/` — 524 generated files: 381 added, 143 modified (+19084 −18867)

</details>

#### feat(sgemm): added sgemm link to readme

Added · [`952c60c9`](https://github.com/manit2004/wgblas/commit/952c60c9577f206ffa12bb22df3e05b1cdf6351a) · 2026-08-14

**Why:** Link sgemm's docs from the README.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

#### feat(sgemm): tests added for sgemm

Added · [`5e7e5e67`](https://github.com/manit2004/wgblas/commit/5e7e5e6783281fc922c3a485d3372f3ca5dffb2d) · 2026-08-14

**Why:** Test sgemm against @stdlib, teaching the fixtures and validation helpers Level 3 shapes, where each operand's shape depends on its own transpose flag.

Areas: `tests/validation` (7), `tests/sgemm` (5), `tests/helpers` (3), `tests/srot` (2), `package-lock.json`, `package.json`

<details>
<summary>19 files changed, +1627 −129</summary>

- `package-lock.json` — modified (+979 −94)
- `package.json` — modified (+1 −0)
- `tests/helpers/fixtures.js` — modified (+24 −14)
- `tests/helpers/stdlib.js` — modified (+17 −0)
- `tests/helpers/validation.js` — modified (+54 −12)
- `tests/sgemm/edge-cases-column-major.json` — added (+72 −0)
- `tests/sgemm/edge-cases.json` — added (+92 −0)
- `tests/sgemm/helpers.js` — added (+38 −0)
- `tests/sgemm/src/gpustorage.sgemm.js` — added (+135 −0)
- `tests/sgemm/src/test.sgemm.js` — added (+121 −0)
- `tests/srot/src/gpustorage.srot.js` — modified (+1 −1)
- `tests/srot/src/test.srot.js` — modified (+1 −1)
- `tests/validation/params/A.json` — modified (+16 −1)
- `tests/validation/params/B.json` — added (+18 −0)
- `tests/validation/params/C.json` — added (+18 −0)
- `tests/validation/params/cosine.json` — renamed from `tests/validation/params/c.json` (+0 −0)
- `tests/validation/params/k.json` — added (+17 −0)
- `tests/validation/params/ld.json` — added (+17 −0)
- `tests/validation/params/trans.json` — modified (+6 −6)

</details>

#### feat(sgemm): ldb and trans sweep added

Added · [`7c5f8059`](https://github.com/manit2004/wgblas/commit/7c5f8059fd20f8d3b4719f4c29cd442d1174415e) · 2026-08-13

**Why:** Add ldb and transpose sweeps for sgemm: transB dominates (+22–57% at n = 1024) while transA barely matters.

Areas: `docs` (75), `benchmarks/results` (8), `benchmarks/sgemm` (7), `benchmarks/bench-result`, `benchmarks`, `benchmarks/utils`, `scripts`

<details>
<summary>94 files changed, +5870 −269</summary>

- `benchmarks/bench.mk` — modified (+8 −1)
- `benchmarks/sgemm/cuda/Makefile` — modified (+14 −6)
- `benchmarks/sgemm/cuda/ldb.sgemm.c` — added (+153 −0)
- `benchmarks/sgemm/cuda/sgemm.c` — renamed from `benchmarks/sgemm/cuda/benchmark.c` (+5 −2)
- `benchmarks/sgemm/cuda/trans.sgemm.c` — added (+154 −0)
- `benchmarks/sgemm/wgblas/ldb.sgemm.js` — added (+86 −0)
- `benchmarks/sgemm/wgblas/sgemm.js` — renamed from `benchmarks/sgemm/benchmark.sgemm.js` (+13 −6)
- `benchmarks/sgemm/wgblas/trans.sgemm.js` — added (+83 −0)
- `benchmarks/utils/helpers.h` — modified (+2 −2)
- `scripts/gen-bench-tables.py` — modified (+182 −10)
- `benchmarks/bench-result/` — 1 generated file: 1 modified (+1677 −27)
- `benchmarks/results/` — 8 generated files: 6 added, 2 deleted (+930 −58)
- `docs/` — 75 generated files: 75 modified (+2563 −157)

</details>

#### perf(blas level 2): added stride, lda and trans sweep for blas level 2

Performance · [`7d968d33`](https://github.com/manit2004/wgblas/commit/7d968d33e39addae0eb9d3f88dce174e33741a65) · 2026-08-12

**Why:** Add stride, lda and transpose sweeps for Level 2, which found a 1.7–1.8× penalty when a row's stride is a multiple of 128 bytes.

Areas: `docs` (90), `benchmarks/results` (40), `benchmarks/bench-result` (16), `benchmarks/ssyr` (7), `benchmarks/ssyr2` (7), `benchmarks/strmv` (7), `benchmarks/sger` (5), `benchmarks/ssymv` (5), and 5 more

<details>
<summary>184 files changed, +23398 −1367</summary>

- `benchmarks/bench.mk` — modified (+15 −1)
- `benchmarks/sger/cuda/Makefile` — modified (+11 −6)
- `benchmarks/sger/cuda/lda.sger.c` — added (+133 −0)
- `benchmarks/sger/cuda/sger.c` — renamed from `benchmarks/sger/cuda/benchmark.c` (+5 −2)
- `benchmarks/sger/wgblas/lda.sger.js` — added (+80 −0)
- `benchmarks/sger/wgblas/sger.js` — renamed from `benchmarks/sger/benchmark.sger.js` (+4 −3)
- `benchmarks/ssymv/cuda/Makefile` — modified (+10 −7)
- `benchmarks/ssymv/cuda/lda.ssymv.c` — added (+108 −0)
- `benchmarks/ssymv/cuda/ssymv.c` — renamed from `benchmarks/ssymv/cuda/benchmark.c` (+6 −3)
- `benchmarks/ssymv/wgblas/lda.ssymv.js` — added (+89 −0)
- `benchmarks/ssymv/wgblas/ssymv.js` — renamed from `benchmarks/ssymv/benchmark.ssymv.js` (+4 −3)
- `benchmarks/ssyr/cuda/Makefile` — modified (+14 −6)
- `benchmarks/ssyr/cuda/lda.ssyr.c` — added (+100 −0)
- `benchmarks/ssyr/cuda/ssyr.c` — renamed from `benchmarks/ssyr/cuda/benchmark.c` (+1 −1)
- `benchmarks/ssyr/cuda/uplo.ssyr.c` — added (+101 −0)
- `benchmarks/ssyr/wgblas/lda.ssyr.js` — added (+79 −0)
- `benchmarks/ssyr/wgblas/ssyr.js` — renamed from `benchmarks/ssyr/benchmark.ssyr.js` (+4 −3)
- `benchmarks/ssyr/wgblas/uplo.ssyr.js` — added (+72 −0)
- `benchmarks/ssyr2/cuda/Makefile` — modified (+14 −6)
- `benchmarks/ssyr2/cuda/lda.ssyr2.c` — added (+104 −0)
- `benchmarks/ssyr2/cuda/ssyr2.c` — renamed from `benchmarks/ssyr2/cuda/benchmark.c` (+1 −1)
- `benchmarks/ssyr2/cuda/uplo.ssyr2.c` — added (+106 −0)
- `benchmarks/ssyr2/wgblas/lda.ssyr2.js` — added (+78 −0)
- `benchmarks/ssyr2/wgblas/ssyr2.js` — renamed from `benchmarks/ssyr2/benchmark.ssyr2.js` (+4 −3)
- `benchmarks/ssyr2/wgblas/uplo.ssyr2.js` — added (+74 −0)
- `benchmarks/strmv/cuda/Makefile` — modified (+13 −7)
- `benchmarks/strmv/cuda/lda.strmv.c` — added (+135 −0)
- `benchmarks/strmv/cuda/strmv.c` — renamed from `benchmarks/strmv/cuda/benchmark.c` (+1 −1)
- `benchmarks/strmv/cuda/trans.strmv.c` — added (+127 −0)
- `benchmarks/strmv/wgblas/lda.strmv.js` — added (+87 −0)
- `benchmarks/strmv/wgblas/strmv.js` — renamed from `benchmarks/strmv/benchmark.strmv.js` (+6 −3)
- `benchmarks/strmv/wgblas/trans.strmv.js` — added (+76 −0)
- `benchmarks/strsv/cuda/Makefile` — modified (+7 −7)
- `benchmarks/strsv/cuda/strsv.c` — renamed from `benchmarks/strsv/cuda/benchmark.c` (+8 −1)
- `benchmarks/strsv/wgblas/strsv.js` — renamed from `benchmarks/strsv/benchmark.strsv.js` (+20 −5)
- `benchmarks/utils/helpers.h` — modified (+82 −0)
- `package-lock.json` — modified (+3 −3)
- `scripts/gen-bench-tables.py` — modified (+302 −4)
- `benchmarks/bench-result/` — 16 generated files: 16 modified (+6774 −323)
- `benchmarks/results/` — 40 generated files: 28 added, 12 deleted (+3891 −345)
- `docs/` — 90 generated files: 90 modified (+10649 −623)

</details>

#### perf: added stride sweep and trans sweep for level 1 and sgemv

Performance · [`a9caaf94`](https://github.com/manit2004/wgblas/commit/a9caaf94754808e65f5565c0c36d077bc3ef1439) · 2026-08-12

**Why:** Add stride and transpose sweeps for sgemv, where the transposed read pattern costs differently.

Areas: `docs` (90), `benchmarks/bench-result` (16), `benchmarks/results` (8), `benchmarks/sgemv` (7), `benchmarks`, `benchmarks/srotm`, `scripts`

<details>
<summary>124 files changed, +9406 −468</summary>

- `benchmarks/bench.mk` — modified (+8 −1)
- `benchmarks/sgemv/cuda/Makefile` — modified (+14 −6)
- `benchmarks/sgemv/cuda/sgemv.c` — renamed from `benchmarks/sgemv/cuda/benchmark.c` (+5 −2)
- `benchmarks/sgemv/cuda/stride.sgemv.c` — added (+140 −0)
- `benchmarks/sgemv/cuda/trans.sgemv.c` — added (+145 −0)
- `benchmarks/sgemv/wgblas/sgemv.js` — renamed from `benchmarks/sgemv/benchmark.sgemv.js` (+7 −5)
- `benchmarks/sgemv/wgblas/stride.sgemv.js` — added (+93 −0)
- `benchmarks/sgemv/wgblas/trans.sgemv.js` — added (+92 −0)
- `benchmarks/srotm/wgblas/srotm.js` — modified (+3 −0)
- `scripts/gen-bench-tables.py` — modified (+92 −2)
- `benchmarks/bench-result/` — 16 generated files: 16 modified (+2829 −114)
- `benchmarks/results/` — 8 generated files: 6 added, 2 deleted (+1587 −67)
- `docs/` — 90 generated files: 90 modified (+4391 −271)

</details>

#### perf(blas level 1): added stride sweep for other blas level 1 routines

Performance · [`da4bc716`](https://github.com/manit2004/wgblas/commit/da4bc71603fe0acb8cd2d9334c9a62108ea1d402) · 2026-08-11

**Why:** Extend the stride sweep to every Level 1 routine.

Areas: `docs` (125), `benchmarks/results` (66), `benchmarks/bench-result` (51), `benchmarks/dasum` (5), `benchmarks/idamax` (5), `benchmarks/isamax` (5), `benchmarks/sasum` (5), `benchmarks/scopy` (5), and 6 more

<details>
<summary>297 files changed, +19256 −4925</summary>

- `benchmarks/dasum/cuda/Makefile` — modified (+11 −6)
- `benchmarks/dasum/cuda/dasum.c` — renamed from `benchmarks/dasum/cuda/benchmark.c` (+6 −4)
- `benchmarks/dasum/cuda/stride.dasum.c` — added (+110 −0)
- `benchmarks/dasum/wgblas/dasum.js` — renamed from `benchmarks/dasum/benchmark.dasum.js` (+7 −6)
- `benchmarks/dasum/wgblas/stride.dasum.js` — added (+81 −0)
- `benchmarks/idamax/cuda/Makefile` — modified (+11 −6)
- `benchmarks/idamax/cuda/idamax.c` — renamed from `benchmarks/idamax/cuda/benchmark.c` (+6 −4)
- `benchmarks/idamax/cuda/stride.idamax.c` — added (+110 −0)
- `benchmarks/idamax/wgblas/idamax.js` — renamed from `benchmarks/idamax/benchmark.idamax.js` (+7 −6)
- `benchmarks/idamax/wgblas/stride.idamax.js` — added (+81 −0)
- `benchmarks/isamax/cuda/Makefile` — modified (+11 −6)
- `benchmarks/isamax/cuda/isamax.c` — renamed from `benchmarks/isamax/cuda/benchmark.c` (+5 −4)
- `benchmarks/isamax/cuda/stride.isamax.c` — added (+107 −0)
- `benchmarks/isamax/wgblas/isamax.js` — renamed from `benchmarks/isamax/benchmark.isamax.js` (+6 −4)
- `benchmarks/isamax/wgblas/stride.isamax.js` — added (+81 −0)
- `benchmarks/sasum/cuda/Makefile` — modified (+11 −6)
- `benchmarks/sasum/cuda/sasum.c` — renamed from `benchmarks/sasum/cuda/benchmark.c` (+5 −4)
- `benchmarks/sasum/cuda/stride.sasum.c` — added (+107 −0)
- `benchmarks/sasum/wgblas/sasum.js` — renamed from `benchmarks/sasum/benchmark.sasum.js` (+6 −4)
- `benchmarks/sasum/wgblas/stride.sasum.js` — added (+81 −0)
- `benchmarks/scopy/cuda/Makefile` — modified (+11 −6)
- `benchmarks/scopy/cuda/scopy.c` — renamed from `benchmarks/scopy/cuda/benchmark.c` (+7 −5)
- `benchmarks/scopy/cuda/stride.scopy.c` — added (+112 −0)
- `benchmarks/scopy/wgblas/scopy.js` — renamed from `benchmarks/scopy/benchmark.scopy.js` (+5 −5)
- `benchmarks/scopy/wgblas/stride.scopy.js` — added (+83 −0)
- `benchmarks/sdot/cuda/Makefile` — modified (+11 −6)
- `benchmarks/sdot/cuda/sdot.c` — renamed from `benchmarks/sdot/cuda/benchmark.c` (+7 −5)
- `benchmarks/sdot/cuda/stride.sdot.c` — added (+113 −0)
- `benchmarks/sdot/wgblas/sdot.js` — renamed from `benchmarks/sdot/benchmark.sdot.js` (+5 −5)
- `benchmarks/sdot/wgblas/stride.sdot.js` — added (+83 −0)
- `benchmarks/snrm2/cuda/Makefile` — modified (+11 −6)
- `benchmarks/snrm2/cuda/snrm2.c` — renamed from `benchmarks/snrm2/cuda/benchmark.c` (+5 −4)
- `benchmarks/snrm2/cuda/stride.snrm2.c` — added (+107 −0)
- `benchmarks/snrm2/wgblas/snrm2.js` — renamed from `benchmarks/snrm2/benchmark.snrm2.js` (+6 −4)
- `benchmarks/snrm2/wgblas/stride.snrm2.js` — added (+81 −0)
- `benchmarks/srot/cuda/Makefile` — modified (+11 −6)
- `benchmarks/srot/cuda/srot.c` — renamed from `benchmarks/srot/cuda/benchmark.c` (+7 −5)
- `benchmarks/srot/cuda/stride.srot.c` — added (+117 −0)
- `benchmarks/srot/wgblas/srot.js` — renamed from `benchmarks/srot/benchmark.srot.js` (+6 −4)
- `benchmarks/srot/wgblas/stride.srot.js` — added (+87 −0)
- `benchmarks/srotm/cuda/Makefile` — modified (+11 −6)
- `benchmarks/srotm/cuda/srotm.c` — renamed from `benchmarks/srotm/cuda/benchmark.c` (+7 −6)
- `benchmarks/srotm/cuda/stride.srotm.c` — added (+116 −0)
- `benchmarks/srotm/wgblas/srotm.js` — renamed from `benchmarks/srotm/benchmark.srotm.js` (+6 −4)
- `benchmarks/srotm/wgblas/stride.srotm.js` — added (+86 −0)
- `benchmarks/sscal/cuda/Makefile` — modified (+11 −6)
- `benchmarks/sscal/cuda/sscal.c` — renamed from `benchmarks/sscal/cuda/benchmark.c` (+7 −5)
- `benchmarks/sscal/cuda/stride.sscal.c` — added (+108 −0)
- `benchmarks/sscal/wgblas/sscal.js` — renamed from `benchmarks/sscal/benchmark.sscal.js` (+7 −6)
- `benchmarks/sscal/wgblas/stride.sscal.js` — added (+83 −0)
- `benchmarks/sswap/cuda/Makefile` — modified (+11 −6)
- `benchmarks/sswap/cuda/sswap.c` — renamed from `benchmarks/sswap/cuda/benchmark.c` (+7 −5)
- `benchmarks/sswap/cuda/stride.sswap.c` — added (+112 −0)
- `benchmarks/sswap/wgblas/sswap.js` — renamed from `benchmarks/sswap/benchmark.sswap.js` (+5 −5)
- `benchmarks/sswap/wgblas/stride.sswap.js` — added (+83 −0)
- `benchmarks/bench-result/` — 51 generated files: 51 modified (+5431 −1507)
- `benchmarks/results/` — 66 generated files: 44 added, 22 deleted (+2918 −836)
- `docs/` — 125 generated files: 125 modified (+8522 −2412)

</details>

#### perf(saxpy): stride sweep benchmarks added for saxpy

Performance · [`8d7f096d`](https://github.com/manit2004/wgblas/commit/8d7f096d3acccb48f87b14c743c6e82137af9e37) · 2026-08-11

**Why:** The benchmarks only measured unit stride, the best case; add a stride sweep for saxpy against cuBLAS, since real BLAS calls often walk a matrix row or column.

Areas: `docs` (79), `benchmarks/results` (6), `benchmarks/saxpy` (5), `benchmarks/bench-result` (4), `benchmarks/utils` (2), `.gitignore`, `benchmarks`, `scripts`

<details>
<summary>99 files changed, +1993 −437</summary>

- `.gitignore` — modified (+4 −2)
- `benchmarks/bench.mk` — modified (+12 −6)
- `benchmarks/saxpy/cuda/Makefile` — modified (+11 −6)
- `benchmarks/saxpy/cuda/saxpy.c` — renamed from `benchmarks/saxpy/cuda/benchmark.c` (+4 −3)
- `benchmarks/saxpy/cuda/stride.saxpy.c` — added (+113 −0)
- `benchmarks/saxpy/wgblas/saxpy.js` — renamed from `benchmarks/saxpy/benchmark.saxpy.js` (+5 −5)
- `benchmarks/saxpy/wgblas/stride.saxpy.js` — added (+84 −0)
- `benchmarks/utils/helpers.h` — modified (+82 −0)
- `benchmarks/utils/helpers.mjs` — modified (+18 −3)
- `scripts/gen-bench-tables.py` — modified (+118 −12)
- `benchmarks/bench-result/` — 4 generated files: 4 modified (+452 −82)
- `benchmarks/results/` — 6 generated files: 4 added, 2 deleted (+266 −76)
- `docs/` — 79 generated files: 79 modified (+824 −242)

</details>

#### feat(examples): changed gpu targets in examples to gpu from gpuvec

Added · [`e798bb23`](https://github.com/manit2004/wgblas/commit/e798bb237fbf99aa83b214d7ceba70d0786a70ac) · 2026-08-11

**Why:** Level 3 examples use GpuMatrix, so "gpuvec" no longer fit; rename the GPU-resident examples and make targets to "gpu".

Areas: `examples` (2), `examples/dasum`, `examples/idamax`, `examples/isamax`, `examples/sasum`, `examples/saxpy`, `examples/scopy`, `examples/sdot`, and 33 more

<details>
<summary>42 files changed, +32 −30</summary>

- `examples/dasum/gpu.dasum.js` — renamed from `examples/dasum/gpuvec.dasum.js` (+0 −0)
- `examples/examples.mk` — modified (+5 −5)
- `examples/idamax/gpu.idamax.js` — renamed from `examples/idamax/gpuvec.idamax.js` (+0 −0)
- `examples/index.mjs` — modified (+7 −5)
- `examples/isamax/gpu.isamax.js` — renamed from `examples/isamax/gpuvec.isamax.js` (+0 −0)
- `examples/sasum/gpu.sasum.js` — renamed from `examples/sasum/gpuvec.sasum.js` (+0 −0)
- `examples/saxpy/gpu.saxpy.js` — renamed from `examples/saxpy/gpuvec.saxpy.js` (+0 −0)
- `examples/scopy/gpu.scopy.js` — renamed from `examples/scopy/gpuvec.scopy.js` (+0 −0)
- `examples/sdot/gpu.sdot.js` — renamed from `examples/sdot/gpuvec.sdot.js` (+0 −0)
- `examples/sgemm/gpu.sgemm.js` — renamed from `examples/sgemm/gpuvec.sgemm.js` (+0 −0)
- `examples/sgemv/gpu.sgemv.js` — renamed from `examples/sgemv/gpuvec.sgemv.js` (+0 −0)
- `examples/sger/gpu.sger.js` — renamed from `examples/sger/gpuvec.sger.js` (+0 −0)
- `examples/snrm2/gpu.snrm2.js` — renamed from `examples/snrm2/gpuvec.snrm2.js` (+0 −0)
- `examples/srot/gpu.srot.js` — renamed from `examples/srot/gpuvec.srot.js` (+0 −0)
- `examples/srotm/gpu.srotm.js` — renamed from `examples/srotm/gpuvec.srotm.js` (+0 −0)
- `examples/sscal/gpu.sscal.js` — renamed from `examples/sscal/gpuvec.sscal.js` (+0 −0)
- `examples/sswap/gpu.sswap.js` — renamed from `examples/sswap/gpuvec.sswap.js` (+0 −0)
- `examples/ssymv/gpu.ssymv.js` — renamed from `examples/ssymv/gpuvec.ssymv.js` (+0 −0)
- `examples/ssyr/gpu.ssyr.js` — renamed from `examples/ssyr/gpuvec.ssyr.js` (+0 −0)
- `examples/ssyr2/gpu.ssyr2.js` — renamed from `examples/ssyr2/gpuvec.ssyr2.js` (+0 −0)
- `examples/strmv/gpu.strmv.js` — renamed from `examples/strmv/gpuvec.strmv.js` (+0 −0)
- `examples/strsv/gpu.strsv.js` — renamed from `examples/strsv/gpuvec.strsv.js` (+0 −0)
- `src/dasum/dasum.d.mts` — modified (+1 −1)
- `src/idamax/idamax.d.mts` — modified (+1 −1)
- `src/isamax/isamax.d.mts` — modified (+1 −1)
- `src/sasum/sasum.d.mts` — modified (+1 −1)
- `src/saxpy/saxpy.d.mts` — modified (+1 −1)
- `src/scopy/scopy.d.mts` — modified (+1 −1)
- `src/sdot/sdot.d.mts` — modified (+1 −1)
- `src/sgemm/sgemm.d.mts` — modified (+1 −1)
- `src/sgemv/sgemv.d.mts` — modified (+1 −1)
- `src/sger/sger.d.mts` — modified (+1 −1)
- `src/snrm2/snrm2.d.mts` — modified (+1 −1)
- `src/srot/srot.d.mts` — modified (+1 −1)
- `src/srotm/srotm.d.mts` — modified (+1 −1)
- `src/sscal/sscal.d.mts` — modified (+1 −1)
- `src/sswap/sswap.d.mts` — modified (+1 −1)
- `src/ssymv/ssymv.d.mts` — modified (+1 −1)
- `src/ssyr/ssyr.d.mts` — modified (+1 −1)
- `src/ssyr2/ssyr2.d.mts` — modified (+1 −1)
- `src/strmv/strmv.d.mts` — modified (+1 −1)
- `src/strsv/strsv.d.mts` — modified (+1 −1)

</details>

#### feat(sgemm): added examples and docs for sgemm

Added · [`d7c42139`](https://github.com/manit2004/wgblas/commit/d7c42139f4e1feafe28cb5d7982e2a03478179e2) · 2026-08-11

**Why:** Add sgemm's examples and docs, and move the Level 2 routines' long usage comments from the .d.mts files into the docs.

Areas: `docs` (80), `examples/sgemm` (3), `src/sgemv` (2), `src/sger` (2), `src/ssymv` (2), `src/ssyr` (2), `src/ssyr2` (2), `src/strmv` (2), and 2 more

<details>
<summary>98 files changed, +450 −465</summary>

- `examples/sgemm/gpuvec.sgemm.js` — added (+32 −0)
- `examples/sgemm/sgemm.js` — added (+20 −0)
- `examples/sgemm/web/sgemm.html` — added (+34 −0)
- `src/sgemm/sgemm.d.mts` — modified (+3 −2)
- `src/sgemv/sgemv.d.mts` — modified (+0 −37)
- `src/sgemv/sgemv.mjs` — modified (+4 −0)
- `src/sger/sger.d.mts` — modified (+0 −33)
- `src/sger/sger.mjs` — modified (+2 −0)
- `src/ssymv/ssymv.d.mts` — modified (+0 −35)
- `src/ssymv/ssymv.mjs` — modified (+2 −0)
- `src/ssyr/ssyr.d.mts` — modified (+0 −29)
- `src/ssyr/ssyr.mjs` — modified (+2 −0)
- `src/ssyr2/ssyr2.d.mts` — modified (+0 −33)
- `src/ssyr2/ssyr2.mjs` — modified (+2 −0)
- `src/strmv/strmv.d.mts` — modified (+0 −35)
- `src/strmv/strmv.mjs` — modified (+2 −0)
- `src/strsv/strsv.d.mts` — modified (+0 −31)
- `src/strsv/strsv.mjs` — modified (+2 −0)
- `docs/` — 80 generated files: 78 modified, 2 added (+345 −230)

</details>

#### feat(sgemm): bench result comparison added

Added · [`a8877dcb`](https://github.com/manit2004/wgblas/commit/a8877dcbad283d40135249954cabd3a8ad70c05e) · 2026-08-11

**Why:** Add the sgemm benchmark comparison against cuBLAS.

Areas: `benchmarks/bench-result`

<details>
<summary>1 file changed, +111 −0</summary>

- `benchmarks/bench-result/` — 1 generated file: 1 added (+111 −0)

</details>

#### feat(sgemm): autotuning done for sgemm

Added · [`735d2e17`](https://github.com/manit2004/wgblas/commit/735d2e17082a24f5a04645b7ab35d9aa7f1c538b) · 2026-08-11

**Why:** One tile size couldn't win at every shape; ship small (32×32) and large (64×64) kernels and choose between them by matrix size.

Areas: `src/shaders` (3), `benchmarks/results` (2), `src/sgemm` (2), `docs`

<details>
<summary>8 files changed, +335 −86</summary>

- `src/sgemm/sgemm.d.mts` — modified (+4 −3)
- `src/sgemm/sgemm.mjs` — modified (+18 −6)
- `src/shaders/browser-shaders.mjs` — modified (+4 −2)
- `src/shaders/sgemm_large.wgsl` — renamed from `src/shaders/sgemm.wgsl` (+17 −12)
- `src/shaders/sgemm_small.wgsl` — added (+112 −0)
- `benchmarks/results/` — 2 generated files: 2 modified (+21 −21)
- `docs/` — 1 generated file: 1 modified (+159 −42)

</details>

#### feat(sgemm): 2D block tiling

Added · [`735199c6`](https://github.com/manit2004/wgblas/commit/735199c6c83081bb481f91cb0d936555f0160a78) · 2026-08-10

**Why:** Compute a 2D block of outputs per thread, as an outer product of register-cached values, for more reuse per load.

Areas: `benchmarks/results`, `docs`, `src/shaders`

<details>
<summary>3 files changed, +115 −71</summary>

- `src/shaders/sgemm.wgsl` — modified (+46 −22)
- `benchmarks/results/` — 1 generated file: 1 modified (+18 −18)
- `docs/` — 1 generated file: 1 modified (+51 −31)

</details>

#### feat(sgemm): 1D Blocktiling for Calculating Multiple Results per Thread After: m             n             k             compute_ms    compute_GFLOPs    compute_GBs ------------  ------------  ------------  ------------  ----------------  ------------- 32            32            32            0.0096        7.0166            1.7010 64            64            64            0.0119        44.7914           5.5128 128           128           128           0.0204        207.0470          12.8401 256           256           256           0.0708        475.8915          14.8137 512           512           512           0.4600        584.7561          9.1190 1024          1024          1024          3.5286        609.1839          4.7546

Added · [`fcfa0769`](https://github.com/manit2004/wgblas/commit/fcfa0769a001d49583b6dddd6e7cd67b988b8741) · 2026-08-10

**Why:** Compute several outputs per thread (1D block tiling), reusing each shared-memory read from registers: about 3× faster again.

Areas: `benchmarks/results`, `docs`, `src/sgemm`, `src/shaders`

<details>
<summary>4 files changed, +152 −106</summary>

- `src/sgemm/sgemm.mjs` — modified (+3 −3)
- `src/shaders/sgemm.wgsl` — modified (+46 −21)
- `benchmarks/results/` — 1 generated file: 1 modified (+18 −18)
- `docs/` — 1 generated file: 1 modified (+85 −64)

</details>

#### feat(sgemm): add shared memory cache blocking Current: m             n             k             compute_ms    compute_GFLOPs    compute_GBs ------------  ------------  ------------  ------------  ----------------  ------------- 32            32            32            0.0084        8.0765            1.9579 64            64            64            0.0106        50.3480           6.1967 128           128           128           0.0328        129.0000          8.0000 256           256           256           0.1860        181.1360          5.6385 512           512           512           1.3973        192.4837          3.0017 1024          1024          1024          11.0826       193.9607          1.5138

Added · [`256357f8`](https://github.com/manit2004/wgblas/commit/256357f8c1f58540a220dc0aa5aa67570ca67d82) · 2026-08-10

**Why:** Cache tiles of A and B in workgroup shared memory so each value is read from global memory once per tile: about 3× faster at 1024.

Areas: `benchmarks/results`, `docs`, `src/shaders`

<details>
<summary>3 files changed, +105 −60</summary>

- `src/shaders/sgemm.wgsl` — modified (+33 −13)
- `benchmarks/results/` — 1 generated file: 1 modified (+18 −18)
- `docs/` — 1 generated file: 1 modified (+54 −29)

</details>

#### feat(sgemm): global memory coalescing added; benchmarks improved

Added · [`e6017de9`](https://github.com/manit2004/wgblas/commit/e6017de977f5230dcbd3d2e22805cbdb0db6929e) · 2026-08-10

**Why:** Map threads so neighbouring threads read neighbouring addresses (coalesced global loads); add sgemm benchmarks against cuBLAS to measure each step.

Previous:
m             n             k             compute_ms    compute_GFLOPs    compute_GBs
------------  ------------  ------------  ------------  ----------------  -------------
32            32            32            0.0141        4.7783            1.1584
64            64            64            0.0205        26                3.2000
128           128           128           0.0881        47.9564           2.9740
256           256           256           0.5176        65.0742           2.0257
512           512           512           4.0043        67.1682           1.0475
1024          1024          1024          24.8141       86.6274           0.6761

After:
m             n             k             compute_ms    compute_GFLOPs    compute_GBs
------------  ------------  ------------  ------------  ----------------  -------------
32            32            32            0.0140        4.8440            1.1743
64            64            64            0.0199        26.8171           3.3006
128           128           128           0.0635        66.5471           4.1270
256           256           256           0.3031        111.1351          3.4595
512           512           512           3.3249        80.8935           1.2615
1024          1024          1024          22.6487       94.9097           0.7408

Areas: `benchmarks/sgemm` (3), `benchmarks/results` (2), `docs`, `src/sgemm`, `src/shaders`

<details>
<summary>8 files changed, +281 −8</summary>

- `benchmarks/sgemm/benchmark.sgemm.js` — added (+76 −0)
- `benchmarks/sgemm/cuda/Makefile` — added (+11 −0)
- `benchmarks/sgemm/cuda/benchmark.c` — added (+123 −0)
- `src/sgemm/sgemm.mjs` — modified (+2 −2)
- `src/shaders/sgemm.wgsl` — modified (+3 −2)
- `benchmarks/results/` — 2 generated files: 2 added (+58 −0)
- `docs/` — 1 generated file: 1 modified (+8 −4)

</details>

#### feat(sgemm): modified the shader code to match sibohems blog

Added · [`4244437a`](https://github.com/manit2004/wgblas/commit/4244437aca44b39deead34dc69e9c5ad4d146771) · 2026-08-10

**Why:** Restructure sgemm's kernel to follow Simon Boehm's CUDA matmul guide as the optimisation path.

Areas: `docs`, `src/sgemm`, `src/shaders`

<details>
<summary>3 files changed, +95 −57</summary>

- `src/sgemm/sgemm.mjs` — modified (+2 −2)
- `src/shaders/sgemm.wgsl` — modified (+16 −20)
- `docs/` — 1 generated file: 1 modified (+77 −35)

</details>

#### feat(sgemm): configuration files added for sgemm

Added · [`6bd25ca0`](https://github.com/manit2004/wgblas/commit/6bd25ca0fa90a2295209e68cebd3dc3eee8641ec) · 2026-08-10

**Why:** Export sgemm from the package, its types and the REPL.

Areas: `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>5 files changed, +11 −3</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `tsconfig.json` — modified (+2 −1)

</details>

#### fix: sgemm naive renamed to sgemm

Fixed · [`68ae0797`](https://github.com/manit2004/wgblas/commit/68ae0797c8a7c05ad396d37ea072c94465c287cc) · 2026-08-10

**Why:** Rename the naive shader to plain sgemm, since it will be optimised in place, and register it for browser builds.

Areas: `src/shaders` (2), `src/sgemm`

<details>
<summary>3 files changed, +4 −18</summary>

- `src/sgemm/sgemm.mjs` — modified (+1 −1)
- `src/shaders/browser-shaders.mjs` — modified (+2 −0)
- `src/shaders/sgemm.wgsl` — renamed from `src/shaders/sgemm_naive.wgsl` (+1 −17)

</details>

#### feat(tests): make file gpu target changed

Added · [`e8ee3ac4`](https://github.com/manit2004/wgblas/commit/e8ee3ac43a081bd57069bd489d8e18a20945bce7) · 2026-08-09

**Why:** Split the GPU-resident tests into their own make target and run the matching one from the commit hook.

Areas: `.husky`, `tests`

<details>
<summary>2 files changed, +8 −4</summary>

- `.husky/commit-msg` — modified (+2 −1)
- `tests/tests.mk` — modified (+6 −3)

</details>

#### feat(tests): pre commit uses low power for speed

Added · [`a8e86543`](https://github.com/manit2004/wgblas/commit/a8e86543f11598780cffe924a05d1fd3810e7ec7) · 2026-08-09

**Why:** Run the commit hook's tests on the low-power GPU, which starts faster for small scoped runs.

Areas: `.husky`

<details>
<summary>1 file changed, +3 −3</summary>

- `.husky/commit-msg` — modified (+3 −3)

</details>

#### feat(tests): allow low-power argument while running tests

Added · [`ab1dfb28`](https://github.com/manit2004/wgblas/commit/ab1dfb28f5f4407d015c5ac87a4d52a3ff48868c) · 2026-08-09

**Why:** Let tests pick the low-power GPU through an environment variable, so a laptop's integrated GPU can run them.

Areas: `tests/dasum` (2), `tests/idamax` (2), `tests/isamax` (2), `tests/sasum` (2), `tests/saxpy` (2), `tests/scopy` (2), `tests/sdot` (2), `tests/sgemv` (2), and 13 more

<details>
<summary>40 files changed, +94 −41</summary>

- `tests/dasum/src/gpustorage.dasum.js` — modified (+2 −1)
- `tests/dasum/src/test.dasum.js` — modified (+2 −1)
- `tests/helpers/device.js` — added (+15 −0)
- `tests/idamax/src/gpustorage.idamax.js` — modified (+2 −1)
- `tests/idamax/src/test.idamax.js` — modified (+2 −1)
- `tests/isamax/src/gpustorage.isamax.js` — modified (+2 −1)
- `tests/isamax/src/test.isamax.js` — modified (+2 −1)
- `tests/sasum/src/gpustorage.sasum.js` — modified (+2 −1)
- `tests/sasum/src/test.sasum.js` — modified (+2 −1)
- `tests/saxpy/src/gpustorage.saxpy.js` — modified (+2 −1)
- `tests/saxpy/src/test.saxpy.js` — modified (+2 −1)
- `tests/scopy/src/gpustorage.scopy.js` — modified (+2 −1)
- `tests/scopy/src/test.scopy.js` — modified (+2 −1)
- `tests/sdot/src/gpustorage.sdot.js` — modified (+2 −1)
- `tests/sdot/src/test.sdot.js` — modified (+2 −1)
- `tests/sgemv/src/gpustorage.sgemv.js` — modified (+2 −1)
- `tests/sgemv/src/test.sgemv.js` — modified (+2 −1)
- `tests/sger/src/gpustorage.sger.js` — modified (+2 −1)
- `tests/sger/src/test.sger.js` — modified (+2 −1)
- `tests/snrm2/src/gpustorage.snrm2.js` — modified (+2 −1)
- `tests/snrm2/src/test.snrm2.js` — modified (+2 −1)
- `tests/srot/src/gpustorage.srot.js` — modified (+2 −1)
- `tests/srot/src/test.srot.js` — modified (+2 −1)
- `tests/srotm/src/gpustorage.srotm.js` — modified (+2 −1)
- `tests/srotm/src/test.srotm.js` — modified (+2 −1)
- `tests/sscal/src/gpustorage.sscal.js` — modified (+2 −1)
- `tests/sscal/src/test.sscal.js` — modified (+2 −1)
- `tests/sswap/src/gpustorage.sswap.js` — modified (+2 −1)
- `tests/sswap/src/test.sswap.js` — modified (+2 −1)
- `tests/ssymv/src/gpustorage.ssymv.js` — modified (+2 −1)
- `tests/ssymv/src/test.ssymv.js` — modified (+2 −1)
- `tests/ssyr/src/gpustorage.ssyr.js` — modified (+2 −1)
- `tests/ssyr/src/test.ssyr.js` — modified (+2 −1)
- `tests/ssyr2/src/gpustorage.ssyr2.js` — modified (+2 −1)
- `tests/ssyr2/src/test.ssyr2.js` — modified (+2 −1)
- `tests/strmv/src/gpustorage.strmv.js` — modified (+2 −1)
- `tests/strmv/src/test.strmv.js` — modified (+2 −1)
- `tests/strsv/src/gpustorage.strsv.js` — modified (+2 −1)
- `tests/strsv/src/test.strsv.js` — modified (+2 −1)
- `tests/tests.mk` — modified (+3 −3)

</details>

#### feat(sgemm): naive implementation added

Added · [`457f2d93`](https://github.com/manit2004/wgblas/commit/457f2d9343911eef130fcdd5effe03a8c9e00694) · 2026-08-08

**Why:** Start Level 3 with sgemm: a naive one-thread-per-element kernel as the correctness baseline before optimising.

Areas: `src/sgemm` (2), `src/shaders`, `src/util`

<details>
<summary>4 files changed, +351 −3</summary>

- `src/sgemm/sgemm.d.mts` — added (+100 −0)
- `src/sgemm/sgemm.mjs` — added (+183 −0)
- `src/shaders/sgemm_naive.wgsl` — added (+62 −0)
- `src/util/compute.mjs` — modified (+6 −3)

</details>

#### fix: updated LICENSE holder from Github ID to real legal name

Fixed · [`68072152`](https://github.com/manit2004/wgblas/commit/68072152e2accad2cd4827bc2de6f49d2b3488b3) · 2026-08-08

**Why:** The LICENSE named the GitHub handle as copyright holder; a licence needs the legal name.

Areas: `LICENSE`

<details>
<summary>1 file changed, +1 −1</summary>

- `LICENSE` — modified (+1 −1)

</details>

#### feat(package-lock.json): npm audit fix

Added · [`d2be58a7`](https://github.com/manit2004/wgblas/commit/d2be58a7e1fe25a21b8e06dd2dd419aeab25be23) · 2026-08-07

**Why:** Run npm audit fix on the lockfile.

Areas: `package-lock.json`

<details>
<summary>1 file changed, +3 −3</summary>

- `package-lock.json` — modified (+3 −3)

</details>

#### feat(src/shaders): ddmulprotected added

Added · [`23e8b295`](https://github.com/manit2004/wgblas/commit/23e8b295762c94e3fcfc7eef1868ea9a6693413b) · 2026-08-07

**Why:** Add a protected double-double multiply whose error terms the shader compiler can't fold away by reassociating floating-point operations.

Areas: `src/shaders`

<details>
<summary>1 file changed, +21 −1</summary>

- `src/shaders/f64/utils/multiply.wgsl` — modified (+21 −1)

</details>

#### feat(multiply.wgsl): added double double multiplication

Added · [`544a072c`](https://github.com/manit2004/wgblas/commit/544a072c48dfd6430fd76d48ee452b9fc7ae39e7) · 2026-08-05

**Why:** Add double-double multiplication in WGSL, needed by the upcoming double-precision routines.

Areas: `src/shaders`

<details>
<summary>1 file changed, +61 −0</summary>

- `src/shaders/f64/utils/multiply.wgsl` — added (+61 −0)

</details>

#### fix(package.json): npm audit done

Fixed · [`cc04d4e2`](https://github.com/manit2004/wgblas/commit/cc04d4e213219d7f714e1df08eae241460ede099) · 2026-08-04

**Why:** Run npm audit fix on the lockfile.

Areas: `package-lock.json`

<details>
<summary>1 file changed, +6 −6</summary>

- `package-lock.json` — modified (+6 −6)

</details>

#### feat(idamax): regenerate docs, benchmarks written, updated readme

Added · [`5c76894b`](https://github.com/manit2004/wgblas/commit/5c76894b8a7149f8a5089a154d920bd79f87fbb8) · 2026-08-04

**Why:** Benchmark idamax against cuBLAS, link dasum and idamax from the README, and rebuild the docs.

Areas: `docs` (81), `benchmarks/idamax` (3), `benchmarks/results` (3), `benchmarks/bench-result` (2), `README.md`

<details>
<summary>90 files changed, +1141 −150</summary>

- `README.md` — modified (+2 −0)
- `benchmarks/idamax/benchmark.idamax.js` — added (+58 −0)
- `benchmarks/idamax/cuda/Makefile` — added (+11 −0)
- `benchmarks/idamax/cuda/benchmark.c` — added (+76 −0)
- `benchmarks/bench-result/` — 2 generated files: 2 added (+267 −0)
- `benchmarks/results/` — 3 generated files: 3 added (+138 −0)
- `docs/` — 81 generated files: 78 modified, 3 added (+589 −150)

</details>

#### feat(idamax): added tests

Added · [`be4ce3d4`](https://github.com/manit2004/wgblas/commit/be4ce3d4aea1a1decf11164d9335596cba337af1) · 2026-08-04

**Why:** Test idamax against @stdlib, including ties, where the smallest index must win as in CBLAS.

Areas: `tests/idamax` (3), `package-lock.json`, `package.json`, `tests/helpers`

<details>
<summary>6 files changed, +234 −0</summary>

- `package-lock.json` — modified (+83 −0)
- `package.json` — modified (+1 −0)
- `tests/helpers/stdlib.js` — modified (+2 −0)
- `tests/idamax/edge-cases.json` — added (+14 −0)
- `tests/idamax/src/gpustorage.idamax.js` — added (+66 −0)
- `tests/idamax/src/test.idamax.js` — added (+68 −0)

</details>

#### feat(idamax): added examples

Added · [`2b76969d`](https://github.com/manit2004/wgblas/commit/2b76969d9ed9a97b26c1a48ca0b76d5f56811cf7) · 2026-08-04

**Why:** Add idamax's examples.

Areas: `examples/idamax` (3)

<details>
<summary>3 files changed, +64 −0</summary>

- `examples/idamax/gpuvec.idamax.js` — added (+20 −0)
- `examples/idamax/idamax.js` — added (+14 −0)
- `examples/idamax/web/idamax.html` — added (+30 −0)

</details>

#### feat(idamax): core implementation added

Added · [`b7822610`](https://github.com/manit2004/wgblas/commit/b782261099ccf28bbb5731b66327e0723ca780cd) · 2026-08-04

**Why:** Add idamax (index of the largest |x| in double precision), splitting the double-double helpers into small reusable WGSL files (abs, compare) shared with dasum.

Areas: `src/shaders` (10), `src/dasum` (2), `src/idamax` (2), `docs`, `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, and 2 more

<details>
<summary>21 files changed, +678 −133</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `src/dasum/dasum.d.mts` — modified (+1 −1)
- `src/dasum/dasum.mjs` — modified (+6 −4)
- `src/idamax/idamax.d.mts` — added (+51 −0)
- `src/idamax/idamax.mjs` — added (+128 −0)
- `src/shaders/browser-shaders.mjs` — modified (+12 −0)
- `src/shaders/dasum.wgsl` — modified (+3 −2)
- `src/shaders/f64/dekker.wgsl` — modified (+4 −85)
- `src/shaders/f64/utils/abs.wgsl` — added (+10 −0)
- `src/shaders/f64/utils/add.wgsl` — added (+77 −0)
- `src/shaders/f64/utils/equal.wgsl` — added (+7 −0)
- `src/shaders/f64/utils/greater.wgsl` — added (+12 −0)
- `src/shaders/idamax.wgsl` — added (+96 −0)
- `src/shaders/reduction/argmaxF64.wgsl` — added (+50 −0)
- `src/shaders/reduction/sumF64.wgsl` — modified (+2 −2)
- `src/util/f64.mjs` — modified (+3 −3)
- `tsconfig.json` — modified (+1 −0)
- `docs/` — 1 generated file: 1 modified (+206 −34)

</details>

#### Fix link for ssyr2 function in README.md

Fixed · [`360cca93`](https://github.com/manit2004/wgblas/commit/360cca93609fd29d0bc612527cf4f805ad0bbea9) · 2026-07-31

**Why:** The ssyr2 README link was misspelled ("ssysr2") and 404'd.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −1</summary>

- `README.md` — modified (+1 −1)

</details>

#### Update README with additional function links

Documentation · [`bb7dd681`](https://github.com/manit2004/wgblas/commit/bb7dd681e4ca8f1eef06dc61a8aa9e20be36a145) · 2026-07-31

**Why:** Link sger, ssyr and ssyr2's docs from the README.

Added links for sger, ssyr, and ssyr2 functions to README.

Areas: `README.md`

<details>
<summary>1 file changed, +4 −1</summary>

- `README.md` — modified (+4 −1)

</details>

#### Add strsv function documentation link to README

Documentation · [`a266fbd8`](https://github.com/manit2004/wgblas/commit/a266fbd898a5d1e92b8c1b2988611b18c422ba5c) · 2026-07-28

**Why:** Link strsv's docs from the README.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

#### Bump lint-staged from 17.0.8 to 17.2.0

Dependencies · [`cc7dbf44`](https://github.com/manit2004/wgblas/commit/cc7dbf44e79b91380eb43c4c9bf421174a5f0fbb) · 2026-07-26

**Why:** Dependabot: lint-staged 17.2.0.

Bumps [lint-staged](https://github.com/lint-staged/lint-staged) from 17.0.8 to 17.2.0.
- [Release notes](https://github.com/lint-staged/lint-staged/releases)
- [Changelog](https://github.com/lint-staged/lint-staged/blob/main/CHANGELOG.md)
- [Commits](https://github.com/lint-staged/lint-staged/compare/v17.0.8...v17.2.0)

---
updated-dependencies:
- dependency-name: lint-staged
  dependency-version: 17.2.0
  dependency-type: direct:development
  update-type: version-update:semver-minor
...

Areas: `package-lock.json`

<details>
<summary>1 file changed, +4 −281</summary>

- `package-lock.json` — modified (+4 −281)

</details>

#### Bump eslint from 10.7.0 to 10.8.0

Dependencies · [`971ff88e`](https://github.com/manit2004/wgblas/commit/971ff88e2d5c12e1be32450951f254d762acf6bc) · 2026-07-26

**Why:** Dependabot: eslint 10.8.0.

Bumps [eslint](https://github.com/eslint/eslint) from 10.7.0 to 10.8.0.
- [Release notes](https://github.com/eslint/eslint/releases)
- [Commits](https://github.com/eslint/eslint/compare/v10.7.0...v10.8.0)

---
updated-dependencies:
- dependency-name: eslint
  dependency-version: 10.8.0
  dependency-type: direct:development
  update-type: version-update:semver-minor
...

Areas: `package-lock.json`

<details>
<summary>1 file changed, +8 −8</summary>

- `package-lock.json` — modified (+8 −8)

</details>

#### Bump prettier from 3.9.5 to 3.9.6

Dependencies · [`65eeb049`](https://github.com/manit2004/wgblas/commit/65eeb0494d079a6294547ceddbc9a4c86d7fab78) · 2026-07-26

**Why:** Dependabot: prettier 3.9.6.

Bumps [prettier](https://github.com/prettier/prettier) from 3.9.5 to 3.9.6.
- [Release notes](https://github.com/prettier/prettier/releases)
- [Changelog](https://github.com/prettier/prettier/blob/main/CHANGELOG.md)
- [Commits](https://github.com/prettier/prettier/compare/3.9.5...3.9.6)

---
updated-dependencies:
- dependency-name: prettier
  dependency-version: 3.9.6
  dependency-type: direct:development
  update-type: version-update:semver-patch
...

Areas: `package-lock.json`

<details>
<summary>1 file changed, +3 −3</summary>

- `package-lock.json` — modified (+3 −3)

</details>

#### Bump vite from 8.1.4 to 8.1.5

Dependencies · [`b9b291db`](https://github.com/manit2004/wgblas/commit/b9b291db401b377c61a52df8743ceca08b5222c2) · 2026-07-26

**Why:** Dependabot: vite 8.1.5.

Bumps [vite](https://github.com/vitejs/vite/tree/HEAD/packages/vite) from 8.1.4 to 8.1.5.
- [Release notes](https://github.com/vitejs/vite/releases)
- [Changelog](https://github.com/vitejs/vite/blob/main/packages/vite/CHANGELOG.md)
- [Commits](https://github.com/vitejs/vite/commits/v8.1.5/packages/vite)

---
updated-dependencies:
- dependency-name: vite
  dependency-version: 8.1.5
  dependency-type: direct:development
  update-type: version-update:semver-patch
...

Areas: `package-lock.json`

<details>
<summary>1 file changed, +90 −72</summary>

- `package-lock.json` — modified (+90 −72)

</details>

#### Bump typedoc from 0.28.19 to 0.28.20

Dependencies · [`b89e0755`](https://github.com/manit2004/wgblas/commit/b89e0755dd91b475413f7505053ae6044b4736fb) · 2026-07-26

**Why:** Dependabot: typedoc 0.28.20.

Bumps [typedoc](https://github.com/TypeStrong/TypeDoc) from 0.28.19 to 0.28.20.
- [Release notes](https://github.com/TypeStrong/TypeDoc/releases)
- [Changelog](https://github.com/TypeStrong/typedoc/blob/master/CHANGELOG.md)
- [Commits](https://github.com/TypeStrong/TypeDoc/compare/v0.28.19...v0.28.20)

---
updated-dependencies:
- dependency-name: typedoc
  dependency-version: 0.28.20
  dependency-type: direct:development
  update-type: version-update:semver-patch
...

Areas: `package-lock.json`

<details>
<summary>1 file changed, +5 −5</summary>

- `package-lock.json` — modified (+5 −5)

</details>

#### Bump actions/setup-python from 6 to 7

Dependencies · [`beef317f`](https://github.com/manit2004/wgblas/commit/beef317fdc5054a7cb0cc8e6a66e653bd44fee20) · 2026-07-26

**Why:** Dependabot: actions/setup-python v7.

Bumps [actions/setup-python](https://github.com/actions/setup-python) from 6 to 7.
- [Release notes](https://github.com/actions/setup-python/releases)
- [Commits](https://github.com/actions/setup-python/compare/v6...v7)

---
updated-dependencies:
- dependency-name: actions/setup-python
  dependency-version: '7'
  dependency-type: direct:production
  update-type: version-update:semver-major
...

Areas: `.github` (2)

<details>
<summary>2 files changed, +2 −2</summary>

- `.github/workflows/bench.yml` — modified (+1 −1)
- `.github/workflows/test-gpu.yml` — modified (+1 −1)

</details>

#### Bump actions/setup-node from 6 to 7

Dependencies · [`b68f995e`](https://github.com/manit2004/wgblas/commit/b68f995e4d82919516e6c21f012d99090d1293e1) · 2026-07-19

**Why:** Dependabot: move CI to actions/setup-node v7.

Bumps [actions/setup-node](https://github.com/actions/setup-node) from 6 to 7.
- [Release notes](https://github.com/actions/setup-node/releases)
- [Commits](https://github.com/actions/setup-node/compare/v6...v7)

---
updated-dependencies:
- dependency-name: actions/setup-node
  dependency-version: '7'
  dependency-type: direct:production
  update-type: version-update:semver-major
...

Areas: `.github`

<details>
<summary>1 file changed, +1 −1</summary>

- `.github/workflows/ci.yml` — modified (+1 −1)

</details>

#### Bump vite from 8.1.3 to 8.1.4

Dependencies · [`07bc9591`](https://github.com/manit2004/wgblas/commit/07bc95914cef02a75785824ef0b431208902f183) · 2026-07-12

**Why:** Dependabot: Vite 8.1.3 → 8.1.4.

Bumps [vite](https://github.com/vitejs/vite/tree/HEAD/packages/vite) from 8.1.3 to 8.1.4.
- [Release notes](https://github.com/vitejs/vite/releases)
- [Changelog](https://github.com/vitejs/vite/blob/main/packages/vite/CHANGELOG.md)
- [Commits](https://github.com/vitejs/vite/commits/v8.1.4/packages/vite)

---
updated-dependencies:
- dependency-name: vite
  dependency-version: 8.1.4
  dependency-type: direct:development
  update-type: version-update:semver-patch
...

Areas: `package-lock.json`

<details>
<summary>1 file changed, +8 −8</summary>

- `package-lock.json` — modified (+8 −8)

</details>

#### Bump fast-check from 4.8.0 to 4.9.0

Dependencies · [`d3403669`](https://github.com/manit2004/wgblas/commit/d340366997fab792f4a86a58d95f4f8d09f2718b) · 2026-07-12

**Why:** Dependabot: fast-check 4.8.0 → 4.9.0.

Bumps [fast-check](https://github.com/dubzzz/fast-check/tree/HEAD/packages/fast-check) from 4.8.0 to 4.9.0.
- [Release notes](https://github.com/dubzzz/fast-check/releases)
- [Changelog](https://github.com/dubzzz/fast-check/blob/main/packages/fast-check/CHANGELOG.md)
- [Commits](https://github.com/dubzzz/fast-check/commits/v4.9.0/packages/fast-check)

---
updated-dependencies:
- dependency-name: fast-check
  dependency-version: 4.9.0
  dependency-type: direct:development
  update-type: version-update:semver-minor
...

Areas: `package-lock.json`

<details>
<summary>1 file changed, +3 −3</summary>

- `package-lock.json` — modified (+3 −3)

</details>

#### Bump eslint from 10.6.0 to 10.7.0

Dependencies · [`3112e140`](https://github.com/manit2004/wgblas/commit/3112e140ec168de0955a4807ac7668f4895f8c66) · 2026-07-12

**Why:** Dependabot: ESLint 10.6.0 → 10.7.0.

Bumps [eslint](https://github.com/eslint/eslint) from 10.6.0 to 10.7.0.
- [Release notes](https://github.com/eslint/eslint/releases)
- [Commits](https://github.com/eslint/eslint/compare/v10.6.0...v10.7.0)

---
updated-dependencies:
- dependency-name: eslint
  dependency-version: 10.7.0
  dependency-type: direct:development
  update-type: version-update:semver-minor
...

Areas: `package-lock.json`

<details>
<summary>1 file changed, +3 −3</summary>

- `package-lock.json` — modified (+3 −3)

</details>

#### Bump prettier from 3.9.4 to 3.9.5

Dependencies · [`f8571c4d`](https://github.com/manit2004/wgblas/commit/f8571c4dfecb7280c103e5219cc9c8946c0e6a9c) · 2026-07-12

**Why:** Dependabot: Prettier 3.9.4 → 3.9.5.

Bumps [prettier](https://github.com/prettier/prettier) from 3.9.4 to 3.9.5.
- [Release notes](https://github.com/prettier/prettier/releases)
- [Changelog](https://github.com/prettier/prettier/blob/main/CHANGELOG.md)
- [Commits](https://github.com/prettier/prettier/compare/3.9.4...3.9.5)

---
updated-dependencies:
- dependency-name: prettier
  dependency-version: 3.9.5
  dependency-type: direct:development
  update-type: version-update:semver-patch
...

Areas: `package-lock.json`

<details>
<summary>1 file changed, +3 −3</summary>

- `package-lock.json` — modified (+3 −3)

</details>

#### Bump actions/setup-python from 5 to 6

Dependencies · [`1b3fb95c`](https://github.com/manit2004/wgblas/commit/1b3fb95cbc23d81f82faf0c29b186bd391b679c9) · 2026-07-12

**Why:** Dependabot: move the Kaggle workflows to actions/setup-python v6.

Bumps [actions/setup-python](https://github.com/actions/setup-python) from 5 to 6.
- [Release notes](https://github.com/actions/setup-python/releases)
- [Commits](https://github.com/actions/setup-python/compare/v5...v6)

---
updated-dependencies:
- dependency-name: actions/setup-python
  dependency-version: '6'
  dependency-type: direct:production
  update-type: version-update:semver-major
...

Areas: `.github` (2)

<details>
<summary>2 files changed, +2 −2</summary>

- `.github/workflows/bench.yml` — modified (+1 −1)
- `.github/workflows/test-gpu.yml` — modified (+1 −1)

</details>

## [1.2.1] — 2026-08-03

2 commits, 2026-08-03 to 2026-08-03 (1 Fixed, 1 Build & CI).

#### 1.2.1

Build & CI · [`0dfeac3b`](https://github.com/manit2004/wgblas/commit/0dfeac3b20edd085c8acaf40dd17ad855d81e9b5) · 2026-08-03

**Why:** Release 1.2.1 with the homepage link.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### fix(package.json): update homepage link

Fixed · [`66042a7f`](https://github.com/manit2004/wgblas/commit/66042a7fd0da02605cfabbeeaea6f6c55f741ce3) · 2026-08-03

**Why:** Point npm's homepage at the docs site rather than the GitHub README.

Areas: `package.json`

<details>
<summary>1 file changed, +1 −1</summary>

- `package.json` — modified (+1 −1)

</details>

## [1.2.0] — 2026-08-03

10 commits, 2026-07-28 to 2026-08-03 (1 Added, 1 Fixed, 7 Documentation, 1 Build & CI).

#### 1.2.0

Build & CI · [`cea4f91d`](https://github.com/manit2004/wgblas/commit/cea4f91d3767850325a5e8a9cab4646c99355006) · 2026-08-03

**Why:** Release 1.2.0: double-double arithmetic for f64.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### docs: regenerate docs

Documentation · [`e6a86ca8`](https://github.com/manit2004/wgblas/commit/e6a86ca8f02cfff4ad1d913c889b54093fe2c77c) · 2026-08-03

**Why:** Rebuild the docs.

Areas: `docs` (72)

<details>
<summary>72 files changed, +111 −111</summary>

- `docs/` — 72 generated files: 72 modified (+111 −111)

</details>

#### docs: regenerate docs

Documentation · [`c7d9812f`](https://github.com/manit2004/wgblas/commit/c7d9812f7a0ecdc9a8cf6758139e39574ebda569) · 2026-08-03

**Why:** Rebuild the docs.

Areas: `docs` (72)

<details>
<summary>72 files changed, +111 −111</summary>

- `docs/` — 72 generated files: 72 modified (+111 −111)

</details>

#### docs: regenerate docs

Documentation · [`918f1509`](https://github.com/manit2004/wgblas/commit/918f150962623e6100f76f1fc8f598ef36406e1b) · 2026-08-03

**Why:** Rebuild the docs.

Areas: `docs` (74), `benchmarks/bench-result` (2)

<details>
<summary>76 files changed, +409 −405</summary>

- `benchmarks/bench-result/` — 2 generated files: 2 modified (+120 −118)
- `docs/` — 74 generated files: 74 modified (+289 −287)

</details>

#### docs: regenerate docs

Documentation · [`50400319`](https://github.com/manit2004/wgblas/commit/504003192f684dc926ea312e522ad0ef2dd4b621) · 2026-08-03

**Why:** Rebuild the docs.

Areas: `docs` (77)

<details>
<summary>77 files changed, +346 −256</summary>

- `docs/` — 77 generated files: 77 modified (+346 −256)

</details>

#### feat(dasum): added double double arithmatic instead of bit exact

Added · [`f78ff29e`](https://github.com/manit2004/wgblas/commit/f78ff29e10b8f49ba62024a25006899dc9ebc38e) · 2026-08-03

**Why:** The bit-exact f64 emulation was slow and fragile; switch doubles to double-double arithmetic (each value as an unevaluated f32 hi + lo pair, Dekker's algorithms), which is faster and simpler for dasum and the GPU classes.

Areas: `docs` (7), `src/classes` (4), `src/shaders` (4), `benchmarks/results` (3), `tests/dasum` (3), `src/dasum` (2), `src/util` (2), `benchmarks/dasum`, and 1 more

<details>
<summary>27 files changed, +396 −442</summary>

- `benchmarks/dasum/benchmark.dasum.js` — modified (+1 −1)
- `src/classes/GpuMatrix.d.mts` — modified (+6 −3)
- `src/classes/GpuMatrix.mjs` — modified (+15 −25)
- `src/classes/GpuVector.d.mts` — modified (+5 −2)
- `src/classes/GpuVector.mjs` — modified (+15 −23)
- `src/dasum/dasum.d.mts` — modified (+7 −4)
- `src/dasum/dasum.mjs` — modified (+46 −39)
- `src/shaders/browser-shaders.mjs` — modified (+2 −0)
- `src/shaders/dasum.wgsl` — modified (+51 −65)
- `src/shaders/f64/dekker.wgsl` — added (+99 −0)
- `src/shaders/reduction/sumF64.wgsl` — modified (+21 −30)
- `src/util/f64.mjs` — added (+44 −0)
- `src/util/f64pack.mjs` — deleted (+0 −152)
- `tests/dasum/edge-cases.json` — modified (+1 −1)
- `tests/dasum/src/gpustorage.dasum.js` — modified (+5 −2)
- `tests/dasum/src/test.dasum.js` — modified (+5 −2)
- `tests/helpers/fixtures.js` — modified (+4 −5)
- `benchmarks/results/` — 3 generated files: 3 modified (+58 −58)
- `docs/` — 7 generated files: 3 added, 3 deleted, 1 modified (+11 −30)

</details>

#### docs: regenerate docs

Documentation · [`a78f000c`](https://github.com/manit2004/wgblas/commit/a78f000c6ef0e70abfaab85d6d65a78b6664fe1a) · 2026-08-01

**Why:** Rebuild the docs.

Areas: `docs` (76)

<details>
<summary>76 files changed, +136 −113</summary>

- `docs/` — 76 generated files: 75 modified, 1 added (+136 −113)

</details>

#### Fix link for ssyr2 function in README.md

Fixed · [`5572ad91`](https://github.com/manit2004/wgblas/commit/5572ad91ef7554d0b85bb377cc6473137882c5e6) · 2026-07-31

**Why:** The ssyr2 README link fix, brought over from main.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −1</summary>

- `README.md` — modified (+1 −1)

</details>

#### Update README with additional function links

Documentation · [`72ddd0fc`](https://github.com/manit2004/wgblas/commit/72ddd0fcf0ac294914d08818b0beda81571e76db) · 2026-07-31

**Why:** The sger, ssyr and ssyr2 README links, brought over from main.

Added links for sger, ssyr, and ssyr2 functions to README.

Areas: `README.md`

<details>
<summary>1 file changed, +4 −1</summary>

- `README.md` — modified (+4 −1)

</details>

#### Add strsv function documentation link to README

Documentation · [`bf040b7e`](https://github.com/manit2004/wgblas/commit/bf040b7ece6da245656e526d72bf8dd1030da676) · 2026-07-28

**Why:** The strsv README link, brought over from main.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

## [1.1.1] — 2026-07-31

2 commits, 2026-07-31 to 2026-07-31 (1 Documentation, 1 Build & CI).

#### 1.1.1

Build & CI · [`2dc6b148`](https://github.com/manit2004/wgblas/commit/2dc6b148bb1b87ae30ab12839ad1140a049e5665) · 2026-07-31

**Why:** Release 1.1.1 with the example and export fixes.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### docs: update examples to use unpkg

Documentation · [`38994163`](https://github.com/manit2004/wgblas/commit/38994163775067e83c332e7fc77af6f7f51b6725) · 2026-07-31

**Why:** Point the new Level 2 browser examples at unpkg like the rest, and export randomTriangularFloat32Array from the main entry point.

Areas: `docs` (72), `examples/sgemv`, `examples/sger`, `examples/ssymv`, `examples/ssyr`, `examples/ssyr2`, `examples/strmv`, `examples/strsv`, and 2 more

<details>
<summary>81 files changed, +153 −151</summary>

- `examples/sgemv/web/sgemv.html` — modified (+1 −1)
- `examples/sger/web/sger.html` — modified (+1 −1)
- `examples/ssymv/web/ssymv.html` — modified (+1 −1)
- `examples/ssyr/web/ssyr.html` — modified (+1 −1)
- `examples/ssyr2/web/ssyr2.html` — modified (+1 −1)
- `examples/strmv/web/strmv.html` — modified (+1 −1)
- `examples/strsv/web/strsv.html` — modified (+1 −1)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `docs/` — 72 generated files: 72 modified (+144 −144)

</details>

## [1.1.0] — 2026-07-31

26 commits, 2026-07-29 to 2026-07-31 (16 Added, 3 Performance, 3 Fixed, 3 Documentation, 1 Build & CI).

#### 1.1.0

Build & CI · [`8b4a4ab9`](https://github.com/manit2004/wgblas/commit/8b4a4ab9527aa5d3192195352654c03bc39c2eed) · 2026-07-31

**Why:** Release 1.1.0: column-major layout across Level 2, and sger, ssyr and ssyr2.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### perf(blas level 2): use default layout column major

Performance · [`dc654e2d`](https://github.com/manit2004/wgblas/commit/dc654e2de339a0637a1228673de7b77dfc64b8b1) · 2026-07-31

**Why:** Regenerate the benchmark results with column-major matrices.

Areas: `docs` (92), `benchmarks/bench-result` (18)

<details>
<summary>110 files changed, +1919 −1906</summary>

- `benchmarks/bench-result/` — 18 generated files: 18 modified (+669 −667)
- `docs/` — 92 generated files: 91 modified, 1 added (+1250 −1239)

</details>

#### feat(bench): column major added in bench as well

Added · [`c0bd1935`](https://github.com/manit2004/wgblas/commit/c0bd19358658f77c29fad13406f0056c65538afa) · 2026-07-31

**Why:** Benchmark Level 2 in column-major layout, cuBLAS's native one, so the comparison is like for like.

Areas: `benchmarks/sgemv` (2), `benchmarks/sger` (2), `benchmarks/ssymv` (2), `benchmarks/ssyr` (2), `benchmarks/ssyr2` (2), `benchmarks/strmv` (2), `benchmarks/strsv` (2), `benchmarks/utils`

<details>
<summary>15 files changed, +71 −52</summary>

- `benchmarks/sgemv/benchmark.sgemv.js` — modified (+3 −2)
- `benchmarks/sgemv/cuda/benchmark.c` — modified (+5 −5)
- `benchmarks/sger/benchmark.sger.js` — modified (+3 −2)
- `benchmarks/sger/cuda/benchmark.c` — modified (+5 −8)
- `benchmarks/ssymv/benchmark.ssymv.js` — modified (+2 −1)
- `benchmarks/ssymv/cuda/benchmark.c` — modified (+4 −4)
- `benchmarks/ssyr/benchmark.ssyr.js` — modified (+2 −1)
- `benchmarks/ssyr/cuda/benchmark.c` — modified (+4 −6)
- `benchmarks/ssyr2/benchmark.ssyr2.js` — modified (+2 −1)
- `benchmarks/ssyr2/cuda/benchmark.c` — modified (+4 −7)
- `benchmarks/strmv/benchmark.strmv.js` — modified (+2 −1)
- `benchmarks/strmv/cuda/benchmark.c` — modified (+5 −6)
- `benchmarks/strsv/benchmark.strsv.js` — modified (+7 −2)
- `benchmarks/strsv/cuda/benchmark.c` — modified (+5 −6)
- `benchmarks/utils/helpers.mjs` — modified (+18 −0)

</details>

#### docs(blas level 2): examples updated, regenerate docs

Documentation · [`5702f53b`](https://github.com/manit2004/wgblas/commit/5702f53b25a0dbd3394ac6716673d73539fc0606) · 2026-07-31

**Why:** Pass the layout explicitly in the Level 2 examples so readers see the new argument, and rebuild the docs.

Areas: `docs` (72), `examples/sgemv` (3), `examples/sger` (3), `examples/ssymv` (3), `examples/ssyr` (3), `examples/ssyr2` (3), `examples/strmv` (3), `examples/strsv` (3)

<details>
<summary>93 files changed, +304 −244</summary>

- `examples/sgemv/gpuvec.sgemv.js` — modified (+1 −1)
- `examples/sgemv/sgemv.js` — modified (+1 −1)
- `examples/sgemv/web/sgemv.html` — modified (+1 −1)
- `examples/sger/gpuvec.sger.js` — modified (+1 −1)
- `examples/sger/sger.js` — modified (+1 −1)
- `examples/sger/web/sger.html` — modified (+1 −1)
- `examples/ssymv/gpuvec.ssymv.js` — modified (+1 −1)
- `examples/ssymv/ssymv.js` — modified (+1 −1)
- `examples/ssymv/web/ssymv.html` — modified (+1 −1)
- `examples/ssyr/gpuvec.ssyr.js` — modified (+1 −1)
- `examples/ssyr/ssyr.js` — modified (+1 −1)
- `examples/ssyr/web/ssyr.html` — modified (+1 −1)
- `examples/ssyr2/gpuvec.ssyr2.js` — modified (+1 −1)
- `examples/ssyr2/ssyr2.js` — modified (+1 −1)
- `examples/ssyr2/web/ssyr2.html` — modified (+1 −1)
- `examples/strmv/gpuvec.strmv.js` — modified (+1 −1)
- `examples/strmv/strmv.js` — modified (+1 −1)
- `examples/strmv/web/strmv.html` — modified (+1 −1)
- `examples/strsv/gpuvec.strsv.js` — modified (+1 −1)
- `examples/strsv/strsv.js` — modified (+1 −1)
- `examples/strsv/web/strsv.html` — modified (+1 −1)
- `docs/` — 72 generated files: 72 modified (+283 −223)

</details>

#### fix(sger,sgemv): docs comments updated

Fixed · [`8508c8dd`](https://github.com/manit2004/wgblas/commit/8508c8dd69f63e3d91e3ca04647674ff498b6d93) · 2026-07-31

**Why:** The docs gave A's minimum size for row-major only; give the column-major size too.

Areas: `src/sgemv`, `src/sger`

<details>
<summary>2 files changed, +4 −2</summary>

- `src/sgemv/sgemv.d.mts` — modified (+2 −1)
- `src/sger/sger.d.mts` — modified (+2 −1)

</details>

#### feat(ssyr,ssyr2,strmv,strsv): add tests for layout param

Added · [`3a54a7ce`](https://github.com/manit2004/wgblas/commit/3a54a7ce8f32dfbc104e0b73f411f27883d2677b) · 2026-07-31

**Why:** Test ssyr, ssyr2, strmv and strsv in column-major layout, moving strmv's reference into the shared @stdlib module.

Areas: `tests/ssyr` (4), `tests/ssyr2` (4), `tests/strmv` (4), `tests/strsv` (4), `tests/helpers`

<details>
<summary>17 files changed, +549 −49</summary>

- `tests/helpers/stdlib.js` — modified (+29 −14)
- `tests/ssyr/edge-cases-column-major.json` — added (+44 −0)
- `tests/ssyr/helpers.js` — modified (+5 −1)
- `tests/ssyr/src/gpustorage.ssyr.js` — modified (+28 −2)
- `tests/ssyr/src/test.ssyr.js` — modified (+35 −2)
- `tests/ssyr2/edge-cases-column-major.json` — added (+50 −0)
- `tests/ssyr2/helpers.js` — modified (+5 −1)
- `tests/ssyr2/src/gpustorage.ssyr2.js` — modified (+30 −2)
- `tests/ssyr2/src/test.ssyr2.js` — modified (+39 −2)
- `tests/strmv/edge-cases-column-major.json` — added (+74 −0)
- `tests/strmv/helpers.js` — modified (+6 −15)
- `tests/strmv/src/gpustorage.strmv.js` — modified (+32 −2)
- `tests/strmv/src/test.strmv.js` — modified (+43 −3)
- `tests/strsv/edge-cases-column-major.json` — added (+58 −0)
- `tests/strsv/helpers.js` — modified (+6 −2)
- `tests/strsv/src/gpustorage.strsv.js` — modified (+28 −1)
- `tests/strsv/src/test.strsv.js` — modified (+37 −2)

</details>

#### feat(ssymv): add layout param tests in ssymv

Added · [`4d4d604a`](https://github.com/manit2004/wgblas/commit/4d4d604a2700e0db78399a21ae5011983b1dfe18) · 2026-07-31

**Why:** Test ssymv in column-major layout.

Areas: `tests/ssymv` (4), `tests/helpers`

<details>
<summary>5 files changed, +149 −7</summary>

- `tests/helpers/fixtures.js` — modified (+4 −1)
- `tests/ssymv/edge-cases-column-major.json` — added (+66 −0)
- `tests/ssymv/helpers.js` — modified (+8 −3)
- `tests/ssymv/src/gpustorage.ssymv.js` — modified (+30 −1)
- `tests/ssymv/src/test.ssymv.js` — modified (+41 −2)

</details>

#### feat(sgemv): add layout param in tests

Added · [`55dcd141`](https://github.com/manit2004/wgblas/commit/55dcd14160b55b4bebbede974b4dbe7bd4ce014d) · 2026-07-31

**Why:** Test sgemv in column-major layout.

Areas: `tests/sgemv` (4), `tests/helpers`

<details>
<summary>5 files changed, +144 −9</summary>

- `tests/helpers/stdlib.js` — modified (+5 −3)
- `tests/sgemv/edge-cases-column-major.json` — added (+58 −0)
- `tests/sgemv/helpers.js` — modified (+7 −3)
- `tests/sgemv/src/gpustorage.sgemv.js` — modified (+31 −1)
- `tests/sgemv/src/test.sgemv.js` — modified (+43 −2)

</details>

#### feat(sger): added column major tests for sger

Added · [`3956d569`](https://github.com/manit2004/wgblas/commit/3956d569a43fc64c2be3244ca1e6500510ee7385) · 2026-07-31

**Why:** Test sger in column-major layout, teaching the fixtures that lda must cover m rather than n there.

Areas: `tests/helpers` (4), `tests/sger` (4), `tests/validation`

<details>
<summary>9 files changed, +170 −26</summary>

- `tests/helpers/fixtures.js` — modified (+4 −2)
- `tests/helpers/gpustorage.js` — modified (+17 −13)
- `tests/helpers/stdlib.js` — modified (+5 −4)
- `tests/helpers/validation.js` — modified (+7 −2)
- `tests/sger/edge-cases-column-major.json` — added (+50 −0)
- `tests/sger/helpers.js` — modified (+1 −1)
- `tests/sger/src/gpustorage.sger.js` — modified (+31 −2)
- `tests/sger/src/test.sger.js` — modified (+39 −2)
- `tests/validation/params/layout.json` — added (+16 −0)

</details>

#### feat(blas level 2): added column major inputs as well

Added · [`478ff30c`](https://github.com/manit2004/wgblas/commit/478ff30c447cf0f7a276ab3ab3e9e32cde40613c) · 2026-07-31

**Why:** Level 2 accepted only row-major matrices, while BLAS and cuBLAS are column-major by default; add a layout argument to every Level 2 routine and to GpuMatrix, reading a column-major matrix as its transpose.

Areas: `src/classes` (2), `src/sgemv` (2), `src/sger` (2), `src/ssymv` (2), `src/ssyr` (2), `src/ssyr2` (2), `src/strmv` (2), `src/strsv` (2)

<details>
<summary>16 files changed, +274 −153</summary>

- `src/classes/GpuMatrix.d.mts` — modified (+35 −22)
- `src/classes/GpuMatrix.mjs` — modified (+40 −22)
- `src/sgemv/sgemv.d.mts` — modified (+16 −8)
- `src/sgemv/sgemv.mjs` — modified (+25 −18)
- `src/sger/sger.d.mts` — modified (+14 −8)
- `src/sger/sger.mjs` — modified (+25 −12)
- `src/ssymv/ssymv.d.mts` — modified (+15 −7)
- `src/ssymv/ssymv.mjs` — modified (+8 −3)
- `src/ssyr/ssyr.d.mts` — modified (+14 −6)
- `src/ssyr/ssyr.mjs` — modified (+8 −3)
- `src/ssyr2/ssyr2.d.mts` — modified (+12 −4)
- `src/ssyr2/ssyr2.mjs` — modified (+8 −3)
- `src/strmv/strmv.d.mts` — modified (+15 −7)
- `src/strmv/strmv.mjs` — modified (+11 −5)
- `src/strsv/strsv.d.mts` — modified (+15 −7)
- `src/strsv/strsv.mjs` — modified (+13 −18)

</details>

#### fix(docs): changed assets.js to support matrix output

Fixed · [`a0159243`](https://github.com/manit2004/wgblas/commit/a015924313a92623f494c289f6b1379fa0c34676) · 2026-07-31

**Why:** The docs' Run button printed console.table output as a flat list; render tables as a padded text grid so matrix examples display properly.

Areas: `docs` (71), `assets`

<details>
<summary>72 files changed, +166 −108</summary>

- `assets/docs/runner.js` — modified (+29 −0)
- `docs/` — 71 generated files: 71 modified (+137 −108)

</details>

#### docs(sger,ssyr,ssyr2): regenrate docs

Documentation · [`aff246b4`](https://github.com/manit2004/wgblas/commit/aff246b4a568a41c9db2f7853a7bbfdd6d1a5294) · 2026-07-31

**Why:** Rebuild the docs.

Areas: `docs` (70)

<details>
<summary>70 files changed, +117 −117</summary>

- `docs/` — 70 generated files: 70 modified (+117 −117)

</details>

#### feat(sger,ssyr,ssyr2): updated examples to view matrices instead of dense output

Added · [`3831f8f5`](https://github.com/manit2004/wgblas/commit/3831f8f5776c66608f17a1fedcd1a5042eedd887) · 2026-07-31

**Why:** The rank-update examples printed A as one long flat array; show it as a grid with console.table so the update can be read.

Areas: `examples/sger` (3), `examples/ssyr` (3), `examples/ssyr2` (3)

<details>
<summary>9 files changed, +114 −21</summary>

- `examples/sger/gpuvec.sger.js` — modified (+13 −3)
- `examples/sger/sger.js` — modified (+12 −2)
- `examples/sger/web/sger.html` — modified (+13 −2)
- `examples/ssyr/gpuvec.ssyr.js` — modified (+13 −3)
- `examples/ssyr/ssyr.js` — modified (+12 −2)
- `examples/ssyr/web/ssyr.html` — modified (+13 −2)
- `examples/ssyr2/gpuvec.ssyr2.js` — modified (+13 −3)
- `examples/ssyr2/ssyr2.js` — modified (+12 −2)
- `examples/ssyr2/web/ssyr2.html` — modified (+13 −2)

</details>

#### feat(ssyr2): added benhmarks for ssyr2 and bench results to docs

Added · [`7fbbb8dc`](https://github.com/manit2004/wgblas/commit/7fbbb8dcff71d46a8ff180b4a20941f840995bb1) · 2026-07-30

**Why:** Benchmark ssyr2 against cuBLAS and publish the results.

Areas: `docs` (76), `benchmarks/results` (3), `benchmarks/ssyr2` (3), `benchmarks/bench-result` (2)

<details>
<summary>84 files changed, +957 −112</summary>

- `benchmarks/ssyr2/benchmark.ssyr2.js` — added (+69 −0)
- `benchmarks/ssyr2/cuda/Makefile` — added (+11 −0)
- `benchmarks/ssyr2/cuda/benchmark.c` — added (+89 −0)
- `benchmarks/bench-result/` — 2 generated files: 2 added (+233 −0)
- `benchmarks/results/` — 3 generated files: 3 added (+105 −0)
- `docs/` — 76 generated files: 74 modified, 2 added (+450 −112)

</details>

#### feat(ssyr2): add tests for ssyr2

Added · [`5ecadd9b`](https://github.com/manit2004/wgblas/commit/5ecadd9b5fe91240b98702aa902cc01b05782d88) · 2026-07-30

**Why:** Test ssyr2 against @stdlib, and fix its error message, which didn't mention that a GpuMatrix is accepted.

Areas: `tests/ssyr2` (4), `package-lock.json`, `package.json`, `src/ssyr2`, `tests/helpers`

<details>
<summary>8 files changed, +333 −1</summary>

- `package-lock.json` — modified (+51 −0)
- `package.json` — modified (+1 −0)
- `src/ssyr2/ssyr2.mjs` — modified (+1 −1)
- `tests/helpers/stdlib.js` — modified (+14 −0)
- `tests/ssyr2/edge-cases.json` — added (+44 −0)
- `tests/ssyr2/helpers.js` — added (+26 −0)
- `tests/ssyr2/src/gpustorage.ssyr2.js` — added (+95 −0)
- `tests/ssyr2/src/test.ssyr2.js` — added (+101 −0)

</details>

#### feat(ssyr2): added examples and docs for ssyr2

Added · [`dab3d2ee`](https://github.com/manit2004/wgblas/commit/dab3d2ee09f3cb80a64ecca96820782eb56a0b44) · 2026-07-30

**Why:** Add ssyr2's examples and docs.

Areas: `docs` (74), `examples/ssyr2` (3), `src/ssyr2`

<details>
<summary>78 files changed, +347 −146</summary>

- `examples/ssyr2/gpuvec.ssyr2.js` — added (+34 −0)
- `examples/ssyr2/ssyr2.js` — added (+19 −0)
- `examples/ssyr2/web/ssyr2.html` — added (+34 −0)
- `src/ssyr2/ssyr2.d.mts` — modified (+6 −7)
- `docs/` — 74 generated files: 73 modified, 1 added (+254 −139)

</details>

#### feat(ssyr2): add shaders and core implementation for ssyr2

Added · [`25856bc1`](https://github.com/manit2004/wgblas/commit/25856bc1216214d053c0a148155db09a030e64d9) · 2026-07-30

**Why:** Add ssyr2 (symmetric rank-2 update): shader, entry point, types and export.

Areas: `src/shaders` (2), `src/ssyr2` (2), `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>9 files changed, +306 −3</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `src/shaders/browser-shaders.mjs` — modified (+2 −0)
- `src/shaders/ssyr2.wgsl` — added (+63 −0)
- `src/ssyr2/ssyr2.d.mts` — added (+105 −0)
- `src/ssyr2/ssyr2.mjs` — added (+125 −0)
- `tsconfig.json` — modified (+2 −1)

</details>

#### fix(sger): ts decalrarion changed

Fixed · [`b009843b`](https://github.com/manit2004/wgblas/commit/b009843b3cc33934fd6bceeea25b6bca8c865d0e) · 2026-07-30

**Why:** ssyr's type declarations claimed it accepted a GpuMatrix, which it didn't yet; correct them.

Areas: `src/ssyr`

<details>
<summary>1 file changed, +3 −3</summary>

- `src/ssyr/ssyr.d.mts` — modified (+3 −3)

</details>

#### perf(ssyr): added benchmarks and bench-results

Performance · [`04e81317`](https://github.com/manit2004/wgblas/commit/04e8131789fcba8ff2ab2a45256efa07b30c4733) · 2026-07-30

**Why:** Benchmark ssyr against cuBLAS and publish the results (labelled perf, but it adds benchmarks).

Areas: `docs` (74), `benchmarks/results` (3), `benchmarks/ssyr` (3), `benchmarks/bench-result` (2)

<details>
<summary>82 files changed, +937 −108</summary>

- `benchmarks/ssyr/benchmark.ssyr.js` — added (+67 −0)
- `benchmarks/ssyr/cuda/Makefile` — added (+11 −0)
- `benchmarks/ssyr/cuda/benchmark.c` — added (+83 −0)
- `benchmarks/bench-result/` — 2 generated files: 2 added (+229 −0)
- `benchmarks/results/` — 3 generated files: 3 added (+105 −0)
- `docs/` — 74 generated files: 72 modified, 2 added (+442 −108)

</details>

#### perf(ssyr): added tests for ssyr

Performance · [`a015cd9c`](https://github.com/manit2004/wgblas/commit/a015cd9cd331fe869d33c198427fe5a08cbc6def) · 2026-07-30

**Why:** Test ssyr against @stdlib (labelled perf, but it adds tests).

Areas: `tests/ssyr` (4), `package-lock.json`, `package.json`, `tests/helpers`

<details>
<summary>7 files changed, +308 −0</summary>

- `package-lock.json` — modified (+50 −0)
- `package.json` — modified (+1 −0)
- `tests/helpers/stdlib.js` — modified (+14 −0)
- `tests/ssyr/edge-cases.json` — added (+38 −0)
- `tests/ssyr/helpers.js` — added (+20 −0)
- `tests/ssyr/src/gpustorage.ssyr.js` — added (+90 −0)
- `tests/ssyr/src/test.ssyr.js` — added (+95 −0)

</details>

#### feat(ssyr): added docs, examples for ssyr

Added · [`5118a445`](https://github.com/manit2004/wgblas/commit/5118a4457ef566fde486c8ef98271456183a665e) · 2026-07-30

**Why:** Add ssyr's examples and docs, and print sger's matrix before and after so the update is visible.

Areas: `docs` (73), `examples/sger` (3), `examples/ssyr` (3), `src/ssyr`

<details>
<summary>80 files changed, +313 −118</summary>

- `examples/sger/gpuvec.sger.js` — modified (+1 −0)
- `examples/sger/sger.js` — modified (+2 −1)
- `examples/sger/web/sger.html` — modified (+2 −1)
- `examples/ssyr/gpuvec.ssyr.js` — added (+30 −0)
- `examples/ssyr/ssyr.js` — added (+17 −0)
- `examples/ssyr/web/ssyr.html` — added (+32 −0)
- `src/ssyr/ssyr.d.mts` — modified (+7 −0)
- `docs/` — 73 generated files: 72 modified, 1 added (+222 −116)

</details>

#### feat(ssyr): add shaders and core implementation for ssyr

Added · [`f48ea9c9`](https://github.com/manit2004/wgblas/commit/f48ea9c908e708a8a9643fb28464e712d3ef4f9c) · 2026-07-30

**Why:** Add ssyr (symmetric rank-1 update of one triangle): shader, entry point, types and export.

Areas: `src/shaders` (2), `src/ssyr` (2), `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>9 files changed, +259 −3</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `src/shaders/browser-shaders.mjs` — modified (+2 −0)
- `src/shaders/ssyr.wgsl` — added (+60 −0)
- `src/ssyr/ssyr.d.mts` — added (+85 −0)
- `src/ssyr/ssyr.mjs` — added (+101 −0)
- `tsconfig.json` — modified (+2 −1)

</details>

#### feat(sger): added benchmark scripts and bench results to docs

Added · [`73e42828`](https://github.com/manit2004/wgblas/commit/73e428286ac2b75b32c47b34f50b8b2cd6279886) · 2026-07-30

**Why:** Benchmark sger against cuBLAS and publish the results.

Areas: `docs` (76), `benchmarks/bench-result` (5), `benchmarks/results` (3), `benchmarks/sger` (3)

<details>
<summary>87 files changed, +1231 −348</summary>

- `benchmarks/sger/benchmark.sger.js` — added (+69 −0)
- `benchmarks/sger/cuda/Makefile` — added (+11 −0)
- `benchmarks/sger/cuda/benchmark.c` — added (+113 −0)
- `benchmarks/bench-result/` — 5 generated files: 3 modified, 2 added (+319 −88)
- `benchmarks/results/` — 3 generated files: 3 added (+123 −0)
- `docs/` — 76 generated files: 74 modified, 2 added (+596 −260)

</details>

#### feat(sger): added tests for sger

Added · [`8c5c0b24`](https://github.com/manit2004/wgblas/commit/8c5c0b247b63a1523cad3488cd0258b15fad8a74) · 2026-07-30

**Why:** Test sger against @stdlib, teaching the validation helpers about a vector sized by m alone.

Areas: `tests/helpers` (3), `tests/sger` (3), `package-lock.json`, `package.json`

<details>
<summary>8 files changed, +326 −0</summary>

- `package-lock.json` — modified (+49 −0)
- `package.json` — modified (+1 −0)
- `tests/helpers/gpustorage.js` — modified (+11 −0)
- `tests/helpers/stdlib.js` — modified (+14 −0)
- `tests/helpers/validation.js` — modified (+5 −0)
- `tests/sger/edge-cases.json` — added (+44 −0)
- `tests/sger/src/gpustorage.sger.js` — added (+100 −0)
- `tests/sger/src/test.sger.js` — added (+102 −0)

</details>

#### docs(sger): added docs and examples

Documentation · [`536b1879`](https://github.com/manit2004/wgblas/commit/536b18797153ab05881365343cc6cf79ab963349) · 2026-07-29

**Why:** Add sger's examples and docs.

Areas: `docs` (72), `examples/sger` (3), `src/sger`, `tests/sger`

<details>
<summary>77 files changed, +336 −128</summary>

- `examples/sger/gpuvec.sger.js` — added (+33 −0)
- `examples/sger/sger.js` — added (+18 −0)
- `examples/sger/web/sger.html` — added (+33 −0)
- `src/sger/sger.d.mts` — modified (+7 −0)
- `tests/sger/helpers.js` — added (+17 −0)
- `docs/` — 72 generated files: 71 modified, 1 added (+228 −128)

</details>

#### feat(sger): shaders added and core mjs file added with changes in configuration file

Added · [`ccb52e79`](https://github.com/manit2004/wgblas/commit/ccb52e79451aab24ce5dcf3ec288952554ca8232) · 2026-07-29

**Why:** Add sger (rank-1 update A += αxyᵀ): shader, entry point, types and export.

Areas: `src/sger` (2), `src/shaders` (2), `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>9 files changed, +281 −3</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `src/sger/sger.d.mts` — added (+97 −0)
- `src/sger/sger.mjs` — added (+123 −0)
- `src/shaders/browser-shaders.mjs` — modified (+2 −0)
- `src/shaders/sger.wgsl` — added (+48 −0)
- `tsconfig.json` — modified (+2 −1)

</details>

## [1.0.0] — 2026-07-28

92 commits, 2026-07-12 to 2026-07-28 (12 Added, 14 Changed, 5 Performance, 17 Fixed, 13 Documentation, 9 Tests, 13 Benchmarks, 9 Build & CI).

Merged pull requests: [#11](https://github.com/manit2004/wgblas/pull/11), [#12](https://github.com/manit2004/wgblas/pull/12), [#13](https://github.com/manit2004/wgblas/pull/13), [#14](https://github.com/manit2004/wgblas/pull/14), [#15](https://github.com/manit2004/wgblas/pull/15), [#16](https://github.com/manit2004/wgblas/pull/16), [#17](https://github.com/manit2004/wgblas/pull/17), [#18](https://github.com/manit2004/wgblas/pull/18), [#19](https://github.com/manit2004/wgblas/pull/19), [#20](https://github.com/manit2004/wgblas/pull/20), [#21](https://github.com/manit2004/wgblas/pull/21), [#22](https://github.com/manit2004/wgblas/pull/22), [#23](https://github.com/manit2004/wgblas/pull/23), [#24](https://github.com/manit2004/wgblas/pull/24), [#25](https://github.com/manit2004/wgblas/pull/25), [#26](https://github.com/manit2004/wgblas/pull/26), [#27](https://github.com/manit2004/wgblas/pull/27), [#28](https://github.com/manit2004/wgblas/pull/28), [#29](https://github.com/manit2004/wgblas/pull/29), [#30](https://github.com/manit2004/wgblas/pull/30), [#38](https://github.com/manit2004/wgblas/pull/38), [#45](https://github.com/manit2004/wgblas/pull/45), [#46](https://github.com/manit2004/wgblas/pull/46), [#47](https://github.com/manit2004/wgblas/pull/47), [#48](https://github.com/manit2004/wgblas/pull/48), [#49](https://github.com/manit2004/wgblas/pull/49), [#50](https://github.com/manit2004/wgblas/pull/50), [#52](https://github.com/manit2004/wgblas/pull/52), [#53](https://github.com/manit2004/wgblas/pull/53), [#55](https://github.com/manit2004/wgblas/pull/55).

Other merges: Merge branch 'develop' into f64-emulation; Merge branch 'main' into develop; Merge remote-tracking branch 'origin/develop' into develop.

#### 1.0.0

Build & CI · [`2cbd9079`](https://github.com/manit2004/wgblas/commit/2cbd907963e967b5b6c473c51b94e8aa4969a1df) · 2026-07-28

**Why:** Release 1.0.0: with strsv, the library covers enough of Level 1 and 2 to call the API stable.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### docs: regenerate docs

Documentation · [`f74eeb61`](https://github.com/manit2004/wgblas/commit/f74eeb61bea20bebb5f6a26ef67f0fbce2b360ff) · 2026-07-28

**Why:** Rebuild the docs.

Areas: `docs` (67)

<details>
<summary>67 files changed, +99 −99</summary>

- `docs/` — 67 generated files: 67 modified (+99 −99)

</details>

#### perf(strsv): speed up using wall clock optimization

Performance · [`11337d22`](https://github.com/manit2004/wgblas/commit/11337d22a3fd10ba2312e5f6db1b3f463bf953c4) · 2026-07-27

**Why:** strsv's wall-clock time was dominated by per-block CPU setup; pack all blocks' params into one shared buffer bound by offset, which needs bind groups to accept sub-ranges.

Areas: `docs` (69), `benchmarks/bench-result`, `src/strsv`, `src/util`

<details>
<summary>72 files changed, +278 −236</summary>

- `src/strsv/strsv.mjs` — modified (+57 −29)
- `src/util/bindgroup.mjs` — modified (+5 −2)
- `benchmarks/bench-result/` — 1 generated file: 1 modified (+38 −34)
- `docs/` — 69 generated files: 69 modified (+178 −171)

</details>

#### perf(strsv): speed up using block inversion & regenerate docs, benchmarks

Performance · [`c0f00605`](https://github.com/manit2004/wgblas/commit/c0f006059c815cc8de33b809bfe60494de5eaedb) · 2026-07-27

**Why:** Speed strsv further by inverting each diagonal block once and applying it as a dense matrix-vector product, which parallelises where the sequential block solve couldn't.

Areas: `docs` (69), `src/shaders` (4), `benchmarks/bench-result`, `src/strsv`

<details>
<summary>75 files changed, +549 −390</summary>

- `src/shaders/browser-shaders.mjs` — modified (+4 −2)
- `src/shaders/strsv_apply_inverse.wgsl` — added (+47 −0)
- `src/shaders/strsv_block.wgsl` — deleted (+0 −83)
- `src/shaders/strsv_invert_block.wgsl` — added (+109 −0)
- `src/strsv/strsv.mjs` — modified (+54 −35)
- `benchmarks/bench-result/` — 1 generated file: 1 modified (+39 −43)
- `docs/` — 69 generated files: 69 modified (+296 −227)

</details>

#### fix(strsv): add missing storage barrier and destroy per-block params buffers

Fixed · [`a8953486`](https://github.com/manit2004/wgblas/commit/a8953486b5c38bbd058128e343c4c5039e065fd0) · 2026-07-27

**Why:** strsv's blocked solve missed a storage barrier, so lanes could read stale x values, and leaked a params buffer per block.

Areas: `docs` (68), `src/shaders`, `src/strsv`

<details>
<summary>70 files changed, +134 −122</summary>

- `src/shaders/strsv_block.wgsl` — modified (+4 −0)
- `src/strsv/strsv.mjs` — modified (+4 −0)
- `docs/` — 68 generated files: 68 modified (+126 −122)

</details>

#### perf(strsv): speed up using blocked dispatch and regenerate benchmarks,docs

Performance · [`05adb4b2`](https://github.com/manit2004/wgblas/commit/05adb4b296c3bee590c67363edcf1d7112d84be0) · 2026-07-27

**Why:** strsv ran in a single workgroup and couldn't scale; solve diagonal blocks in turn and update the rest of x in parallel between them.

Areas: `docs` (75), `benchmarks/bench-result` (4), `src/shaders` (4), `benchmarks/strsv` (2), `src/strsv`, `src/util`

<details>
<summary>87 files changed, +982 −757</summary>

- `benchmarks/strsv/benchmark.strsv.js` — modified (+7 −6)
- `benchmarks/strsv/cuda/benchmark.c` — modified (+1 −4)
- `src/shaders/browser-shaders.mjs` — modified (+4 −2)
- `src/shaders/strsv.wgsl` — deleted (+0 −96)
- `src/shaders/strsv_block.wgsl` — added (+79 −0)
- `src/shaders/strsv_update.wgsl` — added (+75 −0)
- `src/strsv/strsv.mjs` — modified (+80 −25)
- `src/util/compute.mjs` — modified (+38 −15)
- `benchmarks/bench-result/` — 4 generated files: 4 modified (+184 −178)
- `docs/` — 75 generated files: 73 modified, 2 added (+514 −431)

</details>

#### fix(dasum): remove dead f64add entry point forcing unstable pipeline path

Fixed · [`0155cc91`](https://github.com/manit2004/wgblas/commit/0155cc91f67d24a4bffaeb5a2f6ff801d3b4fdcd) · 2026-07-26

**Why:** f64add.wgsl's unused main entry point gave every concatenated f64 shader two entry points, forcing an unstable pipeline path with intermittent hangs; remove it. Also point the docs' source links at the commit they were built from.

f64add.wgsl's unused standalone main() (and its own bindings) forced every
f64add+dasum/sumF64 concatenated module to have two @compute entries, which
forced dasum.mjs onto pipeline.mjs's explicit-entryPoint path — documented
as unstable (intermittent hangs/wrong results). Removing the dead entry
point lets both pipelines auto-detect their single entry point instead.
Bindings renumbered from 4-8/4-7 down to 0-4/0-3 now that f64add claims none.

Also point typedoc's sourceLinkTemplate at {gitRevision} instead of a
hardcoded main, so generated doc links resolve to the commit docs were
built from rather than 404ing for routines not yet on main.

Areas: `docs` (66), `src/shaders` (3), `src/dasum`, `src/util`, `typedoc.json`

<details>
<summary>72 files changed, +169 −196</summary>

- `src/dasum/dasum.mjs` — modified (+6 −7)
- `src/shaders/dasum.wgsl` — modified (+11 −10)
- `src/shaders/f64add.wgsl` — modified (+5 −21)
- `src/shaders/reduction/sumF64.wgsl` — modified (+9 −8)
- `src/util/bindgroup.mjs` — modified (+2 −3)
- `typedoc.json` — modified (+1 −1)
- `docs/` — 66 generated files: 66 modified (+135 −146)

</details>

#### chore: enforce Conventional Commits with scope-based test selection

Build & CI · [`45a08556`](https://github.com/manit2004/wgblas/commit/45a08556360c24cd975b9c1e2758f7a44bf3de76) · 2026-07-26

**Why:** Enforce Conventional Commits with commitlint, and run only the tests of the commit's scope in the hook instead of the whole suite on every commit.

Add commitlint + a commit-msg hook that validates the message format, then
runs only the scoped routine's tests (make test-&lt;scope>) instead of the full
suite when the commit's scope matches a tests/ directory, falling back to
the full suite otherwise. Replaces the unconditional make test in pre-commit.

Areas: `.husky` (2), `commitlint.config.js`, `package-lock.json`, `package.json`

<details>
<summary>5 files changed, +867 −1</summary>

- `.husky/commit-msg` — added (+14 −0)
- `.husky/pre-commit` — deleted (+0 −1)
- `commitlint.config.js` — added (+3 −0)
- `package-lock.json` — modified (+848 −0)
- `package.json` — modified (+2 −0)

</details>

#### fix(src/util/f64pack): unsafe finite range fixed

Fixed · [`d89b01cf`](https://github.com/manit2004/wgblas/commit/d89b01cf60a83fdcfd830695d41f9654e112c6b6) · 2026-07-26

**Why:** Document and guard the remaining unsafe range of the f64 packing: the first half is a real f32, so doubles whose split lands outside f32's finite range can't be represented.

Areas: `src/util`

<details>
<summary>1 file changed, +23 −1</summary>

- `src/util/f64pack.mjs` — modified (+23 −1)

</details>

#### fix(src/util): updated comments in bindgroup.mjs

Fixed · [`f2527d23`](https://github.com/manit2004/wgblas/commit/f2527d2350528da8bb0c1f533c3129865409d896) · 2026-07-26

**Why:** Correct a comment on which bindings f64add.wgsl claims.

Areas: `src/util`

<details>
<summary>1 file changed, +1 −1</summary>

- `src/util/bindgroup.mjs` — modified (+1 −1)

</details>

#### fix(repl.mjs): added float64array support in repl

Fixed · [`e12a0c84`](https://github.com/manit2004/wgblas/commit/e12a0c84026743675cff210af30ce5b3957125cb) · 2026-07-26

**Why:** The REPL had no Float64Array in scope, so dasum couldn't be tried from it.

Areas: `repl.mjs`

<details>
<summary>1 file changed, +2 −1</summary>

- `repl.mjs` — modified (+2 −1)

</details>

#### build(docs): regenrated docs with template github link changed

Build & CI · [`f3a142b1`](https://github.com/manit2004/wgblas/commit/f3a142b13cfa91470bfb48366a4c34fdccc5d8d2) · 2026-07-26

**Why:** Rebuild the docs with a corrected GitHub source-link template.

Areas: `docs` (66)

<details>
<summary>66 files changed, +166 −134</summary>

- `docs/` — 66 generated files: 66 modified (+166 −134)

</details>

#### speed up dasum: avoid redundant decode/encode in per-thread accumulation

Performance · [`f69d9c44`](https://github.com/manit2004/wgblas/commit/f69d9c448cd8338ed20df6bddce27964021c1ad3) · 2026-07-26

**Why:** dasum re-encoded and re-decoded its running sum on every iteration; keep it decoded through the loop and encode once at the end, up to ~14% faster.

dasum.wgsl's strided loop re-encoded its running accumulator to Packed
and immediately re-decoded it every iteration, even though it never
needed to leave decoded Fields form between adds. Extracted addFields
(Fields in, Fields out) from computeSum in f64add.wgsl — computeSum is
now a thin encode() wrapper around it, so every other caller is
unaffected — and switched dasum.wgsl's accumulators to stay in Fields
form for the whole loop, encoding once at the end instead of per element.

Up to ~14% faster at large n (throughput scales with eliminated
per-iteration overhead), no change in correctness (full suite still
green, dasum's own ULP bounds unchanged).

Areas: `src/shaders` (2)

<details>
<summary>2 files changed, +60 −28</summary>

- `src/shaders/dasum.wgsl` — modified (+34 −15)
- `src/shaders/f64add.wgsl` — modified (+26 −13)

</details>

#### benchmarks added for dasum

Benchmarks · [`229e2535`](https://github.com/manit2004/wgblas/commit/229e2535167c699d7e0456b8d8d9f29a84df29dd) · 2026-07-26

**Why:** Benchmark dasum against cuBLAS.

Areas: `docs` (69), `benchmarks/bench-result` (28), `benchmarks/dasum` (3), `benchmarks/results` (3)

<details>
<summary>103 files changed, +3931 −3009</summary>

- `benchmarks/dasum/benchmark.dasum.js` — added (+58 −0)
- `benchmarks/dasum/cuda/Makefile` — added (+11 −0)
- `benchmarks/dasum/cuda/benchmark.c` — added (+76 −0)
- `benchmarks/bench-result/` — 28 generated files: 26 modified, 2 added (+1305 −1044)
- `benchmarks/results/` — 3 generated files: 3 added (+138 −0)
- `docs/` — 69 generated files: 59 modified, 10 added (+2343 −1965)

</details>

#### tests added for dasum

Tests · [`fba3e062`](https://github.com/manit2004/wgblas/commit/fba3e0622eccc359688a06e6af8f21c30eaa9d5b) · 2026-07-26

**Why:** Test dasum against @stdlib, which surfaced that the second half of each packed double must be kept as raw u32 bits: as f32 it could land on a NaN pattern and be canonicalised, corrupting the value.

Areas: `tests/helpers` (4), `src/shaders` (3), `tests/dasum` (3), `src/classes` (2), `src/util` (2), `package-lock.json`, `package.json`, `src/dasum`

<details>
<summary>17 files changed, +565 −116</summary>

- `package-lock.json` — modified (+107 −0)
- `package.json` — modified (+1 −0)
- `src/classes/GpuMatrix.mjs` — modified (+4 −3)
- `src/classes/GpuVector.mjs` — modified (+2 −5)
- `src/dasum/dasum.mjs` — modified (+29 −14)
- `src/shaders/dasum.wgsl` — modified (+24 −19)
- `src/shaders/f64add.wgsl` — modified (+27 −13)
- `src/shaders/reduction/sumF64.wgsl` — modified (+18 −13)
- `src/util/buffer.mjs` — modified (+7 −2)
- `src/util/f64pack.mjs` — modified (+31 −12)
- `tests/dasum/edge-cases.json` — added (+8 −0)
- `tests/dasum/src/gpustorage.dasum.js` — added (+70 −0)
- `tests/dasum/src/test.dasum.js` — added (+73 −0)
- `tests/helpers/fixtures.js` — modified (+27 −7)
- `tests/helpers/stdlib.js` — modified (+2 −0)
- `tests/helpers/ulp.js` — modified (+79 −9)
- `tests/helpers/validation.js` — modified (+56 −19)

</details>

#### coderabbit suggestions added

Added · [`1bea24ad`](https://github.com/manit2004/wgblas/commit/1bea24adfccbcdd839dfa5414c5a96a48024ccbb) · 2026-07-25

**Why:** CodeRabbit: the read-back buffer was declared inside try, so the finally couldn't destroy it when mapping failed; hoist it so it's always freed.

Areas: `benchmarks/bench-result`, `src/isamax`, `src/sasum`, `src/saxpy`, `src/scopy`, `src/sdot`, `src/snrm2`, `src/srot`, and 3 more

<details>
<summary>11 files changed, +100 −44</summary>

- `src/isamax/isamax.mjs` — modified (+8 −2)
- `src/sasum/sasum.mjs` — modified (+8 −2)
- `src/saxpy/saxpy.mjs` — modified (+5 −1)
- `src/scopy/scopy.mjs` — modified (+5 −1)
- `src/sdot/sdot.mjs` — modified (+8 −2)
- `src/snrm2/snrm2.mjs` — modified (+8 −2)
- `src/srot/srot.mjs` — modified (+12 −6)
- `src/srotm/srotm.mjs` — modified (+12 −6)
- `src/sscal/sscal.mjs` — modified (+5 −1)
- `src/sswap/sswap.mjs` — modified (+10 −2)
- `benchmarks/bench-result/` — 1 generated file: 1 modified (+19 −19)

</details>

#### strsv bench fixed

Fixed · [`b9b83fee`](https://github.com/manit2004/wgblas/commit/b9b83feed7077f5a5a37c577219a0e5a43e626a4) · 2026-07-25

**Why:** strsv's benchmark solved with random b, so values overflowed across repeated runs; restore x before each timed call.

Areas: `benchmarks/strsv`

<details>
<summary>1 file changed, +13 −1</summary>

- `benchmarks/strsv/benchmark.strsv.js` — modified (+13 −1)

</details>

#### benchmarks rerun

Benchmarks · [`832526f8`](https://github.com/manit2004/wgblas/commit/832526f831fea1901dea201af97a0998b0765cd8) · 2026-07-25

**Why:** Re-run the benchmarks; and make the random triangular matrix generator reject lda < n instead of writing out of bounds.

Areas: `benchmarks/bench-result` (28), `src/random` (2), `benchmarks/results`

<details>
<summary>31 files changed, +1319 −1200</summary>

- `src/random/random.d.mts` — modified (+1 −1)
- `src/random/random.mjs` — modified (+1 −0)
- `benchmarks/bench-result/` — 28 generated files: 27 modified, 1 added (+1280 −1199)
- `benchmarks/results/` — 1 generated file: 1 added (+37 −0)

</details>

#### ran npm audit

Build & CI · [`f299e2ca`](https://github.com/manit2004/wgblas/commit/f299e2cad9c4ce95a0452b60d7dfbedd3f71d175) · 2026-07-25

**Why:** Run npm audit fix on the lockfile.

Areas: `package-lock.json`

<details>
<summary>1 file changed, +11 −11</summary>

- `package-lock.json` — modified (+11 −11)

</details>

#### benchnmark done for strsv and docs added for the same

Documentation · [`27d5986d`](https://github.com/manit2004/wgblas/commit/27d5986d35bb96a08c75bae2f4155b7221b4405f) · 2026-07-25

**Why:** Benchmark strsv against cuBLAS and publish the results in the docs.

Areas: `docs` (21), `benchmarks/bench-result` (14), `benchmarks/strsv` (3), `benchmarks/results` (2)

<details>
<summary>40 files changed, +2261 −1711</summary>

- `benchmarks/strsv/benchmark.strsv.js` — added (+70 −0)
- `benchmarks/strsv/cuda/Makefile` — added (+13 −0)
- `benchmarks/strsv/cuda/benchmark.c` — added (+86 −0)
- `benchmarks/bench-result/` — 14 generated files: 13 modified, 1 added (+747 −615)
- `benchmarks/results/` — 2 generated files: 2 added (+46 −0)
- `docs/` — 21 generated files: 19 modified, 2 added (+1299 −1096)

</details>

#### test hang fixed in strsv

Fixed · [`dc5395fd`](https://github.com/manit2004/wgblas/commit/dc5395fd385a198b7091a0d66430c78e040390a2) · 2026-07-25

**Why:** strsv's property tests hung or blew up: with a unit diagonal, large off-diagonal values made the solve explode. Narrow the generated values to [-1, 1] and add the @stdlib dependency.

Areas: `tests/strsv` (2), `package-lock.json`, `package.json`

<details>
<summary>4 files changed, +54 −2</summary>

- `package-lock.json` — modified (+43 −0)
- `package.json` — modified (+1 −0)
- `tests/strsv/src/gpustorage.strsv.js` — modified (+5 −1)
- `tests/strsv/src/test.strsv.js` — modified (+5 −1)

</details>

#### tests added for strsv and edited fixtures.js to generate triangular matrix

Tests · [`f98b7b74`](https://github.com/manit2004/wgblas/commit/f98b7b74aa778fc2c6dd4563d63e4f065159eeb9) · 2026-07-25

**Why:** Test strsv against @stdlib, with fixtures that produce well-conditioned triangular matrices.

Areas: `tests/strsv` (4), `tests/helpers` (2), `tests/validation`

<details>
<summary>7 files changed, +332 −3</summary>

- `tests/helpers/fixtures.js` — modified (+35 −2)
- `tests/helpers/stdlib.js` — modified (+14 −0)
- `tests/strsv/edge-cases.json` — added (+50 −0)
- `tests/strsv/helpers.js` — added (+43 −0)
- `tests/strsv/src/gpustorage.strsv.js` — added (+93 −0)
- `tests/strsv/src/test.strsv.js` — added (+96 −0)
- `tests/validation/params/A.json` — modified (+1 −1)

</details>

#### docs added for strsv

Documentation · [`7eccbd3a`](https://github.com/manit2004/wgblas/commit/7eccbd3a8fb7262317f0148e724c8d600abb2b99) · 2026-07-24

**Why:** Rebuild the docs with strsv.

Areas: `docs` (8)

<details>
<summary>8 files changed, +162 −17</summary>

- `docs/` — 8 generated files: 7 modified, 1 added (+162 −17)

</details>

#### strsv examples added with modified random.mjs for triangular matrix generation support

Added · [`63d56849`](https://github.com/manit2004/wgblas/commit/63d56849d5da7b16176cee5810ca3645324f91c3) · 2026-07-24

**Why:** Add strsv examples, with a random triangular matrix generator whose diagonal stays away from zero so the solve is well conditioned.

Areas: `examples/strsv` (3), `src/random` (2)

<details>
<summary>5 files changed, +129 −0</summary>

- `examples/strsv/gpuvec.strsv.js` — added (+29 −0)
- `examples/strsv/strsv.js` — added (+16 −0)
- `examples/strsv/web/strsv.html` — added (+31 −0)
- `src/random/random.d.mts` — modified (+37 −0)
- `src/random/random.mjs` — modified (+16 −0)

</details>

#### strsv mjs core implementation added and configuration files updated

Added · [`f5a44945`](https://github.com/manit2004/wgblas/commit/f5a44945c21776754c137213aca329fb5f5ad2ad) · 2026-07-24

**Why:** Add strsv's entry point, types and package export.

Areas: `src/strsv` (2), `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>7 files changed, +215 −3</summary>

- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `src/strsv/strsv.d.mts` — added (+98 −0)
- `src/strsv/strsv.mjs` — added (+106 −0)
- `tsconfig.json` — modified (+2 −1)

</details>

#### strsv shader added and import resolved in browser-shaders

Added · [`07623bae`](https://github.com/manit2004/wgblas/commit/07623bae8091e426f3fee8287311381d3dd31af2) · 2026-07-24

**Why:** Add the shader for strsv (triangular solve), solving rows in order, and register it for browser builds.

Areas: `src/shaders` (2)

<details>
<summary>2 files changed, +98 −0</summary>

- `src/shaders/browser-shaders.mjs` — modified (+2 −0)
- `src/shaders/strsv.wgsl` — added (+96 −0)

</details>

#### docs for new benchmarks added

Benchmarks · [`a263b412`](https://github.com/manit2004/wgblas/commit/a263b412cf6c1f5eb10d64d48b2a72280c14c88b) · 2026-07-24

**Why:** Rebuild the docs with the new benchmark results.

Areas: `docs` (45), `benchmarks/bench-result` (41)

<details>
<summary>86 files changed, +10126 −1707</summary>

- `benchmarks/bench-result/` — 41 generated files: 28 added, 13 modified (+3980 −615)
- `docs/` — 45 generated files: 28 added, 17 modified (+6146 −1092)

</details>

#### work to be continued for dasum

Changed · [`f0046f89`](https://github.com/manit2004/wgblas/commit/f0046f8957a548864cd3cb98a8305f4cc5fcf49b) · 2026-07-24

**Why:** Start dasum, the first double-precision routine: GpuVector and GpuMatrix learn to hold Float64Array data split across two buffers, since WGSL has no f64. Work in progress.

Areas: `src/classes` (4), `src/shaders` (4), `examples/dasum` (3), `src/util` (3), `src/dasum` (2), `docs`, `index.d.mts`, `index.mjs`, and 3 more

<details>
<summary>22 files changed, +1426 −63</summary>

- `examples/dasum/dasum.js` — added (+13 −0)
- `examples/dasum/gpuvec.dasum.js` — added (+20 −0)
- `examples/dasum/web/dasum.html` — added (+29 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `src/classes/GpuMatrix.d.mts` — modified (+9 −6)
- `src/classes/GpuMatrix.mjs` — modified (+44 −5)
- `src/classes/GpuVector.d.mts` — modified (+11 −7)
- `src/classes/GpuVector.mjs` — modified (+34 −5)
- `src/dasum/dasum.d.mts` — added (+48 −0)
- `src/dasum/dasum.mjs` — added (+107 −0)
- `src/shaders/browser-shaders.mjs` — modified (+6 −0)
- `src/shaders/dasum.wgsl` — added (+73 −0)
- `src/shaders/f64add.wgsl` — added (+270 −0)
- `src/shaders/reduction/sumF64.wgsl` — added (+43 −0)
- `src/util/bindgroup.mjs` — modified (+9 −4)
- `src/util/f64pack.mjs` — added (+111 −0)
- `src/util/pipeline.mjs` — modified (+30 −15)
- `tsconfig.json` — modified (+1 −0)
- `docs/` — 1 generated file: 1 modified (+559 −19)

</details>

#### which changed to command -v

Changed · [`b20b5936`](https://github.com/manit2004/wgblas/commit/b20b5936e3b828fa1224fdab4bc5fdef48166d62) · 2026-07-24

**Why:** Use the POSIX `command -v` instead of `which` to find nvcc, which isn't always installed.

Areas: `benchmarks`

<details>
<summary>1 file changed, +1 −1</summary>

- `benchmarks/bench.mk` — modified (+1 −1)

</details>

#### bencharks added for new gpus and bench.mk made more flexible

Benchmarks · [`eb2f189b`](https://github.com/manit2004/wgblas/commit/eb2f189ba193fc2b8112e137ec662697b7f1b9ac) · 2026-07-24

**Why:** Add benchmark results from more GPUs, and let bench.mk find nvcc on PATH rather than assume /usr/local/cuda.

Areas: `benchmarks/results` (39), `benchmarks`

<details>
<summary>40 files changed, +1716 −2</summary>

- `benchmarks/bench.mk` — modified (+3 −2)
- `benchmarks/results/` — 39 generated files: 39 added (+1713 −0)

</details>

#### sgemv if cases updated

Changed · [`b1a859d0`](https://github.com/manit2004/wgblas/commit/b1a859d0563de4fc32bfc2bf7be0c3c0c13576cc) · 2026-07-22

**Why:** sgemv let x and y share one GPU buffer (a read/write race) and silently accepted negative m; reject both.

Areas: `src/sgemv`, `tests/sgemv`, `tests/validation`

<details>
<summary>3 files changed, +12 −3</summary>

- `src/sgemv/sgemv.mjs` — modified (+4 −1)
- `tests/sgemv/src/test.sgemv.js` — modified (+6 −1)
- `tests/validation/params/m.json` — modified (+2 −1)

</details>

#### try finally block added in blas level 1 routines

Added · [`d03b6c52`](https://github.com/manit2004/wgblas/commit/d03b6c5213b2914847f84173d521c46e96ce8046) · 2026-07-22

**Why:** Buffers leaked whenever a Level 1 routine threw partway through; wrap the GPU work in try/finally so temporary buffers are always destroyed.

Areas: `src/isamax`, `src/sasum`, `src/saxpy`, `src/scopy`, `src/sdot`, `src/snrm2`, `src/srot`, `src/srotm`, and 2 more

<details>
<summary>10 files changed, +462 −429</summary>

- `src/isamax/isamax.mjs` — modified (+60 −66)
- `src/sasum/sasum.mjs` — modified (+49 −51)
- `src/saxpy/saxpy.mjs` — modified (+40 −33)
- `src/scopy/scopy.mjs` — modified (+39 −32)
- `src/sdot/sdot.mjs` — modified (+54 −55)
- `src/snrm2/snrm2.mjs` — modified (+50 −52)
- `src/srot/srot.mjs` — modified (+46 −38)
- `src/srotm/srotm.mjs` — modified (+48 −38)
- `src/sscal/sscal.mjs` — modified (+35 −30)
- `src/sswap/sswap.mjs` — modified (+41 −34)

</details>

#### example github cdn links changed to npm unpkg

Build & CI · [`4024b4bc`](https://github.com/manit2004/wgblas/commit/4024b4bcc3b7e98beb9f9e26a3ecbfa8d93c6d50) · 2026-07-22

**Why:** The browser examples loaded wgblas from a GitHub CDN URL; point them at the published npm package on unpkg so they track releases.

Areas: `docs` (19), `examples/isamax`, `examples/sasum`, `examples/saxpy`, `examples/scopy`, `examples/sdot`, `examples/snrm2`, `examples/srot`, and 3 more

<details>
<summary>29 files changed, +36 −28</summary>

- `examples/isamax/web/isamax.html` — modified (+1 −1)
- `examples/sasum/web/sasum.html` — modified (+1 −1)
- `examples/saxpy/web/saxpy.html` — modified (+1 −1)
- `examples/scopy/web/scopy.html` — modified (+1 −1)
- `examples/sdot/web/sdot.html` — modified (+1 −1)
- `examples/snrm2/web/snrm2.html` — modified (+1 −1)
- `examples/srot/web/srot.html` — modified (+1 −1)
- `examples/srotm/web/srotm.html` — modified (+1 −1)
- `examples/sscal/web/sscal.html` — modified (+1 −1)
- `examples/sswap/web/sswap.html` — modified (+1 −1)
- `docs/` — 19 generated files: 18 modified, 1 added (+26 −18)

</details>

#### tests refactored wrt strmv new conventions

Tests · [`a8caf71f`](https://github.com/manit2004/wgblas/commit/a8caf71fb0be50b4c2dc60d86eda2b0084b19415) · 2026-07-22

**Why:** Apply strmv's test layout to every routine: edge cases as JSON, separate host and GPU-resident test files, and one shared module of @stdlib references instead of a copy per routine.

Areas: `tests/isamax` (4), `tests/sasum` (4), `tests/saxpy` (4), `tests/scopy` (4), `tests/sdot` (4), `tests/sgemv` (4), `tests/snrm2` (4), `tests/srot` (4), and 7 more

<details>
<summary>55 files changed, +2310 −1206</summary>

- `tests/helpers/fixtures.js` — modified (+14 −0)
- `tests/helpers/gpustorage.js` — added (+25 −0)
- `tests/helpers/stdlib.js` — added (+87 −0)
- `tests/isamax/edge-cases.json` — added (+13 −0)
- `tests/isamax/src/gpustorage.isamax.js` — added (+65 −0)
- `tests/isamax/src/test.isamax.js` — added (+68 −0)
- `tests/isamax/test.isamax.js` — deleted (+0 −106)
- `tests/sasum/edge-cases.json` — added (+7 −0)
- `tests/sasum/src/gpustorage.sasum.js` — added (+65 −0)
- `tests/sasum/src/test.sasum.js` — added (+68 −0)
- `tests/sasum/test.sasum.js` — deleted (+0 −75)
- `tests/saxpy/edge-cases.json` — added (+8 −0)
- `tests/saxpy/src/gpustorage.saxpy.js` — added (+75 −0)
- `tests/saxpy/src/test.saxpy.js` — added (+81 −0)
- `tests/saxpy/test.saxpy.js` — deleted (+0 −89)
- `tests/scopy/edge-cases.json` — added (+7 −0)
- `tests/scopy/src/gpustorage.scopy.js` — added (+72 −0)
- `tests/scopy/src/test.scopy.js` — added (+74 −0)
- `tests/scopy/test.scopy.js` — deleted (+0 −81)
- `tests/sdot/edge-cases.json` — added (+8 −0)
- `tests/sdot/src/gpustorage.sdot.js` — added (+71 −0)
- `tests/sdot/src/test.sdot.js` — added (+78 −0)
- `tests/sdot/test.sdot.js` — deleted (+0 −86)
- `tests/sgemv/edge-cases.json` — added (+51 −0)
- `tests/sgemv/src/gpustorage.sgemv.js` — added (+98 −0)
- `tests/sgemv/src/test.sgemv.js` — added (+109 −0)
- `tests/sgemv/test.sgemv.js` — deleted (+0 −122)
- `tests/snrm2/edge-cases.json` — added (+8 −0)
- `tests/snrm2/src/gpustorage.snrm2.js` — added (+65 −0)
- `tests/snrm2/src/test.snrm2.js` — added (+68 −0)
- `tests/snrm2/test.snrm2.js` — deleted (+0 −80)
- `tests/srot/edge-cases.json` — added (+6 −0)
- `tests/srot/src/gpustorage.srot.js` — added (+79 −0)
- `tests/srot/src/test.srot.js` — added (+85 −0)
- `tests/srot/test.srot.js` — deleted (+0 −88)
- `tests/srotm/edge-cases.json` — added (+7 −0)
- `tests/srotm/src/gpustorage.srotm.js` — added (+90 −0)
- `tests/srotm/src/test.srotm.js` — added (+94 −0)
- `tests/srotm/test.srotm.js` — deleted (+0 −105)
- `tests/sscal/edge-cases.json` — added (+8 −0)
- `tests/sscal/src/gpustorage.sscal.js` — added (+67 −0)
- `tests/sscal/src/test.sscal.js` — added (+71 −0)
- `tests/sscal/test.sscal.js` — deleted (+0 −83)
- `tests/sswap/edge-cases.json` — added (+7 −0)
- `tests/sswap/src/gpustorage.sswap.js` — added (+74 −0)
- `tests/sswap/src/test.sswap.js` — added (+75 −0)
- `tests/sswap/test.sswap.js` — deleted (+0 −86)
- `tests/ssymv/edge-cases.json` — added (+58 −0)
- `tests/ssymv/src/gpustorage.ssymv.js` — added (+96 −0)
- `tests/ssymv/src/test.ssymv.js` — added (+104 −0)
- `tests/ssymv/test.ssymv.js` — deleted (+0 −129)
- `tests/strmv/helpers.js` — modified (+0 −56)
- `tests/strmv/src/gpustorage.strmv.js` — modified (+53 −8)
- `tests/strmv/src/test.strmv.js` — modified (+49 −9)
- `tests/tests.mk` — modified (+2 −3)

</details>

#### ssymv and strmv reviewed and changed

Changed · [`da07a40c`](https://github.com/manit2004/wgblas/commit/da07a40c2db0e214c9cbda07d586ba8a7d9e7111) · 2026-07-22

**Why:** Simplify ssymv's shader back to one workgroup per row, dropping the complex tiled version after review, and fix strmv's triangle conditions.

Areas: `src/shaders` (2), `docs`, `src/ssymv`

<details>
<summary>4 files changed, +90 −302</summary>

- `src/shaders/ssymv.wgsl` — modified (+31 −137)
- `src/shaders/strmv.wgsl` — modified (+4 −4)
- `src/ssymv/ssymv.mjs` — modified (+1 −1)
- `docs/` — 1 generated file: 1 modified (+54 −160)

</details>

#### Add ssymv and strmv links to README

Documentation · [`3529148a`](https://github.com/manit2004/wgblas/commit/3529148abac467f7c7393b2e28714d5ea35b42c8) · 2026-07-18

**Why:** Link ssymv and strmv in the README.

Areas: `README.md`

<details>
<summary>1 file changed, +2 −0</summary>

- `README.md` — modified (+2 −0)

</details>

#### test empty commit

Tests · [`5459d454`](https://github.com/manit2004/wgblas/commit/5459d4540479824f4fa20de19fb66af18df9490f) · 2026-07-18

**Why:** An empty commit to test CI.

#### tests updated

Tests · [`96dcb4a9`](https://github.com/manit2004/wgblas/commit/96dcb4a987eb4581b617518cffb15cbc38e416ef) · 2026-07-18

**Why:** Simplify strmv's tests: build y from n and incy, and share the GPU-resident call helper.

Areas: `tests/strmv` (4), `tests`

<details>
<summary>5 files changed, +59 −47</summary>

- `tests/strmv/edge-cases.json` — modified (+9 −9)
- `tests/strmv/helpers.js` — modified (+32 −0)
- `tests/strmv/src/gpustorage.strmv.js` — modified (+15 −36)
- `tests/strmv/src/test.strmv.js` — modified (+2 −2)
- `tests/tests.mk` — modified (+1 −0)

</details>

#### suggestions applied

Changed · [`13b7383d`](https://github.com/manit2004/wgblas/commit/13b7383d6323de12841c555d22cd40bcc285eb91) · 2026-07-18

**Why:** Correct strmv's edge cases after review.

Areas: `tests/strmv`

<details>
<summary>1 file changed, +3 −3</summary>

- `tests/strmv/edge-cases.json` — modified (+3 −3)

</details>

#### shader review

Changed · [`c2bdac8a`](https://github.com/manit2004/wgblas/commit/c2bdac8aa7f1034c8c6c0efff4e53975ef51d8c2) · 2026-07-18

**Why:** Review strmv's shader for clarity and correctness of its triangle handling.

Areas: `docs` (2), `src/shaders`

<details>
<summary>3 files changed, +75 −33</summary>

- `src/shaders/strmv.wgsl` — modified (+34 −13)
- `docs/` — 2 generated files: 2 modified (+41 −20)

</details>

#### changes in strmv tests

Tests · [`6802d692`](https://github.com/manit2004/wgblas/commit/6802d692746da2bf915ec6c09ddeb320177ad9d8) · 2026-07-18

**Why:** Restructure strmv's tests the way every routine's would follow: edge cases in JSON, shared helpers, and separate files for host-array and GPU-resident calls.

Areas: `tests/strmv` (5), `tests`

<details>
<summary>6 files changed, +238 −126</summary>

- `tests/strmv/edge-cases.json` — added (+65 −0)
- `tests/strmv/helpers.js` — modified (+37 −0)
- `tests/strmv/src/gpustorage.strmv.js` — added (+71 −0)
- `tests/strmv/src/test.strmv.js` — added (+60 −0)
- `tests/strmv/test.strmv.js` — deleted (+0 −124)
- `tests/tests.mk` — modified (+5 −2)

</details>

#### Pyc ignored

Changed · [`3592a3f4`](https://github.com/manit2004/wgblas/commit/3592a3f4e3f146c6b0b5bc7b36df3380e9dfe362) · 2026-07-18

**Why:** Ignore __pycache__ and .pyc files so they don't get committed again.

Areas: `.gitignore`

<details>
<summary>1 file changed, +2 −0</summary>

- `.gitignore` — modified (+2 −0)

</details>

#### Pyc ignored

Changed · [`bb8ab40a`](https://github.com/manit2004/wgblas/commit/bb8ab40a9696f8d1f338a60677a0ff4b943d71a1) · 2026-07-18

**Why:** Remove the compiled Python file committed by mistake.

Areas: `scripts`

<details>
<summary>1 file changed, +0 −0</summary>

- `scripts/__pycache__/gen-bench-tables.cpython-314.pyc` — deleted (binary)

</details>

#### PR suggestions added

Added · [`29ff4f41`](https://github.com/manit2004/wgblas/commit/29ff4f410ce62ddcd64b22c357b296290ff1faf8) · 2026-07-18

**Why:** Apply review suggestions: the strmv CUDA benchmark uses the shared result-saving helper, the charts explain what 100% of cuBLAS means, and strmv refuses A and y sharing a buffer. (A compiled .pyc slipped in.)

Areas: `docs` (3), `scripts` (2), `benchmarks/bench-result`, `benchmarks/results`, `benchmarks/strmv`, `src/strmv`

<details>
<summary>9 files changed, +95 −114</summary>

- `benchmarks/strmv/cuda/benchmark.c` — modified (+1 −22)
- `scripts/__pycache__/gen-bench-tables.cpython-314.pyc` — added (binary)
- `scripts/gen-bench-tables.py` — modified (+1 −1)
- `src/strmv/strmv.mjs` — modified (+2 −0)
- `benchmarks/bench-result/` — 1 generated file: 1 modified (+30 −30)
- `benchmarks/results/` — 1 generated file: 1 modified (+9 −9)
- `docs/` — 3 generated files: 3 modified (+52 −52)

</details>

#### Potential fix for pull request finding

Fixed · [`67d4cd31`](https://github.com/manit2004/wgblas/commit/67d4cd3176591943aa43e2bbb39d2e6fb27e8733) · 2026-07-18

**Why:** The same source-link fix (Copilot Autofix).

Areas: `src/strmv`

<details>
<summary>1 file changed, +1 −1</summary>

- `src/strmv/strmv.d.mts` — modified (+1 −1)

</details>

#### Potential fix for pull request finding

Fixed · [`a9ed25fe`](https://github.com/manit2004/wgblas/commit/a9ed25fe12c6a01ce450dfac7a02b2ad61c4ace5) · 2026-07-18

**Why:** The same source-link fix (Copilot Autofix).

Areas: `src/strmv`

<details>
<summary>1 file changed, +1 −1</summary>

- `src/strmv/strmv.d.mts` — modified (+1 −1)

</details>

#### Potential fix for pull request finding

Fixed · [`e411d064`](https://github.com/manit2004/wgblas/commit/e411d0648a0fa0e3e23a20d82e423ac1a95ddda0) · 2026-07-18

**Why:** Point strmv's source link at main rather than develop (a Copilot Autofix from review).

Areas: `src/strmv`

<details>
<summary>1 file changed, +1 −1</summary>

- `src/strmv/strmv.d.mts` — modified (+1 −1)

</details>

#### experimental: strmv added with external help

Added · [`45b81968`](https://github.com/manit2004/wgblas/commit/45b81968a0c6c38f9f895b47a873760039e9c8dd) · 2026-07-18

**Why:** Add strmv (triangular matrix-vector product) with examples and benchmarks, as an experiment built with outside help.

Areas: `docs` (11), `benchmarks/results` (3), `benchmarks/strmv` (3), `examples/strmv` (3), `benchmarks/bench-result` (2), `src/shaders` (2), `src/strmv` (2), `tests/strmv` (2), and 7 more

<details>
<summary>35 files changed, +1931 −27</summary>

- `benchmarks/strmv/benchmark.strmv.js` — added (+68 −0)
- `benchmarks/strmv/cuda/Makefile` — added (+13 −0)
- `benchmarks/strmv/cuda/benchmark.c` — added (+104 −0)
- `examples/strmv/gpuvec.strmv.js` — added (+33 −0)
- `examples/strmv/strmv.js` — added (+17 −0)
- `examples/strmv/web/strmv.html` — added (+32 −0)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package-lock.json` — modified (+303 −1)
- `package.json` — modified (+6 −1)
- `src/shaders/browser-shaders.mjs` — modified (+2 −0)
- `src/shaders/strmv.wgsl` — added (+82 −0)
- `src/srot/srot.mjs` — modified (+2 −0)
- `src/strmv/strmv.d.mts` — added (+109 −0)
- `src/strmv/strmv.mjs` — added (+130 −0)
- `tests/strmv/helpers.js` — added (+45 −0)
- `tests/strmv/test.strmv.js` — added (+124 −0)
- `tests/validation/params/diag.json` — added (+17 −0)
- `tsconfig.json` — modified (+2 −1)
- `benchmarks/bench-result/` — 2 generated files: 2 added (+235 −0)
- `benchmarks/results/` — 3 generated files: 3 added (+105 −0)
- `docs/` — 11 generated files: 8 modified, 3 added (+500 −24)

</details>

#### if else pattern matched in other core files and tests passed

Tests · [`4923f110`](https://github.com/manit2004/wgblas/commit/4923f110aca222e76752bc243aa6e3eaed161a65) · 2026-07-17

**Why:** Bring ssymv's stricter scalar checks (type, then NaN, then finiteness, separately) to saxpy, sgemv, srot and sscal.

Areas: `src/saxpy`, `src/sgemv`, `src/srot`, `src/sscal`

<details>
<summary>4 files changed, +19 −11</summary>

- `src/saxpy/saxpy.mjs` — modified (+4 −2)
- `src/sgemv/sgemv.mjs` — modified (+8 −4)
- `src/srot/srot.mjs` — modified (+3 −3)
- `src/sscal/sscal.mjs` — modified (+4 −2)

</details>

#### utils/helpers added in makefile

Build & CI · [`9c57bc55`](https://github.com/manit2004/wgblas/commit/9c57bc55759eb53a1a2fa272be6307cc4bc500e1) · 2026-07-17

**Why:** Make every CUDA benchmark rebuild when the shared helpers.h changes.

Areas: `benchmarks/isamax`, `benchmarks/sasum`, `benchmarks/saxpy`, `benchmarks/scopy`, `benchmarks/sdot`, `benchmarks/sgemv`, `benchmarks/snrm2`, `benchmarks/srot`, and 3 more

<details>
<summary>11 files changed, +11 −11</summary>

- `benchmarks/isamax/cuda/Makefile` — modified (+1 −1)
- `benchmarks/sasum/cuda/Makefile` — modified (+1 −1)
- `benchmarks/saxpy/cuda/Makefile` — modified (+1 −1)
- `benchmarks/scopy/cuda/Makefile` — modified (+1 −1)
- `benchmarks/sdot/cuda/Makefile` — modified (+1 −1)
- `benchmarks/sgemv/cuda/Makefile` — modified (+1 −1)
- `benchmarks/snrm2/cuda/Makefile` — modified (+1 −1)
- `benchmarks/srot/cuda/Makefile` — modified (+1 −1)
- `benchmarks/srotm/cuda/Makefile` — modified (+1 −1)
- `benchmarks/sscal/cuda/Makefile` — modified (+1 −1)
- `benchmarks/sswap/cuda/Makefile` — modified (+1 −1)

</details>

#### coderabbit suggestions applied

Changed · [`7c0cb6ce`](https://github.com/manit2004/wgblas/commit/7c0cb6ce68c1c25c51f5440aef285c127ca96a93) · 2026-07-17

**Why:** Apply CodeRabbit's review: compare x and y by buffer rather than object, and keep the matrix-length helper from going negative.

Areas: `docs` (3), `benchmarks/bench-result` (2), `benchmarks/ssymv`, `src/ssymv`, `tests/helpers`

<details>
<summary>8 files changed, +28 −26</summary>

- `benchmarks/ssymv/cuda/Makefile` — modified (+2 −0)
- `src/ssymv/ssymv.mjs` — modified (+2 −2)
- `tests/helpers/validation.js` — modified (+1 −1)
- `benchmarks/bench-result/` — 2 generated files: 2 modified (+3 −3)
- `docs/` — 3 generated files: 3 modified (+20 −20)

</details>

#### Fix error-bound calculation, CUDA error checking, and build dependencies

Fixed · [`ea720048`](https://github.com/manit2004/wgblas/commit/ea72004806fa20432c9aed7640fac980833cc95e) · 2026-07-17

**Why:** ssymv's test bound didn't allow for the rounding in alpha·dot and beta·y; widen it slightly. Also check the CUDA cleanup calls and rebuild the CUDA benchmark when helpers.h changes.

- Increase ssymv error bound to account for rounding in alpha*dot and beta*y addition
- Apply CUDA_CHECK to cudaFree calls in benchmark cleanup
- Apply CUBLAS_CHECK to cublasDestroy call
- Add helpers.h as build dependency in ssymv CUDA benchmark Makefile

Areas: `benchmarks/ssymv` (2), `docs`, `tests/ssymv`

<details>
<summary>4 files changed, +26 −24</summary>

- `benchmarks/ssymv/cuda/Makefile` — modified (+1 −1)
- `benchmarks/ssymv/cuda/benchmark.c` — modified (+4 −4)
- `tests/ssymv/helpers.js` — modified (+1 −1)
- `docs/` — 1 generated file: 1 modified (+20 −18)

</details>

#### Fix critical validation and BLAS semantics issues in ssymv

Fixed · [`27654b41`](https://github.com/manit2004/wgblas/commit/27654b41feb7dfe517c534667f42c506e4d1c533) · 2026-07-17

**Why:** Fix ssymv's argument handling and BLAS semantics: reject non-numeric alpha and beta (isNaN coerced strings), refuse x and y being the same vector, and don't read the product when alpha = 0 or y when beta = 0, as BLAS specifies.

- Add type checking for alpha/beta to reject non-number values (strings, null)
- Use Number.isNaN/isFinite instead of coercing global isNaN/isFinite
- Reject GPU vectors that reference the same object (x === y)
- Honor zero-coefficient BLAS semantics: only read scratch when alpha≠0, only read y when beta≠0

Areas: `src/shaders`, `src/ssymv`

<details>
<summary>2 files changed, +13 −5</summary>

- `src/shaders/ssymv.wgsl` — modified (+3 −1)
- `src/ssymv/ssymv.mjs` — modified (+10 −4)

</details>

#### ssymv bench stats updated

Benchmarks · [`87612b4e`](https://github.com/manit2004/wgblas/commit/87612b4e05aea1dc9f2095e1f3bc124ee8389699) · 2026-07-17

**Why:** Update ssymv's benchmark results.

Areas: `benchmarks/results` (3), `docs` (3), `benchmarks/bench-result` (2)

<details>
<summary>8 files changed, +334 −329</summary>

- `benchmarks/bench-result/` — 2 generated files: 2 modified (+89 −85)
- `benchmarks/results/` — 3 generated files: 3 modified (+43 −43)
- `docs/` — 3 generated files: 3 modified (+202 −201)

</details>

#### ssymv: optimize to 42.6 GB/s (69% of cuBLAS)—near WebGPU ceiling

Performance · [`973ce68c`](https://github.com/manit2004/wgblas/commit/973ce68cb6df6576d504ba85639625faa7819b21) · 2026-07-17

**Why:** Record why ssymv stops at 69% of cuBLAS: larger or asymmetric tiles broke correctness, and the rest of the gap is the strided column reads a symmetric product needs, not occupancy or arithmetic.

Attempted further optimizations (TILE=24, TILE_R=8/TILE_C=32 with subgroups)
all hit barriers:
- Larger tiles break correctness on small n due to reduction indexing
- Asymmetric tiles + subgroupAdd conflict with transposed smem bounds

Analysis of remaining 30% gap to 90% of cuBLAS (~55 GB/s):
- Not occupancy-limited (3 KB smem/wg supports 32 wg/SM)
- Not arithmetic-limited (32 FLOPs/wg/tile loads)
- Bottleneck: memory latency + strided column reads (A[col][row])
  - Column contributions require column-major traversal (stride=lda)
  - GPU coalescing works best for row-major access patterns
- Barrier overhead is ~2-3% (not main factor)
- WebGPU fine-grained barrier model prevents overlapped load/compute

Performance profile across sizes:
  n=32:    0.30 GB/s (high launch overhead per row)
  n=512:  25.4 GB/s (60% of cuBLAS; overhead amortized better)
  n=4096: 42.6 GB/s (69% of cuBLAS; asymptotic performance)

Further gains would require:
1. Lower-level API (CUDA/HIP) for async memory ops
2. Algorithmic change: dense matrix format (e.g., packed storage)
3. Accept cuBLAS as reference and match BLAS spec only

Tests: 93/93 passing

Areas: `benchmarks/results`

<details>
<summary>1 file changed, +16 −16</summary>

- `benchmarks/results/` — 1 generated file: 1 modified (+16 −16)

</details>

#### ssymv: TILE=16 split-loop tiled approach with horizontal reduction

Changed · [`147ca2bf`](https://github.com/manit2004/wgblas/commit/147ca2bf269b8616ea97a7bf652edb51a23cdad0) · 2026-07-17

**Why:** Speed up ssymv with a 16×16 tiled kernel using shared memory: coalesced row reads, only half of A read, bank-conflict-free transposed reads; 42.6 GB/s at n = 4096 on a GTX 1650, 69% of cuBLAS. Benchmarks added for it.

Implemented:
- Tiled computation (16×16) to leverage shared memory for coalesced row reads
- Split column loop: pure-lower/upper tiles load only A or transposed B (~n²/2 reads)
- smem_B with bank-conflict-free padding (TPAD=17) for transposed column reads
- Horizontal per-row reduction (4 barriers) instead of global tree

Performance:
- GTX 1650: 42.6 GB/s at n=4096 (69% of cuBLAS's 61.5 GB/s)
- Bandwidth improves with n: 25.4 GB/s at n=512 → 42.6 GB/s at n=4096
- Tests: 93/93 passing

Next optimizations considered but blocked:
- TILE=32 (1024 threads): breaks on small n due to transpose bounds
- TILE_R=8, TILE_C=32 + subgroups: transposed read requires [32×TPAD] smem
  but subgroupAdd expects single-subgroup rows, creating asymmetric bounds

Remaining gap to 90% cuBLAS (~55 GB/s):
- Column-read locality: A[col][row] strided reads with stride=lda
- Barrier overhead: 2+ per tile still significant at moderate n
- Possible approaches: local ILP unrolling, register caching, format conversion

Areas: `docs` (6), `benchmarks/results` (3), `benchmarks/ssymv` (3), `benchmarks/bench-result` (2), `src`, `src/shaders`, `src/ssymv`

<details>
<summary>17 files changed, +1146 −142</summary>

- `benchmarks/ssymv/benchmark.ssymv.js` — added (+70 −0)
- `benchmarks/ssymv/cuda/Makefile` — added (+11 −0)
- `benchmarks/ssymv/cuda/benchmark.c` — added (+109 −0)
- `src/init.mjs` — modified (+3 −1)
- `src/shaders/ssymv.wgsl` — modified (+130 −60)
- `src/ssymv/ssymv.mjs` — modified (+1 −1)
- `benchmarks/bench-result/` — 2 generated files: 2 added (+229 −0)
- `benchmarks/results/` — 3 generated files: 3 added (+105 −0)
- `docs/` — 6 generated files: 4 modified, 2 added (+488 −80)

</details>

#### ssymv examples added

Added · [`396f7f79`](https://github.com/manit2004/wgblas/commit/396f7f79cf813734276ad43ba050dac31cd036d4) · 2026-07-16

**Why:** Add ssymv's examples (plain, GPU-resident and browser) and include them in its docs.

Areas: `docs` (12), `examples/ssymv` (3), `src/ssymv`

<details>
<summary>16 files changed, +272 −25</summary>

- `examples/ssymv/gpuvec.ssymv.js` — added (+33 −0)
- `examples/ssymv/ssymv.js` — added (+18 −0)
- `examples/ssymv/web/ssymv.html` — added (+33 −0)
- `src/ssymv/ssymv.d.mts` — modified (+7 −0)
- `docs/` — 12 generated files: 11 modified, 1 added (+181 −25)

</details>

#### ssymv tests added

Tests · [`ee743ac8`](https://github.com/manit2004/wgblas/commit/ee743ac80743ada481354f7daee7792d73679184) · 2026-07-16

**Why:** Test ssymv against @stdlib, teaching the validation helpers about square matrices and the uplo flag; and cap sgemv's property-test sizes so the suite stays fast while validation still covers large shapes.

Areas: `tests/ssymv` (2), `package-lock.json`, `package.json`, `src/ssymv`, `tests/helpers`, `tests/sgemv`, `tests/validation`

<details>
<summary>8 files changed, +284 −203</summary>

- `package-lock.json` — modified (+98 −197)
- `package.json` — modified (+1 −0)
- `src/ssymv/ssymv.mjs` — modified (+0 −4)
- `tests/helpers/validation.js` — modified (+3 −0)
- `tests/sgemv/test.sgemv.js` — modified (+10 −2)
- `tests/ssymv/helpers.js` — added (+26 −0)
- `tests/ssymv/test.ssymv.js` — added (+129 −0)
- `tests/validation/params/uplo.json` — added (+17 −0)

</details>

#### example sgemv updated

Changed · [`395b2483`](https://github.com/manit2004/wgblas/commit/395b248372df3368b6989d5309c9a7eaf03e7292) · 2026-07-16

**Why:** Make the GPU-resident sgemv example smaller and clearer.

Areas: `examples/sgemv`

<details>
<summary>1 file changed, +9 −10</summary>

- `examples/sgemv/gpuvec.sgemv.js` — modified (+9 −10)

</details>

#### ssymv core added

Added · [`4dcd79e8`](https://github.com/manit2004/wgblas/commit/4dcd79e8c78e2815291514c4157404558f0e12e7) · 2026-07-16

**Why:** Add ssymv (symmetric matrix-vector product), reading only the stored triangle of A, and a make target for the REPL.

Areas: `src/shaders` (2), `src/ssymv` (2), `Makefile`, `index.d.mts`, `index.mjs`, `package.json`, `repl.mjs`, `tsconfig.json`

<details>
<summary>10 files changed, +351 −4</summary>

- `Makefile` — modified (+5 −1)
- `index.d.mts` — modified (+1 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `repl.mjs` — modified (+3 −2)
- `src/shaders/browser-shaders.mjs` — modified (+2 −0)
- `src/shaders/ssymv.wgsl` — added (+103 −0)
- `src/ssymv/ssymv.d.mts` — added (+102 −0)
- `src/ssymv/ssymv.mjs` — added (+128 −0)
- `tsconfig.json` — modified (+2 −1)

</details>

#### gpumatrix method updated

Changed · [`af89f6d2`](https://github.com/manit2004/wgblas/commit/af89f6d241591dd1b35ca286bf9ad34101fe9273) · 2026-07-16

**Why:** Add GpuMatrix.read() to download a matrix as a dense array, dropping any row padding.

Areas: `docs` (3), `src/classes` (2)

<details>
<summary>5 files changed, +50 −9</summary>

- `src/classes/GpuMatrix.d.mts` — modified (+18 −0)
- `src/classes/GpuMatrix.mjs` — modified (+17 −2)
- `docs/` — 3 generated files: 3 modified (+15 −7)

</details>

#### bench mark svvg updated

Benchmarks · [`e300bc71`](https://github.com/manit2004/wgblas/commit/e300bc71436a479c28f449a2c1ce0abe54c4b798) · 2026-07-15

**Why:** Regenerate the benchmark SVG charts.

Areas: `benchmarks/bench-result` (11), `docs` (11)

<details>
<summary>22 files changed, +1674 −1698</summary>

- `benchmarks/bench-result/` — 11 generated files: 11 modified (+600 −612)
- `docs/` — 11 generated files: 11 modified (+1074 −1086)

</details>

#### benchmark 0 error removed

Benchmarks · [`983b2976`](https://github.com/manit2004/wgblas/commit/983b29760ae34eef798c28f9f9fc6286d6f935b1) · 2026-07-15

**Why:** Skip benchmark samples with no valid GPU time (zero or non-finite, below timestamp resolution), which were dragging medians to zero.

Areas: `docs` (2), `benchmarks/bench-result`, `benchmarks/isamax`, `benchmarks/sasum`, `benchmarks/saxpy`, `benchmarks/scopy`, `benchmarks/sdot`, `benchmarks/snrm2`, and 4 more

<details>
<summary>13 files changed, +65 −55</summary>

- `benchmarks/isamax/benchmark.isamax.js` — modified (+2 −1)
- `benchmarks/sasum/benchmark.sasum.js` — modified (+2 −1)
- `benchmarks/saxpy/benchmark.saxpy.js` — modified (+2 −1)
- `benchmarks/scopy/benchmark.scopy.js` — modified (+2 −1)
- `benchmarks/sdot/benchmark.sdot.js` — modified (+2 −1)
- `benchmarks/snrm2/benchmark.snrm2.js` — modified (+2 −1)
- `benchmarks/srot/benchmark.srot.js` — modified (+2 −1)
- `benchmarks/srotm/benchmark.srotm.js` — modified (+2 −1)
- `benchmarks/sscal/benchmark.sscal.js` — modified (+2 −1)
- `benchmarks/sswap/benchmark.sswap.js` — modified (+2 −1)
- `benchmarks/bench-result/` — 1 generated file: 1 modified (+17 −17)
- `docs/` — 2 generated files: 2 modified (+28 −28)

</details>

#### bound issue fixed in other files as well

Fixed · [`3fcd6613`](https://github.com/manit2004/wgblas/commit/3fcd6613441fe9dd80d496d4932b42b4bc105975) · 2026-07-15

**Why:** Apply the same zero-bound fix to the saxpy, srot and srotm error checks, which also passed wrong results when the bound was zero.

Areas: `tests/saxpy`, `tests/srot`, `tests/srotm`

<details>
<summary>3 files changed, +5 −0</summary>

- `tests/saxpy/helpers.js` — modified (+1 −0)
- `tests/srot/helpers.js` — modified (+2 −0)
- `tests/srotm/helpers.js` — modified (+2 −0)

</details>

#### bound issue fixed

Fixed · [`8d75c2b8`](https://github.com/manit2004/wgblas/commit/8d75c2b834dda400900fbab5bb354557fa165501) · 2026-07-15

**Why:** sscal returned { result } in benchmark mode where everything else uses { x }; and sdot's error check treated a zero bound as a pass even when the result was wrong.

Areas: `src/sscal`, `tests/sdot`

<details>
<summary>2 files changed, +2 −2</summary>

- `src/sscal/sscal.mjs` — modified (+1 −1)
- `tests/sdot/helpers.js` — modified (+1 −1)

</details>

#### review fixed in readme.md

Fixed · [`b8ea6bba`](https://github.com/manit2004/wgblas/commit/b8ea6bbad2a98f347213f57f233dda26610ab97d) · 2026-07-15

**Why:** Fix sgemv's README link and guard the chart generator against zero-width axes (a flat series or a single point).

Areas: `README.md`, `docs`, `scripts`

<details>
<summary>3 files changed, +6 −2</summary>

- `README.md` — modified (+1 −1)
- `scripts/gen-bench-tables.py` — modified (+4 −0)
- `docs/` — 1 generated file: 1 modified (+1 −1)

</details>

#### cuda check added to bench files

Benchmarks · [`55e550b0`](https://github.com/manit2004/wgblas/commit/55e550b03ca74eb2dd07a1e658b8e7c0ac32a9a7) · 2026-07-15

**Why:** Check every CUDA and cuBLAS call in the reference benchmarks, so a failing call stops with an error instead of producing silent nonsense numbers.

Areas: `benchmarks/isamax`, `benchmarks/sasum`, `benchmarks/saxpy`, `benchmarks/scopy`, `benchmarks/sdot`, `benchmarks/snrm2`, `benchmarks/srot`, `benchmarks/srotm`, and 2 more

<details>
<summary>10 files changed, +157 −179</summary>

- `benchmarks/isamax/cuda/benchmark.c` — modified (+14 −15)
- `benchmarks/sasum/cuda/benchmark.c` — modified (+14 −15)
- `benchmarks/saxpy/cuda/benchmark.c` — modified (+17 −20)
- `benchmarks/scopy/cuda/benchmark.c` — modified (+17 −20)
- `benchmarks/sdot/cuda/benchmark.c` — modified (+17 −20)
- `benchmarks/snrm2/cuda/benchmark.c` — modified (+14 −15)
- `benchmarks/srot/cuda/benchmark.c` — modified (+16 −18)
- `benchmarks/srotm/cuda/benchmark.c` — modified (+16 −18)
- `benchmarks/sscal/cuda/benchmark.c` — modified (+15 −18)
- `benchmarks/sswap/cuda/benchmark.c` — modified (+17 −20)

</details>

#### sgemv bench gflops removed

Benchmarks · [`4829cac7`](https://github.com/manit2004/wgblas/commit/4829cac746933803f1434607737a5b6c03a1154e) · 2026-07-15

**Why:** sgemv is memory-bound; GFLOP/s says little about it, so the benchmark reports GB/s and time only.

Areas: `benchmarks/results`, `benchmarks/sgemv`

<details>
<summary>2 files changed, +13 −25</summary>

- `benchmarks/sgemv/benchmark.sgemv.js` — modified (+3 −6)
- `benchmarks/results/` — 1 generated file: 1 modified (+10 −19)

</details>

#### added svg for ms as well

Benchmarks · [`3aacea53`](https://github.com/manit2004/wgblas/commit/3aacea539a92c22202f73088bc98b58c09d8a8a2) · 2026-07-15

**Why:** Chart time in ms as well as GB/s, since time is what a user feels at small sizes.

Areas: `benchmarks/bench-result` (22), `docs` (22), `scripts`

<details>
<summary>45 files changed, +3556 −1282</summary>

- `scripts/gen-bench-tables.py` — modified (+75 −57)
- `benchmarks/bench-result/` — 22 generated files: 22 modified (+1540 −390)
- `docs/` — 22 generated files: 22 modified (+1941 −835)

</details>

#### added svg to benchmark pages

Benchmarks · [`6e241267`](https://github.com/manit2004/wgblas/commit/6e2412676c71db9dd67363e19e14312b6bfa586f) · 2026-07-15

**Why:** Regenerate the benchmark pages with their SVG charts.

Areas: `docs`

<details>
<summary>1 file changed, +1 −1</summary>

- `docs/` — 1 generated file: 1 modified (+1 −1)

</details>

#### readme updated

Documentation · [`8a11d676`](https://github.com/manit2004/wgblas/commit/8a11d676f039872d542b0326a1b9d96d71169e86) · 2026-07-15

**Why:** Re-add sgemv's README link.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

#### fixing ci failure

Build & CI · [`5476ef64`](https://github.com/manit2004/wgblas/commit/5476ef648b897841f765e62ffb713374e1a52f15) · 2026-07-15

**Why:** Remove sgemv's README link again; CI's link check still failed until the docs deployed.

Areas: `README.md`

<details>
<summary>1 file changed, +0 −1</summary>

- `README.md` — modified (+0 −1)

</details>

#### sg added to docs

Documentation · [`005a5988`](https://github.com/manit2004/wgblas/commit/005a59885301d818f7acb797e312d4559620c096) · 2026-07-15

**Why:** Draw an SVG chart of each benchmark on its docs page, so performance against cuBLAS can be read at a glance rather than from tables.

added svg

Areas: `docs` (23), `benchmarks/bench-result` (22), `scripts`

<details>
<summary>46 files changed, +2911 −443</summary>

- `scripts/gen-bench-tables.py` — modified (+187 −1)
- `benchmarks/bench-result/` — 22 generated files: 22 modified (+1233 −85)
- `docs/` — 23 generated files: 23 modified (+1491 −357)

</details>

#### readme updated

Documentation · [`2d30ea9f`](https://github.com/manit2004/wgblas/commit/2d30ea9f4671e7ebc6879d51973d5cac5ed84dbf) · 2026-07-15

**Why:** Fix the typo in sgemv's README link.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −1</summary>

- `README.md` — modified (+1 −1)

</details>

#### readme updated

Documentation · [`3c6d4d12`](https://github.com/manit2004/wgblas/commit/3c6d4d123ccb61b3b3cc3dab36bba3e714a73f0f) · 2026-07-15

**Why:** Re-add sgemv's README link (with a typo in the name).

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

#### dispatch count fixed

Fixed · [`5f5076d4`](https://github.com/manit2004/wgblas/commit/5f5076d49a3bf1ccb7ac275e290b87f97e9cfd1f) · 2026-07-15

**Why:** sgemv dispatched one workgroup per row without limit, which fails past the device's maximum; clamp the count and let the shader's grid-stride loop cover the remaining rows.

Areas: `src/sgemv`

<details>
<summary>1 file changed, +5 −6</summary>

- `src/sgemv/sgemv.mjs` — modified (+5 −6)

</details>

#### fixing ci failure

Build & CI · [`8422797a`](https://github.com/manit2004/wgblas/commit/8422797accc785a557a43fbf6a17d7bf999c978d) · 2026-07-15

**Why:** CI's link check failed on the sgemv docs link again before the docs were deployed; remove it until they are.

Areas: `README.md`

<details>
<summary>1 file changed, +0 −1</summary>

- `README.md` — modified (+0 −1)

</details>

#### sgemv docs added

Documentation · [`5d943554`](https://github.com/manit2004/wgblas/commit/5d94355417a2e4e5f2235bde9fba289780f573f8) · 2026-07-15

**Why:** Put the sgemv docs link back now that the page is built.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

#### fixing ci failure

Build & CI · [`c0638e65`](https://github.com/manit2004/wgblas/commit/c0638e652863910cffcfdb36eb795a2f56427b13) · 2026-07-15

**Why:** CI's link check failed on the sgemv docs link before the docs existed; remove it for now.

Areas: `README.md`

<details>
<summary>1 file changed, +0 −1</summary>

- `README.md` — modified (+0 −1)

</details>

#### calcworkgroup docs changed

Documentation · [`42d3a0e9`](https://github.com/manit2004/wgblas/commit/42d3a0e97408043a9774489a25bddf388324b9ee) · 2026-07-15

**Why:** Update calcWorkgroups' docs to the new parameter names.

Areas: `docs`, `src/util`

<details>
<summary>2 files changed, +6 −6</summary>

- `src/util/workgroup.mjs` — modified (+3 −3)
- `docs/` — 1 generated file: 1 modified (+3 −3)

</details>

#### sgemv docs added

Documentation · [`2b6d2a21`](https://github.com/manit2004/wgblas/commit/2b6d2a213cc27c753754c8fb1bf103fe43d459f7) · 2026-07-15

**Why:** Add sgemv's examples (plain, GPU-resident and browser) and its README entry, and rename calcWorkgroups' parameters to rows and cols.

Areas: `docs` (34), `examples/sgemv` (3), `README.md`, `src/util`, `tests/helpers`

<details>
<summary>40 files changed, +884 −341</summary>

- `README.md` — modified (+1 −0)
- `examples/sgemv/gpuvec.sgemv.js` — added (+34 −0)
- `examples/sgemv/sgemv.js` — added (+18 −0)
- `examples/sgemv/web/sgemv.html` — added (+33 −0)
- `src/util/workgroup.mjs` — modified (+2 −2)
- `tests/helpers/fixtures.js` — modified (+1 −1)
- `docs/` — 34 generated files: 27 modified, 5 added, 1 renamed, 1 deleted (+795 −338)

</details>

#### return path swicthed

Changed · [`9e607c10`](https://github.com/manit2004/wgblas/commit/9e607c10f918acad1f2a6c034a3ec241dc0e43af) · 2026-07-15

**Why:** Make extractResult destroy its readback buffer on every path, error included, so a failed map doesn't leak it.

Areas: `src/util`

<details>
<summary>1 file changed, +8 −5</summary>

- `src/util/result.mjs` — modified (+8 −5)

</details>

#### lint error fixed

Fixed · [`422e4145`](https://github.com/manit2004/wgblas/commit/422e41450fe94cc966cd574a47f656936872487a) · 2026-07-15

**Why:** Fix a lint error in sgemv (a variable that never needed to be reassigned).

Areas: `src/sgemv`

<details>
<summary>1 file changed, +1 −2</summary>

- `src/sgemv/sgemv.mjs` — modified (+1 −2)

</details>

#### ILP4 added to sgemv_t.wgsl

Added · [`ee53b708`](https://github.com/manit2004/wgblas/commit/ee53b7089cd320563f66717f20aef33af2d9faf5) · 2026-07-15

**Why:** Speed up sgemv's transposed kernel with four independent accumulators (ILP=4), as the reductions had.

Areas: `src/shaders`

<details>
<summary>1 file changed, +16 −6</summary>

- `src/shaders/sgemv_t.wgsl` — modified (+16 −6)

</details>

#### review of src/utils done

Changed · [`55e805cb`](https://github.com/manit2004/wgblas/commit/55e805cbfe3d779ab9cbaad452b1a49a5fb96885) · 2026-07-15

**Why:** A review of src/util found every routine destroying a readback buffer that extractResult had already destroyed; stop doing it twice.

Areas: `src/util` (6), `src/isamax`, `src/sasum`, `src/saxpy`, `src/scopy`, `src/sdot`, `src/sgemv`, `src/snrm2`, and 4 more

<details>
<summary>17 files changed, +25 −25</summary>

- `src/isamax/isamax.mjs` — modified (+0 −1)
- `src/sasum/sasum.mjs` — modified (+1 −1)
- `src/saxpy/saxpy.mjs` — modified (+1 −1)
- `src/scopy/scopy.mjs` — modified (+1 −1)
- `src/sdot/sdot.mjs` — modified (+1 −1)
- `src/sgemv/sgemv.mjs` — modified (+1 −1)
- `src/snrm2/snrm2.mjs` — modified (+1 −1)
- `src/srot/srot.mjs` — modified (+1 −1)
- `src/srotm/srotm.mjs` — modified (+1 −1)
- `src/sscal/sscal.mjs` — modified (+1 −1)
- `src/sswap/sswap.mjs` — modified (+1 −1)
- `src/util/benchmark.mjs` — modified (+1 −1)
- `src/util/bindgroup.mjs` — modified (+2 −5)
- `src/util/compute.mjs` — modified (+4 −1)
- `src/util/pipeline.mjs` — modified (+2 −2)
- `src/util/result.mjs` — modified (+1 −0)
- `src/util/workgroup.mjs` — modified (+5 −5)

</details>

#### more review comments addressed: ready to merge

Documentation · [`9bb83e10`](https://github.com/manit2004/wgblas/commit/9bb83e10787b6c4e8301aa2be1a442bc96e11439) · 2026-07-15

**Why:** Address the remaining review comments: benchmark sgemv up to 4096², check every CUDA call, and reject an unknown routine in the table generator instead of silently doing nothing.

Areas: `tests/validation` (3), `benchmarks/sgemv` (2), `scripts`

<details>
<summary>6 files changed, +20 −18</summary>

- `benchmarks/sgemv/benchmark.sgemv.js` — modified (+1 −1)
- `benchmarks/sgemv/cuda/benchmark.c` — modified (+11 −11)
- `scripts/gen-bench-tables.py` — modified (+3 −1)
- `tests/validation/params/n.json` — modified (+1 −1)
- `tests/validation/params/x.json` — modified (+2 −2)
- `tests/validation/params/y.json` — modified (+2 −2)

</details>

#### review comments addressed

Documentation · [`bf2b0b29`](https://github.com/manit2004/wgblas/commit/bf2b0b297988b84275160500b244b54b39350c71) · 2026-07-15

**Why:** Address pull-request review: skip benchmark points with no valid time, check CUDA calls, document sgemv and GpuMatrix more fully, and tidy sgemv's kernel and the REPL.

Areas: `benchmarks/results` (2), `benchmarks/sgemv` (2), `src/sgemv` (2), `benchmarks/utils`, `repl.mjs`, `src/classes`, `src/shaders`, `tests/helpers`, and 1 more

<details>
<summary>12 files changed, +211 −122</summary>

- `benchmarks/sgemv/benchmark.sgemv.js` — modified (+3 −1)
- `benchmarks/sgemv/cuda/benchmark.c` — modified (+8 −9)
- `benchmarks/utils/helpers.h` — modified (+19 −0)
- `repl.mjs` — modified (+7 −5)
- `src/classes/GpuMatrix.d.mts` — modified (+2 −0)
- `src/sgemv/sgemv.d.mts` — modified (+37 −2)
- `src/sgemv/sgemv.mjs` — modified (+34 −25)
- `src/shaders/sgemv_n.wgsl` — modified (+41 −36)
- `tests/helpers/fixtures.js` — modified (+2 −1)
- `tests/sgemv/helpers.js` — modified (+2 −1)
- `benchmarks/results/` — 2 generated files: 2 modified (+56 −42)

</details>

#### ilp added isamax snrm2 and sasum; improved bench result

Benchmarks · [`7fd7fe46`](https://github.com/manit2004/wgblas/commit/7fd7fe46f93d80fbc4d4fbeda723c5ce9570e328) · 2026-07-14

**Why:** Speed up the isamax, snrm2 and sasum reductions with several independent accumulators per thread (instruction-level parallelism), so memory reads overlap.

Areas: `benchmarks/bench-result` (3), `src/shaders` (3)

<details>
<summary>6 files changed, +108 −53</summary>

- `src/shaders/isamax.wgsl` — modified (+32 −9)
- `src/shaders/sasum.wgsl` — modified (+18 −4)
- `src/shaders/snrm2.wgsl` — modified (+22 −4)
- `benchmarks/bench-result/` — 3 generated files: 3 modified (+36 −36)

</details>

#### tests and benchmarks added for sgemv and speed improved for sdot and documented

Benchmarks · [`1f1b7e81`](https://github.com/manit2004/wgblas/commit/1f1b7e81a7a17e2ac747941b4ab6103f84de0787) · 2026-07-14

**Why:** Finish sgemv's tests and benchmarks (WebGPU and cuBLAS) and speed up its kernel; sdot's shader gets faster too, and the table generator learns to handle more than one benchmark per routine.

Areas: `benchmarks/bench-result` (3), `benchmarks/results` (3), `benchmarks/sgemv` (3), `src/shaders` (2), `tests/sgemv` (2), `scripts`, `src/sgemv`, `tests/validation`

<details>
<summary>16 files changed, +495 −63</summary>

- `benchmarks/sgemv/benchmark.sgemv.js` — added (+72 −0)
- `benchmarks/sgemv/cuda/Makefile` — added (+11 −0)
- `benchmarks/sgemv/cuda/benchmark.c` — added (+120 −0)
- `scripts/gen-bench-tables.py` — modified (+25 −11)
- `src/sgemv/sgemv.mjs` — modified (+6 −7)
- `src/shaders/sdot.wgsl` — modified (+18 −4)
- `src/shaders/sgemv_n.wgsl` — modified (+39 −20)
- `tests/sgemv/helpers.js` — modified (+11 −4)
- `tests/sgemv/test.sgemv.js` — modified (+6 −4)
- `tests/validation/params/m.json` — modified (+1 −1)
- `benchmarks/bench-result/` — 3 generated files: 2 added, 1 modified (+59 −12)
- `benchmarks/results/` — 3 generated files: 3 added (+127 −0)

</details>

#### wip: sgemv tests and test infra for 2d vector

Tests · [`55070812`](https://github.com/manit2004/wgblas/commit/550708121046487f404de8fda9abff3f2cf78566) · 2026-07-13

**Why:** Extend the test infrastructure to matrices for sgemv: specs for A, beta, m and the leading dimension, random matrix fixtures, and validation of matrix arguments; trans becomes 'no-transpose'/'transpose' instead of 'N'/'T'.

Areas: `tests/validation` (14), `src/sgemv` (2), `tests/helpers` (2), `tests/sgemv` (2)

<details>
<summary>20 files changed, +439 −94</summary>

- `src/sgemv/sgemv.d.mts` — modified (+6 −6)
- `src/sgemv/sgemv.mjs` — modified (+3 −3)
- `tests/helpers/fixtures.js` — modified (+46 −26)
- `tests/helpers/validation.js` — modified (+143 −57)
- `tests/sgemv/helpers.js` — added (+33 −0)
- `tests/sgemv/test.sgemv.js` — added (+112 −0)
- `tests/validation/params/A.json` — added (+17 −0)
- `tests/validation/params/alpha.json` — modified (+1 −0)
- `tests/validation/params/beta.json` — added (+16 −0)
- `tests/validation/params/c.json` — modified (+1 −0)
- `tests/validation/params/incx.json` — modified (+1 −0)
- `tests/validation/params/incy.json` — modified (+1 −0)
- `tests/validation/params/lda.json` — added (+18 −0)
- `tests/validation/params/m.json` — added (+17 −0)
- `tests/validation/params/n.json` — modified (+2 −1)
- `tests/validation/params/param.json` — modified (+1 −0)
- `tests/validation/params/s.json` — modified (+1 −0)
- `tests/validation/params/trans.json` — added (+17 −0)
- `tests/validation/params/x.json` — modified (+2 −1)
- `tests/validation/params/y.json` — modified (+1 −0)

</details>

#### sgemv source added

Added · [`d4797442`](https://github.com/manit2004/wgblas/commit/d4797442d048fa2eaade544ca4be8c3c799e6e19) · 2026-07-12

**Why:** Start Level 2 with sgemv (y := alpha·op(A)·x + beta·y), with separate no-transpose and transpose shaders, and a GpuMatrix class to keep matrices on the GPU as GpuVector does vectors.

Areas: `src/shaders` (3), `src/classes` (2), `src/sgemv` (2), `index.d.mts`, `index.mjs`, `package-lock.json`, `package.json`, `tsconfig.json`

<details>
<summary>12 files changed, +704 −1</summary>

- `index.d.mts` — modified (+2 −0)
- `index.mjs` — modified (+2 −0)
- `package-lock.json` — modified (+269 −0)
- `package.json` — modified (+9 −0)
- `src/classes/GpuMatrix.d.mts` — added (+62 −0)
- `src/classes/GpuMatrix.mjs` — added (+36 −0)
- `src/sgemv/sgemv.d.mts` — added (+83 −0)
- `src/sgemv/sgemv.mjs` — added (+128 −0)
- `src/shaders/browser-shaders.mjs` — modified (+4 −0)
- `src/shaders/sgemv_n.wgsl` — added (+51 −0)
- `src/shaders/sgemv_t.wgsl` — added (+55 −0)
- `tsconfig.json` — modified (+3 −1)

</details>

#### repl added

Added · [`7be938f2`](https://github.com/manit2004/wgblas/commit/7be938f29474b87f330ec0f816e8c2f20081062c) · 2026-07-12

**Why:** An interactive REPL with wgblas preloaded, for trying routines by hand.

Areas: `repl.mjs`

<details>
<summary>1 file changed, +46 −0</summary>

- `repl.mjs` — added (+46 −0)

</details>

## [0.1.2] — 2026-07-11

3 commits, 2026-07-11 to 2026-07-11 (2 Documentation, 1 Build & CI).

#### 0.1.2

Build & CI · [`ae560ce7`](https://github.com/manit2004/wgblas/commit/ae560ce779eb9d12546bd343ebda2fcb080fdd3a) · 2026-07-11

**Why:** Release 0.1.2.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `package-lock.json` — modified (+2 −2)
- `package.json` — modified (+1 −1)

</details>

#### readme updated for npm release

Documentation · [`2058d54a`](https://github.com/manit2004/wgblas/commit/2058d54ac753b300d799f160f78745be61362733) · 2026-07-11

**Why:** Import randomFloat32Array from the package root in the README, as the published package exposes it.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −2</summary>

- `README.md` — modified (+1 −2)

</details>

#### readme updated for npm release

Documentation · [`9c2482bb`](https://github.com/manit2004/wgblas/commit/9c2482bb43e1632e9f136df0c4510302da12719a) · 2026-07-11

**Why:** Update the README for the npm release: install from npm, require Node 22, and make the example targets skip routines without an example.

Areas: `README.md`, `examples`

<details>
<summary>2 files changed, +10 −13</summary>

- `README.md` — modified (+7 −10)
- `examples/examples.mk` — modified (+3 −3)

</details>

## [0.1.1] — 2026-07-11

212 commits, 2026-05-30 to 2026-07-11 (30 Added, 20 Changed, 22 Fixed, 61 Documentation, 23 Tests, 25 Benchmarks, 29 Build & CI, 2 Dependencies).

Not tagged: the version `package.json` held when the library was first published to npm (before that it carried a placeholder `1.0.0`). Covers everything from the initial commit.

Merged pull requests: [#1](https://github.com/manit2004/wgblas/pull/1), [#2](https://github.com/manit2004/wgblas/pull/2), [#3](https://github.com/manit2004/wgblas/pull/3), [#6](https://github.com/manit2004/wgblas/pull/6), [#7](https://github.com/manit2004/wgblas/pull/7), [#8](https://github.com/manit2004/wgblas/pull/8), [#9](https://github.com/manit2004/wgblas/pull/9), [#10](https://github.com/manit2004/wgblas/pull/10).

Other merges: Merge branch 'main' into develop; merge license.

#### published to npmgit add .

Added · [`3ee9446e`](https://github.com/manit2004/wgblas/commit/3ee9446ee7478b01e5148a04deebe576c83a6b03) · 2026-07-11

**Why:** Publish the library to npm as 0.1.1: real version numbers instead of the placeholder 1.0.0, the browser bundle exported as wgblas/browser, the files the package ships, and an ignore list for build output.

Areas: `.gitignore`, `examples`, `package.json`, `scripts`

<details>
<summary>4 files changed, +28 −5</summary>

- `.gitignore` — modified (+7 −1)
- `examples/examples.mk` — modified (+1 −1)
- `package.json` — modified (+12 −2)
- `scripts/build-browser.mjs` — modified (+8 −1)

</details>

#### bench manual trigger only

Benchmarks · [`a693aa03`](https://github.com/manit2004/wgblas/commit/a693aa0332b1f933e909d9f4d615f0377a2889eb) · 2026-07-10

**Why:** Kaggle's GPU quota is limited; run the benchmark workflow only when triggered by hand, not every week.

Areas: `.github`

<details>
<summary>1 file changed, +0 −2</summary>

- `.github/workflows/bench.yml` — modified (+0 −2)

</details>

#### gpu ci tests added

Tests · [`4d96f571`](https://github.com/manit2004/wgblas/commit/4d96f571d1b91f0a39dcb8be3341da91a4abee0f) · 2026-07-11

**Why:** Run the test suite on a real GPU in CI too: a workflow that runs it as a Kaggle kernel (Dawn on Vulkan on NVIDIA).

Areas: `tests/kaggle` (2), `.github`

<details>
<summary>3 files changed, +138 −0</summary>

- `.github/workflows/test-gpu.yml` — added (+55 −0)
- `tests/kaggle/kernel-metadata.json` — added (+14 −0)
- `tests/kaggle/kernel.py` — added (+69 −0)

</details>

#### fixing kaggle ci output

Build & CI · [`c419cc98`](https://github.com/manit2004/wgblas/commit/c419cc9829a3ee5e715b8707c4bd3e06721fec43) · 2026-07-10

**Why:** The kernel status came back quoted, so the polling loop never matched it; strip the quotes.

Areas: `.github`

<details>
<summary>1 file changed, +1 −1</summary>

- `.github/workflows/bench.yml` — modified (+1 −1)

</details>

#### fixing kaggle ci : again

Build & CI · [`b5f89794`](https://github.com/manit2004/wgblas/commit/b5f89794996e29edb3a41fc6a388aed8287343d3) · 2026-07-10

**Why:** Pin the kaggle CLI back to the version that worked, with credentials from the environment.

Areas: `.github`

<details>
<summary>1 file changed, +5 −3</summary>

- `.github/workflows/bench.yml` — modified (+5 −3)

</details>

#### fixing kaggle ci

Build & CI · [`fc36e93e`](https://github.com/manit2004/wgblas/commit/fc36e93e445f003e114b0a4894a672f02f374480) · 2026-07-10

**Why:** Another attempt at Kaggle credentials: write the kaggle.json the CLI reads.

Areas: `.github`

<details>
<summary>1 file changed, +3 −3</summary>

- `.github/workflows/bench.yml` — modified (+3 −3)

</details>

#### fixing kaggle ci

Build & CI · [`0d9a1205`](https://github.com/manit2004/wgblas/commit/0d9a1205b4a9159be8dd3ade418dc91c0ad6cd63) · 2026-07-10

**Why:** Keep getting the Kaggle workflow working: the kaggle CLI version and how credentials reach it.

Areas: `.github`

<details>
<summary>1 file changed, +7 −3</summary>

- `.github/workflows/bench.yml` — modified (+7 −3)

</details>

#### ci: fix Kaggle secret name to MANITROY

Build & CI · [`09c78fd5`](https://github.com/manit2004/wgblas/commit/09c78fd5596f8afe52e0e6bdf3610f7adce637bd) · 2026-07-10

**Why:** Use the secret the Kaggle token was actually stored under.

Areas: `.github`

<details>
<summary>1 file changed, +1 −1</summary>

- `.github/workflows/bench.yml` — modified (+1 −1)

</details>

#### ci: fix Kaggle auth and kernel id

Build & CI · [`aba0100d`](https://github.com/manit2004/wgblas/commit/aba0100d2ff25feafc8536e8465948975d5e770d) · 2026-07-10

**Why:** Fix the Kaggle workflow's authentication and kernel id, which the first run rejected.

Areas: `.github`, `benchmarks/kaggle`

<details>
<summary>2 files changed, +5 −11</summary>

- `.github/workflows/bench.yml` — modified (+4 −10)
- `benchmarks/kaggle/kernel-metadata.json` — modified (+1 −1)

</details>

#### ci: add Kaggle GPU benchmark workflow

Build & CI · [`088d13f7`](https://github.com/manit2004/wgblas/commit/088d13f7ef2a6c93491739f2bd68ba46b0eed3db) · 2026-07-10

**Why:** Benchmarking needed an NVIDIA GPU at hand; a workflow runs the benchmarks on Kaggle's free GPU instead and brings the results back.

Areas: `benchmarks/kaggle` (2), `.github`, `.gitignore`

<details>
<summary>4 files changed, +173 −2</summary>

- `.github/workflows/bench.yml` — added (+78 −0)
- `.gitignore` — modified (+5 −2)
- `benchmarks/kaggle/kernel-metadata.json` — added (+14 −0)
- `benchmarks/kaggle/kernel.py` — added (+76 −0)

</details>

#### rebuild docs

Documentation · [`c4c08e0e`](https://github.com/manit2004/wgblas/commit/c4c08e0e6ac1d4abf663735c89f6e537605d1a2f) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs` (6)

<details>
<summary>6 files changed, +45 −9</summary>

- `docs/` — 6 generated files: 6 modified (+45 −9)

</details>

#### helper docs added in benchmarks in c

Benchmarks · [`d1dcdb69`](https://github.com/manit2004/wgblas/commit/d1dcdb69ef4f3ff50093a1191ebccf33edc9f7b4) · 2026-07-10

**Why:** Explain that the JS helpers and the C header mirror each other for the WebGPU and cuBLAS benchmarks.

Areas: `benchmarks/utils`

<details>
<summary>1 file changed, +18 −3</summary>

- `benchmarks/utils/helpers.mjs` — modified (+18 −3)

</details>

#### rebuild docs

Documentation · [`8e85ed42`](https://github.com/manit2004/wgblas/commit/8e85ed4265d5fddb19faba40d22bc719ebc2235b) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs` (10)

<details>
<summary>10 files changed, +33 −5</summary>

- `docs/` — 10 generated files: 6 added, 4 modified (+33 −5)

</details>

#### bench helper docs added

Benchmarks · [`f683bac8`](https://github.com/manit2004/wgblas/commit/f683bac8368fd6b8788e6b6581154bb180f9bc99) · 2026-07-10

**Why:** Document the benchmark helpers in both languages (helpers.mjs and helpers.h), and say that a maintainer regenerates the tables after a results pull request.

Areas: `benchmarks/utils` (2), `benchmarks`, `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>5 files changed, +83 −4</summary>

- `benchmarks/index.mjs` — modified (+2 −2)
- `benchmarks/utils/helpers.h` — modified (+41 −1)
- `benchmarks/utils/helpers.mjs` — modified (+38 −0)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+1 −0)

</details>

#### rebuild docs

Documentation · [`26efbd2f`](https://github.com/manit2004/wgblas/commit/26efbd2f6b1afaf70db941bd48c998013da5e011) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs` (45)

<details>
<summary>45 files changed, +1999 −1993</summary>

- `docs/` — 45 generated files: 22 added, 20 deleted, 3 modified (+1999 −1993)

</details>

#### bench results moved to benchmarks

Benchmarks · [`a3f99d90`](https://github.com/manit2004/wgblas/commit/a3f99d908a2ae8119dd3eef966b92a6a5d92b967) · 2026-07-10

**Why:** Generate the benchmark result pages as TypeDoc modules rather than loose Markdown documents, so they sit in the sidebar with the rest of the benchmarks.

Areas: `benchmarks/bench-result` (42), `scripts`, `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>45 files changed, +633 −503</summary>

- `scripts/gen-bench-tables.py` — modified (+66 −30)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+2 −2)
- `benchmarks/bench-result/` — 42 generated files: 22 added, 20 deleted (+564 −470)

</details>

#### rebuild docs

Documentation · [`d013fe36`](https://github.com/manit2004/wgblas/commit/d013fe36a81c1d4c666cedd8abef053d47078850) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +1 −1</summary>

- `docs/` — 1 generated file: 1 modified (+1 −1)

</details>

#### bench docs added in /benchmarks: fix again

Fixed · [`e9786283`](https://github.com/manit2004/wgblas/commit/e978628386f72db506c4466d4c7ca79cc7e38630) · 2026-07-10

**Why:** Move the generated benchmark tables from assets/ into benchmarks/, next to the benchmarks that produce them.

Areas: `benchmarks/bench-result` (20), `benchmarks`, `scripts`, `typedoc.json`

<details>
<summary>23 files changed, +4 −4</summary>

- `benchmarks/index.mjs` — modified (+1 −1)
- `scripts/gen-bench-tables.py` — modified (+2 −2)
- `typedoc.json` — modified (+1 −1)
- `benchmarks/bench-result/` — 20 generated files: 20 renamed (+0 −0)

</details>

#### rebuild docs

Documentation · [`e0ab1b4e`](https://github.com/manit2004/wgblas/commit/e0ab1b4e96a3b43c62705dc55d26ac4cf8372412) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs` (24)

<details>
<summary>24 files changed, +23 −68</summary>

- `docs/` — 24 generated files: 20 renamed, 3 modified, 1 deleted (+23 −68)

</details>

#### bench docs added in /benchmarks: fix

Fixed · [`988e7661`](https://github.com/manit2004/wgblas/commit/988e7661e3930f098397cad29c5ac1e4ae882194) · 2026-07-10

**Why:** Fix the benchmark docs build.

Areas: `assets`

<details>
<summary>1 file changed, +0 −75</summary>

- `assets/bench-result/` — 1 generated file: 1 deleted (+0 −75)

</details>

#### bench docs added in /benchmarks

Benchmarks · [`30abd5f0`](https://github.com/manit2004/wgblas/commit/30abd5f0b58a7acb4ec0db1dec5dc46d9c5ecbc1) · 2026-07-10

**Why:** Document the benchmarks for contributors: what each WebGPU and cuBLAS benchmark measures, how to run them and how results are saved.

Areas: `docs` (8), `benchmarks`, `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>11 files changed, +173 −16</summary>

- `benchmarks/index.mjs` — added (+81 −0)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+1 −0)
- `docs/` — 8 generated files: 7 modified, 1 added (+90 −15)

</details>

#### rebuild docs

Documentation · [`246d272e`](https://github.com/manit2004/wgblas/commit/246d272ef93b6b1876c6f10ae35fd6d8b538b18d) · 2026-07-10

**Why:** Rebuild the docs with the benchmark pages.

Areas: `docs` (5)

<details>
<summary>5 files changed, +56 −13</summary>

- `docs/` — 5 generated files: 5 modified (+56 −13)

</details>

#### bench docs added

Benchmarks · [`278f7314`](https://github.com/manit2004/wgblas/commit/278f7314278e07a766c08f752156982f1567ac20) · 2026-07-10

**Why:** Add the benchmarks' documentation pages.

Areas: `assets`

<details>
<summary>1 file changed, +64 −0</summary>

- `assets/bench-result/` — 1 generated file: 1 modified (+64 −0)

</details>

#### rebuild docs

Documentation · [`0ebe8ffa`](https://github.com/manit2004/wgblas/commit/0ebe8ffad4b7c6b8a1bfad7925f328006d81521b) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +2 −3</summary>

- `docs/` — 1 generated file: 1 modified (+2 −3)

</details>

#### examples removed from examples: fixed

Fixed · [`0733ecf8`](https://github.com/manit2004/wgblas/commit/0733ecf80623b8bd0858756728b59eaf4b8f7472) · 2026-07-10

**Why:** Trim the examples page's intro to match.

Areas: `examples`

<details>
<summary>1 file changed, +2 −3</summary>

- `examples/index.mjs` — modified (+2 −3)

</details>

#### rebuild docs

Documentation · [`3c0721b2`](https://github.com/manit2004/wgblas/commit/3c0721b22f228d142e7becd61bd96c596e2f7c35) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +1 −14</summary>

- `docs/` — 1 generated file: 1 modified (+1 −14)

</details>

#### examples removed from examples

Changed · [`c07db36f`](https://github.com/manit2004/wgblas/commit/c07db36ff4a256cb1be0632b5329f25ce8502749) · 2026-07-10

**Why:** Drop the examples page's long walkthrough, which repeated the routines' own docs.

Areas: `examples`

<details>
<summary>1 file changed, +0 −51</summary>

- `examples/index.mjs` — modified (+0 −51)

</details>

#### rebuild docs

Documentation · [`b1937622`](https://github.com/manit2004/wgblas/commit/b19376227b8a77cb013a3376bf512a1ced4397c5) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs` (6)

<details>
<summary>6 files changed, +79 −25</summary>

- `docs/` — 6 generated files: 4 modified, 2 added (+79 −25)

</details>

#### assets and scripts folder created inside examples

Changed · [`c57c6065`](https://github.com/manit2004/wgblas/commit/c57c6065f92fb97381515ec1592a2a85fb961434) · 2026-07-10

**Why:** Document the browser runner and the bundle build in pages of their own, so the examples page covers only examples.

Areas: `examples/assets`, `examples`, `examples/scripts`, `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>5 files changed, +65 −26</summary>

- `examples/assets/index.mjs` — added (+32 −0)
- `examples/index.mjs` — modified (+0 −24)
- `examples/scripts/index.mjs` — added (+29 −0)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+3 −1)

</details>

#### rebuild docs

Documentation · [`b7d25d56`](https://github.com/manit2004/wgblas/commit/b7d25d56d8520c734a19b159146d17d1e6c2839e) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +36 −1</summary>

- `docs/` — 1 generated file: 1 modified (+36 −1)

</details>

#### make commands added in examle docs

Documentation · [`2e1e7c9a`](https://github.com/manit2004/wgblas/commit/2e1e7c9ab84cab0befd3d0d95e1d230ecec94df4) · 2026-07-10

**Why:** Put the example make commands back on the examples page, as a table.

Areas: `examples`

<details>
<summary>1 file changed, +11 −0</summary>

- `examples/index.mjs` — modified (+11 −0)

</details>

#### rebuild docs

Documentation · [`4eb901c7`](https://github.com/manit2004/wgblas/commit/4eb901c7688dd3e9344360a105d8824c9fa75845) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs` (2)

<details>
<summary>2 files changed, +22 −38</summary>

- `docs/` — 2 generated files: 2 modified (+22 −38)

</details>

#### make commands added in test docs

Tests · [`c73134a4`](https://github.com/manit2004/wgblas/commit/c73134a495c2ca05ad6aa197d803b876de267fc8) · 2026-07-10

**Why:** Move the make commands into the tests page, where test commands belong, and stop the examples page naming a fixed count of routines.

Areas: `examples`, `tests`

<details>
<summary>2 files changed, +8 −12</summary>

- `examples/index.mjs` — modified (+1 −12)
- `tests/index.mjs` — modified (+7 −0)

</details>

#### rebuild docs

Documentation · [`9efb975d`](https://github.com/manit2004/wgblas/commit/9efb975d750798a839cf434941af5a87a24c6658) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +37 −2</summary>

- `docs/` — 1 generated file: 1 modified (+37 −2)

</details>

#### example docs added: make commands added

Documentation · [`0b4bf935`](https://github.com/manit2004/wgblas/commit/0b4bf9354b3f0baeafd2dc302c37a74a94734a39) · 2026-07-10

**Why:** Tell readers to run examples with make, not a raw node command.

Areas: `examples`

<details>
<summary>1 file changed, +12 −1</summary>

- `examples/index.mjs` — modified (+12 −1)

</details>

#### rebuild docs

Documentation · [`0a2f657b`](https://github.com/manit2004/wgblas/commit/0a2f657b7bd1acae8fcb54a73a2e7a1799fe832e) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +1 −1</summary>

- `docs/` — 1 generated file: 1 modified (+1 −1)

</details>

#### example docs added: fixed

Fixed · [`1d5f2de2`](https://github.com/manit2004/wgblas/commit/1d5f2de21edf1a457ec6f6d681d7956c7fb1d56f) · 2026-07-10

**Why:** Add a short code sample to the examples page.

Areas: `examples`

<details>
<summary>1 file changed, +12 −0</summary>

- `examples/index.mjs` — modified (+12 −0)

</details>

#### rebuild docs

Documentation · [`22be617b`](https://github.com/manit2004/wgblas/commit/22be617b9055d0b6513d877472dcb8450c6fd483) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs` (4)

<details>
<summary>4 files changed, +88 −3</summary>

- `docs/` — 4 generated files: 3 modified, 1 added (+88 −3)

</details>

#### example docs added

Documentation · [`f8bfd937`](https://github.com/manit2004/wgblas/commit/f8bfd937bfedc4c1b5a9b1f234a187200646afb2) · 2026-07-10

**Why:** Document the examples in the docs too: what each routine's plain and GpuVector examples show and how they run.

Areas: `examples`, `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>3 files changed, +103 −2</summary>

- `examples/index.mjs` — added (+100 −0)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+2 −1)

</details>

#### rebuild docs

Documentation · [`504b53d0`](https://github.com/manit2004/wgblas/commit/504b53d0a6bd753bacd7f0baafb276e0b31ba2e6) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +422 −0</summary>

- `docs/` — 1 generated file: 1 added (+422 −0)

</details>

#### internal tag added to function: fix

Fixed · [`921b2903`](https://github.com/manit2004/wgblas/commit/921b29038adc2f083c72d62f5c96d83288d3bf6f) · 2026-07-10

**Why:** Mark the test helpers' internal functions @internal, so the docs show only what contributors use.

Areas: `docs` (8), `tests/helpers` (2)

<details>
<summary>10 files changed, +20 −14</summary>

- `tests/helpers/fixtures.js` — modified (+3 −0)
- `tests/helpers/validation.js` — modified (+3 −0)
- `docs/` — 8 generated files: 8 modified (+14 −14)

</details>

#### public tag added to function: fix

Fixed · [`1c4623c7`](https://github.com/manit2004/wgblas/commit/1c4623c74142837fd160fc01526aef20009d80c8) · 2026-07-10

**Why:** Document what each public test helper returns.

Areas: `docs` (14), `tests/helpers` (3)

<details>
<summary>17 files changed, +40 −438</summary>

- `tests/helpers/fixtures.js` — modified (+5 −0)
- `tests/helpers/ulp.js` — modified (+3 −1)
- `tests/helpers/validation.js` — modified (+5 −0)
- `docs/` — 14 generated files: 13 modified, 1 deleted (+27 −437)

</details>

#### rebuild docs

Documentation · [`06cd9a83`](https://github.com/manit2004/wgblas/commit/06cd9a830d418eca68ab257b1ec8c7accb68d150) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +422 −0</summary>

- `docs/` — 1 generated file: 1 added (+422 −0)

</details>

#### public tag added to function

Added · [`6b361f85`](https://github.com/manit2004/wgblas/commit/6b361f858ea6d157e622df87632e51021b4776e6) · 2026-07-10

**Why:** Mark the test helpers people call as @public so TypeDoc lists them.

Areas: `docs` (14), `tests/helpers` (3)

<details>
<summary>17 files changed, +20 −435</summary>

- `tests/helpers/fixtures.js` — modified (+2 −0)
- `tests/helpers/ulp.js` — modified (+3 −0)
- `tests/helpers/validation.js` — modified (+2 −0)
- `docs/` — 14 generated files: 13 modified, 1 deleted (+13 −435)

</details>

#### rebuild docs

Documentation · [`db7d42de`](https://github.com/manit2004/wgblas/commit/db7d42de1b7246bf3abe831bd4204c6b7e33e124) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +422 −0</summary>

- `docs/` — 1 generated file: 1 added (+422 −0)

</details>

#### new test docs added:fix

Fixed · [`03f9a193`](https://github.com/manit2004/wgblas/commit/03f9a193de7fa669b36291413e4d7b0dcc95746a) · 2026-07-10

**Why:** Turn those comments into proper JSDoc so they appear in the docs.

Areas: `docs` (13), `tests/helpers` (2)

<details>
<summary>15 files changed, +80 −444</summary>

- `tests/helpers/fixtures.js` — modified (+20 −10)
- `tests/helpers/validation.js` — modified (+23 −6)
- `docs/` — 13 generated files: 6 modified, 6 added, 1 deleted (+37 −428)

</details>

#### rebuild docs

Documentation · [`602ccfd4`](https://github.com/manit2004/wgblas/commit/602ccfd4fc68dd8c4dcf82d8cae29fc49842d416) · 2026-07-10

**Why:** Rebuild the docs.

Areas: `docs` (2)

<details>
<summary>2 files changed, +2 −2</summary>

- `docs/` — 2 generated files: 2 modified (+2 −2)

</details>

#### new test docs added

Tests · [`48024ee4`](https://github.com/manit2004/wgblas/commit/48024ee4833c67a52c8bf365cf821e6dd1dc060b) · 2026-07-10

**Why:** Add short comments on how the fixture and validation helpers build their inputs.

Areas: `tests/helpers` (2)

<details>
<summary>2 files changed, +6 −0</summary>

- `tests/helpers/fixtures.js` — modified (+3 −0)
- `tests/helpers/validation.js` — modified (+3 −0)

</details>

#### rebuild docs

Documentation · [`cb436741`](https://github.com/manit2004/wgblas/commit/cb4367413346afdd494e7840b6d53095cfd33f21) · 2026-07-09

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +422 −0</summary>

- `docs/` — 1 generated file: 1 added (+422 −0)

</details>

#### test file docs pattern changed

Tests · [`c6a25b9b`](https://github.com/manit2004/wgblas/commit/c6a25b9b51ff9b1f2e45d587e4c028a6dd1e32b2) · 2026-07-09

**Why:** Split the test documentation to match the code: the fixture runner, ULP helpers and validation runner each document themselves, with separate pages for routine tests and validation.

Areas: `docs` (19), `tests/helpers` (3), `tests/routines` (2), `tests`, `tests/validation`, `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>28 files changed, +578 −557</summary>

- `tests/helpers/fixtures.js` — modified (+57 −1)
- `tests/helpers/ulp.js` — modified (+44 −1)
- `tests/helpers/validation.js` — modified (+52 −0)
- `tests/index.mjs` — modified (+8 −56)
- `tests/routines/helpers.mjs` — added (+58 −0)
- `tests/routines/index.mjs` — added (+47 −0)
- `tests/validation/index.mjs` — added (+57 −0)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+7 −1)
- `docs/` — 19 generated files: 13 added, 5 modified, 1 deleted (+247 −497)

</details>

#### rebuild docs

Documentation · [`f7baa72e`](https://github.com/manit2004/wgblas/commit/f7baa72e68ab5fc4e1ab97de17bdf8ace206bf8b) · 2026-07-09

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +422 −0</summary>

- `docs/` — 1 generated file: 1 added (+422 −0)

</details>

#### test file docs pattern added: level changed fixed

Fixed · [`8f03c39c`](https://github.com/manit2004/wgblas/commit/8f03c39cc3b9568edeeaf99d3eec7dcc17b78fef) · 2026-07-09

**Why:** Fix the module tags so the tests page sits at the right level with its content.

Areas: `docs` (3), `tests`

<details>
<summary>4 files changed, +152 −428</summary>

- `tests/index.mjs` — modified (+2 −5)
- `docs/` — 3 generated files: 2 modified, 1 deleted (+150 −423)

</details>

#### rebuild docs

Documentation · [`41ec7238`](https://github.com/manit2004/wgblas/commit/41ec72381c7edddcc57e4d2598ff0bf4bec8f148) · 2026-07-09

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +422 −0</summary>

- `docs/` — 1 generated file: 1 added (+422 −0)

</details>

#### test file docs pattern added: level changed

Tests · [`325cbe74`](https://github.com/manit2004/wgblas/commit/325cbe74de98481afd7d0f157ef5410563972c86) · 2026-07-09

**Why:** The Markdown version sat at the wrong level in the sidebar; go back to a module page.

Areas: `docs` (28), `tests` (2), `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>32 files changed, +110 −706</summary>

- `tests/index.md` — deleted (+0 −97)
- `tests/index.mjs` — added (+81 −0)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+3 −2)
- `docs/` — 28 generated files: 21 renamed, 4 modified, 2 deleted, 1 added (+25 −606)

</details>

#### rebuild docs

Documentation · [`9b83906d`](https://github.com/manit2004/wgblas/commit/9b83906dd0114160fb683dcaf28bd9a301429c5b) · 2026-07-09

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +422 −0</summary>

- `docs/` — 1 generated file: 1 added (+422 −0)

</details>

#### test file docs pattern added: fixed again empty page

Fixed · [`ae4afe82`](https://github.com/manit2004/wgblas/commit/ae4afe827ce2ffbef543fcffa5ef15b87753ed2f) · 2026-07-09

**Why:** Still empty, so try the tests page as a Markdown document instead of a module.

Areas: `docs` (28), `tests` (2), `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>32 files changed, +283 −580</summary>

- `tests/index.md` — added (+97 −0)
- `tests/index.mjs` — deleted (+0 −130)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+1 −2)
- `docs/` — 28 generated files: 21 renamed, 4 modified, 2 deleted, 1 added (+184 −447)

</details>

#### rebuild docs

Documentation · [`5953e873`](https://github.com/manit2004/wgblas/commit/5953e87325bdb222a256250e844f488792b8da13) · 2026-07-09

**Why:** Rebuild the docs.

Areas: `docs`

<details>
<summary>1 file changed, +422 −0</summary>

- `docs/` — 1 generated file: 1 added (+422 −0)

</details>

#### test file docs pattern added: fixed again empty page

Fixed · [`18655c72`](https://github.com/manit2004/wgblas/commit/18655c72ae6b9b2c9edab2e46ba374dd6a363427) · 2026-07-09

**Why:** The tests page rendered empty; mark it as package documentation so its text shows.

Areas: `docs`, `tests`

<details>
<summary>2 files changed, +2 −423</summary>

- `tests/index.mjs` — modified (+2 −1)
- `docs/` — 1 generated file: 1 deleted (+0 −422)

</details>

#### rebuild docs

Documentation · [`ecfff4a1`](https://github.com/manit2004/wgblas/commit/ecfff4a11f8d03c3fd1a5d5cfd9aec99ef59a343) · 2026-07-09

**Why:** Rebuild the docs with the tests page.

Areas: `docs`

<details>
<summary>1 file changed, +422 −0</summary>

- `docs/` — 1 generated file: 1 added (+422 −0)

</details>

#### test file docs pattern added: fixed

Fixed · [`d0653eb0`](https://github.com/manit2004/wgblas/commit/d0653eb07b2ce41fa68b66423041f60b65a854e1) · 2026-07-09

**Why:** Include tests/index.mjs in the TypeDoc tsconfig, the last thing keeping the page out.

Areas: `docs` (5), `tsconfig.typedoc.json`

<details>
<summary>6 files changed, +5 −426</summary>

- `tsconfig.typedoc.json` — modified (+1 −1)
- `docs/` — 5 generated files: 3 modified, 1 added, 1 deleted (+4 −425)

</details>

#### test file docs pattern added

Tests · [`5ad32262`](https://github.com/manit2004/wgblas/commit/5ad3226259e67190f2ff68ae47f0e0504c428096) · 2026-07-09

**Why:** Fix the doubled comment marker and the file extension, which still kept the tests page out of the docs.

Areas: `tests`, `typedoc.json`

<details>
<summary>2 files changed, +3 −3</summary>

- `tests/index.mjs` — modified (+2 −2)
- `typedoc.json` — modified (+1 −1)

</details>

#### test file docs pattern added

Tests · [`6ac6dd07`](https://github.com/manit2004/wgblas/commit/6ac6dd074a62851351001296bcddc4c5090356df) · 2026-07-09

**Why:** The tests page didn't appear: give the file a @module tag and point typedoc.json at it.

Areas: `tests`, `typedoc.json`

<details>
<summary>2 files changed, +3 −1</summary>

- `tests/index.mjs` — modified (+2 −0)
- `typedoc.json` — modified (+1 −1)

</details>

#### test file docs pattern added

Tests · [`2b620623`](https://github.com/manit2004/wgblas/commit/2b620623968e55076581789985be7fda5ff9a399) · 2026-07-09

**Why:** Document how the test suite is organised (validation, property tests, edge cases, helpers) as a docs page for contributors.

Areas: `tests`, `typedoc.json`

<details>
<summary>2 files changed, +128 −0</summary>

- `tests/index.mjs` — added (+127 −0)
- `typedoc.json` — modified (+1 −0)

</details>

#### srotm edge cases added

Added · [`b6d28946`](https://github.com/manit2004/wgblas/commit/b6d2894606f095d4ca50f40d735235de85eaf891) · 2026-07-09

**Why:** Pin srotm's edge cases explicitly, covering each value of its flag.

Areas: `tests/srotm`

<details>
<summary>1 file changed, +38 −0</summary>

- `tests/srotm/test.srotm.js` — modified (+38 −0)

</details>

#### srot edge cases added

Added · [`951ced6c`](https://github.com/manit2004/wgblas/commit/951ced6c1ed2c5f7fbb535b2764b00c8855af62a) · 2026-07-09

**Why:** Pin srot's edge cases explicitly alongside the property tests.

Areas: `tests/srot`

<details>
<summary>1 file changed, +31 −0</summary>

- `tests/srot/test.srot.js` — modified (+31 −0)

</details>

#### sswap edge cases added

Added · [`e92d8a3c`](https://github.com/manit2004/wgblas/commit/e92d8a3c190eaaa49c8a10531335be97c4657136) · 2026-07-09

**Why:** Pin sswap's edge cases explicitly alongside the property tests.

Areas: `tests/sswap`

<details>
<summary>1 file changed, +35 −0</summary>

- `tests/sswap/test.sswap.js` — modified (+35 −0)

</details>

#### sscal edge cases added

Added · [`2f9a7327`](https://github.com/manit2004/wgblas/commit/2f9a73275503df6aa08e2938be50448b5db10d14) · 2026-07-09

**Why:** Pin sscal's edge cases explicitly alongside the property tests.

Areas: `tests/sscal`

<details>
<summary>1 file changed, +34 −0</summary>

- `tests/sscal/test.sscal.js` — modified (+34 −0)

</details>

#### snrm2 edge cases added

Added · [`b4696485`](https://github.com/manit2004/wgblas/commit/b469648534a8c21a0b62c8f93c67b92fda3ccc10) · 2026-07-09

**Why:** Pin snrm2's edge cases explicitly, including the overflow and underflow ranges a naive sum of squares gets wrong.

Areas: `tests/snrm2`

<details>
<summary>1 file changed, +36 −0</summary>

- `tests/snrm2/test.snrm2.js` — modified (+36 −0)

</details>

#### sdot edge cases added

Added · [`9f1b9a15`](https://github.com/manit2004/wgblas/commit/9f1b9a15a28b355c1587fdc7ade0b5b66050e3d8) · 2026-07-09

**Why:** Pin sdot's edge cases explicitly alongside the property tests.

Areas: `tests/sdot`

<details>
<summary>1 file changed, +36 −0</summary>

- `tests/sdot/test.sdot.js` — modified (+36 −0)

</details>

#### scopy edge cases added

Added · [`df451961`](https://github.com/manit2004/wgblas/commit/df451961189a9d8e316a95cb81993bd01e16417d) · 2026-07-09

**Why:** Pin scopy's edge cases explicitly alongside the property tests.

Areas: `tests/scopy`

<details>
<summary>1 file changed, +31 −0</summary>

- `tests/scopy/test.scopy.js` — modified (+31 −0)

</details>

#### saxpy edge cases added

Added · [`9f6adc35`](https://github.com/manit2004/wgblas/commit/9f6adc35b732cef275a96b9e6711bdc0ff05b09e) · 2026-07-09

**Why:** Pin saxpy's edge cases explicitly alongside the property tests.

Areas: `tests/saxpy`

<details>
<summary>1 file changed, +34 −0</summary>

- `tests/saxpy/test.saxpy.js` — modified (+34 −0)

</details>

#### sasum edge cases added

Added · [`187f6933`](https://github.com/manit2004/wgblas/commit/187f69330e53c115c5d4bf16ac8eba8847e826b7) · 2026-07-09

**Why:** Pin sasum's edge cases explicitly alongside the property tests.

Areas: `tests/sasum`

<details>
<summary>1 file changed, +31 −0</summary>

- `tests/sasum/test.sasum.js` — modified (+31 −0)

</details>

#### isamax edge cases added

Added · [`dca0de26`](https://github.com/manit2004/wgblas/commit/dca0de269e4fa821df02035b21e434a0bd54a971) · 2026-07-09

**Why:** Random inputs rarely hit the special cases, so pin isamax's edge cases explicitly: ties, all-equal values, NaN, n = 1, strides.

Areas: `tests/isamax`

<details>
<summary>1 file changed, +63 −1</summary>

- `tests/isamax/test.isamax.js` — modified (+63 −1)

</details>

#### empty commit to trigger ci

Build & CI · [`31e16559`](https://github.com/manit2004/wgblas/commit/31e16559df947bbd155bebd7e450f8f0794775ac) · 2026-07-06

**Why:** An empty commit to trigger CI again.

#### empty commit to trigger ci

Build & CI · [`11f801e2`](https://github.com/manit2004/wgblas/commit/11f801e2ceeb48e1f6eba4c8fffdf9e0b5e7968d) · 2026-07-06

**Why:** An empty commit to trigger CI again.

#### empty commit to trigger ci

Build & CI · [`4fdec619`](https://github.com/manit2004/wgblas/commit/4fdec619d7ea5f19ffc9b6361fb6eda20ef5838e) · 2026-07-06

**Why:** An empty commit to trigger CI again.

#### python dependencies updated

Changed · [`c250202a`](https://github.com/manit2004/wgblas/commit/c250202a81c17d5608effa6d0cf1375af9f56f59) · 2026-07-09

**Why:** NumPy and SciPy were no longer needed once fixtures moved to @stdlib; drop them from the Python project.

Areas: `pyproject.toml`, `uv.lock`

<details>
<summary>2 files changed, +1 −74</summary>

- `pyproject.toml` — modified (+1 −4)
- `uv.lock` — modified (+0 −70)

</details>

#### rebuild docs

Documentation · [`0eee0d98`](https://github.com/manit2004/wgblas/commit/0eee0d9875f0b8af87287ea43715cf01e33fbe0d) · 2026-07-09

**Why:** Rebuild the docs.

Areas: `docs` (33)

<details>
<summary>33 files changed, +49 −49</summary>

- `docs/` — 33 generated files: 33 modified (+49 −49)

</details>

#### typedoc source link added

Documentation · [`c37a4b06`](https://github.com/manit2004/wgblas/commit/c37a4b06eedd349f0c3d8e7414efe45c88361576) · 2026-07-09

**Why:** Let TypeDoc generate source links itself from a template, rather than hand-written ones.

Areas: `typedoc.json`

<details>
<summary>1 file changed, +2 −1</summary>

- `typedoc.json` — modified (+2 −1)

</details>

#### rebuild docs

Documentation · [`eca61fd8`](https://github.com/manit2004/wgblas/commit/eca61fd8b65f5dae88729323afd8f50b48794b79) · 2026-07-09

**Why:** Rebuild the docs.

Areas: `docs` (34)

<details>
<summary>34 files changed, +86 −86</summary>

- `docs/` — 34 generated files: 34 modified (+86 −86)

</details>

#### line ranges in .mts removed with only line starting

Changed · [`fef47646`](https://github.com/manit2004/wgblas/commit/fef476462ec4c2782d9f7a01028ca42f5a256c13) · 2026-07-09

**Why:** Source links pointed at line ranges that went stale whenever code moved; link to the starting line only, and build docs through npm run docs.

Areas: `Makefile`, `src/classes`, `src/isamax`, `src/random`, `src/sasum`, `src/saxpy`, `src/scopy`, `src/sdot`, and 5 more

<details>
<summary>13 files changed, +24 −24</summary>

- `Makefile` — modified (+1 −1)
- `src/classes/GpuVector.d.mts` — modified (+1 −1)
- `src/isamax/isamax.d.mts` — modified (+2 −2)
- `src/random/random.d.mts` — modified (+2 −2)
- `src/sasum/sasum.d.mts` — modified (+2 −2)
- `src/saxpy/saxpy.d.mts` — modified (+2 −2)
- `src/scopy/scopy.d.mts` — modified (+2 −2)
- `src/sdot/sdot.d.mts` — modified (+2 −2)
- `src/snrm2/snrm2.d.mts` — modified (+2 −2)
- `src/srot/srot.d.mts` — modified (+2 −2)
- `src/srotm/srotm.d.mts` — modified (+2 −2)
- `src/sscal/sscal.d.mts` — modified (+2 −2)
- `src/sswap/sswap.d.mts` — modified (+2 −2)

</details>

#### swicthed to property based testing with fast check and removed fixtures in tests removed ulp threshold accuracy.json and inlines worst case ulp -0.0 and +0.0 equal; documented in ulp.js FTZ taken care of in fixtures.js and srotm param also in validation forward error factor helper put in test/&lt;routine>/helpers.js in saxpy, sdot, srot and srotm in these 4 routines fma also documented which causes catastrophic cancellation in testing comments added in new function call in test file to improve readbility in runFixtures paramter type and range added in all params param added in validation/params for srotm fixtures endpoint in makefile removed

Tests · [`b9b864d0`](https://github.com/manit2004/wgblas/commit/b9b864d06a18d3723038be9ff7b5d38920edb7d0) · 2026-07-09

**Why:** Fixed fixture files tested only the inputs someone had thought of. Switch to property-based testing with fast-check, comparing against @stdlib's reference BLAS on random inputs and judging accuracy by a forward-error bound instead of a stored worst-case ULP table; with FTZ (flush-to-zero) and fused-multiply-add effects documented and handled, and the Python fixture tooling removed.

Areas: `tests/validation` (9), `tests/helpers` (4), `tests/saxpy` (4), `tests/sdot` (4), `tests/srot` (4), `tests/srotm` (4), `tests/isamax` (3), `tests/sasum` (3), and 7 more

<details>
<summary>51 files changed, +7989 −211058</summary>

- `package-lock.json` — modified (+7553 −0)
- `package.json` — modified (+13 −0)
- `tests/accuracy.json` — deleted (+0 −12)
- `tests/helpers/accuracy/accuracy.js` — deleted (+0 −16)
- `tests/helpers/fixtures.js` — added (+91 −0)
- `tests/helpers/ulp.js` — renamed from `tests/helpers/accuracy/ulp.js` (+? −?)
- `tests/helpers/validation.js` — modified (+15 −0)
- `tests/isamax/fixtures/fixtures.json` — deleted (+0 −11107)
- `tests/isamax/fixtures/fixtures.py` — deleted (+0 −24)
- `tests/isamax/test.isamax.js` — modified (+16 −20)
- `tests/sasum/fixtures/fixtures.json` — deleted (+0 −11107)
- `tests/sasum/fixtures/fixtures.py` — deleted (+0 −24)
- `tests/sasum/test.sasum.js` — modified (+16 −24)
- `tests/saxpy/fixtures/fixtures.json` — deleted (+0 −24515)
- `tests/saxpy/fixtures/fixtures.py` — deleted (+0 −30)
- `tests/saxpy/helpers.js` — added (+13 −0)
- `tests/saxpy/test.saxpy.js` — modified (+23 −22)
- `tests/scopy/fixtures/fixtures.json` — deleted (+0 −33482)
- `tests/scopy/fixtures/fixtures.py` — deleted (+0 −28)
- `tests/scopy/test.scopy.js` — modified (+20 −22)
- `tests/sdot/fixtures/fixtures.json` — deleted (+0 −22647)
- `tests/sdot/fixtures/fixtures.py` — deleted (+0 −28)
- `tests/sdot/helpers.js` — added (+11 −0)
- `tests/sdot/test.sdot.js` — modified (+20 −26)
- `tests/snrm2/fixtures/fixtures.json` — deleted (+0 −11107)
- `tests/snrm2/fixtures/fixtures.py` — deleted (+0 −24)
- `tests/snrm2/test.snrm2.js` — modified (+16 −24)
- `tests/srot/fixtures/fixtures.json` — deleted (+0 −33104)
- `tests/srot/fixtures/fixtures.py` — deleted (+0 −35)
- `tests/srot/helpers.js` — added (+16 −0)
- `tests/srot/test.srot.js` — modified (+24 −22)
- `tests/srotm/fixtures/fixtures.json` — deleted (+0 −809)
- `tests/srotm/fixtures/fixtures.py` — deleted (+0 −63)
- `tests/srotm/helpers.js` — added (+25 −0)
- `tests/srotm/test.srotm.js` — modified (+37 −32)
- `tests/sscal/fixtures/fixtures.json` — deleted (+0 −17453)
- `tests/sscal/fixtures/fixtures.py` — deleted (+0 −26)
- `tests/sscal/test.sscal.js` — modified (+19 −20)
- `tests/sswap/fixtures/fixtures.json` — deleted (+0 −45145)
- `tests/sswap/fixtures/fixtures.py` — deleted (+0 −29)
- `tests/sswap/test.sswap.js` — modified (+20 −23)
- `tests/tests.mk` — modified (+2 −8)
- `tests/validation/params/alpha.json` — modified (+2 −0)
- `tests/validation/params/c.json` — modified (+2 −0)
- `tests/validation/params/incx.json` — modified (+2 −0)
- `tests/validation/params/incy.json` — modified (+2 −0)
- `tests/validation/params/n.json` — modified (+2 −0)
- `tests/validation/params/param.json` — added (+23 −0)
- `tests/validation/params/s.json` — modified (+2 −0)
- `tests/validation/params/x.json` — modified (+2 −0)
- `tests/validation/params/y.json` — modified (+2 −0)

</details>

#### empty commit to trigger ci

Build & CI · [`346e0728`](https://github.com/manit2004/wgblas/commit/346e0728b8bed1b2a55871487fba0e758df7e5d7) · 2026-07-06

**Why:** An empty commit to trigger CI again.

#### validation tests added for all routines and fixed errors

Fixed · [`0b45495a`](https://github.com/manit2004/wgblas/commit/0b45495a2a12442274cdfda022577491cb970fbe) · 2026-07-06

**Why:** Add validation tests for every routine's arguments, which exposed missing checks: no routine verified it was given a GPUDevice, and saxpy, srot and sscal accepted infinite scalars.

Areas: `tests/validation` (9), `tests/helpers` (3), `src/isamax`, `src/sasum`, `src/saxpy`, `src/scopy`, `src/sdot`, `src/snrm2`, and 14 more

<details>
<summary>32 files changed, +434 −20</summary>

- `src/isamax/isamax.mjs` — modified (+2 −0)
- `src/sasum/sasum.mjs` — modified (+2 −0)
- `src/saxpy/saxpy.mjs` — modified (+3 −0)
- `src/scopy/scopy.mjs` — modified (+2 −0)
- `src/sdot/sdot.mjs` — modified (+2 −0)
- `src/snrm2/snrm2.mjs` — modified (+2 −0)
- `src/srot/srot.mjs` — modified (+4 −0)
- `src/srotm/srotm.mjs` — modified (+2 −0)
- `src/sscal/sscal.mjs` — modified (+4 −1)
- `src/sswap/sswap.mjs` — modified (+2 −0)
- `tests/helpers/accuracy/accuracy.js` — renamed from `tests/helpers/accuracy.js` (+1 −1)
- `tests/helpers/accuracy/ulp.js` — renamed from `tests/helpers/ulp.js` (+0 −0)
- `tests/helpers/validation.js` — added (+96 −0)
- `tests/isamax/test.isamax.js` — modified (+15 −0)
- `tests/sasum/test.sasum.js` — modified (+17 −2)
- `tests/saxpy/test.saxpy.js` — modified (+20 −2)
- `tests/scopy/test.scopy.js` — modified (+19 −2)
- `tests/sdot/test.sdot.js` — modified (+19 −2)
- `tests/snrm2/test.snrm2.js` — modified (+17 −2)
- `tests/srot/test.srot.js` — modified (+21 −2)
- `tests/srotm/test.srotm.js` — modified (+19 −2)
- `tests/sscal/test.sscal.js` — modified (+18 −2)
- `tests/sswap/test.sswap.js` — modified (+19 −2)
- `tests/validation/params/alpha.json` — added (+14 −0)
- `tests/validation/params/c.json` — added (+13 −0)
- `tests/validation/params/device.json` — added (+10 −0)
- `tests/validation/params/incx.json` — added (+17 −0)
- `tests/validation/params/incy.json` — added (+17 −0)
- `tests/validation/params/n.json` — added (+16 −0)
- `tests/validation/params/s.json` — added (+13 −0)
- `tests/validation/params/x.json` — added (+14 −0)
- `tests/validation/params/y.json` — added (+14 −0)

</details>

#### docs updated

Documentation · [`67722817`](https://github.com/manit2004/wgblas/commit/67722817e1e7832b0fe5b5206efe51d52fdc594d) · 2026-07-06

**Why:** Rebuild the docs.

Areas: `docs` (34)

<details>
<summary>34 files changed, +51 −51</summary>

- `docs/` — 34 generated files: 34 modified (+51 −51)

</details>

#### benchmarks mentioned in blas routine patterns

Benchmarks · [`534270f7`](https://github.com/manit2004/wgblas/commit/534270f706db21586c394494521a7fd5afabc2cd) · 2026-07-06

**Why:** Mention benchmark mode's timestamps in the routine-patterns steps.

Areas: `src`

<details>
<summary>1 file changed, +2 −2</summary>

- `src/README.md` — modified (+2 −2)

</details>

#### docs updated

Documentation · [`b2c32ff0`](https://github.com/manit2004/wgblas/commit/b2c32ff024934646b5f5e5244fa0878184918796) · 2026-07-06

**Why:** Rebuild the docs.

Areas: `docs` (34)

<details>
<summary>34 files changed, +50 −50</summary>

- `docs/` — 34 generated files: 34 modified (+50 −50)

</details>

#### blas link updated to src/readme.md

Documentation · [`20d7fc67`](https://github.com/manit2004/wgblas/commit/20d7fc678ce06d4204c16abe4b96b679f5c5ffc7) · 2026-07-06

**Why:** Fix the missing space before that netlib link.

Areas: `docs` (34), `src`

<details>
<summary>35 files changed, +54 −51</summary>

- `src/README.md` — modified (+1 −1)
- `docs/` — 34 generated files: 34 modified (+53 −50)

</details>

#### blas link added to src/readme.md

Documentation · [`ffdea518`](https://github.com/manit2004/wgblas/commit/ffdea5187d04e6581d3197ec22daf45b69d61416) · 2026-07-06

**Why:** Point readers of the routine-patterns page at the BLAS reference specification on netlib.

Areas: `src`

<details>
<summary>1 file changed, +2 −1</summary>

- `src/README.md` — modified (+2 −1)

</details>

#### ruleset added for main

Added · [`c80894d3`](https://github.com/manit2004/wgblas/commit/c80894d321ea0b921b3fd6d33a9cb48f4da54c64) · 2026-07-05

**Why:** Protect main with a GitHub ruleset, so changes reach it only through reviewed pull requests with CI passing.

Areas: `.github`

<details>
<summary>1 file changed, +35 −0</summary>

- `.github/rulesets/protect-main.json` — added (+35 −0)

</details>

#### Bump actions/checkout from 4 to 7

Dependencies · [`1c8504c7`](https://github.com/manit2004/wgblas/commit/1c8504c7e6334e605883637092a7c3d9dc2ec059) · 2026-07-05

**Why:** Dependabot: move CI to actions/checkout v7.

Bumps [actions/checkout](https://github.com/actions/checkout) from 4 to 7.
- [Release notes](https://github.com/actions/checkout/releases)
- [Changelog](https://github.com/actions/checkout/blob/main/CHANGELOG.md)
- [Commits](https://github.com/actions/checkout/compare/v4...v7)

---
updated-dependencies:
- dependency-name: actions/checkout
  dependency-version: '7'
  dependency-type: direct:production
  update-type: version-update:semver-major
...

Areas: `.github`

<details>
<summary>1 file changed, +2 −2</summary>

- `.github/workflows/ci.yml` — modified (+2 −2)

</details>

#### Bump actions/setup-node from 4 to 6

Dependencies · [`4272b64c`](https://github.com/manit2004/wgblas/commit/4272b64c1b88b9c440b4d3279f901f2dc8272383) · 2026-07-05

**Why:** Dependabot: move CI to actions/setup-node v6.

Bumps [actions/setup-node](https://github.com/actions/setup-node) from 4 to 6.
- [Release notes](https://github.com/actions/setup-node/releases)
- [Commits](https://github.com/actions/setup-node/compare/v4...v6)

---
updated-dependencies:
- dependency-name: actions/setup-node
  dependency-version: '6'
  dependency-type: direct:production
  update-type: version-update:semver-major
...

Areas: `.github`

<details>
<summary>1 file changed, +1 −1</summary>

- `.github/workflows/ci.yml` — modified (+1 −1)

</details>

#### docs updated and ci, dependadot added and .npmrc

Documentation · [`d889fc65`](https://github.com/manit2004/wgblas/commit/d889fc6538201fa5469ad577003aa8164fd5bc90) · 2026-07-05

**Why:** Rebuild the docs with the CI, Dependabot and routine-pattern changes.

Areas: `docs` (37)

<details>
<summary>37 files changed, +53 −53</summary>

- `docs/` — 37 generated files: 36 modified, 1 renamed (+53 −53)

</details>

#### blas routines landing page renamed

Changed · [`f629ef01`](https://github.com/manit2004/wgblas/commit/f629ef01b3e29ca04885fb05ee087e6fafbe5c4b) · 2026-07-05

**Why:** Rename the module to devdocs/blas-routines, which says what it covers.

Areas: `docs` (59), `src`

<details>
<summary>60 files changed, +98 −98</summary>

- `src/index.mjs` — modified (+1 −1)
- `docs/` — 59 generated files: 36 modified, 21 renamed, 1 deleted, 1 added (+97 −97)

</details>

#### blas routines landing page updated

Changed · [`241d6ba8`](https://github.com/manit2004/wgblas/commit/241d6ba86ee991e48f4208027858f5ffb3e760f2) · 2026-07-05

**Why:** Show that page as a module in the developer docs (through src/index.mjs) rather than as a loose project document.

Areas: `docs` (58), `src`, `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>61 files changed, +104 −75</summary>

- `src/index.mjs` — added (+4 −0)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+2 −1)
- `docs/` — 58 generated files: 36 modified, 21 renamed, 1 added (+97 −73)

</details>

#### blas routines landing page added

Added · [`f4640ae2`](https://github.com/manit2004/wgblas/commit/f4640ae2d7b7ea4bc1efec894a6ea175cc53763a) · 2026-07-05

**Why:** Add a developer-docs page explaining the one structure every routine follows (validate, compile, upload, bind, dispatch, read back, destroy), so any routine reads the same.

Areas: `src`, `typedoc.json`

<details>
<summary>2 files changed, +30 −1</summary>

- `src/README.md` — added (+29 −0)
- `typedoc.json` — modified (+1 −1)

</details>

#### added .nvmrc updated vite and uv catch npm audit in ci dependabot added for weekly npm and uv pip updates

Build & CI · [`d60ef98e`](https://github.com/manit2004/wgblas/commit/d60ef98eb27731b1affe6bd469647f1bfb4331f2) · 2026-07-05

**Why:** Keep the toolchain current and safe: pin Node with .nvmrc (CI reads it), require Node 22 in engines, audit dependencies in CI, and let Dependabot propose weekly npm and Python updates.

Areas: `.github` (2), `.nvmrc`, `package-lock.json`, `package.json`

<details>
<summary>5 files changed, +124 −100</summary>

- `.github/dependabot.yml` — added (+14 −0)
- `.github/workflows/ci.yml` — modified (+4 −1)
- `.nvmrc` — added (+1 −0)
- `package-lock.json` — modified (+102 −99)
- `package.json` — modified (+3 −0)

</details>

#### linehash plugin removed

Changed · [`c795fbb0`](https://github.com/manit2004/wgblas/commit/c795fbb0bef43c47eb013ec98948cee60933ec60) · 2026-07-05

**Why:** The plain #L anchors worked, so the line-hash plugin went.

Areas: `docs` (34), `assets`

<details>
<summary>35 files changed, +471 −73</summary>

- `assets/typedoc-plugin/fix-hash-links.mjs` — deleted (+0 −24)
- `docs/` — 34 generated files: 33 modified, 1 added (+471 −49)

</details>

#### rebuild docs

Documentation · [`53d299ac`](https://github.com/manit2004/wgblas/commit/53d299acc3c29f2e34378d3ba3e2cd57229f9e71) · 2026-07-05

**Why:** Rebuild the docs to check the source links.

Areas: `docs` (34)

<details>
<summary>34 files changed, +49 −471</summary>

- `docs/` — 34 generated files: 33 modified, 1 deleted (+49 −471)

</details>

#### testing without line plugin

Changed · [`cc1cdeaa`](https://github.com/manit2004/wgblas/commit/cc1cdeaa3085d0736adb17328516fb386dce7fd9) · 2026-07-05

**Why:** Try the source links without the line-anchor plugin, to see whether plain #L anchors now came through.

Areas: `src/classes`, `src/isamax`, `src/random`, `src/sasum`, `src/saxpy`, `src/scopy`, `src/sdot`, `src/snrm2`, and 5 more

<details>
<summary>13 files changed, +23 −24</summary>

- `src/classes/GpuVector.d.mts` — modified (+1 −1)
- `src/isamax/isamax.d.mts` — modified (+2 −2)
- `src/random/random.d.mts` — modified (+2 −2)
- `src/sasum/sasum.d.mts` — modified (+2 −2)
- `src/saxpy/saxpy.d.mts` — modified (+2 −2)
- `src/scopy/scopy.d.mts` — modified (+2 −2)
- `src/sdot/sdot.d.mts` — modified (+2 −2)
- `src/snrm2/snrm2.d.mts` — modified (+2 −2)
- `src/srot/srot.d.mts` — modified (+2 −2)
- `src/srotm/srotm.d.mts` — modified (+2 −2)
- `src/sscal/sscal.d.mts` — modified (+2 −2)
- `src/sswap/sswap.d.mts` — modified (+1 −1)
- `typedoc.json` — modified (+1 −2)

</details>

#### test: markdown link with # fragment in @see

Tests · [`eac92f7c`](https://github.com/manit2004/wgblas/commit/eac92f7c1f38aec4bf13446cbcf6927427778eef) · 2026-07-05

**Why:** An experiment: does a Markdown link with a # fragment survive TypeDoc in an @see tag, where the HTML links lost their line anchors?

Areas: `src/sswap`

<details>
<summary>1 file changed, +1 −1</summary>

- `src/sswap/sswap.d.mts` — modified (+1 −1)

</details>

#### browser bundle added

Added · [`c5f5dcb0`](https://github.com/manit2004/wgblas/commit/c5f5dcb0766464e1d6bcfffb4e4fdd6cac76ec49) · 2026-07-05

**Why:** Commit the built browser bundle so the docs pages (and the CDN) could load it.

Areas: `docs`

<details>
<summary>1 file changed, +422 −0</summary>

- `docs/` — 1 generated file: 1 added (+422 −0)

</details>

#### rebuild docs

Documentation · [`8d2f77b0`](https://github.com/manit2004/wgblas/commit/8d2f77b08834cfff92468b8fd1a6f37cbe1bcd79) · 2026-07-05

**Why:** Rebuild the docs.

Areas: `docs` (36)

<details>
<summary>36 files changed, +52 −52</summary>

- `docs/` — 36 generated files: 36 modified (+52 −52)

</details>

#### restore docs to working state and add devdocs module page

Documentation · [`9e33cb0e`](https://github.com/manit2004/wgblas/commit/9e33cb0e0e69d9efe3e0976514f5c7cf9dfb863c) · 2026-07-05

**Why:** Restore the docs to a working state, keeping the developer-docs module page.

Areas: `docs` (36)

<details>
<summary>36 files changed, +52 −52</summary>

- `docs/` — 36 generated files: 36 modified (+52 −52)

</details>

#### rebuild docs

Documentation · [`53a7dadf`](https://github.com/manit2004/wgblas/commit/53a7dadf35512fffb1363272319fc26696f8d320) · 2026-07-05

**Why:** Regenerate the docs from scratch.

Areas: `docs` (78)

<details>
<summary>78 files changed, +4724 −0</summary>

- `docs/` — 78 generated files: 78 added (+4724 −0)

</details>

#### docs removed to regenrate

Documentation · [`e9181e39`](https://github.com/manit2004/wgblas/commit/e9181e396de3eb6d1ed108d20c629cc7f92fd544) · 2026-07-05

**Why:** The committed docs had drifted out of shape; delete them so they could be regenerated cleanly.

Areas: `docs` (78)

<details>
<summary>78 files changed, +0 −4724</summary>

- `docs/` — 78 generated files: 78 deleted (+0 −4724)

</details>

#### rebuild docs against devdocs

Documentation · [`30ffea9e`](https://github.com/manit2004/wgblas/commit/30ffea9e58f4f2c771043e35d13df7c4e47bfd6e) · 2026-07-05

**Why:** Rebuild the docs against the developer-docs pages.

Areas: `docs` (33)

<details>
<summary>33 files changed, +49 −49</summary>

- `docs/` — 33 generated files: 33 modified (+49 −49)

</details>

#### rebuild docs

Documentation · [`9d249dab`](https://github.com/manit2004/wgblas/commit/9d249dabf0ee688d369310bc069232a02144463e) · 2026-07-05

**Why:** Rebuild the docs.

Areas: `docs` (33)

<details>
<summary>33 files changed, +49 −49</summary>

- `docs/` — 33 generated files: 33 modified (+49 −49)

</details>

#### trigger ci

Build & CI · [`4f466c02`](https://github.com/manit2004/wgblas/commit/4f466c02b9497890bfa1a0c314aa7e132aa30efd) · 2026-07-05

**Why:** An empty commit to trigger CI again.

#### rebuild docs

Documentation · [`9dcb287a`](https://github.com/manit2004/wgblas/commit/9dcb287a7c266ef3b364bc5b5bf248f6ff1ccb79) · 2026-07-05

**Why:** Rebuild the docs with the developer-docs landing page.

Areas: `docs` (37)

<details>
<summary>37 files changed, +162 −52</summary>

- `docs/` — 37 generated files: 36 modified, 1 added (+162 −52)

</details>

#### devdocs landing page added

Added · [`02471cae`](https://github.com/manit2004/wgblas/commit/02471caefb8b721c1dd6c53f905b996280f1195f) · 2026-07-05

**Why:** Add a landing page for the developer docs: a tour of the repository for contributors and learners.

Areas: `src`, `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>3 files changed, +83 −1</summary>

- `src/devdocs.mjs` — added (+81 −0)
- `tsconfig.typedoc.json` — modified (+1 −1)
- `typedoc.json` — modified (+1 −0)

</details>

#### publish docs added in makefile

Documentation · [`99f48b94`](https://github.com/manit2004/wgblas/commit/99f48b941586cbc229e65cc43f9981b03d31183d) · 2026-07-05

**Why:** Publishing the docs needed steps in a fixed order (check for uncommitted changes, build, commit, push); a make target enforces it.

Areas: `Makefile`

<details>
<summary>1 file changed, +9 −1</summary>

- `Makefile` — modified (+9 −1)

</details>

#### rebuild docs against d8ecdd1

Documentation · [`b4533c44`](https://github.com/manit2004/wgblas/commit/b4533c44f544d841a26469b3ba879cfedcd24337) · 2026-07-05

**Why:** Rebuild the docs against d8ecdd14 so the developer docs appear.

Areas: `docs` (34)

<details>
<summary>34 files changed, +49 −471</summary>

- `docs/` — 34 generated files: 33 modified, 1 deleted (+49 −471)

</details>

#### onpushback and callback removed from cleanup() and init files added jsdoc annotations for util functions and generated dev docs Also I have added inline comments to help devs read the code

Documentation · [`d8ecdd14`](https://github.com/manit2004/wgblas/commit/d8ecdd142c00819729cbce1d5c2ccfe2e953c460) · 2026-07-05

**Why:** Remove the onCleanup callback machinery made unnecessary by per-device pipeline caches, drop unused util files, and document every util function with JSDoc for new contributor-facing developer docs, plus inline comments to make the code easier to read.

Areas: `docs` (46), `src/util` (10), `src`, `src/shaders`, `tsconfig.typedoc.json`, `typedoc.json`

<details>
<summary>60 files changed, +483 −104</summary>

- `src/init.mjs` — modified (+35 −20)
- `src/shaders/index.mjs` — added (+27 −0)
- `src/util/benchmark.mjs` — modified (+50 −3)
- `src/util/bindgroup.mjs` — modified (+11 −0)
- `src/util/buffer.mjs` — modified (+58 −5)
- `src/util/compute.mjs` — modified (+20 −1)
- `src/util/f64.mjs` — deleted (+0 −26)
- `src/util/index.mjs` — added (+12 −0)
- `src/util/pipeline.mjs` — modified (+28 −0)
- `src/util/random.mjs` — deleted (+0 −11)
- `src/util/result.mjs` — modified (+13 −0)
- `src/util/workgroup.mjs` — modified (+15 −0)
- `tsconfig.typedoc.json` — added (+9 −0)
- `typedoc.json` — modified (+7 −1)
- `docs/` — 46 generated files: 26 added, 20 modified (+198 −37)

</details>

#### gitignore comments added

Documentation · [`6b48d38e`](https://github.com/manit2004/wgblas/commit/6b48d38ea2547b4619f63c63bc5fe460afe08cd4) · 2026-07-05

**Why:** Explain the .gitignore entries with comments.

Areas: `.gitignore`

<details>
<summary>1 file changed, +3 −0</summary>

- `.gitignore` — modified (+3 −0)

</details>

#### lychee used to catch broken links broken links fixed

Fixed · [`40b20b42`](https://github.com/manit2004/wgblas/commit/40b20b42ae7936702f5fd5bb62f2a08b87ccc8fd) · 2026-07-04

**Why:** Check links automatically with lychee in CI (which found and fixed broken ones), and tidy the Makefile's targets.

Areas: `docs` (17), `.github`, `Makefile`, `README.md`

<details>
<summary>20 files changed, +76 −87</summary>

- `.github/workflows/ci.yml` — modified (+12 −2)
- `Makefile` — modified (+12 −33)
- `README.md` — modified (+10 −10)
- `docs/` — 17 generated files: 17 modified (+42 −42)

</details>

#### hoist categories removed and used docs instead of default fallback index added a plugin to fix hashed line number links

Fixed · [`42179b55`](https://github.com/manit2004/wgblas/commit/42179b556963198ca635d956966540ebac839be6) · 2026-07-04

**Why:** The category-hoisting plugin wasn't needed; give the docs a proper landing module instead, and add a plugin that repairs the source links' #L line anchors TypeDoc mangled.

Areas: `docs` (21), `assets` (2), `index.d.mts`, `src/classes`, `src/isamax`, `src/random`, `src/sasum`, `src/saxpy`, and 8 more

<details>
<summary>37 files changed, +129 −139</summary>

- `assets/typedoc-plugin/fix-hash-links.mjs` — added (+24 −0)
- `assets/typedoc-plugin/hoist-categories.mjs` — deleted (+0 −37)
- `index.d.mts` — modified (+3 −0)
- `src/classes/GpuVector.d.mts` — modified (+1 −1)
- `src/isamax/isamax.d.mts` — modified (+2 −2)
- `src/random/random.d.mts` — modified (+2 −2)
- `src/sasum/sasum.d.mts` — modified (+2 −2)
- `src/saxpy/saxpy.d.mts` — modified (+2 −2)
- `src/scopy/scopy.d.mts` — modified (+2 −2)
- `src/sdot/sdot.d.mts` — modified (+2 −2)
- `src/snrm2/snrm2.d.mts` — modified (+2 −2)
- `src/srot/srot.d.mts` — modified (+2 −2)
- `src/srotm/srotm.d.mts` — modified (+2 −2)
- `src/sscal/sscal.d.mts` — modified (+2 −2)
- `src/sswap/sswap.d.mts` — modified (+2 −2)
- `typedoc.json` — modified (+1 −1)
- `docs/` — 21 generated files: 16 renamed, 3 modified, 1 added, 1 deleted (+78 −78)

</details>

#### index file links fixed and line range in github source link got stripped earlier, fixed that

Fixed · [`d86c31c7`](https://github.com/manit2004/wgblas/commit/d86c31c7ce0dc9c8b69b055a410a884135ff24d9) · 2026-07-04

**Why:** Fix the docs links in the README, and keep the line ranges on the source-code links, which TypeDoc had been stripping.

Areas: `docs` (17), `README.md`, `src/classes`, `src/isamax`, `src/random`, `src/sasum`, `src/saxpy`, `src/scopy`, and 6 more

<details>
<summary>30 files changed, +78 −78</summary>

- `README.md` — modified (+10 −10)
- `src/classes/GpuVector.d.mts` — modified (+1 −1)
- `src/isamax/isamax.d.mts` — modified (+1 −1)
- `src/random/random.d.mts` — modified (+2 −2)
- `src/sasum/sasum.d.mts` — modified (+1 −1)
- `src/saxpy/saxpy.d.mts` — modified (+1 −1)
- `src/scopy/scopy.d.mts` — modified (+1 −1)
- `src/sdot/sdot.d.mts` — modified (+1 −1)
- `src/snrm2/snrm2.d.mts` — modified (+1 −1)
- `src/srot/srot.d.mts` — modified (+1 −1)
- `src/srotm/srotm.d.mts` — modified (+1 −1)
- `src/sscal/sscal.d.mts` — modified (+1 −1)
- `src/sswap/sswap.d.mts` — modified (+1 −1)
- `docs/` — 17 generated files: 17 modified (+55 −55)

</details>

#### now benchmark tables have script reference root benchmark index file updated

Benchmarks · [`acd306f9`](https://github.com/manit2004/wgblas/commit/acd306f9ff61e95e43bfe6323f68f740ab3c9812) · 2026-07-04

**Why:** Link each benchmark table to the benchmark script that produced it.

Areas: `docs` (37), `assets` (21), `scripts`

<details>
<summary>59 files changed, +258 −54</summary>

- `scripts/gen-bench-tables.py` — modified (+14 −1)
- `assets/bench-result/` — 21 generated files: 21 modified (+96 −0)
- `docs/` — 37 generated files: 37 modified (+148 −53)

</details>

#### had to create typedoc plugin inside assets/typedoc-plugin all the benchmark json are converted to md using a python script and pushed to docs the md files are saved assets/bench-results runner.js moved to assets/docs

Benchmarks · [`4e9a3643`](https://github.com/manit2004/wgblas/commit/4e9a36433dd37a57039f22f945308569320b2c99) · 2026-07-04

**Why:** Publish benchmark results in the docs: a script turns the result JSON into Markdown tables, a TypeDoc plugin arranges the pages, and the runner script moves to assets/docs.

Areas: `docs` (41), `assets` (23), `Makefile`, `scripts`, `typedoc.json`

<details>
<summary>67 files changed, +2576 −69</summary>

- `Makefile` — modified (+5 −1)
- `assets/docs/runner.js` — renamed from `docs-assets/runner.js` (+0 −0)
- `assets/typedoc-plugin/hoist-categories.mjs` — added (+37 −0)
- `scripts/gen-bench-tables.py` — added (+174 −0)
- `typedoc.json` — modified (+3 −1)
- `assets/bench-result/` — 21 generated files: 21 added (+385 −0)
- `docs/` — 41 generated files: 22 added, 16 renamed, 3 modified (+1972 −67)

</details>

#### benchmark mode removed from root readme; cause it's in init() docs

Benchmarks · [`0a52e0d2`](https://github.com/manit2004/wgblas/commit/0a52e0d2039503f5a773d36de2c5b4cb25fb77d8) · 2026-07-04

**Why:** Benchmark mode is documented on init(); drop the duplicate README section.

Areas: `docs` (17), `README.md`

<details>
<summary>18 files changed, +33 −62</summary>

- `README.md` — modified (+0 −23)
- `docs/` — 17 generated files: 17 modified (+33 −39)

</details>

#### html example added at the top level readme

Documentation · [`eae61f9d`](https://github.com/manit2004/wgblas/commit/eae61f9ded58a43921c1d8eaf871445f7d6a7d2f) · 2026-07-04

**Why:** Show in the README how to use wgblas from a plain HTML page through the CDN bundle, with no bundler.

Areas: `docs` (18), `README.md`

<details>
<summary>19 files changed, +114 −70</summary>

- `README.md` — modified (+39 −0)
- `docs/` — 18 generated files: 18 modified (+75 −70)

</details>

#### help text fixed in makefile

Fixed · [`b43bd3e3`](https://github.com/manit2004/wgblas/commit/b43bd3e31bc3beb743feef7c81c1770fcf631eeb) · 2026-07-03

**Why:** Correct the make help text, which still claimed a fixed number of browser tabs.

Areas: `Makefile`

<details>
<summary>1 file changed, +1 −1</summary>

- `Makefile` — modified (+1 −1)

</details>

#### gpuvec-example-web removed example-web for routines use the esbundle d.mts refer to the html file as browser example makefile updated to load all html file at once

Build & CI · [`f32946c6`](https://github.com/manit2004/wgblas/commit/f32946c6d233bc6691a870bbdb68cfdd474b7612) · 2026-07-03

**Why:** One browser example per routine is enough now that the docs load the bundle: drop the separate GpuVector web pages, include each routine's HTML page in its docs, and open all of them with one make target.

Areas: `docs` (17), `examples/isamax` (2), `examples/sasum` (2), `examples/saxpy` (2), `examples/scopy` (2), `examples/sdot` (2), `examples/snrm2` (2), `examples/srot` (2), and 15 more

<details>
<summary>49 files changed, +425 −178</summary>

- `Makefile` — modified (+1 −1)
- `examples/examples.mk` — modified (+12 −5)
- `examples/isamax/web/gpuvec.isamax.html` — deleted (+0 −10)
- `examples/isamax/web/isamax.html` — modified (+24 −4)
- `examples/sasum/web/gpuvec.sasum.html` — deleted (+0 −10)
- `examples/sasum/web/sasum.html` — modified (+23 −4)
- `examples/saxpy/web/gpuvec.saxpy.html` — deleted (+0 −10)
- `examples/saxpy/web/saxpy.html` — modified (+29 −4)
- `examples/scopy/web/gpuvec.scopy.html` — deleted (+0 −10)
- `examples/scopy/web/scopy.html` — modified (+28 −4)
- `examples/sdot/web/gpuvec.sdot.html` — deleted (+0 −10)
- `examples/sdot/web/sdot.html` — modified (+25 −4)
- `examples/snrm2/web/gpuvec.snrm2.html` — deleted (+0 −10)
- `examples/snrm2/web/snrm2.html` — modified (+23 −4)
- `examples/srot/web/gpuvec.srot.html` — deleted (+0 −10)
- `examples/srot/web/srot.html` — modified (+34 −4)
- `examples/srotm/web/gpuvec.srotm.html` — deleted (+0 −10)
- `examples/srotm/web/srotm.html` — modified (+34 −4)
- `examples/sscal/web/gpuvec.sscal.html` — deleted (+0 −10)
- `examples/sscal/web/sscal.html` — modified (+26 −4)
- `examples/sswap/web/gpuvec.sswap.html` — deleted (+0 −10)
- `examples/sswap/web/sswap.html` — modified (+29 −4)
- `src/isamax/isamax.d.mts` — modified (+3 −0)
- `src/sasum/sasum.d.mts` — modified (+3 −0)
- `src/saxpy/saxpy.d.mts` — modified (+3 −0)
- `src/scopy/scopy.d.mts` — modified (+3 −0)
- `src/sdot/sdot.d.mts` — modified (+3 −0)
- `src/snrm2/snrm2.d.mts` — modified (+3 −0)
- `src/srot/srot.d.mts` — modified (+3 −0)
- `src/srotm/srotm.d.mts` — modified (+3 −0)
- `src/sscal/sscal.d.mts` — modified (+3 −0)
- `src/sswap/sswap.d.mts` — modified (+3 −0)
- `docs/` — 17 generated files: 17 modified (+107 −32)

</details>

#### firefox weird behaviour noted in readme

Documentation · [`b59214b3`](https://github.com/manit2004/wgblas/commit/b59214b357bc761e4613c25af1bfa19054fe3205) · 2026-07-03

**Why:** Note Firefox's quirk of exposing only one adapter on dual-GPU systems, which surprised users expecting the discrete GPU.

Areas: `docs` (17), `README.md`

<details>
<summary>18 files changed, +36 −33</summary>

- `README.md` — modified (+2 −0)
- `docs/` — 17 generated files: 17 modified (+34 −33)

</details>

#### browser support guide added

Added · [`7fcc0518`](https://github.com/manit2004/wgblas/commit/7fcc051878c6f99656b5114feedebaff50e5dcef) · 2026-07-03

**Why:** Document which browsers support WebGPU and how to enable it, since that's the first thing a browser user hits.

Areas: `docs` (17), `README.md`

<details>
<summary>18 files changed, +125 −33</summary>

- `README.md` — modified (+32 −0)
- `docs/` — 17 generated files: 17 modified (+93 −33)

</details>

#### made benchmark mode self contained

Benchmarks · [`18003843`](https://github.com/manit2004/wgblas/commit/180038431a064b4b6aa8469267e4776a81275578) · 2026-07-03

**Why:** Make the benchmark-mode example in the README complete enough to run on its own.

Areas: `docs` (18), `README.md`

<details>
<summary>19 files changed, +45 −36</summary>

- `README.md` — modified (+11 −1)
- `docs/` — 18 generated files: 18 modified (+34 −35)

</details>

#### linting errors fixed in runner.js

Fixed · [`6b0e9690`](https://github.com/manit2004/wgblas/commit/6b0e969058693925c76217b3f2a9789231014bf8) · 2026-07-03

**Why:** Fix the lint errors in the new runner script.

Areas: `docs-assets`

<details>
<summary>1 file changed, +1 −2</summary>

- `docs-assets/runner.js` — modified (+1 −2)

</details>

#### typedoc updated with runner.js in docs-assets which runs the web examples pipeline.mjs updated with shader loading @use tag changed to source code in routines browser shader.mjs collects all the shaders in /shaders examples updated in init, gpuvector and random array to make it self contained added script to build browser bundle which gets saved to /docs esbuild added in package.json and package-lock added a fucntion called gpuname() in init.mjs to fetch gpu name and desc browser bundle saved at docs/wgblas.browser.js

Documentation · [`9fa49432`](https://github.com/manit2004/wgblas/commit/9fa4943249fc92cf2eccf19fa53a6c1306348423) · 2026-07-03

**Why:** Make the docs' examples runnable in the page: a runner script on the docs site, a browser bundle (built with esbuild) that the pages load, shaders bundled into the library so a browser needs no file access, and gpuName() to show which GPU ran the code.

Areas: `docs` (23), `docs-assets`, `index.d.mts`, `index.mjs`, `package-lock.json`, `package.json`, `scripts`, `src/classes`, and 15 more

<details>
<summary>45 files changed, +1425 −132</summary>

- `docs-assets/runner.js` — added (+140 −0)
- `index.d.mts` — modified (+35 −12)
- `index.mjs` — modified (+1 −1)
- `package-lock.json` — modified (+485 −0)
- `package.json` — modified (+4 −1)
- `scripts/build-browser.mjs` — added (+20 −0)
- `src/classes/GpuVector.d.mts` — modified (+15 −6)
- `src/init.mjs` — modified (+11 −0)
- `src/isamax/isamax.d.mts` — modified (+2 −2)
- `src/random/random.d.mts` — modified (+8 −4)
- `src/sasum/sasum.d.mts` — modified (+2 −2)
- `src/saxpy/saxpy.d.mts` — modified (+2 −2)
- `src/scopy/scopy.d.mts` — modified (+2 −2)
- `src/sdot/sdot.d.mts` — modified (+2 −2)
- `src/shaders/browser-shaders.mjs` — added (+27 −0)
- `src/snrm2/snrm2.d.mts` — modified (+2 −2)
- `src/srot/srot.d.mts` — modified (+2 −2)
- `src/srotm/srotm.d.mts` — modified (+2 −2)
- `src/sscal/sscal.d.mts` — modified (+2 −2)
- `src/sswap/sswap.d.mts` — modified (+2 −2)
- `src/util/pipeline.mjs` — modified (+4 −2)
- `typedoc.json` — modified (+2 −1)
- `docs/` — 23 generated files: 20 modified, 3 added (+653 −85)

</details>

#### regenerate docs with readme links

Documentation · [`3a57d833`](https://github.com/manit2004/wgblas/commit/3a57d8339918886fe2c08cb84ee8e3034f24de8d) · 2026-07-03

**Why:** Rebuild the docs so they pick up the README's new links.

Areas: `docs` (16)

<details>
<summary>16 files changed, +41 −41</summary>

- `docs/` — 16 generated files: 16 modified (+41 −41)

</details>

#### hyperlink of routines added in readme.md for docs page

Documentation · [`93473083`](https://github.com/manit2004/wgblas/commit/934730839c8698b228d0b49cd92828ff396648f8) · 2026-07-03

**Why:** Link each routine in the README to its documentation page.

Areas: `README.md`

<details>
<summary>1 file changed, +10 −10</summary>

- `README.md` — modified (+10 −10)

</details>

#### eslint ignores /docs now

Documentation · [`e03954e7`](https://github.com/manit2004/wgblas/commit/e03954e7548d6e19c8f4849c05a9b293ab7aac9a) · 2026-07-03

**Why:** Stop ESLint checking the generated docs folder.

Areas: `eslint.config.js`

<details>
<summary>1 file changed, +3 −0</summary>

- `eslint.config.js` — modified (+3 −0)

</details>

#### user docs added via typedoc and also d.mts file formats changed

Documentation · [`eab4344e`](https://github.com/manit2004/wgblas/commit/eab4344eb088f6952edb60b524f402c90612532e) · 2026-07-03

**Why:** Generate user documentation from the declaration files with TypeDoc, rewriting the .d.mts doc comments into a consistent format for it.

Areas: `docs` (27), `README.md`, `index.d.mts`, `package-lock.json`, `package.json`, `src/classes`, `src/isamax`, `src/random`, and 10 more

<details>
<summary>44 files changed, +2752 −211</summary>

- `README.md` — modified (+10 −10)
- `index.d.mts` — modified (+40 −3)
- `package-lock.json` — modified (+204 −1)
- `package.json` — modified (+5 −1)
- `src/classes/GpuVector.d.mts` — modified (+27 −2)
- `src/isamax/isamax.d.mts` — modified (+24 −15)
- `src/random/random.d.mts` — modified (+32 −0)
- `src/sasum/sasum.d.mts` — modified (+23 −15)
- `src/saxpy/saxpy.d.mts` — modified (+26 −23)
- `src/scopy/scopy.d.mts` — modified (+25 −21)
- `src/sdot/sdot.d.mts` — modified (+26 −20)
- `src/snrm2/snrm2.d.mts` — modified (+23 −15)
- `src/srot/srot.d.mts` — modified (+29 −24)
- `src/srotm/srotm.d.mts` — modified (+29 −22)
- `src/sscal/sscal.d.mts` — modified (+23 −18)
- `src/sswap/sswap.d.mts` — modified (+25 −21)
- `typedoc.json` — added (+8 −0)
- `docs/` — 27 generated files: 27 added (+2173 −0)

</details>

#### moved lint staged, eslint and prettier to CI and keep make test on pre hooks

Tests · [`ef442932`](https://github.com/manit2004/wgblas/commit/ef4429320ac94d38b49038c96963250bb38fa38e) · 2026-07-03

**Why:** Linting and formatting slowed every commit; move ESLint and Prettier to CI (with lint-staged for staged files) and keep only the tests in the pre-commit hook.

Areas: `.github`, `.husky`, `package-lock.json`, `package.json`

<details>
<summary>4 files changed, +449 −1</summary>

- `.github/workflows/ci.yml` — added (+26 −0)
- `.husky/pre-commit` — modified (+1 −1)
- `package-lock.json` — modified (+418 −0)
- `package.json` — modified (+4 −0)

</details>

#### prettier ran on codebase

Build & CI · [`98703be8`](https://github.com/manit2004/wgblas/commit/98703be877d063bee32b9b1af7be7959a395a498) · 2026-07-03

**Why:** Format the whole codebase with Prettier once, so later diffs show only real changes.

Areas: `benchmarks/results` (10), `examples/sdot` (4), `src/util` (4), `examples/isamax` (3), `examples/sasum` (3), `examples/saxpy` (3), `examples/scopy` (3), `examples/snrm2` (3), and 46 more

<details>
<summary>107 files changed, +211774 −672</summary>

- `README.md` — modified (+8 −7)
- `benchmarks/isamax/benchmark.isamax.js` — modified (+15 −5)
- `benchmarks/sasum/benchmark.sasum.js` — modified (+15 −5)
- `benchmarks/saxpy/benchmark.saxpy.js` — modified (+15 −5)
- `benchmarks/scopy/benchmark.scopy.js` — modified (+15 −5)
- `benchmarks/sdot/benchmark.sdot.js` — modified (+16 −6)
- `benchmarks/snrm2/benchmark.snrm2.js` — modified (+15 −5)
- `benchmarks/srot/benchmark.srot.js` — modified (+15 −5)
- `benchmarks/srotm/benchmark.srotm.js` — modified (+15 −5)
- `benchmarks/sscal/benchmark.sscal.js` — modified (+15 −5)
- `benchmarks/sswap/benchmark.sswap.js` — modified (+15 −5)
- `benchmarks/utils/helpers.mjs` — modified (+23 −8)
- `eslint.config.js` — modified (+6 −1)
- `examples/isamax/gpuvec.isamax.js` — modified (+2 −2)
- `examples/isamax/web/gpuvec.isamax.html` — modified (+4 −2)
- `examples/isamax/web/isamax.html` — modified (+4 −2)
- `examples/sasum/gpuvec.sasum.js` — modified (+2 −2)
- `examples/sasum/web/gpuvec.sasum.html` — modified (+4 −2)
- `examples/sasum/web/sasum.html` — modified (+4 −2)
- `examples/saxpy/gpuvec.saxpy.js` — modified (+3 −3)
- `examples/saxpy/web/gpuvec.saxpy.html` — modified (+4 −2)
- `examples/saxpy/web/saxpy.html` — modified (+4 −2)
- `examples/scopy/gpuvec.scopy.js` — modified (+3 −3)
- `examples/scopy/web/gpuvec.scopy.html` — modified (+4 −2)
- `examples/scopy/web/scopy.html` — modified (+4 −2)
- `examples/sdot/gpuvec.sdot.js` — modified (+4 −4)
- `examples/sdot/sdot.js` — modified (+1 −1)
- `examples/sdot/web/gpuvec.sdot.html` — modified (+5 −3)
- `examples/sdot/web/sdot.html` — modified (+5 −3)
- `examples/snrm2/gpuvec.snrm2.js` — modified (+2 −2)
- `examples/snrm2/web/gpuvec.snrm2.html` — modified (+4 −2)
- `examples/snrm2/web/snrm2.html` — modified (+4 −2)
- `examples/srot/web/gpuvec.srot.html` — modified (+4 −2)
- `examples/srot/web/srot.html` — modified (+4 −2)
- `examples/srotm/web/gpuvec.srotm.html` — modified (+4 −2)
- `examples/srotm/web/srotm.html` — modified (+4 −2)
- `examples/sscal/gpuvec.sscal.js` — modified (+3 −3)
- `examples/sscal/web/gpuvec.sscal.html` — modified (+4 −2)
- `examples/sscal/web/sscal.html` — modified (+4 −2)
- `examples/sswap/gpuvec.sswap.js` — modified (+3 −3)
- `examples/sswap/web/gpuvec.sswap.html` — modified (+4 −2)
- `examples/sswap/web/sswap.html` — modified (+4 −2)
- `index.d.mts` — modified (+4 −1)
- `index.mjs` — modified (+4 −1)
- `jsconfig.json` — modified (+1 −1)
- `src/classes/GpuVector.d.mts` — modified (+25 −25)
- `src/classes/GpuVector.mjs` — modified (+4 −4)
- `src/init.mjs` — modified (+7 −2)
- `src/isamax/isamax.d.mts` — modified (+4 −4)
- `src/isamax/isamax.mjs` — modified (+91 −38)
- `src/random/random.d.mts` — modified (+10 −2)
- `src/sasum/sasum.d.mts` — modified (+4 −4)
- `src/sasum/sasum.mjs` — modified (+84 −46)
- `src/saxpy/saxpy.d.mts` — modified (+4 −4)
- `src/saxpy/saxpy.mjs` — modified (+77 −44)
- `src/scopy/scopy.d.mts` — modified (+4 −4)
- `src/scopy/scopy.mjs` — modified (+76 −43)
- `src/sdot/sdot.d.mts` — modified (+4 −4)
- `src/sdot/sdot.mjs` — modified (+95 −43)
- `src/snrm2/snrm2.d.mts` — modified (+4 −4)
- `src/snrm2/snrm2.mjs` — modified (+76 −38)
- `src/srot/srot.d.mts` — modified (+4 −4)
- `src/srot/srot.mjs` — modified (+81 −48)
- `src/srotm/srotm.d.mts` — modified (+4 −4)
- `src/srotm/srotm.mjs` — modified (+82 −47)
- `src/sscal/sscal.d.mts` — modified (+4 −4)
- `src/sscal/sscal.mjs` — modified (+32 −12)
- `src/sswap/sswap.d.mts` — modified (+4 −4)
- `src/sswap/sswap.mjs` — modified (+49 −16)
- `src/util/benchmark.mjs` — modified (+12 −4)
- `src/util/bindgroup.mjs` — modified (+4 −1)
- `src/util/buffer.mjs` — modified (+14 −4)
- `src/util/pipeline.mjs` — modified (+4 −2)
- `tests/accuracy.json` — modified (+2 −2)
- `tests/helpers/accuracy.js` — modified (+7 −2)
- `tests/helpers/ulp.js` — modified (+2 −2)
- `tests/isamax/fixtures/fixtures.json` — modified (+11107 −1)
- `tests/isamax/test.isamax.js` — modified (+11 −5)
- `tests/sasum/fixtures/fixtures.json` — modified (+11107 −1)
- `tests/sasum/test.sasum.js` — modified (+11 −5)
- `tests/saxpy/fixtures/fixtures.json` — modified (+24515 −1)
- `tests/saxpy/test.saxpy.js` — modified (+11 −7)
- `tests/scopy/fixtures/fixtures.json` — modified (+33482 −1)
- `tests/scopy/test.scopy.js` — modified (+9 −5)
- `tests/sdot/fixtures/fixtures.json` — modified (+22647 −1)
- `tests/sdot/test.sdot.js` — modified (+13 −7)
- `tests/snrm2/fixtures/fixtures.json` — modified (+11107 −1)
- `tests/snrm2/test.snrm2.js` — modified (+11 −5)
- `tests/srot/fixtures/fixtures.json` — modified (+33104 −1)
- `tests/srot/test.srot.js` — modified (+9 −3)
- `tests/srotm/fixtures/fixtures.json` — modified (+809 −1)
- `tests/srotm/test.srotm.js` — modified (+20 −6)
- `tests/sscal/fixtures/fixtures.json` — modified (+17453 −1)
- `tests/sscal/test.sscal.js` — modified (+7 −3)
- `tests/sswap/fixtures/fixtures.json` — modified (+45145 −1)
- `tests/sswap/test.sswap.js` — modified (+9 −5)
- `tsconfig.json` — modified (+1 −1)
- `benchmarks/results/` — 10 generated files: 10 modified (+10 −10)

</details>

#### eslint linter added and added to pre commit hook

Build & CI · [`5dae6170`](https://github.com/manit2004/wgblas/commit/5dae6170718fd687299b4698cbb7992160cf5743) · 2026-07-03

**Why:** Add ESLint and run it in the pre-commit hook too, to catch mistakes the tests don't.

Areas: `.husky`, `eslint.config.js`, `package-lock.json`, `package.json`, `src`

<details>
<summary>5 files changed, +908 −2</summary>

- `.husky/pre-commit` — modified (+1 −1)
- `eslint.config.js` — added (+7 −0)
- `package-lock.json` — modified (+895 −0)
- `package.json` — modified (+4 −0)
- `src/init.mjs` — modified (+1 −1)

</details>

#### husky commit pre-hooks added

Build & CI · [`783de426`](https://github.com/manit2004/wgblas/commit/783de426b569ec8eeceb749708b55b31923b65b4) · 2026-07-03

**Why:** Stop broken code reaching the repository: a husky pre-commit hook that runs the tests (and a check) before every commit.

Areas: `.husky`, `package-lock.json`, `package.json`

<details>
<summary>3 files changed, +22 −0</summary>

- `.husky/pre-commit` — added (+1 −0)
- `package-lock.json` — modified (+17 −0)
- `package.json` — modified (+4 −0)

</details>

#### low power benchmark added both in all benchmark files and makefile inside benchmarks and for intel iris xe bench results recorded (for very small n values where GPU dispatch time is below timestamp resolution. Nothing to fix.)

Fixed · [`d75617ea`](https://github.com/manit2004/wgblas/commit/d75617ea6479287197a9dea4f745ca0357c7b465) · 2026-07-03

**Why:** Let the benchmarks run on the integrated GPU (a low-power argument passed through make), and record the first Intel Iris Xe results; some tiny sizes read zero because the dispatch is below timestamp resolution.

Areas: `benchmarks/results` (10), `benchmarks`, `benchmarks/isamax`, `benchmarks/sasum`, `benchmarks/saxpy`, `benchmarks/scopy`, `benchmarks/sdot`, `benchmarks/snrm2`, and 4 more

<details>
<summary>21 files changed, +642 −12</summary>

- `benchmarks/bench.mk` — modified (+2 −2)
- `benchmarks/isamax/benchmark.isamax.js` — modified (+2 −1)
- `benchmarks/sasum/benchmark.sasum.js` — modified (+2 −1)
- `benchmarks/saxpy/benchmark.saxpy.js` — modified (+2 −1)
- `benchmarks/scopy/benchmark.scopy.js` — modified (+2 −1)
- `benchmarks/sdot/benchmark.sdot.js` — modified (+2 −1)
- `benchmarks/snrm2/benchmark.snrm2.js` — modified (+2 −1)
- `benchmarks/srot/benchmark.srot.js` — modified (+2 −1)
- `benchmarks/srotm/benchmark.srotm.js` — modified (+2 −1)
- `benchmarks/sscal/benchmark.sscal.js` — modified (+2 −1)
- `benchmarks/sswap/benchmark.sswap.js` — modified (+2 −1)
- `benchmarks/results/` — 10 generated files: 10 added (+620 −0)

</details>

#### readme updated to import new device handle

Documentation · [`892806c4`](https://github.com/manit2004/wgblas/commit/892806c4e2065da6660d05789f7872410c71979b) · 2026-07-03

**Why:** Show the device-first signature in the README's examples.

Areas: `README.md`

<details>
<summary>1 file changed, +7 −7</summary>

- `README.md` — modified (+7 −7)

</details>

#### bench updated to import device handle

Benchmarks · [`67c1cfca`](https://github.com/manit2004/wgblas/commit/67c1cfca61868d10d1748fa1079a3f13bd1e302a) · 2026-07-03

**Why:** Pass the device in every benchmark too.

Areas: `benchmarks/isamax`, `benchmarks/sasum`, `benchmarks/saxpy`, `benchmarks/scopy`, `benchmarks/sdot`, `benchmarks/snrm2`, `benchmarks/srot`, `benchmarks/srotm`, and 2 more

<details>
<summary>10 files changed, +30 −30</summary>

- `benchmarks/isamax/benchmark.isamax.js` — modified (+3 −3)
- `benchmarks/sasum/benchmark.sasum.js` — modified (+3 −3)
- `benchmarks/saxpy/benchmark.saxpy.js` — modified (+3 −3)
- `benchmarks/scopy/benchmark.scopy.js` — modified (+3 −3)
- `benchmarks/sdot/benchmark.sdot.js` — modified (+3 −3)
- `benchmarks/snrm2/benchmark.snrm2.js` — modified (+3 −3)
- `benchmarks/srot/benchmark.srot.js` — modified (+3 −3)
- `benchmarks/srotm/benchmark.srotm.js` — modified (+3 −3)
- `benchmarks/sscal/benchmark.sscal.js` — modified (+3 −3)
- `benchmarks/sswap/benchmark.sswap.js` — modified (+3 −3)

</details>

#### device handle added in tests as well

Tests · [`1f2010ed`](https://github.com/manit2004/wgblas/commit/1f2010ed290c59c6669b8ef885946471cea3b1ff) · 2026-07-03

**Why:** Pass the device in every test too.

Areas: `tests/isamax`, `tests/sasum`, `tests/saxpy`, `tests/scopy`, `tests/sdot`, `tests/snrm2`, `tests/srot`, `tests/srotm`, and 2 more

<details>
<summary>10 files changed, +30 −20</summary>

- `tests/isamax/test.isamax.js` — modified (+3 −2)
- `tests/sasum/test.sasum.js` — modified (+3 −2)
- `tests/saxpy/test.saxpy.js` — modified (+3 −2)
- `tests/scopy/test.scopy.js` — modified (+3 −2)
- `tests/sdot/test.sdot.js` — modified (+3 −2)
- `tests/snrm2/test.snrm2.js` — modified (+3 −2)
- `tests/srot/test.srot.js` — modified (+3 −2)
- `tests/srotm/test.srotm.js` — modified (+3 −2)
- `tests/sscal/test.sscal.js` — modified (+3 −2)
- `tests/sswap/test.sswap.js` — modified (+3 −2)

</details>

#### examples updated with device handle

Changed · [`ed4d571f`](https://github.com/manit2004/wgblas/commit/ed4d571f9fb71c9671cba21a8d679f46a4522505) · 2026-07-03

**Why:** Update every example for the new signature: keep init()'s device and pass it to each call.

Areas: `examples/isamax` (2), `examples/sasum` (2), `examples/saxpy` (2), `examples/scopy` (2), `examples/sdot` (2), `examples/snrm2` (2), `examples/srot` (2), `examples/srotm` (2), and 2 more

<details>
<summary>20 files changed, +50 −50</summary>

- `examples/isamax/gpuvec.isamax.js` — modified (+3 −3)
- `examples/isamax/isamax.js` — modified (+2 −2)
- `examples/sasum/gpuvec.sasum.js` — modified (+3 −3)
- `examples/sasum/sasum.js` — modified (+2 −2)
- `examples/saxpy/gpuvec.saxpy.js` — modified (+3 −3)
- `examples/saxpy/saxpy.js` — modified (+2 −2)
- `examples/scopy/gpuvec.scopy.js` — modified (+3 −3)
- `examples/scopy/scopy.js` — modified (+2 −2)
- `examples/sdot/gpuvec.sdot.js` — modified (+3 −3)
- `examples/sdot/sdot.js` — modified (+2 −2)
- `examples/snrm2/gpuvec.snrm2.js` — modified (+3 −3)
- `examples/snrm2/snrm2.js` — modified (+2 −2)
- `examples/srot/gpuvec.srot.js` — modified (+3 −3)
- `examples/srot/srot.js` — modified (+2 −2)
- `examples/srotm/gpuvec.srotm.js` — modified (+3 −3)
- `examples/srotm/srotm.js` — modified (+2 −2)
- `examples/sscal/gpuvec.sscal.js` — modified (+3 −3)
- `examples/sscal/sscal.js` — modified (+2 −2)
- `examples/sswap/gpuvec.sswap.js` — modified (+3 −3)
- `examples/sswap/sswap.js` — modified (+2 −2)

</details>

#### old pipeline imports fixed in routines

Fixed · [`4f91af93`](https://github.com/manit2004/wgblas/commit/4f91af93fc157b58f88078caf6d49ea55ab38893) · 2026-07-03

**Why:** Move every other routine to the per-device getPipeline, replacing the module-level pipeline caches that onCleanup used to reset.

Areas: `src/isamax`, `src/sasum`, `src/saxpy`, `src/scopy`, `src/sdot`, `src/snrm2`, `src/srot`, `src/srotm`, and 1 more

<details>
<summary>9 files changed, +57 −93</summary>

- `src/isamax/isamax.mjs` — modified (+8 −12)
- `src/sasum/sasum.mjs` — modified (+8 −12)
- `src/saxpy/saxpy.mjs` — modified (+5 −9)
- `src/scopy/scopy.mjs` — modified (+5 −9)
- `src/sdot/sdot.mjs` — modified (+8 −12)
- `src/snrm2/snrm2.mjs` — modified (+8 −12)
- `src/srot/srot.mjs` — modified (+5 −9)
- `src/srotm/srotm.mjs` — modified (+5 −9)
- `src/sswap/sswap.mjs` — modified (+5 −9)

</details>

#### gpudevice passed to routines for granular control

Changed · [`f806b18a`](https://github.com/manit2004/wgblas/commit/f806b18a0dae80fd73165a13aa05e7f3cdd50dbb) · 2026-07-03

**Why:** Pass the GPUDevice into each routine instead of reading a global, so callers control which device runs the work and several devices can coexist; pipelines are cached per device (getPipeline), and init() returns the device. sscal first.

Areas: `src`, `src/sscal`, `src/util`

<details>
<summary>3 files changed, +20 −11</summary>

- `src/init.mjs` — modified (+2 −2)
- `src/sscal/sscal.mjs` — modified (+5 −9)
- `src/util/pipeline.mjs` — modified (+13 −0)

</details>

#### makefiles made modular

Changed · [`10900fec`](https://github.com/manit2004/wgblas/commit/10900fecf415907a2e81e0a8a1ef9823180fd606) · 2026-07-02

**Why:** The Makefile had grown long; split tests, benchmarks and examples into their own included .mk files.

Areas: `Makefile`, `benchmarks`, `examples`, `tests`

<details>
<summary>4 files changed, +62 −59</summary>

- `Makefile` — modified (+15 −59)
- `benchmarks/bench.mk` — added (+15 −0)
- `examples/examples.mk` — added (+19 −0)
- `tests/tests.mk` — added (+13 −0)

</details>

#### all blas routine d.ts renamed to d.mts for consistency similarly index.d.mts file imports inside updated to mjs jsconfig.json extends tsconfig.json added dev dependencies in package.json and package.lock and also updated d.mts imports in package.json files

Build & CI · [`4211ed1c`](https://github.com/manit2004/wgblas/commit/4211ed1c9e287aef5b17c9e0aa881792f53e5978) · 2026-07-02

**Why:** Node treats .d.ts next to .mjs as CommonJS-flavoured; rename every declaration to .d.mts to match the ES modules, have jsconfig extend tsconfig instead of repeating it, and fix every path that referenced the old names.

Areas: `index.d.mts`, `jsconfig.json`, `package-lock.json`, `package.json`, `src/classes`, `src/isamax`, `src/random`, `src/sasum`, and 9 more

<details>
<summary>17 files changed, +72 −67</summary>

- `index.d.mts` — renamed from `index.d.ts` (+12 −12)
- `jsconfig.json` — modified (+3 −18)
- `package-lock.json` — modified (+15 −0)
- `package.json` — modified (+15 −14)
- `src/classes/GpuVector.d.mts` — renamed from `src/classes/GpuVector.d.ts` (+0 −0)
- `src/isamax/isamax.d.mts` — renamed from `src/isamax/isamax.d.ts` (+1 −1)
- `src/random/random.d.mts` — renamed from `src/random/random.d.ts` (+0 −0)
- `src/sasum/sasum.d.mts` — renamed from `src/sasum/sasum.d.ts` (+1 −1)
- `src/saxpy/saxpy.d.mts` — renamed from `src/saxpy/saxpy.d.ts` (+1 −1)
- `src/scopy/scopy.d.mts` — renamed from `src/scopy/scopy.d.ts` (+1 −1)
- `src/sdot/sdot.d.mts` — renamed from `src/sdot/sdot.d.ts` (+1 −1)
- `src/snrm2/snrm2.d.mts` — renamed from `src/snrm2/snrm2.d.ts` (+1 −1)
- `src/srot/srot.d.mts` — renamed from `src/srot/srot.d.ts` (+1 −1)
- `src/srotm/srotm.d.mts` — renamed from `src/srotm/srotm.d.ts` (+1 −1)
- `src/sscal/sscal.d.mts` — renamed from `src/sscal/sscal.d.ts` (+1 −1)
- `src/sswap/sswap.d.mts` — renamed from `src/sswap/sswap.d.ts` (+1 −1)
- `tsconfig.json` — modified (+17 −13)

</details>

#### changed random imports in benchmarks also added make protect-results to prevent dirtying bench results on rerunning (in future move to setup script)

Benchmarks · [`acf4d866`](https://github.com/manit2004/wgblas/commit/acf4d866e2a514f356a32429cd709dc3304db14a) · 2026-07-02

**Why:** Point the benchmarks at wgblas/random too, and add make protect-results so re-running benchmarks doesn't leave the committed results showing as modified.

Areas: `Makefile`, `benchmarks/isamax`, `benchmarks/sasum`, `benchmarks/saxpy`, `benchmarks/scopy`, `benchmarks/sdot`, `benchmarks/snrm2`, `benchmarks/srot`, and 3 more

<details>
<summary>11 files changed, +19 −11</summary>

- `Makefile` — modified (+9 −1)
- `benchmarks/isamax/benchmark.isamax.js` — modified (+1 −1)
- `benchmarks/sasum/benchmark.sasum.js` — modified (+1 −1)
- `benchmarks/saxpy/benchmark.saxpy.js` — modified (+1 −1)
- `benchmarks/scopy/benchmark.scopy.js` — modified (+1 −1)
- `benchmarks/sdot/benchmark.sdot.js` — modified (+1 −1)
- `benchmarks/snrm2/benchmark.snrm2.js` — modified (+1 −1)
- `benchmarks/srot/benchmark.srot.js` — modified (+1 −1)
- `benchmarks/srotm/benchmark.srotm.js` — modified (+1 −1)
- `benchmarks/sscal/benchmark.sscal.js` — modified (+1 −1)
- `benchmarks/sswap/benchmark.sswap.js` — modified (+1 −1)

</details>

#### example import updated for random

Changed · [`19e7a973`](https://github.com/manit2004/wgblas/commit/19e7a973b63340e6a3daf33041f91dc5c3e276d6) · 2026-07-02

**Why:** Point the examples at the new wgblas/random path, and add a make target that runs every GpuVector example.

Areas: `examples/isamax` (2), `examples/sasum` (2), `examples/saxpy` (2), `examples/scopy` (2), `examples/sdot` (2), `examples/snrm2` (2), `examples/srot` (2), `examples/srotm` (2), and 3 more

<details>
<summary>21 files changed, +25 −21</summary>

- `Makefile` — modified (+5 −1)
- `examples/isamax/gpuvec.isamax.js` — modified (+1 −1)
- `examples/isamax/isamax.js` — modified (+1 −1)
- `examples/sasum/gpuvec.sasum.js` — modified (+1 −1)
- `examples/sasum/sasum.js` — modified (+1 −1)
- `examples/saxpy/gpuvec.saxpy.js` — modified (+1 −1)
- `examples/saxpy/saxpy.js` — modified (+1 −1)
- `examples/scopy/gpuvec.scopy.js` — modified (+1 −1)
- `examples/scopy/scopy.js` — modified (+1 −1)
- `examples/sdot/gpuvec.sdot.js` — modified (+1 −1)
- `examples/sdot/sdot.js` — modified (+1 −1)
- `examples/snrm2/gpuvec.snrm2.js` — modified (+1 −1)
- `examples/snrm2/snrm2.js` — modified (+1 −1)
- `examples/srot/gpuvec.srot.js` — modified (+1 −1)
- `examples/srot/srot.js` — modified (+1 −1)
- `examples/srotm/gpuvec.srotm.js` — modified (+1 −1)
- `examples/srotm/srotm.js` — modified (+1 −1)
- `examples/sscal/gpuvec.sscal.js` — modified (+1 −1)
- `examples/sscal/sscal.js` — modified (+1 −1)
- `examples/sswap/gpuvec.sswap.js` — modified (+1 −1)
- `examples/sswap/sswap.js` — modified (+1 −1)

</details>

#### added random from /util to user space and updated imports

Added · [`08ddef4c`](https://github.com/manit2004/wgblas/commit/08ddef4c11c0fca65a258602e486f2edac5c83cf) · 2026-07-02

**Why:** The random-array helpers were only reachable as an internal util path; give them a public home (wgblas/random) with types, since examples and users need them.

Areas: `src/random` (2), `index.d.ts`, `index.mjs`, `jsconfig.json`, `package.json`, `tsconfig.json`

<details>
<summary>7 files changed, +45 −10</summary>

- `index.d.ts` — modified (+2 −1)
- `index.mjs` — modified (+1 −0)
- `jsconfig.json` — modified (+3 −2)
- `package.json` — modified (+8 −5)
- `src/random/random.d.ts` — added (+17 −0)
- `src/random/random.mjs` — added (+11 −0)
- `tsconfig.json` — modified (+3 −2)

</details>

#### readme updated with srot and srotm

Documentation · [`70356968`](https://github.com/manit2004/wgblas/commit/7035696826088109c7705089bdb446b20b7dd0e3) · 2026-06-28

**Why:** List srot and srotm in the README.

Areas: `README.md`

<details>
<summary>1 file changed, +2 −0</summary>

- `README.md` — modified (+2 −0)

</details>

#### wgblas and cuda benchmarks added for srot and srotm and benchmark results saved for gtx 1650

Benchmarks · [`953ed831`](https://github.com/manit2004/wgblas/commit/953ed831021100ca15d9a80023177e5c3a35a602) · 2026-06-28

**Why:** Benchmark srot and srotm against cuBLAS and save the GTX 1650 results.

Areas: `benchmarks/results` (4), `benchmarks/srot` (3), `benchmarks/srotm` (3)

<details>
<summary>10 files changed, +441 −0</summary>

- `benchmarks/srot/benchmark.srot.js` — added (+50 −0)
- `benchmarks/srot/cuda/Makefile` — added (+11 −0)
- `benchmarks/srot/cuda/benchmark.c` — added (+84 −0)
- `benchmarks/srotm/benchmark.srotm.js` — added (+49 −0)
- `benchmarks/srotm/cuda/Makefile` — added (+11 −0)
- `benchmarks/srotm/cuda/benchmark.c` — added (+84 −0)
- `benchmarks/results/` — 4 generated files: 4 added (+152 −0)

</details>

#### tests added for srot and srotm and generated fixtures had to add guard in srotm to prevent catastrophic cancellation

Tests · [`8ffbe452`](https://github.com/manit2004/wgblas/commit/8ffbe452f1b061fe05aa0f254602e45f8d1f46b2) · 2026-06-28

**Why:** Test srot and srotm against SciPy; srotm's fixture generator needed a guard because random rotation parameters can cancel catastrophically and make the reference itself inaccurate.

Areas: `tests/srot` (3), `tests/srotm` (3), `tests`

<details>
<summary>7 files changed, +162 −1</summary>

- `tests/accuracy.json` — modified (+3 −1)
- `tests/srot/fixtures/fixtures.json` — added (+1 −0)
- `tests/srot/fixtures/fixtures.py` — added (+35 −0)
- `tests/srot/test.srot.js` — added (+29 −0)
- `tests/srotm/fixtures/fixtures.json` — added (+1 −0)
- `tests/srotm/fixtures/fixtures.py` — added (+63 −0)
- `tests/srotm/test.srotm.js` — added (+30 −0)

</details>

#### exmaples added for srot and srotm

Added · [`3d621354`](https://github.com/manit2004/wgblas/commit/3d621354bf5f64afc182ef33175d101cce8535cb) · 2026-06-28

**Why:** Add srot's and srotm's examples, GPU-resident and plain, for node and the browser.

Areas: `examples/srot` (4), `examples/srotm` (4)

<details>
<summary>8 files changed, +146 −0</summary>

- `examples/srot/gpuvec.srot.js` — added (+33 −0)
- `examples/srot/srot.js` — added (+24 −0)
- `examples/srot/web/gpuvec.srot.html` — added (+8 −0)
- `examples/srot/web/srot.html` — added (+8 −0)
- `examples/srotm/gpuvec.srotm.js` — added (+33 −0)
- `examples/srotm/srotm.js` — added (+24 −0)
- `examples/srotm/web/gpuvec.srotm.html` — added (+8 −0)
- `examples/srotm/web/srotm.html` — added (+8 −0)

</details>

#### shader dead if case removed and both x and y vector on gpu true checked

Changed · [`21eb91a1`](https://github.com/manit2004/wgblas/commit/21eb91a1629bf7c5d513cc043922c24a831dedf3) · 2026-06-26

**Why:** srotm's flag -2 (identity) is now handled in JavaScript before any dispatch, so its branch in the shader was dead; and the GPU path needs both x and y GPU-resident, not just x.

Areas: `src/shaders`, `src/srot`, `src/srotm`

<details>
<summary>3 files changed, +4 −6</summary>

- `src/shaders/srotm.wgsl` — modified (+2 −4)
- `src/srot/srot.mjs` — modified (+1 −1)
- `src/srotm/srotm.mjs` — modified (+1 −1)

</details>

#### srot and srotm shaders added srot and srtom core js and d.ts added imports added in package.json, jsconfig.json, index.d.ts, index.mjs and tsconfig.json

Build & CI · [`82065b0d`](https://github.com/manit2004/wgblas/commit/82065b0d40c13632fa574052b5b7c5843ab7a3a0) · 2026-06-26

**Why:** Add the plane rotations srot and srotm, with shaders and types, completing more of Level 1; also export the reductions from index.mjs, which had been missing.

Areas: `src/shaders` (2), `src/srot` (2), `src/srotm` (2), `index.d.ts`, `index.mjs`, `jsconfig.json`, `package.json`, `tsconfig.json`

<details>
<summary>11 files changed, +327 −0</summary>

- `index.d.ts` — modified (+2 −0)
- `index.mjs` — modified (+5 −0)
- `jsconfig.json` — modified (+2 −0)
- `package.json` — modified (+8 −0)
- `src/shaders/srot.wgsl` — added (+29 −0)
- `src/shaders/srotm.wgsl` — added (+52 −0)
- `src/srot/srot.d.ts` — added (+54 −0)
- `src/srot/srot.mjs` — added (+62 −0)
- `src/srotm/srotm.d.ts` — added (+50 −0)
- `src/srotm/srotm.mjs` — added (+61 −0)
- `tsconfig.json` — modified (+2 −0)

</details>

#### isamax checkbox added for isamax

Added · [`d1f50354`](https://github.com/manit2004/wgblas/commit/d1f5035488bc9bccadb9bbbe978296e77d92f982) · 2026-06-25

**Why:** List isamax in the README.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

#### benchmarks added for isamax both in wgblas and cuda bench results saved for isamax in nvidia gtx 1650

Benchmarks · [`1af1f755`](https://github.com/manit2004/wgblas/commit/1af1f755fa6260d6a780f511d35e7cd946757da9) · 2026-06-25

**Why:** Benchmark isamax against cuBLAS and save the GTX 1650 results.

Areas: `benchmarks/isamax` (3), `benchmarks/results` (2)

<details>
<summary>5 files changed, +205 −0</summary>

- `benchmarks/isamax/benchmark.isamax.js` — added (+44 −0)
- `benchmarks/isamax/cuda/Makefile` — added (+11 −0)
- `benchmarks/isamax/cuda/benchmark.c` — added (+74 −0)
- `benchmarks/results/` — 2 generated files: 2 added (+76 −0)

</details>

#### added tests and fixtures for isamaxa; passed tests

Tests · [`043774cf`](https://github.com/manit2004/wgblas/commit/043774cf5526a848e3e0894dd0a9e8b65dcad104) · 2026-06-25

**Why:** Test isamax against SciPy fixtures.

Areas: `tests/isamax` (3)

<details>
<summary>3 files changed, +51 −0</summary>

- `tests/isamax/fixtures/fixtures.json` — added (+1 −0)
- `tests/isamax/fixtures/fixtures.py` — added (+24 −0)
- `tests/isamax/test.isamax.js` — added (+26 −0)

</details>

#### examples added for isamax, both web and node in gpuvec and direct cpu result

Added · [`fe154a00`](https://github.com/manit2004/wgblas/commit/fe154a00985e3e2eec6fac4d2be43643d228f40b) · 2026-06-25

**Why:** Add isamax's examples, GPU-resident and plain, for node and the browser.

Areas: `examples/isamax` (4)

<details>
<summary>4 files changed, +53 −0</summary>

- `examples/isamax/gpuvec.isamax.js` — added (+23 −0)
- `examples/isamax/isamax.js` — added (+14 −0)
- `examples/isamax/web/gpuvec.isamax.html` — added (+8 −0)
- `examples/isamax/web/isamax.html` — added (+8 −0)

</details>

#### isamax shader added and argmax helper shader added isamax core js and d.ts added added imports to jsconfig, tsconfig, package.json, index.d.ts

Build & CI · [`f45377f3`](https://github.com/manit2004/wgblas/commit/f45377f3cd3ed01714ea298855180ce3219e4818) · 2026-06-25

**Why:** Add isamax (index of the largest |x[i]|), with an argmax reduction shader that breaks ties toward the lower index as CBLAS does, and expose it everywhere the routines are listed.

Areas: `src/isamax` (2), `src/shaders` (2), `index.d.ts`, `jsconfig.json`, `package.json`, `tsconfig.json`

<details>
<summary>8 files changed, +212 −1</summary>

- `index.d.ts` — modified (+3 −0)
- `jsconfig.json` — modified (+2 −1)
- `package.json` — modified (+4 −0)
- `src/isamax/isamax.d.ts` — added (+34 −0)
- `src/isamax/isamax.mjs` — added (+64 −0)
- `src/shaders/isamax.wgsl` — added (+59 −0)
- `src/shaders/reduction/argmax.wgsl` — added (+43 −0)
- `tsconfig.json` — modified (+3 −0)

</details>

#### added checkboxes for sasum and snrm2

Added · [`333ba10e`](https://github.com/manit2004/wgblas/commit/333ba10e599d88cfcb0392775315ccc70f7e2408) · 2026-06-24

**Why:** List sasum and snrm2 in the README.

Areas: `README.md`

<details>
<summary>1 file changed, +2 −0</summary>

- `README.md` — modified (+2 −0)

</details>

#### remove ts compiler options as of now

Changed · [`9bf84ac7`](https://github.com/manit2004/wgblas/commit/9bf84ac77540d03b3921cc0f5514b1f8633f738e) · 2026-06-24

**Why:** Strip compiler options tsconfig.json didn't need yet, leaving only the path mappings.

Areas: `tsconfig.json`

<details>
<summary>1 file changed, +1 −7</summary>

- `tsconfig.json` — modified (+1 −7)

</details>

#### added gpuvector types in tsconfig.json

Added · [`43f9727b`](https://github.com/manit2004/wgblas/commit/43f9727bc07ed5085e8b5f3b78c86369bf14585c) · 2026-06-24

**Why:** Map the GpuVector subpath in tsconfig.json so its types resolve like the routines'.

Areas: `tsconfig.json`

<details>
<summary>1 file changed, +2 −2</summary>

- `tsconfig.json` — modified (+2 −2)

</details>

#### smoke test removed from tsconfig.json

Tests · [`687787ff`](https://github.com/manit2004/wgblas/commit/687787ff9b13a5c63ba1de8b4d9170dc665c79dd) · 2026-06-24

**Why:** Stop tsconfig.json pointing at the removed smoke-test file.

Areas: `tsconfig.json`

<details>
<summary>1 file changed, +1 −1</summary>

- `tsconfig.json` — modified (+1 −1)

</details>

#### smoke.ts removed; will setup modular type tests later

Tests · [`85395e70`](https://github.com/manit2004/wgblas/commit/85395e706b8354e1f53016a68a9549c43ca1666b) · 2026-06-24

**Why:** The single smoke-test file was a stopgap; remove it until type tests can be set up per module.

Areas: `types`

<details>
<summary>1 file changed, +0 −12</summary>

- `types/smoke.ts` — deleted (+0 −12)

</details>

#### package.json and package.lock.json dependencies removed

Build & CI · [`e976bd21`](https://github.com/manit2004/wgblas/commit/e976bd2127aa28b7bccaf3d473009407d107bd27) · 2026-06-24

**Why:** Drop the TypeScript devDependency added for the smoke test, which was being reworked.

Areas: `package-lock.json`, `package.json`

<details>
<summary>2 files changed, +0 −16</summary>

- `package-lock.json` — modified (+0 −15)
- `package.json` — modified (+0 −1)

</details>

#### added semicolon at the end of L6 in index.d.ts

Added · [`cf08750f`](https://github.com/manit2004/wgblas/commit/cf08750f1fea3b35282c5c58344feac692fb9985) · 2026-06-24

**Why:** Add the missing semicolon after the GpuVector export in index.d.ts.

Areas: `index.d.ts`

<details>
<summary>1 file changed, +1 −1</summary>

- `index.d.ts` — modified (+1 −1)

</details>

#### _buf added as an internal field and also added TODO for future float64 support

Added · [`1c94c57c`](https://github.com/manit2004/wgblas/commit/1c94c57cf15b3d372396effa1233920f07967155) · 2026-06-24

**Why:** Declare GpuVector's internal buffer field and note where its types must widen once Float64 support arrives.

Areas: `src/classes`

<details>
<summary>1 file changed, +5 −0</summary>

- `src/classes/GpuVector.d.ts` — modified (+5 −0)

</details>

#### Added TypeScript support to catch import/pacakge errors with smoke test example

Tests · [`4c7dfab7`](https://github.com/manit2004/wgblas/commit/4c7dfab77d067232f22f52a4d39d03c0dd2a2add) · 2026-06-24

**Why:** Type errors in the declarations only showed up in users' projects; a TypeScript config and a smoke-test file importing every export catch them in the repo.

Areas: `package-lock.json`, `package.json`, `tsconfig.json`, `types`

<details>
<summary>4 files changed, +47 −0</summary>

- `package-lock.json` — modified (+15 −0)
- `package.json` — modified (+1 −0)
- `tsconfig.json` — added (+19 −0)
- `types/smoke.ts` — added (+12 −0)

</details>

#### ULP threshold loading from accuracy.json in test files

Tests · [`e58adebe`](https://github.com/manit2004/wgblas/commit/e58adebedb659362c70d1af90d08d3ae86707898) · 2026-06-23

**Why:** ULP limits were copied into each test file; load them from tests/accuracy.json so there is one place to change them.

Areas: `tests/helpers`, `tests/sasum`, `tests/saxpy`, `tests/scopy`, `tests/sdot`, `tests/snrm2`, `tests/sscal`, `tests/sswap`

<details>
<summary>8 files changed, +31 −12</summary>

- `tests/helpers/accuracy.js` — added (+11 −0)
- `tests/sasum/test.sasum.js` — modified (+2 −2)
- `tests/saxpy/test.saxpy.js` — modified (+3 −1)
- `tests/scopy/test.scopy.js` — modified (+3 −1)
- `tests/sdot/test.sdot.js` — modified (+2 −2)
- `tests/snrm2/test.snrm2.js` — modified (+2 −2)
- `tests/sscal/test.sscal.js` — modified (+4 −2)
- `tests/sswap/test.sswap.js` — modified (+4 −2)

</details>

#### added benchmarks for snrm2 and sasum both in wgblas & cuda saved the bench results on my gpu

Benchmarks · [`f3a52d46`](https://github.com/manit2004/wgblas/commit/f3a52d46f006550865dde464bc18401510e6f186) · 2026-06-23

**Why:** Benchmark snrm2 and sasum against cuBLAS and save the GTX 1650 results.

Areas: `benchmarks/results` (4), `benchmarks/sasum` (3), `benchmarks/snrm2` (3)

<details>
<summary>10 files changed, +410 −0</summary>

- `benchmarks/sasum/benchmark.sasum.js` — added (+44 −0)
- `benchmarks/sasum/cuda/Makefile` — added (+11 −0)
- `benchmarks/sasum/cuda/benchmark.c` — added (+74 −0)
- `benchmarks/snrm2/benchmark.snrm2.js` — added (+44 −0)
- `benchmarks/snrm2/cuda/Makefile` — added (+11 −0)
- `benchmarks/snrm2/cuda/benchmark.c` — added (+74 −0)
- `benchmarks/results/` — 4 generated files: 4 added (+152 −0)

</details>

#### added tests for snrm2 and sasum; generated fixtures and passed all the tests added ULP thresholds to accuracy.json

Tests · [`7c864aad`](https://github.com/manit2004/wgblas/commit/7c864aada6b5883aae2ed81ac72b69b5854ea59c) · 2026-06-23

**Why:** Test snrm2 and sasum against SciPy fixtures and record their ULP limits.

Areas: `tests/sasum` (3), `tests/snrm2` (3), `tests`

<details>
<summary>7 files changed, +113 −1</summary>

- `tests/accuracy.json` — modified (+3 −1)
- `tests/sasum/fixtures/fixtures.json` — added (+1 −0)
- `tests/sasum/fixtures/fixtures.py` — added (+24 −0)
- `tests/sasum/test.sasum.js` — added (+30 −0)
- `tests/snrm2/fixtures/fixtures.json` — added (+1 −0)
- `tests/snrm2/fixtures/fixtures.py` — added (+24 −0)
- `tests/snrm2/test.snrm2.js` — added (+30 −0)

</details>

#### typo in package.json fixed for snmr2 reduntant abssum and sqsum removed fixed the pipeline_reduce import in snrm2 and sasum; added sum.wgsl examples added for snrm2 both node and web

Fixed · [`5fa3e338`](https://github.com/manit2004/wgblas/commit/5fa3e33856826664492ea975949736d0e6f51952) · 2026-06-23

**Why:** Fix the snrm2 export typo and a wrong reduction-pipeline import, drop the abssum/sqsum reduction shaders the generic sum shader made redundant, and add snrm2's examples.

Areas: `examples/snrm2` (4), `src/shaders` (2), `package.json`, `src/sasum`, `src/snrm2`

<details>
<summary>9 files changed, +57 −57</summary>

- `examples/snrm2/gpuvec.snrm2.js` — added (+23 −0)
- `examples/snrm2/snrm2.js` — added (+13 −0)
- `examples/snrm2/web/gpuvec.snrm2.html` — added (+8 −0)
- `examples/snrm2/web/snrm2.html` — added (+8 −0)
- `package.json` — modified (+3 −3)
- `src/sasum/sasum.mjs` — modified (+1 −1)
- `src/shaders/reduction/abssum.wgsl` — deleted (+0 −26)
- `src/shaders/reduction/sqsum.wgsl` — deleted (+0 −26)
- `src/snrm2/snrm2.mjs` — modified (+1 −1)

</details>

#### added examples for sasum and updated sasum import in package.json

Build & CI · [`eff5ea35`](https://github.com/manit2004/wgblas/commit/eff5ea35cc75c74dd8eb43e3f247f9cacff68f32) · 2026-06-23

**Why:** Add sasum's examples and expose it in the package exports.

Areas: `examples/sasum` (4), `package.json`

<details>
<summary>5 files changed, +60 −0</summary>

- `examples/sasum/gpuvec.sasum.js` — added (+23 −0)
- `examples/sasum/sasum.js` — added (+13 −0)
- `examples/sasum/web/gpuvec.sasum.html` — added (+8 −0)
- `examples/sasum/web/sasum.html` — added (+8 −0)
- `package.json` — modified (+8 −0)

</details>

#### src and shaders added for snmr2 and sasum type declaration added and added jsconfig.json

Added · [`29b8d52d`](https://github.com/manit2004/wgblas/commit/29b8d52d2b482e4dc565dca016954e7a0ddee257) · 2026-06-22

**Why:** Add snrm2 and sasum, two more reductions, with their shaders and types.

Areas: `src/shaders` (4), `src/sasum` (2), `src/snrm2` (2), `jsconfig.json`

<details>
<summary>9 files changed, +321 −0</summary>

- `jsconfig.json` — modified (+2 −0)
- `src/sasum/sasum.d.ts` — added (+33 −0)
- `src/sasum/sasum.mjs` — added (+62 −0)
- `src/shaders/reduction/abssum.wgsl` — added (+26 −0)
- `src/shaders/reduction/sqsum.wgsl` — added (+26 −0)
- `src/shaders/sasum.wgsl` — added (+37 −0)
- `src/shaders/snrm2.wgsl` — added (+38 −0)
- `src/snrm2/snrm2.d.ts` — added (+33 −0)
- `src/snrm2/snrm2.mjs` — added (+64 −0)

</details>

#### added gpuvec examples for sswap and sscal, both web and node moved html examples to example/{routine_name}/web added accuracy.json to tests to record max ulp updated makefile for modified example html paths

Tests · [`053f448b`](https://github.com/manit2004/wgblas/commit/053f448bcd75983ab61b68f29a3103bf737a0163) · 2026-06-21

**Why:** Complete the GPU-resident examples (sswap, sscal), move browser pages into examples/<routine>/web to keep each routine's folder tidy, and record each routine's measured ULP error in tests/accuracy.json.

Areas: `examples/sscal` (3), `examples/sswap` (3), `examples/saxpy` (2), `examples/scopy` (2), `examples/sdot` (2), `Makefile`, `tests`

<details>
<summary>14 files changed, +93 −10</summary>

- `Makefile` — modified (+2 −2)
- `examples/saxpy/web/gpuvec.saxpy.html` — renamed from `examples/saxpy/gpuvec.saxpy.html` (+1 −1)
- `examples/saxpy/web/saxpy.html` — renamed from `examples/saxpy/saxpy.html` (+1 −1)
- `examples/scopy/web/gpuvec.scopy.html` — renamed from `examples/scopy/gpuvec.scopy.html` (+1 −1)
- `examples/scopy/web/scopy.html` — renamed from `examples/scopy/scopy.html` (+1 −1)
- `examples/sdot/web/gpuvec.sdot.html` — renamed from `examples/sdot/gpuvec.sdot.html` (+1 −1)
- `examples/sdot/web/sdot.html` — renamed from `examples/sdot/sdot.html` (+1 −1)
- `examples/sscal/gpuvec.sscal.js` — added (+28 −0)
- `examples/sscal/web/gpuvec.sscal.html` — added (+8 −0)
- `examples/sscal/web/sscal.html` — renamed from `examples/sscal/sscal.html` (+1 −1)
- `examples/sswap/gpuvec.sswap.js` — added (+31 −0)
- `examples/sswap/web/gpuvec.sswap.html` — added (+8 −0)
- `examples/sswap/web/sswap.html` — renamed from `examples/sswap/sswap.html` (+1 −1)
- `tests/accuracy.json` — added (+8 −0)

</details>

#### fix: update index.d.ts to export all public functions, GpuVector types added

Fixed · [`a86a6128`](https://github.com/manit2004/wgblas/commit/a86a6128b7b0a9ed33a4d3dc04d852e3db9ad420) · 2026-06-21

**Why:** index.d.ts only exported sscal; export every public routine and add GpuVector's types so TypeScript users could import all of them.

Areas: `index.d.ts`, `package.json`, `src/classes`

<details>
<summary>3 files changed, +40 −2</summary>

- `index.d.ts` — modified (+6 −1)
- `package.json` — modified (+4 −1)
- `src/classes/GpuVector.d.ts` — added (+30 −0)

</details>

#### changed makefile to do make clean for cuda bench added getadapter in init.mjs added helpers in benchmarks in both c and js for getting device names and saving results to json modified the benchmark to use GpuVector to increase the speed for running benchmarks generated the benchmark results on my pc with gtx 1650

Benchmarks · [`b1216c80`](https://github.com/manit2004/wgblas/commit/b1216c80b10447b46ab3cb4eb50db24571425db1) · 2026-06-21

**Why:** Make benchmark results reproducible and comparable: name the GPU in each run, save results as JSON per device, run on GPU-resident data to measure compute rather than transfer, and record the first results on a GTX 1650.

Areas: `benchmarks/results` (10), `benchmarks/saxpy` (2), `benchmarks/scopy` (2), `benchmarks/sdot` (2), `benchmarks/sscal` (2), `benchmarks/sswap` (2), `benchmarks/utils` (2), `Makefile`, and 1 more

<details>
<summary>24 files changed, +616 −62</summary>

- `Makefile` — modified (+2 −1)
- `benchmarks/saxpy/benchmark.saxpy.js` — modified (+18 −7)
- `benchmarks/saxpy/cuda/benchmark.c` — modified (+16 −5)
- `benchmarks/scopy/benchmark.scopy.js` — modified (+18 −7)
- `benchmarks/scopy/cuda/benchmark.c` — modified (+16 −5)
- `benchmarks/sdot/benchmark.sdot.js` — modified (+17 −6)
- `benchmarks/sdot/cuda/benchmark.c` — modified (+17 −6)
- `benchmarks/sscal/benchmark.sscal.js` — modified (+16 −6)
- `benchmarks/sscal/cuda/benchmark.c` — modified (+17 −6)
- `benchmarks/sswap/benchmark.sswap.js` — modified (+18 −7)
- `benchmarks/sswap/cuda/benchmark.c` — modified (+17 −6)
- `benchmarks/utils/helpers.h` — modified (+37 −0)
- `benchmarks/utils/helpers.mjs` — modified (+20 −0)
- `src/init.mjs` — modified (+7 −0)
- `benchmarks/results/` — 10 generated files: 10 added (+380 −0)

</details>

#### shader for sdot and sum reduction added under shaders/reduction added core sdot.mjs and it's d.ts files added a new function named createStorageBuffer in utils/buffer.mjs added sdot imports in index.mjs, package.json added both sdot and scopy d.ts paths in jsconfig.json generated fixtures for sdot and ran tests succesfully with 90 ULP added examples for sdot; both node and web one in gpuvec format too added cuda and wgblas benchmarks, 1.6-2.0x slower in large N added sdot in the list in readme.md

Benchmarks · [`9b0c4024`](https://github.com/manit2004/wgblas/commit/9b0c40248add13e2b3520565be412329614b6b28) · 2026-06-20

**Why:** Add sdot, the first routine that reduces a vector to one number: a two-pass tree reduction (per-workgroup partial sums, then a sum shader), with a new storage-buffer helper, tests (90 ULP allowed, since the tree reorders the additions against SciPy's sequential sum), examples and benchmarks (1.6–2x slower than cuBLAS at large n).

Areas: `examples/sdot` (4), `benchmarks/sdot` (3), `tests/sdot` (3), `src/sdot` (2), `src/shaders` (2), `README.md`, `index.mjs`, `jsconfig.json`, and 2 more

<details>
<summary>19 files changed, +430 −0</summary>

- `README.md` — modified (+1 −0)
- `benchmarks/sdot/benchmark.sdot.js` — added (+37 −0)
- `benchmarks/sdot/cuda/Makefile` — added (+11 −0)
- `benchmarks/sdot/cuda/benchmark.c` — added (+70 −0)
- `examples/sdot/gpuvec.sdot.html` — added (+8 −0)
- `examples/sdot/gpuvec.sdot.js` — added (+27 −0)
- `examples/sdot/sdot.html` — added (+8 −0)
- `examples/sdot/sdot.js` — added (+15 −0)
- `index.mjs` — modified (+1 −0)
- `jsconfig.json` — modified (+2 −0)
- `package.json` — modified (+4 −0)
- `src/sdot/sdot.d.ts` — added (+43 −0)
- `src/sdot/sdot.mjs` — added (+68 −0)
- `src/shaders/reduction/sum.wgsl` — added (+26 −0)
- `src/shaders/sdot.wgsl` — added (+39 −0)
- `src/util/buffer.mjs` — modified (+9 −0)
- `tests/sdot/fixtures/fixtures.json` — added (+1 −0)
- `tests/sdot/fixtures/fixtures.py` — added (+28 −0)
- `tests/sdot/test.sdot.js` — added (+32 −0)

</details>

#### readme updated with scopy

Documentation · [`81a8f21a`](https://github.com/manit2004/wgblas/commit/81a8f21ab22b8d2282dadeaafa5a419eb20eb4be) · 2026-06-18

**Why:** List scopy in the README.

Areas: `README.md`

<details>
<summary>1 file changed, +1 −0</summary>

- `README.md` — modified (+1 −0)

</details>

#### scopy benchmarks for cuda and wgblas added scopy tests added, run and passed scopy fixtures generated

Benchmarks · [`062484a9`](https://github.com/manit2004/wgblas/commit/062484a99dcb7c0d670ed8855da28075ae22a223) · 2026-06-18

**Why:** Test scopy against SciPy fixtures and benchmark it against cuBLAS.

Areas: `benchmarks/scopy` (3), `tests/scopy` (3)

<details>
<summary>6 files changed, +174 −0</summary>

- `benchmarks/scopy/benchmark.scopy.js` — added (+37 −0)
- `benchmarks/scopy/cuda/Makefile` — added (+11 −0)
- `benchmarks/scopy/cuda/benchmark.c` — added (+69 −0)
- `tests/scopy/fixtures/fixtures.json` — added (+1 −0)
- `tests/scopy/fixtures/fixtures.py` — added (+28 −0)
- `tests/scopy/test.scopy.js` — added (+28 −0)

</details>

#### scopy shader added scopy core and ts file added updated package.json and index.mjs added both gpuvec and trivial examples along with web wrappers

Build & CI · [`02e3e8e7`](https://github.com/manit2004/wgblas/commit/02e3e8e7c01a22cdaf8eb3db581870a350f4caa9) · 2026-06-18

**Why:** Add scopy (y := x), with GPU-resident and plain examples for node and the browser.

Areas: `examples/scopy` (4), `src/scopy` (2), `index.mjs`, `package.json`, `src/shaders`

<details>
<summary>9 files changed, +189 −1</summary>

- `examples/scopy/gpuvec.scopy.html` — added (+8 −0)
- `examples/scopy/gpuvec.scopy.js` — added (+29 −0)
- `examples/scopy/scopy.html` — added (+8 −0)
- `examples/scopy/scopy.js` — added (+15 −0)
- `index.mjs` — modified (+2 −1)
- `package.json` — modified (+4 −0)
- `src/scopy/scopy.d.ts` — added (+43 −0)
- `src/scopy/scopy.mjs` — added (+56 −0)
- `src/shaders/scopy.wgsl` — added (+24 −0)

</details>

#### ts files updated for gpuvector in sswap, saxpy, sscal

Changed · [`1a8e9562`](https://github.com/manit2004/wgblas/commit/1a8e9562732f63b70a3c9c5585f1f3a124b31edc) · 2026-06-13

**Why:** Update the type declarations so sswap, saxpy and sscal accept a GpuVector and describe what they return for one.

Areas: `src/saxpy`, `src/sscal`, `src/sswap`

<details>
<summary>3 files changed, +63 −39</summary>

- `src/saxpy/saxpy.d.ts` — modified (+24 −15)
- `src/sscal/sscal.d.ts` — modified (+18 −11)
- `src/sswap/sswap.d.ts` — modified (+21 −13)

</details>

#### gpuvector class added which allows us to keep the data on gpu; thus we can chain operations with single upload and single readback updated saxpy, sscal, sswap core to use gpuvector updated package.json and index.mjs with gpuvector import chaining examples added for saxpy followed by sscal updated readme with chaining example and gpuvector updated Makefile to run gpuvec examples

Documentation · [`5b9c6549`](https://github.com/manit2004/wgblas/commit/5b9c6549c256e8307af399c5761cc324c3f8e096) · 2026-06-13

**Why:** Every call uploaded its inputs and read the result back, which dominated the cost of chained operations. GpuVector keeps a vector resident on the GPU, so several operations can run with one upload and one readback; sscal, sswap and saxpy accept it, with examples and README docs.

Areas: `examples/saxpy` (2), `Makefile`, `README.md`, `index.mjs`, `package.json`, `src/classes`, `src/saxpy`, `src/sscal`, and 1 more

<details>
<summary>10 files changed, +185 −27</summary>

- `Makefile` — modified (+12 −4)
- `README.md` — modified (+40 −0)
- `examples/saxpy/gpuvec.saxpy.html` — added (+8 −0)
- `examples/saxpy/gpuvec.saxpy.js` — added (+32 −0)
- `index.mjs` — modified (+1 −0)
- `package.json` — modified (+2 −1)
- `src/classes/GpuVector.mjs` — added (+33 −0)
- `src/saxpy/saxpy.mjs` — modified (+20 −8)
- `src/sscal/sscal.mjs` — modified (+15 −5)
- `src/sswap/sswap.mjs` — modified (+22 −9)

</details>

#### ulp threshold changed to 0 from 1 in saxpy

Changed · [`82b34ded`](https://github.com/manit2004/wgblas/commit/82b34dedd7d0f7a636176348baba29ea14b29cb0) · 2026-06-12

**Why:** saxpy's results matched the reference exactly, so tighten its test tolerance from 1 ULP to 0.

Areas: `tests/saxpy`

<details>
<summary>1 file changed, +1 −1</summary>

- `tests/saxpy/test.saxpy.js` — modified (+1 −1)

</details>

#### smaller n sizes added in benchmark.c files wrt js files

Benchmarks · [`195d550f`](https://github.com/manit2004/wgblas/commit/195d550facf2fcfe06344a882dee18c43180c60e) · 2026-06-12

**Why:** Benchmark the CUDA side at the same small sizes as the WebGPU side, so the two are comparable across the whole range.

Areas: `benchmarks/saxpy`, `benchmarks/sscal`, `benchmarks/sswap`

<details>
<summary>3 files changed, +3 −3</summary>

- `benchmarks/saxpy/cuda/benchmark.c` — modified (+1 −1)
- `benchmarks/sscal/cuda/benchmark.c` — modified (+1 −1)
- `benchmarks/sswap/cuda/benchmark.c` — modified (+1 −1)

</details>

#### benchmarks added and tested out for saxpy added tests, test fixtures for saxpy and passed all the tests updated readme.md to add saxpy

Benchmarks · [`24ee8b3f`](https://github.com/manit2004/wgblas/commit/24ee8b3f9ebd43e174b869828db4aa7be59baccd) · 2026-06-11

**Why:** Give saxpy the same tests (SciPy fixtures) and cuBLAS comparison benchmarks as the earlier routines, and list it in the README.

Areas: `benchmarks/saxpy` (3), `tests/saxpy` (3), `README.md`

<details>
<summary>7 files changed, +180 −0</summary>

- `README.md` — modified (+1 −0)
- `benchmarks/saxpy/benchmark.saxpy.js` — added (+38 −0)
- `benchmarks/saxpy/cuda/Makefile` — added (+11 −0)
- `benchmarks/saxpy/cuda/benchmark.c` — added (+70 −0)
- `tests/saxpy/fixtures/fixtures.json` — added (+1 −0)
- `tests/saxpy/fixtures/fixtures.py` — added (+30 −0)
- `tests/saxpy/test.saxpy.js` — added (+29 −0)

</details>

#### saxpy core added with .ts declaration saxpy shader added saxpy both node and web example added upadted new imports in index.mjs and package.json

Build & CI · [`f3f3343c`](https://github.com/manit2004/wgblas/commit/f3f3343cdfb637f42e4ff55fe70f779a2c2ab8ac) · 2026-06-11

**Why:** Add saxpy (y := alpha·x + y), the next Level 1 routine, with its shader, types and node/web examples.

Areas: `examples/saxpy` (2), `src/saxpy` (2), `index.mjs`, `jsconfig.json`, `package.json`, `src/shaders`

<details>
<summary>8 files changed, +140 −0</summary>

- `examples/saxpy/saxpy.html` — added (+8 −0)
- `examples/saxpy/saxpy.js` — added (+16 −0)
- `index.mjs` — modified (+1 −0)
- `jsconfig.json` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `src/saxpy/saxpy.d.ts` — added (+39 −0)
- `src/saxpy/saxpy.mjs` — added (+46 −0)
- `src/shaders/saxpy.wgsl` — added (+25 −0)

</details>

#### readme updated

Documentation · [`60552566`](https://github.com/manit2004/wgblas/commit/6055256614b0add83cf97511cb5c78812626b534) · 2026-06-11

**Why:** Turn the README's checklist into a list of available functions and add sswap.

Areas: `README.md`

<details>
<summary>1 file changed, +2 −1</summary>

- `README.md` — modified (+2 −1)

</details>

#### benchmarks added

Benchmarks · [`2f2f1ab7`](https://github.com/manit2004/wgblas/commit/2f2f1ab7f593c5b201a9872d50f6b3b5500eeb7d) · 2026-06-11

**Why:** Benchmark sswap against cuBLAS like sscal, and fix the median helpers (C and JS) to average the two middle values for an even count.

Areas: `benchmarks/sswap` (3), `benchmarks/utils` (2)

<details>
<summary>5 files changed, +120 −2</summary>

- `benchmarks/sswap/benchmark.sswap.js` — added (+37 −0)
- `benchmarks/sswap/cuda/Makefile` — added (+11 −0)
- `benchmarks/sswap/cuda/benchmark.c` — added (+69 −0)
- `benchmarks/utils/helpers.h` — modified (+1 −1)
- `benchmarks/utils/helpers.mjs` — modified (+2 −1)

</details>

#### added sswap tests and ran succesfully added sswap test fixtures and fixture geneartion script added make commands for fixture generation

Tests · [`fa1ccdf5`](https://github.com/manit2004/wgblas/commit/fa1ccdf59294b4bfe92cd9516e6c518183eb6da2) · 2026-06-10

**Why:** Cover sswap with fixture-based tests against SciPy, and make fixture regeneration a make target now that more than one routine needs it.

Areas: `tests/sswap` (3), `Makefile`

<details>
<summary>4 files changed, +73 −1</summary>

- `Makefile` — modified (+13 −1)
- `tests/sswap/fixtures/fixtures.json` — added (+1 −0)
- `tests/sswap/fixtures/fixtures.py` — added (+29 −0)
- `tests/sswap/test.sswap.js` — added (+30 −0)

</details>

#### sswap core func and wgsl added sswap examples added ran the example, updated index.mjs, package.json and jsconfig.json added normal overload in sscal.d.ts used for loops across sscal and sswap shader code

Build & CI · [`d7ba0ca1`](https://github.com/manit2004/wgblas/commit/d7ba0ca1f8668c23f1b584824e0f5c3e52957142) · 2026-06-10

**Why:** Add the second Level 1 routine, sswap, with its shader, types and examples; and rewrite sscal's grid-stride loop as a plain for-loop so both shaders share one readable pattern.

Areas: `examples/sswap` (2), `src/shaders` (2), `src/sswap` (2), `index.mjs`, `jsconfig.json`, `package.json`, `src/sscal`

<details>
<summary>10 files changed, +154 −6</summary>

- `examples/sswap/sswap.html` — added (+8 −0)
- `examples/sswap/sswap.js` — added (+16 −0)
- `index.mjs` — modified (+1 −0)
- `jsconfig.json` — modified (+1 −0)
- `package.json` — modified (+4 −0)
- `src/shaders/sscal.wgsl` — modified (+1 −6)
- `src/shaders/sswap.wgsl` — added (+26 −0)
- `src/sscal/sscal.d.ts` — modified (+16 −0)
- `src/sswap/sswap.d.ts` — added (+35 −0)
- `src/sswap/sswap.mjs` — added (+46 −0)

</details>

#### README.md added

Documentation · [`8c3726a5`](https://github.com/manit2004/wgblas/commit/8c3726a5ed66d9c7c43d19abd711adf54e4d762f) · 2026-06-10

**Why:** Give the project a README: what wgblas is, the implementation checklist, requirements and how to use it before it was on npm.

Areas: `README.md`

<details>
<summary>1 file changed, +51 −0</summary>

- `README.md` — modified (+51 −0)

</details>

#### more updates to the typescript declarations

Changed · [`9b1038df`](https://github.com/manit2004/wgblas/commit/9b1038df6079ca27669911d65251db42f83720f6) · 2026-06-10

**Why:** Drop the duplicate sscal declaration the previous commit had added.

Areas: `src/sscal`

<details>
<summary>1 file changed, +0 −16</summary>

- `src/sscal/sscal.d.ts` — modified (+0 −16)

</details>

#### updated the typescript declarations

Changed · [`1dd4edf1`](https://github.com/manit2004/wgblas/commit/1dd4edf154595932440b9486fde374d989a6fda1) · 2026-06-10

**Why:** Bring the type declarations up to date with the code: the .mjs import path and the new benchmark option with its { result, gpuTimeMs } return.

Areas: `index.d.ts`, `src/sscal`

<details>
<summary>2 files changed, +22 −2</summary>

- `index.d.ts` — modified (+6 −2)
- `src/sscal/sscal.d.ts` — modified (+16 −0)

</details>

#### added benchmark binaries to .gitignore using makefile now instead of npm scripts to run example, tests, benchmarks added cuda and webgpu benchamarks for sscal added benchmark helpers in both C and JS

Benchmarks · [`118aec85`](https://github.com/manit2004/wgblas/commit/118aec853f3237c8c0e8a01917256dbf77f4d970) · 2026-06-09

**Why:** Compare against the reference point that matters: cuBLAS benchmarks in C next to the WebGPU ones, and a Makefile replacing the npm scripts so tests, examples, benchmarks and the CUDA builds all run the same way.

Areas: `benchmarks/sscal` (2), `benchmarks/utils` (2), `scripts` (2), `.gitignore`, `Makefile`, `package.json`

<details>
<summary>9 files changed, +187 −50</summary>

- `.gitignore` — modified (+2 −1)
- `Makefile` — added (+59 −0)
- `benchmarks/sscal/cuda/Makefile` — added (+11 −0)
- `benchmarks/sscal/cuda/benchmark.c` — added (+65 −0)
- `benchmarks/utils/helpers.h` — added (+29 −0)
- `benchmarks/utils/helpers.mjs` — added (+21 −0)
- `package.json` — modified (+0 −5)
- `scripts/example.mjs` — deleted (+0 −28)
- `scripts/test.mjs` — deleted (+0 −16)

</details>

#### wgblas compute benchmark added

Benchmarks · [`b901c62b`](https://github.com/manit2004/wgblas/commit/b901c62b3a25586f781e14c7a80524f72295da7d) · 2026-06-09

**Why:** Start measuring performance: a WebGPU benchmark for sscal across sizes from 32 to 16M elements.

Areas: `benchmarks/sscal`

<details>
<summary>1 file changed, +37 −0</summary>

- `benchmarks/sscal/benchmark.sscal.js` — added (+37 −0)

</details>

#### dispatch() removed and broken into smaller functions

Fixed · [`76c43711`](https://github.com/manit2004/wgblas/commit/76c437110b751e7c5c21f2cbbd642202d5ee5fb1) · 2026-06-08

**Why:** The single dispatch() helper hid every step and was hard to adapt per routine; split it into bind-group, compute-pass, submit, readback and result steps that each routine calls in order — the structure the library still uses.

Areas: `src/util` (4), `src/sscal`

<details>
<summary>5 files changed, +40 −98</summary>

- `src/sscal/sscal.mjs` — modified (+17 −5)
- `src/util/bindgroup.mjs` — added (+8 −0)
- `src/util/buffer.mjs` — modified (+10 −23)
- `src/util/compute.mjs` — modified (+5 −0)
- `src/util/dispatch.mjs` — deleted (+0 −70)

</details>

#### benchmark mode added

Benchmarks · [`21cf9c02`](https://github.com/manit2004/wgblas/commit/21cf9c02ad7c3e467d5f55518ef132183be4f78c) · 2026-06-08

**Why:** Measure GPU time accurately: an opt-in benchmark mode (init({ benchmark: true })) that brackets each compute pass with timestamp queries and returns gpuTimeMs alongside the result.

Areas: `src/util` (3), `src`

<details>
<summary>4 files changed, +77 −9</summary>

- `src/init.mjs` — modified (+11 −2)
- `src/util/benchmark.mjs` — added (+48 −0)
- `src/util/compute.mjs` — modified (+7 −2)
- `src/util/dispatch.mjs` — modified (+11 −5)

</details>

#### cleaner file access method in test file

Tests · [`baec5756`](https://github.com/manit2004/wgblas/commit/baec57568342b56de8a566d7a316a641c88c9f7e) · 2026-06-06

**Why:** Tidy the test's fixture loading into named steps so it reads clearly.

Areas: `tests/sscal`

<details>
<summary>1 file changed, +3 −3</summary>

- `tests/sscal/test.sscal.js` — modified (+3 −3)

</details>

#### added .venv to .gitignore; also initialised uv env. added pyproject.toml and uv.lock wrote test scripts and added to package.json modified example script and added to package.json created fixtures.py and generated fixtures created helper functions for ulpdiff btwn vectors created sscal tests in the util functions and sscal we kept some variables alive to not get collected by js garbage collector also we cleared those live variables; created onCleanup() inside init made the buffer creation functions not async, remove errorscope input array validation added inside the blas func sscal.mjs

Tests · [`7e4ab67d`](https://github.com/manit2004/wgblas/commit/7e4ab67d3812cd47cd312e16513c26a1cbf6a3bd) · 2026-06-05

**Why:** Add the first real tests: fixtures generated with NumPy/SciPy through a uv-managed Python environment, a ULP-distance helper, and sscal tests; plus fixes found on the way — keeping GPU objects alive until mapping finishes (GC was invalidating them), cached pipelines released on cleanup, and input validation inside sscal.

Areas: `src/util` (4), `tests/sscal` (3), `scripts` (2), `.gitignore`, `package.json`, `pyproject.toml`, `src`, `src/sscal`, and 2 more

<details>
<summary>16 files changed, +278 −54</summary>

- `.gitignore` — modified (+2 −1)
- `package.json` — modified (+1 −1)
- `pyproject.toml` — added (+9 −0)
- `scripts/example.mjs` — modified (+23 −9)
- `scripts/test.mjs` — added (+16 −0)
- `src/init.mjs` — modified (+11 −0)
- `src/sscal/sscal.mjs` — modified (+10 −3)
- `src/util/buffer.mjs` — modified (+3 −23)
- `src/util/compute.mjs` — modified (+2 −2)
- `src/util/dispatch.mjs` — modified (+34 −15)
- `src/util/pipeline.mjs` — modified (+2 −0)
- `tests/helpers/ulp.js` — added (+33 −0)
- `tests/sscal/fixtures/fixtures.json` — added (+1 −0)
- `tests/sscal/fixtures/fixtures.py` — added (+26 −0)
- `tests/sscal/test.sscal.js` — added (+27 −0)
- `uv.lock` — added (+78 −0)

</details>

#### types added for sscal, init and cleanup updated package.json with types sscal.mjs and it's type.ts moved to one folder jsconfig.json added

Build & CI · [`52db861c`](https://github.com/manit2004/wgblas/commit/52db861cf03d5228605c28f8c41b0479a379a988) · 2026-06-04

**Why:** Give users TypeScript types for init, cleanup and sscal, and settle the per-routine folder layout (src/sscal/ holding the routine and its .d.ts) that every later routine follows.

Areas: `src/sscal` (2), `index.d.ts`, `index.mjs`, `jsconfig.json`, `package.json`

<details>
<summary>6 files changed, +53 −8</summary>

- `index.d.ts` — added (+13 −0)
- `index.mjs` — modified (+1 −1)
- `jsconfig.json` — added (+11 −0)
- `package.json` — modified (+9 −3)
- `src/sscal/sscal.d.ts` — added (+15 −0)
- `src/sscal/sscal.mjs` — renamed from `src/sscal.mjs` (+4 −4)

</details>

#### integer checks added in sscal.mjs

Added · [`3845b704`](https://github.com/manit2004/wgblas/commit/3845b704b9a204885bec00403c13749bea6427a8) · 2026-06-04

**Why:** isNaN accepted fractional and non-numeric sizes; n and incx must be whole numbers, so check them with Number.isInteger and keep a separate NaN check for alpha.

Areas: `src`

<details>
<summary>1 file changed, +2 −1</summary>

- `src/sscal.mjs` — modified (+2 −1)

</details>

#### deno support added in init.mjs maxbuffer overflow handled out of bound n handled through finding max workgroup per dimension

Added · [`58912ca2`](https://github.com/manit2004/wgblas/commit/58912ca24d340e092e51fea41f8e5d716b475d4e) · 2026-06-04

**Why:** Let the library run under Deno as well, and stop large inputs from failing obscurely: check buffer sizes against the device limit and clamp workgroup counts to the per-dimension maximum.

Areas: `src/util` (2), `src`

<details>
<summary>3 files changed, +12 −4</summary>

- `src/init.mjs` — modified (+1 −1)
- `src/util/buffer.mjs` — modified (+5 −0)
- `src/util/workgroup.mjs` — modified (+6 −3)

</details>

#### example script runner added and also included in package.json

Build & CI · [`37a5d534`](https://github.com/manit2004/wgblas/commit/37a5d53474daf9e70e1b45d96800f14056558de8) · 2026-06-03

**Why:** Opening each example by hand was tedious; a small runner script starts Vite on any example by name.

Areas: `package.json`, `scripts`

<details>
<summary>2 files changed, +15 −1</summary>

- `package.json` — modified (+1 −1)
- `scripts/example.mjs` — added (+14 −0)

</details>

#### sscal browser example added sscal.js and .html both moved to /sscal devdependencies added in package.json and package-lock.json example script added in package.json init() made compatible with browser init() doesn't fail if high power device not available

Build & CI · [`c6096b1c`](https://github.com/manit2004/wgblas/commit/c6096b1cc4ae8031dea8042772a1b4195f966ec2) · 2026-06-03

**Why:** Show sscal running in a browser (an HTML page served by Vite), and make init() work there too — using navigator.gpu instead of the Node package, and not failing when no high-performance GPU is available.

Areas: `examples/sscal` (2), `package-lock.json`, `package.json`, `src`

<details>
<summary>5 files changed, +886 −9</summary>

- `examples/sscal/sscal.html` — added (+8 −0)
- `examples/sscal/sscal.js` — renamed from `examples/sscal.js` (+1 −1)
- `package-lock.json` — modified (+860 −0)
- `package.json` — modified (+6 −1)
- `src/init.mjs` — modified (+11 −7)

</details>

#### sscal shader, function, example implemented. added cleanup() function in init.mjs added exports map in package.json for reduced browser bundle size destoryBuffers() added in buffer.js and used in dispatch() change the method fetch() to window() in pipeline.mjs added random array generation in utils/random.mjs

Build & CI · [`f9833a69`](https://github.com/manit2004/wgblas/commit/f9833a69606901f9fdf0c4cdb70537a23aa31487) · 2026-06-03

**Why:** Make sscal the first working routine end to end (shader, JS function, example), add cleanup() so Node processes can release the device, and an exports map so a browser bundle pulls in only the routines it imports.

Areas: `src/util` (4), `src` (2), `examples`, `index.mjs`, `package.json`, `src/shaders`

<details>
<summary>10 files changed, +85 −11</summary>

- `examples/sscal.js` — added (+14 −0)
- `index.mjs` — modified (+1 −1)
- `package.json` — modified (+7 −0)
- `src/init.mjs` — modified (+7 −0)
- `src/shaders/sscal.wgsl` — modified (+15 −4)
- `src/sscal.mjs` — modified (+18 −2)
- `src/util/buffer.mjs` — modified (+4 −0)
- `src/util/dispatch.mjs` — modified (+7 −3)
- `src/util/pipeline.mjs` — modified (+1 −1)
- `src/util/random.mjs` — added (+11 −0)

</details>

#### browser support for wgsl loading; error handling in wgsl compilation; todo: readme

Documentation · [`4b51bbad`](https://github.com/manit2004/wgblas/commit/4b51bbad22d47d73725ff22caa430e20b9d000af) · 2026-06-03

**Why:** Shaders were read with Node's fs, which doesn't exist in a browser; load them with fetch there (and fs only in Node) so the library could run in both, and report WGSL compile errors clearly.

Areas: `README.md`, `src/util`

<details>
<summary>2 files changed, +20 −10</summary>

- `README.md` — added (+0 −0)
- `src/util/pipeline.mjs` — modified (+20 −10)

</details>

#### f64 util functions added

Added · [`abc8cb7a`](https://github.com/manit2004/wgblas/commit/abc8cb7a5d816f32fd3f34a54971fae59439a1af) · 2026-06-02

**Why:** WGSL has no f64, so double precision needs host-side helpers that split a Float64Array into hi/lo f32 halves and merge them back — the groundwork for the d-routines.

Areas: `src/util`

<details>
<summary>1 file changed, +26 −0</summary>

- `src/util/f64.mjs` — added (+26 −0)

</details>

#### utils added and finalised on overall structure

Added · [`a40e1b49`](https://github.com/manit2004/wgblas/commit/a40e1b491c18f70cfc984b80816bb38b26197b92) · 2026-05-30

**Why:** Lay down the skeleton every routine would share before writing any BLAS: device setup (init), buffer, pipeline, compute and workgroup helpers, the first shader stub (sscal) and the package manifest.

Areas: `src/util` (6), `src` (2), `.gitignore`, `index.mjs`, `package-lock.json`, `package.json`, `src/shaders`

<details>
<summary>13 files changed, +364 −0</summary>

- `.gitignore` — added (+1 −0)
- `index.mjs` — added (+2 −0)
- `package-lock.json` — added (+56 −0)
- `package.json` — added (+26 −0)
- `src/init.mjs` — added (+36 −0)
- `src/shaders/sscal.wgsl` — added (+17 −0)
- `src/sscal.mjs` — added (+6 −0)
- `src/util/buffer.mjs` — added (+112 −0)
- `src/util/compute.mjs` — added (+23 −0)
- `src/util/dispatch.mjs` — added (+41 −0)
- `src/util/pipeline.mjs` — added (+25 −0)
- `src/util/result.mjs` — added (+6 −0)
- `src/util/workgroup.mjs` — added (+13 −0)

</details>

#### Update copyright year and owner in LICENSE file

Changed · [`3922e514`](https://github.com/manit2004/wgblas/commit/3922e514cbd17d2ebc8d1a7b9edf4b8c116c3320) · 2026-05-30

**Why:** The licence still had its template placeholders; fill in the year and the copyright holder so the notice is valid.

Areas: `LICENSE`

<details>
<summary>1 file changed, +1 −1</summary>

- `LICENSE` — modified (+1 −1)

</details>

#### Initial commit

Changed · [`b0576e5f`](https://github.com/manit2004/wgblas/commit/b0576e5f14f0fb774d23188353d488dcf51691af) · 2026-05-30

**Why:** Start the repository under the Apache 2.0 licence, so the library could be shared and reused from day one.

Areas: `LICENSE`

<details>
<summary>1 file changed, +201 −0</summary>

- `LICENSE` — added (+201 −0)

</details>

[Unreleased]: https://github.com/manit2004/wgblas/compare/v2.4.0...HEAD
[2.4.0]: https://github.com/manit2004/wgblas/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/manit2004/wgblas/compare/v2.2.1...v2.3.0
[2.2.1]: https://github.com/manit2004/wgblas/compare/v2.2.0...v2.2.1
[2.2.0]: https://github.com/manit2004/wgblas/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/manit2004/wgblas/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/manit2004/wgblas/compare/v1.2.1...v2.0.0
[1.2.1]: https://github.com/manit2004/wgblas/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/manit2004/wgblas/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/manit2004/wgblas/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/manit2004/wgblas/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/manit2004/wgblas/compare/v0.1.2...v1.0.0
[0.1.2]: https://github.com/manit2004/wgblas/releases/tag/v0.1.2
[0.1.1]: https://github.com/manit2004/wgblas/commits/3ee9446ee7478b01e5148a04deebe576c83a6b03
