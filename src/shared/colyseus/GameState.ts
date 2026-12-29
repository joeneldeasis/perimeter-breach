import { Schema, defineTypes } from "@colyseus/schema";

/** Match metadata replicated through Colyseus schema (player poses use the `players` message). */
export class GameState extends Schema {
  phase = "countdown";
  countdown = 0;
  timeLeft = 0;
  killLimit = 30;
  mapId = "relay";
  kind = "tdm";
}

defineTypes(GameState, {
  phase: "string",
  countdown: "number",
  timeLeft: "number",
  killLimit: "number",
  mapId: "string",
  kind: "string",
});