import { fmt, ruleNote, tr } from '../../i18n';
import type { BuilderSession } from '../../app/BuilderSession';
import { actionDefinitions, getActionDefinition, type ActionType } from '../../domain/autopilot/Action';
import type { Comparator, Condition } from '../../domain/autopilot/Condition';
import { getMetric, metricDefinitions, type MetricId } from '../../domain/autopilot/Metric';
import { MAX_CONDITIONS_PER_RULE, type Rule } from '../../domain/autopilot/Rule';
import { el } from '../dom';

const defaultCondition = (): Condition => ({ metric: 'altitude', comparator: 'above', value: getMetric('altitude').defaultValue });

/** The autopilot editor: "when <condition> [and …] then <action>". */
export class RulesPanel {
  readonly element = el('section', { class: 'rules' });
  private readonly count = el('span', { class: 'card-meta' });
  private readonly list = el('ol', { class: 'rule-list' });
  private readonly addButton: HTMLButtonElement;

  /** `idPrefix` keeps element ids unique when a second editor is on the page. */
  constructor(
    private readonly session: BuilderSession,
    private readonly idPrefix = '',
  ) {
    this.addButton = el('button', { class: 'rule-add', type: 'button', id: `${idPrefix}add-rule`, text: tr.rules.add });
    this.element.setAttribute('aria-labelledby', `${idPrefix}rules-title`);
    this.addButton.addEventListener('click', () =>
      session.addRule({ conditions: [defaultCondition()], action: { type: 'pitch', value: getActionDefinition('pitch').defaultValue } }),
    );
    this.element.append(
      el('div', { class: 'card-head' }, [el('h2', { id: `${idPrefix}rules-title`, text: tr.rules.title }), this.count]),
      el('p', {
        class: 'card-hint',
        text: tr.rules.hint,
      }),
      this.list,
      this.addButton,
    );
  }

  render(slots: number): void {
    const rules = this.session.rules;
    this.count.textContent = fmt(tr.rules.count, { n: rules.length, slots });
    this.count.classList.toggle('is-over', rules.length > slots);
    this.addButton.disabled = rules.length >= slots;
    this.addButton.textContent = rules.length >= slots ? tr.rules.full : tr.rules.add;
    this.list.replaceChildren(...rules.map((rule, index) => this.ruleCard(rule, index)));
  }

  private ruleCard(rule: Rule, index: number): HTMLElement {
    const update = (next: Rule) => this.session.updateRule(index, next);
    const conditionRows = rule.conditions.map((condition, ci) =>
      this.conditionRow(condition, `${this.idPrefix}r${index}c${ci}`, ci === 0 ? tr.rules.when : tr.rules.and, (next) =>
        update({ ...rule, conditions: rule.conditions.map((c, i) => (i === ci ? next : c)) }),
        ci > 0 ? () => update({ ...rule, conditions: rule.conditions.filter((_, i) => i !== ci) }) : null,
      ),
    );
    const addAnd =
      rule.conditions.length < MAX_CONDITIONS_PER_RULE
        ? el('button', { class: 'link', type: 'button', text: tr.rules.addAnd, title: tr.rules.addAndTitle })
        : el('span', { class: 'link-placeholder' });
    addAnd.addEventListener('click', () => update({ ...rule, conditions: [...rule.conditions, defaultCondition()] }));

    const remove = el('button', { class: 'icon-btn', type: 'button', 'aria-label': fmt(tr.rules.deleteRule, { n: index + 1 }), text: '×' });
    remove.addEventListener('click', () => this.session.removeRule(index));

    return el('li', { class: 'rule' }, [
      el('span', { class: 'rule-number', text: String(index + 1) }),
      el('div', { class: 'rule-body' }, [
        ...conditionRows,
        el('div', { class: 'rule-row' }, [addAnd, el('span', { class: 'rule-word', text: tr.rules.then }), ...this.actionControls(rule, index, update), remove]),
        rule.note ? el('p', { class: 'rule-note', text: ruleNote(rule.note) }) : null,
      ]),
    ]);
  }

  private conditionRow(
    condition: Condition,
    id: string,
    word: string,
    onChange: (c: Condition) => void,
    onRemove: (() => void) | null,
  ): HTMLElement {
    const metric = el(
      'select',
      { class: 'select', id: `${id}-metric`, 'aria-label': tr.rules.measure },
      metricDefinitions.map((m) => el('option', { value: m.id, text: m.label, selected: m.id === condition.metric })),
    );
    const comparator = el('select', { class: 'select select-small', id: `${id}-cmp`, 'aria-label': tr.rules.comparison }, [
      el('option', { value: 'above', text: tr.rules.above, selected: condition.comparator === 'above' }),
      el('option', { value: 'below', text: tr.rules.below, selected: condition.comparator === 'below' }),
    ]);
    const value = el('input', { class: 'input', id: `${id}-value`, type: 'number', step: 'any', value: condition.value, 'aria-label': tr.rules.value });
    metric.addEventListener('change', () => {
      const m = getMetric(metric.value as MetricId);
      onChange({ ...condition, metric: m.id, value: m.defaultValue });
    });
    comparator.addEventListener('change', () => onChange({ ...condition, comparator: comparator.value as Comparator }));
    value.addEventListener('change', () => onChange({ ...condition, value: Number(value.value) || 0 }));
    const removeButton = onRemove ? el('button', { class: 'icon-btn', type: 'button', 'aria-label': tr.rules.removeCondition, text: '−' }) : null;
    removeButton?.addEventListener('click', onRemove!);
    return el('div', { class: 'rule-row' }, [
      el('span', { class: 'rule-word', text: word }),
      metric,
      comparator,
      value,
      el('span', { class: 'rule-unit', text: getMetric(condition.metric).unit }),
      removeButton,
    ]);
  }

  private actionControls(rule: Rule, index: number, update: (r: Rule) => void): HTMLElement[] {
    const definition = getActionDefinition(rule.action.type);
    const select = el(
      'select',
      { class: 'select', id: `${this.idPrefix}r${index}-action`, 'aria-label': tr.rules.action },
      actionDefinitions.map((a) =>
        el('option', {
          value: a.type,
          text: a.available ? a.label : fmt(tr.rules.comingSoon, { label: a.label }),
          selected: a.type === rule.action.type,
          disabled: !a.available,
        }),
      ),
    );
    select.addEventListener('change', () => {
      const next = getActionDefinition(select.value as ActionType);
      update({ ...rule, action: next.hasValue ? { type: next.type, value: next.defaultValue } : { type: next.type } });
    });
    if (!definition.hasValue) return [select];
    const amount = rule.action.value ?? definition.defaultValue;
    const pitch = rule.action.type === 'pitch';
    const value = el('input', {
      class: 'input',
      id: `${this.idPrefix}r${index}-action-value`,
      type: 'number',
      min: definition.min,
      max: definition.max,
      value: amount,
      'aria-label': tr.rules.actionValue,
      ...(pitch ? { title: tr.actions.pitchHint } : {}),
    });
    value.addEventListener('change', () => update({ ...rule, action: { ...rule.action, value: Number(value.value) || 0 } }));
    // Only pitch takes a negative value: a nose below the horizon.
    const unit = amount < 0 ? tr.actions.pitchBelow : definition.unit;
    return [select, value, el('span', { class: 'rule-unit', text: unit })];
  }
}
