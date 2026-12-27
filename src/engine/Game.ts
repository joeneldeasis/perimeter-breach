import { PLAYER } from "../shared/constants";
import type { GameSettings, HudState, RendererBackend } from "../shared/types";
import { AssetLoader } from "./assets/AssetLoader";
import { PerfMonitor } from "./debug/PerfMonitor";
import { GameLoop } from "./GameLoop";
import { InputManager } from "./input/InputManager";
import { PhysicsWorld } from "./physics/PhysicsWorld";
import { FirstPersonCamera } from "./player/FirstPersonCamera";
import { PlayerController } from "./player/PlayerController";
import { createRenderer, resizeRenderer, type RendererHandle } from "./render/createRenderer";
import { applyAtmosphere, createLighting } from "./render/Lighting";
import * as THREE from "three/webgpu";
import { buildMap, disposeMap, type BuiltMap } from "./world/MapBuilder";
import { RELAY_MAP } from "./world/RelayMap";

export interface GameCallbacks {
  onHud: (state: HudState) => void;
  onPointerLock: (locked: boolean) => void;
  onPauseRequest: () => void;
}

export class Game {
  readonly assets = new AssetLoader();
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: GameCallbacks;
  private settings: GameSettings;
  private rendererHandle: RendererHandle | null = null;
  private physics: PhysicsWorld | null = null;
  private player: PlayerController | null = null;
  private builtMap: BuiltMap | null = null;
  private scene: THREE.Scene | null = null;
  private fpCamera: FirstPersonCamera | null = null;
  private readonly input = new InputManager();
  private readonly loop = new GameLoop();
  private readonly perf = new PerfMonitor();
  private running = false;
  private paused = true;
  private disposed = false;
  private hudAccum = 0;
  private lastLocked = false;
  private backend: RendererBackend = "unknown";

  private constructor(canvas: HTMLCanvasElement, settings: GameSettings, callbacks: GameCallbacks) {
    this.canvas = canvas;
    this.settings = settings;
    this.callbacks = callbacks;
  }

  static async create(
    canvas: HTMLCanvasElement,
    settings: GameSettings,
    callbacks: GameCallbacks,
  ): Promise<Game> {
    const game = new Game(canvas, settings, callbacks);
    await game.boot();
    return game;
  }

  getBackend(): RendererBackend {
    return this.backend;
  }

  applySettings(settings: GameSettings): void {
    this.settings = settings;
    this.fpCamera?.setFov(settings.fov);
  }

  start(): void {
    if (this.running || this.disposed) {
      return;
    }
    this.running = true;
    this.paused = false;
    this.rendererHandle?.renderer.setAnimationLoop(this.frame);
    this.input.requestLock();
  }

  pause(): void {
    this.paused = true;
    this.input.exitLock();
  }

  resume(): void {
    if (this.disposed) {
      return;
    }
    this.paused = false;
    this.input.requestLock();
  }

  dispose(): void {
    this.disposed = true;
    this.running = false;
    this.rendererHandle?.renderer.setAnimationLoop(null);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("keydown", this.onGlobalKey);
    this.input.detach();
    this.player?.dispose();
    if (this.builtMap) {
      disposeMap(this.builtMap);
    }
    this.physics?.dispose();
    this.rendererHandle?.renderer.dispose();
    this.assets.clear();
  }

  private async boot(): Promise<void> {
    const handle = await createRenderer(this.canvas, this.settings.quality, this.settings.forceWebGL);
    this.rendererHandle = handle;
    this.backend = handle.backend;

    const physics = await PhysicsWorld.create();
    this.physics = physics;

    const scene = new THREE.Scene();
    applyAtmosphere(scene);
    scene.add(createLighting(this.settings.quality));
    this.scene = scene;

    this.builtMap = buildMap(RELAY_MAP, physics);
    scene.add(this.builtMap.group);

    const spawn = RELAY_MAP.spawns.find((entry) => entry.team === "range") ?? RELAY_MAP.spawns[0];
    this.player = new PlayerController(physics, {
      x: spawn.position[0],
      y: spawn.position[1],
      z: spawn.position[2],
    });

    const aspect = Math.max(1, this.canvas.clientWidth) / Math.max(1, this.canvas.clientHeight);
    this.fpCamera = new FirstPersonCamera(aspect, this.settings.fov);
    this.fpCamera.yaw = spawn.yaw;
    this.fpCamera.sync(
      { x: spawn.position[0], y: spawn.position[1], z: spawn.position[2] },
      PLAYER.standEye,
    );
    this.rendererHandle.renderer.render(scene, this.fpCamera.camera);

    this.input.attach(this.canvas);
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onGlobalKey);
    this.onResize();
  }

  private readonly frame = (): void => {
    if (!this.running || this.disposed || !this.rendererHandle || !this.scene || !this.fpCamera || !this.player || !this.physics) {
      return;
    }

    const dt = this.perf.beginFrame();
    const locked = this.input.pointerLocked;
    if (locked !== this.lastLocked) {
      this.lastLocked = locked;
      this.callbacks.onPointerLock(locked);
    }

    if (!this.paused && locked) {
      const look = this.input.consumeLook();
      this.fpCamera.applyLook(look.dx, look.dy, this.settings);
    } else {
      this.input.consumeLook();
    }

    const alpha = this.loop.step(this.paused ? 0 : dt, () => {
      const intent = locked && !this.paused ? this.input.consumeMoveIntent() : {
        forward: 0,
        strafe: 0,
        jump: false,
        crouch: false,
        walk: false,
      };
      this.player?.tick(intent, this.fpCamera?.yaw ?? 0);
      this.physics?.step();
    });

    const snapshot = this.player.snapshot(this.fpCamera.yaw, this.fpCamera.pitch, this.paused ? 1 : alpha);
    this.fpCamera.sync(snapshot.position, snapshot.eyeHeight);
    void this.rendererHandle.renderer.render(this.scene, this.fpCamera.camera);

    this.hudAccum += dt;
    if (this.hudAccum >= 0.1) {
      this.hudAccum = 0;
      this.callbacks.onHud({
        fps: this.perf.fps,
        frameMs: this.perf.frameMs,
        backend: this.backend,
        snapshot,
        mapName: RELAY_MAP.name,
        tick: this.loop.tick,
      });
    }
  };

  private readonly onResize = (): void => {
    if (!this.rendererHandle || !this.fpCamera) {
      return;
    }
    const parent = this.canvas.parentElement;
    const width = parent?.clientWidth || window.innerWidth;
    const height = parent?.clientHeight || window.innerHeight;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    resizeRenderer(this.rendererHandle.renderer, this.fpCamera.camera, width, height);
  };

  private readonly onGlobalKey = (event: KeyboardEvent): void => {
    if (event.code === "Escape") {
      this.callbacks.onPauseRequest();
    }
  };
}
