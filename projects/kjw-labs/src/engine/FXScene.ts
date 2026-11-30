import * as THREE from 'three';

export interface FrameContext {
  time: number;
  dt: number;
  chapterProgress: number; // 0..1 inside this chapter
  globalProgress: number;  // 0..1 across full loop
  scrollVelocity: number;  // normalized signed velocity
  mouse: THREE.Vector2;    // -1..1 NDC smoothed
  mouseVelocity: THREE.Vector2;
  width: number;
  height: number;
  aspect: number;
  renderer: THREE.WebGLRenderer;
}

/**
 * Base class for every isolated chapter scene (FXScene pattern).
 * Only active/transitioning scenes are rendered each frame into offscreen FBOs.
 */
export abstract class FXScene {
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;
  public readonly accentColor = new THREE.Color('#5be3f5');

  constructor(fov = 38, near = 0.1, far = 200) {
    this.camera = new THREE.PerspectiveCamera(fov, 16 / 9, near, far);
    this.camera.position.set(0, 0, 10);
  }

  public resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
  }

  public abstract update(ctx: FrameContext): void;

  public render(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null): void {
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(this.scene, this.camera);
  }

  /** Pre-warm shaders during Preloader to prevent first-scroll compilation jank */
  public prewarm(renderer: THREE.WebGLRenderer): void {
    renderer.compile(this.scene, this.camera);
  }

  public dispose(): void {
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    });
  }
}
