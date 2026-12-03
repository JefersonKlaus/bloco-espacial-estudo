import { tr } from '../../i18n';
import type { DesignProblem } from '../../domain/assembly/DesignProblem';
import type { ShipStats } from '../../domain/assembly/ShipStats';
import { el } from '../dom';
import { formatMass, formatRatio, formatSeconds, formatSpeed } from '../format';
import { brickButton } from './brickButton';
import { MAX_ROCKET_NAME } from '../../domain/assembly/RocketName';

/** The name field: what the player typed, and what the rocket is called if they type nothing. */
export interface NameView {
  readonly name: string;
  readonly placeholder: string;
}

/** The rocket's name, its numbers, design problems and the big launch button. */
export class ShipPanel {
  readonly element = el('section', { class: 'ship', 'aria-labelledby': 'ship-title' });
  private readonly table = el('dl', { class: 'stats' });
  private readonly problems = el('ul', { class: 'problems' });
  private readonly launch = brickButton(tr.ship.launch, 'launch');
  private readonly name = el('input', {
    class: 'input ship-name',
    id: 'ship-name',
    type: 'text',
    maxlength: MAX_ROCKET_NAME,
    autocomplete: 'off',
    spellcheck: 'false',
  });

  /** `nameTools` stand beside the name: Save and Delete of the saved rocket with that name. */
  constructor(onLaunch: () => void, onRename: (name: string) => void, nameTools: readonly HTMLElement[] = []) {
    this.launch.addEventListener('click', onLaunch);
    this.name.addEventListener('input', () => onRename(this.name.value));
    this.element.append(
      el('div', { class: 'ship-info' }, [
        el('h2', { id: 'ship-title', text: tr.ship.title }),
        el('div', { class: 'ship-name-row' }, [el('label', { class: 'ship-name-label', for: 'ship-name', text: tr.ship.name }), this.name, ...nameTools]),
        el('p', { class: 'ship-name-hint', text: tr.ship.nameHint }),
        this.table,
        this.problems,
      ]),
      el('div', { class: 'launch-bay' }, [this.launch]),
    );
  }

  render(stats: ShipStats, problems: readonly DesignProblem[], name: NameView): void {
    if (this.name.value !== name.name) this.name.value = name.name;
    this.name.placeholder = name.placeholder;
    const twr = stats.launchThrustToWeight;
    const rows: [string, string, string?][] = [
      [tr.ship.massFull, formatMass(stats.massFull)],
      [tr.ship.massEmpty, formatMass(stats.massEmpty)],
      [tr.ship.thrustToWeight, formatRatio(twr), twr === 0 ? undefined : twr < 1 ? 'bad' : twr < 1.2 ? 'warn' : 'good'],
      [tr.ship.firstBurn, formatSeconds(stats.firstStageBurnTime)],
      [tr.ship.deltaV, formatSpeed(stats.totalDeltaV)],
      [tr.ship.stages, String(stats.stages.length)],
    ];
    this.table.replaceChildren(
      ...rows.flatMap(([label, value, tone]) => [el('dt', { text: label }), el('dd', { text: value, class: tone ? `tone-${tone}` : undefined })]),
    );
    this.problems.replaceChildren(
      ...problems.map((p) => el('li', { class: `problem problem-${p.severity}`, text: p.message })),
    );
    const blocked = problems.some((p) => p.severity === 'error');
    this.launch.disabled = blocked;
    this.launch.title = blocked ? tr.ship.fixProblems : '';
  }
}
