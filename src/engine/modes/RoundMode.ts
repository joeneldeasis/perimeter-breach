import type { CombatTeam, KillEvent } from "../../shared/combat";
import type { ShopCatalog } from "../../shared/round/economy";
import { DEFAULT_EQUIPMENT_CATALOG, type EquipmentCatalog, type EquipmentId } from "../../shared/round/competitive";
import {
  createCompetitiveRoundSim,
  pickHumanTeam,
  seedCompetitiveSim,
  simHud,
  simLoadoutFor,
  simOnCombatantDeath,
  simPrimeBotInteract,
  simPurchaseEquipment,
  simPurchaseWeapon,
  simRecordKill,
  simStartMatch,
  simSwitchTeam,
  simTeamFor,
  simTick,
  simArmorReduction,
  type CompetitiveSimState,
  type RoundCombatant,
} from "../../shared/round/sim";
import type { RoundConfig, RoundHudState, RoundPhase, RoundSite } from "../../shared/round";
import type { Vec3 } from "../../shared/math";
import type { GameMode } from "./GameMode";

export class RoundMode implements GameMode {
  readonly id = "round";
  readonly mapId: string;
  readonly config: RoundConfig;
  private readonly sim: CompetitiveSimState;

  constructor(config: RoundConfig, sites: RoundSite[], shop: ShopCatalog, equipment?: EquipmentCatalog) {
    this.config = config;
    this.mapId = config.mapId;
    this.sim = createCompetitiveRoundSim(config, sites, shop, equipment ?? DEFAULT_EQUIPMENT_CATALOG);
  }

  get phase(): RoundPhase {
    return this.sim.phase;
  }

  get live(): boolean {
    return this.sim.phase === "live";
  }

  start(_immediate = false): void {
    simStartMatch(this.sim);
  }

  seed(combatants: Array<{ id: string; team: CombatTeam; name?: string }>): void {
    const attack = combatants.filter((c) => c.team === "attack").length;
    const defend = combatants.filter((c) => c.team === "defend").length;
    const humanTeam = pickHumanTeam(this.config, attack, defend);
    const mapped = combatants.map((entry) =>
      entry.id === "local" ? { ...entry, team: humanTeam } : entry,
    );
    seedCompetitiveSim(this.sim, mapped);
  }

  setInteract(held: boolean): void {
    this.sim.localInteract.set("local", held);
  }

  purchaseLocal(weaponId: string): boolean {
    return simPurchaseWeapon(this.sim, "local", weaponId);
  }

  purchaseEquipmentLocal(item: EquipmentId): boolean {
    return simPurchaseEquipment(this.sim, "local", item);
  }

  switchTeamLocal(): CombatTeam | null {
    return simSwitchTeam(this.sim, "local");
  }

  loadoutFor(id: string): string[] {
    return simLoadoutFor(this.sim, id);
  }

  teamFor(id: string): CombatTeam {
    return simTeamFor(this.sim, id);
  }

  armorReductionFor(id: string): number {
    return simArmorReduction(this.sim, id);
  }

  recordKill(event: KillEvent): void {
    simRecordKill(this.sim, event);
  }

  onPlayerDeath(playerId: string, position: Vec3): void {
    simOnCombatantDeath(this.sim, playerId, position);
  }

  update(dt: number): void {
    if (this.sim.phase === "live") {
      return;
    }
    simTick(this.sim, dt, []);
  }

  tickObjective(
    combatants: Array<{ id: string; team: CombatTeam; alive: boolean; position: Vec3 }>,
    dt: number,
  ): void {
    if (this.sim.phase !== "live") {
      return;
    }
    const list: RoundCombatant[] = combatants.map((entry) => ({
      ...entry,
      name: entry.id,
      position: entry.position,
    }));
    simPrimeBotInteract(this.sim, list);
    simTick(this.sim, dt, list);
  }

  hud(localAlive: boolean): RoundHudState {
    return simHud(this.sim, "local", { spectator: this.sim.phase === "live" && !localAlive });
  }

  hudState(playerId: string): RoundHudState {
    const alive = playerId === "local";
    return simHud(this.sim, playerId, { spectator: this.sim.phase === "live" && !alive });
  }

  setMoneyLocal(playerId: string, money: number): boolean {
    this.sim.money.set(playerId, money);
    return true;
  }

  dispose(): void {
    this.sim.money.clear();
    this.sim.inventory.clear();
    this.sim.roundKills.clear();
    this.sim.teams.clear();
    this.sim.lossStreak.clear();
    this.sim.teamSwitchRemaining.clear();
    this.sim.localInteract.clear();
    this.sim.result = null;
  }
}