import type { Campaign } from '../../domain/mission/Campaign';
import type { Mission } from '../../domain/mission/Mission';
import { fmt, tr } from '../../i18n';
import { el } from '../dom';

/**
 * Mission control: a page of its own, like the hangar and the space station.
 * The missions, in the order they teach the game: what each asks, its stars,
 * how to do it, and the button to fly it. A mission opens once the one before
 * it has a star.
 */
export class MissionsPage {
  readonly element = el('section', { class: 'missions-page', hidden: true, 'aria-labelledby': 'missions-title' });

  constructor(
    private readonly campaign: Campaign,
    /** Best stars so far in a mission. */
    private readonly starsOf: (missionId: string) => number,
    /** A mission was picked: the player goes to build for it. */
    private readonly onPick: (mission: Mission) => void,
  ) {}

  /** Shows the missions, `current` the one being flown. */
  open(current: Mission): void {
    this.element.replaceChildren(
      el('div', { class: 'missions' }, [
        el('h2', { id: 'missions-title', class: 'missions-title', text: tr.missionsPage.title }),
        el('p', { class: 'missions-intro', text: tr.missionsPage.intro }),
        el(
          'ol',
          { class: 'missions-list' },
          this.campaign.missions.map((mission, i) => this.card(mission, i, current)),
        ),
      ]),
    );
    this.element.hidden = false;
  }

  close(): void {
    this.element.hidden = true;
    this.element.replaceChildren();
  }

  private card(mission: Mission, index: number, current: Mission): HTMLElement {
    const open = this.campaign.isOpen(mission);
    const total = mission.objectives.length;
    const stars = Math.min(total, this.starsOf(mission.id));
    const head = el('div', { class: 'mission-head' }, [
      el('span', { class: 'mission-number', text: String(index + 1) }),
      el('h3', { class: 'mission-title', text: mission.title }),
      el('span', {
        class: 'mission-stars',
        text: '★'.repeat(stars) + '☆'.repeat(total - stars),
        'aria-label': fmt(tr.missionsPage.stars, { n: stars, total }),
      }),
    ]);
    const classes = ['mission-card', mission === current ? 'is-current' : '', open ? '' : 'is-locked'].filter(Boolean).join(' ');
    const card = el('li', { class: classes, id: `mission-${mission.id}` }, [head, el('p', { class: 'mission-brief', text: mission.briefing })]);
    if (!open) {
      card.append(el('p', { class: 'mission-locked', text: fmt(tr.missionsPage.locked, { previous: this.campaign.missions[index - 1].title }) }));
      return card;
    }
    card.append(
      el('ul', { class: 'mission-goals' }, mission.objectives.map((o) => el('li', { text: o.label }))),
      el('h4', { class: 'mission-tips-title', text: tr.missionsPage.tips }),
      el('ol', { class: 'mission-tips' }, mission.tips.map((tip) => el('li', { text: tip }))),
    );
    const foot = el('div', { class: 'mission-foot' }, [el('span', { class: 'mission-budget', text: fmt(tr.missionsPage.budget, { n: mission.budget }) })]);
    // The mission being flown keeps its badge, and a way back to building for it.
    if (mission === current) foot.append(el('span', { class: 'mission-badge', text: tr.missionsPage.current }));
    const fly = el('button', { class: 'btn', type: 'button', id: `fly-${mission.id}`, text: mission === current ? tr.missionsPage.build : tr.missionsPage.fly });
    fly.addEventListener('click', () => this.onPick(mission));
    foot.append(fly);
    card.append(foot);
    return card;
  }
}
