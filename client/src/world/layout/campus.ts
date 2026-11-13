// Campus: praça central, núcleo comum acima dela, passeios e corredores das fileiras onde há sala. Coordenadas fixas:
// uma sala nova nunca empurra as outras, só amplia a área desenhada.
import { CAMPUS_CORE_COLS, CAMPUS_CORE_ROW, CAMPUS_EAST, CAMPUS_WEST } from '../../../../shared/campus';
import { BUILDING_H, CAMPUS_ROW_H, CAMPUS_TRUNK_W, COL_W, CORRIDOR_H, CORRIDOR_Y } from '../constants';
import { AreaBuilder } from './builder';
import { CORRIDOR_ID } from './corridor';
import { campusColX, campusRowY, campusSlotCol, campusSlotRow, isCampusSlot } from './geometry';
import type { AreaLayout, TileRect } from './types';

/** Fileira de salas de um dos três grupos de colunas (oeste, centro, leste), ligada a um passeio. */
export interface CampusBand {
  row: number;
  first: number;
  last: number;
}

const RUNNERS = ['#8b9bb0', '#8597ab', '#909fb3'] as const;

export const CAMPUS_CENTER_X = campusColX(CAMPUS_WEST);
const CENTER_W = 3 * COL_W;
const WEST_TRUNK_X = CAMPUS_CENTER_X - CAMPUS_TRUNK_W;
const EAST_TRUNK_X = CAMPUS_CENTER_X + CENTER_W;
const PLAZA_Y = campusRowY(CAMPUS_CORE_ROW) + BUILDING_H;
const PLAZA_H = CAMPUS_ROW_H + 4;
export const PLAZA: TileRect = { x: CAMPUS_CENTER_X, y: PLAZA_Y, w: CENTER_W, h: PLAZA_H };
/** Os canteiros dos cantos agora são as salas do núcleo (render experimental). */
export const PLAZA_BEDS = [] as const;
const FOUNTAIN = { w: 16, h: 9 };

export function campusBands(slots: Iterable<number>): CampusBand[] {
  const bands = new Map<string, CampusBand>();
  const add = (row: number, col: number) => {
    const group = col < CAMPUS_WEST ? 'o' : col < CAMPUS_EAST ? 'c' : 'l';
    const key = `${row}:${group}`;
    const cur = bands.get(key) ?? (group === 'o' ? { row, first: col, last: CAMPUS_WEST - 1 } : group === 'c' ? { row, first: CAMPUS_WEST, last: CAMPUS_EAST - 1 } : { row, first: CAMPUS_EAST, last: col });
    cur.first = Math.min(cur.first, col);
    cur.last = Math.max(cur.last, col);
    bands.set(key, cur);
  };
  add(CAMPUS_CORE_ROW, CAMPUS_CORE_COLS[0]);
  for (const s of slots) if (isCampusSlot(s)) add(campusSlotRow(s), campusSlotCol(s));
  return [...bands.values()].sort((a, b) => a.row - b.row || a.first - b.first);
}

export function bandRect(b: CampusBand): TileRect {
  const x = campusColX(b.first);
  return { x, y: campusRowY(b.row), w: campusColX(b.last) + COL_W - x, h: BUILDING_H };
}

export function isCoreCell(row: number, col: number): boolean {
  return row === CAMPUS_CORE_ROW && (CAMPUS_CORE_COLS as readonly number[]).includes(col);
}

/** Corredor de uma fileira: aberto para o passeio do lado da praça, com vidro na ponta de fora. */
export function layoutBandCorridor(band: CampusBand): AreaLayout {
  const r = bandRect(band);
  const core = band.row === CAMPUS_CORE_ROW && band.first === CAMPUS_WEST;
  const id = core ? CORRIDOR_ID : `${CORRIDOR_ID}:${band.row}:${band.first}`;
  const b = new AreaBuilder(id, 'corridor', { x: r.x, y: r.y + CORRIDOR_Y, w: r.w, h: CORRIDOR_H });
  b.floor('concrete', 0, 0, r.w, CORRIDOR_H, 800 + band.row);
  const glass = band.first < CAMPUS_WEST ? 0 : band.last >= CAMPUS_EAST ? r.w - 1 : -1;
  if (glass >= 0) for (let ly = 0; ly < CORRIDOR_H; ly++) b.furn('glass_partition', glass, ly, ly === 0 || ly === CORRIDOR_H - 1 ? 'end' : 'v', { order: 0.1 });
  b.walk(glass === 0 ? 1 : 0, 0, glass >= 0 ? r.w - 1 : r.w, CORRIDOR_H);
  for (let c = 0; c * COL_W < r.w; c++) {
    const x = c * COL_W;
    b.rug(x + 2, 1.95, COL_W - 4, 1.1, RUNNERS[c % RUNNERS.length], 820 + band.row * 16 + c);
    b.spot('talk', x + 5, 2, 'right', { group: `talk:${id}:${c}`, dx: -1 });
    b.spot('talk', x + 6, 2, 'left', { group: `talk:${id}:${c}`, dx: 1 });
  }
  return b.build();
}

/** Praça: piso de pedra, fonte no meio e, nos quatro cantos, Recepção, Copa, Banheiros e Lounge (render experimental). */
export function layoutPlaza(): AreaLayout {
  const b = new AreaBuilder('core:praca', 'corridor', PLAZA);
  b.floor('sidewalk', 0, 0, PLAZA.w, PLAZA.h, 901);
  b.walk(0, 0, PLAZA.w, PLAZA.h);
  const blocked: TileRect[] = coreCorners().map(([dx, dy]) => ({ x: dx, y: dy, w: COL_W, h: 12 }));
  const fx = Math.floor((PLAZA.w - FOUNTAIN.w) / 2);
  const fy = Math.floor((PLAZA.h - FOUNTAIN.h) / 2);
  blocked.push({ x: PLAZA.x + fx, y: PLAZA.y + fy, w: FOUNTAIN.w, h: FOUNTAIN.h });
  b.area.blocked = blocked;
  const benches = [
    [fx - 7, fy + 3],
    [fx + FOUNTAIN.w + 5, fy + 3],
    [fx + 7, fy - 5],
    [fx + 7, fy + FOUNTAIN.h + 2],
  ] as const;
  benches.forEach(([x, y], i) => {
    const bench = b.furn('bench', x, y, undefined, { order: 0.5 });
    for (let k = 0; k < 2; k++) b.seat('bench', 'bench', x + k, y, 'down', undefined, { noFurniture: true, furnitureId: bench });
    b.spot('talk', x, y + 3, 'right', { group: `talk:praca:${i}`, dx: -1 });
    b.spot('talk', x + 1, y + 3, 'left', { group: `talk:praca:${i}`, dx: 1 });
  });
  return b.build();
}

/** Canto (x, y em tiles do mundo) de cada sala do núcleo dentro da praça: recepção, banheiros, copa, lounge. */
export function coreCorners(): [number, number][] {
  const top = PLAZA.y;
  const bottom = PLAZA.y + PLAZA.h - 12;
  return [
    [PLAZA.x, top],
    [PLAZA.x, bottom],
    [PLAZA.x + PLAZA.w - COL_W, top],
    [PLAZA.x + PLAZA.w - COL_W, bottom],
  ];
}

/** Avenida horizontal de ponta a ponta, na altura do meio da praça (variações 2 e 4). */
export function layoutAvenue(left: number, right: number): AreaLayout[] {
  const y = PLAZA.y + Math.floor(PLAZA.h / 2) - 3;
  const parts: [number, number][] = [
    [left, WEST_TRUNK_X],
    [EAST_TRUNK_X + CAMPUS_TRUNK_W, right],
  ];
  return parts
    .filter(([a, z]) => z > a)
    .map(([a, z], i) => {
      const b = new AreaBuilder(`core:avenida${i}`, 'corridor', { x: a, y, w: z - a, h: 6 });
      b.floor('sidewalk', 0, 0, z - a, 6, 930 + i);
      b.walk(0, 0, z - a, 6);
      return b.build();
    });
}

export function fountainBase(): { x: number; y: number } {
  return { x: PLAZA.x + PLAZA.w / 2, y: PLAZA.y + Math.floor((PLAZA.h - FOUNTAIN.h) / 2) + FOUNTAIN.h };
}

/** Passeios verticais dos dois lados da praça: todo corredor chega a um deles, e a praça liga os dois. */
export function layoutTrunks(top: number, bottom: number): AreaLayout[] {
  return [WEST_TRUNK_X, EAST_TRUNK_X].map((x, i) => {
    const b = new AreaBuilder(`core:passeio${i}`, 'corridor', { x, y: top, w: CAMPUS_TRUNK_W, h: bottom - top });
    b.floor('sidewalk', 0, 0, CAMPUS_TRUNK_W, bottom - top, 910 + i);
    b.walk(0, 0, CAMPUS_TRUNK_W, bottom - top);
    return b.build();
  });
}

/** O núcleo comum, desenhado na origem, transladado para cima da praça (mesmos ids). */
export function shiftArea(a: AreaLayout, dx: number, dy: number): AreaLayout {
  const px = dx * 16;
  const py = dy * 16;
  const rect = (r: TileRect): TileRect => ({ ...r, x: r.x + dx, y: r.y + dy });
  const doors = (d?: { x: number; w: number }[]) => d?.map((o) => ({ ...o, x: o.x + px }));
  return {
    ...a,
    rect: rect(a.rect),
    floors: a.floors.map((f) => ({ ...f, x: f.x + px, y: f.y + py })),
    rugs: a.rugs.map((f) => ({ ...f, x: f.x + px, y: f.y + py })),
    walls: a.walls.map((w) => (w.kind === 'cap' ? { ...w, x: w.x + px, y: w.y + py } : { ...w, x: w.x + px, y: w.y + py, doorways: doors(w.doorways) })),
    wallItems: a.wallItems.map((w) => ({ ...w, cx: w.cx + px, baseY: w.baseY + py })),
    furniture: a.furniture.map((f) => ({ ...f, tx: f.tx + dx, ty: f.ty + dy })),
    spots: a.spots.map((s) => ({ ...s, tx: s.tx + dx, ty: s.ty + dy, x: s.x + px, y: s.y + py, sortY: s.sortY === undefined ? undefined : s.sortY + py })),
    walkable: a.walkable.map(rect),
    blocked: a.blocked?.map(rect),
    door: a.door && rect(a.door),
    shade: a.shade && { ...a.shade, x: a.shade.x + px, y: a.shade.y + py },
  };
}
