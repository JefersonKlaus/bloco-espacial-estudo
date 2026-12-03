import { fmt, partName, tr } from '../../i18n';
import type { BuilderSession, HeldAssembly } from '../../app/BuilderSession';
import { resolveParts } from '../../domain/assembly/Footprint';
import { ROW_STEP } from '../../domain/assembly/PlacedPart';
import type { GroupPlacement } from '../../domain/assembly/PlacementRules';
import type { PartCatalog } from '../../domain/parts/PartCatalog';
import { el } from '../dom';
import { partSprite } from '../sprites/partSprite';
import { compose, drawOrder } from '../sprites/vesselImages';
import { PART_DRAG_TYPE } from './PartPalette';

/** Pixels per grid cell in the hangar. A cell holds four by four studs of small bricks. */
export const CELL = 40;
/** Empty space above and below the cells. A click there counts as the nearest row, so the edge rows are easy to hit. */
export const GRID_MARGIN = CELL;

/** A label beside the grid naming one stage of the rocket, centered on its rows. */
export interface StageMark {
  readonly label: string;
  readonly row: number;
}

interface Cell {
  readonly x: number;
  readonly y: number;
}

/** What a lifted group does if it is dropped now, and where. */
interface HeldTarget {
  readonly anchor: Cell;
  readonly fit: GroupPlacement;
}

const BIN_ICON =
  '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">' +
  '<rect x="12" y="3" width="8" height="4" rx="1.5" fill="#8a94a6"/>' +
  '<rect x="5" y="6" width="22" height="5" rx="2" fill="#a3acbd"/>' +
  '<path d="M7 12h18l-1.6 15.2a2 2 0 0 1-2 1.8H10.6a2 2 0 0 1-2-1.8z" fill="#c4302a"/>' +
  '<path d="M12.5 15v10M16 15v10M19.5 15v10" stroke="#8f1f1b" stroke-width="2" stroke-linecap="round"/>' +
  '</svg>';

/**
 * The build area. Click a part to lift it with everything below it, then
 * click to drop the whole group: pulled onto the nearest joint where it snaps
 * on, parked loose beside the rocket for later, or into the bin to remove it.
 * A tag beside the cursor says what a click will do. Right-click removes a
 * part and what hangs below it; Esc or right-click puts lifted parts back,
 * Delete throws them away. A margin above and below the cells takes clicks
 * for the top and bottom rows, and a part dropped near an edge is nudged in
 * so it fits.
 */
export class BuildGrid {
  readonly element: HTMLDivElement;
  private readonly cells: HTMLDivElement;
  private readonly partsLayer = el('div', { class: 'grid-parts' });
  private readonly ghost = el('img', { class: 'grid-ghost', alt: '', hidden: true });
  private readonly tag = el('div', { class: 'grid-tag', hidden: true });
  private readonly binLabel = el('span', { class: 'grid-bin-label', text: tr.grid.bin });
  /** The bin, shown in a fixed corner of the build area (outside the scrolling grid) so it is always in reach. */
  readonly bin = el('button', { class: 'grid-bin', type: 'button', id: 'grid-bin', title: tr.grid.binTitle }, [
    el('span', { class: 'grid-bin-icon', html: BIN_ICON }),
    this.binLabel,
  ]);
  private readonly balance = el('div', { class: 'grid-balance', hidden: true }, [el('span', { class: 'grid-balance-pill', text: tr.grid.balance })]);
  private readonly stageLayer = el('div', { class: 'grid-stages', 'aria-hidden': 'true' });
  private partImages = new Map<number, HTMLImageElement>();
  private hoverCell: Cell | null = null;
  private overBin = false;
  private heldImage: { held: HeldAssembly; image: HTMLImageElement; width: number; height: number; offsetX: number; offsetY: number; minX: number; minY: number } | null = null;

  constructor(
    private readonly session: BuilderSession,
    private readonly catalog: PartCatalog,
    private readonly onMessage: (text: string) => void,
  ) {
    const { width, height } = session.design.grid;
    this.cells = el('div', { class: 'grid-cells', style: `width:${width * CELL}px;height:${height * CELL}px` });
    this.cells.append(this.balance, this.stageLayer, this.partsLayer, this.ghost, this.tag);
    this.element = el('div', {
      class: 'grid',
      role: 'application',
      'aria-label': tr.grid.area,
      style: `--cell:${CELL}px;--grid-margin:${GRID_MARGIN}px`,
    }, [this.cells]);
    this.bindEvents();
  }

  render(disconnected: ReadonlySet<number>, balanceRow: number | null, stages: readonly StageMark[]): void {
    this.balance.hidden = balanceRow === null;
    if (balanceRow !== null) this.balance.style.top = `${balanceRow * CELL}px`;
    this.stageLayer.replaceChildren(
      ...stages.map((stage) => el('span', { class: 'grid-stage-pill', text: stage.label, style: `top:${stage.row * CELL}px` })),
    );
    this.partImages = new Map();
    this.partsLayer.replaceChildren(
      ...drawOrder(resolveParts(this.session.design.parts, this.catalog)).map((part) => {
        const sprite = partSprite(part.definition, CELL);
        const image = el('img', {
          // A hollow shell is see-through in the hangar, so what rides in its bay shows.
          class: `grid-part${disconnected.has(part.placed.uid) ? ' is-loose' : ''}${part.definition.bay ? ' is-shell' : ''}`,
          src: sprite.url,
          alt: partName(part.definition),
          title: disconnected.has(part.placed.uid) ? fmt(tr.grid.notConnected, { name: partName(part.definition) }) : partName(part.definition),
          style: `left:${part.left * CELL - sprite.offsetX}px;top:${part.top * CELL - sprite.offsetY}px;width:${sprite.width}px;height:${sprite.height}px`,
        });
        this.partImages.set(part.placed.uid, image);
        return image;
      }),
    );
    this.element.classList.toggle('is-carrying', this.session.held !== null);
    this.updateHover();
  }

  /** The spot under the cursor: its column, and its row to the quarter cell, where thin parts like separators end. */
  private cellFromEvent(event: MouseEvent): Cell {
    const rect = this.cells.getBoundingClientRect();
    const y = Math.floor((event.clientY - rect.top) / (CELL * ROW_STEP)) * ROW_STEP;
    return { x: Math.floor((event.clientX - rect.left) / CELL), y: clamp(y, 0, this.session.design.grid.height - ROW_STEP) };
  }

  /**
   * Anchor so the cursor sits in the middle of a tall part, nudged in so the
   * part fits on the grid, then pulled onto a joint close by, so a part need
   * not be dropped on the exact quarter cell where a thin part ends.
   */
  private anchorFor(partId: string, cell: Cell): Cell {
    const size = this.catalog.get(partId).size;
    const { width, height } = this.session.design.grid;
    const anchor = {
      x: clamp(cell.x - Math.floor((size.width - 1) / 2), 0, width - size.width),
      y: clamp(cell.y - Math.floor(Math.max(0, size.height - 1) / 2), 0, height - size.height),
    };
    return this.session.snapNear(partId, anchor.x, anchor.y) ?? anchor;
  }

  /** Where a lifted group lands with the cursor on `cell`: pulled onto a nearby joint when one is in reach. */
  private heldTarget(held: HeldAssembly, cell: Cell): HeldTarget {
    const cursor = { x: cell.x - held.grabX, y: cell.y - held.grabY };
    const snapped = this.session.snapHeldNear(cursor.x, cursor.y);
    return snapped ? { anchor: snapped, fit: { ok: true, snaps: true } } : { anchor: cursor, fit: this.session.checkHeld(cursor.x, cursor.y) };
  }

  private updateHover(): void {
    this.updateLiftPreview();
    this.updateBin();
    const held = this.session.held;
    if (held) {
      this.showHeldGhost(held);
      return;
    }
    const partId = this.session.selectedPartId;
    if (!partId || !this.hoverCell || this.session.partAt(this.hoverCell.x, this.hoverCell.y)) {
      this.ghost.hidden = true;
      return;
    }
    const anchor = this.anchorFor(partId, this.hoverCell);
    const fit = this.session.check(partId, anchor.x, anchor.y);
    const sprite = partSprite(this.catalog.get(partId), CELL);
    this.ghost.src = sprite.url;
    this.placeGhost(anchor.x * CELL - sprite.offsetX, anchor.y * CELL - sprite.offsetY, sprite.width, sprite.height);
    this.ghost.classList.toggle('is-blocked', !fit.ok);
    if (!fit.ok) this.showTag(fit.reason, 'is-blocked', anchor.x * CELL - sprite.offsetX + sprite.width / 2, anchor.y * CELL);
  }

  /** Puts the ghost at its real size (the flattened picture has twice the pixels, so it must not set its own size). */
  private placeGhost(left: number, top: number, width: number, height: number): void {
    this.ghost.style.left = `${left}px`;
    this.ghost.style.top = `${top}px`;
    this.ghost.style.width = `${width}px`;
    this.ghost.style.height = `${height}px`;
    this.ghost.hidden = false;
  }

  /** A small label above a spot on the grid saying what a click does there. */
  private showTag(text: string, tone: string, centerX: number, top: number): void {
    this.tag.textContent = text;
    this.tag.className = `grid-tag ${tone}`;
    this.tag.style.left = `${centerX}px`;
    this.tag.style.top = `${top}px`;
    this.tag.hidden = false;
  }

  /** Lifts, slightly, the parts that a click would pick up, so the player sees what moves together. */
  private updateLiftPreview(): void {
    this.tag.hidden = true;
    const cell = this.hoverCell;
    const carried =
      cell && !this.session.held && !this.session.selectedPartId ? this.session.carriedFrom(cell.x, cell.y) : new Set<number>();
    this.partImages.forEach((image, uid) => image.classList.toggle('is-carried', carried.has(uid)));
    const part = cell && carried.size > 0 ? this.session.partAt(cell.x, cell.y) : undefined;
    if (!part) return;
    const what = carried.size === 1 ? tr.grid.onePart : fmt(tr.grid.parts, { n: carried.size });
    this.showTag(fmt(tr.grid.carried, { what }), 'is-info', ((part.left + part.right) / 2) * CELL, part.top * CELL);
  }

  private updateBin(): void {
    const held = this.session.held;
    this.bin.classList.toggle('is-armed', held !== null);
    this.bin.classList.toggle('is-hot', held !== null && this.overBin);
    if (!held) this.binLabel.textContent = tr.grid.bin;
    else if (!this.overBin) this.binLabel.textContent = tr.grid.binDrop;
    else this.binLabel.textContent = held.parts.length === 1 ? tr.grid.binRemoveOne : fmt(tr.grid.binRemoveMany, { n: held.parts.length });
  }

  private showHeldGhost(held: HeldAssembly): void {
    if (!this.hoverCell) {
      this.ghost.hidden = true;
      return;
    }
    if (!this.heldImage || this.heldImage.held !== held) {
      const resolved = resolveParts(held.parts.map((p, i) => ({ uid: i + 1, ...p })), this.catalog);
      const picture = compose(resolved, CELL);
      this.heldImage = {
        held,
        image: picture.image,
        width: picture.width,
        height: picture.height,
        offsetX: picture.offsetX,
        offsetY: picture.offsetY,
        minX: Math.min(...resolved.map((p) => p.left)),
        minY: Math.min(...resolved.map((p) => p.top)),
      };
    }
    const { anchor, fit } = this.heldTarget(held, this.hoverCell);
    const left = (anchor.x + this.heldImage.minX) * CELL - this.heldImage.offsetX;
    const top = (anchor.y + this.heldImage.minY) * CELL;
    this.ghost.src = this.heldImage.image.src;
    this.placeGhost(left, top - this.heldImage.offsetY, this.heldImage.width, this.heldImage.height);
    const snaps = fit.ok && fit.snaps;
    this.ghost.classList.toggle('is-blocked', !fit.ok);
    this.ghost.classList.toggle('is-parking', fit.ok && !fit.snaps);
    this.ghost.classList.toggle('is-snapping', snaps);
    const centerX = left + this.heldImage.width / 2;
    if (!fit.ok) this.showTag(fit.reason, 'is-blocked', centerX, top);
    else if (snaps) this.showTag(tr.grid.snaps, 'is-snapping', centerX, top);
    else this.showTag(tr.grid.parks, 'is-parking', centerX, top);
  }

  private placeAt(partId: string, cell: Cell): void {
    const anchor = this.anchorFor(partId, cell);
    const result = this.session.place(partId, anchor.x, anchor.y);
    if (!result.ok) this.onMessage(result.reason);
  }

  private setHover(cell: Cell | null, overBin = false): void {
    const same = cell && this.hoverCell && cell.x === this.hoverCell.x && cell.y === this.hoverCell.y;
    if (overBin === this.overBin && (same || (!cell && !this.hoverCell))) return;
    this.hoverCell = cell;
    this.overBin = overBin;
    this.updateHover();
  }

  private discardHeld(): void {
    if (!this.session.held) {
      this.onMessage(tr.grid.liftToRemove);
      return;
    }
    const count = this.session.discardHeld();
    this.onMessage(count === 1 ? tr.grid.removedOne : fmt(tr.grid.removedMany, { n: count }));
  }

  private bindEvents(): void {
    this.bin.addEventListener('mouseenter', () => this.setHover(null, true));
    this.bin.addEventListener('mouseleave', () => this.setHover(null));
    this.bin.addEventListener('click', () => this.discardHeld());
    this.bin.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      this.session.putBack();
    });
    this.element.addEventListener('mousemove', (event) => this.setHover(this.cellFromEvent(event)));
    this.element.addEventListener('mouseleave', () => this.setHover(null));
    this.element.addEventListener('click', (event) => {
      const cell = this.cellFromEvent(event);
      const held = this.session.held;
      if (held) {
        const { anchor } = this.heldTarget(held, cell);
        const dropped = this.session.dropHeld(anchor.x, anchor.y);
        if (!dropped.ok) this.onMessage(dropped.reason);
        else if (!dropped.snaps) this.onMessage(tr.grid.parked);
        return;
      }
      if (this.session.partAt(cell.x, cell.y)) {
        const lifted = this.session.lift(cell.x, cell.y);
        if (lifted.ok && lifted.count > 1) this.onMessage(fmt(tr.grid.lifted, { n: lifted.count }));
        return;
      }
      const partId = this.session.selectedPartId;
      if (partId) this.placeAt(partId, cell);
      else this.onMessage(tr.grid.pickFirst);
    });
    this.element.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      if (this.session.held) {
        this.session.putBack();
        return;
      }
      const cell = this.cellFromEvent(event);
      const removed = this.session.removeAt(cell.x, cell.y);
      if (removed.ok && removed.count > 1) this.onMessage(fmt(tr.grid.removedMany, { n: removed.count }));
    });
    document.addEventListener('keydown', (event) => {
      if (!this.session.held) return;
      if (event.key === 'Escape') this.session.putBack();
      else if ((event.key === 'Delete' || event.key === 'Backspace') && !isTyping(event.target)) this.discardHeld();
    });
    this.element.addEventListener('dragover', (event) => {
      event.preventDefault();
      this.setHover(this.cellFromEvent(event));
    });
    this.element.addEventListener('drop', (event) => {
      event.preventDefault();
      const partId = event.dataTransfer?.getData(PART_DRAG_TYPE) || event.dataTransfer?.getData('text/plain');
      if (partId && this.catalog.has(partId)) this.placeAt(partId, this.cellFromEvent(event));
    });
  }
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Whether a key press goes into a text box (so Backspace edits the text, not the rocket). */
const isTyping = (target: EventTarget | null) => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
