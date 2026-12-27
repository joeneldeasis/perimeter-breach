export type NetworkMode = "offline";

/**
 * Networking boundary. Phase 1 runs a local offline session only.
 * Authoritative multiplayer is not started.
 */
export class NetworkRuntime {
  readonly mode: NetworkMode = "offline";
  readonly connected = false;

  startOfflineSession(): void {
    // Local play does not open a socket.
  }

  dispose(): void {
    // No connection to close.
  }
}
