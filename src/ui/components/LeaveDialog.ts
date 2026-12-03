import { tr } from '../../i18n';
import { el } from '../dom';
import { brickButton } from './brickButton';

/** Asks before leaving a flight that would lose its rocket: stay, or leave and lose it. */
export class LeaveDialog {
  readonly element = el('div', { class: 'result-backdrop', hidden: true });

  /** `message` says what leaving costs; `onLeave` runs only when the player agrees. */
  open(title: string, message: string, onLeave: () => void): void {
    const stay = brickButton(tr.leave.keepFlying, 'leave-stay', 'blue');
    const leave = brickButton(tr.leave.leaveAndLose, 'leave-confirm');
    stay.addEventListener('click', () => this.close());
    leave.addEventListener('click', () => {
      this.close();
      onLeave();
    });
    const card = el('div', { class: 'result leave', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'leave-title', 'aria-describedby': 'leave-message' }, [
      el('h2', { id: 'leave-title', class: 'leave-title', text: title }),
      el('p', { id: 'leave-message', class: 'result-summary', text: message }),
      el('div', { class: 'result-actions' }, [el('div', {}, [stay]), el('div', {}, [leave])]),
    ]);
    this.element.replaceChildren(card);
    this.element.hidden = false;
    stay.focus();
  }

  close(): void {
    this.element.hidden = true;
  }
}
