import type { CombatTeam } from "../../shared/combat";
import type { Vec3 } from "../../shared/math";
import type { BotBehavior } from "../../shared/ai";

export interface BotState {
  id: string;
  name: string;
  team: CombatTeam;
  position: Vec3;
  yaw: number;
  health: number;
  alive: boolean;
  magazine: number;
  reserve: number;
  magazineSize: number;
  reloadSeconds: number;
  reloadTimer: number;
  fireCooldown: number;
  reactionTimer: number;
  engagedId: string | null;
  behavior: BotBehavior;
  targetId: string | null;
  lastKnown: Vec3 | null;
  path: Vec3[];
  pathIndex: number;
  goal: Vec3 | null;
  stuckTimer: number;
  lastPosition: Vec3;
  respawnTimer: number;
  hurtTimer: number;
  spawn: Vec3;
  spawnYaw: number;
  weaponId: string;
  range: number;
}
