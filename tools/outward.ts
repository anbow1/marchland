import { readFileSync, writeFileSync } from 'node:fs';

// Turns the faces of a .glb that look into their own solid the right way out: `node tools/outward.ts public/buildings/gate.glb gate`
// (the file, then the name of the mesh; its surfaces are one solid together).
// Blender's own "recalculate outside" cannot tell on a mesh whose parts pass through each other or lie edge to edge,
// as the source of the gate does: half its merlons came out hollow from behind. Here each face is asked by rays: one
// sent out along its normal that crosses the mesh an odd number of times started inside.

type V = [number, number, number];
const [file, only] = process.argv.slice(2);
if (!file || !only) throw new Error('usage: node tools/outward.ts <file.glb> <mesh>');
const glb = readFileSync(file);
const jsonLength = glb.readUInt32LE(12);
const json = JSON.parse(glb.subarray(20, 20 + jsonLength).toString()) as {
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[];
  bufferViews: { byteOffset?: number; byteStride?: number }[];
  meshes: { name: string; primitives: { attributes: { POSITION: number; NORMAL: number }; indices: number }[] }[];
};
const bin = 28 + jsonLength;

const at = (accessor: number, i: number, size: number): number => {
  const a = json.accessors[accessor]!;
  const v = json.bufferViews[a.bufferView]!;
  return bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0) + i * (v.byteStride ?? size);
};
const vec = (accessor: number, i: number): V => {
  const o = at(accessor, i, 12);
  return [glb.readFloatLE(o), glb.readFloatLE(o + 4), glb.readFloatLE(o + 8)];
};
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V): V => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** How many of the triangles a ray from `o` along `d` crosses. */
function crossings(tris: readonly [V, V, V][], o: V, d: V): number {
  let n = 0;
  for (const [a, b, c] of tris) {
    const e1 = sub(b, a);
    const e2 = sub(c, a);
    const p = cross(d, e2);
    const det = dot(e1, p);
    if (Math.abs(det) < 1e-9) continue;
    const t = sub(o, a);
    const u = dot(t, p) / det;
    if (u < 0 || u > 1) continue;
    const q = cross(t, e1);
    const v = dot(d, q) / det;
    if (v < 0 || u + v > 1) continue;
    if (dot(e2, q) / det > 0) n++;
  }
  return n;
}

for (const mesh of json.meshes) {
  if (mesh.name !== only) continue;
  const solid: [V, V, V][] = [];
  for (const prim of mesh.primitives) {
    const ix = json.accessors[prim.indices]!;
    const size = ix.componentType === 5125 ? 4 : 2;
    const p = (i: number): V => vec(prim.attributes.POSITION, size === 4 ? glb.readUInt32LE(at(prim.indices, i, 4)) : glb.readUInt16LE(at(prim.indices, i, 2)));
    for (let i = 0; i < ix.count; i += 3) solid.push([p(i), p(i + 1), p(i + 2)]);
  }
  for (const prim of mesh.primitives) {
    const ix = json.accessors[prim.indices]!;
    const size = ix.componentType === 5125 ? 4 : 2;
    const index = (i: number): number => (size === 4 ? glb.readUInt32LE(at(prim.indices, i, 4)) : glb.readUInt16LE(at(prim.indices, i, 2)));
    const corners: [number, number, number][] = [];
    for (let i = 0; i < ix.count; i += 3) corners.push([index(i), index(i + 1), index(i + 2)]);
    const tris = corners.map((t) => t.map((i) => vec(prim.attributes.POSITION, i)) as [V, V, V]);
    const wrong: number[] = [];
    tris.forEach(([a, b, c], k) => {
      const n = unit(cross(sub(b, a), sub(c, a)));
      const o: V = [0, 1, 2].map((i) => (a[i]! + b[i]! + c[i]!) / 3 + n[i]! * 1e-3) as V;
      let inside = 0;
      const rays = 15;
      for (let r = 0; r < rays; r++) {
        const s: V = [Math.sin(r * 12.9 + 1) * 0.6, Math.sin(r * 78.2 + 2) * 0.6, Math.sin(r * 37.7 + 3) * 0.6];
        inside += crossings(solid, o, unit([n[0] + s[0], n[1] + s[1], n[2] + s[2]])) % 2;
      }
      if (inside > rays / 2) wrong.push(k);
    });
    // A corner's normal goes with most of the faces that share it.
    const votes = new Map<number, number>();
    const wrongSet = new Set(wrong);
    corners.forEach((t, k) => t.forEach((i) => votes.set(i, (votes.get(i) ?? 0) + (wrongSet.has(k) ? 1 : -1))));
    for (const [i, vote] of votes) {
      if (vote <= 0) continue;
      const o = at(prim.attributes.NORMAL, i, 12);
      for (let j = 0; j < 12; j += 4) glb.writeFloatLE(-glb.readFloatLE(o + j), o + j);
    }
    for (const k of wrong) {
      const [, b, c] = corners[k]!;
      for (const [slot, value] of [[1, c], [2, b]] as const) {
        const o = at(prim.indices, k * 3 + slot, size);
        if (size === 4) glb.writeUInt32LE(value, o);
        else glb.writeUInt16LE(value, o);
      }
    }
    console.log(`${mesh.name}: turned ${wrong.length} of ${tris.length} faces`);
  }
}
writeFileSync(file, glb);
