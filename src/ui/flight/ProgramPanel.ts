import { fmt, tr } from '../../i18n';
import type { ProgramStatus } from '../../domain/autopilot/Autopilot';
import type { FlightEvent } from '../../domain/flight/FlightResult';
import { describeRule } from '../../domain/autopilot/describeRule';
import { el } from '../dom';
import { formatClock } from '../format';

export interface ProgramPanelActions {
  readonly onStop: () => void;
  readonly onRun: () => void;
  readonly onEdit: () => void;
}

/** What the panel shows: the program, and whether it can be rewritten up there. */
export interface ProgramView {
  readonly status: ProgramStatus;
  /** Only rules that fired up to this flight time are shown as fired (the picture can run a step behind). */
  readonly playTime: number;
  /** Why the program cannot be rewritten (no guidance bay left), or null when it can. */
  readonly editBlocked: string | null;
  /** What happened so far (up to `playTime`), oldest first: the commands that ran show in the log. */
  readonly events: readonly FlightEvent[];
}

/** Events that are the program at work: a rule ran, a stage or the shield was dropped, the program stopped or started. */
const LOG_KINDS: ReadonlySet<string> = new Set(['rule', 'separation', 'jettison', 'program']);
/** How many lines the log keeps on screen. */
export const LOG_LINES = 6;

/**
 * The rocket's name (locked once it flies) and its program during a flight:
 * each rule, which ones already fired and the last command the autopilot
 * gave. The player can stop the program, rewrite it and run it again.
 */
export class ProgramPanel {
  readonly element = el('section', { class: 'flight-program', 'aria-labelledby': 'flight-program-title' });
  private readonly name = el('span', { class: 'flight-name-text' });
  private readonly state = el('span', { class: 'program-state' });
  private readonly last = el('p', { class: 'program-last', 'aria-live': 'polite' });
  private readonly list = el('ol', { class: 'program-rules' });
  private readonly logHeading = el('h3', { class: 'program-log-heading', text: tr.programPanel.log });
  private readonly log = el('ol', { class: 'program-log', 'aria-label': tr.programPanel.logLabel });
  private readonly stop = el('button', { class: 'btn btn-small', type: 'button', id: 'program-stop', text: tr.programPanel.stop });
  private readonly edit = el('button', { class: 'btn btn-small', type: 'button', id: 'program-edit', text: tr.programPanel.edit });
  private readonly run = el('button', { class: 'btn btn-small is-go', type: 'button', id: 'program-run', text: tr.programPanel.run });
  private readonly blocked = el('p', { class: 'program-blocked' });
  private shown = '';

  constructor(actions: ProgramPanelActions) {
    this.stop.addEventListener('click', () => actions.onStop());
    this.run.addEventListener('click', () => actions.onRun());
    this.edit.addEventListener('click', () => actions.onEdit());
    this.element.append(
      el('div', { class: 'flight-name', title: tr.programPanel.locked }, [lockIcon(), this.name]),
      el('div', { class: 'program-head' }, [el('h2', { id: 'flight-program-title', class: 'program-heading', text: tr.programPanel.heading }), this.state]),
      el('div', { class: 'program-buttons' }, [this.stop, this.edit, this.run]),
      this.blocked,
      this.last,
      this.logHeading,
      this.log,
      el('h3', { class: 'program-log-heading', text: tr.programPanel.rules }),
      this.list,
    );
  }

  /** The rocket's name, shown with a lock: it can no longer change. */
  setName(name: string): void {
    this.name.textContent = name;
  }

  render(view: ProgramView): void {
    const { status, playTime, editBlocked, events } = view;
    const lines = events.filter((e) => e.time <= playTime && LOG_KINDS.has(e.kind)).slice(-LOG_LINES);
    const fired = status.fired.filter((f) => f.time <= playTime);
    const latest = fired[fired.length - 1];
    // Rebuild only when something changed: this runs every frame.
    const key = JSON.stringify([status.running, status.startedAt, status.rules.length, fired.length, editBlocked, lines.length, lines[lines.length - 1]?.time]);
    if (key === this.shown) return;
    this.shown = key;

    this.state.textContent = status.running ? tr.programPanel.running : tr.programPanel.stopped;
    this.state.classList.toggle('is-stopped', !status.running);
    this.last.textContent = latest
      ? fmt(tr.programPanel.last, { time: formatClock(latest.time), n: latest.index + 1, rule: describeRule(status.rules[latest.index]) })
      : status.running
        ? tr.programPanel.waiting
        : tr.programPanel.stoppedNote;
    this.list.replaceChildren(
      ...status.rules.map((rule, index) => {
        const times = fired.filter((f) => f.index === index);
        const item = el('li', { class: 'program-rule' }, [
          el('span', { class: 'program-rule-text', text: describeRule(rule) }),
          times.length > 0 ? el('span', { class: 'program-rule-fired', text: times.length > 1 ? `✓ ×${times.length}` : '✓' }) : null,
        ]);
        item.classList.toggle('is-fired', times.length > 0);
        item.classList.toggle('is-latest', latest?.index === index);
        return item;
      }),
    );
    // Newest first, so the command that just ran is always at the top.
    this.log.replaceChildren(
      ...[...lines].reverse().map((event, i) =>
        el('li', { class: `program-log-line is-${event.kind}${i === 0 ? ' is-newest' : ''}` }, [
          el('span', { class: 'program-log-time', text: formatClock(event.time) }),
          el('span', { text: event.message }),
        ]),
      ),
    );
    this.log.hidden = this.logHeading.hidden = lines.length === 0;
    this.stop.hidden = !status.running;
    this.edit.hidden = status.running;
    this.run.hidden = status.running;
    this.edit.disabled = editBlocked !== null;
    this.blocked.textContent = status.running ? '' : (editBlocked ?? tr.programPanel.runHint);
    this.blocked.hidden = status.running;
    this.blocked.classList.toggle('is-error', editBlocked !== null);
  }
}

/** A small closed padlock. */
function lockIcon(): SVGSVGElement {
  const holder = document.createElement('span');
  holder.innerHTML =
    `<svg class="flight-name-lock" viewBox="0 0 16 16" width="14" height="14" aria-label="${tr.programPanel.lockedIcon}" role="img"><path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="2.5" y="7" width="11" height="8" rx="2" fill="currentColor"/></svg>`;
  return holder.firstElementChild as SVGSVGElement;
}
