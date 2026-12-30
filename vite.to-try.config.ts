// The example that everybody can try online, as files that any website can give out. There is no server of ours behind them, so src/browser/to-try.ts
// stands in the place of server.ts, and not-sent.ts in the place of sent.ts, and the map and its questions come inside the page.
//
//   npm run to-try -- --outDir <where the files go>
//
// On our website they are in the folder /system-map-wiki/example. For another one: --base /another/folder/

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { defineConfig, mergeConfig, type Plugin } from "vite";
import { read, readQuestions } from "./src/core/index.ts";
import { openProject } from "./src/files/index.ts";
import thePage from "./vite.config.ts";

const EXAMPLE = "examples/old-and-new";
const FOLDER = "/system-map-wiki/example/";

/** The same as the server's, and stricter: with it a page can't ask or send anything, wherever it stands. */
const POLICY = ["default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'self'", "img-src 'self'", "base-uri 'none'", "form-action 'none'"].join("; ");

const texts = await openProject(path.resolve(EXAMPLE)).read();
const [{ map, wrong }, asked] = [read(texts.map), readQuestions(texts.questions)];
if (wrong.length || asked.wrong.length) throw new Error(`${EXAMPLE} has a mistake in it. Look at it first: npx system-map-wiki check`);
const everything = { map, wrong: [], questions: asked.questions, shared: false, you: "", sent: "" };

/** Every page has an address, and its title stands in the tab. A question has the title of the place where somebody has asked it, as in the app. */
const pages = [...map.parts, ...map.arrows, ...map.events];
const PAGES: { address: string; title: string }[] = [
  ...pages.map(({ page, title }) => ({ address: page, title })),
  ...asked.questions.map((q) => ({ address: `questions/${q.id}`, title: pages.find((p) => p.page === q.at)?.title ?? "" })),
  ...["questions", "about", "instructions"].map((address) => ({ address, title: "" })),
];

/** A website without a server of ours finds a page only when there is a file for it. So the same page is written down once for every address. */
const onePageForEveryAddress: Plugin = {
  name: "one-page-for-every-address",
  transformIndexHtml: () => [
    { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: POLICY }, injectTo: "head-prepend" },
    { tag: "meta", attrs: { name: "robots", content: "noindex" }, injectTo: "head-prepend" }, // whoever searches finds the page of the app, and that one leads here
  ],
  writeBundle({ dir }) {
    const its = (file: string) => path.join(dir!, file);
    const page = readFileSync(its("index.html"), "utf8").replace(/<noscript>.*?<\/noscript>/, "<noscript>This page needs JavaScript.</noscript>");
    const called = (title: string) => page.replace(/<title>.*?<\/title>/, () => `<title>${title ? `${title} · ${map.name}` : map.name}</title>`);
    writeFileSync(its("index.html"), called(""));
    for (const { address, title } of PAGES) {
      mkdirSync(path.dirname(its(address)), { recursive: true });
      writeFileSync(its(`${address}.html`), called(title));
    }
  },
};

export default mergeConfig(
  thePage,
  defineConfig({
    base: FOLDER,
    define: { THE_EXAMPLE: JSON.stringify(everything) },
    resolve: { alias: [{ find: "./server.ts", replacement: path.resolve("src/browser/to-try.ts") }, { find: "./sent.ts", replacement: path.resolve("src/browser/not-sent.ts") }] },
    build: {
      emptyOutDir: false, // whoever names another folder by mistake loses nothing
    },
    plugins: [onePageForEveryAddress],
  }),
);
