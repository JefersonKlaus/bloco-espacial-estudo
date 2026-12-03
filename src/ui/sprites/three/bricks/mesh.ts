// Builds the triangles of toy bricks. Pure geometry: no browser needed.

import { add, cross, dot, identity, mul, norm, sub, times, type Mat4, type V3 } from './mat';

/** Interleaved: position 3×f32, normal 3×i8 + shade i8, colour 4×u8. */
export const STRIDE = 20;

export interface MeshData {
  readonly vertices: ArrayBuffer;
  readonly indices: Uint32Array;
  readonly count: number;
}

export type Color = readonly [number, number, number];
export const hex = (s: string): Color => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as unknown as Color;

interface Vertex {
  readonly p: V3;
  readonly n: V3;
  readonly shade: number;
}

export class MeshBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];
  private m: Mat4 = identity();
  private stack: Mat4[] = [];
  private known = new Map<string, number>();
  color: Color = [255, 255, 255];

  push(m: Mat4): this {
    this.stack.push(this.m);
    this.m = times(this.m, m);
    return this;
  }

  pop(): this {
    const m = this.stack.pop();
    if (!m) throw new Error('pop without push');
    this.m = m;
    return this;
  }

  private vertex(v: Vertex): number {
    const m = this.m;
    const [x, y, z] = v.p;
    const [a, b, c] = v.n;
    const px = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
    const py = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
    const pz = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
    const n = norm([m[0]! * a + m[4]! * b + m[8]! * c, m[1]! * a + m[5]! * b + m[9]! * c, m[2]! * a + m[6]! * b + m[10]! * c]);
    // Neighbouring triangles share their corners: fewer to work out per frame.
    const key = `${Math.round(px * 2000)},${Math.round(py * 2000)},${Math.round(pz * 2000)},${Math.round(n[0] * 60)},${Math.round(n[1] * 60)},${Math.round(n[2] * 60)},${Math.round(v.shade * 50)},${this.color.join()}`;
    const old = this.known.get(key);
    if (old !== undefined) return old;
    this.known.set(key, this.pos.length / 3);
    this.pos.push(px, py, pz);
    this.nor.push(n[0], n[1], n[2], v.shade);
    this.col.push(this.color[0], this.color[1], this.color[2]);
    return this.pos.length / 3 - 1;
  }

  /** A convex polygon. It is turned to face the way its normals point. */
  polygon(vs: readonly Vertex[]): void {
    const mean = vs.reduce<V3>((s, v) => add(s, v.n), [0, 0, 0]);
    let facing = 0;
    for (let i = 1; i + 1 < vs.length; i++) facing += dot(cross(sub(vs[i]!.p, vs[0]!.p), sub(vs[i + 1]!.p, vs[0]!.p)), mean);
    const ids = vs.map((v) => this.vertex(v));
    if (facing < 0) ids.reverse();
    for (let i = 1; i + 1 < ids.length; i++) this.idx.push(ids[0]!, ids[i]!, ids[i + 1]!);
  }

  /**
   * A convex solid with rounded-looking edges. Faces list corner numbers,
   * anticlockwise from outside. `shade` darkens a face (and so the seam around it).
   */
  solid(corners: readonly V3[], faces: readonly (readonly number[])[], bevel: number, shade: (face: number) => number = () => 1): void {
    const normals = faces.map((f) => norm(cross(sub(corners[f[1]!]!, corners[f[0]!]!), sub(corners[f[2]!]!, corners[f[1]!]!))));
    const inset = new Map<string, Vertex>(); // face:corner
    const edges = new Map<string, number>(); // from>to -> face
    faces.forEach((f, fi) => {
      const N = normals[fi]!;
      f.forEach((c, i) => {
        const v = corners[c]!;
        const before = norm(sub(v, corners[f[(i + f.length - 1) % f.length]!]!));
        const after = norm(sub(corners[f[(i + 1) % f.length]!]!, v));
        const n1 = cross(N, before);
        const n2 = cross(N, after);
        inset.set(`${fi}:${c}`, { p: add(v, mul(add(n1, n2), bevel / (1 + dot(n1, n2)))), n: N, shade: shade(fi) });
        edges.set(`${c}>${f[(i + 1) % f.length]}`, fi);
      });
      this.polygon(f.map((c) => inset.get(`${fi}:${c}`)!));
    });
    const around = new Map<number, number[]>();
    faces.forEach((f, fi) => f.forEach((c) => around.set(c, [...(around.get(c) ?? []), fi])));
    for (const [key, fa] of edges) {
      const [a, b] = key.split('>').map(Number) as [number, number];
      const fb = edges.get(`${b}>${a}`);
      if (fb === undefined || fa > fb) continue;
      this.polygon([inset.get(`${fa}:${a}`)!, inset.get(`${fb}:${a}`)!, inset.get(`${fb}:${b}`)!, inset.get(`${fa}:${b}`)!]);
    }
    for (const [c, fs] of around) {
      const mean = norm(fs.reduce<V3>((s, f) => add(s, normals[f]!), [0, 0, 0]));
      const u = norm(cross(mean, Math.abs(mean[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      const w = cross(mean, u);
      const ring = fs
        .map((f) => inset.get(`${f}:${c}`)!)
        .map((v) => {
          const d = sub(v.p, corners[c]!);
          return { v, a: Math.atan2(dot(d, w), dot(d, u)) };
        })
        .sort((x, y) => x.a - y.a);
      this.polygon(ring.map((r) => r.v));
    }
  }

  /** A box with bevelled edges. Shade: [sides, top, bottom]. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, bevel = 0.035, shade: readonly [number, number, number] = [1, 1, 0.45]): void {
    const X = x + w;
    const Y = y + h;
    const Z = z + d;
    this.solid(
      [[x, y, z], [X, y, z], [X, Y, z], [x, Y, z], [x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]],
      [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]],
      Math.min(bevel, w / 3, h / 3, d / 3),
      (f) => (f === 4 ? shade[1] : f === 5 ? shade[2] : shade[0]),
    );
  }

  /** A flat outline in x,y (anticlockwise, convex), pulled out along z. */
  slab(outline: readonly (readonly [number, number])[], z0: number, z1: number, bevel = 0.035): void {
    const n = outline.length;
    const corners: V3[] = [...outline.map(([x, y]): V3 => [x, y, z0]), ...outline.map(([x, y]): V3 => [x, y, z1])];
    const ring = [...Array(n).keys()];
    this.solid(corners, [ring.map((i) => n + i), [...ring].reverse(), ...ring.map((i) => [i, (i + 1) % n, n + ((i + 1) % n), n + i])], bevel);
  }

  /**
   * A turned shape around the vertical through (cx, cz): outline of [radius, y],
   * bottom to top. Neighbouring segments meet smoothly where `smooth` says so.
   */
  turned(
    cx: number,
    cz: number,
    outline: readonly (readonly [number, number])[],
    segments: number,
    smooth: (i: number) => boolean,
    shadeAt: (i: number) => number = () => 1,
  ): void {
    const from = 0;
    const to = Math.PI * 2;
    const flat = outline.slice(1).map(([r, y], i): [number, number] => {
      const [r0, y0] = outline[i]!;
      const l = Math.hypot(r - r0, y - y0);
      return [(y - y0) / l, -(r - r0) / l];
    });
    const blend = (i: number, seg: number): [number, number] => {
      const a = flat[i - 1];
      const b = flat[i];
      if (!a || !b || !smooth(i)) return flat[seg]!;
      const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
      return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
    };
    for (let i = 0; i + 1 < outline.length; i++) {
      const [r0, y0] = outline[i]!;
      const [r1, y1] = outline[i + 1]!;
      if (y0 === y1 && (r0 < 1e-6 || r1 < 1e-6)) {
        // A flat end is one polygon.
        const r = Math.max(r0, r1);
        const ny = r0 < r1 ? -1 : 1;
        this.polygon(
          [...Array(segments).keys()].map((k) => {
            const a = from + ((to - from) * k) / segments;
            return { p: [cx + r * Math.sin(a), y0, cz + r * Math.cos(a)], n: [0, ny, 0], shade: shadeAt(r0 < r1 ? i + 1 : i) } as Vertex;
          }),
        );
        continue;
      }
      const n0 = blend(i, i);
      const n1 = blend(i + 1, i);
      for (let s = 0; s < segments; s++) {
        const at = (k: number): number => from + ((to - from) * k) / segments;
        const put = (r: number, y: number, n: readonly [number, number], a: number, sh: number): Vertex => ({
          p: [cx + r * Math.sin(a), y, cz + r * Math.cos(a)],
          n: [n[0] * Math.sin(a), n[1], n[0] * Math.cos(a)],
          shade: sh,
        });
        const a0 = at(s);
        const a1 = at(s + 1);
        const s0 = shadeAt(i);
        const s1 = shadeAt(i + 1);
        const quad = [put(r0, y0, n0, a0, s0), put(r0, y0, n0, a1, s0), put(r1, y1, n1, a1, s1), put(r1, y1, n1, a0, s1)];
        this.polygon(r0 < 1e-6 ? [quad[0]!, quad[2]!, quad[3]!] : r1 < 1e-6 ? [quad[0]!, quad[1]!, quad[2]!] : quad);
      }
    }
  }

  /** A closed cylinder or cone with a rounded rim. */
  tube(cx: number, cz: number, y0: number, y1: number, r0: number, r1 = r0, segments = 20, bevel = 0.035): void {
    const o: [number, number][] = [[0, y0], [r0 - bevel, y0], [r0, y0 + bevel]];
    o.push([r1, y1 - bevel], [r1 - bevel, y1], [0, y1]);
    const k = o.length;
    this.turned(cx, cz, o, segments, (i) => i === k - 2 || i === k - 3 || (i > 0 && i < 3));
  }

  stud(x: number, y: number, z: number, segments = 14): void {
    this.turned(x, z, [[0.3, y], [0.3, y + 0.17], [0.27, y + 0.2], [0, y + 0.2]], segments, (i) => i === 1 || i === 2, (i) => (i ? 1 : 0.5));
  }

  build(): MeshData {
    const n = this.pos.length / 3;
    const vertices = new ArrayBuffer(n * STRIDE);
    const f = new Float32Array(vertices);
    const i8 = new Int8Array(vertices);
    const u8 = new Uint8Array(vertices);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        f[(i * STRIDE) / 4 + k] = this.pos[i * 3 + k]!;
        u8[i * STRIDE + 16 + k] = this.col[i * 3 + k]!;
      }
      for (let k = 0; k < 4; k++) i8[i * STRIDE + 12 + k] = Math.round(this.nor[i * 4 + k]! * 127);
      u8[i * STRIDE + 19] = 255;
    }
    return { vertices, indices: new Uint32Array(this.idx), count: this.idx.length };
  }
}
