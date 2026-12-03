import { fmt, tr } from '../../i18n';
import { surfaceGravity, type CelestialBody } from '../../domain/world/CelestialBody';
import type { SpaceStation } from '../../domain/world/SpaceStation';
import { el } from '../dom';
import { formatRatio } from '../format';

/** One-line facts about the world under the build area. */
export function worldFacts(body: CelestialBody, stations: readonly SpaceStation[]): HTMLElement {
  const active = stations.find((s) => s.status === 'active');
  const fact = (label: string, value: string) => el('span', {}, [label + ' ', el('strong', { text: value })]);
  return el('div', { class: 'facts' }, [
    fact(tr.facts.gravity, `${formatRatio(surfaceGravity(body))} m/s²`),
    fact(tr.facts.air, body.atmosphere ? fmt(tr.facts.airThick, { km: body.atmosphere.ceiling / 1000 }) : tr.facts.airNone),
    fact(tr.facts.spaceAt, `${body.spaceAltitude / 1000} km`),
    active ? fact(tr.facts.activeStation, `${active.name}, ${active.orbitAltitude / 1000} km`) : null,
    fact(tr.facts.abandoned, fmt(tr.facts.stations, { n: stations.filter((s) => s.status === 'abandoned').length })),
  ]);
}
