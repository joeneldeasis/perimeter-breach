import type { MapDocument, MapMaterialId } from "../maps/mapDocument";
import type { FootstepSurface } from "../../shared/audio/types";
import type { Vec3 } from "../../shared/math";

/** Resolves a footstep material from map data or map-specific heuristics. */
export function sampleFootstepSurface(
  mapId: string | null,
  document: MapDocument | null,
  position: Vec3,
): FootstepSurface {
  if (document?.solids?.length) {
    const fromSolid = solidSurfaceAt(document, position);
    if (fromSolid) {
      return fromSolid;
    }
  }

  if (document?.sectors?.length) {
    const sector = sectorAt(document, position);
    if (sector) {
      const id = sector.toLowerCase();
      if (id.includes("wood") || id.includes("crate")) {
        return "wood";
      }
      if (id.includes("sand") || id.includes("yard")) {
        return "sand";
      }
      if (id.includes("hall") || id.includes("site")) {
        return "concrete";
      }
      if (id.includes("dock") || id.includes("metal") || id.includes("cat")) {
        return "metal";
      }
    }
  }

  if (mapId === "foundry") {
    return position.y < 0.6 ? "metal" : "concrete";
  }
  if (mapId === "sirocco") {
    return "sand";
  }
  return "concrete";
}

function solidSurfaceAt(document: MapDocument, position: Vec3): FootstepSurface | null {
  let bestY = -Infinity;
  let material: MapMaterialId | null = null;
  for (const solid of document.solids) {
    if (
      position.x < solid.min[0] ||
      position.x > solid.max[0] ||
      position.z < solid.min[2] ||
      position.z > solid.max[2]
    ) {
      continue;
    }
    const top = solid.max[1];
    if (top > position.y + 0.35 || top < bestY) {
      continue;
    }
    if (top >= bestY) {
      bestY = top;
      material = solid.material;
    }
  }
  return material;
}

function sectorAt(document: MapDocument, position: Vec3): string | null {
  for (const sector of document.sectors) {
    if (sector.id === "bounds") {
      continue;
    }
    if (
      position.x >= sector.min[0] &&
      position.x <= sector.max[0] &&
      position.z >= sector.min[2] &&
      position.z <= sector.max[2]
    ) {
      return sector.id;
    }
  }
  return null;
}