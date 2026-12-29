import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { City, DistrictId, State } from "../game/types";
import { DIDS } from "../game/content";
import { buildLot } from "./buildings";
import { Geo, type V3 } from "./geo";

const COLS = [-56, -40, -24, 24, 40, 56], ROW = (r: number) => -56 + r * 16;
export const lotPos = (id: number): [number, number] => [COLS[id % 6], ROW(Math.floor(id / 6))];
const riverX = (z: number) => 5 * Math.sin(z / 38) + (Math.abs(z) > 70 ? Math.sign(z) * -((Math.abs(z) - 70) ** 2) / 260 : 0), HW = 8;
export const CENTER: Record<DistrictId, [number, number]> = { steps: [-40, -48], vesper: [-40, -16], parade: [-40, 16], crooked: [-40, 48], glass: [40, -48], gilt: [40, -16], yards: [40, 32] };
const LABEL_Y: Record<DistrictId, number> = { steps: 34, vesper: 20, parade: 14, crooked: 10, glass: 38, gilt: 20, yards: 11 };
const ease = (t: number) => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
const rand = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

interface LotView { key: string; group: THREE.Group; t: number; old?: THREE.Group }
const mat = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .88, ...o });

export class CityView {
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(30, 1, 10, 900); private ctl: OrbitControls;
  private mPaint = mat({}); private mGlass = mat({ roughness: .12, metalness: .55, envMapIntensity: 1.25 }); private mGlow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private lots: LotView[] = []; private river!: THREE.MeshStandardMaterial; private riverTo = new THREE.Color("#3d9fd0"); private bridge = new THREE.Group(); private bridgeKey = "";
  private train!: THREE.Group; private cars!: THREE.InstancedMesh; private boats: THREE.Group[] = []; private clouds: THREE.Group[] = []; private smoke!: THREE.InstancedMesh; private smokeAt: [number, number][] = [];
  private crowd!: THREE.InstancedMesh; private signs!: THREE.InstancedMesh; private crowdN = 0; private crowdP: number[] = []; private bins!: THREE.InstancedMesh; private leaves!: THREE.MeshStandardMaterial; private marker: THREE.Mesh; private dust: { m: THREE.Mesh; t: number }[] = [];
  private confetti?: { m: THREE.InstancedMesh; t: number }; private sun = new THREE.DirectionalLight("#fff0d2", 3.1);
  private from = new THREE.Vector3(); private to = new THREE.Vector3(0, 0, 0); private dist = 1; private distTo = 1; private fly = 0; private raf = 0; private last = 0; private clock = 0; private w = 1; private h = 1; private inset = { b: 0, l: 0 };
  private still = matchMedia("(prefers-reduced-motion: reduce)").matches; private first = true; private dead = false;
  onLabels?: (p: Record<DistrictId, { x: number; y: number }>) => void;

  constructor(private el: HTMLElement) {
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none"; r.domElement.setAttribute("aria-label", "3D view of Port Lenient"); el.appendChild(r.domElement);
    this.sky();
    const s = this.sun; s.position.set(-70, 110, 75); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0006; s.shadow.normalBias = .35; Object.assign(s.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 20, far: 300 });
    this.scene.add(s, new THREE.HemisphereLight("#cfe8ff", "#b59a78", 1.15));
    this.ground(); this.arcade(); this.movers();
    this.marker = new THREE.Mesh(new THREE.RingGeometry(8.6, 9.6, 4, 1, Math.PI / 4), new THREE.MeshBasicMaterial({ color: "#ffd23f", transparent: true, side: THREE.DoubleSide, depthWrite: false })); this.marker.rotation.x = -Math.PI / 2; this.marker.position.y = .5; this.marker.visible = false; this.scene.add(this.marker, this.bridge);
    const c = this.ctl = new OrbitControls(this.cam, r.domElement); c.enableDamping = true; c.minPolarAngle = .55; c.maxPolarAngle = 1.2; c.minDistance = 70; c.maxDistance = 420; c.rotateSpeed = .5; c.addEventListener("start", () => { this.fly = 1; });
    this.home(true); this.resize(); new ResizeObserver(() => this.resize()).observe(el);
    this.raf = requestAnimationFrame(this.tick);
  }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); this.ctl.dispose(); this.r.dispose(); this.r.domElement.remove(); }

  /* ---------- static world ---------- */
  private sky() {
    const c = document.createElement("canvas"); c.width = 512; c.height = 256; const x = c.getContext("2d")!, g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#3f97dc"); g.addColorStop(.44, "#a9dcf4"); g.addColorStop(.5, "#fdf3dc"); g.addColorStop(.52, "#a9b58c"); g.addColorStop(1, "#6d7d5a"); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    x.fillStyle = "rgba(255,255,255,.75)"; for (let i = 0; i < 26; i++) { x.beginPath(); x.ellipse(rand(i) * 512, 60 + rand(i + 50) * 50, 18 + rand(i + 9) * 34, 4 + rand(i + 3) * 6, 0, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    const p = new THREE.PMREMGenerator(this.r); this.scene.environment = p.fromEquirectangular(t).texture; this.scene.environmentIntensity = .38; p.dispose();
    this.scene.background = new THREE.Color("#bfe4f2"); this.scene.fog = new THREE.Fog("#bfe4f2", 330, 640);
  }
  private add(g: Geo, m: THREE.Material, cast = true) { const x = new THREE.Mesh(g.build(), m); x.castShadow = cast; x.receiveShadow = true; this.scene.add(x); return x; }
  private ground() {
    const g = new Geo(), strip = (a: (z: number) => number, b: (z: number) => number, y: number, c: string, z0: number, z1: number, n: number) => { for (let i = 0; i < n; i++) { const p = z0 + (z1 - z0) * i / n, q = z0 + (z1 - z0) * (i + 1) / n; g.quad([a(q), y, q], [b(q), y, q], [b(p), y, p], [a(p), y, p], c); } };
    strip(() => -520, z => riverX(z) - HW, 0, "#8fbf6a", -520, 260, 78); strip(z => riverX(z) + HW, () => 520, 0, "#8fbf6a", -520, 260, 78);
    strip(() => -67, () => -17, .04, "#7b7f83", -67, 67, 1); strip(() => 17, () => 67, .04, "#7b7f83", -67, 67, 1);
    strip(() => -17, z => riverX(z) - HW - .5, .06, "#a5cf78", -67, 67, 40); strip(z => riverX(z) + HW + .5, () => 17, .06, "#a5cf78", -67, 67, 40); // riverside park
    for (const z of [-32, 32]) for (const s of [-1, 1]) g.box((s * 17 + riverX(z) + s * HW) / 2, .05, z, Math.abs(s * 17 - riverX(z) - s * HW) + .2, .05, 5.4, "#7b7f83");
    // embankment: walls down to the water and a low parapet
    for (const s of [-1, 1]) for (let i = 0; i < 90; i++) { const p = -120 + i * 3, q = p + 3, a = riverX(p) + s * HW, b = riverX(q) + s * HW; g.quad([a, -3, p], [b, -3, q], [b, .9, q], [a, .9, p], "#c9b896"); g.quad([a, .9, p], [b, .9, q], [b + s * .7, .9, q], [a + s * .7, .9, p], "#efe2c4"); g.quad([a + s * .7, 0, p], [b + s * .7, 0, q], [b + s * .7, .9, q], [a + s * .7, .9, p], "#d8c8a4"); }
    for (const r of [-48, -32, -16, 16, 32, 48]) for (const c of [-1, 1]) for (let x = 20; x < 66; x += 4) g.box(c * x, .05, r, 1.6, .03, .16, "#f1f1ea");
    for (const x of [-48, -32, 32, 48]) for (let z = -64; z < 66; z += 4) g.box(x, .05, z, .16, .03, 1.6, "#f1f1ea");
    for (const x of [-48, -32, 32, 48]) for (const z of [-48, -32, -16, 16, 32, 48]) for (const s of [-1, 1]) for (let k = -2; k <= 2; k++) { g.box(x + k * .55, .06, z + s * 2.3, .3, .03, .9, "#fff"); g.box(x + s * 2.3, .06, z + k * .55, .9, .03, .3, "#fff"); }
    this.add(g, this.mPaint, false);
    const w = new Geo(); for (let i = 0; i < 100; i++) { const p = -520 + i * 7.8, q = p + 7.8; w.quad([riverX(q) - HW, -1, q], [riverX(q) + HW, -1, q], [riverX(p) + HW, -1, p], [riverX(p) - HW, -1, p], "#fff"); }
    const wg = w.build(), uv: number[] = [], pos = wg.getAttribute("position"); for (let i = 0; i < pos.count; i++) uv.push(pos.getX(i) / 14, pos.getZ(i) / 14); wg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    this.river = new THREE.MeshStandardMaterial({ color: "#3d9fd0", roughness: .22, metalness: .1, normalMap: this.ripple(), normalScale: new THREE.Vector2(.5, .5), envMapIntensity: 1.6 }); const rm = new THREE.Mesh(wg, this.river); rm.receiveShadow = true; this.scene.add(rm);
    // trees and lamps as instances
    const spots: [number, number, number][] = [];
    for (let i = 0; i < 48; i++) { const [x, z] = lotPos(i); for (const [a, b] of [[-6.1, -6.1], [6.1, 6.1]]) spots.push([x + a, z + b, .75]); }
    for (let z = -64; z < 66; z += 5.5) for (const s of [-1, 1]) if (Math.abs(Math.abs(z) - 32) > 4 && Math.abs(z) > 4) spots.push([riverX(z) + s * (HW + 2.6), z, .95 + rand(z) * .35]);
    for (let i = 0; i < 420; i++) { const a = rand(i) * 6.283, q = 88 + rand(i + 700) * 210, x = Math.sin(a) * q, z = Math.cos(a) * q; if (z < 190 && Math.abs(x - riverX(z)) > 14 && Math.max(Math.abs(x), Math.abs(z)) > 74) spots.push([x, z, 1.4 + rand(i + 99) * 1.9]); }
    const trunk = new Geo(); trunk.cyl(0, 0, 0, .15, .1, .9, 5, "#6b4a32"); const top = new Geo(); top.cyl(0, .7, 0, .5, .95, .8, 7, "#fff"); top.cyl(0, 1.5, 0, .95, .3, 1, 7, "#fff");
    this.leaves = mat({}); const A = new THREE.InstancedMesh(trunk.build(), this.mPaint, spots.length), B = new THREE.InstancedMesh(top.build(), this.leaves, spots.length), o = new THREE.Object3D(), c = new THREE.Color();
    spots.forEach(([x, z, s], i) => { o.position.set(x, .1, z); o.scale.setScalar(s * 1.35); o.rotation.y = i; o.updateMatrix(); A.setMatrixAt(i, o.matrix); B.setMatrixAt(i, o.matrix); B.setColorAt(i, c.setHSL(.27 + rand(i) * .06, .42 + rand(i + 5) * .15, .36 + rand(i + 8) * .12)); }); A.castShadow = B.castShadow = true; this.scene.add(A, B);
    const lamp = new Geo(); lamp.cyl(0, 0, 0, .09, .06, 2.6, 5, "#2c3a3a"); lamp.box(0, 2.6, 0, .4, .5, .4, "#fff0bf"); const L = new THREE.InstancedMesh(lamp.build(), this.mPaint, 96); for (let i = 0; i < 48; i++) { const [x, z] = lotPos(i); for (const k of [0, 1]) { o.position.set(x + (k ? 6.2 : -6.2), .15, z + (k ? -2 : 2)); o.scale.setScalar(1); o.updateMatrix(); L.setMatrixAt(i * 2 + k, o.matrix); } } this.scene.add(L);
    const hills = new Geo(); for (let i = 0; i < 26; i++) { const a = -1.75 + i / 25 * 3.5, q = 300 + rand(i) * 120, x = Math.sin(a) * q, z = -Math.cos(a) * q; if (Math.abs(x - riverX(z)) < 60) continue; hills.cyl(x, -2, z, 60 + rand(i + 4) * 50, 6, 16 + rand(i + 2) * 30, 9, i % 2 ? "#86b96d" : "#79ad69"); } this.add(hills, this.mPaint, false);
    const north = new THREE.Group(); north.add(this.bridgeMesh("ok", -32)); this.scene.add(north);
  }
  private ripple() { const n = 128, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d")!, d = x.createImageData(n, n), H = (u: number, v: number) => { const a = u / n * 6.2832, b = v / n * 6.2832; return Math.sin(a * 3 + Math.sin(b * 2)) + Math.sin(b * 5 + Math.sin(a * 3) * 1.4) + .6 * Math.sin(a * 7 - b * 6); };
    for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const i = (v * n + u) * 4, h = H(u, v); d.data[i] = 128 + (h - H(u + 1, v)) * 190; d.data[i + 1] = 128 + (h - H(u, v + 1)) * 190; d.data[i + 2] = 255; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
  private bridgeMesh(k: City["bridge"], z: number) {
    const g = new Geo(), cx = riverX(z), stone = k === "cheap" ? "#c9b27c" : "#e6d8b8", W = 5.4, N = 42, L = 21;
    const top = (u: number) => .3 + 1.7 * Math.sin(u * Math.PI);
    for (let i = 0; i < N; i++) { const u = i / N, v = (i + 1) / N; if (k === "down" && i > 10 && i < 31) continue; const a = cx - L / 2 + u * L, b = cx - L / 2 + v * L, ya = top(u), yb = top(v), arch = (t: number) => { const q = Math.abs(((t * 3) % 1) - .5) * 2; return -2.6 + Math.sqrt(Math.max(0, 1 - q * q)) * (top(t) + 1.7); };
      g.quad([a, ya, z + W / 2], [b, yb, z + W / 2], [b, yb, z - W / 2], [a, ya, z - W / 2], "#8b8d8c");
      for (const s of [1, -1]) { const Z = z + s * W / 2; g.quad([a, Math.min(ya - .4, arch(u)), Z], [b, Math.min(yb - .4, arch(v)), Z], [b, yb + .7, Z], [a, ya + .7, Z], stone); g.quad([a, ya + .7, Z], [b, yb + .7, Z], [b, yb + .7, Z - s * .35], [a, ya + .7, Z - s * .35], "#f4ead0"); g.quad([a, ya, Z - s * .35], [b, yb, Z - s * .35], [b, yb + .7, Z - s * .35], [a, ya + .7, Z - s * .35], stone); }
      g.quad([a, arch(u), z - W / 2], [b, arch(v), z - W / 2], [b, arch(v), z + W / 2], [a, arch(u), z + W / 2], "#b9a985"); }
    if (k === "cheap") for (let i = 0; i < 9; i++) g.box(cx - 8 + i * 2, top((i * 2 + 2.5) / L) - .2, z + W / 2 + .06, .12, .8, .08, "#5a4630");
    if (k === "down") { for (let i = 0; i < 16; i++) g.frus(cx + (rand(i) - .5) * 10, -1.6, z + (rand(i + 20) - .5) * 8, 1 + rand(i + 3) * 2, 1 + rand(i + 5) * 1.5, 1 + rand(i + 7) * 1.2, .8, .8, i % 3 ? "#cdb77f" : "#8b8d8c", undefined, rand(i) - .5, rand(i + 1) - .5); for (const s of [-1, 1]) for (const q of [-1.6, 1.6]) { g.box(cx + s * 11.5, .2, z + q, .2, 1.2, 2.4, "#f08a24"); g.box(cx + s * 11.6, .7, z + q, .2, .3, 2.4, "#fff"); } }
    const m = new THREE.Mesh(g.build(), this.mPaint); m.castShadow = m.receiveShadow = true; return m;
  }
  private arcade() {
    const S = 8.2, sh = new THREE.Shape(); sh.moveTo(0, -3); sh.lineTo(1.1, -3); sh.lineTo(1.1, 2.6); sh.absarc(S / 2, 2.6, S / 2 - 1.1, Math.PI, 0, true); sh.lineTo(S - 1.1, -3); sh.lineTo(S, -3); sh.lineTo(S, 7); sh.lineTo(0, 7); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 3.4, bevelEnabled: false, curveSegments: 8 }), N = 40, m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: "#a94a35", roughness: .9 }), N), o = new THREE.Object3D(); for (let i = 0; i < N; i++) { o.position.set(-N * S / 2 + i * S, 0, -1.7); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.castShadow = m.receiveShadow = true; this.scene.add(m);
    const t = new Geo(), W = N * S; t.box(0, 7, 0, W, .3, 4, "#ecd7ae"); for (const s of [-1, 1]) { t.box(0, 7.3, s * 1.85, W, .5, .25, "#ecd7ae"); t.box(0, 7.32, s * .55, W, .1, .12, "#55585c"); } this.add(t, this.mPaint);
  }
  private movers() {
    const T = this.train = new THREE.Group(); for (let i = 0; i < 5; i++) { const g = new Geo(), f = g.box(0, 7.7, 0, 7.2, 2.3, 2.2, "#d8322c", "#a8221f"); g.win(f, 1, 1.3, "#ffe9a8", { w: .62, h: .42 }); g.box(0, 7.4, 0, 7, .35, 1.9, "#26282c"); g.box(0, 8.1, 0, 7.24, .16, 2.24, "#fff3da"); const m = new THREE.Mesh(g.build(), this.mPaint); m.position.x = -i * 7.6; T.add(m); } this.scene.add(T);
    const cg = new Geo(); cg.box(0, .15, 0, 1.1, .55, 2.3, "#fff"); cg.frus(0, .7, -.1, 1, 1.4, .5, .8, .9, "#cfe3ee", "#fff"); this.cars = new THREE.InstancedMesh(cg.build(), mat({ roughness: .5 }), 46); const c = new THREE.Color(); ["#e8503a", "#f2b632", "#3d7fc4", "#fff", "#2f9e78", "#30363d"].forEach((h, k) => { for (let i = k; i < 46; i += 6) this.cars.setColorAt(i, c.set(h)); }); this.cars.frustumCulled = false; this.scene.add(this.cars);
    for (let i = 0; i < 5; i++) { const g = new Geo(); g.frus(0, -1, 0, 1.4, 3.6, .8, 1.9, 4.6, "#fff", "#c98a52"); g.box(0, -.2, -.6, 1.1, .9, 1.5, i % 2 ? "#e8503a" : "#2f66b5"); const m = new THREE.Group(); m.add(new THREE.Mesh(g.build(), this.mPaint)); this.boats.push(m); this.scene.add(m); }
    const cm = new THREE.MeshStandardMaterial({ color: "#fff", roughness: 1, transparent: true, opacity: .9 }), sp = new THREE.IcosahedronGeometry(1, 2); for (let i = 0; i < 7; i++) { const g = new THREE.Group(); for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(sp, cm); m.position.set((k - 2) * 7, rand(i * 7 + k) * 3, rand(i + k * 3) * 6); m.scale.set(8 - Math.abs(k - 2) * 1.5, 4 - Math.abs(k - 2) * .7, 6); g.add(m); } g.position.set(-260 + i * 85, 78 + rand(i) * 22, -170 - rand(i + 4) * 130); this.clouds.push(g); this.scene.add(g); }
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: "#8a9a4a", transparent: true, opacity: .55, roughness: 1, depthWrite: false }), 40); this.smoke.frustumCulled = false; this.smoke.count = 0; this.scene.add(this.smoke);
    const pg = new Geo(); pg.cyl(0, 0, 0, .3, .22, 1, 6, "#fff"); pg.cyl(0, 1, 0, .22, .18, .4, 6, "#e9b78f"); this.crowd = new THREE.InstancedMesh(pg.build(), mat({}), 260); for (let i = 0; i < 260; i++) this.crowd.setColorAt(i, c.setHSL(rand(i), .55, .52)); this.crowd.count = 0; this.crowd.frustumCulled = false;
    const sg = new Geo(); sg.box(0, 1, 0, .07, 1.3, .07, "#8a6a42"); sg.box(0, 2.1, 0, 1.3, .85, .08, "#fff7e0"); sg.box(0, 2.45, .06, .9, .14, .02, "#c4302b"); sg.box(0, 2.2, .06, .9, .14, .02, "#c4302b"); this.signs = new THREE.InstancedMesh(sg.build(), this.mPaint, 87); this.signs.count = 0; this.signs.frustumCulled = false;
    const bg = new Geo(); bg.frus(0, 0, 0, 1.1, 1.1, .9, .5, .5, "#30343a"); bg.frus(.7, 0, .5, .9, .8, .7, .4, .4, "#3d5a40"); bg.box(-.6, 0, .7, .8, .6, .7, "#c89b62"); this.bins = new THREE.InstancedMesh(bg.build(), this.mPaint, 192); const o = new THREE.Object3D(); for (let i = 0; i < 192; i++) { const [x, z] = lotPos(i % 48); o.position.set(x + (rand(i) - .5) * 11, .2, z + 6.3); o.rotation.y = i; o.scale.setScalar(.8 + rand(i + 3) * .9); o.updateMatrix(); this.bins.setMatrixAt(i, o.matrix); } this.bins.visible = false; this.scene.add(this.crowd, this.signs, this.bins);
  }

  /* ---------- reflect the game ---------- */
  sync(s: State) {
    let dirty = false;
    const wearOf = (d: DistrictId) => { const c = s.districts[d].cond; return c < 22 ? .42 : c < 34 ? .26 : c < 44 ? .12 : 0; };
    s.city.lots.forEach((l, i) => {
      const w = wearOf(l.district), what = `${l.kind}${+l.styled}${+!!l.billboard}`, key = what + w, v = this.lots[i]; if (v?.key === key) return; dirty = true;
      const [x, z] = lotPos(i), P = buildLot(l, x, z, w), g = new THREE.Group(); for (const [q, m] of [[P.m, this.mPaint], [P.g, this.mGlass], [P.e, this.mGlow]] as const) if (!q.empty) { const mesh = new THREE.Mesh(q.build(), m); mesh.castShadow = m !== this.mGlow; mesh.receiveShadow = true; g.add(mesh); }
      g.position.set(x, .05, z); this.scene.add(g);
      const only = !v || this.first || v.key.startsWith(what) || this.still;
      if (v?.old) this.free(v.old); if (v && only) this.free(v.group);
      this.lots[i] = { key, group: g, t: only ? 1 : 0, old: only ? undefined : v?.group }; if (!only) { g.scale.y = .001; g.visible = false; this.puff(x, z); }
    });
    if (this.bridgeKey !== s.city.bridge) { if (this.bridgeKey) this.puff(riverX(32), 32); this.bridgeKey = s.city.bridge; this.bridge.children.forEach(c => (c as THREE.Mesh).geometry.dispose()); this.bridge.clear(); this.bridge.add(this.bridgeMesh(s.city.bridge, 32)); dirty = true; }
    this.riverTo.set(s.city.river === "sludge" ? "#7fd13b" : "#3d9fd0"); this.bins.visible = s.city.strike;
    this.smokeAt = s.city.lots.filter(l => l.kind === "incinerator").map(l => lotPos(l.id)); this.smoke.count = this.smokeAt.length ? 40 : 0;
    const smog = this.smokeAt.length > 0; (this.scene.background as THREE.Color).set(smog ? "#cfd6b4" : "#bfe4f2"); (this.scene.fog as THREE.Fog).color.set(smog ? "#cfd6b4" : "#bfe4f2"); (this.scene.fog as THREE.Fog).near = smog ? 230 : 330; this.sun.intensity = smog ? 2.4 : 3.1;
    const m = (s.month - 1) % 12; this.leaves.color.set(m >= 8 && m <= 10 ? "#ffb25e" : m <= 1 || m === 11 ? "#dfeaf0" : m <= 3 ? "#ffe3ee" : "#ffffff");
    // unhappy districts protest in the riverside park, where you can see them
    this.crowdP = []; const o = new THREE.Object3D(); let n = 0, k = 0;
    for (const d of DIDS) { const t = s.districts[d].trust; if (t >= 36) continue; const N = Math.min(60, Math.round((38 - t) * 2.2)), [cx, cz] = CENTER[d]; for (let i = 0; i < N && n < 260; i++) { const z = cz + (rand(n * 3 + 1) - .5) * 25, x = riverX(z) + Math.sign(cx) * (HW + 3.4 + rand(n * 5 + 2) * 4); this.crowdP.push(x, z); o.position.set(x, .1, z); o.rotation.y = 0; o.updateMatrix(); this.crowd.setMatrixAt(n, o.matrix); if (n % 3 === 0) { this.signs.setMatrixAt(k++, o.matrix); } n++; } }
    this.crowdN = n; this.crowd.count = n; this.signs.count = k; this.crowd.instanceMatrix.needsUpdate = this.signs.instanceMatrix.needsUpdate = true; if (this.crowd.instanceColor) this.crowd.instanceColor.needsUpdate = true;
    if (dirty) this.r.shadowMap.needsUpdate = true; this.first = false;
  }
  private free(g: THREE.Group) { this.scene.remove(g); g.children.forEach(c => (c as THREE.Mesh).geometry.dispose()); }
  private puff(x: number, z: number) { if (this.still) return; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: "#d9cbb0", transparent: true, roughness: 1 })); const a = i / 9 * 6.283; m.position.set(x + Math.sin(a) * 5, 1, z + Math.cos(a) * 5); m.userData = { a }; this.scene.add(m); this.dust.push({ m, t: 0 }); } }
  party() { if (this.still) return; if (this.confetti) this.scene.remove(this.confetti.m); const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, .7), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 420), c = new THREE.Color(); for (let i = 0; i < 420; i++) m.setColorAt(i, c.set(["#ffd23f", "#e8503a", "#2f9e78", "#3d7fc4", "#ff7fb0"][i % 5])); m.frustumCulled = false; this.scene.add(m); this.confetti = { m, t: 0 }; }

  /* ---------- camera ---------- */
  /** Parts of the canvas hidden behind panels, so the action is framed in what is left. */
  setInset(b: number, l: number) { if (b === this.inset.b && l === this.inset.l) return; this.inset = { b, l }; this.view(); }
  private view() { const { b, l } = this.inset, { w, h } = this; this.cam.aspect = w / h; this.cam.setViewOffset(w, h, -l / 2, (b - 40) / 2, w, h); this.cam.updateProjectionMatrix(); }
  private resize() { this.w = this.el.clientWidth || 1; this.h = this.el.clientHeight || 1; this.r.setSize(this.w, this.h, false); this.view(); this.r.render(this.scene, this.cam); }
  private wide() { const vw = this.w - this.inset.l, vh = this.h - this.inset.b; return Math.min(400, Math.max(235, 235 * 1.25 / Math.max(.4, vw / vh), 235 * Math.min(1.5, this.h / vh) * .8)); }
  home(now = false) { this.marker.visible = false; this.go(0, 2, this.wide(), now); }
  focus(d?: DistrictId, lot?: number) {
    if (lot !== undefined) { const [x, z] = lotPos(lot); this.marker.position.set(x, .5, z); this.marker.visible = true; this.go(x * .92, z, this.wide() * .5); }
    else if (d) { const [x, z] = CENTER[d]; this.marker.visible = false; this.go(x * .85, z, this.wide() * .58); } else this.home();
  }
  focusBridge() { this.marker.visible = false; this.go(riverX(32), 32, this.wide() * .42); }
  private go(x: number, z: number, dist: number, now = false) { this.from.copy(this.ctl?.target ?? this.to); this.dist = this.cam.position.distanceTo(this.from) || dist; this.to.set(x, 4, z); this.distTo = dist; this.fly = 0; if (now || this.still) { this.fly = 1; const v = new THREE.Vector3(.42, .72, .9).normalize().multiplyScalar(dist); this.ctl.target.copy(this.to); this.cam.position.copy(this.to).add(v); this.ctl.update(); } }

  private tick = (now: number) => {
    if (this.dead) return; this.raf = requestAnimationFrame(this.tick); const dt = Math.min(.05, (now - this.last) / 1000 || 0); this.last = now; if (document.hidden) return; const t = this.clock += this.still ? 0 : dt;
    if (this.fly < 1) { this.fly = Math.min(1, this.fly + dt / 1.1); const k = this.fly * this.fly * (3 - 2 * this.fly), dir = this.cam.position.clone().sub(this.ctl.target).normalize(); this.ctl.target.lerpVectors(this.from, this.to, k); this.cam.position.copy(this.ctl.target).addScaledVector(dir, this.dist + (this.distTo - this.dist) * k); }
    this.ctl.target.x = THREE.MathUtils.clamp(this.ctl.target.x, -70, 70); this.ctl.target.z = THREE.MathUtils.clamp(this.ctl.target.z, -70, 70); this.ctl.update();
    let moving = false;
    for (const v of this.lots) if (v && v.t < 1) { moving = true; v.t = Math.min(1, v.t + dt / 1.3); if (v.old) { const k = Math.max(0, 1 - v.t * 2.6); v.old.scale.y = Math.max(.001, k); if (!k) { this.free(v.old); v.old = undefined; } } if (!v.old) { v.group.visible = true; v.group.scale.y = Math.max(.001, ease(Math.max(0, (v.t - .38) / .62))); } }
    if (moving) this.r.shadowMap.needsUpdate = true;
    if (this.marker.visible) { const k = 1 + Math.sin(t * 4) * .04; this.marker.scale.set(k, k, 1); }
    this.river.normalMap!.offset.y = -t * .05; this.river.color.lerp(this.riverTo, .03);
    this.train.position.x = ((t * 17) % 380) - 170;
    this.boats.forEach((b, i) => { const z = 125 - ((t * (3 + i * .5) + i * 52) % 250); b.position.set(riverX(z) + (i % 2 ? 2.6 : -2.6), .1 + Math.sin(t * 2 + i) * .08, z); b.rotation.y = Math.PI + Math.atan2(riverX(z - 1) - riverX(z), -1); });
    this.clouds.forEach((c, i) => { c.position.x += dt * (1 + i * .15); if (c.position.x > 320) c.position.x = -320; });
    const o = new THREE.Object3D(), RZ = [-48, -32, -16, 16, 32, 48], RX = [-48, -32, 32, 48];
    for (let i = 0; i < 46; i++) { const f = i % 2 ? 1 : -1, sp = 5 + rand(i) * 5; o.scale.setScalar(1); if (i % 3) { const x = RX[i % 4], z = (((t * sp + rand(i + 9) * 132) % 132) - 66) * f; o.position.set(x - f * .95, .06, z); o.rotation.set(0, f > 0 ? 0 : Math.PI, 0); } else { const z = RZ[(i / 3) % 6 | 0], side = i % 4 < 2 ? -1 : 1, x = side * (20 + ((t * sp + rand(i + 9) * 46) % 46)); o.position.set(x, .06, z + side * .95); o.rotation.set(0, side * Math.PI / 2, 0); } o.updateMatrix(); this.cars.setMatrixAt(i, o.matrix); } this.cars.instanceMatrix.needsUpdate = true;
    if (this.smoke.count) { for (let i = 0; i < 40; i++) { const [x, z] = this.smokeAt[i % this.smokeAt.length], a = ((t * .11 + i / 40) % 1), big = i % 2; o.position.set(x + (big ? 3.6 : -.4) + a * a * 34, (big ? 17.5 : 14.5) + a * 26, z - (big ? 3.2 : 4) - a * 6 + Math.sin(i) * a * 5); o.rotation.set(0, i, 0); o.scale.setScalar((.8 + a * 6) * (1 - a * a * a)); o.updateMatrix(); this.smoke.setMatrixAt(i, o.matrix); } this.smoke.instanceMatrix.needsUpdate = true; }
    if (this.crowdN) { o.rotation.set(0, 0, 0); o.scale.setScalar(1); let k = 0; for (let i = 0; i < this.crowdN; i++) { o.position.set(this.crowdP[i * 2], .1 + Math.abs(Math.sin(t * 5 + i * 1.7)) * .45, this.crowdP[i * 2 + 1]); o.updateMatrix(); this.crowd.setMatrixAt(i, o.matrix); if (i % 3 === 0) this.signs.setMatrixAt(k++, o.matrix); } this.crowd.instanceMatrix.needsUpdate = this.signs.instanceMatrix.needsUpdate = true; }
    this.dust = this.dust.filter(d => { d.t += dt / 1.2; const a = d.m.userData.a as number; d.m.position.x += Math.sin(a) * dt * 5; d.m.position.z += Math.cos(a) * dt * 5; d.m.position.y += dt * 2; d.m.scale.setScalar(1 + d.t * 3.4); (d.m.material as THREE.Material).opacity = Math.max(0, .85 * (1 - d.t)); if (d.t >= 1) { this.scene.remove(d.m); d.m.geometry.dispose(); (d.m.material as THREE.Material).dispose(); return false; } return true; });
    if (this.confetti) { const c = this.confetti; c.t += dt; for (let i = 0; i < 420; i++) { const y = 95 - ((c.t * (9 + rand(i) * 8) + rand(i + 1) * 40)); o.position.set((rand(i + 2) - .5) * 170 + Math.sin(c.t * 2 + i) * 2, y, (rand(i + 3) - .5) * 150); o.rotation.set(c.t * 3 + i, i, c.t * 2); o.scale.setScalar(y > 0 ? 1 : 0); o.updateMatrix(); c.m.setMatrixAt(i, o.matrix); } c.m.instanceMatrix.needsUpdate = true; if (c.t > 15) { this.scene.remove(c.m); this.confetti = undefined; } }
    this.r.render(this.scene, this.cam);
    if (this.onLabels) { const v = new THREE.Vector3(), out = {} as Record<DistrictId, { x: number; y: number }>; for (const d of DIDS) { const [x, z] = CENTER[d]; v.set(x, LABEL_Y[d], z).project(this.cam); out[d] = { x: (v.x + 1) / 2 * this.w, y: Math.max(98, (1 - v.y) / 2 * this.h) }; } this.onLabels(out); }
  };
}
export type { V3 };
