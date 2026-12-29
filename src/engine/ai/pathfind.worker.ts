import { findNavPath, type NavMesh } from "../maps/NavMesh";

export interface PathfindRequest {
  id: number;
  mesh: NavMesh;
  from: { x: number; z: number };
  to: { x: number; z: number };
}

export interface PathfindResponse {
  id: number;
  path: Array<{ x: number; y: number; z: number }>;
}

self.onmessage = (event: MessageEvent<PathfindRequest>) => {
  const { id, mesh, from, to } = event.data;
  const path = findNavPath(mesh, from, to);
  const response: PathfindResponse = { id, path };
  self.postMessage(response);
};