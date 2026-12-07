/** @module devdocs/fuse/codegen */
// One WGSL kernel for a group of recorded elementwise ops. For
//
//   plan.sscal(n, a, x, 1);  plan.saxpy(n, b, x, 1, y, 1);
//
// it writes
//
//   for (var i = gid.x; i < p.n; i += stride) {
//     var r0 = v0[i * p.inc0];      // load each vector once...
//     var r1 = v1[i * p.inc1];
//     r0 = p.s0 * r0;               // sscal
//     r1 = p.s1 * r0 + r1;          // saxpy, reading the scaled x
//     v0[i * p.inc0] = r0;          // ...store the ones written
//     v1[i * p.inc1] = r1;
//   }
//
// Vectors become slots v0, v1, ... in order of first use, scalars s0, s1, ...
// in order of appearance; strides and scalars go in the uniform buffer, so the
// code, and the key naming it, depend only on which ops touch which slots.
// Same key, same code: the pipeline cache compiles each shape once.
import { OPS } from "./ops.mjs";

/**
 * @param {{ n: number, slots: { inc: number }[], ops: { kind: string, slotOf: Record<string, number>, scalars: Record<string, number> }[] }} group
 * @returns {{ key: string, code: string, scalars: number[], written: boolean[] }}
 */
export function generate(group) {
  const { slots, ops } = group;
  const n = slots.length;

  // A slot is loaded if something reads it before anything writes it, and
  // stored if anything writes it.
  const loaded = new Array(n).fill(false);
  const written = new Array(n).fill(false);
  for (const op of ops) {
    const spec = OPS[op.kind];
    for (const name of spec.reads) {
      const slot = op.slotOf[name];
      if (!written[slot]) loaded[slot] = true;
    }
    for (const name of spec.writes) written[op.slotOf[name]] = true;
  }

  const scalars = [];
  const bodyLines = [];
  const keyParts = [];
  for (const op of ops) {
    const spec = OPS[op.kind];
    const regs = Object.fromEntries(
      spec.operands.map((name) => [name, `r${op.slotOf[name]}`]),
    );
    const fields = {};
    for (const name of spec.scalars) {
      fields[name] = `p.s${scalars.length}`;
      scalars.push(op.scalars[name]);
    }
    bodyLines.push(`    ${spec.body(regs, fields)} // ${op.kind}`);
    keyParts.push(
      `${op.kind}(${spec.operands.map((name) => op.slotOf[name]).join(",")})`,
    );
  }
  const key = keyParts.join("|");

  const code = [
    `// wgblas fused kernel: ${key}`,
    ...slots.map(
      (_, i) =>
        `@group(0) @binding(${i}) var<storage, ${written[i] ? "read_write" : "read"}> v${i}: array<f32>;`,
    ),
    "struct Params {",
    "  n: u32,",
    ...slots.map((_, i) => `  inc${i}: u32,`),
    ...scalars.map((_, j) => `  s${j}: f32,`),
    "}",
    `@group(0) @binding(${n}) var<uniform> p: Params;`,
    "const WGS: u32 = 64u;",
    "@compute @workgroup_size(64)",
    "fn main(",
    "  @builtin(global_invocation_id) gid: vec3u,",
    "  @builtin(num_workgroups) nwg: vec3u,",
    ") {",
    "  for (var i = gid.x; i < p.n; i += nwg.x * WGS) {",
    ...slots.map((_, i) =>
      loaded[i]
        ? `    var r${i} = v${i}[i * p.inc${i}];`
        : `    var r${i} = 0.0;`,
    ),
    ...bodyLines,
    ...slots.flatMap((_, i) =>
      written[i] ? [`    v${i}[i * p.inc${i}] = r${i};`] : [],
    ),
    "  }",
    "}",
    "",
  ].join("\n");

  return { key, code, scalars, written };
}
