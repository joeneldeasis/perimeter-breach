import { describe, expect, it } from "vitest";
import {
  parseBuyMessage,
  parseInputEnvelope,
  parseSwitchTeamMessage,
  parseTacticalThrowMessage,
  validateInputLead,
} from "../src/shared/net/messages";

describe("network message schemas", () => {
  it("rejects malformed input envelopes", () => {
    expect(parseInputEnvelope(null)).toBeNull();
    expect(parseInputEnvelope({})).toBeNull();
    expect(parseInputEnvelope({ frame: { seq: "nope" } })).toBeNull();
  });

  it("accepts valid input frames with clamped axes", () => {
    const parsed = parseInputEnvelope({
      frame: {
        seq: 4,
        clientTimeMs: 100,
        forward: 2,
        strafe: -2,
        pitch: 0.2,
        yaw: 1,
      },
      clientTimeMs: 100,
    });
    expect(parsed?.frame.seq).toBe(4);
    expect(parsed?.frame.forward).toBe(1);
    expect(parsed?.frame.strafe).toBe(-1);
  });

  it("rejects impossible pitch", () => {
    const parsed = parseInputEnvelope({
      frame: { seq: 1, pitch: 99, yaw: 0 },
    });
    expect(parsed).toBeNull();
  });

  it("validates input lead windows", () => {
    expect(validateInputLead({ seq: 10 } as never, 8)).toBe(true);
    expect(validateInputLead({ seq: 100 } as never, 8)).toBe(false);
  });

  it("rejects tactical throw with wrong owner", () => {
    expect(
      parseTacticalThrowMessage(
        { type: "frag", origin: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 }, ownerId: "other" },
        "self",
      ),
    ).toBeNull();
  });

  it("rejects out-of-range tactical vectors", () => {
    expect(
      parseTacticalThrowMessage(
        {
          type: "smoke",
          origin: { x: 9999, y: 0, z: 0 },
          direction: { x: 0, y: 1, z: 0 },
        },
        "self",
      ),
    ).toBeNull();
  });

  it("parses buy and switch messages strictly", () => {
    expect(parseBuyMessage({})).toBeNull();
    expect(parseBuyMessage({ weaponId: "kestrel" })?.weaponId).toBe("kestrel");
    expect(parseSwitchTeamMessage({})).toEqual({ kind: "switch_team" });
    expect(parseSwitchTeamMessage({ hack: true })).toBeNull();
  });
});