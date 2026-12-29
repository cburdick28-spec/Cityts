import type { Lot } from "../game/types";
import { Geo } from "./geo";

/** Three surfaces per block: painted, glass, and things that glow. */
export interface Parts { m: Geo; g: Geo; e: Geo }
const WIN = "#35506b";
const rng = (seed: number) => () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
type R = () => number;
const pick = <T,>(r: R, a: T[]) => a[Math.floor(r() * a.length)];

function concrete({ m }: Parts) {
  const f = m.box(0, .2, 0, 9, 8.4, 9, "#a5a7a5", "#8f918f"); m.win(f, 7, 1.3, "#4b545c", { w: .45, h: .42 });
  m.box(0, 8.6, 0, 9.3, .35, 9.3, "#989a98"); m.box(2, 8.9, -2, 2, .9, 2, "#8a8c8a");
}
function gable({ m }: Parts, r: R) {
  const walls = ["#e8604c", "#f2b632", "#f3efe2", "#5fa37a", "#ef8a45", "#d9566f", "#6fa8c9", "#f0d9a8"], roofs = ["#a63d2f", "#b5482f", "#4c5b6e", "#8f3527"];
  for (const s of [1, -1]) { let x = -5.2; while (x < 4.2) {
    const w = 2 + r() * .7, h = 3 + r() * 2.8, d = 4.3, z = s * 2.9, c = pick(r, walls), cx = x + w / 2;
    const f = m.box(cx, .2, z, w, h, d, c); m.win(f, Math.round(h / 1.25), .95, WIN, { w: .5, h: .58, sides: [s > 0 ? 0 : 2], frame: "#fffaf0" });
    m.gable(cx, .2 + h, z, w, d, 2 + r() * 1.1, pick(r, roofs), c, .14);
    m.box(cx + (r() - .5) * .5, .2, z + s * 2.2, .55, 1.05, .12, pick(r, ["#5b3527", "#274b3c", "#7a2331"]));
    if (r() < .7) m.box(cx + w * .25, h + 1.2, z - s, .4, 2, .4, "#8c4a38"); x += w + .06;
  } }
  m.tree(5.2, 0, .8); m.tree(-5.4, 0, .7);
}
function mansard({ m, e }: Parts, r: R) {
  const wall = pick(r, ["#f1e3c4", "#eedcb6", "#f4e9d2"]), roof = pick(r, ["#5a6b80", "#4d5d72"]), h = 6.4;
  m.box(0, .2, 0, 10.4, 1.7, 10.4, "#d9c49a"); const f = m.box(0, 1.9, 0, 10.2, h, 10.2, wall);
  m.win(f, 5, 1.25, WIN, { w: .42, h: .66, frame: "#fffaf0" });
  for (const y of [3.2, 5.8, 7.1]) m.box(0, y, 0, 10.6, .12, 10.6, y === 5.8 ? "#2c3038" : "#e2cfa6");
  m.box(0, 8.2, 0, 10.9, .3, 10.9, "#e6d5ae"); const t = m.frus(0, 8.5, 0, 10.2, 10.2, 2.7, 7.6, 7.6, roof, "#6f8094");
  m.win(t, 1, 1.7, WIN, { w: .4, h: .5, frame: "#f4e9d2" });
  for (const [x, z] of [[-3, -2.5], [3, 2.5], [-2.5, 3], [2.6, -3]]) m.box(x, 11.2, z, 1.1, 1.1, .5, "#c4714d");
  const aw = pick(r, ["#c33a3a", "#2f7a62", "#e09a2d"]);
  for (let i = -4; i <= 4; i += 2) for (const s of [1, -1]) { e.box(i, .5, s * 5.22, 1.3, 1, .05, "#ffdf9a"); m.frus(i, 1.35, s * 5.5, 1.6, .9, .4, 1.6, .2, aw, aw, 0, -s * .3); }
}
function courtyard({ m }: Parts, r: R) {
  const b = pick(r, ["#b8573c", "#c26a45", "#a84d3a"]), h = 5.4;
  for (const [x, z, w, d] of [[0, 4.2, 11, 2.6], [0, -4.2, 11, 2.6], [4.2, 0, 2.6, 5.8], [-4.2, 0, 2.6, 5.8]]) {
    const f = m.box(x, .2, z, w, h, d, b, "#8d6a58"); m.win(f, 4, 1.2, WIN, { w: .48, h: .52, frame: "#f3e4cb" }); m.box(x, h + .2, z, w + .25, .3, d + .25, "#e9d6b4");
  }
  m.box(0, .2, 4.2, 1.6, 2.2, 2.75, "#4a2d25"); m.box(0, .2, 0, 5.8, .1, 5.8, "#6db35a"); m.cyl(.5, .3, .2, 1.1, 1.1, .06, 12, "#5cb3d6");
  m.tree(-1.8, -1.6, .9); m.tree(1.9, 1.8, .8, "#6fae4c"); m.tree(-1.7, 1.7, .75, "#e79ab0"); m.tree(2, -1.8, .85);
}
function stepped({ m, e }: Parts, r: R, id: number) {
  const brick = id % 2 === 0, a = brick ? pick(r, ["#b0563a", "#9d4c38"]) : pick(r, ["#d8d2c4", "#c9cdd0"]), trim = brick ? "#ecd3a4" : "#f6f2e8";
  let y = .2, w = 9.8; const tiers = 4 + Math.floor(r() * 2);
  for (let i = 0; i < tiers; i++) { const h = (i === 0 ? 7 : 6.2 - i * .7) + r() * 2, f = m.box(0, y, 0, w, h, w, a); m.win(f, Math.round(h / 1.15), 1.05, WIN, { w: .42, h: .62 }); y += h; m.box(0, y - .1, 0, w + .3, .4, w + .3, trim); y += .3; w *= .74; }
  m.frus(0, y, 0, w, w, 3, .5, .5, "#4fa08a"); m.cyl(0, y + 3, 0, .12, .04, 3.4, 5, "#e8c45a"); e.box(0, y + 6.3, 0, .35, .35, .35, "#ff6a5a");
}
function glass({ m, g, e }: Parts, r: R, id: number) {
  const tint = pick(r, ["#4fa9d6", "#3c8fc4", "#4fc0b0", "#6fb7e6"]), v = id % 4, n = 17 + Math.floor(r() * 13), fh = 1.15;
  m.box(0, .2, 0, 10, .5, 10, "#d9dde0"); let y = .7;
  for (let i = 0; i < n; i++) {
    const t = i / n; let w = 7.6, d = 7.6;
    if (v === 1) { w = d = 8.4 - t * 4; } if (v === 2) { const s = 7.8 * (1 - .22 * Math.sin(t * Math.PI)); w = d = s; } if (v === 3) { w = 5.6 + (i % 9 < 5 ? 2.4 : 0); d = 7.4; }
    const rot = v === 2 ? t * 1.3 : 0; g.rot = m.rot = rot;
    const f = g.box(0, y, 0, w, fh - .12, d, tint); void f; m.box(0, y + fh - .12, 0, w + .16, .12, d + .16, "#eaf3f7");
    y += fh;
  }
  g.rot = m.rot = 0; m.box(0, y, 0, 3, 1, 3, "#c9d4da"); m.cyl(1, y + 1, 0, .1, .04, 3, 5, "#eef"); e.box(1, y + 4, 0, .3, .3, .3, "#ff6a5a");
}
function greenRoof({ m }: Parts, r: R) {
  const wall = pick(r, ["#efe6d2", "#e3c9a0", "#dfe6e0"]);
  const plant = (x: number, y: number, z: number, w: number, d: number) => {
    m.box(x, y, z, w, .3, d, "#6cb052"); for (let i = 0; i < w * d * .55; i++) { const a = x + (r() - .5) * (w - .6), b = z + (r() - .5) * (d - .6), k = r(); if (k < .5) m.cyl(a, y + .3, b, .32, .1, .5, 6, "#4a8f3f"); else m.box(a, y + .3, b, .22, .3, .22, k < .75 ? "#f48fb1" : "#ffd84d"); }
    m.tree(x + w * .25, z - d * .2, .7, "#559b47", y + .2);
  };
  const a = m.box(-1.5, .2, 0, 7.4, 4.6, 10, wall); m.win(a, 4, 1.3, WIN, { w: .6, h: .5, frame: "#a9764a" }); plant(-1.5, 4.8, 0, 7.6, 10.2);
  const b = m.box(1.8, .2, -2, 6, 8, 5.6, wall); m.win(b, 7, 1.3, WIN, { w: .6, h: .5, frame: "#a9764a" }); plant(1.8, 8.2, -2, 6.2, 5.8);
  m.box(3.8, .2, 3, 3, .12, 4.5, "#6cb052"); m.tree(3.8, 3.6, 1.1);
}
function cathedral({ m, e }: Parts, lot: Lot) {
  const s = "#ece3cf", cu = "#5bb59a";
  m.box(0, .2, 0, 11.6, .4, 11.6, "#d8cfbb");
  const f = m.box(0, .6, -1, 4.4, 8, 9.6, s); m.win(f, 1, 1.5, "#5a4f9c", { w: .4, h: .72, sides: [1, 3] }); m.gable(0, 8.6, -1, 4.4, 9.6, 3.2, "#5f7285", s, .2);
  const t = m.box(0, .6, -1.6, 10, 6.4, 3, s); m.win(t, 1, 1.5, "#5a4f9c", { w: .4, h: .7, sides: [0, 2] }); m.box(0, 7, -1.6, 10.2, .6, 3.2, "#5f7285");
  for (const x of [-3.3, 3.3]) {
    const q = m.box(x, .6, 4, 2.7, 11, 2.7, s); m.win(q, 3, 1.4, "#4a5570", { w: .38, h: .7 }); m.box(x, 11.6, 4, 3, .4, 3, "#d8cfbb"); m.frus(x, 12, 4, 2.5, 2.5, 7.5, .06, .06, cu);
    for (const a of [-1.2, 1.2]) for (const b of [-1.2, 1.2]) m.frus(x + a, 12, 4 + b, .5, .5, 1.8, .04, .04, cu);
    for (let z = -4.6; z < 3; z += 2.4) { const o = Math.sign(x); m.box(o * 4.6, .6, z, .6, 5, .7, s); m.frus(o * 4.6, 5.6, z, .6, .7, .9, .05, .05, cu); m.quad([o * 4.6, 5.2, z + .2], [o * 2.2, 7.6, z + .2], [o * 2.2, 8.1, z + .2], [o * 4.6, 5.8, z + .2], s); m.quad([o * 2.2, 7.6, z + .19], [o * 4.6, 5.2, z + .19], [o * 4.6, 5.8, z + .19], [o * 2.2, 8.1, z + .19], s); }
  }
  m.box(0, .6, 3.9, 4, 9.4, 1.6, s); m.box(0, .6, 4.75, 1.5, 2.8, .1, "#5b3527"); m.rot = 0;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, b = a + .5; e.tri([0, 6.7, 4.76], [Math.cos(a) * 1.35, 6.7 + Math.sin(a) * 1.35, 4.76], [Math.cos(b) * 1.35, 6.7 + Math.sin(b) * 1.35, 4.76], i % 2 ? "#e85d75" : "#4f7fe0"); }
  m.box(0, 11, -1.6, 1.8, 2, 1.8, s); m.frus(0, 13, -1.6, 1.7, 1.7, 8.5, .05, .05, cu);
  if (lot.billboard) { m.box(0, 9.6, 5.8, 9.4, 5, .4, "#3a1440"); e.box(0, 10, 6.05, 8.8, 4.2, .06, "#ff3f9a"); e.box(-1, 11, 6.12, 1.6, 2.4, .06, "#ffe14d"); e.box(1.1, 11, 6.12, 1.6, 2.4, .06, "#ffe14d"); m.box(-3.6, .6, 5.8, .3, 9, .3, "#444"); m.box(3.6, .6, 5.8, .3, 9, .3, "#444"); }
}
function decon({ m, g }: Parts, r: R, id: number) {
  const gold = pick(r, ["#e3ac35", "#d99a2b", "#efc04f"]), big = id === 22, k = big ? 1.75 : .8 + r() * .35;
  m.box(0, .2, 0, 10.6, .4, 10.6, "#e9e2d3");
  const a = m.frus(-1.6, .6, .6, 5, 5.6, 11 * k, 3, 2.6, gold, "#fbe08a", -1.6 * (r() < .5 ? 1 : -1), 1.4); m.win(a, 7, 1.5, "#503a12", { w: .7, h: .16 });
  g.frus(2, .6, -1.2, 4.4, 6, 8.5 * k, 5.4, 2, "#63c6d9", "#9fe3ee", 1.2, -1.6); m.frus(1.4, .6, 3, 5.6, 2.6, 4.6 * k, 2.2, 3.4, pick(r, ["#e8503a", "#f4f0e6", "#7a4fc0"]), "#fff", -1, .6);
  m.frus(-3.6, .6, -3.4, 2.6, 2.6, 7 * k, .3, .3, "#c9ced2", "#fff", 2, 1);
}
/* ---- things your deals leave behind ---- */
function luxury({ m, g, e }: Parts, lean: boolean) {
  const n = 26, k = lean ? .17 : 0; m.box(0, .2, 0, 10.6, .6, 10.6, "#f7f3ea");
  for (let i = 0; i < n; i++) { const x = i * k * 1.25, y = .8 + i * 1.25; g.box(x, y, 0, 5.6, 1, 5.6, "#ffe9b8"); m.box(x, y + 1, 0, 6.8, .25, 6.8, i % 5 ? "#ffffff" : "#e3ac35"); }
  const X = n * k * 1.25, Y = .8 + n * 1.25; m.frus(X, Y, 0, 5.6, 5.6, 3, 1, 1, "#e3ac35"); e.box(X, Y + 3, 0, .6, .6, .6, "#fff1b0"); m.cyl(4, .8, 4, 1, 1, .15, 10, "#5cb3d6");
}
function casino({ m, e }: Parts, xl: boolean) {
  const tier = (y: number, w: number) => { const f = m.box(0, y, 0, w, 4.4, w, "#c2185b", "#7d1040"); m.win(f, 1, 1.6, "#ffd84d", { w: .5, h: .6 }); for (let i = 0; i < 10; i++) for (const s of [1, -1]) { e.box(-w / 2 + .5 + i * (w - 1) / 9, y + 4.3, s * w / 2, .32, .32, .32, i % 2 ? "#fff3a0" : "#ff5fa8"); e.box(s * w / 2, y + 4.3, -w / 2 + .5 + i * (w - 1) / 9, .32, .32, .32, i % 2 ? "#fff3a0" : "#ff5fa8"); } };
  tier(.2, 11); tier(4.9, 8); if (xl) { tier(9.6, 9.6); tier(14.3, 6.4); }
  const y = xl ? 18.8 : 9.4; m.cyl(0, y, 0, 3.2, 2.8, 1.2, 12, "#f0c040"); m.cyl(0, y + 1.2, 0, 2.8, .3, 2.4, 12, "#ffd84d"); m.box(4.4, .2, 4.4, .6, y + 7, .6, "#5a0f35");
  // the Lucky Kidney itself
  for (const [dx, dy, s] of [[-1.1, 1.4, 1.5], [-1.5, 0, 1.4], [-.6, -1.3, 1.5], [.7, -1.5, 1.2], [.6, 1.5, 1.1]]) e.box(4.4 + dx, y + 6 + dy, 4.75, s, s, .3, "#ff4f9e");
  if (xl) for (const x of [-4, 4]) e.frus(x, y - 4, -3, .6, .6, 26, 4, 4, "#fff6c9", "#fff6c9", x * 2, -6);
}
function parking({ m }: Parts) { const cars = ["#d9483b", "#3d7fc4", "#f0c040", "#eee"]; for (let i = 0; i < 6; i++) { m.box(0, .2 + i * 1.7, 0, 10.6, .4, 10.6, "#9a9c98"); for (const x of [-5, 5]) for (const z of [-5, 0, 5]) m.box(x, .6 + i * 1.7, z, .5, 1.3, .5, "#7e807c"); for (let k = 0; k < 4; k++) m.box(-3.6 + k * 2.4, .6 + i * 1.7, 4.2, 1.1, .7, 2, cars[(i + k) % 4]); } m.box(0, 10.4, 5.3, 3, 2.4, .3, "#2563b8"); m.box(-.5, 10.8, 5.5, .4, 1.6, .1, "#fff"); m.box(.1, 12, 5.5, .9, .4, .1, "#fff"); m.box(.1, 11.3, 5.5, .9, .35, .1, "#fff"); m.box(.5, 11.3, 5.5, .35, 1.1, .1, "#fff"); }
function incinerator({ m, e }: Parts) { m.box(0, .2, 0, 10.6, .3, 10.6, "#5d594f"); const f = m.box(-1, .5, 1, 7.6, 6, 7, "#6c7a5a"); m.win(f, 2, 2, "#b9d93f", { w: .5, h: .3 }); m.frus(-1, 6.5, 1, 7.6, 7, 2, 4, 5, "#515c44"); for (const [x, z, h] of [[3.6, -3.2, 17], [-.4, -4, 14]]) for (let i = 0; i < 6; i++) m.cyl(x, .5 + i * h / 6, z, 1.35 - i * .1, 1.25 - i * .1, h / 6, 10, i % 2 ? "#e9e4d8" : "#d2402f", "#222"); for (let i = 0; i < 6; i++) { m.cyl(3.6, .5 + (i % 2) * 1.1, .4 + Math.floor(i / 2) * 1.5, .55, .55, 1.05, 8, "#d9c22e"); } e.box(-1, 1.4, 4.55, 2.6, 2, .1, "#ff8a2a"); }
function stadium({ m, e }: Parts, dead: boolean) {
  const S = 20; for (let i = 0; i < S; i++) { const a = i / S * Math.PI * 2, b = (i + 1) / S * Math.PI * 2, P = (t: number, q: number, y: number): [number, number, number] => [Math.sin(t) * q, y, Math.cos(t) * q * .92];
    m.quad(P(a, 5.9, .2), P(b, 5.9, .2), P(b, 6.3, 5), P(a, 6.3, 5), i % 2 ? "#f4f0e6" : dead ? "#8b8578" : "#d2402f"); m.quad(P(b, 3.7, .6), P(a, 3.7, .6), P(a, 6.3, 5), P(b, 6.3, 5), dead ? "#77736a" : i % 3 ? "#2f66b5" : "#f0c040"); m.quad(P(a, 6.3, 5), P(b, 6.3, 5), P(b, 4.8, 5.7), P(a, 4.8, 5.7), "#fdfdfb"); m.quad(P(b, 6.3, 4.9), P(a, 6.3, 4.9), P(a, 4.8, 5.6), P(b, 4.8, 5.6), "#c9ccca"); }
  for (let i = 0; i < 6; i++) m.box(-2.75 + i * 1.1, .2, 0, 1.1, .45, 4.6, dead ? (i % 2 ? "#a08a4d" : "#8d7a45") : i % 2 ? "#5dbb4c" : "#4aa53d"); m.box(0, .6, 0, .1, .08, 4.6, "#fff");
  for (const x of [-4.9, 4.9]) for (const z of [-4.9, 4.9]) { m.box(x, .2, z, .3, 9, .3, "#c9ccca"); if (!dead) e.box(x, 9, z, 1.4, .9, .4, "#fffbe0"); }
}
function datacenter({ m, e }: Parts) { m.box(0, .2, 0, 10.6, 7, 10.6, "#1f2937", "#111827"); for (let i = 0; i < 5; i++) { e.box(0, 1.4 + i * 1.2, 0, 10.7, .12, 10.7, "#38e1ff"); } for (const x of [-3, 0, 3]) for (const z of [-3, 0, 3]) { m.box(x, 7.2, z, 2, 1, 2, "#6b7785"); m.cyl(x, 8.2, z, .8, .8, .2, 10, "#2b3440"); } }
function statue({ m }: Parts) { const G = "#f0b92e", D = "#d89c1c"; m.box(0, .2, 0, 11, .3, 11, "#efe8d8"); m.frus(0, .5, 0, 5.4, 5.4, 3.4, 4.2, 4.2, "#d9d2c2"); for (const x of [-.75, .75]) m.box(x, 3.9, 0, 1, 4.4, 1.2, D); m.frus(0, 8.3, 0, 2.7, 1.7, 4.4, 3.5, 2, G); m.box(0, 9, 1.02, .5, 3.4, .1, "#fff0b0"); m.cyl(0, 13.2, .1, .95, 1.05, 1.9, 10, G); m.box(0, 13, .6, 1.5, .8, 1.3, D); m.cyl(0, 15.1, .1, 1.5, 1.5, .2, 12, D); m.cyl(0, 15.3, .1, 1, 1, 1.5, 12, D); m.box(-2.1, 9, 0, .8, 3.4, .9, G); m.frus(2.1, 12, 0, .9, .9, 4.2, .8, .8, G, G, 1.6, .6); for (const x of [-4.4, 4.4]) for (const z of [-4.4, 4.4]) m.tree(x, z, .9); }
function park({ m }: Parts, r: R) { m.box(0, .15, 0, 11.6, .15, 11.6, "#73bb5a"); m.cyl(1.4, .3, .8, 2.7, 2.7, .06, 16, "#e8d9ac"); m.cyl(1.4, .32, .8, 2.4, 2.4, .08, 16, "#56b4dc"); m.box(-3, .3, 0, 1, .05, 11.4, "#ead9ae"); for (let i = 0; i < 13; i++) { const a = r() * 6.28; m.tree(Math.sin(a) * (4 + r() * 1.4), Math.cos(a) * (4 + r() * 1.4), .9 + r() * .8, pick(r, ["#4f9a4a", "#68ad48", "#ee9db4", "#3f8a50"])); } m.box(.8, .4, .4, .45, .25, .7, "#fff"); m.box(2, .4, 1.4, .45, .25, .7, "#fff"); m.box(-4.4, .3, 2, .2, 2, .2, "#e0503c"); m.box(-4.4, .3, 4, .2, 2, .2, "#e0503c"); m.box(-4.4, 2.2, 3, .2, .2, 2.2, "#e0503c"); }
function clinic({ m, e }: Parts) { const f = m.box(0, .2, 0, 9.6, 5.4, 8.6, "#fbfbf8", "#d9efe6"); m.win(f, 4, 1.4, "#6cb7c9", { w: .62, h: .5 }); m.box(2.4, 5.6, -1, 4, 2.6, 4, "#f0f4f1"); m.box(-2.4, .2, 5, 3, 2, 1.6, "#2f9e78"); e.box(-2, 7.2, 1.4, .9, 2.7, .5, "#2fc48d"); e.box(-2, 8.1, 1.4, 2.7, .9, .5, "#2fc48d"); m.box(-2, 5.6, 1.4, .3, 1.7, .3, "#999"); m.tree(4.6, 5, .9); m.tree(-5, 5, .8); }
function crater({ m }: Parts, r: R) { m.cyl(0, .25, 0, 5.4, 4.6, .06, 14, "#6b5a45", "#241c15"); for (let i = 0; i < 40; i++) { const a = r() * 6.28, q = 3.6 + r() * 2.2, s = .5 + r() * 1.3; m.frus(Math.sin(a) * q, .2, Math.cos(a) * q, s, s * .8, s * .9, s * .5, s * .6, pick(r, ["#fff", "#c9c2b2", "#e3ac35", "#8e8878"]), undefined, r() * .5, r() * .5); } for (const x of [-5.4, 0, 5.4]) { m.box(x, .2, 5.7, 2.4, .9, .15, "#f08a24"); m.box(x, .5, 5.8, 2.4, .25, .1, "#fff"); } }

export function buildLot(lot: Lot, x: number, z: number, wear: number): Parts {
  const mk = () => new Geo(0, 0, wear), P: Parts = { m: mk(), g: new Geo(0, 0, wear * .8), e: new Geo() }, r = rng(lot.id * 977 + 31);
  void x; void z; P.m.box(0, 0, 0, 13, .2, 13, "#d3cfc4");
  switch (lot.kind) {
    case "luxury": luxury(P, false); break; case "leaning": luxury(P, true); break;
    case "casino": casino(P, false); break; case "casinoXL": casino(P, true); break;
    case "parking": parking(P); break; case "incinerator": incinerator(P); break;
    case "stadium": stadium(P, false); break; case "deadstadium": stadium(P, true); break;
    case "datacenter": datacenter(P); break; case "statue": statue(P); break; case "park": park(P, r); break;
    case "clinic": clinic(P); break; case "crater": crater(P, r); break;
    default:
      if (!lot.styled) concrete(P);
      else if (lot.id === 13) cathedral(P, lot);
      else ({ crooked: gable, parade: mansard, yards: courtyard, steps: stepped, glass, vesper: greenRoof, gilt: decon } as Record<string, (p: Parts, r: R, id: number) => void>)[lot.district](P, r, lot.id);
  }
  return P;
}
