export type DistrictId = "crooked" | "parade" | "vesper" | "steps" | "yards" | "glass" | "gilt";
export type CastId = "krill" | "odette" | "marge" | "gluck" | "sallow" | "chip" | "agnes" | "tansy" | "coach" | "percy" | "quill" | "posy" | "walt" | "nell";
export type LotKind = "base" | "luxury" | "leaning" | "casino" | "casinoXL" | "parking" | "incinerator" | "stadium" | "deadstadium" | "datacenter" | "statue" | "park" | "clinic" | "crater";

export interface Lot { id: number; district: DistrictId; kind: LotKind; styled: boolean; shoddy?: boolean; billboard?: boolean }
export interface District { trust: number; cond: number; boost: number }
export interface Evidence { id: number; label: string; weight: number; found: boolean; cast: CastId; district?: DistrictId; month: number }
export interface Ctx { district: DistrictId; lot?: number; cast: CastId; title?: string }
export interface Queued { id: string; at: number; ctx: Ctx }
export interface Deal {
  uid: number; tpl: string; cast: CastId; district: DistrictId; lot?: number;
  opener: string; pitch: string; terms: string; quirk?: string;
  bribe: number; cost: number; patience: number; maxPatience: number;
  wired: boolean; recorded: boolean; haggles: number; reply?: string;
}
export interface Story { head: string; body: string; weight: number; district?: DistrictId; lot?: number; mood: "bad" | "good" | "odd" }
export interface Tape { cast: CastId }
export interface Result { head: string; body: string; district?: DistrictId; lot?: number; good: boolean; deltas: string[] }
export interface VoteRow { district: DistrictId; pct: number; won: boolean }
export type Phase = "promises" | "desk" | "moves" | "paper" | "election" | "ending";
export type EndingId = "prison" | "yacht" | "nobody" | "crook" | "president" | "honest" | "broke";
export interface City { lots: Lot[]; bridge: "ok" | "cheap" | "down"; river: "clean" | "sludge"; scooters: boolean; strike: boolean; statue: boolean }
export interface State {
  v: 1; seed: number; rng: number; month: number; phase: Phase;
  budget: number; offshore: number; districts: Record<DistrictId, District>; city: City;
  rel: Partial<Record<CastId, number>>; seen: Record<string, number>; last: string[];
  evidence: Evidence[]; tapes: Tape[]; queue: Queued[]; pending: { tpl: string; at: number; ctx: Ctx }[];
  promises: { id: string; status: "open" | "kept" | "broken" }[];
  visitors: Deal[]; result: Result | null; moves: number; moveNote: string | null;
  paper: Story[]; news: Story[]; votes: VoteRow[] | null; rival: number; ending: EndingId | null;
  stats: { dirty: number; refused: number; taken: number; built: number; collapses: number; elections: number };
  uid: number;
}
