import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addStructure, defaultCampus } from '../../shared/campus';
import { CampusStore } from './store';

const fresh = () => {
  const file = join(mkdtempSync(join(tmpdir(), 'campus-')), 'campus.json');
  return { file, store: new CampusStore(file) };
};

describe('CampusStore', () => {
  it('sem arquivo usa a planta padrão e a tela grava o arquivo', () => {
    const { file, store } = fresh();
    expect(store.read().rev).toBe('');
    const r = store.write(addStructure(defaultCampus(), 'Acme', 'predio', 30, 0), '');
    expect(r.ok).toBe(true);
    expect(JSON.parse(readFileSync(file, 'utf8')).estruturas).toHaveLength(2);
  });

  it('edição no arquivo aparece na leitura seguinte', () => {
    const { file, store } = fresh();
    writeFileSync(file, JSON.stringify(addStructure(defaultCampus(), 'Acme', 'predio', 30, 0)));
    expect(store.read().plan.estruturas.map((s) => s.id)).toContain('acme');
  });

  it('arquivo inválido mantém a última planta boa e bloqueia gravação pela tela', () => {
    const { file, store } = fresh();
    writeFileSync(file, JSON.stringify(addStructure(defaultCampus(), 'Acme', 'predio', 30, 0)));
    store.read();
    writeFileSync(file, '{ quebrado');
    const s = store.read();
    expect(s.error).toBeTruthy();
    expect(s.plan.estruturas.map((e) => e.id)).toContain('acme');
    expect(store.write(defaultCampus(), s.rev)).toMatchObject({ ok: false, status: 409 });
    expect(readFileSync(file, 'utf8')).toBe('{ quebrado');
  });

  it('não pisa em edição mais nova do arquivo', () => {
    const { file, store } = fresh();
    store.write(defaultCampus(), '');
    const old = store.read().rev;
    writeFileSync(file, JSON.stringify(addStructure(defaultCampus(), 'Acme', 'predio', 30, 0)));
    expect(store.write(defaultCampus(), old)).toMatchObject({ ok: false, status: 409 });
  });
});
