import * as THREE from "three/webgpu";

export class EffectObjectPool<T extends THREE.Object3D> {
  private readonly free: T[] = [];

  constructor(
    private readonly factory: () => T,
    initial = 8,
  ) {
    for (let i = 0; i < initial; i += 1) {
      this.free.push(this.factory());
    }
  }

  acquire(): T {
    const entry = this.free.pop();
  if (entry) {
    entry.visible = true;
    return entry;
  }
    const created = this.factory();
    created.visible = true;
    return created;
  }

  release(object: T): void {
    object.visible = false;
    this.free.push(object);
  }

  dispose(disposer: (object: T) => void): void {
    for (const object of this.free) {
      disposer(object);
    }
    this.free.length = 0;
  }
}