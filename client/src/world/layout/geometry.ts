// Geometria do prédio: mapeamento de slots, colunas e retângulos. Puro e testável.
import { CAMPUS_COLS, CAMPUS_EAST, CAMPUS_SLOT, CAMPUS_WEST } from '../../../../shared/campus';
import { BUILDING_H, CAMPUS_ROW_H, CAMPUS_TRUNK_W, COL_W, CORE_COLS, CORRIDOR_H, CORRIDOR_Y, NORTH_Y, ROOM_H, SOUTH_Y, TILE } from '../constants';
import type { TileRect } from './types';

export type Side = 'north' | 'south';

/** Vaga da grade fixa do campus (ver shared/campus.ts). */
export function isCampusSlot(slot: number): boolean {
  return slot >= CAMPUS_SLOT;
}

export function campusSlotRow(slot: number): number {
  return Math.floor((slot - CAMPUS_SLOT) / 100);
}

export function campusSlotCol(slot: number): number {
  return Math.floor(((slot - CAMPUS_SLOT) % 100) / 2);
}

/** Tile x de uma coluna do campus: os passeios separam o centro dos lados. */
export function campusColX(col: number): number {
  return col * COL_W + (col >= CAMPUS_WEST ? CAMPUS_TRUNK_W : 0) + (col >= CAMPUS_EAST ? CAMPUS_TRUNK_W : 0);
}

export function campusRowY(row: number): number {
  return row * CAMPUS_ROW_H;
}

/** Largura da grade do campus, em colunas inteiras. */
export const CAMPUS_GRID_COLS = CAMPUS_COLS + 1;

/** Coluna do prédio (0 = núcleo A) ocupada por um slot de sala de projeto. */
export function slotColumn(slot: number): number {
  return CORE_COLS + Math.floor(Math.max(0, slot) / 2);
}

/** Slot par = norte do corredor; ímpar = sul. */
export function slotSide(slot: number): Side {
  return Math.max(0, slot) % 2 === 0 ? 'north' : 'south';
}

/** Retângulo (tiles) de uma sala em uma coluna/lado. */
export function cellRect(col: number, side: Side): TileRect {
  return { x: col * COL_W, y: side === 'north' ? NORTH_Y : SOUTH_Y, w: COL_W, h: ROOM_H };
}

export function slotRect(slot: number): TileRect {
  if (isCampusSlot(slot)) return { x: campusColX(campusSlotCol(slot)), y: campusRowY(campusSlotRow(slot)) + (slotSide(slot) === 'north' ? NORTH_Y : SOUTH_Y), w: COL_W, h: ROOM_H };
  return cellRect(slotColumn(slot), slotSide(slot));
}

/** Slot correspondente a uma coluna/lado de projeto (inverso de slotColumn/slotSide). */
export function slotAt(col: number, side: Side): number {
  return (col - CORE_COLS) * 2 + (side === 'north' ? 0 : 1);
}

/** Total de colunas do prédio para um conjunto de slots em uso (mínimo: 1 coluna de projeto). */
export function columnsFor(slots: Iterable<number>): number {
  let maxCol = 0;
  for (const s of slots) {
    if (isCampusSlot(s)) return CAMPUS_GRID_COLS;
    maxCol = Math.max(maxCol, Math.floor(Math.max(0, s) / 2));
  }
  return CORE_COLS + maxCol + 1;
}

export function corridorRect(cols: number): TileRect {
  return { x: 0, y: CORRIDOR_Y, w: cols * COL_W, h: CORRIDOR_H };
}

export function buildingRect(cols: number): TileRect {
  return { x: 0, y: 0, w: cols * COL_W, h: BUILDING_H };
}

export function rectPx(r: TileRect): { x: number; y: number; w: number; h: number } {
  return { x: r.x * TILE, y: r.y * TILE, w: r.w * TILE, h: r.h * TILE };
}

export function inRect(r: TileRect, tx: number, ty: number): boolean {
  return tx >= r.x && ty >= r.y && tx < r.x + r.w && ty < r.y + r.h;
}
