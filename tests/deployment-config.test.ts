import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("deployment artifacts", () => {
  it("ships env templates without admin token defaults", () => {
    const serverEnv = readFileSync("server/.env.example", "utf8");
    expect(serverEnv).toContain("PERIMETER_BREACH_ADMIN_TOKEN=");
    expect(serverEnv).not.toMatch(/PERIMETER_BREACH_ADMIN_TOKEN=.+$/m);
    const rootEnv = readFileSync(".env.example", "utf8");
    expect(rootEnv).toContain("VITE_DEFAULT_COLYSEUS_URL");
    expect(rootEnv).not.toContain("PERIMETER_BREACH_ADMIN_TOKEN");
  });

  it("includes docker and nginx configs", () => {
    for (const file of [
      "Dockerfile",
      "server/Dockerfile",
      "docker-compose.yml",
      "docker-compose.prod.yml",
      "deploy/nginx/frontend.conf",
      "deploy/nginx/game-edge.conf",
      "DEPLOYMENT.md",
      "QA_REPORT.md",
    ]) {
      expect(existsSync(file), file).toBe(true);
    }
  });
});