import * as THREE from "three/webgpu";

export interface PistolModel {
  root: THREE.Group;
  slide: THREE.Object3D;
  magazine: THREE.Object3D;
  muzzle: THREE.Object3D;
  eject: THREE.Object3D;
}

export function createPistolModel(kind: "kestrel" | "needle"): PistolModel {
  const heavy = kind === "kestrel";
  const root = new THREE.Group();
  root.name = kind;

  const metal = new THREE.MeshStandardMaterial({
    color: heavy ? 0x4a515a : 0x5a636c,
    metalness: 0.78,
    roughness: 0.34,
  });
  const polymer = new THREE.MeshStandardMaterial({
    color: heavy ? 0x2a2d31 : 0x314038,
    metalness: 0.08,
    roughness: 0.72,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: 0x8a9096,
    metalness: 0.7,
    roughness: 0.28,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: 0x111315,
    metalness: 0.4,
    roughness: 0.5,
  });

  const slide = new THREE.Group();
  const slideBody = mesh(new THREE.BoxGeometry(heavy ? 0.034 : 0.03, 0.028, heavy ? 0.2 : 0.16), metal);
  slideBody.position.set(0, 0.03, -0.02);
  const slideTop = mesh(new THREE.BoxGeometry(heavy ? 0.022 : 0.02, 0.008, heavy ? 0.18 : 0.14), metal);
  slideTop.position.set(0, 0.046, -0.02);
  const barrel = mesh(new THREE.CylinderGeometry(0.007, 0.007, heavy ? 0.05 : 0.035, 12), accent);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.028, heavy ? -0.13 : -0.105);
  const muzzleRing = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 12), dark);
  muzzleRing.rotation.x = Math.PI / 2;
  muzzleRing.position.set(0, 0.028, heavy ? -0.152 : -0.12);
  const rearSight = mesh(new THREE.BoxGeometry(0.018, 0.01, 0.008), metal);
  rearSight.position.set(0, 0.052, 0.06);
  const rearNotch = mesh(new THREE.BoxGeometry(0.006, 0.008, 0.01), dark);
  rearNotch.position.set(0, 0.056, 0.06);
  const frontSight = mesh(new THREE.BoxGeometry(0.006, 0.012, 0.006), accent);
  frontSight.position.set(0, 0.054, heavy ? -0.1 : -0.08);
  const serration = mesh(new THREE.BoxGeometry(0.036, 0.02, 0.03), metal);
  serration.position.set(0, 0.03, 0.055);
  const ejectionPort = mesh(new THREE.BoxGeometry(0.01, 0.012, 0.028), dark);
  ejectionPort.position.set(0.016, 0.034, 0.0);
  const hammer = mesh(new THREE.BoxGeometry(0.008, 0.016, 0.01), accent);
  hammer.position.set(0, 0.04, 0.078);
  hammer.rotation.x = -0.4;
  slide.add(
    slideBody,
    slideTop,
    barrel,
    muzzleRing,
    rearSight,
    rearNotch,
    frontSight,
    serration,
    ejectionPort,
    hammer,
  );

  const frame = mesh(new THREE.BoxGeometry(0.03, 0.022, heavy ? 0.15 : 0.13), polymer);
  frame.position.set(0, 0.008, 0.01);
  const dustCover = mesh(new THREE.BoxGeometry(0.026, 0.012, heavy ? 0.07 : 0.055), polymer);
  dustCover.position.set(0, 0.004, heavy ? -0.07 : -0.055);
  const guard = mesh(new THREE.TorusGeometry(0.016, 0.003, 8, 16, Math.PI), metal);
  guard.rotation.y = Math.PI / 2;
  guard.position.set(0, -0.012, 0.01);
  const trigger = mesh(new THREE.BoxGeometry(0.006, 0.018, 0.008), accent);
  trigger.position.set(0, -0.01, 0.012);
  trigger.rotation.x = -0.3;

  const grip = mesh(new THREE.BoxGeometry(0.028, 0.09, 0.038), polymer);
  grip.position.set(0, -0.045, 0.045);
  grip.rotation.x = 0.28;
  const gripPanel = mesh(new THREE.BoxGeometry(0.03, 0.07, 0.03), dark);
  gripPanel.position.set(0, -0.042, 0.046);
  gripPanel.rotation.x = 0.28;
  const magWell = mesh(new THREE.BoxGeometry(0.024, 0.02, 0.03), metal);
  magWell.position.set(0, -0.02, 0.04);
  const beavertail = mesh(new THREE.BoxGeometry(0.026, 0.012, 0.028), polymer);
  beavertail.position.set(0, 0.012, 0.078);

  const magazine = new THREE.Group();
  const magBody = mesh(new THREE.BoxGeometry(0.02, 0.07, 0.026), accent);
  const magBase = mesh(new THREE.BoxGeometry(0.024, 0.008, 0.03), metal);
  magBase.position.set(0, -0.038, 0);
  magazine.add(magBody, magBase);
  magazine.position.set(0, -0.07, 0.05);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.028, heavy ? -0.16 : -0.125);
  const eject = new THREE.Object3D();
  eject.position.set(0.02, 0.034, 0.01);

  root.add(slide, frame, dustCover, guard, trigger, grip, gripPanel, magWell, beavertail, magazine, muzzle, eject);
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = false;
      object.receiveShadow = false;
      object.frustumCulled = false;
    }
  });
  return { root, slide, magazine, muzzle, eject };
}

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  return new THREE.Mesh(geometry, material);
}
