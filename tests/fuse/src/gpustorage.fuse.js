// fuse() with GpuVectors: the same plans as test.fuse.js, the vectors kept
// on the GPU and updated in place, compared with the separate calls on host
// arrays.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { init, cleanup, GpuVector } from "wgblas";
import { fuse } from "wgblas/fuse";
import { sscal } from "wgblas/sscal";
import { getPowerPreference } from "../../helpers/device.js";
import { withGpuResources } from "../../helpers/gpustorage.js";
import {
  pool,
  args,
  separately,
  tolerance,
  farthest,
  sameBits,
  planArb,
} from "../helpers.js";
import edgeCases from "../edge-cases.json" with { type: "json" };

const NUM_RUNS = 10;

let device;
before(async () => {
  device = await init({ powerPreference: getPowerPreference() });
});
after(() => {
  cleanup();
});

// Records `calls` on a new plan over GpuVector copies of `inputs`, runs it,
// and checks every vector against the separate calls on the host arrays.
// Resolves to the plan's kernel count.
async function checkPlanOnGpu(n, calls, inputs) {
  const expected = await separately(device, n, calls, inputs);
  const tol = tolerance(calls, expected.largest);

  const factories = Object.fromEntries(
    inputs.map((v, k) => [k, () => GpuVector.from(v)]),
  );
  return withGpuResources(factories, async (resources) => {
    const gpu = inputs.map((_, k) => resources[k]);
    const plan = fuse(device);
    for (const c of calls) plan[c.kind](...args(c, n, gpu));
    const { values, kernels } = await plan.run();

    assert.equal(values.size, 0, "GpuVectors are updated, not returned");
    for (const [k, g] of gpu.entries()) {
      const miss = farthest(await g.read(), expected.values[k], tol);
      assert.equal(miss, null, `vector ${k}, ${miss}`);
    }
    return kernels;
  });
}

test("fuse: random plans match the separate calls (GPU-resident)", async () => {
  await fc.assert(
    fc.asyncProperty(planArb, fc.integer(), async ({ n, calls }, seed) => {
      await checkPlanOnGpu(n, calls, pool(n, seed));
    }),
    { numRuns: NUM_RUNS },
  );
});

test("fuse edge cases (GPU-resident)", async (t) => {
  for (const tc of edgeCases)
    await t.test(tc.label, async () => {
      // A GpuVector can't be empty: n = 0 plans run on one-element vectors.
      const kernels = await checkPlanOnGpu(
        tc.n,
        tc.calls,
        pool(Math.max(tc.n, 1), 1),
      );
      assert.equal(kernels, tc.kernels);
    });
});

test("fuse: host arrays and GpuVectors mix in one plan", async () => {
  const n = 1000;
  const [a, b] = pool(n, 1);
  await withGpuResources({ g: () => GpuVector.from(b) }, async ({ g }) => {
    const { values, kernels } = await fuse(device)
      .sscal(n, 3, a, 1)
      .sscal(n, 0.5, g, 1)
      .run();
    assert.equal(kernels, 1);
    assert.ok(sameBits(values.get(a), (await sscal(device, n, 3, a, 1)).x));
    assert.ok(sameBits(await g.read(), (await sscal(device, n, 0.5, b, 1)).x));
  });
});

test("fuse: x and y must both be host arrays or both GpuVectors", async () => {
  const x = new Float32Array(8);
  await withGpuResources(
    { gy: () => GpuVector.from(new Float32Array(8)) },
    async ({ gy }) => {
      assert.throws(
        () => fuse(device).scopy(8, x, 1, gy, 1),
        /x and y must be the same type/,
      );
    },
  );
});

test("fuse: a Float64Array-backed GpuVector is rejected", async () => {
  await withGpuResources(
    { g: () => GpuVector.from(new Float64Array(4)) },
    async ({ g }) => {
      assert.throws(
        () => fuse(device).sscal(4, 2, g, 1),
        /Float32Array-backed GpuVector/,
      );
    },
  );
});
