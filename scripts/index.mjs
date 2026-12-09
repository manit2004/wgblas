/**
 * Build and docs tooling: the browser bundle, the docs site's extras, the
 * benchmark viewer's files, the roofline checks, and the docs MCP server.
 *
 * | Script | What it does | Run by |
 * |---|---|---|
 * | `build-browser.mjs` | Builds `dist/`: the whole library as one IIFE (`window.wgblas`), and an ES module per routine carrying only its shaders | `npm run build:browser`, `npm run docs`, `prepublishOnly` |
 * | `shader-plugin.mjs` | esbuild plugins: each shader import becomes the shader linked with WESL (`src/shaders/link.mjs`), and the linker itself stays out of browser code | `build-browser.mjs`, `tests/browser/bundle.mjs` |
 * | `gen-sitemap.mjs` | Writes `docs/sitemap.xml` and `robots.txt`; copies site-verification files into `docs/` | `npm run docs` |
 * | `copy-docs-assets.mjs` | Puts the benchmark results viewer, a plain-script build of `benchmarks/results-reader.mjs`, and the browser test page (`docs/browser-tests/`, embedded on the `tests/browser` page) into `docs/` | `npm run docs` |
 * | `roofline.mjs` | Prints each GPU's roofline from the local results, with checks for suspect rows | by hand |
 * | `docs-mcp.mjs` | Serves this checkout's `docs/api.json` over MCP | an MCP client |
 * | `mcp-api-json.mjs` | Writes `mcp/api.json`, the docs the `wgblas-mcp` package bundles: TypeDoc's JSON only, leaving `docs/` alone (a bare `npx typedoc` would empty it) | `mcp/package.json`'s `prepack` |
 *
 * `npm run docs` is `typedoc` → `gen-sitemap.mjs` → `build-browser.mjs` →
 * `copy-docs-assets.mjs`, in that order: TypeDoc wipes `docs/` on every build, so everything else that
 * lives there has to be written after it.
 *
 * `docs/` is build output, not committed. The live site is built by
 * `.github/workflows/docs.yml`, which runs `npm run docs` on every push to
 * `main` and deploys the result to GitHub Pages; CI's link check builds it on
 * pull requests too.
 *
 * ## `build-browser.mjs` — the browser builds
 *
 * Uses [esbuild](https://esbuild.github.io/) to build the library for
 * browsers two ways, into `dist/` (not committed: `prepublishOnly` builds
 * it for the npm package), with copies for the docs site. All of it minified; `npm run size`
 * checks the one-script bundle against a 50 KB brotli budget.
 *
 * | Output | What it is | Used by |
 * |---|---|---|
 * | `dist/wgblas.browser.js` | The whole library as one IIFE that sets `window.wgblas`: every routine, every shader | A plain `<script>` tag (`wgblas/browser`); the docs' Run buttons on a page opened from disk (`file://`), where modules can't load |
 * | `dist/core.js` | Everything with state the modules share: `init` and its device registry, the util layer, the classes, the random generators, the shader registry | Every module below imports it, so a page has one copy: one device registry, one `GpuMatrix` class for `instanceof`, one set of pools for `cleanup()` |
 * | `dist/<routine>.js` (49) | An ES module per routine: its own code and only its own shaders, importing the rest from `./core.js` | The `web/<routine>.html` examples, the docs' Run buttons, an app's bundler (`wgblas/browser/<routine>`) |
 * | `dist/init.js`, `GpuVector.js`, `GpuMatrix.js`, `GpuSparseMatrix.js`, `helpers.js` | One line each, re-exporting `init`/`cleanup`/`gpuName`, the three GPU classes, and the random generators and complex types from `./core.js` | The same |
 * | `docs/wgblas.browser.js`, `docs/dist/` | Copies of the above | `assets/docs/runner.js` |
 *
 * A routine's module carries its shaders whole, so routines that share
 * kernels each carry their own copy (sgemm's are in the seven routines built
 * on them): a page using sgemm and ssyrk downloads them twice. Every file
 * keeps a fixed name, so a rebuild only changes the files whose code changed.
 *
 * **Only a routine's shaders.** `src/shaders/index.mjs`'s `routineShaders`
 * lists the shaders each routine's `getPipeline()` calls use. Each routine's
 * module imports exactly those and registers them in a shared registry, which
 * `util/pipeline.mjs` reads in place of the whole of `shaders/index.mjs`. A
 * shader missing from a routine's entry fails with "not found in browser
 * bundle": `make test-browser-dist-<routine>` runs a routine's tests against
 * its module, in Chrome, to catch that.
 *
 * **Linked at build time.** Shaders are WESL; Node.js links them when a
 * routine first runs. Here every shader import is linked as it's bundled
 * (`shader-plugin.mjs`), so the bundles hold plain WGSL and neither the
 * linker nor the shader files on disk are needed in a browser.
 *
 * **No Node imports.** `init.mjs` (`webgpu`) and `util/pipeline.mjs` (the
 * linker, `shaders/link.mjs`) import Node-only code on paths a browser never
 * takes. The linker is replaced by a stub in every build; `webgpu` is left
 * external in the one-script bundle and stubbed in the ES modules, so an
 * app's bundler has nothing Node-only to resolve.
 *
 * **Reproducible.** The same source builds the same bytes.
 *
 * ## `gen-sitemap.mjs` — sitemap and site-verification files
 *
 * Walks every `.html` page TypeDoc just built and writes `docs/sitemap.xml`
 * (one URL each, under `https://manit2004.github.io/wgblas/`) and a
 * `docs/robots.txt` that points crawlers at it. Also copies the files listed
 * in its `STATIC_ROOT_FILES` — search-engine ownership verification files,
 * currently Google's — from `assets/docs/` into `docs/`, since they must be
 * served from the site root but TypeDoc would delete them there.
 *
 * ## `copy-docs-assets.mjs` — the benchmark results viewer's files
 *
 * Puts the benchmark results viewer on the docs root: copies
 * `assets/docs/bench.js`, and bundles `benchmarks/results-reader.mjs` (which
 * lists and reads the results) with esbuild into a plain script,
 * `results-reader.js`, that sets `window.wgblasResultsReader`. A plain script
 * rather than the module because browsers won't load modules on a page opened
 * from disk (`file://`). It copies every result file in `benchmarks/results`
 * to `bench-results/` and writes `results-index.js`, the list of them; and
 * `routine-params.js`, `assets/routines/routine_params.json` as of the
 * build, so the roofline's FLOP counts match the code the site ships.
 * `runner.js` loads the viewer on the `benchmarks/results` and
 * `benchmarks/roofline` pages, which draw their charts and tables from those
 * copies, fetching only the files a chart needs (from GitHub instead on a
 * page opened from disk, where the browser won't fetch files beside it).
 * TypeDoc copies only its one `customJs` file, so these need this step.
 *
 * ## `roofline.mjs` — roofline checks
 *
 * Prints each GPU's roofline from the local `benchmarks/results/`: the table
 * the `benchmarks/roofline` page draws (same code, `results-reader.mjs`'s
 * `readRoofline`), plus two checks the page leaves out. Rows above the
 * measured roofs are kept and listed with how far past they sit: a few percent
 * is usually a real measurement the probes didn't match, an order of
 * magnitude a FLOP or byte count that doesn't describe the work. Rows that
 * can't be placed (no FLOP count, or missing a size) are counted. It writes
 * nothing; a GPU without both probe results is skipped.
 *
 * | Argument | Effect |
 * |---|---|
 * | `--gpu SLUG` | Only this GPU (default: every one under `benchmarks/results/`) |
 * | `-v`, `--verbose` | List every row that can't be placed |
 *
 * ```sh
 * node scripts/roofline.mjs                                  # every GPU
 * node scripts/roofline.mjs --gpu nvidia-geforce-gtx-1650    # one GPU
 * ```
 *
 * ## `docs-mcp.mjs` — the docs MCP server, against this checkout
 *
 * A thin wrapper around `mcp/docs-mcp.mjs` (published to npm as
 * `wgblas-docs-mcp`) that points it at this checkout's `docs/api.json` —
 * TypeDoc's JSON output, written by `npm run docs` — with no network
 * access, so doc changes are queryable before they're deployed:
 *
 * ```sh
 * claude mcp add wgblas-docs -- node scripts/docs-mcp.mjs
 * ```
 *
 * It serves three tools: `search_docs`, `get_doc` and `list_modules`. It
 * reads `api.json` once at startup, so reconnect the
 * server after `npm run docs` to pick up changes. See `mcp/README.md` for
 * the published package.
 *
 * @module scripts
 */
