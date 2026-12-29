import type { CombatTeam } from "../combat";
import type { KillEvent } from "../combat";
import type { Vec3 } from "../math";
import {
  createPlayerInventory,
  DEFAULT_EQUIPMENT_CATALOG,
  payoutAfterRound,
  purchaseEquipmentWithRules,
  type EquipmentCatalog,
  type EquipmentId,
  type PlayerRoundInventory,
} from "./competitive";
import {
  defaultOwnedWeapons,
  purchaseWeapon,
  type ShopCatalog,
} from "./economy";
import {
  advanceDefuse,
  advancePlant,
  assignBombCarrier,
  createChargeState,
  dropBomb,
  playerHasBomb,
  siteAt,
  tickCharge,
  tryPickupBomb,
  type ChargeState,
} from "./objective";
import type { RoundConfig, RoundHudState, RoundPhase, RoundResult, RoundSite } from "./types";
import {
  buildMatchResult,
  evaluateRoundEnd,
  formatRoundWinner,
  matchWinner,
  roundKillCredits,
  siteName,
} from "./rules";

export interface RoundCombatant {
  id: string;
  name: string;
  team: CombatTeam;
  alive: boolean;
  position: Vec3;
}

export interface CompetitiveRoundSim {
  config: RoundConfig;
  sites: RoundSite[];
  shop: ShopCatalog;
  equipment: EquipmentCatalog;
  phase: RoundPhase;
  roundNumber: number;
  freezeLeft: number;
  roundTimeLeft: number;
  attackRounds: number;
  defendRounds: number;
  charge: ChargeState;
  result: ReturnType<typeof buildMatchResult> | null;
  roundBanner: string | null;
  roundEndDelay: number;
}

export function createCompetitiveRoundSim(
  config: RoundConfig,
  sites: RoundSite[],
  shop: ShopCatalog,
  equipment: EquipmentCatalog = DEFAULT_EQUIPMENT_CATALOG,
): CompetitiveRoundSim & {
  money: Map<string, number>;
  inventory: Map<string, PlayerRoundInventory>;
  roundKills: Map<string, number>;
  lossStreak: Map<string, number>;
  teams: Map<string, CombatTeam>;
  teamSwitchRemaining: Map<string, number>;
  localInteract: Map<string, boolean>;
  plantedThisRound: boolean;
} {
  return {
    config,
    sites: sites.length > 0 ? sites : [],
    shop,
    equipment,
    phase: "freeze",
    roundNumber: 1,
    freezeLeft: config.freezeSeconds,
    roundTimeLeft: config.roundSeconds,
    attackRounds: 0,
    defendRounds: 0,
    charge: createChargeState(),
    result: null,
    roundBanner: null,
    roundEndDelay: 0,
    money: new Map(),
    inventory: new Map(),
    roundKills: new Map(),
    lossStreak: new Map(),
    teams: new Map(),
    teamSwitchRemaining: new Map(),
    localInteract: new Map(),
    plantedThisRound: false,
  };
}

export type CompetitiveSimState = ReturnType<typeof createCompetitiveRoundSim>;

export function seedCompetitiveSim(
  sim: CompetitiveSimState,
  combatants: Array<{ id: string; team: CombatTeam; name?: string }>,
): void {
  for (const entry of combatants) {
    sim.teams.set(entry.id, entry.team);
    sim.money.set(entry.id, sim.config.economy.startMoney);
    sim.inventory.set(entry.id, createPlayerInventory(defaultOwnedWeapons(sim.shop)));
    sim.roundKills.set(entry.id, 0);
    sim.lossStreak.set(entry.id, 0);
    sim.teamSwitchRemaining.set(entry.id, sim.config.teamSwitchAllowance);
    sim.localInteract.set(entry.id, false);
  }
}

export function pickHumanTeam(config: RoundConfig, attackCount: number, defendCount: number): CombatTeam {
  if (config.preferredTeam === "attack") {
    return "attack";
  }
  if (config.preferredTeam === "defend") {
    return "defend";
  }
  return attackCount <= defendCount ? "attack" : "defend";
}

export function beginRoundFreeze(sim: CompetitiveSimState): void {
  sim.phase = "freeze";
  sim.freezeLeft = sim.config.freezeSeconds;
  sim.charge = createChargeState();
  sim.plantedThisRound = false;
  sim.roundBanner = null;
  for (const id of sim.money.keys()) {
    sim.localInteract.set(id, false);
  }
}

export function startLiveRound(sim: CompetitiveSimState, attackers: string[]): void {
  sim.phase = "live";
  sim.roundTimeLeft = sim.config.roundSeconds;
  sim.charge = createChargeState();
  sim.plantedThisRound = false;
  sim.roundKills.clear();
  for (const id of sim.money.keys()) {
    sim.roundKills.set(id, 0);
    const inv = sim.inventory.get(id);
    if (inv) {
      sim.inventory.set(id, { ...inv, armor: false, defuseKit: false });
    }
  }
  const carrier = attackers.find((id) => sim.teams.get(id) === "attack") ?? attackers[0] ?? null;
  if (carrier) {
    sim.charge = assignBombCarrier(carrier, sim.charge);
  }
}

export function simPurchaseWeapon(sim: CompetitiveSimState, playerId: string, weaponId: string): boolean {
  if (sim.phase !== "freeze") {
    return false;
  }
  const money = sim.money.get(playerId) ?? sim.config.economy.startMoney;
  const inv = sim.inventory.get(playerId) ?? createPlayerInventory(defaultOwnedWeapons(sim.shop));
  const outcome = purchaseWeapon(money, weaponId, sim.shop, inv.ownedWeapons);
  if (!outcome.ok) {
    return false;
  }
  sim.money.set(playerId, outcome.money);
  sim.inventory.set(playerId, { ...inv, ownedWeapons: outcome.owned });
  return true;
}

export function simPurchaseEquipment(sim: CompetitiveSimState, playerId: string, item: EquipmentId): boolean {
  if (sim.phase !== "freeze") {
    return false;
  }
  const money = sim.money.get(playerId) ?? sim.config.economy.startMoney;
  const inv = sim.inventory.get(playerId) ?? createPlayerInventory(defaultOwnedWeapons(sim.shop));
  const outcome = purchaseEquipmentWithRules(
    money,
    item,
    sim.equipment,
    inv,
    sim.config.economy.maxMoney,
  );
  if (!outcome.ok) {
    return false;
  }
  sim.money.set(playerId, outcome.money);
  sim.inventory.set(playerId, outcome.inventory);
  return true;
}

export function simSwitchTeam(sim: CompetitiveSimState, playerId: string): CombatTeam | null {
  if (sim.phase !== "freeze") {
    return null;
  }
  const left = sim.teamSwitchRemaining.get(playerId) ?? 0;
  if (left <= 0) {
    return null;
  }
  const team = sim.teams.get(playerId);
  if (!team || team === "range") {
    return null;
  }
  const next: CombatTeam = team === "attack" ? "defend" : "attack";
  sim.teams.set(playerId, next);
  sim.teamSwitchRemaining.set(playerId, left - 1);
  return next;
}

export function simRecordKill(sim: CompetitiveSimState, event: KillEvent): void {
  if (sim.phase !== "live") {
    return;
  }
  sim.roundKills = roundKillCredits(sim.roundKills, event);
}

export function simOnCombatantDeath(sim: CompetitiveSimState, playerId: string, position: Vec3): void {
  if (sim.phase !== "live" || playerHasBomb(playerId, sim.charge)) {
    sim.charge = dropBomb(playerId, position, sim.charge);
  }
}

export function simTick(
  sim: CompetitiveSimState,
  dt: number,
  combatants: RoundCombatant[],
): RoundResult | null {
  if (sim.phase === "match-ended") {
    return null;
  }
  if (sim.phase === "round-ended") {
    sim.roundEndDelay -= dt;
    if (sim.roundEndDelay > 0) {
      return null;
    }
    const winner = matchWinner(sim.attackRounds, sim.defendRounds, sim.config.roundsToWin);
    if (winner) {
      sim.phase = "match-ended";
      sim.result = buildMatchResult(sim.attackRounds, sim.defendRounds, sim.config.roundsToWin);
      return null;
    }
    sim.roundNumber += 1;
    if (sim.roundNumber === sim.config.halftimeRound + 1) {
      halftimeSwap(sim);
    }
    beginRoundFreeze(sim);
    return null;
  }
  if (sim.phase === "freeze") {
    sim.freezeLeft = Math.max(0, sim.freezeLeft - dt);
    if (sim.freezeLeft <= 0) {
      const attackers = combatants.filter((c) => c.alive && c.team === "attack").map((c) => c.id);
      startLiveRound(sim, attackers);
    }
    return null;
  }

  sim.roundTimeLeft = Math.max(0, sim.roundTimeLeft - dt);
  sim.charge = tickCharge(sim.charge, dt, sim.config.chargeFuseSeconds);
  simTickObjective(sim, combatants, dt);
  return simCheckRoundEnd(sim, combatants);
}

function simTickObjective(sim: CompetitiveSimState, combatants: RoundCombatant[], dt: number): void {
  if (sim.phase !== "live") {
    return;
  }

  for (const combatant of combatants) {
    if (!combatant.alive || combatant.team !== "attack") {
      continue;
    }
    if (sim.charge.dropped && sim.localInteract.get(combatant.id)) {
      sim.charge = tryPickupBomb(combatant.id, combatant.position, sim.charge);
    }
  }

  if (sim.charge.planted) {
    const site = sim.sites.find((entry) => entry.id === sim.charge.siteId);
    if (site) {
      for (const combatant of combatants) {
        if (!combatant.alive || combatant.team !== "defend") {
          continue;
        }
        if (!siteAt(combatant.position, [site])) {
          continue;
        }
        if (!sim.localInteract.get(combatant.id)) {
          continue;
        }
        const inv = sim.inventory.get(combatant.id);
        const defuseSeconds =
          inv?.defuseKit
            ? sim.config.defuseSeconds / sim.equipment.defuseSpeedMultiplier
            : sim.config.defuseSeconds;
        const rate = combatant.id.startsWith("bot-") ? 0.35 : 1;
        const wasPlanted = sim.charge.planted;
        const next = advanceDefuse(sim.charge, dt * rate, defuseSeconds, site);
        if (wasPlanted && !next.planted) {
          sim.charge = createChargeState();
          finishRound(sim, "defend", "defuse");
          return;
        }
        sim.charge = next;
      }
    }
    return;
  }

  for (const combatant of combatants) {
    if (!combatant.alive || combatant.team !== "attack") {
      continue;
    }
    if (!playerHasBomb(combatant.id, sim.charge)) {
      continue;
    }
    const site = siteAt(combatant.position, sim.sites);
    if (!site) {
      continue;
    }
    if (!sim.localInteract.get(combatant.id)) {
      continue;
    }
    const rate = combatant.id.startsWith("bot-") ? 0.4 : 1;
    sim.charge = advancePlant(
      sim.charge,
      dt * rate,
      sim.config.plantSeconds,
      site,
      combatant.id,
      sim.config.chargeFuseSeconds,
    );
    if (sim.charge.planted) {
      sim.plantedThisRound = true;
      break;
    }
  }
}

function simCheckRoundEnd(
  sim: CompetitiveSimState,
  combatants: Array<{ id: string; team: CombatTeam; alive: boolean }>,
): RoundResult | null {
  const verdict = evaluateRoundEnd(sim.charge, sim.roundTimeLeft, combatants);
  if (verdict?.roundWinner) {
    finishRound(sim, verdict.roundWinner, verdict.reason);
    return verdict;
  }
  return null;
}

function finishRound(sim: CompetitiveSimState, winner: CombatTeam, reason: RoundResult["reason"]): void {
  if (sim.phase !== "live") {
    return;
  }
  if (winner === "attack") {
    sim.attackRounds += 1;
  } else {
    sim.defendRounds += 1;
  }
  for (const [id, team] of sim.teams) {
    const won = team === winner;
    const kills = sim.roundKills.get(id) ?? 0;
    const planted = sim.plantedThisRound && team === "attack";
    const money = sim.money.get(id) ?? sim.config.economy.startMoney;
    const streak = sim.lossStreak.get(id) ?? 0;
    const payout = payoutAfterRound(money, sim.config.economy, {
      won,
      plantedCharge: planted,
      kills,
      lossStreak: streak,
    });
    sim.money.set(id, payout.money);
    sim.lossStreak.set(id, payout.nextLossStreak);
  }
  sim.phase = "round-ended";
  sim.roundEndDelay = 4;
  sim.roundBanner = `${formatRoundWinner(winner)} win · ${reason}`;
}

function halftimeSwap(sim: CompetitiveSimState): void {
  for (const [id, team] of sim.teams) {
    if (team === "attack") {
      sim.teams.set(id, "defend");
    } else if (team === "defend") {
      sim.teams.set(id, "attack");
    }
    sim.teamSwitchRemaining.set(id, sim.config.teamSwitchAllowance);
  }
  sim.roundBanner = "Halftime — sides switched";
}

export function simHud(
  sim: CompetitiveSimState,
  localId: string,
  options: { spectator?: boolean } = {},
): RoundHudState {
  const loadout = [...(sim.inventory.get(localId)?.ownedWeapons ?? [])];
  const inv = sim.inventory.get(localId);
  const site = siteName(sim.sites, sim.charge.siteId);
  const localTeam = sim.teams.get(localId) ?? "attack";
  const carrierId = sim.charge.carrierId;
  const carrierName =
    carrierId !== null
      ? combatantName(carrierId, localId, sim)
      : sim.charge.dropped
        ? "Dropped"
        : null;

  let interactHint: string | null = null;
  if (sim.phase === "live" && sim.charge.planted) {
    interactHint = "Hold E to defuse the Relay charge";
  } else if (sim.phase === "live" && sim.charge.dropped && localTeam === "attack") {
    interactHint = "Hold E near charge to pick up";
  } else if (sim.phase === "live" && playerHasBomb(localId, sim.charge) && localTeam === "attack") {
    interactHint = "Hold E on site to plant the Relay charge";
  } else if (sim.phase === "freeze") {
    interactHint = "Buy weapons and equipment — press B";
  }

  return {
    phase: sim.phase,
    roundNumber: sim.roundNumber,
    freezeLeft: sim.freezeLeft,
    roundTimeLeft: sim.roundTimeLeft,
    attackRounds: sim.attackRounds,
    defendRounds: sim.defendRounds,
    roundsToWin: sim.config.roundsToWin,
    money: sim.money.get(localId) ?? sim.config.economy.startMoney,
    loadout,
    hasArmor: inv?.armor ?? false,
    hasDefuseKit: inv?.defuseKit ?? false,
    chargePlanted: sim.charge.planted,
    chargeSiteName: site,
    fuseLeft: sim.charge.planted ? sim.charge.fuseLeft : null,
    plantProgress: sim.charge.plantProgress,
    defuseProgress: sim.charge.defuseProgress,
    localTeam,
    bombCarrierName: carrierName,
    bombDropped: sim.charge.dropped,
    result: sim.result,
    interactHint,
    roundBanner: sim.roundBanner,
    spectator: Boolean(options.spectator),
    teamSwitchLeft: sim.teamSwitchRemaining.get(localId) ?? 0,
  };
}

function combatantName(id: string, localId: string, _sim: CompetitiveSimState): string {
  if (id === localId) {
    return "You";
  }
  return id.startsWith("bot-") ? id.replace("bot-", "Operator ") : id.slice(0, 12);
}

export function simLoadoutFor(sim: CompetitiveSimState, playerId: string): string[] {
  return [...(sim.inventory.get(playerId)?.ownedWeapons ?? defaultOwnedWeapons(sim.shop))];
}

export function simTeamFor(sim: CompetitiveSimState, playerId: string): CombatTeam {
  return sim.teams.get(playerId) ?? "attack";
}

export function simArmorReduction(sim: CompetitiveSimState, playerId: string): number {
  const inv = sim.inventory.get(playerId);
  return inv?.armor ? sim.equipment.armorReduction : 0;
}

/** Enable objective interact for bots that are in range (offline). */
export function simPrimeBotInteract(sim: CompetitiveSimState, combatants: RoundCombatant[]): void {
  for (const combatant of combatants) {
    if (!combatant.id.startsWith("bot-") || !combatant.alive) {
      continue;
    }
    let active = false;
    if (sim.charge.planted && combatant.team === "defend") {
      const site = sim.sites.find((entry) => entry.id === sim.charge.siteId);
      active = site ? Boolean(siteAt(combatant.position, [site])) : false;
    } else if (!sim.charge.planted && combatant.team === "attack" && playerHasBomb(combatant.id, sim.charge)) {
      active = Boolean(siteAt(combatant.position, sim.sites));
    } else if (sim.charge.dropped && combatant.team === "attack") {
      active = Boolean(sim.charge.dropPosition);
    }
    sim.localInteract.set(combatant.id, active);
  }
}

export function simStartMatch(sim: CompetitiveSimState): void {
  sim.roundNumber = 1;
  sim.attackRounds = 0;
  sim.defendRounds = 0;
  sim.result = null;
  beginRoundFreeze(sim);
}