import { describe, expect, it } from 'vitest';
import { shortNames, campusCells, campusSector, campusSlotAt, campusView, applyCharacters, structureView, addStructure, assignProject, canPlace, defaultCampus, GARDEN, moveStructure, parseCampus, promoteRoom, addRoom, structureForPath } from './campus';

describe('planta do campus', () => {
  it('aceita a planta padrão e guarda campos desconhecidos', () => {
    const r = parseCampus({ ...defaultCampus(), futuro: { x: 1 } });
    expect(r.ok).toBe(true);
    if (r.ok) expect((r.plan as unknown as { futuro: unknown }).futuro).toEqual({ x: 1 });
  });

  it('recusa tema desconhecido e id repetido', () => {
    const p = defaultCampus();
    expect(parseCampus({ ...p, estruturas: [{ ...p.estruturas[0], tema: 'nada' }] }).ok).toBe(false);
    expect(parseCampus({ ...p, estruturas: [p.estruturas[0], p.estruturas[0]] }).ok).toBe(false);
  });

  it('a mesma pasta cai sempre na estrutura do padrão mais longo', () => {
    let p = addStructure(defaultCampus(), 'Acme', 'predio', 30, 0);
    p = assignProject(p, 'acme', '*/acme*');
    expect(structureForPath(p, '/home/a/acme-site')?.id).toBe('acme');
    expect(structureForPath(p, '/home/a/outro')?.id).toBe('escritorio');
  });

  it('nova estrutura nunca cai no jardim nem sobre outra', () => {
    const p = addStructure(defaultCampus(), 'Nova', 'terreno', GARDEN.x, GARDEN.y);
    const nova = p.estruturas.find((s) => s.id === 'nova')!;
    expect(canPlace(p, nova, nova.id)).toBe(true);
    expect(canPlace(moveStructure(p, 'nova', 40, 40), { x: 0, y: 0, w: 4, h: 4 })).toBe(false);
  });

  it('sala do terreno sai e vira estrutura própria com o tema dele', () => {
    let p = addStructure(defaultCampus(), 'Ateliê', 'terreno', -30, 10);
    p = addRoom(p, 'atelie', 'Habblaud');
    p = promoteRoom(p, 'atelie', 'habblaud');
    expect(p.estruturas.find((s) => s.id === 'atelie')?.salas).toEqual([]);
    const nova = p.estruturas.find((s) => s.id === 'habblaud');
    expect(nova).toMatchObject({ tipo: 'predio', tema: 'generico' });
    expect(parseCampus(p).ok).toBe(true);
  });

  it('entrar numa estrutura mostra as salas fixas, os projetos dela e só os seus agentes', () => {
    let p = addStructure(defaultCampus(), 'Acme', 'predio', 30, 0);
    p = assignProject(addRoom(p, 'acme', 'Chefes'), 'acme', '*/acme*');
    const snap = {
      rooms: [{ id: 'a', path: '/x/acme' }, { id: 'b', path: '/x/outro' }],
      agents: [{ id: '1', roomId: 'a' }, { id: '2', roomId: 'b' }],
    } as never;
    const v = structureView(p, snap, 'acme');
    expect(v.rooms.map((r) => r.id)).toEqual(['campus:acme:chefes', 'a']);
    expect(v.agents.map((a) => a.id)).toEqual(['1']);
  });

  it('personagem fixo vale pelo título da sessão, só no agente principal', () => {
    const p = { ...defaultCampus(), personagens: [{ sessao: 'acme-lead*', nome: 'Acme Lead', seed: 42 }] };
    const snap = { agents: [{ kind: 'main', title: 'acme-lead-x', name: 'Ana', seed: 1, look: 'f' }, { kind: 'sub', title: 'acme-lead-y', name: 'Rui', seed: 2, look: 'm' }] } as never;
    const v = applyCharacters(p, snap);
    expect(v.agents.map((a) => a.name)).toEqual(['Acme Lead', 'Rui']);
    expect(v.agents[0].seed).toBe(42);
  });

  it('campus único: o setor vem da posição, cada estrutura cresce para fora, em vagas fixas', () => {
    expect(campusSector({ x: -8, y: -30, w: 16, h: 12 })).toBe('n');
    expect(campusSector({ x: -8, y: 20, w: 16, h: 12 })).toBe('s');
    expect(campusSector({ x: 20, y: -6, w: 16, h: 12 })).toBe('l');
    expect(campusSector({ x: -40, y: -6, w: 16, h: 12 })).toBe('o');
    expect(campusSector({ x: 20, y: -30, w: 16, h: 12 })).toBe('ne');
    expect(campusSector({ x: -40, y: 20, w: 16, h: 12 })).toBe('so');
    let p = addStructure(defaultCampus(), 'Acme', 'predio', 30, -30);
    p = assignProject(p, 'acme', '*/acme*');
    const room = (id: string, path: string) => ({ id, path, name: id }) as never;
    const slots = (rooms: never[]) => Object.fromEntries(campusView(p, { rooms, agents: [] } as never).rooms.map((r) => [r.id, r.campusSlot]));
    expect(slots([room('b', '/x/acme')]).b).toBe(campusCells('ne')[0]);
    expect(slots([room('o', '/x/o'), room('o2', '/x/o2'), room('b', '/x/acme')]).b).toBe(campusCells('ne')[0]);
  });

  it('as vagas saem da praça para fora e não cobrem a praça', () => {
    expect(campusCells('s')[0]).toBe(campusSlotAt(5, 12, 0));
    expect(campusCells('l')[0]).toBe(campusSlotAt(4, 15, 0));
    expect(campusCells('o')[0]).toBe(campusSlotAt(4, 11, 0));
    // o núcleo comum mora nos cantos da praça: a fileira de cima dela fica livre para salas
    expect(campusCells('n')[0]).toBe(campusSlotAt(3, 12, 1));
    expect(campusCells('ne')[0]).toBe(campusSlotAt(3, 15, 1));
    // tela larga: o lado enche a fileira para fora antes de subir
    expect(campusCells('ne')[2]).toBe(campusSlotAt(3, 16, 1));
    expect(new Set(['n', 's', 'l', 'o', 'ne', 'no', 'se', 'so'].flatMap((k) => campusCells(k as never))).size).toBe(27 * 9 * 2 - 3 * 2);
  });

  it('personagem com sala trabalha na sala fixa da estrutura dele, com os subagentes', () => {
    let p = addRoom(addStructure(defaultCampus(), 'Acme', 'predio', 30, 0), 'acme', 'Chefes');
    p = { ...p, personagens: [{ sessao: 'lead-acme', nome: 'Boss', seed: 1, sala: 'acme/chefes' }] };
    expect(parseCampus(p).ok).toBe(true);
    expect(parseCampus({ ...p, personagens: [{ sessao: 'x', nome: 'X', seed: 1, sala: 'acme/nada' }] }).ok).toBe(false);
    const snap = {
      rooms: [{ id: 'amom', path: '/x/Amom' }],
      agents: [{ id: '1', kind: 'main', title: 'lead-acme', roomId: 'amom' }, { id: '2', kind: 'sub', parentId: '1', roomId: 'amom' }],
    } as never;
    expect(structureView(p, snap, 'acme').agents.map((a) => a.roomId)).toEqual(['campus:acme:chefes', 'campus:acme:chefes']);
  });

  it('salão e rotas: validados na planta; a rota leva a sessão à sala sem trocar a cara', () => {
    let p = addRoom(addStructure(defaultCampus(), 'Acme', 'predio', 30, 0), 'acme', 'Comercial');
    expect(parseCampus({ ...p, estruturas: p.estruturas.map((s) => ({ ...s, salao: 'sim' })) }).ok).toBe(false);
    expect(parseCampus({ ...p, rotas: [{ sessao: 'x', sala: 'acme/nada' }] }).ok).toBe(false);
    p = { ...p, rotas: [{ sessao: 'Acme-comercial', sala: 'acme/comercial' }] };
    expect(parseCampus(p).ok).toBe(true);
    const snap = {
      rooms: [{ id: 'amom', path: '/x/Amom' }],
      agents: [{ id: '1', kind: 'main', title: 'Acme-comercial', name: 'Ana', seed: 3, roomId: 'amom' }, { id: '2', kind: 'sub', parentId: '1', roomId: 'amom' }],
    } as never;
    const v = structureView(p, snap, 'acme');
    expect(v.agents.map((a) => a.roomId)).toEqual(['campus:acme:comercial', 'campus:acme:comercial']);
    expect(v.agents[0].name).toBe('Ana');
  });

  it('salão: salas vizinhas da mesma estrutura sabem que não têm parede entre elas', () => {
    let p = addStructure(defaultCampus(), 'Garage', 'predio', -40, -30);
    p = { ...assignProject(p, 'garage', '*/car-*'), estruturas: p.estruturas.map((s) => (s.id === 'garage' ? { ...s, projetos: ['*/car-*'], salao: true } : s)) };
    const rooms = ['a', 'b', 'c'].map((id) => ({ id, path: `/x/car-${id}`, name: id })) as never[];
    const out = campusView(p, { rooms, agents: [] } as never).rooms;
    const halls = out.filter((r) => r.campusHall);
    expect(halls.length).toBe(3);
    expect(halls.some((r) => r.campusHall!.l || r.campusHall!.r || r.campusHall!.x)).toBe(true);
    const plain = campusView({ ...p, estruturas: p.estruturas.map((s) => ({ ...s, salao: false })) }, { rooms, agents: [] } as never).rooms;
    expect(plain.every((r) => !r.campusHall)).toBe(true);
  });
});

describe('shortNames', () => {
  const room = (id: string, name: string, path = '/x') => ({ id, name, path }) as never;
  it('tira a frente e o trecho que as irmãs repetem, e deixa as salas fixas como estão', () => {
    const out = shortNames([room('a', 'acme-car-pecas-livre'), room('b', 'acme-car-textos-ramo'), room('c', 'Chefes', '')], 'Acme Garage');
    expect(out.map((r) => r.name)).toEqual(['Peças livre', 'Textos ramo', 'Chefes']);
  });
  it('tira o número da issue e respeita o nome dado à mão', () => {
    const out = shortNames([room('a', 'acme-produto-preco-agendamento-ISSUE-1'), room('b', 'acme-produto-360dialog-ISSUE-2')], 'Acme Produto', { 'acme-produto-360dialog-ISSUE-2': 'WhatsApp' });
    expect(out.map((r) => r.name)).toEqual(['Preço agenda', 'WhatsApp']);
  });
});
