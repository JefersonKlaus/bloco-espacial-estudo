import type { FlightEvent, FlightSample } from '../../domain/flight/FlightResult';
import { HOT_LOAD } from '../../domain/flight/FlightSimulation';
import { heatLimit } from '../../domain/parts/PartLimits';
import { partDefinitions } from '../../data/parts';
import { fmt, partName, tr, type Messages } from '../../i18n';
import { el } from '../dom';
import { formatAltitude, formatClock, formatPercent, formatRatio, formatSpeed, formatTemperature } from '../format';

type Row = 'clock' | 'altitude' | 'speed' | 'mach' | 'climb' | 'distance' | 'highest' | 'lowest' | 'fuel' | 'heat';

const ROWS: readonly Row[] = ['clock', 'altitude', 'speed', 'mach', 'climb', 'distance', 'highest', 'lowest', 'fuel', 'heat'];
/** Folded (a phone), only these stay: how high and how fast, the highest point and the fuel left. */
const FOLDED_ROWS: ReadonlySet<Row> = new Set<Row>(['altitude', 'speed', 'highest', 'fuel']);

/** Live numbers and the latest event during a flight. */
export class FlightHud {
  readonly element = el('div', { class: 'hud' });
  private readonly values = new Map<Row, HTMLElement>();
  private readonly ticker = el('div', { class: 'hud-ticker', 'aria-live': 'polite' });

  constructor() {
    const labels: Messages['hud'] = tr.hud;
    const list = el('dl', { class: 'hud-list' });
    ROWS.forEach((row) => {
      const value = el('dd');
      this.values.set(row, value);
      const term = el('dt', { text: labels[row] });
      if (!FOLDED_ROWS.has(row)) [term, value].forEach((cell) => cell.classList.add('hud-extra'));
      list.append(term, value);
    });
    this.element.append(list, this.ticker);
  }

  render(sample: FlightSample, latest: FlightEvent | undefined): void {
    const set = (row: Row, text: string) => {
      const cell = this.values.get(row)!;
      if (cell.textContent !== text) cell.textContent = text;
    };
    set('clock', formatClock(sample.time));
    set('altitude', formatAltitude(sample.altitude));
    set('speed', formatSpeed(sample.speed));
    set('mach', sample.mach > 0 ? formatRatio(sample.mach) : '–');
    set('climb', formatSpeed(sample.verticalSpeed));
    set('distance', fmt(sample.downrange >= 0 ? tr.hud.east : tr.hud.west, { d: formatAltitude(Math.abs(sample.downrange)) }));
    set('highest', sample.time === 0 ? '–' : Number.isFinite(sample.apoapsis) ? formatAltitude(sample.apoapsis) : tr.hud.escaping);
    set('lowest', sample.periapsis < 0 || sample.time === 0 ? tr.hud.underground : formatAltitude(sample.periapsis));
    set('fuel', formatPercent(sample.fuelPercent));
    set('heat', formatTemperature(sample.temperature));
    // Which part it is, and what it holds; red when it gets close.
    const heat = this.values.get('heat')!;
    const part = partDefinitions.find((p) => p.id === sample.hottestPartId);
    const title = part ? fmt(tr.hud.heatTitle, { part: partName(part), max: formatTemperature(heatLimit(part)) }) : '';
    if (heat.title !== title) heat.title = title;
    heat.classList.toggle('is-hot', sample.heatLoad >= HOT_LOAD);
    const text = latest ? `${formatClock(latest.time)}  ${latest.message}` : tr.hud.waiting;
    if (this.ticker.textContent !== text) this.ticker.textContent = this.ticker.title = text;
  }
}
