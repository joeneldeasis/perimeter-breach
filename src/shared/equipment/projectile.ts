import { length3, type Vec3 } from "../math";

function normalize3(v: Vec3): Vec3 {
  const len = length3(v) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export interface ProjectileState {
  position: Vec3;
  velocity: Vec3;
  fuseLeft: number;
  bouncesLeft: number;
  active: boolean;
}

export function createProjectile(
  origin: Vec3,
  direction: Vec3,
  speed: number,
  arc: number,
  fuseSeconds: number,
  maxBounces: number,
): ProjectileState {
  const flat = normalize3({ x: direction.x, y: 0, z: direction.z });
  const aimY = direction.y + arc;
  const vel = normalize3({ x: flat.x, y: aimY, z: flat.z });
  return {
    position: { ...origin },
    velocity: { x: vel.x * speed, y: vel.y * speed, z: vel.z * speed },
    fuseLeft: fuseSeconds,
    bouncesLeft: maxBounces,
    active: true,
  };
}

export interface ProjectileRayHit {
  point: Vec3;
  normal: Vec3;
  distance: number;
}

export function integrateProjectile(
  state: ProjectileState,
  dt: number,
  gravity: number,
  probe: (from: Vec3, to: Vec3) => ProjectileRayHit | null,
  restitution: number,
): ProjectileState {
  if (!state.active) {
    return state;
  }
  let { position, velocity, fuseLeft, bouncesLeft } = state;
  fuseLeft -= dt;
  velocity = { ...velocity, y: velocity.y - gravity * dt };

  const displacement = { x: velocity.x * dt, y: velocity.y * dt, z: velocity.z * dt };
  const target = {
    x: position.x + displacement.x,
    y: position.y + displacement.y,
    z: position.z + displacement.z,
  };
  const hit = probe(position, target);
  if (hit && hit.distance > 0) {
    position = { ...hit.point };
    const vDotN = velocity.x * hit.normal.x + velocity.y * hit.normal.y + velocity.z * hit.normal.z;
    if (vDotN < 0) {
      velocity = {
        x: velocity.x - (1 + restitution) * vDotN * hit.normal.x,
        y: velocity.y - (1 + restitution) * vDotN * hit.normal.y,
        z: velocity.z - (1 + restitution) * vDotN * hit.normal.z,
      };
    }
    bouncesLeft -= 1;
    if (bouncesLeft < 0 || length3(velocity) < 0.8) {
      velocity = { x: 0, y: 0, z: 0 };
    }
  } else {
    position = target;
  }

  return { position, velocity, fuseLeft, bouncesLeft, active: fuseLeft > 0 };
}

export function projectileDetonated(state: ProjectileState): boolean {
  return state.active === false || state.fuseLeft <= 0;
}