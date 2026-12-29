import { act, newGame, caseStrength, buryCost, tpl, isDirty, frameOdds, MOVE, YACHT, forecast } from "../src/game/engine";
import { DIDS, PROMISES } from "../src/game/content";
import type { State } from "../src/game/types";
type Bot = { desk: (s: State) => any; move: (s: State) => any };
const worst = (s: State, k: "trust" | "cond") => [...DIDS].sort((a, b) => s.districts[a][k] - s.districts[b][k])[0];
const tidy = (s: State) => { const e = [...s.evidence].sort((a, b) => b.weight - a.weight)[0]; if (s.tapes.length && s.evidence.some(e => s.tapes.some(t => t.cast === e.cast))) return { t: "tape", cast: s.tapes.find(t => s.evidence.some(e => e.cast === t.cast))!.cast }; if (e && s.offshore >= buryCost(e)) return { t: "bury", id: e.id }; return null; };
const bots: Record<string, Bot> = {
  greedy: { desk: s => isDirty(s.visitors[0]) ? { t: "yes" } : { t: "no" }, move: s => s.offshore >= YACHT ? { t: "flee" } : s.budget > 600 ? { t: "skimBudget" } : null },
  greedyTidy: { desk: s => isDirty(s.visitors[0]) ? { t: "yes" } : { t: "no" }, move: s => s.offshore >= YACHT ? { t: "flee" } : tidy(s) },
  honest: { desk: s => { const d = s.visitors[0]; return !isDirty(d) && s.budget - d.cost > 100 ? { t: "yes" } : { t: "no" }; }, move: s => s.budget > 500 ? { t: "patch", d: worst(s, "trust") } : null },
  balanced: { desk: s => { const d = s.visitors[0]; if (!isDirty(d)) return s.budget - d.cost > 0 ? { t: "yes" } : { t: "no" }; return !d.wired && s.evidence.length < 4 && s.districts[d.district].trust > 45 ? { t: "yes" } : { t: "no" }; }, move: s => tidy(s) ?? (s.budget > 400 ? { t: "patch", d: worst(s, "trust") } : s.offshore > 400 ? { t: "donate" } : null) },
  random: { desk: () => ({ t: ["yes", "no", "haggle", "record", "skim"][Math.floor(Math.random() * 5)] }), move: s => [null, tidy(s), { t: "patch", d: worst(s, "cond") }, { t: "ham", d: worst(s, "trust") }][Math.floor(Math.random() * 4)] },
};
const seen = new Set<string>();
for (const [name, bot] of Object.entries(bots)) {
  const ends: Record<string, number> = {}; let months = 0, off = 0, bud = 0, cs = 0; const N = 400;
  for (let i = 0; i < N; i++) {
    let s = newGame(i * 7919 + 1), guard = 3000;
    while (s.phase !== "ending" && guard--) {
      let n: State = s;
      if (s.phase === "promises") n = act(s, { t: "promises", ids: PROMISES.slice(i % 5, i % 5 + 2).map(p => p.id) });
      else if (s.phase === "desk") { if (s.result) n = act(s, { t: "next" }); else { seen.add(s.visitors[0].tpl); n = act(s, bot.desk(s)); if (n === s) n = act(s, { t: "no" }); } }
      else if (s.phase === "moves") { const m = s.moves > 0 || s.offshore >= YACHT ? bot.move(s) : null; n = m ? act(s, m) : s; if (n === s) n = act(s, { t: "endMonth" }); }
      else if (s.phase === "paper") { if (!s.paper.length) throw Error("empty paper"); n = act(s, { t: "closePaper" }); }
      else if (s.phase === "election") n = act(s, { t: "closeElection" });
      const txt = JSON.stringify([n.visitors, n.paper, n.result]);
      if (/\{\w+\}|undefined|NaN/.test(txt)) throw Error("bad text " + txt.match(/.{40}(\{\w+\}|undefined|NaN).{20}/)?.[0]);
      if (!Number.isFinite(n.budget + n.offshore)) throw Error("NaN money");
      if (n === s) throw Error("stuck " + s.phase);
      s = n;
    }
    if (s.phase !== "ending") throw Error("no end"); ends[s.ending!] = (ends[s.ending!] ?? 0) + 1; months += s.month; off += s.offshore; bud += s.budget; cs += caseStrength(s);
  }
  console.log(name.padEnd(11), JSON.stringify(ends), "months", (months / N).toFixed(1), "offshore", Math.round(off / N), "budget", Math.round(bud / N), "case", Math.round(cs / N));
}
import { TPLS } from "../src/game/content"; console.log("never seen:", TPLS.filter(t => !seen.has(t.id)).map(t => t.id).join() || "none");
