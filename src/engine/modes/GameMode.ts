export interface GameMode {
  readonly id: string;
  readonly mapId: string;
  start(): void;
  update(dt: number): void;
  dispose(): void;
}
