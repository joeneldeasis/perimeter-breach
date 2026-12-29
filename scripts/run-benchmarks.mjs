import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus, freemem, totalmem } from "node:os";

const BASE = process.env.PERIMETER_BREACH_URL ?? process.env.BREACHLINE_URL ?? "http://127.0.0.1:5173";
const SECONDS = Number(process.env.PERIMETER_BREACH_BENCH_SECONDS ?? process.env.BREACHLINE_BENCH_SECONDS ?? 4);
const OUT = process.env.PERIMETER_BREACH_BENCH_OUT ?? process.env.BREACHLINE_BENCH_OUT ?? "benchmark-results.json";

const scenarios = ["empty", "environment", "player", "bots5", "bots10", "foundry10"];
const backends = ["webgpu", "webgl2"];
const shadows = [true, false];
const qualities = ["low", "medium"];

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: false,
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--enable-unsafe-webgpu",
    "--ignore-gpu-blocklist",
    "--enable-gpu",
    "--enable-features=Vulkan",
    "--use-vulkan=swiftshader",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--window-size=1920,1080",
  ],
});

const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();
page.setDefaultTimeout(120000);

const results = [];
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));

for (const backend of backends) {
  for (const shadow of shadows) {
    for (const quality of qualities) {
      for (const scenario of scenarios) {
        const url = `${BASE}/?bench=${scenario}&backend=${backend}&shadows=${shadow ? "1" : "0"}&quality=${quality}&seconds=${SECONDS}`;
      const started = Date.now();
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.__PERIMETER_BREACH_BENCH__?.ready === true, null, { timeout: 90000 });
      const payload = await page.evaluate(() => window.__PERIMETER_BREACH_BENCH__);
      results.push({
        url,
        elapsedMs: Date.now() - started,
        ...payload,
      });
        console.log(
          JSON.stringify({
            scenario,
            backend,
            shadows: shadow,
            quality,
            fps: payload?.sample?.fps ?? null,
            backendUsed: payload?.sample?.backend ?? null,
            drawCalls: payload?.sample?.drawCalls ?? null,
            losRays: payload?.sample?.losRays ?? null,
            error: payload?.error ?? null,
          }),
        );
      }
    }
  }
}

const report = {
  recordedAt: new Date().toISOString(),
  hardwareNote:
    "Measured on the Cloud Agent VM, not on the Ryzen 7 7735HS / Radeon 680M target. Chrome was launched with SwiftShader flags because this VM has no /dev/dri GPU.",
  host: {
    cpu: cpus()[0]?.model ?? "unknown",
    cores: cpus().length,
    memoryGb: Number((totalmem() / 1024 / 1024 / 1024).toFixed(1)),
    freeGb: Number((freemem() / 1024 / 1024 / 1024).toFixed(1)),
  },
  viewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
  seconds: SECONDS,
  results,
  errors,
};

mkdirSync("artifacts", { recursive: true });
writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);
await browser.close();
console.log(`Wrote ${OUT}`);
if (results.some((entry) => entry.error || !entry.sample)) {
  process.exit(2);
}
