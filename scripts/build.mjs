// GITHUB_TOKEN=... node scripts/build.mjs <login> <outDir> [lastGood.json]
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fetchCalendar } from "./calendar.mjs";
import { renderVoyage } from "./voyage.mjs";

const [login, outDir, lastGood] = process.argv.slice(2);
if (!login || !outDir) throw new Error("usage: node scripts/build.mjs <login> <outDir> [lastGood.json]");

// An old calendar covers a bad night, not a broken reader: past this age the
// run fails, so GitHub sends its failure email instead of the ship quietly freezing.
const MAX_AGE_DAYS = 3;

let days;
try {
  days = await fetchCalendar(login, process.env.GITHUB_TOKEN);
} catch (error) {
  if (!lastGood || !existsSync(lastGood)) throw error;
  days = JSON.parse(await readFile(lastGood, "utf8"));
  const age = (Date.now() - Date.parse(days.at(-1).date)) / 86_400_000;
  if (age > MAX_AGE_DAYS) throw new Error(`no calendar from GitHub, and the last good one ends ${days.at(-1).date}`, { cause: error });
  console.log(`::warning::no calendar from GitHub (${error.message}), drawing the last good one`);
}

console.log(`${days.reduce((sum, day) => sum + day.count, 0)} contributions, ${days.at(-1).count} of them on ${days.at(-1).date}`);

await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, "calendar.json"), JSON.stringify(days));
const pictures = {
  "voyage-dark.svg": renderVoyage(days, "dark"),
  "voyage-light.svg": renderVoyage(days, "light"),
  "voyage-still.svg": renderVoyage(days, "dark", { still: true }),
};
for (const [name, svg] of Object.entries(pictures)) {
  await writeFile(join(outDir, name), svg);
  console.log(`${name} ${(svg.length / 1024).toFixed(0)} KB`);
}
