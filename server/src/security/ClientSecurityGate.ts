import type { Client } from "@colyseus/core";
import type { PlayerInputFrame } from "../../../src/shared/net/input.js";
import {
  INPUT_BURST_TOKENS,
  INPUT_MAX_PER_SECOND,
  INPUT_MAX_QUEUE,
  INPUT_SEQ_MAX_REWIND,
  MOVEMENT_MAX_SPEED_MPS,
  MOVEMENT_TELEPORT_M,
  SESSION_IDLE_MS,
  SESSION_MAX_MS,
  TACTICAL_THROW_MAX_PER_SECOND,
  BUY_MESSAGE_MAX_PER_SECOND,
} from "../../../src/shared/net/securityPolicy.js";
import { logSecurity } from "./SecurityLog.js";

interface SessionState {
  guestId: string;
  joinedAtMs: number;
  lastInputMs: number;
  lastSeq: number;
  abuseStrikes: number;
  inputTokens: number;
  inputUpdatedMs: number;
  tacticalTokens: number;
  tacticalUpdatedMs: number;
  buyTokens: number;
  buyUpdatedMs: number;
  lastPosition: { x: number; y: number; z: number } | null;
  shotsInWindow: number;
  shotWindowStartMs: number;
}

export class ClientSecurityGate {
  private readonly sessions = new Map<string, SessionState>();

  register(client: Client, guestId: string): void {
    this.sessions.set(client.sessionId, {
      guestId,
      joinedAtMs: Date.now(),
      lastInputMs: Date.now(),
      lastSeq: 0,
      abuseStrikes: 0,
      inputTokens: INPUT_BURST_TOKENS,
      inputUpdatedMs: Date.now(),
      tacticalTokens: TACTICAL_THROW_MAX_PER_SECOND,
      tacticalUpdatedMs: Date.now(),
      buyTokens: BUY_MESSAGE_MAX_PER_SECOND,
      buyUpdatedMs: Date.now(),
      lastPosition: null,
      shotsInWindow: 0,
      shotWindowStartMs: Date.now(),
    });
  }

  remove(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  sessionExpired(sessionId: string): boolean {
    const state = this.sessions.get(sessionId);
    if (!state) {
      return true;
    }
    const now = Date.now();
    if (now - state.joinedAtMs > SESSION_MAX_MS) {
      logSecurity({
        kind: "session_expired",
        sessionId,
        guestId: state.guestId,
        detail: "max session",
      });
      return true;
    }
    if (now - state.lastInputMs > SESSION_IDLE_MS) {
      logSecurity({
        kind: "session_expired",
        sessionId,
        guestId: state.guestId,
        detail: "idle",
      });
      return true;
    }
    return false;
  }

  acceptInput(
    sessionId: string,
    frame: PlayerInputFrame,
    _lastProcessedSeq: number,
    queueDepth: number,
  ): boolean {
    const state = this.sessions.get(sessionId);
    if (!state) {
      return false;
    }
    state.lastInputMs = Date.now();

    if (!this.allowToken(state, "input")) {
      this.strike(sessionId, state, "rate_limit", "input flood");
      return false;
    }

    if (frame.seq <= state.lastSeq) {
      const behind = state.lastSeq - frame.seq;
      if (behind === 0) {
        this.strike(sessionId, state, "replay_reject", `dup seq=${frame.seq}`);
        return false;
      }
      if (behind > INPUT_SEQ_MAX_REWIND) {
        this.strike(sessionId, state, "replay_reject", `seq=${frame.seq} last=${state.lastSeq}`);
        return false;
      }
    }
    state.lastSeq = Math.max(state.lastSeq, frame.seq);

    if (queueDepth >= INPUT_MAX_QUEUE) {
      this.strike(sessionId, state, "rate_limit", "input queue");
      return false;
    }
    return true;
  }

  acceptTactical(sessionId: string): boolean {
    const state = this.sessions.get(sessionId);
    if (!state) {
      return false;
    }
    state.lastInputMs = Date.now();
    if (!this.allowToken(state, "tactical")) {
      this.strike(sessionId, state, "rate_limit", "tactical_throw");
      return false;
    }
    return true;
  }

  acceptBuy(sessionId: string): boolean {
    const state = this.sessions.get(sessionId);
    if (!state) {
      return false;
    }
    state.lastInputMs = Date.now();
    if (!this.allowToken(state, "buy")) {
      this.strike(sessionId, state, "rate_limit", "buy");
      return false;
    }
    return true;
  }

  recordShot(sessionId: string, maxPerSecond: number): boolean {
    const state = this.sessions.get(sessionId);
    if (!state) {
      return false;
    }
    const now = Date.now();
    if (now - state.shotWindowStartMs > 1000) {
      state.shotWindowStartMs = now;
      state.shotsInWindow = 0;
    }
    state.shotsInWindow += 1;
    if (state.shotsInWindow > maxPerSecond + 2) {
      this.strike(sessionId, state, "fire_anomaly", `shots=${state.shotsInWindow}`);
      return false;
    }
    return true;
  }

  validateMovement(
    sessionId: string,
    position: { x: number; y: number; z: number },
    dt: number,
  ): boolean {
    const state = this.sessions.get(sessionId);
    if (!state) {
      return false;
    }
    const prev = state.lastPosition;
    state.lastPosition = { ...position };
    if (!prev || dt <= 0) {
      return true;
    }
    const dist = Math.hypot(position.x - prev.x, position.y - prev.y, position.z - prev.z);
    const maxStep = MOVEMENT_MAX_SPEED_MPS * dt * 1.35 + 0.05;
    if (dist > MOVEMENT_TELEPORT_M || dist > maxStep) {
      this.strike(sessionId, state, "movement_anomaly", `dist=${dist.toFixed(3)} dt=${dt.toFixed(4)}`);
      return false;
    }
    return true;
  }

  shouldKick(sessionId: string): boolean {
    const state = this.sessions.get(sessionId);
    return (state?.abuseStrikes ?? 0) >= 5;
  }

  private allowToken(state: SessionState, kind: "input" | "tactical" | "buy"): boolean {
    const now = Date.now();
    if (kind === "input") {
      const elapsed = (now - state.inputUpdatedMs) / 1000;
      state.inputTokens = Math.min(INPUT_BURST_TOKENS, state.inputTokens + elapsed * INPUT_MAX_PER_SECOND);
      state.inputUpdatedMs = now;
      if (state.inputTokens < 1) {
        return false;
      }
      state.inputTokens -= 1;
      return true;
    }
    if (kind === "tactical") {
      const elapsed = (now - state.tacticalUpdatedMs) / 1000;
      state.tacticalTokens = Math.min(
        TACTICAL_THROW_MAX_PER_SECOND,
        state.tacticalTokens + elapsed * TACTICAL_THROW_MAX_PER_SECOND,
      );
      state.tacticalUpdatedMs = now;
      if (state.tacticalTokens < 1) {
        return false;
      }
      state.tacticalTokens -= 1;
      return true;
    }
    const elapsed = (now - state.buyUpdatedMs) / 1000;
    state.buyTokens = Math.min(BUY_MESSAGE_MAX_PER_SECOND, state.buyTokens + elapsed * BUY_MESSAGE_MAX_PER_SECOND);
    state.buyUpdatedMs = now;
    if (state.buyTokens < 1) {
      return false;
    }
    state.buyTokens -= 1;
    return true;
  }

  private strike(
    sessionId: string,
    state: SessionState,
    kind: import("./SecurityLog.js").SecurityEventKind,
    detail: string,
  ): void {
    state.abuseStrikes += 1;
    logSecurity({ kind, sessionId, guestId: state.guestId, detail });
  }
}