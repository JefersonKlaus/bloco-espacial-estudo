import { BuilderSession } from '../app/BuilderSession';
import { DesignStorage } from '../app/DesignStorage';
import { FleetRegistry, shipStateAt, type FleetShip, type NewShip } from '../app/FleetRegistry';
import { ShipCommand } from '../app/ShipCommand';
import { RecordBook, type MissionRecord } from '../app/RecordBook';
import { UniverseClock } from '../app/UniverseClock';
import { ShipDesign } from '../domain/assembly/ShipDesign';
import { DesignValidator } from '../domain/assembly/DesignValidator';
import { RocketAnalyzer } from '../domain/assembly/RocketAnalyzer';
import { ShipStatsCalculator } from '../domain/assembly/ShipStatsCalculator';
import { FlightSimulation } from '../domain/flight/FlightSimulation';
import { MissionEvaluator } from '../domain/mission/MissionEvaluator';
import type { Mission } from '../domain/mission/Mission';
import { Campaign } from '../domain/mission/Campaign';
import { MissionsPage } from './components/MissionsPage';
import type { PartCatalog } from '../domain/parts/PartCatalog';
import type { BodyRegistry } from '../domain/world/BodyRegistry';
import { BUILD_GRID, emptyPreset, type ShipPreset } from '../data/presets';
import { BuildGrid } from './components/BuildGrid';
import { BuildToolbar } from './components/BuildToolbar';
import { LeaveDialog } from './components/LeaveDialog';
import { HeaderBar, type Place } from './components/HeaderBar';
import { ModelNote } from './components/ModelNote';
import { PartInfo } from './components/PartInfo';
import { PartPalette } from './components/PartPalette';
import { RulesPanel } from './components/RulesPanel';
import { ShipPanel } from './components/ShipPanel';
import { worldFacts } from './components/WorldFacts';
import { el } from './dom';
import { FlightScreen } from './flight/FlightScreen';
import { ResultDialog } from './result/ResultDialog';
import { buildVesselImages, FLIGHT_CELL } from './sprites/vesselImages';
import { StationScreen } from './station/StationScreen';
import { StationSelection } from '../app/StationSelection';
import { EngineSound } from './audio/EngineSound';
import { centerOfMassRow } from '../domain/assembly/CenterOfMass';
import { StagingAdvisor } from '../domain/assembly/StagingAdvisor';
import { RuleSanity } from '../domain/autopilot/RuleSanity';
import type { RocketAnalysis } from '../domain/assembly/RocketAnalysis';
import type { ResolvedPart } from '../domain/assembly/Footprint';
import type { StageMark } from './components/BuildGrid';
import type { ProgressStore } from '../save/ProgressStore';
import type { PartPlacement } from '../save/GameProgress';
import { launchName, shieldName, stageName } from '../domain/assembly/RocketName';
import { ProgramDialog } from './components/ProgramDialog';
import { SettingsDialog } from './components/SettingsDialog';
import type { AuthService } from '../auth/AuthService';
import { fmt, tr, type Language } from '../i18n';

/** The signed-in player: whose game this is and where it is saved. */
export interface PlayerContext {
  readonly pilotName: string;
  readonly progress: ProgressStore;
  /** The account, for the settings: its password can be changed. */
  readonly account: Pick<AuthService, 'mode' | 'changePassword' | 'usesGoogle'>;
  /** The player picked another language: the game is built again in it. */
  readonly onLanguage: (next: Language) => void;
  readonly onSignOut: () => void;
}

/** Wires the hangar (builder and autopilot), the simulator, flight playback and the space station together. */
export class App {
  private readonly session: BuilderSession;
  private readonly analyzer: RocketAnalyzer;
  private readonly validator = new DesignValidator();
  private readonly staging = new StagingAdvisor();
  private readonly ruleSanity = new RuleSanity();
  private readonly stats = new ShipStatsCalculator();
  private readonly evaluator = new MissionEvaluator();
  private readonly storage: DesignStorage;
  private readonly records: RecordBook;
  /** The missions in order, and which are open. */
  private readonly campaign: Campaign;
  /** The mission being flown: the newest open one at first, or the one the player picked. */
  private mission: Mission;
  private readonly fleet: FleetRegistry;
  private readonly clock: UniverseClock;
  private readonly sound = new EngineSound();
  private readonly command: ShipCommand;
  /** Rewrites the program of the rocket in flight. */
  private readonly reprogram: ProgramDialog;
  private header!: HeaderBar;
  private flight!: FlightScreen;
  private result!: ResultDialog;
  private readonly leaving = new LeaveDialog();
  private station!: StationScreen;
  private missionsPage!: MissionsPage;
  /** The station picked on the station map: the target a later launch will aim at. */
  private stationPick!: StationSelection;
  private lastShipId: string | null = null;
  /** The flight on screen, with what it needs to be scored and kept. */
  private active: ActiveFlight | null = null;
  /** Shows a short note for a few seconds (set up in start). */
  private message!: (text: string) => void;
  /** The scrolling box round the build grid. */
  private gridWrap!: HTMLElement;

  constructor(
    private readonly root: HTMLElement,
    private readonly catalog: PartCatalog,
    private readonly worlds: BodyRegistry,
    missions: readonly Mission[],
    private readonly player: PlayerContext,
    /** Ready-made rockets offered in Load (developer mode only, for testing). */
    private readonly models: readonly ShipPreset[] = [],
  ) {
    const { progress } = player;
    this.session = new BuilderSession(catalog, BUILD_GRID);
    this.analyzer = new RocketAnalyzer(catalog);
    this.storage = new DesignStorage(progress, catalog);
    this.records = new RecordBook(progress);
    this.campaign = new Campaign(missions, (id) => this.records.get(id).bestStars);
    this.mission = this.campaign.latest;
    this.fleet = new FleetRegistry(progress);
    this.clock = new UniverseClock(progress);
    this.command = new ShipCommand(catalog, BUILD_GRID);
    this.reprogram = new ProgramDialog(catalog, BUILD_GRID, 'reprogram-');
  }

  start(): void {
    const body = this.worlds.getBody(this.mission.bodyId);
    const stations = this.worlds.stationsAround(body.id);
    const toast = el('div', { class: 'toast', role: 'status', hidden: true });
    let toastTimer = 0;
    const message = (text: string, seconds = 2.2) => {
      toast.textContent = text;
      toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => (toast.hidden = true), seconds * 1000);
    };
    this.message = (text) => message(text, 4);
    this.header = new HeaderBar(body, this.player.pilotName, this.player.progress, {
      onHangar: () => this.confirmLeave(tr.leave.toHangar, () => this.toHangar()),
      onMissions: () => this.confirmLeave(tr.leave.toMissions, () => this.openMissions()),
      onStation: () => this.confirmLeave(tr.leave.toStation, () => this.openStation()),
      onToggleSound: () => (this.sound.enabled = !this.sound.enabled),
      onSettings: () => settings.open(),
    });
    // Picking a mission leads to the hangar, to build for it.
    this.missionsPage = new MissionsPage(this.campaign, (id) => this.records.get(id).bestStars, (mission) => {
      this.mission = mission;
      toolbar.setBudget(mission.budget);
      render();
      this.toHangar();
    });
    const settings = new SettingsDialog({
      account: this.player.account,
      onLanguage: (next) => this.confirmLeave(tr.leave.toLanguage, () => this.player.onLanguage(next)),
      onSignOut: () => this.confirmLeave(tr.leave.toSignIn, () => this.player.onSignOut()),
    });

    const info = new PartInfo();
    const palette = new PartPalette(
      this.catalog,
      (part) => this.session.select(this.session.selectedPartId === part.id ? null : part.id),
      (part) => info.show(part ?? (this.session.selectedPartId ? this.catalog.get(this.session.selectedPartId) : null)),
    );
    const modelNote = new ModelNote();
    const toolbar = new BuildToolbar(
      this.session,
      this.models,
      this.mission.budget,
      this.storage,
      (model) => {
        modelNote.show(model);
        this.showRocket();
      },
      message,
    );
    const grid = new BuildGrid(this.session, this.catalog, message);
    const rules = new RulesPanel(this.session);
    const ship = new ShipPanel(
      () => this.launch(),
      (name) => this.session.rename(name),
      [toolbar.save, toolbar.remove],
    );
    this.flight = new FlightScreen(body, stations, this.sound);
    this.result = new ResultDialog({ onHangar: () => this.toHangar(), onStation: () => this.openStation() });
    this.stationPick = new StationSelection(stations);
    this.station = new StationScreen(body, stations, this.stationPick, this.fleet, this.clock, this.catalog, this.command, {
      onFly: (ship) => this.flyShip(ship),
    });

    const stage = el('div', { class: 'stage' }, [
      el('section', { class: 'build' }, [
        toolbar.element,
        modelNote.element,
        el('div', { class: 'grid-area' }, [(this.gridWrap = el('div', { class: 'grid-wrap' }, [grid.element])), grid.bin]),
        worldFacts(body, stations),
      ]),
      el('aside', { class: 'side' }, [rules.element, ship.element]),
      this.flight.element,
      this.reprogram.element,
      this.result.element,
      this.leaving.element,
    ]);
    this.root.append(
      el('div', { class: 'window' }, [
        this.header.element,
        el('main', { class: 'layout' }, [el('aside', { class: 'parts' }, [palette.element, info.element]), stage, this.station.element, this.missionsPage.element]),
      ]),
      settings.element,
      toast,
    );

    const render = () => {
      const analysis = this.analyzer.analyze(this.session.design);
      const shipStats = this.stats.calculate(analysis, body);
      const problems = [
        ...this.validator.validate(analysis, this.session.rules.length),
        ...this.staging.advise(analysis, this.session.rules),
        ...this.ruleSanity.check(this.session.rules),
      ];
      const cost = shipStats.cost;
      if (cost > this.mission.budget) problems.push({ severity: 'error', message: fmt(tr.app.overBudget, { n: cost - this.mission.budget }) });
      palette.highlight(this.session.selectedPartId);
      info.show(this.session.selectedPartId ? this.catalog.get(this.session.selectedPartId) : null);
      toolbar.render(cost);
      // Balance of the rocket only: parts parked beside it do not fly.
      grid.render(analysis.disconnectedUids, centerOfMassRow(analysis.connectedParts), stageMarks(analysis));
      rules.render(analysis.ruleSlots);
      ship.render(shipStats, problems, { name: this.session.name, placeholder: fmt(tr.names.ship, { n: this.fleet.nextNumber }) });
      this.storage.save({
        parts: this.session.design.parts.map(({ partId, x, y }) => ({ partId, x, y })),
        rules: [...this.session.rules],
        name: this.session.name,
      });
    };
    this.session.subscribe(render);
    const saved = this.storage.load();
    // A first visit starts on an empty pad (with ready-made rockets, developer mode, on the first of them).
    const first = this.models[0] ?? emptyPreset;
    this.session.load(saved ?? first, saved?.name);
    if (!saved) modelNote.show(first);
    // The game starts in the hangar; a new player, at mission control: the first mission says how to build a rocket.
    if (!saved && this.campaign.missions.every((m) => this.records.get(m.id).bestStars === 0)) this.openMissions();
    else this.toHangar();
  }

  /** Closes the game (signing out): keeps what is still flying, stops every animation and empties the page. */
  stop(): void {
    this.toHangar();
    this.header.dispose();
    this.root.replaceChildren();
  }

  private launch(): void {
    const body = this.worlds.getBody(this.mission.bodyId);
    const analysis = this.analyzer.analyze(this.session.design);
    const rules = [...this.session.rules];
    // The name is set for good at launch: an unnamed rocket flies as "Ship 7".
    const name = launchName(this.session.name, this.fleet.nextNumber);
    this.play({ flight: new FlightSimulation(body, analysis, rules), analysis, cost: this.stats.calculate(analysis, body).cost, ship: null, name });
  }

  /**
   * Goes to a ship already in orbit and takes command of it where it is now,
   * with the program it has (running or stopped). Its program is changed
   * there, in flight, never from the station.
   */
  private flyShip(ship: FleetShip): void {
    const rules = ship.rules;
    const body = this.worlds.getBody(this.mission.bodyId);
    const analysis = this.analyzer.analyze(ShipDesign.fromParts(BUILD_GRID, ship.parts));
    // Older saves did not keep the propellant: their tanks count as full.
    const start = {
      state: shipStateAt(ship, this.clock.now(), body.gravitationalParameter),
      propellant: ship.propellant ?? Infinity,
      programRunning: ship.programRunning ?? true,
    };
    this.play({ flight: new FlightSimulation(body, analysis, rules, undefined, start), analysis, cost: ship.cost, ship, name: ship.name });
  }

  private play(active: ActiveFlight): void {
    const { flight, analysis } = active;
    this.active = active;
    this.root.classList.add('is-flying');
    this.header.setPlace('flight');
    this.flight.play(flight, buildVesselImages(analysis, FLIGHT_CELL), {
      onLanded: (landed) => this.landed(landed),
      onLeave: () => this.confirmLeave(tr.leave.toHangar, () => this.toHangar()),
      name: active.name,
      editBlocked: () => this.programCheck(active).reason,
      onEditProgram: (live, done) => this.editProgram(active, live, done),
    });
  }

  /** Whether the parts still flying can take a new program (the guidance bay may have fallen away), cached until the rocket loses parts. */
  private programCheck(active: ActiveFlight): { readonly reason: string | null; readonly ruleSlots: number } {
    const parts = active.flight.flyingParts;
    if (active.check?.parts !== parts) {
      const check = this.command.checkParts(flyingParts(active));
      active.check = { parts, reason: check.ok ? null : check.reason, ruleSlots: check.ok ? check.ruleSlots : 0 };
    }
    return active.check;
  }

  /** Rewrites the stopped program of the rocket in flight; it runs again once the player confirms. */
  private editProgram(active: ActiveFlight, flight: FlightSimulation, done: () => void): void {
    this.reprogram.open({
      title: fmt(tr.app.reprogramTitle, { name: active.name }),
      hint: tr.app.reprogramHint,
      parts: flyingParts(active),
      rules: flight.program.rules,
      ruleSlots: this.programCheck(active).ruleSlots,
      confirmLabel: tr.app.runProgram,
      onConfirm: (rules) => {
        flight.runProgram(rules);
        done();
      },
      onCancel: done,
    });
  }

  /** The rocket is back on the ground: the only way a flight ends. Show what it did. */
  private landed(flight: FlightSimulation): void {
    const active = this.active!;
    this.active = null;
    this.keepDroppedStages(active);
    // A ship from the station is back on the ground: it is no longer in flight.
    if (active.ship) this.fleet.remove(active.ship.id);
    // The flight screen only calls this once the flight has an outcome.
    const result = flight.result(flight.outcome!);
    const report = this.evaluator.evaluate(this.mission, result);
    const record = this.submitRecord(report.stars, active.cost);
    this.result.show(report, result, active.cost, record);
  }

  /**
   * Leaving a flight that is still going: its stars count, and a ship in a
   * stable orbit stays up there, at the space station. Anything else is lost.
   */
  private leaveFlight(): void {
    const active = this.active;
    if (!active) return;
    this.active = null;
    const { flight, cost, ship } = active;
    this.submitRecord(this.evaluator.progress(this.mission, flight.records).stars, cost);
    this.keepDroppedStages(active);
    const kept: NewShip = {
      state: flight.state,
      parts: flyingParts(active),
      cost,
      // It keeps the program it has now, running or stopped, for the next time it is flown.
      rules: flight.program.rules,
      programRunning: flight.program.running,
      propellant: flight.propellantLeft,
    };
    if (ship && !flight.inStableOrbit) {
      this.fleet.remove(ship.id);
      this.message(fmt(tr.app.lostOrbit, { name: ship.name }));
      return;
    }
    if (!flight.inStableOrbit) return;
    const saved = ship ? this.fleet.update(ship, kept, this.clock.now()) : this.fleet.add(kept, this.clock.now(), active.name);
    this.lastShipId = saved.id;
    this.message(fmt(tr.app.staysInOrbit, { name: saved.name }));
  }

  /** Keeps the best result of the mission, and says so when its first star opens the next mission. */
  private submitRecord(stars: number, cost: number): MissionRecord {
    const open = this.campaign.openCount;
    const record = this.records.submit(this.mission.id, stars, cost);
    if (this.campaign.openCount > open) this.message(fmt(tr.missionsPage.opened, { title: this.campaign.missions[open].title }));
    return record;
  }

  /** Stages that fell away in a stable orbit stay up there too: they join the station's list. */
  private keepDroppedStages({ flight, name }: ActiveFlight): void {
    const now = this.clock.now();
    flight.droppedStages
      .filter((stage) => stage.inStableOrbit)
      .forEach(({ parts, ...stage }) => {
        this.fleet.add(
          {
            state: stage.state,
            parts: parts.map(({ placed: { partId, x, y } }) => ({ partId, x, y })),
            cost: parts.reduce((sum, p) => sum + p.definition.cost, 0),
            rules: [],
            propellant: stage.propellant,
          },
          // Saved where it was when it fell away, at the world time of that moment.
          now - (flight.time - stage.state.time),
          stage.kind === 'shield' ? shieldName(name) : stageName(name, stage.number),
        );
      });
  }

  /**
   * Goes on to `where` at once, unless the rocket in flight would be lost by it:
   * one that has flown but is not in a stable orbit does not stay at the space
   * station. Then the player is asked first.
   */
  private confirmLeave(where: string, go: () => void): void {
    const flight = this.active?.flight;
    if (!flight || !flight.hasLaunched || flight.inStableOrbit) {
      go();
      return;
    }
    const name = this.active!.name;
    this.leaving.open(
      fmt(tr.leave.title, { name }),
      fmt(tr.leave.message, { name, where }),
      go,
    );
  }

  /** Leaves wherever the player is (a flight, its result card, a building) for `place`. */
  private goTo(place: Exclude<Place, 'flight'>): void {
    this.reprogram.close();
    this.leaveFlight();
    this.flight.stop();
    this.result.hide();
    this.station.close();
    this.missionsPage.close();
    this.root.classList.remove('is-flying', 'is-at-station', 'is-at-missions');
    this.header.setPlace(place);
  }

  /** Back to building: closes the flight, the result card, mission control and the space station. */
  private toHangar(): void {
    this.goTo('hangar');
    this.showRocket();
  }

  /** Rockets stand on the bottom rows of the grid: when the grid is taller than its room, scroll down to the rocket. */
  private showRocket(): void {
    this.gridWrap.scrollTop = this.gridWrap.scrollHeight;
  }

  /** Mission control: a page of its own, in the hangar's place. */
  private openMissions(): void {
    this.goTo('missions');
    this.root.classList.add('is-at-missions');
    this.missionsPage.open(this.mission);
  }

  /** Opens the space station, following the ship that just reached orbit if there is one. */
  private openStation(): void {
    this.goTo('station');
    // The station takes the place of the hangar below the header.
    this.root.classList.add('is-at-station');
    this.station.open(this.lastShipId ?? undefined);
    this.lastShipId = null;
  }
}

/** A flight on screen: from the pad, or a ship taken over at the station (`ship`). */
interface ActiveFlight {
  readonly flight: FlightSimulation;
  readonly analysis: RocketAnalysis;
  readonly cost: number;
  readonly ship: FleetShip | null;
  /** Set at launch, and locked from then on. */
  readonly name: string;
  /** Whether the parts still flying can take a new program, for this list of flying parts. */
  check?: { readonly parts: readonly ResolvedPart[]; readonly reason: string | null; readonly ruleSlots: number };
}

/** The parts still flying, after the lower stages and the shield fell away, and the parts the air took. */
function flyingParts({ flight }: ActiveFlight): PartPlacement[] {
  return flight.flyingParts.map(({ placed: { partId, x, y } }) => ({ partId, x, y }));
}

/** "Stage 1" (the bottom one, which burns and falls away first) up to the top stage, beside the grid. */
function stageMarks(analysis: RocketAnalysis): StageMark[] {
  const sections = analysis.sections;
  if (sections.length < 2) return [];
  return sections.map((section, index) => {
    const top = Math.min(...section.parts.map((p) => p.top));
    const bottom = Math.max(...section.parts.map((p) => p.bottom));
    const number = sections.length - index;
    return { label: fmt(tr.app.stage, { n: number }), row: (top + bottom) / 2 };
  });
}
