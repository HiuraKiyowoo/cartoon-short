// Render a full video from a composition (Linux/CI friendly).
// usage: node scripts/render_full.mjs <outPath>
// env: ENTRY (default src/index.ts), COMPOSITION (default FloodMain), GL (default swangle), CHROME_PATH, REMOTION_TMP, CRF
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { ensureBrowser, renderMedia, selectComposition } from "@remotion/renderer";

const tmp = process.env.REMOTION_TMP;
if (tmp) {
  fs.mkdirSync(tmp, { recursive: true });
  process.env.TEMP = process.env.TMP = tmp;
}

const outPath = process.argv[2] || "out/video.mp4";
const entry = process.env.ENTRY || "src/index.tsx";
const compositionId = process.env.COMPOSITION || "FloodMain";
const gl = process.env.GL || "swangle";
const browserExecutable = process.env.CHROME_PATH || undefined;
const inputProps = process.env.INPUT_PROPS ? JSON.parse(process.env.INPUT_PROPS) : {};
const crf = Number(process.env.CRF || 16);

const t0 = Date.now();
await ensureBrowser();
const serveUrl = await bundle({ entryPoint: path.resolve(entry), publicDir: path.resolve("public") });
console.log("bundle", ((Date.now() - t0) / 1000).toFixed(1) + "s");

const composition = await selectComposition({ serveUrl, id: compositionId, browserExecutable, chromiumOptions: { gl }, inputProps });
console.log("composition", composition.width + "x" + composition.height, composition.durationInFrames + " frames", composition.fps + " fps");

fs.mkdirSync(path.dirname(outPath), { recursive: true });
const t1 = Date.now();
await renderMedia({
  composition, serveUrl, codec: "h264", outputLocation: outPath,
  crf, browserExecutable, chromiumOptions: { gl }, inputProps,
  timeoutInMilliseconds: 240000,
  onBrowserLog: (l) => { console.log("[" + l.type + "]", String(l.text).slice(0, 400)); },
});
console.log("render", ((Date.now() - t1) / 1000).toFixed(1) + "s", "->", outPath);