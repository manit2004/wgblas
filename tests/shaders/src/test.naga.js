// Every shader compiles under naga (Firefox's WGSL compiler, part of wgpu).
// No GPU needed. naga is a separate Rust install (`make install-naga`, see
// .cargo/config.toml), found via $NAGA, PATH or ~/.cargo/bin; without it the
// naga test is skipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { naga, shaderModules, libraryNames } from "../helpers.js";

test(
  "shaders compile under naga",
  {
    skip: naga
      ? false
      : "naga not found: make install-naga (needs Rust), or set NAGA",
  },
  async (t) => {
    for (const { name, source } of shaderModules) {
      await t.test(name, () => {
        // No output file: naga only parses and validates. Line numbers in
        // its errors are the linked module's.
        const run = spawnSync(naga, ["--stdin-file-path", `${name}.wgsl`], {
          input: source,
          encoding: "utf8",
        });
        assert.equal(
          run.status,
          0,
          `linked ${name}: ${run.stderr || run.stdout}`,
        );
      });
    }
  },
);

// Guards the module list itself, and the library: a library file no shader
// imports is code nothing compiles, so nothing here would check it.
test("shader module list", () => {
  assert.ok(shaderModules.length > 0);
  const shaderDir = new URL("../../../src/shaders/", import.meta.url);
  const sources = [...shaderModules.map((m) => m.name), ...libraryNames].map(
    (name) => {
      for (const ext of ["wesl", "wgsl"])
        try {
          return readFileSync(new URL(`${name}.${ext}`, shaderDir), "utf8");
        } catch {
          // the other extension
        }
      throw new Error(`no source for ${name}`);
    },
  );
  for (const lib of libraryNames) {
    const path = `package::${lib.replaceAll("/", "::")}::`;
    assert.ok(
      sources.some((src) => src.includes(`import ${path}`)),
      `${lib} is imported by no shader`,
    );
  }
});
