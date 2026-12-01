// Downloads the team logos for the current league from IBIS (via SolidSport),
// shrinks them to small WebP files in public/images/teams/ and writes a lookup
// table to src/lib/team-logos.json. The originals are 60–350 KB each, which is
// far too heavy for a 28px table icon.
//
// Run again when the league changes: `npm run team-logos`
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const STANDINGS_URL =
  "https://api.solidsport.com/v1/standings/getFromEventReferenceV2?externalSystemId=ibis_floorball&eventReference=44050";
const OUT_DIR = new URL("../public/images/teams/", import.meta.url);
const MAP_FILE = new URL("../src/lib/team-logos.json", import.meta.url);
const SIZE = 96; // 3x the largest display size

const response = await fetch(STANDINGS_URL);
if (!response.ok) throw new Error(`Standings request failed: ${response.status}`);
const { rows = [] } = await response.json();

await mkdir(OUT_DIR, { recursive: true });
const map = {};

for (const row of rows) {
  const source = row.logo || row.image;
  if (!source) continue;
  const id = source.split("/").pop().replace(/\.[a-z]+$/i, "");
  const image = await fetch(source);
  if (!image.ok) {
    console.warn(`Skipping ${row.name}: ${image.status}`);
    continue;
  }
  const output = await sharp(Buffer.from(await image.arrayBuffer()))
    .trim()
    .resize(SIZE, SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 85 })
    .toBuffer();
  await writeFile(new URL(`${id}.webp`, OUT_DIR), output);
  map[source] = `/images/teams/${id}.webp`;
  console.log(`${row.name.padEnd(22)} ${(output.length / 1024).toFixed(1)} KB`);
}

await writeFile(MAP_FILE, `${JSON.stringify(map, null, 2)}\n`);
console.log(`Wrote ${Object.keys(map).length} logos`);
