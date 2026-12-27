import { PLAYER } from "../shared/constants";
import type { FootstepEvent, GameSettings, HudState, RendererBackend } from "../shared/types";
import { AiRuntime } from "./ai/AiRuntime";
import { AssetManager } from "./assets/AssetManager";
import { AudioEngine } from "./audio/AudioEngine";
import { ENGINE_CONFIG } from "./config/EngineConfig";
import { ErrorHandler } from "./core/ErrorHandler";
import { RenderLoop } from "./core/RenderLoop";
import { SimulationLoop } from "./core/SimulationLoop";
import { PerfMonitor } from "./debug/PerfMonitor";
import { InputManager } from "./input/InputManager";
import { chooseSpawn, loadMap, type LoadedMap } from "./maps/MapLoader";
import { RangeMode } from "./modes/RangeMode";
import { NetworkRuntime } from "./net/NetworkRuntime";
import { PhysicsWorld } from "./physics/PhysicsWorld";
import { FirstPersonCamera } from "./player/FirstPersonCamera";
import { PlayerController } from "./player/PlayerController";
import { createRenderer, resizeRenderer, type RendererHandle } from "./render/createRenderer";
import { detectGraphicsCapabilities, type GraphicsCapabilities } from "./render/GraphicsCapabilities";
import { SceneManager } from "./scene/SceneManager";
import { lookDirection } from "./weapons/ballistics";
import { Viewmodel } from "./weapons/Viewmodel";
import { loadWeaponLoadout } from "./weapons/WeaponCatalog";
import { WeaponEffects } from "./weapons/WeaponEffects";
import { WeaponSystem } from "./weapons/WeaponSystem";

export interface GameCallbacks {
  onHud: (state: HudState) => void;
  onPointerLock: (locked: boolean) => void;
  onPauseRequest: () => void;
  onError?: (message: string) => void;
  onFootstep?: (event: FootstepEvent) => void;
}

const EMPTY_WEAPON_INTENT = {
  fireHeld: false,
  firePressed: false,
  reloadPressed: false,
  slot: null,
};

export class Game {
  readonly assets = new AssetManager();
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: GameCallbacks;
  private settings: GameSettings;
  private rendererHandle: RendererHandle | null = null;
  private physics: PhysicsWorld | null = null;
  private player: PlayerController | null = null;
  private builtMap: LoadedMap | null = null;
  private scenes: SceneManager | null = null;
  private fpCamera: FirstPersonCamera | null = null;
  private viewmodel: Viewmodel | null = null;
  private effects: WeaponEffects | null = null;
  private readonly input = new InputManager();
  private readonly simulation = new SimulationLoop();
  private readonly renderLoop = new RenderLoop();
  private readonly perf = new PerfMonitor();
  private readonly weapons = new WeaponSystem();
  private readonly audio = new AudioEngine();
  private readonly network = new NetworkRuntime();
  private readonly ai = new AiRuntime();
  private readonly mode: RangeMode;
  private unsubscribeFootsteps: (() => void) | null = null;
  private readonly errors: ErrorHandler;
  private capabilities: GraphicsCapabilities | null = null;
  private running = false;
  private paused = true;
  private disposed = false;
  private hudAccum = 0;
  private lastLocked = false;
  private walking = false;
  private lookDx = 0;
  private lookDy = 0;
  private shownWeaponId: string | null = null;
  private backend: RendererBackend = "unknown";

  private constructor(
    canvas: HTMLCanvasElement,
    settings: GameSettings,
    callbacks: GameCallbacks,
    mapId: string,
  ) {
    this.canvas = canvas;
    this.settings = settings;
    this.callbacks = callbacks;
    this.mode = new RangeMode(mapId);
    this.errors = new ErrorHandler((message) => {
      this.callbacks.onError?.(message);
    });
  }

  static async create(
    canvas: HTMLCanvasElement,
    settings: GameSettings,
    callbacks: GameCallbacks,
    mapId = "relay",
  ): Promise<Game> {
    const game = new Game(canvas, settings, callbacks, mapId);
    await game.boot();
    return game;
  }

  getBackend(): RendererBackend {
    return this.backend;
  }

  applySettings(settings: GameSettings): void {
    this.settings = settings;
    this.fpCamera?.setFov(settings.fov);
    this.player?.setHeadBobEnabled(settings.headBob);
  }

  start(): void {
    if (this.running || this.disposed || !this.rendererHandle) {
      return;
    }
    this.running = true;
    this.paused = false;
    this.errors.install();
    this.network.startOfflineSession();
    this.mode.start();
    this.simulation.start(this.simulate);
    this.renderLoop.start(this.rendererHandle.renderer, this.frame);
    this.input.requestLock();
    void this.audio.unlock().catch((cause: unknown) => {
      this.errors.report(cause);
    });
  }

  pause(): void {
    this.paused = true;
    this.simulation.pause();
    this.input.exitLock();
  }

  resume(): void {
    if (this.disposed) {
      return;
    }
    this.paused = false;
    this.simulation.resume();
    this.input.requestLock();
    void this.audio.unlock().catch((cause: unknown) => {
      this.errors.report(cause);
    });
  }

  dispose(): void {
    this.disposed = true;
    this.running = false;
    this.simulation.stop();
    this.renderLoop.stop();
    this.errors.uninstall();
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("keydown", this.onGlobalKey);
    this.input.detach();
    this.unsubscribeFootsteps?.();
    this.player?.dispose();
    this.builtMap?.dispose();
    this.physics?.dispose();
    this.viewmodel?.dispose();
    this.effects?.dispose();
    this.scenes?.dispose();
    this.rendererHandle?.renderer.dispose();
    this.assets.clear();
    this.audio.dispose();
    this.network.dispose();
    this.mode.dispose();
  }

  private async boot(): Promise<void> {
    this.capabilities = detectGraphicsCapabilities(this.settings.forceWebGL);
    const handle = await createRenderer(
      this.canvas,
      this.settings.quality,
      this.settings.forceWebGL,
      this.capabilities,
    );
    this.rendererHandle = handle;
    this.backend = handle.backend;

    const physics = await PhysicsWorld.create();
    this.physics = physics;

    this.builtMap = await loadMap(this.mode.mapId, physics, this.assets);
    const lighting = this.builtMap.document
      ? {
          ...this.builtMap.document.lighting,
          shadowExtent: Math.max(
            Math.abs(this.builtMap.document.bounds.min[0]),
            Math.abs(this.builtMap.document.bounds.max[0]),
            Math.abs(this.builtMap.document.bounds.min[2]),
            Math.abs(this.builtMap.document.bounds.max[2]),
          ),
        }
      : undefined;
    this.scenes = new SceneManager(this.settings.quality, lighting);
    this.scenes.add(this.builtMap.group);
    this.effects = new WeaponEffects(this.scenes.scene);

    const spawn = chooseSpawn(this.builtMap.spawns);
    this.player = new PlayerController(physics, {
      x: spawn.position[0],
      y: spawn.position[1],
      z: spawn.position[2],
    });
    this.player.setHeadBobEnabled(this.settings.headBob);
    this.unsubscribeFootsteps = this.player.onFootstep((event) => {
      this.callbacks.onFootstep?.(event);
    });

    const aspect = Math.max(1, this.canvas.clientWidth) / Math.max(1, this.canvas.clientHeight);
    this.fpCamera = new FirstPersonCamera(aspect, this.settings.fov);
    this.fpCamera.yaw = spawn.yaw;
    this.fpCamera.sync(
      { x: spawn.position[0], y: spawn.position[1], z: spawn.position[2] },
      PLAYER.standEye,
    );
    this.viewmodel = new Viewmodel(aspect);

    const definitions = await loadWeaponLoadout(this.assets);
    this.weapons.load(definitions);
    this.weapons.onSound((kind) => {
      this.audio.playWeapon(kind);
    });
    this.weapons.onShot((event) => {
      this.viewmodel?.notifyFire();
      const camera = this.fpCamera?.camera;
      if (!camera || !this.effects) {
        return;
      }
      const direction = lookDirection(this.fpCamera?.yaw ?? 0, this.fpCamera?.pitch ?? 0);
      this.effects.onShot(event, {
        x: camera.position.x + direction.x * 0.42,
        y: camera.position.y + direction.y * 0.42 - 0.08,
        z: camera.position.z + direction.z * 0.42,
      });
    });
    this.syncViewmodelWeapon();

    this.rendererHandle.renderer.render(this.scenes.scene, this.fpCamera.camera);

    this.physics.step();
    this.input.attach(this.canvas);
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onGlobalKey);
    this.onResize();
  }

  private readonly simulate = (): void => {
    if (!this.player || !this.physics || !this.fpCamera) {
      return;
    }
    const locked = this.input.pointerLocked;
    const playing = locked && !this.paused;
    const intent = playing
      ? this.input.consumeMoveIntent()
      : {
          forward: 0,
          strafe: 0,
          jump: false,
          crouch: false,
          walk: false,
        };
    this.walking = intent.walk;
    this.player.tick(intent, this.fpCamera.yaw);
    const tickDt = 1 / ENGINE_CONFIG.tickRate;
    const weaponIntent = this.input.consumeWeaponIntent();
    const snapshot = this.player.snapshot(this.fpCamera.yaw, this.fpCamera.pitch, 1);
    this.weapons.tick(
      tickDt,
      playing ? weaponIntent : EMPTY_WEAPON_INTENT,
      snapshot,
      {
        x: snapshot.position.x,
        y: snapshot.position.y + snapshot.eyeHeight,
        z: snapshot.position.z,
      },
      this.physics,
      this.player.collider,
      this.walking,
    );
    this.syncViewmodelWeapon();
    this.ai.update(tickDt);
    this.mode.update(tickDt);
    this.physics.step();
  };

  private readonly frame = (): void => {
    if (
      !this.running ||
      this.disposed ||
      !this.rendererHandle ||
      !this.scenes ||
      !this.fpCamera ||
      !this.player ||
      !this.viewmodel
    ) {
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
      this.lookDx = look.dx;
      this.lookDy = look.dy;
      this.fpCamera.applyLook(look.dx, look.dy, this.settings);
    } else {
      this.input.consumeLook();
      this.lookDx = 0;
      this.lookDy = 0;
    }

    const snapshot = this.player.snapshot(
      this.fpCamera.yaw,
      this.fpCamera.pitch,
      this.paused ? 1 : this.simulation.alpha(),
    );
    const view = this.weapons.viewState();
    this.fpCamera.sync(
      snapshot.position,
      snapshot.eyeHeight,
      snapshot.bobX,
      snapshot.bobY,
      view.recoilPitch,
      view.recoilYaw,
    );
    this.viewmodel.update(dt, this.lookDx, this.lookDy, view);
    this.effects?.update(dt);
    this.builtMap?.culling?.update(this.fpCamera.camera, snapshot.position);

    const renderer = this.rendererHandle.renderer;
    void renderer.render(this.scenes.scene, this.fpCamera.camera);
    renderer.autoClear = false;
    renderer.clearDepth();
    void renderer.render(this.viewmodel.scene, this.viewmodel.camera);
    renderer.autoClear = true;

    this.hudAccum += dt;
    if (this.hudAccum >= 1 / ENGINE_CONFIG.hudHz) {
      this.hudAccum = 0;
      this.callbacks.onHud({
        fps: this.perf.fps,
        frameMs: this.perf.frameMs,
        backend: this.backend,
        snapshot,
        mapName: this.builtMap?.name ?? this.mode.mapId,
        tick: this.simulation.tick,
        webgpu: this.capabilities?.webgpu ?? false,
        webgl2: this.capabilities?.webgl2 ?? false,
        weapon: this.weapons.hud(),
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
    this.viewmodel?.setAspect(Math.max(1, width) / Math.max(1, height));
  };

  private readonly onGlobalKey = (event: KeyboardEvent): void => {
    if (event.code === "Escape") {
      this.callbacks.onPauseRequest();
    }
  };

  private syncViewmodelWeapon(): void {
    const view = this.weapons.viewState();
    if (!view.definition || !this.viewmodel) {
      return;
    }
    if (this.shownWeaponId !== view.definition.id) {
      this.shownWeaponId = view.definition.id;
      this.viewmodel.show(view.definition);
    }
  }
}
