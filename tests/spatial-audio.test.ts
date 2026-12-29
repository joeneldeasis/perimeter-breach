import { describe, expect, it } from "vitest";
import { sampleFootstepSurface } from "../src/engine/audio/FootstepSurfaces";
import { acousticBetween, listenerIndoor } from "../src/engine/audio/AcousticEnvironment";
import { sanitizeSettings } from "../src/engine/settings/GameSettings";
import { SIROCCO_MAP } from "../src/engine/maps/definitions/sirocco";

describe("spatial audio", () => {
  it("picks sand surfaces on sirocco", () => {
    const surface = sampleFootstepSurface("sirocco", SIROCCO_MAP, { x: 0, y: 0, z: 0 });
    expect(surface).toBe("sand");
  });

  it("increases occlusion across indoor/outdoor boundary", () => {
    const outdoor = acousticBetween(false, true, 12);
    const same = acousticBetween(true, true, 12);
    expect(outdoor.occlusion).toBeGreaterThan(same.occlusion);
  });

  it("sanitizes independent bus volumes", () => {
    const settings = sanitizeSettings({
      volumeWeapons: 0.4,
      volumeFootsteps: 0.3,
      volumeEnvironment: 0.2,
      volumeUi: 0.5,
      volumeAnnouncements: 0.6,
    });
    expect(settings.volumeWeapons).toBe(0.4);
    expect(settings.volumeFootsteps).toBe(0.3);
    expect(settings.volumeAnnouncements).toBe(0.6);
  });

  it("treats sirocco as indoor when sector data is unavailable", () => {
    expect(listenerIndoor(null, "sirocco", { x: 0, y: 0, z: 0 })).toBe(true);
  });
});