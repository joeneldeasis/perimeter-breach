export type BotDifficulty = "easy" | "normal" | "hard" | "expert";

export interface DifficultyProfile {
  id: BotDifficulty;
  reactionSeconds: number;
  aimError: number;
  fovDegrees: number;
  viewDistance: number;
  fireInterval: number;
}

export const DIFFICULTY: Record<BotDifficulty, DifficultyProfile> = {
  easy: {
    id: "easy",
    reactionSeconds: 0.62,
    aimError: 0.11,
    fovDegrees: 68,
    viewDistance: 28,
    fireInterval: 0.42,
  },
  normal: {
    id: "normal",
    reactionSeconds: 0.38,
    aimError: 0.065,
    fovDegrees: 78,
    viewDistance: 36,
    fireInterval: 0.32,
  },
  hard: {
    id: "hard",
    reactionSeconds: 0.22,
    aimError: 0.038,
    fovDegrees: 88,
    viewDistance: 44,
    fireInterval: 0.24,
  },
  expert: {
    id: "expert",
    reactionSeconds: 0.14,
    aimError: 0.022,
    fovDegrees: 96,
    viewDistance: 52,
    fireInterval: 0.18,
  },
};

export function parseDifficulty(value: unknown): BotDifficulty {
  return value === "easy" || value === "hard" || value === "expert" ? value : "normal";
}
