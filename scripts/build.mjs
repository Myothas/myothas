// node scripts/build.mjs <login> <outDir> [lastGood.json]
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fetchCalendar } from "./calendar.mjs";
import { renderVoyage } from "./voyage.mjs";

const [login, outDir, lastGood] = process.argv.slice(2);
if (!login || !outDir) throw new Error("usage: node scripts/build.mjs <login> <outDir> [lastGood.json]");

let days;
try {
  days = await fetchCalendar(login);
} catch (error) {
  if (!lastGood || !existsSync(lastGood)) throw error;
  console.log(`::warning::GitHub did not answer (${error.message}), drawing the last good calendar`);
  days = JSON.parse(await readFile(lastGood, "utf8"));
}

await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, "calendar.json"), JSON.stringify(days));
for (const theme of ["dark", "light"]) {
  for (const still of [false, true]) {
    const name = `voyage-${theme}${still ? "-still" : ""}.svg`;
    const svg = renderVoyage(days, theme, { still });
    await writeFile(join(outDir, name), svg);
    console.log(`${name} ${(svg.length / 1024).toFixed(0)} KB`);
  }
}
