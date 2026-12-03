// Fixture: only tests/utils/test.pipeline.js uses it. It links (the import
// resolves), but line 8 is a type error WebGPU reports, at a line of the
// linked module, which loadShader maps back to this file.
import package::f64::dekker::DD;

@compute @workgroup_size(1)
fn main() {
  let wrong: u32 = DD(1.0, 0.0).hi;
}
