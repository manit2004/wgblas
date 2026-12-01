# BLAS Routine Patterns

Every routine in this library follows the same structure. Understanding it once means you can read any routine file. The BLAS reference spec lives at [netlib.org/blas](https://www.netlib.org/blas/).

## The general flow

0. **Validate arguments** — `requireGpuDevice` and `requireSameDevice`, then the shared checks in `validate`, all before any GPU work; `requireSameResidency` also returns whether the operands are GPU-resident
1. **Early return: empty output** — `m = 0` or `n = 0` returns the output untouched
2. **Validate shapes** — each matrix's leading dimension and size (`requireMatrixStorage`, `requireSquareStorage`)
3. **Early return: output unchanged** — reference BLAS's quick return (e.g. `alpha = 0` with `beta = 1`)
4. **Row-major view** — a column-major operand is read as its transpose (`layoutOf`, `flipTrans`)
5. **Compile** — the shader is linked (WESL: its `import`s resolved into one WGSL module) and compiled into a compute pipeline by name, cached per device (`getPipeline(device, "saxpy")`)
6. **Upload** — inside the `try`: `operandBuffer` takes a `GpuVector`'s or `GpuMatrix`'s own buffer or uploads a host array (f64 split into hi/lo `f32` halves); scalars and sizes go into a uniform buffer via `createParamsBuffer`
7. **Bind** — buffers are grouped into a bind group with `createBindGroup`, in `@binding` order
8. **Dispatch** — `runComputePass` (or `runComputePasses`, one command encoder) dispatches enough workgroups to cover the work; with benchmarking on, timestamp writes bracket the pass(es)
9. **Read back** — `stageReadback` copies the output into a pooled `MAP_READ` buffer and `extractResult` maps it (f64: both halves through one map, `stageReadbackPair`); `extractTimestamp` gives `gpuTimeMs`. Skipped for a GPU-resident output
10. **Destroy** — temporary buffers are freed in the `finally` via `destroyBuffers`; GPU-resident operands are left alone

All routines are `async` because GPU operations — dispatching and mapping — are asynchronous by nature.

## Naming

This follows the BLAS naming convention:

- `s` — single precision (f32)
- `d` — double precision, emulated with double-double arithmetic (WGSL has no native f64)
- `c` — single-precision complex (`cscal` so far)
- `z` — double-precision complex (not implemented yet)
- `i` — returns an index (`isamax`, `idamax`)

## Inputs

Routines accept either host typed arrays — `Float32Array` for `s`, `Float64Array` for `d`, `Complex32Array` for `c` — or GPU-resident operands: `GpuVector` for vectors and `GpuMatrix` for matrices, wrappers that keep buffers alive on the GPU between calls. Use the GPU-resident forms when calling routines repeatedly on the same data, to avoid re-uploading on every call; their results stay on the GPU too.

## Utility functions

The boilerplate — creating buffers, bind groups, pipelines, and compute passes — is factored into {@link devdocs/utility-functions}. Each step maps to one utility function rather than raw WebGPU objects inline.
