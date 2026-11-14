// Planta do campus: empresas (prédios e terrenos), salas fixas e temas. O arquivo <dataDir>/campus.json e a tela são
// reflexo um do outro: a tela só altera a planta por estas funções puras, e o servidor valida tudo com parseCampus.
import type { AppearanceParts } from './appearance';
import { parseAppearanceParts } from './appearance';
import { hash32 } from './hash';
import { tr } from './i18n';
import { pickName } from './names';
import { CAMPUS_STYLES, type AgentInfo, type CampusStyle, type OfficeSnapshot, type RoomInfo } from './types';

export interface CampusTheme {
  parede: string;
  piso: string;
  fiosSoltos?: boolean;
  /** Muda os móveis da sala no escritório, não só as cores. */
  estilo?: CampusStyle;
}

export interface CampusRoom {
  id: string;
  nome: string;
  /** Sem tema: herda o da estrutura. */
  tema?: string;
  /** Escritório de chefe: a estrutura da frente dele (os números do quadro da sala vêm dela). */
  frente?: string;
}

/** `predio` tem forma fixa; `terreno` é aberto: o que nasce nele pode sair depois e virar estrutura própria. */
export type CampusKind = 'predio' | 'terreno';

export interface CampusStructure {
  id: string;
  nome: string;
  tipo: CampusKind;
  tema: string;
  /** Posição e tamanho em células da planta; (0, 0) é o centro do jardim. */
  x: number;
  y: number;
  w: number;
  h: number;
  salas: CampusRoom[];
  /** Pastas de projeto que caem aqui, com `*` como curinga. Vence o padrão mais longo que casar. */
  projetos: string[];
  /** Salão: as salas viram um salão aberto, sem paredes entre elas. */
  salao?: boolean;
  /** Salas fixas por frente: quantas ilhas de 6 lugares o salão tem no mínimo (cresce sozinho com os workers). */
  ilhas?: number;
  /** As salas viram escritórios individuais, dois por bloco (ala de diretoria). */
  escritorios?: boolean;
}

/** Frente: a sessão cujo título casa com `sessao` (com `*`, sem diferenciar maiúscula) trabalha na estrutura `estrutura`. */
export interface CampusFront {
  sessao: string;
  estrutura: string;
}

/** Personagem fixo: a sessão cujo título casa com `sessao` (com `*`) tem sempre esta cara. */
export interface CampusCharacter {
  sessao: string;
  nome: string;
  seed: number;
  look?: 'f' | 'm';
  parts?: AppearanceParts;
  /** Sala fixa onde este personagem trabalha, como "acme/chefes" (estrutura/sala). */
  sala?: string;
}

export interface CampusPlan {
  versao: 1;
  temas: Record<string, CampusTheme>;
  estruturas: CampusStructure[];
  personagens?: CampusCharacter[];
  /** Rota: a sessão cujo título casa com `sessao` trabalha na sala `sala`, sem trocar de cara. */
  rotas?: { sessao: string; sala: string }[];
  /** Modo salas fixas: a sala vem da frente (título da sessão), não da pasta. O campus nunca cria sala por cwd. */
  salasFixas?: boolean;
  /** Frentes reconhecidas no modo salas fixas. O padrão mais específico vence. */
  frentes?: CampusFront[];
  /** Estrutura que recebe as sessões sem frente reconhecida ("Avulsos"). */
  avulsos?: string;
}

export interface WorkerCounts {
  ativos: number;
  ociosos: number;
  parados: number;
}

/** Ativos (trabalhando ou esperando shell), ociosos (sem tarefa ou concluídos) e parados (esperando você ou fora do ar). */
export function countWorkers(statuses: Iterable<string>): WorkerCounts {
  const out = { ativos: 0, ociosos: 0, parados: 0 };
  for (const st of statuses) {
    if (st === 'working' || st === 'shell') out.ativos++;
    else if (st === 'idle' || st === 'done') out.ociosos++;
    else out.parados++;
  }
  return out;
}

/** Lugares por ilha de trabalho (a ilha da sala de projeto tem 6 mesas). */
export const ISLAND_SEATS = 6;

export const GARDEN = { x: -6, y: -4, w: 12, h: 8 } as const;
/** Limite da planta em células, a partir do centro. */
export const CAMPUS_LIMIT = 60;
const NEW_W = 14;
const NEW_H = 10;
const COLOR = /^#[0-9a-f]{6}$/i;

export function defaultCampus(): CampusPlan {
  return {
    versao: 1,
    temas: {
      generico: { parede: '#dfe6ea', piso: '#cdb892' },
      tecnico: { parede: '#20252b', piso: '#2e343b', fiosSoltos: true },
      executivo: { parede: '#6b4a34', piso: '#7c1f2b', estilo: 'executivo' },
      design: { parede: '#f4f1ea', piso: '#efe6d6' },
    },
    estruturas: [
      { id: 'escritorio', nome: tr('Escritório'), tipo: 'predio', tema: 'generico', x: 8, y: -5, w: 14, h: 10, salas: [], projetos: ['*'] },
    ],
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isCell = (v: unknown): v is number => Number.isInteger(v) && Math.abs(v as number) <= CAMPUS_LIMIT;
const isSize = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 4 && (v as number) <= CAMPUS_LIMIT;
const isName = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= 60;

export type CampusParse = { ok: true; plan: CampusPlan } | { ok: false; error: string };

/** Valida a planta. Campos desconhecidos ficam guardados: a tela nunca apaga o que veio à mão no arquivo. */
export function parseCampus(raw: unknown): CampusParse {
  const bad = (error: string): CampusParse => ({ ok: false, error });
  if (!isObject(raw) || raw.versao !== 1) return bad(tr('a planta precisa de "versao": 1'));
  if (!isObject(raw.temas) || !Array.isArray(raw.estruturas)) return bad(tr('a planta precisa de "temas" e "estruturas"'));
  for (const [id, t] of Object.entries(raw.temas)) {
    if (!isObject(t) || !COLOR.test(String(t.parede)) || !COLOR.test(String(t.piso))) return bad(tr('tema "{0}": parede e piso precisam ser cores #rrggbb', [id]));
    if (t.estilo !== undefined && !CAMPUS_STYLES.includes(t.estilo as CampusStyle)) return bad(tr('tema "{0}": estilo desconhecido', [id]));
  }
  const temas = raw.temas as Record<string, CampusTheme>;
  const seen = new Set<string>();
  for (const s of raw.estruturas as unknown[]) {
    if (!isObject(s) || !isName(s.id) || !isName(s.nome)) return bad(tr('toda estrutura precisa de "id" e "nome"'));
    const id = s.id;
    if (seen.has(id)) return bad(tr('estrutura repetida: "{0}"', [id]));
    seen.add(id);
    if (s.tipo !== 'predio' && s.tipo !== 'terreno') return bad(tr('estrutura "{0}": tipo precisa ser "predio" ou "terreno"', [id]));
    if (typeof s.tema !== 'string' || !temas[s.tema]) return bad(tr('estrutura "{0}": tema desconhecido', [id]));
    if (!isCell(s.x) || !isCell(s.y) || !isSize(s.w) || !isSize(s.h)) return bad(tr('estrutura "{0}": posição ou tamanho inválido', [id]));
    if (!Array.isArray(s.salas) || !Array.isArray(s.projetos) || !s.projetos.every((p) => typeof p === 'string' && p)) {
      return bad(tr('estrutura "{0}": precisa de "salas" e "projetos"', [id]));
    }
    const rooms = new Set<string>();
    for (const r of s.salas as unknown[]) {
      if (!isObject(r) || !isName(r.id) || !isName(r.nome) || rooms.has(r.id)) return bad(tr('estrutura "{0}": sala inválida ou repetida', [id]));
      if (r.tema !== undefined && (typeof r.tema !== 'string' || !temas[r.tema])) return bad(tr('estrutura "{0}": sala com tema desconhecido', [id]));
      if (r.frente !== undefined && !(raw.estruturas as CampusStructure[]).some((e) => e.id === r.frente)) return bad(tr('estrutura "{0}": a frente da sala precisa ser uma estrutura que exista', [id]));
      rooms.add(r.id);
    }
    if (s.salao !== undefined && typeof s.salao !== 'boolean') return bad(tr('estrutura "{0}": "salao" precisa ser true ou false', [id]));
    if (s.escritorios !== undefined && typeof s.escritorios !== 'boolean') return bad(tr('estrutura "{0}": "escritorios" precisa ser true ou false', [id]));
    if (s.ilhas !== undefined && (!Number.isInteger(s.ilhas) || (s.ilhas as number) < 0 || (s.ilhas as number) > 12)) {
      return bad(tr('estrutura "{0}": "ilhas" precisa ser um número de 0 a 12', [id]));
    }
  }
  if (raw.salasFixas !== undefined && typeof raw.salasFixas !== 'boolean') return bad(tr('"salasFixas" precisa ser true ou false'));
  if (raw.avulsos !== undefined && !(raw.estruturas as CampusStructure[]).some((e) => e.id === raw.avulsos)) return bad(tr('"avulsos" precisa ser o id de uma estrutura'));
  if (raw.frentes !== undefined) {
    if (!Array.isArray(raw.frentes)) return bad(tr('"frentes" precisa ser uma lista'));
    for (const f of raw.frentes as unknown[]) {
      if (!isObject(f) || typeof f.sessao !== 'string' || !f.sessao || !(raw.estruturas as CampusStructure[]).some((e) => e.id === f.estrutura)) {
        return bad(tr('toda frente precisa de "sessao" e de uma "estrutura" que exista'));
      }
    }
  }
  if (raw.rotas !== undefined) {
    if (!Array.isArray(raw.rotas)) return bad(tr('"rotas" precisa ser uma lista'));
    for (const r of raw.rotas as unknown[]) {
      if (!isObject(r) || typeof r.sessao !== 'string' || !r.sessao || typeof r.sala !== 'string') return bad(tr('toda rota precisa de "sessao" e "sala"'));
      const [sid, rid] = r.sala.split('/');
      const home = (raw.estruturas as CampusStructure[]).find((e) => e.id === sid);
      if (!home?.salas.some((x) => x.id === rid)) return bad(tr('rota "{0}": sala desconhecida', [r.sessao]));
    }
  }
  if (raw.personagens !== undefined) {
    if (!Array.isArray(raw.personagens)) return bad(tr('"personagens" precisa ser uma lista'));
    for (const c of raw.personagens as unknown[]) {
      if (!isObject(c) || typeof c.sessao !== 'string' || !c.sessao || !isName(c.nome) || !Number.isInteger(c.seed)) {
        return bad(tr('todo personagem precisa de "sessao", "nome" e "seed"'));
      }
      if (c.sala !== undefined) {
        const [sid, rid] = String(c.sala).split('/');
        const home = (raw.estruturas as CampusStructure[]).find((e) => e.id === sid);
        if (!home?.salas.some((r) => r.id === rid)) return bad(tr('personagem "{0}": sala desconhecida', [c.nome]));
      }
      if (c.parts !== undefined && !parseAppearanceParts(c.parts)) return bad(tr('personagem "{0}": peças inválidas', [c.nome]));
    }
  }
  return { ok: true, plan: raw as unknown as CampusPlan };
}

function patternMatches(pattern: string, path: string): boolean {
  const re = pattern.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
  return new RegExp(`^${re}$`).test(path);
}

/** Estrutura de uma pasta de projeto: a do padrão mais longo que casar (o mesmo caminho cai sempre no mesmo lugar). */
export function structureForPath(plan: CampusPlan, path: string): CampusStructure | undefined {
  let best: CampusStructure | undefined;
  let bestLen = -1;
  for (const s of plan.estruturas) {
    for (const p of s.projetos) {
      if (p.length > bestLen && patternMatches(p, path)) {
        best = s;
        bestLen = p.length;
      }
    }
  }
  return best;
}

function overlaps(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Cabe aqui? Dentro da planta, fora do jardim e sem encostar por cima de outra estrutura. */
export function canPlace(plan: CampusPlan, rect: { x: number; y: number; w: number; h: number }, ignoreId?: string): boolean {
  if (Math.abs(rect.x) > CAMPUS_LIMIT || Math.abs(rect.y) > CAMPUS_LIMIT || rect.x + rect.w > CAMPUS_LIMIT || rect.y + rect.h > CAMPUS_LIMIT) return false;
  if (overlaps(rect, GARDEN)) return false;
  return plan.estruturas.every((s) => s.id === ignoreId || !overlaps(rect, s));
}

/** Primeira posição livre em volta de (x, y), em espiral quadrada. */
function freeSpot(plan: CampusPlan, x: number, y: number, w: number, h: number): { x: number; y: number } | null {
  for (let r = 0; r <= CAMPUS_LIMIT * 2; r += 2) {
    for (let dy = -r; dy <= r; dy += 2) {
      for (let dx = -r; dx <= r; dx += 2) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (canPlace(plan, { x: x + dx, y: y + dy, w, h })) return { x: x + dx, y: y + dy };
      }
    }
  }
  return null;
}

function slug(name: string, taken: ReadonlySet<string>): string {
  const base = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

function mapStructure(plan: CampusPlan, id: string, fn: (s: CampusStructure) => CampusStructure): CampusPlan {
  return { ...plan, estruturas: plan.estruturas.map((s) => (s.id === id ? fn(s) : s)) };
}

export function addStructure(plan: CampusPlan, nome: string, tipo: CampusKind, x: number, y: number): CampusPlan {
  const at = freeSpot(plan, x, y, NEW_W, NEW_H);
  if (!at) return plan;
  const id = slug(nome, new Set(plan.estruturas.map((s) => s.id)));
  const tema = plan.temas.generico ? 'generico' : Object.keys(plan.temas)[0];
  return { ...plan, estruturas: [...plan.estruturas, { id, nome, tipo, tema, ...at, w: NEW_W, h: NEW_H, salas: [], projetos: [] }] };
}

export function moveStructure(plan: CampusPlan, id: string, x: number, y: number): CampusPlan {
  return mapStructure(plan, id, (s) => ({ ...s, x, y }));
}

export function renameStructure(plan: CampusPlan, id: string, nome: string): CampusPlan {
  return mapStructure(plan, id, (s) => ({ ...s, nome }));
}

export function setStructureTheme(plan: CampusPlan, id: string, tema: string): CampusPlan {
  return mapStructure(plan, id, (s) => ({ ...s, tema }));
}

export function removeStructure(plan: CampusPlan, id: string): CampusPlan {
  return { ...plan, estruturas: plan.estruturas.filter((s) => s.id !== id) };
}

export function addRoom(plan: CampusPlan, id: string, nome: string): CampusPlan {
  return mapStructure(plan, id, (s) => ({ ...s, salas: [...s.salas, { id: slug(nome, new Set(s.salas.map((r) => r.id))), nome }] }));
}

export function removeRoom(plan: CampusPlan, id: string, roomId: string): CampusPlan {
  return mapStructure(plan, id, (s) => ({ ...s, salas: s.salas.filter((r) => r.id !== roomId) }));
}

/** Liga uma pasta de projeto a uma estrutura, tirando o caminho exato de onde estava. */
export function assignProject(plan: CampusPlan, id: string, path: string): CampusPlan {
  return {
    ...plan,
    estruturas: plan.estruturas.map((s) => {
      const rest = s.projetos.filter((p) => p !== path);
      return { ...s, projetos: s.id === id ? [...rest, path] : rest };
    }),
  };
}

/** A sala que nasceu num terreno sai e vira estrutura própria ao lado, levando o tema que usava. */
export function promoteRoom(plan: CampusPlan, id: string, roomId: string): CampusPlan {
  const from = plan.estruturas.find((s) => s.id === id);
  const room = from?.salas.find((r) => r.id === roomId);
  if (!from || !room) return plan;
  const without = removeRoom(plan, id, roomId);
  const at = freeSpot(without, from.x + from.w + 2, from.y, NEW_W, NEW_H);
  if (!at) return plan;
  const newId = slug(room.nome, new Set(plan.estruturas.map((s) => s.id)));
  return {
    ...without,
    estruturas: [
      ...without.estruturas,
      { id: newId, nome: room.nome, tipo: 'predio', tema: room.tema ?? from.tema, ...at, w: NEW_W, h: NEW_H, salas: [], projetos: [] },
    ],
  };
}

function hashId(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Chave do papel de uma sessão: o título em minúsculas. Sobrevive a /clear, renovação e troca de session id. */
export function roleKey(a: Pick<AgentInfo, 'title' | 'id'>): string {
  return (a.title ?? a.id).toLowerCase();
}

/**
 * Aplica os personagens fixos: mesmo título de sessão, mesma cara e nome em todo o Habblaud. No modo salas fixas, o
 * papel sem personagem escrito no arquivo ganha nome, visual e seed determinísticos pela chave do papel (o título).
 */
export function applyCharacters(plan: CampusPlan, snap: OfficeSnapshot): OfficeSnapshot {
  const list = plan.personagens ?? [];
  if (!list.length && !plan.salasFixas) return snap;
  const byRole = new Map<string, { name: string; look: 'f' | 'm' }>();
  if (plan.salasFixas) {
    const used = new Set(list.map((p) => p.nome));
    const keys = [...new Set(snap.agents.filter((a) => a.kind === 'main' && a.title && !list.some((p) => patternMatches(p.sessao, a.title!))).map(roleKey))].sort();
    for (const k of keys) {
      const n = pickName(k, used);
      used.add(n.name);
      byRole.set(k, n);
    }
  }
  const agents = snap.agents.map((a): AgentInfo => {
    if (a.kind !== 'main' || !a.title) return a;
    const c = list.find((p) => patternMatches(p.sessao, a.title!));
    if (c) return { ...a, name: c.nome, seed: c.seed, look: c.look ?? a.look, parts: c.parts };
    const n = byRole.get(roleKey(a));
    return n ? { ...a, name: n.name, look: n.look, seed: hash32(roleKey(a)), parts: undefined } : a;
  });
  return { ...snap, agents };
}

/** Frente de um título: a do padrão mais específico (mais caracteres fixos) que casar, sem diferenciar maiúscula. */
export function frontOf(plan: CampusPlan, title: string): string | undefined {
  let best: string | undefined;
  let bestLen = -1;
  for (const f of plan.frentes ?? []) {
    const len = f.sessao.replace(/\*/g, '').length;
    if (len > bestLen && patternMatches(f.sessao.toLowerCase(), title.toLowerCase())) {
      best = f.estrutura;
      bestLen = len;
    }
  }
  return best;
}

const ilhaId = (structure: string, n: number) => `campus:${structure}:ilha-${n}`;

/**
 * Leva cada agente principal à sala dele; os subagentes vão junto, para seguirem o principal. Personagem com sala e rota
 * mandam. No modo salas fixas, o resto vai pela frente (ou ao Avulsos) e senta nas ilhas do salão, em ordem estável
 * pela chave do papel: a ilha n+1 só abre quando a n enche.
 */
function seatCharacters(plan: CampusPlan, agents: readonly AgentInfo[]): AgentInfo[] {
  const moved = new Map<string, string>();
  const pool = new Map<string, AgentInfo[]>();
  /** Escritório individual: o bloco leva o id do primeiro dos dois. */
  const room = (sala: string): string => {
    const [sid, rid] = sala.split('/');
    const st = plan.estruturas.find((e) => e.id === sid);
    const i = st?.escritorios ? st.salas.findIndex((r) => r.id === rid) : -1;
    return `campus:${sid}:${i >= 0 ? st!.salas[i - (i % 2)].id : rid}`;
  };
  for (const a of agents) {
    const c = a.kind === 'main' && a.title ? plan.personagens?.find((p) => p.sala && patternMatches(p.sessao, a.title!)) : undefined;
    if (c?.sala) moved.set(a.id, room(c.sala));
    const rota = !c && a.kind === 'main' && a.title ? plan.rotas?.find((p) => patternMatches(p.sessao, a.title!)) : undefined;
    if (rota) moved.set(a.id, room(rota.sala));
    if (plan.salasFixas && a.kind === 'main' && !moved.has(a.id)) {
      const sid = (a.title ? frontOf(plan, a.title) : undefined) ?? plan.avulsos;
      if (sid) pool.set(sid, [...(pool.get(sid) ?? []), a]);
    }
  }
  for (const [sid, list] of pool) {
    list.sort((x, y) => (roleKey(x) < roleKey(y) ? -1 : roleKey(x) > roleKey(y) ? 1 : x.id < y.id ? -1 : 1));
    list.forEach((a, i) => moved.set(a.id, ilhaId(sid, Math.floor(i / ISLAND_SEATS) + 1)));
  }
  return agents.map((a) => {
    const to = moved.get(a.id) ?? (a.parentId ? moved.get(a.parentId) : undefined);
    return to ? { ...a, roomId: to } : a;
  });
}

/** Workers (agentes principais) sentados no salão de uma frente. */
function frontWorkers(seated: readonly AgentInfo[], front: string | undefined): WorkerCounts {
  const prefix = front ? `campus:${front}:ilha-` : undefined;
  return countWorkers(seated.filter((a) => a.kind === 'main' && prefix && a.roomId.startsWith(prefix)).map((a) => a.status));
}

/** Salas fixas de uma estrutura no modo salas fixas: as do arquivo, mais as ilhas do salão (as que o arquivo pede ou os workers enchem). */
function fixedRooms(plan: CampusPlan, s: CampusStructure, seated: readonly AgentInfo[]): RoomInfo[] {
  const base = plan.temas[s.tema];
  const prefix = ilhaId(s.id, 0).slice(0, -1);
  let n = s.ilhas ?? 0;
  for (const a of seated) if (a.roomId.startsWith(prefix)) n = Math.max(n, Number(a.roomId.slice(prefix.length)) || 0);
  type Fixed = { id: string; name: string; theme: CampusTheme; offices?: boolean; bosses?: { id: string; name: string; front?: string; workers: WorkerCounts }[] };
  const rooms: Fixed[] = s.escritorios
    ? s.salas.filter((_, i) => i % 2 === 0).map((r, i) => {
        const pair = [r, s.salas[i * 2 + 1]].filter((x): x is CampusRoom => !!x);
        return { id: `campus:${s.id}:${r.id}`, name: pair.map((x) => x.nome).join(' · '), theme: plan.temas[r.tema ?? s.tema] ?? base, offices: true, bosses: pair.map((x) => ({ id: x.id, name: x.nome, front: x.frente, workers: frontWorkers(seated, x.frente) })) };
      })
    : s.salas.map((r) => ({ id: `campus:${s.id}:${r.id}`, name: r.nome, theme: plan.temas[r.tema ?? s.tema] ?? base }));
  for (let k = 1; k <= n; k++) rooms.push({ id: ilhaId(s.id, k), name: k === 1 ? s.nome : `${s.nome} ${k}`, theme: base });
  return rooms.map((r, i): RoomInfo => ({ id: r.id, name: r.name, path: '', slot: i, seed: hashId(r.id), createdAt: 0, campusTheme: r.theme, ...(r.offices ? { campusOffices: true, campusBosses: r.bosses } : {}) }));
}

/** Salão aberto dentro de uma estrutura: cada ilha sabe se a vizinha (mesmo lado do corredor, ou do outro lado) é do salão. */
function hallFlags(rooms: RoomInfo[]): RoomInfo[] {
  const open = new Set(rooms.filter((r) => /:ilha-\d+$/.test(r.id)).map((r) => r.slot));
  return rooms.map((r) => (open.has(r.slot) ? { ...r, campusHall: { l: open.has(r.slot - 2), r: open.has(r.slot + 2), x: open.has(r.slot ^ 1) } } : r));
}

/** O escritório visto de dentro de uma estrutura: as salas fixas dela, os projetos que caem nela e os seus agentes. */
export function structureView(plan: CampusPlan, snap: OfficeSnapshot, id: string): OfficeSnapshot {
  const s = plan.estruturas.find((e) => e.id === id);
  if (!s) return snap;
  const base = plan.temas[s.tema];
  if (plan.salasFixas) {
    const seated = seatCharacters(plan, snap.agents);
    // por dentro, a estrutura é só o que é dela (as áreas comuns ficam na praça): as salas ocupam a fileira da praça, do
    // lado oeste, a partir da calçada, e cada par de ilhas divide o corredor
    const placed = fixedRooms(plan, s, seated).map((r, i): RoomInfo => {
      const slot = campusSlotAt(CAMPUS_CORE_ROW + 1, CAMPUS_WEST - 1 - Math.floor(i / 2), (i % 2) as 0 | 1);
      return { ...r, slot, campusSlot: slot };
    });
    const rooms = s.salao ? hallFlags(placed) : placed;
    const ids = new Set(rooms.map((r) => r.id));
    return { ...snap, rooms, agents: seated.filter((a) => ids.has(a.roomId)) };
  }
  const fixed = s.salas.map((r, i): RoomInfo => {
    const roomId = `campus:${s.id}:${r.id}`;
    return { id: roomId, name: r.nome, path: '', slot: i, seed: hashId(roomId), createdAt: 0, campusTheme: plan.temas[r.tema ?? s.tema] ?? base };
  });
  const live = snap.rooms
    .filter((r) => structureForPath(plan, r.path)?.id === id)
    .map((r, i): RoomInfo => ({ ...r, slot: fixed.length + i, campusTheme: base }));
  const ids = new Set([...fixed, ...live].map((r) => r.id));
  return { ...snap, rooms: [...fixed, ...live], agents: seatCharacters(plan, snap.agents).filter((a) => ids.has(a.roomId)) };
}

/** Acentos que o nome da pasta perde ("preco" vira "preço"); o resto fica como está. */
const WORDS: Record<string, string> = {
  preco: 'preço', catalogo: 'catálogo', pecas: 'peças', balcao: 'balcão', manha: 'manhã', agendamento: 'agenda', cotacao: 'cotação',
  integracao: 'integração', configuracao: 'configuração', pagina: 'página', paginas: 'páginas', relatorio: 'relatório', e2e: 'E2E',
};
const MAX_LABEL = 16;

/** Pasta de trabalho em linguagem de gente: sem frente, sem número de issue, 1 a 3 palavras que cabem no rótulo. */
function humanName(tokens: string[]): string {
  let words = tokens.filter((t) => !/^\d+$/.test(t) && t.toLowerCase() !== 'amom').map((t) => WORDS[t.toLowerCase()] ?? t);
  words = words.slice(0, 3);
  while (words.length > 1 && words.join(' ').length > MAX_LABEL) words.pop();
  const text = words.join(' ');
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}

/**
 * Nome curto das salas de projeto de uma estrutura: tira o prefixo da frente ("acme-") e o trecho que todas as irmãs
 * repetem ("car-"), e escreve o que sobra em palavras. `nomes` (campo opcional "nomes" da planta) manda no nome de uma
 * pasta específica. Salas fixas só passam pela tabela de nomes.
 */
export function shortNames(rooms: RoomInfo[], structureName: string, nomes: Record<string, string> = {}): RoomInfo[] {
  const lead = structureName.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/\s+/)[0];
  const live = rooms.filter((r) => r.path);
  let toks = live.map((r) => {
    const t = r.name.split(/[-_]+/).filter(Boolean);
    const u = t.length > 1 && t[0].toLowerCase() === lead ? t.slice(1) : t;
    return u.length > 1 && (u[0] === 'car' || u[0] === 'produto') ? u.slice(1) : u;
  });
  if (toks.length > 1) {
    let k = 0;
    while (toks.every((t) => t.length > k + 1 && t[k] === toks[0][k])) k++;
    toks = toks.map((t) => t.slice(k));
  }
  const short = new Map(live.map((r, i) => [r.id, nomes[r.name] ?? (humanName(toks[i]) || 'Geral')]));
  return rooms.map((r) => (short.has(r.id) ? { ...r, name: short.get(r.id)! } : r));
}

/** Vagas reservadas por estrutura: abrir uma sala não empurra a estrutura vizinha do mesmo setor. */
const WING_SLOTS = 6;
/** Grade do campus: colunas 0-11 a oeste, 12-14 no centro e 15-26 a leste; a praça ocupa o centro da fileira 4. */
export const CAMPUS_SLOT = 10000;
export const CAMPUS_COLS = 27;
/** Ultrawide: colunas 0-11 a oeste, 12-14 no centro e 15-26 a leste. */
export const CAMPUS_WEST = 12;
export const CAMPUS_EAST = 15;
export const CAMPUS_ROWS = 9;
export const CAMPUS_CORE_ROW = 3;
export const CAMPUS_TOOLS_ROW = 5;
/** Colunas do núcleo comum (recepção/banheiros e copa/lounge), na fileira acima da praça. */
export const CAMPUS_CORE_COLS = [12, 13] as const;

export function campusSlotAt(row: number, col: number, side: 0 | 1): number {
  return CAMPUS_SLOT + row * 100 + col * 2 + side;
}

export type CampusSector = 'n' | 's' | 'l' | 'o' | 'ne' | 'no' | 'se' | 'so';

/** Até aqui do centro da praça (em células da planta) a estrutura conta como reta, não como diagonal. */
const STRAIGHT_X = 10;
const STRAIGHT_Y = 7;

/** O setor vem da posição na planta: arrastar a estrutura muda onde ela fica no escritório. */
export function campusSector(s: Pick<CampusStructure, 'x' | 'y' | 'w' | 'h'>): CampusSector {
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  const v = Math.abs(cy) <= STRAIGHT_Y ? '' : cy < 0 ? 'n' : 's';
  const h = Math.abs(cx) <= STRAIGHT_X ? '' : cx < 0 ? 'o' : v ? 'e' : 'l';
  return (v + h || 's') as CampusSector;
}

interface CampusCell {
  row: number;
  slot: number;
  /** Faixa de crescimento (fileira no setor reto, alcance no lado): estrutura nova começa numa faixa nova. */
  band: number;
}

const range = (from: number, to: number): number[] => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + i * Math.sign(to - from));

/** Vagas de um setor, de dentro para fora: a primeira é a mais perto da praça. */
export function campusCells(sector: CampusSector): number[] {
  return sectorCells(sector).map((c) => c.slot);
}

function sectorCells(sector: CampusSector): CampusCell[] {
  const north = sector[0] === 'n';
  const south = sector[0] === 's';
  const rows = north ? range(CAMPUS_CORE_ROW, 0) : south ? range(CAMPUS_TOOLS_ROW, CAMPUS_ROWS - 1) : [4];
  const west = sector.endsWith('o');
  const east = sector.endsWith('e') || sector === 'l';
  const cols = west ? range(CAMPUS_WEST - 1, 0) : east ? range(CAMPUS_EAST, CAMPUS_COLS - 1) : range(CAMPUS_WEST, CAMPUS_EAST - 1);
  const center = !west && !east;
  const out: (CampusCell & { key: number[] })[] = [];
  rows.forEach((row, j) =>
    cols.forEach((col, i) => {
      // o lado do corredor virado para a praça vem primeiro
      for (const side of north ? ([1, 0] as const) : ([0, 1] as const)) {
        const near = side === (north ? 1 : 0) ? 0 : 1;
        // a tela é mais larga que alta: os lados crescem duas colunas para cada fileira
        // ultrawide: os lados enchem uma fileira coluna a coluna, para fora; cada estrutura começa numa coluna nova
        const deep = j >= 1 ? 1 : 0;
        const key = center ? [j, near, i] : [deep, i, j, near];
        out.push({ row, slot: campusSlotAt(row, col, side), key, band: center ? j : deep * 100 + i });
      }
    }),
  );
  out.sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2] || (a.key[3] ?? 0) - (b.key[3] ?? 0));
  return out;
}

const SECTORS: readonly CampusSector[] = ['ne', 'no', 'se', 'so', 'l', 'o', 'n', 's'];

/**
 * Campus único: praça central com o núcleo comum acima dela e oito setores em volta, cada um crescendo para fora. A
 * estrutura mais perto do centro fica mais perto da praça. Projetos sem estrutura vão à diagonal mais vazia. Só muda
 * o que o navegador desenha.
 */
export function campusView(plan: CampusPlan, snap: OfficeSnapshot): OfficeSnapshot {
  const rooms: RoomInfo[] = [];
  const cells = new Map(SECTORS.map((s) => [s, sectorCells(s)]));
  const next = new Map<CampusSector, number>();
  const taken = new Set<number>();
  /** Vaga livre no setor; setor cheio passa para o próximo, para nenhuma sala ficar de fora. */
  const claim = (sector: CampusSector, from: number): number | undefined => {
    const slot = cells.get(sector)!.slice(from).find((c) => !taken.has(c.slot))?.slot;
    if (slot !== undefined) return slot;
    for (const s of SECTORS) {
      const other = cells.get(s)!.find((c) => !taken.has(c.slot));
      if (other) return other.slot;
    }
    return undefined;
  };
  const wing = (group: RoomInfo[], sector: CampusSector) => {
    if (!group.length) return;
    const from = next.get(sector) ?? 0;
    group.forEach((r) => {
      const slot = claim(sector, from);
      if (slot === undefined) return;
      taken.add(slot);
      rooms.push({ ...r, slot, campusSlot: slot });
    });
    const list = cells.get(sector)!;
    let end = from + Math.max(WING_SLOTS, group.length + (group.length % 2));
    // setor reto: a próxima estrutura começa em outra fileira
    while (end < list.length && list[end].band === list[end - 1]?.band) end++;
    next.set(sector, end);
  };
  const dist = (s: CampusStructure) => Math.hypot(s.x + s.w / 2, s.y + s.h / 2);
  const seated = seatCharacters(plan, snap.agents);
  [...plan.estruturas]
    .sort((a, b) => dist(a) - dist(b))
    .forEach((s) => wing(shortNames(structureView(plan, snap, s.id).rooms, s.nome, (plan as { nomes?: Record<string, string> }).nomes).map((r) => ({ ...r, campusGroup: s.nome })), campusSector(s)));
  const emptiest = (['ne', 'no', 'se', 'so'] as const).reduce((a, b) => ((next.get(b) ?? 0) < (next.get(a) ?? 0) ? b : a));
  // salas fixas: nenhuma sala nasce da pasta; quem não tem frente vai ao Avulsos
  if (!plan.salasFixas) wing(snap.rooms.filter((r) => !structureForPath(plan, r.path)), emptiest);
  // salão aberto: cada sala sabe se o vizinho é do mesmo salão (sem atravessar os passeios entre os grupos de colunas)
  const halls = new Set(plan.estruturas.filter((s) => s.salao).map((s) => s.nome));
  const bySlot = new Map(rooms.map((r) => [r.slot, r]));
  const group = (col: number) => (col < CAMPUS_WEST ? 0 : col < CAMPUS_EAST ? 1 : 2);
  const same = (r: RoomInfo, slot: number, col: number, col2: number) => {
    const o = bySlot.get(slot);
    return !!o && o.campusGroup === r.campusGroup && group(col) === group(col2);
  };
  const out = rooms.map((r) => {
    if (!r.campusGroup || !halls.has(r.campusGroup)) return r;
    const rel = r.slot - CAMPUS_SLOT;
    const col = Math.floor((rel % 100) / 2);
    return { ...r, campusHall: { l: col > 0 && same(r, r.slot - 2, col, col - 1), r: same(r, r.slot + 2, col, col + 1), x: same(r, r.slot ^ 1, col, col) } };
  });
  return { ...snap, rooms: out, agents: seated };
}
