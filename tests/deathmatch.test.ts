import { describe, expect, it } from "vitest";
import { selectTarget } from "../src/shared/ai";
import {
  applyKill,
  createScoreboard,
  determineWinner,
  pickSpawn,
  reachedKillLimit,
  sanitizeMatchConfig,
  teamForBot,
} from "../src/shared/match";
import { DeathmatchMode } from "../src/engine/modes/DeathmatchMode";

const kill = (attackerId: string, victimId: string) => ({
  attackerId,
  attackerName: attackerId,
  victimId,
  victimName: victimId,
  weaponId: "kestrel",
  headshot: false,
  time: 1,
});

describe("match config", () => {
  it("sanitizes map, bots, duration, kill limit, and weapons", () => {
    const config = sanitizeMatchConfig({
      mapId: "nope",
      kind: "ffa",
      botCount: 99,
      durationSeconds: 5,
      killLimit: -4,
      weaponIds: ["missing"],
    });
    expect(config.mapId).toBe("dev-yard");
    expect(config.kind).toBe("ffa");
    expect(config.botCount).toBe(16);
    expect(config.durationSeconds).toBe(30);
    expect(config.killLimit).toBe(0);
    expect(config.weaponIds).toEqual(["kestrel", "needle"]);
  });
});

describe("spawns and teams", () => {
  const spawns = [
    { id: "a", team: "attack" as const, position: [0, 0, 8] as [number, number, number], yaw: 0 },
    { id: "d", team: "defend" as const, position: [0, 0, -8] as [number, number, number], yaw: Math.PI },
  ];

  it("picks team spawns for TDM and any spawn for FFA", () => {
    expect(pickSpawn(spawns, "tdm", "defend", [], () => 0).id).toBe("d");
    expect(["attack", "defend"]).toContain(pickSpawn(spawns, "ffa", "attack", [], () => 0.9).team);
  });

  it("balances TDM bots around the local player", () => {
    const teams = Array.from({ length: 10 }, (_, index) => teamForBot(index, 10, "tdm"));
    expect(teams.filter((team) => team === "attack")).toHaveLength(4);
    expect(teams.filter((team) => team === "defend")).toHaveLength(6);
  });
});

describe("scoring and winners", () => {
  it("tracks kills and deaths and ends on the kill limit", () => {
    let scores = createScoreboard([
      { id: "local", name: "You", team: "attack" },
      { id: "bot-1", name: "Aegis 1", team: "defend" },
    ]);
    scores = applyKill(scores, kill("local", "bot-1"));
    scores = applyKill(scores, kill("local", "bot-1"));
    expect(scores.find((entry) => entry.id === "local")?.kills).toBe(2);
    expect(scores.find((entry) => entry.id === "bot-1")?.deaths).toBe(2);
    expect(reachedKillLimit("ffa", scores, 2)).toBe(true);
    expect(determineWinner("ffa", scores, "kill-limit").winnerId).toBe("local");
  });

  it("declares a TDM winner from team kills", () => {
    const scores = [
      { id: "local", name: "You", team: "attack" as const, kills: 4, deaths: 1 },
      { id: "bot-1", name: "Aegis 1", team: "defend" as const, kills: 2, deaths: 3 },
    ];
    const result = determineWinner("tdm", scores, "time");
    expect(result.winnerTeam).toBe("attack");
    expect(result.winnerName).toBe("Vesper");
  });

  it("lets free-for-all bots target teammates", () => {
    const target = selectTarget(
      "bot-1",
      "attack",
      { x: 0, y: 0, z: 0 },
      [{ id: "local", team: "attack", alive: true, position: { x: 0, y: 0, z: -3 }, visible: true }],
      true,
    );
    expect(target).toBe("local");
  });
});

describe("deathmatch lifecycle", () => {
  it("counts down, scores during live play, ends on time, and restarts", () => {
    const mode = new DeathmatchMode(
      sanitizeMatchConfig({ durationSeconds: 30, killLimit: 5, kind: "ffa", botCount: 10 }),
    );
    mode.seed([
      { id: "local", name: "You", team: "attack" },
      { id: "bot-1", name: "Aegis 1", team: "defend" },
    ]);
    mode.start();
    expect(mode.phase).toBe("countdown");
    mode.recordKill(kill("local", "bot-1"));
    expect(mode.hud().localKills).toBe(0);

    for (let i = 0; i < 64 * 3; i += 1) {
      mode.update(1 / 64);
    }
    expect(mode.phase).toBe("live");
    mode.recordKill(kill("local", "bot-1"));
    expect(mode.hud().localKills).toBe(1);

    for (let i = 0; i < 64 * 30; i += 1) {
      mode.update(1 / 64);
    }
    expect(mode.phase).toBe("ended");
    expect(mode.result?.winnerId).toBe("local");

    mode.start();
    mode.seed([
      { id: "local", name: "You", team: "attack" },
      { id: "bot-1", name: "Aegis 1", team: "defend" },
    ]);
    expect(mode.phase).toBe("countdown");
    expect(mode.hud().localKills).toBe(0);
    expect(mode.result).toBeNull();
  });

  it("ends immediately when the kill limit is reached", () => {
    const mode = new DeathmatchMode(sanitizeMatchConfig({ durationSeconds: 60, killLimit: 1, kind: "tdm" }));
    mode.seed([
      { id: "local", name: "You", team: "attack" },
      { id: "bot-1", name: "Aegis 1", team: "defend" },
    ]);
    mode.start();
    mode.phase = "live";
    mode.recordKill(kill("local", "bot-1"));
    expect(mode.phase).toBe("ended");
    expect(mode.result?.reason).toBe("kill-limit");
    expect(mode.result?.winnerTeam).toBe("attack");
  });
});
