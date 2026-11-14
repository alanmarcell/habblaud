// Bloco de dois escritórios individuais (ala de diretoria do campus): cada chefe tem uma mesa e um cantinho para 1 ou
// 2 visitas (subagente ou reunião). O bloco ocupa uma vaga de sala (16x12) e é uma sala só para o simulador; um
// tapume de vidro separa os dois escritórios e deixa a passagem junto à porta.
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
  // um tapete sob cada mesa e um tapetinho na entrada
  b.rug(1.5, 3.5, 6, 4, theme.carpet, room.seed);
  b.rug(8.5, 3.5, 6, 4, theme.carpet, room.seed + 1);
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
  // tapume entre os dois escritórios: sobe até a mureta e deixa livre o trecho da porta
  const [py, ph] = north ? [0, 8.5] : [3.5, 8.5];
  b.cap(7.75, py, 0.5, ph, wall);

  // ---- caminhabilidade
  b.walk(1, 2, 14, 9);
  area.door = north ? { x: rect.x + DOOR_X, y: rect.y + 11, w: DOOR_W, h: 1 } : { x: rect.x + DOOR_X, y: rect.y, w: DOOR_W, h: 2 };
  b.walk(area.door.x - rect.x, area.door.y - rect.y, area.door.w, area.door.h);

  // ---- parede: placa no meio, quadro de cada chefe e janela
  area.signId = b.wall('sign', north ? 8 : 10.5, undefined, { order: 0.95 });
  // quadro de métricas de cada chefe (o variant guarda o lado: 0 = esquerda, 1 = direita)
  b.wall('metric_board', north ? 4.75 : 4.5, '0', { order: 0.6 });
  b.wall('metric_board', north ? 11.25 : 13.5, '1', { order: 0.6 });
  if (north) {
    b.wall('light_switch', DOOR_X - 0.5, 'on', { ly: 12, on: 'south', order: 0.8 });
    b.spot('switch', DOOR_X - 1, 10, 'down', { dy: -1 });
  } else {
    b.wall('light_switch', DOOR_X - 0.5, 'on', { order: 0.8 });
    b.spot('switch', DOOR_X - 1, 2, 'up', { dy: -3 });
  }

  // ---- um escritório de cada lado: mesa de frente para a câmera, estante, planta e cantinho de visita
  for (const [i, x0] of [[0, 1], [1, 8.5]] as const) {
    const dx = Math.floor(x0 + 2);
    const back = b.furn('desk_back', dx, 5, theme.deskVariant, { order: 0.35 + i * 0.05, seat: `N${i}` });
    b.seat('desk', 'office_chair_front', dx, 4, 'down', theme.chairVariant, { dx: TILE / 2, deskId: back, rank: 1 + i, side: 'N', order: 0.55 + i * 0.03 });
    // no lado sul, o quadro da direita ocupa a parede até o canto: sem estante ali
    if (north || !i) b.furn('bookshelf', i ? 13 : 1, 2, undefined, { order: 0.25 });
    // cantinho de visita: duas poltronas e uma luminária, fora da passagem da porta
    const lx = i ? 10 : 2;
    b.seat('nook', 'armchair', lx, 8, 'up', 'up', { order: 0.65 + i * 0.01 });
    b.seat('nook', 'armchair', lx + 2, 8, 'up', 'up', { order: 0.66 + i * 0.01 });
    b.furn('floor_lamp', i ? 14 : 1, 8, undefined, { order: 0.34 });
    b.spot('stand', i ? 13 : 6, 6, i ? 'left' : 'right');
  }

  const p = { x: rect.x * TILE, y: rect.y * TILE, w: rect.w * TILE, h: rect.h * TILE };
  area.shade = north ? { x: p.x, y: p.y, w: p.w, h: p.h - TILE } : { x: p.x, y: p.y, w: p.w, h: p.h };
  return b.build();
}
