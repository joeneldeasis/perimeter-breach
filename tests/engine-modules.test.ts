import { describe, expect, it } from "vitest";
import { toErrorMessage, EngineError } from "../src/engine/core/EngineError";
import { getMap, isDocumentMap, listMaps } from "../src/engine/maps/MapRegistry";
import { TEST_ENVIRONMENT } from "../src/engine/maps/TestEnvironment";
import { WeaponSystem } from "../src/engine/weapons/WeaponSystem";
import { NetworkRuntime } from "../src/engine/net/NetworkRuntime";
import { AiRuntime } from "../src/engine/ai/AiRuntime";
import { RangeMode } from "../src/engine/modes/RangeMode";

describe("engine errors", () => {
  it("formats EngineError messages", () => {
    expect(toErrorMessage(new EngineError("renderer_init", "Renderer failed."))).toBe(
      "Renderer failed.",
    );
  });
});

describe("map registry", () => {
  it("keeps Relay as the default playable map and registers the test yard", () => {
    expect(getMap("relay").name).toBe("Relay");
    expect(getMap(TEST_ENVIRONMENT.id).brushes.length).toBeGreaterThan(0);
    expect(getMap("movement-range").name).toBe("Movement Range");
    expect(listMaps().map((map) => map.id).sort()).toEqual([
      "dev-yard",
      "foundry",
      "movement-range",
      "relay",
      "sirocco",
      "test-yard",
    ]);
    expect(isDocumentMap("sirocco")).toBe(true);
    expect(isDocumentMap("relay")).toBe(false);
  });
});

describe("reserved runtimes", () => {
  it("keeps networking and AI inactive while weapons stay unloaded until a session starts", () => {
    const weapons = new WeaponSystem();
    const network = new NetworkRuntime();
    const ai = new AiRuntime();
    const mode = new RangeMode();
    expect(weapons.enabled).toBe(false);
    expect(weapons.getActiveWeaponId()).toBeNull();
    expect(network.mode).toBe("offline");
    expect(network.connected).toBe(false);
    network.startOfflineSession();
    expect(network.mode).toBe("offline");
    expect(ai.agentCount).toBe(0);
    expect(mode.mapId).toBe("sirocco");
  });
});
