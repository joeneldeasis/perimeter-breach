import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const distDir = path.resolve("dist");
const forbidden = [
  /PERIMETER_BREACH_ADMIN_TOKEN/i,
  /BREACHLINE_ADMIN_TOKEN/i,
  /x-access-token/i,
  /BEGIN (RSA |OPENSSH )?PRIVATE KEY/i,
  /aws_secret_access_key/i,
];

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      walk(full, files);
    } else if (/\.(js|html|json|css)$/.test(name)) {
      files.push(full);
    }
  }
  return files;
}

if (!statSync(distDir).isDirectory()) {
  console.error("dist/ not found — run npm run build first");
  process.exit(1);
}

const hits = [];
for (const file of walk(distDir)) {
  const text = readFileSync(file, "utf8");
  for (const pattern of forbidden) {
    if (pattern.test(text)) {
      hits.push({ file, pattern: pattern.toString() });
    }
  }
}

if (hits.length > 0) {
  console.error("Forbidden patterns in frontend bundle:");
  for (const hit of hits) {
    console.error(`  ${hit.file} ${hit.pattern}`);
  }
  process.exit(1);
}

console.log("Frontend bundle secret scan: OK");