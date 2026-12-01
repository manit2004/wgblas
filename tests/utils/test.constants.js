// Cross-checks src/util/constants.mjs against the WGSL sources that declare
// the same values. WGSL has no imports, so every shader carries its own copy;
// nothing but this test stops the two sides drifting apart. Drift is silent
// and destructive — a stale BM_LARGE dispatches too few workgroups, which
// computes part of the matrix and returns success.
//
// No GPU required: this parses the .wgsl/.wesl files as text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BM_SMALL,
  BN_SMALL,
  BM_LARGE,
  BN_LARGE,
  WGS,
  TILE_WG_2D,
  BLOCK_SIZE,
  SSYMV_TILE,
  STRSV_TILE_ROWS,
  STRSM_SMALL_RHS_PER_WG,
  DNRM2_PARTIAL_LEN,
} from "../../src/util/constants.mjs";

const SHADER_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../src/shaders",
);

// A shader's file: .wesl if it imports, .wgsl if it's plain WGSL.
const file = (name) =>
  existsSync(join(SHADER_DIR, `${name}.wesl`))
    ? `${name}.wesl`
    : `${name}.wgsl`;
const source = (name) => readFileSync(join(SHADER_DIR, file(name)), "utf8");

/** Reads `const <name>: u32 = <n>u?;` out of a shader, or null if absent. */
function wgslConst(src, name) {
  const m = src.match(
    new RegExp(`const\\s+${name}\\s*:\\s*u32\\s*=\\s*(\\d+)u?\\s*;`),
  );
  return m ? Number(m[1]) : null;
}

/** Reads the literal `@workgroup_size(x, y)` pair, or null if it isn't literal. */
function wgslWorkgroupSize(src) {
  const m = src.match(/@workgroup_size\((\d+)\s*,\s*(\d+)\)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

test("gemm block tiles match their shaders", () => {
  for (const name of ["sgemm_small", "dgemm_small"]) {
    const src = source(name);
    assert.equal(
      wgslConst(src, "BM"),
      BM_SMALL,
      `${file(name)} BM !== BM_SMALL`,
    );
    assert.equal(
      wgslConst(src, "BN"),
      BN_SMALL,
      `${file(name)} BN !== BN_SMALL`,
    );
  }
  for (const name of ["sgemm_large", "dgemm_large"]) {
    const src = source(name);
    assert.equal(
      wgslConst(src, "BM"),
      BM_LARGE,
      `${file(name)} BM !== BM_LARGE`,
    );
    assert.equal(
      wgslConst(src, "BN"),
      BN_LARGE,
      `${file(name)} BN !== BN_LARGE`,
    );
  }
});

test("every shader declaring WGS agrees with constants.mjs", () => {
  const shaders = readdirSync(SHADER_DIR).filter((f) => /\.w[eg]sl$/.test(f));
  const checked = [];
  for (const file of shaders) {
    const value = wgslConst(
      readFileSync(join(SHADER_DIR, file), "utf8"),
      "WGS",
    );
    if (value === null) continue; // shader doesn't use a WGS constant
    assert.equal(
      value,
      WGS,
      `${file} declares WGS = ${value}, expected ${WGS}`,
    );
    checked.push(file);
  }
  // Guard the guard: if the regex silently stops matching, this test would
  // pass vacuously while checking nothing.
  assert.ok(
    checked.length > 10,
    `expected many shaders to declare WGS, matched ${checked.length}`,
  );
});

test("strsv diagonal block order matches its shader", () => {
  assert.equal(
    wgslConst(source("strsv_invert_block"), "BLOCK_SIZE"),
    BLOCK_SIZE,
    "strsv_invert_block.wgsl BLOCK_SIZE !== BLOCK_SIZE",
  );
});

test("strsv step tile matches its shader", () => {
  assert.equal(
    wgslConst(source("strsv_step"), "TILE_ROWS"),
    STRSV_TILE_ROWS,
    "strsv_step.wgsl TILE_ROWS !== STRSV_TILE_ROWS",
  );
  assert.equal(
    wgslConst(source("strsv_step"), "BLOCK_SIZE"),
    BLOCK_SIZE,
    "strsv_step.wgsl BLOCK_SIZE !== BLOCK_SIZE",
  );
});

test("strsm_small block order and RHS grouping match its shader", () => {
  assert.equal(
    wgslConst(source("strsm_small"), "BLOCK_SIZE"),
    BLOCK_SIZE,
    "strsm_small.wgsl BLOCK_SIZE !== BLOCK_SIZE",
  );
  assert.equal(
    wgslConst(source("strsm_small"), "RHS_PER_WG"),
    STRSM_SMALL_RHS_PER_WG,
    "strsm_small.wgsl RHS_PER_WG !== STRSM_SMALL_RHS_PER_WG",
  );
});

test("dnrm2 partial layout matches both of its shaders", () => {
  for (const name of ["dnrm2", "reduction/scaledSumF64"]) {
    assert.equal(
      wgslConst(source(name), "PARTIAL_LEN"),
      DNRM2_PARTIAL_LEN,
      `${file(name)} PARTIAL_LEN !== DNRM2_PARTIAL_LEN`,
    );
  }
});

test("ssymv tile size matches its shader", () => {
  assert.equal(
    wgslConst(source("ssymv"), "TILE"),
    SSYMV_TILE,
    "ssymv.wgsl TILE !== SSYMV_TILE",
  );
});

test("2D helper kernels are dispatched at their declared workgroup size", () => {
  for (const name of ["symmetrize", "triangularize", "block_transfer"]) {
    assert.deepEqual(
      wgslWorkgroupSize(source(name)),
      [TILE_WG_2D, TILE_WG_2D],
      `${file(name)} @workgroup_size !== (${TILE_WG_2D}, ${TILE_WG_2D})`,
    );
  }
});
