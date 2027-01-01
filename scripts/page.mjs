// Packs the interactive ship into one file: the page, the drawing code, the
// outlines and a calendar to start from. In the browser it asks for the newest one.
import { readFileSync } from "node:fs";
import { FONTS, LOGO } from "./assets.mjs";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const json = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");

export function renderPage(days) {
  const voyage = read("./voyage.mjs")
    .replace(/^import .*$/gm, "")
    .replace(/^export /gm, "");
  const code = `const FONTS = ${json(FONTS)};\nconst LOGO = ${json(LOGO)};\nconst SAVED = ${json(days)};\n${voyage}\n${read("./page.js")}`;
  return read("./page.html").replace("/* CODE */", () => code);
}
