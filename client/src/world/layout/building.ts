// Montagem do prédio: núcleo + corredor + salas de projeto -> grade de caminhabilidade e spots.
import { FURNITURE } from '../../art/api';
import { CAMPUS_CORE_COLS, CAMPUS_CORE_ROW, CAMPUS_EAST, CAMPUS_ROWS, CAMPUS_WEST } from '../../../../shared/campus';
import { BUILDING_H, COL_W } from '../constants';
import { BLOCKED, FREE, SEAT, WalkGrid } from '../path/grid';
import { furnitureBlocks, furnitureIsSeat } from './builder';
import { layoutCafe, layoutLounge, layoutReception, layoutRestroom } from './core';
import { bandRect, campusBands, coreCorners, layoutAvenue, layoutBandCorridor, layoutPlaza, layoutTrunks, PLAZA, shiftArea, type CampusBand } from './campus';
import { AVENIDA } from '../../../../shared/variante';
import { COL_W as CW, NORTH_Y, SOUTH_Y } from '../constants';
import { CORRIDOR_ID, layoutCorridor } from './corridor';
import { buildingRect, campusColX, campusRowY, isCampusSlot } from './geometry';
import type { AreaLayout, SpotDef, TileRect } from './types';

export interface BuildingLayout {
  cols: number;
  rect: TileRect;
  core: AreaLayout[];
  corridor: AreaLayout;
  rooms: AreaLayout[];
  grid: WalkGrid;
  spots: SpotDef[];
  /** Campus: fileiras em uso. A chave muda quando a área desenhada precisa ser refeita. */
  campus?: { bands: CampusBand[]; key: string };
}

let coreCache: AreaLayout[] | null = null;

/** Áreas fixas do núcleo (calculadas uma vez). */
export function coreAreas(): AreaLayout[] {
  return (coreCache ??= [layoutReception(), layoutRestroom(), layoutCafe(), layoutLounge()]);
}

/** Marca na grade as células caminháveis de uma área, os bloqueios e os assentos. */
export function paintArea(grid: WalkGrid, area: AreaLayout): void {
  for (const r of area.walkable) grid.fill(r.x, r.y, r.w, r.h, FREE);
  for (const r of area.blocked ?? []) grid.fill(r.x, r.y, r.w, r.h, BLOCKED);
  for (const f of area.furniture) {
    const def = FURNITURE[f.kind];
    if (def.mount !== 'floor') continue;
    const { w, h } = def.footprint;
    if (furnitureBlocks(f.kind)) grid.fill(f.tx, f.ty, w, h, BLOCKED);
    else if (furnitureIsSeat(f.kind)) {
      for (let y = f.ty; y < f.ty + h; y++) for (let x = f.tx; x < f.tx + w; x++) if (grid.get(x, y) === FREE) grid.set(x, y, SEAT);
    }
  }
}

export function buildWalkGrid(cols: number, areas: readonly AreaLayout[], version = 0, h = BUILDING_H): WalkGrid {
  const grid = new WalkGrid(cols * COL_W, h, version);
  for (const a of areas) paintArea(grid, a);
  return grid;
}

export function assembleBuilding(cols: number, rooms: readonly AreaLayout[], version = 0, slots: readonly number[] = []): BuildingLayout {
  if (slots.some(isCampusSlot)) return assembleCampus(cols, rooms, version, slots);
  const core = coreAreas();
  const corridor = layoutCorridor(cols);
  const all = [...core, corridor, ...rooms];
  const grid = buildWalkGrid(cols, all, version);
  const spots: SpotDef[] = [];
  for (const a of all) spots.push(...a.spots);
  return { cols, rect: buildingRect(cols), core, corridor, rooms: [...rooms], grid, spots };
}

let campusCoreCache: AreaLayout[] | null = null;

function assembleCampus(cols: number, rooms: readonly AreaLayout[], version: number, slots: readonly number[]): BuildingLayout {
  const bands = campusBands(slots);
  // praça primeiro: as salas do núcleo, pintadas depois, abrem o próprio piso por cima do bloqueio dela
  const shifted = (campusCoreCache ??= [
    layoutPlaza(),
    ...coreAreas().map((a, i) => {
      const [x, y] = coreCorners()[i];
      return shiftArea(a, x - a.rect.x, y - (a.rect.y === NORTH_Y ? NORTH_Y : SOUTH_Y));
    }),
  ]);
  void CW;
  void campusColX(CAMPUS_CORE_COLS[0]);
  const rects = [...bands.map(bandRect), PLAZA];
  const top = Math.min(...rects.map((r) => r.y));
  const bottom = Math.max(...rects.map((r) => r.y + r.h));
  const corridors = bands.map(layoutBandCorridor);
  const corridor = corridors.find((c) => c.id === CORRIDOR_ID)!;
  const left = Math.min(...rects.map((r) => r.x)) - (bands.some((b) => b.first < CAMPUS_WEST) ? 0 : 6);
  const right = Math.max(...rects.map((r) => r.x + r.w)) + (bands.some((b) => b.last >= CAMPUS_EAST) ? 0 : 6);
  const core = [...(AVENIDA() ? layoutAvenue(left, right) : []), ...shifted, ...layoutTrunks(top, bottom), ...corridors.filter((c) => c !== corridor)];
  const all = [...core, corridor, ...rooms];
  const grid = buildWalkGrid(cols, all, version, campusRowY(CAMPUS_ROWS));
  const spots: SpotDef[] = [];
  for (const a of all) spots.push(...a.spots);
  const key = `campus:${bands.map((b) => `${b.row}.${b.first}.${b.last}`).join(',')}`;
  return { cols, rect: { x: left, y: top, w: right - left, h: bottom - top }, core, corridor, rooms: [...rooms], grid, spots, campus: { bands, key } };
}
