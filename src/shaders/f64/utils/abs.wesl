import package::f64::dekker::DD;

// |a| for a double-double pair. Negation is exact (no rounding), so this is
// just a sign flip on both components — hi alone determines the pair's sign.
fn ddAbs(a: DD) -> DD {
  if (a.hi < 0.0) {
    return DD(-a.hi, -a.lo);
  }
  return a;
}
