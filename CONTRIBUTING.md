# Contributing to wgblas

Thanks for helping. Bug reports, docs fixes, tests, benchmarks and new
routines are all welcome. Please read the [Code of Conduct](CODE_OF_CONDUCT.md)
first.

## Getting started

You need Node.js 22.22.2 or later and a GPU with Vulkan, Metal or D3D12
drivers. Node's WebGPU comes from the `webgpu` npm package (Dawn).

```sh
git clone https://github.com/manit2004/wgblas.git
cd wgblas
npm install
make test-saxpy       # one routine's tests
make help             # every make target
```

Good places to start are issues labelled `good first issue`. If you want to
work on something bigger, open an issue first so we can agree on the approach.

## Running the tests

| Command                       | What it runs                                                         |
| ----------------------------- | -------------------------------------------------------------------- |
| `make test-<routine>`         | one routine's tests, e.g. `make test-sgemm`                          |
| `make test-gpu-<routine>`     | the same routine with GPU-resident data                              |
| `make test` / `make test-gpu` | everything (slow: run them one at a time)                            |
| `make test-utils`             | tests for `src/util/`                                                |
| `make test-wgpu`              | the suite on wgpu (Firefox's engine), via Deno (`make install-deno`) |
| `make test-browser`           | the suite in a real browser through Playwright                       |
| `make typecheck`              | the TypeScript declarations                                          |

Every routine is checked against a CPU reference with property-based tests
(fast-check). A new routine or change needs tests, and an error bound that is
derived, not guessed; see the `helpers.js` next to each routine's tests.

## Code layout

- `src/<routine>/<routine>.mjs` and `.d.mts`: one folder per routine. The
  `.d.mts` declarations are written by hand: don't run Prettier on them.
- `src/shaders/`: the WGSL/WESL kernels.
- `src/util/`: shared helpers (validation, buffers, pipelines, dispatch).
- `tests/<routine>/`: each routine's tests, edge cases and error bounds.
- `benchmarks/`: benchmarks, including the cuBLAS comparison.

## Pull requests

1. Branch from `develop` and open your pull request against `develop`.
   `main` is protected and only changes through reviewed pull requests from
   `develop`.
2. Use [Conventional Commits](https://www.conventionalcommits.org) with a
   lower-case subject, e.g. `fix(sgemv): ...` or `feat(sparse): ...`.
   commitlint checks this.
3. The pre-commit hook runs Prettier and ESLint on staged files, and the
   tests for the commit's scope.
4. CI runs lint, typecheck, link checks, shader validation and the test suite
   on Dawn, wgpu and Chrome, Firefox and WebKit on Linux, Windows and macOS.
   All of it should pass before review.

Every pull request is reviewed by the maintainer before it is merged.

## Questions

Open an issue: https://github.com/manit2004/wgblas/issues
