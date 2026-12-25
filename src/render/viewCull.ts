import { Frustum, Matrix4, type PerspectiveCamera } from 'three/webgpu';

// What the camera sees, asked man by man. The armies, the townsfolk and the animals are instanced meshes the
// view fills each frame; one mesh holds men all over the map, so the renderer can only draw it whole. The
// views therefore leave out whoever stands outside the picture (measured in the town with a battle at the
// other end of the map: 1.6 of 2.1 million triangles were men off screen). From Żelazna Kurtyna, where the low
// camera drew every house on the map.

/** Whoever stands this far outside the picture is still drawn where there are shadow maps: his shadow may fall into it (a rider's is under 5 m with the sun 30° up). */
const SHADOW_MARGIN_M = 6;

/** Until `set` is called it sees everything, and all of it near (the galleries in src/tools). */
export class ViewCull {
  private readonly frustum = new Frustum();
  private readonly m = new Matrix4();
  private x = 0;
  private y = 0;
  private z = 0;
  private marginM = SHADOW_MARGIN_M;
  /** Pixels a metre covers one metre from the camera: divided by the distance, how big a thing is on the screen. */
  private pxPerM = Number.POSITIVE_INFINITY;
  private looking = false;

  /** `finer`: how many times further off than usual a thing is still drawn in full (Ultra). */
  constructor(private readonly finer = 1) {}

  /** Call once a frame, when the camera stands where it will draw from. */
  set(camera: PerspectiveCamera, viewportHeightPx: number, shadows: boolean): void {
    this.looking = true;
    camera.updateMatrixWorld();
    this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m, camera.coordinateSystem, camera.reversedDepth);
    this.x = camera.position.x;
    this.y = camera.position.y;
    this.z = camera.position.z;
    this.marginM = shadows ? SHADOW_MARGIN_M : 0;
    this.pxPerM = viewportHeightPx / (2 * Math.tan((camera.fov * Math.PI) / 360));
  }

  /** Whether a ball of this radius round a point (or the shadow it casts) may show in the picture. */
  sees(x: number, y: number, z: number, radiusM: number): boolean {
    if (!this.looking) return true;
    const r = -(radiusM + this.marginM);
    for (const p of this.frustum.planes) {
      if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < r) return false;
    }
    return true;
  }

  /** How far from the camera a detail of this size (m) is as small as `px` pixels, squared. */
  smallFromSq(detailM: number, px: number): number {
    return ((this.pxPerM * detailM * this.finer) / px) ** 2;
  }

  distanceSq(x: number, y: number, z: number): number {
    return (x - this.x) ** 2 + (y - this.y) ** 2 + (z - this.z) ** 2;
  }
}
