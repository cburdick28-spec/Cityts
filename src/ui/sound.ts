let ctx: AudioContext | null = null, muted = false;
export const setMuted = (m: boolean) => { muted = m; };
function tone(f: number, to: number, dur: number, type: OscillatorType, vol: number, at = 0) {
  if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
/** Every sound is synthesized, so there is nothing to download. */
export function play(k: "stamp" | "cash" | "tap" | "no" | "paper" | "win" | "boom") {
  if (muted) return; try { ctx ??= new AudioContext(); void ctx.resume(); } catch { return; }
  if (k === "stamp") { tone(150, 45, .16, "square", .16); tone(70, 30, .22, "sine", .4); }
  if (k === "cash") { tone(1200, 1250, .09, "triangle", .14); tone(1650, 1700, .28, "triangle", .14, .08); tone(90, 40, .15, "sine", .3); }
  if (k === "tap") tone(520, 400, .05, "triangle", .08);
  if (k === "no") { tone(220, 160, .16, "sawtooth", .06); tone(165, 105, .25, "sawtooth", .06, .13); }
  if (k === "paper") { tone(900, 300, .07, "triangle", .05); tone(700, 200, .09, "triangle", .05, .07); }
  if (k === "boom") { tone(95, 24, .7, "sine", .5); tone(180, 30, .4, "sawtooth", .1); }
  if (k === "win") [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .3, "triangle", .13, i * .13));
}
