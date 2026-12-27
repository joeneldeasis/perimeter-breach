import type { CombatTeam } from "../../shared/combat";

export type TeamModelId = "vesper" | "aegis";

export interface TeamDefinition {
  id: TeamModelId;
  name: string;
  combatTeam: CombatTeam;
  lod0: string;
  lod1: string;
  lod2: string;
}

export const TEAMS: Record<TeamModelId, TeamDefinition> = {
  vesper: {
    id: "vesper",
    name: "Vesper",
    combatTeam: "attack",
    lod0: "/characters/vesper.glb",
    lod1: "/characters/vesper-lod1.glb",
    lod2: "/characters/vesper-lod2.glb",
  },
  aegis: {
    id: "aegis",
    name: "Aegis",
    combatTeam: "defend",
    lod0: "/characters/aegis.glb",
    lod1: "/characters/aegis-lod1.glb",
    lod2: "/characters/aegis-lod2.glb",
  },
};

export function teamForCombat(team: CombatTeam): TeamModelId {
  return team === "defend" ? "aegis" : "vesper";
}
