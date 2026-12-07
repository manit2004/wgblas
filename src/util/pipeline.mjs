/** @module devdocs/utility-functions/pipeline */

// WeakMap keyed by GPUDevice so pipelines are released automatically when the device is destroyed.
const _pipelines = new WeakMap();

/**
 * Returns a cached `GPUComputePipeline` for the given shader, compiling it on first use.
 * Pipelines are cached per device so reinitialization (new device) always recompiles.
 * @param {GPUDevice} device
 * @param {string} shaderName - the shader's path under `src/shaders`, without extension
 *   (e.g. `"sscal"`, `"reduction/sumF64"`). A shader that uses another file's code says so
 *   with WESL `import`s (see `shaders/link.mjs`), so one name is the whole program.
 * @param {string} [entryPoint="main"] - which `@compute` function to run. Every module has
 *   exactly one, so this is optional: left at `"main"`, it's omitted from the pipeline
 *   descriptor and WebGPU picks the module's sole entry point, whatever it's named.
 * @returns {Promise<GPUComputePipeline>}
 */
export async function getPipeline(device, shaderName, entryPoint = "main") {
  if (!_pipelines.has(device)) {
    _pipelines.set(device, new Map());
  }
  const byName = _pipelines.get(device);
  const key = `${shaderName}::${entryPoint}`;
  if (!byName.has(key)) {
    // Cache the in-flight promise (not its resolved value) so a concurrent
    // call awaits the same compile instead of starting a duplicate one;
    // drop the entry on failure so a later call can retry.
    const pending = loadShader(device, shaderName, entryPoint).catch((err) => {
      byName.delete(key);
      throw err;
    });
    byName.set(key, pending);
  }
  return byName.get(key);
}

/**
 * Returns a cached `GPUComputePipeline` for WGSL generated at runtime (the
 * fused kernels of `fuse.mjs`), compiling it on first use. `key` names the
 * program: callers derive it from what the code is generated from, so equal
 * keys mean equal code, and a cache hit never compiles. Cached per device
 * like {@link getPipeline}, in its own namespace.
 * @param {GPUDevice} device
 * @param {string} key - names the generated program
 * @param {string} code - the program, plain WGSL (no WESL imports)
 * @returns {Promise<GPUComputePipeline>}
 */
export async function getPipelineForCode(device, key, code) {
  if (!_pipelines.has(device)) {
    _pipelines.set(device, new Map());
  }
  const byName = _pipelines.get(device);
  const cacheKey = `generated::${key}`;
  if (!byName.has(cacheKey)) {
    const pending = compile(device, `fused ${key}`, code, {
      source: `the generated kernel ${key}`,
    }).catch((err) => {
      byName.delete(cacheKey);
      throw err;
    });
    byName.set(cacheKey, pending);
  }
  return byName.get(cacheKey);
}

/**
 * The WGSL for `shaderName`, linked. In the browser, from the bundle's registry
 * (`shaders/index.mjs`'s `shaderSources`, linked when the bundle was built); in
 * Node.js, linked from the files on disk (`shaders/link.mjs`), which also maps
 * compile errors back to the WESL file and line they're in.
 * @param {string} shaderName
 * @returns {Promise<{ code: string, locate?: Function }>}
 */
async function loadCode(shaderName) {
  // Check for Node.js explicitly — `window` is undefined in Web Workers too, so it's not a reliable signal.
  if (typeof process === "undefined" || !process.versions?.node) {
    const { shaderSources } = await import("../shaders/index.mjs");
    const code = shaderSources[shaderName];
    if (!code)
      throw new Error(`Shader "${shaderName}" not found in browser bundle.`);
    return { code };
  }
  const { linkShader } = await import("../shaders/link.mjs");
  return linkShader(shaderName);
}

/**
 * Compiles a shader into a `GPUComputePipeline`. Throws with each error's file and
 * line if compilation fails, rather than surfacing a raw GPU error. Uses `layout: "auto"`
 * so the pipeline derives its bind group layout from the shader — no manual layout
 * definition needed.
 * @param {GPUDevice} device
 * @param {string} shaderName - the shader's path under `src/shaders`, without extension
 * @param {string} [entryPoint="main"] - which `@compute` function in the module to run
 * @returns {Promise<GPUComputePipeline>}
 * @throws {Error} if the shader doesn't link or has compilation errors
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/GPUDevice/createShaderModule GPUDevice.createShaderModule()}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/GPUShaderModule/getCompilationInfo GPUShaderModule.getCompilationInfo()}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/GPUDevice/createComputePipeline GPUDevice.createComputePipeline()}
 */
export async function loadShader(device, shaderName, entryPoint = "main") {
  const { code, locate } = await loadCode(shaderName);
  return compile(device, shaderName, code, {
    locate,
    entryPoint,
    source: `the linked ${shaderName}`,
  });
}

// The compile half of loadShader, shared with getPipelineForCode: a module
// from `code`, its errors reported by file and line (through `locate`, when
// the code was linked from files; otherwise as lines of `source`), then the
// pipeline.
async function compile(
  device,
  shaderName,
  code,
  { locate, entryPoint = "main", source = shaderName } = {},
) {
  const shaderModule = device.createShaderModule({ label: shaderName, code });

  // GPUCompilationMessage: https://developer.mozilla.org/en-US/docs/Web/API/GPUCompilationMessage
  const info = await shaderModule.getCompilationInfo();
  const messages = locate
    ? locate(info)
    : info.messages.map((m) => ({
        type: m.type,
        message: m.message,
        where: `line ${m.lineNum} of ${source}`,
      }));
  const errors = messages.filter((m) => m.type === "error");
  if (errors.length > 0) {
    throw new Error(
      `Shader "${shaderName}" compilation failed:\n${errors.map((m) => `  ${m.where}: ${m.message}`).join("\n")}`,
    );
  }

  // Omit entryPoint when it's the default "main" rather than always passing it explicitly —
  // this project's WebGPU backend is unstable (intermittent multi-minute hangs and wrong
  // results, confirmed by bisection) when entryPoint is set explicitly, even to the shader's
  // only/correct entry point. Auto-detecting the single entry point is the stable path.
  const compute =
    entryPoint === "main"
      ? { module: shaderModule }
      : { module: shaderModule, entryPoint };
  const pipeline = device.createComputePipeline({
    label: shaderName,
    layout: "auto",
    compute,
  });

  pipeline._shaderModule = shaderModule; // anchor — GC'd shaderModule crashes native pipeline

  return pipeline;
}
