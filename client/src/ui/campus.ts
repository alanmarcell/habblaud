// Planta do campus: a tela é reflexo de <dataDir>/campus.json e o arquivo é reflexo da tela. Arrastar e o botão direito
// gravam no arquivo; editar o arquivo aparece aqui em segundos, sem reiniciar.
import {
  addRoom,
  addStructure,
  applyCharacters,
  campusView,
  assignProject,
  CAMPUS_LIMIT,
  canPlace,
  GARDEN,
  moveStructure,
  promoteRoom,
  removeRoom,
  removeStructure,
  renameStructure,
  setStructureTheme,
  structureForPath,
  structureView,
  type CampusKind,
  type CampusPlan,
  type CampusStructure,
} from '../../../shared/campus';
import { tr } from '../../../shared/i18n';
import type { RoomInfo } from '../../../shared/types';
import { chefes } from '../world/chefes';
import type { UiContext } from './context';
import { h, iconButton } from './dom';

const CELL = 16;
const POLL_MS = 1500;
/** Com a planta fechada: confere o arquivo de vez em quando, para o escritório seguir o que ele diz. */
const IDLE_POLL_MS = 5000;
const VIEW_KEY = 'habblaud.campus.view';
const CAMPUS_ICON =
  '<svg class="ui-px-icon" width="20" height="20" viewBox="0 0 10 10" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' +
  '<path fill="currentColor" d="M0 0h4v4H0zM6 0h4v4H6zM0 6h4v4H0zM6 6h4v4H6zM4 4h2v2H4z"/></svg>';

interface CampusState {
  plan: CampusPlan;
  rev: string;
  error?: string;
  file: string;
}

interface MenuItem {
  label: string;
  run: () => void;
}

const px = (cells: number) => (cells + CAMPUS_LIMIT) * CELL;

export class CampusPanel {
  readonly button: HTMLButtonElement;
  readonly el: HTMLDialogElement;
  private readonly board: HTMLElement;
  private readonly status: HTMLElement;
  private readonly loose: HTMLElement;
  private readonly menu: HTMLElement;
  private state: CampusState | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private dragging = false;
  private drawn = '';
  private viewId: string | null = null;
  private viewSig = '';
  private charsSig = '[]';
  private readonly badge: HTMLElement;

  constructor(private readonly ctx: UiContext) {
    this.button = iconButton(CAMPUS_ICON, tr('Planta do campus: empresas, salas e temas'), () => this.open());
    this.button.setAttribute('aria-haspopup', 'dialog');
    this.status = h('span', { class: 'ui-campus-status' });
    this.loose = h('div', { class: 'ui-campus-loose' });
    this.board = h('div', {
      class: 'ui-campus-board',
      style: `width:${CAMPUS_LIMIT * 2 * CELL}px;height:${CAMPUS_LIMIT * 2 * CELL}px`,
      on: { contextmenu: (e) => this.onBoardMenu(e) },
    });
    this.menu = h('div', { class: 'ui-campus-menu', role: 'menu', hidden: true });
    const close = h('button', { class: 'ui-campus-close', type: 'button', text: tr('Fechar'), on: { click: () => this.el.close() } });
    this.el = h(
      'dialog',
      { class: 'ui-campus', attrs: { 'aria-label': tr('Planta do campus') }, on: { close: () => this.stop(), click: (e) => this.onDialogClick(e) } },
      h('header', { class: 'ui-campus-head' }, h('strong', { text: tr('Planta do campus') }), this.status, close),
      this.loose,
      h('div', { class: 'ui-campus-scroll' }, this.board),
      this.menu,
    );
    this.badge = h('button', { class: 'ui-campus-badge', type: 'button', hidden: true, on: { click: () => this.enter(null) } });
    ctx.root.append(this.badge);
    try {
      this.viewId = localStorage.getItem(VIEW_KEY);
    } catch {
      this.viewId = null;
    }
    if (!ctx.store.mock) {
      setTimeout(() => void this.refresh(), 0);
      setInterval(() => {
        if (!this.timer) void this.refresh();
      }, IDLE_POLL_MS);
    }
  }

  /** Entra numa estrutura: o escritório desenha só ela. null volta ao escritório inteiro. */
  enter(id: string | null): void {
    this.viewId = id;
    try {
      if (id) localStorage.setItem(VIEW_KEY, id);
      else localStorage.removeItem(VIEW_KEY);
    } catch {
      // Sem armazenamento: vale até recarregar a página.
    }
    this.viewSig = '';
    this.syncView();
    if (this.el.open) this.el.close();
  }

  /** Leva a planta ao escritório: personagens fixos em toda a interface e, se houver, a estrutura em que se está. */
  private syncView(): void {
    const plan = this.state?.plan;
    if (!plan) return;
    if (plan.salasFixas) chefes.start();
    const chars = JSON.stringify(plan.personagens ?? []);
    if (chars !== this.charsSig) {
      this.charsSig = chars;
      this.ctx.store.setDecorator((snap) => applyCharacters(plan, snap));
    }
    const s = plan.estruturas.find((e) => e.id === this.viewId);
    // Sem arquivo de planta, o escritório segue como sempre foi.
    const hasFile = !!this.state?.rev;
    const sig = s ? JSON.stringify([s, plan.temas]) : hasFile ? 'campus' : '';
    this.badge.hidden = !s;
    if (s) this.badge.textContent = tr('Dentro de {0}. Voltar ao campus', [s.nome]);
    if (sig === this.viewSig) return;
    this.viewSig = sig;
    const latest = () => this.state?.plan ?? plan;
    this.ctx.world.setView?.(s ? (snap) => structureView(latest(), snap, s.id) : hasFile ? (snap) => campusView(latest(), snap) : null);
  }

  open(): void {
    this.el.showModal();
    void this.refresh().then(() => {
      const scroll = this.board.parentElement!;
      scroll.scrollLeft = px(0) - scroll.clientWidth / 2;
      scroll.scrollTop = px(0) - scroll.clientHeight / 2;
    });
    this.timer = setInterval(() => void this.refresh(), POLL_MS);
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.closeMenu();
  }

  private async refresh(): Promise<void> {
    if (this.dragging) return;
    try {
      const res = await fetch('/api/campus');
      const body = (await res.json()) as CampusState & { error?: string };
      if (!res.ok) return this.say(body.error ?? tr('erro {0}', [res.status]));
      if (this.dragging) return;
      this.state = body;
      this.syncView();
      if (this.el.open) this.draw();
    } catch {
      this.say(tr('Sem conexão com o Habblaud.'));
    }
  }

  /** Grava a planta nova no arquivo. Em conflito, a tela volta ao que o arquivo diz. */
  private async apply(next: CampusPlan): Promise<void> {
    if (!this.state) return;
    const rev = this.state.rev;
    this.state = { ...this.state, plan: next };
    this.draw();
    try {
      const res = await fetch('/api/campus', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: next, rev }) });
      const body = (await res.json()) as (CampusState & { state?: CampusState }) & { error?: string };
      if (res.ok) {
        this.state = body;
        this.syncView();
      }
      else {
        if (body.state) this.state = body.state;
        this.draw();
        this.say(body.error ?? tr('erro {0}', [res.status]));
        return;
      }
      this.draw();
    } catch {
      this.say(tr('Sem conexão com o Habblaud.'));
    }
  }

  private say(text: string): void {
    this.status.textContent = text;
    this.status.classList.add('is-error');
  }

  private liveRooms(): RoomInfo[] {
    return this.ctx.store.snapshot?.rooms ?? [];
  }

  private draw(): void {
    const st = this.state;
    if (!st) return;
    const rooms = this.liveRooms();
    const signature = JSON.stringify([st.plan, st.error, rooms.map((r) => [r.id, r.name, this.ctx.store.agentsInRoom(r.id).length])]);
    this.status.classList.toggle('is-error', !!st.error);
    this.status.textContent = st.error ? tr('Arquivo com erro, mostrando a última planta boa: {0}', [st.error]) : st.file;
    if (signature === this.drawn) return;
    this.drawn = signature;

    const inStructure = new Map<string, RoomInfo[]>();
    const unassigned: RoomInfo[] = [];
    for (const r of rooms) {
      const s = structureForPath(st.plan, r.path);
      if (s) inStructure.set(s.id, [...(inStructure.get(s.id) ?? []), r]);
      else unassigned.push(r);
    }
    this.loose.replaceChildren(
      ...(unassigned.length ? [h('span', { text: tr('Sem empresa:') }), ...unassigned.map((r) => this.chip(r))] : []),
    );
    this.loose.hidden = !unassigned.length;
    const garden = h(
      'div',
      { class: 'ui-campus-garden', style: this.rectStyle(GARDEN) },
      h('span', { text: tr('Jardim central') }),
    );
    this.board.replaceChildren(garden, ...st.plan.estruturas.map((s) => this.structure(st.plan, s, inStructure.get(s.id) ?? [])));
  }

  private rectStyle(r: { x: number; y: number; w: number; h: number }): string {
    return `left:${px(r.x)}px;top:${px(r.y)}px;width:${r.w * CELL}px;height:${r.h * CELL}px`;
  }

  private chip(r: RoomInfo): HTMLElement {
    const n = this.ctx.store.agentsInRoom(r.id).length;
    return h('button', {
      class: 'ui-campus-chip',
      type: 'button',
      title: r.path,
      text: `${r.name} · ${n}`,
      on: {
        click: (e) => this.chipMenu(e, r),
        contextmenu: (e) => this.chipMenu(e, r),
      },
    });
  }

  private chipMenu(e: MouseEvent, r: RoomInfo): void {
    e.preventDefault();
    e.stopPropagation();
    const plan = this.state?.plan;
    if (!plan) return;
    this.showMenu(e, plan.estruturas.map((s) => ({ label: tr('Mandar para {0}', [s.nome]), run: () => void this.apply(assignProject(plan, s.id, r.path)) })));
  }

  private structure(plan: CampusPlan, s: CampusStructure, live: RoomInfo[]): HTMLElement {
    const theme = plan.temas[s.tema];
    const el = h(
      'div',
      {
        class: `ui-campus-structure is-${s.tipo}`,
        style: `${this.rectStyle(s)};--parede:${theme.parede};--piso:${theme.piso}`,
        on: {
          pointerdown: (e) => this.startDrag(e, s, el),
          contextmenu: (e) => this.structureMenu(e, s),
        },
      },
      h('div', { class: 'ui-campus-name', text: s.nome }),
      h(
        'div',
        { class: 'ui-campus-rooms' },
        ...s.salas.map((r) => {
          const t = plan.temas[r.tema ?? s.tema];
          return h('div', {
            class: `ui-campus-room${t.fiosSoltos ? ' has-wires' : ''}`,
            style: `--parede:${t.parede};--piso:${t.piso}`,
            text: r.nome,
            on: {
              contextmenu: (e) => {
                e.preventDefault();
                e.stopPropagation();
                const items: MenuItem[] = [{ label: tr('Apagar sala'), run: () => void this.apply(removeRoom(plan, s.id, r.id)) }];
                if (s.tipo === 'terreno') items.unshift({ label: tr('Sair do terreno e virar estrutura própria'), run: () => void this.apply(promoteRoom(plan, s.id, r.id)) });
                this.showMenu(e, items);
              },
            },
          });
        }),
        ...live.map((r) => this.chip(r)),
      ),
    );
    return el;
  }

  private onBoardMenu(e: MouseEvent): void {
    e.preventDefault();
    const plan = this.state?.plan;
    if (!plan) return;
    const box = this.board.getBoundingClientRect();
    const x = Math.round((e.clientX - box.left) / CELL) - CAMPUS_LIMIT;
    const y = Math.round((e.clientY - box.top) / CELL) - CAMPUS_LIMIT;
    const create = (label: string, tipo: CampusKind): MenuItem => ({
      label,
      run: () => this.askName(e, label, '', (nome) => void this.apply(addStructure(plan, nome, tipo, x, y))),
    });
    this.showMenu(e, [create(tr('Nova estrutura aqui'), 'predio'), create(tr('Novo terreno aqui'), 'terreno')]);
  }

  private structureMenu(e: MouseEvent, s: CampusStructure): void {
    e.preventDefault();
    e.stopPropagation();
    const plan = this.state?.plan;
    if (!plan) return;
    const items: MenuItem[] = [
      { label: tr('Entrar'), run: () => this.enter(s.id) },
      { label: tr('Nova sala'), run: () => this.askName(e, tr('Nova sala'), '', (nome) => void this.apply(addRoom(plan, s.id, nome))) },
      { label: tr('Renomear'), run: () => this.askName(e, tr('Renomear'), s.nome, (nome) => void this.apply(renameStructure(plan, s.id, nome))) },
      ...Object.keys(plan.temas)
        .filter((t) => t !== s.tema)
        .map((t) => ({ label: tr('Tema: {0}', [t]), run: () => void this.apply(setStructureTheme(plan, s.id, t)) })),
      {
        label: tr('Apagar estrutura'),
        run: () => this.showMenu(e, [{ label: tr('Confirmar: apagar {0}', [s.nome]), run: () => void this.apply(removeStructure(plan, s.id)) }]),
      },
    ];
    this.showMenu(e, items);
  }

  private startDrag(e: PointerEvent, s: CampusStructure, el: HTMLElement): void {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.ui-campus-chip')) return;
    const plan = this.state?.plan;
    if (!plan) return;
    this.dragging = true;
    el.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const sy = e.clientY;
    let x = s.x;
    let y = s.y;
    const move = (ev: PointerEvent) => {
      x = s.x + Math.round((ev.clientX - sx) / CELL);
      y = s.y + Math.round((ev.clientY - sy) / CELL);
      const ok = canPlace(plan, { x, y, w: s.w, h: s.h }, s.id);
      el.style.left = `${px(x)}px`;
      el.style.top = `${px(y)}px`;
      el.classList.toggle('is-blocked', !ok);
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      this.dragging = false;
      el.classList.remove('is-blocked');
      if ((x !== s.x || y !== s.y) && canPlace(plan, { x, y, w: s.w, h: s.h }, s.id)) void this.apply(moveStructure(plan, s.id, x, y));
      else {
        el.style.left = `${px(s.x)}px`;
        el.style.top = `${px(s.y)}px`;
      }
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
  }

  private showMenu(e: MouseEvent, items: MenuItem[]): void {
    this.menu.replaceChildren(
      ...items.map((it) =>
        h('button', {
          type: 'button',
          role: 'menuitem',
          text: it.label,
          on: {
            click: (ev) => {
              ev.stopPropagation();
              this.closeMenu();
              it.run();
            },
          },
        }),
      ),
    );
    this.placeMenu(e);
  }

  /** Campo de nome dentro do menu (nada de prompt do navegador, que trava a página). */
  private askName(e: MouseEvent, label: string, initial: string, done: (nome: string) => void): void {
    const input = h('input', {
      class: 'ui-campus-input',
      attrs: { 'aria-label': label, placeholder: label, maxlength: 60, value: initial },
      on: {
        keydown: (ev) => {
          ev.stopPropagation();
          if (ev.key === 'Escape') {
            ev.preventDefault();
            this.closeMenu();
          } else if (ev.key === 'Enter' && input.value.trim()) {
            this.closeMenu();
            done(input.value.trim());
          }
        },
      },
    });
    this.menu.replaceChildren(input);
    this.placeMenu(e);
    input.focus();
  }

  private placeMenu(e: MouseEvent): void {
    const box = this.el.getBoundingClientRect();
    this.menu.style.left = `${e.clientX - box.left}px`;
    this.menu.style.top = `${e.clientY - box.top}px`;
    this.menu.hidden = false;
  }

  private closeMenu(): void {
    this.menu.hidden = true;
  }

  private onDialogClick(e: MouseEvent): void {
    if (!this.menu.hidden && !this.menu.contains(e.target as Node)) this.closeMenu();
  }
}
