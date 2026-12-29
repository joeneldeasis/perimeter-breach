import { describe, expect, it } from "vitest";
import { NET_TICK_RATE, LAG_COMPENSATION_SECONDS } from "../src/shared/net/config";
import { sanitizeInputFrame } from "../src/shared/net/input";
import { reconcilePose, shouldReconcile } from "../src/shared/net/reconciliation";
import { RemoteInterpolationBuffer } from "../src/shared/net/interpolation";
import { PoseHistory } from "../src/shared/net/poseHistory";

describe("net protocol", () => {
  it("runs the server at 64 Hz", () => {
    expect(NET_TICK_RATE).toBe(64);
    expect(LAG_COMPENSATION_SECONDS).toBeLessThanOrEqual(0.25);
  });

  it("rejects malformed input frames", () => {
    expect(sanitizeInputFrame({})).toBeNull();
    const frame = sanitizeInputFrame({
      seq: 3,
      forward: 1,
      strafe: -1,
      jump: true,
      crouch: false,
      walk: false,
      yaw: 0.2,
      pitch: -0.1,
      firePressed: true,
      fireHeld: false,
      reloadPressed: false,
      aimHeld: true,
      slot: 1,
      interact: true,
    });
    expect(frame?.forward).toBe(1);
    expect(frame?.strafe).toBe(-1);
  });
});

describe("prediction and interpolation", () => {
  it("blends toward the authoritative pose instead of ignoring error", () => {
    const predicted = { position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0 };
    const authoritative = {
      position: { x: 1, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      lastProcessedSeq: 4,
    };
    expect(shouldReconcile(predicted.position, authoritative.position)).toBe(true);
    const next = reconcilePose(predicted, authoritative);
    expect(next.position.x).toBeGreaterThan(0);
    expect(next.position.x).toBeLessThan(1);
  });

  it("interpolates remote snapshots with render delay", () => {
    const buffer = new RemoteInterpolationBuffer();
    buffer.push({
      timeMs: 100,
      position: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      stance: "stand",
      alive: true,
    });
    buffer.push({
      timeMs: 200,
      position: { x: 2, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      stance: "stand",
      alive: true,
    });
    const sample = buffer.sample(250);
    expect(sample?.position.x).toBeGreaterThan(0);
  });

  it("rewinds pose history within the lag compensation window", () => {
    const history = new PoseHistory(64, 1);
    for (let i = 0; i < 64; i += 1) {
      history.record(i / 64, { x: i * 0.1, y: 0, z: 0 }, 0);
    }
    const now = 1;
    const pose = history.boundedRewind(now - 0.15, now);
    expect(pose?.position.x).toBeGreaterThan(0);
  });
});