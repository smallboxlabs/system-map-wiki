// Measures our own letters in a real browser, and writes src/drawing/letters.ts. Run it when a typeface changes: node tests/browser/letters.mjs
// A browser test looks whether the table still holds.

import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const at = (file) => new URL(`../../node_modules/@fontsource-variable/${file}`, import.meta.url);
const font = (name, file) => `@font-face{font-family:${name};font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(at(file)).toString("base64")})}`;
const LETTERS = [...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)), ..."ßæøœłđðþıÆØŒŁĐÐÞ’‘“”„…–·€£«»¿¡×°§"].join("");

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<style>${font("Inter", "inter/files/inter-latin-wght-normal.woff2")}${font("InterExt", "inter/files/inter-latin-ext-wght-normal.woff2")}${font("Newsreader", "newsreader/files/newsreader-latin-wght-normal.woff2")}${font("NewsreaderExt", "newsreader/files/newsreader-latin-ext-wght-normal.woff2")}</style>`);
const table = await page.evaluate(async (letters) => {
  const looks = { name: "600 1000px Inter, InterExt", duty: "400 1000px Newsreader, NewsreaderExt", say: "400 1000px Inter, InterExt" };
  const pen = document.createElement("canvas").getContext("2d");
  const out = {};
  for (const [look, font] of Object.entries(looks)) {
    await Promise.all(font.replace(/^.*px /, "").split(", ").map((f) => document.fonts.load(font.replace(/px .*/, `px ${f}`), letters)));
    pen.font = font;
    out[look] = [...letters].map((l) => Math.round(pen.measureText(l).width));
  }
  return out;
}, LETTERS);
await browser.close();

const rows = Object.entries(table).map(([look, widths]) => `  ${look}: [${widths.join(", ")}],`).join("\n");
writeFileSync(new URL("../../src/drawing/letters.ts", import.meta.url), `// How wide every letter is, in thousandths of its size. Made by tests/browser/letters.mjs from the typefaces that the page uses.

export const LETTERS = ${JSON.stringify(LETTERS)};

export const WIDTHS = {
${rows}
};
`);
console.log(Object.entries(table).map(([l, w]) => `${l}: ${w.length} letters, a=${w[65]} M=${w[45]} space=${w[0]}`).join("\n"));
