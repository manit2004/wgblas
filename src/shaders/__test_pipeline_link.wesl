// Fixture: only tests/utils/test.pipeline.js uses it. Line 6 calls a
// function nothing declares, which the linker rejects before WebGPU sees it.

@compute @workgroup_size(1)
fn main() {
  let x = notDeclaredAnywhere(1.0);
}
