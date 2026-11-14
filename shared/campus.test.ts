import { describe, expect, it } from 'vitest';
import { frontOf, shortNames, campusCells, campusSector, campusSlotAt, campusView, applyCharacters, structureView, addStructure, assignProject, canPlace, defaultCampus, GARDEN, moveStructure, parseCampus, promoteRoom, addRoom, structureForPath } from './campus';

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

describe('salas fixas por frente', () => {
  const temas = defaultCampus().temas;
  const est = (id: string, nome: string, extra: object = {}) => ({ id, nome, tipo: 'predio' as const, tema: 'generico', x: 30, y: 0, w: 4, h: 4, salas: [], projetos: [], ...extra });
  const plan = {
    versao: 1 as const,
    temas,
    salasFixas: true,
    avulsos: 'avulsos',
    estruturas: [
      est('garage', 'Garage', { salao: true, ilhas: 1 }),
      est('amom', 'Amom', { salao: true, ilhas: 1 }),
      est('avulsos', 'Avulsos'),
      est('dir', 'Diretoria', { salas: [{ id: 'amom', nome: 'AMOM' }] }),
    ],
    frentes: [
      { sessao: 'acme-car-*', estrutura: 'garage' },
      { sessao: 'amom-*', estrutura: 'amom' },
      { sessao: 'habblaud-*', estrutura: 'amom' },
    ],
    rotas: [{ sessao: 'AMOM', sala: 'dir/amom' }],
  };
  const main = (id: string, title: string, roomId = 'cwd') => ({ id, kind: 'main', title, roomId, name: 'x', seed: 1, look: 'f' });
  const snap = (agents: object[], rooms: object[] = []) => ({ rooms, agents }) as never;

  it('o arquivo é validado: avulsos, frentes e ilhas', () => {
    expect(parseCampus(plan).ok).toBe(true);
    expect(parseCampus({ ...plan, avulsos: 'nada' }).ok).toBe(false);
    expect(parseCampus({ ...plan, frentes: [{ sessao: 'x', estrutura: 'nada' }] }).ok).toBe(false);
    expect(parseCampus({ ...plan, salasFixas: 'sim' }).ok).toBe(false);
    expect(parseCampus({ ...plan, estruturas: [est('garage', 'Garage', { ilhas: 99 })] }).ok).toBe(false);
  });

  it('worker novo da frente cai na sala dela, mesmo com a pasta em outro lugar', () => {
    const v = structureView(plan, snap([main('1', 'acme-car-x', 'qualquer-pasta')]), 'garage');
    expect(v.agents.map((a) => a.roomId)).toEqual(['campus:garage:ilha-1']);
    expect(frontOf(plan, 'ACME-CAR-X')).toBe('garage');
  });

  it('o padrão mais específico vence, e o resto vai ao Avulsos', () => {
    const p = { ...plan, frentes: [...plan.frentes, { sessao: 'amom-garage-*', estrutura: 'garage' }] };
    expect(frontOf(p, 'amom-garage-1')).toBe('garage');
    expect(frontOf(p, 'amom-x')).toBe('amom');
    const v = campusView(plan, snap([main('1', 'sessao-desconhecida'), main('2', 'amom-a')]));
    expect(v.agents.map((a) => a.roomId)).toEqual(['campus:avulsos:ilha-1', 'campus:amom:ilha-1']);
  });

  it('o campus não cria sala por pasta: só as das estruturas', () => {
    const v = campusView(plan, snap([main('1', 'acme-car-x')], [{ id: 'cwd', path: '/home/a/pasta-nova', name: 'pasta-nova' }]));
    expect(v.rooms.map((r) => r.id).sort()).toEqual(['campus:amom:ilha-1', 'campus:dir:amom', 'campus:garage:ilha-1']);
  });

  it('a ilha nova só abre quando a anterior enche (6 lugares), em ordem estável pela chave do papel', () => {
    const titles = Array.from({ length: 7 }, (_, i) => `acme-car-w${i}`);
    const a = campusView(plan, snap(titles.map((t, i) => main(String(i), t))));
    expect(a.rooms.filter((r) => r.id.startsWith('campus:garage')).length).toBe(2);
    const by = new Map(a.agents.map((x) => [x.title, x.roomId]));
    expect(by.get('acme-car-w0')).toBe('campus:garage:ilha-1');
    expect(by.get('acme-car-w6')).toBe('campus:garage:ilha-2');
    // a ordem de chegada não muda a sala de ninguém
    const b = campusView(plan, snap([...titles].reverse().map((t, i) => main(`z${i}`, t))));
    expect(new Map(b.agents.map((x) => [x.title, x.roomId]))).toEqual(by);
  });

  it('a sala fixa existe mesmo vazia, e a rota leva o Boss à sala própria da diretoria', () => {
    const v = campusView(plan, snap([main('1', 'AMOM')]));
    expect(v.rooms.some((r) => r.id === 'campus:garage:ilha-1')).toBe(true);
    expect(v.agents[0].roomId).toBe('campus:dir:amom');
  });

  it('subagente acompanha o principal', () => {
    const v = campusView(plan, snap([main('1', 'acme-car-x'), { id: '2', kind: 'sub', parentId: '1', roomId: 'cwd', title: 't' }]));
    expect(v.agents.map((a) => a.roomId)).toEqual(['campus:garage:ilha-1', 'campus:garage:ilha-1']);
  });

  it('mesmo papel, mesmo personagem: sobrevive a troca de id da sessão e a renovação', () => {
    const antes = applyCharacters(plan, snap([main('conta:100', 'acme-car-x'), main('conta:101', 'acme-car-y')])).agents;
    const depois = applyCharacters(plan, snap([main('conta:555', 'Acme-Car-X')])).agents;
    const x = antes[0];
    expect(depois[0]).toMatchObject({ name: x.name, seed: x.seed, look: x.look });
    expect(antes[0].name).not.toBe(antes[1].name);
  });

  it('personagem escrito no arquivo manda, e o nome dele não é reusado', () => {
    const p = { ...plan, personagens: [{ sessao: 'AMOM', nome: 'Sofia', seed: 9 }] };
    const out = applyCharacters(p, snap([main('1', 'AMOM'), ...Array.from({ length: 30 }, (_, i) => main(`w${i}`, `acme-car-w${i}`))])).agents;
    expect(out[0]).toMatchObject({ name: 'Sofia', seed: 9 });
    expect(out.slice(1).every((a) => a.name !== 'Sofia')).toBe(true);
  });

  it('fora do modo salas fixas nada muda: o campus segue criando sala pela pasta', () => {
    const v = campusView({ ...plan, salasFixas: false }, snap([main('1', 'acme-car-x', 'cwd')], [{ id: 'cwd', path: '/home/a/pasta-nova', name: 'pasta-nova' }]));
    expect(v.rooms.some((r) => r.id === 'cwd')).toBe(true);
    expect(v.agents[0].roomId).toBe('cwd');
  });

  it('ala de diretoria: um escritório por chefe, cada um vai à sala dele', () => {
    const p = { ...plan, estruturas: plan.estruturas.map((e) => (e.id === 'dir' ? { ...e, escritorios: true, salas: [{ id: 'a', nome: 'A' }, { id: 'b', nome: 'B' }, { id: 'c', nome: 'C' }] } : e)), rotas: [{ sessao: 'chefe-b', sala: 'dir/b' }, { sessao: 'chefe-c', sala: 'dir/c' }] };
    expect(parseCampus(p).ok).toBe(true);
    const v = structureView(p, snap([main('1', 'chefe-b'), main('2', 'chefe-c')]), 'dir');
    expect(v.rooms.map((r) => [r.id, r.name, r.campusOffices])).toEqual([['campus:dir:a', 'A', true], ['campus:dir:b', 'B', true], ['campus:dir:c', 'C', true]]);
    expect(v.agents.map((a) => a.roomId)).toEqual(['campus:dir:b', 'campus:dir:c']);
  });

  it('por dentro, o salão tira as paredes entre as ilhas', () => {
    const p = { ...plan, estruturas: plan.estruturas.map((e) => (e.id === 'garage' ? { ...e, ilhas: 4 } : e)) };
    const r = structureView(p, snap([]), 'garage').rooms;
    expect(r.length).toBe(4);
    // ilhas 1 e 2 dividem o corredor; 3 e 4 ficam na coluna do lado, sem parede entre as colunas
    expect(r[0].campusHall).toEqual({ l: true, r: false, x: true });
    expect(r[3].campusHall).toEqual({ l: false, r: true, x: true });
    expect(r.every((x) => x.campusSlot === x.slot)).toBe(true);
  });

  it('o bloco de escritórios conta os workers de cada frente (ativos, ociosos, parados)', () => {
    const p = { ...plan, estruturas: plan.estruturas.map((e) => (e.id === 'dir' ? { ...e, escritorios: true, salas: [{ id: 'g', nome: 'Garage', frente: 'garage' }] } : e)) };
    const agents = ['working', 'shell', 'idle', 'waiting'].map((status, i) => ({ ...main(String(i), `acme-car-w${i}`), status }));
    const room = structureView(p, snap(agents), 'dir').rooms[0];
    expect(room.campusBosses?.[0]).toMatchObject({ id: 'g', front: 'garage', workers: { ativos: 2, ociosos: 1, parados: 1 } });
  });
});
