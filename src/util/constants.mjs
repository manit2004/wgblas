/**
 * Single source of truth for every constant the JS dispatch side shares with a
 * shader.
 *
 * WGSL has no import mechanism, so each shader necessarily declares its own
 * copy of these values. That makes them a silent-corruption hazard: change
 * `BM` in `sgemm_large.wgsl` without changing `BM_LARGE` here and the host
 * dispatches the wrong grid — too few workgroups computes part of the matrix
 * and reports success. Hoisting them here removes the JS-to-JS duplication;
 * `tests/utils/test.constants.js` closes the remaining JS-to-WGSL gap
 * by parsing the shader sources and asserting they still agree.
 *
 * Every export below names the shader declaration it mirrors. Changing one
 * means changing both, and the test will tell you if you forget.
 *
 * @module devdocs/utility-functions/constants
 */

// --- gemm block tiles ------------------------------------------------------

/** `BM` in sgemm_small.wgsl. */
export const BM_SMALL = 32;
/** `BN` in sgemm_small.wgsl. */
export const BN_SMALL = 32;
/** `BM` in sgemm_large.wgsl. */
export const BM_LARGE = 64;
/** `BN` in sgemm_large.wgsl. */
export const BN_LARGE = 64;

/**
 * The large tile only pays for its bigger workgroups once the problem needs at
 * least a 6x6 grid of them; below that the small tile wins. JS-only (no shader
 * counterpart) — it selects *which* shader runs, through `prefersLargeTile`
 * (util/tiles.mjs), which also keeps the small tile on any device where the
 * large one measured slower.
 */
export const LARGE_TILE_WORKGROUP_THRESHOLD = 36;

// --- 1D / reduction kernels ------------------------------------------------

/**
 * `const WGS: u32 = 64` — declared by every 1D and reduction shader, and the
 * workgroup size `calcWorkgroups` divides by for a 1D dispatch.
 */
export const WGS = 64;

/**
 * Rows per split-K chunk for the column-per-thread Level 2 kernels
 * (strmv_t.wgsl, sgemv_t.wgsl). JS-only: passed to the shader as a param.
 * Small enough that n=4096 gives 16 chunks (~65K threads in flight), large
 * enough that the reduce pass stays cheap.
 */
export const SPLITK_CHUNK_ROWS = 256;

/** `TILE` in ssymv.wgsl — side of the square tiles the stored triangle is cut into. */
export const SSYMV_TILE = 32;

// --- 2D helper kernels -----------------------------------------------------

/**
 * `@workgroup_size(8, 8)` in symmetrize.wgsl, triangularize.wgsl and
 * block_transfer.wgsl, and the size `calcWorkgroups` divides by per dimension
 * for a 2D dispatch.
 */
export const TILE_WG_2D = 8;

// --- triangular solve ------------------------------------------------------

/** `BLOCK_SIZE` in strsv_invert_block.wgsl — the diagonal block order. */
export const BLOCK_SIZE = 64;

/** `TILE_ROWS` in strsv_step.wgsl — remaining rows each workgroup updates. */
export const STRSV_TILE_ROWS = 64;
/** `RHS_PER_WG` in strsm_small.wgsl — right-hand sides solved per workgroup. */
export const STRSM_SMALL_RHS_PER_WG = 4;
/** `PARTIAL_LEN` in dnrm2.wgsl and reduction/scaledSumF64.wgsl — floats per workgroup partial (three DD sums + Inf/NaN flag). */
export const DNRM2_PARTIAL_LEN = 7;

/**
 * SPLITK_CHUNK_ROWS for the double-double kernels (dgemv_t.wgsl, dtrmv_t.wgsl). JS-only.
 * A DD row costs far more than an f32 one (five barriers per term in the
 * protected ops), so smaller chunks pay: more workgroups to hide barrier
 * latency, against a reduce pass that's still cheap next to the main one.
 * Must be a multiple of WGS (the kernels tile x by WGS rows).
 */
export const SPLITK_CHUNK_ROWS_DD = 64;
