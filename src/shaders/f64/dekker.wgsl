// Double-double arithmetic via Dekker's algorithm — an alternative to
// f64add.wgsl's bit-exact IEEE-754 emulation. Doesn't touch that path.
//
// A double-double number is a pair (hi, lo) of f32 with hi+lo approximating
// a higher-precision value, hi holding the leading bits and lo the rounding
// error hi lost. ~48 bits of mantissa vs f32's 24, less than real f64's 52.
//
// No bindings, no entry point — a library. The DD struct lives here; the
// rest of f64/ and every d* kernel import it (`import
// package::f64::dekker::DD;`), and WESL's linker emits it once per module.

struct DD {
  hi: f32,
  lo: f32,
}
