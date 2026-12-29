import { DEFAULT_KEY_BINDINGS, sanitizeKeyBindings, type KeyBindings } from "../../shared/keybindings";

let active = { ...DEFAULT_KEY_BINDINGS };

export function setActiveBindings(bindings: KeyBindings): void {
  active = sanitizeKeyBindings(bindings);
}

export function getActiveBindings(): KeyBindings {
  return active;
}

export function isBinding(code: string, action: keyof KeyBindings): boolean {
  return active[action] === code;
}