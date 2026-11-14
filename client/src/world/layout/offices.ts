// Escritório individual (ala de diretoria do campus): um chefe por sala, com 1 mesa, 2 poltronas de visita e o quadro
// de métricas. Fica no meio de uma vaga de sala (16x12).
import { type RoomTheme, type WallStyle } from '../../art/api';
import { DOOR_W, DOOR_X, TILE } from '../constants';
import { AreaBuilder } from './builder';
import { slotRect, slotSide } from './geometry';
import type { AreaLayout } from './types';

export interface OfficesInput {
  id: string;
  slot: number;
  seed: number;
}

export function layoutOffices(room: OfficesInput, theme: RoomTheme): AreaLayout {
  const rect = slotRect(room.slot);
  const north = slotSide(room.slot) === 'north';
  const b = new AreaBuilder(room.id, 'room', rect);
  const area = b.area;
  area.side = north ? 'north' : 'south';
  const wall: WallStyle = theme.wall;
  const door = { lx: DOOR_X, w: DOOR_W };

  b.floor('marble', 0, 0, 16, 12, room.seed);
  area.floorTint = theme.carpet;
  // um tapete sob a mesa e um tapetinho na entrada
  b.rug(4.5, 3.5, 7, 5, theme.carpet, room.seed);
  b.rug(DOOR_X - 0.25, north ? 9.5 : 2, DOOR_W + 0.5, 1.25, theme.carpet2, room.seed + 2);

  // ---- paredes
  if (north) {
    b.face(0.5, 15, wall);
    b.south(0.5, 15, 11, wall, [door]);
  } else {
    b.face(0.5, 15, wall, [door]);
    b.south(0.5, 15, 11, { ...wall, exterior: true });
    b.wall('door_frame', DOOR_X + DOOR_W / 2, undefined, { order: 0.05 });
  }
  b.cap(0, 0, 0.5, 12, wall);
  b.cap(15.5, 0, 0.5, 12, wall);

  // ---- caminhabilidade
  b.walk(1, 2, 14, 9);
  area.door = north ? { x: rect.x + DOOR_X, y: rect.y + 11, w: DOOR_W, h: 1 } : { x: rect.x + DOOR_X, y: rect.y, w: DOOR_W, h: 2 };
  b.walk(area.door.x - rect.x, area.door.y - rect.y, area.door.w, area.door.h);

  // ---- parede: placa à direita e quadro de métricas do chefe
  area.signId = b.wall('sign', north ? 13 : 13.5, undefined, { order: 0.95 });
  b.wall('metric_board', north ? 6 : 5, '0', { order: 0.6 });
  if (north) {
    b.wall('light_switch', DOOR_X - 0.5, 'on', { ly: 12, on: 'south', order: 0.8 });
    b.spot('switch', DOOR_X - 1, 10, 'down', { dy: -1 });
  } else {
    b.wall('light_switch', DOOR_X - 0.5, 'on', { order: 0.8 });
    b.spot('switch', DOOR_X - 1, 2, 'up', { dy: -3 });
  }

  // ---- mesa de frente para a câmera, estante, planta e cantinho de visita
  const back = b.furn('desk_back', 7, 5, theme.deskVariant, { order: 0.35, seat: 'N0' });
  b.seat('desk', 'office_chair_front', 7, 4, 'down', theme.chairVariant, { dx: TILE / 2, deskId: back, rank: 1, side: 'N', order: 0.55 });
  b.furn('bookshelf', 1, 2, undefined, { order: 0.25 });
  // duas poltronas de visita e uma luminária, fora da passagem da porta
  b.seat('nook', 'armchair', 5, 8, 'up', 'up', { order: 0.65 });
  b.seat('nook', 'armchair', 10, 8, 'up', 'up', { order: 0.66 });
  b.furn('floor_lamp', 14, 8, undefined, { order: 0.34 });
  b.spot('stand', 12, 6, 'left');

  const p = { x: rect.x * TILE, y: rect.y * TILE, w: rect.w * TILE, h: rect.h * TILE };
  area.shade = north ? { x: p.x, y: p.y, w: p.w, h: p.h - TILE } : { x: p.x, y: p.y, w: p.w, h: p.h };
  return b.build();
}
