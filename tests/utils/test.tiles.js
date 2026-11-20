// Which sgemm kernel a device runs (src/util/tiles.mjs): large tiles only for
// outputs big enough to fill the GPU, and only on devices where the large
// tile measured faster than the small one.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  largeTileGridFits,
  largeTileWins,
  prefersLargeTile,
} from "../../src/util/tiles.mjs";
import {
  BM_LARGE,
  LARGE_TILE_WORKGROUP_THRESHOLD,
} from "../../src/util/constants.mjs";

// The smallest square output whose 64×64-tile grid reaches the threshold,
// and the largest one below it.
const tiles = Math.ceil(Math.sqrt(LARGE_TILE_WORKGROUP_THRESHOLD));
const side = tiles * BM_LARGE;
const below = (tiles - 1) * BM_LARGE;

test("largeTileGridFits needs a big enough grid of large tiles", () => {
  assert.equal(largeTileGridFits(side, side), true);
  assert.equal(largeTileGridFits(below, below), false);
  assert.equal(largeTileGridFits(4096, 4096), true);
  // The grid counts tiles in both directions: a wide, short output too.
  assert.equal(largeTileGridFits(BM_LARGE, side * side), true);
});

test("prefersLargeTile doesn't measure for a small output", async () => {
  // A stand-in with no GPU behind it: measuring would throw, so a false
  // answer that didn't touch it shows the small output skipped the
  // measurement.
  assert.equal(await prefersLargeTile({}, below, below), false);
});

test("largeTileWins measures once per device and remembers", async (t) => {
  const { init, cleanup } = await import("wgblas");
  const { getPowerPreference } = await import("../helpers/device.js");
  const device = await init({ powerPreference: getPowerPreference() });
  t.after(() => cleanup());
  const first = largeTileWins(device);
  const second = largeTileWins(device); // concurrent: the same measurement
  assert.equal(first, second);
  const wins = await first;
  assert.equal(typeof wins, "boolean");
  assert.equal(await largeTileWins(device), wins);
  assert.equal(await prefersLargeTile(device, 4096, 4096), wins);
  assert.equal(await prefersLargeTile(device, below, below), false);
});

test("a failed measurement falls back to the large tile", async () => {
  // A device whose pipelines can't be built: the measurement throws, and the
  // decision falls back to the grid size alone, as before measuring.
  const broken = {
    createShaderModule() {
      throw new Error("no GPU");
    },
    createComputePipeline() {
      throw new Error("no GPU");
    },
    createComputePipelineAsync() {
      throw new Error("no GPU");
    },
  };
  assert.equal(await largeTileWins(broken), true);
});
