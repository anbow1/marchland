import { BoxGeometry, PerspectiveCamera, SphereGeometry } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { shadowBias } from '../src/render/atmosphere.ts';
import { clusteredIndex } from '../src/render/farGeometry.ts';
import { ViewCull } from '../src/render/viewCull.ts';

/** A camera at (0, 10, 0) looking along -Z. */
function camera(): PerspectiveCamera {
  const c = new PerspectiveCamera(45, 16 / 9, 1, 6000);
  c.position.set(0, 10, 0);
  c.lookAt(0, 10, -100);
  return c;
}

describe('who the camera sees', () => {
  it('leaves out men behind and beside it, and keeps those before it', () => {
    const cull = new ViewCull();
    cull.set(camera(), 1080, false);
    expect(cull.sees(0, 10, -50, 3)).toBe(true);
    expect(cull.sees(0, 10, 50, 3)).toBe(false);
    expect(cull.sees(200, 10, -50, 3)).toBe(false);
  });

  it('keeps a man just off the edge where his shadow may show', () => {
    const cull = new ViewCull();
    // The edge of the picture 50 m ahead is about 36.8 m out.
    cull.set(camera(), 1080, false);
    expect(cull.sees(44, 10, -50, 3)).toBe(false);
    cull.set(camera(), 1080, true);
    expect(cull.sees(44, 10, -50, 3)).toBe(true);
  });

  it('sees everything, near, before it is given a camera', () => {
    const cull = new ViewCull();
    expect(cull.sees(1e5, 0, 0, 1)).toBe(true);
    expect(cull.distanceSq(1e5, 0, 0) > cull.smallFromSq(0.1, 1)).toBe(false);
  });

  it('works out from the picture height how far a detail is small', () => {
    const cull = new ViewCull();
    cull.set(camera(), 1080, false);
    // 1080 px over 2·tan(22.5°) m at one metre: 1304 px a metre; 0.1 m is one pixel at 130 m.
    expect(Math.sqrt(cull.smallFromSq(0.1, 1))).toBeCloseTo(130.4, 0);
  });
});

describe('a far figure from a near one', () => {
  it('has a fraction of the triangles, on the same vertices', () => {
    const near = new SphereGeometry(1, 48, 32);
    const far = clusteredIndex(near, 0.3);
    const nearCount = near.index?.count ?? 0;
    expect(far.count).toBeGreaterThan(0);
    expect(far.count).toBeLessThan(nearCount / 4);
    for (let i = 0; i < far.count; i++) expect(far.getX(i)).toBeLessThan(near.getAttribute('position').count);
  });

  it('keeps a thin pole, narrower than its cube', () => {
    // A pike's shaft: 3 cm across, 4 m long, cut every 10 cm.
    const pole = new BoxGeometry(0.03, 4, 0.03, 1, 40, 1);
    expect(clusteredIndex(pole, 0.1).count).toBeGreaterThan(0);
  });
});

describe('the shadow test’s margins', () => {
  it('grow with the shadow map’s texels and stay a few centimetres up close', () => {
    const near = shadowBias(0.03, 800);
    const far = shadowBias(0.8, 800);
    expect(-near.bias * 800).toBeLessThan(0.05);
    expect(near.normalBias).toBeLessThan(0.06);
    expect(-far.bias).toBeGreaterThan(-near.bias);
    expect(far.normalBias).toBeGreaterThan(near.normalBias);
  });
});
