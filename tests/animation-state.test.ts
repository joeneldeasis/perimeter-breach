import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  chooseLocomotion,
  createAnimationPose,
  directionSuffix,
  stepAnimation,
} from "../src/shared/animation";
import { buildHitboxes } from "../src/shared/combat";

describe("animation state machine", () => {
  it("selects idle, directional run, crouch, jump, and death clips", () => {
    expect(
      chooseLocomotion({
        speed: 0,
        walking: false,
        grounded: true,
        crouching: false,
        alive: true,
        firing: false,
        reloading: false,
        localForward: 0,
        localStrafe: 0,
      }),
    ).toBe("idle");
    expect(directionSuffix(0.2, 1.4)).toBe("right");
    expect(
      chooseLocomotion({
        speed: 5,
        walking: false,
        grounded: true,
        crouching: false,
        alive: true,
        firing: false,
        reloading: false,
        localForward: 4,
        localStrafe: 0.2,
      }),
    ).toBe("run_fwd");
    expect(
      chooseLocomotion({
        speed: 1,
        walking: true,
        grounded: true,
        crouching: true,
        alive: true,
        firing: false,
        reloading: false,
        localForward: 1,
        localStrafe: 0,
      }),
    ).toBe("crouch_walk");
    expect(
      chooseLocomotion({
        speed: 2,
        walking: false,
        grounded: false,
        crouching: false,
        alive: true,
        firing: false,
        reloading: false,
        localForward: 2,
        localStrafe: 0,
      }),
    ).toBe("jump");
    expect(
      chooseLocomotion({
        speed: 0,
        walking: false,
        grounded: true,
        crouching: false,
        alive: false,
        firing: false,
        reloading: false,
        localForward: 0,
        localStrafe: 0,
      }),
    ).toBe("death");
  });

  it("blends toward the next locomotion instead of snapping", () => {
    const start = createAnimationPose();
    const next = stepAnimation(
      start,
      {
        speed: 5,
        walking: false,
        grounded: true,
        crouching: false,
        alive: true,
        firing: true,
        reloading: false,
        localForward: 5,
        localStrafe: 0,
      },
      1 / 64,
    );
    expect(next.locomotion).toBe("run_fwd");
    expect(next.upper).toBe("shoot");
    expect(next.blend).toBe(0);
  });
});

describe("animated hitboxes", () => {
  it("lowers the head hitbox while crouching and collapsing after death", () => {
    const stand = buildHitboxes({ position: { x: 0, y: 0, z: 0 }, yaw: 0, stance: "stand" });
    const crouch = buildHitboxes({
      position: { x: 0, y: 0, z: 0 },
      yaw: 0,
      stance: "crouch",
      crouch: 1,
    });
    const dead = buildHitboxes({
      position: { x: 0, y: 0, z: 0 },
      yaw: 0,
      stance: "stand",
      death: 1,
    });
    const standHead = stand.find((box) => box.zone === "head");
    const crouchHead = crouch.find((box) => box.zone === "head");
    const deadHead = dead.find((box) => box.zone === "head");
    expect(crouchHead!.center.y).toBeLessThan(standHead!.center.y);
    expect(deadHead!.center.y).toBeLessThan(standHead!.center.y);
  });
});

describe("character assets", () => {
  it("ships original rigged team models with the required clips", () => {
    for (const file of ["assets/characters/vesper.glb", "assets/characters/aegis.glb", "assets/viewmodels/tactical_arms.glb"]) {
      const bytes = readFileSync(file);
      expect(bytes.subarray(0, 4).toString()).toBe("glTF");
      const jsonLength = bytes.readUInt32LE(12);
      const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString()) as {
        animations?: Array<{ name: string }>;
        skins?: unknown[];
        meshes?: unknown[];
      };
      expect((json as { nodes?: Array<{ name?: string }> }).nodes?.some((node) => node.name === "Bip01 R Hand" || node.name === "Bip01")).toBe(true);
      expect(json.skins?.length).toBeGreaterThan(0);
      expect(json.meshes?.length).toBeGreaterThan(0);
    }
    const animBytes = readFileSync("assets/animations/rocketbox-combat.glb");
    const animJson = JSON.parse(animBytes.subarray(20, 20 + animBytes.readUInt32LE(12)).toString()) as {
      animations?: Array<{ name: string }>;
    };
    const names = new Set((animJson.animations ?? []).map((clip) => clip.name));
    for (const clip of ["idle", "walk_fwd", "run_fwd", "walk_left", "crouch_idle", "jump", "hold", "shoot", "reload", "death"]) {
      expect(names.has(clip)).toBe(true);
    }
    const armBytes = readFileSync("assets/viewmodels/tactical_arms.glb");
    const armJson = JSON.parse(armBytes.subarray(20, 20 + armBytes.readUInt32LE(12)).toString()) as {
      animations?: Array<{ name: string }>;
    };
    const armClips = new Set((armJson.animations ?? []).map((clip) => clip.name));
    expect(armClips.has("idle")).toBe(true);
    expect(armClips.has("shoot")).toBe(true);
    expect(armClips.has("reload")).toBe(true);
  });
});
