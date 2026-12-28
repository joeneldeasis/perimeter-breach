import type { CombatTeam } from "../../shared/combat";
import { PRODUCTION } from "../assets/ProductionCatalog";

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
    lod0: PRODUCTION.characters.vesper.lod0,
    lod1: PRODUCTION.characters.vesper.lod1,
    lod2: PRODUCTION.characters.vesper.lod2,
  },
  aegis: {
    id: "aegis",
    name: "Aegis",
    combatTeam: "defend",
    lod0: PRODUCTION.characters.aegis.lod0,
    lod1: PRODUCTION.characters.aegis.lod1,
    lod2: PRODUCTION.characters.aegis.lod2,
  },
};

export function teamForCombat(team: CombatTeam): TeamModelId {
  return team === "defend" ? "aegis" : "vesper";
}
