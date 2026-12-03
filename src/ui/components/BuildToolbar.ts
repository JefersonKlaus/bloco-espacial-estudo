import { fmt, tr } from '../../i18n';
import type { BuilderSession } from '../../app/BuilderSession';
import type { DesignStorage } from '../../app/DesignStorage';
import type { ShipPreset } from '../../data/presets';
import { el } from '../dom';

/**
 * Undo, Mirror, Clear, Load of the player's saved rockets and the cost
 * counter above the grid; its Save and Delete buttons are shown beside the
 * rocket's name. Ready-made rockets show in Load only in developer mode.
 */
export class BuildToolbar {
  readonly element = el('div', { class: 'toolbar' });
  private readonly undo = el('button', { class: 'btn', type: 'button', id: 'undo', text: tr.toolbar.undo });
  private readonly mirror = el('button', { class: 'btn', type: 'button', id: 'mirror', text: tr.toolbar.mirror, 'aria-pressed': 'true' });
  readonly save = el('button', { class: 'btn', type: 'button', id: 'save-rocket', text: tr.toolbar.save, title: tr.toolbar.saveTitle });
  readonly remove = el('button', { class: 'btn', type: 'button', id: 'delete-rocket', text: tr.toolbar.delete, title: tr.toolbar.deleteTitle });
  private readonly load = el('select', { class: 'select', id: 'load-preset', 'aria-label': tr.toolbar.loadLabel });
  private readonly cost = el('span', { class: 'toolbar-cost' });
  /** What the Load list shows now, to rebuild it only when that changes. */
  private shown = '';

  constructor(
    private readonly session: BuilderSession,
    private readonly models: readonly ShipPreset[],
    private budget: number,
    private readonly storage: DesignStorage,
    onModel: (preset: ShipPreset | null) => void,
    message: (text: string) => void,
  ) {
    const clear = el('button', { class: 'btn', type: 'button', id: 'clear', text: tr.toolbar.clear });
    this.undo.addEventListener('click', () => session.undo());
    this.mirror.addEventListener('click', () => session.toggleMirror());
    clear.addEventListener('click', () => {
      session.clear();
      onModel(null);
    });
    this.save.addEventListener('click', () => {
      const parts = session.design.parts.map(({ partId, x, y }) => ({ partId, x, y }));
      const saved = storage.saveRocket(session.name, parts, session.rules);
      message(saved ? fmt(tr.toolbar.saved, { name: saved.name }) : tr.toolbar.saveNeedsName);
      this.render();
    });
    this.remove.addEventListener('click', () => {
      const saved = storage.rocketNamed(session.name);
      if (!saved) return;
      storage.deleteRocket(saved.id);
      message(fmt(tr.toolbar.deleted, { name: saved.name }));
      this.render();
    });
    this.load.addEventListener('change', () => {
      const value = this.load.value;
      this.load.value = '';
      const rocket = value.startsWith('rocket:') ? storage.rockets().find((r) => r.id === value.slice(7)) : undefined;
      if (rocket) {
        session.load(rocket, rocket.name);
        onModel(null);
        return;
      }
      const preset = models.find((p) => p.id === value);
      if (preset) {
        session.load(preset);
        onModel(preset);
      }
    });
    // Save and Delete go beside the rocket's name (see `save` and `remove`).
    this.element.append(this.undo, this.mirror, clear, el('label', { class: 'toolbar-label', for: 'load-preset', text: tr.toolbar.load }), this.load, this.cost);
    this.fillLoad();
  }

  /** Another mission: another budget. */
  setBudget(budget: number): void {
    this.budget = budget;
  }

  render(cost?: number): void {
    this.undo.disabled = !this.session.canUndo;
    this.mirror.classList.toggle('is-on', this.session.mirror);
    this.mirror.setAttribute('aria-pressed', String(this.session.mirror));
    this.save.disabled = this.session.design.parts.length === 0;
    this.remove.hidden = !this.storage.rocketNamed(this.session.name);
    if (cost !== undefined) {
      this.cost.textContent = fmt(tr.toolbar.cost, { cost, budget: this.budget });
      this.cost.classList.toggle('is-over', cost > this.budget);
    }
    this.fillLoad();
  }

  /** The player's rockets on top, then the ready-made rockets in developer mode. */
  private fillLoad(): void {
    const rockets = this.storage.rockets();
    const key = JSON.stringify(rockets.map((r) => [r.id, r.name]));
    if (key === this.shown) return;
    this.shown = key;
    this.load.replaceChildren(
      el('option', { value: '', text: rockets.length ? tr.toolbar.pickRocket : tr.toolbar.noRockets }),
      ...(rockets.length ? [el('optgroup', { label: tr.toolbar.yourRockets }, rockets.map((r) => el('option', { value: `rocket:${r.id}`, text: r.name })))] : []),
      ...(this.models.length ? [el('optgroup', { label: tr.toolbar.modelRockets }, this.models.map((p) => el('option', { value: p.id, text: p.name })))] : []),
    );
  }
}
