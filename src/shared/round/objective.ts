import type { Vec3 } from "../math";
import type { CombatTeam } from "../combat";
import type { RoundSite } from "./types";

export interface ChargeState {
  planted: boolean;
  siteId: string | null;
  fuseLeft: number;
  plantProgress: number;
  defuseProgress: number;
  planterId: string | null;
}

export function createChargeState(): ChargeState {
  return {
    planted: false,
    siteId: null,
    fuseLeft: 0,
    plantProgress: 0,
    defuseProgress: 0,
    planterId: null,
  };
}

export function distanceToSite(position: Vec3, site: RoundSite): number {
  const dx = position.x - site.position[0];
  const dy = position.y - site.position[1];
  const dz = position.z - site.position[2];
  return Math.hypot(dx, dy, dz);
}

export function siteAt(position: Vec3, sites: RoundSite[]): RoundSite | null {
  for (const site of sites) {
    if (distanceToSite(position, site) <= site.radius) {
      return site;
    }
  }
  return null;
}

export function tickCharge(state: ChargeState, dt: number, _fuseSeconds: number): ChargeState {
  if (!state.planted) {
    return state;
  }
  const fuseLeft = Math.max(0, state.fuseLeft - dt);
  return { ...state, fuseLeft, defuseProgress: 0, plantProgress: 0 };
}

export function advancePlant(
  state: ChargeState,
  dt: number,
  plantSeconds: number,
  site: RoundSite,
  planterId: string,
  fuseSeconds: number,
): ChargeState {
  if (state.planted) {
    return state;
  }
  const plantProgress =
    state.siteId === site.id && state.planterId === planterId
      ? Math.min(1, state.plantProgress + dt / plantSeconds)
      : Math.min(state.plantProgress, state.plantProgress);
  if (plantProgress >= 1) {
    return {
      planted: true,
      siteId: site.id,
      fuseLeft: fuseSeconds,
      plantProgress: 0,
      defuseProgress: 0,
      planterId: null,
    };
  }
  return {
    ...state,
    siteId: site.id,
    planterId,
    plantProgress,
    defuseProgress: 0,
  };
}

export function advanceDefuse(
  state: ChargeState,
  dt: number,
  defuseSeconds: number,
  site: RoundSite,
): ChargeState {
  if (!state.planted || state.siteId !== site.id) {
    return { ...state, defuseProgress: 0 };
  }
  const defuseProgress = Math.min(1, state.defuseProgress + dt / defuseSeconds);
  if (defuseProgress >= 1) {
    return createChargeState();
  }
  return { ...state, defuseProgress };
}

export function chargeDetonated(state: ChargeState): boolean {
  return state.planted && state.fuseLeft <= 0;
}

export function teamAliveCount(
  combatants: Array<{ team: CombatTeam; alive: boolean }>,
  team: CombatTeam,
): number {
  return combatants.filter((entry) => entry.team === team && entry.alive).length;
}