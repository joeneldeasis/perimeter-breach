import type { ActiveWorldEffect, ThrowRequest } from "../../shared/equipment";
import type { OnlineMatchConfig } from "../../shared/net/config";
import type { PlayerInputFrame } from "../../shared/net/input";
import type { TacticalIntent } from "../equipment/TacticalEquipmentSystem";
import { OnlineSession, type NetworkDebugSim } from "./OnlineSession";

export type NetworkMode = "offline" | "online";

/**
 * Client networking boundary. Offline play never opens a socket; online play
 * sends input frames only and never submits combat outcomes to the server.
 */
export class NetworkRuntime {
  private online: OnlineSession | null = null;

  get mode(): NetworkMode {
    return this.online ? "online" : "offline";
  }

  get connected(): boolean {
    return this.online?.connected ?? false;
  }

  get onlineSession(): OnlineSession | null {
    return this.online;
  }

  startOfflineSession(): void {
    void this.online?.disconnect();
    this.online = null;
  }

  async startOnlineSession(serverUrl: string, config: OnlineMatchConfig): Promise<void> {
    this.online = new OnlineSession();
    await this.online.connect(serverUrl, config);
  }

  setDebugSim(sim: Partial<NetworkDebugSim>): void {
    this.online?.setDebugSim(sim);
  }

  sendInput(frame: Omit<PlayerInputFrame, "seq" | "clientTimeMs">): void {
    this.online?.queueInput(frame);
  }

  sendTacticalIntent(intent: TacticalIntent): void {
    this.online?.sendTacticalIntent(intent);
  }

  sendTacticalThrow(request: ThrowRequest): void {
    this.online?.sendTacticalThrow(request);
  }

  onWorldEffects(listener: (effects: ActiveWorldEffect[]) => void): void {
    this.online?.onWorldEffects(listener);
  }

  onTacticalProjectiles(listener: (list: Array<{ id: number; x: number; y: number; z: number }>) => void): void {
    this.online?.onTacticalProjectiles(listener);
  }

  dispose(): void {
    void this.online?.disconnect();
    this.online = null;
  }
}