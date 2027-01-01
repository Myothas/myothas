// node scripts/page.mjs <calendar.json> <outDir>
//
// Packs the interactive ship, https://myothas.ankra.page, into one file: the page,
// the drawing code, the outlines and a calendar to fall back on. In the browser it
// asks GitHub for the newest calendar, so it only needs publishing when it changes:
//   ankra pages deploy <outDir> --site myothas --access public
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FONTS, LOGO } from "./assets.mjs";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const json = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");

function renderPage(days) {
  const voyage = read("./voyage.mjs")
    .replace(/^import .*$/gm, "")
    .replace(/^export /gm, "");
  const code = `const FONTS = ${json(FONTS)};\nconst LOGO = ${json(LOGO)};\nconst SAVED = ${json(days)};\n${voyage}\n${read("./page.js")}`;
  return read("./page.html").replace("/* CODE */", () => code);
}

const [calendar, outDir] = process.argv.slice(2);
if (!calendar || !outDir) throw new Error("usage: node scripts/page.mjs <calendar.json> <outDir>");
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "index.html"), renderPage(JSON.parse(readFileSync(calendar, "utf8"))));
writeFileSync(join(outDir, "_access"), "public\n");
