// Guarda a planta do campus em <dataDir>/campus.json. O arquivo manda: cada leitura o relê, então editar à mão aparece
// na tela sem reiniciar. Arquivo inválido não derruba nada: vale a última planta boa, com o erro à mostra.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { defaultCampus, parseCampus, type CampusPlan } from '../../shared/campus';
import { tr } from '../../shared/i18n';

export interface CampusState {
  plan: CampusPlan;
  /** Identifica o conteúdo do arquivo: quem grava manda a que leu, para não pisar numa edição mais nova. */
  rev: string;
  /** O arquivo tem erro e a planta mostrada é a última boa. */
  error?: string;
  file: string;
}

export type CampusWrite = { ok: true; state: CampusState } | { ok: false; status: 400 | 409; error: string };

const revOf = (raw: string): string => createHash('sha256').update(raw).digest('hex').slice(0, 16);

export class CampusStore {
  private lastGood: CampusPlan = defaultCampus();

  constructor(private readonly file: string) {}

  read(): CampusState {
    let raw: string;
    try {
      raw = readFileSync(this.file, 'utf8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { plan: this.lastGood, rev: '', file: this.file };
      return { plan: this.lastGood, rev: '', error: String((err as Error).message), file: this.file };
    }
    const rev = revOf(raw);
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      return { plan: this.lastGood, rev, error: tr('JSON inválido: {0}', [(err as Error).message]), file: this.file };
    }
    const r = parseCampus(parsed);
    if (!r.ok) return { plan: this.lastGood, rev, error: r.error, file: this.file };
    this.lastGood = r.plan;
    return { plan: r.plan, rev, file: this.file };
  }

  write(rawPlan: unknown, rev: unknown): CampusWrite {
    const cur = this.read();
    if (cur.error) return { ok: false, status: 409, error: tr('corrija o arquivo da planta antes de mudar pela tela: {0}', [cur.error]) };
    if (rev !== cur.rev) return { ok: false, status: 409, error: tr('o arquivo da planta mudou; a tela foi atualizada, tente de novo') };
    const r = parseCampus(rawPlan);
    if (!r.ok) return { ok: false, status: 400, error: r.error };
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(r.plan, null, 2)}\n`);
    renameSync(tmp, this.file);
    return { ok: true, state: this.read() };
  }
}
