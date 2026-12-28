import { describe, expect, it } from "vitest";
import { sanitizeSettings } from "../src/engine/settings/GameSettings";

describe("settings", () => {
  it("clamps sensitivity and fov into playable ranges", () => {
    const settings = sanitizeSettings({ sensitivity: 99, fov: 12, quality: "high" });
    expect(settings.sensitivity).toBe(8);
    expect(settings.fov).toBe(70);
    expect(settings.quality).toBe("high");
    expect(settings.headBob).toBe(true);
    expect(settings.friendlyFire).toBe(false);
    expect(settings.developmentMode).toBe(false);
    expect(settings.botDifficulty).toBe("normal");
  });

  it("accepts the four bot difficulty levels", () => {
    expect(sanitizeSettings({ botDifficulty: "easy" }).botDifficulty).toBe("easy");
    expect(sanitizeSettings({ botDifficulty: "hard" }).botDifficulty).toBe("hard");
    expect(sanitizeSettings({ botDifficulty: "expert" }).botDifficulty).toBe("expert");
    expect(sanitizeSettings({ botDifficulty: "nightmare" as never }).botDifficulty).toBe("normal");
  });
});
