import { readFileSync } from "node:fs";

const beforePath = process.argv[2] ?? "artifacts/benchmark-results.json";
const afterPath = process.argv[3] ?? "artifacts/phase17-after.json";

function load(path) {
  const raw = JSON.parse(readFileSync(path, "utf8"));
  const results = raw.results ?? raw;
  const rows = Array.isArray(results) ? results : results.results ?? [];
  return rows
    .map((entry) => entry.sample ?? entry)
    .filter((sample) => sample && typeof sample.fps === "number");
}

const before = load(beforePath);
const after = load(afterPath);

function key(sample) {
  return `${sample.scenario}|${sample.backend}|${sample.shadows ? 1 : 0}|${sample.quality ?? "?"}`;
}

const beforeMap = new Map(before.map((sample) => [key(sample), sample]));

console.log("scenario,backend,shadows,quality,fps_before,fps_after,delta_fps,draw_before,draw_after,los_before,los_after");

for (const sample of after) {
  const prev = beforeMap.get(key(sample));
  if (!prev) {
    continue;
  }
  const delta = sample.fps - prev.fps;
  console.log(
    [
      sample.scenario,
      sample.backend,
      sample.shadows ? 1 : 0,
      sample.quality ?? "?",
      prev.fps.toFixed(3),
      sample.fps.toFixed(3),
      delta.toFixed(3),
      prev.drawCalls,
      sample.drawCalls,
      prev.losRays,
      sample.losRays,
    ].join(","),
  );
}