/* global fetch, Buffer, URL, console */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(here, "../public/legacy-taali");
const vendorDir = path.join(publicDir, "vendor");
const htmlPath = path.join(publicDir, "index.html");

async function download(url) {
  const response = await fetch(url, { headers: { "User-Agent": "Najat-Legacy-Asset-Preparation/1.0" } });
  if (!response.ok) throw new Error(`Asset download failed (${response.status}): ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

await mkdir(vendorDir, { recursive: true });
let html = await readFile(htmlPath, "utf8");
const manifest = [];

for (const [url, filename] of [
  ["https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js", "xlsx.full.min.js"],
  ["https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js", "jszip.min.js"],
]) {
  const bytes = await download(url);
  await writeFile(path.join(vendorDir, filename), bytes);
  html = html.replaceAll(url, `vendor/${filename}`);
  manifest.push({ url, file: filename, sha256: createHash("sha256").update(bytes).digest("hex") });
}

const fontCssUrl = "https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;800&display=swap";
let fontCss = (await download(fontCssUrl)).toString("utf8");
let fontIndex = 0;
for (const match of [...fontCss.matchAll(/url\((https:[^)]+)\)/g)]) {
  const url = match[1];
  const bytes = await download(url);
  const extension = path.extname(new URL(url).pathname) || ".woff2";
  const filename = `vazirmatn-${fontIndex++}${extension}`;
  await writeFile(path.join(vendorDir, filename), bytes);
  fontCss = fontCss.replaceAll(url, filename);
  manifest.push({ url, file: filename, sha256: createHash("sha256").update(bytes).digest("hex") });
}
await writeFile(path.join(vendorDir, "vazirmatn.css"), fontCss);
html = html.replaceAll(fontCssUrl, "vendor/vazirmatn.css");
await writeFile(htmlPath, html);
await writeFile(path.join(vendorDir, "manifest.json"), JSON.stringify({ generatedAt: new Date().toISOString(), assets: manifest }, null, 2));
console.log(`Prepared ${manifest.length} local assets for the legacy Taali runtime.`);
