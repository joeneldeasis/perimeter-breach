import type { MoveIntent } from "../../shared/types";

const GAME_CODES = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "Space",
  "ShiftLeft",
  "ShiftRight",
  "ControlLeft",
  "ControlRight",
  "KeyC",
  "KeyR",
  "Digit1",
  "Digit2",
  "Escape",
  "F3",
  "Tab",
  "KeyE",
  "KeyB",
]);

export class InputManager {
  private readonly keys = new Set<string>();
  private mouseDx = 0;
  private mouseDy = 0;
  private jumpQueued = false;
  private fireHeld = false;
  private firePressed = false;
  private reloadPressed = false;
  private slotPressed: number | null = null;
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
    const intent: MoveIntent = {
      forward: (this.keys.has("KeyW") ? 1 : 0) + (this.keys.has("KeyS") ? -1 : 0),
      strafe: (this.keys.has("KeyD") ? 1 : 0) + (this.keys.has("KeyA") ? -1 : 0),
      jump: this.jumpQueued,
      crouch:
        this.keys.has("ControlLeft") ||
        this.keys.has("ControlRight") ||
        this.keys.has("KeyC"),
      walk: this.keys.has("ShiftLeft") || this.keys.has("ShiftRight"),
    };
    this.jumpQueued = false;
    return intent;
  }

  wasPressed(code: string): boolean {
    return this.keys.has(code);
  }

  interactHeld(): boolean {
    return this.keys.has("KeyE");
  }

  consumeWeaponIntent(): {
    fireHeld: boolean;
    firePressed: boolean;
    reloadPressed: boolean;
    slot: number | null;
  } {
    const intent = {
      fireHeld: this.fireHeld,
      firePressed: this.firePressed,
      reloadPressed: this.reloadPressed,
      slot: this.slotPressed,
    };
    this.firePressed = false;
    this.reloadPressed = false;
    this.slotPressed = null;
    return intent;
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (GAME_CODES.has(event.code)) {
      event.preventDefault();
    }
    if (event.code === "Space" && !event.repeat) {
      this.jumpQueued = true;
    }
    if (event.code === "KeyR" && !event.repeat) {
      this.reloadPressed = true;
    }
    if (event.code === "Digit1" && !event.repeat) {
      this.slotPressed = 1;
    }
    if (event.code === "Digit2" && !event.repeat) {
      this.slotPressed = 2;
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
    if (event.button === 0 && this.pointerLocked) {
      this.fireHeld = true;
      this.firePressed = true;
    }
  };

  private readonly onMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.fireHeld = false;
    }
  };
}
