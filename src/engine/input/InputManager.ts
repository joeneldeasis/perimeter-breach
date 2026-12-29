import type { MoveIntent } from "../../shared/types";
import type { BindingAction } from "../../shared/keybindings";
import { getActiveBindings } from "./activeBindings";

const SYSTEM_CODES = new Set(["F3", "KeyC", "ControlRight", "ShiftRight"]);

export class InputManager {
  private readonly keys = new Set<string>();
  private mouseDx = 0;
  private mouseDy = 0;
  private jumpQueued = false;
  private fireHeld = false;
  private firePressed = false;
  private reloadPressed = false;
  private dropPressed = false;
  private aimHeld = false;
  private slotPressed: number | null = null;
  private throwTacticalPressed = false;
  private tacticalSelect: import("../../shared/equipment/types").GrenadeEquipmentId | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private locked = false;
  pointerLocked = false;

  attach(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("mousemove", this.onMouseMove);
    document.addEventListener("pointerlockchange", this.onPointerLockChange);
    canvas.addEventListener("mousedown", this.onCanvasMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
  }

  detach(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("mousemove", this.onMouseMove);
    document.removeEventListener("pointerlockchange", this.onPointerLockChange);
    this.canvas?.removeEventListener("mousedown", this.onCanvasMouseDown);
    window.removeEventListener("mouseup", this.onMouseUp);
    this.canvas = null;
    this.keys.clear();
    this.mouseDx = 0;
    this.mouseDy = 0;
    this.jumpQueued = false;
    this.fireHeld = false;
    this.firePressed = false;
    this.reloadPressed = false;
    this.dropPressed = false;
    this.aimHeld = false;
    this.slotPressed = null;
  }

  requestLock(): void {
    if (!this.canvas || this.locked) {
      return;
    }
    const lock = this.canvas.requestPointerLock();
    if (lock && typeof lock.catch === "function") {
      void lock.catch(() => {
        this.pointerLocked = false;
        this.locked = false;
      });
    }
  }

  exitLock(): void {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  consumeLook(): { dx: number; dy: number } {
    const look = { dx: this.mouseDx, dy: this.mouseDy };
    this.mouseDx = 0;
    this.mouseDy = 0;
    return look;
  }

  consumeMoveIntent(): MoveIntent {
    const b = getActiveBindings();
    const intent: MoveIntent = {
      forward: (this.keys.has(b.forward) ? 1 : 0) + (this.keys.has(b.back) ? -1 : 0),
      strafe: (this.keys.has(b.right) ? 1 : 0) + (this.keys.has(b.left) ? -1 : 0),
      jump: this.jumpQueued,
      crouch:
        this.keys.has(b.crouch) || this.keys.has("ControlRight") || this.keys.has("KeyC"),
      walk: this.keys.has(b.walk) || this.keys.has("ShiftRight"),
    };
    this.jumpQueued = false;
    return intent;
  }

  isActionHeld(action: BindingAction): boolean {
    return this.keys.has(getActiveBindings()[action]);
  }

  wasPressed(code: string): boolean {
    return this.keys.has(code);
  }

  interactHeld(): boolean {
    return this.isActionHeld("interact");
  }

  scoreboardHeld(): boolean {
    return this.isActionHeld("scoreboard");
  }

  consumeTacticalIntent(): {
    select: import("../../shared/equipment/types").GrenadeEquipmentId | null;
    throwPressed: boolean;
  } {
    const intent = {
      select: this.tacticalSelect,
      throwPressed: this.throwTacticalPressed,
    };
    this.throwTacticalPressed = false;
    this.tacticalSelect = null;
    return intent;
  }

  consumeWeaponIntent(): {
    fireHeld: boolean;
    firePressed: boolean;
    reloadPressed: boolean;
    aimHeld: boolean;
    dropPressed: boolean;
    slot: number | null;
  } {
    const intent = {
      fireHeld: this.fireHeld,
      firePressed: this.firePressed,
      reloadPressed: this.reloadPressed,
      aimHeld: this.aimHeld,
      dropPressed: this.dropPressed,
      slot: this.slotPressed,
    };
    this.firePressed = false;
    this.reloadPressed = false;
    this.dropPressed = false;
    this.slotPressed = null;
    return intent;
  }

  private shouldCapture(code: string): boolean {
    if (SYSTEM_CODES.has(code)) {
      return true;
    }
    return Object.values(getActiveBindings()).includes(code);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.shouldCapture(event.code)) {
      event.preventDefault();
    }
    const b = getActiveBindings();
    if (event.code === b.jump && !event.repeat) {
      this.jumpQueued = true;
    }
    if (event.code === b.reload && !event.repeat) {
      this.reloadPressed = true;
    }
    if (event.code === b.primary && !event.repeat) {
      this.slotPressed = 1;
    }
    if (event.code === b.secondary && !event.repeat) {
      this.slotPressed = 2;
    }
    if (event.code === b.melee && !event.repeat) {
      this.slotPressed = 3;
    }
    if (event.code === b.drop && !event.repeat) {
      this.dropPressed = true;
    }
    if (event.code === b.throwTactical && !event.repeat) {
      this.throwTacticalPressed = true;
    }
    const tacticalMap: Array<[string, import("../../shared/equipment/types").GrenadeEquipmentId]> = [
      [b.tacticalFrag, "frag"],
      [b.tacticalFlash, "flash"],
      [b.tacticalSmoke, "smoke"],
      [b.tacticalDecoy, "decoy"],
      [b.tacticalIncendiary, "incendiary"],
    ];
    for (const [code, id] of tacticalMap) {
      if (event.code === code && !event.repeat) {
        this.tacticalSelect = id;
      }
    }
    this.keys.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (!this.pointerLocked) {
      return;
    }
    this.mouseDx += event.movementX;
    this.mouseDy += event.movementY;
  };

  private readonly onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    this.locked = this.pointerLocked;
    if (!this.pointerLocked) {
      this.mouseDx = 0;
      this.mouseDy = 0;
    }
  };

  private readonly onCanvasMouseDown = (event: MouseEvent): void => {
    this.requestLock();
    if (!this.pointerLocked) {
      return;
    }
    if (event.button === 0) {
      this.fireHeld = true;
      this.firePressed = true;
    }
    if (event.button === 2) {
      this.aimHeld = true;
    }
  };

  private readonly onMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.fireHeld = false;
    }
    if (event.button === 2) {
      this.aimHeld = false;
    }
  };
}