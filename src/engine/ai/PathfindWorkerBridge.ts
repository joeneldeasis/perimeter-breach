import { findNavPath, type NavMesh } from "../maps/NavMesh";
import type { PathfindRequest, PathfindResponse } from "./pathfind.worker";

type PathCallback = (path: Array<{ x: number; y: number; z: number }>) => void;

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, PathCallback>();

function ensureWorker(): Worker | null {
  if (worker) {
    return worker;
  }
  try {
    worker = new Worker(new URL("./pathfind.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<PathfindResponse>) => {
      const handler = pending.get(event.data.id);
      if (handler) {
        pending.delete(event.data.id);
        handler(event.data.path);
      }
    };
    worker.onerror = () => {
      worker?.terminate();
      worker = null;
    };
    return worker;
  } catch {
    return null;
  }
}

export function requestNavPath(
  mesh: NavMesh,
  from: { x: number; z: number },
  to: { x: number; z: number },
  onResult: PathCallback,
): boolean {
  const instance = ensureWorker();
  if (!instance) {
    onResult(findNavPath(mesh, from, to));
    return false;
  }
  const id = nextId++;
  pending.set(id, onResult);
  const payload: PathfindRequest = { id, mesh, from, to };
  instance.postMessage(payload);
  return true;
}

export function disposePathfindWorker(): void {
  worker?.terminate();
  worker = null;
  pending.clear();
}