# Gera a planta (campus.json) de cada variação a partir da planta de produção (só leitura).
import json, sys, subprocess, copy
prod = json.loads(subprocess.check_output(['docker', 'exec', 'habblaud', 'cat', '/data/campus.json']))
TEMAS = prod['temas']
OFF = {'n': (0, -12), 's': (0, 12), 'l': (16, 0), 'o': (-16, 0), 'ne': (16, -12), 'no': (-16, -12), 'se': (16, 12), 'so': (-16, 12)}
def at(sector, rank=0):
    cx, cy = OFF[sector]
    k = rank * 3
    cx += (k if cx > 0 else -k if cx < 0 else 0); cy += (k if cy > 0 else -k if cy < 0 else 0)
    return {'x': cx - 2, 'y': cy - 2, 'w': 4, 'h': 4}
S = lambda i, n, t=None: {'id': i, 'nome': n, **({'tema': t} if t else {})}
def E(id, nome, salas, projetos, tema='generico', tipo='predio'):
    return {'id': id, 'nome': nome, 'tipo': tipo, 'tema': tema, 'salas': salas, 'projetos': projetos}
BASE = {
 'time-a': E('time-a', 'Time A', [], ['*/workspaces/projeto-a/projeto-a-*']),
 'time-b': E('time-b', 'Time B', [], ['*/workspaces/projeto-a/projeto-b-*', '*/workspaces/projeto-a/release']),
 'revisao': E('revisao', 'Revisão', [], ['*/workspaces/projeto-a/projeto-a-revisor*', '*/workspaces/projeto-a/projeto-a-pentest*']),
 'release': E('release', 'Release', [], ['*/workspaces/projeto-a/release']),
 'empresa-a': E('empresa-a', 'Empresa A', [S('chefes', 'Chefes', 'executivo'), S('design', 'Design', 'design'), S('comercial', 'Comercial'), S('cs', 'CS')],
             ['*/Projects/projeto-a', '*/workspaces/projeto-a/*']),
 'sede': E('sede', 'Sede', [S('dono', 'Sala do dono'), S('diretoria', 'Diretoria', 'executivo'), S('design', 'Design', 'design'), S('financeiro', 'Financeiro'), S('ra', 'RA — Recursos Agentes'), S('reuniao', 'Reunião')],
           ['*/Projects/sede', '*/workspaces/sede/*']),
 'empresa-b': E('empresa-b', 'Empresa B', [S('chefes', 'Chefes', 'executivo'), S('agencia', 'Agência'), S('audiovisual', 'Audiovisual')], ['*/habblaud', '*/workspaces/habblaud/*'], tipo='terreno'),
 'empresa-c': E('empresa-c', 'Empresa C', [S('balcao', 'Balcão'), S('b2b', 'B2B'), S('chefes', 'Chefes', 'executivo')], ['*/empresa-c*', '*/empresa-c/*']),
 'empresa-d': E('empresa-d', 'Empresa D', [S('funcionario', 'Funcionário IA')], ['*/empresa-d*']),
 'tecnica': E('ala-tecnica', 'Ala técnica', [S('arquivos', 'Arquivos'), S('email', 'E-mail'), S('imagem', 'Imagem')], [], tema='tecnico'),
}
PERS = []
for p in prod.get('personagens', []):
    p = dict(p)
    sala = {'chefe-a': 'empresa-a/chefes', 'chefe-c': 'empresa-c/chefes', 'chefe-b': 'empresa-b/chefes',
            'chefe-sede': 'sede/diretoria', 'chefe-a-cs': 'empresa-a/cs', 'chefe-a-comercial': 'empresa-a/comercial'}.get(p['sessao'])
    if sala: p['sala'] = sala
    PERS.append(p)
ROTAS = [{'sessao': 'empresa-a', 'sala': 'empresa-a/chefes'}, {'sessao': 'empresa-a-comercial', 'sala': 'empresa-a/comercial'},
         {'sessao': 'empresa-a-vendas', 'sala': 'empresa-a/comercial'}, {'sessao': 'empresa-a-cs', 'sala': 'empresa-a/cs'},
         {'sessao': 'agencia', 'sala': 'empresa-b/agencia'}, {'sessao': 'audiovisual', 'sala': 'empresa-b/audiovisual'},
         {'sessao': 'sede', 'sala': 'sede/diretoria'}]
base = [('time-a', 'no', 0), ('time-b', 'o', 0), ('empresa-a', 'so', 0), ('sede', 'ne', 0), ('empresa-b', 'l', 0), ('empresa-c', 'se', 0), ('empresa-d', 'se', 1), ('tecnica', 'n', 0)]
V = {
 0: (base, []),
 1: (base, ['time-a', 'time-b']),
 2: ([('time-a', 'no', 0), ('time-b', 'so', 0), ('empresa-a', 'so', 1), ('sede', 'ne', 0), ('empresa-b', 'ne', 1), ('empresa-c', 'se', 0), ('empresa-d', 'se', 1), ('tecnica', 'se', 2)], []),
 3: (base, ['time-a', 'time-b']),
 4: ([('time-a', 'no', 0), ('time-b', 'n', 0), ('empresa-a', 'ne', 0), ('sede', 's', 0), ('empresa-b', 'se', 0), ('empresa-c', 'so', 0), ('empresa-d', 'so', 1), ('tecnica', 'se', 1)], []),
 5: (base, []),
 6: ([('time-b', 'no', 1), ('time-a', 'no', 0), ('revisao', 'n', 0), ('release', 'ne', 0), ('empresa-a', 'ne', 1), ('sede', 's', 0), ('empresa-b', 'se', 0), ('empresa-c', 'so', 0), ('empresa-d', 'so', 1), ('tecnica', 'se', 1)], []),
 7: ([('time-a', 'no', 0), ('time-b', 'o', 0), ('empresa-a', 'so', 0), ('sede', 'ne', 0), ('empresa-b', 'ne', 1), ('empresa-c', 'se', 0), ('empresa-d', 'se', 1), ('tecnica', 'so', 1)], []),
 8: ([('sede', 'n', 0), ('tecnica', 's', 0), ('time-a', 'no', 0), ('time-b', 'o', 0), ('empresa-a', 'so', 0), ('empresa-b', 'ne', 0), ('empresa-c', 'se', 0), ('empresa-d', 'l', 0)], []),
 9: ([('time-a', 'no', 0), ('time-b', 'n', 0), ('empresa-a', 'o', 0), ('sede', 'l', 0), ('empresa-b', 'ne', 0), ('empresa-c', 'se', 0), ('empresa-d', 's', 0), ('tecnica', 'so', 0)], []),
 10: (base, ['time-a', 'time-b']),
}
def plan(v):
    lst, halls = V[v]
    est = []
    for key, sec, rank in lst:
        e = copy.deepcopy(BASE[key]); e.update(at(sec, rank))
        if key in halls: e['salao'] = True
        if v == 6 and key == 'time-b': e['projetos'] = e['projetos'][:1]
        est.append(e)
    return {'versao': 1, 'temas': TEMAS, 'estruturas': est, 'personagens': PERS, 'rotas': ROTAS}
if __name__ == '__main__':
    v = int(sys.argv[1]); out = sys.argv[2]
    json.dump(plan(v), open(out, 'w'), ensure_ascii=False, indent=1)
