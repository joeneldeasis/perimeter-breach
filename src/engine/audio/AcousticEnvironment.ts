import type { AcousticProfile } from "../../shared/audio/types";
import type { Vec3 } from "../../shared/math";
import type { MapDocument } from "../maps/mapDocument";

export function listenerIndoor(document: MapDocument | null, mapId: string | null, position: Vec3): boolean {
  if (!document?.sectors?.length) {
    return mapId === "sirocco";
  }
  const sector = document.sectors.find(
    (entry) =>
      entry.id !== "bounds" &&
      position.x >= entry.min[0] &&
      position.x <= entry.max[0] &&
      position.z >= entry.min[2] &&
      position.z <= entry.max[2],
  );
  if (!sector) {
    return false;
  }
  const id = sector.id.toLowerCase();
  return id.includes("hall") || id.includes("tunnel") || id.includes("site") || id.includes("spawn");
}

export function acousticBetween(
  listenerIndoors: boolean,
  sourceIndoors: boolean,
  distance: number,
): AcousticProfile {
  let occlusion = 0;
  if (listenerIndoors !== sourceIndoors) {
    occlusion = 0.55;
  } else if (!listenerIndoors && distance > 22) {
    occlusion = 0.12;
  }
  return {
    indoor: sourceIndoors,
    occlusion: Math.min(1, occlusion + distance / 120),
  };
}