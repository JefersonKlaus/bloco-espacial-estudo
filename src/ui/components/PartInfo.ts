import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { fmt, partDescription, partName, tr } from '../../i18n';
import { el } from '../dom';
import { heatLimit } from '../../domain/parts/PartLimits';
import { formatMass, formatTemperature } from '../format';

/** Box under the palette describing the hovered or selected part. Its text keeps a fixed height (four lines) and scrolls, so the box never jumps. */
export class PartInfo {
  readonly element = el('div', { class: 'part-info', 'aria-live': 'polite' });

  show(part: PartDefinition | null): void {
    this.element.replaceChildren();
    if (!part) {
      this.element.append(
        el('strong', { text: tr.partInfo.pick }),
        el('div', { class: 'part-info-text' }, [el('p', { text: tr.partInfo.help })]),
      );
      return;
    }
    const facts = [fmt(tr.partInfo.empty, { mass: formatMass(part.dryMass) })];
    if (part.tank) facts.push(fmt(tr.partInfo.fuel, { mass: formatMass(part.tank.propellant) }));
    facts.push(fmt(tr.partInfo.heatLimit, { t: formatTemperature(heatLimit(part)) }));
    facts.push(part.cost === 0 ? tr.partInfo.free : fmt(tr.partInfo.cost, { n: part.cost }));
    this.element.append(
      el('strong', { text: partName(part) }),
      el('div', { class: 'part-info-text' }, [el('p', { text: partDescription(part) }), el('p', { class: 'part-info-facts', text: facts.join(' · ') })]),
    );
  }
}
