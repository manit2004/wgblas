/**
 * Links shaders with WESL (https://wesl-lang.dev): a shader's `import`
 * statements pull in the declarations it uses from other files (the `f64/`
 * double-double library, mostly), and `link()` emits the one plain WGSL
 * module WebGPU compiles, without the declarations nothing reaches.
 *
 * Node.js only. `util/pipeline.mjs` links here on a shader's first use; the
 * browser builds (`scripts/build-browser.mjs`) link at bundle time, through
 * `scripts/shader-plugin.mjs`, so no browser download carries the linker.
 *
 * @module devdocs/shaders/link
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { link, mapGPUCompilationInfo } from "wesl";

const SHADER_DIR = fileURLToPath(new URL(".", import.meta.url));

let sources = null;

/**
 * Every shader file under `src/shaders`, keyed as the linker names modules
 * (`"./f64/utils/add.wesl"`), read once.
 * @returns {Record<string, string>}
 */
function allSources() {
  if (!sources) {
    const walk = (dir) =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory()
          ? walk(join(dir, e.name))
          : /\.w[eg]sl$/.test(e.name)
            ? [join(dir, e.name)]
            : [],
      );
    sources = Object.fromEntries(
      walk(SHADER_DIR).map((path) => [
        `./${relative(SHADER_DIR, path).split(sep).join("/")}`,
        readFileSync(path, "utf8"),
      ]),
    );
  }
  return sources;
}

/**
 * Every shader's name: its path under `src/shaders` without the extension,
 * as `getPipeline()` takes it (`"sscal"`, `"reduction/sumF64"`,
 * `"f64/utils/add"`).
 * @returns {string[]}
 */
export function shaderNames() {
  return Object.keys(allSources()).map((key) =>
    key.slice(2).replace(/\.w[eg]sl$/, ""),
  );
}

/**
 * `link()`'s result as the compiler needs it: the WGSL, and a way to point
 * compile errors back at the WESL file and line they came from.
 * @param {import("wesl").LinkedWesl} linked
 * @returns {{ code: string, locate: (info: GPUCompilationInfo) => { where: string, message: string, type: string }[] }}
 */
function compiled(linked) {
  return {
    code: linked.dest,
    locate: (info) =>
      mapGPUCompilationInfo(linked, info).messages.map((m) => ({
        type: m.type,
        message: m.message,
        where: `${m.module.url.replace(/^\.\//, "")}:${m.lineNum}`,
      })),
  };
}

/**
 * A link error as `<file>:<line>: <message>`, like a compile error: the
 * linker puts the place in `weslLocation`, not in its message.
 * @param {string} name - the shader being linked
 * @param {Error & { weslLocation?: { file: string, line: number } }} err
 * @returns {Error}
 */
function linkError(name, err) {
  const at = err.weslLocation;
  const where = at ? `${at.file.replace(/^\.\//, "")}:${at.line}: ` : "";
  const message = err.message.replace(/ in file: \S+$/, "");
  return new Error(`Shader "${name}" doesn't link:\n  ${where}${message}`, {
    cause: err,
  });
}

const linkedByName = new Map();

/**
 * Links shader `name` (cached: each shader is linked once per process).
 * @param {string} name - path under `src/shaders`, without extension
 * @returns {Promise<{ code: string, locate: Function }>}
 * @throws if the shader doesn't exist or doesn't link (an import that
 *   resolves to nothing, an undeclared name), with its file and line
 */
export function linkShader(name) {
  if (!linkedByName.has(name)) {
    const pending = link({ weslSrc: allSources(), rootModuleName: name })
      .then(compiled)
      .catch((err) => {
        linkedByName.delete(name);
        throw linkError(name, err);
      });
    linkedByName.set(name, pending);
  }
  return linkedByName.get(name);
}

/**
 * Links WESL source that isn't a file under `src/shaders` (a test's own
 * kernel), against the library's shaders: its `package::` imports resolve
 * there, as a library shader's do.
 * @param {string} source - WESL with an entry point
 * @returns {Promise<{ code: string, locate: Function }>}
 */
export async function linkSource(source) {
  const root = "__linked_source__";
  try {
    return compiled(
      await link({
        weslSrc: { ...allSources(), [`./${root}.wesl`]: source },
        rootModuleName: root,
      }),
    );
  } catch (err) {
    throw linkError("(source)", err);
  }
}
