export type BindingAction =
  | "forward"
  | "back"
  | "left"
  | "right"
  | "jump"
  | "crouch"
  | "walk"
  | "reload"
  | "interact"
  | "primary"
  | "secondary"
  | "melee"
  | "drop"
  | "scoreboard"
  | "pause"
  | "buy"
  | "throwTactical"
  | "tacticalFrag"
  | "tacticalFlash"
  | "tacticalSmoke"
  | "tacticalDecoy"
  | "tacticalIncendiary";

export type KeyBindings = Record<BindingAction, string>;

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  jump: "Space",
  crouch: "ControlLeft",
  walk: "ShiftLeft",
  reload: "KeyR",
  interact: "KeyE",
  primary: "Digit1",
  secondary: "Digit2",
  melee: "Digit3",
  drop: "KeyG",
  scoreboard: "Tab",
  pause: "Escape",
  buy: "KeyB",
  throwTactical: "KeyV",
  tacticalFrag: "Digit4",
  tacticalFlash: "Digit5",
  tacticalSmoke: "Digit6",
  tacticalDecoy: "Digit7",
  tacticalIncendiary: "Digit8",
};

export const BINDING_LABELS: Record<BindingAction, string> = {
  forward: "Move forward",
  back: "Move back",
  left: "Strafe left",
  right: "Strafe right",
  jump: "Jump",
  crouch: "Crouch",
  walk: "Walk",
  reload: "Reload",
  interact: "Use / plant / defuse",
  primary: "Primary weapon",
  secondary: "Secondary weapon",
  melee: "Melee",
  drop: "Drop weapon",
  scoreboard: "Scoreboard",
  pause: "Pause menu",
  buy: "Buy menu",
  throwTactical: "Throw tactical",
  tacticalFrag: "Select frag",
  tacticalFlash: "Select flash",
  tacticalSmoke: "Select smoke",
  tacticalDecoy: "Select decoy",
  tacticalIncendiary: "Select incendiary",
};

export function sanitizeKeyBindings(input: Partial<KeyBindings> | null | undefined): KeyBindings {
  const merged = { ...DEFAULT_KEY_BINDINGS, ...input };
  const result = { ...DEFAULT_KEY_BINDINGS };
  for (const key of Object.keys(DEFAULT_KEY_BINDINGS) as BindingAction[]) {
    const code = merged[key];
    result[key] = typeof code === "string" && code.length > 0 ? code : DEFAULT_KEY_BINDINGS[key];
  }
  return result;
}

export function formatBindingCode(code: string): string {
  return code
    .replace("Key", "")
    .replace("Digit", "")
    .replace("ControlLeft", "Ctrl")
    .replace("ShiftLeft", "Shift")
    .replace("Space", "Space");
}