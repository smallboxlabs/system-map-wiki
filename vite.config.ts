import { defineConfig } from "vite";

// The page. It goes to dist/page, where the server takes it from.
export default defineConfig({
  root: "src/browser",
  base: "/",
  publicDir: false,
  build: {
    outDir: "../../dist/page",
    emptyOutDir: true,
    license: { fileName: "licenses.txt" }, // of everything of others that is in these files
    assetsInlineLimit: 0, // the server's content policy lets nothing in that isn't a file of ours
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 700, // all of the page is one file, and packed it is 160 kB on its way
  },
});
