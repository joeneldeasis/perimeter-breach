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
  "Escape",
  "F3",
]);

export class InputManager {
  private readonly keys = new Set<string>();
  private mouseDx = 0;
  private mouseDy = 0;
  private jumpQueued = false;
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
  }

  detach(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("mousemove", this.onMouseMove);
    document.removeEventListener("pointerlockchange", this.onPointerLockChange);
    this.canvas?.removeEventListener("mousedown", this.onCanvasMouseDown);
    this.canvas = null;
    this.keys.clear();
    this.mouseDx = 0;
    this.mouseDy = 0;
    this.jumpQueued = false;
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

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (GAME_CODES.has(event.code)) {
      event.preventDefault();
    }
    if (event.code === "Space" && !event.repeat) {
      this.jumpQueued = true;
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

  private readonly onCanvasMouseDown = (): void => {
    this.requestLock();
  };
}
