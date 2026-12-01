// esbuild plugins for bundling wgblas for a browser, shared by
// scripts/build-browser.mjs and tests/browser/bundle.mjs.
import { readFileSync } from "fs";
import { relative, sep } from "path";
import { fileURLToPath } from "url";
import { linkShader, linkSource } from "../src/shaders/link.mjs";

const SHADER_DIR = fileURLToPath(new URL("../src/shaders/", import.meta.url));

/**
 * A `.wgsl`/`.wesl` import is the shader linked (src/shaders/link.mjs), as a
 * string: a shader under src/shaders by its name there, any other file (a
 * test's own kernel) with its `package::` imports resolved in src/shaders.
 * Imported `with { type: "text" }`, it's the file as written, for code that
 * links in the page itself.
 */
export const linkedShaders = {
  name: "wgblas-linked-shaders",
  setup(build) {
    build.onLoad({ filter: /\.w[eg]sl$/ }, async ({ path, with: attrs }) => {
      if (attrs?.type === "text")
        return { contents: readFileSync(path, "utf8"), loader: "text" };
      const rel = relative(SHADER_DIR, path);
      const inLibrary = !rel.startsWith("..") && !rel.startsWith(sep);
      const { code } = inLibrary
        ? await linkShader(
            rel
              .split(sep)
              .join("/")
              .replace(/\.w[eg]sl$/, ""),
          )
        : await linkSource(readFileSync(path, "utf8"));
      return { contents: code, loader: "text" };
    });
  },
};

/**
 * src/shaders/link.mjs (the linker, and the files it reads from disk) for a
 * stub: util/pipeline.mjs imports it only on its Node.js path, and a browser
 * gets its shaders linked already.
 */
export const noLinker = {
  name: "wgblas-no-linker",
  setup(build) {
    build.onResolve({ filter: /shaders\/link\.mjs$/ }, ({ importer }) =>
      importer.endsWith(`util${sep}pipeline.mjs`)
        ? { path: "linker", namespace: "wgblas-no-linker" }
        : undefined,
    );
    build.onLoad({ filter: /.*/, namespace: "wgblas-no-linker" }, () => ({
      contents: `export function linkShader() { throw new Error("wgblas: shaders are linked when the browser bundle is built, not at runtime."); }`,
      loader: "js",
    }));
  },
};
