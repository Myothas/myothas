// The letter outlines and the logo, read from disk. The interactive page gets
// the same two objects pasted in by page.mjs, so voyage.mjs runs in a browser too.
import { readFileSync } from "node:fs";

const load = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
export const FONTS = load("./glyphs.json");
export const LOGO = load("./ankra-logo.json");
