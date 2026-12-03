// The docs site's own script: TypeDoc's `customJs` (typedoc.json), served as
// assets/custom.js on every page. It brings the examples to life —
//
//   - JavaScript examples (code blocks that `import` something): an editor
//     and a ▶ Run button that runs the code against the real wgblas ES
//     modules (docs/dist/: only the routines it imports, and their
//     shaders), with what it logs shown below the block;
//   - HTML examples (code blocks that start `<!doctype html>`): an editor and
//     a ▶ Run button that renders the page in a sandboxed iframe below;
//
// and mounts the panels some pages ask for: the benchmark viewer (bench.js)
// and the browser test runner (browser-tests/).
//
// TypeDoc loads it with <script defer>, after the page is parsed, so a single
// pass at the bottom finds every block and panel.
(() => {
  "use strict";

  // ── Styles ─────────────────────────────────────────────────────────────

  // Top-left, clear of TypeDoc's own Copy button (top-right of every <pre>).
  const RUN_BUTTON_CSS =
    "position:absolute;top:10px;left:10px;right:auto;padding:2px 10px;" +
    "background:var(--color-link);color:var(--color-background);" +
    "border:none;border-radius:4px;font-size:12px;cursor:pointer;" +
    "font-weight:600;line-height:1.5;";
  const OUTPUT_CSS =
    "display:none;margin:4px 0 8px;padding:10px 14px;" +
    "background:var(--color-background-secondary);color:var(--color-text);" +
    "border-radius:4px;font-size:12px;line-height:1.6;white-space:pre-wrap;" +
    "max-height:240px;overflow:auto;border:1px solid var(--color-accent);";
  const PREVIEW_CSS =
    "display:none;width:100%;height:180px;margin:4px 0 8px;" +
    "background:var(--color-background);border-radius:4px;" +
    "border:1px solid var(--color-accent);";
  // CodeMirror sized to its content (scrolling past 400px). Once a block is
  // tall enough for that scrollbar, it would sit under TypeDoc's Copy button,
  // so Copy moves left — only on blocks with an editor in them.
  const EDITOR_CSS =
    ".CodeMirror{height:auto;border-radius:4px;font-family:inherit;font-size:13px;}" +
    ".CodeMirror-scroll{max-height:400px;}" +
    "pre:has(.CodeMirror) > button{right:28px;}";

  // ── Loading scripts and styles ─────────────────────────────────────────

  // The docs root, from this script's own URL (<root>/assets/custom.js).
  // Read now: document.currentScript is only set while the script runs.
  const DOCS_ROOT = document.currentScript.src.replace(/assets\/[^/]+$/, "");

  // Each script loads once: src → the promise of its loading.
  const scripts = new Map();

  function loadScript(src) {
    if (!scripts.has(src)) {
      scripts.set(
        src,
        new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = src;
          script.onload = resolve;
          script.onerror = () => reject(new Error(`failed to load ${src}`));
          document.head.append(script);
        }),
      );
    }
    return scripts.get(src);
  }

  function addStylesheet(href) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    document.head.append(link);
  }

  function addStyle(css) {
    const style = document.createElement("style");
    style.textContent = css;
    document.head.append(style);
  }

  // ── Theme ──────────────────────────────────────────────────────────────

  // TypeDoc's theme switch sets <html data-theme> to "light", "dark" or
  // "os"; "os" follows the system's preference.
  function isDark() {
    const theme = document.documentElement.dataset.theme;
    if (theme === "dark") return true;
    if (theme === "light") return false;
    return matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function onThemeChange(callback) {
    new MutationObserver(callback).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
  }

  // ── Editors ────────────────────────────────────────────────────────────

  // CodeMirror 5: a classic <script> build, so no bundler; pinned version.
  const CODEMIRROR = "https://unpkg.com/codemirror@5.65.21/";
  let codeMirrorLoaded = null;

  // Loads CodeMirror once, the first time a block asks for it.
  function loadCodeMirror() {
    codeMirrorLoaded ??= (async () => {
      addStylesheet(CODEMIRROR + "lib/codemirror.css");
      addStylesheet(CODEMIRROR + "theme/material-darker.css");
      addStyle(EDITOR_CSS);
      // In order: each mode builds on what comes before it (htmlmixed uses
      // the xml, javascript and css modes).
      for (const file of [
        "lib/codemirror.js",
        "mode/xml/xml.js",
        "mode/javascript/javascript.js",
        "mode/css/css.js",
        "mode/htmlmixed/htmlmixed.js",
      ])
        await loadScript(CODEMIRROR + file);
    })();
    return codeMirrorLoaded;
  }

  const editorTheme = () => (isDark() ? "material-darker" : "default");

  // Swaps a static, highlighted <code> block for an editor once CodeMirror
  // loads. Returns a function reading the current code: the static text
  // until then — or for good, if CodeMirror never loads — so Run works
  // either way.
  function makeEditable(code, mode) {
    let read = () => code.innerText;
    loadCodeMirror()
      .then(() => {
        const textarea = document.createElement("textarea");
        textarea.value = code.innerText;
        code.after(textarea);
        const editor = window.CodeMirror.fromTextArea(textarea, {
          mode,
          lineNumbers: true,
          theme: editorTheme(),
          viewportMargin: Infinity, // grow with the content
          tabSize: 2,
          indentUnit: 2,
        });
        code.style.display = "none";
        read = () => editor.getValue();
        onThemeChange(() => editor.setOption("theme", editorTheme()));
      })
      .catch((err) => console.error(`[wgblas] no editor: ${err.message}`));
    return () => read();
  }

  // A ▶ Run button on a block; onClick gets the button.
  function addRunButton(pre, onClick) {
    const button = document.createElement("button");
    button.textContent = "▶ Run";
    button.style.cssText = RUN_BUTTON_CSS;
    button.addEventListener("click", () => onClick(button));
    pre.append(button);
  }

  // ── JavaScript examples ────────────────────────────────────────────────

  // Examples are written as modules — `import { sgemm } from "wgblas/sgemm"`
  // — but an import can't run outside one, so each named import from wgblas
  // (or a subpath) is rewritten. Over HTTP it becomes a dynamic import of the
  // docs' own ES modules (docs/dist/, the npm package's dist/): one per
  // routine, carrying only that routine's shaders, plus init, GpuVector,
  // GpuMatrix and helpers. A name imported from the root ("wgblas") loads
  // the module that exports it, so a run fetches only what its example uses.
  // From disk (file://), where browsers won't load modules, it reads the
  // one-script bundle's global instead. Default and namespace imports aren't
  // rewritten (the examples don't use them).
  const WGBLAS_IMPORT =
    /import\s*\{([^}]+)\}\s*from\s*["'](wgblas(?:\/[^"']*)?)["'];?\n?/g;
  const DIST = DOCS_ROOT + "dist/";
  const AS_MODULES = location.protocol !== "file:";

  // The dist/ module for a name imported from the root; any name not listed
  // is a routine, in a module of its own name.
  const ROOT_MODULES = {
    init: "init",
    cleanup: "init",
    gpuName: "init",
    GpuVector: "GpuVector",
    GpuMatrix: "GpuMatrix",
    randomFloat32Array: "helpers",
    randomFloat64Array: "helpers",
    randomTriangularFloat32Array: "helpers",
    Complex32: "helpers",
    Complex32Array: "helpers",
    Complex64: "helpers",
    Complex64Array: "helpers",
  };
  // ...and for a subpath not named after its module ("wgblas/sgemm" is).
  const SUBPATH_MODULES = {
    "classes/GpuVector": "GpuVector",
    "classes/GpuMatrix": "GpuMatrix",
    "classes/Complex32": "helpers",
    "classes/Complex64": "helpers",
    random: "helpers",
  };
  function moduleFor(specifier, name) {
    if (specifier === "wgblas") return ROOT_MODULES[name] ?? name;
    const sub = specifier.slice("wgblas/".length);
    return SUBPATH_MODULES[sub] ?? sub;
  }

  function rewriteImports(source) {
    const modules = new Map(); // dist/ module → bindings it provides
    const body = source.replace(WGBLAS_IMPORT, (_, list, specifier) => {
      for (const item of list.split(",")) {
        const [name, alias] = item.trim().split(/\s+as\s+/);
        if (!name) continue;
        const module = moduleFor(specifier, name);
        if (!modules.has(module)) modules.set(module, new Set());
        modules.get(module).add(alias ? `${name}: ${alias}` : name);
      }
      return "";
    });
    if (modules.size === 0) return body;
    const imports = AS_MODULES
      ? [...modules].map(
          ([module, names]) =>
            `const { ${[...names].join(", ")} } = await import(${JSON.stringify(`${DIST}${module}.js`)});`,
        )
      : [
          `const { ${[...modules.values()].flatMap((n) => [...n]).join(", ")} } = window.wgblas;`,
        ];
    return `${imports.join("\n")}\n${body}`;
  }

  // Releases the example's GPU devices, from whichever build it ran against.
  async function releaseDevices() {
    if (AS_MODULES) (await import(`${DIST}init.js`)).cleanup();
    else window.wgblas?.cleanup();
  }

  // A logged value as text: typed arrays to 4 decimals, objects as JSON.
  function formatValue(value) {
    if (value instanceof Float32Array || value instanceof Float64Array)
      return `${value.constructor.name} [${Array.from(value, (v) => v.toFixed(4)).join(", ")}]`;
    if (typeof value === "object" && value !== null)
      return JSON.stringify(value);
    return String(value);
  }

  // console.table's data as a plain-text grid (rows of arrays or objects),
  // since the output panel is a <pre>, not DevTools' table.
  function formatTable(data) {
    if (!Array.isArray(data)) return formatValue(data);
    const rows = data.map((row) => {
      if (Array.isArray(row)) return row.map(formatValue);
      if (typeof row === "object" && row !== null)
        return Object.values(row).map(formatValue);
      return [formatValue(row)];
    });
    const columns = Math.max(0, ...rows.map((row) => row.length));
    const widths = Array.from({ length: columns }, (_, c) =>
      Math.max(0, ...rows.map((row) => (row[c] ?? "").length)),
    );
    return rows
      .map((row) =>
        row.map((cell, c) => (cell ?? "").padStart(widths[c])).join("  "),
      )
      .join("\n");
  }

  // Copies what's logged (console.log, warn, error, table) into `lines`,
  // still passing it on to the real console. Returns a function that puts
  // the console back.
  function captureConsole(lines) {
    const original = {
      log: console.log,
      warn: console.warn,
      error: console.error,
      table: console.table,
    };
    const capture =
      (method, prefix) =>
      (...args) => {
        lines.push(prefix + args.map(formatValue).join(" "));
        original[method].apply(console, args);
      };
    console.log = capture("log", "");
    console.warn = capture("warn", "⚠ ");
    console.error = capture("error", "❌ ");
    console.table = (data, ...rest) => {
      lines.push(formatTable(data));
      original.table.call(console, data, ...rest);
    };
    return () => Object.assign(console, original);
  }

  // The constructor of async functions: runs code as an async function's
  // body, so an example's top-level `await` works. Unlike a direct eval, the
  // code sees only globals, not this script's own variables.
  const AsyncFunction = (async () => {}).constructor;

  // Runs an example's code; resolves to what it logged, as text.
  async function runExample(source) {
    const lines = [];
    const restoreConsole = captureConsole(lines);
    try {
      await new AsyncFunction(rewriteImports(source))();
      return lines.length ? lines.join("\n") : "(no output)";
    } finally {
      restoreConsole();
      // A fresh GPU device for the next run.
      try {
        await releaseDevices();
      } catch {
        // already released
      }
    }
  }

  // Sets up a JavaScript example; returns whether `pre` is one.
  function setUpJsExample(pre) {
    const code = pre.querySelector("code");
    if (!code || !code.innerText.includes("import")) return false;

    const output = document.createElement("pre");
    output.style.cssText = OUTPUT_CSS;
    pre.after(output);
    const readCode = makeEditable(code, "javascript");

    addRunButton(pre, async (button) => {
      output.style.display = "block";
      if (!navigator.gpu) {
        output.textContent = "⚠ WebGPU is not supported in this browser.";
        return;
      }
      button.disabled = true;
      button.textContent = "⏳ Running…";
      output.textContent = "";
      try {
        if (!AS_MODULES) await loadScript(DOCS_ROOT + "wgblas.browser.js");
        output.textContent = await runExample(readCode());
      } catch (err) {
        output.textContent = `❌ ${err.message}`;
      } finally {
        button.disabled = false;
        button.textContent = "▶ Run";
      }
    });
    return true;
  }

  // ── HTML examples ──────────────────────────────────────────────────────

  // The page with a <style> matching the site's theme: the iframe's document
  // doesn't inherit this page's CSS.
  function withPreviewTheme(html) {
    const style = isDark()
      ? "<style>html,body{background:#1e1e1e;color:#e6e6e6;color-scheme:dark;}</style>"
      : "<style>html,body{background:#ffffff;color:#1b1b1b;color-scheme:light;}</style>";
    return /<head[^>]*>/i.test(html)
      ? html.replace(/<head[^>]*>/i, (head) => head + style)
      : style + html;
  }

  // The page loading wgblas from these docs rather than unpkg: unpkg serves
  // the latest npm release, the docs their own build, which an example on
  // them was written against. Over HTTP only (the modules need it).
  const UNPKG_DIST = /https:\/\/unpkg\.com\/wgblas\/dist\//g;
  function withDocsBuild(html) {
    return AS_MODULES ? html.replace(UNPKG_DIST, DIST) : html;
  }

  // Sets up an HTML example; returns whether `pre` is one.
  function setUpHtmlExample(pre) {
    const code = pre.querySelector("code.html");
    if (!code || !/^\s*<!doctype html>/i.test(code.innerText)) return false;

    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.title = "Live preview";
    frame.style.cssText = PREVIEW_CSS;
    pre.after(frame);
    const readCode = makeEditable(code, "htmlmixed");

    addRunButton(pre, (button) => {
      frame.style.display = "block";
      // Setting srcdoc again reloads the frame: each click runs it afresh.
      frame.srcdoc = withPreviewTheme(withDocsBuild(readCode()));
      button.textContent = "↻ Re-run";
    });
    return true;
  }

  // ── Panels ─────────────────────────────────────────────────────────────

  // The benchmark viewer (bench.js, at the docs root), on the pages with one
  // of its panels: benchmarks/results and benchmarks/roofline.
  function mountBenchmarkViewer() {
    if (!document.querySelector("[data-wgblas-bench], [data-wgblas-roofline]"))
      return;
    loadScript(DOCS_ROOT + "bench.js").catch((err) =>
      console.error(`[wgblas] no benchmark viewer: ${err.message}`),
    );
  }

  // The browser test runner (browser-tests/ at the docs root, built by
  // scripts/copy-docs-assets.mjs) in a frame, on the tests/browser page. It
  // follows the docs' light/dark theme, live.
  function mountTestRunner(box) {
    const url = DOCS_ROOT + "browser-tests/index.html";
    const theme = () => document.documentElement.dataset.theme || "os";

    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Open the test runner in a tab of its own";
    const linkLine = document.createElement("p");
    linkLine.append(link);

    const frame = document.createElement("iframe");
    // The theme goes in the fragment: some servers redirect the page's URL
    // (`npx serve` drops ".html"), keeping a fragment but not a query.
    frame.src = `${url}#theme=${theme()}`;
    frame.title = "wgblas browser tests";
    frame.allow = "clipboard-write";
    frame.style.cssText =
      "width:100%;height:80vh;border:1px solid var(--color-accent);border-radius:8px;";

    box.append(linkLine, frame);
    onThemeChange(() => {
      try {
        frame.contentDocument.documentElement.dataset.theme = theme();
      } catch {
        // Not loaded yet, or opened from disk (file://), where this page
        // can't reach into the frame: it keeps the theme it started with.
      }
    });
  }

  // ── Start ──────────────────────────────────────────────────────────────

  for (const pre of document.querySelectorAll("pre"))
    setUpHtmlExample(pre) || setUpJsExample(pre);
  mountBenchmarkViewer();
  document.querySelectorAll("[data-wgblas-tests]").forEach(mountTestRunner);
})();
