import { fmt, tr } from '../../i18n';
import { BuilderSession } from '../../app/BuilderSession';
import type { DesignProblem } from '../../domain/assembly/DesignProblem';
import type { GridSize } from '../../domain/assembly/PlacedPart';
import type { Rule } from '../../domain/autopilot/Rule';
import { RuleSanity } from '../../domain/autopilot/RuleSanity';
import type { PartCatalog } from '../../domain/parts/PartCatalog';
import type { PartPlacement } from '../../save/GameProgress';
import { brickButton } from './brickButton';
import { RulesPanel } from './RulesPanel';
import { el } from '../dom';

/** What to edit and what to do with it. */
export interface ProgramRequest {
  readonly title: string;
  readonly hint: string;
  /** The parts flying now: the rule editor checks the rules against them. They cannot change up there. */
  readonly parts: readonly PartPlacement[];
  /** The program to start from. */
  readonly rules: readonly Rule[];
  readonly ruleSlots: number;
  /** Text on the big button, e.g. "Fly" or "Run program". */
  readonly confirmLabel: string;
  readonly onConfirm: (rules: readonly Rule[]) => void;
  /** Back without a new program. */
  readonly onCancel?: () => void;
}

/**
 * Nobody is on board a ship in flight, so its autopilot is the only way to
 * command it: this writes it a program with the same rule editor as the
 * hangar, for that ship only. Used at the space station (before taking
 * command) and in flight (to reprogram a rocket that is flying).
 */
export class ProgramDialog {
  readonly element = el('div', { class: 'program-backdrop', hidden: true });
  private readonly ruleSanity = new RuleSanity();

  /** `idPrefix` keeps element ids unique when there is more than one dialog on the page. */
  constructor(
    private readonly catalog: PartCatalog,
    private readonly grid: GridSize,
    private readonly idPrefix = 'program-',
  ) {}

  open(request: ProgramRequest): void {
    const prefix = this.idPrefix;
    const session = new BuilderSession(this.catalog, this.grid);
    session.load({ parts: request.parts.map((p) => ({ ...p })), rules: [...request.rules] });
    const rules = new RulesPanel(session, prefix);
    const problems = el('ul', { class: 'problems' });
    const confirm = brickButton(request.confirmLabel, `${prefix}confirm`);
    const back = el('button', { class: 'btn', type: 'button', id: `${prefix}back`, text: tr.program.back });
    confirm.addEventListener('click', () => {
      this.close();
      request.onConfirm(session.rules);
    });
    back.addEventListener('click', () => {
      this.close();
      request.onCancel?.();
    });

    const render = () => {
      rules.render(request.ruleSlots);
      const found = this.problems(session.rules, request.ruleSlots);
      problems.replaceChildren(...found.map((p) => el('li', { class: `problem problem-${p.severity}`, text: p.message })));
      confirm.disabled = found.some((p) => p.severity === 'error');
      confirm.title = confirm.disabled ? tr.program.fixFirst : '';
    };
    session.subscribe(render);
    render();

    const card = el('div', { class: 'program', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': `${prefix}title` }, [
      el('h2', { id: `${prefix}title`, class: 'program-title', text: request.title }),
      el('p', { class: 'card-hint', text: request.hint }),
      rules.element,
      problems,
      el('div', { class: 'program-actions' }, [back, confirm]),
    ]);
    this.element.replaceChildren(card);
    this.element.hidden = false;
  }

  close(): void {
    this.element.hidden = true;
    this.element.replaceChildren();
  }

  private problems(rules: readonly Rule[], ruleSlots: number): DesignProblem[] {
    const found: DesignProblem[] = [];
    if (rules.length === 0) found.push({ severity: 'error', message: tr.program.needsRule });
    if (rules.length > ruleSlots) found.push({ severity: 'error', message: fmt(tr.program.tooMany, { n: ruleSlots }) });
    return [...found, ...this.ruleSanity.check(rules)];
  }
}
