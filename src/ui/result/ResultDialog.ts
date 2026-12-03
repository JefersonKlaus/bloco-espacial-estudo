import { fmt, tr } from '../../i18n';
import type { FlightResult } from '../../domain/flight/FlightResult';
import type { MissionReport } from '../../domain/mission/MissionEvaluator';
import type { MissionRecord } from '../../app/RecordBook';
import { el } from '../dom';
import { formatAltitude, formatDuration, formatPercent, formatSpeed } from '../format';
import { brickButton } from '../components/brickButton';

export interface ResultActions {
  /** Build a new rocket. */
  readonly onHangar: () => void;
  /** Go to the space station to pick a ship that is already flying. */
  readonly onStation: () => void;
}

/** The card shown after a flight: what happened, the numbers, and where to go next. */
export class ResultDialog {
  readonly element = el('div', { class: 'result-backdrop', hidden: true });

  constructor(private readonly actions: ResultActions) {}

  show(report: MissionReport, result: FlightResult, cost: number, record: MissionRecord): void {
    const stars = el(
      'ul',
      { class: 'result-stars' },
      report.objectives.map((o) =>
        el('li', { class: o.met ? 'is-met' : '' }, [el('span', { class: 'star', 'aria-hidden': 'true', text: o.met ? '★' : '☆' }), o.label]),
      ),
    );
    const rows: [string, string][] = [
      [tr.result.flightTime, formatDuration(result.duration)],
      [tr.result.highest, formatAltitude(result.maxAltitude)],
      [tr.result.topSpeed, formatSpeed(result.maxSpeed)],
      [tr.result.farthest, formatAltitude(result.maxDownrange)],
      [tr.result.maxQ, `${Math.round(result.maxDynamicPressure / 1000)} kPa`],
      ...(result.outcome === 'orbit'
        ? ([
            [tr.result.orbitLowest, formatAltitude(result.finalPeriapsis)],
            [tr.result.orbitHighest, formatAltitude(result.finalApoapsis)],
          ] as [string, string][])
        : []),
      [tr.result.stagesDropped, String(result.events.filter((e) => e.kind === 'separation').length)],
      [tr.result.propellantLeft, formatPercent(result.propellantLeftPercent)],
      [tr.result.cost, record.bestCost !== null ? fmt(tr.result.record, { cost, best: record.bestCost }) : String(cost)],
    ];
    const hangar = brickButton(tr.result.hangar, 'result-hangar');
    const station = brickButton(tr.result.station, 'result-station', 'blue');
    hangar.addEventListener('click', () => this.actions.onHangar());
    station.addEventListener('click', () => this.actions.onStation());

    const card = el('div', { class: 'result', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'result-title' }, [
      el('h2', { id: 'result-title', class: 'result-title', text: report.headline }),
      stars,
      el('p', { class: 'result-summary', text: report.summary }),
      el('dl', { class: 'stats result-stats' }, rows.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])),
      el('div', { class: 'result-actions' }, [
        el('div', {}, [hangar, el('p', { class: 'result-hint', text: tr.result.buildNew })]),
        el('div', {}, [station, el('p', { class: 'result-hint', text: tr.result.pickShip })]),
      ]),
    ]);
    this.element.replaceChildren(card);
    this.element.hidden = false;
    hangar.focus();
  }

  hide(): void {
    this.element.hidden = true;
  }
}
