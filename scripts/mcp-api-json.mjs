// Writes mcp/api.json, the docs the wgblas-mcp package bundles: TypeDoc's
// JSON of this checkout, as `npm run docs` writes docs/api.json. The
// package's prepack runs it.
//
// Only the JSON. `npx typedoc` would also write the HTML, emptying docs/
// first, which takes the rest of a local `npm run docs` build with it
// (dist/, the benchmark viewer, the browser test page).
import { chdir } from "node:process";
import { fileURLToPath } from "node:url";
import { Application } from "typedoc";

chdir(fileURLToPath(new URL("..", import.meta.url)));

const app = await Application.bootstrapWithPlugins({ options: "typedoc.json" });
const project = await app.convert();
if (!project) {
  console.error("TypeDoc couldn't convert the project; see the errors above.");
  process.exit(1);
}
await app.generateJson(project, "mcp/api.json");
console.log("mcp/api.json written");
