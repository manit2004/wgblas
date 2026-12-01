// Every compute shader in src/shaders as the one WGSL module it links into
// (src/shaders/link.mjs, WESL), as getPipeline compiles it. The f64/ library
// files have no entry point; the kernels reach them through their imports.
// The list comes from the files on disk, so a new shader is covered without
// touching this file.
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { linkShader, shaderNames } from "../../src/shaders/link.mjs";

// The double-double library: no entry point of its own.
const LIB_PREFIX = "f64/";

// Fixtures for tests/utils/test.pipeline.js, invalid on purpose.
const isFixture = (name) => name.split("/").pop().startsWith("__");

/** Library file names, e.g. `"f64/utils/add"`. */
export const libraryNames = shaderNames()
  .filter((n) => n.startsWith(LIB_PREFIX))
  .sort();

/**
 * One entry per kernel: its name, and the WGSL it links into.
 * @type {{ name: string, source: string }[]}
 */
export const shaderModules = await Promise.all(
  shaderNames()
    .filter((n) => !n.startsWith(LIB_PREFIX) && !isFixture(n))
    .sort()
    .map(async (name) => ({ name, source: (await linkShader(name)).code })),
);

/**
 * The first of `candidates` that runs (`<bin> --version`), or null. Each is a
 * name looked up on PATH or a path; unset entries (an env var that isn't set)
 * are passed over.
 */
export function findTool(...candidates) {
  for (const bin of candidates)
    if (bin && !spawnSync(bin, ["--version"]).error) return bin;
  return null;
}

/** naga, from $NAGA, PATH or ~/.cargo/bin (`make install-naga`). */
export const naga = findTool(
  process.env.NAGA,
  "naga",
  join(homedir(), ".cargo", "bin", "naga"),
);
