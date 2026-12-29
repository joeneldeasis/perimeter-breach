/** Authoritative player snapshot broadcast from the Colyseus room. */
export interface PlayerSnapshotWire {
  sessionId: string;
  name: string;
  team: "attack" | "defend";
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  health: number;
  alive: boolean;
  weaponId: string;
  magazine: number;
  reserve: number;
  lastProcessedSeq: number;
  serverTimeMs: number;
  rttMs: number;
  kills: number;
  deaths: number;
}

export interface PlayerSnapshotMessage {
  players: PlayerSnapshotWire[];
}