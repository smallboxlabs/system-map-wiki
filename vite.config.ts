import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

/** Vite writes down the licenses of everything of others that is in the page, and leaves out what runs beside it. So those come here, in the same form. */
function besideThePage(): { listen: Plugin; writeDown: Plugin } {
  const folders = new Set<string>();
  return {
    listen: {
      name: "what-runs-beside-the-page",
      generateBundle(_, bundle) {
        for (const its of Object.values(bundle)) if (its.type === "chunk") for (const id of its.moduleIds) folders.add(/^.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+/.exec(id)?.[0] ?? "");
      },
    },
    writeDown: {
      name: "licenses-of-what-runs-beside-the-page",
      writeBundle({ dir }) {
        const list = path.join(dir!, LICENSES);
        const all = existsSync(list) ? readFileSync(list, "utf8") : "";
        const others = [...folders].filter(Boolean).sort().map((folder) => {
          const { name, version, license } = JSON.parse(readFileSync(path.join(folder, "package.json"), "utf8")) as Record<string, string>;
          const file = readdirSync(folder).find((f) => /^(?:licen[sc]e|copying)/i.test(f));
          return { name: `## ${name} - ${version}`, says: `(${license})\n\n${file ? `${readFileSync(path.join(folder, file), "utf8").trim()}\n` : ""}` };
        });
        writeFileSync(list, all + others.filter(({ name }) => !all.includes(`\n${name} `)).map(({ name, says }) => `\n${name} ${says}`).join(""));
      },
    },
  };
}

/** One package asks the page itself what a sign such as &amp; is, and there is no page for what runs beside it. It brings another way along, the one that Node takes. */
const withoutAPage: Plugin = { name: "without-a-page", enforce: "pre", resolveId: (id) => (id === "decode-named-character-reference" ? fileURLToPath(import.meta.resolve(id)) : null) };

/** What an AI in a chat reads to write a map. It is a file beside the page, so the page can copy it, and a hub can give it out. */
const forAnyAI: Plugin = {
  name: "for-any-ai",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "make.txt", source: readFileSync(path.join(import.meta.dirname, "docs/for-any-ai.md"), "utf8").replaceAll("\r\n", "\n") });
  },
};

const LICENSES = "licenses.txt";
const beside = besideThePage();

// The page, the two windows for somebody alone, in which they see their spare key and send a map, the one with all of their maps for a browser that they have connected, and the
// one to which the login of a company leads people back. They go to dist/page, where the server and a hub take them from.
export default defineConfig({
  root: "src/browser",
  base: "/",
  publicDir: false,
  build: {
    outDir: "../../dist/page",
    emptyOutDir: true,
    rolldownOptions: { input: ["src/browser/index.html", "src/browser/you.html", "src/browser/send.html", "src/browser/my.html", "src/browser/login.html"] },
    license: { fileName: LICENSES }, // of everything of others that is in these files
    assetsInlineLimit: 0, // the server's content policy lets nothing in that isn't a file of ours
    modulePreload: { polyfill: false },
  },
  plugins: [beside.writeDown, forAnyAI],
  worker: { plugins: () => [withoutAPage, beside.listen] },
});
