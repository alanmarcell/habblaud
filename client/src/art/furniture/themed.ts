// Móveis de tema por frente (salas coletivas do campus): oficina, estúdio, vendas, atendimento, criação e adega.
// Mesma convenção de office.ts/wall.ts: móvel de chão em coordenadas do footprint (base em y = h*TILE), item de
// parede em coordenadas de parede (y = 0 é o rodapé, a face vai até -32).
import { ramp } from '../core/color';
import { floorSheet, rectAt, wallSheet, type BufFurniture } from '../core/sprite';
import type { PixelBuf } from '../core/pixbuf';
import { ACCENTS, M, contact, frontFace, topFace } from './kit';

function wallShadow(b: PixelBuf, x: number, y: number, w: number, h: number): void {
  for (let yy = y + 1; yy <= y + h; yy++) b.under(x + w, yy, 'rgba(30,34,52,0.16)');
  for (let xx = x + 1; xx <= x + w; xx++) b.under(xx, y + h, 'rgba(30,34,52,0.16)');
}

function frame(b: PixelBuf, x: number, y: number, w: number, h: number, f = ramp('#c89b5c', 0.07)): void {
  b.rect(x, y, w, h, f.base);
  b.hline(x, x + w - 1, y, f.hi);
  b.vline(x, y, y + h - 1, f.lt);
  b.vline(x + w - 1, y, y + h - 1, f.dk);
  b.hline(x, x + w - 1, y + h - 1, f.dk);
}

// ------------------------------------------------------------------ oficina

export function tireStack(): BufFurniture {
  const s = floorSheet(1, 1, 8);
  const b = s.buf;
  for (const [i, y] of [[0, 9], [1, 5], [2, 1]] as const) {
    b.ellipse(8, y + 4, 6, 3, '#1d1f24');
    b.ellipse(8, y + 3, 6, 3, '#2d3038');
    b.ellipse(8, y + 3, 2, 1, i === 2 ? '#8a919d' : '#3b3f49');
    b.hline(4, 12, y + 2, '#454a56');
  }
  b.outline();
  contact(b, 1, 13, 14, 3, 0.25);
  return { base: s };
}

export function toolBench(): BufFurniture {
  const s = floorSheet(2, 1, 14);
  const b = s.buf;
  const top = ramp('#8a6a4a', 0.06);
  topFace(b, 1, 0, 30, 5, top);
  frontFace(b, 1, 5, 30, 11, M.steelDark);
  for (const x of [4, 18]) {
    b.rect(x, 7, 10, 6, M.steel.base);
    b.hline(x, x + 9, 7, M.steel.hi);
    b.rect(x + 4, 9, 3, 1, '#2d3038');
  }
  // ferramentas em cima: chave inglesa, martelo e lata de óleo
  b.line(4, -3, 11, 0, '#aeb6c2', 1);
  b.rect(11, -4, 3, 3, '#aeb6c2');
  b.rect(18, -3, 5, 1, '#6b4226');
  b.rect(22, -5, 4, 3, '#5a5f6b');
  b.rect(27, -6, 3, 6, '#e05a5a');
  b.hline(27, 29, -6, '#f2c14e');
  b.outline();
  contact(b, 0, 14, 32, 4, 0.22);
  return { base: s };
}

export function carLift(): BufFurniture {
  const s = floorSheet(3, 2, 22);
  const b = s.buf;
  // colunas do elevador de carro e plataforma
  for (const x of [2, 44]) {
    b.rect(x, -18, 3, 46, M.steelDark.base);
    b.vline(x, -18, 27, M.steel.hi);
  }
  b.rect(1, 20, 46, 6, '#5a5f6b');
  b.hline(1, 46, 20, '#8a919d');
  b.rect(6, 12, 36, 8, '#2d3038');
  // carro vermelho visto de frente, suspenso
  const red = ramp('#d8453c', 0.07);
  b.rect(10, 0, 28, 10, red.base);
  b.hline(10, 37, 0, red.hi);
  b.hline(10, 37, 9, red.dk);
  b.rect(14, -8, 20, 9, red.lt);
  b.rect(16, -6, 16, 6, '#9fd3f0');
  b.line(24, -6, 24, -1, '#e8f4fb');
  b.rect(11, 5, 4, 2, '#f6e08a');
  b.rect(33, 5, 4, 2, '#f6e08a');
  for (const x of [11, 33]) {
    b.rect(x, 8, 5, 5, '#1d1f24');
    b.rect(x + 1, 9, 3, 3, '#8a919d');
  }
  b.outline();
  contact(b, 0, 28, 48, 4, 0.25);
  return { base: s };
}

// ------------------------------------------------------------------ estúdio (Audiovisual)

export function cameraTripod(): BufFurniture {
  const s = floorSheet(1, 1, 18);
  const b = s.buf;
  b.line(8, 3, 3, 15, '#3a3f4b');
  b.line(8, 3, 13, 15, '#3a3f4b');
  b.line(8, 3, 8, 15, '#4a505e');
  b.rect(3, -8, 11, 7, '#23262f');
  b.hline(3, 13, -8, '#3e4554');
  b.rect(0, -6, 4, 4, '#15171d');
  b.set(1, -5, '#9fd3f0');
  b.rect(5, -11, 5, 3, '#2c313d');
  b.set(12, -7, '#e05a5a');
  b.outline();
  contact(b, 1, 14, 14, 3, 0.2);
  return { base: s };
}

export function studioLight(): BufFurniture {
  const s = floorSheet(1, 1, 24);
  const b = s.buf;
  b.vline(8, -4, 15, '#3a3f4b');
  b.line(8, 15, 3, 16, '#3a3f4b');
  b.line(8, 15, 13, 16, '#3a3f4b');
  b.rect(2, -16, 12, 12, '#2c313d');
  b.rect(3, -15, 10, 10, '#fff4c9');
  b.rect(5, -13, 6, 6, '#fffce8');
  b.hline(2, 13, -16, '#4a505e');
  b.outline();
  contact(b, 1, 14, 14, 3, 0.2);
  return { base: s };
}

export function greenScreen(): BufFurniture {
  const s = wallSheet(3);
  const b = s.buf;
  const x = 2;
  const y = -29;
  const w = 44;
  const h = 27;
  b.rect(x, y, w, h, '#1fae4b');
  b.rect(x, y, w, 3, '#35c862');
  b.rect(x, y + h - 3, w, 3, '#168a3a');
  b.hline(x, x + w - 1, y, '#5fe088');
  b.rect(x - 1, y - 2, w + 2, 2, '#3a3f4b');
  b.outline();
  wallShadow(b, x - 1, y - 2, w + 2, h + 2);
  return { base: s };
}

// ------------------------------------------------------------------ vendas (Comercial)

export function goalBoard(): BufFurniture {
  const s = wallSheet(3);
  const b = s.buf;
  const x = 2;
  const y = -28;
  const w = 44;
  const h = 22;
  frame(b, x, y, w, h, ramp('#4a505e', 0.06));
  b.rect(x + 1, y + 1, w - 2, h - 2, '#f6f8fa');
  // barras de meta: verde bate a meta, laranja chega perto
  const bars = [6, 9, 12, 8, 15];
  bars.forEach((v, i) => b.rect(x + 5 + i * 7, y + h - 3 - v, 5, v, i === 4 ? '#4cae6a' : i === 3 ? '#ec8a3c' : '#3f7fd8'));
  b.hline(x + 3, x + w - 4, y + h - 3, '#7d8696');
  b.hline(x + 3, x + w - 4, y + 7, '#e05a5a');
  b.rect(x + 4, y + 3, 10, 2, '#2b2f3b');
  b.outline();
  wallShadow(b, x - 1, y - 1, w + 2, h + 2);
  s.rects = { board: rectAt(s, x + 2, y + 2, w - 4, h - 4) };
  return { base: s };
}

export function phoneDesk(): BufFurniture {
  const s = floorSheet(1, 1, 8);
  const b = s.buf;
  topFace(b, 1, 3, 14, 4, M.oak);
  frontFace(b, 1, 7, 14, 9, M.oakDark);
  // telefone fixo + fone de headset
  b.rect(3, -1, 7, 4, '#2c313d');
  b.rect(4, -3, 5, 2, '#3e4554');
  b.rect(2, -4, 2, 3, '#1d1f24');
  b.rect(9, -4, 2, 3, '#1d1f24');
  b.hline(3, 10, -5, '#1d1f24');
  for (let i = 0; i < 3; i++) b.set(4 + i * 2, 1, '#5dff7a');
  b.rect(11, 0, 3, 3, '#e05a5a');
  b.outline();
  contact(b, 0, 14, 16, 3, 0.22);
  return { base: s };
}

// ------------------------------------------------------------------ atendimento (CS)

export function clientWall(): BufFurniture {
  const s = wallSheet(3);
  const b = s.buf;
  const x = 2;
  const y = -28;
  const w = 44;
  const h = 22;
  frame(b, x, y, w, h, ramp('#8a6a4a', 0.06));
  b.rect(x + 1, y + 1, w - 2, h - 2, '#d9c7a4');
  // fotos de clientes presas no mural
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 5; i++) {
      const fx = x + 4 + i * 8;
      const fy = y + 3 + r * 9;
      b.rect(fx, fy, 6, 7, '#f6f8fa');
      b.rect(fx + 1, fy + 1, 4, 3, ACCENTS[(i + r * 3) % ACCENTS.length]);
      b.set(fx + 3, fy + 5, '#7d8696');
      b.set(fx + 3, fy - 1 + 1, '#e05a5a');
    }
  }
  b.outline();
  wallShadow(b, x - 1, y - 1, w + 2, h + 2);
  return { base: s };
}

// ------------------------------------------------------------------ criação (Agência)

export function easel(): BufFurniture {
  const s = floorSheet(1, 1, 20);
  const b = s.buf;
  b.line(3, 15, 6, -8, '#8a6a4a');
  b.line(13, 15, 10, -8, '#8a6a4a');
  b.line(8, 15, 8, -2, '#6b4a34');
  b.rect(2, -10, 12, 13, '#f6f8fa');
  b.rect(3, -9, 5, 6, '#e0567a');
  b.rect(8, -9, 5, 4, '#3f7fd8');
  b.rect(5, -2, 7, 4, '#f2c14e');
  b.hline(2, 13, 4, '#8a6a4a');
  b.outline();
  contact(b, 1, 14, 14, 3, 0.2);
  return { base: s };
}

export function moodboard(): BufFurniture {
  const s = wallSheet(3);
  const b = s.buf;
  const x = 2;
  const y = -28;
  const w = 44;
  const h = 22;
  frame(b, x, y, w, h, ramp('#c3cad4', 0.06));
  b.rect(x + 1, y + 1, w - 2, h - 2, '#2f3544');
  const cards: [number, number, number, number][] = [[3, 3, 9, 7], [14, 2, 7, 9], [23, 4, 8, 6], [33, 3, 8, 8], [5, 12, 8, 6], [16, 13, 10, 6], [29, 12, 10, 6]];
  cards.forEach(([cx, cy, cw, ch], i) => {
    b.rect(x + cx, y + cy, cw, ch, ACCENTS[(i * 3) % ACCENTS.length]);
    b.hline(x + cx, x + cx + cw - 1, y + cy, '#ffffff');
    b.set(x + cx + 2, y + cy - 1, '#e05a5a');
  });
  b.outline();
  wallShadow(b, x - 1, y - 1, w + 2, h + 2);
  return { base: s };
}

// ------------------------------------------------------------------ adega

export function barrel(): BufFurniture {
  const s = floorSheet(1, 1, 10);
  const b = s.buf;
  const w = ramp('#9a6a3a', 0.07);
  b.ellipse(8, 8, 7, 8, w.base);
  b.rect(1, 2, 14, 12, w.base);
  b.ellipse(8, 2, 7, 3, w.lt);
  b.ellipse(8, 2, 5, 2, w.hi);
  for (const y of [4, 11]) b.hline(1, 14, y, '#3a3f4b');
  for (const x of [5, 8, 11]) b.vline(x, 4, 13, w.dk);
  b.rect(7, 7, 2, 2, '#c9a04a');
  b.outline();
  contact(b, 1, 13, 14, 3, 0.25);
  return { base: s };
}

export function wineRack(): BufFurniture {
  const s = floorSheet(2, 1, 14);
  const b = s.buf;
  const w = ramp('#6b4a34', 0.06);
  frontFace(b, 1, -1, 30, 17, w);
  topFace(b, 1, -3, 30, 3, w);
  const cols = ['#5a1830', '#2f5a3a', '#7c1f2b', '#3a3f4b'];
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 6; i++) {
      const x = 3 + i * 5;
      const y = 1 + r * 5;
      b.rect(x, y, 4, 4, '#1d1f24');
      b.rect(x + 1, y + 1, 2, 2, cols[(i + r) % cols.length]);
      b.set(x + 1, y + 1, '#e8d8b0');
    }
  }
  b.outline();
  contact(b, 0, 14, 32, 4, 0.22);
  return { base: s };
}

// ------------------------------------------------------------------ quadro de métricas do chefe

/** Painel escuro de parede; o mundo escreve os números em rects.board. */
export function metricBoard(): BufFurniture {
  const s = wallSheet(3);
  const b = s.buf;
  const x = 2;
  const y = -29;
  const w = 44;
  const h = 26;
  frame(b, x, y, w, h, ramp('#3a3f4b', 0.06));
  b.rect(x + 1, y + 1, w - 2, h - 2, '#151b26');
  b.hline(x + 1, x + w - 2, y + 1, '#2a3446');
  b.outline();
  wallShadow(b, x - 1, y - 1, w + 2, h + 2);
  s.rects = { board: rectAt(s, x + 2, y + 2, w - 4, h - 4) };
  return { base: s };
}
