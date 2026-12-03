// Last step of `npm run docs`: puts the benchmark viewer on the docs root,
// where runner.js loads it on the benchmarks/results and benchmarks/roofline
// pages (TypeDoc copies only its one customJs file):
//   - assets/docs/bench.js, copied as is;
//   - results-reader.js, benchmarks/results-reader.mjs bundled as a plain
//     script that sets window.wgblasResultsReader. Not the module itself:
//     browsers won't load modules on a page opened from disk (file://),
//     only plain scripts, as wgblas.browser.js is for the same reason.
//   - bench-results/, every result file in benchmarks/results as of this
//     build, which the viewer reads from the site, one sweep (or one GPU's
//     roofline) at a time, as a chart needs it;
//   - results-index.js, the list of them (window.wgblasResultsIndex);
//   - routine-params.js, assets/routines/routine_params.json
//     (window.wgblasRoutineParams): the roofline's levels and FLOP counts, as
//     of the code this build ships, not whatever main has since.
//   - browser-tests/, the test suite as a page anyone can open and press Run
//     on (tests/browser/build-page.mjs), embedded on the tests/browser page.
import esbuild from "esbuild";
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { localSource } from "../benchmarks/results-reader.mjs";
import { buildTestPage, findTestFiles } from "../tests/browser/build-page.mjs";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
// The docs root: docs/, or another TypeDoc output given as the argument.
const out = process.argv[2] ?? join(root, "docs");

copyFileSync(join(root, "assets/docs/bench.js"), join(out, "bench.js"));
console.log(`assets/docs/bench.js -> ${join(out, "bench.js")}`);

await esbuild.build({
  entryPoints: [join(root, "benchmarks/results-reader.mjs")],
  outfile: join(out, "results-reader.js"),
  bundle: true,
  format: "iife",
  globalName: "wgblasResultsReader",
  platform: "browser",
  // localSource()'s Node imports: only reached in Node, left as written.
  external: ["node:*"],
  logLevel: "warning",
});
console.log(
  `benchmarks/results-reader.mjs -> ${join(out, "results-reader.js")} (window.wgblasResultsReader)`,
);

const paths = (
  await localSource(join(root, "benchmarks/results")).list()
).sort();
writeFileSync(
  join(out, "results-index.js"),
  `window.wgblasResultsIndex = ${JSON.stringify(paths)};\n`,
);
const resultsOut = join(out, "bench-results");
rmSync(resultsOut, { recursive: true, force: true });
for (const p of paths) {
  mkdirSync(dirname(join(resultsOut, p)), { recursive: true });
  copyFileSync(join(root, "benchmarks/results", p), join(resultsOut, p));
}
console.log(
  `${paths.length} result files -> ${resultsOut}, listed in ${join(out, "results-index.js")}`,
);

const params = readFileSync(
  join(root, "assets/routines/routine_params.json"),
  "utf8",
);
writeFileSync(
  join(out, "routine-params.js"),
  `window.wgblasRoutineParams = ${JSON.stringify(JSON.parse(params))};\n`,
);
console.log(
  `assets/routines/routine_params.json -> ${join(out, "routine-params.js")}`,
);

const testsOut = join(out, "browser-tests");
rmSync(testsOut, { recursive: true, force: true });
mkdirSync(testsOut);
const files = findTestFiles();
const nodeOnly = await buildTestPage(files, testsOut, { report: false });
console.log(
  `${files.length - nodeOnly.length} test files (of ${files.length}; the rest need Node) -> ${testsOut}`,
);
