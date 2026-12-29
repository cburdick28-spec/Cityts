"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CAST, DIDS, DISTRICTS, ENDINGS, PROMISES } from "../game/content";
import { act, buryCost, CASE_MAX, caseStrength, forecast, frameOdds, haggleOdds, isDirty, money, monthName, MOVE, newGame, recordOdds, TERM, tpl, YACHT, type Action } from "../game/engine";
import type { DistrictId, State, Story } from "../game/types";
import type { CityView } from "../city/city";
import { Portrait } from "./Portrait";
import { play, setMuted } from "./sound";

const KEY = "mayor-for-sale.v1";
const load = (): State | null => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); return s?.v === 1 && s.phase !== "ending" ? s : null; } catch { return null; } };
const store = (s: State | null) => { try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* private mode: play on without saving */ } };
const tone = (t: number) => t >= 58 ? "#2f9e78" : t >= 45 ? "#e0a21b" : t >= 36 ? "#e06a2b" : "#c4302b";
type Do = (a: Action) => void;

export default function Game() {
  const [s, setS] = useState<State>(() => newGame(7)), [started, setStarted] = useState(false), [saved, setSaved] = useState<State | null>(null), [mute, setMute] = useState(false), [noGl, setNoGl] = useState(false);
  const box = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), city = useRef<CityView | null>(null), tags = useRef<Partial<Record<DistrictId, HTMLButtonElement | null>>>({}), live = useRef(s);
  live.current = s;

  useEffect(() => {
    setSaved(load()); let gone = false, view: CityView | null = null;
    import("../city/city").then(({ CityView }) => {
      if (gone || !box.current) return;
      try { view = new CityView(box.current); } catch { setNoGl(true); return; }
      city.current = view; view.sync(live.current); measure(); view.home(true); if (process.env.NODE_ENV !== "production" || location.hash === "#debug") (window as any).__city = view;
      view.onLabels = p => { for (const d of DIDS) { const e = tags.current[d]; if (e) e.style.transform = `translate(${p[d].x.toFixed(1)}px,${p[d].y.toFixed(1)}px) translate(-50%,-100%)`; } };
    });
    return () => { gone = true; view?.dispose(); city.current = null; };
  }, []);
  const measure = useCallback(() => { const r = panel.current?.getBoundingClientRect(), c = city.current; if (!c) return; if (!r) c.setInset(0, 0); else if (r.width < innerWidth - 4) c.setInset(0, r.width); else c.setInset(r.height, 0); }, []);
  useEffect(() => { measure(); addEventListener("resize", measure); return () => removeEventListener("resize", measure); }, [started, measure, s.phase]);
  useEffect(() => { city.current?.sync(s); if (started) store(s.phase === "ending" ? null : s); }, [s, started]);
  useEffect(() => { setMuted(mute); }, [mute]);

  // the camera follows whatever the desk is talking about
  const top = s.visitors[0], bridgey = ["bridge", "rebuild", "walt_warn", "walt_rebuild"].includes(top?.tpl ?? "");
  useEffect(() => {
    const c = city.current; if (!c) return; if (!started) { c.home(); return; }
    if (s.phase === "desk" && top) { if (bridgey) c.focusBridge(); else c.focus(top.district, top.lot); }
    else if (s.phase === "paper" && s.paper[0]) look(s.paper[0]);
    else c.home();
    if (s.phase === "election" && (s.votes?.filter(v => v.won).length ?? 0) > 3) c.party();
  }, [started, s.phase, top?.uid, s.month]);
  const look = (n: Story) => /BRIDGE|GULL|CITY STILL SPLIT/.test(n.head) ? city.current?.focusBridge() : n.district ? city.current?.focus(n.district, n.lot) : city.current?.home();

  const go: Do = a => {
    const n = act(s, a); if (n === s) return; setS(n);
    if (a.t === "yes" || a.t === "skim") play(n.offshore > s.offshore ? "cash" : "stamp"); else if (a.t === "no") play("no"); else if (a.t === "endMonth") play(n.stats.collapses > s.stats.collapses ? "boom" : "paper"); else if (n.phase === "election" && s.phase !== "election") play((n.votes?.filter(v => v.won).length ?? 0) > 3 ? "win" : "no"); else if (n.phase === "ending") play(n.ending === "prison" || n.ending === "broke" || n.ending === "nobody" ? "boom" : "win"); else play("tap");
  };
  const begin = (g: State) => { setS(g); setStarted(true); play("stamp"); };

  return <main className="stage select-none">
    <div ref={box} className="absolute inset-0" />
    {noGl && <p className="absolute top-24 inset-x-4 mx-auto min-[860px]:left-[490px] bg-white p-3 rounded max-w-xs text-center">Your browser has 3D turned off, so you can't see the city. The rest of the game still works.</p>}
    {started && s.phase !== "ending" && <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-label="Districts">{DIDS.map(d => <button key={d} ref={e => { tags.current[d] = e; }} className="tag flex items-center gap-1.5 rounded bg-white/95 pl-1.5 pr-2 py-1 text-[13px] font-bold shadow-sm" onClick={() => city.current?.focus(d)} aria-label={`${DISTRICTS[d].name}, trust ${Math.round(s.districts[d].trust)}`}>
      <span className="grid place-items-center rounded-sm text-white tabular-nums min-w-6 h-5 text-[12px]" style={{ background: tone(s.districts[d].trust) }}>{Math.round(s.districts[d].trust)}</span>{DISTRICTS[d].name}</button>)}</div>}
    {started && s.phase !== "ending" && <Hud s={s} mute={mute} setMute={setMute} />}
    {!started ? <Title saved={saved} go={begin} at={panel} /> : s.phase === "ending" ? <Ending at={panel} s={s} again={() => { store(null); begin(newGame()); }} /> :
      <section ref={panel} className="panel" aria-live="polite">
        {s.phase === "promises" && <Promises key={s.stats.elections} s={s} go={go} />}
        {s.phase === "desk" && top && <Desk key={top.uid} s={s} go={go} />}
        {s.phase === "moves" && <Backroom s={s} go={go} look={d => city.current?.focus(d)} />}
        {s.phase === "paper" && <Paper s={s} go={go} look={look} />}
        {s.phase === "election" && <Election s={s} go={go} />}
      </section>}
  </main>;
}

function Title({ saved, go, at }: { saved: State | null; go: (s: State) => void; at: React.RefObject<HTMLDivElement | null> }) {
  return <div className="absolute inset-0 flex flex-col justify-end min-[860px]:justify-center pointer-events-none">
    <div ref={at} className="pointer-events-auto bg-baize text-white border-t-[6px] min-[860px]:border-t-0 min-[860px]:border-r-[6px] border-brass p-6 pb-10 min-[860px]:p-12 min-[860px]:h-full min-[860px]:w-[480px] flex flex-col justify-center">
      <h1 className="font-slab text-brass text-[clamp(44px,13vw,76px)] leading-[.95]">Mayor for Sale</h1>
      <p className="mt-4 text-[17px] leading-relaxed max-w-[38ch]">Port Lenient has seven districts, one bridge and a mayor with an offshore account. Take the deals, dodge the press, win two elections.</p>
      <div className="mt-6 flex flex-wrap gap-3">{saved && <button className="btn btn-brass" onClick={() => go(saved)}>Back to work ({monthName(saved.month)})</button>}<button className={`btn ${saved ? "btn-line" : "btn-brass"}`} onClick={() => go(newGame())}>{saved ? "Start a new term" : "Take office"}</button></div>
    </div></div>;
}

function Hud({ s, mute, setMute }: { s: State; mute: boolean; setMute: (b: boolean) => void }) {
  const c = caseStrength(s);
  return <header className="absolute top-0 left-0 right-0 min-[860px]:left-[436px] p-2 min-[860px]:p-4 pointer-events-none" style={{ paddingTop: "max(8px, env(safe-area-inset-top))" }}>
    <div className="pointer-events-auto flex items-stretch gap-x-3 rounded-lg bg-ink text-white px-3 py-2 min-[860px]:w-fit min-[860px]:gap-x-7 min-[860px]:px-5">
      <Stat k={monthName(s.month).split(" · ")[1]} v={monthName(s.month).split(" · ")[0]} /><Stat k="City budget" v={money(s.budget)} warn={s.budget < 0} /><Stat k="Offshore" v={money(s.offshore)} gold />
      <div className="flex-1 min-w-14 min-[860px]:w-36"><div className="text-[12px] text-white/75 whitespace-nowrap">Case {c}%</div><div className="mt-1.5 h-2.5 rounded-sm bg-white/20 overflow-hidden" role="meter" aria-label="Case against you" aria-valuenow={c} aria-valuemax={CASE_MAX}><div className="h-full bg-[#ff5a4f] transition-[width] duration-500" style={{ width: `${c}%` }} /></div></div>
      <button className="text-[12px] font-bold underline underline-offset-2 text-white/80 px-1 min-h-8" onClick={() => setMute(!mute)}>{mute ? "Unmute" : "Mute"}</button>
    </div></header>;
}
const Stat = ({ k, v, gold, warn }: { k: string; v: string; gold?: boolean; warn?: boolean }) => <div><div className="text-[12px] text-white/75 leading-tight">{k}</div><div className={`font-extrabold tabular-nums text-[17px] leading-tight ${gold ? "text-brass" : warn ? "text-[#ff8a80]" : ""}`}>{v}</div></div>;

function Promises({ s, go }: { s: State; go: Do }) {
  const [on, set] = useState<string[]>([]);
  return <><div className="body text-white"><h2 className="font-slab text-2xl leading-tight">{s.stats.elections ? "They re-elected you. Promise something new." : "Pick two campaign promises"}</h2><p className="mt-1 mb-3 text-white/85">Voters check them in {TERM} months. Broken ones cost you everywhere.</p>
    <div className="grid gap-2">{PROMISES.map(p => { const a = on.includes(p.id); return <button key={p.id} aria-pressed={a} onClick={() => { play("tap"); set(a ? on.filter(x => x !== p.id) : [...on, p.id].slice(-2)); }} className={`text-left rounded-md px-4 py-3 font-semibold min-h-12 ${a ? "bg-brass text-ink" : "bg-white/12 text-white"}`}>{p.text}</button>; })}</div></div>
    <div className="foot"><button className="btn btn-brass w-full" disabled={on.length < 2} onClick={() => go({ t: "promises", ids: on })}>{on.length < 2 ? `Pick ${2 - on.length} more` : "Swear on it"}</button></div></>;
}

function Desk({ s, go }: { s: State; go: Do }) {
  const d = s.visitors[0], t = tpl(d), c = CAST[d.cast], dirty = isDirty(d), r = s.result;
  if (r) return <><div className="body"><div className="folder p-4 min-[860px]:p-6 min-[860px]:mt-16" data-tab={r.good ? "Filed" : "Problem"}><div className={`stamp text-xl ${r.good ? "good" : ""}`}>{r.deltas[0] === "No deal" ? "No deal" : r.head.startsWith("Refused") ? "Refused" : r.good ? "Done" : "Uh oh"}</div><h2 className="mt-4 font-slab text-xl leading-tight">{r.head}</h2><p className="mt-2 text-[16px] leading-relaxed">{r.body}</p><Deltas list={r.deltas} /></div></div>
    <div className="foot"><button className="btn btn-brass w-full" autoFocus onClick={() => go({ t: "next" })}>{s.visitors.length > 1 ? "Next visitor" : "Lock the office"}</button></div></>;
  const facts: [string, string, boolean][] = []; if (d.bribe) facts.push(["You get", money(d.bribe) + " offshore", true]); if (d.cost) facts.push(["City pays", money(d.cost), false]); if (t.income) facts.push(["City earns", money(t.income), true]);
  if (t.trust) facts.push([DISTRICTS[d.district].name, `trust ${t.trust > 0 ? "up" : "down"}${Math.abs(t.trust) > 9 ? " a lot" : ""}`, t.trust > 0]); if (t.all) facts.push(["Whole city", `trust ${t.all > 0 ? "up" : "down"}`, t.all > 0]); if (dirty) facts.push(["Leaves", "evidence", false]);
  return <><div className="body">
    <div className="flex gap-3 items-start text-white rise"><Portrait who={d.cast} className="w-[84px] min-[860px]:w-[128px] shrink-0 rounded-md" /><div className="pt-0.5"><h2 className="font-slab text-xl min-[860px]:text-2xl leading-tight">{c.name}</h2><p className="text-[14px] text-white/80 leading-snug">{c.role}</p><p className="mt-1.5 text-[13px] text-white/80">{s.visitors.length > 1 ? `${s.visitors.length - 1} more waiting outside` : "Last visitor this month"}</p></div></div>
    <div className="folder p-4 rise" data-tab={t.title}>
      <p className="text-[16px] leading-relaxed">{d.reply ? `"${d.reply}"`.replace(/^"The tape recorder(.*)"$/, "The tape recorder$1") : <>"{d.opener} {d.pitch}"</>}</p>
      {d.quirk && <p className="mt-2 font-semibold text-[15px]">{d.quirk}</p>}
      <p className="mt-3 pt-3 border-t-2 border-folder-dark font-bold">{d.terms}</p>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">{facts.map(([k, v, g]) => <li key={k} className="text-[14px]">{k} <b className={g ? "text-[#0d6248]" : "text-[#a32019]"}>{v}</b></li>)}</ul>
    </div></div>
    <div className="foot grid grid-cols-2 gap-2">
      <button className="btn btn-brass" onClick={() => go({ t: "yes" })}>{t.yes ?? (dirty ? "Take the deal" : "Fund it")}</button><button className="btn btn-red" onClick={() => go({ t: "no" })}>{t.no ?? "Refuse"}</button>
      {dirty && d.bribe > 0 && <button className="btn btn-line" onClick={() => go({ t: "haggle" })}>Ask for more<Small>{haggleOdds(d)}% they stay</Small></button>}
      {dirty && <button className="btn btn-line" disabled={d.recorded} onClick={() => go({ t: "record" })}>{d.recorded ? "Got it on tape" : "Record them"}<Small>{d.recorded ? "use it after hours" : `${recordOdds(s, d)}% unnoticed`}</Small></button>}
      {!dirty && d.cost >= 60 && <button className="btn btn-line col-span-2" onClick={() => go({ t: "skim" })}>Do it cheap, pocket {money(Math.round(d.cost * .4 / 5) * 5)}<Small>half the goodwill, may fall apart</Small></button>}
    </div></>;
}
const Small = ({ children }: { children: React.ReactNode }) => <span className="block text-[13px] font-medium opacity-85">{children}</span>;
const Deltas = ({ list }: { list: string[] }) => <ul className="mt-3 flex flex-wrap gap-2">{list.map(x => <li key={x} className={`rounded px-2 py-1 text-[14px] font-bold ${/-\d|-\$|No deal|evidence|sting/.test(x) ? "bg-[#a32019] text-white" : "bg-[#0d6248] text-white"}`}>{x}</li>)}</ul>;

function Backroom({ s, go, look }: { s: State; go: Do; look: (d: DistrictId) => void }) {
  const [tab, setTab] = useState<"cork" | "town" | "cash">("cork"), [sel, setSel] = useState<number | null>(null), [d, setD] = useState<DistrictId | null>(null);
  const out = s.moves < 1, ev = [...s.evidence].sort((a, b) => +b.found - +a.found || b.weight - a.weight), e = ev.find(x => x.id === sel), left = TERM - ((s.month - 1) % TERM) - 1;
  return <><div className="body text-white">
    <div className="flex justify-between items-baseline gap-3"><h2 className="font-slab text-2xl">After hours</h2><span className="font-bold text-brass">{s.moves} move{s.moves === 1 ? "" : "s"} left</span></div>
    <p className="min-h-6 mt-1 text-[15px] text-white/90">{s.moveNote ?? (left ? `Election in ${left} month${left === 1 ? "" : "s"}.` : "Election at the end of this month.")}</p>
    <div className="mt-2 grid grid-cols-3 rounded-md overflow-hidden bg-baize-deep" role="tablist">{([["cork", "Evidence"], ["town", "Districts"], ["cash", "Money"]] as const).map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={`min-h-11 font-bold ${tab === k ? "bg-white text-ink" : "text-white/85"}`} onClick={() => { play("tap"); setTab(k); }}>{n}</button>)}</div>
    {tab === "cork" && <div className="mt-3 bg-cork rounded-md p-3 border-4 border-[#7a5229]">
      {!ev.length ? <p className="text-ink font-semibold p-2">Nell's corkboard is empty. Enjoy it.</p> : <ul className="grid grid-cols-2 gap-2.5">{ev.map((x, i) => <li key={x.id}><button aria-pressed={sel === x.id} onClick={() => { play("tap"); setSel(sel === x.id ? null : x.id); }} className={`relative w-full h-full text-left bg-white text-ink p-2.5 pt-4 text-[14px] leading-snug ${sel === x.id ? "outline-4 outline-brass" : ""}`} style={{ rotate: `${((i * 37) % 5) - 2}deg` }}><i className="absolute left-1/2 -translate-x-1/2 -top-1.5 size-3.5 rounded-full border-2 border-white" style={{ background: x.found ? "#c4302b" : "#8a969c" }} /><b className="block font-semibold">{x.label}</b><span className={x.found ? "text-[#a32019] font-bold" : "text-[#4c585e]"}>{x.found ? `Nell has it, +${x.weight} case` : `Hidden, worth ${x.weight}`}</span></button></li>)}</ul>}
      {e && <div className="mt-3 grid gap-2"><button className="btn btn-dark" disabled={out || s.offshore < buryCost(e)} onClick={() => go({ t: "bury", id: e.id })}>Shred it<Small>{money(buryCost(e))} offshore, always works</Small></button><button className="btn btn-dark" disabled={out} onClick={() => go({ t: "frame", id: e.id })}>Plant it on Percy<Small>{frameOdds(s, e)}% works, hurts him if it does</Small></button><button className="btn btn-dark" disabled={out} onClick={() => go({ t: "confess", id: e.id })}>Confess<Small>gone for good, trust -2 everywhere</Small></button></div>}
      {s.tapes.length > 0 && <div className="mt-3 grid gap-2">{s.tapes.map(t => <button key={t.cast} className="btn btn-brass" disabled={out} onClick={() => go({ t: "tape", cast: t.cast })}>Play {CAST[t.cast].name} their tape<Small>+$150K and all evidence from them disappears</Small></button>)}</div>}</div>}
    {tab === "town" && <div className="mt-3 grid gap-1.5">{DIDS.map(x => { const q = s.districts[x], f = Math.round(forecast(s, x)), open = d === x; return <div key={x} className={`rounded-md ${open ? "bg-white text-ink" : "bg-white/12"}`}><button aria-expanded={open} className="w-full px-3 py-2 min-h-12 grid grid-cols-[1fr_auto] gap-3 items-center text-left" onClick={() => { play("tap"); setD(open ? null : x); look(x); }}><span><b className="block leading-tight">{DISTRICTS[x].name}</b><span className="text-[13px] opacity-85">Trust {Math.round(q.trust)}, upkeep {Math.round(q.cond)}</span></span><span className="font-extrabold tabular-nums px-2 py-0.5 rounded text-white text-[14px]" style={{ background: f >= 54 ? "#15795a" : f >= 47 ? "#96690a" : "#c4302b" }}>{f >= 54 ? "Yours" : f >= 47 ? "Toss-up" : "Percy's"} {f}%</span></button>
      {open && <div className="grid grid-cols-2 gap-2 px-3 pb-3"><button className="btn btn-brass" disabled={out || s.budget < MOVE.patch} onClick={() => go({ t: "patch", d: x })}>Patch it up<Small>{money(MOVE.patch)} budget</Small></button><button className="btn btn-dark" disabled={out || s.offshore < MOVE.ham} onClick={() => go({ t: "ham", d: x })}>Free hams<Small>{money(MOVE.ham)} offshore</Small></button></div>}</div>; })}</div>}
    {tab === "cash" && <div className="mt-3 grid gap-2"><button className="btn btn-brass" disabled={out || s.budget < MOVE.shift} onClick={() => go({ t: "skimBudget" })}>Skim {money(MOVE.shift)} from the city<Small>straight offshore, leaves evidence</Small></button><button className="btn btn-line" disabled={out || s.offshore < MOVE.shift} onClick={() => go({ t: "donate" })}>Donate {money(MOVE.shift)} "anonymously"<Small>offshore to city, trust +2 everywhere</Small></button><button className="btn btn-red" disabled={s.offshore < YACHT} onClick={() => go({ t: "flee" })}>Leave on the yacht<Small>{s.offshore < YACHT ? `needs ${money(YACHT)} offshore, you have ${money(s.offshore)}` : "ends the game, richly"}</Small></button>
      <div className="mt-2"><b>Promises</b><ul className="text-[15px]">{s.promises.map(p => { const q = PROMISES.find(q => q.id === p.id)!, ok = q.check(s); return <li key={p.id} className="flex justify-between gap-3 py-1"><span>{q.text}</span><b className={ok ? "text-[#7fe0b8]" : "text-[#ffaaa3]"}>{ok ? "On track" : "Not yet"}</b></li>; })}</ul></div></div>}
  </div><div className="foot"><button className={`btn w-full ${out ? "btn-brass" : "btn-line"}`} onClick={() => go({ t: "endMonth" })}>{out ? "End the month" : "End the month early"}</button></div></>;
}

function Paper({ s, go, look }: { s: State; go: Do; look: (n: Story) => void }) {
  const [a, ...rest] = s.paper;
  return <><div className="body news !p-0"><div className="p-4 min-[860px]:p-6 rise"><div className="text-center border-b-4 border-double border-ink pb-1"><h2 className="font-mast text-[34px] min-[860px]:text-[42px] leading-none">The Lenient Ledger</h2><p className="text-[13px] mt-1">{monthName(s.month).replace(" · ", ", ")}. Price: whatever it takes</p></div>
    <button className="block w-full text-left mt-3" onClick={() => look(a)}><h3 className="font-slab text-[25px] min-[860px]:text-[32px] leading-[1.05]">{a.head}</h3><p className="mt-2 text-[16px] leading-relaxed">{a.body}</p></button>
    <div className="mt-3 border-t-2 border-ink">{rest.map((n, i) => <button key={i} className="block w-full text-left py-2.5 border-b border-ink/30" onClick={() => look(n)}><b className="block text-[16px] leading-tight font-extrabold">{n.head}</b><span className="text-[15px]">{n.body}</span></button>)}</div>
  </div></div><div className="foot"><button className="btn btn-brass w-full" autoFocus onClick={() => go({ t: "closePaper" })}>{caseStrength(s) >= CASE_MAX ? "Answer the door" : s.month % TERM === 0 ? "Election night" : "Next month"}</button></div></>;
}

function Election({ s, go }: { s: State; go: Do }) {
  const v = s.votes!, won = v.filter(x => x.won).length, [n, setN] = useState(0), done = n >= v.length;
  useEffect(() => { if (done) return; const t = setTimeout(() => setN(n + 1), 650); return () => clearTimeout(t); }, [n, done]);
  return <><div className="body text-white"><h2 className="font-slab text-2xl leading-tight">{!done ? "Counting the votes" : won > 3 ? `You win, ${won} districts to ${7 - won}` : `Percy wins, ${7 - won} districts to ${won}`}</h2>
    <ul className="mt-3 grid gap-2">{v.map((x, i) => <li key={x.district} className={i < n ? "" : "invisible"}><div className="flex justify-between font-bold text-[15px]"><span>{DISTRICTS[x.district].name}</span><span className="tabular-nums">{x.pct}% you</span></div><div className="relative h-5 mt-0.5 rounded-sm overflow-hidden bg-[#6f86c9]">{i < n && <div className="grow h-full" style={{ width: `${x.pct}%`, background: x.won ? "#f0b92e" : "#a97d14" }} />}<i className="absolute inset-y-0 left-1/2 w-0.5 bg-white" /></div></li>)}</ul>
    <ul className={`mt-4 text-[15px] ${done ? "" : "invisible"}`}>{s.promises.map(p => <li key={p.id} className="flex justify-between gap-3 py-1"><span>{PROMISES.find(q => q.id === p.id)!.text}</span><b className={p.status === "kept" ? "text-[#7fe0b8]" : "text-[#ffaaa3]"}>{p.status === "kept" ? "Kept" : "Broken"}</b></li>)}</ul></div>
    <div className="foot"><button className="btn btn-brass w-full" onClick={() => done ? go({ t: "closeElection" }) : setN(v.length)}>{!done ? "Skip the count" : won > 3 ? "Give the speech" : "Face the music"}</button></div></>;
}

function Ending({ s, again, at }: { s: State; again: () => void; at: React.RefObject<HTMLDivElement | null> }) {
  const e = ENDINGS[s.ending!], bad = ["prison", "nobody", "broke"].includes(s.ending!);
  const rows: [string, string | number][] = [["Taken in total", money(s.stats.taken)], ["Still offshore", money(s.offshore)], ["Dirty deals", s.stats.dirty], ["Blocks rebuilt", s.stats.built], ["Things that fell down", s.stats.collapses], ["Months in office", s.month]];
  return <div className="absolute inset-x-0 bottom-0 min-[860px]:right-auto min-[860px]:top-0"><div ref={at} className={`text-white p-6 pb-10 min-[860px]:p-12 min-[860px]:h-full min-[860px]:w-[480px] flex flex-col justify-center ${bad ? "bg-[#7d1b17]" : "bg-baize"}`}><h1 className="font-slab text-brass text-[clamp(38px,11vw,60px)] leading-none">{e.title}</h1><p className="mt-4 text-[17px] leading-relaxed">{e.body}</p><dl className="mt-5 grid gap-y-2">{rows.map(([k, v]) => <div key={k} className="flex justify-between border-b border-white/30 pb-1 text-[15px]"><dt>{k}</dt><dd className="font-extrabold tabular-nums">{v}</dd></div>)}</dl><button className="btn btn-brass mt-6 self-start" onClick={again}>Run again</button></div></div>;
}
