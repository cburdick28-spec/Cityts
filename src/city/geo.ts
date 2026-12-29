import * as THREE from "three";
export type V3 = [number, number, number];
const c = new THREE.Color(), dirt = new THREE.Color("#6d675c");
/** Collects coloured quads into one geometry, so a whole block is a single mesh. */
export class Geo {
  p: number[] = []; n: number[] = []; col: number[] = [];
  constructor(public ox = 0, public oz = 0, public wear = 0, public rot = 0) {}
  private put(v: V3) { const s = Math.sin(this.rot), k = Math.cos(this.rot); this.p.push(v[0] * k + v[2] * s + this.ox, v[1], -v[0] * s + v[2] * k + this.oz); }
  tri(a: V3, b: V3, d: V3, color: string) {
    const i = this.p.length; this.put(a); this.put(b); this.put(d);
    const P = this.p, ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], vx = P[i + 6] - P[i], vy = P[i + 7] - P[i + 1], vz = P[i + 8] - P[i + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    c.set(color); if (this.wear) c.lerp(dirt, this.wear);
    for (let k = 0; k < 3; k++) { this.n.push(x, y, z); this.col.push(c.r, c.g, c.b); }
  }
  quad(a: V3, b: V3, d: V3, e: V3, color: string) { this.tri(a, b, d, color); this.tri(a, d, e, color); }
  /** Box whose top can shrink (w2,d2) and shift (dx,dz). Every tower, roof and shard is one of these. */
  frus(x: number, y: number, z: number, w: number, d: number, h: number, w2: number, d2: number, color: string, top = color, dx = 0, dz = 0) {
    const f = this.corners(x, y, z, w, d, h, w2, d2, dx, dz);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(f[i], f[j], f[j + 4], f[i + 4], color); }
    if (w2 > .01 && d2 > .01) this.quad(f[4], f[5], f[6], f[7], top);
    return f;
  }
  corners(x: number, y: number, z: number, w: number, d: number, h: number, w2: number, d2: number, dx = 0, dz = 0): V3[] {
    const a = w / 2, b = d / 2, e = w2 / 2, g = d2 / 2, X = x + dx, Z = z + dz, Y = y + h;
    return [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b], [X - e, Y, Z + g], [X + e, Y, Z + g], [X + e, Y, Z - g], [X - e, Y, Z - g]];
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, top = color) { return this.frus(x, y, z, w, d, h, w, d, color, top); }
  /** Window grid on the four sides of a frustum. */
  win(f: V3[], floors: number, per: number, color: string, o: { w?: number; h?: number; from?: number; sides?: number[]; frame?: string } = {}) {
    const ww = o.w ?? .5, hh = o.h ?? .5;
    for (const i of o.sides ?? [0, 1, 2, 3]) {
      const j = (i + 1) % 4, A = f[i], B = f[j], C = f[j + 4], D = f[i + 4];
      const len = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.max(1, Math.round(len / per));
      const nx = (A[2] - B[2]) / len, nz = (B[0] - A[0]) / len; // outward
      const at = (u: number, v: number, off: number): V3 => {
        const q = (k: number) => (A[k] * (1 - u) + B[k] * u) * (1 - v) + (D[k] * (1 - u) + C[k] * u) * v;
        return [q(0) + nx * off, q(1), q(2) + nz * off];
      };
      for (let r = o.from ?? 0; r < floors; r++) for (let k = 0; k < n; k++) {
        const u0 = (k + .5 - ww / 2) / n, u1 = (k + .5 + ww / 2) / n, v0 = (r + .5 - hh / 2) / floors, v1 = (r + .5 + hh / 2) / floors;
        if (o.frame) { const e = .07 / n, g = .1 / floors; this.quad(at(u0 - e, v0 - g, .03), at(u1 + e, v0 - g, .03), at(u1 + e, v1 + g, .03), at(u0 - e, v1 + g, .03), o.frame); }
        this.quad(at(u0, v0, .06), at(u1, v0, .06), at(u1, v1, .06), at(u0, v1, .06), color);
      }
    }
  }
  /** Gable roof; ridge runs along z. */
  gable(x: number, y: number, z: number, w: number, d: number, h: number, roof: string, wall: string, over = .2) {
    const a = w / 2, b = d / 2, o = over, dy = h / a * o;
    this.tri([x - a, y, z + b], [x + a, y, z + b], [x, y + h, z + b], wall); this.tri([x + a, y, z - b], [x - a, y, z - b], [x, y + h, z - b], wall);
    this.quad([x + a + o, y - dy, z + b + o], [x + a + o, y - dy, z - b - o], [x, y + h + .1, z - b - o], [x, y + h + .1, z + b + o], roof);
    this.quad([x - a - o, y - dy, z - b - o], [x - a - o, y - dy, z + b + o], [x, y + h + .1, z + b + o], [x, y + h + .1, z - b - o], roof);
  }
  cyl(x: number, y: number, z: number, r: number, r2: number, h: number, seg: number, color: string, top = color, dx = 0, dz = 0) {
    for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, P = (t: number, q: number, yy: number, ex = 0, ez = 0): V3 => [x + Math.sin(t) * q + ex, yy, z + Math.cos(t) * q + ez];
      this.quad(P(a, r, y), P(b, r, y), P(b, r2, y + h, dx, dz), P(a, r2, y + h, dx, dz), color);
      if (r2 > .02) this.tri([x + dx, y + h, z + dz], P(a, r2, y + h, dx, dz), P(b, r2, y + h, dx, dz), top);
    }
  }
  tree(x: number, z: number, s = 1, color = "#4f9a4a", y = .2) { this.cyl(x, y, z, .14 * s, .1 * s, .8 * s, 5, "#6b4a32"); this.cyl(x, y + .6 * s, z, .5 * s, .85 * s, .7 * s, 7, color); this.cyl(x, y + 1.3 * s, z, .85 * s, .3 * s, .9 * s, 7, color); }
  get empty() { return !this.p.length; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}
