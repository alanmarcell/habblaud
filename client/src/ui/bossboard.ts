// Detalhe do quadro de métricas de uma sala de chefe (clique no quadro). Cada número leva a hora da leitura; sem fonte,
// "—". Os números de fora do Habblaud vêm do arquivo que o host grava a cada 5 min (ver world/chefes.ts).
import { tr } from '../../../shared/i18n';
import { chefes, clock, usd, type BossBoardDetail } from '../world/chefes';
import { h } from './dom';

export class BossBoardDialog {
  readonly el: HTMLDialogElement;
  private body: HTMLElement;
  private title: HTMLElement;

  constructor() {
    this.title = h('h2', { class: 'ui-bossboard__title' });
    this.body = h('div', { class: 'ui-bossboard__body' });
    this.el = h(
      'dialog',
      { class: 'ui-bossboard' },
      this.title,
      this.body,
      h('button', { class: 'ui-link-btn', type: 'button', text: tr('Fechar'), on: { click: () => this.el.close() } }),
    );
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.el.close();
    });
  }

  open(b: BossBoardDetail): void {
    void chefes.load().finally(() => this.render(b));
    this.render(b);
    if (!this.el.open) this.el.showModal();
  }

  private render(b: BossBoardDetail): void {
    const f = chefes.front(b.front);
    const na = (v: number | null | undefined) => (v === null || v === undefined ? '—' : String(v));
    const rows: [string, string, string][] = [
      [tr('Workers ativos'), String(b.workers.ativos), clock(Date.now())],
      [tr('Workers ociosos'), String(b.workers.ociosos), clock(Date.now())],
      [tr('Workers parados'), String(b.workers.parados), clock(Date.now())],
      [tr('Gasto hoje'), usd(f?.gasto_usd), clock(f?.gasto_em)],
      [tr('Cartões abertos na caixa'), na(f?.cartoes_abertos), clock(f?.cartoes_em)],
      [tr('Último handoff'), clock(f?.handoff_em), clock(f?.handoff_lido_em)],
      [tr('Meta do dia'), f?.meta?.texto ?? '—', f?.meta?.data ? tr('arquivo de {0}', [f.meta.data]) : '—'],
    ];
    if (f?.meta?.andamento) rows.push([tr('Andamento da meta'), f.meta.andamento, f.meta.data ? tr('arquivo de {0}', [f.meta.data]) : '—']);
    this.title.textContent = b.name;
    this.body.replaceChildren(
      h('div', { class: 'ui-bossboard__head', text: tr('Número · lido às') }),
      ...rows.map(([k, v, at]) => h('div', { class: 'ui-bossboard__row' }, h('span', { text: k }), h('strong', { text: v }), h('small', { text: at }))),
    );
  }
}
