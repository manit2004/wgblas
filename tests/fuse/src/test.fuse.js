// fuse() with host arrays: a plan's results must be the separate calls'
// results, to rounding (see ../helpers.js), and each recorded call must be
// checked as its routine checks it.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { init, cleanup } from "wgblas";
import { fuse } from "wgblas/fuse";
import { sscal } from "wgblas/sscal";
import { srotm } from "wgblas/srotm";
import { getPowerPreference } from "../../helpers/device.js";
import { loadParam, runValidation } from "../../helpers/validation.js";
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

const NUM_RUNS = 30;

let device;
before(async () => {
  device = await init({ powerPreference: getPowerPreference() });
});
after(() => {
  cleanup();
});

// Records `calls` on a new plan over `inputs`, runs it, and checks every
// vector against the separate calls. Resolves to the plan's kernel count.
async function checkPlan(n, calls, inputs) {
  const before = inputs.map((v) => v.slice());
  const expected = await separately(device, n, calls, inputs);
  const tol = tolerance(calls, expected.largest);

  const plan = fuse(device);
  for (const c of calls) plan[c.kind](...args(c, n, inputs));
  const { values, kernels } = await plan.run();

  inputs.forEach((v, k) => {
    assert.ok(sameBits(v, before[k]), `plan modified input ${k}`);
    const got = values.get(v) ?? v; // not written: unchanged
    const miss = farthest(got, expected.values[k], tol);
    assert.equal(miss, null, `vector ${k}, ${miss}`);
  });
  return kernels;
}

// --- Validation: each method against its routine's specs ----------------

const specs = {
  device: loadParam("device"),
  n: loadParam("n"),
  incx: loadParam("incx"),
  incy: loadParam("incy"),
  alpha: loadParam("alpha"),
  x: loadParam("x"),
  y: loadParam("y"),
  c: loadParam("cosine"),
  s: loadParam("s"),
  param: loadParam("param"),
};
const { device: d, n, incx, incy, alpha, x, y, c, s, param } = specs;

// The specs each routine's own validation test uses, and the call through
// the plan (run, so the edge cases go all the way to the GPU). async: a plan
// method throws as it's called, and runValidation expects a rejection.
const validation = {
  sscal: [
    { device: d, n, incx, alpha, x },
    async (a) => fuse(a.device).sscal(a.n, a.alpha, a.x, a.incx).run(),
  ],
  saxpy: [
    { device: d, n, incx, incy, alpha, x, y },
    async (a) =>
      fuse(a.device).saxpy(a.n, a.alpha, a.x, a.incx, a.y, a.incy).run(),
  ],
  scopy: [
    { device: d, n, incx, incy, x, y },
    async (a) => fuse(a.device).scopy(a.n, a.x, a.incx, a.y, a.incy).run(),
  ],
  sswap: [
    { device: d, n, incx, incy, x, y },
    async (a) => fuse(a.device).sswap(a.n, a.x, a.incx, a.y, a.incy).run(),
  ],
  srot: [
    { device: d, n, incx, incy, x, y, c, s },
    async (a) =>
      fuse(a.device).srot(a.n, a.x, a.incx, a.y, a.incy, a.c, a.s).run(),
  ],
  srotm: [
    { device: d, n, incx, incy, x, y, param },
    async (a) =>
      fuse(a.device).srotm(a.n, a.x, a.incx, a.y, a.incy, a.param).run(),
  ],
};
for (const [name, [routineSpecs, call]] of Object.entries(validation))
  test(`fuse ${name} validation`, async (t) => {
    await runValidation(t, routineSpecs, call, { device });
  });

test("fuse: checks a plan makes that the routines don't", () => {
  const plan = fuse(device);
  const v = new Float32Array(8);
  assert.throws(
    () => plan.sswap(4, v, 1, v, 2),
    /same vector is passed twice with different strides/,
  );
  assert.equal(plan._ops.length, 0, "a rejected call is not recorded");
});

// --- Results --------------------------------------------------------------

test("fuse: random plans match the separate calls", async () => {
  await fc.assert(
    fc.asyncProperty(planArb, fc.integer(), async ({ n, calls }, seed) => {
      await checkPlan(n, calls, pool(n, seed));
    }),
    { numRuns: NUM_RUNS },
  );
});

// Hand-picked plans from edge-cases.json, each with the kernels it should
// become. Expected values come live from the separate calls.
test("fuse edge cases", async (t) => {
  for (const tc of edgeCases)
    await t.test(tc.label, async () => {
      const kernels = await checkPlan(tc.n, tc.calls, pool(tc.n, 1));
      assert.equal(kernels, tc.kernels);
    });
});

test("fuse: more vectors than the device binds split the kernel", async () => {
  const n = 500;
  const limit = device.limits.maxStorageBuffersPerShaderStage;
  const vs = Array.from({ length: limit + 1 }, (_, i) =>
    new Float32Array(n).fill(i),
  );
  const plan = fuse(device);
  for (let i = 0; i < limit; i++) plan.scopy(n, vs[i], 1, vs[i + 1], 1);
  const { values, kernels } = await plan.run();
  assert.equal(kernels, 2);
  for (const v of vs.slice(1)) assert.ok(values.get(v).every((e) => e === 0));
});

test("fuse: one kernel shape, new scalars each run", async () => {
  const n = 300;
  const [x] = pool(n, 3);
  for (const alpha of [2, -0.25, 7]) {
    const { values } = await fuse(device).sscal(n, alpha, x, 1).run();
    assert.ok(sameBits(values.get(x), (await sscal(device, n, alpha, x, 1)).x));
  }
});

test("fuse: an empty plan runs no kernels", async () => {
  assert.deepEqual(await fuse(device).run(), { values: new Map(), kernels: 0 });
});

test("fuse: srotm reads param when the call is recorded", async () => {
  const n = 200;
  const [x, y] = pool(n, 5);
  const param = Float32Array.of(-1, 0.5, -0.25, 2, 1.5);
  const plan = fuse(device).srotm(n, x, 1, y, 1, param);
  const expected = await srotm(device, n, x, 1, y, 1, param);
  param.fill(0); // too late to change the recorded call
  const { values } = await plan.run();
  assert.ok(sameBits(values.get(x), expected.x));
  assert.ok(sameBits(values.get(y), expected.y));
});
