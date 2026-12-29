import { Client } from "colyseus.js";
import { GameState } from "../src/shared/colyseus/GameState.ts";

const url = process.env.COLYSEUS_URL ?? "ws://127.0.0.1:2567";
const roomName = process.env.ROOM_NAME ?? "smoke-room";

async function main() {
  const clientA = new Client(url);
  const clientB = new Client(url);
  const roomA = await clientA.joinOrCreate(
    "deathmatch",
    {
      roomName,
      mapId: "relay",
      kind: "tdm",
      durationSeconds: 120,
      killLimit: 20,
      weaponIds: ["kestrel", "needle"],
      maxPlayers: 8,
    },
    GameState,
  );
  let playerCount = 0;
  roomA.onMessage("welcome", () => {});
  roomA.onMessage("players", (payload) => {
    playerCount = payload.players?.length ?? 0;
  });
  roomB.onMessage("welcome", () => {});
  roomB.onMessage("players", () => {});

  const roomB = await clientB.joinOrCreate(
    "deathmatch",
    {
      roomName,
      mapId: "relay",
      kind: "tdm",
      durationSeconds: 120,
      killLimit: 20,
      weaponIds: ["kestrel", "needle"],
      maxPlayers: 8,
    },
    GameState,
  );
  let seq = 0;
  const interval = setInterval(() => {
    seq += 1;
    const frame = {
      seq,
      clientTimeMs: Date.now(),
      forward: seq % 4 === 0 ? 1 : 0,
      strafe: 0,
      jump: false,
      crouch: false,
      walk: false,
      yaw: 0.1 * seq,
      pitch: 0,
      firePressed: false,
      fireHeld: false,
      reloadPressed: false,
      aimHeld: false,
      slot: null,
      interact: false,
    };
    roomA.send("input", { frame, clientTimeMs: frame.clientTimeMs });
  }, 1000 / 64);

  await new Promise((resolve) => setTimeout(resolve, 1200));
  clearInterval(interval);
  console.log(JSON.stringify({ ok: true, players: playerCount, roomId: roomA.roomId }));
  await roomA.leave();
  await roomB.leave();
}

main().catch((error) => {
  console.error(JSON.stringify({ ok: false, error: String(error) }));
  process.exit(1);
});