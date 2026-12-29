import { PLAYER } from "../shared/constants";
import {
  BENCHMARK_SCENARIO_DEFS,
  type BenchmarkSample,
  type BenchmarkScenario,
} from "../shared/benchmark";
import { pickSpawn, sanitizeMatchConfig, type MatchConfig } from "../shared/match";
import { sanitizeRoundConfig, type RoundConfig } from "../shared/round";
import type { ShopCatalog } from "../shared/round/economy";
import {
  type GameSession,
  sessionBotCount,
  sessionBotDifficulty,
  sessionMapId,
  sessionIsOnline,
  sessionUsesPracticeTargets,
} from "../shared/session";
import { DEFAULT_COLYSEUS_URL } from "../shared/net/defaultColyseusUrl";
import type { FootstepEvent, GameSettings, HudState, PlayerSnapshot, RendererBackend } from "../shared/types";
import { AiRuntime } from "./ai/AiRuntime";
import { AssetManager } from "./assets/AssetManager";
import { AudioEngine } from "./audio/AudioEngine";
import { sampleFootstepSurface } from "./audio/FootstepSurfaces";
import { listenerIndoor } from "./audio/AcousticEnvironment";
import { ENGINE_CONFIG } from "./config/EngineConfig";
import { ErrorHandler } from "./core/ErrorHandler";
import { RenderLoop } from "./core/RenderLoop";
import { SimulationLoop } from "./core/SimulationLoop";
import { average, FrameProfiler, percentile } from "./debug/FrameProfiler";
import { detectGpuTimer, GpuTimer } from "./debug/GpuTimer";
import { PerformanceMonitor } from "./debug/PerformanceMonitor";
import { readJsHeap, estimateTextureMemoryMb } from "./debug/ResourceMetrics";
import { setActiveBindings } from "./input/activeBindings";
import { InputManager } from "./input/InputManager";
import { loadMap, type LoadedMap } from "./maps/MapLoader";
import { DeathmatchMode } from "./modes/DeathmatchMode";
import { RoundMode } from "./modes/RoundMode";
import { NetworkRuntime } from "./net/NetworkRuntime";
import { PhysicsWorld } from "./physics/PhysicsWorld";
import { FirstPersonCamera } from "./player/FirstPersonCamera";
import { PlayerController } from "./player/PlayerController";
import { createRenderer, resizeRenderer, type RendererHandle } from "./render/createRenderer";
import { applyHdriEnvironment, type HdriEnvironment } from "./render/HdriEnvironment";
import { detectGraphicsCapabilities, type GraphicsCapabilities } from "./render/GraphicsCapabilities";
import { graphicsPreset } from "./render/GraphicsPresets";
import { DynamicResolutionController } from "./render/DynamicResolution";
import { applyRenderDistance } from "./render/RenderDistance";
import { applyMapMaterialQuality } from "./render/MaterialQuality";
import { WorldPipeline } from "./render/WorldPipeline";
import { applyObjectColorManagement } from "./render/ColorManagement";
import { setRuntimeAnisotropy, setRuntimeTextureLimit } from "./assets/textureBudget";
import { addFoundryDecals } from "./maps/EnvironmentDecals";
import { SceneManager } from "./scene/SceneManager";
import { CharacterSystem } from "./characters/CharacterSystem";
import { CombatSystem, eyeFromPose } from "./combat/CombatSystem";
import { HitboxDebug } from "./combat/HitboxDebug";
import { lookDirection } from "./weapons/ballistics";
import { Viewmodel } from "./weapons/Viewmodel";
import { loadArsenal, loadShootingRange, loadWeapons } from "./weapons/WeaponCatalog";
import { WeaponEffects } from "./weapons/WeaponEffects";
import { WeaponPickupWorld } from "./weapons/WeaponPickups";
import { aimFov } from "./weapons/WeaponDefinition";
import { WeaponSystem } from "./weapons/WeaponSystem";
import { TacticalEquipmentSystem } from "./equipment/TacticalEquipmentSystem";
import { purchaseGrenade } from "../shared/equipment";
import { TacticalVisualEffects } from "./equipment/TacticalVisualEffects";

export interface GameCallbacks {
  onHud: (state: HudState) => void;
  onPointerLock: (locked: boolean) => void;
  onPauseRequest: () => void;
  onError?: (message: string) => void;
  onFootstep?: (event: FootstepEvent) => void;
}

export interface GameBootOptions {
  benchmark?: BenchmarkScenario;
  shadows?: boolean;
}

const EMPTY_WEAPON_INTENT = {
  fireHeld: false,
  firePressed: false,
  reloadPressed: false,
  aimHeld: false,
  dropPressed: false,
  slot: null,
};

const EMPTY_SNAPSHOT: PlayerSnapshot = {
  position: { x: 0, y: 0, z: 0 },
  velocity: { x: 0, y: 0, z: 0 },
  yaw: 0,
  pitch: 0,
  grounded: true,
  stance: "stand",
  eyeHeight: PLAYER.standEye,
  speed: 0,
  bobX: 0,
  bobY: 0,
  footsteps: 0,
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
  private hdri: HdriEnvironment | null = null;
  private pipeline: WorldPipeline | null = null;
  private dynamicResolution: DynamicResolutionController | null = null;
  private fpCamera: FirstPersonCamera | null = null;
  private viewmodel: Viewmodel | null = null;
  private effects: WeaponEffects | null = null;
  private combat: CombatSystem | null = null;
  private characters: CharacterSystem | null = null;
  private hitboxes: HitboxDebug | null = null;
  private spawnPose: { position: { x: number; y: number; z: number }; yaw: number } | null = null;
  private readonly input = new InputManager();
  private readonly simulation = new SimulationLoop();
  private readonly renderLoop = new RenderLoop();
  private readonly perf = new FrameProfiler();
  private readonly performanceMonitor = new PerformanceMonitor();
  private gpuTimer = new GpuTimer();
  private readonly weapons = new WeaponSystem();
  private readonly tactical = new TacticalEquipmentSystem();
  private tacticalFx: TacticalVisualEffects | null = null;
  private readonly weaponPickups = new WeaponPickupWorld();
  private readonly audio = new AudioEngine();
  private readonly network = new NetworkRuntime();
  private readonly ai = new AiRuntime();
  private readonly session: GameSession;
  private deathmatch: DeathmatchMode | null = null;
  private round: RoundMode | null = null;
  private matchConfig: MatchConfig;
  private roundConfig: RoundConfig | null = null;
  private shop: ShopCatalog | null = null;
  private lastRoundPhase: string | null = null;
  private botFiringPrev = new Set<string>();
  private weaponDefinitions: Awaited<ReturnType<typeof loadWeapons>> = [];
  private unsubscribeFootsteps: (() => void) | null = null;
  private readonly errors: ErrorHandler;
  private capabilities: GraphicsCapabilities | null = null;
  private running = false;
  private paused = true;
  private disposed = false;
  private deviceLost = false;
  private hudAccum = 0;
  private lastLocked = false;
  private walking = false;
  private lookDx = 0;
  private lookDy = 0;
  private shownWeaponId: string | null = null;
  private backend: RendererBackend = "unknown";
  private fallbackReason: string | null = null;
  private readonly bootOptions: GameBootOptions;
  private readonly scenario: BenchmarkScenario | null;
  private losRaysTotal = 0;
  private pathfindsTotal = 0;
  private renderLoopStarts = 0;
  private simulationStarts = 0;
  private renderedFrames = 0;
  private spectatorIndex = 0;

  private constructor(
    canvas: HTMLCanvasElement,
    settings: GameSettings,
    callbacks: GameCallbacks,
    session: GameSession,
    bootOptions: GameBootOptions,
  ) {
    this.canvas = canvas;
    this.settings = settings;
    this.callbacks = callbacks;
    this.bootOptions = bootOptions;
    this.scenario = bootOptions.benchmark ?? null;
    this.session = session;
    if (session.type === "deathmatch") {
      this.matchConfig = sanitizeMatchConfig(session.config);
      this.deathmatch = new DeathmatchMode(this.matchConfig);
    } else if (session.type === "round") {
      this.roundConfig = sanitizeRoundConfig(session.config);
      this.matchConfig = {
        mapId: this.roundConfig.mapId,
        kind: "tdm",
        botCount: this.roundConfig.botCount,
        botDifficulty: this.roundConfig.botDifficulty,
        durationSeconds: 180,
        killLimit: 0,
        weaponIds: this.roundConfig.weaponIds,
      };
    } else if (session.type === "shooting-range") {
      this.matchConfig = sanitizeMatchConfig({
        mapId: "movement-range",
        kind: "tdm",
        botCount: 0,
        botDifficulty: "normal",
        durationSeconds: 0,
        killLimit: 0,
        weaponIds: ["kestrel", "cleaver"],
      });
    } else {
      this.matchConfig = sanitizeMatchConfig({
        ...session.config,
        botCount: 0,
      });
    }
    this.errors = new ErrorHandler((message) => {
      this.callbacks.onError?.(message);
    });
    setActiveBindings(settings.keybindings);
  }

  static async create(
    canvas: HTMLCanvasElement,
    settings: GameSettings,
    callbacks: GameCallbacks,
    session: GameSession,
    bootOptions: GameBootOptions = {},
  ): Promise<Game> {
    const game = new Game(canvas, settings, callbacks, session, bootOptions);
    if (session.type === "multiplayer") {
      const params = new URLSearchParams(globalThis.location?.search ?? "");
      await game.network.startOnlineSession(session.serverUrl ?? DEFAULT_COLYSEUS_URL, session.config);
      game.network.setDebugSim({
        latencyMs: Math.max(0, Number(params.get("net_latency")) || 0),
        jitterMs: Math.max(0, Number(params.get("net_jitter")) || 0),
        dropRate: Math.min(1, Math.max(0, Number(params.get("net_drop")) || 0)),
      });
      game.network.onlineSession?.onServerKill((event) => {
        const sid = game.network.onlineSession?.hudSync().sessionId ?? null;
        game.combat?.pushServerKill(event, sid);
      });
      game.network.onlineSession?.onDisconnect(() => {
        void game.network.onlineSession?.tryReconnect();
      });
    }
    await game.boot();
    return game;
  }

  purchaseRoundWeapon(weaponId: string): boolean {
    return this.round?.purchaseLocal(weaponId) ?? false;
  }

  purchaseRoundEquipment(item: import("../shared/round/competitive").EquipmentId): boolean {
    return this.round?.purchaseEquipmentLocal(item) ?? false;
  }

  switchRoundTeam(): boolean {
    return this.round?.switchTeamLocal() !== null;
  }

  onlineSessionId(): string | null {
    return this.network.onlineSession?.hudSync().sessionId ?? null;
  }

  sendLobbyReady(ready: boolean): void {
    this.network.onlineSession?.sendLobbyReady(ready);
  }

  sendLobbyTeam(team: import("../shared/lobby/types").LobbyTeamPreference): void {
    this.network.onlineSession?.sendLobbyTeam(team);
  }

  sendLobbyConfig(patch: Partial<import("../shared/lobby/types").LobbyWireState["config"]>): void {
    this.network.onlineSession?.sendLobbyConfig(patch);
  }

  sendLobbyStart(): void {
    this.network.onlineSession?.sendLobbyStart();
  }

  sendLobbyKick(targetId: string): void {
    this.network.onlineSession?.sendLobbyKick(targetId);
  }

  purchaseTacticalGrenade(type: import("../shared/equipment").GrenadeEquipmentId): boolean {
    const round = this.round;
    if (!round || round.phase !== "freeze") {
      return false;
    }
    const catalog = this.tactical.equipmentCatalog();
    if (!catalog) {
      return false;
    }
    const hud = round.hudState("local");
    const result = purchaseGrenade(hud.money, this.tactical.inventoryState(), catalog, type);
    if (!result.ok) {
      return false;
    }
    this.tactical.setInventory(result.inventory);
    return round.setMoneyLocal("local", result.money);
  }

  restartMatch(): void {
    if (this.disposed || !this.builtMap || !this.physics || !this.combat || !this.player || !this.fpCamera) {
      return;
    }
    this.combat.clearTargets();
    this.ai.dispose();
    const spawn = this.chooseMatchSpawn();
    this.spawnPose = spawn;
    this.combat.setLocalSpawn(spawn);
    this.combat.resetLocal();
    this.combat.setFreeForAll(this.matchConfig.kind === "ffa");
    this.combat.setCombatEnabled(false);
    this.player.respawn(spawn.position);
    this.weapons.refill();
    this.fpCamera.yaw = spawn.yaw;
    this.fpCamera.pitch = 0;
    if (this.builtMap.navmesh) {
      this.ai.start({
        combat: this.combat,
        physics: this.physics,
        navmesh: this.builtMap.navmesh,
        spawns: this.builtMap.spawns,
        weapons: this.weaponDefinitions,
        difficulty: this.matchConfig.botDifficulty,
        count: this.matchConfig.botCount,
        kind: this.matchConfig.kind,
      });
    }
    this.startSessionMode();
    this.seedSessionMode();
    this.ai.setFrozen(true);
  }

  getBackend(): RendererBackend {
    return this.backend;
  }

  getFallbackReason(): string | null {
    return this.fallbackReason;
  }

  playUiSound(kind: "click" | "confirm" = "click"): void {
    this.audio.playUi(kind);
  }

  applySettings(settings: GameSettings): void {
    this.settings = settings;
    setActiveBindings(settings.keybindings);
    this.applyAudioVolumes();
    this.fpCamera?.setFov(settings.fov);
    if (this.rendererHandle) {
      this.rendererHandle.renderer.toneMappingExposure = settings.exposure;
    }
    this.player?.setHeadBobEnabled(settings.headBob);
    this.combat?.setFriendlyFire(settings.friendlyFire);
    this.ai.setDifficulty(this.matchConfig.botDifficulty);
    this.dynamicResolution?.setQuality(settings.quality);
    this.dynamicResolution?.setEnabled(settings.dynamicResolution);
    this.syncRenderDistance();
  }

  private applyAudioVolumes(): void {
    this.audio.setBusVolumes({
      master: this.settings.masterVolume,
      weapons: this.settings.volumeWeapons,
      footsteps: this.settings.volumeFootsteps,
      environment: this.settings.volumeEnvironment,
      ui: this.settings.volumeUi,
      announcements: this.settings.volumeAnnouncements,
    });
  }

  private syncRenderDistance(): void {
    if (!this.fpCamera || !this.scenes) {
      return;
    }
    applyRenderDistance(
      this.fpCamera.camera,
      this.scenes.scene,
      graphicsPreset(this.settings.quality),
      this.settings.renderDistanceScale,
    );
  }

  start(): void {
    if (this.running || this.disposed || !this.rendererHandle) {
      return;
    }
    this.running = true;
    this.paused = false;
    this.errors.install();
    if (this.session.type !== "multiplayer") {
      this.network.startOfflineSession();
    }
    if (this.session.type === "shooting-range") {
      this.combat?.setCombatEnabled(true);
      this.combat?.setRespawnsEnabled(true);
    } else if (this.session.type === "multiplayer") {
      this.combat?.setCombatEnabled(false);
    } else if (this.deathmatch) {
      this.deathmatch.start(Boolean(this.scenario));
    } else {
      this.round?.start(Boolean(this.scenario));
      this.lastRoundPhase = this.round?.phase ?? null;
      this.syncRoundRules();
    }
    this.simulation.start(this.simulate);
    this.simulationStarts += 1;
    this.renderLoop.start(this.rendererHandle.renderer, this.frame);
    this.renderLoopStarts += 1;
    if (!this.scenario) {
      this.input.requestLock();
    }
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
    if (!this.scenario) {
      this.input.requestLock();
    }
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
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.input.detach();
    this.unsubscribeFootsteps?.();
    this.player?.dispose();
    this.builtMap?.dispose();
    this.physics?.dispose();
    this.viewmodel?.dispose();
    this.effects?.dispose();
    this.ai.dispose();
    this.characters?.dispose();
    this.hitboxes?.dispose();
    this.pipeline?.dispose();
    this.hdri?.dispose();
    this.scenes?.dispose();
    this.rendererHandle?.renderer.dispose();
    this.assets.clear();
    this.audio.dispose();
    this.network.dispose();
    this.deathmatch?.dispose();
    this.round?.dispose();
  }

  async collectBenchmarkSample(seconds: number): Promise<BenchmarkSample> {
    await wait(800);
    const startTick = this.simulation.tick;
    const startFrames = this.renderedFrames;
    this.losRaysTotal = 0;
    this.pathfindsTotal = 0;
    this.perf.startCapture();
    this.performanceMonitor.startCapture();
    const started = performance.now();
    await wait(seconds * 1000);
    const captured = this.perf.stopCapture();
    const perfCaptured = this.performanceMonitor.stopCapture();
    const heap = readJsHeap();
    const textureMemoryMb = this.builtMap?.group
      ? estimateTextureMemoryMb(this.builtMap.group)
      : 0;
    const elapsed = (performance.now() - started) / 1000;
    const rendered = Math.max(0, this.renderedFrames - startFrames);
    const fps = elapsed > 0 ? rendered / elapsed : 0;
    return {
      scenario: this.scenario?.id ?? "bots10",
      backendRequested: this.settings.rendererBackend,
      backend: this.backend,
      shadows: this.shadowsEnabled(),
      width: this.canvas.width,
      height: this.canvas.height,
      pixelRatio: this.rendererHandle?.renderer.getPixelRatio() ?? 1,
      frames: rendered,
      seconds: elapsed,
      fps,
      frameMsAvg: average(captured.frames),
      frameMsP95: percentile(captured.frames, 95),
      cpuFrameMsAvg: average(captured.cpu),
      cpuSimMsAvg: average(captured.sim),
      cpuRenderMsAvg: average(captured.render),
      gpuMsAvg: null,
      gpuTimer: this.gpuTimer.kind,
      drawCalls: this.perf.drawCalls,
      triangles: this.perf.triangles,
      simTicks: this.simulation.tick - startTick,
      losRays: this.losRaysTotal,
      pathfinds: this.pathfindsTotal,
      fallbackReason: this.fallbackReason,
      quality: this.settings.quality,
      physicsMsAvg: average(perfCaptured.physics),
      aiMsAvg: average(perfCaptured.ai),
      jsHeapMb: heap.usedMb,
      textureMemoryMb,
    };
  }

  loopStarts(): { render: number; simulation: number } {
    return { render: this.renderLoopStarts, simulation: this.simulationStarts };
  }

  private chooseMatchSpawn(): { position: { x: number; y: number; z: number }; yaw: number } {
    const spawns = this.builtMap?.spawns ?? [];
    const occupied = (this.combat?.combatants() ?? [])
      .filter((combatant) => combatant.id !== "local" && combatant.alive)
      .map((combatant) => ({ x: combatant.pose.position.x, z: combatant.pose.position.z }));
    const viewId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("view") : null;
    const views = this.builtMap?.document && "views" in this.builtMap.document
      ? (this.builtMap.document as { views?: typeof spawns }).views ?? []
      : [];
    const view = viewId ? views.find((spawn) => spawn.id === viewId) : undefined;
    const team = this.round?.teamFor("local") ?? "attack";
    const spawn = view ?? pickSpawn(spawns, this.matchConfig.kind, team, occupied);
    return {
      position: { x: spawn.position[0], y: spawn.position[1], z: spawn.position[2] },
      yaw: spawn.yaw,
    };
  }

  private shadowsEnabled(): boolean {
    if (this.bootOptions.shadows !== undefined) {
      return this.bootOptions.shadows;
    }
    if (this.capabilities?.softwareRenderer) {
      return false;
    }
    return this.settings.shadows && this.settings.quality !== "low";
  }

  private async boot(): Promise<void> {
    this.capabilities = detectGraphicsCapabilities(this.settings.rendererBackend === "webgl2");
    setRuntimeTextureLimit(this.capabilities.softwareRenderer);
    setRuntimeAnisotropy(this.capabilities.softwareRenderer ? 1 : graphicsPreset(this.settings.quality).anisotropy);
    const handle = await createRenderer(
      this.canvas,
      this.settings.quality,
      this.settings.rendererBackend,
      this.capabilities,
      this.shadowsEnabled(),
    );
    this.rendererHandle = handle;
    this.backend = handle.backend;
    this.fallbackReason = handle.fallbackReason;
    this.capabilities = handle.capabilities;
    this.gpuTimer = detectGpuTimer(handle.renderer);
    this.assets.bindKtx2Transcoder(handle.renderer);
    this.canvas.addEventListener("webglcontextlost", this.onContextLost);

    const wantMap = this.scenario ? this.scenario.mapId : sessionMapId(this.session);
    const wantPlayer = this.scenario ? this.scenario.player : true;
    const wantViewmodel = this.scenario ? this.scenario.viewmodel : true;
    const botCount = this.scenario ? this.scenario.bots : sessionBotCount(this.session);
    const botDifficulty = sessionBotDifficulty(this.session);

    let lighting:
      | {
          sky: number;
          fog: number;
          fogNear: number;
          fogFar: number;
          sunColor: number;
          sunIntensity: number;
          sunPosition: [number, number, number];
          hemiSky: number;
          hemiGround: number;
          shadowExtent?: number;
        }
      | undefined;

    if (wantMap) {
      const physics = await PhysicsWorld.create();
      this.physics = physics;
      this.builtMap = await loadMap(wantMap, physics, this.assets);
      if (this.session.type === "round" && this.roundConfig) {
        this.shop = await this.assets.loadJson<ShopCatalog>("/weapons/shop.json");
        this.round = new RoundMode(
          this.roundConfig,
          this.builtMap.document?.sites ?? [],
          this.shop,
        );
      }
      lighting = this.builtMap.document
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
    }

    const preset = graphicsPreset(this.settings.quality);
    this.dynamicResolution = new DynamicResolutionController(
      this.settings.quality,
      Boolean(this.capabilities?.softwareRenderer),
      this.settings.dynamicResolution,
    );
    this.scenes = new SceneManager(this.settings.quality, lighting, this.shadowsEnabled(), preset.fog);
    this.hdri = await applyHdriEnvironment(
      this.scenes.scene,
      handle.renderer,
      preset,
      Boolean(this.capabilities?.softwareRenderer),
    );
    handle.renderer.toneMappingExposure = this.settings.exposure;
    if (this.builtMap) {
      applyObjectColorManagement(this.builtMap.group);
      applyMapMaterialQuality(this.builtMap.group, preset);
      if (this.builtMap.id === "foundry" && preset.decals) {
        await addFoundryDecals(this.builtMap.group, this.assets);
      }
      this.scenes.add(this.builtMap.group);
    }
    this.audio.setMapContext(this.builtMap?.id ?? null, this.builtMap?.document ?? null);
    this.effects = await WeaponEffects.create(this.scenes.scene, this.assets, preset);

    if (wantPlayer || botCount > 0) {
      this.characters = new CharacterSystem();
      await this.characters.load(this.assets);
      this.hitboxes = new HitboxDebug();
      this.scenes.add(this.characters.group);
      this.scenes.add(this.hitboxes.group);
    }

    const spawn = this.builtMap
      ? this.chooseMatchSpawn()
      : { position: { x: 0, y: 0, z: 8 }, yaw: 0 };
    this.spawnPose = spawn;

    if (wantPlayer && this.physics) {
      const combatMode = sessionUsesPracticeTargets(this.session) ? "practice" : "bots";
      this.combat = new CombatSystem(this.spawnPose, combatMode);
      this.combat.setFriendlyFire(this.settings.friendlyFire);
      this.combat.setFreeForAll(this.matchConfig.kind === "ffa");
      this.combat.setCombatEnabled(false);
      this.combat.onKillEvent((event) => {
        this.deathmatch?.recordKill(event);
        this.round?.recordKill(event);
        const victim = this.combat?.combatants().find((entry) => entry.id === event.victimId);
        if (victim) {
          this.round?.onPlayerDeath(event.victimId, victim.pose.position);
        }
      });
      this.combat.onDamageEvent((event) => {
        if (event.victimId === "local" && event.healthDamage > 0) {
          this.audio.playCombat("hurt");
        }
        if (event.attackerId === "local" && event.healthDamage > 0) {
          this.audio.playCombat(event.killed ? "kill" : event.headshot ? "headshot" : "hit");
        }
      });
      this.player = new PlayerController(this.physics, spawn.position);
      this.player.setHeadBobEnabled(this.settings.headBob);
      this.unsubscribeFootsteps = this.player.onFootstep((event) => {
        const surface = sampleFootstepSurface(
          this.builtMap?.id ?? null,
          this.builtMap?.document ?? null,
          event.position,
        );
        this.audio.playFootstep(event, surface, true);
        this.callbacks.onFootstep?.(event);
      });
    }

    const aspect = Math.max(1, this.canvas.clientWidth) / Math.max(1, this.canvas.clientHeight);
    this.fpCamera = new FirstPersonCamera(aspect, this.settings.fov);
    this.fpCamera.yaw = spawn.yaw;
    this.fpCamera.sync(spawn.position, PLAYER.standEye);
    this.syncRenderDistance();

    if (wantViewmodel) {
      this.viewmodel = new Viewmodel(aspect);
      const hands = this.characters?.handsAsset();
      const pistol = this.characters?.pistolAsset();
      if (!hands || !pistol) {
        throw new Error("Production first-person arms and pistol failed to load.");
      }
      this.viewmodel.attachHands(hands);
      this.viewmodel.attachPistol(pistol);
      this.viewmodel.scene.environment = this.scenes.scene.environment;
      this.viewmodel.scene.environmentIntensity = this.scenes.scene.environmentIntensity;
    }

    this.applyAudioVolumes();
    const tacticalCatalog = await this.assets.loadJson<unknown>("/equipment/tactical.json");
    this.tactical.loadCatalog(tacticalCatalog);
    this.tactical.setAuthoritative(!(sessionIsOnline(this.session) && this.network.mode === "online"));
    this.tacticalFx = new TacticalVisualEffects(this.settings.quality);
    this.tacticalFx.attach(this.scenes.scene);
    this.tactical.onSound((kind) => {
      this.audio.playTactical(kind);
    });
    this.tactical.onThrowRequest((request) => {
      this.network.sendTacticalThrow(request);
    });
    this.network.onWorldEffects((effects) => {
      this.tactical.syncWorldEffects(effects);
    });
    this.network.onTacticalProjectiles((list) => {
      this.tactical.syncProjectilePositions(list);
    });

    if (wantPlayer) {
      const arsenal = await loadArsenal(this.assets);
      this.weaponDefinitions = arsenal;
      this.weapons.registerCatalog(arsenal);
      let equipped = await loadWeapons(this.assets, this.matchConfig.weaponIds);
      if (this.session.type === "shooting-range") {
        const range = await loadShootingRange(this.assets);
        equipped = await loadWeapons(this.assets, range.startingLoadout);
        this.weaponPickups.clear();
        for (const rack of range.racks) {
          const definition = arsenal.find((entry) => entry.id === rack.weaponId);
          if (!definition) {
            continue;
          }
          this.weaponPickups.spawn(
            { x: rack.position[0], y: rack.position[1], z: rack.position[2] },
            {
              definitionId: rack.weaponId,
              magazine: rack.magazine ?? definition.magazineSize,
              reserve: rack.reserve ?? definition.reserveAmmo,
            },
          );
        }
        this.combat?.loadPracticeLayout("shooting-range", spawn.position, spawn.yaw);
      }
      this.weapons.load(equipped);
      this.combat?.setWeapons(arsenal);
      this.characters?.setWeapon(equipped[0] ?? null);
      if (this.builtMap?.navmesh && this.physics && this.combat && botCount > 0) {
        this.ai.start({
          combat: this.combat,
          physics: this.physics,
          navmesh: this.builtMap.navmesh,
          spawns: this.builtMap.spawns,
          weapons: arsenal,
          difficulty: botDifficulty,
          count: botCount,
          kind: this.matchConfig.kind,
        });
      }
      this.seedSessionMode();
      this.ai.setFrozen(!this.scenario);
      this.weapons.onSound((kind, audio) => {
        if (kind === "fire" || kind === "melee") {
          return;
        }
        const camera = this.fpCamera?.camera;
        const pos = camera
          ? { x: camera.position.x, y: camera.position.y, z: camera.position.z }
          : undefined;
        this.audio.playWeaponSound(audio, kind, pos, true);
      });
      this.weapons.onShot((event) => {
        this.viewmodel?.notifyFire(event.melee);
        this.characters?.notifyLocalWeapon(true, false);
        const camera = this.fpCamera?.camera;
        if (!camera || !this.effects) {
          return;
        }
        const onlineShot = sessionIsOnline(this.session) && this.network.mode === "online";
        const combatHit = onlineShot ? null : this.combat?.resolvePlayerShot(event);
        const direction = lookDirection(this.fpCamera?.yaw ?? 0, this.fpCamera?.pitch ?? 0);
        const muzzle = {
          x: camera.position.x + direction.x * 0.42,
          y: camera.position.y + direction.y * 0.42 - 0.08,
          z: camera.position.z + direction.z * 0.42,
        };
        const shotEvent =
          combatHit?.hitPoint
            ? {
                ...event,
                hit: {
                  point: combatHit.hitPoint,
                  normal: { x: -event.direction.x, y: -event.direction.y, z: -event.direction.z },
                  distance: Math.hypot(
                    combatHit.hitPoint.x - event.origin.x,
                    combatHit.hitPoint.y - event.origin.y,
                    combatHit.hitPoint.z - event.origin.z,
                  ),
                  collider: null,
                },
              }
            : event;
        this.effects.onShot(shotEvent, muzzle, direction);
        const weaponView = this.weapons.viewState();
        this.audio.playWeaponSound(weaponView.definition?.audio ?? null, event.melee ? "melee" : "fire", muzzle, true);
        if (shotEvent.hit) {
          const impactSurface = impactAudioSurface(shotEvent.hit.normal);
          this.audio.playImpact(shotEvent.hit.point, impactSurface);
        }
      });
      this.syncViewmodelWeapon();
    }

    if (this.scenes && this.fpCamera) {
      this.pipeline = new WorldPipeline(
        this.rendererHandle.renderer,
        this.scenes.scene,
        this.fpCamera.camera,
        graphicsPreset(this.settings.quality),
        Boolean(this.capabilities?.softwareRenderer),
        { bloomEnabled: this.settings.bloom },
      );
      if (this.capabilities?.softwareRenderer) {
        await this.rendererHandle.renderer.compileAsync(this.scenes.scene, this.fpCamera.camera);
        if (this.viewmodel) {
          await this.rendererHandle.renderer.compileAsync(this.viewmodel.scene, this.viewmodel.camera);
        }
      }
      if (this.pipeline.enabled) {
        this.pipeline.render();
      } else {
        this.rendererHandle.renderer.render(this.scenes.scene, this.fpCamera.camera);
      }
    }

    const physicsStarted = performance.now();
    this.physics?.step();
    this.performanceMonitor.addPhysicsMs(performance.now() - physicsStarted);
    this.input.attach(this.canvas);
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onGlobalKey);
    this.onResize();
  }

  private readonly onContextLost = (event: Event): void => {
    event.preventDefault();
    if (this.deviceLost) {
      return;
    }
    this.deviceLost = true;
    this.errors.report(new Error("The graphics device was lost. Restart the match."));
  };

  private readonly simulate = (): void => {
    const started = performance.now();
    if (!this.player || !this.physics || !this.fpCamera) {
      const physicsOnly = performance.now();
      this.physics?.step();
      this.performanceMonitor.addPhysicsMs(performance.now() - physicsOnly);
      this.perf.addSimMs(performance.now() - started);
      return;
    }
    const locked = this.input.pointerLocked || Boolean(this.scenario);
    const live = this.sessionLive();
    const playing = locked && !this.paused && live;
    const online = sessionIsOnline(this.session) && this.network.mode === "online";
    this.combat?.setCombatEnabled(online ? false : live);
    const roundFreeze = this.round?.phase === "freeze" || this.round?.phase === "round-ended";
    this.ai.setFrozen(!live || Boolean(roundFreeze));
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
    const alive = this.combat?.localAlive() ?? true;
    this.player.setSpeedScale(this.weapons.movementMultiplier());
    this.player.tick(alive && live ? intent : { ...intent, forward: 0, strafe: 0, jump: false }, this.fpCamera.yaw);
    const tickDt = 1 / ENGINE_CONFIG.tickRate;
    const weaponIntent = this.input.consumeWeaponIntent();
    const tacticalIntent = this.input.consumeTacticalIntent();
    const snapshot = this.player.snapshot(this.fpCamera.yaw, this.fpCamera.pitch, 1);
    if (online && playing && this.network.onlineSession) {
      const session = this.network.onlineSession;
      this.network.sendInput({
        forward: intent.forward,
        strafe: intent.strafe,
        jump: intent.jump,
        crouch: intent.crouch,
        walk: intent.walk,
        yaw: this.fpCamera.yaw,
        pitch: this.fpCamera.pitch,
        firePressed: weaponIntent.firePressed,
        fireHeld: weaponIntent.fireHeld,
        reloadPressed: weaponIntent.reloadPressed,
        aimHeld: weaponIntent.aimHeld,
        slot: weaponIntent.slot,
        interact: this.input.interactHeld(),
      });
      const auth = session.authoritativeLocalPose();
      if (auth) {
        const reconciled = session.reconcilePredicted({
          position: snapshot.position,
          velocity: snapshot.velocity,
          yaw: this.fpCamera.yaw,
          pitch: this.fpCamera.pitch,
        });
        this.player.applyNetworkCorrection(reconciled.position, reconciled.velocity, snapshot.stance);
      }
      const localWire = session.localWire();
      if (localWire) {
        this.combat?.applyServerAuthoritativeVitals(localWire.health, localWire.alive);
      }
    }
    this.combat?.syncLocalPose(snapshot.position, snapshot.yaw, snapshot.stance);
    if (this.deathmatch && live && this.combat && !this.combat.localAlive()) {
      const nextSpawn = this.chooseMatchSpawn();
      this.combat.setLocalSpawn(nextSpawn);
    }
    this.combat?.tick(
      tickDt,
      this.physics,
      eyeFromPose(snapshot.position, snapshot.eyeHeight),
      this.player.collider,
    );
    const respawn = this.combat?.consumeRespawn();
    if (respawn) {
      this.player.respawn(respawn.position);
      this.weapons.refill();
      this.fpCamera.yaw = respawn.yaw;
      this.fpCamera.pitch = 0;
    }
    const activeWeaponIntent =
      playing && (this.combat?.localAlive() ?? true) ? weaponIntent : EMPTY_WEAPON_INTENT;
    this.weapons.tick(
      tickDt,
      activeWeaponIntent,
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
    if (this.physics && playing) {
      const eye = eyeFromPose(snapshot.position, snapshot.eyeHeight);
      const tacticalOwner =
        online && this.network.onlineSession
          ? (this.network.onlineSession.hudSync().sessionId ?? "local")
          : "local";
      this.tactical.setLocalViewerId(tacticalOwner);
      const windupBefore = this.tactical.hud()?.throwing ?? false;
      this.tactical.tick(
        tickDt,
        this.physics,
        tacticalOwner,
        eye,
        this.fpCamera.yaw,
        this.fpCamera.pitch,
        tacticalIntent,
        this.combat?.combatants() ?? [],
        this.player.collider,
      );
      const windupAfter = this.tactical.hud()?.throwing ?? false;
      if (windupBefore && !windupAfter) {
        this.viewmodel?.notifyThrow();
      }
      if (online && (tacticalIntent.throwPressed || tacticalIntent.select)) {
        this.network.sendTacticalIntent(tacticalIntent);
      }
    }
    if (!online && playing && activeWeaponIntent.dropPressed) {
      const dropped = this.weapons.dropActiveWeapon();
      if (dropped) {
        this.weaponPickups.spawn(snapshot.position, dropped);
      }
    }
    if (!online && playing && this.input.interactHeld()) {
      const pickup = this.weaponPickups.tryPickup(snapshot.position);
      if (pickup) {
        this.weapons.pickupWeapon(pickup.definitionId, pickup.magazine, pickup.reserve);
      }
    }
    this.syncViewmodelWeapon();
    const aiStarted = performance.now();
    this.ai.update(tickDt);
    this.performanceMonitor.addAiMs(performance.now() - aiStarted);
    this.losRaysTotal += this.ai.losRays;
    this.pathfindsTotal += this.ai.pathfinds;
    if (this.deathmatch) {
      this.deathmatch.update(tickDt);
    }
    if (this.round) {
      this.round.setInteract(this.input.interactHeld());
      this.round.update(tickDt);
      const combatants =
        this.combat?.combatants().map((entry) => ({
          id: entry.id,
          team: entry.team,
          alive: entry.alive,
          position: entry.pose.position,
        })) ?? [];
      this.round.tickObjective(combatants, tickDt);
      this.syncRoundPhaseTransitions();
    }
    if (online && this.network.onlineSession && this.combat) {
      this.combat.syncNetworkPlayers(this.network.onlineSession.remotePlayerEntities(performance.now()));
    }
    const physicsStep = performance.now();
    this.physics.step();
    this.performanceMonitor.addPhysicsMs(performance.now() - physicsStep);
    this.perf.addSimMs(performance.now() - started);
  };

  private readonly frame = (): void => {
    if (!this.running || this.disposed || !this.rendererHandle || !this.scenes || !this.fpCamera) {
      return;
    }

    const dt = this.perf.beginFrame();
    this.renderedFrames += 1;
    const locked = this.input.pointerLocked;
    if (locked !== this.lastLocked) {
      this.lastLocked = locked;
      this.callbacks.onPointerLock(locked);
    }

    if (this.sessionEnded() && this.input.pointerLocked) {
      this.input.exitLock();
    }

    const alive = this.combat?.localAlive() ?? true;
    const roundSpectate =
      this.session.type === "round" &&
      Boolean(this.round?.live) &&
      !alive &&
      this.round?.phase === "live";
    if (!this.paused && locked && (alive || roundSpectate) && !this.sessionEnded()) {
      const look = this.input.consumeLook();
      this.lookDx = look.dx;
      this.lookDy = look.dy;
      this.fpCamera.applyLook(look.dx, look.dy, this.settings);
    } else {
      this.input.consumeLook();
      this.lookDx = 0;
      this.lookDy = 0;
    }

    const snapshot = this.player
      ? this.player.snapshot(
          this.fpCamera.yaw,
          this.fpCamera.pitch,
          this.paused ? 1 : this.simulation.alpha(),
        )
      : {
          ...EMPTY_SNAPSHOT,
          position: this.spawnPose?.position ?? EMPTY_SNAPSHOT.position,
          yaw: this.fpCamera.yaw,
        };
    const view = this.weapons.viewState();
    const death = this.combat?.deathView();
    if (roundSpectate) {
      const team = this.round?.teamFor("local") ?? "attack";
      const mates = (this.combat?.combatants() ?? []).filter(
        (entry) => entry.team === team && entry.alive && entry.id !== "local",
      );
      if (this.input.consumeWeaponIntent().firePressed && mates.length > 1) {
        this.spectatorIndex = (this.spectatorIndex + 1) % mates.length;
      }
      const target = mates[this.spectatorIndex % Math.max(1, mates.length)];
      if (target) {
        const eye = eyeFromPose(target.pose.position, 1.62);
        this.fpCamera.setDeathView({ x: eye.x, y: eye.y, z: eye.z }, target.pose.yaw);
      } else if (death) {
        this.fpCamera.setDeathView(death.position, death.yaw);
      }
    } else if (death) {
      this.fpCamera.setDeathView(death.position, death.yaw);
    } else {
      const worldFov =
        view.definition && view.aiming ? aimFov(view.definition, this.settings.fov) : this.settings.fov;
      this.fpCamera.setFov(worldFov);
      this.fpCamera.sync(
        snapshot.position,
        snapshot.eyeHeight,
        snapshot.bobX,
        snapshot.bobY,
        view.recoilPitch,
        view.recoilYaw,
      );
      this.viewmodel?.update(dt, this.lookDx, this.lookDy, view);
    }
    const weaponView = this.weapons.viewState();
    this.characters?.notifyLocalWeapon(weaponView.fire > 0.02, weaponView.reload > 0);
    this.characters?.setWeapon(weaponView.definition);
    const synced = this.characters?.sync(
      dt,
      this.combat?.combatants() ?? [],
      snapshot,
      this.fpCamera.camera,
      Boolean(death),
      this.walking,
      this.ai.firingIds(),
      this.ai.reloadingIds(),
      this.ai.aimingIds(),
    ) ?? this.combat?.combatants() ?? [];
    for (const combatant of synced) {
      this.combat?.applyAnimation(
        combatant.id,
        combatant.pose.crouch ?? 0,
        combatant.pose.jump ?? 0,
        combatant.pose.death ?? 0,
      );
    }
    this.hitboxes?.sync(synced, this.settings.developmentMode);
    this.effects?.update(dt);
    this.tacticalFx?.syncProjectiles(this.tactical.projectilePositions());
    this.tacticalFx?.syncWorldEffects(this.tactical.worldEffectList());
    this.tacticalFx?.update(dt);
    this.builtMap?.culling?.update(this.fpCamera.camera, snapshot.position);

    const listenPos = {
      x: snapshot.position.x,
      y: snapshot.position.y + snapshot.eyeHeight,
      z: snapshot.position.z,
    };
    const forward = lookDirection(this.fpCamera.yaw, this.fpCamera.pitch);
    this.audio.updateListener({
      position: listenPos,
      forward,
      up: { x: 0, y: 1, z: 0 },
      indoor: listenerIndoor(this.builtMap?.document ?? null, this.builtMap?.id ?? null, listenPos),
    });
    const firing = this.ai.firingIds();
    for (const id of firing) {
      if (this.botFiringPrev.has(id)) {
        continue;
      }
      const combatant = this.combat?.combatants().find((entry) => entry.id === id);
      if (!combatant || combatant.id === "local") {
        continue;
      }
      const pos = combatant.pose.position;
      this.audio.playWeaponSound(null, "fire", { x: pos.x, y: pos.y + 1.45, z: pos.z }, false);
    }
    this.botFiringPrev = new Set(firing);

    const renderer = this.rendererHandle.renderer;
    this.gpuTimer.begin();
    this.perf.beginRender();
    renderer.info.autoReset = false;
    renderer.info.reset();
    if (!this.deviceLost) {
      if (this.pipeline?.enabled) {
        this.pipeline.render();
      } else {
        void renderer.render(this.scenes.scene, this.fpCamera.camera);
      }
      if (!death && this.viewmodel) {
        renderer.autoClear = false;
        renderer.clearDepth();
        void renderer.render(this.viewmodel.scene, this.viewmodel.camera);
        renderer.autoClear = true;
      }
    }
    const info = renderer.info?.render;
    this.perf.endRender(info?.calls ?? 0, info?.triangles ?? 0);
    renderer.info.autoReset = true;
    this.gpuTimer.end();
    this.perf.setGpuMs(this.gpuTimer.lastMs);
    this.perf.setAiCounters(this.ai.losRays, this.ai.pathfinds);
    this.perf.endFrame();
    if (this.dynamicResolution && this.rendererHandle) {
      this.dynamicResolution.update(this.perf.frameMs, this.rendererHandle, this.canvas);
    }
    const renderScale = this.rendererHandle?.renderer.getPixelRatio() ?? 1;
    this.performanceMonitor.renderScale = renderScale;
    const netBytes = this.network.onlineSession?.consumeNetworkBytesSent() ?? 0;
    if (netBytes > 0) {
      this.performanceMonitor.addNetworkBytes(netBytes);
    }
    this.performanceMonitor.tickFrame(this.perf.frameMs, dt, this.builtMap?.group ?? null);

    this.hudAccum += dt;
    if (this.hudAccum >= 1 / ENGINE_CONFIG.hudHz) {
      this.hudAccum = 0;
      const profile = this.perf.snapshot();
      this.callbacks.onHud({
        fps: profile.fps,
        frameMs: profile.frameMs,
        cpuFrameMs: profile.cpuFrameMs,
        cpuSimMs: profile.cpuSimMs,
        cpuRenderMs: profile.cpuRenderMs,
        gpuMs: profile.gpuMs,
        drawCalls: profile.drawCalls,
        triangles: profile.triangles,
        pixelRatio: renderer.getPixelRatio(),
        backend: this.backend,
        fallbackReason: this.fallbackReason,
        snapshot,
        mapName: this.builtMap?.name ?? this.scenario?.label ?? this.matchConfig.mapId,
        tick: this.simulation.tick,
        webgpu: this.capabilities?.webgpu ?? false,
        webgl2: this.capabilities?.webgl2 ?? false,
        weapon: this.weapons.hud(),
        combat: this.combat?.hud() ?? null,
        bots:
          this.ai.agentCount > 0
            ? {
                active: this.ai.activeCount,
                total: this.ai.agentCount,
                difficulty: this.matchConfig.botDifficulty,
              }
            : null,
        match: this.deathmatch?.hud() ?? this.onlineMatchHud(),
        round: this.round?.hud(this.combat?.localAlive() ?? true) ?? null,
        scoreboard:
          this.input.scoreboardHeld() ||
          this.deathmatch?.phase === "ended" ||
          this.round?.phase === "match-ended" ||
          (this.session.type === "multiplayer" &&
            this.network.onlineSession?.matchPhase() === "ended"),
        radar: this.buildRadar(snapshot),
        pingMs: this.network.onlineSession?.hudSync().pingMs ?? 0,
        lobby: this.network.onlineSession?.lobbyWire() ?? null,
        perf: this.performanceMonitor.hud(this.backend, renderScale, {
          losRays: this.ai.losRays,
          pathfinds: this.ai.pathfinds,
        }),
        tactical: this.tactical.hud(),
        flashOverlay:
          this.settings.screenEffects && this.settings.flashIntensity > 0
            ? this.tactical.flashOverlayStrength() * this.settings.flashIntensity
            : 0,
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
    resizeRenderer(
      this.rendererHandle.renderer,
      this.fpCamera.camera,
      width,
      height,
      Boolean(this.capabilities?.softwareRenderer),
      this.settings.quality,
    );
    this.viewmodel?.setAspect(Math.max(1, width) / Math.max(1, height));
  };

  private readonly onGlobalKey = (event: KeyboardEvent): void => {
    if (event.code === "Escape") {
      this.callbacks.onPauseRequest();
    }
    if (event.code === "F3") {
      this.settings = { ...this.settings, developmentMode: !this.settings.developmentMode };
    }
  };

  private buildRadar(snapshot: PlayerSnapshot): HudState["radar"] {
    const combatants = this.combat?.combatants() ?? [];
    if (combatants.length === 0) {
      return null;
    }
    const range = 42;
    const blips = combatants.map((entry) => ({
      x: entry.pose.position.x - snapshot.position.x,
      z: entry.pose.position.z - snapshot.position.z,
      team: entry.team,
      alive: entry.alive,
      local: entry.id === "local",
    }));
    return { yaw: snapshot.yaw, range, blips };
  }

  private sessionLive(): boolean {
    if (this.session.type === "shooting-range") {
      return true;
    }
    if (this.session.type === "multiplayer") {
      if (!this.network.connected) {
        return false;
      }
      const phase = this.network.onlineSession?.matchPhase();
      return phase === "countdown" || phase === "live";
    }
    return this.deathmatch?.live ?? this.round?.live ?? false;
  }

  private sessionEnded(): boolean {
    if (this.session.type === "multiplayer") {
      return this.network.onlineSession?.matchPhase() === "ended";
    }
    return this.deathmatch?.phase === "ended" || this.round?.phase === "match-ended";
  }

  private onlineMatchHud(): import("../shared/match/types").MatchHudState | null {
    if (this.session.type !== "multiplayer") {
      return null;
    }
    const session = this.network.onlineSession;
    const meta = session?.matchHud();
    if (!meta || !session) {
      return null;
    }
    const sid = session.hudSync().sessionId;
    const scores = session.scoreboardEntries(sid);
    const local = scores.find((entry) => entry.id === "local");
    const teamScores =
      meta.kind === "tdm"
        ? (["attack", "defend"] as const).map((team) => ({
            team,
            kills: scores.filter((entry) => entry.team === team).reduce((sum, entry) => sum + entry.kills, 0),
          }))
        : [];
    return {
      kind: meta.kind,
      phase: meta.phase === "ended" ? "ended" : meta.phase === "live" ? "live" : "countdown",
      countdown: meta.countdown,
      timeLeft: meta.timeLeft > 0 ? meta.timeLeft : this.matchConfig.durationSeconds,
      durationSeconds: this.matchConfig.durationSeconds,
      killLimit: meta.killLimit,
      scores,
      teamScores,
      result: null,
      localKills: local?.kills ?? 0,
      localDeaths: local?.deaths ?? 0,
    };
  }

  private startSessionMode(): void {
    if (this.deathmatch) {
      this.deathmatch.start();
      return;
    }
    this.round?.start();
    this.lastRoundPhase = this.round?.phase ?? null;
    this.syncRoundRules();
    this.prepareRoundCombatants();
  }

  private seedSessionMode(): void {
    const combatants = this.combat?.combatants() ?? [];
    if (this.deathmatch) {
      this.deathmatch.seed(combatants);
      return;
    }
    this.round?.seed(combatants.map((entry) => ({ id: entry.id, team: entry.team })));
  }

  private syncRoundRules(): void {
    const freeze = this.round?.phase === "freeze" || this.round?.phase === "round-ended";
    this.combat?.setRespawnsEnabled(false);
    this.ai.setRespawnsEnabled(false);
    this.combat?.setCombatEnabled(!freeze && (this.round?.live ?? false));
  }

  private syncRoundPhaseTransitions(): void {
    if (!this.round) {
      return;
    }
    const phase = this.round.phase;
    if (phase === this.lastRoundPhase) {
      return;
    }
    if (phase === "freeze" || phase === "live" || phase === "round-ended" || phase === "match-ended") {
      this.audio.announceRound(phase === "match-ended" ? "round-ended" : phase);
    }
    if (phase === "live" || phase === "freeze") {
      this.prepareRoundCombatants();
    }
    if (phase === "round-ended") {
      this.combat?.setCombatEnabled(false);
    }
    this.lastRoundPhase = phase;
    this.syncRoundRules();
  }

  private prepareRoundCombatants(): void {
    if (!this.round || !this.combat || !this.player || !this.fpCamera || !this.builtMap) {
      return;
    }
    this.combat.resetLocal();
    this.combat.setCombatEnabled(this.round.phase === "live");
    const spawn = this.chooseMatchSpawn();
    this.spawnPose = spawn;
    this.combat.setLocalSpawn(spawn);
    this.player.respawn(spawn.position);
    this.fpCamera.yaw = spawn.yaw;
    this.fpCamera.pitch = 0;
    this.combat.setLocalTeam(this.round.teamFor("local"));
    const roundHud = this.round.hud(true);
    this.combat.setLocalArmor(roundHud.hasArmor ? 100 : 0);
    const owned = this.round.loadoutFor("local");
    const defs = this.weaponDefinitions.filter((definition) => owned.includes(definition.id));
    if (defs.length > 0) {
      this.weapons.load(defs);
      this.combat.setWeapons(defs);
    }
    this.weapons.refill();
    this.ai.respawnAll();
  }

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

function impactAudioSurface(normal: { x: number; y: number; z: number }): "metal" | "masonry" | "dirt" {
  if (normal.y > 0.65) {
    return "dirt";
  }
  if (Math.abs(normal.y) < 0.28) {
    return "metal";
  }
  return "masonry";
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export { BENCHMARK_SCENARIO_DEFS };
