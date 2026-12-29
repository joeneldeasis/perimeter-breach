import type { CombatTeam, KillEvent } from "../../shared/combat";
import type { ShopCatalog } from "../../shared/round/economy";
import {
  applyRoundPayout,
  defaultOwnedWeapons,
  purchaseWeapon,
  START_MONEY,
} from "../../shared/round/economy";
import {
  advanceDefuse,
  advancePlant,
  createChargeState,
  siteAt,
  tickCharge,
  type ChargeState,
} from "../../shared/round/objective";
import {
  buildMatchResult,
  evaluateRoundEnd,
  matchWinner,
  roundKillCredits,
  siteName,
  type RoundConfig,
  type RoundHudState,
  type RoundPhase,
  type RoundSite,
} from "../../shared/round";
import type { GameMode } from "./GameMode";

export class RoundMode implements GameMode {
  readonly id = "round";
  readonly mapId: string;
  readonly config: RoundConfig;

  phase: RoundPhase = "freeze";
  roundNumber = 1;
  freezeLeft: number;
  roundTimeLeft: number;
  attackRounds = 0;
  defendRounds = 0;
  charge: ChargeState = createChargeState();
  result: ReturnType<typeof buildMatchResult> | null = null;

  private readonly sites: RoundSite[];
  private readonly shop: ShopCatalog;
  private money = new Map<string, number>();
  private loadouts = new Map<string, Set<string>>();
  private roundKills = new Map<string, number>();
  private plantedThisRound = false;
  private roundEndDelay = 0;
  private readonly localTeam: CombatTeam = "attack";
  private localInteract = false;
  private combatantTeams = new Map<string, CombatTeam>();

  constructor(config: RoundConfig, sites: RoundSite[], shop: ShopCatalog) {
    this.config = config;
    this.mapId = config.mapId;
    this.sites = sites.length > 0 ? sites : [];
    this.shop = shop;
    this.freezeLeft = config.freezeSeconds;
    this.roundTimeLeft = config.roundSeconds;
  }

  get live(): boolean {
    return this.phase === "live";
  }

  start(_immediate = false): void {
    this.roundNumber = 1;
    this.attackRounds = 0;
    this.defendRounds = 0;
    this.result = null;
    this.beginRoundFreeze();
  }

  seed(combatants: Array<{ id: string; team: CombatTeam }>): void {
    this.combatantTeams = new Map(combatants.map((entry) => [entry.id, entry.team]));
    for (const entry of combatants) {
      this.money.set(entry.id, START_MONEY);
      this.loadouts.set(entry.id, new Set(defaultOwnedWeapons(this.shop)));
      this.roundKills.set(entry.id, 0);
    }
  }

  setInteract(held: boolean): void {
    this.localInteract = held;
  }

  purchaseLocal(weaponId: string): boolean {
    if (this.phase !== "freeze") {
      return false;
    }
    const money = this.money.get("local") ?? START_MONEY;
    const owned = this.loadouts.get("local") ?? new Set(defaultOwnedWeapons(this.shop));
    const outcome = purchaseWeapon(money, weaponId, this.shop, owned);
    if (!outcome.ok) {
      return false;
    }
    this.money.set("local", outcome.money);
    this.loadouts.set("local", outcome.owned);
    return true;
  }

  loadoutFor(id: string): string[] {
    return [...(this.loadouts.get(id) ?? new Set(defaultOwnedWeapons(this.shop)))];
  }

  recordKill(event: KillEvent): void {
    if (this.phase !== "live") {
      return;
    }
    this.roundKills = roundKillCredits(this.roundKills, event);
  }

  update(dt: number): void {
    if (this.phase === "match-ended") {
      return;
    }
    if (this.phase === "round-ended") {
      this.roundEndDelay -= dt;
      if (this.roundEndDelay <= 0) {
        const winner = matchWinner(this.attackRounds, this.defendRounds, this.config.roundsToWin);
        if (winner) {
          this.phase = "match-ended";
          this.result = buildMatchResult(this.attackRounds, this.defendRounds, this.config.roundsToWin);
        } else {
          this.roundNumber += 1;
          this.beginRoundFreeze();
        }
      }
      return;
    }
    if (this.phase === "freeze") {
      this.freezeLeft = Math.max(0, this.freezeLeft - dt);
      if (this.freezeLeft <= 0) {
        this.phase = "live";
        this.roundTimeLeft = this.config.roundSeconds;
        this.charge = createChargeState();
        this.plantedThisRound = false;
        this.roundKills = new Map();
        for (const id of this.money.keys()) {
          this.roundKills.set(id, 0);
        }
      }
      return;
    }

    this.roundTimeLeft = Math.max(0, this.roundTimeLeft - dt);
    this.charge = tickCharge(this.charge, dt, this.config.chargeFuseSeconds);
  }

  tickObjective(
    combatants: Array<{ id: string; team: CombatTeam; alive: boolean; position: { x: number; y: number; z: number } }>,
    dt: number,
  ): void {
    if (this.phase !== "live") {
      return;
    }

    if (this.charge.planted) {
      const site = this.sites.find((entry) => entry.id === this.charge.siteId);
      if (site) {
        for (const combatant of combatants) {
          if (!combatant.alive || combatant.team !== "defend") {
            continue;
          }
          if (!siteAt(combatant.position, [site])) {
            continue;
          }
          if (combatant.id === "local" && !this.localInteract) {
            continue;
          }
          const rate = combatant.id === "local" ? 1 : 0.35;
          const wasPlanted = this.charge.planted;
          const next = advanceDefuse(this.charge, dt * rate, this.config.defuseSeconds, site);
          if (wasPlanted && !next.planted) {
            this.charge = createChargeState();
            this.finishRound("defend");
            return;
          }
          this.charge = next;
        }
      }
      this.checkCombatEnd(combatants);
      return;
    }

    for (const combatant of combatants) {
      if (!combatant.alive || combatant.team !== "attack") {
        continue;
      }
      const site = siteAt(combatant.position, this.sites);
      if (!site) {
        continue;
      }
      if (combatant.id === "local" && !this.localInteract) {
        continue;
      }
      const rate = combatant.id === "local" ? 1 : 0.4;
      this.charge = advancePlant(
        this.charge,
        dt * rate,
        this.config.plantSeconds,
        site,
        combatant.id,
        this.config.chargeFuseSeconds,
      );
      if (this.charge.planted) {
        this.plantedThisRound = true;
        break;
      }
    }
    this.checkCombatEnd(combatants);
  }

  checkCombatEnd(
    combatants: Array<{ id: string; team: CombatTeam; alive: boolean }>,
  ): void {
    const verdict = evaluateRoundEnd(this.charge, this.roundTimeLeft, combatants);
    if (verdict?.roundWinner) {
      this.finishRound(verdict.roundWinner);
    }
  }

  hud(): RoundHudState {
    const loadout = this.loadoutFor("local");
    const site = siteName(this.sites, this.charge.siteId);
    let interactHint: string | null = null;
    if (this.phase === "live" && this.charge.planted) {
      interactHint = "Hold E to disarm the Relay charge";
    } else if (this.phase === "live" && !this.charge.planted && this.localTeam === "attack") {
      interactHint = "Hold E on site to plant the Relay charge";
    } else if (this.phase === "freeze") {
      interactHint = "Buy weapons — press B";
    }
    return {
      phase: this.phase,
      roundNumber: this.roundNumber,
      freezeLeft: this.freezeLeft,
      roundTimeLeft: this.roundTimeLeft,
      attackRounds: this.attackRounds,
      defendRounds: this.defendRounds,
      roundsToWin: this.config.roundsToWin,
      money: this.money.get("local") ?? START_MONEY,
      loadout,
      chargePlanted: this.charge.planted,
      chargeSiteName: site,
      fuseLeft: this.charge.planted ? this.charge.fuseLeft : null,
      plantProgress: this.charge.plantProgress,
      defuseProgress: this.charge.defuseProgress,
      localTeam: this.localTeam,
      result: this.result,
      interactHint,
    };
  }

  dispose(): void {
    this.money.clear();
    this.loadouts.clear();
    this.roundKills.clear();
    this.combatantTeams.clear();
    this.result = null;
  }

  private beginRoundFreeze(): void {
    this.phase = "freeze";
    this.freezeLeft = this.config.freezeSeconds;
    this.charge = createChargeState();
    this.plantedThisRound = false;
    this.localInteract = false;
  }

  private finishRound(winner: CombatTeam): void {
    if (this.phase !== "live") {
      return;
    }
    if (winner === "attack") {
      this.attackRounds += 1;
    } else {
      this.defendRounds += 1;
    }
    for (const [id, team] of this.combatantTeams) {
      const won = team === winner;
      const kills = this.roundKills.get(id) ?? 0;
      const planted = this.plantedThisRound && team === "attack";
      const money = this.money.get(id) ?? START_MONEY;
      this.money.set(id, applyRoundPayout(money, { won, plantedCharge: planted, kills }));
    }
    this.phase = "round-ended";
    this.roundEndDelay = 4;
  }
}