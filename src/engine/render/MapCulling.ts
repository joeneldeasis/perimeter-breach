import * as THREE from "three/webgpu";
import type { MapDocument } from "../maps/mapDocument";

export class MapCulling {
  private readonly groups = new Map<string, THREE.Object3D[]>();
  private readonly neighbors = new Map<string, Set<string>>();
  private readonly frustum = new THREE.Frustum();
  private readonly matrix = new THREE.Matrix4();
  private readonly worldSphere = new THREE.Sphere();
  private readonly doc: MapDocument;

  constructor(doc: MapDocument, root: THREE.Object3D) {
    this.doc = doc;
    for (const sector of doc.sectors) {
      this.neighbors.set(sector.id, new Set([sector.id]));
    }
    for (const portal of doc.portals) {
      this.neighbors.get(portal.from)?.add(portal.to);
      this.neighbors.get(portal.to)?.add(portal.from);
    }
    root.traverse((object) => {
      const sector = object.name.split(":")[0];
      if (!sector || !this.neighbors.has(sector)) {
        return;
      }
      const list = this.groups.get(sector) ?? [];
      list.push(object);
      this.groups.set(sector, list);
      object.frustumCulled = true;
    });
  }

  update(camera: THREE.PerspectiveCamera, position: { x: number; y: number; z: number }): void {
    camera.updateMatrixWorld();
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.matrix);

    const sector = this.sectorAt(position) ?? "bounds";
    const visible = this.neighbors.get(sector) ?? new Set(this.groups.keys());

    for (const [id, objects] of this.groups) {
      const sectorVisible = visible.has(id) || id === "bounds";
      for (const object of objects) {
        object.visible = sectorVisible && this.objectInFrustum(object);
      }
    }
  }

  private sectorAt(position: { x: number; y: number; z: number }): string | null {
    for (const sector of this.doc.sectors) {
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

  private objectInFrustum(object: THREE.Object3D): boolean {
    if (!(object instanceof THREE.Mesh)) {
      return true;
    }
    if (object instanceof THREE.InstancedMesh) {
      if (!object.boundingSphere) {
        object.computeBoundingSphere();
      }
      if (!object.boundingSphere) {
        return true;
      }
      this.worldSphere.copy(object.boundingSphere).applyMatrix4(object.matrixWorld);
      return this.frustum.intersectsSphere(this.worldSphere);
    }
    if (!object.geometry.boundingSphere) {
      object.geometry.computeBoundingSphere();
    }
    const sphere = object.geometry.boundingSphere;
    if (!sphere) {
      return true;
    }
    this.worldSphere.copy(sphere).applyMatrix4(object.matrixWorld);
    return this.frustum.intersectsSphere(this.worldSphere);
  }
}
