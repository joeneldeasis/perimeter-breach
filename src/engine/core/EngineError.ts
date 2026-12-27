export type EngineErrorCode =
  | "renderer_init"
  | "physics_init"
  | "asset_load"
  | "capability"
  | "runtime";

export class EngineError extends Error {
  readonly code: EngineErrorCode;
  readonly causeError: unknown;

  constructor(code: EngineErrorCode, message: string, causeError?: unknown) {
    super(message);
    this.name = "EngineError";
    this.code = code;
    this.causeError = causeError;
  }
}

export function toErrorMessage(cause: unknown, fallback = "Unexpected engine error."): string {
  if (cause instanceof EngineError) {
    return cause.message;
  }
  if (cause instanceof Error && cause.message) {
    return cause.message;
  }
  if (typeof cause === "string" && cause.trim()) {
    return cause;
  }
  return fallback;
}
