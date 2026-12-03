// For `make example-<routine>-web` and `make example-web`: Vite serves the
// examples' web/<routine>.html pages with their unpkg imports pointed at this
// checkout's dist/ (npm run build:browser), as the docs site's preview does,
// so a page runs against the local build rather than the latest npm release.
const UNPKG_DIST = /https:\/\/unpkg\.com\/wgblas\/dist\//g;

export default {
  plugins: [
    {
      name: "wgblas-local-dist",
      // "pre": before Vite moves inline module scripts out of the page.
      transformIndexHtml: {
        order: "pre",
        handler: (html) => html.replace(UNPKG_DIST, "/dist/"),
      },
    },
  ],
};
