import { describe, expect, it } from "vitest";
import {
  sanitizeCreateOptions,
  sanitizeDisplayName,
  sanitizeGuestId,
  sanitizeRoomName,
} from "../src/shared/lobby/validation";

describe("lobby validation", () => {
  it("sanitizes display names", () => {
    expect(sanitizeDisplayName("  Alpha-1  ", "X")).toBe("Alpha-1");
    expect(sanitizeDisplayName("!!", "Fallback")).toBe("Fallback");
  });

  it("accepts guest ids", () => {
    const id = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
    expect(sanitizeGuestId(id)).toBe(id);
    expect(sanitizeGuestId("bad")).toBeNull();
  });

  it("normalizes room names", () => {
    expect(sanitizeRoomName("  Foundry-TDM  ")).toBe("foundry-tdm");
    expect(sanitizeRoomName("x")).toBe("foundry-tdm");
  });

  it("builds create options with clamps", () => {
    const created = sanitizeCreateOptions(
      {
        roomName: "ops-room",
        displayName: "Bravo",
        guestId: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        maxPlayers: 99,
        killLimit: 999,
        mapId: "relay",
        roomType: "deathmatch",
        visibility: "private",
        password: "secret",
      },
      "Op",
    );
    expect(created.maxPlayers).toBe(16);
    expect(created.killLimit).toBe(100);
    expect(created.visibility).toBe("private");
    expect(created.roomName).toBe("ops-room");
  });
});