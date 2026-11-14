// Números do quadro de cada sala de chefe. Os de fora do Habblaud vêm do arquivo <usageDir>/chefes.json, que o host
// grava a cada 5 min (o servidor só lê); os workers vêm do próprio escritório. Sem fonte, "—": nunca se inventa número.

/** O que o host grava por frente (id da estrutura do campus). Todo campo é opcional: faltou, vira "—". */
export interface FrontMetrics {
  gasto_usd?: number | null;
  gasto_em?: number;
  cartoes_abertos?: number | null;
  cartoes_em?: number;
  handoff_em?: number | null;
  handoff_lido_em?: number;
  /** Meta do dia que o chefe publicou; `data` é a do arquivo mais recente (AAAA-MM-DD). */
  meta?: { data?: string; texto?: string; andamento?: string } | null;
}

export interface ChefesFile {
  gerado_em?: number;
  frentes?: Record<string, FrontMetrics>;
}

import type { WorkerCounts } from '../../../shared/campus';

const REFRESH_MS = 5 * 60_000;

class ChefesStore {
  data: ChefesFile = {};
  /** Quando a tela leu o arquivo (epoch ms); 0 = ainda não leu. */
  readAt = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;

  /** Começa a ler: já, e depois a cada 5 min. Idempotente. */
  start(): void {
    if (this.timer) return;
    void this.load();
    this.timer = setInterval(() => void this.load(), REFRESH_MS);
  }

  async load(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const res = await fetch('/api/chefes');
      if (res.ok) {
        this.data = (await res.json()) as ChefesFile;
        this.readAt = Date.now();
      }
    } catch {
      // sem servidor ou sem arquivo: os números ficam "—"
    } finally {
      this.busy = false;
    }
  }

  front(id: string | undefined): FrontMetrics | undefined {
    return id ? this.data.frentes?.[id] : undefined;
  }
}

export const chefes = new ChefesStore();

export const clock = (ms: number | undefined | null): string =>
  ms ? new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—';

export const usd = (v: number | null | undefined): string => (v === null || v === undefined ? '—' : `US$ ${v.toFixed(2).replace('.', ',')}`);

/** O que o clique no quadro mostra: a frente do chefe e os workers de agora (o que o host leu vem do arquivo). */
export interface BossBoardDetail {
  name: string;
  front?: string;
  workers: WorkerCounts;
}
