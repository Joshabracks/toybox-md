import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { readdir, parseMDFiles } from "../src/index.js";
import { renderSite } from "../src/render.js";
import type { MDData } from "../src/index.js";

async function main() {
  const args = process.argv.slice(2);
  let inPath = "";
  let outPath = "";
  let title = "Toybox MD Output";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--in" && args[i + 1]) {
      inPath = resolve(args[++i]);
    } else if (args[i] === "--out" && args[i + 1]) {
      outPath = resolve(args[++i]);
    } else if (args[i] === "--title" && args[i + 1]) {
      title = args[++i];
    }
  }

  if (!inPath || !outPath) {
    console.error(
      "Usage: npx tsx test/convert.ts --in <directory> --out <file.html> [--title <title>]",
    );
    process.exit(1);
  }

  const rawData = await readdir(inPath);
  if (!rawData) {
    console.error("Failed to read directory.");
    process.exit(1);
    return;
  }

  // readdir returns { "dirName": { ...contents } } — unwrap the outer key
  const dirName = Object.keys(rawData)[0];
  const innerData = rawData[dirName] as MDData;

  const parsedData = await parseMDFiles(innerData);
  const html = renderSite(parsedData, { title });

  await writeFile(outPath, html, "utf-8");
  console.log(`Site HTML written to: ${outPath}`);
}

main();
