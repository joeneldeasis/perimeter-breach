import { toErrorMessage } from "./EngineError";

export class ErrorHandler {
  private readonly onError: (message: string) => void;
  private installed = false;

  constructor(onError: (message: string) => void) {
    this.onError = onError;
  }

  install(): void {
    if (this.installed) {
      return;
    }
    window.addEventListener("error", this.handleWindowError);
    window.addEventListener("unhandledrejection", this.handleRejection);
    this.installed = true;
  }

  uninstall(): void {
    if (!this.installed) {
      return;
    }
    window.removeEventListener("error", this.handleWindowError);
    window.removeEventListener("unhandledrejection", this.handleRejection);
    this.installed = false;
  }

  report(cause: unknown): void {
    this.onError(toErrorMessage(cause));
  }

  private readonly handleWindowError = (event: ErrorEvent): void => {
    this.report(event.error ?? event.message);
  };

  private readonly handleRejection = (event: PromiseRejectionEvent): void => {
    this.report(event.reason);
  };
}
