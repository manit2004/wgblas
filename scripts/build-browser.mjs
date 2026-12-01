import esbuild from "esbuild";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { linkedShaders, noLinker } from "./shader-plugin.mjs";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, "dist");
const docsBundle = join(root, "docs/wgblas.browser.js");
const distBundle = join(dist, "wgblas.browser.js");

// Node built-ins init.mjs imports only on its Node path. pipeline.mjs's
// Node path imports the linker (shaders/link.mjs), which noLinker stubs:
// every shader is linked here, at build time, by linkedShaders.
const external = ["webgpu", "fs", "url", "path"];
const common = {
  bundle: true,
  platform: "browser",
  external,
  logOverride: { "empty-import-meta": "silent" },
  minify: true,
};

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// ---- The whole library as one script: <script src=".../wgblas.browser.js">,
// a global `wgblas`, every routine and every shader.
await esbuild.build({
  ...common,
  entryPoints: [join(root, "index.mjs")],
  format: "iife",
  globalName: "wgblas",
  outfile: docsBundle,
  plugins: [linkedShaders, noLinker],
});
copyFileSync(docsBundle, distBundle);
console.log("dist/wgblas.browser.js: the whole library, as one script");

// ---- ES modules: dist/core.js, everything with state the modules share,
// and one module per routine, carrying only that routine's code and shaders.
//
// shaders/index.mjs's routineShaders says which shaders each routine's
// getPipeline() calls use. Bundle it once, in memory, to read that map.
const registry = await esbuild.build({
  ...common,
  entryPoints: [join(root, "src/shaders/index.mjs")],
  format: "esm",
  minify: false,
  write: false,
  plugins: [linkedShaders],
});
const { routineShaders } = await import(
  "data:text/javascript;base64," +
    Buffer.from(registry.outputFiles[0].text).toString("base64")
);

// What core.js holds: init and its device registry, the util layer, the
// classes and the random generators. One copy per page, whichever routines
// it loads — so one device registry, one GpuMatrix class for instanceof, one
// set of pools for cleanup() to release.
const CORE_FILES = [
  "src/init.mjs",
  ...readdirSync(join(root, "src/util"))
    .filter((f) => f.endsWith(".mjs") && f !== "index.mjs") // index.mjs: docs only
    .map((f) => `src/util/${f}`),
  ...readdirSync(join(root, "src/classes"))
    .filter((f) => f.endsWith(".mjs"))
    .map((f) => `src/classes/${f}`),
  "src/random/random.mjs",
].map((f) => join(root, f));
const CORE = "./core.js";

// pipeline.mjs, in a browser, looks shaders up in a registry it would
// otherwise fill from shaders/index.mjs, all of them. Here it starts empty
// and each routine's module adds its own shaders, so a shader a routine's
// entry left out is an error ("not found in browser bundle"), never a silent
// download of every shader.
const REGISTRY = "wgblas:shader-registry";

const coreEntry = [
  ...CORE_FILES.map((f) => `export * from ${JSON.stringify(f)};`),
  `export { shaderSources } from "${REGISTRY}";`,
].join("\n");

// A shader's file: .wesl when it has imports, .wgsl when it's plain WGSL.
const shaderFile = (name) =>
  existsSync(join(root, "src/shaders", `${name}.wesl`))
    ? `${name}.wesl`
    : `${name}.wgsl`;

const routineEntry = (name) => {
  const shaders = Object.keys(routineShaders[name]);
  return [
    `import { shaderSources } from "${REGISTRY}";`,
    ...shaders.map(
      (s, i) => `import s${i} from "./src/shaders/${shaderFile(s)}";`,
    ),
    `Object.assign(shaderSources, {`,
    ...shaders.map((s, i) => `  ${JSON.stringify(s)}: s${i},`),
    `});`,
    `export { ${name} } from "./src/${name}/${name}.mjs";`,
  ].join("\n");
};

// Entries are virtual modules: wgblas:entry/<name>.
const virtualEntries = (entries) => ({
  name: "virtual-entries",
  setup(build) {
    build.onResolve({ filter: /^wgblas:entry\// }, ({ path }) => ({
      path: path.slice("wgblas:entry/".length),
      namespace: "wgblas-entry",
    }));
    build.onLoad({ filter: /.*/, namespace: "wgblas-entry" }, ({ path }) => ({
      contents: entries[path],
      resolveDir: root,
      loader: "js",
    }));
  },
});

// core.js's own build: the registry, and stubs for the Node-only modules
// init.mjs (webgpu) and pipeline.mjs (fs, url, path) import on paths a
// browser never takes, so an app's bundler has nothing Node-only to resolve.
const coreModules = {
  name: "core-modules",
  setup(build) {
    build.onResolve({ filter: new RegExp(`^${REGISTRY}$`) }, () => ({
      path: "registry",
      namespace: "wgblas-registry",
    }));
    build.onResolve({ filter: /shaders\/index\.mjs$/ }, ({ importer }) =>
      importer.endsWith(join("util", "pipeline.mjs"))
        ? { path: "registry", namespace: "wgblas-registry" }
        : undefined,
    );
    build.onLoad({ filter: /.*/, namespace: "wgblas-registry" }, () => ({
      contents: "export const shaderSources = {};",
      loader: "js",
    }));
    build.onResolve(
      { filter: new RegExp(`^(${external.join("|")})$`) },
      () => ({ path: "node-only", namespace: "wgblas-node-only" }),
    );
    build.onLoad({ filter: /.*/, namespace: "wgblas-node-only" }, () => ({
      contents: `throw new Error("wgblas/browser/* is built for browsers, where WebGPU is navigator.gpu. In Node.js, import from \\"wgblas\\" instead.");`,
      loader: "js",
    }));
  },
};

// A routine's build: anything core.js holds is imported from it, not copied.
const fromCore = {
  name: "from-core",
  setup(build) {
    build.onResolve({ filter: new RegExp(`^${REGISTRY}$`) }, () => ({
      path: CORE,
      external: true,
    }));
    build.onResolve({ filter: /^\.\.?\// }, ({ path, resolveDir }) =>
      CORE_FILES.includes(join(resolveDir, path))
        ? { path: CORE, external: true }
        : undefined,
    );
  },
};

await esbuild.build({
  ...common,
  entryPoints: { core: "wgblas:entry/core" },
  external: [],
  format: "esm",
  outdir: dist,
  plugins: [virtualEntries({ core: coreEntry }), coreModules, noLinker],
});

const routines = Object.keys(routineShaders);
await esbuild.build({
  ...common,
  entryPoints: Object.fromEntries(
    routines.map((name) => [name, `wgblas:entry/${name}`]),
  ),
  external: [],
  format: "esm",
  outdir: dist,
  plugins: [
    virtualEntries(
      Object.fromEntries(routines.map((n) => [n, routineEntry(n)])),
    ),
    fromCore,
    linkedShaders,
  ],
});

// The non-routine modules: core.js's exports, by the names users import.
const reexports = {
  init: "init, cleanup, gpuName",
  GpuVector: "GpuVector",
  GpuMatrix: "GpuMatrix",
  helpers:
    "randomFloat32Array, randomFloat64Array, randomTriangularFloat32Array, Complex32, Complex32Array, Complex64, Complex64Array",
};
for (const [name, names] of Object.entries(reexports))
  writeFileSync(
    join(dist, `${name}.js`),
    `export { ${names} } from "${CORE}";\n`,
  );

console.log(
  `dist/core.js, and ${routines.length} routine modules (each with only its shaders) plus init, GpuVector, GpuMatrix, helpers, all importing it`,
);

// The docs site serves the same modules, at docs/dist/: its Run buttons import
// each example's routines from there, and its HTML previews load them in
// place of unpkg's (see assets/docs/runner.js).
const docsDist = join(root, "docs/dist");
rmSync(docsDist, { recursive: true, force: true });
cpSync(dist, docsDist, { recursive: true });
console.log("dist/ copied to docs/dist/");
