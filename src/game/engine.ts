import { CAST, DIDS, DISTRICTS, FILLER, HITS, PROMISES, QUIRKS, TPLS, WIRE_TELLS, type Tpl } from "./content";
import type { CastId, Ctx, Deal, DistrictId, EndingId, Evidence, Lot, State, Story } from "./types";

export const TERM = 12, TERMS = 2, YACHT = 5000, CASE_MAX = 100, MOVES = 2, BROKE = -600;
export const MOVE = { patch: 160, ham: 120, shift: 250 };
const T = new Map(TPLS.map(t => [t.id, t]));
export const tpl = (d: Deal) => T.get(d.tpl)!;

function rnd(s: State) { // mulberry32, state kept in the save so runs are reproducible
  s.rng = (s.rng + 0x6d2b79f5) | 0; let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (s: State, a: number, b: number) => a + Math.floor(rnd(s) * (b - a + 1));
const pick = <A,>(s: State, a: readonly A[]) => a[Math.floor(rnd(s) * a.length)];
const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, n));
const r10 = (n: number) => Math.round(n / 5) * 5;
export const money = (k: number) => { const a = Math.abs(k); return (k < 0 ? "-" : "") + "$" + (a < 1 ? "0" : a >= 1000 ? (a / 1000).toFixed(a % 1000 === 0 ? 0 : 2).replace(/0$/, "") + "M" : Math.round(a) + "K"); };
export const monthName = (m: number) => ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][(m - 1) % 12] + " · year " + (Math.floor((m - 1) / 12) + 1);
export const fill = (t: string, d: DistrictId) => {
  const x = DISTRICTS[d], cap = (q: string) => q[0].toUpperCase() + q.slice(1), low = x.name.replace(/^The /, "the ");
  return t.replace(/\{district\}/g, low).replace(/\{District\}/g, x.name).replace(/\{DISTRICT\}/g, x.name.toUpperCase())
    .replace(/\{school\}/g, x.school).replace(/\{SCHOOL\}/g, x.school.toUpperCase()).replace(/\{spot\}/g, x.spot).replace(/\{Spot\}/g, cap(x.spot));
};
export const caseStrength = (s: State) => Math.min(CASE_MAX, s.evidence.filter(e => e.found).reduce((a, e) => a + e.weight, 0));
export const isDirty = (d: Deal) => !tpl(d).clean;

/* 48 lots: 6 columns by 8 rows. Row 0 is the far side of town, columns 0-2 are the left bank. */
export const districtAt = (col: number, row: number): DistrictId =>
  col < 3 ? (row < 2 ? "steps" : row < 4 ? "vesper" : row < 6 ? "parade" : "crooked") : (row < 2 ? "glass" : row < 4 ? "gilt" : "yards");

export function newGame(seed = (Math.random() * 2 ** 31) | 0): State {
  const lots: Lot[] = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) lots.push({ id: r * 6 + c, district: districtAt(c, r), kind: "base", styled: false });
  const s = {
    v: 1, seed, rng: seed, month: 1, phase: "promises", budget: 1600, offshore: 0,
    districts: {} as State["districts"], city: { lots, bridge: "ok", river: "clean", scooters: false, strike: false, statue: false },
    rel: {}, seen: {}, last: [], evidence: [], tapes: [], queue: [], pending: [], promises: [], visitors: [], result: null,
    moves: MOVES, moveNote: null, paper: [], news: [], votes: null, rival: 0, ending: null,
    stats: { dirty: 0, refused: 0, taken: 0, built: 0, collapses: 0, elections: 0 }, uid: 1,
  } as State;
  for (const d of DIDS) {
    s.districts[d] = { trust: int(s, 44, 56), cond: int(s, 46, 60), boost: 0 };
    const mine = lots.filter(l => l.district === d); // a couple of blocks per district already have their style
    for (let i = 0; i < (d === "yards" ? 7 : 4); i++) pick(s, mine).styled = true;
  }
  lots.find(l => l.id === 13)!.styled = true; // the cathedral is always there
  return s;
}

/* ---------- making visitors ---------- */
function lotFor(s: State, t: Tpl, d: DistrictId): number | undefined {
  if (t.lot === "none") return undefined;
  const mine = s.city.lots.filter(l => l.district === d);
  if (t.id === "billboard") return 13;
  const open = mine.filter(l => l.kind === "base" && l.id !== 13);
  const good = t.id === "parking" || t.id === "tower" ? open : open.filter(l => !l.styled);
  return (good.length ? pick(s, good) : open.length ? pick(s, open) : undefined)?.id;
}
function makeDeal(s: State, t: Tpl, ctx?: Ctx): Deal | null {
  let district = ctx?.district ?? pick(s, t.where ?? DIDS);
  if (!ctx && t.clean) { const c = [...(t.where ?? DIDS)].sort((a, b) => s.districts[a].cond - s.districts[b].cond); district = rnd(s) < .55 ? c[0] : pick(s, c); }
  const lot = ctx?.lot ?? lotFor(s, t, district);
  if ((t.build || t.styles) && lot === undefined) return null;
  const rel = s.rel[t.cast] ?? 0, c = CAST[t.cast];
  const quirk = !t.clean && t.bribe && t.bribe[1] > 0 && rnd(s) < .38 ? pick(s, QUIRKS) : undefined;
  const wired = !t.clean && !quirk && !t.chain && s.month > 3 && rnd(s) < .1 + caseStrength(s) / 900;
  const patience = Math.max(1, c.patience + (quirk?.patience ?? 0));
  const grow = 1 + (s.month - 1) * .012;
  return {
    uid: s.uid++, tpl: t.id, cast: t.cast, district, lot,
    opener: pick(s, rel > 0 ? c.again : rel < 0 ? c.snubbed : c.hello), pitch: fill(pick(s, t.pitch), district), terms: fill(t.terms, district),
    quirk: wired ? pick(s, WIRE_TELLS) : quirk?.text,
    bribe: t.bribe ? r10(int(s, t.bribe[0], t.bribe[1]) * grow * (quirk?.bribe ?? 1)) : 0,
    cost: t.cost ? r10(int(s, t.cost[0], t.cost[1])) : 0,
    patience, maxPatience: patience, wired, recorded: false, haggles: 0,
  };
}
function fillDesk(s: State) {
  const out: Deal[] = [];
  const due = s.pending.filter(p => p.at <= s.month); s.pending = s.pending.filter(p => p.at > s.month);
  for (const p of due) if (!out.some(d => d.tpl === p.tpl)) { const d = makeDeal(s, T.get(p.tpl)!, p.ctx); if (d) out.push(d); }
  if (caseStrength(s) >= 45 && !(s.seen.nell > s.month - 6)) { const d = makeDeal(s, T.get("nell")!, { district: "glass", cast: "nell" }); if (d) out.push(d); }
  const want = Math.max(3, Math.min(4, out.length + 1)), used = new Set(out.map(d => d.cast));
  let guard = 60;
  while (out.length < want && guard--) {
    const cleanCount = out.filter(d => !isDirty(d)).length, wantClean = cleanCount === 0 ? rnd(s) < .7 : rnd(s) < .2;
    const pool = TPLS.filter(t => !t.chain && !!t.clean === wantClean && !used.has(t.cast) && !(s.seen[t.id] > s.month - (t.cooldown ?? 5)) && (!t.when || t.when(s)));
    if (!pool.length) continue;
    const w = pool.map(t => 1 / (1 + (s.seen[t.id] ? 2 : 0)));
    let x = rnd(s) * w.reduce((a, b) => a + b, 0), i = 0; while ((x -= w[i]) > 0 && i < w.length - 1) i++;
    const d = makeDeal(s, pool[i]); if (d) { out.push(d); used.add(d.cast); }
  }
  for (const d of out) s.seen[d.tpl] = s.month;
  // keep follow-ups from always opening the day
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  s.visitors = out; s.phase = "desk"; s.result = null;
}

/* ---------- effects ---------- */
const addTrust = (s: State, d: DistrictId, n: number) => { s.districts[d].trust = clamp(s.districts[d].trust + n); };
const addAll = (s: State, n: number) => DIDS.forEach(d => addTrust(s, d, n));
const addCond = (s: State, d: DistrictId, n: number) => { s.districts[d].cond = clamp(s.districts[d].cond + n); };
const addEv = (s: State, cast: CastId, label: string, weight: number, district?: DistrictId, found = false) =>
  s.evidence.push({ id: s.uid++, label, weight: Math.max(3, Math.round(weight)), found, cast, district, month: s.month });
const queue = (s: State, q: [string, number, number, number] | undefined, ctx: Ctx) => { if (q && rnd(s) < q[3]) s.queue.push({ id: q[0], at: s.month + int(s, q[1], q[2]), ctx }); };
const sign = (n: number) => (n > 0 ? "+" : "") + n;

function finishVisitor(s: State) { s.visitors = s.visitors.slice(1); s.result = null; if (!s.visitors.length) { s.phase = "moves"; s.moves = MOVES; s.moveNote = null; } }

function settle(s: State, d: Deal, skim: boolean) {
  const t = tpl(d), ctx: Ctx = { district: d.district, lot: d.lot, cast: d.cast, title: t.title }, deltas: string[] = [], name = DISTRICTS[d.district].name;
  const k = skim ? .5 : 1;
  if (d.bribe) { s.offshore += d.bribe; s.stats.taken += d.bribe; deltas.push(`Offshore +${money(d.bribe)}`); }
  if (skim) { const cut = r10(d.cost * .4); s.offshore += cut; s.stats.taken += cut; deltas.push(`Offshore +${money(cut)}`); }
  const net = (t.income ?? 0) - d.cost; if (net) { s.budget += net; deltas.push(`City budget ${net > 0 ? "+" : ""}${money(net)}`); }
  if (t.trust) { const n = Math.round(t.trust * (t.trust > 0 ? k : 1)); addTrust(s, d.district, n); deltas.push(`${name} trust ${sign(n)}`); }
  if (t.all) { addAll(s, t.all); deltas.push(`Trust everywhere ${sign(t.all)}`); }
  if (t.cond) addCond(s, d.district, Math.round(t.cond * (t.cond > 0 ? k : 1)));
  const lot = s.city.lots.find(l => l.id === d.lot);
  if (t.build && lot) { lot.kind = t.build; lot.styled = false; if (skim) lot.shoddy = true; if (t.clean) s.stats.built++; }
  if (t.styles) {
    const open = s.city.lots.filter(l => l.district === d.district && l.kind === "base" && !l.styled);
    const list = [lot, ...open.filter(l => l !== lot)].filter((l): l is Lot => !!l && !l.styled).slice(0, t.styles);
    list.forEach(l => { l.styled = true; if (skim) l.shoddy = true; }); s.stats.built += list.length;
  }
  t.onYes?.(s, d);
  if (!t.clean) {
    s.stats.dirty++;
    const q = QUIRKS.find(q => q.text === d.quirk);
    addEv(s, d.cast, t.ev!, t.evw! + (q?.evw ?? 0) + d.haggles * 2, d.district);
    if (d.wired) { addEv(s, d.cast, "Crystal-clear recording of you saying \"yes, a bribe\"", 24, d.district, true); deltas.push("It was a sting"); }
  }
  if (skim) { s.stats.dirty++; addEv(s, d.cast, `Invoice for "invisible bricks" (${t.title.toLowerCase()})`, 11, d.district); queue(s, ["shoddy", 2, 4, .6], ctx); }
  else queue(s, t.q, ctx);
  s.rel[d.cast] = (s.rel[d.cast] ?? 0) + 1;
  const story: Story = { head: fill(t.done.head, d.district), body: fill(t.done.body, d.district), weight: t.clean ? 4 : 5, district: d.district, lot: d.lot, mood: t.done.mood ?? "bad" };
  s.news.push(story);
  s.result = { head: d.wired ? "The flower was a microphone" : story.head, body: d.wired ? `${CAST[d.cast].name} peeled off a fake mustache. Nell already has the tape.` : story.body, district: d.district, lot: d.lot, good: !d.wired && (t.clean ? !skim : true), deltas };
}

export type Action =
  | { t: "promises"; ids: string[] } | { t: "yes" } | { t: "skim" } | { t: "no" } | { t: "haggle" } | { t: "record" } | { t: "next" }
  | { t: "bury"; id: number } | { t: "frame"; id: number } | { t: "confess"; id: number } | { t: "tape"; cast: CastId }
  | { t: "patch"; d: DistrictId } | { t: "ham"; d: DistrictId } | { t: "skimBudget" } | { t: "donate" } | { t: "flee" }
  | { t: "endMonth" } | { t: "closePaper" } | { t: "closeElection" };

export const buryCost = (e: Evidence) => e.weight * (e.found ? 14 : 7);
export const frameOdds = (s: State, e: Evidence) => clamp(Math.round(70 - (e.found ? 20 : 0) - s.rival * -4), 25, 85);
export const haggleOdds = (d: Deal) => Math.round(clamp(35 + d.patience * 17, 0, 92));
export const recordOdds = (s: State, d: Deal) => clamp(65 + (s.rel[d.cast] ?? 0) * 6 - d.haggles * 5, 35, 90);

function end(s: State, e: EndingId) { s.ending = e; s.phase = "ending"; }

export function act(prev: State, a: Action): State {
  const s: State = structuredClone(prev), d = s.visitors[0];
  const spend = (n = 1) => { if (s.moves < n) return false; s.moves -= n; return true; };
  switch (a.t) {
    case "promises":
      if (s.phase !== "promises") return prev;
      s.promises = a.ids.map(id => ({ id, status: "open" as const })); fillDesk(s); return s;
    case "yes": case "skim":
      if (s.phase !== "desk" || !d || s.result) return prev;
      if (a.t === "skim" && (!tpl(d).clean || d.cost < 60)) return prev;
      settle(s, d, a.t === "skim"); return s;
    case "no": {
      if (s.phase !== "desk" || !d || s.result) return prev;
      const t = tpl(d), deltas: string[] = [], r = t.refuse;
      if (r?.trust) { addTrust(s, d.district, r.trust); deltas.push(`${DISTRICTS[d.district].name} trust ${sign(r.trust)}`); }
      if (r?.all) { addAll(s, r.all); deltas.push(`Trust everywhere ${sign(r.all)}`); }
      if (!t.clean && !r) { addTrust(s, d.district, 2); deltas.push(`${DISTRICTS[d.district].name} trust +2`); }
      queue(s, r?.q, { district: d.district, lot: d.lot, cast: d.cast, title: t.title }); t.onNo?.(s, d);
      s.rel[d.cast] = (s.rel[d.cast] ?? 0) - 1; s.stats.refused++;
      s.result = { head: d.wired ? "You passed a sting" : "Refused", body: d.wired ? "The visitor sighed and unplugged their tie. Nell owes someone ten dollars." : t.refused ? fill(t.refused, d.district) : CAST[d.cast].walk, district: d.district, lot: d.lot, good: d.wired || !!r && ((r.trust ?? 0) > 0 || (r.all ?? 0) > 0), deltas };
      return s;
    }
    case "haggle": {
      if (s.phase !== "desk" || !d || s.result || tpl(d).clean || !d.bribe) return prev;
      const ok = rnd(s) * 100 < haggleOdds(d); d.haggles++; d.patience--;
      if (ok) { const up = r10(d.bribe * (.2 + rnd(s) * .15)); d.bribe += up; d.reply = pick(s, ["Fine. FINE. My accountant will weep.", "You're a monster. I like it.", "Robbery! From a mayor! In an office! Deal.", "I'll find it in the biscuit budget."]); }
      if (!ok || d.patience <= 0 && rnd(s) < .15) { s.rel[d.cast] = (s.rel[d.cast] ?? 0) - 1; s.result = { head: "They walked out", body: CAST[d.cast].walk, good: false, deltas: ["No deal"], district: d.district }; queue(s, tpl(d).refuse?.q, { district: d.district, lot: d.lot, cast: d.cast }); }
      return s;
    }
    case "record": {
      if (s.phase !== "desk" || !d || s.result || d.recorded || !isDirty(d)) return prev;
      if (rnd(s) * 100 < recordOdds(s, d)) { d.recorded = true; if (!s.tapes.some(t => t.cast === d.cast)) s.tapes.push({ cast: d.cast }); d.reply = "The tape recorder in the fern is running. You've got them."; }
      else { s.rel[d.cast] = (s.rel[d.cast] ?? 0) - 2; addEv(s, d.cast, "Fern with a tape recorder in it", 7, d.district); s.result = { head: "The fern clicked", body: `${CAST[d.cast].name} found the tape recorder, took it, and took the fern.`, good: false, deltas: ["No deal", "New evidence"], district: d.district }; }
      return s;
    }
    case "next": if (!s.result) return prev; finishVisitor(s); return s;

    case "bury": { const e = s.evidence.find(e => e.id === a.id); if (!e || s.phase !== "moves" || s.offshore < buryCost(e) || !spend()) return prev;
      s.offshore -= buryCost(e); s.evidence = s.evidence.filter(x => x !== e); s.moveNote = `"${e.label}" had an accident near a shredder.`; return s; }
    case "frame": { const e = s.evidence.find(e => e.id === a.id); if (!e || s.phase !== "moves" || !spend()) return prev;
      if (rnd(s) * 100 < frameOdds(s, e)) { s.evidence = s.evidence.filter(x => x !== e); s.rival -= 1; s.moveNote = "It was in Percy's saddlebag all along. Shocking."; s.news.push({ head: "THRUPP DENIES SADDLEBAG CONTENTS", body: `"${e.label}" found near councilman's horse. Horse declines to comment.`, weight: 6, mood: "odd" }); }
      else { e.weight += 6; e.found = true; s.rival += 1; s.moveNote = "Percy caught your guy with one arm in the saddlebag. It's worse now."; s.news.push({ head: "CITY HALL MAN CAUGHT IN SADDLEBAG", body: "Thrupp calls it 'desperate'. Horse calls it 'cold hands'.", weight: 7, mood: "bad" }); }
      return s; }
    case "confess": { const e = s.evidence.find(e => e.id === a.id); if (!e || s.phase !== "moves" || !spend()) return prev;
      s.evidence = s.evidence.filter(x => x !== e); addAll(s, -2); if (e.district) addTrust(s, e.district, -5); s.moveNote = "You got ahead of the story. It hurt, but it's over."; s.news.push({ head: "MAYOR SAYS SORRY, MEANS IT-ISH", body: `Comes clean about "${e.label}".`, weight: 5, mood: "odd" }); return s; }
    case "tape": { if (s.phase !== "moves" || !s.tapes.some(t => t.cast === a.cast) || !spend()) return prev;
      s.tapes = s.tapes.filter(t => t.cast !== a.cast); const n = s.evidence.filter(e => e.cast === a.cast).length; s.evidence = s.evidence.filter(e => e.cast !== a.cast); s.offshore += 150; s.rel[a.cast] = -3;
      s.moveNote = `You played ${CAST[a.cast].name} the tape. ${n ? `${n} piece${n > 1 ? "s" : ""} of evidence vanished, and` : ""} $150K arrived, inside a sulk.`.replace("tape.  $", "tape. $"); return s; }
    case "patch": if (s.phase !== "moves" || s.budget < MOVE.patch || !spend()) return prev; s.budget -= MOVE.patch; addCond(s, a.d, 14); addTrust(s, a.d, 5); s.moveNote = `Crews filled the potholes in ${DISTRICTS[a.d].name}. One had a rowing club.`; return s;
    case "ham": if (s.phase !== "moves" || s.offshore < MOVE.ham || !spend()) return prev; s.offshore -= MOVE.ham; addTrust(s, a.d, 9); addEv(s, "percy", "Ham with your face on it", 5, a.d); s.moveNote = `Every home in ${DISTRICTS[a.d].name} got a free ham with your face on it.`; return s;
    case "skimBudget": if (s.phase !== "moves" || s.budget < MOVE.shift || !spend()) return prev; s.budget -= MOVE.shift; s.offshore += MOVE.shift; s.stats.taken += MOVE.shift; s.stats.dirty++; addEv(s, "quill", "Budget line reading 'misc. (don't)'", 14); s.moveNote = "$250K left the city budget by the back door."; return s;
    case "donate": if (s.phase !== "moves" || s.offshore < MOVE.shift || !spend()) return prev; s.offshore -= MOVE.shift; s.budget += MOVE.shift; addAll(s, 2); s.moveNote = "A generous anonymous donor with your handwriting gave the city $250K."; return s;
    case "flee": if (s.phase !== "moves" || s.offshore < YACHT) return prev; end(s, "yacht"); return s;

    case "endMonth": if (s.phase !== "moves") return prev; endMonth(s); return s;
    case "closePaper": {
      if (s.phase !== "paper") return prev;
      if (caseStrength(s) >= CASE_MAX) { end(s, "prison"); return s; }
      if (s.budget < BROKE) { end(s, "broke"); return s; }
      if (s.month % TERM === 0) { runElection(s); return s; }
      s.month++; s.paper = []; fillDesk(s); return s;
    }
    case "closeElection": {
      if (s.phase !== "election" || !s.votes) return prev;
      if (s.votes.filter(v => v.won).length < 4) { end(s, s.offshore >= YACHT ? "yacht" : "nobody"); return s; }
      s.stats.elections++;
      if (s.stats.elections >= TERMS) {
        const avg = DIDS.reduce((n, d) => n + s.districts[d].trust, 0) / 7;
        end(s, s.stats.dirty === 0 ? "honest" : avg >= 62 ? "president" : "crook"); return s;
      }
      s.month++; s.votes = null; s.paper = []; s.promises = []; s.phase = "promises"; return s;
    }
  }
}

function endMonth(s: State) {
  const news: Story[] = s.news.map(n => ({ ...n })); s.news = [];
  for (const q of s.queue.filter(q => q.at <= s.month)) {
    const h = HITS[q.id]?.(q.ctx, s); if (!h) continue;
    h.run?.(s);
    if (h.trust) addTrust(s, q.ctx.district, h.trust); if (h.cond) addCond(s, q.ctx.district, h.cond); if (h.all) addAll(s, h.all); if (h.budget) s.budget += h.budget;
    if (h.next) s.pending.push({ tpl: h.next[0], at: s.month + 1 + h.next[1], ctx: { ...q.ctx, cast: T.get(h.next[0])!.cast } });
    news.push({ ...h.story, head: fill(h.story.head, q.ctx.district), body: fill(h.story.body, q.ctx.district), district: q.ctx.district, lot: q.ctx.lot });
  }
  s.queue = s.queue.filter(q => q.at > s.month);
  // money, wear and tear, mood
  const income = DIDS.reduce((n, d) => n + (s.districts[d].trust + s.districts[d].cond) * .5, 0);
  s.budget = Math.round(s.budget + income * .62 - 112);
  for (const d of DIDS) {
    const x = s.districts[d]; x.cond = clamp(x.cond - 1.3); x.trust = clamp(x.trust + (x.cond - x.trust) * .025);
    if (s.city.river === "sludge" || s.city.strike) x.trust = clamp(x.trust - .8);
    if (s.city.lots.some(l => l.district === d && l.kind === "incinerator")) x.cond = clamp(x.cond - 1.2);
  }
  // the journalist finds things: heavier and older evidence surfaces first
  for (const e of s.evidence) if (!e.found && rnd(s) < .05 + e.weight * .006 + (s.month - e.month) * .012) {
    e.found = true;
    news.push({ head: "LEDGER EXCLUSIVE: MAYOR'S SECRET", body: `Reporter Nell Marrow obtains: "${e.label}." The corkboard grows.`, weight: 6 + e.weight / 8, district: e.district, mood: "bad" });
  }
  news.sort((a, b) => b.weight - a.weight);
  if (news.length < 3) news.push(pick(s, FILLER));
  s.paper = news.slice(0, 4); s.phase = "paper";
}

export function forecast(s: State, d: DistrictId, broken = s.promises.filter(p => !PROMISES.find(q => q.id === p.id)!.check(s)).length) {
  const x = s.districts[d];
  return 51 + (x.trust - 50) * .75 + (x.cond - 50) * .2 - caseStrength(s) * .11 - broken * 3 + (s.promises.length - broken) * 2 - s.rival * 1.5;
}
function runElection(s: State) {
  for (const p of s.promises) p.status = PROMISES.find(q => q.id === p.id)!.check(s) ? "kept" : "broken";
  s.votes = DIDS.map(d => { const pct = Math.round(clamp(forecast(s, d) + (rnd(s) - .5) * 6, 4, 96)); return { district: d, pct, won: pct >= 50 }; });
  s.phase = "election";
}
