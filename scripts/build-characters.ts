import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

class NodeFileReader {
  result: ArrayBuffer | string | null = null;
  onloadend: (() => void) | null = null;
  readAsArrayBuffer(blob: Blob): void {
    void blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
  readAsDataURL(blob: Blob): void {
    void blob.arrayBuffer().then((buffer) => {
      this.result = `data:application/octet-stream;base64,${Buffer.from(buffer).toString("base64")}`;
      this.onloadend?.();
    });
  }
}

(globalThis as { FileReader?: unknown }).FileReader = NodeFileReader;

type TeamId = "vesper" | "aegis";

interface TeamLook {
  id: TeamId;
  cloth: number;
  vest: number;
  accent: number;
  helmet: number;
  pants: number;
}

const TEAMS: TeamLook[] = [
  { id: "vesper", cloth: 0x8a7044, vest: 0x5c4a2c, accent: 0xc4a15a, helmet: 0x6d5a38, pants: 0x3f3424 },
  { id: "aegis", cloth: 0x2f4458, vest: 0x1c2a38, accent: 0x6ec4d4, helmet: 0x243140, pants: 0x1a222b },
];

const BONES = [
  "hips",
  "spine",
  "chest",
  "neck",
  "head",
  "shoulder_L",
  "upperArm_L",
  "lowerArm_L",
  "hand_L",
  "shoulder_R",
  "upperArm_R",
  "lowerArm_R",
  "hand_R",
  "weapon",
  "upperLeg_L",
  "lowerLeg_L",
  "foot_L",
  "upperLeg_R",
  "lowerLeg_R",
  "foot_R",
] as const;

type BoneName = (typeof BONES)[number];

const REST: Record<BoneName, { parent: BoneName | null; position: [number, number, number] }> = {
  hips: { parent: null, position: [0, 0.95, 0] },
  spine: { parent: "hips", position: [0, 0.12, 0] },
  chest: { parent: "spine", position: [0, 0.18, 0] },
  neck: { parent: "chest", position: [0, 0.16, 0] },
  head: { parent: "neck", position: [0, 0.12, 0] },
  "shoulder_L": { parent: "chest", position: [-0.18, 0.1, 0] },
  "upperArm_L": { parent: "shoulder_L", position: [-0.08, -0.04, -0.04] },
  "lowerArm_L": { parent: "upperArm_L", position: [0.02, -0.26, -0.08] },
  "hand_L": { parent: "lowerArm_L", position: [0.04, -0.22, -0.1] },
  "shoulder_R": { parent: "chest", position: [0.18, 0.1, 0] },
  "upperArm_R": { parent: "shoulder_R", position: [0.08, -0.04, -0.02] },
  "lowerArm_R": { parent: "upperArm_R", position: [-0.02, -0.26, -0.1] },
  "hand_R": { parent: "lowerArm_R", position: [-0.02, -0.22, -0.1] },
  weapon: { parent: "hand_R", position: [0, -0.02, -0.08] },
  "upperLeg_L": { parent: "hips", position: [-0.1, -0.06, 0] },
  "lowerLeg_L": { parent: "upperLeg_L", position: [0, -0.42, 0] },
  "foot_L": { parent: "lowerLeg_L", position: [0, -0.4, 0.04] },
  "upperLeg_R": { parent: "hips", position: [0.1, -0.06, 0] },
  "lowerLeg_R": { parent: "upperLeg_R", position: [0, -0.42, 0] },
  "foot_R": { parent: "lowerLeg_R", position: [0, -0.4, 0.04] },
};

async function main(): Promise<void> {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const outDir = join(root, "public/characters");
  mkdirSync(outDir, { recursive: true });

  for (const team of TEAMS) {
    const animations = buildBodyClips();
    for (const lod of [0, 1, 2]) {
      const scene = buildTeamScene(team, lod);
      const glb = await exportGlb(scene, animations);
      const name = lod === 0 ? `${team.id}.glb` : `${team.id}-lod${lod}.glb`;
      writeFileSync(join(outDir, name), Buffer.from(glb));
      console.log(`${name}: ${animations.length} clips, ${glb.byteLength} bytes`);
    }
  }

  const hands = buildHandsScene();
  const handClips = buildHandClips();
  const handsGlb = await exportGlb(hands, handClips);
  writeFileSync(join(outDir, "hands.glb"), Buffer.from(handsGlb));
  console.log(`hands: ${handClips.length} clips, ${handsGlb.byteLength} bytes`);
}

function buildTeamScene(team: TeamLook, lod: number): THREE.Scene {
  const scene = new THREE.Scene();
  scene.name = `${team.id}-lod${lod}`;
  const body = buildBody(team, lod);
  body.name = "body";
  scene.add(body);
  return scene;
}

function buildBody(team: TeamLook, lod: number): THREE.Group {
  const root = new THREE.Group();
  const bones = createBones();
  root.add(bones.hips);

  const cloth = material(team.cloth, 0.08, 0.74);
  const vest = material(team.vest, 0.12, 0.62);
  const accent = material(team.accent, 0.2, 0.48);
  const helmet = material(team.helmet, 0.18, 0.5);
  const pants = material(team.pants, 0.06, 0.78);
  const skin = material(0xc2a07a, 0.04, 0.64);
  const dark = material(0x1a1c1f, 0.3, 0.45);

  const detail = lod === 0 ? 1 : lod === 1 ? 0.85 : 0.7;
  attachPart(bones.hips, box(0.28, 0.16, 0.18, detail), pants, [0, 0, 0]);
  attachPart(bones.chest, box(0.34, 0.38, 0.2, detail), vest, [0, 0.02, 0]);
  attachPart(bones.head, box(0.18, 0.2, 0.18, detail), skin, [0, 0.02, 0]);
  attachPart(bones.head, box(0.22, 0.12, 0.22, detail), helmet, [0, 0.1, 0]);
  attachPart(bones.upperArm_L, box(0.1, 0.28, 0.1, detail), cloth, [0, -0.12, 0]);
  attachPart(bones.lowerArm_L, box(0.09, 0.24, 0.09, detail), cloth, [0, -0.1, 0]);
  attachPart(bones.hand_L, box(0.08, 0.08, 0.1, detail), skin, [0, -0.02, -0.02]);
  attachPart(bones.upperArm_R, box(0.1, 0.28, 0.1, detail), cloth, [0, -0.12, 0]);
  attachPart(bones.lowerArm_R, box(0.09, 0.24, 0.09, detail), cloth, [0, -0.1, 0]);
  attachPart(bones.hand_R, box(0.08, 0.08, 0.1, detail), skin, [0, -0.02, -0.02]);
  attachPart(bones.upperLeg_L, box(0.12, 0.4, 0.13, detail), pants, [0, -0.2, 0]);
  attachPart(bones.lowerLeg_L, box(0.11, 0.38, 0.12, detail), pants, [0, -0.18, 0]);
  attachPart(bones.foot_L, box(0.12, 0.08, 0.22, detail), dark, [0, -0.02, 0.06]);
  attachPart(bones.upperLeg_R, box(0.12, 0.4, 0.13, detail), pants, [0, -0.2, 0]);
  attachPart(bones.lowerLeg_R, box(0.11, 0.38, 0.12, detail), pants, [0, -0.18, 0]);
  attachPart(bones.foot_R, box(0.12, 0.08, 0.22, detail), dark, [0, -0.02, 0.06]);

  if (lod === 0) {
    attachPart(bones.chest, box(0.36, 0.1, 0.22, 1), accent, [0, 0.14, 0]);
    attachPart(bones.chest, box(0.12, 0.16, 0.08, 1), dark, [0.16, -0.06, 0.08]);
    attachPart(bones.head, box(0.16, 0.05, 0.08, 1), dark, [0, 0.02, -0.1]);
  }

  bindRigSkin(root, bones);

  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = lod === 0;
      object.receiveShadow = true;
      object.frustumCulled = true;
    }
  });
  return root;
}

function buildHandsScene(): THREE.Scene {
  const scene = new THREE.Scene();
  scene.name = "hands";
  const bones = {
    "hand_L": bone("hand_L", [-0.05, -0.04, -0.22]),
    "hand_R": bone("hand_R", [0.05, -0.05, -0.2]),
    weapon: bone("weapon", [0.05, -0.06, -0.28]),
  };
  bones["hand_R"].add(bones.weapon);
  scene.add(bones["hand_L"], bones["hand_R"]);

  const sleeve = material(0x8a7044, 0.08, 0.74);
  const skin = material(0xc2a07a, 0.04, 0.64);
  attachPart(bones.hand_L, box(0.055, 0.05, 0.14, 1), sleeve, [0, 0.01, 0.07]);
  attachPart(bones.hand_L, box(0.05, 0.045, 0.07, 1), skin, [0, 0, 0]);
  attachPart(bones.hand_R, box(0.055, 0.05, 0.14, 1), sleeve, [0, 0.01, 0.07]);
  attachPart(bones.hand_R, box(0.05, 0.045, 0.07, 1), skin, [0, 0, 0]);
  const geometry = new THREE.BoxGeometry(0.01, 0.01, 0.01);
  const count = geometry.attributes.position.count;
  const indices = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    weights[i * 4] = 1;
  }
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
  const mesh = new THREE.SkinnedMesh(geometry, material(0x000000, 0, 1));
  mesh.visible = false;
  mesh.bind(new THREE.Skeleton([bones.hand_L, bones.hand_R, bones.weapon]));
  scene.add(mesh);
  return scene;
}

function createBones(): Record<BoneName, THREE.Bone> {
  const bones = {} as Record<BoneName, THREE.Bone>;
  for (const name of BONES) {
    bones[name] = bone(name, REST[name].position);
  }
  for (const name of BONES) {
    const parent = REST[name].parent;
    if (parent) {
      bones[parent].add(bones[name]);
    }
  }
  applyReadyPose(bones);
  return bones;
}

function applyReadyPose(bones: Record<BoneName, THREE.Bone>): void {
  bones["upperArm_L"].rotation.set(-0.85, 0.15, 0.35);
  bones["lowerArm_L"].rotation.set(-0.7, 0.1, 0);
  bones["upperArm_R"].rotation.set(-0.95, -0.1, -0.2);
  bones["lowerArm_R"].rotation.set(-0.55, -0.05, 0);
  bones["hand_L"].rotation.set(0.2, 0.3, 0);
  bones["hand_R"].rotation.set(0.15, -0.2, 0);
}

function bone(name: string, position: [number, number, number]): THREE.Bone {
  const joint = new THREE.Bone();
  joint.name = name;
  joint.position.set(...position);
  return joint;
}

function material(color: number, metalness: number, roughness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function box(x: number, y: number, z: number, scale: number): THREE.BoxGeometry {
  return new THREE.BoxGeometry(x * scale, y * scale, z * scale);
}

function attachPart(
  joint: THREE.Bone,
  geometry: THREE.BufferGeometry,
  mat: THREE.Material,
  local: [number, number, number],
): void {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(...local);
  joint.add(mesh);
}

function bindRigSkin(root: THREE.Group, bones: Record<BoneName, THREE.Bone>): void {
  const geometry = new THREE.BoxGeometry(0.02, 0.02, 0.02);
  const count = geometry.attributes.position.count;
  const indices = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    weights[i * 4] = 1;
  }
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
  const mesh = new THREE.SkinnedMesh(geometry, material(0x000000, 0, 1));
  mesh.visible = false;
  mesh.bind(new THREE.Skeleton(BONES.map((name) => bones[name])));
  root.add(mesh);
}

function buildBodyClips(): THREE.AnimationClip[] {
  return [
    clip("idle", 2, [
      rot("chest", [0, 2], [[0.02, 0, 0], [-0.02, 0, 0]]),
      pos("hips", [0, 1, 2], [[0, 0.95, 0], [0, 0.965, 0], [0, 0.95, 0]]),
    ]),
    clip("walk_fwd", 0.8, gait(0.45, 1)),
    clip("walk_back", 0.8, gait(0.35, -1)),
    clip("walk_left", 0.8, strafe(0.32, -1)),
    clip("walk_right", 0.8, strafe(0.32, 1)),
    clip("run_fwd", 0.8, gait(0.7, 1)),
    clip("run_back", 0.8, gait(0.55, -1)),
    clip("run_left", 0.8, strafe(0.5, -1)),
    clip("run_right", 0.8, strafe(0.5, 1)),
    clip("crouch_idle", 1.6, [
      pos("hips", [0, 0.8, 1.6], [[0, 0.62, 0], [0, 0.64, 0], [0, 0.62, 0]]),
      rot("upperLeg_L", [0, 1.6], [[-1.05, 0, 0], [-1.05, 0, 0]]),
      rot("upperLeg_R", [0, 1.6], [[-1.05, 0, 0], [-1.05, 0, 0]]),
      rot("lowerLeg_L", [0, 1.6], [[1.2, 0, 0], [1.2, 0, 0]]),
      rot("lowerLeg_R", [0, 1.6], [[1.2, 0, 0], [1.2, 0, 0]]),
    ]),
    clip("crouch_walk", 0.9, [
      pos("hips", [0, 0.45, 0.9], [[0, 0.62, 0], [0, 0.64, 0], [0, 0.62, 0]]),
      rot("upperLeg_L", [0, 0.45, 0.9], [[-0.85, 0, 0], [-1.2, 0, 0], [-0.85, 0, 0]]),
      rot("upperLeg_R", [0, 0.45, 0.9], [[-1.2, 0, 0], [-0.85, 0, 0], [-1.2, 0, 0]]),
    ]),
    clip("jump", 0.7, [
      pos("hips", [0, 0.2, 0.7], [[0, 0.95, 0], [0, 1.12, 0], [0, 0.95, 0]]),
      rot("upperLeg_L", [0, 0.35, 0.7], [[0, 0, 0], [-0.7, 0, 0], [0, 0, 0]]),
      rot("upperLeg_R", [0, 0.35, 0.7], [[0, 0, 0], [-0.55, 0, 0], [0, 0, 0]]),
    ]),
    clip("hold", 1.2, [
      rot("upperArm_R", [0, 0.6, 1.2], [[-0.95, -0.1, -0.2], [-0.92, -0.1, -0.2], [-0.95, -0.1, -0.2]]),
      rot("upperArm_L", [0, 0.6, 1.2], [[-0.85, 0.15, 0.35], [-0.82, 0.15, 0.35], [-0.85, 0.15, 0.35]]),
    ]),
    clip("shoot", 0.18, [
      rot("upperArm_R", [0, 0.06, 0.18], [[-0.95, -0.1, -0.2], [-1.15, -0.1, -0.2], [-0.95, -0.1, -0.2]]),
      rot("chest", [0, 0.06, 0.18], [[0, 0, 0], [-0.06, 0, 0], [0, 0, 0]]),
    ]),
    clip("reload", 1.1, [
      rot("upperArm_L", [0, 0.35, 0.75, 1.1], [[-0.85, 0.15, 0.35], [-0.3, 0.4, 0.2], [-0.4, 0.2, 0.25], [-0.85, 0.15, 0.35]]),
      rot("hand_L", [0, 0.35, 1.1], [[0.2, 0.3, 0], [0.6, 0.1, 0], [0.2, 0.3, 0]]),
    ]),
    clip("death", 0.9, [
      rot("hips", [0, 0.9], [[0, 0, 0], [-1.35, 0.2, 0.15]]),
      pos("hips", [0, 0.9], [[0, 0.95, 0], [0, 0.22, 0.35]]),
    ]),
  ];
}

function buildHandClips(): THREE.AnimationClip[] {
  return [
    clip("idle", 1.8, [pos("hand_R", [0, 0.9, 1.8], [[0.05, -0.05, -0.2], [0.05, -0.044, -0.2], [0.05, -0.05, -0.2]])]),
    clip("shoot", 0.16, [
      pos("hand_R", [0, 0.05, 0.16], [[0.05, -0.05, -0.2], [0.05, -0.03, -0.16], [0.05, -0.05, -0.2]]),
    ]),
    clip("reload", 1.0, [
      pos("hand_L", [0, 0.35, 1], [[-0.05, -0.04, -0.22], [-0.01, -0.16, -0.14], [-0.05, -0.04, -0.22]]),
    ]),
  ];
}

function gait(amount: number, dir: number): THREE.KeyframeTrack[] {
  return [
    rot("upperLeg_L", [0, 0.4, 0.8], [[amount * dir, 0, 0], [-amount * dir, 0, 0], [amount * dir, 0, 0]]),
    rot("upperLeg_R", [0, 0.4, 0.8], [[-amount * dir, 0, 0], [amount * dir, 0, 0], [-amount * dir, 0, 0]]),
    rot("lowerLeg_L", [0, 0.4, 0.8], [[0.15, 0, 0], [0.45, 0, 0], [0.15, 0, 0]]),
    rot("lowerLeg_R", [0, 0.4, 0.8], [[0.45, 0, 0], [0.15, 0, 0], [0.45, 0, 0]]),
    pos("hips", [0, 0.4, 0.8], [[0, 0.95, 0], [0, 0.98, 0], [0, 0.95, 0]]),
  ];
}

function strafe(amount: number, dir: number): THREE.KeyframeTrack[] {
  return [
    rot("upperLeg_L", [0, 0.4, 0.8], [[0, 0, amount * dir], [0, 0, -amount * dir], [0, 0, amount * dir]]),
    rot("upperLeg_R", [0, 0.4, 0.8], [[0, 0, -amount * dir], [0, 0, amount * dir], [0, 0, -amount * dir]]),
    pos("hips", [0, 0.4, 0.8], [[0, 0.95, 0], [0.03 * dir, 0.97, 0], [0, 0.95, 0]]),
  ];
}

function clip(name: string, duration: number, tracks: THREE.KeyframeTrack[]): THREE.AnimationClip {
  for (const track of tracks) {
    const size = track.getValueSize();
    if (track.values.length !== track.times.length * size) {
      throw new Error(`${name} ${track.name} times ${track.times.length} values ${track.values.length} size ${size}`);
    }
  }
  return new THREE.AnimationClip(name, duration, tracks);
}

function rot(boneName: string, times: number[], eulers: Array<[number, number, number]>): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  for (const euler of eulers) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(euler[0], euler[1], euler[2], "XYZ"));
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
}

function pos(boneName: string, times: number[], points: Array<[number, number, number]>): THREE.VectorKeyframeTrack {
  return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, points.flat());
}

async function exportGlb(scene: THREE.Scene, animations: THREE.AnimationClip[]): Promise<ArrayBuffer> {
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(scene, { binary: true, animations, onlyVisible: false });
  if (!(result instanceof ArrayBuffer)) {
    throw new Error("Expected binary GLB export.");
  }
  return result;
}

await main();
